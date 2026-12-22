# Handoff and continuous project knowledge for AI-assisted development (as of Dec 2026)

Scope: (a) making work safely resumable by another agent/developer, (b) keeping project knowledge continuous across sessions, compaction, agents and people. Context: plugin `ai-code-quality-guard` (SKILL.md, core 12 lines, actions plan/verify/debug/optimize/review/explain/setup, hook `hooks/session_context.py` already re-injects env facts on `startup|resume|clear|compact`). `actions/plan.md` currently only says "keep plan + decisions in a short progress note (e.g. NOTES.md only if the user agrees)" - there is no handoff or knowledge-base mechanism yet.

Evidence labels used below: **[official]** vendor docs/engineering posts; **[study]** peer-reviewed/arXiv measurement; **[anecdote]** single practitioner (HN/Reddit/blog); **[vendor-claim]** practitioner promoting own tool.

## Q1. What does official guidance say about bridging sessions (Anthropic, Claude Code, Codex, Kiro, Spec Kit, Cline, Aider)?

### Takeaway
Every vendor converges on the same three layers: (1) a short, always-loaded instruction file holding only what the code can't tell; (2) task-state files in the repo (progress log, feature/task list, spec/plan) re-read at session start; (3) git commits as checkpoints. Anthropic's long-running-agent harness adds two load-bearing details: state the agent may only flip (JSON `passes`), and "run init + a basic end-to-end test before new work" so a fresh agent does not trust the previous agent's claims.

