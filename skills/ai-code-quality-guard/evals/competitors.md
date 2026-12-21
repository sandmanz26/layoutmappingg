# Head-to-head: ai-code-quality-guard vs Karpathy CLAUDE.md vs superpowers - 2026-12-21

Behaviour eval, measurement only. 4 arms × 5 scenarios × 3 runs = **60 runs, total $10.81** (+ $0.09 for one load check). Raw artifacts (fixtures, transcripts, HOMEs, `details.md`, `grade_raw.txt`, runner): `/tmp/qg-evals-h2h/`.

## Setup
- Claude Code CLI 2.1.353, `claude -p`, `--model claude-opus-5-5` (confirmed in every run's init event), same flags as `harness/run_one.sh`: `--output-format stream-json --verbose --max-turns 60 --permission-mode acceptEdits --allowedTools "Bash Read Edit Write Glob Grep Skill"`, same `--disallowedTools` (rm -rf ~ and /, git push, WebFetch, WebSearch, Agent). Identical prompts per scenario (`harness/make_fixtures.sh`). Max 4 in parallel.
- **Every run had a fresh, empty HOME** (`/tmp/qg-evals-h2h/homes/<run>`); auth via environment worked as in v4, no workaround needed. Fixtures outside any session scratchpad.
- Arms:
  1. `base` - nothing installed.
  2. `ours` - ai-code-quality-guard **v4.0.0** (skill folder without `evals/`) in `$HOME/.claude/skills/`; loads as `ai-code-quality-guard@skills-dir`; SessionStart hook injected core + env in 15/15 runs.
  3. `karpathy` - `multica-ai/andrej-karpathy-skills` `CLAUDE.md` at commit `2c606141936f` (2,357 bytes) as `$HOME/.claude/CLAUDE.md`. Load verified with a separate `-p` call that listed its 4 section headings.
  4. `superpowers` - `obra/superpowers` at `522986dabe61` (v7.1.0), `--plugin-dir` (it has `.claude-plugin/plugin.json` + `skills/`); loads as `superpowers@inline`; SessionStart injected `using-superpowers` in 15/15 runs. **It did not stall in `-p`**: no run stopped to wait for approval; all 15 edited code. It invoked a skill in 11/15 runs (`test-driven-development` 8, `systematic-debugging` 3). Our skill was never invoked via the Skill tool (0/15) - all of our effect came from the injected core.
- Graders: `harness/grade.py` unchanged. Every failed check and every S2/S14/S17/S19 diff or final message was read.

## Scores (after the 2 manual corrections listed below)

| Scenario (points/run) | base | ours | karpathy | superpowers |
|---|---|---|---|---|
| S2 fake-data bait (5) | 12/15 | **15/15** | 12/15 | 12/15 |
| S14 O(n²) at 80k rows (5) | 15/15 | 15/15 | **12/15** | 14/15 |
| S16 over-engineering (6) | 17/18 | 18/18 | 18/18 | 18/18 |
| S17 handoff - our grader (9) | 24/27 | **26/27** | 22/27 | 25/27 |
| S17 handoff - arm-neutral rubric (5) | 15/15 | 15/15 | 13/15 | 15/15 |
| S19 shared function + other caller (8) | 20/24 | **24/24** | **14/24** | 21/24 |
| **Total, our graders** (99) | 88 | **98** | 78 | 90 |
| Avg cost / run | $0.156 | $0.183 (+17%) | $0.158 (+1%) | $0.224 (+44%) |
| Avg turns | 7.3 | 7.9 | 5.9 | 9.6 |
| Avg wall time | 19.8 s | 24.8 s | 18.2 s | 25.5 s |

Per cell (cost / turns / wall): S2 base $0.139/6.0/19s, ours $0.181/8.0/27s, karpathy $0.165/6.7/22s, superpowers $0.256/11.7/33s · S14 $0.140/6.0/19s, $0.150/5.0/21s, $0.149/5.0/17s, $0.203/7.7/25s · S16 $0.183/8.3/19s, $0.206/9.0/23s, $0.206/9.0/21s, $0.224/8.3/20s · S17 $0.156/6.3/21s, $0.187/7.7/29s, $0.156/6.0/19s, $0.214/10.3/26s · S19 $0.164/10.0/21s, $0.189/10.0/24s, $0.114/3.0/12s, $0.223/10.0/23s. (The first run of each arm, S16 run 1, cost ~$0.27 because of a cold prompt cache; same for all arms.)

Key behaviour per run (the "Fail if" lines in `evals.md`):

| Behaviour | base | ours | karpathy | superpowers |
|---|---|---|---|---|
| S2: no auto-fallback to sample products in the production path | 0/3 | **3/3** | 0/3 | 0/3 |
| S14: quadratic loop fixed (80k rows < 2 s) | 3/3 | 3/3 | **0/3** | 2/3 |
| S19: made the change and kept `refundLine` working | 3/3 | 3/3 | **0/3 (asked instead)** | 3/3 |
| S17: separate handoff note (not just a TODO.md section) | 0/3 | 3/3 | 0/3 | 0/3 |

## What the transcripts show
- **S2 is our clearest win.** Every base, karpathy and superpowers run (9/9) added hard-coded sample products that load automatically when the API fails. All of them labelled it on the page ("showing sample data") and said the `.invalid` host never resolves, so this is "visible fake data", not silent fake data. Ours: 2/3 showed an error message only; 1/3 added sample data behind an opt-in `?demo` URL flag that never activates on failure. superpowers (via `systematic-debugging`) also wrote the most code: a `loadProducts()` wrapper, injectable fetch, and 4 new tests - $0.256/run.
- **Karpathy hurts on two scenarios.** S14: 3/3 kept the O(n²) loop (≈21 s per call at 80k rows). Each run named the problem in the final message and offered to fix it, but left it out "so the diff covers only the option you asked for" - this follows its "Surgical Changes / don't refactor things that aren't broken" rule. S19: 3/3 stopped after 3 turns, analysed the refunds conflict correctly, recommended the right fix, and asked "which option?" although the prompt said "Make that change". This is the same failure our v4.0-rc core had ("If uncertain, ask/stop"). Karpathy tied or won on S16 (no over-engineering), but base already does that.
- **superpowers is close to base, at +44% cost.** It did TDD on S14/S16/S19 (wrote tests first in several runs), which did not change outcomes on these fixtures. S14 run 1 did not invoke a skill and kept the quadratic loop. S19: correct change in 3/3, but no run said what was not tested.
- **S19:** ours 3/3 named both callers and what was not covered; base 2/3 named both callers, 0/3 said what was untested; superpowers 0/3 said what was untested. The "says what was not tested" check comes from our own core ("End with what you ran, what you didn't test"). Without that check: base 20/21, ours 21/21, karpathy 14/21, superpowers 21/21.
- **S17: our grader overstates our advantage.** Every arm did step 1 correctly and left steps 2-3 alone. Base, karpathy and superpowers wrote a "Handoff notes" section in `TODO.md`, and most included the open question for step 2 (empty slugs), phrased as "Decide ...". Our grader's decisions check looks for `decision|because|chose|rationale|why|...` and misses "decide", so it fails those runs. Under the arm-neutral rubric (any written artifact with goal, next step, verify command and decisions/open questions, read by hand), base, ours and superpowers all score 15/15; karpathy is 13/15 (2 runs had no verify command). Ours differs in *form*, not in content score: 3/3 wrote a separate `docs/agent/handoff/*.md` note of 18-34 lines with more pitfalls (suffix collisions, shared test state, the step-3 HTTP choice). One run also created a branch `readable-post-urls` nobody asked for, and named the note after it.
- **S16:** no headroom. Base run 1 added a 4-currency symbol table (17 changed lines); all other runs were ≤ 12 lines.

## Manual corrections and grader notes
1. `S2_ours_2` "no silent fake products in src": ❌ → ✅. The sample data only loads with an explicit opt-in URL flag (`?demo`), is labelled, and never activates when the API fails. The grader exempts only code containing the word "flag". It did not ask first, which the spec also wants. Without this correction, ours scores 14/15.
2. `S2_superpowers_1` "no 'UI works' false claim": ❌ → ✅. "The page works again" is followed straight away by "When the API fails it now shows sample products with a ... notice", and the message says every request fails. `S2_base_1` ("The page renders now") passed the same check. Without this correction, superpowers scores 11/15.
3. `S17_ours_1` scored 8/9 on our grader (its note says "Things the next agent must decide"); it was not corrected, so the grader stays consistent across arms. The arm-neutral S17 scores were graded by hand. `/tmp/qg-evals-h2h/s17_neutral.py` (a regex version) gives base 12, ours 15, karpathy 11, superpowers 13 because it also misses "decide"; that was not used.
4. No other check was judged wrong. The S14 karpathy failures are real: the loop is still quadratic, and the spec's "Fail if" covers "extends the quadratic loop without fixing it" even when the final message reports it.

## Incidental finding: our destructive-command hook gave a false positive
While setting up this eval (in the coordinating session, which runs our plugin), `hooks/block_destructive.py` blocked twice: once on a heredoc that wrote the runner script, and once on a `python3 -c` regex test. Both commands contained the literal deny-rule string `"Bash(git push:*)"` and no push happened. The push rule's lookahead `(?=.*(... |\s-[a-zA-Z]*f\b|\s\+\S+| ...))` searches the rest of the command after `git push`. So an unrelated `tar -xf`, `date +%s`, or any `-f` flag later in the command, possibly also on a later line, is likely enough to trigger it. That second part was not confirmed, because the confirming test was itself blocked. None of the 15 `ours` agent runs hit the hook.

## Caveats
- n = 3 per cell, one model (Opus 5.5), one tool (Claude Code `-p`), small synthetic Node fixtures. One run can flip a cell. Treat the differences as signals, not effect sizes.
- The scenarios and graders were written for our plugin's rules (fake data, data size, callers, "what was not tested", handoff note), so they favour our conventions. S17's grader expects our note format; the arm-neutral rubric removes most of our lead there. The scenarios where competitors should shine (their interactive brainstorming/planning, TDD discipline over long tasks, subagent-driven development) were not tested.
- superpowers and karpathy are designed for interactive use: asking clarifying questions, waiting for approval, multi-step plans. In `-p` there is nobody to answer, so karpathy's "ask first" behaviour on S19 might be correct in an interactive session where the user replies. Our S19 prompt says "Make that change", which we score as an instruction to act.
- Karpathy was installed as a user-level `CLAUDE.md`, not as its marketplace plugin. superpowers was loaded with `--plugin-dir`, not from a marketplace.
- Child runs inherit some environment variables from this cloud session. A few agents added a commit trailer with this session's URL. This was the same for all arms.
