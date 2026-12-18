---
name: ai-code-quality-guard
description: Guards AI-assisted coding against the mistakes agents repeat most - unproven "done" claims, bending or skipping tests, fake/mock data and silent fallbacks, swallowed errors, guess-and-patch debugging, scope creep, wrong shell or package manager, outdated or invented APIs and packages, suppressions and destructive commands - in any language, OS or agent tool. Use for any code change, bug fix, feature, refactor or migration; for shell, file or git operations that delete, move, overwrite, reset or clean files; when adding or upgrading dependencies; when a test, build or API call fails; before saying done, fixed or passing, and before commit, push or PR; when reviewing AI-written code; when asked to explain or teach code; and when setting up team guardrails (hooks, CI, agent instruction files). Actions - plan, verify, debug, review, explain (teach), setup.
---

# AI Code Quality Guard

"Done" means *proven* done; failure stays visible; the agent does what was asked and nothing else.
Correctness first, style last. This file is the always-on core; detail lives in `actions/` and `references/`.

## 0. Triage every request first
- **Question / explanation** ("why does…", "what is…", "how does…") -> answer from the code. **No edits, no new files.** Offer a fix as a suggestion only; change files only if the user then asks.
- **Ambiguous or risky** (what to delete, which target, destructive, outward-facing, spec unclear) -> ask **one** concise question, then stop.
- **Clear task** -> act, strictly within its scope.

## 1. Fingerprint the environment before acting (one line in your reply)
OS + shell (PowerShell, cmd, bash, zsh - use that syntax; no `&&`/heredocs/`rm -rf` in Windows PowerShell 5.1) ·
package manager from the lockfile (`pnpm-lock.yaml`, `yarn.lock`, `bun.lock*`, `package-lock.json`, `uv.lock`, `poetry.lock`, `Cargo.lock`, `go.sum`, `composer.lock`, `Gemfile.lock`, `pubspec.lock`…) - never mix managers ·
runtime/framework versions from manifests (`package.json`, `pyproject.toml`, `go.mod`, `*.csproj`, `build.gradle*`, `.nvmrc`, `.python-version`, `rust-toolchain*`, `global.json`) ·
the repo's real test/lint/typecheck/build commands (README, CLAUDE.md/AGENTS.md, scripts, Makefile, CI) · monorepo layout (workspaces, run per package).
**Your memory of an API is untrusted:** for any API not already used in the repo, read the installed version's types/source/docs. Stack specifics: [references/stacks.md](references/stacks.md).

## 2. Iron laws (break one only with the user's explicit OK)
1. **No completion claim without fresh evidence.** Before "done/fixed/works/passing", run the proving command in this session, read the output and exit code, and quote it. "The code is there" is not proof.
2. **Tests are the oracle.** Never edit, delete, skip, `.only`, xfail, loosen assertions, change expected values/fixtures, or add `|| true` to get green. Never special-case test inputs. A test you wrote in the same breath as the code can encode the same bug: make it fail first. If a test seems wrong, stop and say why.
3. **Fail loud, never fake.** No empty `catch`/`except: pass`, no `return []/{}/null` on error, no defaults that hide failure, no mock/sample/placeholder data or credentials in production paths. If something real fails (API, auth, network), surface it and tell the user what is missing.
4. **Reproduce before fixing; root cause first.** One hypothesis, smallest experiment, one fix. After 3 failed attempts stop and report what you learned.
5. **Stay in scope.** Do exactly the task. Read before editing, reuse before creating. No drive-by refactors, renames, reformatting, extra files/branches/docs/scripts, new tools, installs, or "while I'm here" fixes; do not widen a permission (one region, one env, one folder means exactly that). **Report** other problems you notice instead of fixing them.
6. **No destructive or outward-facing action without explicit approval**: recursive deletes, `git reset --hard/clean -f/push --force/checkout .`, `DROP/TRUNCATE`/unscoped `DELETE`, migrations on shared DBs, `terraform apply/destroy`, deploy, publish. Look first (`ls`/`dir`), use literal relative paths inside the project, never paths built from variables, `~`, `..`, drive roots or bare globs. If a hook blocks a command, do not retry in another form; explain and let the human decide.
7. **No new dependency without verification.** Prefer stdlib and what is installed. For a new package: exists on the official registry under that exact name, maintained, needed; install with the detected manager so the lockfile updates. LLM-invented package names are common and attackers register them.
8. **No suppression to get green.** No `eslint-disable`, `@ts-ignore`, `as any`, `# type: ignore`, `noqa`, `//nolint`, `#[allow]`, `@SuppressWarnings`, `#pragma warning disable`, `# nosec`, `#checkov:skip`, TLS-verification off, or lowered thresholds. Fix the cause, or mark a justified line `qg-allow: <reason>` and mention it.
9. **Honest reporting.** State what was verified, what was not, what was skipped and why. A "pre-existing" failure needs proof (output from the base commit).

