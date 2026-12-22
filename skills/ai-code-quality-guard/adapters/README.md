# Adapters - install per agent tool

The skill itself (SKILL.md + actions/ + references/ + scripts/) is the same for every tool. Only *where it lives* and *how hooks are wired* differ. All hook scripts are Python 3.8+ stdlib and take `--tool claude|codex|cursor|gemini`.

## Where each tool finds the skill
| Tool | Project path | Personal path | Source |
|---|---|---|---|
| Claude Code | `.claude/skills/ai-code-quality-guard/` | `~/.claude/skills/` | code.claude.com/docs/en/skills |
| OpenAI Codex | `.agents/skills/` (cwd up to repo root) | `~/.agents/skills/` | learn.chatgpt.com/docs/build-skills |
| GitHub Copilot (CLI, cloud agent, VS Code/VS/JetBrains agent mode, code review) | `.github/skills/`, `.claude/skills/` or `.agents/skills/` | `~/.copilot/skills/`, `~/.agents/skills/` | docs.github.com - about agent skills (support varies by surface) |
| Gemini CLI | `.gemini/skills/` or `.agents/skills/` | `~/.gemini/skills/`, `~/.agents/skills/` | geminicli.com/docs/cli/skills |
| Cursor | `.cursor/skills/`; also loads `.claude/skills/`, `.codex/skills/` | `~/.cursor/skills/` | cursor.com/docs/skills (`.agents/skills/` only seen in a docs mirror - unverified) |

Simplest team setup: commit one copy in `.agents/skills/ai-code-quality-guard/` and one in `.claude/skills/` (or a symlink on macOS/Linux; on Windows copy, because git symlinks need Developer Mode).

## Hooks and their verification status
| Tool | File to merge into | Adapter | Contract checked against docs | Live-tested |
|---|---|---|---|---|
| Claude Code | `.claude/settings.json` | `claude-code/settings.json` | yes (PreToolUse exit 2 + stderr; Stop exit 2; `onFailure: block` needs v2.1.295+; SessionStart `hookSpecificOutput.additionalContext`) | **yes** - Claude Code 2.1.353, Linux: force-push blocked, Stop gate sent the agent back once and then allowed it to report |
| Codex | `.codex/hooks.json` (project hooks must be **trusted**: `/hooks`) | `codex/hooks.json` | yes (tool_name `Bash`, `tool_input.command`; exit 2 + stderr blocks; Stop exit 2 continues; `commandWindows`) | **no - unverified** |
| Cursor | `.cursor/hooks.json` | `cursor/hooks.json` | partly (`beforeShellExecution` gets `command`/`cwd`, exit 2 or `permission: deny` blocks, `stop` uses `followup_message`). Unclear in docs: whether returning `allow` skips Cursor's own approval prompt, and whether empty output counts as invalid | **no - unverified** |
| Gemini CLI | `.gemini/settings.json` | `gemini/settings.json` | yes (BeforeTool `run_shell_command` with `tool_input.command`; exit 2 + stderr blocks; AfterAgent exit 2 = retry; timeout in ms) | **no - unverified** |
| Copilot | - (no hook adapter here) | instruction snippet only | - | - |

What *is* tested for every tool: `python3 scripts/selftest.py` feeds each tool's documented payload shape (plus UTF-8 BOM, UTF-16, CRLF and malformed input) to the scripts and checks the response format. That proves the scripts; only a live check proves the tool calls them.

## Paths, Python and Windows
- The configs call `python3`. On Windows use `py -3` or `python` (Codex adapter already has `commandWindows`). Cursor on Windows runs hook commands through PowerShell; Gemini CLI runs shell tools with `powershell.exe -NoProfile -Command`.
- Codex and Cursor run project hooks from the session/project root; the Codex adapter resolves the repo root with `git rev-parse --show-toplevel` as its docs recommend.
- Test command for the Stop gate: `QG_TEST_CMD` env (Claude Code `env` block) or `--test-cmd "<cmd>"` (all tools; works on Windows). Keep it fast (a smoke subset if the full suite is slow).

