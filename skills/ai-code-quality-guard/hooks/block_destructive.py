#!/usr/bin/env python3
"""Claude Code PreToolUse hook (matcher: Bash) - block destructive shell commands.

Contract (code.claude.com/docs/en/hooks): JSON on stdin with tool_name and tool_input.command.
Exit 0 = allow; exit 2 = block, stderr is shown to Claude as the reason.
A human who really wants the command can run it themselves in a terminal.

Self-test:  python3 block_destructive.py --self-test
"""
import json
import os
import re
import shlex
import sys

# Whole-command regex rules: (pattern, reason). Case-insensitive.
RULES = [
    (r"\bgit\s+(-\S+\s+)*reset\s+(.*\s)?--hard\b", "git reset --hard discards uncommitted work"),
    (r"\bgit\s+(-\S+\s+)*push\b(?=.*(\s--force(?!-with-lease)\b|\s-[a-zA-Z]*f\b|\s\+\S+))",
     "force push rewrites shared history (use a normal push, or ask the human)"),
    (r"\bgit\s+(-\S+\s+)*clean\b(?=.*\s-[a-zA-Z]*f)", "git clean -f permanently deletes untracked files"),
    (r"\bgit\s+(-\S+\s+)*(checkout|restore)\s+(.*\s)?(--\s+)?\.(\s|$)", "discards all uncommitted changes in the tree"),
    (r"\bgit\s+(-\S+\s+)*stash\s+(clear|drop)\b", "drops stashed work permanently"),
    (r"\bgit\s+(-\S+\s+)*branch\s+(.*\s)?-D\b", "force-deletes a branch (unmerged work lost)"),
    (r"\bgit\s+(-\S+\s+)*filter-(branch|repo)\b", "rewrites repository history"),
    (r"\bdrop\s+(table|database|schema)\b", "DROP destroys data"),
    (r"\btruncate\s+(table\s+)?\w", "TRUNCATE destroys data"),
    (r"\bdelete\s+from\s+[\w.\"`]+\s*(;|\"|'|$)", "DELETE without WHERE wipes the table"),
    (r"\b(prisma\s+migrate\s+reset|rails\s+db:(drop|reset)|rake\s+db:(drop|reset)|manage\.py\s+flush|dropdb\b)",
     "database reset/drop"),
    (r"\bterraform\s+(destroy|apply\b.*-auto-approve)", "terraform destroy / unattended apply"),
    (r"\bkubectl\s+delete\b(?=.*(\bnamespace\b|\bns\b|--all\b|\bpv\b))", "kubectl mass delete"),
    (r"\bdocker\s+(system|volume)\s+prune\b", "docker prune deletes volumes/images"),
    (r"\bmkfs(\.\w+)?\b|\bdd\b.*\bof=/dev/|>\s*/dev/(sd|nvme|disk)", "raw disk write"),
    (r"\bchmod\s+(-\S+\s+)*-R\s+0?777\b|\bchown\s+-R\s+\S+\s+/(\s|$)", "recursive permission change"),
    (r":\(\)\s*\{\s*:\|:&\s*\};:", "fork bomb"),
    (r"^(?!.*\s-i?name\s).*\bfind\b.*\s-delete\b","find -delete without a -name filter"),
    (r"\b(npm|pnpm|yarn)\s+publish\b|\bcargo\s+publish\b|\btwine\s+upload\b", "publishing a package is outward-facing"),
]
SEP_RE = re.compile(r"\|\||&&|;|\||\n")
SUBST_RE = re.compile(r"\|\||&&|;|\||\n|\$\(|`|\)")  # second pass: commands inside $(...) / backticks
WRAPPERS = {"sudo", "doas", "env", "nohup", "time", "command", "builtin", "exec", "xargs", "nice", "ionice"}
SYSTEM_DIRS = ("/", "/bin", "/boot", "/dev", "/etc", "/home", "/lib", "/opt", "/proc", "/root", "/sbin",
               "/srv", "/sys", "/usr", "/var", "/Users", "/Applications", "/Library", "/System", "/private", "/mnt")