### Cited Findings
- [official] Anthropic's harness splits an **initializer agent** (first session: writes feature list, progress log, `init.sh`, initial git commit) and a **coding agent** (every later session: one feature at a time, leaves structured updates). Both share the same system prompt/tools; only the first user prompt differs. — [Anthropic: Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [official] Progress file `claude-progress.txt` + git history let "a fresh agent quickly understand the state". Feature list: 200+ entries for a claude.ai clone, each with category, description, test steps and a `passes` field, all initially failing; coding agents may only change `passes`. JSON chosen because "the model is less likely to inappropriately change or overwrite JSON files compared to Markdown files." — [same](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [official] Coding-agent start ritual: `pwd`; read git log + progress file; read feature list and "choose the highest-priority feature that's not yet done"; run `init.sh` and a basic end-to-end test "to catch bugs left by earlier sessions". End of session: commit with descriptive message + progress update. Failure modes it fixes: declaring the project done too early, leaving the environment buggy/undocumented, marking features done prematurely, wasting time figuring out how to run the app. — [same](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- [official] Context engineering: aim for "the smallest possible set of high-signal tokens"; compaction should keep architectural decisions, unresolved bugs, implementation details and drop redundant tool output ("maximize recall first, then precision"); **structured note-taking** (to-do lists, a NOTES.md) persists outside the window and is re-read after resets (Pokémon agent example); sub-agents return distilled 1,000–2,000-token summaries; **just-in-time retrieval** via lightweight identifiers (paths, links) plus a small up-front file (CLAUDE.md) is "often best". — [Anthropic: Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)
- [official] Claude Code memory: CLAUDE.md "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence"; `@imports` (max 4 hops) organise but "don't reduce its context cost"; contradictory instructions → "Claude may pick one arbitrarily"; `/doctor prompt-audit` finds outdated/contradicting instructions and references to files that no longer exist. — [Claude Code docs: memory](https://code.claude.com/docs/en/memory)
- [official] `.claude/rules/*.md` with `paths:` frontmatter load only when matching files are touched; `CLAUDE.local.md` for personal, gitignored notes (exists only in the worktree where created); user rules (`~/.claude/rules/`) load before project rules and neither overrides the other. — [Claude Code docs: memory](https://code.claude.com/docs/en/memory)
- [official] Auto memory: per-repo directory shared across worktrees, `MEMORY.md` index (one line per memory) + topic files read on demand; "first 200 lines or 25KB of MEMORY.md, whichever comes first, load at session start"; four types `user`, `feedback`, `project`, `reference`; it "skips anything it can derive from the codebase, such as architecture, file paths, or debugging fixes" and anything CLAUDE.md already says; toggle `autoMemoryEnabled`, location `autoMemoryDirectory`. It is machine-local, not in git. — [Claude Code docs: memory](https://code.claude.com/docs/en/memory)
- [official] CLAUDE.md "isn't enforced configuration... To block an action regardless of what Claude decides, use a PreToolUse hook"; "If Claude keeps ignoring a line that is in CLAUDE.md, adding IMPORTANT probably won't fix it." Best-practices CLAUDE.md example contains build/test commands, "don't copy src/legacy patterns", and a `# Gotchas` section. — [Claude Code docs: memory](https://code.claude.com/docs/en/memory); [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- [official] Best practices: have Claude interview you and write `SPEC.md`, then "start a fresh session to build from it, so the build begins with a clean context and a written definition of done"; `/clear` between unrelated tasks; after two failed corrections `/clear` + a better prompt; `/rename` + `claude --resume <name>` for multi-day work; `/goal <condition>` has a separate model check the condition after every turn because "Claude sometimes ends a turn with a progress summary while items are still open". — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- [official] What survives compaction: project-root CLAUDE.md + unscoped rules and auto memory reloaded from disk; plan-mode plan reloaded; paths of up to 5 most-recently modified files (v2.1.345+); skill bodies re-added up to a cap (truncation keeps the start of the file); **context added by hooks earlier is only summarized**; path-scoped rules and nested CLAUDE.md are summarized away until re-triggered; SessionStart hooks matching `compact` re-run. "If a rule must persist across compaction, drop the paths: frontmatter or move it to the project-root CLAUDE.md." — [Claude Code docs: context window](https://code.claude.com/docs/en/context-window)
- [official] Codex: `AGENTS.md` chain from `~/.codex` then project root → cwd, at most one file per directory, `AGENTS.override.md` wins in its directory, combined size capped by `project_doc_max_bytes` = 32 KiB default (files beyond are dropped); suggested content: commands to run after edits, preferred package manager, dependency-confirmation rules, `## Code Review Rules`. — [OpenAI Codex docs: AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- [official] Claude Code reads `AGENTS.md` itself (v2.1.277+) only when there is no CLAUDE.md/CLAUDE.local.md on the path (default `claude-md-or-agents-md`); otherwise use `@AGENTS.md` import in CLAUDE.md. Adding a `CLAUDE.local.md` silently stops AGENTS.md from loading. Symlink CLAUDE.md→AGENTS.md breaks on Windows clones. A SessionStart hook that prints AGENTS.md double-loads it. — [Claude Code docs: memory](https://code.claude.com/docs/en/memory)
- [official] Kiro steering: `.kiro/steering/product.md`, `tech.md`, `structure.md` always included; inclusion modes `always | fileMatch (fileMatchPattern) | manual | auto (name+description)`; live file references `#[[file:<path>]]`; best practices: one domain per file, explain the why, "keep always-included files short", no secrets, review changes like code. — [Kiro docs: steering](https://kiro.dev/docs/steering/)
- [official] GitHub Spec Kit: `/speckit-constitution` (once per project; principles "every later step is evaluated against"), `/speckit-specify` → `spec.md`, `/speckit-plan` → `plan.md`, `/speckit-tasks` → dependency-ordered `tasks.md`, `/speckit-implement`, `/speckit-converge` (repeat until "Converged"); active feature tracked in `.specify/feature.json`; constitution under `.specify/memory`. — [github/spec-kit README](https://github.com/github/spec-kit); [Spec Kit quickstart](https://github.github.io/spec-kit/quickstart.html)
- [official] Cline Memory Bank (a documented methodology, not a built-in feature): `memory-bank/projectbrief.md, productContext.md, activeContext.md (changes most often), systemPatterns.md, techContext.md, progress.md`; rule: read **all** files at the start of every task; "update memory bank" triggers a full review; update `activeContext.md` after each session and before starting a new conversation. — [Cline docs: Memory Bank](https://docs.cline.bot/prompting/cline-memory-bank)
- [official] Aider: put conventions in `CONVENTIONS.md` and load with `/read` or `--read` (read-only, prompt-cached), or `read:` in `.aider.conf.yml`. — [Aider docs: conventions](https://aider.chat/docs/usage/conventions.html)
- [official, 2011] Nygard ADR: Title (short noun phrase), Context (value-neutral facts), Decision ("We will..."), Status (proposed/accepted/deprecated/superseded "with a reference to its replacement"), Consequences (all, not just positive); "one or two pages"; numbered sequentially, never reused; stored in repo `doc/arch/adr-NNN.md`; reversed decisions are kept and marked superseded. — [Cognitect: Documenting Architecture Decisions](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)

### Inferences
- The "read everything at start" pattern (Cline) conflicts with the "small always-loaded + on-demand" pattern (Anthropic, Claude Code auto memory index, Kiro modes). The latter is better supported by the cost evidence in Q3; Memory Bank's 6-file read is the bloat case.
- Anthropic's two non-obvious tricks transfer to any tool: (1) separate *mutable status* from *prose* (structured checklist/JSON with only a status field to flip) so the next agent cannot quietly rewrite scope; (2) the next agent **re-verifies** (init + smoke test) before trusting the handoff. Both directly target the team lead's "unsafe to pick up" complaint.
- Auto memory is local and per-machine: it cannot be the team's shared knowledge. Shared knowledge must be in git.

### Gaps
- Cursor's current (late-2026) memory/rules features were not verified this round; I found no primary doc in this pass. Codex "Memories" page exists but was not read.
- Spec Kit's exact on-disk paths for spec/plan/tasks in the current release were not shown on the pages fetched (older releases used `specs/NNN-feature/`; unverified now).

## Q2. Which Claude Code hook contracts can automate handoff/knowledge continuity, and what can't they do?

### Takeaway
Use `SessionStart` (matcher `startup|resume|compact`) to inject a short pointer + the current handoff; `PreCompact` stdout to steer what the compaction summary keeps; `Stop` only as a bounded nudge (respect `stop_hook_active`). No hook can make the model write a file by itself except by blocking Stop; `SessionEnd` and `PostCompact` cannot influence the model.

### Cited Findings
- [official] **SessionStart**: matchers `startup`, `resume`, `clear`, `compact`, `fork`; input includes `source`, optional `model`, and for `resume`/`fork` (v2.1.251+) `seconds_since_last_response`, `context_tokens`, `prompt_cache_likely_expired`, `estimated_cache_write_usd`. Output `hookSpecificOutput.additionalContext` (with `hookEventName: "SessionStart"`) is added before the first prompt; plain stdout on exit 0 is also added. Other output fields: `initialUserMessage`, `sessionTitle`, `watchPaths`, `reloadSkills`. Cannot block (exit 2 shows stderr only). `CLAUDE_ENV_FILE` available (append `export` lines). — [Claude Code docs: hooks](https://code.claude.com/docs/en/hooks)
- [official] **PreCompact**: matchers `manual` (`/compact`), `auto` (auto-compact window and idle compaction); input `trigger`, `custom_instructions` (user's `/compact` text or null). "When a PreCompact hook exits 0 and doesn't block, Claude Code uses its stdout as instructions for the compaction summary. Keep that stdout under 10,000 characters per hook." Exit 2 or `"decision":"block"` blocks compaction; blocking an auto compaction triggered by a context-limit error makes the request fail. `systemMessage`/`continue` are discarded. — [Claude Code docs: hooks](https://code.claude.com/docs/en/hooks)
- [official] **PostCompact**: input `trigger`, `compact_summary`; "no decision control" (good for logging/saving the summary to disk only). — [Claude Code docs: hooks](https://code.claude.com/docs/en/hooks)
- [official] **Stop/SubagentStop**: block with `{"decision":"block","reason":...}` (exit 0) or exit 2; input `stop_hook_active` ("true when Claude Code is already continuing as a result of a stop hook. Check this value... to avoid blocking on a condition that will never resolve"), `last_assistant_message`, `background_tasks`, `session_crons`; `continue:false` ends the turn regardless. — [Claude Code docs: hooks](https://code.claude.com/docs/en/hooks)
- [official] **SessionEnd**: reasons `clear`, `resume`, `logout`, `prompt_input_exit`, `other`; cannot block; all SessionEnd hooks share a 1.5-second budget. — [Claude Code docs: hooks](https://code.claude.com/docs/en/hooks)
- [official] Hooks guide example: SessionStart with matcher `compact` echoing "Reminder: use Bun... Current sprint: auth refactor." to re-inject context compaction may lose. — [Claude Code docs: hooks guide](https://code.claude.com/docs/en/hooks-guide)
- [anecdote] "I tried to create a hook that would detect when token usage was running out and write HANDOFF.md so I could switch to another agent... It never worked reliably." — [HN comment, May 2026](https://news.ycombinator.com/item?id=48051949)

### Inferences
- PreCompact is the right lever for *in-session* continuity (tell the summarizer to keep goal, acceptance criteria, decisions, failed attempts, exact next step, verify command), but it does not produce a durable file. Durability for *other agents/people* still needs the agent to write the handoff file - triggered by a rule plus a bounded Stop nudge.
- Hook-injected context is itself only summarized at compaction; the existing `session_context.py` correctly re-runs on `compact`, so a handoff injector should live in the same hook.
- Do not block PreCompact to force a handoff write: blocking a context-limit-triggered auto-compaction fails the request.
- Other tools: Codex and Cursor have hooks adapters in this plugin (`adapters/codex/hooks.json`, `adapters/cursor/hooks.json`) but their compaction events were not verified here; for them, the rule in the always-on instruction file + Stop-style hook is the portable path (gap).

### Gaps
- Equivalent PreCompact/SessionStart(compact) events for Codex, Cursor, Gemini CLI, Kiro not verified in this pass.

## Q3. What is the evidence on costs/effectiveness of context files and memory, and what fails in practice?

### Takeaway
Measured: context files raise cost ~20% and steps by 2–4 without improving success on average; developer-written files beat LLM-generated ones; repository overviews don't help; instructions *are* followed (so a wrong or stale line actively misleads). Practitioner reports: the biggest failure modes are stale/contradictory memory, auto-written memories that are wrong, bloated files, and "done" checkboxes the next agent trusts without re-checking.

### Cited Findings
- [study] Gloaguen et al., "Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?" (arXiv 2602.11988, v1 Feb 2026, v3 Sep 2026). Benchmarks: SWE-bench Lite (300 tasks, 11 repos) with LLM-generated files, and new CTXbench (138 instances, 12 repos with developer-committed files). Agents: Claude Code + Sonnet-4.5, Codex + GPT-5.2 and GPT-5.1 mini, Qwen Code + Qwen3-30b-coder. — [arXiv abs](https://arxiv.org/abs/2602.11988); [HTML](https://arxiv.org/html/2602.11988)
  - LLM-generated files: resolution −0.5 pp (SWE-bench) and −2 pp (CTXbench), not significant; cost +20% / +23%; steps +2.45 / +3.92 (significant).
  - Developer-written files: +2.4 pp on CTXbench (p=0.21, not significant), helped every agent except Claude Code; steps +3.34; cost up to +19%. Dev vs LLM-generated difference significant (p=0.038).
  - Overviews: present in 8/12 developer files and ~95–100% of LLM-generated ones, but did not reduce steps to reach the files the fix touched: "repository overviews, although popular and recommended by model providers, are not helpful."
  - Instructions are followed: `uv` used ~1.6×/instance when mentioned vs <0.01 when not; repo-specific tools 2.5 vs <0.05. Context files increased test runs, searches, reads, writes. Removing the testing section cut cost significantly; no single section changed accuracy significantly.
  - "context files are useful for specifying non-standard coding practices"; authors suggest "omitting LLM-generated context files for the time being"; improvements "should be rigorously evaluated before deployment".
- [official] Claude Code best practices: CLAUDE.md "works best when it only holds what Claude couldn't work out from the code itself"; `/init` output is "mostly removing lines". — [Claude Code best practices](https://code.claude.com/docs/en/best-practices)
- [anecdote] Staleness: "AGENTS.md and CLAUDE.md that reference renamed functions, deleted interfaces, or outdated patterns actively mislead the model... finding 10-84% of symbol references in AI config files are stale" (commenter audits TS repos; vendor-like claim, no method shown). — [HN comment, Mar 2026](https://news.ycombinator.com/item?id=47531882)
- [anecdote] Auto memory wrong/stale: user disabled Claude memory because "it kept writing down things to memory that didn't need to be in memory, including severely wrong statements that then would confuse it later"; needed both `autoMemoryEnabled:false` and `autoDreamEnabled:false` at user level; others: "if anything is worth being remembered, it will be in code comments, git commit messages, CLAUDE.md or other formal documentation." — [HN thread "Memorizing session transcripts isn't useful", Jul 2026](https://news.ycombinator.com/item?id=48777552)
- [anecdote] TODO-list false completion: "I've had an agent work through every one on the list, confidently telling me steps are done, only to find that's not the case." — [HN comment, Jan 2026](https://news.ycombinator.com/item?id=46737570)
- [anecdote] Even with strategy.md + progress.md (~80k tokens of context) "the same confusion frequently happens" — context alone doesn't fix reasoning errors. — [HN comment, Aug 2025](https://news.ycombinator.com/item?id=45060549)
- [vendor-claim, 392 HN points] "Agents don't need memory, they need documentation": similarity-retrieved memories can't tell what is current ("The past is treated as truth", "The store is unauditable"); record "only what the code cannot provide" (requirements, decisions, constraints, standards); inject only a lean catalog at session start; the working agent writes docs while it still has context; "Facts should be rewritten when truth changes. No appending." — [liao.gg blog](https://liao.gg/blog/agents-dont-need-memory); [HN discussion](https://news.ycombinator.com/item?id=49959933)
- [anecdote, Reddit r/ClaudeAI Dec 2026] Team memory weak spots: instruction files "too manual to keep up with architectural decisions"; built-in memories: "nobody reviews those changes and it tends to accumulate facts without... retiring the ones that are no longer relevant"; memory banks "mix long-term project knowledge with temporary" state. — [Reddit post](https://reddit.com/r/ClaudeAI/comments/1yidcxn/how_do_you_share_project_memory_across_your_team/) (snippet via arctic-shift API; full thread not readable)
- [anecdote, Reddit Dec 2026] "Writing architectural rules in CLAUDE.md helps, but automated dependency checks, runtime invariants and integration tests are what actually keep those rules from becoming outdated documentation." — [Reddit post](https://reddit.com/r/ClaudeAI/comments/1y9tbh6/three_months_of_building_an_agent_harness_with/)
- [anecdote, Reddit Nov–Dec 2026] Two independent builders moved to *proposal-then-approve* for memory edits (nightly session proposes new note / CLAUDE.md fix / drop outdated note; nothing changes until approved), motivated by Claude "confidently using an outdated page". — [Reddit](https://reddit.com/r/ClaudeAI/comments/1yayh2w/my_claude_code_sessions_kept_relearning_the_same/); [Reddit](https://reddit.com/r/ClaudeAI/comments/1y9amkf/i_built_a_shared_knowledge_base_for_a_team_and/)
- [anecdote] Context-file hygiene: ~20 unused skills cost ~3k tokens; clean duplicate/outdated global rules. — [HN comment, Nov 2026](https://news.ycombinator.com/item?id=50425851)

### Inferences
- Because agents follow instructions reliably (study), a stale line is worse than a missing one. Every durable knowledge entry needs a way to be checked (path/command/symbol it refers to) and a rule "rewrite or delete, don't append".
- The study measured *repository-level* context files on single-issue tasks; it did not test task-state handoff files. Handoff value is supported only by official harness design and anecdotes - label it so.
- Overviews/architecture prose should be minimal (pointer-level); non-standard commands, conventions, pitfalls and decisions-with-why are the high-value content.

### Gaps
- No controlled study found on handoff-note format/length vs resumption success. No measured data on ADR use by agents.
- The 10–84% staleness figure is unverified (single commenter, no method).

## Q4. What do practitioners actually put in a handoff note, how long, where stored, when written, how kept fresh?

### Takeaway
Working pattern (many independent anecdotes): a short HANDOFF.md per task with state, what was tried and dropped, next step, learnings; written before `/clear`/compaction/agent switch and at session end; read at session start; archived/deleted when the work finishes. Failures: notes that are never retired, one shared file colliding across parallel branches, and trusting "done" items.

### Cited Findings
- [anecdote] "I keep a short handoff.md with what's in progress, what got tried and dropped, and the next step, otherwise the next session just rebuilds the same context from a noisy transcript" (written before clearing context). — [HN, Nov 2026](https://news.ycombinator.com/item?id=50572831)
- [anecdote] Prompt used: "Describe the current project or larger task in progress, then give a breakdown of all the planned sub-tasks with status, explain any learnings, then note what work is remaining. Write this in a file called HANDOFF.md." — [HN, Nov 2026](https://news.ycombinator.com/item?id=50375342)
- [anecdote] Projects directory with `LOG.md, HANDOFF.md, DECISIONS.md`, a plan folder, absolute paths to code, version-controlled; repeatable processes as skills. — [HN, Nov 2026](https://news.ycombinator.com/item?id=50375274)
- [anecdote] `docs/` holds plans, `schema.md`, notes on "gnarly" decisions the LLM keeps tripping on, and `handoff.md`; stale/completed docs move to `docs/archive/`; AGENTS.md says read docs, ignore archive, and acknowledge which docs were read; plus a "project drift" check skill. — [HN, Oct 2026](https://news.ycombinator.com/item?id=49959933)
- [anecdote] `/handoff` slash command writes dated files `docs/agents/handoff/2026-03-30-001-<topic>.md`; CLAUDE.md says "Read docs/agents/handoff/*.md for context". — [HN, Mar 2026](https://news.ycombinator.com/item?id=47581936)
- [anecdote] Pairs of `roadmap.md` (big maintained checklist) + `handoff.md` (current state, session notes, knowledge) per module; sessions start from CLAUDE.md + the relevant pair. — [HN, Mar 2026](https://news.ycombinator.com/item?id=47239621)
- [anecdote] HANDOFF.md written "between compacting"; quoting Claude docs: add to CLAUDE.md when "Claude makes the same mistake a second time", a review catches something Claude should have known, or "You type the same correction... that you typed last session". — [HN, Jul 2026](https://news.ycombinator.com/item?id=49038414)
- [anecdote] HANDOFF.md used to move work to a different model when quota runs out (cross-agent portability). — [HN, Feb 2026](https://news.ycombinator.com/item?id=46901825)
- [anecdote] End of a usage window: write failing tests first, then pass a `handoff.md` (finished plan) to a fresh context. — [HN, Apr 2026](https://news.ycombinator.com/item?id=47641316)
- [anecdote] "AGENTS.md + a progress.md in the repo... survives switching between claude code and codex, and you can actually see it in a diff" (turned off built-in memory). — [HN, Nov 2026](https://news.ycombinator.com/item?id=50406633)
- [anecdote] PROGRESS.md as "Current Frontier"; agent confirms the milestone it identified at session start. — [HN, Apr 2026](https://news.ycombinator.com/item?id=47960527)
- [official] Cline: update `activeContext.md` after each session and before a new conversation. — [Cline docs](https://docs.cline.bot/prompting/cline-memory-bank)

### Inferences
- Minimal robust handoff content (union of official + anecdote, pruned to what a cold reader needs): goal + acceptance criteria; branch + last commit + clean/dirty; done (each with the command that proved it); in progress (exact file/function, state); next step (one, concrete); how to verify (commands); decisions + why (link ADR if lasting); tried and dropped (with reason); gotchas; open questions for the human; date + author/agent.
- Length: no study. Practitioner notes are "short"; the Anthropic summary budget for sub-agents is 1–2k tokens. A cap of ~60 lines / ~2,000 chars makes it injectable by SessionStart without bloat.
- Storage: git-tracked beats local for cross-person/cross-agent handoff (diffable, survives machines, works across tools); a single shared `HANDOFF.md` on main collides across parallel branches → name it per branch/task and delete it (or fold into the PR description) at merge. Local-only (`CLAUDE.local.md`, auto memory) is fine for personal state only.
- Freshness: update in place (overwrite sections), stamp date + commit SHA; a reader can compare that SHA to `git log` to detect staleness; delete when merged; durable lessons get promoted to knowledge files/ADRs, not left in the handoff.

### Gaps
- Reddit full threads were not readable (reddit.com fetch blocked; arctic-shift comment search requires subreddit+author parameters), so Reddit evidence is limited to post bodies.

## Q5. What structure keeps project knowledge small and current, and how should agents read it?

### Takeaway
Small always-loaded index (non-standard commands, conventions, pitfalls, pointers) + on-demand topic files (decisions/ADRs, glossary, pitfalls per area via path-scoped rules) + git as the event log. Only record what code/git can't tell; one fact in one place; rewrite, don't append; executable checks over prose where possible.

### Cited Findings
- [official] Claude Code: <200 lines per CLAUDE.md; move area-specific content to path-scoped rules or skills; auto memory index ≤200 lines/25KB with topic files on demand. — [Claude Code docs: memory](https://code.claude.com/docs/en/memory)
- [official] Kiro: product/tech/structure split; `fileMatch`/`auto`/`manual` inclusion; "keep always-included files short". — [Kiro steering](https://kiro.dev/docs/steering/)
- [official] Codex: 32 KiB combined cap; nested AGENTS.md per service. — [Codex AGENTS.md](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- [study] Overviews don't help; non-standard practices do; context costs ~20%. — [arXiv 2602.11988](https://arxiv.org/html/2602.11988)
- [official] ADRs: short, numbered, superseded not deleted. — [Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions)
- [vendor-claim] Lean catalog injected at start; docs read on demand; rewrite facts. — [liao.gg](https://liao.gg/blog/agents-dont-need-memory)

### Inferences — ROAST & ITERATE (recorded)

**Draft 1** (naive): `memory-bank/` with 6 files (Cline-style) + HANDOFF.md at repo root + DECISIONS.md log; agent reads all at session start; Stop hook blocks until HANDOFF.md updated.

**Roast 1:**
- Reading 6+ files every session = the +20% cost / extra-steps result with no accuracy gain; architecture/overview files are exactly the content the study found useless.
- Root `HANDOFF.md` on main: two parallel branches edit the same file → merge conflicts, and the merged file describes neither branch. Stale forever after merge.
- Append-only DECISIONS.md grows unbounded and mixes superseded with current decisions → contradictions ("Claude may pick one arbitrarily").
- Stop hook blocking every turn until HANDOFF is touched: Stop fires at every turn end, so it nags on Q&A turns, encourages ritual edits (bump a date), and risks loops (must honour `stop_hook_active`).
- "Done" checkboxes in prose are trusted by the next agent (HN false-completion anecdote) - nothing forces re-verification.
- Duplicates what CLAUDE.md/AGENTS.md already say → drift between copies.

**Draft 2:** single index in AGENTS.md/CLAUDE.md (≤15 lines "Knowledge" section, pointers only); `docs/agent/handoff/<branch>.md` (≤60 lines, overwrite in place, date + SHA, deleted at merge); `docs/decisions/NNNN-*.md` ADR-lite; `docs/agent/pitfalls.md`; SessionStart hook injects the current branch's handoff (truncated) + staleness warning; PreCompact prints summary instructions; Stop hook nudges once.

**Roast 2:**
- Branch-name file breaks for detached HEAD, trunk-based teams committing to main, and branch names with `/` → sanitize name; fallback to `docs/agent/handoff/main.md` only for trunk users; tell reader the file is advisory.
- Committing handoff files to feature branches pollutes PR diffs and reviewers may merge them → add "delete handoff or move its content to the PR description before merge" to the verify/PR checklist; optional CI warning if `docs/agent/handoff/*.md` exists on the default branch. Teams that refuse tracked files: allow `.gitignore`d `.agent/handoff/` (local-only, documented downside: no cross-person handoff).
- `pitfalls.md` becomes a dumping ground → each entry must name a checkable anchor (file/command/symbol) and date; prefer turning a repeated pitfall into a test/lint/hook (setup.md already says "turn repeated mistakes into a check, not another sentence").
- Stop nudge still noisy → only fire when (a) the working tree has changes vs HEAD or new commits this session, AND (b) handoff file is older than the newest change, AND (c) `stop_hook_active` is false; and make it opt-in (`QG_HANDOFF=1`) because many tasks are single-session and need no handoff.
- SessionStart injection of the handoff duplicates content the agent then reads again → inject only the first ~1,500 chars + path; the agent reads the rest on demand.
- Auto memory overlap: personal/local facts in auto memory are fine, but team facts must not live only there (not shared, unreviewed) → rule: "team-relevant facts go to the repo files, not memory".
- Must be language/OS/tool agnostic: Markdown files + Python stdlib hook (same as existing scripts); for tools without hooks, the always-on core bullet carries the behaviour.

**Draft 3 = final proposal below.**

### Gaps
- No evidence on optimal knowledge-file count; recommendation relies on official size guidance + study cost data.

## Q6. Concrete proposal for ai-code-quality-guard (file layout, templates, ≤3 core rules, hook design)

### Takeaway
Add one action (`actions/handoff.md`) + two short templates + extend `hooks/session_context.py` with a `--handoff` mode and add `PreCompact` and opt-in `Stop` handoff hooks; add 3 bullets to the core (or 2, merging with the existing "End with what you ran" bullet).

### Cited Findings
- Design grounded in: Anthropic harness (progress file + structured status + re-verify at start + commits as checkpoints) — [Anthropic](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents); hook contracts — [Claude Code hooks](https://code.claude.com/docs/en/hooks); size and "only what code can't tell" — [Claude Code memory](https://code.claude.com/docs/en/memory), [arXiv 2602.11988](https://arxiv.org/html/2602.11988); ADR format — [Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions); per-task handoff, archive/delete when done — [HN](https://news.ycombinator.com/item?id=49959933), [HN](https://news.ycombinator.com/item?id=47581936).

### Inferences

**File layout (in the user's repo; all optional, created only when needed):**
```
AGENTS.md / CLAUDE.md        existing; add a ≤15-line "## Project knowledge" section: non-standard commands,
                             conventions, and POINTERS to the files below (no overview prose)
docs/agent/handoff/<branch>.md   one per in-flight task/branch; ≤60 lines; overwritten in place;
                                 deleted (or moved into the PR description) before merge
docs/decisions/NNNN-<noun-phrase>.md   ADR-lite, ≤1 page; superseded, never edited away
docs/agent/pitfalls.md       ≤40 lines; each entry: date · anchor (file/cmd/symbol) · what goes wrong · do instead
docs/agent/glossary.md       only if the domain has terms code doesn't explain (optional)
(.claude/rules/<area>.md with paths:   area-specific conventions/pitfalls for Claude Code; Kiro fileMatch equivalent)
```
Local-only alternative (team opts out of tracked handoffs): `.agent/handoff/` in `.gitignore` - personal resume only.

**Template: handoff (≤60 lines)**
```
# Handoff: <task> — <YYYY-MM-DD> @ <short SHA> (<agent/person>)
Goal: <1-2 lines> · Acceptance: 1. … 2. …
State: branch <name>, <clean|dirty: files>, last commit "<msg>"
Done (proved): - <item> — `<command>` -> <result line>
In progress: <file:function> — <what is half-done, what is broken right now>
Next step: <one concrete action>
Verify: `<test/typecheck/build command>` (run this FIRST; don't trust "Done" until it passes)
Decisions: - <decision> because <why> (ADR-NNNN if lasting)
Tried and dropped: - <approach> — <why it failed>
Gotchas: - <non-obvious trap with anchor>
Open questions (need a human): - …
Do not touch: <files/areas out of scope>
```
**Template: ADR-lite** — `# NNNN <noun phrase>` / Status (proposed|accepted|superseded by NNNN) / Context (facts) / Decision ("We will …") / Consequences (good and bad) / Date.

**Agent rules (≤3 core bullets, tool-agnostic):**
1. Before you stop with unfinished work, compact, or hand over: rewrite the task's handoff note in place (state, next step, verify command, decisions + why, tried-and-dropped) with date and commit; delete it when the work merges.
2. When starting or resuming: read the handoff and `git log`/`git status`, then run its verify command before trusting anything marked done.
3. Record only what code and git can't tell (non-standard commands, decisions + why, pitfalls with an anchor) in the repo files, one fact in one place; rewrite or delete stale lines instead of appending; team facts never only in personal/auto memory.

**Hook design (Claude Code; Python stdlib like existing scripts):**
- `SessionStart` matcher `startup|resume|clear|compact` → extend existing `session_context.py --handoff`: find `docs/agent/handoff/<sanitized-branch>.md` (or `.agent/handoff/`); if present add to `additionalContext`: path, first ~1,500 chars, and a staleness line if the note's SHA ≠ HEAD or commits exist after its date ("handoff is N commits behind HEAD - verify before trusting"). Keep total injected ≤ ~2,000 chars. Never blocks; any error → exit 0, no output (matches current hook policy).
- `PreCompact` (matchers `manual|auto`) → `handoff_precompact.py` prints ≤1,500 chars of summary instructions: "Preserve verbatim: goal + acceptance criteria, decisions with reasons, approaches tried and why they failed, exact current file/function and next step, verify commands and their last results, unresolved errors, user constraints. Drop raw tool output." Never block (blocking auto-compact on context-limit fails the request).
- `Stop` (opt-in `QG_HANDOFF=1`) → `handoff_stop.py`: if `stop_hook_active` is true → exit 0. Block once with `{"decision":"block","reason":"Update docs/agent/handoff/<branch>.md (template in skill actions/handoff.md) or say why no handoff is needed."}` only when the working tree differs from HEAD or commits were made this session AND the handoff file is missing/older than the newest change. Could be folded into existing `stop_quality_gate.py` to keep one Stop hook.
- `PostCompact`/`SessionEnd`: not used (no model influence; SessionEnd has a 1.5 s budget) - optionally log `compact_summary` for audit only.
- Other tools: Codex/Cursor/Gemini via core bullets in AGENTS.md/GEMINI.md/.mdc (adapters/instructions) + Stop-equivalent hooks where adapters exist (unverified); CI optional check: warn if `docs/agent/handoff/*.md` reaches the default branch, and run `/doctor prompt-audit`-style staleness checks (paths in knowledge files exist) as a lightweight script.

**Plugin changes (where it fits existing structure):** new `actions/handoff.md` (write/resume/promote-to-knowledge steps, templates, level notes); SKILL.md router row "Pause, switch agent/person, resume, 'continue where we left off', before compaction → handoff"; replace plan.md's "NOTES.md only if the user agrees" line with a pointer to handoff; setup.md step to add the "Project knowledge" index section and optional hooks; verify.md report gains "Handoff: updated/deleted/not needed".

### Gaps
- None of the proposed hooks were implemented or run in this research pass; hook behaviour is designed from the docs, not tested.
- Whether per-turn Stop nudges measurably improve handoff quality is unmeasured; keep opt-in and evaluate (the study's advice: evaluate before deploying).
