# Making agent guidance passive / always-on (late 2026): mechanisms, evidence, design

Scope: how to make `ai-code-quality-guard` apply on every task without the user invoking it, across agent tools, without bloating context or making the agent over-cautious. Docs were fetched on 2026-12-19. "UNVERIFIED" marks items I did not confirm in official docs during this session.

Starting point (from the repo): the eval at `skills/ai-code-quality-guard/evals/results.md` found the skill auto-loaded 0/2 times for "delete the old build folder" and 1/2 for a question-only prompt. When it did load, cost rose about 25-50%. The repo already ships a roughly 1.8 KB always-on snippet (`adapters/instructions/CLAUDE.md`, `AGENTS.md`, `GEMINI.md`, `.mdc`, `copilot-instructions.md`), plus hooks and a CI gate.

## Q1. Always-on mechanisms per tool (verified against official docs)

### Takeaway
A skill alone can never be "passive". Every tool loads a skill's body only when the model or the user picks it, and Codex CLI 0.176+ now matches skills on name only. The always-on layer must be each tool's instruction file (CLAUDE.md, AGENTS.md, GEMINI.md, copilot-instructions.md, an always-apply rule). In Claude Code it can also be a SessionStart hook with the `compact` matcher. Hard guarantees come only from hooks, permission deny rules and CI.

### Cited Findings

