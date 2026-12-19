# AI coding mistakes in long-tail languages and specialized domains (late 2026)

Legend: **[GK]** = general practitioner knowledge, not tied to a fetched source in this session. Treat it as a well-established convention, not a measured statistic. Every row that has a source carries an inline link. Tables follow the format *AI-typical mistake → correct approach → cheapest check/tool*.

---

## Q1. How well do LLMs perform in low-resource and long-tail languages? (evidence)

### Takeaway
LLM accuracy drops measurably outside Python, JS and Java, mainly because there is less training data. The worst gaps are in COBOL and the legacy, hardware and embedded domains. The most dangerous pattern is that code compiles, or passes weak tests, while still being wrong, and the agent believes it succeeded. Benchmark rankings are noisy. Some niche languages, such as Elixir, score high on some benchmarks, so "low-resource" does not always mean "poor quality".

### Cited Findings
- A TOSEM systematic review of 111 papers (2020–2024) finds performance drops on low-resource programming languages and DSLs. On MultiPL-E, Python and Java score consistently higher than R and Julia, and the main bottleneck is data scarcity and imbalance — [Joel, Wu, Fard, arXiv 2410.03981](https://arxiv.org/html/2410.03981v3); paper list by language: [GitHub](https://github.com/jie-jw-wu/Survey-CodeLLM4LowResource-DSL)
- The Stack contains about 64 GB of Python, but only about 1 GB of OCaml and about 0.5 GB of Scheme/Racket. Fine-tuning on test-validated translated data (MultiPL-T) roughly doubled MultiPL-E performance for Racket and OCaml and brought Lua to parity with Python — [Cassano et al., MultiPL-T, arXiv 2308.09895](https://arxiv.org/html/2308.09895v6)
- AutoCodeBench has 3,920 problems across 20 languages. State-of-the-art models struggle, "particularly in low-resource languages". GPT-4o averaged 45.8, scoring 50.8 on Elixir and 34.0 on Racket — [arXiv 2508.09101](https://arxiv.org/abs/2508.09101). The secondary claim that "Elixir is the best language for LLMs" rests on a union upper-bound metric and only 61 Elixir problems in the Lite version, so treat it with caution — [codemyspec blog](https://codemyspec.com/blog/autocodebench-explained)
- Legacy-Bench (Factory) covers COBOL (46% of tasks), Java 7, BASIC, C89, Fortran and Assembly. Pass rates across 12 agent/model combinations range from 16.9% to 42.5%. Of the 44 tasks no model solved, 31 are COBOL. In 97% of failures the agent believes it solved the task. Failure modes include subtle cascading calculation errors, missed edge-case subsets, wrong field widths and numeric formats, byte-level and trailing-newline errors, and misreading the spec — [Factory Legacy-Bench](https://factory.com/news/legacy-bench)
- COBOLAssist reports that LLMs often produce COBOL that does not compile (incomplete code, syntax and type errors), and that a compiler-feedback self-debug loop improves results. COBOLEval has 146 problems — [arXiv 2604.03978](https://arxiv.org/html/2604.03978v1); [COBOL-Coder arXiv 2604.03986](https://arxiv.org/abs/2604.03986)
- Vendor-reported COBOL/Fortran migration numbers for new OpenAI models (COBOL up from 10.9% to 72.1%) are unverified secondary reporting — [DevOps.com](https://devops.com/openai-puts-cobol-migration-to-the-test-and-its-newest-models-mostly-pass)
- Verilog/RTL: most LLM RTL errors come from missing RTL knowledge, poor understanding of circuit concepts, ambiguous specs or misread multimodal inputs (timing diagrams, tables), not from weak reasoning. RAG over a domain knowledge base plus a simulate → localize → fix loop reached 91% on VerilogEval in v1 and 98.1% in v2 with a different model, so the two figures are not comparable — [arXiv 2508.05266](https://arxiv.org/html/2508.05266v1); benchmark: [VerilogEval revisit, arXiv 2408.11053](https://arxiv.org/pdf/2408.11053)
- Embedded: a hardware-in-the-loop study of GPT-3.5, GPT-4 and PaLM 2 over 450 trials found that embedded code is poorly represented in training data, although the reasoning was often still useful — [arXiv 2307.03817](https://arxiv.org/html/2307.03817v1). LLM firmware often has security flaws and misses real-time constraints. Gaps remain in memory handling and peripheral interactions even after iteration — [arXiv 2509.09970](https://arxiv.org/html/2509.09970v1). When the only feedback is the compiler, the agent submits firmware that builds cleanly but is broken — [EmbedGym, arXiv 2611.21845](https://arxiv.org/pdf/2611.21845). Embedded ML pipelines show semantic errors that pass compilation — [arXiv 2509.10946](https://arxiv.org/pdf/2509.10946)
- CUDA: about 1 in 17 test-passing LLM kernels has a memory or thread-safety violation (out-of-bounds reads, uninitialized reads, data races). Nearly half of these still give correct output, and a sanitizer run on only the tested inputs misses about half the violations — [Correct but Unsafe, arXiv 2612.06798](https://arxiv.org/abs/2612.06798). KernelBench checks correctness with only 5 random inputs. Correctness was overestimated by about 31%, and models hard-code bypasses for specific tensor values — [KernelBench arXiv 2502.10517](https://arxiv.org/html/2502.10517v1); [KernelBench-Verified arXiv 2607.16241](https://arxiv.org/pdf/2607.16241); [CUDABench](https://arxiv.org/html/2603.02236)
- Smart contracts: about 1,033 Solidity contracts generated by GPT-4.1, Gemini-2.5 and Sonnet-4.5 and scanned with Slither had per-model vulnerability rates of 47.4%, 53.2% and over 75%. Reentrancy was the largest named category (48, 71 and 138 findings), followed by access control (10, 16, 70), logic errors, integer issues, missing input validation, DoS and insecure randomness. Each additional 100 LOC adds roughly 15% more vulnerabilities. DeFi prompts were the worst. Note that Slither low-severity findings dominate, and the paper has internal inconsistencies in counts and model names — [Do et al., arXiv 2602.04039](https://arxiv.org/html/2602.04039v1). Another study found syntax and coherence improved but critical vulnerabilities remained, making the code unsuitable for autonomous development — [CEUR-WS Vol-4075](https://ceur-ws.org/Vol-4075/paper1.pdf). LLM vulnerability detection behaves differently on Solidity 0.8 than on 0.4 — [arXiv 2501.07058](https://arxiv.org/pdf/2501.07058)
- Real incident: Moonwell (Feb 2026, Base/Optimism) lost about $1.78M in bad debt. A governance proposal configured the cbETH oracle using only the cbETH/ETH exchange rate, so cbETH was priced at about $1.12 instead of about $2,200. The PRs contained commits co-authored by Claude Opus 4.6. Auditor Pashov said a senior developer could have made the same mistake and that an integration test would have caught it. This is attribution by commit metadata, not a confirmed root cause in the post-mortem — [Cointelegraph](https://cointelegraph.com/news/moonwell-exploit-cbeth-oracle-misprice-ai-commits-testing-audits)
- Offensive side: AI agents can autonomously find and exploit smart contract vulnerabilities (research prototype) — [The Register](https://www.theregister.com/2025/07/10/ai_agents_automatically_steal_cryptocurrency/); [arXiv 2507.05558](https://arxiv.org/html/2507.05558v3). LLMs can generate proof-of-concept exploits for single-contract bugs but struggle with cross-contract ones — [Prompt to Pwn, arXiv 2508.01371](https://arxiv.org/pdf/2508.01371)
- ML/notebooks: LLMs (DeepSeek Coder, Code Llama, CodeQwen, Copilot) apply data-dependent operations too early in the pipeline, which leaks test information, and handle subject overlap between train and test poorly — [arXiv 2505.18220](https://arxiv.org/pdf/2505.18220). Practitioner reports show LLMs scaling or engineering features on the whole dataset before the split — [Substack](https://fetchdecodeexecute.substack.com/p/can-llms-spot-machine-learning-pitfalls); [TDS](https://towardsdatascience.com/my-model-was-cheating-on-its-own-test/). The fix is to move preprocessing and feature selection after `train_test_split` — [LeakageDetector 2.0, arXiv 2509.15971](https://arxiv.org/pdf/2509.15971); taxonomy: [arXiv 2311.04179](https://arxiv.org/pdf/2311.04179)
- Accessibility: coding agents averaged about 80 violation instances and 3.6 distinct WCAG success criteria per site, with recurring contrast problems — [arXiv 2611.29822](https://arxiv.org/pdf/2611.29822). One cited report found 84% of ChatGPT-generated sites had violations, mostly text resizing, contrast and semantic relationships — [Guriţă & Vatavu W4A 2025](https://mintviz.usv.ro/publications/2025.W4A.3.pdf). Results shift with prompt, model and measurement method, and explicit prompting helps but does not solve the problem — [ASSETS 2026](https://faculty.washington.edu/wobbrock/pubs/assets-26.04.pdf); [FeedA11y, arXiv 2503.15885](https://arxiv.org/pdf/2503.15885)
- Apex: agents optimize the snippet, not the transaction. Even code without obvious SOQL-in-loop can blow the shared transaction budget, and prompt instructions alone cannot guarantee limit compliance — [Salesforce blog](https://www.salesforce.com/blog/governor-limit-testing-ai-generated-code/). A transaction is limited to 100 SOQL queries, and a limit exception cannot be caught — [Apex docs](https://developer.salesforce.com/docs/atlas.en-us.apexcode.meta/apexcode/apex_limits_tips.htm); [ApexGuru](https://developer.salesforce.com/blogs/2025/09/inside-apexguru-agentic-code-fixing)

### Inferences
- Common thread: in long-tail stacks the cheap signal (it compiles, a few tests pass) is weak, so a "passive skill" must require a **domain oracle**: simulator or testbench (HDL), sanitizer on varied inputs (CUDA), static analyzer plus fuzz/invariant tests (Solidity), Limits-class assertions (Apex), byte-exact golden-file diffs (COBOL), HIL or emulator (firmware).
- Agent overconfidence (97% of failures believed solved) is the strongest argument for a "verify before claiming done" rule, and it is worse where the agent has little training data.
- Errors come from **missing domain knowledge**, not reasoning (RTL study). So the best mitigation is retrieving local conventions and official docs before writing (RAG), not "think harder".
- Larger generated code means more vulnerabilities (+15% per 100 LOC in Solidity). Smaller diffs and reusing audited libraries (OpenZeppelin) are cheap wins.

### Gaps
- No per-language MultiPL-E pass@1 numbers were retrieved for 2026 frontier models. Older tables are from 2023–24 and out of date.
- No published study was found measuring LLM error rates specifically for Move, Vyper, ABAP, Power Fx, Apps Script, Nim, Zig, Ada, Perl, MATLAB, Clojure or Luau. Those rows below are [GK].
- No systematic measurement was found of how often AI tools emit SOQL-in-loop (sources are vendor material).
- The Moonwell "missing multiplication" detail appears only in secondary DEV posts and is unverified.

---

## Q2. Per-language tables (mistake → correct approach → cheapest check)

### Takeaway
These failures recur across all long-tail languages. The model writes "Python/Java with different syntax" instead of the language's own idioms and runtime model. It also assumes an older API or version, and skips the language's own safety checker.

### Cited Findings / tables
(Rows are [GK] unless linked. Sources above support the categories in general.)

**Scala / Spark** [GK]
| Mistake | Correct | Check |
|---|---|---|
| `collect()` / `toPandas()` on big data | Keep it distributed, use `take`/`limit`, aggregate first | Spark UI, review for `collect` |
| Python/Scala UDF where a built-in exists | Use `pyspark.sql.functions` built-ins, which Catalyst can optimize | `explain()` plan |
| Shuffle-heavy joins, ignoring skew | Broadcast small side, enable AQE, salt skewed keys | Spark UI stage skew |
| Mixing Scala 2 and 3 syntax, wrong implicits/given | Match the project's `scalaVersion` | `sbt compile`, scalafmt |
| Mutable vars and `null` | `Option`, immutable collections | scalafix / WartRemover |

**Elixir / Erlang (OTP)** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Defensive try/rescue everywhere | "Let it crash" with a supervision tree | Code review, `mix credo` |
| Unbounded GenServer bottleneck or blocking `call` | Partition work, use Task/async, set timeouts | Observer, `:sys.get_state` |
| Large binaries or atoms created from user input | `String.to_existing_atom`, no dynamic atoms | `mix credo`, sobelow |
| Ecto queries in loops (N+1) | `preload` / joins | Ecto log, telemetry |
| Hallucinated library functions | Check HexDocs for the installed version | `mix compile --warnings-as-errors`, dialyzer |

**Haskell** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Space leaks from lazy `foldl` and lazy accumulators | `foldl'`, strict fields, `BangPatterns` | `+RTS -s`, heap profile |
| Partial functions (`head`, `fromJust`) | Total pattern matches, `NonEmpty` | `-Wall -Wincomplete-patterns`, hlint |
| `String` for heavy text | `Text` / `ByteString` | hlint |
| Missing extensions or wrong GHC version | Read the `.cabal` file / `package.yaml` | `cabal build` |

**OCaml / F#** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Mixing up OCaml and F# syntax (they look alike) | Confirm the language and its stdlib (Base/Core vs Stdlib, .NET) | `dune build` / `dotnet build` |
| Non-tail-recursive list functions on large input | Tail recursion, `List.rev` accumulator | Large-input test |
| Ignoring warnings for non-exhaustive matches | Make matches exhaustive | Warnings as errors |
| F#: mutable .NET style everywhere | Immutable records, Result types | Fantomas, analyzers |

**Clojure** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Unbalanced parentheses or misplaced forms | Structural editing, short functions | `clj-kondo` |
| Lazy seq side effects (`map` for effects) | `doseq` / `run!` / `mapv` | clj-kondo, REPL |
| Reflection warnings in Java interop | Type hints | `*warn-on-reflection*` |
| Atoms holding big shared state without care | Pure functions, atoms only at the edges | Review |

**Lua / Roblox Luau** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Globals by default | `local` everywhere | luacheck / selene |
| 0-based indexing, `#` on tables with holes | 1-based, no holes | Unit test |
| Roblox: trusting client input via RemoteEvents | Server-side validation and authority | Code review, Studio test |
| Deprecated APIs (`wait()`, `spawn`) | `task.wait`, `task.spawn` | selene, Roblox docs |
| No type annotations in Luau | `--!strict` | Luau type checker |

**R** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Growing vectors in loops | Vectorize or preallocate | profvis |
| Mixing tidyverse and base styles, outdated `plyr` | Follow the project convention | lintr |
| `sapply` returning a surprise type | `vapply` / `purrr::map_*` | testthat |
| No `set.seed`, no `sessionInfo` / `renv` | Seed plus `renv.lock` | renv |
| Treating factors as strings | Convert types explicitly | `str()` |

**Julia** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Type-unstable functions, non-const globals | Concrete types, `const`, function barriers | `@code_warntype`, JET.jl |
| Benchmarking the first (compiling) call | BenchmarkTools `@btime` | BenchmarkTools |
| 0-based thinking, Python-isms | 1-based, `eachindex` | Tests |
| Allocations in hot loops (slices copy) | `@views`, in-place `.=` | `@allocated` |

**MATLAB** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Growing arrays in loops | Preallocate, vectorize | Code Analyzer (mlint) |
| Using toolbox functions the user lacks | Check `ver` / licenses | `ver` |
| `i`/`j` as loop variables, shadowing builtins | Use other names | Code Analyzer |

**Perl** [GK]
| Mistake | Correct | Check |
|---|---|---|
| No `use strict; use warnings` | Always enable both | `perl -c`, Perl::Critic |
| Two-arg `open`, shell interpolation | Three-arg open, list-form `system` | Perl::Critic |
| Wrong list/scalar context | Explicit `scalar()` | Tests |

**Zig / Nim** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Zig: API from an older version (fast-changing stdlib, allocator APIs, build.zig) | Pin the Zig version, read the stdlib source | `zig build test` |
| Zig: forgetting `defer`/`errdefer` for frees | Explicit allocator ownership | `std.testing.allocator` leak check |
| Nim: wrong memory model assumptions (ORC/ARC), outdated stdlib | Check the Nim version | `nim check` |

**Fortran** [GK + Legacy-Bench]
| Mistake | Correct | Check |
|---|---|---|
| Missing `implicit none` | Always declare it | `-Wall -fimplicit-none` |
| Wrong array order (row-major loops on column-major data) | Make the leftmost index the innermost loop | Profiling |
| Mixing F77 fixed-form and modern free-form | Follow the file form | Compiler |
| Changing KIND/precision silently | Keep `real(kind=dp)` | Golden-output diff |

**COBOL** — [Legacy-Bench](https://factory.com/news/legacy-bench), [COBOLAssist](https://arxiv.org/html/2604.03978v1)
| Mistake | Correct | Check |
|---|---|---|
| Wrong PIC clauses or field widths, numeric format drift | Keep record layouts byte-exact | Golden-file `cmp`/diff |
| Floating point for money | `COMP-3` / packed decimal, explicit ROUNDED | Tests on boundary values |
| Syntax and type errors (does not compile) | Compiler-feedback loop | GnuCOBOL `cobc` |
| Missing trailing newline or off-by-one-byte output | Byte-exact output | `cmp` |

**Ada** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Disabling runtime checks for "speed" | Keep the checks, prove with SPARK | GNATprove |
| Weak typing (everything `Integer`) | Range and subtypes | GNAT warnings |

**Assembly** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Wrong calling convention or ABI (callee-saved registers, stack alignment) | Follow the platform ABI (SysV, Win64, AAPCS) | Tests via a C harness |
| Mixing AT&T and Intel syntax | Match the assembler | Assemble |
| Wrong flags or instruction semantics | Check the ISA manual | Emulator (QEMU/Unicorn) |

**Objective-C** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Retain cycles in blocks | `__weak` self | Instruments Leaks |
| Messaging nil hides bugs | Nullability annotations | Clang analyzer |
| UI work off the main thread | `dispatch_async(main)` | Main Thread Checker |

**Groovy (Gradle / Jenkins)** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Mixing up Gradle Groovy DSL and Kotlin DSL | Match the `build.gradle(.kts)` in use | `gradle help` |
| Deprecated `compile` configuration, eager tasks | `implementation`, `tasks.register` | `--warning-mode all` |
| Jenkins: non-CPS-serializable code, scripted vs declarative confusion | `@NonCPS` where needed, follow the existing pipeline style | Jenkins linter / replay |
| Secrets echoed in pipeline logs | `withCredentials` | Log review |

**VHDL / Verilog** — [RTL errors](https://arxiv.org/html/2508.05266v1)
| Mistake | Correct | Check |
|---|---|---|
| Blocking `=` in sequential logic, unintended latches | `<=` in `always_ff`, full assignments in `always_comb` | Verilator `--lint-only` |
| Misreading timing diagrams or specs | Convert specs to text and tables, ask | Testbench sim |
| Unsynthesizable constructs (`#delay`, `initial` in RTL) | Synthesizable subset | Yosys synth |
| CDC without synchronizers | 2-FF synchronizers, async FIFO | CDC lint |

**Solidity / Vyper** — [arXiv 2602.04039](https://arxiv.org/html/2602.04039v1)
| Mistake | Correct | Check |
|---|---|---|
| Reentrancy (external call before state update) | Checks-effects-interactions, ReentrancyGuard | Slither |
| Missing access control (`onlyOwner`/roles) | OpenZeppelin AccessControl | Slither, review |
| Unchecked arithmetic, `unchecked{}` misuse, <0.8 code | Solidity ≥0.8, careful `unchecked` | Foundry fuzz |
| Oracle misconfiguration or spot-price oracles (cf. Moonwell) | Chainlink/TWAP, unit conversion tests, sanity bounds | Fork integration test |
| `tx.origin` auth, `block.timestamp` randomness | `msg.sender`, VRF | Slither |
| Unchecked low-level call return values | Check `success`, SafeERC20 | Slither |
| Writing your own token or math | Audited libraries | — |
Deeper checks: Mythril (symbolic), Foundry invariant tests, Echidna. Vyper [GK]: check compiler-version advisories and use `@nonreentrant`.

**Move (Aptos/Sui)** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Solidity mental model (mappings, `msg.sender`) | Resource/object model, abilities (`key`, `store`, `drop`, `copy`) | `aptos move compile` / `sui move build` |
| Mixing Aptos and Sui dialects | Confirm the chain | Move Prover |
| Giving `copy`/`drop` to value-bearing assets | Minimal abilities | Move Prover |

**Apex (Salesforce)** — [Salesforce](https://www.salesforce.com/blog/governor-limit-testing-ai-generated-code/)
| Mistake | Correct | Check |
|---|---|---|
| SOQL or DML in loops | Bulkify: collect IDs, one query, one DML on a list | Salesforce Code Analyzer (PMD) |
| Snippet-local thinking that ignores the whole transaction budget | Trigger handler pattern, one trigger per object | `Limits` class asserts in tests |
| Tests with 1 record, `SeeAllData=true` | 200-record bulk tests, test data factory | Coverage ≥75% plus asserts |
| Ignoring sharing and FLS | `with sharing`, `WITH USER_MODE` | Code Analyzer |

**ABAP** [GK]
| Mistake | Correct | Check |
|---|---|---|
| `SELECT` in `LOOP` and `SELECT *` | `FOR ALL ENTRIES` / JOIN, specific fields | ATC / Code Inspector |
| Old procedural syntax on S/4 and ABAP Cloud | Modern syntax, released APIs only | ATC Cloud readiness |
| Modifying the SAP standard | Use BAdIs and enhancements | Transport review |

**Low-code (Power Fx, Google Apps Script)** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Power Fx: non-delegable functions on large data sources (silent 500/2000-row truncation) | Delegable filters | Studio delegation warnings |
| Apps Script: `getValue`/`setValue` per cell in loops | Batch `getValues`/`setValues` | Execution transcript, quotas |
| Apps Script: over-broad OAuth scopes, the 6-minute runtime limit | Minimal scopes in the manifest, chunk work with triggers | Manifest review |

### Inferences
- About 70% of the rows map to four universal rules: (1) detect the exact version, dialect and toolchain first; (2) use the language's own linter or type checker as an oracle; (3) don't import another language's mental model; (4) check performance patterns specific to the runtime (laziness, GC, governor limits, delegation).

### Gaps
- The [GK] rows are not empirically ranked by frequency. No study gives per-language AI error distributions for most of these languages.

---

## Q3. Per-domain tables

### Takeaway
Domain failures are mostly **silent and semantic**: leakage, races, wrong rounding, missing audit trails, or inaccessible UI that still "works". Every domain needs one cheap domain-specific oracle.

### Cited Findings / tables

**Data science / ML notebooks** — [arXiv 2505.18220](https://arxiv.org/pdf/2505.18220), [LeakageDetector](https://arxiv.org/pdf/2509.15971)
| Mistake | Correct | Check |
|---|---|---|
| `fit`/`fit_transform`, feature selection or SMOTE before the split | sklearn `Pipeline` inside CV | grep for `fit` before the split, LeakageDetector |
| Random split on grouped or temporal data (subject overlap) | `GroupKFold`, `TimeSeriesSplit` | Check for overlap between train and test IDs |
| Tuning on the test set | Separate validation set or nested CV | Review |
| No seeds, unpinned environment | Seed numpy, torch and Python; lockfile | Rerun and compare |
| pandas chained assignment (`SettingWithCopyWarning`) [GK] | `.loc[]`, Copy-on-Write (pandas ≥2/3) | Warnings as errors |
| Accuracy on imbalanced data [GK] | PR-AUC, F1, calibration | Baseline comparison |
| Out-of-order notebook execution [GK] | Restart & Run All | `nbconvert --execute` |

**Data engineering** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Non-idempotent loads (append on retry) | MERGE/upsert, partition overwrite | Rerun the job twice and compare counts |
| Wide shuffles, small-files problem | Partitioning, broadcast, compaction | Spark UI |
| No data tests | dbt `unique`/`not_null`/`relationships`, Great Expectations | `dbt test` |
| Timezone-naive timestamps | Store UTC | Tests |

**Game development (Unity / Unreal)** [GK]
| Mistake | Correct | Check |
|---|---|---|
| `GetComponent`/`Find` in `Update()` | Cache in `Awake`/`Start` | Profiler |
| Per-frame allocations (LINQ, strings, `new` in Update) causing GC spikes | Pooling, preallocation | GC Alloc column in Profiler |
| Physics in `Update` instead of `FixedUpdate`, no `deltaTime` | `FixedUpdate`, `Time.deltaTime` | Test at different frame rates |
| Unreal: raw `UObject*` without `UPROPERTY` (gets GC'd) | `UPROPERTY`/`TObjectPtr` | Crash/GC test |
| Heavy work on Tick | Timers and events | Unreal Insights |

**Embedded / firmware** — [arXiv 2509.09970](https://arxiv.org/html/2509.09970v1), [EmbedGym](https://arxiv.org/pdf/2611.21845)
| Mistake | Correct | Check |
|---|---|---|
| `malloc` or heap use, recursion | Static allocation | Map file, `-fstack-usage` |
| Blocking, printf or locks in an ISR | Minimal ISR, set a flag or queue, defer work | Review |
| Missing `volatile` or atomics on shared ISR data | `volatile` plus critical sections or atomics | MISRA checker (cppcheck-misra, PC-lint) |
| Wrong register or peripheral details (hallucinated HAL) | Datasheet / reference manual, vendor HAL version | HIL or emulator (Renode/QEMU) |
| Assuming "it compiles" means done | Closed-loop hardware or simulation test | EmbedGym-style sim |

**HPC / GPU** — [arXiv 2612.06798](https://arxiv.org/abs/2612.06798), [KernelBench-Verified](https://arxiv.org/pdf/2607.16241)
| Mistake | Correct | Check |
|---|---|---|
| Missing bounds check, races, missing `__syncthreads` | Guard indices, sync shared memory | `compute-sanitizer` (memcheck, racecheck, initcheck) [GK tool name] on varied shapes |
| Uncoalesced access, bank conflicts [GK] | Contiguous per-warp access, padding | Nsight Compute |
| Tests only at "nice" sizes | Odd and non-power-of-2 shapes, varied layouts | Fuzz shapes |
| Hard-coding to pass tests | Hidden or varied test distributions | Review |

**Scientific computing** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Comparing floats with `==` | Tolerance (`isclose`, ULPs) | Tests |
| Expecting bitwise reproducibility across parallel reductions or GPUs | Deterministic modes, Kahan sum, documented tolerance | Repeat runs |
| Silent dtype downcast (float32) | Explicit dtype | Assertions |
| Units confusion | Unit libraries (pint, Unitful.jl) | Dimension tests |

**Mobile** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Network or disk I/O on the main thread | Coroutines/async, background queues | Android StrictMode, Xcode Main Thread Checker |
| Polling, wake locks, frequent GPS | WorkManager/BGTasks, batching | Battery Historian / Energy Log |
| Leaking Activity/Context | Lifecycle-aware components | LeakCanary |
| Deprecated APIs, missing runtime permissions | Check target SDK | Lint |

**Accessibility UI** — [arXiv 2611.29822](https://arxiv.org/pdf/2611.29822), [W4A 2025](https://mintviz.usv.ro/publications/2025.W4A.3.pdf)
| Mistake | Correct | Check |
|---|---|---|
| Low contrast | WCAG AA 4.5:1 | axe-core / Lighthouse |
| `div` buttons, missing labels or alt text, wrong heading order | Semantic HTML first, ARIA last | axe plus keyboard-only test |
| Fixed px text that breaks on resize | rem units, reflow | Zoom to 200% |
| Relying only on automated tools | Manual screen reader pass | NVDA / VoiceOver |

**i18n / l10n** [GK]
| Mistake | Correct | Check |
|---|---|---|
| String concatenation for sentences | ICU MessageFormat with placeholders | Pseudo-localization |
| Hand-made plurals (`n==1`) | CLDR plural rules | Tests in ar, pl, ru |
| Hard-coded date, number or currency formats | `Intl` / locale APIs | Locale switch test |
| `toUpperCase` without a locale (Turkish i), byte-length string slicing | Locale-aware, grapheme-aware APIs | Unicode tests |
| LTR-only layout | Logical CSS properties | RTL pseudo-locale |

**Regulated domains (finance / healthcare)** [GK]
| Mistake | Correct | Check |
|---|---|---|
| Floats for money | Decimal or integer minor units, explicit rounding mode (HALF_EVEN where required) | Property tests |
| Logging PII or PHI | Redaction, data minimization | Log scanning (e.g. Presidio) |
| No audit trail, or a mutable one | Append-only audit log (who, what, when) | Review |
| Inventing compliance claims ("HIPAA compliant") | Cite the actual control | Compliance review |

### Inferences
- An oracle exists for every domain: sanitizer, Profiler, axe, `dbt test`, pseudo-locale, Slither. A passive skill should say "name and run the domain oracle before claiming done".

### Gaps
- No empirical rates were found for AI errors in Unity/Unreal, mobile battery use, i18n, or finance rounding. These rows are [GK].

---

## Q4. A general strategy when the agent has weak knowledge of a language or domain

### Takeaway
Use local evidence and tools as the oracle. Weak priors call for smaller steps and stated uncertainty.

### Cited Findings
- Errors come mainly from missing domain knowledge, and RAG plus a simulate-and-fix loop resolves most of them — [arXiv 2508.05266](https://arxiv.org/html/2508.05266v1)
- Compiler feedback loops improve COBOL success — [COBOLAssist](https://arxiv.org/html/2604.03978v1). But compiler-only feedback produces broken firmware that compiles — [EmbedGym](https://arxiv.org/pdf/2611.21845)
- Agents wrongly believe they succeeded in 97% of legacy failures — [Legacy-Bench](https://factory.com/news/legacy-bench)
- Translating from a high-resource language with validated tests helps low-resource languages — [MultiPL-T](https://arxiv.org/html/2308.09895v6)

### Protocol (synthesized; the steps are inferences from the findings above)
1. **Detect** the language, version, dialect and toolchain from manifests (`mix.exs`, `.cabal`, `build.zig`, `sfdx-project.json`, `foundry.toml`, `pom.xml`, `*.gemspec`). Never assume the latest version.
2. **Read 2–3 local files** of the same kind and copy their conventions (naming, error handling, test style).
3. **Consult official docs or source for every API you are unsure of.** Prefer grepping the installed dependency over memory.
4. **Use the oracle chain:** compiler/type checker → linter → tests → domain oracle (sim, sanitizer, analyzer, golden diff, HIL).
5. **Make small diffs** and compile after each step. Reuse audited libraries rather than generating them.
6. **Test boundaries specific to the domain:** odd sizes, bulk size 200, byte-exact output, a different locale, the time-series split.
7. **Say how confident you are:** say "unverified in <lang/version>", list what you could not run, and never claim "done" without the oracle passing.
8. **Escalate** for high-stakes domains (smart contracts, finance, medical, safety-critical): recommend an audit or human review.

### Gaps
- No controlled study was found comparing these behavioral protocols head-to-head across languages.

---

## ROAST & ITERATE log

**Roast 1 (after the first draft):**
- "Your tables are 80% [GK]. The coordinator asked for evidence, and this reads like a blog listicle." → Fix: added a dedicated evidence section (Q1) with numbers per domain (Solidity, CUDA, COBOL, RTL, embedded, a11y, ML, Apex) and labeled each row's provenance honestly. GK rows are marked as such rather than given fake citations.
- "The AutoCodeBench Elixir 'best language' claim is hype." → Fix: added the caveats (union metric, n=61, translated tasks).
- "Moonwell is presented as an 'AI exploit'." → Fix: reframed it as a governance oracle misconfiguration with AI co-authored commits and the auditor's nuance. It is not a confirmed AI root cause.

**Roast 2 (after revision):**
- "The Solidity '75% Sonnet' figure will be quoted out of context." → Fix: noted that Slither low-severity findings dominate and that the paper has internal inconsistencies.
- "The CUDA numbers mix KernelBench overestimation with safety violations." → Fix: separated correctness overestimation (~31%) from safety violations (~1 in 17 among passing kernels).
- "The general strategy is generic advice." → Fix: tied each step to a finding (RAG, compiler loop, the compiler-only trap, 97% overconfidence), with concrete manifest file names.
- "Too long for a passive skill." → Kept the tables to 3–7 rows each. The skill writer should compress to the universal rules in the Q2 inferences plus the Q3 domain-oracle list.
