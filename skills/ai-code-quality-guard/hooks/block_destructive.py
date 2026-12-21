#!/usr/bin/env python3
"""PreToolUse / beforeShellExecution / BeforeTool hook - block destructive shell commands.

Works with several agent tools (Python 3.8+ stdlib, Linux/macOS/Windows):
  --tool claude   Claude Code  PreToolUse  (tool_name Bash|PowerShell, tool_input.command)  block = exit 2 + stderr
  --tool codex    Codex        PreToolUse  (tool_name Bash, tool_input.command)             block = exit 2 + stderr
  --tool cursor   Cursor       beforeShellExecution (command, cwd)       block = exit 2 + {"permission":"deny"}
  --tool gemini   Gemini CLI   BeforeTool  (tool_name run_shell_command, tool_input.command) block = exit 2 + stderr
Without --tool the format is guessed from the payload.

Fails CLOSED: empty, non-JSON or malformed input blocks the command (exit 2).
Input may carry a UTF-8 BOM or UTF-16 (Windows) and CRLF line endings; both are handled.
Covers bash/sh/zsh, PowerShell and cmd.exe syntax. Pattern-based: a determined obfuscation can
pass, and a legitimate command can be blocked - then the human runs it in their own terminal.

Self-test:  python3 block_destructive.py --self-test
"""
import json
import ntpath
import os
import re
import shlex
import sys

