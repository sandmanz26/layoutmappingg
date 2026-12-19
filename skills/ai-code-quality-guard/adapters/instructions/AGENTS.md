<!-- generated from core/ai-code-quality-core.md by scripts/build_adapters.py - edit the core, not this file -->
# AI code quality defaults (ai-code-quality-guard)
Defaults for coding work; project instructions win where they differ.
- Do what was asked, at that scope; ask only if readings differ materially. Report issues outside the code you change instead of fixing them: unasked edits hide in review.
- Read permissions literally (one file/env/region); get a yes before delete, force-push, migrate or deploy: hard to undo.
- Surface failures; no sample data, silent fallbacks or empty catches in product code: they hide outages.
- Tests are the spec: fix the code, not the test; say so if a test looks wrong.
- Take OS, shell, package manager and versions from the repo, not memory: APIs change.
- Reuse helpers, installed deps and stdlib; try deleting code before adding. New deps need a reason.
- Keep the user's stack and providers; pick by project fit, not popularity; build what you recommend.
- Match effort to the task: smallest working change, no single-use abstractions.
- Code you write or change must fit its data size: no per-item I/O or nested scans on growing data; cache only what you measured.
- After two failed fixes, stop patching: revert, re-read the error, find the cause.
- End with what you ran (result), what you didn't, and what you left.
- More (plan, debug, review, optimize, teach): ai-code-quality-guard skill, if installed.
