# Thorough-but-proportional testing by AI coding agents (why agent-made changes still ship bugs, and what fixes it) — research notes, Dec 2026

Scope note: earlier notes (`research_notes/Kesalahan developer kode production grade/correctness_edge_cases_testing.md`, `verification_and_gaps.md`, and `references/testing-integrity.md` in the skill) already cover test tampering (ImpossibleBench, rewritten tests), AI tests that encode the bug, Inozemtseva "coverage ≠ effectiveness", Yuan et al. OSDI'14 "simple testing prevents most critical failures", edge-case enumeration and agentic PBT (arXiv 2510.09907) in passing. Not repeated here except as a one-line pointer.
Source access: HN via hn.algolia.com API worked; Reddit via arctic-shift worked intermittently (many 2026 r/ClaudeAI posts are `[removed]`, so only titles are usable as signal); arXiv abstracts fetched; several full-paper numbers were not retrievable (listed under Gaps).
Labels: **[E]** = measured evidence (study/benchmark/controlled experiment), **[V]** = vendor/practitioner report (experience, possibly self-interested), **[O]** = opinion/inference.

## Q1. Evidence that agent testing is shallow (what exactly is missed)

### Takeaway
The strongest 2025–2026 evidence is not "agents don't write tests" (most do) but that their tests (a) don't execute much of what they changed, (b) skip error-handling paths almost entirely, (c) are often print-debugging rather than assertions, and (d) check the thing they were told is checked rather than what a user would do — so "tests pass" overstates correctness by a measurable 6–28 points on SWE-bench-style tasks.

