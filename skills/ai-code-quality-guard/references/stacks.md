# Stack-specific AI mistakes and the cheapest check

Read the section for the stack you are touching. Rule: **the repo's own scripts first** (lint/typecheck/test/build); the tools below are what to suggest or run when the repo has nothing. Versions move: confirm a rule ID against the installed tool before enforcing it. `†` = rule/tool name from expert knowledge, not re-verified against current docs (Dec 2026).

**Universal first moves:** read the lockfile + manifest versions · ground any unfamiliar API in the installed source/types/CHANGELOG (models default to older APIs, and regress to them after long sessions) · verify every new package on its registry · run compile/typecheck at strict settings → linter → one real-path test → scanner.

## JavaScript / TypeScript (Node, React, Next.js, Vue)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Pages-Router code in Next.js `app/` (`next/router`, `getServerSideProps`, `next/head`) | `next/navigation`, async Server Components, `export const metadata` | `next build`; ESLint `no-restricted-imports` for `next/router`/`next/head` under `app/**` |
| Legacy `.eslintrc*` (ESLint v10 removed it; silently ignored) | `eslint.config.js` flat config | `npx eslint --print-config <file>` is non-empty |
| Floating promises, `forEach(async …)` | `await Promise.all(items.map(…))` / `for…of` | typescript-eslint `no-floating-promises`, `no-misused-promises` † |
| `as`/`any` casts hiding bad data | runtime schema (zod/valibot) at the boundary | `tsc --noEmit` with `strict`; `no-explicit-any` |
| Removed/deprecated APIs (`ReactDOM.render`, `new Buffer`, Vue 2 APIs in Vue 3) | current API of the installed major | `@typescript-eslint/no-deprecated` †, `eslint-plugin-vue` `vue/no-deprecated-*` † |
| Hooks misuse (missing deps, conditional hooks) | follow rules of hooks | `eslint-plugin-react-hooks` |
| `npm install` in a pnpm/yarn/bun repo → second lockfile | use the manager from the lockfile / `packageManager` | `scan_diff.py` (second-lockfile); CI `pnpm i --frozen-lockfile` / `npm ci` / `yarn install --immutable` |
| ESM/CJS mix (`require` in `"type":"module"`, `__dirname` in ESM) | `import`, `import.meta.dirname` (Node ≥ 20.11) | run `node`; `tsc` with `module: nodenext` |
| Monorepo: install/test from root, dep added to root | `pnpm --filter`, `turbo --filter`, `nx affected` | `syncpack`/`manypkg check` †, `knip` † |

## Python (Django, FastAPI, pandas, notebooks)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Pydantic v1 API in v2 (`orm_mode`, `.dict()`, `@validator`) | `ConfigDict(from_attributes=True)`, `.model_dump()`, `@field_validator` | pytest `filterwarnings = error` |
| SQLAlchemy 1.x `session.query(...).get()` | `session.get(Model, id)`, `select()` | warnings as errors; mypy |
| Blocking calls in `async def` (`requests`, `time.sleep`) | `httpx.AsyncClient`, `await asyncio.sleep`, or a sync route | Ruff `ASYNC` rules † |
| Mutable defaults, bare `except`, naive `datetime.utcnow()` | `None` sentinel, specific exceptions, `datetime.now(UTC)` | Ruff `B006`, `E722`/`BLE001`, `DTZ` †, `UP` |
| pandas chained assignment, `df.append` | `.loc[...] =`, `pd.concat` | Ruff `PD` †; warnings as errors |
| f-string SQL, `shell=True` with input | parameters, argv lists | Ruff `S608`, `S602` (bandit) † |
| `pip install` into system Python in a uv/poetry repo | `uv add` / `poetry add`; `uv run` | lockfile present; CI `uv sync --locked` / `poetry check --lock` |
| Notebooks: out-of-order state, absolute local paths, no seeds | restart-and-run-all; relative paths | `nbmake`/`papermill` in CI †, `nbqa ruff` † |
| `verify=False` to get past a corporate proxy | set `REQUESTS_CA_BUNDLE`/`SSL_CERT_FILE` | `scan_diff.py` (insecure-tls) |

