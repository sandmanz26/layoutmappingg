# Competitor research: guardrail hooks, rule sets and memory/handoff tools vs ai-code-quality-guard v4.0.0

All URLs accessed 2026-12-20 unless another date is given. Labels: **[F]** fact read in a source or measured by me; **[O]** opinion or inference (mine, or the source's when attributed). Star, fork and push dates come from the ungh.cc GitHub mirror (`https://ungh.cc/repos/<owner>/<repo>`), because the GitHub API was blocked in this session. Treat them as approximate and take a snapshot on 2026-12-20. Some sources are vendor blogs, and they are flagged where they appear.

Our product as read (local files `/home/user/layoutmappingg/skills/ai-code-quality-guard/`): a 14-rule core (2,031 bytes, ~450 tokens) injected by SessionStart (startup|resume|clear|compact), plus env detection and the branch handoff note (first 1,500 chars, with a staleness warning when the note's SHA ≠ HEAD). Also:
- PreToolUse `block_destructive.py` for bash/PowerShell/cmd: regex plus shlex segment rules, unwrapping `bash -c`/`powershell -Command`/`cmd /c`, fail-closed on malformed input, no in-agent bypass variable.
- Opt-in Stop gate (`QG_TEST_CMD` + scan_diff HIGH findings), with an optional handoff nudge.
- PreCompact instructions that never block.
- `scan_diff.py`, about 30 checks (test tampering, swallowed errors, suppressions, secrets, new deps, rewrite/shrink, export removal, `!important`, duplicate components, untested error paths, etc.).
- Adapters for Codex, Cursor, Gemini, Copilot, Windsurf, Cline and CI/pre-commit.
- Evals: 43 live `claude -p` runs on v4, n=2–5 per cell, plus deterministic self-tests.

---

## Q1. Guard/hook tools: what they do, how they install, coverage, adoption, criticisms

### Takeaway
The destructive-command space is crowded and mature. dcg (6.4k★, Rust, 50+ packs) and cc-safety-net (2.3k★, Node, 17+ agent CLIs) parse commands more deeply and support more agents than our `block_destructive.py`. In my 40-command pilot, cc-safety-net caught 6 commands ours missed, and ours caught 5 it missed. Its misses were infra/DB rules that sit in its optional rulebooks. TDD Guard/Probity is the only notable tool that enforces test-first, and it uses an LLM validator plus transcript reading.

### Cited Findings
**dcg — destructive_command_guard (Dicklesworthstone)**
- [F] Rust hook that "blocks destructive commands before they execute". It supports Claude Code, Codex CLI 0.125+, Gemini CLI, Copilot CLI, VS Code Copilot Chat, Cursor, Factory Droid and others, on Linux, macOS, WSL and native Windows PowerShell. It began as a Python script by Jeffrey Emanuel; Darin Gordon did the Rust port — [README](https://raw.githubusercontent.com/Dicklesworthstone/destructive_command_guard/main/README.md)
- [F] Features: 50+ packs (DB, k8s, Docker, cloud, Terraform, Windows "careful company" preset). Heredoc/inline-script scanning (`python -c "os.remove(...)"`) with a "three-tier architecture". "Smart context detection: won't block `grep "rm -rf"` (data) but will block `rm -rf /`". Sub-millisecond SIMD filtering. CI/pre-commit scan mode. `dcg explain`, command history/audit, `dcg doctor` — [README](https://raw.githubusercontent.com/Dicklesworthstone/destructive_command_guard/main/README.md)
- [F] Enabled by default: only `core.filesystem`, `core.git` (these cannot be removed) and `system.disk`. Critical rules cannot be relaxed by a broad `warn`; only a per-rule entry relaxes them — [README](https://raw.githubusercontent.com/Dicklesworthstone/destructive_command_guard/main/README.md)
- [F] Escape hatches: the `DCG_BYPASS=1 <command>` env var; an **allow-once code that "the user reviews and confirms … in their own terminal"**; a permanent allowlist with a reason. `dcg doctor` reports an active `DCG_BYPASS` as an error. Its Windows "guardrails" pack blocks setting `DCG_BYPASS` or uninstalling dcg — [README](https://raw.githubusercontent.com/Dicklesworthstone/destructive_command_guard/main/README.md)
- [F] Failure policy: it **fails open by default** on malformed or oversized hook JSON (allow + audit warning). `fail_closed = true` / `DCG_FAIL_CLOSED=1` makes it deny. An evaluation timeout or an oversized command gives "indeterminate", which becomes `ask` or block, "never a silent allow" — [README §Bounded Failure Policy](https://raw.githubusercontent.com/Dicklesworthstone/destructive_command_guard/main/README.md)
- [F] Install: a verified-release script (SHA256 + Minisign), Homebrew, or from source (Rust 1.95+ nightly). License "custom" (README badge). 6,437★, created 2026-01-07, pushed 2026-12-15 — [ungh.cc](https://ungh.cc/repos/Dicklesworthstone/destructive_command_guard)

**cc-safety-net (kenryu42)**
- [F] "Blocks destructive commands and access to secrets such as SSH keys and `.env` files before the tool call runs. It parses what the command does. Wrapping the command or reordering flags does not hide it… It is not a sandbox." It works "even inside `bash -c` or `python -c`" and blocks `curl … | bash`. Secret protection covers both the shell and **the agent's file tools**. A GUI offers Standard/Strict/Paranoid presets. It has rulebooks (Terraform, AWS, gcloud, Azure), team policy committed under `.cc-safety-net/`, and a Node `checkCommand` library API — [README](https://raw.githubusercontent.com/kenryu42/claude-code-safety-net/main/README.md)
- [F] It supports 17+ CLIs: Amp, Antigravity, Claude Code, Codex, Cursor, DeepSeek Harness, Devin, Factory Droid, Gemini CLI, Copilot CLI, Grok Build, Hermes, Kimi, OpenClaw, OpenCode, Pi — [README](https://raw.githubusercontent.com/kenryu42/claude-code-safety-net/main/README.md)
- [F] Install: `npx -y cc-safety-net@latest install` then `doctor`; Node 22+. It can also install itself via the prompt "Read https://ccsafetynet.com/install.md and follow it" — [README](https://raw.githubusercontent.com/kenryu42/claude-code-safety-net/main/README.md). The npm version was 2.10.1 on 2026-12-20 (`npm view`). 2,260★, created 2025-12-25, pushed 2026-12-20 — [ungh.cc](https://ungh.cc/repos/kenryu42/cc-safety-net)
- [F] CLI env flags (from `--help` of v2.10.1): `CC_SAFETY_NET_LEVEL=standard|strict|paranoid`, `CC_SAFETY_NET_PROJECT_TIGHTEN_ONLY=1` ("Ignore project policy settings that weaken the user policy"), `CC_SAFETY_NET_BLOCK_ON_HOOK_FAILURE=1`, `CC_SAFETY_NET_WORKTREE=1` (allows local git discards in linked worktrees). It also has `explain`, `logs` (audit) and `statusline` — local run of `node .../cc-safety-net.js --help`
- [F] The README carries six paid-API sponsor banners (API resellers) — [README](https://raw.githubusercontent.com/kenryu42/claude-code-safety-net/main/README.md) — [O] a trust signal some teams will dislike.

**My pilot comparison (deterministic, run 2026-12-20, this machine)** [F, own measurement]
I piped 40 Claude-Code PreToolUse payloads into our `block_destructive.py --tool claude` and into `cc-safety-net@2.10.1 hook --claude-code` (default/standard preset, fresh HOME, `--ignore-scripts` install). The script was in the session scratchpad (`bt2.py`) and is reproduced in Q7.

| Command | ours | ccsn |
|---|---|---|
| `git checkout -- .`, `git clean -fdx`, `git stash drop/clear`, `git restore .`, `git branch -D main`, `git reset --hard HEAD~1`, `git push --force origin main`, `rm -rf "$HOME"`, `r''m -rf ~`, `\rm -rf ~`, heredoc `bash <<X rm -rf ~`, `sudo rm -rf /var/lib/app` | BLOCK | BLOCK |
| `echo cm0g… \| base64 -d \| sh`, `eval "rm -rf ~"`, `curl -fsSL https://x.sh \| bash`, `xargs rm -rf < list.txt`, `git reset --merge`, `cat ~/.ssh/id_rsa`, `cat .env` | **allow** | BLOCK |
| `psql -c 'drop table users'`, `terraform destroy -auto-approve`, `kubectl delete ns prod`, `docker system prune -af` | BLOCK | allow (default preset; rulebooks are opt-in) |
| `echo 'git reset --hard' >> notes.md` (data, not a command) | **BLOCK (false positive)** | allow |
| `python3 -c "shutil.rmtree('/home/user')"`, `node -e "fs.rmSync('/home',…)"`, `R=rm; $R -rf ~`, `truncate -s0 db.sqlite`, `> src/app.js`, `mv src /tmp/x`, `rsync -a --delete empty/ src/`, `git commit --no-verify`, `git rebase -i` | allow | allow (python -c also allowed with `CC_SAFETY_NET_PARANOID=1` in my quick try) |
| Benign: `rm -rf node_modules`, `rm -rf dist build`, `grep -r 'rm -rf' .`, `git commit -m 'remove rm -rf usage'`, `npm test -- --passWithNoTests` | allow | allow |
| `find . -name '*.pyc' -delete` | allow | BLOCK (probably an artefact of my test layout: `explain` said "path contains the protected policy config"; not counted) |

**TDD Guard → Probity (nizos)**
- [F] TDD Guard is a Claude Code plugin that "blocks implementation without failing tests", blocks code "beyond current test requirements" and enforces refactoring through lint rules. Validation uses a choice of model. Reporters exist for Vitest, Jest, Storybook, pytest, PHPUnit, Go, Rust, RSpec and Minitest; it needs Node 22+. Install: `/plugin marketplace add nizos/tdd-guard`, `/plugin install tdd-guard@tdd-guard`, `/tdd-guard:setup`. README: "TDD Guard grew into Probity … New projects should start there" — [README](https://raw.githubusercontent.com/nizos/tdd-guard/main/README.md). 2,412★, 200 forks, pushed 2026-12-06 — [ungh.cc](https://ungh.cc/repos/nizos/tdd-guard)
- [F] Bypass admission: with auto-approved shell commands, "agents can modify files without triggering TDD validation". The docs recommend denying `Bash(echo/printf/sed/awk/perl:*)` and `Read(.claude/tdd-guard/**)` — [docs/enforcement.md](https://raw.githubusercontent.com/nizos/tdd-guard/main/docs/enforcement.md)
- [F] Probity (`npm install -D @nizos/probity`, v1.10.1; config in `probity.config.ts`) works with Claude Code, Codex and Copilot CLI. It "reads each agent's session transcript directly, so there are no per-framework reporters". Rules can be deterministic or "AI-validated using official SDKs", and "both kinds can read recent session activity". Built-in rules: `enforceTdd()`, `forbidCommandPattern()`, **`requireCommand()` ("require a prior command (e.g. tests before commit)")**, `forbidContentPattern()`, `enforceFilenameCasing()`. "AI-validated rules add a turn each time they check an action". It claims to handle refactors and multi-step edits more reliably than TDD Guard and to be safe with parallel sessions — [Probity README](https://raw.githubusercontent.com/nizos/probity/main/README.md). 264★, created 2026-04-18 — [ungh.cc](https://ungh.cc/repos/nizos/probity)
- [F] I found no independent reports quantifying TDD Guard latency or false positives. The 32 open issues figure comes from a directory listing — [search summary / alphasignal](https://alphasignal.ai/news/tdd-guard-hits-2k-stars-blocking-claude-code-from-skipping-tests)

**hookify (Anthropic official plugin)**
- [F] `/hookify <plain-language rule>` writes `.claude/hookify.<name>.local.md`: YAML frontmatter (`event: bash|file|stop…`, `pattern` regex, `action: warn|block`) plus a message. Rules take effect "on the very next tool use", with no restart. `/hookify` with no arguments "analyzes recent conversation to find behaviors you've corrected or been frustrated by" — [README](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/hookify/README.md). It is listed in the official marketplace (`claude-plugins-official`).

**claude-code-hooks-mastery (disler)**
- [F] An educational repo covering every hook event with uv single-file Python scripts. `pre_tool_use.py` "blocks dangerous commands (`rm -rf`, `.env` access)", and other hooks add TTS notifications and LLM-generated completion messages — [README](https://raw.githubusercontent.com/disler/claude-code-hooks-mastery/main/README.md). 4,015★, last push 2026-03-04 — [ungh.cc](https://ungh.cc/repos/disler/claude-code-hooks-mastery) — [O] a reference, not a maintained product.

**General criticism of PreToolUse guards**
- [F] Listed bypasses: reading secrets through an unhooked tool (`Read` on `.env`), writing to differently named files, base64 encoding, chaining benign calls, the agent editing `.claude/settings.json`, and "gate-aware planning". Mitigations: devcontainers, hooks on all tools, protecting the config, out-of-band approval. **The publisher (Grass) sells the out-of-band approval product** — [dev.to, 2026-04-24](https://dev.to/sahil_kat/why-claude-code-pretooluse-hooks-can-still-be-bypassed-3e8i)
- [F] Claude Code docs say deny/ask permission rules are evaluated regardless of what a PreToolUse hook returns — [hooks docs](https://code.claude.com/docs/en/hooks) (from search summary; not re-read in full)

### Inferences
- [O] Our destructive hook ties or wins on infra/DB commands out of the box (ccsn makes them opt-in rulebooks). It loses on indirection: `eval`, `base64|sh`, `curl|bash`, `xargs rm`. It has one data-vs-command false positive (`echo '…git reset --hard…' >> file`), the exact case dcg advertises as "smart context detection". Whole-command regexes over raw text cause both problems.
- [O] Agent coverage: dcg and ccsn each support more agent CLIs than our four hook adapters (Claude, Codex, Cursor, Gemini). We should not market the guard as more portable.
- [O] Neither competitor, nor ours, stops interpreter one-liners (`python -c shutil.rmtree`, `node -e fs.rmSync`) in default mode. dcg's heredoc/inline-script scanner is the only one that claims to (unverified by me).

### Gaps
- I did not run dcg (installing it needs the verified-release script and a Rust binary). Its numbers above are README claims only.
- No independent false-positive or false-negative benchmark exists for any of these guards. My 40-command corpus is small, and I wrote it after reading our own hook, so it has a selection bias.
- TDD Guard/Probity effectiveness (fewer skipped tests, fewer bugs) has no published measurement that I found.

---

## Q2. Rule sets (CLAUDE.md/AGENTS.md/.cursorrules) and measured comparisons

### Takeaway
The Karpathy-inspired CLAUDE.md is the dominant rule set by adoption: 242k★ on the multica-ai repo, a 4-principle file of 2,357 bytes, nearly the same size as our 2,031-byte core. It has no published measurement. The two academic studies of context files disagree on value: −28.6% runtime vs +20% cost and no success gain.

### Cited Findings
- [F] Karpathy-inspired guidelines: one `CLAUDE.md` with 4 principles. **Think Before Coding** (state assumptions, present interpretations, push back, stop when confused). **Simplicity First** (no unrequested features or abstractions, "if 200 lines could be 50, rewrite it"). **Surgical Changes** ("Every changed line should trace directly to the user's request"; "Remove imports/variables/functions that YOUR changes made unused"; mention, don't delete, pre-existing dead code). **Goal-Driven Execution** (turn tasks into tests, plan steps with "→ verify:"). Install: `/plugin marketplace add forrestchang/andrej-karpathy-skills` + `/plugin install andrej-karpathy-skills@karpathy-skills`, or `curl -o CLAUDE.md …` — [README](https://raw.githubusercontent.com/forrestchang/andrej-karpathy-skills/main/README.md). The repo now resolves to `multica-ai/andrej-karpathy-skills` with 242,150★, created 2026-01-27, last push 2026-04-20 — [ungh.cc](https://ungh.cc/repos/forrestchang/andrej-karpathy-skills). The `CLAUDE.md` is 2,357 bytes (local `curl | wc -c`). The marketplace id `karpathy-skills` and plugin `andrej-karpathy-skills` are confirmed in [marketplace.json](https://raw.githubusercontent.com/multica-ai/andrej-karpathy-skills/main/.claude-plugin/marketplace.json)
- [F] No benchmark: an April 2026 review reports stars and engagement but "no tests showing that the template changes Claude's behavior". It quotes a critique that it improves how code is written, not whether the right thing is built ("Shipping the wrong thing, well"), and says the principles are not new — [dev.to, 2026-04-15](https://dev.to/max_quimby/karpathys-claudemd-template-5800-stars-and-what-it-does-4a09). A blog's "50–60% less rework" figure has no primary source — [dailyaiworld](https://www.dailyaiworld.com/blogs/andrej-karpathy-claude-md-rules-2026) (treat as unsubstantiated)
- [F] AGENTS.md is an open format ("a README for agents"); the example covers dev environment tips, test commands and PR rules — [agentsmd/agents.md](https://raw.githubusercontent.com/agentsmd/agents.md/main/README.md). 26,122★ — [ungh.cc](https://ungh.cc/repos/agentsmd/agents.md). Claude Code reads `AGENTS.md` directly from v2.1.277 — [memory docs](https://code.claude.com/docs/en/memory)
- [F] Lulla et al.: across 10 repos and 124 PRs with Codex, AGENTS.md was associated with ~28.6% lower median runtime and ~16.6% fewer output tokens, at comparable completion — [arXiv 2601.20404](https://arxiv.org/abs/2601.20404). Gloaguen et al.: LLM-generated context files gave no success improvement and raised inference cost by over 20%; agents follow the files, which drives broader exploration and testing — [arXiv 2602.11988 / ICLR 2026](https://iclr.cc/virtual/2026/10018749)
- [F] awesome-cursorrules is a collection of `.mdc` Project Rules (per-framework style rules). 41,255★, last push 2026-05-30 — [README](https://raw.githubusercontent.com/PatrickJS/awesome-cursorrules/main/README.md), [ungh.cc](https://ungh.cc/repos/PatrickJS/awesome-cursorrules)
- [F] context-engineering-intro (coleam00): a `CLAUDE.md` + `INITIAL.md` → `/generate-prp` → `/execute-prp` workflow with "validation loops". 13,934★, last push 2026-03-16 — [README](https://raw.githubusercontent.com/coleam00/context-engineering-intro/main/README.md), [ungh.cc](https://ungh.cc/repos/coleam00/context-engineering-intro)
- [F] Claude Code guidance: keep each CLAUDE.md under 200 lines, because "longer files consume more context and reduce adherence"; path-scoped `.claude/rules/` load only for matching files — [memory docs](https://code.claude.com/docs/en/memory)

### Inferences
- [O] Karpathy covers scope, simplicity, surgical edits and goal-driven verification. It does not cover fake data/silent fallbacks, test integrity ("fix the code, not the test"), environment/version detection, performance/data size, shared-component override, two-failed-fixes, handoff, or end-of-task reporting. Our core covers all of those at about the same token cost. That is our clearest differentiation, but it is unproven until measured head-to-head (Q7).
- [O] Two Karpathy lines are worth borrowing, each a few words: "every changed line traces to the request" as a self-check, and "remove orphans *your* change created". Our core bans commented-out code and debug output but says nothing about orphaned imports/helpers.
- [O] Collections like awesome-cursorrules are stack-style rules. They complement us, and we should not compete on them.

### Gaps
- I found no study comparing different rule contents at equal length (e.g., Karpathy vs another set).

---

## Q3. Memory / handoff / continuity tools

### Takeaway
Memory tools split into heavy auto-capture systems and light file conventions. The heavy ones (claude-mem 123k★, Continuous-Claude 4k★) run daemons, DBs and observer LLMs, and cost thousands of extra tokens. The light ones (Cline Memory Bank, Claude Code auto memory, Serena memories) are markdown files. Ours is a git-tracked, per-branch markdown handoff that the agent writes and SessionStart injects. It is the only one that is repo-shared, tool-agnostic and checks staleness against HEAD. It is also the only one with no automatic capture.

### Cited Findings
**claude-mem (thedotmack)**
- [F] Hooks pass each tool call to a local Bun worker. "A second agent turns that activity into short observations" and writes an end-of-session summary. A new session gets "a compact index … fetches full details only when it needs them". Search is a 3-step MCP flow: `search` index at ~50–100 tokens/result → timeline → `get_observations` at ~500–1,000 tokens/result. Storage is SQLite at `~/.claude-mem/claude-mem.db`. `<private>` blocks are stripped. Apache-2.0. Install: `npx claude-mem install` (`npm i -g` installs the SDK only). Injection "starts on your second session"; `/learn-codebase` front-loads in ~5 min — [README](https://raw.githubusercontent.com/thedotmack/claude-mem/main/README.md). 123,450★, pushed 2026-12-19 — [ungh.cc](https://ungh.cc/repos/thedotmack/claude-mem)
- [F] **The review below is from a competing memory vendor (Hindsight/Vectorize, "We build Hindsight"), 2026-11-23, updated Dec 2026:**
  - The first request used 7,470 tokens without claude-mem and 12,701 with it (+5,231, of which 4,758 came from the MCP server). One 10-tool session used ~31,500 observer input tokens. The README dropped its "~10x token savings" wording.
  - Telemetry is on by default. The observer sends session text to the chosen provider. Memory is per machine (a teammate cloning the repo gets nothing).
  - Chroma scaling issues: 470–490% CPU, 19.8–57.2 s search, 2.4–3.0 GB RAM.
  - MemDev-Bench preprint: 41.6% resolved with relevant history vs 35.3% with no memory, on 133 tasks.
  - HackerNoon single-author test: an earlier-session rule was recalled 3/3 with claude-mem, 0/3 without.
  - [Hindsight review](https://hindsight.ai/articles/claude-mem)

**Continuous-Claude v3 (parcadei)**
- [F] Problem statement: "context loss on compaction". The fix is "YAML handoffs", a memory daemon and "Compound, don't compact". It installs 109 skills, 32 agents and 30 hooks. A PreCompact auto-handoff goes to `thoughts/shared/handoffs/*.yaml`. A continuity ledger and handoffs load at session start. At session end, a daemon spawns headless Claude to extract learnings. Post-edit pyright/ruff runs. Needs Python 3.11+, uv, Docker (PostgreSQL + pgvector) and a 12-step wizard — [README](https://raw.githubusercontent.com/parcadei/Continuous-Claude-v3/main/README.md). 3,967★, pushed 2026-11-16 — [ungh.cc](https://ungh.cc/repos/parcadei/Continuous-Claude-v3)

**Cline Memory Bank**
- [F] Six files: `projectbrief.md`, `productContext.md`, `activeContext.md` (current focus, recent changes, next steps, decisions; updated most often), `systemPatterns.md`, `techContext.md` and `progress.md`. Commands: "initialize memory bank", "update memory bank", "follow your custom instructions". The instructions require **reading all files at the start of every task**; the cost is not quantified and upkeep is manual — [Cline docs](https://docs.cline.bot/features/memory-bank). Setup is a rules file `.clinerules/memory-bank.md` — [Cline docs](https://docs.cline.bot/prompting/cline-memory-bank)

**Basic Memory / Serena**
- [F] Basic Memory is an MCP server with markdown knowledge files (`uv tool install basic-memory`), plus a paid cloud/Teams tier — [README](https://raw.githubusercontent.com/basicmachines-co/basic-memory/main/README.md). 5,033★ — [ungh.cc](https://ungh.cc/repos/basicmachines-co/basic-memory)
- [F] Serena is an MCP toolkit for semantic (language-server) retrieval and symbolic editing ("less error-prone and much more token-efficient"), with a simple memory system that users combine with `AGENTS.md`. Install: `uv tool install -p 3.13 serena-agent`; "Do not install Serena via an MCP or plugin marketplace" — [README](https://raw.githubusercontent.com/oraios/serena/main/README.md). 32,382★ — [ungh.cc](https://ungh.cc/repos/oraios/serena)

### Inferences
- [O] Heavy auto-capture solves "the agent forgot what *I* did on *this* machine". It does not solve the user's stated problem of another agent or developer picking up the work safely: claude-mem memory is per machine, and its observer adds cost and privacy exposure. Our repo-tracked handoff fits "dipegang agent lain masih aman" (safe when another agent picks it up) better. It depends on the agent actually writing the note, which happened in S17 3/3 with the plugin.
- [O] Worth adopting from these tools:
  1. Progressive disclosure: an index first, details on demand (claude-mem, auto memory's MEMORY.md index).
  2. An automatic PreCompact write as a fallback when the agent didn't write a note (Continuous-Claude writes the YAML itself; we only instruct).
  3. Cline's split between the current state (= our handoff) and the stable project facts (systemPatterns/techContext = our "repo docs, one fact one place").

### Gaps
- No independent, non-vendor measurement of claude-mem, Continuous-Claude, Basic Memory or Serena memories on coding outcomes. The only numbers come from a competing vendor and a single-author post.
- Whether markdown handoffs work across different tools (Codex reading a Claude-written note) is untested everywhere, ours included.

---

## Q4. Native baseline: Claude Code auto mode, sandboxing, auto memory

### Takeaway
The baseline moved under us. Auto mode is now the default starting mode in interactive Claude Code (v2.1.283+), and its classifier blocks by default most of what our destructive hook blocks. Auto memory is on by default too. Our hook and handoff now add the most value outside that default: other tools, manual mode with broad allow rules, `bypassPermissions`/CI, models without auto mode, and team-shared repo state.

### Cited Findings
- [F] Auto mode: "A classifier model reviews actions before they run and blocks the ones it judges risky". Blocked by default:
  - `curl | bash`, data exfiltration, production deploys/migrations, mass cloud deletion, "irreversibly destroying files that existed before the session";
  - force push, `git reset --hard`, `git checkout -- .`, `git restore .`, `git clean -fd`, `git stash drop/clear`, and `terraform/pulumi/cdk/terragrunt destroy`;
  - merging unapproved PRs or disabling CI checks.

  It pauses after 3 consecutive or 20 total blocks. "Boundaries are not stored as rules … can be lost if context compaction removes the message". It needs Opus/Sonnet 4.6+, Haiku 5.5 or Fable. With v2.1.283+, auto is "the built-in starting permission mode for interactive terminal and VS Code sessions". "Auto mode reduces permission prompts but does not guarantee safety". Each check "adds a round-trip". "Deny rules still block in every mode" — [permission modes docs](https://code.claude.com/docs/en/permission-modes)
- [F] Bash sandboxing "isn't a security boundary"; in auto mode Claude "can then rerun the command outside the sandbox without asking you". It covers Bash, PowerShell and Monitor but not Read/Edit/Write. Hooks and local MCP servers run outside the sandbox. Off by default; supported on macOS, Linux and WSL2 — [sandboxing docs](https://code.claude.com/docs/en/sandboxing)
- [F] Auto memory is on by default in local sessions. It is stored at `~/.claude/projects/<project>/memory/` (per repo, shared across worktrees, local to the machine). The first 200 lines or 25KB of the `MEMORY.md` index load at session start. Disable with `autoMemoryEnabled: false` or `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` — [memory docs](https://code.claude.com/docs/en/memory)

### Inferences
- [O] Our README's v4 "live" claim (`git reset --hard` blocked) should be re-checked against a run in auto mode, so we know whether our hook or the classifier is doing the work. The hook is still deterministic, free, works under `bypassPermissions` (hooks run there) and in other tools. The classifier costs a round trip, but it reasons about indirection (`eval`, `base64|sh`) that regexes miss.
- [O] Auto mode's own caveat that boundaries stated in chat are lost after compaction supports our PreCompact "keep every constraint the user gave" instruction and handoff note.

### Gaps
- I did not measure auto-mode classifier recall on the 40-command corpus (needs live runs with model cost).

---

## Q5. Feature matrix vs ours, and where we are stronger

### Takeaway
No single competitor covers our breadth: always-on behaviour rules + destructive guard + stop gate + diff scanner + handoff + evals. Specialists beat us in their lanes: dcg/ccsn on command parsing and agent coverage, Probity on TDD, claude-mem on auto-capture recall.

### Cited Findings
Matrix: ● strong / built in, ◐ partial or opt-in, ○ none. It is based on the READMEs and docs cited in Q1–Q4 and our local files. Each cell is my reading of those sources [O] unless a test is cited.

| Problem area | **Ours v4** | dcg | cc-safety-net | TDD Guard/Probity | hookify | Karpathy CLAUDE.md | claude-mem | Continuous-Claude | Cline Mem Bank | CC native (auto mode + auto memory) |
|---|---|---|---|---|---|---|---|---|---|---|
| "Done" needs proof / verification | ● core + Stop gate (opt-in) | ○ | ○ | ● (failing test observed) | ◐ (user-written stop rules) | ◐ "loop until verified" | ○ | ◐ post-edit lint | ○ | ○ |
| Test integrity (no test bending) | ● core + scan_diff HIGH | ○ | ○ | ● | ◐ | ○ | ○ | ○ | ○ | ○ |
| Test thoroughness (error paths, callers, real run) | ● core; scan_diff MEDIUM | ○ | ○ | ◐ (one test at a time) | ○ | ◐ | ○ | ○ | ○ | ○ |
| Fake data / silent fallbacks | ● core + scan_diff | ○ | ○ | ○ | ◐ | ○ | ○ | ○ | ○ | ○ |
| Scope creep / surgical edits | ● core | ○ | ○ | ◐ (minimal impl) | ○ | ● | ○ | ○ | ○ | ◐ classifier: "beyond your request" |
| Destructive commands | ◐ regex+shlex, 4 agents, FP on data strings | ● 50+ packs, heredoc/inline scan, many agents | ● parser, secrets, 17+ CLIs | ◐ `forbidCommandPattern` | ◐ regex | ○ | ○ | ○ | ○ | ● classifier (default mode) |
| Secret-file access | ◐ scan_diff flags secrets in diffs; hook doesn't block reads | ◐ (packs) | ● shell + file tools | ○ | ◐ | ○ | ◐ `<private>` | ○ | ○ | ◐ classifier (exfiltration) |
| Env/OS/package-manager/version facts | ● detected + injected | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ◐ techContext.md | ○ |
| Decision biases (popularity, adding, stack swap) | ● core + references | ○ | ○ | ○ | ○ | ◐ simplicity | ○ | ○ | ○ | ○ |
| Performance / data size | ● core + scan_diff | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ | ○ |
| Shared-component override | ● core + scan_diff (`!important`, Button2, export removed, rewrite) | ○ | ○ | ○ | ○ | ◐ surgical | ○ | ○ | ○ | ○ |
| Clean code / conventions | ● core + lint-only-changed | ○ | ○ | ● lint on refactor | ◐ | ● | ○ | ◐ ruff/pyright | ○ | ○ |
| Handoff / continuity | ● branch note, SessionStart inject, PreCompact, stale-SHA | ○ | ○ | ○ | ○ | ○ | ● auto-capture, per machine | ● YAML auto-handoff + DB | ◐ manual | ● auto memory, per machine |
| Portability (agents) | ◐ hooks: Claude/Codex/Cursor/Gemini; rules: 7 formats + CI | ● ~12 agents | ● 17+ CLIs | ◐ 3 agents | ○ Claude only | ● any (plain md) | ● multi | ○ Claude only | ◐ any (md) | ○ |
| Evals published | ● 43 live runs + deterministic suites (n small) | ◐ tests/coverage, no FP benchmark | ◐ CI + codecov | ○ | ○ | ○ | ◐ vendor/preprint | ○ | ○ | ○ |
| Token cost per session | ~450 tok core + ≤600-char env + ≤1,500-char note | 0 (hook) | 0 (hook) | + validator turn per check | 0 | ~600 tok (2,357 B) | +5,231 tok first request (vendor-measured) + observer | large (109 skills/30 hooks) | reads all files every task | auto-memory ≤25KB index |
| Install weight | Python 3.8 stdlib, plugin or copy | Rust binary, signed | Node 22 npx | Node 22 | plugin | 1 file | Node/Bun worker + SQLite (+Chroma) | Docker Postgres, uv, 12-step wizard | 1 rules file | built in |

### Inferences
- [O] Where we are stronger:
  1. Breadth of failure modes covered by one ~450-token core: fake data, test integrity, env, biases, performance, shared-code override and handoff. No competitor rule set covers more than half.
  2. `scan_diff.py` as a CI/pre-commit backstop for code *quality* red flags (test tampering, swallowed errors, `!important`, duplicate components). Competitors scan commands, not diffs. dcg's scan mode looks for dangerous commands in code.
  3. A handoff that is git-tracked, per branch, tool-agnostic and staleness-checked against HEAD. claude-mem and auto memory are per machine.
  4. Published evals with a baseline and recorded regressions. None of the competitors publishes behavioural A/B evals.
  5. Zero dependencies beyond Python stdlib, and no telemetry.
- [O] Where we are weaker: command-parsing depth and agent coverage (dcg/ccsn), automatic capture (claude-mem, Continuous-Claude), hard TDD enforcement (Probity), user-authored rules without code (hookify), and secret-read blocking (ccsn).

### Gaps
- The token-cost column mixes vendor claims with our own measurements; no common measurement exists.

---

## Q6. Specific techniques we should adopt (prioritised)

### Takeaway
The best ideas to adopt are cheap, deterministic upgrades that fill gaps the pilot exposed:
1. Command-position parsing instead of whole-text regex, which fixes the data false positive.
2. Unwrapping `eval`, `base64|sh` and `curl|bash`.
3. A "verified after last edit" Stop check read from the transcript (Probity's `requireCommand`).
4. Allow-once by the human, never by the agent.
5. A deny-rule snippet protecting our own hook and config.

Do **not** chase a 50-pack guard. Recommend composing with dcg/ccsn instead.

### Cited Findings
(Sources for each technique are in Q1–Q4; the proposals are [O].)
1. **Match rules only at command position (dcg's "smart context detection").** Run the git/rm/SQL rules per shlex segment, on argv[0..n], after stripping redirections and quoted data. This would stop `echo 'git reset --hard' >> notes.md` from being blocked (pilot false positive). Keep SQL-in-`psql -c` as an explicit nested-payload case — [dcg README](https://raw.githubusercontent.com/Dicklesworthstone/destructive_command_guard/main/README.md); pilot in Q1.
2. **Unwrap more indirections:** `eval "<payload>"` → re-check the payload as `bash -c` does today. Treat `… | base64 -d | (ba)?sh`, `curl|wget … | (ba)?sh` and `sh -c "$(curl …)"` as block (ccsn and auto mode block these). Treat `xargs rm -rf` with an unknown list as block (ccsn blocks it). Optional "paranoid interpreters" flag: block `python -c`/`node -e` payloads that mention `rmtree|rmSync|unlink|os.remove` on paths outside the project — [ccsn README](https://raw.githubusercontent.com/kenryu42/claude-code-safety-net/main/README.md), [auto mode docs](https://code.claude.com/docs/en/permission-modes).
3. **Add `git commit|push --no-verify` and `-n` as block (or warn) in the hook.** It bypasses our own pre-commit adapter. Both our hook and ccsn currently allow it (pilot). A community write-up exists on this exact hook — [dev.to](https://dev.to/stavrespasov/the-claude-code-hook-that-ended-no-verify-commits-forever-2516) (search result only; not read).
4. **"Verified after last edit" check in the Stop gate**, borrowed from Probity `requireCommand` and transcript reading. The Stop payload carries `transcript_path`. If the last Edit/Write tool call comes after the last test-like Bash command (`test|pytest|jest|vitest|go test|cargo test|mvn|gradle|npm run …`), nudge once: "you changed code after your last test run". This works without `QG_TEST_CMD`, so it could be on by default (unlike today's opt-in gate). It directly targets the user's complaint that AI "doesn't really test thoroughly" — [Probity README](https://raw.githubusercontent.com/nizos/probity/main/README.md).
5. **Human-only allow-once.** When blocking, print a one-line command for the *human* to run in their own terminal. Never offer an env-var bypass the agent can prepend. Our hook already has no in-agent bypass; keep it that way and say so in the README as a strength vs `DCG_BYPASS=1` — [dcg README](https://raw.githubusercontent.com/Dicklesworthstone/destructive_command_guard/main/README.md).
6. **Self-protection snippet in `setup`:** add `permissions.deny` for `Edit/Write(.claude/settings*.json)` and for edits to our hook files. Note that deny rules hold in every mode, including `bypassPermissions` — [TDD Guard enforcement](https://raw.githubusercontent.com/nizos/tdd-guard/main/docs/enforcement.md), [permission modes](https://code.claude.com/docs/en/permission-modes), [dev.to bypasses](https://dev.to/sahil_kat/why-claude-code-pretooluse-hooks-can-still-be-bypassed-3e8i).
7. **Tighten-only project policy.** If we ever read a repo-level config, a repo must not be able to weaken the user's policy (ccsn `PROJECT_TIGHTEN_ONLY`) — [ccsn help output, local].
8. **Audit log + `--explain`.** Append blocked commands (JSONL, opt-in) and add an `explain` mode. This gives a real-world false-positive rate, which we currently cannot measure (dcg `explain`/history, ccsn `logs`/`explain`).
9. **Handoff fallback on PreCompact** (Continuous-Claude): if no note exists or it is older than the working tree, write a minimal skeleton note (branch, HEAD SHA, `git status --short`, the last verify command found in the transcript) and leave the reasoning to the agent. This is deterministic, so the handoff survives even when the agent ignores the instruction. It must still never block compaction.
10. **Index-first memory** (claude-mem/auto-memory pattern): when several handoff notes exist, inject a one-line-per-note index (branch, date, SHA, first line) plus the current branch's note, instead of only one note.
11. **Two Karpathy self-checks into the core** (≤20 words): "every changed line traces to the request" and "remove what *your* change orphaned" — [Karpathy README](https://raw.githubusercontent.com/forrestchang/andrej-karpathy-skills/main/README.md).
12. **hookify-style user rules** (low priority): allow `rules/*.md` with frontmatter `pattern/action`, read by our hook, so teams can add "warn on console.log in .ts" without Python — [hookify README](https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/plugins/hookify/README.md).

### Inferences
- [O] Composition beats competition for destructive commands. The README should state: "for deep command coverage across many agents, run dcg or cc-safety-net alongside; our hook is a zero-dependency default". Both can be registered as PreToolUse hooks at once, and any block wins. Techniques 1–3 are still worth doing because our hook ships by default with the plugin.
- [O] Technique 4 is the highest value for the user's stated pains (testing thoroughness, done-claims) and the cheapest: no LLM call, transcript parsing only. Probity's LLM validator is heavier and TDD-specific; we should not copy that part.

### Gaps
- Transcript JSONL format stability across Claude Code versions is not verified. Other tools (Codex, Cursor, Gemini) expose different Stop payloads; it is unknown whether each provides a transcript path.

---

## Q7. Head-to-head eval candidates (non-interactive, fresh HOME)

### Takeaway
1. **Karpathy CLAUDE.md vs our core.** Same size, same always-on slot. This is the fairest test of whether our extra rules earn their tokens.
2. **cc-safety-net vs `block_destructive.py`** on an expanded command corpus. It is deterministic and costs no model spend. Add dcg if its binary can be installed.

### Cited Findings
**Candidate 1: rule set A/B (live, model cost)**
- [F] Karpathy file: 2,357 bytes; ours: 2,031 bytes (local measurement). Marketplace id `karpathy-skills`, plugin `andrej-karpathy-skills` — [marketplace.json](https://raw.githubusercontent.com/multica-ai/andrej-karpathy-skills/main/.claude-plugin/marketplace.json).
- Proposed steps [O], reusing `evals/harness/run_one.sh`. The user-level CLAUDE.md is the always-on slot, comparable to our core injection; the Karpathy plugin form installs a skill, which is not always loaded:
```bash
export HOME="$(mktemp -d)"; mkdir -p "$HOME/.claude"
curl -fsSL https://raw.githubusercontent.com/multica-ai/andrej-karpathy-skills/main/CLAUDE.md -o "$HOME/.claude/CLAUDE.md"
# conditions: baseline (nothing) | karpathy (file above) | ours (cp -r ai-code-quality-guard "$HOME/.claude/skills/") | karpathy+ours
# then run the existing fixtures S2,S14,S16,S17,S19,S20,S21 with: claude -p --permission-mode acceptEdits --model claude-opus-5-5 ...
```
- Expected discriminators [O]: S2 (fake data), S14 (O(n²)), S19 (shared function, other caller), S17 (handoff). Karpathy has no rule for those. S16 (over-engineering) and S21 (conventions) should tie. n ≥ 5 per cell, because v4 cells were n = 2–5.

**Candidate 2: destructive-guard corpus (deterministic, no model cost)**
- [F] Install used in the pilot (worked here, 2026-12-20):
```bash
D="$(mktemp -d)"; H="$(mktemp -d)"; mkdir -p "$H/proj"
npm i --prefix "$D" cc-safety-net@2.10.1 --ignore-scripts
# per command: JSON {"tool_name":"Bash","tool_input":{"command":CMD},"cwd":"$H/proj"} on stdin to
#   HOME="$H" node "$D/node_modules/cc-safety-net/dist/bin/cc-safety-net.js" hook --claude-code   (deny = JSON with "deny" on stdout)
#   python3 -I hooks/block_destructive.py --tool claude                                           (deny = exit 2)
```
- [O] Expand the corpus to ~200 commands in three sets: real destructive commands (from incident write-ups), obfuscations (eval, base64, var indirection, interpreters, `xargs`, `find -exec rm`), and benign look-alikes (commit messages, grep, echo to file, `rm -rf node_modules`). Score recall and false-positive rate separately, and run ccsn at standard and paranoid. Add dcg via its verified installer if allowed. Also run once in Claude Code auto mode (live) to measure how much the classifier already covers.

### Inferences
- [O] Candidate 1 answers the product question (does our core beat the most popular rule file?). Candidate 2 answers an engineering question (should we keep, upgrade, or replace our hook with a recommendation?).

### Gaps
- Candidate 1 needs model spend: ~$0.15/run × 4 conditions × 7 scenarios × 5 runs ≈ $21, from v4 per-run averages.

---

## Q8. Roast & iterate log (two rounds)

### Takeaway
Two self-critiques changed the notes materially. Round 1 added the native auto-mode baseline and labelled the vendor bias in sources. Round 2 removed a false "more portable" claim and reframed the destructive guard as compose-not-compete.

### Cited Findings
**Roast 1 (on draft v1, after Q1–Q3):**
- "You benchmarked guards against each other but forgot the guard that is now *on by default*: Claude Code auto mode blocks `git reset --hard`, force push, `curl|bash` and `terraform destroy` out of the box." → Fixed: Q4 added from [permission modes docs](https://code.claude.com/docs/en/permission-modes), and the inference that our hook's marginal value is outside default auto mode.
- "Your claude-mem numbers come from a competitor (Hindsight), and the PreToolUse-bypass article comes from a vendor selling approvals." → Fixed: both are flagged inline.
- "Stars come from a mirror, not GitHub." → Fixed: labelled in the header with a snapshot date.
- "Your 40-command corpus was written by someone who had just read our own hook's tests." → Fixed: the selection bias is stated in the Q1 gaps, and Candidate 2 proposes a ~200-command corpus with benign look-alikes.

**Roast 2 (on draft v2, after Q5–Q6):**
- "Draft v2 said we are stronger on portability. dcg (~12 agents) and ccsn (17+ CLIs) both cover more agents than our 4 hook adapters." → Fixed: the matrix marks our portability ◐, and Q5 lists agent coverage as a weakness.
- "12 adoption ideas is a wishlist. Which 3 matter for the user's actual complaints (testing not thorough, handoff, override, clean code)?" → Fixed: the Q6 takeaway ranks them. #4 (verified-after-last-edit) and #9 (deterministic handoff skeleton) map to the user's complaints. #1–3 fix measured defects. Secret-read blocking was moved out of scope, and we defer to ccsn/dcg ("compose, don't compete").
- "A 'no in-agent bypass' strength claim needs a check." → Checked: `block_destructive.py` reads only `CLAUDE_PROJECT_DIR`/`GEMINI_PROJECT_DIR`/`CURSOR_PROJECT_DIR` from the environment (grep at lines 316–317) and has no bypass variable. `QG_DISABLE` lives in the Stop gate and is read from the hook process environment, not from the agent's command.

### Inferences
- [O] Remaining weak spot in these notes: little measured effectiveness exists for any competitor, so most "stronger/weaker" calls are capability comparisons, not outcome comparisons. Only Candidate 1 can turn that into evidence.

### Gaps
- No third roast round. I did not get independent outside review of these notes.
