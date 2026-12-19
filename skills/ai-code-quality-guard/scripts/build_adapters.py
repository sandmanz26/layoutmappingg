#!/usr/bin/env python3
"""build_adapters.py - generate every tool's always-on instruction file from core/ai-code-quality-core.md.

    python3 scripts/build_adapters.py           # (re)write adapters/instructions/*
    python3 scripts/build_adapters.py --check   # exit 1 if any generated file is missing or out of date

One source, many carriers, so the passive rules never drift between tools. Edit the core file, then rerun.
Install paths per tool are in README.md ("Lapisan 1") and adapters/README.md.
"""
import os
import sys

SKILL = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CORE = os.path.join(SKILL, "core", "ai-code-quality-core.md")
OUT = os.path.join(SKILL, "adapters", "instructions")
MAX_CORE_BYTES = 1400  # ~300 tokens; longer always-on files are followed less and cost every turn

MARK = "<!-- generated from core/ai-code-quality-core.md by scripts/build_adapters.py - edit the core, not this file -->\n"

# file name -> (prefix, suffix); install path in the comment is where the file goes
TARGETS = {
    # Claude Code: ~/.claude/rules/ai-code-quality-guard.md (all projects) or .claude/rules/ (team). No `paths:` = always loaded,
    # reloaded after compaction.
    "claude-code.rules.md": (MARK, ""),
    # Codex (~/.codex/AGENTS.md or repo AGENTS.md), Copilot cloud agent, Cursor, Claude Code without CLAUDE.md: append to AGENTS.md
    "AGENTS.md": (MARK, ""),
    # GitHub Copilot: append to .github/copilot-instructions.md
    "copilot-instructions.md": (MARK, ""),
    # Gemini CLI: append to ~/.gemini/GEMINI.md or ./GEMINI.md
    "GEMINI.md": (MARK, ""),
    # Cursor: .cursor/rules/ai-code-quality-guard.mdc
    "ai-code-quality-guard.mdc": ("---\ndescription: AI code quality defaults (ai-code-quality-guard)\nalwaysApply: true\n---\n", ""),
    # Cline: .clinerules/ai-code-quality-guard.md (no frontmatter = always active)
    "clinerules.md": ("", ""),
    # Windsurf / Cascade: .windsurf/rules/ai-code-quality-guard.md
    "windsurf.rules.md": ("---\ntrigger: always_on\n---\n", ""),
}


def core_text():
    with open(CORE, encoding="utf-8") as fh:
        return fh.read()


def render():
    core = core_text()
    return {name: pre + core + post for name, (pre, post) in TARGETS.items()}


def main(argv):
    size = len(core_text().encode("utf-8"))
    if size > MAX_CORE_BYTES:
        print("core is %d bytes (> %d): shorten it - every byte is sent on every turn" % (size, MAX_CORE_BYTES))
        return 1
    files = render()
    if "--check" in argv:
        bad = []
        for name, want in files.items():
            path = os.path.join(OUT, name)
            try:
                with open(path, encoding="utf-8", newline="") as fh:
                    if fh.read() != want:
                        bad.append(name + " (out of date)")
            except OSError:
                bad.append(name + " (missing)")
        for b in bad:
            print("adapter not in sync with core:", b)
        print("build_adapters --check: %d files, %d out of sync, core %d bytes" % (len(files), len(bad), size))
        return 1 if bad else 0
    os.makedirs(OUT, exist_ok=True)
    for name, text in files.items():
        with open(os.path.join(OUT, name), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(text)
    print("wrote %d files to %s (core %d bytes)" % (len(files), OUT, size))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