## Java / Kotlin (Spring)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Boot 2 / `javax.*` in Boot 3+, `WebSecurityConfigurerAdapter` | `jakarta.*`, `SecurityFilterChain` bean | `./gradlew build` / `mvn verify`; OpenRewrite recipes † |
| String-built JPQL/JDBC, `new Random()` tokens, XXE-prone parsers | named params, `SecureRandom`, disallow DOCTYPE | SpotBugs + FindSecBugs †, Semgrep `p/java` |
| `@Transactional` self-invocation / private / swallowed exception | call through the proxy; rethrow | Testcontainers rollback test |
| N+1 via lazy loading | `JOIN FETCH` / `@EntityGraph` | query-count assertion in tests |
| `Optional.get()`, unclosed streams | `orElseThrow`, try-with-resources | Error Prone + NullAway † |
| Kotlin `!!`, `GlobalScope`, blocking in coroutines | safe calls, structured concurrency, `Dispatchers.IO` | detekt †; `allWarningsAsErrors` |

## C# / .NET
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `.Result`/`.Wait()`, `async void` | `await` all the way, `async Task` | VSTHRD002/VSTHRD100 †, CS4014 as error |
| `new HttpClient()` per request | `IHttpClientFactory` | review + load test (weak automation) |
| `Startup.cs`/Newtonsoft/old EF in modern templates | minimal hosting, `System.Text.Json` | `dotnet build -warnaserror`, `<AnalysisLevel>latest-recommended</AnalysisLevel>` |
| Nullable warnings silenced with `!` / `#pragma warning disable` | handle null | `<Nullable>enable</Nullable>`, `<WarningsAsErrors>nullable</WarningsAsErrors>`; scan_diff |
| Interpolated SQL in `FromSqlRaw` | `FromSql($"...")` | CA2100 † |
| No `CancellationToken` propagation | pass it through | CA2016 † |

## Go
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `f, _ := os.Open(p)` ignored errors, shadowed `err` | handle every error | `errcheck`, `govet shadow` (golangci-lint) |
| golangci-lint v1 config in v2 | `version: "2"`; `golangci-lint migrate` | `golangci-lint config verify` |
| Goroutine leaks, missing `ctx` | context + cancellation | `go test -race`, `goleak` † |
| `ioutil.*`, `rand.Seed` | `os.ReadFile`, default seeding | `staticcheck` SA1019 |
| Unclosed `resp.Body`, `defer` in loops | close per iteration | `bodyclose` †, `gocritic deferInLoop` † |
| Invented modules / wrong `/v2` path | check pkg.go.dev | `go mod tidy && go build ./...`, `govulncheck ./...` |

## Rust
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `.unwrap()`/`.expect()` in library paths | `?` + `thiserror`/`anyhow` | clippy `unwrap_used`, `expect_used` (opt-in) |
| `.clone()` to please the borrow checker | borrow/restructure | clippy `redundant_clone` † |
| Blocking in async (tokio) | `tokio::time::sleep`, `spawn_blocking` | clippy `await_holding_lock` |
| Old crate APIs/features (clap, tokio features, rand 0.9) | read the installed crate docs | `cargo check`, `cargo deny check` †, `cargo audit` |
| Gratuitous `unsafe`; `#[allow(...)]` to silence | safe code; fix the lint | `#![forbid(unsafe_code)]`; scan_diff (lint-suppress) |

## PHP / Laravel
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `Model::create($request->all())` mass assignment | `$request->validated()` + `$fillable` | Larastan †, Semgrep `p/laravel` † |
| Interpolated raw SQL | bindings `DB::select('... ?', [$id])` | `psalm --taint-analysis` † |
| Pre-11 structure (`Http/Kernel.php`, `$casts` property) | `bootstrap/app.php`, `casts()` | `php artisan route:list`; Rector † |
| N+1 in Blade | `with()` | `Model::preventLazyLoading()` in non-prod |
| Loose `==`, no strict types | `===`, `declare(strict_types=1)` | PHPStan level max; `@phpstan-ignore` flagged by scan_diff |

## Ruby / Rails
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `permit!`, mass assignment | explicit strong params | Brakeman |
| `where("name = '#{n}'")` | `where(name: n)` | Brakeman |
| N+1 | `includes` | Bullet with `raise = true` / `strict_loading` |
| Removed APIs (`update_attributes`, `before_filter`) | current Rails API | test suite; `rubocop-rails` |
| Unsafe/irreversible migrations | reversible, batched | `strong_migrations` |

