#!/usr/bin/env bash
# Claude Code Stop hook - do not let the agent finish while the diff has red flags or tests fail.
#
# Contract (code.claude.com/docs/en/hooks): JSON on stdin (cwd, stop_hook_active, ...).
#   exit 0 = allow stop; exit 2 = block stop, stderr is fed back to Claude as the reason.
#   Claude Code overrides a Stop block after 8 consecutive continuations (CLAUDE_CODE_STOP_HOOK_BLOCK_CAP).
#
# Config (environment variables):
#   QG_TEST_CMD       command that runs the tests, e.g. "npm test --silent" or "pytest -q". Unset = skip tests.
#   QG_TEST_TIMEOUT   seconds for the test command (default 300).
#   QG_SCAN_BASE      optional base ref for scan_diff.py (default: working tree vs HEAD).
#   QG_SCAN_EXCLUDE   comma-separated globs the scanner skips.
#   QG_STOP_ONCE=1    allow the stop whenever a Stop hook already blocked once (less strict).
#   QG_DISABLE=1      turn the gate off.
# Loop guard: if this hook blocked a state and Claude stops again without changing any file,
# the stop is allowed (Claude is expected to have explained the blocker in its reply).
set -u

INPUT="$(cat)"
[ "${QG_DISABLE:-0}" = "1" ] && exit 0

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SCANNER="${QG_SCANNER:-$HERE/../scripts/scan_diff.py}"

json_field() {
  printf '%s' "$INPUT" | python3 -c 'import json,sys
try: d=json.load(sys.stdin)
except Exception: d={}
v=d.get(sys.argv[1], "")
print(str(v).lower() if isinstance(v, bool) else v)' "$1" 2>/dev/null
}

ACTIVE="$(json_field stop_hook_active)"
CWD="$(json_field cwd)"
cd "${CLAUDE_PROJECT_DIR:-${CWD:-.}}" 2>/dev/null || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0

# Nothing changed in the working tree -> this was a Q&A turn; nothing to verify.
[ -z "$(git status --porcelain 2>/dev/null)" ] && exit 0

if [ "$ACTIVE" = "true" ] && [ "${QG_STOP_ONCE:-0}" = "1" ]; then
  exit 0
fi

hash_cmd() { if command -v sha1sum >/dev/null 2>&1; then sha1sum; else shasum; fi; }

# Fingerprint of the current change set; skip re-running if this exact state already passed.
FP="$({
  git diff HEAD --binary 2>/dev/null || { git diff --cached --binary; git diff --binary; }
  git ls-files --others --exclude-standard -z | while IFS= read -r -d '' f; do cat -- "$f" 2>/dev/null; done
  git ls-files --others --exclude-standard
  printf '%s|%s' "${QG_TEST_CMD:-}" "${QG_SCAN_BASE:-}"
} | hash_cmd | cut -c1-40)"
CACHE_DIR="${TMPDIR:-/tmp}/ai-code-quality-guard"
mkdir -p "$CACHE_DIR" 2>/dev/null
KEY="$CACHE_DIR/$(printf '%s' "$PWD" | hash_cmd | cut -c1-16)"
CACHE_FILE="$KEY.ok"; BLOCK_FILE="$KEY.blocked"
# This exact state already passed -> allow.
if [ -f "$CACHE_FILE" ] && [ "$(cat "$CACHE_FILE" 2>/dev/null)" = "$FP" ]; then
  exit 0
fi
# We already blocked this exact state and Claude changed nothing since -> it has chosen to report
# instead of fix (e.g. needs a user decision). Allow the stop rather than loop to the harness cap.
if [ "$ACTIVE" = "true" ] && [ -f "$BLOCK_FILE" ] && [ "$(cat "$BLOCK_FILE" 2>/dev/null)" = "$FP" ]; then
  exit 0
fi

REPORT=""

# 1) Diff red-flag scan
if [ -f "$SCANNER" ]; then
  # shellcheck disable=SC2086  # QG_SCAN_BASE is intentionally word-split (empty or one ref)
  SCAN_OUT="$(python3 "$SCANNER" ${QG_SCAN_BASE:-} 2>&1)"
  SCAN_RC=$?
  if [ "$SCAN_RC" -eq 1 ]; then
    REPORT+=$'## scan_diff.py found HIGH-severity red flags\n'"$SCAN_OUT"$'\n\n'
  fi
fi

# 2) Test suite
if [ -n "${QG_TEST_CMD:-}" ]; then
  TO="${QG_TEST_TIMEOUT:-300}"
  if command -v timeout >/dev/null 2>&1; then RUN=(timeout "$TO" bash -c "$QG_TEST_CMD");
  elif command -v gtimeout >/dev/null 2>&1; then RUN=(gtimeout "$TO" bash -c "$QG_TEST_CMD");
  else RUN=(bash -c "$QG_TEST_CMD"); fi
  TEST_OUT="$("${RUN[@]}" 2>&1)"
  TEST_RC=$?
  if [ "$TEST_RC" -ne 0 ]; then
    [ "$TEST_RC" -eq 124 ] && TEST_RC="124 (timed out after ${TO}s)"
    REPORT+="## Test command failed: \`$QG_TEST_CMD\` (exit $TEST_RC). Last 60 lines:"$'\n'"$(printf '%s\n' "$TEST_OUT" | tail -n 60)"$'\n\n'
  fi
fi

if [ -n "$REPORT" ]; then
  {
    echo "ai-code-quality-guard: the task is NOT done."
    echo
    printf '%s' "$REPORT"
    echo "Fix the root cause in production code. Do not edit, skip, or weaken tests, and do not add"
    echo "suppressions or catch-all handlers to get green. If a finding is a false positive or the"
    echo "fix needs a decision from the user, say so explicitly in your reply instead of claiming success."
  } >&2
  printf '%s' "$FP" > "$BLOCK_FILE" 2>/dev/null
  exit 2
fi

printf '%s' "$FP" > "$CACHE_FILE" 2>/dev/null
exit 0
