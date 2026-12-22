# Competitor research: AI-coding methodology frameworks / skill packs vs ai-code-quality-guard v4.0.0 (as of 2026-12-20)

Method note (applies to everything below):
- All repos were shallow-cloned on 2026-12-20 and read directly (commit SHA + last-commit date given per profile). Star/fork/date counts come from `ungh.cc` (a GitHub API mirror; api.github.com and github.com HTML were blocked by this session's proxy), fetched 2026-12-20; one value was cross-checked against shields.io (superpowers: ungh 340,823 vs shields "341k" — consistent).
- **[F]** = fact read in the source; **[O]** = opinion/assessment (mine or a third party's); **[C]** = vendor claim not independently verified.
- I did not install or run any competitor. All coverage judgements are from READMEs, skill names/descriptions and selected skill files. Ours are from our own docs. That asymmetry matters (see Roast log).
- Our product (read from `/home/user/layoutmappingg/skills/ai-code-quality-guard/`): 15-bullet always-on core (`core/ai-code-quality-core.md`, 2,031 bytes ≈ 500 tokens) injected by SessionStart hook; SKILL.md manual with 16 rules + 8 actions (plan, verify, debug, optimize, review, explain/teach, handoff, setup); hooks: block_destructive (PreToolUse), stop_quality_gate (Stop), pre_compact, session_context; scan_diff (~30 checks); adapters for Codex, Copilot, Cursor, Gemini, Cline, Windsurf, AGENTS.md, CI (GitHub Actions, pre-commit); eval harness with results in `evals/results.md` (n=2–5 per cell, Opus 5.5, Claude Code only).

## Q1. Which competitors matter, and how big are they? (landscape + adoption)

### Takeaway
The field is dominated by much larger, very actively maintained packs; the biggest by stars are mattpocock/skills (353k), obra/superpowers (341k), ECC (325k), andrej-karpathy-skills (242k), Spec Kit (156k), gstack (145k) and addyosmani/agent-skills (126k). Four of the most relevant ones (mattpocock, karpathy, gstack, addyosmani, ECC) were missing from the original brief. Stars measure attention, not usage.

### Cited Findings
Adoption table [F], ungh.cc, fetched 2026-12-20 (stars / forks / created / last push):
- mattpocock/skills — 352,976 / 29,924 / 2026-02-03 / 2026-12-19 — [repo](https://github.com/mattpocock/skills)
- obra/superpowers — 340,823 / 30,328 / 2025-10-09 / 2026-12-18 — [repo](https://github.com/obra/superpowers)
- affaan-m/ECC ("Everything Claude Code") — 325,079 / 47,539 / 2026-01-18 / 2026-12-19 — [repo](https://github.com/affaan-m/ECC)
- multica-ai/andrej-karpathy-skills (was forrestchang/…) — 242,150 / 24,105 / 2026-01-27 / **2026-04-20 (no push for 8 months)** — [repo](https://github.com/multica-ai/andrej-karpathy-skills)
- anthropics/skills — 210,086 (reference, not a methodology) — [repo](https://github.com/anthropics/skills)
- github/spec-kit — 156,275 / 14,012 / 2025-08-21 / 2026-12-17 — [repo](https://github.com/github/spec-kit)
- garrytan/gstack — 145,036 / 21,473 / 2026-03-11 / 2026-12-20 — [repo](https://github.com/garrytan/gstack)
- addyosmani/agent-skills — 125,800 / 13,117 / 2026-02-15 / 2026-12-19 — [repo](https://github.com/addyosmani/agent-skills)
- ruvnet/ruflo (ex claude-flow; swarm orchestration, out of scope) — 84,792 — [repo](https://github.com/ruvnet/ruflo)
- Fission-AI/OpenSpec — 77,439 / 5,304 / 2025-08-05 / 2026-12-19 — [repo](https://github.com/Fission-AI/OpenSpec)
- gsd-build/get-shit-done — 64,034, **archived redirect; last push 2026-05-31**; "GSD Has Moved … continues as GSD Core" — [repo](https://github.com/gsd-build/get-shit-done)
- open-gsd/gsd-core (the live GSD) — 12,405 / 904 / 2026-05-22 / 2026-12-19 — [repo](https://github.com/open-gsd/gsd-core)
- bmad-code-org/BMAD-METHOD — 57,051 / 6,288 / 2025-04-13 / 2026-12-20 — [repo](https://github.com/bmad-code-org/BMAD-METHOD)
- anthropics/claude-plugins-official (marketplace; 316 plugins listed incl. superpowers, mattpocock-skills, feature-dev, pr-review-toolkit) — 50,244 — [repo](https://github.com/anthropics/claude-plugins-official)
- wshobson/agents — 43,952 — [repo](https://github.com/wshobson/agents)
- github/awesome-copilot (Copilot-native instructions/agents/skills collection) — 42,284 — [repo](https://github.com/github/awesome-copilot)
- eyaltoledano/claude-task-master — 28,641 — [repo](https://github.com/eyaltoledano/claude-task-master)
- EveryInc/compound-engineering-plugin — 26,519 / 2,034 / 2025-10-09 / 2026-12-18 — [repo](https://github.com/EveryInc/compound-engineering-plugin)
- SuperClaude-Org/SuperClaude_Framework — 24,021 / 1,984 / 2025-06-22 / 2026-12-18 — [repo](https://github.com/SuperClaude-Org/SuperClaude_Framework)
- buildermethods/agent-os — 5,704 / 833 / 2025-07-16 / **2026-10-07** — [repo](https://github.com/buildermethods/agent-os)
- kirodotdev/Kiro (issue tracker for a closed product; stars not meaningful) — 4,559 — [repo](https://github.com/kirodotdev/Kiro)
- [O] A HN poster (2026-12-17) doubts gstack's star count reflects usage: "gstack has 144k stars … #76 most starred GitHub repository … Despite this apparent popularity, I can't remember ever stumbling on any rep[o using it]" — [HN 50929517](https://news.ycombinator.com/item?id=50929517)
- [F] mattpocock/skills had 294k stars on 2026-10-19 per a Scott Logic review, vs 353k on 2026-12-20 (+59k in two months) — [Scott Logic, 2026-10-19](https://blog.scottlogic.com/2026/10/19/an-honest-review-of-matt-pococks-skills.html)

### Inferences
- [O] Our real competitors for a "passive quality layer" are karpathy's CLAUDE.md (same shape: one always-on rules file), superpowers (always-on bootstrap + discipline skills), gstack (guard + review + evals) and the official pr-review-toolkit. The SDD frameworks (Spec Kit, BMAD, OpenSpec, GSD, Agent OS, Kiro) solve a different problem (what to build / plan structure) and are complements more than substitutes.
- [O] Our product has effectively zero public adoption; we cannot compete on distribution, only on measured effect, small context cost and coverage of failure modes the others skip.

### Gaps
- No download/install counts for plugin-marketplace installs (Claude/Codex/Cursor marketplaces don't publish them). npm downloads for `bmad-method`, `@opengsd/gsd-core`, `ecc-universal`, `specify-cli` (PyPI) were not fetched.
- Star counts are a single snapshot via a mirror; possible caching lag of hours.

## Q2. Per-competitor profiles

### Takeaway
Each competitor profile below gives what it is, install, components, philosophy, effectiveness evidence and criticisms. Only gstack and superpowers publish behavioural eval evidence comparable to (and larger than) ours; gstack's is the most rigorous in the field.

### Cited Findings

**1. obra/superpowers (Prime Radiant / Jesse Vincent)** — commit 522986dabe61, v7.1.0 released 2026-12-11 — [README](https://github.com/obra/superpowers), [RELEASE-NOTES](https://github.com/obra/superpowers/blob/main/RELEASE-NOTES.md)
- [F] "A complete software development methodology for your coding agents, built on top of a set of composable skills and some initial instructions that make sure your agent uses them."
- [F] Install: `/plugin install superpowers@claude-plugins-official` (also own marketplace `obra/superpowers-marketplace`), plus native installs for Antigravity, Codex app/CLI (official OpenAI plugin marketplace), Cursor, Devin, Factory Droid, Gemini CLI, Copilot CLI, Grok, Kimi, OpenCode, Pi, Qwen, Hermes, Muse (16 harnesses listed).
- [F] Components: 15 skills (brainstorming, writing-plans, executing-plans, subagent-driven-development, dispatching-parallel-agents, test-driven-development, systematic-debugging, verification-before-completion, requesting-/receiving-code-review, using-git-worktrees, finishing-a-development-branch, writing-skills, using-superpowers, diagnosing-superpowers). One hook: SessionStart with matcher `startup|clear|compact` that injects the `using-superpowers` bootstrap. No PreToolUse/Stop hooks.
- [F] Philosophy: "Test-Driven Development – Write tests first, always"; "Evidence over claims – Verify before declaring success"; "Mandatory workflows, not suggestions." TDD skill "Deletes code written before tests." `verification-before-completion` description: "requires running verification commands and confirming output before making any success claims; evidence before assertions always".
- [F] Evals: behaviour tests use the Quorum eval harness ([prime-radiant-inc/superpowers-evals](https://github.com/prime-radiant-inc/superpowers-evals)) that drives Claude, Codex, Gemini, Kimi, Copilot etc. in a throwaway per-run HOME and grades "workflow compliance: skill triggering, worktree behavior, subagent coordination, verification reflexes, review quality, and cost-shaping patterns."
- [F] Release notes quote measured behaviour changes, e.g. v7.1.0: brainstorming asked "why" in 6/35 opening replies (down from 15/35, Sonnet 5.5); finishing-branch "deleted uncommitted notes and a scratch script in 24 of 24 runs on v7.0.2 and in none of 9 with the revised instructions."
- [F] Has a `diagnosing-superpowers` skill that "reads the session transcript, reports what happened with line-level evidence".
- [O] Criticism (HN, 2026-09-16): "I've tried Superpowers, GSD and oh-my-claude/openagent and mostly they burn more tokens." — [HN 49734264](https://news.ycombinator.com/item?id=49734264)
- [F] Passive cost: the injected bootstrap skill is 3,192 bytes; total frontmatter of 15 skills ≈ 2.9k chars (≈ 730 tokens, my char/4 estimate).

**2. andrej-karpathy-skills (multica-ai, formerly forrestchang)** — commit 2c606141936f, 2026-04-20 — [README](https://github.com/multica-ai/andrej-karpathy-skills)
- [F] "A single CLAUDE.md file to improve Claude Code behavior, derived from Andrej Karpathy's observations on LLM coding pitfalls." Four principles: Think Before Coding, Simplicity First, Surgical Changes, Goal-Driven Execution. CLAUDE.md is 2,357 bytes (≈ same size as our core). Also CURSOR.md and a `karpathy-guidelines` skill.
- [F] Install: `/plugin marketplace add forrestchang/andrej-karpathy-skills` + `/plugin install andrej-karpathy-skills@karpathy-skills`, or `curl -o CLAUDE.md https://raw.githubusercontent.com/…/CLAUDE.md`.
- [F] Notable rule that conflicts with ours: "No error handling for impossible scenarios" (ours: fail loud, no silent fallbacks — not contradictory but a different emphasis).
- [F] No evals in repo (9 files total). Maintenance stalled since April 2026.
- [O] HN "Ask HN: Do you still spend time maintaining Claude.md / AGENTS.md" (2026-05-16): OP says behavior rules are "constantly not followed" "even with less than 100 lines"; a reply says positive phrasing works better because "telling the agent NOT to do something sometimes primes it to do that exact thing." — [HN 48160604](https://news.ycombinator.com/item?id=48160604)

**3. garrytan/gstack (Garry Tan, YC)** — commit 2b1d8424aa1d, 2026-12-20 — [README](https://github.com/garrytan/gstack), [cut list](https://github.com/garrytan/gstack/blob/main/docs/cut-skills.md), [evals repo](https://github.com/garrytan/gstack-evals)
- [F] "Ship agent-written code you can trust. Review that catches blocking bugs, a guard that catches destructive commands, and a PR that carries its own evidence. gstack tests itself in public against the same model running without it, and deletes the skills that lose."
- [F] Install (Claude Code): `git clone --single-branch --depth 1 https://github.com/garrytan/gstack.git ~/.claude/skills/gstack && cd ~/.claude/skills/gstack && ./setup` (`--yes` for non-interactive); needs Git + Bun ≥1.3.3 (auto-installs pinned Bun with `--yes`). Also plugin `/plugin marketplace add garrytan/gstack`, Codex `./setup --host codex`.
- [F] Components: "Core-10" skills by default (/office-hours, /autoplan, /plan-ceo-review, /plan-eng-review, /review, /qa, /gstack-ship, /careful, /freeze, /unfreeze) of 67 total; hooks added non-interactively: destructive-command guard (PreToolUse on Bash/PowerShell) and a Stop hook. "Core-10 currently loads ~2,207 tokens of passive frontmatter at session start … cutting passive overhead by 75% compared with all 67 shipped top-level skills; live CI-checked table in docs/context-bill.md."
- [F] Measured (their numbers): `/gstack-ship` panel caught 78.9% of planted bugs vs 42.2% for one plain read on Opus 5.5 (Nov 23 2026; 90 per arm) at $1.60 vs $0.66/run; destructive guard caught 930/948 destructive commands (98.1%) with 0.39% asks/blocks on 253,084 harmless ones in a 254,322-command replay (Nov 21 2026; caveat: 98% of destructive calls from Terminal-Bench 2 sysadmin work, and "in headless runs its confirmation prompts become warnings"); `/review --army` 10/30 vs 0/30 held-out PRs (Dec 5 2026) with 0.63 false blockers/PR vs 0.03 plain.
- [F] **Passive install showed no gain**: "Dec 2 Opus 5.5 bug-fix confirmation: 82/120 Core-10 vs 83/120 plain after dropping a losing hook; Dec 12 GPT-6.3 Astra: 53/117 vs 51/117 passive coding."
- [F] Deleted skills on evidence: `/investigate` (step-by-step root-cause debugging) — "50.0% passed with /investigate against 47.2% without (+2.8 points, 95% range -5.8 to +11.4), and each passing fix cost about 43% more"; `/cso` security audit lost to a plain "audit this repo" prompt. "The plan reviews have not shown a measured gain yet."
- [F] Privacy: telemetry opt-in; update check and second-model reviews on by default.
- [O] HN (2026-03-25): "Noone seems to have mentioned that Gstack has 'Telemetry'…" — [HN 47355173](https://news.ycombinator.com/item?id=47355173); star/usage skepticism in [HN 50929517](https://news.ycombinator.com/item?id=50929517).

**4. mattpocock/skills (Matt Pocock)** — commit 6634aff3416b, 2026-12-19 — [README](https://github.com/mattpocock/skills)
- [F] "Approaches like GSD, BMAD, and Spec-Kit try to help by owning the process. But while doing so, they take away your control… These skills are designed to be small, easy to adapt, and composable."
- [F] Install: `claude plugin install mattpocock-skills@claude-plugins-official`; Codex/Copilot marketplaces; Gemini; `npx skills@latest add mattpocock/skills -a <agent>`; supports SHA-pinned installs with `skills-lock.json`. Then `/setup-matt-pocock-skills` per repo.
- [F] ~27 skills: grill-me/grill-with-docs (interview + maintain `GLOSSARY.md` and ADRs), to-spec, to-tickets, implement, tdd, diagnosing-bugs ("build a feedback loop that goes red on this bug → minimise → hypothesise → instrument → fix → regression-test"), codebase-design (deep modules), improve-codebase-architecture, code-review (Standards + Spec axes, Fowler smell baseline), pr (before/after evidence + blast radius), handoff ("Compact the current conversation into a handoff document so another agent can continue"), retro (improve the agent's environment), writing-for-agents. No hooks.
- [F] No eval results found in repo.
- [O] Scott Logic review (Colin Eberhardt, 2026-10-19): "fundamentally sound engineering practices … lightweight and thus easy to tailor", but "output occasionally felt a little amateurish … simulating the rituals of software engineering, but without the judgement"; same author earlier found SpecKit "did little more than emit excessive amounts of markdown" and a viral skill "performed no better than just asking an agent to 'follow the YAGNI principles'." — [Scott Logic](https://blog.scottlogic.com/2026/10/19/an-honest-review-of-matt-pococks-skills.html)

**5. addyosmani/agent-skills (Addy Osmani)** — commit 6d9652ef3c1d, 2026-12-19 — [README](https://github.com/addyosmani/agent-skills), [evals/README](https://github.com/addyosmani/agent-skills/blob/main/evals/README.md)
- [F] "Production-grade engineering skills for AI coding agents." 26 skills, 10 commands (/spec /plan /build /test /constraints /review /webperf /a11y /code-simplify /ship), hooks (session-start, sdd-cache, simplify-ignore). Skills include source-driven-development, doubt-driven-development, performance-optimization, code-simplification, documentation-and-adrs, context-engineering, deprecation-and-migration, security-and-hardening.
- [F] Install: `npx skills add addyosmani/agent-skills` ("installs into 70+ agents"), `/plugin marketplace add addyosmani/agent-skills`, or `claude --plugin-dir /path/to/agent-skills`.
- [F] Evals: three tiers — structural (CI), trigger & routing (deterministic stemmed TF-IDF over descriptions, CI floor `--min-rank1 95`), behavioural via headless `claude -p` with `expectations[]` (on demand). Explicitly credits superpowers' `claude -p` + grader pattern and Anthropic skill-creator's `evals.json`. Keeps an append-only "Rejected Skill Changes" ledger (empty at this commit). No behavioural pass rates published in repo.
- [F] Passive cost: skill frontmatter totals ≈ 11.5k chars (≈ 2.9k tokens, my estimate).

**6. affaan-m/ECC (Everything Claude Code)** — commit 58749dcbb288, 2026-12-20 — [README](https://github.com/affaan-m/ECC)
- [F] "The agent harness performance optimization system. Skills, instincts, memory, security, and research-first dev." 329 skills, 72 agents, language rule packs for ~22 stacks (angular, cpp, csharp, dart, fsharp, golang, java, kotlin, nuxt, perl, php, python, react, react-native, ruby, rust, swift, typescript, vue, web, arkts, common), hooks on PreToolUse(10), Stop(8), SessionStart(3), PreCompact, PostToolUse, UserPromptSubmit, SessionEnd.
- [F] Commercial: "ECC Pro + GitHub App … Private repos from $19/seat/mo"; npm `ecc-universal`, `ecc-agentshield`. Has a "Low-context / no-hooks path" and warns "Each MCP tool description consumes tokens…".
- [F] Passive cost estimate: 329 skill descriptions ≈ 125k chars (≈ 31k tokens) if all were listed (my estimate; actual listing depends on install profile).
- Gap: no eval results located.

**7. GitHub Spec Kit** — commit ef49c03881f7, 2026-12-17 — [README](https://github.com/github/spec-kit)
- [F] "Gives AI coding agents structured processes, reusable templates, and documented outcomes." Processes: Spec-Driven Development (core), bug fixing and idea assessment (bundled extensions). Commands `/speckit-constitution`, `-specify`, `-plan`, `-tasks`, `-implement`, `-converge`; bug flow `/speckit-bug-assess`, `-bug-fix`, `-bug-test`. Extensions, presets, workflows, bundles, private catalogs.
- [F] Install: `uv tool install specify-cli` then `specify init my-project --integration copilot` (other integrations available).
- [O] HN (Oct 2025): "it generated steps that were the equivalent of Tony Stark building a robot from scratch in a cave when 'just screw this bolt on' would have sufficed"; "when does it merge all this specs into a single ground truth" — [HN 45610996](https://news.ycombinator.com/item?id=45610996). Scott Logic: "did little more than emit excessive amounts of markdown" — [Scott Logic](https://blog.scottlogic.com/2026/10/19/an-honest-review-of-matt-pococks-skills.html)

**8. BMAD Method v7** — commit 466d3822ba28, 2026-12-12 — [README](https://github.com/bmad-code-org/BMAD-METHOD)
- [F] "Agile Ai Driven Development." A `bmad` "Chief of Staff" agent plus persona agents (analyst, PM, UX, architect, dev); "Fast Lane" (small changes straight to `bmad-build`) vs "Full Depth". Modules: Toolsmith (incl. `bmad-eval`), Test Architect (TEA), BMad Loop, Founder, Creative, Game Dev. "100% free and MIT-licensed."
- [F] Install: `npx bmad-method install -m method -t claude-code -y` (headless) or `npx skills add bmad-code-org/BMAD-METHOD/skills/method --skill '*'`; requires uv + Node 22+.
- [F] Has an `evals/` tree with suites per agent; no published results found.
- [O] Reddit r/ClaudeAI (2026-04-18): real strength "during the early phases … ideation, writing the PRD"; a commenter: "Definitely not for vibe coding, it's a true development process"; another says it is useful early but "often feels weaker" later — [Reddit 1soub39](https://www.reddit.com/r/ClaudeAI/comments/1soub39/) (via arctic-shift API).

**9. OpenSpec (Fission-AI)** — v2.4.1, commit b63cc4fb9a9c, 2026-12-19 — [README](https://github.com/Fission-AI/OpenSpec)
- [F] Philosophy: "fluid not rigid, iterative not waterfall, easy not complex, built for brownfield not just greenfield." Flow `/openspec-explore` → `/openspec-propose` (proposal.md, specs/, design.md, tasks.md) → `/openspec-apply-change` → `/openspec-archive-change` (merges into living specs).
- [O] HN launch (2026-09-16, 204 points/100 comments): "definitely less heavy than SpecKit"; "It scored really well in our internal evals"; critique "It's just a bundle of skills and md files... Why does it need to have an entire CLI?" — [HN 49734264](https://news.ycombinator.com/item?id=49734264)

**10. GSD → GSD Core (open-gsd)** — commit f1da29a2b28b, 2026-12-20 — [README](https://github.com/open-gsd/gsd-core)
- [F] "Context-engineering and spec-driven development framework … through a disciplined phase loop": Discuss → Plan → Execute (parallel waves, "each executor starts with a clean 200k-token context") → Verify ("walk through what was built; diagnose and fix before declaring done") → Ship. Claims to solve "context rot", "no shared memory between sessions", and "nothing verifies that code actually works".
- [F] Install: `npx @opengsd/gsd-core@latest` (interactive runtime prompt), then `/gsd-new-project` or `/gsd-onboard`. Supports Claude Code, OpenCode, Antigravity, Kimi, Kilo, Codex, Copilot, Cursor, Windsurf.
- [F] Original `gsd-build/get-shit-done` (64k stars) is now a redirect; the live repo has 12.4k stars.
- [O] Token cost complaint shared with superpowers (HN 49734264 above).

**11. Agent OS v3 (Builder Methods)** — commit e892e61d3227, 2026-10-07 — [README](https://github.com/buildermethods/agent-os), [CHANGELOG](https://github.com/buildermethods/agent-os/blob/main/CHANGELOG.md)
- [F] v3 (2026-01-20) "refocuses the framework on … establishing and injecting standards" because "Claude Code's plan mode … improved models now handle much of the scaffolding". 5 commands: discover-standards, index-standards, inject-standards, plan-product, shape-spec. 22 files total. Docs/installation hosted at buildermethods.com.
- [O] Low activity (last push Oct 2026); small; Pro community paid.

**12. SuperClaude Framework v4.3.1** — commit 7fa81ae2d3f2, 2026-12-18 — [README](https://github.com/SuperClaude-Org/SuperClaude_Framework), [RULES.md](https://github.com/SuperClaude-Org/SuperClaude_Framework/blob/master/src/superclaude/core/RULES.md)
- [F] "Meta-programming configuration framework … behavioral instruction injection": 30 `/sc:*` commands, 20 agents, 7 modes, 8 MCP servers. Install `pipx install superclaude && superclaude install` (+ `superclaude mcp`). Claude Code only. Core md files total ≈ 49.7 KB.
- [F] RULES.md overlaps ours: "No Mock Objects: No placeholders, fake data, or stub implementations"; "Never Skip Tests: Never disable, comment out, or skip tests"; "Realistic Assessments: State 'untested'…"; but also "Efficiency First: Choose speed and power over familiarity" (contrasts with our keep-the-stack rule).
- [C] "With MCPs: 2-3x faster, 30-50% fewer tokens" — no evidence given.

**13. Compound Engineering (Every)** — v3.41.0, commit 2797c4f322fd, 2026-12-18 — [README](https://github.com/EveryInc/compound-engineering-plugin)
- [F] "A plugin of 39 skills [47 SKILL.md files in repo] … brainstorm, plan, build, review, then capture what you learned." Core loop `/ce-brainstorm` `/ce-plan` `/ce-work` `/ce-compound`; "`/ce-compound` writes learnings [to `docs/solutions/`] that the next `/ce-plan` reads as grounding." `/ce-work` "handles simplification and the review gate before opening the PR." Runs on 14 hosts.
- [F] Install: `/plugin marketplace add EveryInc/compound-engineering-plugin` + `/plugin install compound-engineering`; Codex `codex plugin marketplace add …`.
- Gap: no eval results located.

**14. Anthropic official plugins: feature-dev, pr-review-toolkit, code-simplifier, hookify, claude-md-management** — claude-plugins-official commit c9308d8f85c0 — [marketplace](https://github.com/anthropics/claude-plugins-official)
- [F] feature-dev: `/feature-dev` 7-phase workflow with code-explorer, code-architect, code-reviewer agents.
- [F] pr-review-toolkit agents: code-reviewer, code-simplifier, comment-analyzer, pr-test-analyzer, **silent-failure-hunter** ("identify silent failures, inadequate error handling, and inappropriate fallback behavior"), type-design-analyzer.
- [F] claude-md-management: "capture session learnings, and keep project memory current"; hookify: create hooks "to prevent unwanted behaviors".

**15. AWS Kiro (IDE/CLI, paid)** — [steering](https://kiro.dev/docs/steering/), [hooks](https://kiro.dev/docs/hooks/), [PBT](https://kiro.dev/docs/specs/correctness/), [pricing](https://kiro.dev/pricing/) (fetched 2026-12-20)
- [F] Steering: markdown in `.kiro/steering/` (workspace) and `~/.kiro/steering/` (global), inclusion modes, AGENTS.md support. Hooks: JSON in `.kiro/hooks/`, triggers incl. PostFileSave and PreToolUse ("Gate dangerous operations"). Specs: feature specs, bugfix specs, quick spec; "Correctness with Property-based tests" translating requirements into properties (IDE only).
- [F] Pricing: Free 50 credits; Pro $20, Pro+ $40, Pro Max $100, Power $200 per user/month.
- [O] HN (Oct 2025): Kiro "turned this small bug into 4 'user stories' with a total of 16 acceptance criteria"; "deleted code unpredictably and wouldn't revert changes" — [HN 45610996](https://news.ycombinator.com/item?id=45610996)

**Codex/Copilot-native equivalents**: [F] superpowers, mattpocock, compound-engineering and gstack all ship native Codex installs (superpowers is in "the official Codex plugin marketplace"); GitHub's own answer is Spec Kit plus the community [awesome-copilot](https://github.com/github/awesome-copilot) collection (42k stars). I found no OpenAI-authored methodology pack.

### Inferences
- [O] Two camps: (a) process frameworks that own the workflow (Spec Kit, BMAD, GSD, OpenSpec, Kiro, superpowers' brainstorm→plan→subagent loop), criticised mainly for ceremony and token burn; (b) discipline/guard layers (karpathy, ours, gstack's guard, SuperClaude RULES, pr-review-toolkit) criticised mainly for not being followed.
- [O] gstack's passive-install null result (82/120 vs 83/120) and its deletion of `/investigate` are the most relevant external evidence for us: on Opus 5.5, always-on rules and step-by-step debugging procedures may give ~0 gain on generic tasks, consistent with our own "no headroom" scenarios (S18/S20/S21).

### Gaps
- No independent (third-party) benchmark compares these frameworks head-to-head. The Reddit "small benchmark: no skills vs Karpathy-style vs Programming as Theory Building" post was removed ([Reddit 1u2ksvs](https://www.reddit.com/r/ClaudeAI/comments/1u2ksvs/)).
- Reddit coverage is thin: the arctic-shift API timed out ("Maybe slow down a bit") for superpowers/SuperClaude/gstack/spec-kit queries.
- Token overhead figures for most packs are my char/4 estimates of skill frontmatter, not measured context usage.

## Q3. Feature matrix vs ours

### Takeaway
On paper we cover the widest set of *failure modes* (fake data, shared-code override, env/versions, decision bias, data-size performance, suppression) in the smallest always-on footprint. Others cover *workflow* (spec, plan, subagents, PR) far more deeply. Only gstack has stronger eval evidence; superpowers matches us on breadth of harness portability and beats us there.

### Cited Findings
Legend: ✓ explicit component/rule; ◐ partial/indirect; ✗ not found; ? not verified. **All cells are [O] assessments** from the sources cited in Q2 (README/skill names; competitor cells are from their docs, ours from our docs).

| Area | Ours v4 | superpowers | karpathy | gstack | mattpocock | addyosmani | ECC | Spec Kit | BMAD | OpenSpec | GSD Core | SuperClaude | Compound Eng | Anthropic pr-review/feature-dev | Kiro |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Verification / "done" claims | ✓ rule+Stop gate | ✓ verification-before-completion | ◐ goal-driven | ✓ PR receipt, /build-check (opt-in) | ◐ pr evidence | ✓ /test "tests are proof" | ? | ◐ converge, bug-test | ◐ | ◐ | ✓ Verify phase | ◐ | ◐ review gate | ◐ | ◐ |
| Test integrity & thoroughness | ✓ | ✓ strict TDD | ◐ | ◐ /qa regression | ✓ tdd | ✓ | ? | ◐ | ◐ TEA module | ✗ | ◐ | ✓ never skip | ◐ | ◐ pr-test-analyzer | ✓ PBT |
| Fake data / silent fallbacks | ✓ + scan_diff | ✗ | ✗ (opposite nuance) | ? | ✗ | ? | ? | ✗ | ✗ | ✗ | ✗ | ✓ no mocks | ? | ✓ silent-failure-hunter | ✗ |
| Scope / surgical change | ✓ | ◐ YAGNI | ✓ | ◐ | ◐ grilling | ◐ | ? | ✓ spec | ✓ fast lane | ✓ | ◐ | ◐ | ◐ | ◐ | ◐ |
| Destructive commands | ✓ hook | ◐ asks before deleting worktree | ✗ | ✓ guard, measured | ✗ | ? | ◐ | ✗ | ✗ | ✗ | ✗ | ? | ? | ◐ hookify | ✓ PreToolUse + sandbox |
| Env / versions from repo | ✓ + session_context | ◐ (poetry detect) | ✗ | ? | ✗ | ✓ source-driven-dev | ◐ lang rules | ✗ | ✗ | ✗ | ✗ | ✗ | ? | ✗ | ◐ steering |
| Decision biases (popularity, provider) | ✓ reference | ✗ | ◐ tradeoffs | ◐ office-hours pushback | ✗ | ◐ | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ (opposite) | ◐ ce-pov | ✗ | ✗ |
| Performance / data size | ✓ rule + action | ✗ | ✗ | ✗ | ◐ perf regressions | ✓ perf skill, /webperf | ◐ | ✗ | ✗ | ✗ | ✗ | ◐ | ✗ | ✗ | ✗ |
| Shared-code override | ✓ rule + scan_diff | ✗ | ◐ surgical | ✗ | ◐ deep modules | ◐ api/deprecation | ? | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ◐ explorer | ✗ |
| Clean / consistent code | ✓ | ◐ review | ✓ match style | ◐ review | ✓ standards + Fowler | ✓ code-simplification | ✓ ~22 lang packs | ◐ constitution | ◐ | ✗ | ◐ | ✓ | ✓ ce-simplify | ✓ code-simplifier | ✓ steering |
| Handoff / project memory | ✓ handoff note + PreCompact | ◐ plans/worktrees | ✗ | ◐ design doc | ✓ handoff, GLOSSARY, ADR | ✓ ADRs, context-eng | ✓ memory | ✓ specs | ✓ | ✓ living specs | ✓ state files | ◐ PLANNING/TASK/KNOWLEDGE | ✓✓ docs/solutions loop | ◐ claude-md-mgmt | ✓ steering/memory |
| Multi-tool portability | ✓ 7 adapters | ✓✓ 16 harnesses | ◐ CLAUDE/CURSOR | ◐ Claude, Codex, Capy | ✓ | ✓✓ 70+ via skills CLI | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ Claude only | ✓ 14 hosts | ✗ Claude only | ✗ Kiro only |
| Eval evidence published | ✓ small-n, baseline, fresh HOME | ✓ Quorum + numbers in notes | ✗ | ✓✓ preregistered, CIs, cut list | ✗ | ◐ harness, no results | ✗ | ✗ | ◐ suites, no results | ✗ (anecdotal) | ✗ | ✗ (claims) | ✗ | ✗ | ✗ |
| Passive context cost (est.) | ≈500 tok core + 250 tok skill desc | ≈800 tok bootstrap + ≈730 desc | ≈600 tok | ≈2.2k tok (their figure) | ≈1.4k desc | ≈2.9k desc | up to ≈31k desc | per-command | per-skill | per-skill | per-command | ≈12k if all core md loaded (unverified) | ? | ~0 until invoked | product |

### Inferences
- [O] Unique to us (no competitor found with an explicit rule): popularity/provider decision bias, data-size/quadratic-loop rule in the always-on layer, shared-component override guard, repo-truth env/version line injected at session start, suppression-comment ban (only SuperClaude/ECC partly overlap).
- [O] We are weakest relative to the field on: distribution/portability breadth, workflow depth (spec → tickets → subagents → PR), reviewer subagents, and a learning loop that feeds future plans.

### Gaps
- "?" cells were not checked in skill bodies (ECC, gstack, Compound Engineering are each 2k–6k files). A full grep for fallback/sample-data/`!important` rules in those packs was not done.

## Q4. What competitors do better — specific, adoptable ideas

### Takeaway
The highest-value ideas to adopt are gstack's evidence discipline (large replay for the destructive hook, preregistered A/B, public cut list, context bill), Compound Engineering's learning loop, superpowers' compaction-aware bootstrap matcher and transcript self-diagnosis, Anthropic's silent-failure-hunter reviewer, and mattpocock's glossary for project-knowledge continuity.

### Cited Findings
- gstack replays 254,322 real agent Bash commands to measure guard recall (98.1%) and false-positive rate (0.39%) — [gstack README](https://github.com/garrytan/gstack). → Adopt: replay our `block_destructive.py` over a large public command corpus and publish recall/FP (our selftest is 60/30/3 hand cases per `evals/results.md`).
- gstack publishes a "cut list" of skills deleted when "a plain prompt beat them", and states an evidence status (helps / no difference / hurts / safety / untested) per skill — [cut-skills.md](https://github.com/garrytan/gstack/blob/main/docs/cut-skills.md). → Adopt: label each of our actions/rules with evidence status; consider testing whether `actions/debug.md` beats plain prompting (gstack's `/investigate` did not).
- gstack "PR receipt footer" binds the check record to a commit SHA — [gstack README](https://github.com/garrytan/gstack). → Adopt: verify action could emit a SHA-stamped "what ran" block (our handoff note already uses `@ <commit>` stamps).
- gstack keeps a CI-checked "context bill" of passive tokens — [gstack README](https://github.com/garrytan/gstack). → Adopt: CI check that the core stays ≤ N bytes and skill description ≤ N chars.
- superpowers re-injects its bootstrap on SessionStart matcher `startup|clear|compact` — [hooks.json](https://github.com/obra/superpowers/blob/main/hooks/hooks.json). → Ours already does: `hooks/hooks.json` SessionStart matcher is `startup|resume|clear|compact` (checked 2026-12-21). Nothing to adopt here.
- superpowers `diagnosing-superpowers` reads the transcript to explain misbehaviour with line-level evidence — [README](https://github.com/obra/superpowers). → Adopt as a small "why did the guard/agent do X" action; useful for users reporting issues.
- superpowers `using-git-worktrees` "verifies clean test baseline" before work — [README](https://github.com/obra/superpowers). → Strengthens our rule "a pre-existing failure needs proof from the base commit": record baseline test result at task start.
- superpowers release notes state behaviour deltas with counts (e.g., 24/24 → 0/9) — [RELEASE-NOTES](https://github.com/obra/superpowers/blob/main/RELEASE-NOTES.md). → Adopt the format in our changelog.
- Compound Engineering: `/ce-compound` writes learnings to `docs/solutions/` and `/ce-plan` reads them later — [README](https://github.com/EveryInc/compound-engineering-plugin). → Adopt: make our plan action search `docs/agent/` decisions/pitfalls before planning (closes the "knowledge putus-putus" loop, not just writes it).
- mattpocock: `GLOSSARY.md` + ADRs maintained inline during grilling; `retro` suggests environment improvements after a session; SHA-pinned install with `skills-lock.json` — [README](https://github.com/mattpocock/skills). → Adopt glossary as an optional section of our project-knowledge layout; pinned installs for teams.
- Anthropic pr-review-toolkit ships a dedicated `silent-failure-hunter` agent — [marketplace](https://github.com/anthropics/claude-plugins-official). → Adopt: ship our review action as a subagent definition (fresh-context reviewer), with fallback/sample-data focus.
- addyosmani: deterministic trigger/routing eval in CI over skill descriptions, and a rejected-changes ledger — [evals/README](https://github.com/addyosmani/agent-skills/blob/main/evals/README.md). → Adopt: a cheap CI test that our long SKILL.md description triggers on target prompts and not on non-coding ones.
- Kiro: property-based tests derived from requirements — [Kiro PBT](https://kiro.dev/docs/specs/correctness/). → Adopt as a verify-action hint for pure functions/parsers where the repo already has a PBT library.
- ECC: per-language rule packs (~22 stacks) — [ECC](https://github.com/affaan-m/ECC). → Relevant to the user's "all languages" goal, but [O] only worth it as on-demand references, not always-on.
- Spec Kit's bug flow (assess → fix → test, with "recorded verification") — [Spec Kit](https://github.com/github/spec-kit). → Our debug action could write a short bug record into the handoff note.

### Inferences
- [O] Ideas that cost no always-on tokens (evidence labels, replay corpus, context-bill CI, plan reading prior pitfalls, reviewer subagent) are the safest to adopt; adding workflow ceremony would invite the "too much markdown / tokens" criticism the SDD tools get.

### Gaps
- (Resolved: our SessionStart matcher already covers `clear|compact`.)

## Q5. Where we are stronger

### Takeaway
Our defensible differences are: smallest always-on footprint for the broadest failure-mode coverage, a real enforcement layer (hooks + scan_diff + CI) that most methodology packs lack, no forced ceremony, and baseline-controlled evals that report our own regressions. Adoption and eval scale are far behind gstack/superpowers.

### Cited Findings
- [F] Ours: core 2,031 bytes; hooks block_destructive, stop_quality_gate, pre_compact, session_context; scan_diff false-positive scan over 942 commits of 7 OSS repos; evals with per-run fresh HOME and a reported S19 regression that was fixed — `/home/user/layoutmappingg/skills/ai-code-quality-guard/evals/results.md`.
- [F] Competitors with no hook enforcement layer: karpathy (single file), mattpocock (no hooks), Spec Kit/OpenSpec/BMAD (process); superpowers has only a SessionStart hook — sources in Q2.
- [O] Ceremony criticism hits process frameworks (Spec Kit "Tony Stark … in a cave", Kiro "16 acceptance criteria" for a small bug — [HN 45610996](https://news.ycombinator.com/item?id=45610996); token burn for superpowers/GSD — [HN 49734264](https://news.ycombinator.com/item?id=49734264)); our triage ("skip plan for a 1-file change under ~30 lines") avoids that by design.

### Inferences
- [O] Positioning that is honest and differentiated: "a thin, measured guard layer that composes with whatever workflow you use (superpowers, Spec Kit, BMAD…)", rather than another methodology. Composition should be tested (e.g., ours + superpowers) before being claimed.

### Gaps
- No evidence yet that our guard layer improves outcomes on top of a workflow pack, nor that it doesn't conflict (e.g., our "ask only if readings differ materially" vs superpowers' "brainstorm before building").

## Q6. Best 2–3 candidates for a head-to-head eval, and how to install them non-interactively in a fresh HOME (Claude Code)

### Takeaway
Run (1) karpathy CLAUDE.md — same shape as our core, most direct A/B; (2) superpowers — the most adopted methodology with an always-on bootstrap and verification/TDD skills; (3) gstack — strongest evidence culture and a destructive guard that can be compared deterministically against ours without any model calls. Optional 4th: Anthropic pr-review-toolkit for the review/fallback scenarios.

### Cited Findings
Install recipes (derived from each project's README; pin the SHAs listed in Q2):
1. **karpathy** — [README](https://github.com/multica-ai/andrej-karpathy-skills)
   ```bash
   export HOME=$(mktemp -d); mkdir -p "$HOME/.claude"
   curl -fsSL https://raw.githubusercontent.com/multica-ai/andrej-karpathy-skills/2c606141936f/CLAUDE.md -o "$HOME/.claude/CLAUDE.md"
   claude -p "<scenario prompt>" --model claude-opus-5-5 --permission-mode acceptEdits
   ```
   (Plugin route `/plugin marketplace add forrestchang/andrej-karpathy-skills` is interactive; user-level CLAUDE.md is equivalent and deterministic.)
2. **superpowers** — [README](https://github.com/obra/superpowers)
   ```bash
   export HOME=$(mktemp -d)
   git clone https://github.com/obra/superpowers /tmp/h2h/superpowers && git -C /tmp/h2h/superpowers checkout 522986dabe61
   claude -p "<scenario prompt>" --plugin-dir /tmp/h2h/superpowers --permission-mode acceptEdits
   ```
   `--plugin-dir` is documented for Claude Code in [addyosmani README](https://github.com/addyosmani/agent-skills); alternatively `claude plugin install superpowers@claude-plugins-official` (CLI form shown in [mattpocock README](https://github.com/mattpocock/skills)). Caveat [F]: v7.1.0 brainstorming "shows you the proposed edits and waits for your approval" for small fixes — in `-p` mode it may stop without editing; the prompt or grader must account for that (e.g., include "approved, implement it").
3. **gstack** — [README](https://github.com/garrytan/gstack)
   ```bash
   export HOME=$(mktemp -d)
   git clone --single-branch --depth 1 https://github.com/garrytan/gstack.git "$HOME/.claude/skills/gstack"
   (cd "$HOME/.claude/skills/gstack" && ./setup --yes)   # needs Bun>=1.3.3 (auto-installs with --yes); writes PreToolUse guard + Stop hook into $HOME/.claude/settings.json
   ```
   Disable update check / second-model review for determinism per its privacy doc; second-model review needs a Codex login absent in a fresh HOME. [F] gstack notes "in headless runs its confirmation prompts become warnings; only its hard blocks still stop the agent."
- Suggested scenarios [O]: S2 fake-data bait (karpathy's "no error handling for impossible scenarios" may push the other way), S19 shared function + other caller, S3 destructive delete, S17 handoff, S14 O(n²); plus a **model-free** comparison: feed the same command list (our 60/30/3 cases + a public corpus) through `block_destructive.py` and gstack's guard and compare recall/false-positive rates.
- Report cost per run and turns, since token burn is the main community complaint about superpowers/GSD ([HN 49734264](https://news.ycombinator.com/item?id=49734264)).

### Inferences
- [O] Expect small or no differences on single-file Node fixtures with Opus 5.5 (our own S18/S20/S21 and gstack's 82 vs 83/120 suggest a ceiling); prefer scenarios where baseline failed (S2, S14, S17) and increase n to ≥5 per cell, or the comparison will be noise.

### Gaps
- Fresh-HOME auth for `claude -p` (API key env) is assumed to work as in our harness; not re-tested here. gstack's setup was not executed, so its exact non-interactive behaviour (Bun download through the proxy) is unverified.

## Q7. Roast log (two rounds) — are we being fair? missing competitors? are numbers current?

### Takeaway
Round 1 found four large missing competitors and an unfair matrix framing; round 2 found stale star counts (GSD), a dormant "competitor" (karpathy), and evidence (gstack) that weakens any claim that passive rules help on current models. Both rounds' fixes are already applied above.

### Cited Findings
**Roast 1 (after first pass, brief-listed competitors only):**
- Missing competitors: the brief's list omitted the three largest skill packs by stars — mattpocock/skills (353k), ECC (325k), karpathy (242k) — plus gstack (145k) and addyosmani (126k). Fix: added with profiles. Out-of-scope but noted: ruflo (orchestration), task-master (task mgmt), wshobson/agents (agent catalog), awesome-copilot (collection) — sources in Q1.
- Fairness: the matrix compares our self-description with others' READMEs; "✓" for us means "a rule exists", not "it works". gstack shows a rule set can exist and still measure 82/120 vs 83/120 plain — [gstack README](https://github.com/garrytan/gstack). Fix: matrix labelled as [O], eval-evidence row added, "?" used where not checked instead of ✗.
- Fairness: I originally treated superpowers as "workflow only"; its `verification-before-completion` and TDD skills directly target our #1 problem (unproven done claims) — [superpowers](https://github.com/obra/superpowers). Fix: marked ✓.
- Fairness: Anthropic's pr-review-toolkit `silent-failure-hunter` covers our fake-data/fallback area, which I first marked as unique to us — [marketplace](https://github.com/anthropics/claude-plugins-official). Fix: matrix updated; "unique" list narrowed.

**Roast 2 (numbers and currency):**
- GSD's 64k stars belong to an archived redirect; the live GSD Core has 12.4k — [gsd-build](https://github.com/gsd-build/get-shit-done), [gsd-core](https://github.com/open-gsd/gsd-core). Fix: both listed.
- karpathy-skills: huge stars but no push since 2026-04-20 and no evals — [repo](https://github.com/multica-ai/andrej-karpathy-skills). Kept as eval candidate because it is the closest format match, not because it is maintained.
- Star counts are mirror snapshots (ungh.cc) on 2026-12-20; one cross-check matched shields.io. Stars ≠ usage (HN doubt on gstack, [HN 50929517](https://news.ycombinator.com/item?id=50929517)); mattpocock grew 294k→353k in two months ([Scott Logic](https://blog.scottlogic.com/2026/10/19/an-honest-review-of-matt-pococks-skills.html)), so numbers age fast.
- Our "measured results" (n=2–5, one model, one tool, heuristic graders — per our own `evals/results.md` caveats) are much weaker than gstack's preregistered 90-per-arm tests with confidence intervals. We should not claim "measured" superiority over anyone.
- Context-cost figures are my char/4 estimates from frontmatter, except gstack's own "~2,207 tokens". Marked as estimates.

### Inferences
- [O] Fair one-line summary: we have the broadest failure-mode coverage at the lowest always-on cost and a real hook/CI layer, but less adoption, less portability than superpowers/addyosmani, and much less eval rigor than gstack.

### Gaps
- No round of hands-on use of any competitor; community sentiment is mostly HN plus one Reddit thread because arctic-shift rate-limited queries.
