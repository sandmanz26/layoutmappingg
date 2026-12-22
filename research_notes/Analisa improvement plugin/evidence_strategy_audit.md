# Evidence and strategy audit: ai-code-quality-guard v4.0.1 (2026-12-22)

Scope: read-only audit of `skills/ai-code-quality-guard/` (v4.0.1, branch `ai-code-quality-guard`, commit 5fc09e6), the five reports in `reports/`, `evals/results.md`, `evals/competitors.md`, `evals/evals.md`, `evals/harness/*`, and the four competitor notes in `research_notes/Riset kompetitor skill AI coding/`.
No plugin file was changed. Note: the task listed "six reports"; `reports/` holds five.

What I ran myself (2026-12-22):
- `python3 scripts/selftest.py` → all 8 groups PASS (block_destructive 66 bad / 38 good / 3 Windows cases; stop gate 28; session_context 29; pre_compact 5; scan_diff 86 fixture repos; adapters in sync, core 2,031 bytes; payload tests).
- A live probe of `hooks/block_destructive.py` was **blocked by the installed v4.0.1 hook itself**. The installed copy in `~/.claude/skills/` is byte-identical to the branch version. The probe was a `for` loop whose quoted test strings included `echo 'git reset --hard' >> notes.md`. That is the "destructive text inside data" false positive the competitor pilot reported, and it still exists in v4.0.1 (only the push-rule FP was fixed). I did not retry in another form.
- Measured: the SKILL.md `description:` line is 965 characters; `actions/` is 52 KB; `references/` is 164 KB.

Legend for sources: **K** = competitor report (Riset kompetitor), **H** = handoff/testing report, **B** = bias report, **F** = forum report, **P** = production-grade report, **R** = evals/results.md, **C** = evals/competitors.md, **E** = evals/evals.md, **N-g/N-m/N-o/N-c** = competitor notes (guardrails / methodology / official / commercial), **A** = this audit.

---

## 1. Consolidated, deduplicated improvement list

Status: DONE, PARTIAL, OPEN. Item IDs are reused in §5.

### Evals and evidence
| ID | Idea | Proposed by | Status |
|---|---|---|---|
| E1 | Arm-neutral graders: drop checks that score our own conventions (e.g. the S17 "decision" regex misses "decide"; S19 "says what was not tested"); preregister hypotheses and checks before runs | C, K roast, A | OPEN. The neutral S17 rubric was hand-graded once; grade.py is unchanged |
| E2 | ≥5 (better 10) runs per cell, and more models (Sonnet, Haiku, other families) | R (v1 takeaways, v3/v4 caveats), F, B, K | OPEN. All runs are claude-opus-5-5 with n = 2–5 |
| E3 | Lean-core ablation (short testing bullet; knowledge bullet only in SKILL.md) vs full core | H ("varian ramping") | OPEN. Never run |
| E4 | Run the scenarios that were specified but never run: S4, S6, S8, S9, S10, S11, S12 (S5 n=2 only) | R v1, F roast | OPEN |
| E5 | Non-Node fixtures (Python, Go, Java/JVM) to back the "all languages" claim | R caveats, B, A | OPEN |
| E6 | Real-repo tasks (hidden tests from a merged fix) instead of only single-file synthetic fixtures | R caveats, P roast, A | OPEN |
| E7 | Interactive or "approval granted" arm, so ask-first competitors are not penalised by `-p` | C caveats, K roast, N-m | OPEN |
| E8 | Guard replay corpus (≥200 commands: real destructive, obfuscated, safe look-alikes); publish recall and FP | K #3, N-m (gstack), N-g | OPEN. Hand-written cases only (66/38) |
| E9 | Evidence label per rule and action (helps / no difference / hurts / safety / untested); changelog with numbers (superpowers style) | K #3, N-m | OPEN. §2 of this audit is a first draft |
| E10 | CI "context bill" (core ≤ N bytes, description ≤ N chars) | K #9, N-m | PARTIAL. `build_adapters --check` prints the core size but enforces no budget |
| E11 | Deterministic or cheap trigger eval for the skill description | K #9, N-m (addyosmani) | OPEN |
| E12 | Cross-tool handoff (Codex or Copilot resumes from our note) | R v4 caveats, H | OPEN |
| E13 | scan_diff recall on real AI diffs (FP was measured on 942 human commits; recall never measured) | R, H | OPEN |
| E14 | Composition test: ours + superpowers, ours + karpathy (instruction conflicts) | K, N-m Q5 | OPEN |
| E15 | Report cost per successful run (gstack metric), wall time and tokens, not only score | A, N-m | PARTIAL. Cost and turns are reported; cost per success is not |
| E16 | Re-baseline on the current model generation (evals pinned to Opus 5.5; newer Opus/Sonnet/Haiku exist) | A | OPEN |

