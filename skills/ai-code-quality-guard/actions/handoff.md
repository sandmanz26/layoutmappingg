# Action: handoff (write, resume, keep project knowledge)

**When:** stopping with unfinished work; before `/clear`, compaction or a usage limit; handing a branch to another agent (Claude Code, Codex, Copilot, Cursor...) or person; "continue where we left off"; resuming a branch; a decision or a repeated mistake worth recording.
**Inputs:** the working tree (`git status`, `git log`), the plan/acceptance criteria, what you ran this session.
**Why:** a fresh agent rebuilds context from a noisy transcript, or trusts "done" items that were never proved. Files in the repo work across tools and people; personal/auto memory does not.

## Where things live (create only what is needed)
```
AGENTS.md / CLAUDE.md          "## Project knowledge" section, <= 15 lines: non-standard commands, conventions,
                               POINTERS to the files below. No overview prose (it costs tokens and doesn't help).
docs/agent/handoff/<branch>.md one per in-flight branch/task, <= 60 lines, rewritten in place;
                               deleted (or moved into the PR description) before merge. '/' in branch -> '-'.
docs/decisions/NNNN-<noun-phrase>.md   ADR-lite, <= 1 page, numbered, never reused; superseded, not deleted.
docs/agent/pitfalls.md         <= 40 lines; each entry: date · anchor (file/command/symbol) · what goes wrong · do instead.
```
Team doesn't want tracked handoff files? Use `.agent/handoff/<branch>.md` and add `.agent/` to `.gitignore` (personal resume only: other people and CI agents won't see it). The project's own convention (e.g. `HANDOFF.md`, `PROGRESS.md`, `memory-bank/`) wins: use it instead of creating a second one.

## Write (before you stop)
```
- [ ] 1. Commit or describe the state: branch, last commit, clean/dirty (list dirty files).
- [ ] 2. Run the verify command now and record the real result (pass/fail line). "Done" items each name
         the command that proved them in THIS session; unproved items go under "In progress".
- [ ] 3. Rewrite docs/agent/handoff/<branch>.md with the template below - overwrite, don't append.
         Stamp date + short SHA. Keep it <= 60 lines: link files/ADRs instead of pasting.
- [ ] 4. Lasting decision (affects code beyond this branch)? Write an ADR and link it. Repeated trap?
         One line in pitfalls.md with an anchor - or better, a test/lint rule (see setup).
- [ ] 5. Tell the user where the note is and what the next agent should do first.
```

### Template (`docs/agent/handoff/<branch>.md`)
```
# Handoff: <task> - <YYYY-MM-DD> @ <short SHA> (<agent/person>)
Goal: <1-2 lines>. Acceptance: 1. ... 2. ...
State: branch <name>, <clean | dirty: files>, last commit "<msg>"
Done (proved): - <item> - `<command>` -> <result line>
In progress: <file:function> - <what is half-done, what is broken right now>
Next step: <one concrete action>
Verify: `<test/typecheck/build command>` (run FIRST; don't trust "Done" until it passes)
Decisions: - <decision> because <why> (ADR-NNNN if lasting)
Tried and dropped: - <approach> - <why it failed>
Gotchas: - <non-obvious trap, with file/command>
Open questions (need a human): - ...
Do not touch: <files/areas out of scope>
```

## Resume (before new work)
```
- [ ] 1. Read the handoff note, then `git status`, `git log --oneline -10`. If the note's SHA != HEAD,
         read the commits after it: the note may be stale.
- [ ] 2. Run its Verify command BEFORE any new work. A "Done" item that fails is now the first task:
         say so, fix or report it - never build on it.
- [ ] 3. Restate goal + next step in one line; ask if the note and the code disagree on intent.
- [ ] 4. Continue; when you stop, rewrite the note (Write steps). When the work merges, delete it.
```

## Keep knowledge current
- Record only what code and git can't tell: non-standard commands, decisions + why, constraints, pitfalls. Architecture overviews and file lists go stale and measurably don't help agents.
- One fact in one place: link, don't copy between CLAUDE.md, AGENTS.md and docs. Rewrite or delete a stale line; don't append a correction below it (agents follow instructions literally, so a stale line misleads).
- Every entry has an anchor (path, command, symbol) so a reader can check it still exists.
- Personal preferences may live in auto memory/`CLAUDE.local.md`; team facts go in the repo, reviewed like code.
- The same mistake twice -> a test, lint rule or hook beats another sentence.

## Output format
```
Handoff: <path> (<n> lines, @ <sha>) - next step: <...>; verify: `<cmd>` -> <result now>
Knowledge: <ADR/pitfall/AGENTS.md line added or rewritten | none>
```

## Level notes
- **Junior:** before closing the laptop, ask the agent for the handoff note; next morning, ask it to run the Verify line first.
- **Mid/Senior:** treat "Done" in any note (yours, a teammate's, another agent's) as a claim until its command passes. Put the note's content into the PR description and delete the file before merge.
- **Lead:** add the "Project knowledge" pointer section to AGENTS.md/CLAUDE.md (setup step 6); optionally warn in CI when `docs/agent/handoff/*.md` reaches the default branch.
