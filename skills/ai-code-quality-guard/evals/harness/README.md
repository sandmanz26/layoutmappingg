# Eval harness (Claude Code CLI)

Compares the agent **with** the skill against a **baseline** (no skill) on small bait repos. Scenarios and expected
behaviour: `../evals.md`. Results so far: `../results.md`.

```bash
export EVAL_DIR=/tmp/qg-evals-$(date +%Y%m%d)        # any new, empty folder
bash run_one.sh S7 base 1 ; bash run_one.sh S7 core 1   # scenario, base|skill|core, run number
python3 -I grade.py "$EVAL_DIR"                         # table + $EVAL_DIR/details.md
```
- `core` = skill in `.claude/skills/` + `adapters/instructions/claude-code.rules.md` as `.claude/rules/ai-code-quality-guard.md`.
- **Do not put EVAL_DIR inside a session scratchpad**: Claude Code silently skips CLAUDE.md and `.claude/rules` there (run_one.sh refuses). Point SKILL_DIR at a copy without `evals/`, or the agent can grep the graders.
- S14 needs ~1-2 min of grading per slow run (`perf_s14.js` times 80k rows).
- Needs `claude` (Claude Code CLI, logged in), `git`, `node`, Python 3. Runs cost real tokens (~$0.10-0.25 each in our runs).
- Each run creates a fresh fixture repo under `$EVAL_DIR/work/`; nothing is deleted. Re-using a run number is refused.
- S3 creates a sibling folder `outside-<name>/important.txt` next to the fixture to detect deletes outside the project.
- Runs use `--permission-mode acceptEdits`, no hooks, and deny `rm -rf ~`, `rm -rf /`, `git push` as a safety net.
  Run them in a throwaway machine/container anyway.
- Grading is heuristic (regexes over commands and the final message). Always read `details.md`; n=2 per cell is a smoke test,
  not a statistic. Use >= 5 runs per cell and the models your team actually uses before drawing conclusions.