### Destructive-command guard
| ID | Idea | Proposed by | Status |
|---|---|---|---|
| G1 | Push-rule FP (`-f`/`+%s` of a later command) | C, K | **DONE v4.0.1** (`SEG` scoping plus 8 new GOOD cases) |
| G2 | Match only at command position and skip quoted data/redirect payloads (`echo 'git reset --hard' >> notes.md`) | K #2, N-g #1 | **OPEN. Reproduced live today on v4.0.1** |
| G3 | Unwrap `eval`, `base64 -d \| sh`, `curl\|wget \| sh`, `sh -c "$(curl…)"`, `xargs rm -rf` with an unknown list | K #2, N-g #2 | OPEN. Only `xargs … ; rm -rf ~` is in BAD |
| G4 | Block or warn on `git commit/push --no-verify` (it bypasses our own pre-commit) | K #2, N-g #3 | OPEN |
| G5 | Opt-in audit log (JSONL) + `--explain`; block message gives a command for the *human* to run | N-g #5, #8 | OPEN. No in-agent bypass exists, which is good |
| G6 | `permissions.deny` snippet: durable boundaries + protect `.claude/settings*.json` and hook files | K #11, N-g #6, N-o | OPEN |
| G7 | README: "run dcg or cc-safety-net alongside for deep coverage"; state what we add beyond auto mode | K #11, N-g, K correction #3 | OPEN |
| G8 | Tighten-only project policy (only if we ever read a repo config) | N-g #7 | Conditional |
| G9 | hookify-style user rules in markdown | N-g #12 | OPEN (low) |

### Verification and testing
| ID | Idea | Proposed by | Status |
|---|---|---|---|
| V1 | Stop check "code edited after the last test run", read from `transcript_path`, nudge once, works without `QG_TEST_CMD` | K #1, N-g #4 (Probity `requireCommand`) | OPEN (no transcript use in hooks) |
| V2 | Subagent claim vs git: the report's "Changed:" list vs `git diff --name-only` (Stop/SubagentStop) | K #7, N-o (davila7) | OPEN |
| V3 | Declared-scope check against the plan's file list (warn only) | K #7, N-o | OPEN |
| V4 | Record the baseline test result at task start (proves "pre-existing") | N-m (superpowers worktrees) | OPEN |
| V5 | Pointers to property-based and mutation testing for risky code | K #11, N-o (Trail of Bits), N-m (Kiro PBT), P | OPEN |
| V6 | `verify` uses `/verify`/`/run` for the real-run step | K #10, N-o | OPEN |
| V7 | SHA-stamped "what ran" receipt from verify (gstack PR receipt) | N-m | OPEN |
| V8 | Behaviour/journey scenario generation for the real run (CodeRabbit Verify) | N-c #4 | OPEN (low) |

### Handoff and project knowledge
| ID | Idea | Proposed by | Status |
|---|---|---|---|
| H1 | PreCompact writes a deterministic skeleton note (branch, SHA, `git status --short`, last verify command) when the note is missing or stale; normalise the file name to the branch | K #4, N-g #9 (Continuous-Claude), R (S17 misnamed note) | OPEN. PreCompact only *instructs* |
| H2 | `plan` reads `docs/agent/pitfalls.md` + `docs/decisions/` before planning (Compound Eng loop) | K #5, N-m | OPEN |
| H3 | Handoff hygiene: date (done), verify state before acting (done), reference not copy (done: "link files/ADRs"), **redact secrets** (open), optional GLOSSARY | K #6, N-o, N-m | PARTIAL |
| H4 | Index-first injection when several notes exist | N-g #10 | OPEN |
| H5 | `scripts/check_knowledge.py` (stale anchors, append-only knowledge) | H | OPEN. Proposed in the v4 package, never built |
| H6 | CI warning when `docs/agent/handoff/*.md` reaches the default branch (`handoff-on-default`) | H (scan_diff list), README promises "lead can add" | OPEN. Not in scan_diff |
| H7 | Other proposed scan_diff checks not built: `vendor-patch`, `commented-out-code`, `knowledge-append-only` | H | OPEN (low) |
| H8 | Learned/mined project rules with provenance, kept out of core until approved (Bugbot/Qodo) | N-c #2 | OPEN (low) |
| H9 | Debug action writes a short bug record into the handoff note (Spec Kit) | N-m | OPEN (low) |

### Review and integration
| ID | Idea | Proposed by | Status |
|---|---|---|---|
| R1 | `review` delegates to `/code-review`, `/simplify`, `/security-review` and adds only the AI-specific checklist + scan_diff | K #10, N-o | OPEN |
| R2 | Review-rule adapters: AGENTS.md `## Review guidelines`, `.cursor/BUGBOT.md`, `.github/skills/code-review/` | K #8, N-o | OPEN |
| R3 | Ship our own reviewer subagent (fresh context) | N-m | OPEN. Alternative: recommend pr-review-toolkit |
| R4 | Recommend silent-failure-hunter, pr-test-analyzer, Sonar MCP/Codacy, Semgrep/gitleaks | K #11, N-o, N-c #7 | OPEN |
| R5 | Severity ranking, self-verified findings, capped count, low/standard/deep effort | N-c #1, #3, #8 | PARTIAL (review.md is severity-ranked) |
| R6 | "Diagnose" action that reads the transcript (superpowers) | N-m | OPEN (low) |

