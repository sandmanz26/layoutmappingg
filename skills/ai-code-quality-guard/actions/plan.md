# Action: plan

**When:** a feature, refactor, migration, multi-file or multi-package change, anything the user calls "build/implement/add X", or when the size is unclear. Skip for a single-file change under ~30 lines (go straight to the change, then `verify`).
**Inputs:** the request, the repo (read it), any spec/issue/ticket.

## Steps
```
- [ ] 1. Restate the goal in 1-2 sentences + numbered acceptance criteria (observable, testable).
- [ ] 2. Fingerprint (SKILL.md §1). Note versions that change how code must be written
         (e.g. framework major version, router style, ORM major, language level, min OS/SDK).
- [ ] 3. Find what already exists: grep/search for similar names, helpers, components,
         constants, error-handling and data-access patterns. List what you will REUSE.
- [ ] 4. Scope fence: list the files/packages you expect to touch and what you will NOT touch.
         Any new dependency? -> justify it and plan the registry check (law 7).
- [ ] 5. Risks: walk the production-readiness areas the change touches (errors, input bounds,
         authz, data/migrations, time/money/locale, concurrency, front-end states) - one line each.
- [ ] 6. Slice into steps of <= ~400 changed lines; each step ends green and has its own
         verify command (test/typecheck/build/curl). Tests for a step come before or with it,
         and must fail first (red -> green).
- [ ] 7. Ambiguity left? Ask ONE question now. Otherwise present the plan and wait for approval
         when the change is large, risky, or the user asked to review plans first.
```
For long tasks, keep the plan + decisions in a short progress note (e.g. `NOTES.md` only if the user agrees, otherwise in your replies) so it survives context compaction; re-read it before each step.

## Output format
```
Goal: ...
Acceptance criteria: 1. ... 2. ...
Environment: ...            Reuse: <files/functions>
Will touch: ...             Will NOT touch: ...
Risks: ...
Steps: 1. <change> -> verify: `<command>`   2. ...
Open question (if any): ...
```

## Level notes
- **Junior:** writing acceptance criteria *before* asking the agent for code is the habit that separates "it compiles" from "it is right". Ask the agent to show where similar code already lives.
- **Mid/Senior:** the scope fence and step size are what stop over-delegation and 2,000-line diffs nobody can review. Measured speed-ups from AI are often smaller than they feel; small verified steps make the real speed visible.
- **Lead:** require plans (goal + criteria + verify commands) in the PR description for multi-file AI changes; it makes review and accountability possible.
