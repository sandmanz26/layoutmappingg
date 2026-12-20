# Action: plan

**When:** a feature, refactor, migration, multi-file or multi-package change, anything the user calls "build/implement/add X", or when the size is unclear. Skip for a single-file change under ~30 lines (go straight to the change, then `verify`).
**Inputs:** the request, the repo (read it), any spec/issue/ticket.

## Steps
```
- [ ] 1. Restate the goal in 1-2 sentences + numbered acceptance criteria as observable outcomes
         (what a user/caller sees), each with the test or manual check that will prove it.
- [ ] 2. Environment (SKILL.md rule 5). Note versions that change how code must be written
         (e.g. framework major version, router style, ORM major, language level, min OS/SDK).
- [ ] 3. Find what already exists: grep/search for similar names, helpers, components,
         constants, error-handling and data-access patterns, and the deps in the manifest.
         List what you will REUSE. Could the goal be met by removing or simplifying code?
         Shared code in the path (exports, components, styles, schema)? List its usages now and
         plan to extend it (optional prop/variant), not change it (references/shared-code-and-clean-code.md).
- [ ] 4. Choices (library, service, pattern): keep what the project already uses; otherwise
         stdlib first, then compare >= 2 candidates on project criteria (installed version,
         size, maintenance, licence, team familiarity) in one line each - not popularity.
         The code must use what you recommended. New dependency -> registry check (rule 6).
         Bias checklist: references/decision-biases.md.
- [ ] 5. Scope fence: list the files/packages you expect to touch and what you will NOT touch.
         State n (data size) for anything that loops over growing data.
- [ ] 6. Risks: walk the production-readiness areas the change touches (errors, input bounds,
         authz, data/migrations, time/money/locale, concurrency, front-end states) - one line each.
         Test plan: pick the rows of references/test-plan.md that the change type and risk triggers need.
- [ ] 7. Slice into steps of <= ~400 changed lines; each step ends green and has its own
         verify command (test/typecheck/build/curl). Tests for a step come before or with it,
         and must fail first (red -> green).
- [ ] 8. Ambiguity left? Ask ONE question now. Otherwise present the plan and wait for approval
         when the change is large, risky, or the user asked to review plans first.
```
For work that may span sessions, agents or people, keep goal, acceptance criteria, decisions and the next step in `docs/agent/handoff/<branch>.md` (actions/handoff.md) and rewrite it before you stop; re-read it before each step.

## Output format
```
Goal: ...
Acceptance criteria: 1. ... -> proved by <test/check>  2. ...
Environment: ...            Reuse: <files/functions/deps>
Choice: <option> because <criteria>; rejected: <alternative>
Will touch: ...             Will NOT touch: ...
Risks: ...
Steps: 1. <change> -> verify: `<command>`   2. ...
Open question (if any): ...
```

## Level notes
- **Junior:** writing acceptance criteria *before* asking the agent for code is the habit that separates "it compiles" from "it is right". Ask the agent to show where similar code already lives.
- **Mid/Senior:** the scope fence and step size are what stop over-delegation and 2,000-line diffs nobody can review. Measured speed-ups from AI are often smaller than they feel; small verified steps make the real speed visible.
- **Lead:** require plans (goal + criteria + verify commands) in the PR description for multi-file AI changes; it makes review and accountability possible.