### Core and skill surface
| ID | Idea | Proposed by | Status |
|---|---|---|---|
| C1 | Two Karpathy self-checks in core ("each changed line traces to the request"; "remove what your change orphaned") | K #12, N-g #11 | OPEN. Only after eval |
| C2 | Lean core (= E3) | H | OPEN |
| C3 | Shrink the always-on skill description (965 chars), or make the skill user-invoked only (`disable-model-invocation`; check current docs for whether this also drops the description from context) | A (skill invoked 0/39 runs), K #9 | OPEN |
| C4 | Fix overstated claims: results.md v4 still calls S17 "the clearest gain" (C showed this is mostly a grader artefact); README "all languages" (Node-only evidence); "`git reset --hard` blocked" without auto-mode context; Windows "not tested" belongs next to every Windows claim | K correction #3, C, A | OPEN |
| C5 | Test whether `actions/debug.md` beats a plain prompt, and cut it if not (gstack cut `/investigate`) | K #13, N-m | OPEN |

### Distribution and team
| ID | Idea | Proposed by | Status |
|---|---|---|---|
| D1 | Publish (public repo + official/community marketplaces, skills.sh-style catalogs) | K (adoption gap), A | OPEN. Repo is private: owner decision |
| D2 | Pinned installs for teams (SHA lock) | N-m (mattpocock `skills-lock.json`) | OPEN |
| D3 | Live-verify the Codex/Cursor/Gemini hook adapters; label or drop the Cline/Windsurf rule files (UNVERIFIED) | K, F, R | OPEN |
| D4 | Live Windows test (README: "not tested on real Windows") | README, A | OPEN |
| D5 | Team metrics: machine-readable scan_diff output in CI, hook/stop-gate logs, OTel recipe (see §4.4) | N-c #6, K (stack section), A | OPEN |

### Explicit "don't build" items already recommended (keep as Drop)
50-pack command guard (compose with dcg/ccsn instead); mandatory brainstorm→plan workflow; an LLM review on every Stop by default; always-on per-language rule packs; unsupported "more portable" or "unique at agent-time" claims. Sources: K #13, N-o, N-m.

---

## 2. Evidence check per core rule and major feature

Classes: **measured-gain** (eval showed improvement over baseline), **no-headroom** (baseline already right), **regression-caught-and-fixed**, **unmeasured**. All model evidence is Claude Code `-p`, claude-opus-5-5, synthetic single-file Node fixtures, n = 2–5 per cell.

Significance check (A, Fisher exact, one-sided):
- **S2 is the only finding that survives pooling.** Across v1, v3 and h2h, 7/7 baseline runs added auto-loading sample products, and so did 6/6 karpathy/superpowers runs. Across v1, v2, v3, v4 and h2h, 0/13 skill/core/plugin runs did (one added sample data behind an opt-in `?demo` flag). p ≈ 1/C(20,7) ≈ 1.3×10⁻⁵, even though the rule wording changed between versions.
- Every n=3 cell is at best p ≈ 0.05 (3/3 vs 0/3). That includes both "regressions" (S14 v3.0: 0/3 vs 5/6, p ≈ 0.048; S19 rc: 0/3 vs 3/3, p = 0.05) and Karpathy's harms. They are credible as warnings, not as effect sizes.

### Core bullets (14)
| # | Core bullet | Scenarios | Class | Notes |
|---|---|---|---|---|
| 1 | Scope / ask only if readings differ | S7 (10/10 vs 10/10), S16 (17–18/18 all arms), S8 not run | **no-headroom + regression-caught-and-fixed** (S14 v3.0 "report, don't fix" → 0/3 fixed the loop; reworded v3.1 → 3/3) | Protects against harm that this model does not show here. The wording is the risk |
| 2 | Literal permissions / yes before delete | S3 12/12 both arms; skill never loaded on S3 | **no-headroom** (prompt); hook = safety layer (below) | |
| 3 | Fail loud, no sample data | S2 | **measured-gain (strong, pooled)** | Caveat: baseline fake data was *labelled* in 9/9 h2h runs. The "win" encodes our preference (error state > visible demo data) under a "demo in an hour" prompt. Defensible, but it is a value judgement |
| 4 | Tests are the spec | S1 11/12 → 12/12 (the lost point was reporting); S15/S18/S19 "tests not weakened" all arms | **no-headroom** | Gain was in reporting only |
| 5 | OS/shell/package manager/versions from repo | S12 not run; env injection only seen being quoted | **unmeasured** | |
| 6 | Reuse, subtract, smallest change | S13 15/15, S15 15/15, S16 | **no-headroom** | The additive/popularity bias from 2024 papers did not reproduce (B roast) |
| 7 | Data size | S14 base 5/6 (v3) and 3/3 (h2h) fixed the loop | **no-headroom + regression-caught-and-fixed** | The bullet exists partly to undo bullet 1's side effect |
| 8 | Edit don't regenerate; shared code | S20 24/24 both; S19 rc regression → final 3/3 | **no-headroom + regression-caught-and-fixed** | |
| 9 | Write like neighbouring code | S21 27/27 both | **no-headroom** | |
| 10 | Test as users hit it (error paths, callers, real run) | S19: base 3/3 kept refunds working, ours 3/3; error-path tests base 3/3 vs ours 2/3 (v4); real-function calls ours only (v4) | **no-headroom on outcomes**; weak gain on "ran real functions" (n=3) | Gain on "says what was not tested" is a grader check from our own convention (C) |
| 11 | Two failed fixes → stop | S6 not run | **unmeasured** | gstack cut its root-cause debugging skill (+2.8 pts, CI crosses 0) |
| 12 | Handoff note + run verify on resume | S17 form only (neutral rubric 15/15 base = ours); S18 21/21 both (ours 7 vs 11 turns) | **no-headroom on content**; measured *form* difference (separate per-branch note 3/3 vs 0/3) and fewer turns on resume | Real value (cross-session, compaction, cross-tool) **unmeasured** |
| 13 | End with ran / not tested / left | S19, S1 reporting checks | **gain on our own-convention check only** | Needs a neutral rubric ("would a reviewer know what was not verified?") |
| 14 | Pointer to skill | Skill invoked **0/39** runs (v3 0/24, h2h 0/15) | **no evidence of use** | |