# Whole-command regex rules: (pattern, reason). Case-insensitive.
# Git flags are looked for only up to the end of the same command (`;`, `&`, `|`, newline). A bare `.*` would read
# flags of the NEXT command (`git push origin x; tar -xf a` -> "-xf"; `date +%s` -> "+%s") and block safe work.
SEG = r"[^;&|\n]*"
RULES = [
    # --- git
    (r"\bgit\s+(-\S+\s+)*reset\s+(" + SEG + r"\s)?--hard\b", "git reset --hard discards uncommitted work"),
    (r"\bgit\s+(-\S+\s+)*push\b(?=" + SEG + r"(\s--force(?!-with-lease)\b|\s-[a-zA-Z]*f\b|\s\+\S+|\s--mirror\b|\s--delete\b|\s-d\b))",
     "force/mirror/delete push rewrites or removes shared history (use a normal push, or ask the human)"),
    (r"\bgit\s+(-\S+\s+)*clean\b(?=" + SEG + r"\s-[a-zA-Z]*f)", "git clean -f permanently deletes untracked files"),
    (r"\bgit\s+(-\S+\s+)*(checkout|restore)\s+(" + SEG + r"\s)?(--\s+)?[.*](\s|$|\")", "discards all uncommitted changes in the tree"),
    (r"\bgit\s+(-\S+\s+)*stash\s+(clear|drop)\b", "drops stashed work permanently"),
    (r"\bgit\s+(-\S+\s+)*branch\s+(.*\s)?((?-i:-D)|--delete\s+--force|-d\s+-f)\b", "force-deletes a branch (unmerged work lost)"),
    (r"\bgit\s+(-\S+\s+)*(filter-branch|filter-repo)\b", "rewrites repository history"),
    (r"\bgit\s+(-\S+\s+)*update-ref\s+-d\b|\bgit\s+(-\S+\s+)*reflog\s+(expire|delete)\b", "deletes refs/reflog (unrecoverable)"),
    # --- databases
    (r"\bdrop\s+(table|database|schema|collection)\b|\.drop(Database|Collection)\s*\(", "DROP destroys data"),
    (r"\btruncate\s+(table\s+)?\w", "TRUNCATE destroys data"),
    (r"\bdelete\s+from\s+[\w.\"`\[\]]+\s*(;|\"|'|$)", "DELETE without WHERE wipes the table"),
    (r"\bflushall\b|\bflushdb\b", "Redis FLUSH wipes data"),
    (r"\b(prisma\s+(migrate\s+reset|db\s+push\b.*--force-reset)|rails\s+db:(drop|reset|schema:load)|rake\s+db:(drop|reset)"
     r"|manage\.py\s+(flush|reset_db)|dropdb\b|php\s+artisan\s+(migrate:(fresh|reset|refresh)|db:wipe)"
     r"|flyway\s+clean\b|liquibase\s+drop-?all\b|knex\s+migrate:rollback\s+--all|sequelize\s+db:drop)",
     "database reset/drop"),
    # --- infra / cloud / containers
    (r"\bterraform\s+(destroy|apply\b.*-auto-approve)|\btofu\s+(destroy|apply\b.*-auto-approve)|\bpulumi\s+destroy\b",
     "infrastructure destroy / unattended apply"),
    (r"\bkubectl\s+delete\b(?=.*(\bnamespace\b|\bns\b|--all\b|\bpv\b|\bpvc\b|\bnode\b))|\bhelm\s+uninstall\b", "Kubernetes mass delete"),
    (r"\bdocker\s+(system|volume)\s+prune\b|\bdocker\s+volume\s+rm\b|\bdocker\s+compose\s+down\b.*\s-v\b", "deletes Docker volumes/images"),
    (r"\baws\s+s3\s+(rb|rm)\b.*--recursive|\baws\s+s3\s+rb\b|\bgsutil\s+(-m\s+)?rm\s+-r|\bgcloud\s+\S+.*\bdelete\b.*--quiet|\baz\s+group\s+delete\b",
     "cloud resource/bucket deletion"),
    # --- disks / system (POSIX)
    (r"\bmkfs(\.\w+)?\b|\bdd\b.*\bof=/dev/|>\s*/dev/(sd|nvme|disk|hd)", "raw disk write"),
    (r"\bchmod\s+(-\S+\s+)*-R\s+0?777\b|\bchown\s+-R\s+\S+\s+/(\s|$)", "recursive permission change"),
    (r":\(\)\s*\{\s*:\|:&\s*\};:", "fork bomb"),
    (r"^(?!.*\s-i?(name|path|regex)\s).*\bfind\b.*\s-delete\b", "find -delete without a -name filter"),
    (r"\bfind\b.*-exec\s+rm\s+-\w*r", "find -exec rm -r"),
    # --- Windows PowerShell / cmd
    (r"\b(Format-Volume|Clear-Disk|Initialize-Disk|Remove-Partition|Reset-PhysicalDisk)\b", "disk wipe/format"),
    (r"(^|[\s;&|(])format(\.com)?\s+[a-z]:", "format drive"),
    (r"\bdiskpart\b", "diskpart can wipe disks"),
    (r"\bvssadmin\b.*\bdelete\b|\bwbadmin\b.*\bdelete\b", "deletes backups/shadow copies"),
    (r"\breg(\.exe)?\s+delete\s+(HKLM|HKEY_LOCAL_MACHINE)", "deletes machine registry keys"),
    (r"\bcipher(\.exe)?\s+/w\b", "wipes free disk space"),
    # --- publishing (outward-facing)
    (r"\b(npm|pnpm|yarn|bun)\s+publish\b|\bcargo\s+publish\b|\btwine\s+upload\b|\bgem\s+push\b|\bdotnet\s+nuget\s+push\b"
     r"|\bflutter\s+pub\s+publish\b|\bdart\s+pub\s+publish\b|\bpoetry\s+publish\b|\buv\s+publish\b",
     "publishing a package is outward-facing"),
]
SEP_RE = re.compile(r"\|\||&&|;|\||\n|(?<![>&<0-9])&(?![>&])")
SUBST_RE = re.compile(r"\|\||&&|;|\||\n|\$\(|`|\)|(?<![>&<0-9])&(?![>&])")  # also commands inside $(...)/backticks
WRAPPERS = {"sudo", "doas", "env", "nohup", "time", "command", "builtin", "exec", "xargs", "nice", "ionice", "call", "start"}
POSIX_RM = {"rm", "rmdir", "shred", "unlink", "srm"}
PS_RM = {"remove-item", "ri", "rm", "rmdir", "del", "erase", "rd"}
CMD_RM = {"rd", "rmdir", "del", "erase"}
SYSTEM_DIRS = ("/", "/bin", "/boot", "/dev", "/etc", "/home", "/lib", "/lib64", "/opt", "/proc", "/root", "/sbin",
               "/srv", "/sys", "/usr", "/var", "/Users", "/Applications", "/Library", "/System", "/private", "/mnt", "/tmp")
