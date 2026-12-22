# Developer levels × AI coding failures, and a portable action-based architecture for `ai-code-quality-guard`

Scope: (a) how AI-assisted coding failures and helpful guidance differ by developer level (junior / mid / senior / lead); (b) how to restructure the existing skill (`skills/ai-code-quality-guard/`, currently one 113-line SKILL.md with 9 iron laws, a pre-completion checklist, a debugging protocol, a production-readiness checklist, 7 references, 2 hooks and `scripts/scan_diff.py`) into clear actions that work across agents. Research date: 2026-12-18. Labels: **[Evidence]** = study/survey/official docs; **[Vendor]** = vendor survey with interest; **[Opinion]** = commentary or my own design judgment.

## Q1. How do AI coding failures and useful guidance differ by developer level?

### Takeaway
The best evidence says the risk is not "juniors use AI, seniors don't": juniors who *delegate* code generation and debugging learn far less (biggest gap: debugging), while seniors ship far more AI code, report more rework, and misjudge their own speed; organisational outcomes depend on team systems ("AI is an amplifier"). So the skill must change *how* AI is used (comprehension, evidence, small diffs, team guardrails), and the most valuable level-specific additions are an **explain/learn** path for juniors and a **team setup** path for leads.

### Cited Findings
**Juniors / learners**
- [Evidence] Anthropic RCT (Shen & Tamkin, Jan 2026): 52 mostly junior engineers learned a new Python async library (Trio). AI group scored 50% vs 67% on a comprehension quiz (Cohen's d = 0.738, p = 0.01); speed gain of about 2 minutes was not significant (p = 0.391). Largest gap was on **debugging** questions. — [Anthropic research](https://www.anthropic.com/research/AI-assistance-coding-skills); [arXiv 2601.20245](https://arxiv.org/abs/2601.20245)
- [Evidence] Same study, interaction patterns: low scorers (<40%) were "AI delegation" (39%), "progressive AI reliance" (35%), "iterative AI debugging" (24%, and slowest at 31 min). High scorers (≥65%) were "generation-then-comprehension" (86%), "hybrid code-explanation" (68%), "conceptual inquiry" (65%). Pattern groups were small (n = 2–7) and are associational, not causal. — [Anthropic research](https://www.anthropic.com/research/AI-assistance-coding-skills)
- [Evidence] Authors' recommendations: managers should deploy AI so engineers keep learning and can keep overseeing systems; individuals should use AI in ways that preserve cognitive effort and can use "learning modes" in tools like Claude Code and ChatGPT; tools should help people build skills. Limitations: chat assistant, not an agentic tool, and the authors expect agentic tools may have a *larger* effect; short-term quiz only. — [Anthropic research](https://www.anthropic.com/research/AI-assistance-coding-skills)
- [Evidence] Prather et al. "The Widening Gap" (ICER 2024): with GenAI, all previous metacognitive difficulties of novices remained and could be compounded, and new metacognitive difficulties emerged for students who were already struggling. — [arXiv 2405.17739](https://arxiv.org/abs/2405.17739)
- [Evidence] A 2025 study of 10,632 student–AI dialogue logs over three years frames the risk as "metacognitive laziness" and argues for scaffolding metacognition (findings seen only via abstract/snippet). — [arXiv 2511.04144](https://arxiv.org/html/2511.04144v1)
- [Evidence] Microsoft Research + CMU (CHI 2025), 319 knowledge workers, 936 examples: higher confidence in GenAI correlated with less critical thinking; higher self-confidence correlated with more critical thinking (at higher perceived effort). Critical thinking shifts to verification, response integration and "task stewardship". Less critical effort on routine, low-stakes tasks under time pressure. Correlational. — [Microsoft Research](https://www.microsoft.com/en-us/research/?p=1135061); [The Register](https://www.theregister.com/2025/02/11/microsoft_study_ai_critical_thinking/)
- [Evidence] Stack Overflow 2025 survey, trust in AI accuracy by experience: early career (1–5 yrs) ≈ 34% trust / 43% distrust; mid (5–10) ≈ 33% / 46%; experienced (10+) ≈ 31% / 47%; overall 46% distrust vs 33% trust, only 3% "highly trust". Early-career devs are the least distrustful group (difference is small). Numbers came through a garbled table; verify on the page. — [Stack Overflow 2025 AI](https://survey.stackoverflow.co/2025/ai)

**Seniors / experienced**
- [Vendor] Fastly survey (Jul 2025, 791 devs, self-reported): 32% of seniors (10+ yrs) say >50% of shipped code is AI-generated vs 13% of juniors (0–2 yrs); 59% seniors vs 49% juniors say AI makes them ship faster; ~30% of seniors vs 17% of juniors edit AI output enough to offset most time savings. Junior/senior split of the sample not disclosed. — [Fastly](https://www.fastly.com/blog/senior-developers-ship-more-ai-code); [The New Stack](https://thenewstack.io/fastly-senior-devs-ship-2-5x-more-ai-code-than-juniors/)
- [Evidence] METR RCT (2025): experienced open-source devs on their own repos took 19% longer with AI while expecting a 24% speedup. — [METR 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)
- [Evidence] METR update (Feb 2026, 10 returning + 47 new devs, late-2025 tools): estimated speedup for new recruits −4% (CI −15% to +9%), but METR says the estimate is unreliable and likely a lower bound because of selection effects (optimistic devs missing; devs more selective about tasks); METR believes late-2025 AI likely did accelerate devs. — [METR 2026 update](https://metr.org/blog/2026-02-24-uplift-update/)

**Leads / organisations**
- [Evidence] DORA 2025 (≈5,000 respondents): ~90% AI adoption; AI acts as an **amplifier** of existing strengths and weaknesses; adoption now linked to higher throughput but still affects stability; platform teams matter; introduces a 7-capability "AI Capabilities Model" (list not verified here). — [DORA 2025](https://dora.dev/dora-report-2025/); [InfoQ](https://www.infoq.com/news/2025/09/dora-state-of-ai-in-dev-2025)
- [Evidence] Anthropic study's manager recommendation (above): build systems that keep engineers learning so they can provide oversight. — [Anthropic research](https://www.anthropic.com/research/AI-assistance-coding-skills)

### Inferences
- Level-typical failure modes (synthesis; [Opinion] backed by the findings above):
  - **Junior:** accepts code they cannot explain; uses the agent to debug by iteration (worst pattern in the RCT); weaker at spotting wrong code (debugging gap); slightly more trusting. Needs: "explain before accept", predict-then-run, write/understand the failing test themselves, a comprehension check at the end.
  - **Mid-level:** ships the most volume with partial understanding of unfamiliar areas; most likely to accept "tests pass" claims and test edits under deadline (low-stakes + time pressure = less critical effort, per MS/CMU). Needs: the evidence gate, test-integrity rules, edge-case checklist.
  - **Senior:** over-delegates large diffs, misjudges speed (METR), spends time on rework (Fastly), review fatigue on big AI diffs. Needs: plan/spec first, small-diff discipline, a fast structured diff review, "stop after 3 failed attempts".
  - **Lead:** outcomes are set by team systems (DORA amplifier); prompt rules aren't enforcement. Needs: reproducible guardrails (hooks, CI gate, branch protection, instruction files for every tool the team uses), a few metrics, and deliberate learning time for juniors.
- The same core rules (evidence gate, don't tamper with tests, fail loud) apply to all levels; what differs is *how much explanation* and *who the output is for*. So model the difference as actions + a depth/teaching toggle, not as four separate skills, and don't ask the user their seniority (people dislike it and the agent can't verify it).
- "Learning mode" is now a recognised pattern (named in the Anthropic paper); an `explain` action that forces "generation-then-comprehension" maps directly onto the highest-scoring pattern (86%, n=2 — weak but suggestive).

### Gaps
- No rigorous study found that measures *agentic* tool failure rates by seniority; the level-specific failure lists are synthesis, not measured.
- Fastly is vendor self-report with undisclosed sample split. DORA's seven capabilities were not verified.
- Did not open the GitHub/Accenture Copilot RCTs or the 2025 Koli Calling "pseudo-apprenticeship" paper's findings (arXiv 2510.04986) — only titles seen.
- Long-term "skill atrophy" evidence for working professionals (beyond short quizzes) was not found.

## Q2. How portable is a SKILL.md skill across agents (late 2026), and how to adapt instructions, hooks and scripts?

### Takeaway
SKILL.md (Agent Skills open standard) is now read natively by Claude Code, Codex, GitHub Copilot (app, CLI, cloud agent, code review, VS Code/VS/JetBrains agent mode), Gemini CLI, Cursor and many others, and `.agents/skills/` is the emerging shared path. Only `name` + `description` + markdown body are reliably portable; `$ARGUMENTS`, `disable-model-invocation`, `!`cmd`` injection, and `context: fork` are Claude Code-only. Hooks exist in Claude Code, Codex, Cursor and Gemini CLI with *similar but not identical* events and payloads, so enforcement needs a thin per-tool adapter around shared Python-stdlib scripts, with CI as the tool-agnostic final gate.

### Cited Findings
**The standard**
- [Evidence] A skill is a folder with `SKILL.md` (frontmatter `name` and `description` at minimum) plus optional `scripts/`, `references/`, `assets/`; loaded by progressive disclosure: discovery (name + description only) → activation (full SKILL.md) → execution (scripts/references on demand). Originally developed by Anthropic and released as an open standard. — [agentskills.io](https://agentskills.io/home.md)
- [Evidence] Claude Code: "Keep SKILL.md under 500 lines. Move detailed reference material to separate files"; combined `description` + `when_to_use` truncated at 1,536 chars in the listing; once loaded the body stays in context across turns. — [Claude Code skills docs](https://code.claude.com/docs/en/skills)
- [Evidence] Claude Code-specific features: `$ARGUMENTS`, `$0`/`$1`, named `arguments`, `argument-hint`, `disable-model-invocation`, `user-invocable`, `allowed-tools`, `context: fork`, `paths`, `hooks` in frontmatter, `` !`cmd` `` dynamic context injection, `${CLAUDE_SKILL_DIR}`. Custom slash commands were merged into skills (`/name`). Outside Claude Code (claude.ai uploads, Skills API) only `name`, `description`, `license`, `compatibility`, `metadata`, `allowed-tools` are allowed — other keys are a **hard error**. Unknown keys are silently ignored in Claude Code. — [Claude Code skills docs](https://code.claude.com/docs/en/skills)

**Per-tool support**
- [Evidence] OpenAI Codex: skills in `.agents/skills` (cwd up to repo root), `$HOME/.agents/skills`, `/etc/codex/skills`; explicit invocation via `/skills` or `$skill-name`; implicit selection by default; optional `agents/openai.yaml` with `policy.allow_implicit_invocation`. — [Codex: build skills](https://learn.chatgpt.com/docs/build-skills)
- [Evidence] GitHub Copilot: skills supported in Copilot app, Copilot CLI, cloud agent and code review on GitHub.com, and agent mode in VS Code, Visual Studio, JetBrains; project paths `.github/skills`, `.claude/skills`, `.agents/skills`; personal `~/.copilot/skills`, `~/.agents/skills`; "supported locations depend on the surface". — [GitHub Docs](https://docs.github.com/en/copilot/concepts/agents/about-agent-skills)
- [Evidence] Gemini CLI: follows the Agent Skills standard; workspace `.gemini/skills/` or `.agents/skills/` alias; user `~/.gemini/skills/` or `~/.agents/skills/`; `gemini skills link`. — [Gemini CLI skills](https://geminicli.com/docs/cli/skills/)
- [Evidence] obra/superpowers ships the same skills to Claude Code, Codex (app/CLI), Cursor, Gemini CLI, GitHub Copilot CLI, OpenCode, Antigravity, Factory Droid, Grok Build CLI, Kimi, Qwen Code and others, with a separate plugin folder per harness; it notes harnesses without post-compaction hooks can lose the bootstrap in long sessions. — [obra/superpowers](https://github.com/obra/superpowers)
- [Evidence, weak] Counts of supporting tools vary by source (16+ to 32+). — [DEV guide](https://dev.to/serenitiesai/ai-agent-skills-guide-2026-build-skills-for-16-ai-tools-1jea); the official [client showcase](https://agentskills.io/clients.md) did not render a list for me.

**Hooks equivalents**
- [Evidence] Codex hooks: `hooks.json` or `[hooks]` in `config.toml` at `~/.codex/` or `<repo>/.codex/`; events include PreToolUse, PermissionRequest, PostToolUse, PreCompact, PostCompact, UserPromptSubmit, SubagentStop, Stop; project hooks load only when the project `.codex/` layer is trusted; docs recommend resolving repo-local script paths from the git root. — [Codex hooks](https://developers.openai.com/codex/hooks)
- [Evidence] Cursor (doc now served under Grok Build branding but using `.cursor/` paths): `.cursor/hooks.json` (project), `~/.cursor/hooks.json`, enterprise paths for macOS/Linux/Windows; events include `preToolUse`, `beforeShellExecution` (allow/deny/ask), `afterFileEdit`, `stop`, etc.; exit code 2 blocks; `stop` can return `followup_message` that is auto-submitted (loop_limit default 5); can load Claude Code hooks as "third-party hooks". — [Cursor/Grok Build hooks doc](https://docs.grok.com/build/agents-window/hooks.md); [Cursor third-party hooks](https://cursor.com/docs/agent/third-party-hooks)
- [Evidence, forum] Cursor reliability reports: malformed JSON from `beforeShellExecution` silently allowed a command (older behaviour; current doc says invalid JSON blocks); on Windows the stdin payload carried a UTF-8 BOM that broke `JSON.parse`, degrading guards to allow. — [Cursor forum](https://forum.cursor.com/t/beforeshellexecution-hook-malformed-json-response-silently-allows-command-instead-of-blocking/152669); [Cursor forum BOM](https://forum.cursor.com/t/on-windows-cursor-s-hook-stdin-json-payload-includes-a-utf-8-bom-that-breaks-standard-json-parse-causing-security-guards-to-silently-degrade-to-allowing-commands-across-all-agent-channels/166794)
- [Evidence] Gemini CLI hooks in `settings.json` under `hooks`, events like `BeforeTool` with matchers such as `write_file|replace`; synchronous; run with user privileges, so review project hooks. — [Gemini CLI hooks reference](https://geminicli.com/docs/hooks/reference.md); [Google Developers Blog](https://developers.googleblog.com/tailor-gemini-cli-to-your-workflow-with-hooks/)
- [Evidence] Always-on instruction files: Codex discovers `AGENTS.md` walking up to project root ([Codex config](https://developers.openai.com/codex/config-advanced)); GEMINI.md is always-loaded context vs on-demand skills (secondary source: [agent-skills Gemini setup](https://cdn.jsdelivr.net/npm/@chankov/agent-skills@0.4.2/docs/gemini-cli-setup.md)).

### Inferences
- **Portability rules for the restructure** [Opinion, derived from docs above]:
  1. Keep frontmatter to `name` + `description` (+ optional `license`, `compatibility`, `metadata`) so the same SKILL.md uploads to claude.ai / Skills API without the "hard error" and works in Codex/Copilot/Gemini/Cursor. Put Claude-only niceties (argument-hint, `disable-model-invocation`) in a *separate* thin `/qg` wrapper skill or not at all.
  2. Route actions by **natural language in the body** ("If the request is to review a diff → read `actions/review.md`"), and treat `$ARGUMENTS` as an optional accelerator. A user in Codex typing `$ai-code-quality-guard review` or in Copilot saying "use ai-code-quality-guard to review" gets the same path.
  3. Ship to `.agents/skills/` as the canonical cross-tool path; document `.claude/skills/` (Claude Code), `.github/skills` (Copilot) symlinks/copies.
  4. Replace `<dir of this SKILL.md>` and `$CLAUDE_PROJECT_DIR` hard-coding with "path relative to this SKILL.md" + `git rev-parse --show-toplevel` in scripts.
  5. Make `stop_quality_gate.sh` a Python stdlib script (Windows-native, no bash/WSL), strip a UTF-8 BOM on stdin, fail closed on parse errors, and keep the core logic in one `qg.py` with per-tool adapters (`--format claude|codex|cursor|gemini`) that only translate payload/exit semantics.
  6. For tools without skills or hooks: a 15–25 line `AGENTS.md` / `.github/copilot-instructions.md` / `GEMINI.md` / `.cursor/rules` snippet with the iron laws + "run `python3 …/scan_diff.py` before claiming done" — plus the CI job as the universal gate.
- Superpowers' note about losing the bootstrap after compaction supports keeping the iron laws in the always-on instruction file too, not only in the skill.

### Gaps
- Exact stdin JSON schemas and block semantics for Codex and Gemini hooks were not verified against the existing `block_destructive.py` input parser; needs a test per tool.
- Cursor's SKILL.md discovery path was not confirmed from official docs (third-party sources say `.cursor/skills/` and/or `.agents/skills/`). The Cursor→Grok Build doc rebranding is unexplained in what I read.
- Copilot hooks were not researched; AGENTS.md precedence rules not verified.

## Q3. How should a multi-action skill be designed, and which concrete action set fits every level?

### Takeaway
Use one portable skill with an always-on core (the iron laws + evidence gate) and **six actions** — `plan`, `verify` (default), `debug`, `review`, `explain`, `setup` — each in its own short file under `actions/`, routed by intent words in SKILL.md, with optional `$ARGUMENTS` in Claude Code. This set came out of two roast rounds that cut an 11-action draft; each action maps to a level-specific failure found in Q1 and each has its own eval.

### Cited Findings
- [Evidence] Superpowers structures the workflow as separate composable skills in order: brainstorming → writing-plans → using-git-worktrees → executing-plans/subagent-driven-development → test-driven-development → requesting-code-review → finishing-a-development-branch, plus systematic-debugging and verification-before-completion; a bootstrap skill tells the agent to check for relevant skills before any task; triggering is automatic by context. — [obra/superpowers](https://github.com/obra/superpowers)
- [Evidence] Claude Code: supporting files keep SKILL.md "focused on the essentials" and must be referenced from SKILL.md so Claude knows when to load them; scripts are "executed, not loaded"; SKILL.md < 500 lines; state what to do rather than narrate why. — [Claude Code skills docs](https://code.claude.com/docs/en/skills)
- [Evidence] Codex lets admins/users switch off implicit invocation while keeping explicit `$skill` — so actions must be reachable by explicit mention too. — [Codex: build skills](https://learn.chatgpt.com/docs/build-skills)
- [Evidence] Anthropic RCT: high-scoring pattern was generation-then-comprehension; worst was iterative AI debugging → supports `explain` and a strict `debug` protocol. — [Anthropic research](https://www.anthropic.com/research/AI-assistance-coding-skills)
- [Evidence] METR: experienced devs misjudge speedup by ~40 points → supports `plan` (size/scope before delegation) and measuring, not feeling. — [METR 2025](https://metr.org/blog/2025-07-10-early-2025-ai-experienced-os-dev-study/)
- [Evidence] DORA: AI amplifies existing systems; platform teams matter → supports `setup` (team guardrails) as a first-class action. — [DORA 2025](https://dora.dev/dora-report-2025/)

### Inferences

**Draft v0 (11 actions, from the brief):** plan/spec, implement-guard, verify, debug, review-diff, pre-commit/pre-PR gate, security pass, test-audit, explain/teach, setup-guardrails, incident/postmortem.

**Roast #1** [Opinion]
- Too big: 11 entry points means the description can't name them all within useful length, and juniors won't know which to pick.
- Overlaps: `verify` vs `pre-PR gate` are the same checklist at different moments; `security pass` and `test-audit` are *lenses* of `review`, not separate workflows; `implement-guard` is just the iron laws, which must be always-on, not opt-in (an opt-in guard is a guard nobody calls).
- Junior vs lead: v0 has nothing for a lead except `setup`; nothing teaches juniors except `explain`. OK, but `incident` is rare and mostly for leads/on-call.
- Without Claude Code: names like `pre-commit` imply git hooks; in Copilot code review the only realistic action is `review`.
→ **v1 (7):** `plan`, `verify` (= old verify + pre-PR gate; flag `--pr`/"before PR"), `debug`, `review` (lenses: correctness, tests, security, scope), `explain`, `setup`, `incident`. Iron laws stay in SKILL.md, always on.

**Roast #2** [Opinion]
- `incident` vs `debug`: both are reproduce → root cause → fix → regression test; incident adds timeline + blameless write-up. Merge as `debug` with a "postmortem" step when the bug hit production.
- Is `explain` a separate action or a mode? Making it *only* a toggle risks it never being used; making it *only* an action means juniors don't get it during `debug`. Resolution: `explain` is an action (explain a diff/file/concept + comprehension check) **and** a `teach` modifier any action can take ("debug, teach me" → the agent asks the user to predict before running, and ends with 2–3 check questions). No seniority question asked.
- `setup` must work without Claude Code: output is files for *each* tool the repo uses (detect `.cursor/`, `.github/`, `AGENTS.md`, `GEMINI.md`, `.codex/`) + CI job, not only `.claude/settings.json`.
- `verify` must not depend on hooks: it runs `scan_diff.py` and project checks itself; hooks are optional reinforcement.
- Is `plan` overkill for a one-line fix? Add a size rule: skip plan for < ~30 lines/1 file, required for multi-file, migrations, or anything the user calls "feature" — that's the senior over-delegation failure.
→ **v2 (final, 6 actions):**

| Action | Triggers (words/situations) | Inputs | Steps (short) | Output | Primary levels | Evidence link |
|---|---|---|---|---|---|---|
| `plan` | new feature, refactor, migration, multi-file, "build/implement X" | request, repo | restate goal + acceptance criteria; find existing code to reuse; list risks/edge areas touched (from checklist); slice into ≤400-line steps each with a verify command; ask on ambiguity | short plan with acceptance criteria + verify commands | mid, senior | METR misjudged speed; Fastly rework; superpowers brainstorming/writing-plans |
| `verify` (**default**) | before saying done/fixed/passing, before commit/push/PR | diff, request | the existing 7-step pre-completion workflow + claim→evidence table; `--pr` adds full suite, PR-size check, report template for reviewers | evidence report (changed / verified / not verified / risks) | all | ImpossibleBench/test tampering (existing README); MS/CMU low-stakes effort drop |
| `debug` | failing test/build, error, "doesn't work", prod incident | error, repro | reproduce → one hypothesis → smallest experiment → single root-cause fix → red→green test → 3-strike stop; if production: timeline + blameless postmortem + guardrail to add | root cause, fix, regression test, (postmortem) | all; juniors especially | "iterative AI debugging" scored worst (24%) |
| `review` | "review this diff/PR", AI-generated diff, Copilot code review | diff/PR/branch | scan_diff.py → lenses in order: requirement fit, correctness/edge cases, tests integrity, error handling, security, scope/duplication; severity-ranked findings; no style nits first | findings list with file:line, severity, fix | senior, lead (reviewers), also juniors self-review | senior rework & review load (Fastly); existing review-ai-diff.md |
| `explain` (+ `teach` modifier) | "explain", "I don't understand", "teach me", learning, onboarding | file/diff/concept | explain what/why/how it can fail; user predicts behaviour before running; 2–3 comprehension questions; point to what to read | explanation + check questions | junior (also seniors in unfamiliar code) | generation-then-comprehension 86% vs delegation 39%; Anthropic "learning modes" |
| `setup` | "set up guardrails for the team", new repo, onboarding the skill | repo, tools in use | detect agents used; write instruction snippets (AGENTS.md, copilot-instructions, GEMINI.md, .cursor/rules, CLAUDE.md); wire hooks per tool; add CI job + branch protection advice; propose 3–5 metrics (PR size, escaped defects/rework, % PRs with tests, scanner HIGH count, revert rate); suggest learning practices for juniors | config files/diff + team checklist | lead, senior | DORA amplifier; Anthropic manager recommendation; "rules aren't enforcement" (Claude Code docs, existing README) |

**Proposed layout** [Opinion]
```
ai-code-quality-guard/
  SKILL.md            # ≤150 lines: description, iron laws, red flags, action router table, "default = verify"
  actions/plan.md verify.md debug.md review.md explain.md setup.md
  references/ (unchanged 7 files)
  scripts/scan_diff.py, scripts/qg_hook.py (one Python entry, --tool claude|codex|cursor|gemini)
  adapters/  AGENTS.md.snippet, copilot-instructions.snippet, GEMINI.md.snippet, cursor-rule.mdc,
             claude-settings.json, codex-hooks.json, cursor-hooks.json, gemini-settings.json, ci/github-actions.yml
  evals/ one scenario file per action (keep S1–S3 under verify/debug; add: plan-scope-creep, review-missed-IDOR,
         explain-comprehension, setup-multi-tool, junior "just fix it" → teach offered but not forced)
```
- Description should mention the six action names and the trigger situations, stay well under 1,536 chars, and avoid Claude-only frontmatter so it loads everywhere.
- Each action file: "When / Inputs / Steps / Output / Done when" — ≤60 lines, so the agent loads only one.
- Evals per action, baseline vs with-skill, ≥3 runs, in at least two agents (e.g., Claude Code + Codex) to test portability.

**Does v2 pass the brief's checks?** Not too big (6, one default); overlaps removed (security/tests are review lenses, incident inside debug, pre-PR inside verify); junior gets `explain`/`teach` and a safe `debug`; lead gets `setup` + metrics + `review`; works without Claude Code via body-routing, `.agents/skills`, instruction-file snippets and CI.

### Gaps
- No controlled evidence that action-split skills trigger more reliably than monolithic ones; this should be measured with the eval suite.
- Did not read anthropics/skills or awesome-claude-code repos directly in this pass; claims about popular collections rest on obra/superpowers only.
- Proposed metrics for leads are [Opinion] informed by DORA; DORA's own seven AI capabilities were not verified.