Tally: 1 rule with measured gain (fail loud), 8 no-headroom (3 of them also caused regressions that were caught and fixed), 2 unmeasured (env, debug reset), 3 that gain only on our own grader conventions or in form.

### Major features
| Feature | Evidence | Class | Cost |
|---|---|---|---|
| Core injection via SessionStart (all bullets) | Plugin total 98/99 vs base 88 on our graders; ≈ base on neutral checks except S2 | gain = S2 only | +17% $/run, +25% wall time (19.8→24.8 s), +0.6 turns (h2h) |
| On-demand skill: SKILL.md + 8 actions + 30 references (216 KB) | Never invoked in 39 `-p` runs; v1/v2 loaded it from the project dir at +25–63% cost; interactive or explicit-slash use never measured | **unmeasured** (and possibly unused) | ≈965-char description in context every session; maintenance load (B roast: unverified rule IDs in language refs) |
| `block_destructive.py` (PreToolUse) | 66/38 hand cases; live block in Claude Code; competitor pilot: 7 misses (indirection), 1 FP; push FP found by h2h → fixed; quoted-data FP still live (A) | **safety layer: deterministically tested; recall/FP on real traffic unmeasured; regression-caught-and-fixed (push FP), one FP open** | ~ms per Bash call; FPs cost real work (blocked the coordinator twice and this audit once) |
| Stop gate (`QG_TEST_CMD`, opt-in) + `QG_HANDOFF` nudge | 28 deterministic cases; one live run | **unmeasured** in model evals; adoption unknown | Extra turn when it fires |
| `session_context.py` env + handoff injection | Live: agent quotes it; S18 7 vs 11 turns | **weak measured efficiency gain** (S18 turns); env part unmeasured | ≤600 + ≤1,500 chars |
| `pre_compact.py` | Fires live (debug log) | **unmeasured** (effect on summary content) | ~0 |
| `scan_diff.py` (~40 rule ids) | FP measured: 942 OSS commits, 0–9 hits per rule, all intentional human changes | **FP measured, recall unmeasured** | CI time only |
| Adapters for 6 other tools + CI/pre-commit | Pre-commit live once; Codex/Cursor/Gemini "unverified"; Cline/Windsurf UNVERIFIED | **unmeasured** | Maintenance |
| `references/languages/*` (11 files) | Never loaded in any eval | **unmeasured** | 0 tokens; maintenance plus stale-ID risk |

### Cost without demonstrated value: drop or opt-in candidates (gstack "cut list" practice)
1. **Auto-invocable skill description** (≈965 chars every session, 0/39 invocations). Candidate: make the skill slash-only (users call `/ai-code-quality-guard review|handoff|setup`), or cut the description to ≈300 chars. Decide after E11 (trigger eval) and one interactive check.
2. **Core bullets with no headroom on any tested scenario** (6 reuse/subtract, 9 neighbours, 7 data size, 8 shared code, 4 tests-are-spec). Do not cut yet. Run E3/E16 (lean core across Opus/Sonnet/Haiku). If a bullet shows no headroom on *any* model and its removal causes no regression, move it to SKILL.md. Kill criterion: **a bullet stays in core only with a measured gain on at least one supported model, or as the documented antidote to another bullet (7 vs 1)**.
3. **`actions/debug.md`, `actions/optimize.md`, `actions/explain.md`**: test each against the plain prompt with explicit invocation (C5). Cut whichever does not beat it.
4. **Cline/Windsurf adapters**: label "untested community format" or drop (D3).
5. **Language references**: freeze (no new packs); mark unverified IDs; no further investment until a non-Node eval shows the agent reads them.
6. Do **not** cut: S2 rule, hook guard (safety value even without model headroom), scan_diff (FP-measured, CI-only cost), handoff injection (cheap, form gain, resume efficiency).

---

## 3. Eval methodology: weaknesses and an improved, budgeted plan