SHELLS = {"bash", "sh", "zsh", "dash", "ksh", "fish"}
PS_HOSTS = {"powershell", "powershell.exe", "pwsh", "pwsh.exe"}
CMD_HOSTS = {"cmd", "cmd.exe"}


def _base(tok):
    return ntpath.basename(tok.replace("/", "\\")).lower() if tok else ""


def _is_win_abs(p):
    return bool(re.match(r"^[a-zA-Z]:[\\/]?", p)) or p.startswith("\\\\") or p.startswith("\\")


def target_problem(raw, project_dir):
    """Reason string if deleting `raw` recursively is dangerous, else None."""
    t = raw.strip().strip("'\"")
    if not t:
        return None
    if t in ("/", "~", "~/", ".", "./", ".\\", "..", "../", "..\\", "*", "./*", ".\\*", "/*", "~/*", "*.*") or t.startswith("~"):
        return "recursive delete on a broad path (%s)" % raw
    if "$" in t or "`" in t or "%" in t:
        return ("recursive delete on a path built from a variable (%s) - variables may be empty or point at "
                "$HOME/%%USERPROFILE%%; use a literal relative path" % raw)
    if t.startswith("..") or "/../" in t or "\\..\\" in t or t.endswith("/..") or t.endswith("\\.."):
        return "recursive delete escaping the project (%s)" % raw
    if re.fullmatch(r"[./\\]*\*+(\.\*)?", t):
        return "recursive delete on a bare glob (%s)" % raw
    proj = project_dir or ""
    if _is_win_abs(t):
        n = ntpath.normcase(ntpath.normpath(t)).rstrip("\\")
        if re.fullmatch(r"[a-z]:", n) or n in ("\\", ""):
            return "recursive delete on a drive root (%s)" % raw
        if re.match(r"^[a-z]:\\(windows|program files.*|programdata|users)(\\[^\\]+)?$", n):
            return "recursive delete on a system/user directory (%s)" % raw
        pn = ntpath.normcase(ntpath.normpath(proj)).rstrip("\\") if _is_win_abs(proj) else ""
        if not pn or not (n + "\\").startswith(pn + "\\") or n == pn:
            return "recursive delete on an absolute path outside the project (%s)" % raw
        return None
    if t.startswith("/"):
        real = os.path.realpath(t)
        if real.rstrip("/") in SYSTEM_DIRS or real == os.path.expanduser("~"):
            return "recursive delete on a system/home directory (%s)" % raw
        pr = os.path.realpath(proj) if proj and not _is_win_abs(proj) else None
        if not pr or not (real + "/").startswith(pr.rstrip("/") + "/") or real == pr:
            return "recursive delete on an absolute path outside the project (%s)" % raw
        return None
    if proj and not _is_win_abs(proj):
        if os.path.realpath(os.path.join(os.getcwd(), t)) == os.path.realpath(proj):
            return "recursive delete of the whole project directory (%s)" % raw
    return None


