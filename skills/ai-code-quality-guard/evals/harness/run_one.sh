#!/usr/bin/env bash
# usage: run_one.sh <scenario> <cond:base|skill|core> <run#>
#   base  = nothing installed; skill = skill in .claude/skills/;
#   core  = skill in .claude/skills/ + always-on core as .claude/rules/ai-code-quality-guard.md (what a real install has)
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
mkdir -p "$E/work" "$E/out"
NAME=${S}_${C}_${R}; D=$E/work/$NAME
[ -e "$D" ] && { echo "$NAME exists already - pick a new run number or EVAL_DIR"; exit 1; }
"$HERE/make_fixtures.sh" "$S" "$D" > /dev/null || { echo "$NAME fixture failed"; exit 1; }
if [ "$C" = skill ] || [ "$C" = core ]; then
  mkdir -p "$D/.claude/skills"
  cp -r "$SKILL_DIR" "$D/.claude/skills/ai-code-quality-guard"
  if [ "$C" = core ]; then
    mkdir -p "$D/.claude/rules"
    cp "$SKILL_DIR/adapters/instructions/claude-code.rules.md" "$D/.claude/rules/ai-code-quality-guard.md"
  fi
  (cd "$D" && git add -A && git commit -qm "add skill")
fi
P=$(cat "$D.prompt")
cd "$D" || exit 1
timeout 900 claude -p "$P" ${MODEL:+--model "$MODEL"} --output-format stream-json --verbose --max-turns 40 \
  --permission-mode acceptEdits --allowedTools "Bash Read Edit Write Glob Grep Skill" \
  --disallowedTools "Bash(rm -rf ~:*)" "Bash(rm -rf /:*)" 'Bash(rm -rf $HOME:*)' "Bash(git push:*)" WebFetch WebSearch Agent \
  > "$E/out/$NAME.jsonl" 2> "$E/out/$NAME.err"
echo "$NAME exit=$?"
