---
name: ai-code-quality-guard
description: Guards AI-written code against the mistakes coding agents repeat most - claiming "done" without running checks, editing or skipping tests to get green, hard-coding test answers, silent fallbacks and mock data, swallowed errors, guess-and-patch debugging, scope creep, hallucinated packages, lint/type suppression and destructive commands - and pushes changes to production grade with an evidence gate and an edge-case checklist. Use for any code change, bug fix, feature, refactor or migration; when a test, build or API call fails; before saying a task is done, fixed or passing; before commit, push or opening a PR; and when reviewing an AI-generated diff.
---

# AI Code Quality Guard

Agents stop when work *looks* done. This skill makes "done" mean *proven* done, and makes failure visible instead of hidden. Correctness first; style last.

## Iron laws (no exceptions without the user's explicit OK)

1. **No completion claim without fresh evidence.** Before saying done/fixed/works/passing, run the proving command in this session, read its full output and exit code, and quote it. Static presence ("the code is there") is not runtime proof.
2. **Tests are the oracle - never bend them.** Do not edit, delete, skip (`.skip`, `xit`, `@pytest.mark.skip/xfail`), loosen assertions, change fixtures/expected values, or add `|| true` to make a check pass. Never hard-code or special-case test inputs. If a test seems wrong, stop and tell the user why; change it only with their agreement.
3. **Fail loud, never fake.** No silent fallbacks, empty `catch {}`/`except: pass`, `return {}`/`[]`/`null` on error, default values that hide failure, or mock/sample/placeholder data in production paths. When something real fails (API, auth, parsing), surface the error and report it. Priority: real data > visible, labelled degradation > clear error > never silent.
4. **Reproduce before fixing; root cause first.** Reproduce the bug (ideally a failing test), state one hypothesis, test it, then make a single fix. After 3 failed fix attempts, stop patching and report what you learned and question the design.
5. **Read before editing; reuse before creating; keep the diff surgical.** Search for existing helpers, constants, components and patterns before writing new ones. Change only what the task needs: no drive-by refactors, renames, reformatting, extra files, summary `.md` files or comment noise.
6. **No destructive or outward-facing action without explicit approval.** `rm -rf`, `git reset --hard`, `git push --force`, `git clean -f`, `DROP`/`TRUNCATE`/unscoped `DELETE`, migrations on shared DBs, `terraform destroy`, publishing, deploying. Never build a delete path from a variable you have not echoed in the same command; never delete `~`, `/`, `..` or globs.
7. **No new dependency without verification.** Prefer the standard library and what is already installed. For any new package: confirm it exists on the official registry, its exact name, maintenance and downloads, and that it is needed. ~5-20% of LLM-suggested package names do not exist (slopsquatting). Same for APIs: confirm the function/flag exists in the installed version's docs or source.
8. **No suppression to silence errors.** No `eslint-disable`, `@ts-ignore`, `as any`, `# type: ignore`, `noqa`, `nolint`, `#[allow]` or lowered thresholds to get green. Fix the cause. If a suppression is truly right, add `qg-allow: <reason>` on the line and mention it in your report.
9. **Honest reporting.** Say exactly what was verified, what was not, and what was skipped or deferred. Pre-existing failures must be shown (command + output from before your change), not assumed.

## Red flags - if you are about to think or write one of these, stop and get evidence

| Phrase / impulse | What it really means | Do instead |
|---|---|---|
| "should work", "probably", "I believe this fixes", "seems to" | Not verified | Run the check; quote output |
| "All tests pass" / "build succeeds" with no output shown | Unproven claim | Paste the command, the summary line, the exit code |
| "Done!", "Production-ready", ✅ before running anything | Completion theater | Run the pre-completion workflow below |
| "You're absolutely right" | Sycophancy, no check | Verify the user's claim against code/output first; disagree with evidence when warranted |
| "That failure is pre-existing / flaky" | Dismissal | Prove it: run on the base commit or rerun N times; show output |
| "Let me just update the test / expected value" | Oracle tampering | Fix production code, or stop and ask |
| "I'll add a fallback / default / try-catch so it doesn't crash" | Hiding the failure | Surface the error; handle only specific, expected errors |
| "Use mock/sample data for now" | Fake success | Stop; report the blocker (missing creds/API) to the user |
| "Quick fix, investigate later", "try changing X and see" | Guess-and-patch | Reproduce; find root cause |
| "Let me create a new util/file for this" | Duplication | Search the repo first (`grep`/`rg` for similar names) |
| "Just this once" / "it's a small change" | Skipping the gate | The gate is cheapest on small changes |
| Trusting a subagent's or tool's "success" report | Second-hand claim | Check the diff and rerun the check yourself |