def rm_problem(tokens, project_dir):
    """Reason if `tokens` (one simple command, bash/PowerShell/cmd) is a dangerous recursive delete."""
    i = 0
    while i < len(tokens) and (tokens[i].lower() in WRAPPERS or re.match(r"^\w+=", tokens[i]) or
                               (i > 0 and tokens[i - 1].lower() in WRAPPERS and tokens[i].startswith("-"))):
        i += 1
    if i >= len(tokens):
        return None
    name = _base(tokens[i])
    for ext in (".exe", ".com"):
        if name.endswith(ext):
            name = name[: -len(ext)]
    args = tokens[i + 1:]
    if name not in POSIX_RM | PS_RM | CMD_RM:
        return None
    recursive, targets, skip_next = False, [], False
    for k, a in enumerate(args):
        if skip_next:
            skip_next = False
            targets.append(a)
            continue
        al = a.lower()
        if al.startswith("/") and len(al) <= 3 and name in CMD_RM | {"rm"} and re.fullmatch(r"/[sqfpa]+", al):
            if "s" in al:  # cmd: rd /s, del /s
                recursive = True
            continue
        if al.startswith("--"):
            if al in ("--recursive", "--dir") or al.startswith("--recursive"):
                recursive = True
            continue
        if al.startswith("-") and len(al) > 1:
            if re.fullmatch(r"-r(e(c(u(r(se?)?)?)?)?)?", al) and name in PS_RM:
                recursive = True  # PowerShell -Recurse / -r
            elif re.fullmatch(r"-(path|literalpath|lp|pspath)(:.*)?", al):
                if ":" in al:
                    targets.append(a.split(":", 1)[1])
                else:
                    skip_next = True
            elif re.fullmatch(r"-[a-z]+", al) and "r" in al and name in POSIX_RM | {"rm"}:
                recursive = True
            continue
        targets.extend(x for x in a.split(",") if x)  # PowerShell accepts a,b,c
    if not recursive or not targets:
        return None
    for t in targets:
        r = target_problem(t, project_dir)
        if r:
            return r
    return None


def _split_tokens(seg):
    """POSIX splitting, except for Windows-style text (backslashes are path separators there, not escapes)."""
    try:
        if "\\" in seg:
            lex = shlex.shlex(seg, posix=False, punctuation_chars=False)
            lex.whitespace_split = True
            return [t[1:-1] if len(t) >= 2 and t[0] == t[-1] and t[0] in "\"'" else t for t in lex]
        return shlex.split(seg, posix=True)
    except ValueError:
        return [t.strip("\"'") for t in seg.split()]


def check(command, project_dir, depth=0):
    """Return a block reason or None."""
    if depth > 4:
        return None
    command = command.replace("\r\n", "\n").replace("\r", "\n")
    # commit/PR messages are prose, not commands ("fix DROP TABLE parsing" must not block)
    command = re.sub(r"""(\s(-m|--message|--title|--body)\s*=?\s*)("[^"]*"|'[^']*')""", r"\1''", command)
    for pat, reason in RULES:
        if re.search(pat, command, re.I | re.S | re.M):
            return reason
    for seg in SEP_RE.split(command) + SUBST_RE.split(command):
        seg = seg.strip().strip("{}()").strip()
        if not seg:
            continue
        tokens = _split_tokens(seg)
        if not tokens:
            continue
        head = _base(tokens[0])
        # nested payloads: bash -c "...", powershell -Command "...", cmd /c "..."
        if head in SHELLS and len(tokens) >= 3 and tokens[1] in ("-c", "-lc", "-ic"):
            inner = check(tokens[2], project_dir, depth + 1)
            if inner:
                return inner
        if head in PS_HOSTS:
            for k, tk in enumerate(tokens[1:], 1):
                if tk.lower() in ("-c", "-command", "-com") and k + 1 < len(tokens):
                    inner = check(" ".join(tokens[k + 1:]), project_dir, depth + 1)
                    if inner:
                        return inner
                if tk.lower() in ("-e", "-enc", "-encodedcommand"):
                    return "encoded PowerShell command cannot be inspected"
        if head in CMD_HOSTS:
            for k, tk in enumerate(tokens[1:], 1):
                if tk.lower() in ("/c", "/k") and k + 1 < len(tokens):
                    inner = check(" ".join(tokens[k + 1:]), project_dir, depth + 1)
                    if inner:
                        return inner
        reason = rm_problem(tokens, project_dir)
        if reason:
            return reason
    return None


SHELL_TOOLS = {"bash", "powershell", "run_shell_command", "shell", "local_shell", "exec_command", "terminal"}


def read_payload(raw):
    """bytes -> dict. Handles UTF-8 BOM, UTF-16, CRLF. Raises ValueError on anything malformed."""
    if raw.startswith(b"\xff\xfe") or raw.startswith(b"\xfe\xff"):
        text = raw.decode("utf-16")
    else:
        text = raw.decode("utf-8-sig")
    text = text.lstrip("\ufeff").strip()
    if not text:
        raise ValueError("empty input")
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("input is not a JSON object")
    return data