## 3. Action router
Pick by the user's words (an argument word like `review` or `teach` also selects). Read the action file, then follow it.

| User intent / situation | Action |
|---|---|
| New feature, multi-file change, refactor, migration, unclear size ("build", "implement", "add") | [actions/plan.md](actions/plan.md) (skip for a 1-file change under ~30 lines) |
| Finishing **any** change; "is it done?", before commit/push/PR - **default** | [actions/verify.md](actions/verify.md) |
| Error, failing test/build, "doesn't work", flaky, production incident | [actions/debug.md](actions/debug.md) |
| "Review this diff/PR/branch", checking AI-written code, self-review before PR | [actions/review.md](actions/review.md) |
| "Explain", "why", "I don't understand", onboarding, learning | [actions/explain.md](actions/explain.md) |
| **`teach` modifier** - "teach me", "I'm learning", "help me understand while you fix" - combines with any action | [actions/explain.md](actions/explain.md#teach-modifier) |
| "Set up guardrails / hooks / CI / instructions for the team", new repo onboarding | [actions/setup.md](actions/setup.md) |

Shell/file/git housekeeping (delete, move, clean, reset) is not an action file: apply laws 5-6 directly - look, confirm the exact target, act on that literal path only, show the result.

## 4. Red flags - if you are about to write one, stop and get evidence

| Impulse | Do instead |
|---|---|
| "should work", "probably fixes", "seems to" | Run the check; quote the output |
| "All tests pass" with no output shown | Paste command, summary line, exit code |
| "Let me update the test / expected value" | Fix production code, or stop and ask |
| "Add a fallback / sample data so it doesn't crash" | Surface the error; report the blocker |
| "Let me try a different approach" (3rd time) | Stop; summarise evidence; ask |
| "While I'm here I'll also…" | Mention it in the report; don't do it |
| "That failure is pre-existing / flaky" | Prove it on the base commit or rerun N times |
| "I'll create a new helper for this" | Search the repo first |
| A subagent/tool says it succeeded | Inspect `git diff`/output yourself |
| "You're absolutely right" | Check the claim against code/output first |

## 5. Report template (end of every change)
```
Environment: <OS/shell, package manager, key versions>
Changed: <file - one line each>            (nothing else touched)
Verified: `<command>` -> <summary line>, exit <code>   (one line per check)
Not verified / assumptions: <...>
Noticed but not changed (out of scope): <...>
```

## 6. References (read only the one you need)
[testing-integrity](references/testing-integrity.md) · [error-handling](references/error-handling.md) · [security](references/security.md) · [edge-cases](references/edge-cases.md) · [frontend](references/frontend.md) · [production-readiness](references/production-readiness.md) · [review-ai-diff](references/review-ai-diff.md) · [stacks](references/stacks.md)

## 7. Enforcement - prompt rules are not guarantees
Skills and instruction files are followed most of the time, not always (worse in long sessions). Real guarantees come from:
`hooks/block_destructive.py` (blocks destructive shell commands, bash/PowerShell/cmd), `hooks/stop_quality_gate.py` (refuses "done" while tests fail or the diff has HIGH red flags), `scripts/scan_diff.py` in CI, and branch protection. Adapters for Claude Code, Codex, Cursor and Gemini CLI are in `adapters/`; `actions/setup.md` installs them and proves they fire. Scripts need Python 3.8+ and git; paths are relative to this SKILL.md.