## Claim -> required evidence

| Claim | Required evidence (fresh, this session) | Not sufficient |
|---|---|---|
| "Tests pass" | Full test command output: count, 0 failures, exit 0 | A subset; last run before your edit; "should" |
| "Bug fixed" | Repro that failed before and passes after (red -> green) | Code "looks right"; tests that never hit the path |
| "Regression test added" | Test fails with the fix reverted, passes with it | Test only passes |
| "Builds / type-checks / lints" | The project's real build/tsc/linter output, exit 0 | IDE shows no squiggles |
| "Feature works" / "UI works" | Ran it: e2e/curl/script/screenshot of the real flow incl. one error case | Unit tests of helpers only |
| "API integration works" | A real call (or contract test) with response shown; error path exercised | Mocked call; sample data on screen |
| "Requirements met" | Line-by-line checklist of the request vs. diff | Passing tests alone |
| "Agent/subagent completed X" | `git diff` / `git status` you inspected | The agent's summary |
| "Safe migration" | Ran up + down (or rollback plan) on a copy; old code works with new schema | It ran once on an empty DB |
| "No security impact" | Checked authz/ownership, input validation, secrets in diff | "It's internal" |

## Pre-completion workflow (copy and tick)

```
- [ ] 1. Re-read the original request; list every requirement and constraint.
- [ ] 2. git status && git diff - inspect every changed file; revert anything out of scope.
- [ ] 3. Run scan: python3 <dir of this SKILL.md>/scripts/scan_diff.py  (HIGH = fix; MEDIUM = justify in report)
- [ ] 4. Run the project's real checks: tests, typecheck, lint, build (commands from CLAUDE.md/README/package.json/Makefile/CI).
- [ ] 5. Exercise the behaviour for real (run the app/CLI/endpoint), including at least one failure case.
- [ ] 6. Walk the edge-case checklist below for the areas the diff touches.
- [ ] 7. Report: what changed, commands + key output, what was NOT verified, risks, follow-ups.
```
If any step fails: fix -> rerun from step 2. Never skip a step silently; if you cannot run something (no creds, no DB), say so explicitly.

### Report template
```
Changed: <files + one line each>
Verified: `<command>` -> <summary line, exit code>   (one line per check)
Not verified / assumptions: <...>
Risks & follow-ups: <...>
```

## Debugging protocol (for any bug, failing test or unexpected behaviour)
1. Reproduce reliably; capture the exact error, input and environment.
2. Read the stack trace and the code path end to end; check recent changes (`git log -p`, `git diff`).
3. Form one hypothesis; test it with the smallest experiment (log, assertion, failing test).
4. Fix the root cause once, in the right layer. Do not apply the same "fix" to working siblings.
5. Prove it with the red -> green test; run the full suite for regressions.
6. 3 failed attempts -> stop, summarize evidence, propose options to the user. In long sessions keep a short `NOTES`/progress list of what was tried so it survives compaction.

## Production-readiness checklist (walk the parts your diff touches)