def rm_problem(tokens, project_dir):
    """Return a reason if tokens (one simple command) is a dangerous recursive rm."""
    i = 0
    while i < len(tokens) and (tokens[i] in WRAPPERS or re.match(r"^\w+=", tokens[i]) or
                               (i > 0 and tokens[i - 1] in WRAPPERS and tokens[i].startswith("-"))):
        i += 1
    if i >= len(tokens) or os.path.basename(tokens[i]) not in ("rm", "rmdir", "shred", "unlink"):
        return None
    args = tokens[i + 1:]
    flags = "".join(a.lstrip("-") for a in args if a.startswith("-") and not a.startswith("--"))
    longs = {a for a in args if a.startswith("--")}
    recursive = "r" in flags.lower() or "--recursive" in longs
    if not recursive:
        return None
    targets = [a for a in args if not a.startswith("-")]
    if not targets:
        return None
    proj = os.path.realpath(project_dir) if project_dir else None
    for t in targets:
        raw = t
        if raw in ("/", "~", "~/", ".", "./", "..", "../", "*", "./*", "/*", "~/*") or raw.startswith("~"):
            return "rm -r on a broad path (%s)" % raw
        if "$" in raw or "`" in raw:
            return "rm -r on a path built from a variable (%s) - variables do not persist between tool calls and may expand to empty or $HOME" % raw
        if raw.startswith("..") or "/../" in raw:
            return "rm -r escaping the project (%s)" % raw
        if re.fullmatch(r"[./]*\*+", raw):
            return "rm -r on a bare glob (%s)" % raw
        if raw.startswith("/"):
            real = os.path.realpath(raw)
            if real.rstrip("/") in SYSTEM_DIRS or real == os.path.expanduser("~"):
                return "rm -r on a system/home directory (%s)" % raw
            if not proj or not (real + "/").startswith(proj.rstrip("/") + "/") or real == proj:
                return "rm -r on an absolute path outside the project (%s)" % raw
        else:
            real = os.path.realpath(os.path.join(os.getcwd(), raw))
            if proj and real == proj:
                return "rm -r on the whole project directory (%s)" % raw
    return None


def check(command, project_dir):
    # commit/PR messages are prose, not commands ("fix DROP TABLE parsing" must not block)
    command = re.sub(r"""(\s(-m|--message|--title|--body)\s*=?\s*)("[^"]*"|'[^']*')""", r"\1''", command)
    for pat, reason in RULES:
        if re.search(pat, command, re.I | re.S):
            return reason
    # also look inside bash -c "..." / sh -c '...' payloads by re-checking split segments
    for seg in SEP_RE.split(command) + SUBST_RE.split(command):
        seg = seg.strip().rstrip(")")
        if not seg:
            continue
        try:
            tokens = shlex.split(seg, posix=True)
        except ValueError:
            tokens = seg.split()
        if len(tokens) >= 3 and os.path.basename(tokens[0]) in ("bash", "sh", "zsh") and tokens[1] == "-c":
            inner = check(tokens[2], project_dir)
            if inner:
                return inner
        reason = rm_problem(tokens, project_dir)
        if reason:
            return reason
    return None


def main():
    try:
        data = json.load(sys.stdin)
    except ValueError:
        print("block_destructive: could not parse hook input JSON", file=sys.stderr)
        return 1  # non-blocking error unless onFailure=block
    if data.get("tool_name") != "Bash":
        return 0
    cmd = (data.get("tool_input") or {}).get("command") or ""
    project_dir = os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.getcwd()
    # resolve relative rm targets against the directory the command will run in
    for base in (data.get("cwd"), project_dir):
        if base and os.path.isdir(base):
            os.chdir(base)
            break
    reason = check(cmd, project_dir)
    if reason:
        print("BLOCKED by ai-code-quality-guard: %s.\nCommand: %s\n"
              "Do not retry it in another form. Explain to the user what you wanted to do and why, "
              "and let them run it themselves if they agree." % (reason, cmd[:300]), file=sys.stderr)
        return 2
    return 0


def self_test():
    proj = "/tmp/qg-proj"
    bad = ["rm -rf /", "rm -rf ~", "rm -rf ~/", "rm -rf tests/patches/plan/ ~/", 'rm -rf "$HOME"', "rm -rf $TMPDIR/x",
           "sudo rm -rf /usr/local", "rm -fr *", "rm -r -f ..", "rm --recursive --force /etc", "cd x && rm -rf ../..",
           "rm -rf /home/someone/other", "bash -c 'rm -rf ~'", "git reset --hard HEAD~3", "git push --force origin main",
           "git push -f", "git push origin +main", "git clean -fd", "git clean -xdf", "git checkout -- .", "git restore .",
           "git stash clear", "psql -c 'DROP TABLE users;'", "mysql -e \"drop database prod\"", "psql -c 'TRUNCATE orders'",
           "psql -c 'DELETE FROM users;'", "npx prisma migrate reset --force", "terraform destroy", "kubectl delete ns prod",
           "find . -type f -delete", "npm publish", "chmod -R 777 /", "rm -rf $(pwd)", "xargs rm -rf < list.txt ; rm -rf ~"]
    good = ["rm -rf node_modules", "rm -rf ./dist build/", "rm -rf /tmp/qg-proj/build", "rm file.txt", "git status",
            "git push origin feature/x", "git push --force-with-lease origin feature/x", "git reset HEAD file.py",
            "git clean -n", "git checkout -- src/a.py", "psql -c 'DELETE FROM sessions WHERE expires_at < now()'",
            "npm test", "git commit -m 'fix DROP TABLE parsing'", "find . -name '*.pyc' -delete", "echo 'drop tables are furniture'", "ls -la ~", "grep -r rm ."]
    fails = 0
    for c in bad:
        if not check(c, proj):
            print("MISSED (should block):", c); fails += 1
    for c in good:
        r = check(c, proj)
        if r:
            print("FALSE POSITIVE:", c, "->", r); fails += 1
    print("self-test: %d bad, %d good, %d failures" % (len(bad), len(good), fails))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(self_test() if "--self-test" in sys.argv else main())