## Swift / iOS
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Swift 6 concurrency violations, UI off main actor | `@MainActor`, `Sendable`, actors | Swift 6 language mode / `-strict-concurrency=complete` |
| Force unwrap / `try!` / `as!` | `guard let`, `do/catch` | SwiftLint `force_unwrapping` (opt-in), `force_try`, `force_cast` |
| `NavigationView`, `ObservableObject` on iOS 17+ targets | `NavigationStack`, `@Observable` when target allows | build with warnings as errors at the real deployment target |
| iOS 17/18 APIs below the minimum target | `if #available` | build for the minimum target |
| Keys in the bundle, ATS disabled (`NSAllowsArbitraryLoads`) | server-side secrets, ATS on | gitleaks; plist grep in CI |

## Android (Kotlin, Compose, Gradle)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `AsyncTask`, `startActivityForResult`, `onBackPressed`, `kapt` | coroutines, Activity Result API, `OnBackPressedDispatcher`, KSP | `./gradlew lint` (warnings as errors / baseline) |
| Groovy snippets in `.kts`, hard-coded versions | version catalog `libs.versions.toml` | `./gradlew build --warning-mode=fail` |
| Main-thread I/O, `GlobalScope`, lifecycle leaks | `viewModelScope`, `collectAsStateWithLifecycle` | StrictMode in debug; detekt |
| Missing `android:exported`, runtime permissions | declare explicitly | Android Lint security checks |
| Unremembered Compose state | `remember`, stable params | Compose lint † |

## Flutter / Dart
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Removed widgets (`FlatButton`, `RaisedButton`, `WillPopScope`), `withOpacity` | `TextButton`/`ElevatedButton`, `PopScope`, `withValues` | `dart analyze --fatal-infos`; `dart fix --apply` |
| `BuildContext` across async gaps; `setState` after dispose | check `mounted` | lint `use_build_context_synchronously` |
| Code added but Info.plist / AndroidManifest not updated | update both platforms | CI `flutter build apk` + `ios --no-codesign` |
| `// ignore:` to silence analyzer | fix the cause | scan_diff (lint-suppress) |

## React Native / Expo
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Web APIs (`<div>`, `localStorage`, `window`) | `<View>`, AsyncStorage/MMKV | `tsc` with RN types; run on device/emulator |
| Bare-RN steps in Expo, libraries incompatible with New Architecture | `npx expo install`, config plugins | `npx expo-doctor` |
| Native config forgotten (`pod install`, permissions) | update native projects | CI build for iOS + Android |
| `EXPO_PUBLIC_*` secrets (public by design) | server-side | gitleaks; review env names |

## C / C++ (incl. embedded)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `strcpy`/`sprintf`, overflows, use-after-free, signed overflow UB | bounded APIs, RAII, smart pointers | `-Wall -Wextra -Werror`; `-fsanitize=address,undefined` in tests |
| `new[]`/`delete` mismatch, global `include_directories` | `std::vector`, `target_*` CMake | clang-tidy (`bugprone-*`, `cert-*`), cppcheck |
| Heap/exceptions/RTTI on targets that forbid them; ISR safety | follow the target's rules (MISRA if required) | cppcheck MISRA addon †; size budget |
| `#pragma warning disable` / `// NOLINT` to silence | fix the cause | scan_diff (lint-suppress) |

## SQL, migrations, data pipelines
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| N+1 queries / excessive I/O | eager load / batch | query-count assertions (`assertNumQueries`, Bullet, Hibernate stats) |
| NOT NULL + default on a big table, index without `CONCURRENTLY`, rename/drop in same deploy | expand → migrate → contract | `squawk` †, `strong_migrations`, `django-migration-linter` †, Atlas `migrate lint` †; up→down→up in CI |
| Editing an already-applied migration | add a new migration | Flyway `validate` / Liquibase checksums / `atlas.sum` |
| Read-modify-write races | atomic `UPDATE … WHERE`, `SELECT … FOR UPDATE` | concurrency test on the real engine (Testcontainers) |
| Dialect confusion; SQLite in tests hiding Postgres behaviour | test on the prod engine | `sqlfluff` with the right dialect |
| Non-idempotent loads, naive timestamps, `SELECT *` | upsert/MERGE keyed by partition, UTC, explicit columns | dbt `unique`/`not_null` tests; re-run gives same row count |

## Docker
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `FROM x:latest` / no tag | pinned version (ideally digest) | hadolint DL3007; scan_diff (docker-latest) |
| Runs as root | `USER app` | hadolint DL3002 †, Trivy/Checkov |
| Secrets in `ARG`/`ENV`, `COPY . .` leaking `.env`/`.git` | BuildKit `--mount=type=secret`, `.dockerignore` | `docker build --check` †; Trivy secret scan |
| Shell-form `CMD` (signals lost), amd64-only assumptions | exec form `CMD ["node","server.js"]`; `buildx --platform` | hadolint DL3025 |

