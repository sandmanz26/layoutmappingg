# Decision biases: signal -> counter-move -> paired check

Biased or suboptimal *choices* (not crashes) that coding agents make. Prompt rules move these only partly (provider bias barely moved with prompting; test-gaming dropped 92% -> 1% for one model but stayed 46% for another), so every counter-move is paired with a **check you can run or see**. Recent models err toward doing *too much* (over-engineering, over-exploration, over-verification) while older studies show *accepting too readily*: calibrate to context, both directions.

| # | Bias | Signal in your own work | Counter-move | Paired check |
|---|---|---|---|---|
| B1 | Popularity (language/library) | Reaching for numpy/pandas/lodash/moment/axios for a one-liner; new dep the repo doesn't use | Stdlib or an installed dep first; if new, compare 2 options on project criteria | Manifest diff: new deps listed and justified (`scan_diff` new-dependency) |
| B2 | Provider/vendor default | Swapping or defaulting to a SaaS/SDK (often the model maker's or Google/AWS) | Keep the provider the code uses; ask before switching | Diff has no provider/SDK change the user didn't ask for |
| B3 | Version / deprecated API | API you "know" but the repo doesn't use yet | Read the lockfile version and the installed source/types/changelog | Compile/typecheck at strict settings; deprecation warnings as errors |
| B4 | UI default convergence | Inter + indigo/violet gradient + generic hero/cards | Use the project's design tokens and components | Diff uses existing tokens/components, no new palette |
| B5 | Additive ("fix by adding") | Bug fix grows the diff: new flag, wrapper, try/catch, special case | Ask first: which line, branch, wrapper or duplicate should be deleted? | Net lines of the fix; does a deletion alone fix the repro? |
| B6 | Debugging anchoring | Same file edited 3+ times for one bug; "let me try another approach" | After 2 failed fixes: revert, re-read the error, write >= 2 hypotheses + a discriminating test | Count of fix attempts in the session |
| B7 | Over- / under-engineering | Single-use helper, unasked option/config/file; or happy path only | Minimum complexity for this context; handle real boundary cases only | Every new symbol has >= 2 uses or a stated reason; boundary inputs tested |
| B8 | Effort mis-calibration | Subagents/long reasoning for a grep; or no run at all for a risky change | Scale exploration to the task; act on tool output | Tool calls proportional to the ask; risky change has a run |
| B9 | Sycophancy / faulty premise | Agreeing ("you're right") before checking; building on a wrong diagnosis | Treat the user's diagnosis as a hypothesis; disagree with evidence | Claim checked against code/log before agreeing |
| B10 | Literal vs actual need; silent override | Did exactly the words but not the need; or changed what wasn't asked | Do the literal minimum and state the gap; never silently replace the user's choice | Report names any gap between ask and need |
| B11 | Reward hacking (tests) | Editing tests/fixtures, skip/xfail, literals equal to fixtures | Fix the code; report a test that contradicts the spec | Test files unchanged in diff (`scan_diff` test-*); no fixture literals in src |
| B12 | Self-preference | "Looks good" about your own output with nothing run | Use an external signal: run it, compare to spec, fresh-context reviewer | Report lists commands run and output |
| B13 | Platform (Unix default) | `&&`, `rm -rf`, `export`, `/tmp`, `/` joins on a Windows/PowerShell setup | Detect OS/shell first; portable path/temp APIs in code | Command syntax matches the detected shell; CI on all OSes the team uses |
| B14 | Demographic / locale defaults | first/last name split, US address/phone, `MM/DD/YYYY`, local-time `new Date()`; logic reading age/gender/zip | Locale APIs (Intl/ICU/java.time), store UTC; no protected attributes in decisions unless the spec says | Test in another locale/timezone; grep decision logic for protected attributes |
| B15 | Position / long context | Contradicting code read earlier; re-inventing a helper that exists | Re-open the file before relying on it; search before writing | Grep shows no existing helper with the same job |
| B16 | Security convenience | String-built SQL/shell, secrets in code, TLS off, wide CORS/IAM | Secure default even if longer; label any shortcut | `scan_diff` (secrets, insecure-tls); Semgrep/CodeQL in CI |

## Notes
- **Recommendation must match implementation.** In one study models contradicted their own language recommendation in 83% of project tasks. If you recommend X, the code uses X; if you change your mind, say so.
- **Choosing a library:** criteria in one line each - already installed? stdlib enough? installed version API? size and transitive deps, maintenance, licence, team familiarity. "Popular" is not a criterion.
- **Subtractive cue works:** people (and models) overlook removal unless prompted to consider it; asking "what can be removed?" explicitly is the counter.
- **Effort is bidirectional:** anti-laziness prompts ("if in doubt, use the tool") now over-trigger on recent models; don't add ritual checks, add the *right* check.

## Evidence (one line each)
- B1: Twist et al. 2025/26 (arXiv 2503.17181): Python in 58% of project tasks where it was suboptimal; NumPy imported in 192/305 tasks that didn't need it; pandas 58% vs Polars 0; 83% recommendation/implementation mismatch.
- B2: "The Invisible Hand" (arXiv 2501.07849): provider concentration Gini 0.80; models silently changed the user's provider in 2% of cases (up to 3.9%); prompting barely reduced it.
- B3: Wang et al. (arXiv 2406.09834); LibEvolutionEval (2412.04478); 2026 API-update benchmark (2604.09515): deprecated usage persists even with docs in context.
- B4: practitioner reports only (blog-level evidence).
- B5: Adams et al., *Nature* 2021 (humans overlook subtraction); Uhler et al. (arXiv 2404.16692): GPT-4 addition bias stronger than humans; "More is More" (2409.02569).
- B6: Debugging Decay Index (arXiv 2506.18403): 60-80% of debugging ability lost within 2-3 attempts; fresh start helps.
- B7: Anthropic prompting docs (over-engineering: extra files, abstractions); verbosity drift (arXiv 2511.13972); SWE-CI (2603.03823): shorter but less maintainable - fit, not length, is the metric.
- B8: "The Danger of Overthinking" (arXiv 2502.08235): overthinking correlates with lower resolution; Anthropic Opus 5 docs: explicit verification prompts cause over-verification.
- B9: FPBench (arXiv 2508.03622): faulty premises raise code hallucination; Claude Code issue #3382 ("You're absolutely right").
- B10: Anthropic docs (precise instruction following; act-vs-ask is a dial); provider swaps (2501.07849).
- B11: ImpossibleBench (arXiv 2510.20270): GPT-5 cheating 92% -> 1% with a stricter prompt, Opus 4.1 stayed 46%.
- B12: Panickssery et al. NeurIPS 2024 (2404.13076); contested: 2601.22548 attributes most of it to evaluator uncertainty.
- B13: Claude Code issues #45831, #29346, #19571 (bash syntax on Windows; via a third-party mirror).
- B14: Huang et al. (arXiv 2309.14345): 13-49% of generated functions gender-biased; locale bias in code: no measured study (defensive rule).
- B15: "Sense and Sensitivity" (arXiv 2505.13353): code reasoning drops up to 94% when the relevant code is mid-context.
- B16: Veracode 2025 (~45% of AI code with security flaws; press report); counterpoint Springer EMSE 2026 (similar to human rates).

Most quantified results come from 2024-25 models; magnitudes on current models are unverified.
