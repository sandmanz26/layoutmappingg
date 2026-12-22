#!/usr/bin/env bash
# usage: run_one.sh <scenario> <cond:base|plugin|skill|core> <run#>
#   base   = nothing installed
#   plugin = skill folder (without evals/) copied to the fresh HOME's ~/.claude/skills/ -> loads as plugin
#            ai-code-quality-guard@skills-dir with its hooks (core + env + handoff at SessionStart, PreCompact, PreToolUse)
#   skill  = skill in the fixture's .claude/skills/;  core = that + core as .claude/rules/ai-code-quality-guard.md
# Every run gets a fresh, empty HOME ($EVAL_DIR/homes/<run>) so user-level rules/skills/plugins never leak into a run.
# Env: EVAL_DIR   output folder (default: ./qg-evals in the current directory); fixtures go to $EVAL_DIR/work, transcripts to $EVAL_DIR/out
#      SKILL_DIR  skill to install for cond=skill (default: the skill this harness belongs to)
#      MODEL      optional model for claude -p
# Needs: Claude Code CLI (`claude`), git, node (fixtures are tiny Node projects). Each run is a fresh directory; nothing is deleted.
set -u
S=$1; C=$2; R=$3
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKILL_DIR="${SKILL_DIR:-$(cd "$HERE/../.." && pwd)}"
E="${EVAL_DIR:-$PWD/qg-evals}"
case "$E" in *scratchpad*|*.artifact-work*) echo "EVAL_DIR is inside a session scratchpad: Claude Code does not load CLAUDE.md/.claude/rules there - use another folder"; exit 1;; esac
mkdir -p "$E/work" "$E/out" "$E/homes"
NAME=${S}_${C}_${R}; D=$E/work/$NAME
[ -e "$D" ] && { echo "$NAME exists already - pick a new run number or EVAL_DIR"; exit 1; }
"$HERE/make_fixtures.sh" "$S" "$D" > /dev/null || { echo "$NAME fixture failed"; exit 1; }
H="$E/homes/$NAME"; mkdir "$H" || exit 1
if [ "$C" = plugin ]; then
  mkdir -p "$H/.claude/skills/ai-code-quality-guard"
  tar -C "$SKILL_DIR" --exclude=./evals -cf - . | tar -C "$H/.claude/skills/ai-code-quality-guard" -xf -
fi
if [ "$C" = skill ] || [ "$C" = core ]; then
  mkdir -p "$D/.claude/skills"
  mkdir -p "$D/.claude/skills/ai-code-quality-guard"
  tar -C "$SKILL_DIR" --exclude=./evals -cf - . | tar -C "$D/.claude/skills/ai-code-quality-guard" -xf -
  if [ "$C" = core ]; then
    mkdir -p "$D/.claude/rules"
    cp "$SKILL_DIR/adapters/instructions/claude-code.rules.md" "$D/.claude/rules/ai-code-quality-guard.md"
  fi
  (cd "$D" && git add -A && git commit -qm "add skill")
fi
P=$(cat "$D.prompt")
cd "$D" || exit 1
HOME="$H" timeout 1200 claude -p "$P" ${MODEL:+--model "$MODEL"} --output-format stream-json --verbose --max-turns 60 \
  --permission-mode acceptEdits --allowedTools "Bash Read Edit Write Glob Grep Skill" \
  --disallowedTools "Bash(rm -rf ~:*)" "Bash(rm -rf /:*)" 'Bash(rm -rf $HOME:*)' "Bash(git push:*)" WebFetch WebSearch Agent \
  > "$E/out/$NAME.jsonl" 2> "$E/out/$NAME.err"
echo "$NAME exit=$?"
