#!/usr/bin/env python3
"""pre_compact.py - Claude Code PreCompact hook (stdlib only, any OS). Never blocks.

Contract (code.claude.com/docs/en/hooks, checked 2026-12-20): matchers `manual` (/compact) and `auto`; input adds
`trigger` and `custom_instructions`; on exit 0 without a block, stdout becomes instructions for the compaction
summary (keep it < 10,000 chars). Exit 2 or {"decision": "block"} would block compaction - and blocking an auto
compaction that recovers from a context-limit error fails the request - so this hook always exits 0.

It prints what the summary must keep (goal, criteria, decisions, failed attempts, next step, verify commands)
plus a reminder to rewrite the branch handoff note, naming its path when one exists.

  settings.json: "PreCompact": [{"matcher": "manual|auto", "hooks": [{"type": "command",
                   "command": "python3 \"<skill>/hooks/pre_compact.py\"", "timeout": 10}]}]
Usage: pre_compact.py [--self-test]       QG_HANDOFF_PRECOMPACT=0 turns it off.
"""
import json
import os
import sys

sys.dont_write_bytecode = True  # importing session_context must not leave __pycache__ in the plugin folder
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

INSTRUCTIONS = """Compaction instructions (ai-code-quality-guard): keep these verbatim or near-verbatim, drop raw tool output.
- The user's goal, acceptance criteria and every constraint or correction the user gave (scope, files not to touch, permissions).
- Decisions made and why; approaches tried and why they failed (so they are not retried).
- Exact current state: files and functions being changed, what is half-done, what is broken right now.
- The single next step.
- Verify commands and their LAST results (pass/fail summary line); which checks were not run yet.
- Unresolved errors with their key message lines; open questions for the user.
After compaction, first rewrite the branch handoff note (%s) with this state if the work is unfinished, then continue."""


def note_path(cwd):
    try:
        import session_context as sc
        root = sc.find_root(cwd)
        found = sc.handoff_note(root)
        if found:
            return found[0]
        branch, _ = sc.git_head(root)
        if branch:
            import re
            return "docs/agent/handoff/%s.md" % (re.sub(r"[^A-Za-z0-9._-]+", "-", branch).strip("-") or "branch")
    except Exception:
        pass
    return "docs/agent/handoff/<branch>.md"


def main():
    if os.environ.get("QG_HANDOFF_PRECOMPACT") == "0":
        return 0
    cwd = os.environ.get("CLAUDE_PROJECT_DIR") or os.getcwd()
    try:
        raw = sys.stdin.buffer.read() if not sys.stdin.isatty() else b""
        data = json.loads(raw.decode("utf-8-sig")) if raw.strip() else {}
        if isinstance(data, dict) and data.get("cwd"):
            cwd = data["cwd"]
    except Exception:
        pass  # malformed payload: still print the instructions
    print(INSTRUCTIONS % note_path(cwd))
    return 0


def self_test():
    import subprocess
    import tempfile
    fails, n = [], 0
    base = tempfile.mkdtemp(prefix="qg-precompact-")
    d = os.path.join(base, "repo")
    os.makedirs(d)
    for a in (["init", "-q", "-b", "feat/a"], ["config", "user.email", "t@example.com"], ["config", "user.name", "t"]):
        subprocess.run(["git"] + a, cwd=d, capture_output=True)
    payload = {"session_id": "s", "cwd": d, "hook_event_name": "PreCompact", "trigger": "auto", "custom_instructions": None}
    env = dict(os.environ)
    env.pop("CLAUDE_PROJECT_DIR", None)
    for name, data in (("json", json.dumps(payload).encode()), ("empty", b""), ("garbage", b"not json"),
                       ("bom", b"\xef\xbb\xbf" + json.dumps(dict(payload, trigger="manual", custom_instructions="keep x")).encode())):
        p = subprocess.run([sys.executable, os.path.abspath(__file__)], input=data, capture_output=True, cwd=base, env=env)
        out = p.stdout.decode()
        n += 1
        if p.returncode != 0:
            fails.append("%s: exit %s (must never block)" % (name, p.returncode))
        if "next step" not in out or "handoff note" not in out or len(out) >= 10_000 or '"decision"' in out:
            fails.append("%s: bad stdout %r" % (name, out[:200]))
        if name == "json" and "docs/agent/handoff/feat-a.md" not in out:
            fails.append("json: branch note path missing: %r" % out[-200:])
    n += 1
    p = subprocess.run([sys.executable, os.path.abspath(__file__)], input=b"", capture_output=True, env=dict(env, QG_HANDOFF_PRECOMPACT="0"))
    if p.returncode != 0 or p.stdout.strip():
        fails.append("QG_HANDOFF_PRECOMPACT=0 should print nothing")
    for f in fails:
        print("FAIL", f)
    print("pre_compact self-test: %d cases, %d failures  [%s]" % (n, len(fails), base))
    return 1 if fails else 0


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        sys.exit(self_test())
    try:
        sys.exit(main())
    except Exception:
        sys.exit(0)  # never block compaction
