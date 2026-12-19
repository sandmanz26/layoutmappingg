# Languages: how to use these files

Read only the file for the stack you touch. **The repo's own scripts come first** (lint/typecheck/test/build); the tools below are what to suggest or run when the repo has nothing. Rule IDs were checked against official docs on 2026-12-19 (ESLint 10.17, typescript-eslint 8.76, Ruff 0.17.8, golangci-lint v2, Clippy stable, clang-tidy 24, SwiftLint 0.65.1, RuboCop 1.93, detekt 2.0-alpha, sqlfluff 4.6.1); anything not confirmed says **UNVERIFIED**. Versions move: confirm an ID against the installed tool before enforcing it.

| File | Covers |
|---|---|
| [web-js-ts.md](web-js-ts.md) | JavaScript, TypeScript, Node, React, Next.js, Vue, monorepos |
| [python-data-ml.md](python-data-ml.md) | Python, Django/FastAPI, pandas, notebooks, ML pipelines |
| [jvm.md](jvm.md) | Java, Kotlin, Spring |
| [dotnet.md](dotnet.md) | C#, .NET, EF Core |
| [systems-go-rust-c-cpp.md](systems-go-rust-c-cpp.md) | Go, Rust, C, C++ |
| [mobile.md](mobile.md) | Swift/iOS, Android, Flutter/Dart, React Native/Expo |
| [scripting-php-ruby-shell-powershell.md](scripting-php-ruby-shell-powershell.md) | PHP/Laravel, Ruby/Rails, bash/sh, PowerShell/Windows |
| [sql-data-infra.md](sql-data-infra.md) | SQL, migrations, data pipelines, Docker, Kubernetes, Terraform, GitHub Actions |
| [longtail.md](longtail.md) | Scala/Spark, Elixir, Haskell, OCaml/F#, Clojure, Lua/Luau, R, Julia, MATLAB, Perl, Zig/Nim, Fortran, COBOL, Ada, Assembly, Objective-C, Groovy, HDL, Solidity/Move, Apex, ABAP, low-code |
| [domains.md](domains.md) | Data science/ML, data engineering, games, embedded, GPU/HPC, scientific, accessibility, i18n, finance/health |

## Universal first moves (any language)
Read the lockfile + manifest versions · ground any API the repo doesn't already use in the installed source/types/changelog (models default to older APIs) · verify every new package on its registry · compile/typecheck at strict settings -> linter -> one real-path test -> `scan_diff.py`.

## Strategy for a language or domain you know weakly
Error rates rise sharply outside Python/JS/Java (less training data), mostly from missing domain knowledge, and agents believed they had succeeded in 97% of failed legacy tasks (Legacy-Bench). Use local evidence as the oracle:
1. **Detect** language, version, dialect and toolchain from manifests (`mix.exs`, `.cabal`, `build.zig`, `sfdx-project.json`, `foundry.toml`, `pom.xml`, `*.gemspec`...). Never assume the latest version.
2. **Read 2-3 local files** of the same kind and copy their conventions (naming, errors, tests).
3. **Check official docs or the installed source** for every API you are unsure of; grep the installed dependency rather than trust memory.
4. **Oracle chain:** compiler/type checker -> linter -> tests -> domain oracle (simulator, sanitizer, analyzer, golden-file diff, hardware-in-the-loop).
5. **Small diffs**, compile after each step; reuse audited libraries instead of generating them.
6. **Test domain boundaries:** odd sizes, bulk of 200, byte-exact output, another locale, time-series split.
7. **State confidence:** "unverified in <lang/version>", list what you could not run; "compiles" is not "done" (compiler-only feedback ships broken firmware).
8. **Escalate high stakes** (smart contracts, finance, medical, safety-critical): recommend audit or human review.

## Translation bias (idioms leaking from the model's "home" language)
| Bias | Typical leak | Idiomatic target | Catching rule |
|---|---|---|---|
| Java-style Python | getters/setters, `range(len(x))`, `== None` | properties/dataclasses, `enumerate`, `is None` | Ruff `E711`, `N802`, `PLR1714`, `PERF401` |
| Python/JS-style Go | panics, ignored errors, `GetX`, huge interfaces, `Sprintf` everywhere | `if err != nil`, small interfaces | `errcheck`, `errorlint`, `perfsprint` |
| C/JS-style Rust | `unwrap` everywhere, `clone` to escape lifetimes, index loops, `unsafe` from C ports | `?`, borrows, iterators | `unwrap_used` (restriction), `redundant_clone` (nursery), `needless_range_loop` |
| Java-style Kotlin | `!!`, `lateinit`, POJOs, `Thread.sleep`, `GlobalScope` | null safety, `data class`, coroutines | detekt `UnsafeCallOnNullableType`, `GlobalCoroutineUsage`, `SleepInsteadOfDelay` |
| Java 8 / C++03 in modern code | no records/pattern matching/switch expressions; `new`, `NULL`, C arrays | Java 17+, C++17-23 | Error Prone `PatternMatchingInstanceof`, `StatementSwitchToExpressionSwitch`; clang-tidy `modernize-*` |
| Callback JS in async code | `.then` chains, `forEach(async)`, `var` | `async/await`, `for...of` | `no-floating-promises`, `no-misused-promises`, `no-var` |
| Bash in PowerShell/cmd; GNU on macOS | `&&` on 5.1, `export`, `rm -rf`, `sed -i` | PowerShell syntax; portable flags | `PSUseCompatibleSyntax` (off by default) |
| Postgres-isms in MySQL (and back) | `::cast`, `ILIKE`, `RETURNING`, `IFNULL`, backticks | dialect SQL | sqlfluff `CV11`, `CV02` with `--dialect` |
| Imperative loops in collection-rich languages | index loops with mutation | `map/filter/each`/LINQ | RuboCop `Style/For`, SwiftLint `first_where`, `CA1827` |

## Rules that are off by default (enable them explicitly)
Clippy `redundant_clone`, `needless_collect`, `or_fun_call` (nursery), `unwrap_used`/`expect_used` (restriction) · typescript-eslint `switch-exhaustiveness-check`, `consistent-type-imports` (not in strict-type-checked) · govet `shadow` analyzer · PSScriptAnalyzer `PSUseCompatibleSyntax` (needs `TargetVersions`) · SwiftLint `force_unwrapping` · enable "modernize" families (`UP`/`FURB`, `modernize-*`, Go `modernize`/`intrange`) to counter outdated idioms.
