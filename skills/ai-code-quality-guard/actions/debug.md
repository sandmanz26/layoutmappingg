# Action: debug

**When:** an error, failing test/build, "doesn't work", flaky behaviour, performance regression, production incident.
**Inputs:** the exact error/output, how to trigger it, environment (OS, versions, branch/commit).

## Steps
```
- [ ] 1. Reproduce. Run the failing command yourself; capture the exact error, input,
         environment. Can't reproduce? Say so and gather data (logs, versions) - don't guess-fix.
- [ ] 2. Read the stack trace and the code path end to end. Check what changed recently
         (`git log -p -- <file>`, `git diff`, dependency/lockfile changes, env/config).
- [ ] 3. Check environment causes early: wrong shell syntax, wrong runtime version, wrong
         package manager/lockfile, missing env var, path/case differences (Windows/macOS vs Linux CI),
         CRLF line endings, inactive virtualenv, proxy/CA certificates (never "fix" with TLS off).
- [ ] 4. ONE hypothesis. Write it down. Test it with the smallest experiment
         (failing test, assertion, log line, bisect: `git bisect run <cmd>`).
         Consider the subtractive fix first: a duplicated call, extra line, stale wrapper,
         double handler or needless conversion that should be deleted.
- [ ] 5. Write a regression test that fails for the right reason (red).
- [ ] 6. Fix the root cause once, in the right layer. No sleeps/retries/try-catch around the
         symptom; don't "fix" working sibling code.
- [ ] 7. Green: the new test passes, the full suite passes. Then `verify`.
- [ ] 8. 2 failed fixes -> reset: revert speculative edits, re-read the error and code path
         from scratch, write >= 2 competing hypotheses and the experiment that separates them.
         3rd failure -> STOP. Report: what you tried, what each result ruled out, remaining
         hypotheses, what you need (access, data, decision).
```
Flaky test: run it N times (`--repeat`, loop) and record the failure rate before and after; look for time, ordering, shared state, unawaited async, network.
Performance problem: switch to [optimize.md](optimize.md) (measure first, big-O and I/O before micro-tweaks).

## Production incident add-on
Stabilise first (rollback/feature flag - with approval), then: timeline (detect -> mitigate -> fix), root cause, why tests/monitoring missed it, the regression test, and **one deterministic guardrail** (test, lint rule, alert, CI check) so it cannot recur silently. Blameless wording.

## Output format
```
Symptom: ...            Reproduced with: `<command>` -> <error line>
Root cause: <file:line> - <one sentence why>
Fix: <what changed>     Regression test: <name> (red before, green after)
Verified: `<suite command>` -> <summary>, exit <code>
Ruled out / still unknown: ...
```

## Level notes
- **Junior:** letting the agent loop "try something else" is the pattern that teaches least and takes longest. Use `debug, teach me`: you predict the cause before each experiment.
- **Mid/Senior:** the 2-failure reset and 3-strike stop protect your time; the environment check (step 3) catches the "works on my machine" class fast.
- **Lead:** require the incident add-on for production bugs; collect the guardrails it produces.
