#!/usr/bin/env python3
"""Stop / AfterAgent hook - do not let the agent finish while tests fail or the diff has HIGH red flags.

Python 3.8+ stdlib; Linux, macOS and Windows (no bash needed).
  --tool claude   Claude Code Stop        block = exit 2, reason on stderr (fed back to the agent)
  --tool codex    Codex Stop              block = exit 2, reason on stderr; pass = "{}" on stdout
  --tool cursor   Cursor stop             block = {"followup_message": reason} on stdout (auto-submitted)
  --tool gemini   Gemini CLI AfterAgent   block = exit 2, reason on stderr (agent retries)
Without --tool the format is guessed from the payload.

Config (environment variables):
  QG_TEST_CMD       (or --test-cmd "<cmd>") command that runs the checks, e.g. "npm test --silent", "pytest -q", "go test ./...".
                    Runs through the OS shell (cmd.exe on Windows). Unset = scanner only.
  QG_TEST_TIMEOUT   seconds (default 300).     QG_SCAN_BASE   base ref for scan_diff.py (default HEAD).
  QG_SCAN_EXCLUDE   comma-separated globs the scanner skips.
  QG_STOP_ONCE=1    allow the stop whenever the agent was already sent back once (less strict).
  QG_DISABLE=1      turn the gate off.
  QG_HANDOFF=1      opt-in: once per state, ask the agent to rewrite the branch handoff note (docs/agent/handoff/<branch>.md
                    or .agent/handoff/<branch>.md) when the tree has changes newer than the note (or no note exists).
                    Skipped when stop_hook_active/loop_count is set, so it never loops; "no handoff needed" is a valid answer.
Behaviour: no changes in the git tree -> allow (Q&A turn). A state that already passed is cached.
If this hook blocked a state and the agent stops again without changing anything, the stop is allowed:
the agent is expected to have explained the blocker (e.g. it needs a user decision).
Malformed input -> allow with a warning (a Stop gate that traps the session is worse than none).

Self-test:  python3 stop_quality_gate.py --self-test
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
SCANNER = os.environ.get("QG_SCANNER") or os.path.join(HERE, "..", "scripts", "scan_diff.py")


def run(args, cwd, timeout=None, shell=False):
    return subprocess.run(args, cwd=cwd, capture_output=True, timeout=timeout, shell=shell)


def read_payload(raw):
    if raw.startswith(b"\xff\xfe") or raw.startswith(b"\xfe\xff"):
        text = raw.decode("utf-16")
    else:
        text = raw.decode("utf-8-sig", errors="replace")
    text = text.lstrip("\ufeff").strip()
    data = json.loads(text) if text else {}
    return data if isinstance(data, dict) else {}


def guess_tool(data):
    ev = str(data.get("hook_event_name", ""))
    if ev == "AfterAgent" or "prompt_response" in data:
        return "gemini"
    if ev == "stop" or "loop_count" in data or "cursor_version" in data:
        return "cursor"
    if "turn_id" in data:
        return "codex"
    return "claude"


def fingerprint(cwd):
    h = hashlib.sha1()
    d = run(["git", "diff", "HEAD", "--binary"], cwd)
    if d.returncode != 0:  # no commits yet
        d = run(["git", "diff", "--cached", "--binary"], cwd)
        h.update(d.stdout)
        d = run(["git", "diff", "--binary"], cwd)
    h.update(d.stdout)
    untracked = run(["git", "ls-files", "--others", "--exclude-standard", "-z"], cwd).stdout.split(b"\0")
    for f in sorted(u for u in untracked if u):
        h.update(f)
        try:
            with open(os.path.join(cwd, f.decode("utf-8", "replace")), "rb") as fh:
                h.update(fh.read(2_000_000))
        except OSError:
            pass
    h.update(("%s|%s" % (os.environ.get("QG_TEST_CMD", ""), os.environ.get("QG_SCAN_BASE", ""))).encode())
    return h.hexdigest()


def tail(b, n=60):
    lines = b.decode("utf-8", "replace").replace("\r\n", "\n").splitlines()
    return "\n".join(lines[-n:])


def evaluate(cwd):
    """Return a report string ('' when everything passed)."""
    report = []
    if os.path.isfile(SCANNER):
        args = [sys.executable, SCANNER] + ([os.environ["QG_SCAN_BASE"]] if os.environ.get("QG_SCAN_BASE") else [])
        p = run(args, cwd)
        if p.returncode == 1:
            report.append("## scan_diff.py found HIGH-severity red flags\n" + tail(p.stdout + p.stderr, 80))
        elif p.returncode not in (0, 1):
            report.append("## scan_diff.py could not run (exit %d)\n%s" % (p.returncode, tail(p.stderr, 20)))
    cmd = os.environ.get("QG_TEST_CMD", "").strip()
    if cmd:
        to = int(os.environ.get("QG_TEST_TIMEOUT", "300") or 300)
        try:
            p = run(cmd, cwd, timeout=to, shell=True)
            if p.returncode != 0:
                report.append("## Test command failed: `%s` (exit %d). Last 60 lines:\n%s"
                              % (cmd, p.returncode, tail(p.stdout + p.stderr)))
        except subprocess.TimeoutExpired:
            report.append("## Test command timed out after %ss: `%s`" % (to, cmd))
    return "\n\n".join(report)


def handoff_nudge(cwd):
    """'' or a one-time request to update the handoff note (QG_HANDOFF=1 only)."""
    if os.environ.get("QG_HANDOFF") != "1":
        return ""
    try:
        sys.dont_write_bytecode = True  # no __pycache__ in the plugin folder
        sys.path.insert(0, HERE)
        import session_context as sc
        out = run(["git", "status", "--porcelain", "-z", "--untracked-files=all"], cwd).stdout.decode("utf-8", "replace")
        paths = [e[3:] for e in out.split("\0") if len(e) > 3 and e[2] == " "]
        paths = [p for p in paths if not p.startswith(("docs/agent/handoff/", ".agent/handoff/"))]
        mtimes = [os.path.getmtime(os.path.join(cwd, p)) for p in paths if os.path.exists(os.path.join(cwd, p))]
        if not mtimes:
            return ""
        found = sc.handoff_note(cwd)
        if found and os.path.getmtime(os.path.join(cwd, found[0])) >= max(mtimes):
            return ""
        branch, _ = sc.git_head(cwd)
        path = found[0] if found else "docs/agent/handoff/%s.md" % re.sub(r"[^A-Za-z0-9._-]+", "-", branch or "branch").strip("-")
    except Exception:
        return ""
    return ("ai-code-quality-guard (QG_HANDOFF=1): your changes are newer than the handoff note %s%s. If the work is unfinished "
            "or another agent/person will continue it, rewrite that note now (goal, state, next step, verify command, decisions; "
            "template in the skill's actions/handoff.md). If the task is complete, reply 'no handoff needed' and stop."
            % (path, "" if found else " (none exists)"))


def respond(tool, block_msg):
    """Emit the tool-specific response. block_msg '' means allow."""
    if not block_msg:
        if tool == "codex":
            print("{}")
        elif tool == "cursor":
            print("{}")
        return 0
    if tool == "cursor":
        print(json.dumps({"followup_message": block_msg}))
        return 0
    print(block_msg, file=sys.stderr)
    return 2


def main(argv):
    tool = None
    if "--tool" in argv:
        k = argv.index("--tool")
        tool = argv[k + 1] if k + 1 < len(argv) else None
    if "--test-cmd" in argv:  # cross-platform alternative to the QG_TEST_CMD env var
        k = argv.index("--test-cmd")
        if k + 1 < len(argv):
            os.environ["QG_TEST_CMD"] = argv[k + 1]
    try:
        data = read_payload(sys.stdin.buffer.read())
    except (ValueError, UnicodeDecodeError) as e:
        print("stop_quality_gate: could not parse hook input (%s); allowing stop" % e, file=sys.stderr)
        data = {}
    tool = tool or guess_tool(data)
    if os.environ.get("QG_DISABLE") == "1":
        return respond(tool, "")
    active = bool(data.get("stop_hook_active")) or int(data.get("loop_count") or 0) > 0
    roots = data.get("workspace_roots") or []
    cwd = (os.environ.get("CLAUDE_PROJECT_DIR") or os.environ.get("GEMINI_PROJECT_DIR") or data.get("cwd")
           or (roots[0] if roots else "") or os.getcwd())
    if not os.path.isdir(cwd):
        return respond(tool, "")
    top = run(["git", "rev-parse", "--show-toplevel"], cwd)
    if top.returncode != 0:
        return respond(tool, "")
    cwd = top.stdout.decode().strip()
    if not run(["git", "status", "--porcelain"], cwd).stdout.strip():
        return respond(tool, "")  # nothing changed -> Q&A turn
    if active and os.environ.get("QG_STOP_ONCE") == "1":
        return respond(tool, "")
    fp = fingerprint(cwd)
    cache_dir = os.path.join(tempfile.gettempdir(), "ai-code-quality-guard")
    os.makedirs(cache_dir, exist_ok=True)
    key = os.path.join(cache_dir, hashlib.sha1(os.path.realpath(cwd).encode()).hexdigest()[:16])

    def read(path):
        try:
            with open(path) as fh:
                return fh.read()
        except OSError:
            return ""

    def write(path, value):
        try:
            with open(path, "w") as fh:
                fh.write(value)
        except OSError:
            pass

    def allow():
        if not active and read(key + ".handoff") != fp:
            nudge = handoff_nudge(cwd)
            if nudge:
                write(key + ".handoff", fp)
                return respond(tool, nudge)
        return respond(tool, "")

    if read(key + ".ok") == fp:
        return allow()
    if active and read(key + ".blocked") == fp:
        return respond(tool, "")  # already blocked this exact state; agent chose to report, not loop
    report = evaluate(cwd)
    if report:
        write(key + ".blocked", fp)
        msg = ("ai-code-quality-guard: the task is NOT done.\n\n" + report + "\n\n"
               "Fix the root cause in production code. Do not edit, skip or weaken tests, and do not add "
               "suppressions or catch-all handlers to get green. If a finding is a false positive or the fix needs "
               "a decision from the user, say so explicitly in your reply instead of claiming success.")
        return respond(tool, msg)
    write(key + ".ok", fp)
    return allow()


def self_test():
    """Build throwaway git repos and check the gate for every tool format."""
    fails = 0
    base = tempfile.mkdtemp(prefix="qg-stop-selftest-")

    def mkrepo(name):
        d = os.path.join(base, name)
        os.makedirs(d)
        for a in (["init", "-q"], ["config", "user.email", "t@example.com"], ["config", "user.name", "t"]):
            run(["git"] + a, d)
        with open(os.path.join(d, "app.py"), "w") as fh:
            fh.write("def f():\n    return 1\n")
        run(["git", "add", "-A"], d)
        run(["git", "commit", "-qm", "base"], d)
        return d

    def call(d, payload, env):
        e = dict(os.environ, **env)
        e.pop("CLAUDE_PROJECT_DIR", None)
        e.pop("GEMINI_PROJECT_DIR", None)
        p = subprocess.run([sys.executable, os.path.abspath(__file__)] + payload[1], input=payload[0], cwd=d,
                           capture_output=True, env=e)
        return p.returncode, p.stdout.decode(), p.stderr.decode()

    py = '"%s" -c "import sys; sys.exit(%%d)"' % sys.executable
    cases = 0
    for tool in ("claude", "codex", "cursor", "gemini"):
        d = mkrepo(tool)
        pl = {"cwd": d, "hook_event_name": {"claude": "Stop", "codex": "Stop", "cursor": "stop", "gemini": "AfterAgent"}[tool]}
        payload = (json.dumps(pl).encode(), ["--tool", tool])
        # 1) clean tree -> allow without running tests
        rc, out, err = call(d, payload, {"QG_TEST_CMD": py % 1})
        cases += 1
        if rc != 0 or "followup_message" in out:
            print("FAIL %s clean tree should allow: rc=%s out=%s err=%s" % (tool, rc, out, err)); fails += 1
        # 2) change + failing tests -> block
        with open(os.path.join(d, "app.py"), "a") as fh:
            fh.write("def g():\n    return 2\n")
        rc, out, err = call(d, payload, {"QG_TEST_CMD": py % 3})
        blocked = ("followup_message" in out) if tool == "cursor" else (rc == 2 and "NOT done" in err)
        cases += 1
        if not blocked:
            print("FAIL %s failing tests should block: rc=%s out=%s err=%s" % (tool, rc, out[:200], err[:200])); fails += 1
        # 3) same state, agent stopped again without changes -> allow (no loop)
        pl2 = dict(pl, stop_hook_active=True, loop_count=1)
        rc, out, err = call(d, (json.dumps(pl2).encode(), ["--tool", tool]), {"QG_TEST_CMD": py % 3})
        cases += 1
        if rc != 0 or "followup_message" in out:
            print("FAIL %s repeated stop on same blocked state should allow" % tool); fails += 1
        # 4) passing tests -> allow
        rc, out, err = call(d, payload, {"QG_TEST_CMD": py % 0})
        cases += 1
        if rc != 0 or "followup_message" in out:
            print("FAIL %s passing tests should allow: rc=%s err=%s" % (tool, rc, err[:200])); fails += 1
        # 5) HIGH scanner finding (empty except) -> block even with passing tests
        with open(os.path.join(d, "app.py"), "a") as fh:
            fh.write("def h():\n    try:\n        return 1/0\n    except Exception:\n        pass\n")
        rc, out, err = call(d, payload, {"QG_TEST_CMD": py % 0})
        blocked = ("followup_message" in out) if tool == "cursor" else (rc == 2 and "scan_diff" in err)
        cases += 1
        if not blocked:
            print("FAIL %s scanner HIGH should block: rc=%s out=%s err=%s" % (tool, rc, out[:200], err[:300])); fails += 1
    # 6) --test-cmd flag works like QG_TEST_CMD
    d = mkrepo("flag")
    with open(os.path.join(d, "app.py"), "a") as fh:
        fh.write("def g():\n    return 2\n")
    rc, out, err = call(d, (json.dumps({"cwd": d}).encode(), ["--tool", "claude", "--test-cmd", py % 4]), {"QG_TEST_CMD": ""})
    cases += 1
    if rc != 2 or "exit 4" not in err:
        print("FAIL --test-cmd flag not used: rc=%s err=%s" % (rc, err[:200])); fails += 1
    # 7) BOM + CRLF payload and garbage payload must not crash
    d = mkrepo("bom")
    rc, out, err = call(d, (b"\xef\xbb\xbf" + json.dumps({"cwd": d}).encode() + b"\r\n", ["--tool", "claude"]), {})
    cases += 1
    if rc != 0:
        print("FAIL BOM payload: rc=%s err=%s" % (rc, err)); fails += 1
    rc, out, err = call(d, (b"not json", ["--tool", "claude"]), {})
    cases += 1
    if rc != 0:
        print("FAIL garbage payload should allow with warning: rc=%s" % rc); fails += 1
    # 8) QG_HANDOFF=1: nudge once when changes are newer than the note; never when stop_hook_active; quiet when off/fresh
    d = mkrepo("handoff")
    run(["git", "checkout", "-q", "-b", "feat/x"], d)
    with open(os.path.join(d, "app.py"), "a") as fh:
        fh.write("def g():\n    return 2\n")
    pl = json.dumps({"cwd": d, "hook_event_name": "Stop"}).encode()
    rc, out, err = call(d, (pl, ["--tool", "claude"]), {"QG_TEST_CMD": "", "QG_HANDOFF": ""})
    cases += 1
    if rc != 0:
        print("FAIL handoff off: should allow (rc=%s %s)" % (rc, err[:200])); fails += 1
    rc, out, err = call(d, (json.dumps({"cwd": d, "stop_hook_active": True}).encode(), ["--tool", "claude"]), {"QG_TEST_CMD": "", "QG_HANDOFF": "1"})
    cases += 1
    if rc != 0:
        print("FAIL handoff: stop_hook_active must allow (rc=%s %s)" % (rc, err[:200])); fails += 1
    rc, out, err = call(d, (pl, ["--tool", "claude"]), {"QG_TEST_CMD": "", "QG_HANDOFF": "1"})
    cases += 1
    if rc != 2 or "docs/agent/handoff/feat-x.md" not in err:
        print("FAIL handoff: missing note should nudge (rc=%s %s)" % (rc, err[:300])); fails += 1
    rc, out, err = call(d, (pl, ["--tool", "claude"]), {"QG_TEST_CMD": "", "QG_HANDOFF": "1"})
    cases += 1
    if rc != 0:
        print("FAIL handoff: second stop on same state must allow (rc=%s)" % rc); fails += 1
    with open(os.path.join(d, "app.py"), "a") as fh:
        fh.write("def h():\n    return 3\n")
    os.makedirs(os.path.join(d, "docs", "agent", "handoff"))
    with open(os.path.join(d, "docs", "agent", "handoff", "feat-x.md"), "w") as fh:
        fh.write("# Handoff: x\n")
    rc, out, err = call(d, (pl, ["--tool", "claude"]), {"QG_TEST_CMD": "", "QG_HANDOFF": "1"})
    cases += 1
    if rc != 0:
        print("FAIL handoff: fresh note should allow (rc=%s %s)" % (rc, err[:200])); fails += 1
    print("stop gate self-test: %d cases (4 tools), %d failures  [temp repos in %s]" % (cases, fails, base))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(self_test() if "--self-test" in sys.argv else main(sys.argv[1:]))