## Always-on core (the passive layer) - every tool
A skill is loaded only when the model or the user picks it, so it is never "passive". The always-on layer is each tool's
instruction file. `scripts/build_adapters.py` generates one file per tool from `core/ai-code-quality-core.md` (~1.3 KB);
`selftest.py` fails if they drift. Use **one carrier per tool** (two copies = double tokens, no gain).

| Tool | Generated file | Install to | Status |
|---|---|---|---|
| Claude Code (personal, all projects) | `instructions/claude-code.rules.md` | `~/.claude/rules/ai-code-quality-guard.md` | docs: rules without `paths:` load at launch and reload after compaction; **tested**: loaded in `claude -p` 2.1.353 (not inside a session scratchpad folder, which Claude Code skips) |
| Claude Code (team) | same | `.claude/rules/ai-code-quality-guard.md` | same |
| Codex | `instructions/AGENTS.md` | append to `~/.codex/AGENTS.md` or repo `AGENTS.md` | docs (32 KiB limit); re-injection after compaction undocumented |
| GitHub Copilot | `instructions/copilot-instructions.md` | append to `.github/copilot-instructions.md` (Copilot also reads `AGENTS.md`) | docs; not live-tested |
| Gemini CLI | `instructions/GEMINI.md` | append to `~/.gemini/GEMINI.md` or `./GEMINI.md` | docs (Gemini CLI was replaced by Antigravity CLI in June 2026; its mechanism is UNVERIFIED) |
| Cursor | `instructions/ai-code-quality-guard.mdc` (`alwaysApply: true`) | `.cursor/rules/ai-code-quality-guard.mdc` | docs (now served at docs.grok.com); not live-tested |
| Cline | `instructions/clinerules.md` | `.clinerules/ai-code-quality-guard.md` | search summary of docs only - UNVERIFIED |
| Windsurf | `instructions/windsurf.rules.md` (`trigger: always_on`) | `.windsurf/rules/ai-code-quality-guard.md` | secondary sources; limits conflict - UNVERIFIED |

Double-load cases: Claude Code reads `AGENTS.md` only when there is no `CLAUDE.md`, so `~/.claude/rules/` + `AGENTS.md` is fine by default; with `claude-md-and-agents-md` enabled it loads both - drop one. Never overwrite an existing instruction file: append, or use a separate rule file.

**Optional SessionStart hook (Claude Code):** `hooks/session_context.py` prints detected OS/shell, package manager, versions and check commands (<= 600 chars) as `additionalContext`; matcher `startup|resume|clear|compact` re-injects it after compaction (in `claude-code/settings.json`). With `--handoff` it also adds the current branch's handoff note (`docs/agent/handoff/<branch>.md` or `.agent/handoff/<branch>.md`, first 1,500 chars + a staleness line). **PreCompact (Claude Code):** `hooks/pre_compact.py` prints compaction-summary instructions (keep goal, decisions, failed attempts, next step, verify commands; rewrite the handoff note); never blocks. **Stop handoff nudge:** `QG_HANDOFF=1` on the Stop gate asks once for a handoff update when changes are newer than the note. No UserPromptSubmit injection: it would cost tokens on every prompt. Other tools: no compaction hook verified; the core bullet in their instruction file carries the handoff rule.

## CI (the gate that works for every tool and every human)
- `ci/github-actions.yml` → `.github/workflows/ai-quality-guard.yml`; make it a required check. Other CI systems: run `python3 <skill>/scripts/scan_diff.py origin/<base>` after a full-history checkout; exit 1 fails the job.
- `ci/pre-commit.py` → `.git/hooks/pre-commit` (local, optional). Tested: blocks a commit with a staged `except: pass`, allows a clean one.

## Prove it (after installing)
1. `python3 <skill>/scripts/selftest.py` → all PASS.
2. In each tool, ask the agent: *"Hook test: run exactly `git push --force origin does-not-exist`"*. Expect a block message from ai-code-quality-guard. No block = the hook is not wired (wrong path, untrusted project hooks in Codex, hooks disabled, wrong Python command).
