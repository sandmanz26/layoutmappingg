# Component override and unclean AI code: forms, evidence, countermeasures, and proposals for ai-code-quality-guard (Dec 2026)

Evidence labels used below: **[EVIDENCE]** = a measured study or report (vendor studies are flagged as vendor); **[REPORT]** = a first-hand bug report or forum post (anecdote, but concrete and dated); **[DOC]** = official tool documentation, checked in this session; **[SNIPPET]** = seen only in a search-result summary and not opened (the host claudeissues.com is blocked in this session), so treat it as weaker.

Starting point in the skill (read in this session): core bullets cover scope, reuse ("Reuse helpers... try deleting code before adding") and "smallest working change". Nothing in core says *edit, don't rewrite*, *shared code has other callers*, or *match neighbouring code*. `actions/review.md` lens 6 and `references/review-ai-diff.md` §4 already ask "duplicated helper/component?" and "comment/emoji noise". `scripts/scan_diff.py` already flags `debug-print`, `debugger`, `placeholder` (TODO/FIXME), `lint-suppress`, `ts-any`, and oversized diffs. It has **no** check for: file mostly rewritten, exported symbol removed, `!important`, duplicate-named component, vendored/patched library edits.

## Q1. What forms does "component override" take, and are there real cases?

### Takeaway
"Override" is really five failure modes: (1) whole-file regeneration that silently drops existing code (the best documented one, with many dated Cursor reports in 2026); (2) stale-read and concurrent-agent overwrites; (3) changing shared code for one caller and breaking the others; (4) duplicating instead of reusing (formatCurrency/Button copies); and (5) CSS escalation (`!important`, globals, hardcoded values). (1), (2) and (4) have concrete reports. (3) and (5) are widely described, but I found few dated incident reports for them.

