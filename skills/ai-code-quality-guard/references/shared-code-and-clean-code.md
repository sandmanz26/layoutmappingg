# Shared code (no overrides) and clean code

Why: the best-documented "override" failure is whole-file regeneration that silently drops working code (a 110-line Makefile cut to 31 lines with targets "removed as deprecated"; +490/-490 diffs for small edits; JavaDoc lost in refactors - Cursor forum reports, 2026). Next: stale reads and parallel agents overwriting each other, shared components changed for one caller, re-created utilities ("formatCurrency recreated 11 times... it never looked"), and CSS escalation. For cleanliness, review data shows AI PRs carry ~1.7x the issues of human PRs with readability/naming inconsistency the largest gap (CodeRabbit, vendor, 2025); duplicated blocks keep rising while moved/refactored code falls (GitClear, vendor, 2025-26); more lines correlate with more smells (arXiv 2605.02741). Prompts alone fix little - pair the rules with the scanner, linters and CI.

## 1. Changing shared code: 6 steps
```
1. Classify: is the target used outside the place you work on? (exported; in components/ui, shared/,
   lib/, design-system; base class; DB schema; global CSS; config)
   -> git grep -nw <Name> (or LSP "find references"); also string uses (class names, route names, keys,
      reflection/DI registrations).
2. If used elsewhere, prefer in this order:
   a. use it as-is (existing props/slots/children/className/variant?)
   b. compose/wrap at the call site (local wrapper, styled extension, documented extension point)
   c. add an OPTIONAL prop/variant/parameter whose default keeps today's behaviour
   d. change existing behaviour/API/defaults only when the task asks -> update every caller, say so
3. Edit in place: re-read the file now (people and other agents change it); targeted edits; keep existing
   props, comments, a11y attributes and edge-case branches.
4. Verify beyond the file: typecheck + tests for the whole repo; for UI render the component and at
   least one other consumer (or visual regression, e.g. Playwright toHaveScreenshot).
5. Review your own diff: exports removed or renamed? props removed? defaults changed? file mostly
   rewritten? -> justify or undo. (scan_diff.py: file-rewritten, file-shrunk, export-removed.)
6. Report: "Shared code changed: <name>; callers checked: <n> (<how>); behaviour change: none | <what>".
```
Parallel agents: one git worktree or branch per agent; never `git stash`, `reset --hard` or `checkout -- .` in a tree someone else is using.

## 2. Override forms and the fix
| Form | Looks like | Do instead |
|---|---|---|
| Regeneration | Write the whole file for a 3-line change; comments/targets/branches vanish | Targeted edits; if a rewrite is really needed, diff removed vs added and list what was dropped |
| Stale overwrite | Your write undoes someone's newer change | Re-read right before editing; worktree per agent |
| Shared change for one caller | Default colour/size/return value changed for "the checkout page" | Optional prop/variant, or style locally |
| Duplicate | `Button2.tsx`, `NewCard`, `formatMoney` next to `formatCurrency` | Search name *and* synonyms first; extend the original |
| CSS escalation | `!important`, id selectors, deeper nesting, `z-index: 9999`, inline styles bypassing tokens | Fix order/specificity at the source; use a variant/modifier class or design token |
| Vendor patch | edits under node_modules/, vendor/, site-packages/; monkey-patching internals | Config/extension point, upgrade, or a reported issue |
| Removed export | public function/class/type renamed or deleted, callers elsewhere | Keep a deprecated alias or update all callers in the same change |

## 3. CSS rules (stylelint names verified on stylelint.io)
`declaration-no-important`, `keyframe-declaration-no-important`, `selector-max-specificity` (e.g. `"0,2,0"`), `selector-max-id`, `selector-max-compound-selectors`, `selector-max-universal`, `selector-no-qualifying-type`, `color-no-hex` / `color-named`, `declaration-property-value-disallowed-list` (e.g. ban large `z-index`), `no-duplicate-selectors`, `declaration-block-no-duplicate-properties`. Token enforcement plugins exist (oxlint-tailwindcss `no-hardcoded-colors`/`no-arbitrary-value`, Atlassian `ensure-design-token-usage`). Tailwind's `!` important modifier has no standard lint rule - review for it.

## 4. Clean-code checklist (relative to the repo, not an abstract ideal)
- [ ] Reused instead of re-created: searched the helper/component name *and* a synonym (formatCurrency / formatMoney / price).
- [ ] Matches the nearest sibling file: naming case, file layout, import style, error/logging pattern, test style.
- [ ] The repo's configured formatter/linter ran on changed files; reformatting of untouched lines reverted; no new suppressions (SKILL.md rule 11). Repo has no formatter? Match the file; don't introduce one unasked.
- [ ] No commented-out code, leftover debug output, `TODO` without an owner/issue, or comments that restate the code. Comments say *why*.
- [ ] New functions stay within the repo's complexity/length limits, or are not longer/branchier than their neighbours.
- [ ] Named constants for domain numbers where the codebase does so; not for 0/1/indexes.
- [ ] No single-use abstraction, and no 300-line function either: extract only to remove duplication or name a concept.
- [ ] The diff holds only lines the task needed: no renames, re-ordering or style moves in untouched code.

## 5. Linter rules worth knowing (names verified in official docs, Dec 2026)
| Ecosystem | Complexity/length | Noise |
|---|---|---|
| ESLint (JS/TS) | `complexity`, `max-lines-per-function`, `max-depth`, `max-params`, `max-statements` | `no-console`, `no-unused-vars`, `no-warning-comments`, `no-duplicate-imports` |
| Ruff (Python) | `C901`, `PLR0912` (branches), `PLR0915` (statements) | `T201` print, `ERA001` commented-out code, `F401` unused import, `PLR2004` magic value |
| golangci-lint (Go) | `gocyclo`, `gocognit`, `funlen`, `nestif` | `dupl` (duplicates), `mnd` (magic numbers) |
| Duplicates (any) | jscpd `--min-tokens 50 --threshold <pct>`; PMD CPD `--minimum-tokens 100` | gate on *new* duplication, not the legacy total |
Use only rules the repo already configures; adding lint config is a team decision (actions/setup.md).

## 6. What the scanner flags (MEDIUM, look and justify)
`file-rewritten` (existing file >= 40 lines, >= 60% deleted and >= 60% added) · `file-shrunk` (>= 30 lines and >= 50% removed, < 20% added) · `export-removed` (exported/public symbol gone from the file; JS/TS, Python, Go, Java/C#/Kotlin, Rust basic patterns - re-exports and multi-line declarations are missed) · `css-important` · `duplicate-component` (`Name2`/`NameNew`/`NameV2`/`NameCopy`/`NameFinal`/`NameOld` next to `Name`, or a new PascalCase component file whose name already exists) · `debug-print`, `placeholder` (existing).
