# Commercial AI code review / code-quality products vs ai-code-quality-guard (as of 2026-12-20)

Scope note: our product = free plugin `ai-code-quality-guard` v4.0.0 (14-rule always-on core injected by SessionStart hook, on-demand skill with 8 actions, hooks that block destructive commands + Stop gate + PreCompact handoff, `scan_diff.py` CI check). It acts **inside the coding agent, before commit**; it shapes agent behaviour (scope, test integrity, fake data, env/versions, handoff) rather than finding bugs in a diff. Source: `/home/user/layoutmappingg/skills/ai-code-quality-guard/README.md`.

Labels used: **[VENDOR]** = claim published by the vendor itself or by a direct competitor; **[INDEP]** = independent or academic; **[3P]** = third-party blog/aggregator (secondary, varying reliability). All web sources accessed 2026-12-20.

## Q1. What does each commercial product do, where does it run, and what does it cost (late 2026)?

### Takeaway
The market has split into (a) PR-time LLM reviewers (CodeRabbit, Greptile, Bugbot, Copilot code review, Claude Code Review, Qodo, Augment, Graphite), which in 2026 almost all moved from per-seat to **per-review / usage pricing** (≈$1–$25 per review), and (b) agent-time "guardrail" layers (Codacy Guardrails, SonarQube MCP, Snyk MCP/Evo Agent Guard, Kiro reviewer, CodeRabbit CLI/Verify) that are often free and scanner-based. None of them targets behavioural failure modes like scope creep, test bending or lost handoff context the way our plugin does.

### Cited Findings