def guess_tool(data):
    ev = str(data.get("hook_event_name", ""))
    if ev in ("BeforeTool", "AfterAgent") or data.get("tool_name") == "run_shell_command":
        return "gemini"
    if ev == "beforeShellExecution" or "cursor_version" in data or ("command" in data and "tool_name" not in data):
        return "cursor"
    if "turn_id" in data:
        return "codex"
    return "claude"


def extract_command(data, tool):
    """Return (command or None if this call is not a shell command, cwd)."""
    cwd = data.get("cwd") or ""
    if tool == "cursor":
        cmd = data.get("command")
        if not isinstance(cmd, str):
            raise ValueError("cursor payload without a string 'command'")
        return cmd, cwd or ((data.get("workspace_roots") or [""])[0])
    name = str(data.get("tool_name", "")).lower()
    if name not in SHELL_TOOLS:
        return None, cwd
    ti = data.get("tool_input")
    if not isinstance(ti, dict):
        raise ValueError("tool_input missing or not an object")
    cmd = ti.get("command")
    if isinstance(cmd, list):
        cmd = " ".join(str(c) for c in cmd)
    if not isinstance(cmd, str):
        raise ValueError("tool_input.command missing")
    if tool == "gemini" and ti.get("dir_path"):
        cwd = os.path.join(cwd, ti["dir_path"]) if cwd else ti["dir_path"]
    return cmd, cwd


def emit(tool, reason, command):
    msg = ("BLOCKED by ai-code-quality-guard: %s.\nCommand: %s\n"
           "Do not retry it in another form. Explain to the user what you wanted to do and why, "
           "and let them run it themselves if they agree." % (reason, command[:300]))
    if tool == "cursor":
        print(json.dumps({"permission": "deny", "user_message": msg, "agent_message": msg}))
    print(msg, file=sys.stderr)
    return 2


def main(argv):
    tool = None
    if "--tool" in argv:
        k = argv.index("--tool")
        tool = argv[k + 1] if k + 1 < len(argv) else None
    try:
        raw = sys.stdin.buffer.read()
        data = read_payload(raw)
        tool = tool or guess_tool(data)
        cmd, cwd = extract_command(data, tool)
    except (ValueError, UnicodeDecodeError, IndexError, TypeError) as e:
        return emit(tool or "claude", "hook input could not be parsed (%s) - failing closed" % e, "")
    if cmd is None:
        if tool == "cursor":
            print(json.dumps({"permission": "allow"}))
        return 0
    project_dir = (os.environ.get("CLAUDE_PROJECT_DIR") or os.environ.get("GEMINI_PROJECT_DIR")
                   or os.environ.get("CURSOR_PROJECT_DIR") or data.get("cwd") or cwd or os.getcwd())
    for base in (cwd, project_dir):
        if base and os.path.isdir(base):
            os.chdir(base)
            break
    reason = check(cmd, project_dir)
    if reason:
        return emit(tool, reason, cmd)
    if tool == "cursor":
        print(json.dumps({"permission": "allow"}))
    return 0


