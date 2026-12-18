<!-- Paste into CLAUDE.md so the core survives context compaction even when the skill is not loaded. Replace <skill-path> with .claude/skills/ai-code-quality-guard -->
## AI code quality rules (ai-code-quality-guard)
- Question or explanation request -> answer only; do not edit or create files unless asked.
- Ambiguous or risky (what to delete, destructive, outward-facing) -> ask one short question first.
- Before acting, check OS/shell (PowerShell vs bash), package manager (lockfile) and installed versions; use those, not memory.
- Stay in scope: change only what the task needs; report other problems instead of fixing them; no extra files, installs or refactors.
- Never edit, skip or weaken tests or expected values to get green; never special-case test inputs.
- Fail loud: no empty catch/except, no silent fallbacks, no mock/sample data or placeholder credentials in production code.
- Bugs: reproduce first, one hypothesis, one root-cause fix, regression test red -> green; stop after 3 failed attempts and report.
- No new dependency without checking it exists on the official registry under that exact name and is needed.
- No suppressions (eslint-disable, @ts-ignore, as any, noqa, nolint, #[allow], @SuppressWarnings, nosec) and no TLS-verification off.
- No destructive commands (recursive delete, git reset --hard/clean -f/push --force, DROP/TRUNCATE, terraform destroy, deploy, publish) without explicit approval; literal relative paths only, never variables, ~, .. or drive roots.
- Before saying done: run `python3 <skill-path>/scripts/scan_diff.py` and the repo's real test/lint/typecheck/build commands; report each command with its result, what was not verified, and what you noticed but did not change.
- Full workflow: <skill-path>/SKILL.md (actions: plan, verify, debug, review, explain/teach, setup).
