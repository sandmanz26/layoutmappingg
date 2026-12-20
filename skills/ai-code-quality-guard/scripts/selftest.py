#!/usr/bin/env python3
"""Run every deterministic test of this skill and prove the hooks fire for each tool's payload format.

    python3 scripts/selftest.py          (Windows: py -3 scripts\\selftest.py)

Exit 0 only if all suites pass. Uses throwaway git repos in the system temp dir (set TMPDIR/TEMP to move them).
This proves the scripts behave; it does NOT prove your agent tool calls them - do one live check per tool
(see actions/setup.md step 8).
"""
import json
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.dirname(HERE)
BLOCK = os.path.join(SKILL, "hooks", "block_destructive.py")
STOP = os.path.join(SKILL, "hooks", "stop_quality_gate.py")
CTX = os.path.join(SKILL, "hooks", "session_context.py")
PRECOMPACT = os.path.join(SKILL, "hooks", "pre_compact.py")


def run(args, stdin=b""):
    return subprocess.run([sys.executable] + args, input=stdin, capture_output=True)


def payload_tests():
    """End-to-end: feed real-shaped payloads to block_destructive.py and check the tool-specific response."""
    fails = []
    bad, good = "git push --force origin main", "git status"
    proj = os.getcwd()

    def claude(cmd, tool="Bash"):
        return {"session_id": "s", "cwd": proj, "hook_event_name": "PreToolUse", "tool_name": tool, "tool_input": {"command": cmd}}

    def codex(cmd):
        return {"session_id": "s", "turn_id": "t", "cwd": proj, "hook_event_name": "PreToolUse", "tool_name": "Bash",
                "tool_use_id": "u", "tool_input": {"command": cmd}}

    def cursor(cmd):
        return {"hook_event_name": "beforeShellExecution", "cursor_version": "x", "workspace_roots": [proj],
                "command": cmd, "cwd": proj, "sandbox": False}

    def gemini(cmd):
        return {"session_id": "s", "cwd": proj, "hook_event_name": "BeforeTool", "tool_name": "run_shell_command",
                "tool_input": {"command": cmd, "description": "x", "dir_path": "."}}

    for tool, mk in (("claude", claude), ("codex", codex), ("cursor", cursor), ("gemini", gemini)):
        for flag in (["--tool", tool], []):  # explicit and auto-detected format
            label = "%s%s" % (tool, "" if flag else " (auto)")
            p = run([BLOCK] + flag, json.dumps(mk(bad)).encode())
            if p.returncode != 2:
                fails.append("%s: destructive command not blocked (exit %s)" % (label, p.returncode))
            if tool == "cursor" and json.loads(p.stdout or b"{}").get("permission") != "deny":
                fails.append("%s: deny JSON missing on stdout" % label)
            p = run([BLOCK] + flag, json.dumps(mk(good)).encode())
            if p.returncode != 0:
                fails.append("%s: safe command blocked (exit %s, %s)" % (label, p.returncode, p.stderr[:200]))
            if tool == "cursor" and json.loads(p.stdout or b"{}").get("permission") != "allow":
                fails.append("%s: allow JSON missing on stdout" % label)
    # Windows quirks: UTF-8 BOM, UTF-16, CRLF inside the payload and the command
    raw = json.dumps(claude(bad)).encode()
    for name, data in (("utf8-bom", b"\xef\xbb\xbf" + raw), ("utf16", json.dumps(claude(bad)).encode("utf-16")),
                       ("crlf", raw.replace(b"{", b"{\r\n") + b"\r\n")):
        if run([BLOCK, "--tool", "claude"], data).returncode != 2:
            fails.append("%s payload: destructive command not blocked" % name)
    if run([BLOCK, "--tool", "claude"], b"\xef\xbb\xbf" + json.dumps(claude(good)).encode()).returncode != 0:
        fails.append("utf8-bom payload: safe command blocked")
    if run([BLOCK, "--tool", "claude"], json.dumps(claude("echo ok\r\ngit reset --hard")).encode()).returncode != 2:
        fails.append("CRLF multi-line command: second line not checked")
    # PowerShell tool name (Claude Code on Windows)
    if run([BLOCK, "--tool", "claude"], json.dumps(claude("Remove-Item -Recurse -Force $env:USERPROFILE", "PowerShell")).encode()).returncode != 2:
        fails.append("PowerShell tool: Remove-Item on $env:USERPROFILE not blocked")
    # fail closed on malformed input
    for name, data in (("empty", b""), ("garbage", b"not json"), ("array", b"[]"),
                       ("no command", json.dumps({"tool_name": "Bash", "tool_input": {}}).encode())):
        if run([BLOCK, "--tool", "claude"], data).returncode != 2:
            fails.append("malformed input '%s' did not fail closed" % name)
    # non-shell tools are not this hook's business
    if run([BLOCK], json.dumps({"tool_name": "Read", "tool_input": {"file_path": "x"}}).encode()).returncode != 0:
        fails.append("non-shell tool call was blocked")
    return fails