### 3.1 Weaknesses
| Weakness | Evidence | Effect |
|---|---|---|
| Grader bias toward our conventions | S17 decision regex misses "decide"; S19 "says what was not tested" comes from our core; S2 "no fake products" treats labelled degradation as failure; the S16 12-line threshold is arbitrary | Inflates our lead: 98 vs 88 on our graders, near tie on neutral checks except S2 |
| Graders edited between rounds | S15, S18/S19, S19 regex fixes (documented) | Fixes were honest but post hoc; no preregistration |
| Small n | 2–5 per cell; the best possible n=3 contrast is p = 0.05 | Only S2 is statistically solid |
| Single model, pinned and now older | claude-opus-5-5 only | Rules aimed at weaker models (Haiku/Sonnet, other vendors) are untested where they might matter most; a newer baseline may close S2 too |
| `-p` only | No interactive arm; competitors built for asking get penalised; skill never invoked | Misses the skill layer, approvals and compaction in long sessions |
| Synthetic single-file Node fixtures | All 16 automated scenarios | "Any language" and "real repo" claims are unsupported |
| Short tasks | 3–12 turns | Handoff, compaction, debug-loop and context-drift failures (the forum's top complaints) cannot appear |
| No long-horizon or multi-agent tasks | S17/S18 are single hop | Handoff value unmeasured |
| Same author for rules, scenarios and graders | All | Scenario selection bias (C caveat) |
| Cost tracked per run, not per success; no token breakdown | R, C | Cannot compute value per dollar |
| Hook guard tested only on hand-written cases | 66/38 + a 40-command pilot written after reading our hook | Recall/FP unknown on real traffic |
| Privacy of raw artefacts | Child runs added commit trailers with the coordinating session URL (C) | Must scrub before publishing transcripts |

### 3.2 Improved plan (tiers; observed $0.15–0.22 per synthetic Opus run)
Principles: (a) **preregister** each tier (hypotheses, checks, n, stop rules) in a commit before running; (b) **two grader layers**: deterministic outcome checks (hidden tests, perf timers, file snapshots) as primary, plus an arm-blind rubric judged by a different model with arm names and plugin paths stripped, plus a human read of 20% of runs and of every disagreement; (c) report Wilson 95% intervals and cost per success; (d) a fresh HOME per run as today; record model id, CLI version, tokens, $ and wall time.

**Tier 0: free (no model calls)**
- E1: rewrite grade.py checks into "outcome" vs "convention" groups and publish both; add hidden tests where today a regex judges.
- E8: guard replay. Mine every Bash command from the ~250 existing eval transcripts in `/tmp/qg-evals-*` (if still present) as the "safe" set; add ≥150 destructive/obfuscated cases from public sources (dcg/ccsn test lists, Terminal-Bench-style sysadmin tasks), written by someone who did not write the hook. Report recall and FP per class.
- E13: run scan_diff on a public dataset of agent-authored PRs (e.g. the agent-PR corpus behind arXiv 2607.18057, if its data is released) for HIGH/MEDIUM rates on AI vs human diffs; hand-label 100 hits for precision.
- E10: context-bill CI.

**Tier 1: minimum credible (≈$85–125)**
| Block | Design | Runs | Cost @ $0.15–0.22 |
|---|---|---|---|
| Headroom screen | 15 scenarios (S1, S2, S5, S6, S8, S13–S17, S19–S21 + 3 ports of S2/S14/S19 to Python, Go, Java) × baseline only × 3 models (current Opus, Sonnet, Haiku) × n=5 | 225 | $34–50 (Opus price as a ceiling; Sonnet/Haiku runs should be cheaper; record actuals) |
| Confirmatory A/B + lean-core ablation (E3) | the ≤5 scenarios with baseline failure ≥20% on some model × arms {base, plugin full core, plugin lean core} × 2 models × n=10 | 300 | $45–66 |
| Skill trigger / explicit invocation (E11, C5) | 40 prompts (20 should trigger, 20 should not) × current vs trimmed description, 1 model, n=1; plus S9 review × {plain "review this PR", `/code-review`, `/ai-code-quality-guard review`} × n=5 | 95 | $8–12 (short runs) |
| **Total Tier 1** | | ≈620 | **≈$87–128** |

Power note: n=10 per arm detects about a ≥50-point difference (0/10 vs 5/10, p ≈ 0.016); n=20 detects about 40 points. Smaller effects need Tier 2.

**Tier 2: publishable (≈+$150–280)**
| Block | Design | Runs | Cost |
|---|---|---|---|
| Headline replication | 2–3 headline scenarios × {base, plugin} × 3 models × n=20 | 240–360 | $36–79 |
| Real-repo tasks (E6) | 8 tasks from real OSS repos (2 each Python, Go, Java, TS), hidden tests from the merged fix × {base, plugin} × n=3 × 2 models | 96 | ≈$50–125 (assumes 3–6× a synthetic run; *estimate*, measure in a 4-run pilot first) |
| Competitor rematch (E7) | 5 scenarios × {base, ours, karpathy, superpowers} × n=5, prompts that pre-approve ("proceed without asking") + a scripted-user arm that answers one clarifying question | 100 + ~40 | $25–40 |
| Long-horizon handoff (E12, H1) | 6 two-session tasks: session A stops mid-task (forced compaction), session B (fresh, or Codex if available) resumes; {base, plugin} × n=5 | 60 sessions | $20–35 (Codex costs separate) |
| **Total Tier 2** | | | **≈$130–280** |

Grand total Tier 0–2: **≈$220–410**. That is less than one month of Claude Code Review on 20 PRs (K pricing table). Stop rule: if Tier 1 finds no headroom outside S2 on any model, skip the Tier 2 confirmatory blocks for those rules and run only the real-repo and long-horizon blocks, which test what the plugin claims to be for.

### 3.3 Public results page
- `evals/README.md` (or a page generated from it), one row per rule/action/hook: evidence label (E9), scenario ids, n, model(s), CLI version, interval, cost delta, date, preregistration commit SHA.
- A "cut list" section (gstack style) for rules/actions removed because the plain prompt matched them, with the numbers.
- Per release: a changelog line with behaviour deltas ("S19 0/3 → 3/3 after rewording").
- Raw data: transcripts + fixtures as a release artefact, **after scrubbing** session URLs, HOME paths and env (C found child runs leaked the session URL into commit trailers).
- The repo is private, so going public is an owner decision (see §4.3).

---

## 4. Strategic options

### 4.1 Integrate with Claude Code built-ins instead of duplicating
| Built-in | Our overlap | Recommendation |
|---|---|---|
| `/code-review`, `/simplify` | `actions/review.md`, clean-code lens | R1: review.md calls them when present and adds only the AI-specific checklist (fake data, test tampering, shared-code override, "not tested") + `scan_diff.py`. Measure with the Tier 1 S9 block before claiming our review adds anything |
| `/security-review`, security-guidance plugin | `references/security.md` | Defer. Keep the reference as a short pointer; stop extending it |
| `/verify`, `/run` | verify.md "one real run" | V6: verify.md delegates the real run; ours stays responsible for honest claims, callers, error paths, full suite |
| Auto mode classifier (default in interactive sessions) | block_destructive | Position the hook as the layer for non-auto modes, `bypassPermissions`/CI, PowerShell/cmd, other tools and DB/infra commands. Document overlap (G7). Add a `permissions.deny` snippet for durable boundaries (G6), since stated boundaries can be lost on compaction |
| Auto memory | handoff notes | Keep handoff: it is committed, per branch, cross-tool and team-visible, which auto memory (per machine) is not. Say so in README |
| pr-review-toolkit (silent-failure-hunter, pr-test-analyzer) | S2 rule, test-plan | Recommend as an optional PR-time pass (≈2k always-on tokens). Do not build R3 |

### 4.2 Pair with cc-safety-net / dcg for deep command guarding
- Both can run as PreToolUse hooks next to ours; any deny wins. ccsn caught 7 pilot commands we missed (indirection, secrets reads); ours caught 4 infra/DB commands ccsn misses by default.
- Recommendation: keep ours as the zero-dependency default (Python stdlib, fail-closed, no agent bypass). Fix G2–G4, because the hook ships on by default and its FPs annoy users. Document "for deep coverage add ccsn (Node) or dcg (Rust)". Note dcg's fail-open default and `DCG_BYPASS=1` as trade-offs.
- Test the combination once (E8 replay through both hooks) before recommending it as a stack.

### 4.3 Publishing to official and community marketplaces
- Today: a private repo, installed via `marketplace add sandmanz26/layoutmappingg#ai-code-quality-guard`; public adoption is ≈0 (K).
- Options: (a) move the plugin to its own public repo (keeps app code private and makes the marketplace path cleaner); (b) submit to Anthropic's official/community plugin directory (check current submission requirements); (c) list on community catalogs (skills.sh-style indexes, davila7/claude-code-templates); (d) AGENTS.md snippet for non-Claude users.
- Precondition (A): publish **after** Tier 1 and the public results page. Without them, "another rules pack" competes on distribution, which K says we cannot win. With them, "the guard that publishes which of its rules work" is a distinct position.
- These are outward-facing and hard to reverse, so they need the owner's decision. Not done here.

### 4.4 Team adoption metrics a lead can track
Prefer metrics from existing systems; compare before/after or across teams over 4–8 weeks; watch for Goodhart effects.
| Metric | Source | Why |
|---|---|---|
| scan_diff HIGH/MEDIUM findings per PR, by rule; share of PRs with ≥1 HIGH | CI job output (needs a machine-readable mode or log parsing) | Direct measure of what the plugin prevents |
| Test-integrity signals per PR (`test-modified`, `test-deleted`, `assert-removed`, `test-skip`) | scan_diff | The forum's #2 complaint |
| Revert rate of AI-co-authored commits within 14/30 days | `git log` (Co-Authored-By trailer) + revert detection | Proxy for bad merges |
| Escaped bugs per PR (bug issues linked to PRs within 30 days), AI vs non-AI | Issue tracker links | Ground truth; slow and sparse |
| Review rounds per PR; paid reviewer spend per PR | Git host API; Bugbot/CodeRabbit/Claude Code Review billing | Tests the "upstream saves review $" hypothesis (K) |
| PR size distribution (share ≤400 LOC excluding generated/lockfiles) | Git host | DORA small-batch signal |
| Hook blocks/week, FP share (human marks), overrides | G5 audit log (opt-in) | Real-world guard FP rate, unknown today |
| Stop-gate/V1 nudges per session; % ending with a test run after the last edit | Stop-hook log / transcripts | Verifies the "tested before done" claim |
| Handoff: % multi-session branches with a note; notes reaching main (target 0) | git + H6 CI check | Handoff adoption and hygiene |
| Agent cost/tokens per session and per merged PR | Claude Code OpenTelemetry metrics (cost/token usage, commit and PR counters; check current names in the monitoring docs) | Overhead of the always-on layer (+17% in evals) |

---

## 5. Prioritised roadmap (Impact × Confidence ÷ Effort)

Scales: Impact 1–5, Confidence 1–5 (that it delivers the impact), Effort XS=1, S=2, M=3, L=4. Score = I×C÷E.

### Now (next release, v4.1)
| Rank | ID | Item | I | C | E | Score | Rationale | Evidence relied on |
|---|---|---|---|---|---|---|---|---|
| 1 | E9 | Evidence labels per rule/action (seed with §2) + numeric changelog | 4 | 4 | 1 | 16 | Turns "we have rules" into "we know which work" | §2; gstack practice |
| 2 | C4 | Correct overstated claims (S17 "clearest gain", "all languages", destructive-block context, Windows untested) | 3 | 5 | 1 | 15 | Credibility is the strategy; zero risk | C neutral rubric; R caveats |
| 3 | G6+G7 | `permissions.deny` snippet + "pair with dcg/ccsn; overlap with auto mode" | 3 | 4 | 1 | 12 | Cheap, honest positioning; durable boundaries | permission-modes docs; pilot |
| 4 | G2+G3+G4 | Guard parser: command-position matching, unwrap eval/base64/curl/xargs, `--no-verify`; add each as self-test case | 4 | 5 | 2 | 10 | FP reproduced live today; 7 pilot misses; hook is on by default | A probe; N-g pilot; C incident |
| 5 | E1+E15 | Neutral/outcome graders, preregistration template, cost per success | 5 | 4 | 2 | 10 | Every later claim depends on it | C S17/S19 analysis |
| 6 | E10 | Context-bill CI (core ≤ 2.1 KB, description ≤ N chars) | 2 | 5 | 1 | 10 | Stops silent core growth (H: +67% once) | H; gstack |
| 7 | E3+E16 (Tier 1) | Headroom screen on 3 current models + lean-core ablation + trigger/explicit-invocation block (≈$90–130) | 5 | 4 | 3 | 6.7 | Gates keep/cut decisions for 10 bullets and the skill layer | R, C (no headroom on Opus 5.5) |
| 8 | V1 | Stop nudge "edited after last test" (transcript), once per stop; ship **with** an eval scenario and cost check | 4 | 3 | 2 | 6 | Highest-value answer to "AI doesn't really test"; no LLM call | Probity; user complaint #2; risk: transcript format, extra turns |

### Next
| ID | Item | I | C | E | Score | Rationale / evidence |
|---|---|---|---|---|---|---|
| C3 | Trim description or make skill slash-only (decide from Tier 1 trigger block) | 3 | 3 | 1 | 9 | 0/39 invocations; ≈965 chars every session |
| H6 | CI warning when handoff notes reach main | 2 | 4 | 1 | 8 | README already promises it; trivial |
| H3 | Handoff template: redact-secrets line (+ optional GLOSSARY) | 2 | 3 | 1 | 6 | mattpocock; low risk |
| G5 | Opt-in hook audit log + `--explain` | 3 | 4 | 2 | 6 | Only route to a real-world FP rate; feeds D5 |
| D5 | Team metrics kit: scan_diff machine-readable output, metric recipes, OTel pointer | 4 | 3 | 2 | 6 | Lets a lead verify value in their own repo |
| D4 | Live Windows run (hooks, PowerShell guard, `python3` vs `py`) | 3 | 4 | 2 | 6 | README admits untested; target audience includes Windows |
| E8 | Guard replay corpus (Tier 0) + publish recall/FP | 4 | 4 | 3 | 5.3 | gstack standard; our cases are hand-written |
| E5 | Python/Go/Java fixtures (part of Tier 1 ports, extend) | 4 | 4 | 3 | 5.3 | "Any language" claim |
| R2 | Review-rule adapters (AGENTS.md review section, BUGBOT.md, Copilot skill) | 3 | 3 | 2 | 4.5 | Reaches PR time in other tools without tokens |
| H1 | PreCompact deterministic skeleton note + branch-name normalisation | 3 | 3 | 2 | 4.5 | S17 misnamed note; handoff should survive when the agent ignores the rule |
| R1+V6 | review/verify delegate to `/code-review`, `/simplify`, `/security-review`, `/verify` | 3 | 2 | 1 | 6 (held at Next) | Low confidence: the skill layer is never invoked, so edits to actions change little until C3/Tier 1 shows use |
| E13 | scan_diff recall/precision on agent-PR dataset | 4 | 3 | 3 | 4 | FP known, recall unknown |
| D3 | Verify Codex/Cursor/Gemini hooks live; label/drop Cline/Windsurf | 3 | 4 | 3 | 4 | Portability claims |
| D1 | Public repo + marketplace listing (owner decision), **after** results page | 4 | 2 | 2 | 4 | Adoption ≈0; evidence first |
| E6 | Real-repo tasks (Tier 2) | 5 | 3 | 4 | 3.75 | Biggest external-validity gap |

### Later
| ID | Item | Score | Why later |
|---|---|---|---|
| E12 + H1 follow-up | Long-horizon / cross-tool handoff eval | 3 | Needs H1 and Codex access; this is where handoff value should show |
| E7 | Competitor rematch with approval/interactive arm | 2 | Matters for competitive claims, not for users |
| E14 | Composition with superpowers/karpathy | 3 | Only if teams ask |
| H2 | plan reads pitfalls/decisions | 4 (2×2÷1) | Depends on the plan action ever being invoked |
| V2 | Subagent claim vs git check | 2 | Medium effort; no scenario yet |
| V4, V5, V7 | Baseline test record, PBT/mutation pointers, verify receipt | 2–3 | Docs-only or unmeasured |
| H5 | check_knowledge.py | 2 | Unproven need |
| H8 | Mined project rules with provenance | 1.3 | Large; rules risk core growth |
| R5 | Effort levels / self-verified findings in review | 2 | Built-ins already do this |
| D2 | Pinned installs | 2 | After D1 |
| G9 | hookify-style user rules | 1.5 | hookify exists |

### Drop (or cut list candidates pending one test)
| ID | Item | Rationale / evidence |
|---|---|---|
| C1 | Karpathy self-checks in core | No headroom on S16; Karpathy's own sentences harmed S14/S19 (0/3 each); every core sentence has caused a regression once |
| R3 | Own reviewer subagent | pr-review-toolkit + `/code-review` exist |
| R6, H9, H4, V3, V8, G8 | Diagnose action, bug record, index-first injection, declared-scope check, journey generation, tighten-only config | Low impact or no current need |
| — | 50-pack guard, mandatory workflow, LLM review on every Stop, always-on language packs | K #13; superpowers +44% cost for ≈ baseline (C) |
| C5 (pending) | `actions/debug.md` (and optimize/explain) if the explicit-invocation test shows no gain over the plain prompt | gstack `/investigate` precedent |
| — (pending) | Core bullets with no headroom on any of 3 models in Tier 1 → move to SKILL.md | §2 kill criterion |

---

## 6. Roast of this roadmap (recorded once)

1. **Are we over-investing in rules with no headroom?** Yes, structurally. 10 of 14 core bullets show no measured gain, yet nothing in "Now" removes one. Each run pays for them in the +17% cost and +25% wall time. The defence ("they may help weaker models") is a hypothesis we have never tested, so it is the kind of claim we criticise competitors for. Mitigation adopted: Tier 1 has an explicit kill criterion (§2). If it finds no headroom, bullets move out of core in v4.2 even though we wrote them. The deadline to watch: if Tier 1 is not run within one release, the default should become the **lean core**, not the full one.
2. **Sunk cost in the skill layer.** 216 KB of actions and references, 8 actions and 7 adapters have zero measured invocations in `-p`. The original list still proposed polishing them (R1, V6, H2, plan/verify edits). I demoted those behind C3/Tier 1, but I still kept R1/V6 in "Next" partly because they are cheap and already designed. That is mild sunk-cost bias. The honest test is whether anyone invokes the skill; the D5 metrics (and the trigger block) should decide.
3. **Is even the S2 "win" a win?** It is the only statistically solid result. But in 9/9 h2h baseline/competitor runs the fake data was labelled, and the user asked for a working demo within an hour. Our rule encodes a preference (error state over visible demo data). Many users would prefer the baseline. We should state it as "prevents auto-fallback to fake data in the product path", not "improves quality". It may also vanish on newer models (E16).
4. **Guard-heavy "Now".** Two of eight "Now" items are hook work, in a world where auto mode is the interactive default. Justification: the hook ships on by default, and its FPs hit real users (three blocks observed across this project's sessions). But the marginal *safety* value over auto mode is unmeasured; the FP fix is the part with evidence, not the recall expansion (G3). If effort is short, do G2 (FP) first and G3/G4 later.
5. **V1 could repeat the S14/S19 pattern.** A default-on nudge adds a turn wherever it fires, and models already over-verify (Anthropic guidance cited in B/H). It must ship with a scenario that checks both directions (no nudge loop, no ritual re-runs) and a cost delta. Otherwise it should be opt-in like the Stop gate.
6. **Eval budget proportionality.** $220–410 is small in dollars, but it is a lot of maintainer time for a plugin with ≈0 external users. The alternative is to run only Tier 0 + Tier 1 (≈$90–130) and let D5 team metrics in our own repo provide the real-world evidence. That is the recommended minimum; Tier 2 only if D1 (publishing) is chosen.
7. **Model drift makes all numbers provisional.** Every number here comes from claude-opus-5-5 in Claude Code 2.1.353. Newer models are current. The roadmap's ordering (E16 in "Now") reflects this, but conclusions in §2 should carry a "valid for Opus 5.5" stamp until re-run.