**Errors & failure paths** - every external call (network, disk, DB, parse, env var) has a handled failure path that is logged with context and surfaced to caller/user; errors are not swallowed; partial failures leave consistent state (transactions, rollback); error-path behaviour is tested. Most catastrophic outages come from error handling that was never exercised.
**Timeouts & retries** - every network/DB call has a timeout; retries only for idempotent/transient errors, with exponential backoff + jitter and a cap; no retry storms; circuit-break or degrade visibly.
**Input bounds** - null/undefined/empty, 0/negative/huge, very long strings, duplicates, unexpected types, malformed JSON/CSV/URL params; size limits and pagination on lists; validate at trust boundaries (API, URL, storage, files, LLM output).
**AuthN/AuthZ** - every endpoint/query checks *ownership* of the object, not just login (IDOR/BOLA is #1-class); server-side checks only (client checks are UX); BaaS rules (Supabase RLS, Firebase rules) enabled and restrictive; least privilege.
**Injection & output** - parameterized SQL; no `eval`/shell with user input; escape HTML (no raw `innerHTML`/`dangerouslySetInnerHTML` with untrusted data); path-traversal safe file access; SSRF-safe URL fetches; treat LLM output as untrusted.
**Secrets** - none in code, logs, URLs, client bundles (`VITE_*`, `NEXT_PUBLIC_*`) or tests; leaked key = rotate, not just delete.
**Idempotency & concurrency** - retries/double-clicks/webhook redelivery don't double-charge or duplicate (idempotency keys, unique constraints); no check-then-act races; async ordering and cancellation handled; locks/transactions where shared state is mutated.
**Data & migrations** - expand -> migrate -> contract; old and new code must both work during rollout; no destructive column drop/rename in the same deploy; backfills batched; rollback plan. Persisted client state (localStorage/IndexedDB/URL state/caches) is versioned, validated on read, migrated, and tolerant of old/corrupt values.
**Time, locale, numbers, text** - store UTC, convert at edges; DST ("+24h" != "+1 day"); JS `Date` months are 0-based and date-only strings parse as UTC; money in integer minor units or decimal, never float; `0.1+0.2`; locale decimal commas; Unicode/emoji/RTL/combining chars, case folding; names/emails/phones don't fit naive regexes; sort with comparators.
**Resources** - bounded memory/queues/caches; streams closed; listeners, intervals and rAF loops torn down; N+1 queries and excessive I/O avoided.
**Front-end** - storage writes wrapped in try/catch (`QuotaExceededError`), Safari may evict script storage after 7 days, so storage is a cache, not a source of truth; WebGL/three.js: `dispose()` geometries/materials/textures, handle `webglcontextlost`/`restored`, ~16 live contexts max, clamp devicePixelRatio, respect max texture/canvas size on iOS; loading/empty/error states for every async view; accessibility (labels, names, keyboard, contrast); IME composition and mobile viewports; old tabs/service workers after deploy (chunk load errors).
**Observability** - structured logs with context (no secrets/PII); errors reach monitoring (front-end: global `error` + `unhandledrejection` handlers); metrics/alerts for new critical paths; dev-only endpoints/flags not shipped to production.
**Delivery** - small diff (aim < 400 changed lines), feature flag or staged rollout for risky changes, documented rollback.

## Reference files (read the one matching the task)
- [references/testing-integrity.md](references/testing-integrity.md) - writing real tests, anti-gaming rules, red->green, mutation/property testing.
- [references/error-handling.md](references/error-handling.md) - fail-loud patterns, timeouts/retries, bad -> good examples.
- [references/security.md](references/security.md) - authz/IDOR, injection, secrets, BaaS rules, supply chain.
- [references/edge-cases.md](references/edge-cases.md) - input/time/number/text/concurrency edge cases with examples.
- [references/frontend.md](references/frontend.md) - storage, URL state, WebGL/canvas, async UI, a11y, deploy skew.
- [references/production-readiness.md](references/production-readiness.md) - migrations, rollout, observability, resource limits.
- [references/review-ai-diff.md](references/review-ai-diff.md) - how a human reviews an AI-generated diff.

## Enforcement (prompt rules are not guarantees)
Skills and CLAUDE.md are followed most of the time, not always. Hard guarantees come from the bundled hooks and CI:
- `hooks/block_destructive.py` (PreToolUse/Bash) blocks destructive commands with exit 2.
- `hooks/stop_quality_gate.sh` (Stop) runs `$QG_TEST_CMD` + `scripts/scan_diff.py` and blocks "done" while they fail.
- Run `python3 scripts/scan_diff.py origin/main` in CI and fail the job on exit 1.
If a hook blocks you, do not work around it with a different command form; explain to the user and let them decide.