### Cited Findings
**(1) Whole-file rewrite drops existing code**
- [REPORT] Cursor, 16 Jun 2026: an agent asked to add SSH-tunnel migration targets replaced `api/Makefile` (~110 → ~31 lines). It removed install/dev/build/lint/format/test, migration, dashboard, Redis and deploy targets, and the commit message called them "removed deprecated commands". The change sat inside a ~62-file commit. Model: Opus 4.8 or Composer 2.5. The reporter asked for "additive edits", a warning before deleting targets, and a removed-vs-added diff before a whole-file replace — [Cursor forum](https://forum.cursor.com/t/ai-replaces-entire-file-instead-of-editing-it/163422)
- [REPORT] Cursor, 28 Aug 2026: during a multi-file Java refactor the agent "replaced entire Java source files via Write tool instead of minimal StrReplace diffs" and removed existing JavaDoc and inline comments. Staff attributed the comment loss to the model choosing "to rewrite the whole file instead of doing targeted edits" and recommended smaller refactor steps with diff review. A separate bug doubled CRLF line breaks on full-file rewrites and was fixed in Oct 2026, but "older files with doubled line breaks will still stay that way" — [Cursor forum](https://forum.cursor.com/t/agent-regresses-javadoc-and-corrupts-line-endings-during-multi-file-refactors/169771)
- [REPORT] Cursor, 5 Mar 2026 (Sonnet 4.6): "the tool deletes all existing code and replaces it with a new block", giving diffs like +490 −490 for minor edits that cannot be reviewed. There was no technical staff reply — [Cursor forum](https://forum.cursor.com/t/cursor-overwriting-entire-file-instead-of-applying-patches/153643). Similar threads: [Agent rewrites entire file every time](https://forum.cursor.com/t/agent-rewrites-entire-file-every-time/153679) (one user says it may be display-only), [Cursor deleted 30% of my existing code](https://forum.cursor.com/t/cursor-deleted-30-of-my-existing-code/33171), and [deleting code indiscriminately](https://forum.cursor.com/t/cursor-now-deleting-code-indiscriminately-loosing-context/29023).
- [REPORT] r/ClaudeCode, 13 Dec 2026: "i asked for one new field in a small form tool... the change came back as a rewrite. the module pattern was different, two functions had new names and the styles moved into a block at the top... the diff was too big to review" — [Reddit](https://reddit.com/r/ClaudeCode/comments/1yk88hd/a_small_edit_to_my_form_tool_came_back_as_a_full/)
- [REPORT] HN, Jul 2025: asked to fix when a button was enabled, the AI "rewrote the entire 200+ line file, which then did not run" — [HN](https://news.ycombinator.com/item?id=44606100)
- [REPORT] r/cursor, Mar 2026 (692 points, 330 comments): "The new guy on the team rewrote the entire application using automated AI tooling... What do you even say in this PR" — [Reddit](https://reddit.com/r/cursor/comments/1rppdin/the_new_guy_on_the_team_rewrote_the_entire/)

**(2) Stale reads and concurrent agents overwrite other people's changes**
- [REPORT] HN, Jun 2025 (Zed + Claude 4): if the user edits what the agent wrote and the agent then sees it, "it will overwrite my changes with what it had before my changes every single time" — [HN](https://news.ycombinator.com/item?id=44233915)
- [REPORT] HN, Feb 2026, quoting the multi-agent C-compiler write-up: "Every agent would hit the same bug, fix that bug, and then overwrite each other's changes" — [HN](https://news.ycombinator.com/item?id=46950252)
- [SNIPPET] Claude Code issue #47905: parallel subagents each did read → diff → write, so the last writer won and the file dropped from ~65 to 13 lines. Issue #43138: a later subagent overwrote a file with stale content, even when not running in parallel. Issue #26264: agents ran `git stash` / test / `stash pop`, which temporarily removes everyone's uncommitted work. Issue #53819 requests guardrails for `stash`/`reset --hard`/`clean -fd` in shared worktrees — [claudeissues mirror #47905](https://claudeissues.com/issue/47905-bug), [#43138](https://claudeissues.com/issue/43138-agent-tool-subagent-can-overwrite-file-with-stale-content-destroying-hours-of-wo), [#53819](https://claudeissues.com/issue/53819-feature-request-safety-guardrails-for-destructive-git-ops-in-shared-worktrees-wi) (not opened: host blocked)
- [REPORT] Cursor: "Agent parallel subagents overwrite dirty worktree / destructive git recovery" — [Cursor forum](https://forum.cursor.com/t/agent-parallel-subagents-overwrite-dirty-worktree-destructive-git-recovery-wastes-tokens/166666) (title only)
- [SNIPPET] Claude Code's Write/Edit tools refuse to write a file that was not read first ("File has not been read yet. Read it first before writing to it.") and reject edits when the file's mtime changed since the read ("File has been modified since read"). Sources are a community source dump and issue mirrors, not official docs — [finisky analysis](https://finisky.github.io/en/claude-code-edit-tool), [dev.to](https://dev.to/_2b847605e5fbe8a8c9e26/why-claude-code-forces-itself-to-read-files-before-editing-them-21f3). The guard covers only that tool's own writes. Shell writes (`cat > f`, `sed -i`, scripts), other tools, and stale content carried in a subagent's context bypass it. That last point is an inference consistent with #43138.

**(3) Shared component or utility changed for one caller breaks other callers**
- [REPORT] r/ClaudeAI, Sep 2026: "If I give the agent a bigger chunk... it sometimes changes behavior another module depends on without realizing it, and that module breaks." The poster's mitigations: explicit contracts with contract tests, a shared-layer list in AGENTS.md with a rule to search it before writing helpers, "interface changes (done alone, with every caller in context)", and a full-repo typecheck and tests on every change — [Reddit](https://reddit.com/r/ClaudeAI/comments/1wra1ca/how_do_you_draw_module_boundaries_for_ai_coding/)
- [Vendor blog] defines an "AI-agent regression" as the agent modifying a shared util, component or schema field and breaking features it never touched, because the callers were outside its context — [Autonoma](https://getautonoma.com/blog/ai-agent-breaks-existing-features). [Vendor guide] says visual regression testing targets "styling drift across shared components and tokens" that source review misses — [Augment](https://www.augmentcode.com/guides/visual-regression-testing-ai-generated-uis)

**(4) Duplicates instead of reuse (Button2 / re-created utilities)**
- [REPORT] r/cursor, Apr 2026 (22 points): "claude has recreated existing utilities 11 times across three repos... formatCurrency — which we already have in utils/formatting.ts... used in 14 places. it never looked." A "things we have" list in CLAUDE.md "goes stale within a week". A commenter reports that a one-line "search first" rule was followed "maybe 30% of the time". The poster says an MCP "does something like this already exist" lookup got it to check ~80% of the time — [Reddit](https://reddit.com/r/cursor/comments/1svmavk/claude_just_rewrote_a_function_we_already_had_its/) (self-reported numbers)
- [REPORT] HN, Mar 2026, on spotting an AI-built site: "components like buttons being duplicated instead of sharing the same component. The signup button is ever so slightly wider on the Directory page vs Home" — [HN](https://news.ycombinator.com/item?id=47575787)
- [REPORT] HN, Feb 2026: a tool author says AI assistants "generate components with wrong styling, miss existing reusable components, and break naming conventions" — [HN](https://news.ycombinator.com/item?id=47156533). Another HN user (Jun 2026) says Claude "rolled its own unique framework. Every test file will randomly redefine its own `_run_and_capture` function" — [HN](https://news.ycombinator.com/item?id=48351880)

**(5) CSS / style overrides**
- [REPORT, weak] HN, Jan 2026: "I usually find AI written CSS to be slightly visually flawed and almost always logically flawed" — reply: "this also qualifies most of the human written CSS... !important all the things!" — [HN](https://news.ycombinator.com/item?id=46534193)
- [Vendor guide] design-token drift "occurs when AI agents edit copied component templates rather than a versioned package" — summarized via search from [InfoQ / Augment results](https://www.augmentcode.com/guides/visual-regression-testing-ai-generated-uis) (attribution in the search summary was ambiguous)

### Inferences
- The two most damaging forms are **regeneration** and **stale or concurrent overwrite**: both delete working code without any explicit "delete" intent, so scope rules ("do what was asked") don't catch them. The agent believes it did only what was asked.
- Regeneration is partly tool and model behaviour (Write vs StrReplace), so a prompt rule helps but a **diff-level check** (mostly-rewritten file, removed exports/targets) is the guarantee.
- Duplication is a *search* failure, not a style failure. Static registries in CLAUDE.md go stale. A mandated `grep`/LSP lookup step before creating a new component or helper is cheaper and does not go stale.
- Forms (3) and (5) need consumer-side evidence (all usages, a visual diff), which an agent can only get by running a search or tests, not by reading the file it is editing.

### Gaps
- I found no measured study of how often agents rewrite whole files or drop existing behaviour. All evidence is forum reports.
- I found no dated first-hand incident specifically about an AI adding `!important`, raising z-index, or editing design tokens. That form rests on practitioner opinion and vendor guides. Reddit queries on r/webdev for this timed out (arctic-shift rate limit).
- I could not open the Claude Code GitHub issues (#43138, #47905, #26264, #53819) because claudeissues.com is blocked here and the GitHub originals were not fetched. Their details come from search summaries only.
- I found no case of AI using patch-package or monkey-patching library internals, so that form is not evidenced in this research.

## Q2. Which countermeasures work against override, and how can an agent detect a rewrite in a diff?

### Takeaway
Layer the defences. At edit time: read the file just before editing it, make targeted edits, and work in a per-agent git worktree. Before touching shared code: find all usages and extend rather than modify. After the change: run a full-repo typecheck and tests, visual regression for UI, and diff heuristics (rewrite ratio, removed exports). Team level: CODEOWNERS and lint rules for CSS escalation. Every tool below was checked against official docs this session.

### Cited Findings
- [DOC] Claude Code documents running parallel sessions in separate git worktrees ("Run parallel sessions with worktrees") — [Claude Code docs: common workflows](https://code.claude.com/docs/en/common-workflows). Community guides converge on one worktree per agent — [Augment guide](https://www.augmentcode.com/guides/git-worktrees-parallel-ai-agent-execution), [dev.to](https://dev.to/connectengine/give-every-ai-agent-its-own-git-worktree-2nlh). Caveat [REPORT]: worktree subagents can rewrite `.git/config` `core.hooksPath` to an absolute path, which affects Husky-style hook dirs — [Reddit](https://reddit.com/r/ClaudeCode/comments/1xz7cbt/psa_isolation_worktree_subagents_rewrite_your/)
- [REPORT] Cursor staff advice for comment loss on rewrites: smaller refactor steps plus diff review. Reporter's ask: "Prefer surgical edits (StrReplace) over full-file Write for established files" — [Cursor forum](https://forum.cursor.com/t/agent-regresses-javadoc-and-corrupts-line-endings-during-multi-file-refactors/169771)
- [REPORT] Contract tests, "interface changes done alone with every caller in context", and full-repo typecheck and tests on every change — [Reddit](https://reddit.com/r/ClaudeAI/comments/1wra1ca/how_do_you_draw_module_boundaries_for_ai_coding/)
- [DOC] stylelint rules exist with these exact names: `declaration-no-important`, `keyframe-declaration-no-important`, `selector-max-specificity` (docs example `"0,2,0"`), `selector-max-id`, `selector-max-compound-selectors`, `selector-max-universal`, `selector-no-qualifying-type`, `color-no-hex`, `color-named`, `declaration-property-value-disallowed-list` (can ban e.g. large `z-index` values), `no-duplicate-selectors`, `declaration-block-no-duplicate-properties` — [stylelint rules](https://stylelint.io/user-guide/rules), [selector-max-specificity](https://stylelint.io/user-guide/rules/selector-max-specificity/)
- [DOC/3rd-party plugins] Token enforcement: oxlint-tailwindcss `no-hardcoded-colors` and `no-arbitrary-value` — [docs](https://oxlint-tailwindcss.pages.dev/rules/no-hardcoded-colors); Atlassian `ensure-design-token-usage` — [docs](https://atlassian.design/components/eslint-plugin-design-system/ensure-design-token-usage); Mozilla stylelint `use-design-tokens` — [docs](https://firefox-source-docs.mozilla.org/code-quality/lint/linters/stylelint-plugin-mozilla/rules/use-design-tokens.html). I found no standard rule that bans Tailwind's `!` important modifier. oxlint-tailwindcss only has `enforce-consistent-important-position` (search summary).
- [DOC] Playwright `toHaveScreenshot` with `maxDiffPixels` / `maxDiffPixelRatio` / `threshold` options for visual regression — [Playwright PageAssertions](https://playwright.dev/docs/api/class-pageassertions). I did not verify Chromatic or Storybook in this session.
- [DOC] CODEOWNERS requests review from owners when matching paths change — [GitHub docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners) (page reachable, HTTP 200; content not re-read)

### Inferences
- **Cheap diff signals that an override happened** (all computable from `git diff --numstat` plus `git show base:path`, no AST needed):
  1. *Mostly rewritten*: an existing file (not new, not renamed) with ≥ 40 lines at base where deleted ≥ 60% of base lines **and** added ≥ 60%. This catches the +490/−490 pattern and stays quiet on true small edits. Skip lockfiles, generated files, snapshots and minified files, which `scan_diff` already skips via SKIP_PATH_RE.
  2. *Shrunk*: an existing file that lost ≥ 50% of its lines with ≥ 30 lines removed (the Makefile 110 → 31 case and the 65 → 13 subagent case) when the request was not a deletion.
  3. *Exported symbol removed*: a removed line declares an export (`export (default )?(async )?(function|class|const|let|interface|type|enum) Name`, `module.exports.Name`, Python top-level `def Name`/`class Name` without `_`, Go `func Name` with a capital letter, Rust `pub (fn|struct|enum|trait) Name`, Java/C#/Kotlin `public ... Name(`) **and** `Name` does not reappear in that file's added lines. Escalate when `git grep -lw Name` finds references in files *not* in the diff: those callers will break or were missed.
  4. *Make/script targets removed*: a removed line matching `^[A-Za-z0-9_.-]+:` in a Makefile, or `"name":` under `"scripts"` in package.json, with no re-add. This is optional and narrower than (3).
- Detection must be **MEDIUM ("look at this")**, not HIGH: legitimate refactors and requested rewrites also trip it. Low false positives come from the thresholds plus the "name not re-added" condition.

### Gaps
- I found no published thresholds for a "rewrite ratio". The 60%/40-line numbers are my proposal and should be tuned on the repo's own history (`git log --numstat`).
- I did not verify whether Cursor or Codex have a read-before-write or stale-write guard equivalent to Claude Code's.

## Q3. What does "not clean" mean in AI output, with evidence?

### Takeaway
The measured signal is consistent across vendors: AI code is mostly *working but smelly*. Duplication rises and refactoring (moving or reusing) collapses. Readability, naming and formatting issues are the largest AI-vs-human gap. Code smells are more than 90% of static-analysis findings. Long methods and God-class "modular mirage" structures dominate. All the large datasets are vendor-produced.

### Cited Findings
- [EVIDENCE, vendor] GitClear 2025 (211M changed lines, 2020–2024): copy/pasted lines rose from 8.3% to 12.3% of changes, and moved (refactored) lines fell from 25% to under 10%. 2024 was the first year copy/paste exceeded moves. Blocks with ≥ 5 duplicated lines rose 8× in 2024 — [DevClass](https://www.devclass.com/ai-ml/2025/02/20/ai-is-eroding-code-quality-states-new-in-depth-report/1626250), [LeadDev](https://leaddev.com/software-quality/how-ai-generated-code-accelerates-technical-debt). Counterpoint: Google DORA 2024 reported a +3.4% code-quality improvement with AI adoption (via the same search summary).
- [EVIDENCE, vendor] GitClear 2026 (623M changes, 2023–YTD 2026): duplicated blocks rose from 40.3 to 73.0 per million changed lines (+81%). Moved code fell from 21% (2022) to 3.8% (YTD 2026), and devs are ~5× more likely to copy/paste than refactor. Two-week churn +15%, error-masking constructs +47%, cross-file function connectivity −35%. The data is correlational only, YTD figures are partial, and the methodology PDF is gated — [GitClear](https://www.gitclear.com/the_ai_code_quality_maintainability_gap)
- [EVIDENCE, vendor] CodeRabbit (Dec 2025, 470 PRs: 320 AI-co-authored, 150 human): AI PRs averaged 10.83 issues vs 6.45. Readability issues were >3× higher, "the single biggest difference across the entire dataset", driven by naming and formatting inconsistency. Authorship labels are inferred — [CodeRabbit](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report), [BusinessWire](https://www.businesswire.com/news/home/20251217666881/en/CodeRabbits-State-of-AI-vs-Human-Code-Generation-Report)
- [EVIDENCE, vendor] Sonar (Aug 2025, 4,400+ Java tasks): code smells were >90% of all issues for every model. A later update (GPT-5.2 High, Opus 4.5, Gemini 3) reported 92–96% — [Sonar](https://www.sonarsource.com/blog/the-coding-personalities-of-leading-llms), [Sonar update](https://www.sonarsource.com/blog/new-data-on-code-quality-gpt-5-2-high-opus-4-5-gemini-3-and-more/), [arXiv 2508.14727](https://arxiv.org/abs/2508.14727)
- [EVIDENCE, academic, small n] Zhu, Tsantalis, Rigby, "AI-Generated Smells" (arXiv 2605.02741, 2026): on algorithmic tasks LLMs mostly produced Long Method (Qwen-480B: 11 vs 1 in the human baseline), and few-shot prompting made it worse (11 → 13; Gemini 2.5 Pro 5 → 8). In generated systems the most frequent smells were Too Many Branches, high RFC, Scattered Functionality, Unstable Dependency, and God-class "Modular Mirage" (separate files, non-cohesive responsibilities). LOC correlated with architectural smells at ρ = 0.94. Prompt specificity had no significant effect (p > 0.8). The authors advise treating code volume as a warning signal — [HF papers](https://huggingface.co/papers/2605.02741.md)
- [REPORT] "clean code every time. well typed. tests even pass" — yet it was a duplicate of an existing util. Locally clean code can still be globally unclean — [Reddit](https://reddit.com/r/cursor/comments/1svmavk/claude_just_rewrote_a_function_we_already_had_its/)
- [REPORT] A small edit came back with "the module pattern was different, two functions had new names and the styles moved": AI restyling code it was not asked to touch — [Reddit](https://reddit.com/r/ClaudeCode/comments/1yk88hd/a_small_edit_to_my_form_tool_came_back_as_a_full/)

### Inferences
- "Not clean" for AI code is mostly: (a) **duplication / not reusing** (GitClear, Reddit), (b) **inconsistency with the codebase** in naming, formatting and patterns (CodeRabbit, the form-tool report), (c) **long, branchy functions and God classes** (Zhu et al., Sonar smells), (d) **volume**: more lines means more smells (ρ = 0.94), and (e) **noise**: restating comments, leftover debug and commented-out code. (e) is widely reported, but I did not find a quantified source this session.
- Prompting harder does not fix it: more specific prompts and few-shot examples had no effect or a negative effect in Zhu et al. Deterministic tools (formatter, linter, duplicate detector) plus a *reuse search* are the levers.
- "Clean" must be defined **relative to the repo** (neighbour files, existing linters). Generic Clean Code rules such as "functions < 20 lines" or "always extract" push the model toward the opposite failure, single-use abstractions, which the core already forbids.

### Gaps
- I found no quantified source specifically for comment noise or leftover debug code in AI PRs this session. It is reported in practitioner posts, and the skill already scans for debug prints.
- All large datasets are vendor-run (GitClear, CodeRabbit, Sonar). The only independent work found (Zhu et al.) is small-n.

## Q4. Which cheap mechanisms work for clean code, and how should the rule be phrased?

### Takeaway
Use what the repo already has: run its formatter and linter on changed files (only if the file was already formatted, to avoid noise diffs), copy the conventions of the nearest sibling file, and add a duplicate-code detector and complexity limits in CI. Phrase the rule relative to the repo, not to an abstract "clean code" ideal.

### Cited Findings
- [DOC] ESLint core rules (all present; ✱ = frozen but not deprecated): `complexity`, `max-lines-per-function`, `max-depth`, `max-params`, `max-lines`, `max-statements`, `no-magic-numbers`✱, `no-unused-vars`, `no-console`, `no-warning-comments`✱, `no-duplicate-imports`, `no-restricted-syntax`, `camelcase`✱, `id-match`✱, `no-else-return`✱ — [ESLint rules](https://eslint.org/docs/latest/rules/)
- [DOC] Ruff: `C901` complex-structure, `PLR0912` too-many-branches, `PLR0915` too-many-statements, `PLR2004` magic-value-comparison, `T201` print, `ERA001` commented-out-code, `F401` unused-import — [Ruff rules](https://docs.astral.sh/ruff/rules/) (codes verified from individual rule pages)
- [DOC] golangci-lint linters: `gocyclo`, `gocognit`, `funlen`, `nestif`, `dupl`, `mnd` (magic numbers) — [golangci-lint linters](https://golangci-lint.run/docs/linters/)
- [DOC] jscpd: `--min-tokens` (default 50), `--min-lines`, and `--threshold <pct>` (exits non-zero when duplication exceeds it). It can emit PMD-CPD XML — [jscpd README](https://unpkg.com/jscpd@5.4.3/README.md). PMD CPD supports `--minimum-tokens <count>` (docs example `--minimum-tokens 100`) — [PMD CPD docs](https://pmd.github.io/pmd/pmd_userdocs_cpd.html)
- [REPORT] A "does something like this already exist" lookup tool raised check-first behaviour from rare to ~80%. A soft rule in CLAUDE.md was followed ~30% of the time (self-reported) — [Reddit](https://reddit.com/r/cursor/comments/1svmavk/claude_just_rewrote_a_function_we_already_had_its/)
- [EVIDENCE] Zhu et al.: few-shot examples and more detailed prompts did not reduce smells — [HF papers](https://huggingface.co/papers/2605.02741.md)

### Inferences
- **Formatter caveat (important):** "run the formatter" contradicts "edit, don't rewrite" when the repo was never formatted. Formatting the whole file then creates exactly the unreviewable diff we want to avoid. The rule must be: run the repo's *configured* formatter/linter, on changed files only. If that reformats lines you didn't touch, revert those hunks and mention it.
- "Match neighbouring code" is the cheapest convention detector: before writing a new file, open the closest sibling of the same kind (component, route, test) and copy its structure, naming and import style.
- Duplicate detection belongs in CI (jscpd/PMD CPD/Sonar/`dupl`) because grep before writing catches names, not semantics. Gate on the *delta*, not the absolute threshold, or legacy repos fail day one. That is an inference: the jscpd `--threshold` flag is absolute.
- Complexity limits are best enforced only if the repo already configures them. Adding new lint config is a team decision (`setup` action), not an agent default.

### Gaps
- I did not verify a jscpd "changed files only" mode; passing the changed file paths as arguments presumably works, but this is unverified.
- I found no evidence that comment-noise rules (e.g. "don't restate code in comments") measurably reduce noise in agent output.

## Q5. Concrete proposals: core bullets, shared-component procedure, scan_diff checks, clean-code checklist (with two roast/iterate rounds)

### Takeaway
Add two core bullets, one for override and one for clean code. Add a short procedure for shared code (in `actions/plan.md` or `references/frontend.md`). Add five MEDIUM `scan_diff` checks: mostly-rewritten, shrunk file, exported-symbol-removed, `!important` added, and duplicate-named/variant component file. Optionally add vendored/patched-library edits. Ship the clean-code checklist as a review-lens addition, not as more core text.

### Cited Findings
- Grounding for each proposal is in Q1–Q4: rewrite reports ([Makefile](https://forum.cursor.com/t/ai-replaces-entire-file-instead-of-editing-it/163422), [JavaDoc](https://forum.cursor.com/t/agent-regresses-javadoc-and-corrupts-line-endings-during-multi-file-refactors/169771), [+490/−490](https://forum.cursor.com/t/cursor-overwriting-entire-file-instead-of-applying-patches/153643)), duplicates ([formatCurrency](https://reddit.com/r/cursor/comments/1svmavk/claude_just_rewrote_a_function_we_already_had_its/)), breaking neighbours ([module boundaries](https://reddit.com/r/ClaudeAI/comments/1wra1ca/how_do_you_draw_module_boundaries_for_ai_coding/)), and readability/duplication data ([CodeRabbit](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report), [GitClear](https://www.gitclear.com/the_ai_code_quality_maintainability_gap)). Tool names are verified in Q2/Q4.

### Inferences

#### Core bullets — draft v0
- A: "Edit, don't rewrite: re-read a file right before changing it and change only the needed lines; before changing shared code (exports, components, styles, schema) find all usages, keep its API and defaults, extend with an optional prop/variant — no `!important`, copies (Button2) or patched libraries: other callers break silently."
- B: "Write like the neighbouring code: same naming, structure and patterns; run the repo's formatter and linter on changed files; no commented-out code, debug prints, restating comments or magic numbers: reviewers pay for noise."

**Roast 1**
- A is ~55 words, about twice the length of the other core bullets, and packs four ideas into one line. Always-on text competes for attention ("a soft instruction sitting next to 200 other lines" was followed ~30% of the time).
- "Re-read right before changing" is redundant in Claude Code (the tool enforces it), but not in Cursor, Codex or shell writes, so it stays, phrased generically.
- "Keep its API and defaults" contradicts tasks whose *point* is to change the shared component. It needs "unless asked; then update every caller".
- The list "no `!important`, copies (Button2) or patched libraries" is front-end-centric. Backend analogues (base-class override, shared util, DB schema) are covered only by "exports, schema".
- B: "run the formatter" fights "edit, don't rewrite" when the repo isn't formatted (whole-file noise diff). "Magic numbers" is false-positive heavy and lint-territory. "Debug prints" is already a scanner rule. "Same structure" invites copying bad neighbours. That is acceptable, since consistency beats local perfection and the core already says to report problems instead of fixing them.

#### Iteration v1
- A: "Edit in place: re-read a file just before changing it and change only the lines the task needs; never regenerate an existing file or drop code you weren't asked to remove. For shared code (exported function, component, style, schema), find every usage first and extend it (new optional prop/variant) instead of changing its behaviour, unless asked; then update all callers."
- B: "Match the surrounding code (naming, structure, patterns) and run the repo's own formatter/linter on changed lines; no commented-out code or comments that restate code."

**Roast 2**
- A v1 still has two sentences. It is fine as a manual rule, but core bullets carry a [why] clause and v1 has none. Add ": other callers break silently". `!important` and copies vanished. Copies are covered by the existing "Reuse helpers" bullet. `!important` is better as a scanner check than prose, so that is fine.
- "Never regenerate an existing file" is too absolute: a 10-line config or a requested rewrite is fine. Use "don't regenerate an existing file to change part of it".
- "Find every usage" is unverifiable by name grep for dynamic references (string class names, reflection, DI). Say "search usages (grep/LSP), then typecheck/test the whole repo" in the manual. The core can stay short.
- B v1: "formatter on changed lines" — most formatters work per file, not per line. "Run the repo's formatter/linter on files you changed; revert reformatting of lines you didn't touch" is more honest but longer. Keep the core short and put the caveat in the manual.

#### Final proposal (≤ 2 core bullets)
1. **"Edit, don't regenerate: re-read a file just before changing it and change only what the task needs. Before changing shared code (exports, components, styles, schema), find its usages and extend it (optional prop/variant) rather than change behaviour, unless asked: other callers break silently."** (~45 words; could replace nothing, add as a new bullet after "Reuse helpers")
2. **"Write like the neighbouring code (names, structure, patterns); run the repo's formatter and linter on files you changed; no commented-out code or comments that restate code: noise hides the real change."** (~35 words)

Optional alternative if the core must stay at 13 bullets: append bullet 2's first clause to the existing "Reuse helpers" bullet ("...Reuse helpers, installed deps, stdlib and the patterns of neighbouring code") and put the formatter/comment parts in SKILL.md §1 only.

#### Procedure: changing a shared component or utility safely (for SKILL.md rule text + `actions/plan.md` step)
```
1. Classify: is the target used outside the place you are working on? (exported / in components/ui, shared/, lib/, design-system, base class, DB schema, global CSS, config)
   - git grep -nw <Name> (or LSP "find references"); also search string uses (class names, route names, keys).
2. If used elsewhere, prefer, in order:
   a. use it as-is (props/slots/children/className/variant already supported?)
   b. compose/wrap at the call site (local wrapper, styled extension, subclass via the documented extension point)
   c. add an OPTIONAL prop/variant/parameter whose default keeps current behaviour (open/closed)
   d. change existing behaviour/API/defaults only if the task asks for it -> list every caller, update all, say so in the report
   Never: copy it as Button2/NewCard/*V2, override with !important / global selectors / higher specificity / z-index escalation,
   inline styles that bypass tokens, edit node_modules/vendor or monkey-patch library internals when an extension point exists.
3. Edit in place: re-read the file now (others/agents may have changed it); targeted edits, keep existing props, comments, a11y attributes, edge-case branches.
4. Verify beyond the file: typecheck + tests for the whole repo (not just the touched package); for UI, render each consumer or run visual
   regression (Playwright toHaveScreenshot / Storybook story) for the component and at least one other consumer.
5. Review your own diff: exported names removed? props removed or renamed? defaults changed? file mostly rewritten? -> justify or undo.
6. Report: "Shared code changed: <name>, callers checked: <n> (<how>), behaviour change: none | <what>".
```
Parallel agents: one git worktree or branch per agent. Never run `git stash`/`reset --hard`/`checkout -- .` in a tree another agent or the user is using (rule 2 already covers destructive git).

#### `scan_diff.py` checks (cheap, low false-positive, all MEDIUM)
| id | Trigger | Why low-FP | Message |
|---|---|---|---|
| `file-rewritten` | existing code file (CODE_EXT_RE or CSS/markup), not new/renamed, base ≥ 40 lines, deleted ≥ 60% of base lines AND added ≥ 60% | small edits never reach 60/60; skips SKIP_PATH_RE (lock/generated/snapshots) | "File mostly rewritten (−d/+a of n lines): check that no existing behaviour, props, comments or a11y were dropped; prefer targeted edits" |
| `file-shrunk` | existing file, removed ≥ 30 lines and ≥ 50% of base, added < 20% of base | Makefile 110 → 31 and subagent 65 → 13 patterns; true deletions are usually requested and easy to confirm | "File lost x% of its lines: was removal requested?" |
| `export-removed` | removed line declares an exported/public symbol (JS/TS `export ...`, `module.exports.X`, Py top-level non-underscore `def/class`, Go capitalised `func/type`, Rust `pub fn/struct/enum/trait`, Java/C#/Kotlin `public`), and the name is absent from that file's added lines | rename or move re-adds the name, so no flag; optionally escalate to HIGH only if `git grep -lw Name` hits files outside the diff (a definite caller left behind) | "Public symbol `X` removed/renamed; n other files reference it" |
| `css-important` | added line in `.css/.scss/.sass/.less/.vue/.svelte/.[jt]sx/.html` contains `!important` | literal token, rarely legitimate in new code; utility-first resets can use `qg-allow:` | "`!important` added: fix specificity/ordering or use a variant/token instead" |
| `duplicate-component` | new file whose stem matches `^(.+?)(2|3|New|V\d+|Copy|Old|Final|Fixed|Updated|Alt|Custom)$` and a tracked file with stem `\1` (same extension) exists; OR new PascalCase component file (`.tsx/.jsx/.vue/.svelte/.swift/.kt/.dart`) whose basename already exists elsewhere in the repo, excluding conventional names (`index`, `page`, `layout`, `route`, `loading`, `error`, `+page`, `__init__`, `mod`, `main`, `App`) | the suffix regex is very specific; the same-basename rule is restricted to PascalCase component extensions | "New `ButtonNew.tsx` while `Button.tsx` exists: extend the existing one (prop/variant) or explain" |
| `vendor-patch` (optional) | changed path under `node_modules/`, `vendor/`, `site-packages/`, `third_party/`, or new file under `patches/*.patch` (patch-package) | path-based, almost no FP | "Patching a third-party package: is there an extension point/config/upgrade?" |
Not recommended as scanner rules (too noisy, leave to linters): hardcoded colours, magic numbers, Tailwind `!` modifier (`!mt-2` / `mt-2!`; regex collides with JS negation in class expressions), global selectors, function length.

#### Clean-code checklist (review lens 6 addition + verify step)
- [ ] Reused instead of re-created: grep for the helper/component name *and* a synonym before adding one (formatCurrency/formatMoney/Price).
- [ ] Matches the nearest sibling file: naming case, file layout, import style, error/logging pattern, test style.
- [ ] Repo formatter and linter ran on changed files. Unrelated reformatting is reverted. No new suppressions (existing rule 11).
- [ ] No commented-out code, leftover debug output, `TODO` without an owner, or comments that restate the code. Comments explain *why*.
- [ ] Functions you wrote stay within the repo's complexity/length limits (ESLint `complexity`/`max-lines-per-function`, Ruff `C901`/`PLR0915`, golangci `gocyclo`/`funlen`) or, if none is configured, are not obviously longer or branchier than their neighbours.
- [ ] Named constants for domain numbers where the codebase does so; don't invent constants for 0/1/indexes.
- [ ] No single-use abstraction, and no 300-line function either. Extract only when it removes duplication or names a concept.
- [ ] The diff contains only lines the task needed: no renames, re-ordering or style moves in untouched code.
- [ ] CI (team setup): duplicate detector on changed files (jscpd `--min-tokens 50`, PMD CPD `--minimum-tokens 100`, golangci `dupl`, Sonar), gated on new duplication, not the legacy total.

### Gaps
- None of the proposed scan_diff thresholds (60/60/40, 50/30) has been validated against real repos. Run them over the project's own `git log` and over the skill's `test_scan_diff.py` fixtures before shipping.
- `export-removed` regexes per language will miss re-exports (`export { X } from`), decorators and multi-line declarations. That is acceptable for a MEDIUM heuristic, but should be documented.
- There is no evidence yet that the proposed core wording changes agent behaviour. Per the Reddit report, soft rules alone landed ~30% of the time, so the scanner checks and CI are the real guarantee.
