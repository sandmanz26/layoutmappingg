# Non-idiomatic and suboptimal AI code in mainstream languages, with verified linter rule IDs (checked 2026-12-19)

**How the rule IDs were checked.** On 2026-12-19 I downloaded each tool's official rule index or doc page and searched it for every ID listed here. Where an index was rendered by JavaScript, I used the rule source or the installed CLI instead (sqlfluff 4.6.1 `sqlfluff rules`; typescript-eslint config source on `main`). Any ID I could not confirm is marked **UNVERIFIED**.

**Versions seen in the docs at check time:**

| Tool | Version | Where the version came from |
|---|---|---|
| ESLint | v10.17.0 | docs header |
| typescript-eslint | 8.76.0 | `packages/eslint-plugin/package.json` on main |
| eslint-plugin-react-hooks | 7.0.0 | package.json on react main |
| Ruff | 0.17.8 | PyPI |
| golangci-lint | v2.x | docs mention v2.13.0 |
| Clippy | stable | stable lint list |
| staticcheck | current | staticcheck.dev checks page |
| clang-tidy | 24.0.0git | docs are LLVM main ("Extra Clang Tools 24.0.0git") |
| SwiftLint | 0.65.1 | rule directory |
| RuboCop | 1.93.0 | `version.rb` on master |
| PHPStan | 2.x | levels 0–10 |
| detekt | 2.0.0-alpha.8 | docs site |
| PSScriptAnalyzer | current | rule docs `ms.date: 07/21/2026` |
| sqlfluff | 4.6.1 | pip install |
| .NET CA rules | current | learn.microsoft.com |
| vs-threading VSTHRD | current | main |

**About the one-line meanings in the tables.** The IDs were string-checked against the docs. The meanings come from rule titles I saw where the doc exposed them (CA*, VSTHRD*, sqlfluff, PSSA, hadolint, SC2086). The rest are standard titles that I did not re-read one by one; the Gaps section says the same.

## Q1. What does research say about how idiomatic and maintainable LLM code is, per language? Which languages do LLMs do worst in?

### Takeaway
LLM code is mostly functionally plausible, but its problems are overwhelmingly maintainability and idiom issues, not crashes:
- Sonar (Java): over 90% of the issues found were code smells.
- Wang et al. (Python): 66–90% of samples differed in style from human code. The most common category was "API preference", i.e. not using the expected built-in or repository helper.
- Kharma et al.: models default to old idioms (not Java 17 features; outdated C++ methods).

Low-resource languages (OCaml, Racket/Scheme, Lua, Julia, R) do clearly worse. LLM-translated code tends to carry over the source language's idioms, for example C-style unsafe Rust.

