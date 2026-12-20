# Action: verify (default before saying "done")

**When:** finishing any change; before "done/fixed/works/passing"; before commit, push or PR; when the user asks "is it done?".
**Inputs:** the original request, the working tree (`git status`, `git diff`), the repo's real check commands.

## Steps
```
- [ ] 1. Re-read the request. List every requirement and constraint; tick each against the diff.
- [ ] 2. `git status` + `git diff` (include untracked files). Every changed file must be needed
         by the request. Revert your own out-of-scope edits; list anything else you noticed.
- [ ] 3. Run the scanner:  python3 <dir of SKILL.md>/scripts/scan_diff.py
         (Windows: `py -3` or `python`. Against a branch: add `origin/main`.)
         HIGH -> fix the cause. MEDIUM -> fix or justify in the report.
- [ ] 4. Impact: for each changed symbol (function, export, component, style, schema, config key)
         list its callers/usages (grep -w / LSP / compiler; also string uses, other packages).
         Each changed branch incl. error paths is executed by some test? Add the missing ones -
         asserting observable results, not prints - but don't duplicate existing tests.
- [ ] 5. Run the repo's own checks, cheapest first: typecheck/compile -> lint -> tests -> build.
         Use the exact commands from README/CI/scripts with the detected package manager,
         in the right workspace. Run the FULL test suite (or the CI-affected set, naming what
         you skipped), not only the new test; include the callers' tests.
- [ ] 6. Real run through the SHIPPED entry point (the CLI/endpoint/page users hit - not a demo or
         harness you added), including one failure case (bad input, API down, empty data).
         UI: render the real page, read the console, check one other consumer of a shared component.
- [ ] 7. Tests bite: bug fix -> red before, green after; new logic -> break the changed line once
         and watch a test fail, then restore it.
- [ ] 8. Any failure you think is pre-existing: prove it (run on the base commit/stash) and show it.
- [ ] 9. Unfinished, or another agent/person continues? Update or delete the handoff note
         (actions/handoff.md); before merge, move it into the PR description.
- [ ] 10. Report with the template below. Anything not run or not tested (no DB, no creds,
         offline, browser, other OS, data size) goes under "Not tested", with the risk.
```
If any step fails: fix the cause and restart from step 2. Do not weaken the check.
Depth scales with risk: references/test-plan.md has the minimum test set per change type and the risk triggers.

## Claim -> evidence
| Claim | Needs (fresh, this session) | Not enough |
|---|---|---|
| Tests pass | full suite output: counts, 0 failed, exit 0 | a subset; a run before your last edit |
| Bug fixed | repro failing before, passing after | "code looks right" |
| Builds/types/lints | the project's command output, exit 0 | no red squiggles in the editor |
| Feature/UI works | ran the real flow incl. one error case | unit tests of helpers |
| API integration works | a real call (or contract test) + error path | mocked call, sample data on screen |
| Migration safe | up + down (or rollback plan) on a copy | ran once on an empty DB |
| Subagent finished X | you inspected the diff and reran the check | its summary |
| Tests cover the change | changed lines incl. error paths executed by a test that fails when the line breaks | test count; repo-wide coverage % |
| Shared code safe | usages listed, their tests run, other consumers' output unchanged | "only my page uses it" (unchecked) |
| Handoff "done" items | their verify command passes now | the note says so |

## Output format
```
Environment: <OS/shell, package manager, versions>
Changed: <file - one line each>
Verified: `<command>` -> <summary line>, exit <code>    (one line per check; affected | full suite)
Impact checked: <symbol> -> <n callers/usages> -> <tests run>
Real run: <entry point + input> -> <observed>; failure case: <input> -> <observed>
Tests bite: <reverted fix / broken line> -> <test failed as expected>
Scanner: scan_diff.py -> <n HIGH, n MEDIUM; justification for each MEDIUM kept>
Not tested (and risk): <path/env/browser/data size - why - what could break>
Noticed but not changed: <...>
Handoff: updated <path> | deleted | not needed
```

## Level notes
- **Junior:** this is your proof for the reviewer. If you cannot explain a line in the diff, run `explain` on it before you push.
- **Mid/Senior:** step 4 (impact), step 7 (tests bite) and step 8 (prove pre-existing) are the steps most often skipped under deadline; they catch broken callers and tests that pass without testing anything.
- **Lead:** make this report the PR template; the scanner + tests in CI enforce what this file can only ask for.
