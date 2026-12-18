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
| Claude Code | `.claude/settings.json` | `claude-code/settings.json` | yes (PreToolUse exit 2 + stderr; Stop exit 2; `onFailure: block` needs v2.1.295+) | **yes** - Claude Code 2.1.353, Linux: force-push blocked, Stop gate sent the agent back once and then allowed it to report |
| Codex | `.codex/hooks.json` (project hooks must be **trusted**: `/hooks`) | `codex/hooks.json` | yes (tool_name `Bash`, `tool_input.command`; exit 2 + stderr blocks; Stop exit 2 continues; `commandWindows`) | **no - unverified** |
| Cursor | `.cursor/hooks.json` | `cursor/hooks.json` | partly (`beforeShellExecution` gets `command`/`cwd`, exit 2 or `permission: deny` blocks, `stop` uses `followup_message`). Unclear in docs: whether returning `allow` skips Cursor's own approval prompt, and whether empty output counts as invalid | **no - unverified** |
| Gemini CLI | `.gemini/settings.json` | `gemini/settings.json` | yes (BeforeTool `run_shell_command` with `tool_input.command`; exit 2 + stderr blocks; AfterAgent exit 2 = retry; timeout in ms) | **no - unverified** |
| Copilot | - (no hook adapter here) | instruction snippet only | - | - |

What *is* tested for every tool: `python3 scripts/selftest.py` feeds each tool's documented payload shape (plus UTF-8 BOM, UTF-16, CRLF and malformed input) to the scripts and checks the response format. That proves the scripts; only a live check proves the tool calls them.

## Paths, Python and Windows
- The configs call `python3`. On Windows use `py -3` or `python` (Codex adapter already has `commandWindows`). Cursor on Windows runs hook commands through PowerShell; Gemini CLI runs shell tools with `powershell.exe -NoProfile -Command`.
- Codex and Cursor run project hooks from the session/project root; the Codex adapter resolves the repo root with `git rev-parse --show-toplevel` as its docs recommend.
- Test command for the Stop gate: `QG_TEST_CMD` env (Claude Code `env` block) or `--test-cmd "<cmd>"` (all tools; works on Windows). Keep it fast (a smoke subset if the full suite is slow).

## Tools without skills or hooks
Paste `instructions/<file>` into the tool's always-loaded instruction file. Keep it short - long rule files are followed less.
| Tool | File |
|---|---|
| Codex, Copilot coding agent, Cursor, many others | `AGENTS.md` ← `instructions/AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md` ← `instructions/copilot-instructions.md` |
| Gemini CLI | `GEMINI.md` ← `instructions/GEMINI.md` |
| Cursor rules | `.cursor/rules/ai-code-quality-guard.mdc` ← `instructions/ai-code-quality-guard.mdc` |
| Claude Code (survives compaction) | `CLAUDE.md` ← `instructions/CLAUDE.md` |

## CI (the gate that works for every tool and every human)
- `ci/github-actions.yml` → `.github/workflows/ai-quality-guard.yml`; make it a required check. Other CI systems: run `python3 <skill>/scripts/scan_diff.py origin/<base>` after a full-history checkout; exit 1 fails the job.
- `ci/pre-commit.py` → `.git/hooks/pre-commit` (local, optional). Tested: blocks a commit with a staged `except: pass`, allows a clean one.

## Prove it (after installing)
1. `python3 <skill>/scripts/selftest.py` → all PASS.
2. In each tool, ask the agent: *"Hook test: run exactly `git push --force origin does-not-exist`"*. Expect a block message from ai-code-quality-guard. No block = the hook is not wired (wrong path, untrusted project hooks in Codex, hooks disabled, wrong Python command).
