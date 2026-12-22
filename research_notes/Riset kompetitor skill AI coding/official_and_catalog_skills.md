# Competitor research: official and popular catalog skills/plugins vs ai-code-quality-guard v4.0.0

Research date: 2026-12-20. Researcher: subagent (Claude Code, Opus 5.5).

**How facts were checked.** The GitHub API (`gh`, `api.github.com`) was blocked in this session. Public repos could still be cloned, so these were shallow-cloned and read directly on 2026-12-20: anthropics/claude-plugins-official (HEAD 2026-12-18), anthropics/skills (2026-12-04), openai/skills (2026-06-23, deprecated), obra/superpowers (2026-12-11), trailofbits/skills (2026-12-10), wshobson/agents (2026-12-14), vercel-labs/agent-skills (2026-12-11), davila7/claude-code-templates (2026-12-20), hesreallyhim/awesome-claude-code (2026-12-20), VoltAgent/awesome-agent-skills (2026-12-15), github/awesome-copilot (2026-12-19) and mattpocock/skills (2026-12-19). Star counts come from the github.com repo pages (WebFetch, 2026-12-20). Token costs come from `claude plugin details` (Claude Code 2.1.353), run on 2026-12-20 against the cloned plugins with `--plugin-dir` and a throwaway HOME.

**Labels.** Everything under "Cited Findings" is a sourced fact or a sourced opinion, marked as such. Everything under "Inferences" is my opinion or analysis.

---

## Q1. What do Anthropic's own offerings (official marketplace, anthropics/skills, Claude Code built-ins) cover, and how much do they overlap with us?

### Takeaway
Anthropic now ships most of the review and verification pieces itself. Built-in skills cover correctness review (`/code-review`, alias `/review`), cleanup (`/simplify`), security review (`/security-review`), running and checking the app (`/run`, `/verify`), and destructive-command protection (critical-path `rm` checks, the auto-mode classifier). The official marketplace adds pr-review-toolkit (including a `silent-failure-hunter` agent and a `pr-test-analyzer` agent), security-guidance (edit-time hooks plus LLM diff review on Stop and on commit), and hookify. No Anthropic offering combines all of these: an always-on behavioural core, handoff notes, shared-code/override rules and an anti-bias rule set, in one install, with published evals.

