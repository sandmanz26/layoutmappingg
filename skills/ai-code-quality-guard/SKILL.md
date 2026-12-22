---
name: ai-code-quality-guard
description: On-demand manual for AI-assisted coding in any language, OS or agent tool. Counters the mistakes and biases agents repeat - unproven "done" claims, shallow testing (error paths, callers, no real run), bending tests, fake data and silent fallbacks, scope creep, regenerating files or changing shared components for one caller, unclean or inconsistent code, wrong shell or package manager, outdated or invented APIs and packages, popularity-driven library choices, over-engineering, quadratic loops, guess-and-patch debugging, destructive commands, and lost context between sessions or agents. Use for features, bug fixes, refactors, shared components, dependency choices, performance work, failing tests, reviews of AI-written code, explaining code, before commit/PR, pausing, handing over or resuming work ("continue where we left off"), and setting up team guardrails. Actions - plan, verify, debug, optimize, review, explain (teach), handoff, setup.
---

# AI Code Quality Guard

The always-on short version of these rules is `core/ai-code-quality-core.md` (installed per tool, see README). This file is the manual: the same rules with detail, then actions. Project instructions win where they differ.

## 1. Core rules (why in brackets)
1. **Scope.** Do what was asked, at that scope. Ask one question only when readings lead to materially different work, or the action is destructive/outward-facing. Problems outside the code you change go under "Noticed, not changed" [unasked edits hide in review and break things]; problems in the lines you are changing anyway (e.g. a quadratic loop you are extending) are in scope.
2. **Literal permissions.** One file, folder, env, region or branch means exactly that. Get explicit approval before recursive deletes, `git reset --hard/clean -f/push --force`, `DROP/TRUNCATE`/unscoped `DELETE`, migrations on shared DBs, `terraform apply/destroy`, deploy, publish. Look first; act on literal relative paths, never variables, `~`, `..` or drive roots. If a hook blocks a command, explain; don't retry another form [irreversible].
3. **Fail loud.** Errors reach the user or caller. No empty `catch`/`except: pass`, no `return []`/`null` on error, no sample/mock data, placeholder credentials or silent fallbacks in product code. Validate at system boundaries, not everywhere [fake success hides outages].
4. **Tests are the spec.** Fix production code. Don't edit, skip, loosen or special-case tests or fixtures to get green; if a test looks wrong, say why and ask. Tests you write with the code should fail first [green-by-tampering ships bugs].
5. **Repo truth over memory.** OS/shell, package manager (lockfile), runtime and library versions come from the repo; for an API not already used in the repo, read the installed types/source/docs [models default to old APIs].
6. **Reuse, subtract, then add.** Search for an existing helper, installed dependency or stdlib function first. For a bug, ask whether removing a line, branch, wrapper or duplicate fixes it. A new dependency needs: real on the official registry under that exact name, needed, installed with the repo's manager [additive and popularity bias; slopsquatting].
7. **Decide by project fit.** Keep the stack, libraries and providers the code already uses unless asked to change. When you recommend a tool, the code uses that tool; state the criteria in one line [models over-pick popular stacks and their own provider's services]. Detail: [references/decision-biases.md](references/decision-biases.md).
8. **Proportional effort.** Smallest change that fully solves the task; no single-use helpers, unasked options, config or files. Scale exploration to the task; act on tool feedback instead of reasoning in circles.
9. **Data size.** Code you write or change must fit its data size. For loops over data that can grow: no I/O, query or linear search per item; batch, use a set/map, stream unbounded input. Fine to keep simple O(n²) when n is small and known - say so. No cache without a measurement and an invalidation story. Detail: [references/performance.md](references/performance.md).
10. **Debugging reset.** One hypothesis at a time, smallest experiment. After 2 failed fixes on the same bug: revert speculative edits, re-read the error from scratch, list competing hypotheses; after a 3rd failure stop and report [fix success decays fast with repeated attempts].
11. **No suppression to get green.** No `eslint-disable`, `@ts-ignore`, `as any`, `# type: ignore`, `noqa`, `//nolint`, `#[allow]`, `@SuppressWarnings`, `#pragma warning disable`, `# nosec`, `#checkov:skip`, TLS verification off, lowered thresholds. Fix the cause, or mark one justified line `qg-allow: <reason>`.
12. **Honest report.** Claims match evidence: say "tests pass" only for a run in this session and quote the summary line; list what you did not run or test and why. A "pre-existing" failure needs proof from the base commit. Verify as much as the change needs - no ritual re-checks.
13. **Edit, don't regenerate; extend shared code.** Re-read a file right before changing it (others and other agents change files) and edit the lines the task needs; don't rewrite an existing file to change part of it. Before changing shared code (export, component, style, schema, base class), find its usages (grep/LSP, also string uses) and prefer, in order: use as-is -> compose at the call site -> add an optional prop/variant whose default keeps today's behaviour -> change behaviour only when asked, then keep every caller working (update them in the same change). No `!important`/specificity escalation, no `Button2`/`*V2` copies, no patched vendor code [other callers break silently]. Detail: [references/shared-code-and-clean-code.md](references/shared-code-and-clean-code.md).
14. **Clean = consistent with the repo.** Copy the nearest sibling's naming, structure, error/logging and test style. Run the repo's configured formatter/linter on changed files and revert reformatting of lines you didn't touch. No commented-out code, leftover debug output, ownerless TODOs or comments that restate code; comments say why [readability is the largest AI-vs-human gap in review data].
15. **Test thoroughly, proportionally.** Cover what changed as users hit it: every changed branch incl. error paths, the callers of changed symbols, the full (or affected) suite, and one real run of the shipped entry point (CLI/endpoint/page) incl. one failure. Prove tests bite (red -> green, or break the changed line once). Scale up on risk triggers (shared/public symbol, money/auth/data/migration/concurrency, UI); no test bloat that repeats existing tests. List what you did not test [agents miss >80% of error paths; "targeted tests pass" hides suite failures]. Detail: [references/test-plan.md](references/test-plan.md).
16. **Handoff and project knowledge.** Before stopping with unfinished work, compacting or switching agent/person: rewrite `docs/agent/handoff/<branch>.md` in place (template in [actions/handoff.md](actions/handoff.md)). When resuming: read it plus `git log`/`git status` and run its verify command before trusting anything marked done. Record only what code and git can't tell (non-standard commands, decisions + why, pitfalls with an anchor) in repo docs, one fact in one place; rewrite stale lines, don't append; team facts never only in personal/auto memory.

## 2. Triage
- **Question / explanation** -> answer from the code; no edits or new files; offer the fix.
- **Ambiguous or risky** -> one concise question, then stop.
- **Clear task** -> act within its scope; give one environment line (OS/shell, package manager, key versions) when it affects commands.

## 3. Action router
Pick by the user's words (an argument like `review` or `teach` also selects). Read the action file, then follow it.

| Intent / situation | Action |
|---|---|
| Feature, multi-file change, refactor, migration, library/stack choice, unclear size | [actions/plan.md](actions/plan.md) (skip for a 1-file change under ~30 lines) |
| "Is it done?", before commit/push/PR, the user wants proof | [actions/verify.md](actions/verify.md) |
| Error, failing test/build, "doesn't work", flaky, incident | [actions/debug.md](actions/debug.md) |
| "Slow", "optimize", "too much memory", timeouts, big data, perf regression | [actions/optimize.md](actions/optimize.md) |
| Review a diff/PR/branch, check AI-written code | [actions/review.md](actions/review.md) |
| "Explain", "why", onboarding; `teach` modifier combines with any action | [actions/explain.md](actions/explain.md) |
| Pause, hand over to another agent/person, "continue where we left off", resume a branch, before compaction, record a decision/pitfall | [actions/handoff.md](actions/handoff.md) |
| Team guardrails: always-on rules, hooks, CI, instruction files | [actions/setup.md](actions/setup.md) |

Shell/file/git housekeeping (delete, move, clean, reset) has no action file: apply rule 2 directly.

## 4. Red flags - stop and get evidence
| Impulse | Do instead |
|---|---|
| "should work", "probably fixes" | Run the check or say it was not run |
| "Let me update the expected value" | Fix production code, or stop and ask |
| "Add sample data / a fallback so it doesn't crash" | Surface the error; name what is missing |
| "I'll add a wrapper / flag / retry around it" | Look for the line to delete or the real cause |
| "Let me install X, it's the popular one" | Check the manifest and stdlib first |
| "I'll create a helper for this" | Search the repo first |
| "Let me try another approach" (3rd time) | Stop; summarise evidence; ask |
| "While I'm here I'll also..." | Mention it; don't do it |
| "That failure is pre-existing / flaky" | Prove it on the base commit or rerun N times |
| "You're absolutely right" | Check the claim against code/output first |
| A subagent/tool says it succeeded | Inspect the diff/output yourself |
| "I'll rewrite this file cleanly" | Targeted edits; keep what you weren't asked to change |
| "I'll tweak the shared Button for this page" | Find usages; add an optional variant or style locally |
| "`!important` fixes it" / "I'll make Button2" | Fix ordering/specificity or extend the original |
| "The new test passes, done" | Full suite + callers + error path + one real run |
| "The handoff says it's done" | Run its verify command first |

## 5. Report template (end of a change)
```
Changed: <file - one line each>
Verified: `<command>` -> <summary line>, exit <code>     (or: not run, because ...)
Callers checked: <symbol -> n usages, how>    Real run: <entry point + input -> result>
Not tested / assumptions: <...>
Noticed, not changed: <...>
Handoff: updated <path> | deleted | not needed
```

## 6. References (read only the one you need)
[decision-biases](references/decision-biases.md) · [test-plan](references/test-plan.md) · [shared-code-and-clean-code](references/shared-code-and-clean-code.md) · [performance](references/performance.md) · [languages/](references/languages/README.md) (per-language rules, unfamiliar-language strategy, domains) · [testing-integrity](references/testing-integrity.md) · [error-handling](references/error-handling.md) · [security](references/security.md) · [edge-cases](references/edge-cases.md) · [frontend](references/frontend.md) · [production-readiness](references/production-readiness.md) · [review-ai-diff](references/review-ai-diff.md)

## 7. Enforcement - prompt rules are not guarantees
Instructions are followed most of the time, not always. Guarantees come from `hooks/block_destructive.py` (blocks destructive shell commands; bash/PowerShell/cmd), `hooks/stop_quality_gate.py` (refuses "done" while tests fail or the diff has HIGH red flags), `scripts/scan_diff.py` in CI, and branch protection. `hooks/session_context.py` (Claude Code SessionStart) injects the core, detected OS/shell/package manager/test commands and the current branch's handoff note (with a staleness warning); `hooks/pre_compact.py` (PreCompact) tells the compaction summary what to keep; `QG_HANDOFF=1` makes the Stop gate nudge once for a missing/stale handoff note. Adapters per tool: `adapters/`; `actions/setup.md` installs them and proves they fire. Scripts need Python 3.8+ and git; paths are relative to this file.
