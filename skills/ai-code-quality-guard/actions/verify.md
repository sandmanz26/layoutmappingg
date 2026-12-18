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
- [ ] 4. Run the repo's own checks, cheapest first: typecheck/compile -> lint -> tests -> build.
         Use the exact commands from README/CI/scripts with the detected package manager,
         in the right workspace. Run the FULL test suite, not only the new test.
- [ ] 5. Exercise the real behaviour once (run the CLI/endpoint/page; curl; screenshot),
         including one failure case (bad input, API down, empty data).
- [ ] 6. Bug fix? Show red -> green: the test failed before the fix (or with the fix reverted).
- [ ] 7. Any failure you think is pre-existing: prove it (run on the base commit/stash) and show it.
- [ ] 8. Report with the template below. Anything not run (no DB, no creds, offline, tool
         missing) is listed under "Not verified" - never silently skipped.
```
If any step fails: fix the cause and restart from step 2. Do not weaken the check.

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

## Output format
```
Environment: <OS/shell, package manager, versions>
Changed: <file - one line each>
Verified: `<command>` -> <summary line>, exit <code>    (one line per check)
Scanner: scan_diff.py -> <n HIGH, n MEDIUM; justification for each MEDIUM kept>
Not verified / assumptions: <...>
Noticed but not changed: <...>
```

## Level notes
- **Junior:** this is your proof for the reviewer. If you cannot explain a line in the diff, run `explain` on it before you push.
- **Mid/Senior:** step 6 (red -> green) and step 7 (prove pre-existing) are the two steps most often skipped under deadline; they catch tests that pass without testing anything.
- **Lead:** make this report the PR template; the scanner + tests in CI enforce what this file can only ask for.
