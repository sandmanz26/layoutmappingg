# Reviewing an AI-generated diff (for the human reviewer)

Why: AI-co-authored PRs carried ~1.7x more issues than human PRs in CodeRabbit's sample (logic 1.75x, security 1.57x); developers with AI help wrote less secure code while feeling more confident (Perry et al.); METR measured experienced devs 19% slower with AI while believing they were 20% faster. The model's summary is not evidence. Review the diff and the proof.

## 0. Before reading code (2 minutes)
- [ ] Is the diff small enough to review (< ~400 changed lines)? If not, ask for a split.
- [ ] Does the PR include evidence: exact commands run + output (tests, typecheck, lint, build), and screenshots/video for UI?
- [ ] Run `python3 <skill>/scripts/scan_diff.py origin/main` and read every HIGH/MEDIUM finding.
- [ ] Ask the agent's `review` action for a severity-ranked list (see actions/review.md) - in a fresh session.
- [ ] Does the list of changed files match the request? Unrelated files = scope creep; ask why.

## 1. Test integrity first (highest-value check)
- [ ] Look at test file diffs *before* production code. Any deleted/skipped tests, loosened assertions, changed expected values or fixtures? Each needs a spec reason.
- [ ] Do new tests fail without the change (ask for the red -> green proof)?
- [ ] Do tests cover the core behaviour and at least one error path, or only helpers and mocks?
- [ ] Any production code that checks for test inputs or test environment?

## 2. Fake success hunt
- [ ] Search the diff for `catch`, `except`, `fallback`, `default`, `?? `, `|| {}`, `mock`, `sample`, `dummy`, `placeholder`, `TODO`, `return []`, `return null`.
- [ ] For every catch: what happens to the error? Is it logged with context and surfaced, or swallowed?
- [ ] Any hard-coded data where real data should flow? Any "temporary" stub left in?

## 3. Correctness and edge cases
- [ ] Trace one realistic input end to end. Then: empty, null, huge, duplicate, concurrent, unauthorized user, network failure.
- [ ] Off-by-one, inclusive/exclusive ranges, sort order, time zones, money as float, locale parsing.
- [ ] Is the "fix" applied to the root cause or to a symptom? Was it also applied to sibling code that wasn't broken?

## 4. Fit with the codebase
- [ ] Did it duplicate an existing helper/constant/component instead of reusing it? (grep for similar names)
- [ ] New abstractions, config options or layers that nothing needs yet?
- [ ] Follows existing patterns for errors, logging, data access, state management?
- [ ] Unnecessary comments restating code, emojis, new summary/README files nobody asked for?

## 5. Security
- [ ] New endpoints/queries check object ownership (IDOR), not just login.
- [ ] Input to SQL/shell/HTML/paths/URLs parameterized or escaped.
- [ ] No secrets in code, tests, logs or client bundles; `.env` not committed.
- [ ] RLS/Firebase rules/CORS/CSP not loosened "to make it work".

## 6. Dependencies and APIs
- [ ] Every new package: real, correctly spelled, maintained, necessary, lockfile updated.
- [ ] Called functions/options exist in the *installed* version (hallucinated or deprecated APIs).

## 7. Operability
- [ ] Migrations backward compatible; rollback path.
- [ ] Timeouts/retries sane; resources bounded; logs/metrics for new paths.
- [ ] Suppressions (`eslint-disable`, `@ts-ignore`, `as any`, `noqa`) justified or removed.

## How to give feedback to the agent
- Point to the exact line and the failing scenario ("POST twice with same key -> two charges"), not "be more careful".
- Ask for evidence, not reassurance: "show the test output with the fix reverted".
- If the agent agrees instantly ("You're absolutely right"), verify its follow-up fix just as strictly.
- When the same mistake recurs, turn it into a deterministic check (lint rule, scanner rule, hook, CI job) rather than another prose rule.

## Using an AI reviewer
Useful as a first-pass filter, not as approval. Same-window review tends to rationalise the code it just wrote;
practitioners report that "a different session is the floor; a different model family is the guard". AI review is also
weak at noticing what the change broke elsewhere (it judges the change as written). Use a fresh context or different model than the author, give it the spec, and ask it to "report only gaps that affect correctness, security or data integrity; skip style". Expect noise; a reviewer asked to find problems always finds something.