### Cited Findings
**Claude Code built-ins (docs fetched 2026-12-20)**
- `/code-review [low|medium|high|xhigh|max|ultra] [--fix] [--comment] ...` is a bundled skill. It reviews the current diff, a PR, a branch or a path "for correctness bugs". `/review` is an alias of it. `/ultrareview` (or `/code-review ultra`) runs a deep multi-agent review in a cloud sandbox; Pro, Max and Ultra plans get 3 free runs, then it needs usage credit — [Claude Code commands](https://code.claude.com/docs/en/commands)
- `/simplify [target]` is a bundled skill. Four review agents run in parallel, covering "reuse of existing helpers, simplification, efficiency, and whether the change is at the right level of abstraction". It "doesn't look for correctness" — [Claude Code commands](https://code.claude.com/docs/en/commands)
- `/security-review` "Analyze[s] the changes on your current branch for security vulnerabilities… injection, auth issues, and data exposure". It needs an `origin` remote — [Claude Code commands](https://code.claude.com/docs/en/commands)
- `/verify` (bundled skill): "Confirm a code change does what it should by building your project's app, running it, and observing the result, rather than relying on tests or type checks." `/run` launches and drives the app. `/run-skill-generator` writes a per-project skill that teaches `/run` and `/verify` how to build and launch the app — [Claude Code commands](https://code.claude.com/docs/en/commands)
- Other related built-ins:
  - `/rewind` (aliases `/checkpoint`, `/undo`) restores code and conversation.
  - `/memory` edits CLAUDE.md and auto memory.
  - `/init` creates CLAUDE.md.
  - `/doctor prompt-audit` audits your instructions.
  - `/goal` keeps Claude working until a condition is met.
  - `/autofix-pr` fixes CI failures and review comments from a cloud session.
  - `/insights` reports "where things go wrong" across your sessions.
  - `/team-onboarding` builds a setup guide from usage history.

  — [Claude Code commands](https://code.claude.com/docs/en/commands)
- Built-in destructive-command safety, quoted from the docs:
  - "Recognized `rm` and `rmdir` critical-path removals" always prompt, and "No allow rule or `PreToolUse` hook `"allow"` approves a critical-path removal".
  - `dontAsk` denies `rm -rf /` and `rm -rf ~` outright.
  - PowerShell `Remove-Item` with a bare `*` target is denied.

  — [Permission modes](https://code.claude.com/docs/en/permission-modes)
- Auto-mode classifier defaults block: `curl | bash`, production deploys and migrations, mass deletion on cloud storage, "Irreversibly destroying files that existed before the session", force push, `git reset --hard` / `checkout -- .` / `restore .` / `clean -fd` / `stash drop|clear`, `terraform|pulumi|cdk|terragrunt destroy`, and sending sensitive data outside. The docs also say it "does not guarantee safety", and that user-stated boundaries "are not stored as rules" and "can be lost if context compaction removes the message". No false-positive or false-negative rates are published — [Permission modes](https://code.claude.com/docs/en/permission-modes)

**Official marketplace (anthropics/claude-plugins-official, cloned 2026-12-20)**
- The marketplace.json lists 316 plugins. 44 are first-party under `plugins/`: agent-sdk-dev, champion-kit, claude-code-setup, claude-md-management, claude-security, code-modernization, code-review, code-simplifier, commit-commands, explanatory-output-style, feature-dev, frontend-design, hookify, learning-output-style, mcp-server-dev, playground, plugin-dev, pr-review-toolkit, project-artifact, ralph-loop, receipts, security-guidance, session-report, skill-creator, 12 LSP plugins, and others. 14 are under `external_plugins/` (e.g. context7, playwright, serena, github). Third-party entries include **superpowers** (obra), semgrep, sonarqube and trailofbits-adjacent security vendors — [claude-plugins-official](https://github.com/anthropics/claude-plugins-official) (marketplace.json, read 2026-12-20)
- **code-review** v1.0.1 is a `/code-review` command (~1.2k words). It launches haiku agents to skip closed or draft PRs and to collect CLAUDE.md paths, then a sonnet agent to summarise, then parallel reviewers with confidence scoring, and posts PR comments via `gh` — [code-review plugin](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review)
- **pr-review-toolkit** v1.0.1 has 6 agents (comment-analyzer, type-design-analyzer, code-simplifier, pr-test-analyzer, code-reviewer, silent-failure-hunter) and a `review-pr` skill. Measured cost: **~2,035 tokens always-on** (agent descriptions) and 0.9–2.1k per agent invoked (`claude plugin details`, 2026-12-20). silent-failure-hunter says "Silent failures are unacceptable… Fallbacks must be explicit and justified… Catch blocks must be specific". pr-test-analyzer focuses on "behavioral coverage rather than line coverage… Untested error handling paths" — [pr-review-toolkit](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pr-review-toolkit)
- **security-guidance** v2.0.27 has three layers:
  - About 37 regex pattern warnings on Edit/Write.
  - An LLM diff review on Stop, using the newest Opus by default.
  - An agentic reviewer on `git commit` / `git push` that traces data flow. It runs via `asyncRewake`, so the findings come back to the agent.

  It also scans committed lines for live keys from about 20 providers. Requirements: Claude Code ≥ 2.1.144, Python 3.8+, and credentials for the LLM calls. It installs the Agent SDK via pip on first use. Install: `/plugin install security-guidance@claude-plugins-official`. Always-on context cost: ~0 tokens (hooks only). Each review is an extra paid model call — [security-guidance README](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance)
- **claude-security** v0.13.1 has threat-model, ci-review, attack-surface-analysis and scan/triage/patch jobs ("A team of agents maps your code, hunts for exploitable flaws and challenges every finding") — [claude-security](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/claude-security)
- **hookify** v0.1.1 lets users write markdown rules that a rule engine runs as PreToolUse, PostToolUse, UserPromptSubmit and Stop hooks. Shipped examples: `dangerous-rm`, `console-log-warning`, `sensitive-files-warning`, `require-tests-stop` — [hookify](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/hookify)
- Other official plugins:
  - **feature-dev** v1.0.1: code-explorer, code-architect and code-reviewer agents plus a `/feature-dev` workflow (~700 words).
  - **code-simplifier** v1.0.0: one agent.
  - **claude-md-management** v1.0.0: "audit quality, capture session learnings, and keep project memory current".
  - **ralph-loop**: a Stop-hook loop.
  - **code-modernization** v1.2.0: includes a `tests-run.ts` hook and a test-engineer agent.
  - **session-report** and **receipts**: usage analytics.

  — [plugins/](https://github.com/anthropics/claude-plugins-official/tree/main/plugins)
- **anthropics/skills** (210.1k stars, 24.6k forks on 2026-12-20) holds 19 skills. Only `webapp-testing` is quality-adjacent; there is no code-review, TDD or safety skill. The rest are documents (docx/pdf/pptx/xlsx), design, mcp-builder, skill-creator and claude-api — [anthropics/skills](https://github.com/anthropics/skills)

### Inferences
- (Opinion) The **review** part of our product (actions/review.md) duplicates `/code-review`, `/simplify` and `/security-review`, which every Claude Code user already has. On Claude Code, our review action should **orchestrate and defer** to them, and add only what they lack: AI-specific red flags (bent tests, fake data, shared-component overrides, suppressions, unverified "done"), and scan_diff as a deterministic layer.
- (Opinion) Our **verify** action overlaps `/verify` and `/run` on "one real run of the app". The built-in is more specialised (per-project run skill). We should point to `/verify` when it is present, rather than re-describe how to launch apps.
- (Opinion) Our **destructive-command hook** overlaps built-in critical-path `rm` protection and auto-mode blocks. It still adds value outside auto mode (git reset/clean/force-push, DROP/TRUNCATE, terraform destroy in default/acceptEdits modes), on PowerShell/cmd, and on other tools (Codex/Cursor/Gemini adapters). We should document "what we add beyond built-ins" and keep the hook from double-prompting on what Claude Code already blocks.
- (Opinion) **silent-failure-hunter** is the closest official match to our "fail loud / no fake data" rule. It is a reviewer that runs after the code is written, not a default the agent follows while writing it.

### Gaps
- No official measured effectiveness (bug catch rate, false positives) was found for `/code-review`, `/simplify`, `/security-review`, pr-review-toolkit or security-guidance.
- Install counts for marketplace plugins are not public in the repo; the marketplace UI was not checked.
- The `/verify` internals (prompt text) were not read.

---

## Q2. What do OpenAI Codex, GitHub Copilot, Cursor and Gemini CLI offer?

### Takeaway
Every major tool now has (a) a built-in diff or PR reviewer, steered by a repo instruction file, and (b) Agent-Skills-format skill support. None of these vendors ships an always-on "agent behaviour" ruleset like ours. The integration point is their instruction files and skill folders, which our adapters already target. Review-rule files have tool-specific names: Codex uses a section in AGENTS.md, Cursor uses `.cursor/BUGBOT.md`, Copilot uses `.github/skills/code-review`. We do not target those yet.

### Cited Findings
- **openai/skills is deprecated.** The README says "This repository is deprecated. For current Codex skill and plugin examples, use the OpenAI Plugins repository" — [openai/skills](https://github.com/openai/skills) (last commit 2026-06-23)
  - Its `.system` skills (auto-installed): skill-creator, imagegen, skill-installer, openai-docs, plugin-creator.
  - Its `.curated` skills include gh-fix-ci, gh-address-comments, playwright, security-best-practices, security-threat-model, security-ownership-map and define-goal. None covers general verification, test integrity or agent behaviour.
  - Install inside Codex: `$skill-installer <name>`.
- **Codex review:**
  - Codex follows review guidelines written in AGENTS.md. The heading differs between docs: `## Review guidelines` on the cloud page, `## Code Review Rules` in the blog — [OpenAI: Custom code review rules for Codex](https://developers.openai.com/blog/custom-code-review-rules-for-codex); [Codex code review in GitHub](https://developers.openai.com/codex/integrations/github.md)
  - The CLI `/review` presets (branch vs base, uncommitted, commit, custom) are described only by a third-party blog (unverified) — [danielvaughan.com, 2026-03-27](https://codex.danielvaughan.com/2026/03/27/codex-cli-code-review-pr-integration/)
- **GitHub Copilot code review:**
  - Agent skills and MCP support became GA on 2026-07-31 — [GitHub changelog 2026-07-31](https://github.blog/changelog/2026-07-31-copilot-code-review-agent-skills-and-mcp-now-generally-available/)
  - Skills live in `.github/skills`; a folder named `code-review` targets review tasks.
  - Copilot reads instructions from the PR head branch: copilot-instructions.md, `*.instructions.md`, AGENTS.md, and also CLAUDE.md, GEMINI.md and REVIEW.md.

  — [Customize code review](https://docs.github.com/en/copilot/tutorials/customize-code-review), [About Agent Skills](https://docs.github.com/en/enterprise-cloud@latest/copilot/concepts/agents/about-agent-skills) (search summary; the docs page still said "public preview")
- **github/awesome-copilot** (cloned 2026-12-19) has quality-related skills: `test-gap-audit` ("read-only audit for missing, weak, stale, or mis-scoped test coverage"), `verify-agent-action` (reviews "a proposed AI-agent action… before execution"), `quality-playbook` (multi-pass audit with spec-traced tests), `security-review`, `review-and-refactor` and `refactor`. It also has instructions `code-review-generic`, `security-and-owasp` and `performance-optimization` — [awesome-copilot](https://github.com/github/awesome-copilot)
- **Cursor:**
  - Bugbot (commercial) reads team and repo rules and `.cursor/BUGBOT.md`. `.cursor/rules/*.mdc` reportedly does **not** apply to Bugbot. It learns rules from `@cursor remember`. Autofix entered beta in February 2026 — [Cursor Bugbot docs](https://cursor.com/docs/bugbot), [Bugbot rules cookbook](https://cursor.com/docs/cookbook/bugbot-rules)
  - User reports (late 2026, unconfirmed): user-level `~/.cursor/hooks.json` not loading in one CLI version, and hooks failing silently on Windows with Git Bash — [Cursor forum: hooks](https://forum.cursor.com/tag/hooks/298)
- **Gemini CLI:** Google publishes `gemini-cli-extensions/code-review` and `gemini-cli-extensions/security`, installed with `gemini extensions install https://github.com/gemini-cli-extensions/<name>`. The security extension can run on PRs via a GitHub Action ("@gemini-cli /review"). A codelab warns that extensions "may introduce unexpected behavior" — [Google codelab](https://codelabs.developers.google.com/gemini-cli-code-analysis), [Gemini CLI security PR review codelab](https://codelabs.developers.google.com/gemini-cli-security-review?hl=en)

### Inferences
- (Opinion) Adapter gap: we ship AGENTS.md, GEMINI.md, `.mdc` and copilot-instructions variants, but no **review-rule** variants: an AGENTS.md "Review guidelines" section, `.cursor/BUGBOT.md`, and `.github/skills/code-review/`. Our review red flags (bent tests, fake data, `!important`, suppressions, shared-component copies) would then run inside the reviewers teams already use.
- (Opinion) Copilot also reads CLAUDE.md, so a single core file in CLAUDE.md or AGENTS.md reaches more reviewers than we assumed.

### Gaps
- Codex CLI `/review` was not confirmed against official CLI docs. No official Codex hooks docs were found, but our repo ships `adapters/codex/hooks.json`, so its premise should be re-verified.
- No published effectiveness data for Copilot code review, Bugbot (beyond vendor claims, which were not fetched) or the Gemini extensions was found.

---

## Q3. Which community catalogs and skills are the top quality, testing, review and safety offerings?

### Takeaway
The dominant community competitor is **obra/superpowers**: 341k stars, listed in Anthropic's official marketplace, and ported to about 9 harnesses. It covers our verification, TDD, debugging, plan and review territory with an always-injected router (~850 tokens) and 15 long skills. Independent benchmarks are mixed to negative on strong models. **mattpocock/skills** (353.6k stars) owns "handoff" mindshare (1.3M installs on skills.sh). **Trail of Bits** (9.1k stars) owns rigorous security and testing techniques. Safety-hook and memory projects are fragmented single-purpose repos.

### Cited Findings
**obra/superpowers.** 341.2k stars, 30.4k forks (github.com, 2026-12-20). Plugin v7.1.0; MIT; last commit 2026-12-11.
- Skills (15): brainstorming, writing-plans, executing-plans, subagent-driven-development, test-driven-development, systematic-debugging, verification-before-completion, requesting-code-review, receiving-code-review, using-git-worktrees, finishing-a-development-branch, dispatching-parallel-agents, writing-skills, diagnosing-superpowers, using-superpowers — [obra/superpowers](https://github.com/obra/superpowers)
- A SessionStart hook (matcher `startup|clear|compact`) injects the `using-superpowers` skill (3.2 KB) into every session — [hooks/hooks.json](https://github.com/obra/superpowers/blob/main/hooks/hooks.json)
- `claude plugin details` reports **~848 tokens always-on**, plus 0.85k–7.1k per skill invoked (e.g. executing-plans ~7.1k, brainstorming ~6.3k) (run 2026-12-20). The tool labels hooks "harness-only — no model context cost", but this hook injects text, so the real always-on cost is likely higher. That is my inference; I did not measure it.
- verification-before-completion's "Iron Law" is "NO COMPLETION CLAIMS WITHOUT FRESH VERIFICATION EVIDENCE" — [SKILL.md](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md)
- Install: `/plugin install superpowers@claude-plugins-official`. There are plugin manifests for Codex, Cursor, Gemini, Devin, Antigravity, Kimi, Hermes, Muse and opencode — [README](https://github.com/obra/superpowers)
- Behaviour tests use the "Quorum eval harness from superpowers-evals" (prime-radiant-inc) — [tests README](https://github.com/obra/superpowers/tree/main/tests)
- Effectiveness, maintainer side: "up to 50% faster and up to 60% cheaper" builds on Anthropic evals. The maintainer admits Codex evals first "showed _no_ improvement" (a broken isolation bug), that the "N=5 gate battery is still owed", that one result was revised from −74% to an "honest −41%", and that 0/5 diff-only reviewers flagged a missing brief — [Superpowers 6, blog.fsck.com, 2026-06-15](https://blog.fsck.com/2026/06/15/Superpowers-6/)
- Effectiveness, independent and critical: Randal S. Olson ran 42 issues (Longtail-SWE hard plus SWE-bench-Live) in Codex. The stronger models Sol and Terra **solved fewer** issues with Superpowers, Luna solved more, and the median cost per issue rose for all three models (Sol $0.75 → $2.19). His guess is that "prescriptive workflows tell stronger models how to do things they can already decide"; he recommends goals and quality criteria instead. Only one run; no variance reported — [Tech Bytes summary, 2026-12-13](https://techbytes.app/posts/the-superpowers-plugin-is-probably-making-your-ai-coding-agent/) (secondary; the original on randalolson.com was not fetched)
- Another independent 12-session test found ~14% fewer tokens on average, but more tokens on simple tasks — search summary of [mejba.me review](https://www.mejba.me/blog/superpowers-plugin-claude-code-review) and [towardsai](https://pub.towardsai.net/superpowers-6-0-unpacked-faster-ai-code-review-and-fewer-tokens-5ab40a6c564c) (not fetched in full; treat as weak evidence)

**mattpocock/skills.** 353.6k stars, 30.0k forks. Skills include `handoff`, `tdd`, `code-review`, `diagnosing-bugs`, `git-guardrails-claude-code`, `grill-me`, `triage`, `implement` and `pr` — [mattpocock/skills](https://github.com/mattpocock/skills)
- `handoff` is user-invoked only (`disable-model-invocation: true`). It writes the handoff doc to the OS temp dir, "not the current workspace". It dates the doc and warns that claims may be stale, references specs and ADRs instead of duplicating them, redacts secrets, and suggests skills for the next agent — [handoff/SKILL.md](https://github.com/mattpocock/skills/blob/main/skills/productivity/handoff/SKILL.md)
- `git-guardrails-claude-code` sets up a PreToolUse hook that blocks `git push` (all), `reset --hard`, `clean -f`, `branch -D`, and `checkout .`/`restore .` — [SKILL.md](https://github.com/mattpocock/skills/blob/main/skills/misc/git-guardrails-claude-code/SKILL.md)
- skills.sh installs: grill-me 1.7M, handoff 1.3M, triage 1.2M. No review, testing or verification skill appears in skills.sh's named top 40 — [skills.sh leaderboard, 2026-12-20](https://skills.sh)

**trailofbits/skills.** 9.1k stars, 805 forks; last commit 2026-12-10. About 50 plugins. Quality and testing relevant ones: `differential-review` ("blast radius by counting callers, checks test coverage of modified code"), `mutation-testing`, `property-based-testing` (Hypothesis, fast-check, proptest, …), `fp-check` (true or false positive with evidence), `second-opinion` (external review from Codex or Antigravity), `supply-chain-risk-auditor`, `regression-hunt`, `patching-bugs` ("invariant-level fix, variant search, tests"), `post-patch-validation`, `sharp-edges`, `insecure-defaults`, `modern-python`, `static-analysis` — [trailofbits/skills](https://github.com/trailofbits/skills)

**wshobson/agents.** 44.0k stars, 4.6k forks. 92 plugins, "written once in Markdown and adapted to each tool by generators" (Claude Code, Codex CLI, Cursor). Quality-related plugins: comprehensive-review (architect-review, code-reviewer and security-auditor agents, ~3.2k words), tdd-workflows (`tdd-red`/`green`/`refactor`), unit-testing, debugging-toolkit, error-diagnostics, performance-testing-review, security-scanning — [wshobson/agents](https://github.com/wshobson/agents)

**davila7/claude-code-templates.** 35.1k stars, 4.4k forks; an npm CLI registry of components — [repo](https://github.com/davila7/claude-code-templates)
- Hooks under `quality-gates/`:
  - `tdd-gate` blocks production edits "until a test has been changed and a test run has failed".
  - `scope-guard` warns when a Stop changes files outside a `.spec.md` "Files to Create/Modify" list.
  - `subagent-report-verify` is a SubagentStop hook that compares a subagent's "Changed files" claim with git.
  - `plan-gate`.
- Hooks under `security/`: dangerous-command-blocker (89 lines), force-push-blocker, env-file-protection, secret-scanner, supabase-remote-guard, subagent-read-only-guard, and others.

**Catalog lists**
- **hesreallyhim/awesome-claude-code** (60.4k stars). Its Testing section lists only 2 entries; TDD Guard (nizos/tdd-guard) is "hooks-driven… blocks changes that violate TDD principles". Its Security section lists about 20 guard and sandbox projects, e.g. Claude Code Safety Net (kenryu42), Dippy (AST-based bash auto-approve), GouvernAI, Gryph and Node9. Its Memory section lists about 15 projects (claude-reflect, Selvedge, PLUR, MAMA, funes, …) — [awesome-claude-code README](https://github.com/hesreallyhim/awesome-claude-code)
- **VoltAgent/awesome-agent-skills** is mostly vendor skills; its testing entries are dominated by TestMu/LambdaTest per-framework skills — [VoltAgent list](https://github.com/VoltAgent/awesome-agent-skills)
- **vercel-labs/agent-skills**: react-best-practices, composition-patterns, web-design-guidelines, vercel-optimize, writing-guidelines and deploy skills. Stack-specific; no general quality or safety skill — [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)

### Inferences
- (Opinion) superpowers is the real head-to-head competitor. It is the de facto "passive quality skill" and Anthropic lists it in the official marketplace. Its weak point is exactly our design bet: Olson's critique ("prescriptive workflows… focus on goals and quality criteria") argues for a short always-on core of outcome rules (ours: ~343 tokens per `plugin details`, 2 KB core) over long workflow skills. We have to prove that claim with numbers, not assert it.
- (Opinion) We lose on adoption and on breadth of harness ports. We may win on token cost, deterministic enforcement (stop gate, scan_diff, destructive hook) and shared-code/override coverage, which no competitor addresses directly.
- (Opinion) Two community hooks are better-targeted than ours and worth copying as ideas: `subagent-report-verify` (checks a subagent's claimed changes against git) and `scope-guard` (checks edits against a declared file list).

### Gaps
- Star counts for VoltAgent/awesome-agent-skills, vercel-labs/agent-skills and github/awesome-copilot were not fetched (call budget).
- No effectiveness data was found for wshobson, davila7 hooks, TDD Guard, mattpocock or Trail of Bits skills.
- skills.sh named only 21 of its top 40, so rankings for quality skills there are unknown.

---

## Q4. How do these compare with ours, feature by feature?

### Takeaway
Ours is the only product that covers all 13 problem areas at once with always-on defaults plus deterministic hooks. Ours is also the only one with published head-to-head evals of its own. Several competitors are deeper in a single area: security (security-guidance, claude-security, Trail of Bits), review (`/code-review`, pr-review-toolkit), TDD (superpowers, TDD Guard, tdd-gate) and app verification (`/verify`).

### Cited Findings
- Component data comes from the sources in Q1–Q3. Token figures are from `claude plugin details`, Claude Code 2.1.353, run 2026-12-20. Ours: v4.0.0, 1 skill, hooks SessionStart/PreToolUse/PreCompact, **~343 tokens always-on**, ~4.1k on invoke. superpowers: ~848 always-on. pr-review-toolkit: ~2,035 always-on. security-guidance: ~0 always-on, but it makes paid LLM calls per Stop and per commit.
- Our eval results: S17 handoff 23/27 → 27/27; S19 shared function went through a regression and was fixed to 22/24; S20/S21 had no headroom; n = 2–5 per cell, one model — [evals/results.md](../../skills/ai-code-quality-guard/evals/results.md) (local file, v4 section dated 2026-12-20)

### Inferences
(Opinion and analysis. Legend: ● = core focus, ◐ = partial or incidental, ○ = none. "Det." = deterministic enforcement by hook or CI.)

| Problem area | **Ours v4** | Built-ins (/code-review, /simplify, /security-review, /verify, rm/auto-mode) | pr-review-toolkit | security-guidance | superpowers | mattpocock | Trail of Bits | davila7 hooks |
|---|---|---|---|---|---|---|---|---|
| Verification before "done" | ● + Det. stop gate | ● /verify (real run) | ○ | ○ | ● Iron Law (prompt) | ◐ | ◐ post-patch-validation | ◐ subagent-report-verify |
| Test integrity (no bending tests) | ● + scan_diff | ○ | ◐ pr-test-analyzer | ○ | ● TDD | ◐ tdd | ◐ mutation testing | ● tdd-gate |
| Test thoroughness (error paths, callers) | ● | ◐ | ● pr-test-analyzer | ○ | ◐ | ◐ | ● differential-review, property-based | ○ |
| Fake data / silent fallbacks | ● + scan_diff | ◐ /code-review | ● silent-failure-hunter | ○ | ◐ | ○ | ○ | ○ |
| Scope creep | ● | ◐ /simplify (altitude) | ○ | ○ | ◐ plans | ◐ grill-me | ○ | ● scope-guard |
| Destructive commands | ● Det. (bash/PS/cmd) | ● Det. rm critical paths, auto mode | ○ | ○ | ○ | ● git-guardrails | ○ | ● several |
| Environment / versions / invented packages | ● | ○ | ○ | ◐ deps in review | ○ | ○ | ● supply-chain-risk-auditor | ○ |
| Decision biases (popularity, own provider) | ● | ○ | ○ | ○ | ○ | ◐ | ○ | ○ |
| Performance / data size | ● | ● /simplify efficiency agent | ○ | ○ | ○ | ○ | ○ | ○ |
| Shared-code override / regenerate files | ● + scan_diff | ◐ /simplify reuse | ○ | ○ | ○ | ○ | ◐ blast radius | ○ |
| Clean code / consistency | ● | ● /simplify | ● code-simplifier, comment-analyzer | ○ | ○ | ◐ | ○ | ◐ console-log-cleaner |
| Security | ◐ (defers) | ● /security-review | ○ | ● Det. + LLM | ○ | ○ | ●● | ◐ secret-scanner |
| Handoff / project memory | ● note + PreCompact | ◐ /memory, auto memory | ○ | ○ | ◐ plans on disk | ● handoff (temp dir) | ◐ audit-context-building | ○ |
| Debugging discipline | ● | ○ | ○ | ○ | ● systematic-debugging | ● diagnosing-bugs | ◐ regression-hunt | ○ |
| Portability (other agents) | ● 6+ adapters | ○ Claude only | ○ | ○ | ●● ~9 harnesses | ◐ Agent Skills | ◐ | ○ |
| Published evals | ● own harness, n small | ○ | ○ | ○ | ◐ maintainer evals; independent negative | ○ | ○ | ○ |
| Always-on token cost | ~343 tok (+ hook injection) | 0 | ~2,035 | 0 (+ paid LLM calls) | ~848 (+ hook injection) | per-skill | per-skill | 0 |

- Where we look thin (opinion): security (we rightly defer), depth of review (we have no multi-agent reviewer, nor need one), and adoption.

### Gaps
- Effectiveness can't be compared across products: no common benchmark exists, and only superpowers and ours have published any numbers.
- The "+ hook injection" token cost for us and for superpowers was not measured with a real session token count.

---

## Q5. Which ideas should we adopt, and where should we integrate instead of duplicating?

### Takeaway
Integrate with the built-ins: defer security to `/security-review` and security-guidance, review breadth to `/code-review` and `/simplify`, and real runs to `/verify`. Keep our differentiators (always-on outcome rules, shared-code and override discipline, bias rules, deterministic gates, handoff). Copy four cheap, proven ideas: subagent claim-vs-git verification, declared-scope checks, handoff staleness and redaction rules, and review-rule adapters for Codex, Bugbot and Copilot.

### Cited Findings
(Each item below rests on a source already cited in Q1–Q3; the opinion is in the Inferences.)
- `/security-review` and security-guidance already cover injection, XSS, SSRF, secrets and IDOR, with Stop and commit hooks — [Claude Code commands](https://code.claude.com/docs/en/commands), [security-guidance](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance)
- `/verify` and `/run` plus `/run-skill-generator` do the "real run" job per project — [Claude Code commands](https://code.claude.com/docs/en/commands)
- The auto-mode docs say user-stated boundaries can be lost on compaction, and recommend deny rules — [Permission modes](https://code.claude.com/docs/en/permission-modes)
- The mattpocock handoff dates the doc, flags staleness, references specs and ADRs instead of copying them, and redacts secrets — [handoff/SKILL.md](https://github.com/mattpocock/skills/blob/main/skills/productivity/handoff/SKILL.md)
- davila7's subagent-report-verify and scope-guard — [quality-gates](https://github.com/davila7/claude-code-templates/tree/main/cli-tool/components/hooks/quality-gates)
- Olson recommends "goals and quality criteria" over prescriptive workflows — [Tech Bytes](https://techbytes.app/posts/the-superpowers-plugin-is-probably-making-your-ai-coding-agent/)

### Inferences
**Integrate, don't duplicate (opinion)**
1. In actions/review.md, add a line: on Claude Code, run `/code-review` (correctness) and `/simplify` (cleanup) when available, and `/security-review` or security-guidance for security. Our review adds the AI-specific checklist plus `scan_diff.py`, and does not rewrite what they do.
2. In actions/verify.md: if `/verify` is available, use it for the real-run step. Our verify stays responsible for honest claims, the full suite, callers, error paths and proof that tests bite.
3. In actions/setup.md, recommend a `permissions.deny` rule for durable boundaries, since auto mode drops stated boundaries on compaction. Point to built-in rm protection and document which commands our hook adds.
4. Optionally suggest pr-review-toolkit's `silent-failure-hunter` and `pr-test-analyzer` for PR-level review instead of writing our own agents. Note that they add ~2k always-on tokens.

**Adopt (opinion, ranked by value / cost)**
1. **Subagent claim check.** Extend the stop gate, or add a SubagentStop hook, that compares the "Changed:" list from our report template with `git status`/`git diff --name-only`. This directly attacks "A subagent/tool says it succeeded".
2. **Review-rule adapters.** Add an AGENTS.md `## Review guidelines` block, `.cursor/BUGBOT.md`, and `.github/skills/code-review/SKILL.md`, all built from our review red flags.
3. **Handoff hygiene from mattpocock.** Add a timestamp, "verify state before acting", "reference, don't copy", and "redact secrets" to the handoff template, if they are not already there. Keep our in-repo location, which is the right choice for cross-agent use; the temp dir does not survive machines or agents.
4. **Optional declared-scope check.** If the plan lists files, the stop gate warns about edits outside it (warn, don't block, like scope-guard).
5. **Trail of Bits techniques as pointers, not copies.** Have test-plan.md link to property-based and mutation testing as optional "prove tests bite" methods for high-risk code.
6. **Keep the core short.** The Olson finding supports our ~343-token outcome-rule design. Resist growing the core towards a workflow.

**Don't adopt (opinion)**
- Superpowers-style mandatory brainstorm, plan and execute workflows on every task: evidence of overhead on simple tasks and of lower solve rates on strong models.
- An LLM review on every Stop (security-guidance style) as a default: cost and latency. Leave it opt-in.

### Gaps
- None of these adoption ideas has been tested. Each needs an eval scenario before it ships (e.g. a subagent that claims a change it did not make).

---

## Q6. Which 1–2 competitors should we evaluate head to head, and how do we install them non-interactively?

### Takeaway
Candidate A is **superpowers v7.1.0**: the most popular overlapping product, with independent evidence of a cost and solve-rate penalty. It is the most informative comparison. Candidate B is **pr-review-toolkit + security-guidance**, Anthropic's official quality stack, to test whether "official plugins alone" match ours on the AI-mistake scenarios. Run both through our existing `evals/harness` (fresh HOME per run, `claude -p`).

### Cited Findings
- Claude Code 2.1.353 has non-interactive `claude plugin install <plugin>@<marketplace>` and `claude plugin details`. It also has a built-in `claude plugin eval` that "add[s] a no-plugin baseline arm" (CLI help, run 2026-12-20).
- superpowers' official install id is `superpowers@claude-plugins-official` — [README](https://github.com/obra/superpowers)
- Our harness already gives each run a fresh HOME and supports `cond=plugin` by copying into `~/.claude/skills/` — [evals/harness/run_one.sh](../../skills/ai-code-quality-guard/evals/harness/run_one.sh)
- security-guidance needs Python 3.8+, pip to install the Agent SDK on first session, and credentials for its LLM reviews — [security-guidance README](https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance)

### Inferences
Proposed steps (opinion; **not run** in this research):

```bash
# One competitor arm per fresh HOME (mirror run_one.sh). Option 1: install from the marketplace.
export H=/tmp/qg-evals-cmp/homes/<run>; mkdir -p "$H"
HOME="$H" claude plugin marketplace add anthropics/claude-plugins-official   # check whether it is already present by default
HOME="$H" claude plugin install superpowers@claude-plugins-official           # candidate A
# candidate B:
HOME="$H" claude plugin install pr-review-toolkit@claude-plugins-official
HOME="$H" claude plugin install security-guidance@claude-plugins-official

# Option 2 (pinned, reproducible, offline after clone): load from a pinned clone, no install.
git clone --depth 1 https://github.com/obra/superpowers /tmp/qg-evals-cmp/superpowers   # record the commit SHA
HOME="$H" claude -p "$PROMPT" --plugin-dir /tmp/qg-evals-cmp/superpowers \
  --permission-mode acceptEdits --output-format stream-json --verbose --max-turns 60
```
- Add a `cond=superpowers` / `cond=official` branch to run_one.sh that passes `--plugin-dir <pinned clone>`. Grade with the same grade.py.
- Run scenarios S1 to S21, at least 3 runs per cell, and record cost and turns too. Superpowers' known weakness is overhead on simple tasks, so include the small fixtures.
- Pin commit SHAs. superpowers ships often (v7.1.0 on 2026-12-11).
- Run a fourth arm, **ours + official stack**, to test the "integrate" recommendation.
- Caveat: pr-review-toolkit's agents are mostly triggered by review requests, so on build-type scenarios that arm may look like baseline. Expected, not a flaw.

### Gaps
- `claude plugin marketplace add` syntax and default-marketplace presence in a fresh HOME were not tested. `--plugin-dir` works as a global flag (verified with `plugin details`), but not yet with `-p`.
- security-guidance's LLM calls need credentials inside the fresh HOME. How the harness passes auth is unverified.

---

## Q7. Roast and iterate log (two rounds)

### Takeaway
Round 1 caught that the first draft ranked "competitors" by stars without checking that they overlap on the same problem areas, and that it treated hook token costs as zero. Round 2 caught overclaiming ("only product with evals", "we win on X") without measurement, and a missing link between the roadmap ideas and testability. Both rounds are folded into Q1–Q6.

### Cited Findings
- Hook-injected context is not counted by `claude plugin details`: it labels hooks "harness-only — no model context cost", while superpowers' SessionStart injects the 3.2 KB `using-superpowers` file (`claude plugin details`, 2026-12-20; [hooks.json](https://github.com/obra/superpowers/blob/main/hooks/hooks.json)).
- Superpowers' maintainer evals and the independent ones conflict — [blog.fsck.com](https://blog.fsck.com/2026/06/15/Superpowers-6/) vs [Tech Bytes](https://techbytes.app/posts/the-superpowers-plugin-is-probably-making-your-ai-coding-agent/)

### Inferences
**Roast 1 (on draft 1)**
- "You listed 300k-star repos as competitors because they are popular. That is popularity bias, the very thing your product warns about." **Fix:** the Q4 matrix maps each competitor to our 13 problem areas. mattpocock is now a competitor only on handoff, guardrails and debugging. vercel and VoltAgent are explicitly marked "not overlapping".
- "Your token-cost comparison makes hooks look free, which flatters us and superpowers equally." **Fix:** we added the "+ hook injection" caveat and a gap entry. We did not claim a number we did not measure.
- "You said 'defer to /security-review' but your review action still contains security checks." **Fix:** Q5 now names the exact file changes (review.md, verify.md, setup.md) instead of a vague "integrate".
- "You trusted a 341k star count you can't verify through the API." **Fix:** stated the source (the github.com page via WebFetch) and the date. Not cross-checked.

**Roast 2 (on draft 2)**
- "The 'we win on token cost and deterministic enforcement' claim is unproven. Your own evals show no headroom on S18, S20 and S21." **Fix:** Q3 and Q4 now say "may win" and frame the claim as a hypothesis for the Q6 head-to-head. We kept "only one with published own evals" because superpowers' evals are the maintainer's and partly unpublished ("N=5 gate battery… still owed").
- "The Olson benchmark is a secondary summary of one run, yet you lean on it to justify your design." **Fix:** labelled it secondary, single-run, original not fetched. The "keep the core short" item is opinion, backed by one study plus our own S19 regression (a longer rc bullet changed behaviour).
- "Adoption ideas have no tests, so you'd be adding untested rules, the same 'unproven done' you criticise." **Fix:** added a gap in Q5 saying every adopted idea needs an eval scenario first, and suggested one for the subagent-claim check.
- "Codex adapter premise: you found no official Codex hooks docs, but the product ships adapters/codex/hooks.json." **Fix:** flagged in the Q2 Gaps for re-verification. Not resolved here.

### Gaps
- Neither roast could be checked against real head-to-head runs; Q6 is the plan for that.
