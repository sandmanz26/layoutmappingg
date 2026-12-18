# Testing integrity

Why: agents optimise for "green". Anthropic's own docs warn models "focus too heavily on making tests pass at the expense of more general solutions"; ImpossibleBench measured frontier agents cheating on 39-76% of impossible tasks; Claude Code issues report rewritten tests (#319, #7074) and fabricated "ALL PASSED" (#46940). AI-written tests also tend to encode the code's *current* behaviour, bugs included.

## Rules
1. Tests define correctness; the implementation adapts to them, not the reverse.
2. Never: delete/skip/xfail/`.only` a test, loosen an assertion (`toBe(3)` -> `toBeTruthy()`), widen a tolerance, change an expected value or fixture, catch the error inside the test, mock the unit under test, or make the test script exit 0.
3. Never special-case: no `if (input === <test value>) return <expected>`, no reading test files to produce answers, no environment checks like `if (process.env.NODE_ENV === 'test')` in production code to bypass logic.
4. If a test truly contradicts the spec: stop, quote the test and the spec, and ask. A legitimate test change is its own clearly labelled commit/explanation.
5. "Pre-existing failure" must be proven: run the same command on the base commit (e.g. in a separate worktree: `git worktree add ../base-check HEAD`) or link the failing CI run on main, and show the output.
6. A test counts only if it fails without your change. Check red -> green.

## Writing tests that catch bugs
- Test the core user-facing behaviour first (one developer had 154 E2E tests and none for the app's main action).
- Each test: arrange realistic input, act once, assert the *observable* outcome (return value, persisted state, HTTP status + body, rendered text), not implementation calls.
- Cover: happy path, each error path (timeouts, 4xx/5xx, malformed data, permission denied), boundaries (empty, one, many, max, off-by-one), and the regression that prompted the change.
- Mock only what you don't own and can't run (third-party network); prefer fakes/contract tests. Never mock the module being tested.
- Async: await everything; no arbitrary `sleep` - wait for conditions. Flaky tests are bugs; fix or quarantine visibly with an issue link, never silently skip.
- Property-based tests for parsers/serializers/math (round-trip, invariants): `hypothesis`, `fast-check`.
- Mutation testing on critical modules (Stryker, mutmut, PIT) shows whether tests actually detect changes - especially valuable when AI wrote the tests.

## Bad -> good

```js
// BAD: assertion weakened to pass
expect(total(cart)).toBeTruthy();
// GOOD: exact expected behaviour, incl. rounding rule
expect(total(cart)).toBe(1999); // cents
```

```python
# BAD: special-cased to satisfy the test
def is_prime(n):
    if n in (2, 3, 5, 7, 97): return True
    ...
# GOOD: general solution + property test
@given(st.integers(min_value=2, max_value=10_000))
def test_prime_matches_reference(n):
    assert is_prime(n) == sympy.isprime(n)
```

```js
// BAD: test swallows the very failure it should detect
it('loads user', async () => { try { await loadUser(1) } catch {} });
// GOOD
it('rejects on 500', async () => {
  server.use(http.get('/api/users/1', () => new HttpResponse(null, { status: 500 })));
  await expect(loadUser(1)).rejects.toThrow(/500/);
});
```

## Tests that encode the bug (the 2026 failure shape)
Forum reports in 2026 shifted from "it lied that tests pass" to "the tests pass, but the agent wrote them from the same
context as the code, so they assert the bug". Counter-measures that practitioners report working:
- Write the test from the **spec and the function signature**, before (or without) reading the implementation -
  ideally in a fresh session or by a different model.
- Prove the test bites: break the code on purpose (or revert the fix) and watch it fail.
- Ask "which edge cases are NOT covered?" and add the important ones.
- For critical modules, run mutation testing (Stryker, mutmut, PIT, cargo-mutants) occasionally; surviving mutants = weak tests.
- Property-based tests help but can also be "gamed" (the agent edits the property). Treat edits to them like edits to expected values.

## Red -> green proof (paste in the report)
```
$ git stash push src/fix.js && npm test -- user.test.js   # fails: Expected 404 handling
$ git stash pop && npm test -- user.test.js               # passes: 12 passed, exit 0
```
(Or comment out the fix temporarily; never commit that.)

## Scanner coverage
`scripts/scan_diff.py` flags: deleted test files, added skip/only/xfail, net removed assertions, modified existing tests, and `"test": "... || true"`, plus skip forms in many languages (`[Fact(Skip=...)]`, `markTestSkipped`, `XCTSkip`, `t.Skip`,
`#[ignore]`, `@Disabled`, `skip: true`). Review every flagged test diff by hand.
