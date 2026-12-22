# Action: review

**When:** "review this diff/PR/branch/file", checking AI-written code (yours or a teammate's), self-review before opening a PR.
**Inputs:** the diff (`git diff <base>...HEAD`, PR number, or paths), the request/spec/issue it implements.
**Rule:** review only. Do not edit files unless the user asks for fixes afterwards.

## Steps
```
- [ ] 1. Get the spec. No spec? Ask what the change is supposed to do, or infer and state it.
- [ ] 2. Size check: > ~400 changed lines -> say review quality drops; suggest a split.
- [ ] 3. Run: python3 <dir of SKILL.md>/scripts/scan_diff.py <base>   and read every finding.
- [ ] 4. Run the checks if possible (tests/typecheck/lint/build). Note what you could not run.
- [ ] 5. Read test changes BEFORE production code. Then walk the lenses below.
- [ ] 6. For each finding give: severity, file:line, the concrete failing scenario, the fix.
- [ ] 7. Say what you did NOT review (generated files, areas outside your context).
```

## Lenses (in this order; skip a lens only if the diff cannot touch it)
1. **Requirement fit** - does it do what was asked, all of it, nothing more?
2. **Correctness & edge cases** - trace one real input end to end, then empty/null/huge/duplicate/concurrent/unauthorised/network-failure; off-by-one, time zones, money as float, locale parsing.
3. **Test integrity & depth** - deleted/skipped/loosened tests, changed expected values, tests that assert current (buggy) behaviour, tests that would still pass with the fix reverted, over-mocking, print-only tests without assertions; changed error paths and callers of changed symbols without a test; no real run of the entry point (references/test-plan.md).
4. **Error handling** - swallowed errors, catch-all, silent fallback/sample data, missing timeouts.
5. **Security** - authz/ownership per object (IDOR), injection (SQL/shell/HTML/path/SSRF), secrets, TLS off, CORS/RLS loosened. See references/security.md.
6. **Scope & codebase fit** - unrelated files, duplicated helpers, new abstractions nothing needs, comment/doc/emoji noise, inconsistent patterns; a bug fix that only adds code where a deletion was the fix.
7. **Override** - file mostly rewritten or shrunk (props, comments, a11y, branches dropped?); exported/public symbol removed or renamed with callers left behind (`git grep -w Name`); shared component/util/style/schema changed for one caller (defaults or behaviour changed instead of an optional prop/variant); `!important`, specificity/z-index escalation, global selectors; copies like `Button2`/`*V2`/`*New`; patched vendor code. scan_diff flags `file-rewritten`, `file-shrunk`, `export-removed`, `css-important`, `duplicate-component`.
8. **Clean code** - naming, structure, error/logging and test style match the nearest sibling file; formatter/linter ran without reformatting untouched lines; no commented-out code, debug output, ownerless TODOs, restating comments; new functions no longer/branchier than their neighbours. Checklist: references/shared-code-and-clean-code.md.
9. **Dependencies, APIs & choices** - new package real/needed/pinned/lockfile updated; could an installed dep or stdlib do it; provider/library silently switched; APIs exist in the *installed* version; no deprecated API (references/decision-biases.md, references/languages/).
10. **Performance shape** - per-item query/HTTP/file I/O in loops, linear search inside loops, unbounded loads or fan-out, caches without invalidation; state the n where it breaks (references/performance.md).
11. **Environment** - shell/OS assumptions, path separators and case, line endings, package manager, CI matrix.
12. **Front-end** (if UI) - loading/empty/error states, a11y, storage failures, deploy skew. **Infra/CI** (if Dockerfile/K8s/Terraform/workflows) - pinning, least privilege, secrets, see references/languages/sql-data-infra.md.

## Severity
- **BLOCKER** - wrong result, data loss, security hole, test tampering, fake success.
- **MAJOR** - likely bug in a realistic case, missing error path, missing test for core behaviour.
- **MINOR** - maintainability, duplication, unclear naming. **NIT** - style (only if asked; never first).

## Output format
```
Verdict: approve | approve with fixes | request changes      Scope reviewed: <files/commits>
Checks run: `<command>` -> <result>   (or: not run, because ...)
BLOCKER  path:line  <scenario that fails>  -> <fix>
MAJOR    ...
MINOR    ...
Not reviewed / unsure: ...
```

## Independent review works better
A reviewer in the **same context** that wrote the code tends to rationalise it. Prefer a fresh session, or a different model family, given only the spec + diff, asked to report "only gaps that affect correctness, security or data integrity". AI review is a first filter, not approval: it reads the change and can miss what the change broke elsewhere. A human owns the merge.

## Level notes
- **Junior:** run `review` on your own diff before asking a human; fix BLOCKER/MAJOR first. Ask `explain` for any finding you don't understand.
- **Senior:** use lenses 2-3 and 7 (override) on large AI diffs; insist on the red -> green proof instead of reading every line twice.
- **Lead:** standardise this format for PR comments; recurring findings become scanner rules, lint rules or CI checks (see `setup`).
