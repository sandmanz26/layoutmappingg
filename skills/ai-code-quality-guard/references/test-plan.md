# Test plan: thorough but proportional

Why agent changes still ship bugs (measured): in 4,882 agent PRs, error-handling code went untested 81-86% of the time and 64.8% of PRs had no changed line executed by any test (arXiv 2607.18057); 7.8% of SWE-bench patches that passed the targeted tests failed the full suite (arXiv 2503.15223); agents tested with unit tests or curl but missed features that "didn't work end-to-end" until told to drive the browser (Anthropic, Nov 2025); with a visible test oracle, agents built to the check instead of the request (arXiv 2606.28430). More agent-written tests did not raise correctness but raised cost (arXiv 2602.07900). So: **target** the tests, don't multiply them.

## 1. Risk triggers (read from the diff, not from your feeling about it)
Any one raises the depth by one row of extras below:
- changed a public/exported symbol, API route, schema, DB column, config/env key, CSS class or design token;
- the changed symbol has more than one caller, or consumers in other packages/repos/services;
- money, auth/permissions, PII, deletion, migration, concurrency/async/jobs, external I/O, caching;
- data that grows (loops, queries, pagination);
- UI that users click;
- no existing test executes the changed lines.

## 2. Minimum test set per change type
Do the row's minimum; add every row that applies (a UI change to a shared component is two rows).

| Change type | Minimum before "done" | Add when a risk trigger fires |
|---|---|---|
| Typo/docs/copy/comment | build or lint/format; render the text once if user-visible | - |
| Bug fix | regression test that **fails before, passes after**; full (or affected) suite | sibling inputs of the same bug; callers |
| New/changed logic | a test per changed branch incl. **each error path**; boundaries (empty/one/many/max/invalid) | property test for invariants/round-trips; break the changed line on purpose and see a test fail |
| Rename/signature/shared symbol | find all usages (grep -w + LSP/compiler, incl. other packages, configs, strings, serialized names); run their tests | consumers you can't reach: list them under "Not tested" |
| API/endpoint/contract | request -> response for success + each documented error (4xx/5xx), auth denied, malformed input | old clients still work; timeouts/retries |
| UI/component | render + main interaction on the **real page** (browser/simulator), console clean; one empty/error/loading state | another consumer of a shared component; keyboard/a11y; narrow viewport; long/RTL text |
| Data/migration | up **and** down/rollback on a copy with realistic size; idempotent re-run | lock/timing on production-size table; partial-failure backfill |
| Refactor (no behaviour change) | characterization tests **before** editing; suite identical before and after | golden-output diff on real inputs |
| Concurrency/async/jobs | parallel, duplicate and out-of-order events; awaited, no sleeps | idempotency key; retry storm |
| Perf-sensitive | measure before/after at realistic n | p95 under load |
| Dependency/config/infra | clean install with the repo's lockfile/manager, build, smoke run | each OS/runtime in the support matrix |

## 3. Procedure (any language, any tool)
1. **Acceptance criteria** as observable outcomes (what a user or caller sees). Where possible write their tests from the request before reading/writing the implementation.
2. **Impact list:** every changed symbol -> its callers/usages, the entry points that reach it, other features sharing it.
3. **Pick rows** from §2 by change type + triggers; list the edge cases that apply (input, error, time, size, permission, locale, platform - references/edge-cases.md).
4. **Write/choose tests.** Each asserts an observable result: no print-only tests, no mocking the unit under test, mocks only for what you don't own.
5. **Run:** affected tests -> full suite (or the CI-equivalent affected set, naming what was skipped) -> one real run of the **shipped** entry point incl. one failure case. Not a demo page, script or harness you added.
6. **Prove the tests bite:** bug fix red -> green; new logic: break the changed line once, a test must fail, restore it.
7. **Try to break it** (a few minutes): adversarial inputs against the real entry point. For large/risky changes do this in a fresh context or by a separate reviewer if the tool allows.
8. **Report** (below). Anything unrun goes under "Not tested", with the reason and the risk.

## 4. Report format
```
Acceptance: <criterion> -> <test name / manual check> -> pass|fail
Impact checked: <symbol> -> <n callers found, how> -> <tests run>
Ran: `<command>` -> <summary line>, exit <code>   (affected | full suite)
Real run: <CLI/endpoint/page + input> -> <observed>; failure case: <input> -> <observed>
Tests bite: <reverted fix / broken line> -> <test failed as expected>
Not tested (and risk): <path/env/browser/data size> - <why> - <what could break>
```

## 5. Anti-bloat
- Prefer a few tests on changed behaviour over many on unchanged code; don't repeat an existing test with new numbers.
- Don't assert implementation details (which helper was called) unless that *is* the contract.
- Full suite takes hours (monorepo)? Run the affected packages and say which were skipped - never pretend.
- No harness for a row (no browser, no DB, offline)? Say so under "Not tested"; don't fake it with mocks of the thing under test.

## Level notes
- **Junior:** follow the row literally and paste the report; "Not tested" is a normal, honest section.
- **Senior:** skipping a row is fine with a one-line reason in the report.
- **Lead:** encode rows in CI - diff coverage on changed lines, required E2E for UI paths, the scanner's `error-path-untested` / `test-without-assertions` findings as review prompts.