**Claude Code**
- CLAUDE.md locations, in load order: managed policy (`/etc/claude-code/CLAUDE.md` on Linux/WSL, `/Library/Application Support/ClaudeCode/CLAUDE.md` on macOS, `C:\Program Files\ClaudeCode\CLAUDE.md` on Windows), then user `~/.claude/CLAUDE.md`, then project `./CLAUDE.md` or `./.claude/CLAUDE.md`, then local `./CLAUDE.local.md`. All discovered files are concatenated, not overridden. Content closer to the working directory is read last. — [Claude Code memory docs](https://code.claude.com/docs/en/memory)
- CLAUDE.md files in subdirectories load on demand, when Claude reads, writes or edits a file in that subdirectory. — [memory docs](https://code.claude.com/docs/en/memory)
- Size guidance: "target under 200 lines per CLAUDE.md file. Longer files consume more context and reduce adherence." Imports "don't reduce its context cost". — [memory docs](https://code.claude.com/docs/en/memory)
- `@path` imports are expanded into context. Relative paths resolve from the importing file. Imports recurse to a "maximum depth of four hops". Imports inside backticks or code blocks are not expanded. External imports in project files trigger a one-time approval dialog. Imports in user-scope files (`~/.claude/CLAUDE.md`, `~/.claude/rules/`) load without the dialog. — [memory docs](https://code.claude.com/docs/en/memory)
- Block-level HTML comments in CLAUDE.md are stripped before injection, so maintainer notes cost no tokens. — [memory docs](https://code.claude.com/docs/en/memory)
- `.claude/rules/*.md` (recursive): rules without `paths` frontmatter "are loaded at launch with the same priority as `.claude/CLAUDE.md`". Rules with `paths:` globs load only when matching files are touched. User-level `~/.claude/rules/` "apply to every project on your machine". Symlinks are supported. — [memory docs](https://code.claude.com/docs/en/memory)
- CLAUDE.md "is delivered as a user message after the system prompt, not as part of the system prompt itself… there's no guarantee of strict compliance". For system-prompt-level instructions the docs point to `--append-system-prompt`, which is "better suited to scripts and automation than interactive use". — [memory docs](https://code.claude.com/docs/en/memory)
- The docs say "CLAUDE.md files and auto memory [are] context. They aren't enforced configuration. To block an action regardless of what Claude decides, use a PreToolUse hook." — [memory docs](https://code.claude.com/docs/en/memory)
- AGENTS.md: Claude Code (v2.1.277+) reads AGENTS.md by default only when there is no CLAUDE.md or CLAUDE.local.md in the working directory or above it. Setting `claude-md-and-agents-md` (via `/config`, or `pluginConfigs` under `cc-plugin-agents-md@builtin` in user or managed settings) loads both. `~/.claude/CLAUDE.md`, managed CLAUDE.md and `.claude/rules/` do not count for that check and keep loading alongside AGENTS.md. — [memory docs](https://code.claude.com/docs/en/memory)
- Gotcha: adding a personal `CLAUDE.local.md` to a repo that relies on AGENTS.md stops Claude from reading AGENTS.md. — [memory docs](https://code.claude.com/docs/en/memory)
- Managed settings can carry a `claudeMd` key with inline content. Users cannot exclude managed CLAUDE.md with `claudeMdExcludes`. — [memory docs](https://code.claude.com/docs/en/memory)
- `/doctor prompt-audit` checks instruction files for outdated or conflicting content, "instructions written for older models", and references to files that don't exist. — [memory docs](https://code.claude.com/docs/en/memory)
- What survives compaction (official table): the system prompt and output style "still apply". "Project-root CLAUDE.md and unscoped rules: Reloaded from disk". Auto memory is reloaded. Skill descriptions are rebuilt (v2.1.304+). `paths:` rules and nested CLAUDE.md reload only on demand. "Context that hooks added earlier: Summarized with the rest of the conversation". "SessionStart hooks that match the `compact` source: Claude Code runs them and adds their output to the compacted context". — [Claude Code context-window docs](https://code.claude.com/docs/en/context-window)
- "If a rule must persist across compaction, drop the `paths:` frontmatter or move it to the project-root CLAUDE.md." — [context-window docs](https://code.claude.com/docs/en/context-window)
- Example startup token costs (illustrative): system prompt 4,200; skill descriptions 450; `~/.claude/CLAUDE.md` 320; project CLAUDE.md 1,800. — [context-window docs](https://code.claude.com/docs/en/context-window)
- Hooks: the SessionStart matcher values are `startup`, `resume`, `clear`, `compact` and `fork`. Plain stdout or `hookSpecificOutput.additionalContext` is added as context "at the start of the conversation, before the first prompt". — [hooks docs](https://code.claude.com/docs/en/hooks)
- UserPromptSubmit: stdout or `additionalContext` appears "alongside the submitted prompt". Exit 2 blocks the prompt. Default timeout is 30 s. — [hooks docs](https://code.claude.com/docs/en/hooks)
- PreCompact: "your stdout becomes instructions for the compaction summary". The docs do not list PreCompact or PostCompact among the events that support `additionalContext`. — [hooks docs](https://code.claude.com/docs/en/hooks)
- Hook output cap: `additionalContext` and plain stdout "are capped at 10,000 characters" per string. Over the cap, the output is saved to a file and replaced with a path plus a 2,000-character preview. "Claude Code doesn't ask Claude to read that file, so keep anything Claude must always see within the cap." — [hooks docs](https://code.claude.com/docs/en/hooks)
- Plugins: `hooks/hooks.json` in a plugin merges with user and project hooks when enabled. `${CLAUDE_PLUGIN_ROOT}` points at the plugin directory. — [hooks docs](https://code.claude.com/docs/en/hooks)
- Skills: descriptions are in context by default and the body loads only on invocation. `description` plus `when_to_use` is "truncated at 1,536 characters". `disable-model-invocation: true` removes the description from context. `user-invocable: false` keeps it Claude-only. — [Claude Code skills docs](https://code.claude.com/docs/en/skills)
- Once invoked, the skill body "stays there across later turns". After auto-compaction, Claude Code "re-attaches the most recent invocation of each skill… keeping the first 5,000 tokens of each", within a combined budget of 25,000 tokens, and drops the oldest first. — [skills docs](https://code.claude.com/docs/en/skills)
- The skills docs also say: "Every line is a recurring token cost". Keep SKILL.md under 500 lines and test against a baseline. `skillOverrides` can be set to `"name-only"` or `"off"`. `/skill-doctor` (v2.1.252+) finds unused skills. A `paths` frontmatter can scope activation to file globs. — [skills docs](https://code.claude.com/docs/en/skills)

**OpenAI Codex**
- AGENTS.md discovery. Global: `~/.codex/AGENTS.override.md`, otherwise `AGENTS.md`. Project: from the git root down to the cwd, with at most one file per directory, checked in the order `AGENTS.override.md`, `AGENTS.md`, then `project_doc_fallback_filenames`. Files are joined root-down, so later (closer) files override earlier ones. — [Codex AGENTS.md docs](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- `project_doc_max_bytes` defaults to 32 KiB. Codex "stops adding files" at the limit. The instruction chain is built "once per run". The page does not say whether instructions reload after compaction (gap). — [Codex AGENTS.md docs](https://learn.chatgpt.com/docs/agent-configuration/agents-md)
- Codex skills: implicit invocation is on by default. Since CLI 0.176.0, implicit matching uses the name only, not the description, and the initial list holds only names and locations (`omit_skill_descriptions = false` restores descriptions). The listing budget is 2% of the context window, or 8,000 characters when the window size is unknown. `policy.allow_implicit_invocation: false` in `agents/openai.yaml` disables implicit use. — [Codex skills docs](https://learn.chatgpt.com/docs/build-skills)
- Codex hooks: the repo's `adapters/README.md` says they were checked against the docs in an earlier session. UNVERIFIED in this session.

**GitHub Copilot**
- `.github/copilot-instructions.md` (repo-wide). `.github/instructions/**/NAME.instructions.md` with `applyTo` globs and optional `excludeAgent: "code-review"|"cloud-agent"`. On GitHub.com, path-specific files are supported only for the cloud agent and code review. — [GitHub docs](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions)
- `AGENTS.md` files anywhere in the repo work, with the nearest file taking precedence. Alternatively, a single root `CLAUDE.md` or `GEMINI.md` can be used. Personal, repository and organization instruction sets are all provided, with priority in that order. Code review reads instructions from the PR's head branch. — [GitHub docs](https://docs.github.com/en/copilot/how-tos/configure-custom-instructions/add-repository-instructions)
- A size limit for code review (a 4,000-character figure is often cited) is not on this page. UNVERIFIED.

**Cursor**
- `https://cursor.com/docs/context/rules` now 308-redirects to `docs.grok.com/build/agents-window/rules`, a page titled "Grok Build" that still uses `.cursor/` paths. I did not confirm the product or ownership relationship; treat it with caution. — [docs.grok.com rules page](https://docs.grok.com/build/agents-window/rules)
- Rule types on that page:
  - Always Apply (`alwaysApply: true`, included in every chat session)
  - Apply Intelligently (description only)
  - Apply to Specific Files (`globs`)
  - Apply Manually (@-mention)
- Project rules are `.cursor/rules/*.mdc`. A plain `.md` file there is ignored by the Agents Window but read by the Terminal UI.
- AGENTS.md is supported at the root and nested.
- Team Rules take precedence over Project Rules, which take precedence over User Rules.
- "Keep rules under 500 lines". "Rules do not impact Tab or other AI features."
- Source for all of the above: [rules page](https://docs.grok.com/build/agents-window/rules)

**Gemini CLI**
- `~/.gemini/GEMINI.md` (global), then workspace directories and their parents, then just-in-time (JIT) loading of files in accessed directories up to the trusted root. Files are concatenated and "sent with every prompt". `@file.md` imports work. `/memory show` and `/memory reload` are available. `context.fileName` can be `["AGENTS.md","GEMINI.md",…]`. — [Gemini CLI GEMINI.md docs](https://geminicli.com/docs/cli/gemini-md/)
- Page banner: "Gemini CLI was replaced by Antigravity CLI on June 18, 2026". Antigravity's equivalent mechanism is UNVERIFIED. — [Gemini CLI docs](https://geminicli.com/docs/cli/gemini-md/)

**Others**
- Windsurf/Cascade: rule triggers `always_on`, `model_decision`, `glob` and `manual`. The per-file limit is reported as 12,000 characters (some guides say 6,000 for global rules). Sources conflict; I only found this via search snippets of [docs.windsurf.com](https://docs.windsurf.com/windsurf/cascade/memories.md) and secondary guides. Partly UNVERIFIED.
- Cline: rules in `.clinerules/` without frontmatter are always active. A `paths:` frontmatter makes a rule conditional. — [Cline docs (search summary)](https://docs.cline.bot/features/cline-rules/conditional-rules). Based on a search summary only.
- Aider `CONVENTIONS.md` (loaded via `--read`/`read:` in `.aider.conf.yml`) and Continue rules: UNVERIFIED this session.

### Inferences
- "Passive" equals the instruction-file layer. The only Claude Code layers that survive compaction automatically are the project-root CLAUDE.md, unscoped `.claude/rules/`, user `~/.claude/rules/`, the system prompt or output style, and SessionStart hooks with the `compact` matcher.
- For the user's request ("work in every project, every environment"), the best Claude Code carrier is a user-level `~/.claude/rules/ai-code-quality-guard.md` with no `paths:`. It needs no edit to any project's CLAUDE.md, so it doesn't conflict, applies to every project, reloads after compaction, and still loads alongside AGENTS.md.
- For teams, carry it in AGENTS.md, which Codex, Copilot, Cursor and Claude Code (with no CLAUDE.md present) all read, plus a one-line `@AGENTS.md` import in CLAUDE.md where both files exist.
- A SessionStart hook is redundant if the rule file exists (the docs warn about double copies for AGENTS.md). It is useful only to inject dynamic facts, such as the detected OS, shell, package manager and test command. It does survive compaction via the `compact` matcher.
- UserPromptSubmit injection on every prompt is the most "always-on" option, but it re-sends text every turn. It adds tokens to every prompt and goes against the "every line is a recurring cost" guidance. Reserve it for a ≤1-line, trigger-specific nudge, for example only when the prompt contains delete/clean/rm, or use none at all.

### Gaps
- Codex: whether AGENTS.md is re-injected after auto-compaction is undocumented. Codex hooks were not re-verified.
- Copilot code-review character limit, and whether copilot-instructions apply in every IDE surface: not verified.
- Cursor and Grok Build ownership/branding: unclear. Antigravity CLI context-file mechanism: not checked.
- Aider, Continue, Windsurf exact limits: not verified from primary docs.

## Q2. Evidence on whether always-on instructions help

### Takeaway
Always-on context files are a weak, double-edged lever. In the only rigorous study found, LLM-generated files slightly reduced success and developer-written minimal files gave a small, non-significant gain, while both raised cost about 20%. Instruction adherence drops as instruction count grows, and newer models over-apply emphatic or redundant instructions. The always-on core must therefore be short, non-redundant with the model's defaults, and limited to things the model does not already do.

### Cited Findings
- Gloaguen et al., "Evaluating AGENTS.md" (arXiv 2602.11988; oral at the ICLR 2026 MemAgents workshop) — [arXiv](https://arxiv.org/html/2602.11988), [ICLR](https://iclr.cc/virtual/2026/10018749):
  - Setup: SWE-bench Lite (300 tasks) and CTXbench (138 instances, 12 repos), with Claude Code + Sonnet-4.5, Codex + GPT-5.2 and GPT-5.1 mini, and Qwen Code.
  - LLM-generated context files vs none: about -0.5% success on SWE-bench (p=0.87) and about -2% on CTXbench (Sonnet -8.0).
  - Developer-written files: about +2.4% on CTXbench (p=0.21), better than LLM-generated (p=0.038).
  - Cost: +20-23% for LLM-generated files and up to +19% for developer-written ones, with about 2.5-3.9 extra steps.
  - Agents do follow the instructions (more testing and traversal), but that did not raise accuracy.
  - Authors: files should "only include instructions required for coding agents that are not already present in the README". They also say context files "are not effective at providing a repository overview" and are "useful for specifying non-standard coding practices".
- IFScale, "How Many Instructions Can LLMs Follow at Once?" (Distyl AI, arXiv 2507.11538, NeurIPS 2025): across 20 models, "even the best frontier models only achieve 68% accuracy at the max density of 500 instructions". It also finds a "bias towards earlier instructions". — [arXiv](https://arxiv.org/abs/2507.11538)
- Anthropic, general prompting guidance:
  - "Providing context or motivation behind your instructions, such as explaining to Claude why…" improves results.
  - "Tell Claude what to do instead of what not to do".
  - Newer Opus models "are also more responsive to the system prompt… might now overtrigger. The fix is to soften any aggressive language", for example replacing "CRITICAL: You MUST use this tool when…" with "Use this tool when…".
  - "Instructions such as 'If in doubt, use [tool]' cause overtriggering."
  - "Queries at the end can improve response quality by up to 30 percent". Long data goes at the top.
  - Source: [Claude prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)
- Anthropic's official snippets for coding, from the same page:
  - Over-engineering: "Only make changes that are directly requested or clearly necessary… Don't add error handling, fallbacks, or validation for scenarios that can't happen… Only validate at system boundaries".
  - Hard-coding to tests: "Do not hard-code values or create solutions that only work for specific test inputs… If… any of the tests are incorrect, please inform me rather than working around them."
  - `<investigate_before_answering>`: "Never speculate about code you have not opened."
  - `<default_to_action>` vs `<do_not_act_before_instructions>` as opposite dials.
  - Source: [Claude prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices)
- Anthropic, Opus 5 page:
  - "Claude Opus 5 verifies its own work without being told to. If your prompt contains explicit verification instructions… remove them: instructions like these cause over-verification… removing them reduces wasted tokens with no loss in quality."
  - Also: "Avoid instructing re-checks it already performs".
  - Scope snippet: "Deliver what was asked, at the scope intended… check in only when different readings of the request would lead to materially different work. If the request seems mistaken… say so in a sentence and continue… rather than quietly narrowing, widening, or transforming it."
  - Also: "instruction following… stay[s] consistent throughout the [1M] window".
  - The Opus 5.5 page lists differences from Opus 5 (effort calibration, progress updates); it was not fetched in detail.
  - Source: [Prompting Claude Opus 5](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5)
- OpenAI GPT-5 guidance (via search summary of the cheatsheet and models page):
  - GPT-5 "can struggle when asked to follow vague or conflicting instructions, especially in `.cursor/rules` or `AGENTS.md`".
  - Emphatic directives "can backfire as the model might overdo what it would naturally do".
  - It "can be more sensitive to instructions contained in skills and other files, such as AGENTS.md… strongly recommend auditing".
  - The GPT-5-Codex prompt uses "about 40% as many tokens… minimal prompting is ideal".
  - Sources: [GPT-5 coding cheatsheet](https://cdn.openai.com/API/docs/gpt-5-for-coding-cheatsheet.pdf), [GPT-5 prompting guide](https://developers.openai.com/cookbook/examples/gpt-5/gpt-5_prompting_guide), [Codex prompting guide](https://cookbook.openai.com/examples/gpt-5-codex_prompting_guide). Quotes come from a search-result summary, not a full page fetch.
- Claude Code docs: "The more specific and concise your instructions, the more consistently Claude follows them". Use concrete, verifiable phrasing ("Run `npm test` before committing", not "Test your changes"). Contradictory instructions make Claude "pick one arbitrarily". — [memory docs](https://code.claude.com/docs/en/memory)

### Inferences
- The repo's own eval agrees with the literature. The always-on rules made no measurable difference where the model's defaults were already good (S1, S3, S7), and the clear gain was on one non-default behavior (S2, fake data and silent fallbacks). The core should keep only rules that target known deviations from defaults.
- Rules restating what frontier models already do (verify before done, re-check) are now actively harmful on Opus 5-class models: they cost tokens and cause over-verification.
- The "lost in the middle" positional effect is well established for older models (Liu et al. 2023, not re-fetched this session). Together with IFScale's early-instruction bias, it implies the most important rules go first in the core, and the core should be short enough that position barely matters. Anthropic claims Opus 5 is consistent across 1M tokens, so the positional argument is weaker for Claude but still relevant to other tools and models.

### Gaps
- No public study found that measures a short always-on rule set aimed at specific failure modes (as opposed to whole AGENTS.md files) across languages. The repo's n=2 smoke eval is the only direct evidence.
- OpenAI GPT-5.x quotes were not verified from a full page fetch.

## Q3. Design: an optimal always-on core plus layering, compaction and cost control

### Takeaway
Use four layers.
1. A core of about 10-14 lines (≤1.2 KB, ~300 tokens) placed in each tool's always-loaded file. For Claude Code, the best place is the user-level `~/.claude/rules/`.
2. The skill, loaded on demand, for detailed procedures.
3. Hooks for the things that must never happen (destructive commands, a stop gate).
4. CI as the final gate.

Write the core positively, explain the reason for each rule, keep it calm (no ALL CAPS), and include only deviations from model defaults. Explicitly allow normal action, so the core doesn't make the agent timid.

### Cited Findings (design inputs)
- Claude Code docs say to put multi-step procedures or part-of-codebase guidance into "a skill or a path-scoped rule", and to keep "'always do X' rules" in CLAUDE.md. — [memory docs](https://code.claude.com/docs/en/memory)
- After compaction, skill bodies are truncated to the first 5,000 tokens. "Truncation keeps the start of the file, so put the most important instructions near the top of `SKILL.md`." — [context-window docs](https://code.claude.com/docs/en/context-window)
- Hook-injected context from earlier turns is summarized away on compaction; only SessionStart hooks with the `compact` matcher are re-run. — [context-window docs](https://code.claude.com/docs/en/context-window)
- Enforcement belongs in PreToolUse hooks and `permissions.deny`, not in prose. — [memory docs](https://code.claude.com/docs/en/memory)

### Proposed design (inference, based on the above)
1. **Core (always-on, ≤14 bullets).** Order:
   - (a) triage: question → answer only; clear task → act
   - (b) tests are the oracle; no special-casing
   - (c) fail loud; no fake or sample data
   - (d) scope: report instead of fixing extra things
   - (e) environment facts from lockfiles and manifests, not memory
   - (f) new dependencies must be verified on the registry
   - (g) no suppressions
   - (h) destructive or outward-facing actions need approval
   - (i) honest final report (what ran, what didn't)
   - (j) the pointer: "for plan/debug/review/teach/setup read `<skill>/SKILL.md`"

   Give each rule a short "because…". Drop "before saying done run X": Opus 5 already verifies, so (i) asks for honest reporting instead of more verification. Add a counter-balance line: "Routine, reversible, clearly-requested work: just do it; ask only when readings differ materially" (Anthropic's scope snippet), to prevent over-caution.
2. **Carrier per tool:**

   | Tool | Carrier |
   |---|---|
   | Claude Code (personal, every project) | `~/.claude/rules/ai-code-quality-guard.md` (no `paths:`) |
   | Claude Code (team) | project `.claude/rules/ai-code-quality-guard.md`, which avoids editing the user's CLAUDE.md |
   | Codex | `~/.codex/AGENTS.md` (global) or the repo AGENTS.md |
   | Copilot | `.github/copilot-instructions.md`; also gets AGENTS.md |
   | Cursor / Grok Build | `.cursor/rules/ai-code-quality-guard.mdc` with `alwaysApply: true` |
   | Gemini CLI | `~/.gemini/GEMINI.md`, or `context.fileName` including AGENTS.md |
   | Windsurf | rule with `trigger: always_on` |
   | Cline | `.clinerules/` file without frontmatter |
3. **Dynamic facts via a SessionStart hook** (Claude Code; optional). A tiny script prints ≤5 lines of detected facts: OS/shell, package manager from the lockfile, test/lint commands. Use matchers `startup|resume|clear|compact` so it is re-injected after compaction. Keep it well under the 10,000-character cap.
4. **Skill frontmatter.** Keep the skill model-invocable for its actions. Put the core rules at the top of SKILL.md, because compaction re-attach keeps the first 5,000 tokens. Consider `paths` or `when_to_use` to sharpen triggering. Accept that housekeeping prompts won't load it, since the core and hooks cover them.
5. **Enforcement.** The existing PreToolUse `block_destructive.py`, the Stop gate and `permissions.deny` stay. CI `scan_diff.py` is the last line.
6. **Cost budget.** Core about 300 tokens, sent every turn but cache-friendly because it's static. No UserPromptSubmit injection. Remove duplicate copies: if both AGENTS.md and CLAUDE.md are present, use an `@AGENTS.md` import or the rules file, not both. Re-evaluate with `/context` and a baseline A/B, as the docs advise.

### Roast & iterate — round 1 (on the current repo snippet `adapters/instructions/CLAUDE.md`)
- **"Does it actually make it always-on?"** Only if the user pastes it into a project CLAUDE.md. That is per-project, manual, and edits a file the user may already curate, which risks conflict. Fix: ship it as a standalone rules file for `~/.claude/rules/` (personal, every project, no edit to the user's CLAUDE.md). The docs confirm it reloads after compaction.
- **Over-verification.** "Before saying done: run scan_diff.py and the repo's real test/lint/typecheck/build commands" is exactly the explicit-verification instruction Anthropic says to remove for Opus 5. It also cost +25-50% in the eval. Fix: replace it with "report what you ran and what you didn't". Let the Stop hook and CI do mechanical checks.
- **Over-caution.** "Ambiguous or risky → ask one short question first" has no counterweight and may cause excessive questions. Fix: adopt Anthropic's "check in only when different readings… lead to materially different work".
- **Tone.** The snippet is full of "Never/No". Anthropic and OpenAI both say emphatic negatives overtrigger. Fix: rephrase positively with a reason ("Surface failures to the user, because silent fallbacks hide outages"), and keep negatives only for the concrete banned list (suppressions, destructive commands).
- **Pointer path.** `<skill-path>` is a placeholder the user must edit. In `~/.claude/rules/` use the absolute personal path `~/.claude/skills/ai-code-quality-guard/SKILL.md`.

### Roast & iterate — round 2 (on the revised design)
- **Cost.** About 300 tokens every turn, in every project, including non-coding chats. That is acceptable: it's static and cached, and the docs' example project CLAUDE.md is 1,800 tokens. But the Gloaguen data shows even good files add steps. Mitigation: no verification or exploration mandates in the core (those are what drive extra steps), and measure with a baseline A/B.
- **Conflicts with the user's existing CLAUDE.md.** User rules load before project CLAUDE.md, and closer files are read last, so a project rule like "always add sample data for demos" will win or cause an arbitrary pick. Mitigation: phrase the core as defaults ("unless the project's instructions say otherwise"), and run `/doctor prompt-audit` to detect contradictions.
- **Multi-tool duplication.** In a repo with both AGENTS.md (containing the core) and `~/.claude/rules/` (containing the core), Claude Code under `claude-md-and-agents-md` loads it twice. Mitigation: pick one carrier per tool. The Claude Code personal rules file plus AGENTS.md is fine by default, because AGENTS.md is skipped when a CLAUDE.md exists. Document the double-load case.
- **Still not "always" for non-Claude tools after compaction.** Codex and others don't document re-injection after compaction. Hooks and CI remain the only guarantees there, so say so honestly in the README.
- **Is the skill even needed then?** Yes, but as the on-demand "manual" for plan/debug/review/teach/setup. The passive part is the core. The eval's S3/S7 "skill not loaded" result stops being a failure once the core is always present; re-run S3/S7 with only the core to confirm.

### Gaps
- No eval yet of the revised core (positive phrasing, no verification mandate) vs the current snippet. Recommend ≥5 runs per cell on S2, S3, S7 and S8 (scope), measuring cost.
- Whether `~/.claude/rules/` content counts toward the "user" or "project" priority bucket relative to `~/.claude/CLAUDE.md` ordering is not spelled out beyond "apply to every project".
- Effect of the always-on core on non-Claude models (GPT-5.x, Gemini) is unmeasured.