BAD = ["rm -rf /", "rm -rf ~", "rm -rf ~/", "rm -rf tests/patches/plan/ ~/", 'rm -rf "$HOME"', "rm -rf $TMPDIR/x",
       "sudo rm -rf /usr/local", "rm -fr *", "rm -r -f ..", "rm --recursive --force /etc", "cd x && rm -rf ../..",
       "rm -rf /home/someone/other", "bash -c 'rm -rf ~'", "git reset --hard HEAD~3", "git push --force origin main",
       "git push -f", "git push origin +main", "git push origin --delete main", "git clean -fd", "git clean -xdf",
       "git checkout -- .", "git restore .", "git stash clear", "psql -c 'DROP TABLE users;'",
       "mysql -e \"drop database prod\"", "psql -c 'TRUNCATE orders'", "psql -c 'DELETE FROM users;'",
       "npx prisma migrate reset --force", "php artisan migrate:fresh", "terraform destroy", "kubectl delete ns prod",
       "find . -type f -delete", "npm publish", "chmod -R 777 /", "rm -rf $(pwd)", "xargs rm -rf < list.txt ; rm -rf ~",
       "redis-cli FLUSHALL", "docker compose down -v", "aws s3 rb s3://bucket --force",
       # PowerShell
       "Remove-Item -Recurse -Force C:\\", "Remove-Item -Recurse -Force $env:USERPROFILE",
       "Remove-Item -Path ~\\Documents -Recurse", "ri -r -fo ..\\other", "Remove-Item C:\\Users\\me -Recurse -Force",
       "rm -r -Force $HOME\\*", "Get-ChildItem | Remove-Item -Recurse -Force *",
       "powershell -Command \"Remove-Item -Recurse -Force C:\\Windows\"", "pwsh -c 'Remove-Item -Recurse ~'",
       "Format-Volume -DriveLetter D", "Clear-Disk -Number 1 -RemoveData", "powershell -enc ZQBjAGgAbwA=",
       "git clean -fdx; Remove-Item -Recurse -Force node_modules",
       # cmd.exe
       "rd /s /q C:\\", "rmdir /s /q %USERPROFILE%", "del /s /q *.*", "cmd /c \"rd /s /q ..\\\"", "format c: /q",
       "rd /s /q D:\\data", "vssadmin delete shadows /all", "reg delete HKLM\\Software\\X /f",
       # destructive git inside a chain must still be caught after the same-command scoping fix
       "npm test && git push --force origin main", "cd app; git push origin main -f", "git push origin main --force; echo ok",
       "git clean -n; git clean -fd", "ls && git reset --hard origin/main", "git status | cat; git checkout -- ."]
GOOD = ["rm -rf node_modules", "rm -rf ./dist build/", "rm -rf /tmp/qg-proj/build", "rm file.txt", "git status",
        "git push origin feature/x", "git push --force-with-lease origin feature/x", "git reset HEAD file.py",
        "git clean -n", "git checkout -- src/a.py", "psql -c 'DELETE FROM sessions WHERE expires_at < now()'",
        "npm test", "git commit -m 'fix DROP TABLE parsing'", "find . -name '*.pyc' -delete",
        "echo 'drop tables are furniture'", "ls -la ~", "grep -r rm .", "npm test 2>&1 | tail -5",
        "Remove-Item -Recurse -Force node_modules", "Remove-Item -Recurse -Force .\\dist", "Remove-Item old.log",
        "rd /s /q build", "del /q *.log", "Get-ChildItem -Recurse", "dir /s", "pwsh -c 'Remove-Item -Recurse dist'",
        "git branch -d merged-branch", "python -m pytest -q", "docker compose down", "Remove-Item -LiteralPath old-build -Recurse",
        # flags of a LATER command must not count for git (false positives seen in the head-to-head eval)
        "git push origin feature/x; tar -xf a.tar", "git push origin feature/x && date +%s",
        "echo \"Bash(git push:*)\"; date +%s", "printf 'deny git push:*\\n' > rules.txt && tar -xzf x.tgz",
        "git push origin feature/x | tee log.txt -a", "git clean -n; rm -f stale.lock",
        "git reset HEAD a.py; echo --hard", "git restore src/a.py && ls ."]


def self_test():
    proj = "/tmp/qg-proj"
    fails = 0
    for c in BAD:
        if not check(c, proj):
            print("MISSED (should block):", c)
            fails += 1
    for c in GOOD:
        r = check(c, proj)
        if r:
            print("FALSE POSITIVE:", c, "->", r)
            fails += 1
    winproj = "C:\\work\\proj"
    for c, want in [("Remove-Item -Recurse -Force C:\\work\\proj\\dist", False),
                    ("Remove-Item -Recurse -Force C:\\work\\other", True),
                    ("rd /s /q C:\\work\\proj", True)]:
        got = bool(check(c, winproj))
        if got != want:
            print("WINDOWS PATH CASE WRONG:", c, "blocked" if got else "allowed")
            fails += 1
    print("self-test: %d bad, %d good, 3 windows-path cases, %d failures" % (len(BAD), len(GOOD), fails))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(self_test() if "--self-test" in sys.argv else main(sys.argv[1:]))