### Cited Findings
- Sonar analysed more than 4,400 Java assignments from six LLMs (GPT-5 minimal, Claude Sonnet 4, Claude 3.7 Sonnet, OpenCoder-8B, Llama 3.2 90B, GPT-4o) with SonarQube. Code smells were over 90% of all issues for every model. The bug and smell categories it names include resource leaks, API-contract violations and concurrency/threading bugs. — [Sonar blog](https://www.sonarsource.com/blog/the-coding-personalities-of-leading-llms)
- In the same report:
  - Claude Sonnet 4 wrote more than 3× the lines of OpenCoder-8B for the same tasks.
  - Comment density was 16.4% for Claude 3.7 Sonnet and 4.4% for GPT-4o.
  - GPT-5 minimal had the highest rate of maintainability issues and concurrency bugs.

  — [Sonar blog](https://www.sonarsource.com/blog/the-coding-personalities-of-leading-llms)
- OpenCoder-8B had the highest issue density, 32.45 issues per KLOC. For one newer model, dead or redundant code was more than 42% of its code smells. These figures come from the search summary of the report; I did not open the PDF. — [Sonar executive summary PDF](https://www.sonarsource.com/the-coding-personalities-of-leading-llms-executive-summary.pdf); [The Register](https://www.theregister.com/2025/08/13/ai_model_personalities_shape_the/)
- Wang et al., "Beyond Functional Correctness", Python only (230 CoderEval tasks):
  - 24 types of style inconsistency, grouped into 5 dimensions.
  - Average frequency per dimension: Statement/Expression 73.1%, Formatting 52.4%, Fault Tolerance 24.3%, Control Flow 18.0%, Semantic 7.5%.
  - The most frequent single type was API Preference (325.0% summed over the 5 models).
  - Share of samples with any inconsistency: CodeLlama-7B 66.2%, StarCoder2-7B 82.4%, DeepSeekCoder-1.3B 88.5%, DeepSeekCoder-6.7B 89.9%, GPT-4 90.1%.
  - Examples: building a list with append instead of a comprehension; using `startswith` instead of the repository helper; extra bounds-checking code where slicing is already safe.

  — [arXiv 2407.00456v2](https://arxiv.org/html/2407.00456v2)
- Kharma et al., a multi-language, multi-model study (Python, Java, C++, C): "many models fail to use modern features such as Java 17", and outdated methods are especially common in C++. Security effectiveness varies by language. — [arXiv 2502.01853](https://arxiv.org/abs/2502.01853)
- LLM-generated code shows more code smells than the reference solutions. Smell increase: Falcon 42.28%, Gemini Pro 62.07%, ChatGPT 65.05%, Codex 84.97%. — [arXiv 2510.03029](https://arxiv.org/abs/2510.03029v1)
- 52–78% of samples had at least one code smell, while 98.5% were syntactically valid (three open models, 6,048 samples). This is a master's thesis, so weaker evidence. — [Saarland thesis](https://www.se.cs.uni-saarland.de/theses/QingqingDongMA.pdf)
- Two refactoring-to-idiom studies show that rule-based plus LLM hybrids beat prompting alone (over 90% accuracy). This implies that plain prompting under-uses idioms. — [Zhang et al. FSE'24, arXiv 2406.03660](https://arxiv.org/abs/2406.03660); [arXiv 2501.17024](https://arxiv.org/html/2501.17024v1)
- MultiPL-T (Cassano et al.):
  - Code LLMs "struggle with low-resource languages". The Stack has about 64 GB of Python versus about 1 GB of OCaml and about 0.5 GB of Scheme/Racket.
  - Self-instruct data in those languages is of poor quality.
  - Fine-tuning on translated data brought Lua up to the model's Python level, and doubled Racket and OCaml to near Ruby/C# level.

  — [arXiv 2308.09895](https://arxiv.org/html/2308.09895v6)
- C→Rust translation:
  - In baseline LLM translation, "the majority of the translated code is wrapped in unsafe blocks". — [SafeTrans arXiv 2505.10708](https://arxiv.org/pdf/2505.10708)
  - C2SaferRust reduces unsafe code by up to 28%. — [arXiv 2501.14257](https://arxiv.org/html/2501.14257v2)
  - LLM methods reduce some unsafe or non-idiomatic patterns but add panic risks and performance regressions, and none consistently matches human translations. — [arXiv 2602.00840](https://arxiv.org/html/2602.00840v1)
- GitClear (211M changed lines, 2020–2024): copy-pasted lines rose from 8.3% to 12.3%, and moved (refactored) lines fell from 25% to under 10%. GitClear is a vendor, and Google's DORA 2024 reported a +3.4% code-quality gain with AI adoption. — [DevClass](https://www.devclass.com/ai-ml/2025/02/20/ai-is-eroding-code-quality-states-new-in-depth-report/1626250); [LeadDev](https://leaddev.com/software-quality/how-ai-generated-code-accelerates-technical-debt); [The New Stack](https://thenewstack.io/ai-coding-duplication-rose/)

### Inferences
- A passive skill should prioritise:
  1. Using built-ins, the stdlib and existing repo helpers (the top inconsistency type).
  2. Current-version idioms (the Java 17 and C++ findings).
  3. Low-verbosity code with no dead code (Sonar).
  4. Resource and concurrency handling.
- Treat translation bias as a first-class risk. When porting, or when the model's "home" language is Python/JS, expect source-language idioms (unsafe pointers in Rust, Java-style classes in Python).
- For low-resource or niche languages, raise the bar: compile, lint and test every change, and don't trust self-generated examples.

### Gaps
- I found no rigorous per-language idiomaticity ranking across all 17 languages for 2026 frontier models. Wang et al. is Python only; Sonar is Java only.
- I did not open the full text of Kharma et al., so per-language numbers are missing.
- The Sonar per-model numbers beyond those quoted are not on the blog.

## Q2. Per-language tables: AI-typical pattern → idiomatic version → verified rule

In the tables, "→" separates the AI pattern from the idiomatic version. ✓ means the ID was found in the official doc this session.

### JavaScript (ESLint v10.17.0, [rules index](https://eslint.org/docs/latest/rules/))
| AI pattern → idiomatic | Rule |
|---|---|
| `var`, `let` never reassigned → `const` | `no-var` ✓, `prefer-const` ✓ |
| `==` loose compare → `===` | `eqeqeq` ✓ |
| `await` inside a `for` loop over independent items → `await Promise.all(items.map(f))` | `no-await-in-loop` ✓ |
| `new Promise(async (res) => …)` → plain `async` function | `no-async-promise-executor` ✓ |
| `return await x` (redundant) → `return x` (keep `await` inside try/catch) | `no-return-await` is **deprecated since v8.46.0**; use TS `@typescript-eslint/return-await` ✓ |
| `'a' + b + 'c'` → template literal | `prefer-template` ✓ |
| `Object.assign({}, a)` → `{...a}` | `prefer-object-spread` ✓ |
| `obj.hasOwnProperty(k)` → `Object.hasOwn(obj, k)` | `no-prototype-builtins` ✓, `prefer-object-has-own` ✓ |
| `.map` used for side effects, or a callback without `return` → `forEach`/`for…of`; return the value | `array-callback-return` ✓ |
| `try{…}catch(e){throw e}` → remove | `no-useless-catch` ✓ |
| React: missing effect dependencies, conditional hooks, `setState` in an effect | `react-hooks/exhaustive-deps` ✓, `rules-of-hooks` ✓, `set-state-in-effect` ✓, `purity` ✓, `refs` ✓, `immutability` ✓ ([react.dev](https://react.dev/reference/eslint-plugin-react-hooks), plugin 7.0.0) |

### TypeScript (typescript-eslint 8.76.0; everything below is **in `strict-type-checked`** per the [config source](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/src/configs/eslintrc/strict-type-checked.ts) unless marked "stylistic")
| AI pattern → idiomatic | Rule |
|---|---|
| Un-awaited promise; `forEach(async…)`; async callback passed where a void return is expected → `await` / `void` / `Promise.all` | `no-floating-promises` ✓, `no-misused-promises` ✓, `await-thenable` ✓ |
| `any` everywhere, `as` casts → `unknown` plus a narrowing or schema check | `no-explicit-any` ✓, `no-unsafe-assignment`/`-member-access`/`-call`/`-return`/`-argument` ✓ |
| `x!` non-null assertions → narrow with `if`/`??` | `no-non-null-assertion` ✓ |
| Redundant guards on values that can't be null; redundant casts | `no-unnecessary-condition` ✓, `no-unnecessary-type-assertion` ✓ |
| `throw 'msg'` → `throw new Error()` | `only-throw-error` ✓ |
| Deprecated APIs (`ReactDOM.render`, etc.) | `no-deprecated` ✓ |
| `x \|\| default` for nullable values → `??`; `a && a.b` → `a?.b` | `prefer-nullish-coalescing` ✓, `prefer-optional-chain` ✓ (stylistic-type-checked) |
| `for (let i…)` over an array → `for…of`; `.filter()[0]` → `.find()`; `indexOf!==-1` → `.includes` | `prefer-for-of` ✓, `prefer-find` ✓, `prefer-includes` ✓ (stylistic-type-checked) |
| Non-exhaustive `switch` on a union → exhaustive switch or `never` check | `switch-exhaustiveness-check` ✓ (exists; **not** in strict-type-checked, opt in) |
| Mixed value/type imports → `import type` | `consistent-type-imports` ✓ (opt in) |

### Python (Ruff 0.17.8, [rules](https://docs.astral.sh/ruff/rules/); mypy/pyright)
| AI pattern → idiomatic | Rule |
|---|---|
| Building a list with `append` in a loop → comprehension | `PERF401` ✓, `C416` ✓ |
| `if k in d.keys()` → `if k in d` | `SIM118` ✓ |
| Loops reimplementing `any`/`all`; list comprehension inside `any(...)` → generator | `SIM110` ✓, `C419` ✓ |
| `open()` without `with`; whole-file read boilerplate → `Path.read_text()` | `SIM115` ✓, `FURB101` ✓, `PTH123` ✓ |
| `typing.List`/`Optional[X]` on Python ≥ 3.9/3.10 → `list[...]`, `X \| None` | `UP006` ✓, `UP045` ✓, `UP035` ✓ |
| `x == a or x == b` → `x in {a, b}` | `PLR1714` ✓ |
| `else` after `return` | `RET505` ✓ |
| `try/except` inside a hot loop | `PERF203` ✓ |
| Mutable default argument; mutable class attribute | `B006` ✓, `RUF012` ✓ |
| Bare or blind `except`; `raise` in `except` without `from` | `E722` ✓, `BLE001` ✓, `B904` ✓ |
| `zip()` without `strict=`; loop variable captured in a closure | `B905` ✓, `B023` ✓ |
| `datetime.utcnow()` / naive `now()` → `datetime.now(UTC)` | `DTZ003` ✓, `DTZ005` ✓ |
| f-strings in logging calls → `log.info("%s", x)` | `G004` ✓ |
| Blocking HTTP, file I/O or `time.sleep` in `async def`; fire-and-forget `create_task` | `ASYNC210` ✓, `ASYNC230` ✓, `ASYNC251` ✓, `RUF006` ✓ |
| `requests` without `timeout`; `verify=False`; f-string SQL; `shell=True` | `S113` ✓, `S501` ✓, `S608` ✓, `S602` ✓ |
| pandas `inplace=True`, variable named `df` | `PD002` ✓, `PD901` ✓ (**PD has no rule for chained assignment or `df.append`**; treat pandas warnings as errors) |
| Strict typing | mypy `--strict`, `--warn-unreachable`, `--extra-checks`, `--disallow-any-explicit` ✓ ([mypy docs](https://mypy.readthedocs.io/en/stable/command_line.html)); pyright `typeCheckingMode: "strict"`, `reportUnnecessaryTypeIgnoreComment`, `reportUnusedCoroutine` ✓ ([pyright config](https://raw.githubusercontent.com/microsoft/pyright/main/docs/configuration.md)) |

Notes on the Python table:
- `TCH*` has been **renamed `TC*`**: `TCH001` is absent from the index and `TC001` is present.
- `--no-implicit-optional` is **no longer on the mypy CLI page**. The likely reason is that rejecting implicit Optional is now the default (UNVERIFIED reason).

### Java (Error Prone, [bug patterns](https://errorprone.info/bugpatterns))
| AI pattern → idiomatic | Rule |
|---|---|
| Ignored `Future`/return value | `FutureReturnValueIgnored` ✓, `ReturnValueIgnored` ✓ |
| `String.split` surprises → Guava `Splitter`, or handle trailing empty strings | `StringSplitter` ✓ |
| `Vector`/`Hashtable`/`LinkedList`/`StringBuffer` → modern collections | `JdkObsolete` ✓ |
| `java.util.Date`, implicit default time zone → `java.time` | `JavaUtilDate` ✓, `JavaTimeDefaultTimeZone` ✓ |
| `new String(bytes)` / `FileReader` with no charset → `StandardCharsets.UTF_8` | `DefaultCharset` ✓ |
| `Files.lines` and similar not closed → try-with-resources | `StreamResourceLeak` ✓, `MustBeClosedChecker` ✓ |
| `catch(e){e.printStackTrace()}`, empty catch → log and rethrow | `CatchAndPrintStackTrace` ✓, `EmptyCatch` ✓ |
| `==` on boxed types or references → `.equals` | `BoxedPrimitiveEquality` ✓, `ReferenceEquality` ✓ |
| Java 8 style on 17+: cast after `instanceof`, statement `switch`, string concatenation for multi-line text | `PatternMatchingInstanceof` ✓, `StatementSwitchToExpressionSwitch` ✓, `StringConcatToTextBlock` ✓ |
| Missing `@Override`; `equals` without `hashCode` | `MissingOverride` ✓, `EqualsHashCode` ✓ |
| `Optional.get()` without a check | **Not an Error Prone ID** ("OptionalGetWithoutIsPresent" is an IntelliJ inspection). EP has `OptionalNotPresent` ✓ (page exists). NullAway ✓ is an EP plugin. |

### Kotlin (detekt 2.0.0-alpha docs; [potential-bugs](https://detekt.dev/docs/rules/potential-bugs), [coroutines](https://detekt.dev/docs/rules/coroutines))
| AI pattern → idiomatic | Rule |
|---|---|
| `!!` everywhere → `?.`, `?:`, `requireNotNull` | `UnsafeCallOnNullableType` ✓, `UnnecessaryNotNullOperator` ✓ |
| Java-style `lateinit` overuse → constructor injection or `by lazy` | `LateinitUsage` ✓ |
| `GlobalScope.launch` → structured scope | `GlobalCoroutineUsage` ✓ |
| Hard-coded `Dispatchers.IO` → injected dispatcher | `InjectDispatcher` ✓ |
| `Thread.sleep` in a coroutine → `delay` | `SleepInsteadOfDelay` ✓ |
| `suspend` without suspension; `suspend fun` returning `Flow`; `runCatching` swallowing `CancellationException` | `RedundantSuspendModifier` ✓, `SuspendFunWithFlowReturnType` ✓, `SuspendFunSwallowedCancellation` ✓ |
| Catching `Exception` broadly; swallowing exceptions; `printStackTrace` | `TooGenericExceptionCaught` ✓, `SwallowedException` ✓, `PrintStackTrace` ✓ |
| Java-style POJO → `data class` | `UseDataClass` ✓ |
| `UseCheckOrError`, `UseRequire`, `UseOrEmpty`, `UseIsNullOrEmpty`, `CouldBeSequence`, `DoubleMutabilityForCollection`, `ForEachOnRange`, `ArrayPrimitive` | **UNVERIFIED**: not found on the fetched 2.0-alpha pages (they may be on other rule-set pages or renamed) |

### C# / .NET ([CA quality rules](https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/), [VSTHRD](https://github.com/microsoft/vs-threading/tree/main/docfx/analyzers))
| AI pattern → idiomatic | Rule |
|---|---|
| `.Result`/`.Wait()` → `await` | `VSTHRD002` ✓ (Avoid problematic synchronous waits), `CA1849` ✓ (Call async methods when in an async method) |
| `async void` → `async Task` | `VSTHRD100` ✓ |
| Async call result not observed | `VSTHRD110` ✓ |
| Not forwarding `CancellationToken` | `CA2016` ✓ |
| `ConfigureAwait` missing in library code | `CA2007` ✓ |
| `IDisposable` not disposed → `using` | `CA2000` ✓ |
| `.Count() > 0` → `.Any()` / `Count`/`Length` property; `Any()` on a collection → `Count != 0` | `CA1827` ✓, `CA1829` ✓, `CA1860` ✓ |
| `ContainsKey` then indexer → `TryGetValue` | `CA1854` ✓ |
| Multiple enumeration of `IEnumerable` | `CA1851` ✓ |
| `ToLower()` compare → `StringComparison.OrdinalIgnoreCase` | `CA1862` ✓ |
| Interpolated log messages → message template / `LoggerMessage` | `CA2254` ✓, `CA1848` ✓ |
| `new JsonSerializerOptions()` per call → cached instance | `CA1869` ✓ |
| `System.Random` for tokens → `RandomNumberGenerator` | `CA5394` ✓ |
| Concatenated SQL | `CA2100` ✓ (covers SQL command text. The EF Core `FromSqlRaw`-specific analyzer is UNVERIFIED.) |
| Instance method that uses no state | `CA1822` ✓ |
| Nullable warnings silenced | `<Nullable>enable</Nullable>` + `WarningsAsErrors` (MSBuild; not re-fetched) |

### Go (golangci-lint v2 [linters](https://golangci-lint.run/docs/linters/), [staticcheck checks](https://staticcheck.dev/docs/checks/))
| AI pattern → idiomatic | Rule |
|---|---|
| `_ = f()` / ignored `err` | `errcheck` ✓ |
| `err == ErrX`, type assertions on errors → `errors.Is`/`errors.As` | `errorlint` ✓ |
| Shadowed `err` | `govet` with the `shadow` analyzer enabled ✓ (opt in) |
| Loop `append` with no capacity → `make([]T, 0, n)` | `prealloc` ✓ |
| Element-by-element `append` loop → `append(a, b...)` | staticcheck `S1011` ✓ |
| `fmt.Sprintf("%s", s)`/`Sprintf` for simple concatenation | `perfsprint` ✓, `S1039` ✓ |
| `for i := 0; i < n; i++` → `for i := range n` (Go 1.22+); `x := x` loop copy | `intrange` ✓, `copyloopvar` ✓, `modernize` ✓ |
| `ioutil.*`, deprecated APIs | `SA1019` ✓ |
| HTTP without context; body not closed; `defer` in a loop | `noctx` ✓, `bodyclose` ✓, gocritic `deferInLoop` ✓ ([go-critic](https://go-critic.com/overview.html)) |
| Capitalised or punctuated error strings; `Id`/`Url` naming | `ST1005` ✓, `ST1003` ✓ |
| `if x != nil && len(x) > 0` → `len(x) > 0` | `S1009` ✓ |
| Magic `"GET"` and `200` → `http.MethodGet`, `http.StatusOK` | `usestdlibvars` ✓ |
| Unchecked `sql.Rows.Err`/`Close` | `rowserrcheck` ✓, `sqlclosecheck` ✓ |
| Goroutine leaks | uber-go/goleak `VerifyNone` ✓ (test library) |

Notes on the Go table:
- In v2, **`gosimple` and `stylecheck` are no longer separate linters** (absent from the v2 index; they live inside `staticcheck`).
- `exportloopref` is gone; use `copyloopvar`.

### Rust (Clippy stable, [lint list](https://rust-lang.github.io/rust-clippy/stable/index.html); group in brackets)
| AI pattern → idiomatic | Lint |
|---|---|
| `.unwrap()`/`.expect()` in library code → `?` | `unwrap_used`, `expect_used` ✓ [restriction, opt in] |
| `.clone()` to satisfy the borrow checker | `redundant_clone` ✓ **[nursery]**: **off by default; the old list implied it was default-on** |
| `clone()` on `Copy` types; `to_owned()`/`to_string()` where a borrow works | `clone_on_copy` ✓ [complexity], `unnecessary_to_owned` ✓ [perf], `implicit_clone` ✓ [pedantic] |
| `for i in 0..v.len()` → iterator | `needless_range_loop` ✓ [style], `explicit_iter_loop` ✓ [pedantic] |
| `&Vec<T>`/`&String` parameters → `&[T]`/`&str` | `ptr_arg` ✓ [style] |
| Taking ownership needlessly | `needless_pass_by_value` ✓ [pedantic] |
| `match … { Some(x)=>x, None=>return Err }` → `?` / `let … else` | `question_mark` ✓ [style], `manual_let_else` ✓ [pedantic] |
| Explicit `return` at the end; `let x = …; x` | `needless_return` ✓, `let_and_return` ✓ [style] |
| `.collect()` and then iterate again | `needless_collect` ✓ [nursery] |
| `vec![..]` where an array works; `Box<Vec<T>>`; `Vec<Box<T>>`; `LinkedList` | `useless_vec` ✓ [perf], `box_collection` ✓ [perf], `vec_box` ✓ [complexity], `linkedlist` ✓ [pedantic] |
| `unwrap_or(f())` doing eager work → `unwrap_or_else` | `or_fun_call` ✓ [nursery] |
| Lock held across `.await` | `await_holding_lock` ✓ [suspicious, default warn] |
| `as` casts that truncate; indexing that can panic | `cast_possible_truncation` ✓ [pedantic], `indexing_slicing` ✓ [restriction] |
| `#![forbid(unsafe_code)]`, `cargo deny check` | `cargo deny` ✓ ([docs](https://embarkstudios.github.io/cargo-deny/)) |

### C (clang-tidy, LLVM main 24.0.0git, [list](https://clang.llvm.org/extra/clang-tidy/checks/list.html))
| AI pattern → idiomatic | Check |
|---|---|
| `strcpy`/`sprintf`/`gets` → bounded `snprintf` or explicit lengths | `clang-analyzer-security.insecureAPI.strcpy` ✓, `bugprone-not-null-terminated-result` ✓ |
| `sizeof(ptr)` mistakes; memset fill or size mixups | `bugprone-sizeof-expression` ✓, `bugprone-suspicious-memset-usage` ✓ |
| `char` sign issues | `bugprone-signed-char-misuse` ✓, `cert-str34-c` ✓ |
| Implicit narrowing | `bugprone-narrowing-conversions` ✓ |
| Unchecked `malloc`; `rand()` | `cert-msc50-cpp` ✓ (C++ variant); MISRA via cppcheck `addons/misra` ✓ ([addons README](https://raw.githubusercontent.com/danmar/cppcheck/main/addons/README.md)) |

### C++ (clang-tidy, same list)
| AI pattern → idiomatic | Check |
|---|---|
| `NULL`/`0` → `nullptr` | `modernize-use-nullptr` ✓ |
| Index loops → range-for; copying in range-for | `modernize-loop-convert` ✓, `performance-for-range-copy` ✓ |
| `new`/`delete`, `malloc` → `std::make_unique`/containers | `modernize-make-unique` ✓, `cppcoreguidelines-owning-memory` ✓, `cppcoreguidelines-no-malloc` ✓ |
| C arrays → `std::array`/`std::vector` | `modernize-avoid-c-arrays` ✓ |
| `typedef` → `using`; missing `override` | `modernize-use-using` ✓, `modernize-use-override` ✓ |
| Pass-by-value copies; `push_back(T(...))`; no `reserve` | `performance-unnecessary-value-param` ✓, `modernize-use-emplace` ✓, `performance-inefficient-vector-operation` ✓ |
| `std::move` of a const value; use after move | `performance-move-const-arg` ✓, `bugprone-use-after-move` ✓ |
| C-style casts; pointer arithmetic | `cppcoreguidelines-pro-type-cstyle-cast` ✓, `cppcoreguidelines-pro-bounds-pointer-arithmetic` ✓ |
| `printf`/iostream chains on C++23 → `std::print`; manual algorithms on C++20 → ranges | `modernize-use-std-print` ✓, `modernize-use-ranges` ✓ |
| `size()==0` → `empty()`; `else` after `return`; `.c_str()` into `std::string` | `readability-container-size-empty` ✓, `readability-else-after-return` ✓, `readability-redundant-string-cstr` ✓ |
| `std::optional` accessed without a check; `using namespace std` in headers | `bugprone-unchecked-optional-access` ✓, `google-build-using-namespace` ✓ |
| Unused or missing includes | `misc-include-cleaner` ✓ |

### PHP (PHPStan 2.x, [rule levels](https://phpstan.org/user-guide/rule-levels))
| AI pattern → idiomatic | Check |
|---|---|
| Untyped params and returns, `mixed` everywhere | PHPStan **level 10** ✓ (new in 2.0: also strict about implicit mixed); bleedingEdge ✓ |
| Laravel model magic left untyped | Larastan ✓ ([README](https://raw.githubusercontent.com/larastan/larastan/2.x/README.md)) |
| Tainted input into SQL or shell | Psalm `--taint-analysis` ✓ ([docs](https://psalm.dev/docs/security_analysis/)) |
| PHP 5/7 idioms (`array()`, `list()`, no `match`, no constructor promotion, no enums) | Rector ✓ (tool); exact rule set names **UNVERIFIED**; PHP-CS-Fixer `declare_strict_types`/`array_syntax` **UNVERIFIED** |

### Ruby (RuboCop 1.93.0, [Style](https://docs.rubocop.org/rubocop/latest/cops_style.html)/[Lint](https://docs.rubocop.org/rubocop/latest/cops_lint.html)/[Performance](https://docs.rubocop.org/rubocop-performance/latest/cops_performance.html))
| AI pattern → idiomatic | Cop |
|---|---|
| `for x in xs` → `xs.each` | `Style/For` ✓ |
| `x && x.foo` → `x&.foo` | `Style/SafeNavigation` ✓ |
| Nested `if` → guard clause; explicit `return` at the end | `Style/GuardClause` ✓, `Style/RedundantReturn` ✓ |
| `map { \|x\| x.foo }` → `map(&:foo)` | `Style/SymbolProc` ✓ |
| `+` string building → interpolation | `Style/StringConcatenation` ✓ |
| `select.first` → `detect`; `select.count` → `count`; `map.flatten` → `flat_map`; `map.compact` → `filter_map` | `Performance/Detect` ✓, `Performance/Count` ✓, `Performance/FlatMap` ✓, `Performance/MapCompact` ✓ |
| `gsub` with a literal → `tr`/`delete`; `keys.include?` → `key?` | `Performance/StringReplacement` ✓, `Performance/InefficientHashSearch` ✓ |
| `each_with_object` vs `inject`; `map.to_h` → `to_h {}` | `Style/EachWithObject` ✓, `Style/MapToHash` ✓, `Style/HashTransformValues` ✓ |
| `rescue Exception`; empty rescue | `Lint/RescueException` ✓, `Lint/SuppressedException` ✓ |
| `OpenStruct` | `Style/OpenStructUse` ✓ |
| Missing magic comment | `Style/FrozenStringLiteralComment` ✓ |

### Swift (SwiftLint 0.65.1, [rule directory](https://realm.github.io/SwiftLint/rule-directory.html))
| AI pattern → idiomatic | Rule |
|---|---|
| `!`, `try!`, `as!`, IUO properties → `guard let`, `do/catch`, `as?` | `force_unwrapping` ✓ (opt in), `force_try` ✓, `force_cast` ✓, `implicitly_unwrapped_optional` ✓ |
| `count == 0` → `isEmpty`; `filter{}.first` → `first(where:)`; `sorted().first` → `min()` | `empty_count` ✓, `first_where` ✓, `last_where` ✓, `sorted_first_last` ✓, `contains_over_first_not_nil` ✓ |
| `reduce` with copies → `reduce(into:)` | `reduce_into` ✓ |
| `x = !x` → `x.toggle()`; `Array<T>` → `[T]`; `if let x = x` → `if let x` | `toggle_bool` ✓, `syntactic_sugar` ✓, `shorthand_optional_binding` ✓ |
| `var x: Int? = nil` | `implicit_optional_initialization` ✓ (**replaces `redundant_optional_initialization`**, per the [CHANGELOG](https://raw.githubusercontent.com/realm/SwiftLint/main/CHANGELOG.md)) |
| Strong delegate; `unowned` captures | `weak_delegate` ✓, `unowned_variable_capture` ✓ |
| Unhandled throwing `Task`; `async` without `await` | `unhandled_throwing_task` ✓, `async_without_await` ✓ |
| Legacy `CGRectMake` etc. | `legacy_constructor` ✓, `legacy_cggeometry_functions` ✓ |
| Concurrency checking | Swift 6 language mode / `-strict-concurrency=complete` (compiler flag **not re-fetched: UNVERIFIED**) |

### Dart / Flutter ([linter rules](https://dart.dev/tools/linter-rules))
| AI pattern → idiomatic | Lint |
|---|---|
| `BuildContext` used after `await` → check `mounted` | `use_build_context_synchronously` ✓ |
| Un-awaited futures | `unawaited_futures` ✓, `discarded_futures` ✓ |
| `StreamSubscription`/sink not closed | `cancel_subscriptions` ✓, `close_sinks` ✓ |
| `Container` for spacing or color only → `SizedBox`/`ColoredBox`/`DecoratedBox` | `sized_box_for_whitespace` ✓, `avoid_unnecessary_containers` ✓, `use_colored_box` ✓, `use_decorated_box` ✓ |
| Missing `const` widgets; missing `Key` | `prefer_const_constructors` ✓, `use_key_in_widget_constructors` ✓ |
| `print` in app code; `dynamic` calls; `catch` without `on` | `avoid_print` ✓, `avoid_dynamic_calls` ✓, `avoid_catches_without_on_clauses` ✓ |
| `x != null ? x.y : null` → `x?.y`; needless `!` | `prefer_null_aware_operators` ✓, `unnecessary_null_checks` ✓, `null_check_on_nullable_type_parameter` ✓ |
| Sync-looking slow async I/O | `avoid_slow_async_io` ✓ |

Note: `strict-raw-types` is an analyzer *language* option, not a lint.

### SQL (sqlfluff 4.6.1 `sqlfluff rules`; squawk [rules](https://squawkhq.com/docs/rules))
| AI pattern → idiomatic | Rule |
|---|---|
| `SELECT *` (unknown column count) | `AM04` ✓ ambiguous.column_count |
| `= NULL` → `IS NULL` | `CV05` ✓ convention.is_null |
| MySQL `IFNULL`/Oracle `NVL` in Postgres → `COALESCE` | `CV02` ✓ convention.coalesce |
| Mixed `::type` / `CAST()` (Postgres-only `::` leaking into other dialects) | `CV11` ✓ convention.casting_style |
| Join condition in `WHERE` → `JOIN … ON` | `CV12` ✓ |
| Bare `JOIN` → explicit `INNER`/`LEFT` | `AM05` ✓ ambiguous.join |
| Subquery in `FROM`/`JOIN` → CTE | `ST05` ✓ |
| Joined table never used; unqualified columns in multi-table queries; unused alias | `ST11` ✓, `RF02` ✓, `AL05` ✓ |
| `DISTINCT` with `GROUP BY`; `DISTINCT(col)` | `AM01` ✓, `ST08` ✓ |
| Postgres migrations: index without `CONCURRENTLY`; `NOT NULL` add; `int` PK; `timestamp` without tz; `varchar(n)`; constraint without `NOT VALID`; no lock timeout | `require-concurrent-index-creation`, `adding-required-field`, `adding-not-nullable-field`, `prefer-bigint-over-int`, `prefer-timestamptz`, `prefer-text-field`, `constraint-missing-not-valid`, `require-timeout-settings` ✓ (squawk) |

Run sqlfluff with the right `--dialect` (`postgres`, `mysql`, …); wrong-dialect AI SQL is the main failure mode.

### Bash / sh ([ShellCheck wiki](https://www.shellcheck.net/wiki/))
| AI pattern → idiomatic | Code |
|---|---|
| Unquoted `$var` / `$(cmd)` / `$@` → quote them | `SC2086` ✓, `SC2046` ✓, `SC2068` ✓ |
| `` `cmd` `` → `$(cmd)` | `SC2006` ✓ |
| `cd dir` without a failure check → `cd dir \|\| exit` | `SC2164` ✓ |
| `local x=$(cmd)` masking the exit code → declare and assign separately | `SC2155` ✓ |
| `cmd; if [ $? -ne 0 ]` → `if ! cmd` | `SC2181` ✓ |
| `cat f \| grep` → `grep … f` | `SC2002` ✓ |
| Parsing `ls`, `for f in $(ls)`, `for x in $(find)` → globs / `find -exec` / `while read` | `SC2012` ✓, `SC2045` ✓, `SC2044` ✓ |
| `read` without `-r`; `arr=($(cmd))` → `mapfile` | `SC2162` ✓, `SC2207` ✓ |
| `rm -rf "$d/"*` with an empty var → `${d:?}` | `SC2115` ✓ |
| Bashisms under `#!/bin/sh` (`[[`, `set -o pipefail`) | `SC3010` ✓, `SC3040` ✓ (SC30xx family; `SC2039` is still listed but is the older catch-all) |
| No shebang | `SC2148` ✓ |

### PowerShell (PSScriptAnalyzer, [rules README](https://raw.githubusercontent.com/PowerShell/PSScriptAnalyzer/main/docs/Rules/README.md); use with the `PS` prefix in settings)
| AI pattern → idiomatic | Rule |
|---|---|
| `ls`/`%`/`?` aliases → full cmdlet names | `PSAvoidUsingCmdletAliases` ✓ |
| Positional parameters → named | `PSAvoidUsingPositionalParameters` ✓ |
| `Write-Host` for data → `Write-Output`/`Write-Verbose` | `PSAvoidUsingWriteHost` ✓ |
| `$x -eq $null` → `$null -eq $x` | `PSPossibleIncorrectComparisonWithNull` ✓ |
| `Invoke-Expression` | `PSAvoidUsingInvokeExpression` ✓ |
| `Get-WmiObject` → `Get-CimInstance` | `PSAvoidUsingWMICmdlet` ✓ |
| Non-approved verbs; state change without `-WhatIf` | `PSUseApprovedVerbs` ✓, `PSUseShouldProcessForStateChangingFunctions` ✓ |
| Empty `catch`; unused variables; globals | `PSAvoidUsingEmptyCatchBlock` ✓, `PSUseDeclaredVarsMoreThanAssignments` ✓, `PSAvoidGlobalVars` ✓ |
| Plain-text passwords | `PSAvoidUsingPlainTextForPassword` ✓, `PSAvoidUsingConvertToSecureStringWithPlainText` ✓ |
| PS 7 syntax (`&&`, `??`, ternary) in 5.1 scripts | `PSUseCompatibleSyntax` ✓ (Error, **disabled by default**; set `TargetVersions`), `PSUseCompatibleCommands`/`PSUseCompatibleCmdlets` ✓ |
| `;` line terminators, wrong casing | `PSAvoidSemicolonsAsLineTerminators` ✓, `PSUseCorrectCasing` ✓ |

### Cross-language "translation bias" (idioms from the model's dominant language leaking into the target)
| Bias | Typical leak | Idiomatic target | Catching rule |
|---|---|---|---|
| Java-style Python | getters/setters, one class per file, `for i in range(len(x))`, Java naming, `== None` | properties, dataclasses, `enumerate`, snake_case, `is None` | `E711` ✓, `N802` ✓, `PLR1714` ✓, `PERF401` ✓ |
| Python/JS-style Go | panics or `try`-like wrappers, ignored errors, getters named `GetX`, huge interfaces, `Sprintf` everywhere | explicit `if err != nil`, small interfaces | `errcheck` ✓, `errorlint` ✓, `perfsprint` ✓ |
| C/JS-style Rust | `unwrap` everywhere, `clone` to escape lifetimes, index loops, `unsafe` raw pointers when translating C | `?`, borrows, iterators, safe abstractions | `unwrap_used` ✓, `redundant_clone` ✓ (nursery), `needless_range_loop` ✓; studies above on unsafe in C→Rust |
| Java-style Kotlin | `!!`, `lateinit`, POJOs, `Thread.sleep`, `GlobalScope` | null-safety, `data class`, coroutines | detekt rules above ✓ |
| Java 8 / C++03-era style in modern code | no records, pattern matching or `switch` expressions; raw `new`, `NULL`, C arrays | Java 17+/C++17–23 features | `PatternMatchingInstanceof` ✓, `StatementSwitchToExpressionSwitch` ✓, `modernize-*` ✓ |
| Callback/`.then` JS in async/await code; `var` | promise chains, `forEach(async)` | `async`/`await`, `for…of` | `no-floating-promises` ✓, `no-misused-promises` ✓, `no-var` ✓ |
| Bash-isms in PowerShell or cmd; GNU-isms on macOS | `&&` on 5.1, `export`, `rm -rf` | PS syntax | `PSUseCompatibleSyntax` ✓ |
| Postgres-isms in MySQL (and vice versa) | `::cast`, `ILIKE`, `RETURNING`, `IFNULL`, backticks | dialect-appropriate SQL | sqlfluff `CV11` ✓, `CV02` ✓ with `--dialect` |
| Imperative loops in functional or collection-rich languages (Ruby, Swift, Kotlin, C# LINQ) | index loops with mutation | `map`/`filter`/`each`/LINQ | `Style/For` ✓, `first_where` ✓, `CA1827` ✓ |

### Inferences
- The universal rule-of-thumb a skill can give: enable the "modernize/upgrade" family (`UP`/`FURB`, `modernize-*`, `modernize`/`intrange`, Error Prone Java 17 checks, Clippy pedantic opt-ins, `implicit_optional_initialization`). These directly target the "outdated idiom" bias the research documents.
- Several important checks are **opt-in or off by default**:
  - `redundant_clone`, `needless_collect` and `or_fun_call` (nursery)
  - `unwrap_used` (restriction)
  - `switch-exhaustiveness-check`
  - govet `shadow`
  - `PSUseCompatibleSyntax`
  - `force_unwrapping`

  The skill should name them explicitly rather than assume default configs catch them.

### Gaps
- detekt 2.0 rule names `UseCheckOrError`, `UseRequire`, `UseOrEmpty`, `CouldBeSequence`, `DoubleMutabilityForCollection`, `ForEachOnRange` and `ArrayPrimitive` were not found on the fetched pages: UNVERIFIED.
- PHP-CS-Fixer and Rector rule names, OpenRewrite recipe IDs, Semgrep `p/laravel`, Atlas `migrate lint` (fetch failed), Swift `-strict-concurrency` flag, and the EF Core raw-SQL analyzer: all UNVERIFIED.
- The one-line meanings of Ruff, Clippy, ShellCheck and clang-tidy IDs come from standard rule titles. The IDs were verified, but I did not re-read each rule page's title.

## Q3. Correcting the † items in `skills/ai-code-quality-guard/references/stacks.md`

### Takeaway
Most † items are correct. There are four real corrections:
1. Clippy `redundant_clone` is **nursery**, so not on by default.
2. Ruff `PD` does **not** catch chained assignment or `df.append`.
3. `Optional.get()` is not an Error Prone ID. NullAway and `OptionalNotPresent` exist.
4. In golangci-lint v2, `gosimple`/`stylecheck` are folded into `staticcheck`. This was not marked †, but it is relevant.

Rule names are also worth tightening: ESLint `no-return-await` is deprecated; Ruff `TCH`→`TC`; SwiftLint `redundant_optional_initialization`→`implicit_optional_initialization`; `PSUseCompatibleSyntax` is disabled by default.

### Cited Findings
| † item | Verdict | Correct / precise ID |
|---|---|---|
| typescript-eslint `no-floating-promises`, `no-misused-promises` | ✓ correct (both in strict-type-checked) | — [config source](https://raw.githubusercontent.com/typescript-eslint/typescript-eslint/main/packages/eslint-plugin/src/configs/eslintrc/strict-type-checked.ts) |
| `@typescript-eslint/no-deprecated` | ✓ correct (in strict-type-checked) | same source |
| `eslint-plugin-vue` `vue/no-deprecated-*` | ✓ family exists | [eslint.vuejs.org/rules](https://eslint.vuejs.org/rules/) |
| `syncpack`/`manypkg check`, `knip` | ✓ tools and commands exist | [syncpack](https://raw.githubusercontent.com/JamieMason/syncpack/main/README.md), [manypkg](https://raw.githubusercontent.com/Thinkmill/manypkg/main/README.md), [knip](https://knip.dev/) |
| Ruff `ASYNC` | ✓ cite `ASYNC210`/`ASYNC230`/`ASYNC251` | [Ruff rules](https://docs.astral.sh/ruff/rules/) |
| Ruff `DTZ` | ✓ cite `DTZ003` (utcnow), `DTZ005` | same |
| Ruff `PD` for chained assignment / `df.append` | ✗ **misleading**: PD has `PD002` (inplace), `PD008`, `PD901`, etc., but no chained-assignment or `append` rule. Rely on pandas warnings-as-errors. | same |
| Ruff `S608`, `S602` | ✓ correct | same |
| `nbmake`, `nbqa ruff` | `nbmake` ✓. nbQA ✓ as a tool; the literal `nbqa ruff` string was not in the README fetch (minor). | [nbmake](https://raw.githubusercontent.com/treebeardtech/nbmake/main/README.md) |
| OpenRewrite recipes | tool ✓; specific Spring Boot 3 recipe ID **UNVERIFIED** | [docs.openrewrite.org](https://docs.openrewrite.org/) |
| SpotBugs + FindSecBugs | ✓ (FindSecBugs is a SpotBugs plugin) | [find-sec-bugs](https://find-sec-bugs.github.io/) |
| Error Prone + NullAway | ✓ (NullAway is an Error Prone plugin). For `Optional.get()` there is no "OptionalGetWithoutIsPresent" in EP; that name is IntelliJ's. | [NullAway](https://raw.githubusercontent.com/uber/NullAway/master/README.md), [EP](https://errorprone.info/bugpatterns) |
| detekt for `!!`/`GlobalScope`/blocking | ✓ `UnsafeCallOnNullableType`, `GlobalCoroutineUsage`, `SleepInsteadOfDelay`, `InjectDispatcher` | [detekt](https://detekt.dev/docs/rules/coroutines) |
| VSTHRD002 / VSTHRD100 | ✓ correct (add `CA1849`, `VSTHRD110`) | [vs-threading](https://raw.githubusercontent.com/microsoft/vs-threading/main/docfx/analyzers/index.md) |
| CA2100 | ✓ exists ("Review SQL queries for security vulnerabilities"). It targets SQL command text, not specifically EF `FromSqlRaw`. | [CA rules](https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/) |
| CA2016 | ✓ correct | same |
| `goleak` | ✓ | [goleak](https://raw.githubusercontent.com/uber-go/goleak/master/README.md) |
| `bodyclose`, gocritic `deferInLoop` | ✓ both | [golangci](https://golangci-lint.run/docs/linters/), [go-critic](https://go-critic.com/overview.html) |
| Clippy `redundant_clone` | ⚠ **exists but group = nursery** (not enabled by default). Enable explicitly: `#![warn(clippy::redundant_clone)]`. | [Clippy](https://rust-lang.github.io/rust-clippy/stable/index.html) |
| `cargo deny check` | ✓ | [cargo-deny](https://embarkstudios.github.io/cargo-deny/) |
| Larastan | ✓; Semgrep `p/laravel` **UNVERIFIED** | [Larastan](https://raw.githubusercontent.com/larastan/larastan/2.x/README.md) |
| `psalm --taint-analysis` | ✓ | [Psalm](https://psalm.dev/docs/security_analysis/) |
| Rector | ✓ tool | [getrector.com](https://getrector.com/) |
| cppcheck MISRA addon | ✓ | [cppcheck addons](https://raw.githubusercontent.com/danmar/cppcheck/main/addons/README.md) |
| `squawk` | ✓ | [squawk rules](https://squawkhq.com/docs/rules) |
| `django-migration-linter` | ✓ (`lintmigrations`) | [README](https://raw.githubusercontent.com/3YOURMIND/django-migration-linter/main/README.md) |
| Atlas `migrate lint` | **UNVERIFIED** (fetch failed) | — |
| hadolint DL3002 | ✓ "Last user should not be root" | [hadolint](https://raw.githubusercontent.com/hadolint/hadolint/master/README.md) |
| `docker build --check` | ✓ | [Docker build checks](https://docs.docker.com/reference/build-checks/) |
| Compose lint | ✓ `slackhq/compose-lints` exists (third-party); Google's AndroidX Compose lint is UNVERIFIED | [compose-lints](https://raw.githubusercontent.com/slackhq/compose-lints/main/README.md) |
| kube-linter, pluto | ✓ | [kube-linter](https://docs.kubelinter.io/), [pluto](https://pluto.docs.fairwinds.com/) |
| `PSUseCompatibleSyntax` | ✓, but severity Error and **disabled by default**; needs `TargetVersions` | [UseCompatibleSyntax.md](https://raw.githubusercontent.com/PowerShell/PSScriptAnalyzer/main/docs/Rules/UseCompatibleSyntax.md) |
| "PSScriptAnalyzer targeting 5.1" | ✓ via `PSUseCompatibleSyntax`/`PSUseCompatibleCommands` settings | same |
| `PSAvoidUsingCmdletAliases` | ✓ | [README](https://raw.githubusercontent.com/PowerShell/PSScriptAnalyzer/main/docs/Rules/README.md) |
| Non-† but checked: ESLint `no-return-await` | deprecated (v8.46.0); use `@typescript-eslint/return-await` | [ESLint](https://eslint.org/docs/latest/rules/no-return-await) |
| Non-†: golangci v2 `gosimple`/`stylecheck`/`exportloopref` | gone from the v2 linter list; use `staticcheck` and `copyloopvar` | [golangci](https://golangci-lint.run/docs/linters/) |
| Non-†: shellcheck SC2086/SC2115 | ✓ | [SC2086](https://www.shellcheck.net/wiki/SC2086) |
| Non-†: clippy `unwrap_used`/`expect_used` (opt-in) and `await_holding_lock` | ✓ (restriction; suspicious) | Clippy list |
| Non-†: SwiftLint `force_unwrapping` (opt-in), `force_try`, `force_cast` | ✓ | SwiftLint directory |
| Non-†: staticcheck SA1019 | ✓ | [staticcheck](https://staticcheck.dev/docs/checks/) |

### Inferences
- Suggested edits to stacks.md:
  - Rust row: "clippy `redundant_clone` (nursery, enable explicitly)".
  - Python pandas row: "pandas warnings → errors (Ruff `PD002` only covers `inplace`)".
  - Java row: "Error Prone + NullAway; EP `OptionalNotPresent`".
  - C# row: add `CA1849`, `VSTHRD110`.
  - Go row: note "v2: `gosimple`/`stylecheck` merged into `staticcheck`".
  - Remove † from all ✓ items above.

### Gaps
- I did not confirm which exact typescript-eslint version first included `no-deprecated` in strict-type-checked. It is present at 8.76.0.

## Roast & iterate log
- **Roast 1 (coverage):** the first draft had no Kotlin coroutine rules, no SQL dialect rules and no PowerShell compatibility notes, and the translation-bias table lacked a source. Fixes:
  - Added the detekt coroutines page.
  - Installed sqlfluff to read the real rule codes, because the docs page is a JS shell.
  - Read UseCompatibleSyntax.md.
  - Added the C→Rust unsafe studies as evidence for translation bias.
- **Roast 2 (ID correctness):** several IDs from memory failed against the docs, or were wrong:
  - `TCH001` → `TC001`.
  - `redundant_optional_initialization` → `implicit_optional_initialization`.
  - `OptionalGetWithoutIsPresent` (not EP).
  - `hicpp-no-malloc` (absent; use `cppcoreguidelines-no-malloc`).
  - `gosimple`, `stylecheck`, `exportloopref` (gone in v2).
  - `no-return-await` (deprecated).
  - `redundant_clone` default-on assumption → nursery.
  - Eight detekt rule names not found → marked UNVERIFIED rather than kept.
  - PD rules claimed for chained assignment → corrected.

  Also caught: the typescript-eslint rules index page uses JS-rendered links, so I verified rule names against the config source and the page text instead of trusting a failed grep.