## Kubernetes
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| No requests/limits/probes, `:latest`, root/privileged, no `securityContext` | `runAsNonRoot`, `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false` | kube-linter †, kubeconform, Checkov/Trivy; scan_diff (k8s-privileged) |
| Removed API versions | current `apiVersion` for the cluster | `pluto` †, kubeconform `-kubernetes-version` |

## Terraform / IaC
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Public buckets, `0.0.0.0/0` on 22/3389, wildcard IAM, unencrypted volumes | least privilege, encryption | Checkov / Trivy (tfsec merged into Trivy), tflint |
| Old provider syntax, unpinned providers/modules | pinned versions; commit `.terraform.lock.hcl` | `terraform validate`, tflint |
| "Fixing" scanner findings with `#checkov:skip` / `tfsec:ignore` | fix the resource | scan_diff (lint-suppress) |
| `terraform apply` without reviewed plan | plan artefact + human approval | CI; block_destructive blocks `-auto-approve` |

## GitHub Actions / CI YAML
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Third-party actions pinned by tag (tags can be moved: tj-actions, CVE-2025-30066) | `uses: owner/repo@<40-char SHA> # vX.Y.Z` + Dependabot/Renovate | scan_diff (unpinned-action); zizmor `unpinned-uses`; `pinact run` |
| No/over-broad `permissions` | `permissions: contents: read`, widen per job | zizmor `excessive-permissions` |
| `${{ github.event.* }}` inside `run:` (script injection) | pass via `env:` and quote `"$VAR"` | zizmor `template-injection`; actionlint |
| `pull_request_target` checking out PR code with secrets | `pull_request`, or no checkout of PR head | zizmor `dangerous-triggers` |
| `checkout` keeps credentials | `persist-credentials: false` | zizmor `artipacked` |
| Ad-hoc `npm install`/`pip install` in jobs | locked installs | zizmor `adhoc-packages` |

## Shell (bash / sh / zsh)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| No strict mode | `set -euo pipefail` (bash; `pipefail` not in old `dash`) | shellcheck |
| `rm -rf $DIR/*` unquoted/empty var | `rm -rf -- "${DIR:?}"/*` and only after echoing it | shellcheck SC2086/SC2115; block_destructive |
| Bashisms under `#!/bin/sh`; zsh differences | match the shebang | shellcheck `shell=`; `checkbashisms` |
| GNU-only flags on macOS (`sed -i`, `date -d`, `readlink -f`, `grep -P`) | portable forms | CI on `macos-latest` too |
| CRLF in `.sh` → `bad interpreter` | `.gitattributes` `*.sh text eol=lf` | scan_diff (crlf-shell-script); `git ls-files --eol` |
| `curl … \| sh` installers | pinned version + checksum, or package manager | scan_diff (pipe-to-shell) |

## PowerShell / Windows
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Bash syntax sent to PowerShell/cmd (`&&` in 5.1, heredocs, `export`, `rm -rf`) | detect shell first (`$PSVersionTable`); PowerShell syntax (`;`, `$env:X = ...`, `Remove-Item`) | fingerprint step; PSScriptAnalyzer `PSUseCompatibleSyntax` † |
| PS 5.1 vs 7 differences (`&&`, `??`, ternary, default encoding) | `#Requires -Version 7` or 5.1-compatible code | PSScriptAnalyzer targeting 5.1 † |
| Aliases/positional params in scripts (`ls`, `%`, `?`) | full cmdlet names, named params | `PSAvoidUsingCmdletAliases` † |
| Hard-coded `/` or `\`, `MAX_PATH`, spaces in paths | `Join-Path`, `path.join`, `pathlib`; quote paths | tests on `windows-latest` |
| Case-insensitive FS hides `import './Button'` vs `button.tsx` | match case exactly | `forceConsistentCasingInFileNames`; Linux CI |
| `chmod +x` (no effect on NTFS) | `git update-index --chmod=+x file` | CI runs the script on Linux |
| `Remove-Item -Recurse -Force` / `rd /s /q` on broad paths | literal relative path inside the repo, after `dir` | block_destructive (PowerShell + cmd rules) |

## Other stacks (Scala/Spark, Elixir, Haskell, Solidity, Unity, Apex, COBOL, low-code)
No stack table here. Apply the universal moves: read installed versions, compile + linter at strict settings, one real-path test, check new packages, and no suppressions.