def plugin_tests():
    """The Claude Code plugin manifest and hooks.json parse, and every hook script they call exists."""
    fails = []
    try:
        with open(os.path.join(SKILL, ".claude-plugin", "plugin.json"), encoding="utf-8") as fh:
            manifest = json.load(fh)
        if manifest.get("name") != os.path.basename(SKILL) and manifest.get("name") != "ai-code-quality-guard":
            fails.append("plugin.json name %r" % manifest.get("name"))
        if "./" not in manifest.get("skills", []):
            fails.append("plugin.json does not expose the root SKILL.md")
        with open(os.path.join(SKILL, "hooks", "hooks.json"), encoding="utf-8") as fh:
            hooks = json.load(fh)["hooks"]
        for event in ("SessionStart", "PreToolUse", "PreCompact"):
            if event not in hooks:
                fails.append("hooks.json lacks %s" % event)
        for groups in hooks.values():
            for group in groups:
                for h in group["hooks"]:
                    for part in h["command"].split('"'):
                        if "${CLAUDE_PLUGIN_ROOT}" in part:
                            path = part.replace("${CLAUDE_PLUGIN_ROOT}", SKILL)
                            if not os.path.isfile(path):
                                fails.append("hooks.json points at missing %s" % part)
        if "--with-core" not in json.dumps(hooks.get("SessionStart", [])):
            fails.append("SessionStart hook does not inject the core (--with-core)")
        if "--handoff" not in json.dumps(hooks.get("SessionStart", [])):
            fails.append("SessionStart hook does not inject the handoff note (--handoff)")
    except (OSError, ValueError, KeyError, TypeError) as e:
        fails.append("plugin files unreadable: %s" % e)
    return fails


def main():
    results = []
    pl = plugin_tests()
    for f in pl:
        print("FAIL plugin:", f)
    results.append(("plugin manifest + hooks.json", not pl, "%d failures" % len(pl)))
    for name, args in (("block_destructive self-test", [BLOCK, "--self-test"]),
                       ("stop_quality_gate self-test", [STOP, "--self-test"]),
                       ("session_context self-test", [CTX, "--self-test"]),
                       ("pre_compact self-test", [PRECOMPACT, "--self-test"]),
                       ("scan_diff tests", [os.path.join(HERE, "test_scan_diff.py")]),
                       ("always-on adapters in sync with core", [os.path.join(HERE, "build_adapters.py"), "--check"])):
        p = run(args)
        out = (p.stdout + p.stderr).decode("utf-8", "replace").strip()
        results.append((name, p.returncode == 0, out.splitlines()[-1] if out else ""))
        if p.returncode != 0:
            print(out)
    pf = payload_tests()
    for f in pf:
        print("FAIL payload:", f)
    results.append(("hook payload tests (4 tools, BOM/UTF-16/CRLF, fail-closed)", not pf, "%d failures" % len(pf)))
    for name, ok, last in results:
        print("%s  %-58s %s" % ("PASS" if ok else "FAIL", name, last))
    return 0 if all(ok for _, ok, _ in results) else 1


if __name__ == "__main__":
    sys.exit(main())