**CodeRabbit (PR-time + CLI/local + MCP; all major languages)**
- Pricing moved on 2026-12-08 from per-seat (Essentials $24, Team $48, Advanced $72 /user/mo annual) to "Carrot" credits: 1 Carrot = $1; Essentials = 1 Carrot per review, Advanced = 3 Carrots per review; Team plan folded into Essentials; Enterprise = annual Carrot commitment — [PricingSaaS, 2026-12-08](https://pricingsaas.com/news/article/coderabbit-replaced-seat-pricing-with-carrot-credits) [3P, single source; not confirmed elsewhere]
- Older/most sources still list per-seat $24/$48/$72 annual, $30/$60/$90 monthly; usage overage per file and agent at $0.40/agent-minute — [usagepricing.com](https://www.usagepricing.com/blueprint/coderabbit); [justinmckelvey.com](https://justinmckelvey.com/blog/coderabbit-pricing) [3P]
- **CodeRabbit Verify** (public beta, reported 2026-11-18): reads the PR, writes test scenarios for the affected behaviour and runs them in a sandbox against the PR code; trigger `@coderabbitai verify` or automatic; `coderabbit verify` runs on a local checkout before pushing; MCP-connected agents can call it as a tool; free during beta — [CodeRabbit docs: Verify PRs](https://docs.coderabbit.ai/verify/pull-requests); [CodeRabbit blog: Introducing Verify](https://coderabbit.ai/blog/introducing-coderabbit-verify) [VENDOR]
- Adoption: >17,000 customers (Nvidia, BMW, JFrog …); $143M round at $1.5B valuation reported Aug 2026 — [The Next Web](https://thenextweb.com/news/coderabbit-raised-143m-to-read-the-code-ai-wrote); Sacra estimates $40M ARR in Apr 2026 (+700% YoY) — [Sacra](https://sacra.com/research/coderabbit) [3P]; a tear sheet claims $100M ARR / 20k customers Nov 2026 — unverified.

**Cursor Bugbot (PR-time, GitHub; Cursor's ecosystem)**
- 2026-05-11: drops $40/seat/mo, moves to usage billing; average run $1.00–$1.50 depending on PR size; effective at next renewal after 2026-06-08; selectable effort levels — [Cursor blog, 2026-05-11](https://cursor.com/blog/may-2026-bugbot-changes) [VENDOR]
- Forum complaint "Bugbot price hike +135%" (one user's account of higher per-token cost) — [Cursor forum](https://forum.cursor.com/t/bugbot-price-hike-135/174859) [3P, anecdotal]
- Cursor agreed to acquire Graphite (2025-12-19); Graphite says it continues operating independently; plans: Hobby free, Starter $20, Team $40/user/mo (annual) — reported in [Qodo: Graphite alternatives](https://www.qodo.ai/blog/graphite-alternatives/) and [Macroscope](https://macroscope.com/content/best-graphite-ai-code-review-alternatives-2026) [competitor sources]. Whether "Diamond" survives as a brand or is folded into Graphite Agent/Bugbot is conflicting across sources — unverified.

**GitHub Copilot code review (PR-time + IDE; all languages GitHub supports)**
- Since 2026-06-01: agentic, tool-calling architecture that runs on GitHub Actions; each private-repo review consumes Actions minutes plus AI Credits (usage-based billing); public repos unchanged — [GitHub changelog, 2026-04-27](https://blog.github.com/changelog/2026-04-27-github-copilot-code-review-will-start-consuming-github-actions-minutes-on-june-1-2026/) [VENDOR]
- Legacy premium-request model: 13 premium requests per review; GitHub estimates ≈$0.25 (Lite) / $1.50 (Balanced) / $10 (Max) per review, range $0.05–$25 — [GitHub docs: Copilot requests](https://docs.github.com/en/copilot/reference/copilot-billing/request-based-billing-legacy/copilot-requests); [GitHub: moving to usage-based billing](https://github.blog/changelog/2026/04/27/github-copilot-is-moving-to-usage-based-billing/) [VENDOR; figures are planning estimates as summarised by search]

**Anthropic Claude Code Review (PR-time, GitHub App; Team/Enterprise)**
- Launched 2026-03-09 (research preview; page now says GA). Multi-agent: agents hunt bugs in parallel, verify each to filter false positives, rank by severity; ~20 min average; does not approve PRs; billed on tokens, **$15–25 per review on average**; org spend caps and an analytics dashboard — [Claude blog: Code Review](https://claude.com/blog/code-review) [VENDOR]
- Critics/press flagged the cost for small teams — [TechCrunch, 2026-03-09](https://techcrunch.com/2026/03/09/anthropic-launches-code-review-tool-to-check-flood-of-AI-generated-code/); [TechRadar](https://techradar.com/pro/anthropic-launches-a-new-code-review-tool-to-check-ai-generated-content-but-it-might-cost-you-more-than-youd-hope)

**Greptile (PR-time; full-codebase graph index)**
- Pro was $30/seat/mo incl. 50 reviews then $1/review; sources indicate a later move to $1/credit with no seat fee; Starter free (50 credits/mo, 1 dev) — [qodex.ai](https://qodex.ai/blog/greptile-alternatives); [Sentry engineer's dev.to test, May 2026](https://dev.to/_vjk/best-ai-code-reviewer-in-2026-we-ran-4-in-parallel-for-3-weeks-146-prs-679-findings-1c0f) [3P; conflicting]
- Raised $25M (Sept 2025), ~$29.1M total — [Sacra](https://sacra.com/c/greptile) [3P]

**Qodo (Merge/PR review, IDE, CLI; "governance" platform)**
- v2.4 (2026-06-23): Cross-Repo Code Review (flags breaking changes in consumer repos on the PR), Custom Rules Miner (mines rules from past review comments, each rule linked to its source comment; auto-live or suggested mode), Skill Review Standards (skills + bundled rules governed as managed entities) — [GlobeNewswire, 2026-06-23](https://www.globenewswire.com/news-release/2026/06/23/3316032/0/en/Qodo-Launches-Governance-Infrastructure-for-the-AI-Coding-Era.html); [Qodo blog: rule system](https://www.qodo.ai/blog/introducing-qodo-rule-system/); [Help Net Security, 2026-06-24](https://www.helpnetsecurity.com/2026/06/24/qodo-ai-generated-code-governance/) [VENDOR + press]
- Credit pricing: Pro Team ≈$30/mo for 2,500 pooled credits (vendor estimate ~18 reviews), $0.012/extra credit, up to 30 users, credits expire monthly — summarised from [Macroscope/aggregators](https://macroscope.com/content/best-greptile-alternatives-ai-code-review) [3P; the "~18 reviews" figure looks implausibly low — verify on qodo.ai]

**Augment Code Review (PR-time; context engine indexes whole repo)**
- Launched 2025-12-11; vendor benchmark (50 PRs, "golden comments"): Augment 65% precision / 55% recall / F 59%, vs Codex 41, Bugbot 49, Greptile 45, CodeRabbit 39, Claude Code 31, Copilot 25 — [Augment blog](https://www.augmentcode.com/blog/we-benchmarked-7-ai-code-review-tools-on-real-world-prs-here-are-the-results) [VENDOR]
- No clear public price for Code Review; credit-based since Oct 2025 — [dev.to write-up](https://dev.to/pickuma/augment-code-review-the-ai-pair-programmer-that-indexes-your-entire-codebase-3j3c) [3P]

**Amazon Kiro reviewer (agent-time pre-PR + GitHub Action)**
- Preview launched 2026-12-01 in Kiro IDE 1.6.8 and Kiro CLI: "ask Kiro to review your changes before you open a pull request"; `kiro-reviewer-action` for PRs (skips forks and drafts) — [Kiro changelog](https://kiro.dev/changelog/ide/introducing-kiro-reviewer-preview/); [Kiro CLI changelog](https://kiro.dev/changelog/cli/introducing-kiro-reviewer-preview-cli/) [VENDOR]
- Preview caps reportedly 50 files / 8,000 changed lines per review — [techjacksolutions](https://techjacksolutions.com/ai-tools/aws/kiro-reviewer-in-kiro-cli/) [3P]

**Sonar (SonarQube Cloud/Server, SonarQube for IDE, SonarQube MCP Server; 30+ languages, deterministic rules)**
- SonarQube MCP Server is free and open source; pricing page lists slash commands and quality gates for Claude Code, Gemini, Kiro; **AI Code Assurance** (quality gate for AI-generated code) on Team and Enterprise with MCP support for Claude Code, Codex, Cursor, Copilot agents — [Sonar pricing](https://www.sonarsource.com/plans-and-pricing/sonarqube-cloud/) [VENDOR]
- Team price conflicts across Sonar's own pages ($32 vs $34/mo; €30 minimum up to 100k LOC); priced by lines of code; free tier — [Sonar pricing](https://www.sonarsource.com/pricing); [Sonar JP](https://www.sonarsource.com/jp/plans-and-pricing/) [VENDOR, internally inconsistent]

**Codacy Guardrails (agent-time, in IDE via extension + MCP)**
- 2026-10-26: scans AI-generated code "as it's being generated" and auto-fixes security/quality issues in VS Code Agent Mode, Cursor, Windsurf; uses open-source analyzers that follow local lint config; **free** on Developer plan for local use; Team/Business add central rule config and Git integration; no effectiveness data published — [Codacy blog, 2026-10-26](https://blog.codacy.com/codacy-guardrails-free-real-time-enforcement-of-security-and-quality-standards) [VENDOR]
- Team tier ≈$18–21/user/mo — [xpay.sh tracker, 2026-05-09](https://www.xpay.sh/saas-pricing/codacy/) [3P]

**Snyk (Snyk Code / MCP "Secure at Inception", Evo Agent Guard)**
- Secure at Inception (2025-08-04): Snyk MCP server lets agents call Snyk scanners; free during Early Access — [Snyk news](https://snyk.io/de/news/snyk-unveils-secure-at-inception/) [VENDOR]
- Evo Agent Guard (private beta, 2025-12-22): runs via **Cursor Hooks** as a runtime sidecar; blocks malicious shell commands, network calls and MCP tool calls; scans prompts/outputs for PII/secrets/exfiltration; no pricing, no metrics — [Snyk blog](https://snyk.io/blog/evo-agent-guard-cursor-integration/) [VENDOR]. This is the closest commercial analogue to our destructive-command hooks, but it is security-focused, not quality-focused.

### Inferences
- The 2026 shift to per-review pricing makes reviewer cost scale with **PR volume**, which AI agents inflate; prevention at agent-time (fewer bad PRs/pushes) now has a direct dollar value.
- "Agent-time" is no longer an empty niche: Codacy, Sonar MCP, Snyk MCP, Kiro reviewer and CodeRabbit CLI/Verify all push checks into the agent loop — but they are **scanners/reviewers of code**, not rules on **agent behaviour**.

### Gaps
- Sourcery, Ellipsis, Factory (Droids review), Macroscope, Cubic, Kody (Kodus), Sentry Seer were not profiled in depth (Seer, Cubic, Kody, Macroscope appear only via benchmarks below). Amazon Q Developer's review status in late 2026: no result found.
- CodeRabbit Carrot pricing is single-sourced; whether "per review" means per PR or per push/incremental review is unknown.
- Language coverage lists were not verified per product; LLM reviewers are effectively language-agnostic, Sonar/Codacy depend on their analyzer coverage.

## Q2. What effectiveness data exists, and how much is independent?

### Takeaway
Almost every headline number is vendor-run and each vendor wins its own benchmark. The independent data that exists says reviewers catch roughly half of real issues (recall ~50–60%), carry ~20–27% false positives in one independent replay, and that PRs left only to review agents merge far less often than human-reviewed ones.

### Cited Findings
- **[INDEP, academic, MSR 2026]** 13 code-review agents on GitHub PRs (AIDev dataset, 3,109 PRs analysed): CRA-only PRs merged 45.20% vs 68.37% for human-only (−23.17 pp) with higher abandonment; 60.2% of closed CRA-only PRs had 0–30% signal; 12 of 13 agents averaged <60% signal; conclusion: augment, don't replace humans — [Chowdhury et al., arXiv 2604.03196, 2026-04-03](https://arxiv.org/abs/2604.03196)
- **[INDEP-ish, AIMultiple]** 309 PRs replayed (React, Qdrant, LangChain, Supabase, Ollama, Diffusers, Prometheus + 20 MCP-server PRs), GPT-5 as judge plus 10-developer check: avg score CodeRabbit 80.3, Greptile 69.5, Copilot 69.1, Bugbot 62.3; false-positive rate CodeRabbit 19.9%, Copilot 24.1%, Greptile 24.8%, Bugbot 26.9%; critical bugs caught 64.8 / 57.5 / 52.6 / 48.7%; authors say **false negatives** were the bigger problem; Nov-2025 tool versions; 2 of 10 evaluators are AIMultiple staff — [AIMultiple, updated 2026-09-22](https://aimultiple.com/ai-code-review-tools)
- **[INDEP-ish, open benchmark] Martian Code Review Bench** (launched Feb 2026; open data, judge prompts, pipeline; online mode measures whether developers later changed code matching the suggestion). Snapshot reported by Greptile for 2026-12-01: Greptile F1 65.1 (P 84.3 / R 53.0), Cubic 63.6, Kody 62.3, CodeRabbit 60.8, Claude 60.3; Macroscope precision 85.1 — [Greptile, 2026-12-01](https://www.greptile.com/content-library/greptile-martian-code-review-benchmark) [VENDOR reporting an independent board]. Earlier, CodeRabbit claimed #1 with F1 51.2% — [CodeRabbit blog](https://www.coderabbit.ai/blog/coderabbit-tops-martian-code-review-benchmark) [VENDOR]; The New Stack reported Cubic 64.9 first and Copilot 4th at 60.9 (undated snapshot) — [The New Stack](https://thenewstack.io/github-reviewbench-code-review/). **Rankings change month to month; leadership claims conflict.**
- **[3P, disclosed conflict]** Sentry engineer ran CodeRabbit, Seer, Greptile, Bugbot in parallel for ~3.5 weeks on one team (146 PRs, 679 findings): FP rate CodeRabbit 2.3% (but noisiest, ~1.8 findings/review event, 5–6 review cycles/PR), Greptile 0% (0/118), Bugbot 4.8%, Seer 0% critical/15% high; N=1 codebase — [dev.to, May 2026](https://dev.to/_vjk/best-ai-code-reviewer-in-2026-we-ran-4-in-parallel-for-3-weeks-146-prs-679-findings-1c0f)
- **[VENDOR]** Greptile's July-2025 50-PR test: Greptile 82% catch, Bugbot 58%, Copilot 54%, CodeRabbit 44%, Graphite 6% — summarised in [Macroscope](https://macroscope.com/content/greptile-vs-coderabbit-2026); Macroscope's own 118-bug benchmark: Macroscope 48.3%, CodeRabbit 45.8%, Bugbot 42.4%, Greptile 23.6% (on 72-bug subset); comments/PR: CodeRabbit 10.84, Macroscope 2.55, Bugbot 0.91 — [Macroscope](https://macroscope.com/content/ai-code-review-benchmark-best-models) [competitor]
- **[VENDOR]** Bugbot: resolution rate (bugs fixed by merge) 52% → >70% → ~80%; "high effort" finds 35% more bugs at the same 80% resolution rate; no methodology published — [Cursor, 2026-05-11](https://cursor.com/blog/may-2026-bugbot-changes); [Cursor: Bugbot learning](https://cursor.com/blog/bugbot-learning)
- **[VENDOR]** Anthropic internal: PRs with substantive comments 16% → 54%; PRs >1,000 lines get findings 84% of the time (avg 7.5 issues), <50 lines 31% (avg 0.5); <1% of findings marked incorrect — [Claude blog](https://claude.com/blog/code-review)
- **[competitor-reported]** OpenSSF CVE benchmark per DeepSource: Bugbot 80.45%, Devin 78.08%, Codex 77.70%, Greptile 68.61%, Claude Code 62.40%, CodeRabbit 36% — [DeepSource](https://deepsource.com/resources/ai-code-review-tools)
- Practitioner criticism: false positives called the #1 complaint across the category; dismissing noise erodes attention to the next comment — [dev.to "Alert fatigue comes for code review"](https://dev.to/pyor/alert-fatigue-comes-for-code-review-16kj); a developer reports ~1 hour/day dismissing bot comments — [dev.to 30-day account](https://dev.to/hopkins_jesse_cdb68cfa22c/i-let-ai-handle-my-pr-reviews-for-30-days-the-data-was-ugly-1odd) [3P, anecdotal]

### Inferences
- Even the best reviewers miss ~40–50% of later-fixed issues (Martian recall ~53–59%); PR-time review alone cannot be the safety net for AI-written code. That supports layering: agent-time prevention + deterministic CI + PR review + human.
- Benchmarks measure "comments that match later fixes", not the failure modes our plugin targets (test bending, scope creep, fake data, wrong package manager, lost context). There is **no benchmark** for those behaviours — a gap we could fill.
- The ~10× spread in comments/PR (0.9 vs 10.8) means "noise budget" is a product choice; our scan_diff CI should stay low-noise (few, high-confidence findings).

### Gaps
- No independent evaluation of agent-time guardrails (Codacy, Sonar MCP, Snyk, Kiro reviewer) was found.
- No independent data on Qodo or Augment beyond vendor/Martian.
- Martian's own leaderboard page was not fetched directly; numbers are as relayed by vendors/press.

## Q3. Which of our problem areas does each product cover? (comparison matrix)

### Takeaway
Commercial reviewers strongly cover **bug detection in the diff**, increasingly **clean code / conventions** (learned rules) and some **cross-file/shared-code impact**; a few now **run tests** (CodeRabbit Verify). Almost none address **scope discipline, test-integrity (bending tests), fake data/silent fallbacks as policy, destructive commands, environment/version detection, decision biases, or handoff/memory** — the core of our plugin.

### Cited Findings
- Learned/mined rules from past review comments: Bugbot "learned rules" — [Cursor: Bugbot learning](https://cursor.com/blog/bugbot-learning); Qodo Rules Miner — [Qodo blog](https://www.qodo.ai/blog/introducing-qodo-rule-system/) [VENDOR]
- Cross-repo / breaking-change impact: Qodo Cross-Repo Review — [The New Stack](https://thenewstack.io/qodo-cross-repo-code-review/) [press]
- Runs tests on the change: CodeRabbit Verify — [CodeRabbit docs](https://docs.coderabbit.ai/verify/pull-requests) [VENDOR]
- Blocks risky agent actions: Snyk Evo Agent Guard via Cursor Hooks — [Snyk blog](https://snyk.io/blog/evo-agent-guard-cursor-integration/) [VENDOR, private beta]
- Deterministic quality gate for AI code: Sonar AI Code Assurance — [Sonar pricing](https://www.sonarsource.com/plans-and-pricing/sonarqube-cloud/) [VENDOR]

Matrix (● strong/explicit feature, ◐ partial/indirect, ○ not addressed; based on the cited product pages above — absence means "not found", not "proven absent"):

| Problem area | Ours (free, agent-time) | CodeRabbit (+Verify) | Bugbot | Copilot review | Claude Code Review | Greptile | Qodo | Augment | Sonar (+MCP) | Codacy Guardrails | Snyk (MCP/Evo) | Kiro reviewer |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Where it runs | in agent, pre-commit + CI script | PR, CLI, MCP | PR | PR + IDE | PR | PR | PR, IDE, CLI | PR | IDE, CI, MCP | IDE/agent (MCP) | agent (MCP, hooks), CI | IDE/CLI pre-PR, PR |
| Verification ("done" needs evidence) | ● rule + Stop gate | ◐ Verify runs tests | ○ | ○ | ◐ verifies own findings | ○ | ○ | ○ | ○ | ○ | ○ | ◐ |
| Test thoroughness / integrity (no test bending) | ● | ◐ generates tests | ◐ flags in diff | ◐ | ◐ | ◐ | ◐ (Qodo Cover legacy) | ◐ | ○ | ○ | ○ | ◐ |
| Fake data / silent fallbacks | ● | ◐ (if spotted as bug) | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ (rules like empty catch) | ◐ | ○ | ◐ |
| Scope creep / unasked edits | ● | ◐ PR summary | ○ | ○ | ○ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ |
| Destructive commands | ● hook blocks | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ● Evo (security) | ○ |
| Environment / versions / package manager | ● SessionStart detection | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ◐ dependency scan | ○ |
| Decision biases (popularity, provider swap) | ● | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| Performance (N+1, quadratic) | ● rule + optimize action | ● | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ◐ | ○ | ◐ |
| Shared-code override / cross-file impact | ● rule | ◐ | ◐ | ◐ agentic context | ● multi-agent | ● repo graph | ● cross-repo | ● context engine | ○ | ○ | ○ | ◐ |
| Clean code / conventions | ◐ "match surrounding code" | ● | ● learned rules | ◐ | ◐ | ● | ● mined rules | ◐ | ● | ● | ○ | ◐ |
| Security | ◐ (slopsquatting, secrets rules) | ◐ | ● (CVE bench) | ◐ (+CodeQL separately) | ◐ | ◐ | ◐ | ◐ | ● | ● | ● | ◐ |
| Handoff / memory across sessions | ● handoff notes + PreCompact | ○ | ○ | ○ | ○ | ○ | ◐ governed rules/skills | ◐ indexed context | ○ | ○ | ○ | ○ |
| Multi-tool (Claude, Codex, Copilot, Cursor, Gemini…) | ● AGENTS.md etc. | ● (any Git host) | ◐ GitHub; Cursor-tied | ◐ GitHub only | ◐ GitHub, Claude plans | ● | ● | ◐ | ● | ◐ VS Code/Cursor/Windsurf | ◐ (Evo: Cursor only) | ◐ Kiro |
| Published effectiveness data | ○ none external | ◐ vendor + indep | ◐ vendor | ◐ indep (AIMultiple) | ◐ vendor | ◐ vendor + Martian | ◐ vendor | ◐ vendor | ○ | ○ | ○ | ○ |
| Price (late 2026) | free | ≈$1–3/review (Carrots) or $24–72/seat | ≈$1–1.5/run | AI credits ≈$0.25–10/review + Actions min | ≈$15–25/review | ≈$1/review (credit) | credit-based | credit-based, unclear | free tier; Team ≈$32–34/mo+ | free locally; Team ≈$18–21/user | MCP free (EA); Evo unpriced | preview |

### Inferences
- Our unique ground: behavioural rules (scope, verification evidence, test-integrity, env/version detection, bias counters, handoff). Overlap/competition: performance, clean code, shared-code impact, and security — where PR reviewers with full-repo context are stronger than a prompt rule.
- Our plugin has **zero published effectiveness data**; every competitor has at least a vendor number. That is the biggest credibility gap for a team lead.

### Gaps
- Matrix cells for ◐ are inferred from product category, not from feature tests; e.g., whether any reviewer explicitly flags "test assertion weakened to pass" was not verified.

## Q4. Positioning: where our free in-agent plugin complements vs competes, and features worth adopting

### Takeaway
Position as **agent-time prevention of behaviour failures** ("stop the agent from producing the bad PR") that sits upstream of, and is cheaper than, **PR-time detection** ("find bugs in the PR that already exists"). With per-review pricing, every avoided bad push/PR is a direct saving; but our plugin should not claim to replace a reviewer, since independent recall for reviewers is only ~50–60% and ours is unmeasured.

### Cited Findings
- PR-time reviewers are now metered per review/run ($1–$25), so agent-generated PR volume drives cost — [Cursor](https://cursor.com/blog/may-2026-bugbot-changes); [Claude blog](https://claude.com/blog/code-review); [GitHub changelog](https://blog.github.com/changelog/2026-04-27-github-copilot-code-review-will-start-consuming-github-actions-minutes-on-june-1-2026/)
- Vendors themselves are moving upstream into the agent loop: Kiro "review before you open a PR" — [Kiro](https://kiro.dev/changelog/ide/introducing-kiro-reviewer-preview/); CodeRabbit `coderabbit verify` on local checkout + MCP tool — [CodeRabbit docs](https://docs.coderabbit.ai/verify/pull-requests); Codacy scans "as it's being generated" — [Codacy](https://blog.codacy.com/codacy-guardrails-free-real-time-enforcement-of-security-and-quality-standards); Sonar MCP + slash commands for Claude Code — [Sonar](https://www.sonarsource.com/plans-and-pricing/sonarqube-cloud/)
- Review-agent-only PRs merge 23 pp less than human-reviewed ones — [arXiv 2604.03196](https://arxiv.org/abs/2604.03196)

### Features worth adopting (from competitors)
1. **Severity ranking + self-verification of findings before reporting** (Claude Code Review verifies each finding to cut FPs) → apply to our `review` action and `scan_diff.py`: report only verified, ranked findings; cap count.
2. **Learned/mined rules with provenance** (Bugbot learned rules; Qodo mined rules linked to the source comment, "suggested" mode before live) → a `setup` sub-step that turns recurring review comments/handoff notes into proposed project rules, each citing its origin, kept out of the always-on core until approved.
3. **Effort levels** (Bugbot, Copilot Lite/Balanced/Max) → explicit low/standard/deep modes for `verify`/`review` to match effort to task size (already a core rule; make it a parameter).
4. **Run behaviour tests in a sandbox** (CodeRabbit Verify) → our `verify` action could generate "journey" scenarios for the changed behaviour and require one real run; we already demand "one real run", formalise output.
5. **Cross-repo / consumer impact** (Qodo) → extend the shared-component rule with a "find all callers, including other packages in the monorepo" checklist.
6. **Analytics/metrics** (Anthropic dashboard: acceptance rate, cost) → publish our own eval: with/without plugin on a fixed task set measuring test-bending, scope creep, unverified "done" claims, destructive-command attempts. Also a simple local log of Stop-gate/hook blocks.
7. **MCP/tool interop** → document how to pair the plugin with a free scanner MCP (Sonar MCP, Codacy Guardrails, Snyk MCP) instead of re-implementing static analysis.
8. **Low-noise discipline** (Bugbot 0.91 comments/PR vs CodeRabbit 10.84; alert fatigue) → keep scan_diff findings few and high-confidence.

### Pricing context for a team lead (illustrative arithmetic, assumptions labelled)
Assume 10 developers, 200 PRs/month, one review per PR (real cost is higher if each push re-triggers review):
- Bugbot: 200 × $1.00–1.50 ≈ **$200–300/mo** — [Cursor](https://cursor.com/blog/may-2026-bugbot-changes)
- Copilot code review (Balanced estimate): 200 × ≈$1.50 ≈ **$300/mo** + Actions minutes on private repos — [GitHub docs](https://docs.github.com/en/copilot/reference/copilot-billing/request-based-billing-legacy/copilot-requests)
- CodeRabbit Carrots: Essentials 200 × $1 ≈ **$200/mo**, Advanced 200 × $3 ≈ **$600/mo** (if per-PR; unverified) — [PricingSaaS](https://pricingsaas.com/news/article/coderabbit-replaced-seat-pricing-with-carrot-credits); old seat model 10 × $24–48 = $240–480/mo
- Greptile at $1/credit ≈ **$200/mo** (if 1 credit per review) — [qodex.ai](https://qodex.ai/blog/greptile-alternatives)
- Claude Code Review: 200 × $15–25 ≈ **$3,000–5,000/mo** — [Claude blog](https://claude.com/blog/code-review)
- Agent-time scanners: Sonar MCP free/open source; Codacy Guardrails free locally — [Sonar](https://www.sonarsource.com/plans-and-pricing/sonarqube-cloud/); [Codacy](https://blog.codacy.com/codacy-guardrails-free-real-time-enforcement-of-security-and-quality-standards)
- Ours: $0 licence; cost ≈450 tokens/session for the core (per our README) plus CI time.

### Inferences
- Recommended stack for a cost-conscious team: our plugin (behaviour, free) + one free deterministic scanner via MCP/CI (Sonar or Codacy) + one low-noise PR reviewer at $1–3/review on important repos; reserve $15–25 deep reviews (Claude Code Review, Bugbot high effort) for large/risky PRs, where Anthropic's own data shows findings concentrate (84% of >1,000-line PRs vs 31% of <50-line PRs).
- Buy a reviewer if: PR volume is high, the team lacks senior reviewers, or security/compliance needs an audit trail. Our plugin alone is enough only for small teams with strong human review — and that claim is unproven until we publish an eval.

### Gaps
- Real per-team cost depends on re-review per push, PR size, and effort level — none of the vendors publishes typical runs-per-PR.

## Q5. Roast & iterate log (two rounds)

### Takeaway
Two self-critiques changed the notes: round 1 forced vendor/independent labelling and conflict reporting on benchmarks and prices; round 2 removed the self-serving claim that "agent-time is our unique niche" and replaced it with "behaviour rules are our niche; we lack evidence".

### Cited Findings
- Benchmarks contradict each other by vendor (Greptile 82% in its own test vs 23.6% in Macroscope's) — [Macroscope](https://macroscope.com/content/greptile-vs-coderabbit-2026); [Macroscope benchmark](https://macroscope.com/content/ai-code-review-benchmark-best-models)
- Agent-time competitors exist (Kiro reviewer, Codacy Guardrails, Sonar MCP, CodeRabbit CLI Verify) — sources in Q1.

### Inferences
**Roast 1 (draft v1 → v2).** "The draft reads like a leaderboard copied from vendor blogs. 'CodeRabbit tops Martian', 'Greptile 82%', 'Bugbot 80%' are all marketing; pricing came from aggregators and one source (PricingSaaS) for a change made 12 days ago. Graphite/Diamond status was asserted from a competitor's blog." → Fixes: every claim labelled [VENDOR]/[INDEP]/[3P]; added the MSR 2026 paper, AIMultiple replay (with its staff-evaluator conflict) and the Sentry-disclosed N=1 study as the independent spine; stated Martian rankings shift by snapshot and that leadership claims conflict; flagged CodeRabbit Carrot pricing as single-sourced, Sonar price as internally inconsistent, Qodo "~18 reviews" as implausible, Graphite/Diamond as unverified.

**Roast 2 (v2 → v3).** "The positioning is self-serving. You say 'agent-time prevention' is our niche, but Kiro, Codacy, Sonar MCP, Snyk and CodeRabbit CLI already run in the agent loop, several for free. And you rate our plugin ● on nine rows while it has no external evidence at all; competitors at least publish numbers. The matrix compares a prompt rule to a product feature as if equal." → Fixes: niche narrowed to **behaviour rules** (scope, verification evidence, test integrity, env detection, bias counters, handoff) that scanners don't cover; added a "Published effectiveness data" row where we score ○; noted matrix ◐ cells are inferred; added "do not claim to replace a reviewer"; turned the evidence gap into adoption item #6 (publish an eval); recommended pairing with free scanner MCPs instead of competing on static analysis.

### Gaps
- A third roast would likely target the illustrative cost model (assumes one review per PR); no vendor data was found to refine it.
- Sourcery, Ellipsis, Factory, Amazon Q Developer remain unresearched due to the tool-call budget.
