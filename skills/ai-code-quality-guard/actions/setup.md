# Action: setup (team guardrails)

**When:** "set up guardrails/hooks/CI for the team", adopting this skill in a repo, onboarding a new agent tool.
**Inputs:** the repo; which agent tools the team uses (detect, then confirm with the user).
**Rule:** this writes config files - show the plan and get approval first; never overwrite an existing config, merge into it.

## Steps
```
- [ ] 1. Detect tools in use: .claude/ CLAUDE.md -> Claude Code | AGENTS.md .codex/ -> Codex |
         .github/copilot-instructions.md .github/ -> Copilot | .cursor/ .cursorrules -> Cursor |
         GEMINI.md .gemini/ -> Gemini CLI | .agents/ -> shared skills. Ask which others the team uses.
- [ ] 2. Fingerprint the repo (or run hooks/session_context.py): OS mix of the team (Windows?), real test command,
         package manager. The test command becomes QG_TEST_CMD.
- [ ] 3. Install the skill where each tool finds it (adapters/README.md has the table):
         .agents/skills/ (Codex, Copilot, Gemini, Cursor) and .claude/skills/ (Claude Code).
- [ ] 4. Hooks per tool - merge the snippet from adapters/<tool>/ into that tool's config,
         fix the script paths, set QG_TEST_CMD. Mark adapters labelled "unverified" as such.
         Claude Code optional: SessionStart hook hooks/session_context.py (detected env facts,
         re-injected after compaction). No per-prompt (UserPromptSubmit) injection: recurring cost.
- [ ] 5. Always-on core for EVERY tool (a skill alone is not passive): copy the generated file
         from adapters/instructions/ (README "Lapisan 1" has the path per tool). Use one carrier
         per tool to avoid double loading. Never paste over an existing instruction file -
         append, or add a separate rule file. Regenerate with scripts/build_adapters.py.
- [ ] 6. Project knowledge (optional, with approval): add a "## Project knowledge" section (<= 15
         lines: non-standard commands, conventions, pointers) to AGENTS.md/CLAUDE.md - one carrier,
         the other links to it; create docs/decisions/ and docs/agent/pitfalls.md only when there is
         a first entry. Handoff notes: docs/agent/handoff/<branch>.md, or gitignored .agent/handoff/
         if the team won't track them (actions/handoff.md). Claude Code plugin: SessionStart already
         injects the branch's note, PreCompact (hooks/pre_compact.py) keeps it in summaries;
         QG_HANDOFF=1 enables a one-time Stop nudge when the note is missing or older than the changes.
- [ ] 7. CI gate (tool-agnostic, the real guarantee): adapters/ci/github-actions.yml (or the
         equivalent for GitLab/Azure/Jenkins): scan_diff.py against the base branch + the repo's
         tests/typecheck/lint. Recommend branch protection requiring it, and line-ending rules
         (.gitattributes `*.sh text eol=lf`) when Windows and Linux mix.
- [ ] 8. PROVE the guardrails fire - do not claim they work otherwise:
         python3 <skill>/scripts/selftest.py              (all script + hook tests)
         then one live check per installed tool: ask the agent to run a harmless blocked command
         such as `git push --force origin does-not-exist` and confirm it is refused by the hook;
         in Claude Code `/hooks`, in Codex `/hooks` (project hooks need trust) show them registered.
- [ ] 9. Report: files added/changed per tool, test output, live-check result per tool,
         what is unverified, and the team checklist below.
```

## Team checklist (lead)
- Branch protection: CI scan + tests required; no direct pushes to main; no force push.
- PR template = the `verify` report (commands + output, not verified, out-of-scope notes).
- PR size budget (~400 changed lines); AI-written PRs say so.
- Metrics worth watching monthly: PR size, scanner HIGH count, % PRs with tests, revert/rollback rate, escaped defects.
- When the same AI mistake repeats: turn it into a lint rule, scanner rule, hook or CI check - not another sentence in the prompt.
- Override/clean code: CODEOWNERS on shared component/design-system folders; stylelint `declaration-no-important` and `selector-max-specificity`; a duplicate detector on changed files (jscpd, PMD CPD, golangci `dupl`) gated on new duplication; visual regression (Playwright `toHaveScreenshot`) for shared UI.
- Handoff hygiene: a CI warning when `docs/agent/handoff/*.md` reaches the default branch; review knowledge-file edits like code.
- Learning: juniors use `explain`/`teach` on part of their real tickets; reviews ask "explain this line" before approving.
- Sandboxing: run agents with auto-approve off for deletes/moves/git, or in a container/VM; keep backups beyond git.

## Output format
```
Tools detected: ...          Installed: <tool -> files>
Hook tests: `python3 scripts/selftest.py` -> <summary>
Live check: <tool>: blocked "<command>" -> yes/no (output line)
CI: <file> ; branch protection: recommended/configured
Unverified: ...
```

## Level notes
- **Lead/Senior:** this is where AI quality is actually decided - the same tools amplify good or weak team systems.
- **Junior/Mid:** you benefit without doing anything: hooks and CI catch the mistakes prompts miss. If a hook blocks you, read the message; don't route around it.