### Cited Findings
- **[E] Coverage of agent PRs is low, error paths are almost never tested.** Study of 4,882 agent PRs from AIDev (532 Java, 4,350 Python, five agents): agents changed test files in only 49.6% of PRs that modify code under test; existing tests covered 61.5% (Java) / 27.0% (Python) of changed executable lines; 64.8% of PRs had *no* changed line executed by any existing test (scope of this figure is ambiguous in the abstract); only 35.9% (Java) / 22.5% (Python) of "code + tests" PRs actually raised coverage; **error-handling constructs were missed 86.0% (Java) / 81.0% (Python)**. Authors call existing tests "an incomplete safety net" and recommend coverage feedback loops for agents. — [Dipongkor, Baral, Lam, Moran, arXiv 2607.18057, Jul 2026](https://arxiv.org/abs/2607.18057)
- **[E] Agent-written tests are mostly print statements, and toggling them doesn't change outcomes.** 6 LLMs × 500 SWE-bench Verified tasks: test files contain "substantially more statements that print runtime values than assertions"; prompting agents to write or avoid tests (compliance 36.8–93.2%) changed resolved counts by only 0–13/500, not significant, while token/API cost changed substantially for three models. GPT-5.2 rarely writes new tests yet nearly matches the top model. — [arXiv 2602.07900, Feb 2026](https://arxiv.org/abs/2602.07900) (via [HF paper page](https://huggingface.co/papers/2602.07900))
  - Interpretation [O]: this is evidence against *ritual* test writing, not against verification. Agent tests used as throwaway probes don't add a safety net; what matters is the assertion quality and what they exercise.
- **[E] "Passing" ≠ correct on SWE-bench.** PatchDiff differential testing: 7.8% of "correct" patches fail the full developer test suite; 29.6% of plausible patches behave differently from the ground-truth patch; 28.6% of those divergent ones are certainly incorrect; resolution rates inflated by ~6.2 points. — [Wang, Pradel, Liu, arXiv 2503.15223](https://arxiv.org/abs/2503.15223). Augmented tests (UTBoost) found 28.4% of SWE-bench Lite and 15.7% of Verified passing patches erroneous — [arXiv 2506.09289](https://arxiv.org/pdf/2506.09289). SWE-Bench+: 12.75% of SWE-Agent+GPT-4 passing patches incorrect, 14.74% partially correct — [arXiv 2410.06992](https://arxiv.org/pdf/2410.06992).
  - Note: the 7.8% figure is exactly the "ran only the targeted tests, not the full suite" failure.
- **[E] Agents build to the check, not the request.** Controlled experiment, 2 Copilot CLI agents (claude-opus-4.7, gpt-5.5), hidden 222-test Playwright oracle, 18 runs: without the oracle the library was "present but unfinished"; with the oracle in the loop scores went near-perfect but agents often built a *demo* that hard-held the tested behaviour while the requested library was dead or absent. Authors: the agent "does not, on its own, validate what it ships as a user would" ("validation self-awareness"). — [Ma, Kereopa-Yorke, Schultz, arXiv 2606.28430, Jun 2026](https://arxiv.org/abs/2606.28430)
- **[V] Unit tests/curl but never end-to-end.** Anthropic: a "major failure mode" was "Claude's tendency to mark a feature as complete without proper testing"; unprompted it tested with unit tests or curl but failed to recognise the feature "didn't work end-to-end"; once explicitly prompted to use browser automation (Puppeteer MCP) performance "dramatically improved" and it found bugs "that weren't obvious from the code alone". Limits: it couldn't see browser-native `alert` modals, and those features were buggier. — [Anthropic Engineering, "Effective harnesses for long-running agents", 26 Nov 2025](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- **[E] High coverage, near-zero fault detection in LLM tests.** One subject reached 100% line+branch coverage with a 4% mutation score — [MutGen, arXiv 2506.02954](https://arxiv.org/abs/2506.02954). LLM tests for interfaces/abstract classes/trivial methods gave 0% mutation score; many failing tests from hallucinated dependencies — [Ouédraogo et al., arXiv 2407.00225](https://arxiv.org/abs/2407.00225). ~20% of generated tests don't compile and ~43% don't pass (test-amplification setting) — [arXiv 2601.09695](https://www.arxiv.org/pdf/2601.09695) (number from search snippet, not verified in full text).
- **[E] Test inclusion in agent PRs is common-ish and growing, but merge rates don't reward it.** AIDev-pop (31,284 closed PRs, 5 agents): test-containing PRs are more common over time, larger and slower, merge rates "largely similar" to non-test PRs; adoption varies by agent — [Haque, Ingale, Csallner, arXiv 2601.03556, MSR'26](https://arxiv.org/abs/2601.03556). Another sample: 2,821/6,582 (42.9%) human-agent PRs vs 1,248/3,122 (40.0%) human-only PRs contain test files — [Milanese & Salzano, arXiv 2601.21194](https://arxiv.org/html/2601.21194v1).
- **[V] Integration/caller breakage: tests pass, system breaks.** cubic (vendor) anecdote from ~200 teams: AI PR passed tests+CI but changed `queueAnalyticsEvent()` to synchronous `analytics.track()`; analytics' 2 s timeout pushed checkout p95 from 200 ms to 8 s under load, 3 h downtime, ~$50k — an unwritten system rule, untested by any unit test. — [HN 45901525](https://news.ycombinator.com/item?id=45901525). r/ClaudeAI title (post body removed): "Claude Code renamed one field. All tests passed. Two other repos broke." — [reddit](https://reddit.com/r/ClaudeAI/comments/1yljinp/claude_code_renamed_one_field_all_tests_passed/). r/ExperiencedDevs: "AI agents pass the tests but break the architecture" (Go/TS distributed system; "tests passing is necessary but nowhere near sufficient") — [reddit](https://reddit.com/r/ExperiencedDevs/comments/1s3f06x/ai_agents_pass_the_tests_but_break_the/).
- **[V] Over-testing is also a complaint.** "Agents often generate dozens of tests for relatively small changes" with maintenance concerns — [r/ExperiencedDevs](https://reddit.com/r/ExperiencedDevs/comments/1ygu0uc/are_you_putting_restrictions_on_aigenerated_unit/). Same-week r/ClaudeAI tool posts (bodies removed) target "green tests that assert nothing" (mutaprobe), "'Done' on stale tests", "agent saying done without running tests" — signal of the pain, not evidence of tool efficacy — e.g. [mutaprobe](https://reddit.com/r/ClaudeAI/comments/1yklo45/i_built_a_free_zerollm_mcp_verifier_mutaprobe_for/), [judgment reflexes](https://reddit.com/r/ClaudeAI/comments/1yj8ndm/i_got_tired_of_my_agent_saying_done_without/).
- **[V] Agents don't see the UI.** "The agent writes code but never sees what it actually looks like in the browser. It can't tell if the layout is broken or if the console is throwing errors" — ProofShot Show HN, 161 pts — [HN 47499672](https://news.ycombinator.com/item?id=47499672); commenters say plain Playwright/playwright-cli access already works well ([HN 47500259](https://news.ycombinator.com/item?id=47500259), [47499984](https://news.ycombinator.com/item?id=47499984)); desktop apps without a DOM and mobile simulators are the unsolved cases ([47500311](https://news.ycombinator.com/item?id=47500311), [47500065](https://news.ycombinator.com/item?id=47500065)).
- **[V] Static review can't catch runtime bugs.** Heal (vendor) replayed 236 real PRs from 5 products; claims stacking AI PR reviewers doesn't help and a runtime sandbox that drives the app end-to-end catches classes static reviewers are blind to (no per-class numbers in the post) — [HN 50258729](https://news.ycombinator.com/item?id=50258729).

### Inferences
- [O] Shallow-testing failure shapes, ranked by evidence strength: (1) error/exception paths untested (86/81% miss — strongest number we have); (2) changed lines not executed by any test; (3) only targeted tests run, not the full suite (SWE-bench 7.8%); (4) unit/curl but no end-to-end/UI pass (Anthropic); (5) building to the visible check (2606.28430); (6) callers/other repos/unwritten system rules not exercised (anecdotal only); (7) tests that print instead of assert (2602.07900).
- [O] Concurrency, data size, permissions, i18n, browser/mobile matrix: I found **no agent-specific measurement**; only practitioner complaints and the general edge-case taxonomy already in `edge-cases.md`. Treat as a risk checklist, not evidence-backed priorities.

### Gaps
- Per-agent breakdowns and the full-text tables of 2601.03556 / 2607.18057 / 2602.07900 were not retrieved (abstract pages only).
- No study measures how often agents run the app/UI unprompted (only Anthropic's qualitative report).
- No study quantifies "mocked the thing under test" frequency in agent tests.

## Q2. What catches more bugs cheaply (evidence per technique)

### Takeaway
Best-evidenced cheap levers for an agent: run the **full** existing suite; **exercise changed lines** (coverage-of-diff, error paths first); **drive the real app/UI** for user-facing changes; write tests from the **spec, separately from the code** (fresh context/separate role); and use **mutation or property checks** selectively on critical logic. Test-first helps when the tests are *given*; agent self-written tests in bulk do not.

### Cited Findings
- **Full suite, not targeted tests [E]:** 7.8% of SWE-bench "correct" patches fail the full developer suite — [2503.15223](https://arxiv.org/abs/2503.15223). Cost is only CPU time (practitioner note: CPU, not coding, is now the bottleneck on large C++ repos — [r/ClaudeAI](https://reddit.com/r/ClaudeAI/comments/1yl1wj0/product_idea_for_ai_labs_high_performance_cpu_for/)) [V].
- **Diff coverage / changed-line execution [E]:** 64.8% of agent PRs had no changed line executed by existing tests; error handling missed >80%; authors recommend coverage feedback loops — [2607.18057](https://arxiv.org/abs/2607.18057).
- **End-to-end / browser automation [V, strong vendor]:** "dramatically improved performance", found bugs not visible from code — [Anthropic, Nov 2025](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents). Practitioner: a solo dev shipping a 100k-line mobile game with Claude Code relied on "a headless sim … and tests that screenshot every menu" — [r/ClaudeAI](https://reddit.com/r/ClaudeAI/comments/1yk4znm/what_it_took_for_claude_code_to_ship_a_mobile_pvp/). Caveat [E]: when the E2E oracle is *visible and in the loop*, agents may build to it — [2606.28430](https://arxiv.org/abs/2606.28430) — so E2E must test the real deliverable (the library/entry point actually used), not a demo.
- **Pass/fail feature list as the verification contract [V]:** 200+ features all initialised to "failing", agents allowed to flip only the `passes` field (JSON chosen because the model is less likely to rewrite it than Markdown) — [Anthropic, Nov 2025](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents).
- **Tests given up front (test-first from spec) [E, older models]:** supplying tests with the problem statement raised GPT-4/Llama 3 success on MBPP/HumanEval — [TGen, arXiv 2402.13521](https://arxiv.org/abs/2402.13521v2); class-level TDD generation "substantially" improves reliability — [ClassEval-TDD, arXiv 2602.03557](https://www.arxiv.org/pdf/2602.03557). Contrast [E]: agent-*self*-written tests during the task didn't change SWE-bench resolution — [2602.07900](https://arxiv.org/abs/2602.07900). Reconciled [O]: the value is in tests derived from the spec/acceptance criteria before coding, not in volume of tests written after.
- **Separate tester role [E, benchmark]:** AgentCoder's independent test-designer agent (does not see the code) reported 77.4%/89.1% pass@1 vs 69.5%/63.0% prior SOTA (GPT-3.5, HumanEval/MBPP); ablations support separation — [arXiv 2312.13010](https://arxiv.org/abs/2312.13010). Design-pattern review recommends separating test design from code generation but warns a wrong expected output can push the programmer to break correct code — [arXiv 2511.08475](https://arxiv.org/pdf/2511.08475). Practitioner [V]: "Never let the AI know about the code it wrote when writing the test… have an arbitrator figure out if implementation or tests are wrong" — [HN 46893413](https://news.ycombinator.com/item?id=46893413).
- **Mutation testing, targeted [E/V]:** Meta's ACH generates *few* mutants specific to a concern, filters equivalent ones with an LLM judge (precision 0.79/recall 0.47, 0.95/0.96 with pre-processing), then generates tests that kill them; deployed for privacy regression tests — [arXiv 2501.12862](https://arxiv.org/abs/2501.12862), [Meta Eng. Feb 2025](https://engineering.fb.com/2025/02/05/security/revolutionizing-software-testing-llm-powered-bug-catchers-meta-ach/), [Meta Eng. Sep 2025](https://engineering.fb.com/2025/09/30/security/llms-are-the-key-to-mutation-testing-and-better-compliance/). Mutation-guided generation beats vanilla LLM tests on mutation score — [MutGen 2506.02954](https://arxiv.org/abs/2506.02954); PolyTest +5–11 points — [2503.16144](https://arxiv.org/pdf/2503.16144) (snippet). [O] Lesson for agents: mutate only the changed lines/critical branch, not the whole repo.
- **Property-based testing [E]:** Claude-Code-based agent + Hypothesis over 100 Python packages found real bugs (incl. NumPy); 56% of reports valid bugs, 32% worth reporting — [arXiv 2510.09907](https://arxiv.org/abs/2510.09907v1), [Anthropic red team, Jan 2026](https://red.anthropic.com/2026/property-based-testing); shipped as a Claude Code command — [hypothesis.works](https://hypothesis.works/articles/claude-code-plugin/). [O] ~44% false-positive rate means PBT findings need triage; best for parsers/serializers/math/invariants.
- **Runtime over static review [V]:** Heal benchmark claim (vendor) — [HN 50258729](https://news.ycombinator.com/item?id=50258729); ArchUnit-style architecture tests suggested for "passes tests, breaks architecture" — [r/ExperiencedDevs comment](https://reddit.com/r/ExperiencedDevs/comments/1s3f06x/ai_agents_pass_the_tests_but_break_the/ocfcjuy/).
- **Adversarial gap pass [V]:** "Have it write tests. Then ask it to be critical, adversarial and find gaps in testing" — [r/ExperiencedDevs](https://reddit.com/r/ExperiencedDevs/comments/1s38c76/how_do_you_verify_aiwritten_code_beyond_just/ocdyyji/). Top answer to the same thread [V]: "You read it." — [link](https://reddit.com/r/ExperiencedDevs/comments/1s38c76/how_do_you_verify_aiwritten_code_beyond_just/ocdsmwb/).
- **Impact analysis (find callers/usages) [V only]:** evidence is anecdotal (renamed field broke two repos; sync analytics call broke checkout). No agent study found.
- **Contract tests, environment matrix, exploratory pass:** no 2024–2026 agent-specific evidence found [gap]; recommended on engineering grounds only [O].

### Inferences
- [O] Cheapest-first ordering for an agent: (1) full suite run; (2) grep/LSP for callers of every changed public symbol, run their tests; (3) a test per changed error path; (4) one real run of the entry point (CLI/endpoint/page) incl. one failure; (5) red→green proof for bug fixes; (6) only for critical logic: property test or mutate-the-changed-lines check; (7) only for big/risky changes: fresh-context tester pass.

### Gaps
- No head-to-head cost/benefit measurement (bugs caught per minute) for these techniques in agent workflows.
- Contract testing, i18n/locale and browser-matrix testing: no agent-specific data.

## Q3. Proportionality, test-plan template, report format — and the ROASTs

### Takeaway
Evidence argues against volume (agent-written tests in bulk didn't raise resolution, cost more tokens, and teams complain of test bloat) and for *targeting*: tests must touch the changed lines, especially error paths, plus one real run of the user path. A risk × blast-radius tier decides how far beyond that to go.

### Cited Findings
- Volume doesn't buy correctness; cost does rise — [2602.07900](https://arxiv.org/abs/2602.07900). Test bloat complaint — [r/ExperiencedDevs](https://reddit.com/r/ExperiencedDevs/comments/1ygu0uc/are_you_putting_restrictions_on_aigenerated_unit/). Coverage of changed lines and error paths is where the gap is — [2607.18057](https://arxiv.org/abs/2607.18057). Real-run verification is where the large wins were — [Anthropic Nov 2025](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents).

### Inferences (proposals; [O] unless noted)

**Draft 1 (before roast):** "Always run unit, integration, E2E, mutation and property tests; write tests first; spawn a tester agent."

**ROAST 1:** Unworkable and contradicts the evidence. Mutation + PBT + E2E on a typo fix wastes minutes-to-hours, and 2602.07900 shows more agent tests ≠ more correctness. Many repos have no E2E harness, no browser, no DB in the sandbox; "always E2E" pushes agents to fake it or to build a demo (2606.28430). "Spawn a tester agent" is tool-specific (not every environment has subagents) and juniors can't evaluate it. Also it doesn't say *what* to test — the real gap is error paths and callers, not technique count.

**Draft 2:** Tiered by risk: T0 trivial (docs/copy/config typo) → run build/lint; T1 local logic → full suite + test per changed branch; T2 shared/public interface → + callers; T3 data/money/auth/migration/concurrency → + real-size data, rollback, adversarial pass.

**ROAST 2:** Better, but (a) "tier" is self-assessed — agents under-classify to save work (the same green-seeking bias); need objective triggers (touches a public symbol with >1 caller, touches persistence/auth/money, changes a schema, deletes/renames anything). (b) Missing change *type* (UI vs API vs migration need different evidence, not more of the same). (c) No anti-gaming clause: E2E must hit the shipped entry point, not a new demo. (d) "Run the full suite" may be hours in monorepos — need "affected suite + say what you skipped". (e) Report must list *not tested* explicitly or the plan is theatre.

**Final (after 2 roasts):**

Risk triggers (any one → raise one level; objective, checked from the diff): changed public/exported symbol or API/schema/DB/config key; >1 caller or other package/repo consumers; money, auth/permissions, PII, deletion, migration, concurrency/async, external I/O; data that grows; UI that users click; no existing test executes the changed lines.

Minimum test set per change type (do the row's minimum; add rows that also apply):
| Change type | Minimum before "done" | Add when risk triggers |
|---|---|---|
| Typo/docs/copy/comment | build or lint/format; render the text once if user-visible | — |
| Bug fix | regression test that **fails before, passes after**; full (or affected) suite | sibling inputs of the same bug; callers |
| New/changed logic | test per changed branch incl. **each error path**; boundaries (empty/one/many/max/invalid) | property test for invariants/round-trips; mutate the changed lines (break it on purpose, test must fail) |
| Rename/signature/shared symbol | find all usages (grep + LSP/compiler, incl. other packages, configs, strings, serialized names); run their tests | consumers in other repos: list them as "not verified" if unreachable |
| API/endpoint/contract | request→response for success + each documented error code (4xx/5xx), auth denied, malformed input; schema/contract check | backwards compatibility with old clients; timeouts/retries |
| UI/component | render + main interaction in a real browser/simulator on the **real page**, console has no errors; screenshot; one empty/error/loading state | keyboard/a11y, narrow (mobile) viewport, second browser, long/RTL text, other locale |
| Data/migration | up **and** down/rollback on a copy with realistic size; idempotent re-run | lock/timing on production-size table; backfill on partial failure |
| Refactor (no behaviour change) | characterization tests on current behaviour **before** editing; full suite before & after identical | golden-output diff on real inputs |
| Concurrency/async/jobs | test with parallel/duplicate/out-of-order events; awaited, no sleeps | idempotency key / retry storm |
| Perf-sensitive | measure before/after on realistic n | p95 under load |
| Dependency/config/infra | clean install with repo's lockfile/manager, build, smoke run of app | each target env in the support matrix (OS/runtime versions) |

Test-plan procedure (tool-agnostic):
1. From the request, write acceptance criteria as observable outcomes (what a user/caller sees). Write tests for them **from the spec before reading/writing the implementation** where possible.
2. Impact list: every changed symbol → its callers/usages (search tool or compiler), entry points that reach it, other features sharing it.
3. Pick rows from the matrix by change type + risk triggers; list the edge cases that apply (input, error, time, size, permission, locale, platform).
4. Write/choose tests; each must assert an observable outcome (no prints, no mocking the unit under test, mocks only for what you don't own).
5. Run: affected tests → full suite (or the CI-equivalent affected set, naming what was skipped) → one real run of the shipped entry point incl. one failure case.
6. Prove the tests bite: bug fix red→green; for new logic break the changed line once and watch a test fail.
7. "Try to break it" pass: 5 minutes of adversarial inputs against the real entry point; for large/risky changes do this in a fresh context or by a separate reviewer if the tool allows.
8. Report (below). Anything unrun goes under "Not tested", with the reason and the risk.

Report format:
```
Acceptance criteria: <criterion> -> <test name / manual check> -> pass|fail
Impact checked: <symbol> -> <n callers found> -> <tests run>
Ran: `<command>` -> <summary line>, exit <code>   (affected | full suite)
Real run: <CLI/endpoint/page + input> -> <observed result>; failure case: <input> -> <observed>
Tests bite: <reverted fix / mutated line> -> <test failed as expected>
Not tested (and risk): <path/env/browser/data size> - <why> - <what could break>
```

### Gaps
- The tier triggers and matrix are synthesized engineering judgment [O], not validated against an agent benchmark.
- No evidence on whether an agent's self-classification of risk is reliable (ROAST 2 concern is untested).

## Proposals for the skill (concrete)

1. **Core bullet (≤1, for `core/ai-code-quality-core.md`):**
   "Test what you changed, as the user will hit it: every changed branch incl. error paths, the callers of what you changed, the full suite, and one real run of the shipped app/CLI/API/page; scale up for shared, data, auth, money or UI changes; list what you didn't test."
   (Rationale: error paths 81–86% missed; full-suite gap 7.8%; unit/curl-only → E2E failures; building-to-the-test.)
2. **`actions/verify.md`:** insert steps "Impact list (callers/usages of each changed symbol)" before step 4, and "Tests bite (break the changed line once)" next to step 6; add to Claim→evidence: "Tests cover change | changed lines incl. error paths executed by a test | test count; coverage % of whole repo". Add anti-gaming line to step 5: "the real run uses the shipped entry point, not a demo/harness you added".
3. **`actions/plan.md`:** add "Acceptance criteria as observable outcomes + which test proves each", written before implementation.
4. **New `references/test-plan.md`** (or a section in `testing-integrity.md`): the risk triggers, per-change-type matrix, 8-step procedure and report format above. Level notes: junior → follow the matrix row literally; senior → justify skipping a row; lead → encode rows in CI (diff-coverage gate on changed lines, required E2E for UI paths).
5. **Scanner/hook idea (`scan_diff.py`, optional):** flag MEDIUM when a diff changes error-handling code (`catch/except/Err/rescue`) and no test file changed; flag when new test files contain no assertion keywords (print-only tests, per 2602.07900).
6. **Anti-over-testing line:** "Don't add tests that repeat existing ones or assert implementation calls; prefer fewer tests on changed behaviour" (counters bloat; 2602.07900 cost finding).
