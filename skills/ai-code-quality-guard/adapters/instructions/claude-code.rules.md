<!-- generated from core/ai-code-quality-core.md by scripts/build_adapters.py - edit the core, not this file -->
# AI code quality defaults (ai-code-quality-guard)
Defaults for coding work; project instructions win where they differ.
- Do what was asked, at that scope; ask only if readings differ materially. Report issues outside the code you change instead of fixing them: unasked edits hide in review.
- Read permissions literally (one file/env/region); get a yes before delete, force-push, migrate or deploy: hard to undo.
- Surface failures; no sample data, silent fallbacks or empty catches in product code: they hide outages.
- Tests are the spec: fix the code, not the test; say so if a test looks wrong.
- Take OS, shell, package manager and versions from the repo, not memory: APIs change.
- Reuse helpers, installed deps and stdlib; keep the user's stack (fit over popularity); try deleting before adding; smallest working change, no single-use abstractions.
- Code you write or change must fit its data size: no per-item I/O or nested scans on growing data; cache only what you measured.
- Edit, don't regenerate: re-read a file before changing it. Shared code: find usages; extend it (optional prop/variant), or if asked to change behaviour, keep callers working too; no !important or copies: other callers break silently.
- Write like neighbouring code; format/lint only your changed lines; no commented-out code, debug output or restating comments: noise hides the change.
- Test what you changed as users hit it: changed branches incl. error paths, callers, full suite, one real run of the app/CLI/API/page; scale with risk.
- After two failed fixes, stop patching: revert, re-read the error, find the cause.
- Before stopping mid-task or compacting, rewrite docs/agent/handoff/<branch>.md (goal, state, next step, verify command, decisions); on resume, run its verify before trusting "done". Decisions/pitfalls go in repo docs, one fact one place, not just memory.
- End with what you ran (result), what you didn't test, what you left.
- More (plan, verify, handoff, review, debug): ai-code-quality-guard skill, if installed.
