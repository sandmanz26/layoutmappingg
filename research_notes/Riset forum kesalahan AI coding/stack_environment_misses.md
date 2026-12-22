# Stack-, Language- and Environment-Specific Mistakes by AI Coding Assistants (as of Dec 2026)

> Legend: **[S]** = backed by a source fetched/searched in this session (link inline). **[GK]** = general knowledge (author's training knowledge, ≤ mid-2026). Treat it as a strong prior and check it against the installed tool's docs before you hard-code it into a skill. Rule IDs marked [GK] are real rule names to my knowledge, but this session did not open their doc pages.
> Format per item: **mistake** — `bad` → `good` — *cheapest automated check*.

## Q1. Is there evidence that AI-generated code has systematic, ecosystem-dependent defects (incl. deprecated APIs, hallucinated packages)?

### Takeaway
Yes. Peer-reviewed and industry studies agree on three points. LLMs use deprecated APIs because of training data and cutoff. They hallucinate packages, often the same names repeatedly. AI-written PRs carry more logic, security and I/O issues, and the rate varies by language (Java is worst in Veracode's data). The cheapest defense is mechanical: pin and read installed versions, verify that dependencies exist, and run the ecosystem's own linter or type checker on every change.

### Cited Findings
- **Deprecated APIs:** "LLMs Meet Library Evolution" (Wang et al., ICSE'25) tested 7 LLMs, 145 API mappings from 8 Python libraries and 28,125 completion prompts. All models had problems with deprecated API usage. The authors trace the cause to deprecated usages in training data and to models lacking deprecation knowledge at inference time. Their mitigations are **ReplaceAPI** (swap the deprecated call, then regenerate), reported at >85% fix rate on the open models, and **InsertPrompt** (steer the model toward the replacement) — [arXiv 2406.09834](https://arxiv.org/abs/2406.09834)
- **Package hallucination / slopsquatting:** Spracklen et al. (USENIX Security '25, Distinguished Paper) ran 16 LLMs on Python and JS and produced 576k samples. Every model hallucinated packages, with 205,474 unique fake names in total — [USENIX](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen), [arXiv 2406.10279](https://arxiv.org/abs/2406.10279). Socket's summary says 43% of hallucinated names recurred in all 10 re-runs, which makes them registrable by attackers — [Socket glossary](https://socket.dev/glossary/slopsquatting.md). Caveat: many of the names came from prompts asking which package to install, so this is not a per-import rate in real code (secondary commentary).
- **Bug taxonomy:** Tambon et al. analysed 333 bugs from LLM-generated code and built a 10-category taxonomy that includes "Hallucinated Object" and "Wrong Attribute" — [arXiv 2403.08937](https://arxiv.org/abs/2403.08937). A larger study classified 5,072 bugs from 7 LLMs and included an "API misuse" category (wrong attributes, incorrect API usage, wrong argument types) — [arXiv 2407.06153](https://arxiv.org/abs/2407.06153)
- **AI vs human PRs:** CodeRabbit (Dec 2025) analysed 470 OSS PRs. AI PRs averaged 10.83 issues against 6.45 for human PRs (~1.7×). AI PRs had more logic/correctness issues, 1.5–2× more security issues and ~8× more "excessive I/O". Caveats: the vendor sells AI review, the sample is small, and the AI-vs-human labelling is uncertain — [CodeRabbit](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report), [The Register](https://www.theregister.com/2025/12/17/ai_code_bugs/)
- **Security by language:** In Veracode's 2025 report, Java had a >70% failure rate; Python, C# and JS were 38–45% — [Help Net Security](https://www.helpnetsecurity.com/2025/08/07/create-ai-code-security-risks/). The 2026 report and its update give pass rates of Python ~64%, C# ~60%, JS ~57% and Java ~31%, averaging ~56% across >100 models — [Veracode blog](https://www.veracode.com/blog/ai-code-security-java-problem/), [TNW](https://thenextweb.com/news/veracode-2026-genai-code-security-56-percent-pass-rate). Numbers differ by report edition, so cite the edition you use.
- **Copilot CWE rates:** Fu et al. found CWEs in 29.5% of Python and 24.2% of JS Copilot snippets in real GitHub projects, across 43 CWE types (v3; the v1 preprint said 35.8%) — [arXiv 2310.02059](https://arxiv.org/abs/2310.02059). A replication of Pearce et al. limited to Python is at [arXiv 2311.11177](https://arxiv.org/abs/2311.11177)
- **IaC:** A ChatGPT study found configuration smells in >35% of generated K8s manifests. In another, GPT-4o and Gemini 2.0 Flash produced secure scripts in only 7% of 89 vulnerable scenarios, often without warning the user; a security-guided prompt caught ≥67% of the smells — [arXiv 2602.03648](https://arxiv.org/html/2602.03648) (preprint). A text-to-Terraform benchmark scores output on Checkov/Trivy compliance rather than `terraform validate` — [arXiv 2608.02672](https://arxiv.org/pdf/2608.02672). TerraProbe studies "deceptive fixes" in LLM-repaired Terraform — [arXiv 2606.26590](https://arxiv.org/pdf/2606.26590). An IaC error taxonomy with knowledge injection is at [arXiv 2512.14792](https://arxiv.org/pdf/2512.14792)
- **Doc-grounding tools:** Context7 (Upstash MCP) supplies version-specific library docs to agents. Its tool names changed between versions (`resolve-library-id`/`get-library-docs` vs `query-docs`) — [GitHub upstash/context7](https://github.com/upstash/context7). That change is itself a reminder to read the installed version.

### Inferences
- A guard skill should treat "the model's memory of an API" as untrusted. It should ground in the lockfile plus installed sources (`node_modules/<pkg>/package.json`, `pip show`, `go.mod`, `Cargo.lock`, `gradle dependencies`) or version-pinned docs before writing calls.
- Every new dependency needs an existence and reputation check (registry lookup, download count, age, Socket/OSV). Hallucinated names are repeatable, so this is a supply-chain risk and not only a correctness bug.
- Turn on the deprecation checks the toolchain already has, such as `@typescript-eslint/no-deprecated`, Ruff `UP`, `-Werror=deprecated`, Kotlin `allWarningsAsErrors` and `go vet`/`staticcheck SA1019`.

### Gaps
- No peer-reviewed per-language comparison of AI bug *types* was found for Go, Rust, Swift, Kotlin, PHP, Ruby or Dart. The per-ecosystem lists below are mostly [GK] plus forum reports.
- No Dockerfile-specific study of LLM output was found.

---

## Q2. Per-ecosystem top AI-typical mistakes, with bad→good and the cheapest check

### Takeaway
Most AI misses in each ecosystem fall into four buckets: (1) API/version drift (old router, old config format, old syntax); (2) async, concurrency and resource mistakes; (3) unsafe defaults (injection, secrets, permissions); (4) environment assumptions. Almost all are caught by the ecosystem's standard linter or type checker at a strict preset, plus one test that runs the real path.

### Cited Findings (ecosystem tables; [S] where sourced, otherwise [GK])

#### JavaScript / TypeScript (Node, React/Next.js, Vue)
1. **Next.js Pages-Router patterns in `app/`** [S]: `getServerSideProps`, `next/router`, `next/head` used inside `app/` — [dev.to CLAUDE.md for Next.js](https://dev.to/olivia_craft/claudemd-for-nextjs-13-rules-that-keep-ai-in-the-app-router-era-54jo), [markaicode Next 16](https://www.markaicode.com/fix-nextjs-16-ai-routing-errors/). The cause: App Router only became stable in 13.4, so training data is Pages-heavy. `import { useRouter } from 'next/router'` in app/ → `next/navigation`; `getServerSideProps` → async Server Component + `fetch`/`cache`; `next/head` → `export const metadata`. *Check:* `next build` plus a grep/ESLint `no-restricted-imports` rule for `next/router` and `next/head` under `app/**`. Also: `"use client"` added to every file [S, same sources] → *check:* review the bundle size, or use a custom lint.
2. **Legacy `.eslintrc*` config** [S]: ESLint v10 (Feb 2026) removed eslintrc entirely; `.eslintrc.json` is silently ignored and `.eslintignore` is unsupported — [ESLint v10 release](https://eslint.org/blog/2026/02/eslint-v10.0.0-released/), [migrate-to-10](https://eslint.org/docs/next/use/migrate-to-10.0.0). `.eslintrc.json` → `eslint.config.js` (flat). *Check:* `npx eslint --print-config <file>` and fail if empty, or check that `eslint.config.*` exists.
3. **Floating or misused promises** [GK]: `items.forEach(async i => await save(i))` → `await Promise.all(items.map(save))` or a `for…of` loop. *Check:* typescript-eslint `no-floating-promises`, `no-misused-promises`, `await-thenable` (type-aware preset `recommendedTypeChecked`).
4. **`any`/`as` casts that silence the compiler** [GK]: `const u = data as User` → a runtime schema (zod/valibot) `User.parse(data)`. *Check:* `tsc --noEmit` with `"strict": true, "noUncheckedIndexedAccess": true`, plus `@typescript-eslint/no-explicit-any` and `no-unsafe-*`.
5. **Deprecated APIs** [GK]: `new Buffer(x)` → `Buffer.from(x)`; React `ReactDOM.render` → `createRoot` (`render` was removed in React 19); `componentWillMount`; Vue 2 Options API/`Vue.extend`/filters in a Vue 3 project. *Check:* `@typescript-eslint/no-deprecated` (reads `@deprecated` JSDoc), `eslint-plugin-vue` `vue/no-deprecated-*`, `eslint-plugin-react` `no-deprecated`.
6. **React hooks misuse** [GK]: missing effect dependencies, `useEffect` used to derive state, hooks called conditionally. *Check:* `eslint-plugin-react-hooks` (`rules-of-hooks`, `exhaustive-deps`; v6+ ships React Compiler-based rules) [GK].
7. **Wrong package manager / lockfile** [GK]: running `npm install` in a pnpm/yarn/bun repo creates a second lockfile and drifts versions. → detect from the lockfile (`pnpm-lock.yaml`, `yarn.lock`, `bun.lock[b]`) and the `packageManager` field (Corepack). *Check:* CI `pnpm install --frozen-lockfile` / `npm ci` / `yarn install --immutable`; fail if more than one lockfile is present.
8. **ESM/CJS mix** [GK]: `require()` in a `"type":"module"` package, or `__dirname` used in ESM. → `import`; `import.meta.dirname` (Node ≥20.11). *Check:* run `node` itself plus `tsc` with `"module": "nodenext"`.

#### Python (Django/FastAPI, notebooks, pandas)
1. **Pydantic v1 API in v2 projects** [GK, no source found]: `class Config: orm_mode=True`, `.dict()`, `@validator` → `model_config = ConfigDict(from_attributes=True)`, `.model_dump()`, `@field_validator`. *Check:* pin `pydantic>=2` and run with `-W error::DeprecationWarning` (`PydanticDeprecatedSince20`); in pytest set `filterwarnings = error`.
2. **SQLAlchemy 1.x query style** [GK]: `session.query(User).get(id)` → `session.get(User, id)`; `select(User).where(...)`. *Check:* `SQLALCHEMY_WARN_20=1` / `-W error::sqlalchemy.exc.RemovedIn20Warning`; mypy with the SQLAlchemy 2 typed API.
3. **Blocking calls inside `async def`** (FastAPI) [GK]: `requests.get()` / `time.sleep()` in an async route → `httpx.AsyncClient`, `await asyncio.sleep`, or a plain `def` route (run in the threadpool). *Check:* Ruff `ASYNC` rules (flake8-async, e.g. ASYNC210/ASYNC251).
4. **Mutable default args, bare except, naive datetimes** [GK]: `def f(x=[])`, `except:`, `datetime.utcnow()` (deprecated in 3.12) → `None` sentinel, `except ValueError`, `datetime.now(UTC)`. *Check:* Ruff `B006`, `E722`/`BLE001`, `DTZ003`/`DTZ005`, plus `UP` (pyupgrade) for old syntax.
5. **pandas chained assignment / deprecated APIs** [GK]: `df[df.a>0]['b'] = 1` (ignored under Copy-on-Write, the default in pandas 3.0); `df.append(...)` (removed in 2.0) → `df.loc[df.a>0,'b']=1`, `pd.concat`. *Check:* Ruff `PD` (pandas-vet) rules, plus running with warnings as errors.
6. **SQL/command injection & Django raw SQL** [GK]: `cursor.execute(f"... {uid}")`, `subprocess.run(cmd, shell=True)`, `.extra()`/`RawSQL` with f-strings → parameterised `%s` args, list argv. *Check:* Ruff `S` (bandit: S608, S602), Semgrep `p/django`, `python manage.py check --deploy`.
7. **Notebooks** [GK]: hidden state from out-of-order cells, absolute local paths (`C:\Users\me\data.csv`), no seeds, `!pip install` without a version. *Check:* `nbqa ruff`; "restart & run all" in CI via `nbmake`/`papermill`; `nbstripout` for outputs.
8. **Wrong env tool** [GK]: `pip install` into the system interpreter (PEP 668 "externally-managed-environment") when the repo uses uv/poetry → `uv add` / `poetry add`, `uv run`. *Check:* the lockfile is present (`uv.lock`, `poetry.lock`) and CI runs `uv sync --locked` / `poetry install --sync` / `poetry check --lock`.

#### Java / Kotlin (Spring)
1. **Spring Boot 2 / `javax.*` in Boot 3+** [GK]: `javax.persistence` → `jakarta.persistence`; `WebSecurityConfigurerAdapter` (removed) → a `SecurityFilterChain` bean with lambda DSL. *Check:* compile (`./gradlew build`); OpenRewrite recipes `UpgradeSpringBoot_3_x` as a migration and audit tool.
2. **Insecure code generally (Java is worst in Veracode)** [S]: see Q1 — [Veracode](https://www.veracode.com/blog/ai-code-security-java-problem/). String-concatenated JPQL/JDBC, `new Random()` for tokens, XXE-prone `DocumentBuilderFactory`, disabled CSRF. → `PreparedStatement`/named params, `SecureRandom`, disallow-doctype-decl. *Check:* SpotBugs + **FindSecBugs**, Semgrep `p/java`, CodeQL [GK].
3. **`@Transactional` pitfalls** [GK]: self-invocation (proxy bypass), annotating private methods, catching and swallowing exceptions so there is no rollback, checked exceptions not rolling back by default. *Check:* integration test with Testcontainers asserting the rollback; IntelliJ inspections; ArchUnit rules.
4. **N+1 with JPA lazy loading** [GK]: looping over `order.getItems()` → `@EntityGraph` / `JOIN FETCH`. *Check:* Hibernate `hibernate.generate_statistics` or a query-count assertion in tests (e.g. `datasource-proxy`, Hypersistence `SQLStatementCountValidator`).
5. **Null & resource handling** [GK]: unclosed streams, `Optional.get()` without a check. → try-with-resources, `orElseThrow`. *Check:* **Error Prone** (+ NullAway), SpotBugs `OBL_UNSATISFIED_OBLIGATION`.
6. **Kotlin-specific** [GK]: `!!` everywhere, `GlobalScope.launch`, blocking in coroutines → safe calls, structured concurrency (`viewModelScope`/`coroutineScope`), `withContext(Dispatchers.IO)`. *Check:* **detekt** (`UnsafeCallOnNullableType`, `GlobalCoroutineUsage`, `InjectDispatcher`); `allWarningsAsErrors`.

#### C# / .NET
1. **Sync-over-async** [GK]: `.Result`/`.Wait()`, `async void` → `await` all the way, `async Task`. *Check:* Roslyn `CA2007`/VSTHRD rules (Microsoft.VisualStudio.Threading.Analyzers: VSTHRD002, VSTHRD100), `CS4014` as error.
2. **`HttpClient` per request** [GK]: `using var c = new HttpClient()` in a loop → `IHttpClientFactory`. *Check:* analyzer CA2000 has limited value here; review plus a load test. Weak automation here [GK].
3. **Outdated templates** [GK]: `Startup.cs` + `WebHost` in .NET 6+ minimal hosting; `Newtonsoft` where `System.Text.Json` is the standard; EF Core 2-era APIs. *Check:* `dotnet build -warnaserror` with `<AnalysisLevel>latest-recommended</AnalysisLevel>` and `<Nullable>enable</Nullable>`.
4. **Nullable warnings suppressed with `!`** [GK]. *Check:* `<WarningsAsErrors>nullable</WarningsAsErrors>`.
5. **SQL via string interpolation in EF `FromSqlRaw`** [GK] → `FromSql($"...")` (parameterised by `FormattableString`). *Check:* `CA2100`, Security Code Scan / CodeQL.
6. **Missing `CancellationToken` propagation** [GK]. *Check:* `CA2016`.

#### Go
1. **Ignored errors / shadowed `err`** [GK]: `f, _ := os.Open(p)` → handle `err`. *Check:* `errcheck`, `govet shadow` (golangci-lint).
2. **Outdated golangci-lint config** [S]: golangci-lint v2 needs `version: "2"`, removed `linters.presets` and dropped deprecated linters; the fix is `golangci-lint migrate` — [migration guide](https://golangci-lint.run/product/migration-guide), [upgrade write-up](https://alexandear.github.io/posts/2025-12-01-upgrade-golangci-lint-v2). *Check:* `golangci-lint config verify`.
3. **Goroutine leaks / loop-variable capture** [GK]: unbounded goroutines with no cancellation, missing `ctx`. (Loop-var capture is fixed in Go ≥1.22, but AI still adds `v := v`, which is harmless noise.) *Check:* `go test -race`, `goleak` in tests, `contextcheck`/`noctx` linters.
4. **Deprecated stdlib** [GK]: `ioutil.ReadFile` → `os.ReadFile`; `rand.Seed`. *Check:* `staticcheck SA1019`.
5. **`defer` inside loops, unclosed `resp.Body`** [GK]. *Check:* `bodyclose`, `gocritic deferInLoop`, `revive defer`.
6. **Inventing modules / wrong major-version import path** (`/v2` suffix) [GK]. *Check:* `go mod tidy && go build ./...` and `govulncheck ./...`.

#### Rust
1. **`.unwrap()`/`.expect()` in library/prod paths** [GK] → `?` with `thiserror`/`anyhow`. *Check:* clippy `unwrap_used`, `expect_used` (restriction group, opt-in), `panic`.
2. **Clone-to-satisfy-borrowck** [GK]: `x.clone()` everywhere. *Check:* clippy `redundant_clone` (nursery/perf), `needless_pass_by_value` (pedantic).
3. **Blocking in async (tokio)** [GK]: `std::thread::sleep`, `std::fs` in async → `tokio::time::sleep`, `spawn_blocking`. *Check:* clippy `await_holding_lock`; tokio-console; no complete lint exists [GK].
4. **Outdated crate APIs / wrong features** [GK] (e.g. old `clap` 2/3 builder, `tokio` without the `full`/`macros` feature, `rand` 0.8→0.9 renames). *Check:* `cargo check`, `cargo deny check`, `cargo audit`, `cargo semver-checks` for libraries.
5. **Gratuitous `unsafe`** [GK]. *Check:* `#![forbid(unsafe_code)]`, `cargo geiger`, `cargo miri test`.
6. **Edition mismatch** [GK]: code written for 2021 in an edition 2024 crate (e.g. `unsafe extern`, `gen` keyword, RPIT capture changes). *Check:* `cargo fix --edition` / `cargo check`.

#### PHP / Laravel
1. **Mass assignment** [GK]: `User::create($request->all())` → `$request->validated()` with `$fillable`. *Check:* Larastan (PHPStan) rules; Semgrep `p/laravel`; review.
2. **Raw queries with interpolation** [GK]: `DB::select("... $id")` → bindings `DB::select('... ?', [$id])`. *Check:* Semgrep/Psalm taint analysis (`psalm --taint-analysis`).
3. **Outdated Laravel structure** [GK]: `app/Http/Kernel.php` and `RouteServiceProvider` edits in Laravel 11+ (now `bootstrap/app.php`); `$casts` property → `casts()` method. *Check:* `php artisan route:list`, Larastan level ≥5, Rector `LaravelSetList` for upgrades.
4. **N+1 in Blade** [GK] → `with()`. *Check:* `Model::preventLazyLoading(!app()->isProduction())` (throws in tests).
5. **Loose comparisons / missing types** [GK]: `==` with strings, no `declare(strict_types=1)`. *Check:* PHPStan level max, PHP-CS-Fixer `strict_comparison`, `declare_strict_types`.

#### Ruby / Rails
1. **Strong params / mass assignment, `permit!`** [GK]. *Check:* **Brakeman**.
2. **SQL injection via string `where`** [GK]: `where("name = '#{n}'")` → `where(name: n)`. *Check:* Brakeman, RuboCop `Rails/SquishedSQLHeredocs` n/a; Brakeman is the real check.
3. **N+1** [GK] → `includes`. *Check:* **Bullet** gem in test with `Bullet.raise = true`, or Rails `strict_loading`.
4. **Outdated Rails APIs** [GK]: `update_attributes` (removed 6.1), `before_filter` (removed 5.1), Webpacker in Rails 7+ (importmap/jsbundling). *Check:* the test suite, `rubocop-rails` (`Rails/ActiveRecordAliases`), `bin/rails app:update` diff.
5. **Missing migrations' reversibility / unsafe migrations** [GK]. *Check:* `strong_migrations` gem.

#### Swift / iOS
1. **Swift 6 strict concurrency violations** [GK]: non-`Sendable` types crossing actors, UI updates off the main actor, `DispatchQueue.main.async` mixed with async/await → `@MainActor`, `Sendable`, actors. *Check:* `-strict-concurrency=complete` / Swift 6 language mode; Thread Sanitizer.
2. **Force unwraps / `try!`** [GK]. *Check:* SwiftLint `force_unwrapping` (opt-in), `force_try`, `force_cast`.
3. **Outdated UI APIs** [GK]: `NavigationView` → `NavigationStack`; `ObservableObject/@Published` → `@Observable` (iOS 17+) when the target allows; `UIApplication.shared.windows`. *Check:* build with deprecation warnings as errors (`SWIFT_TREAT_WARNINGS_AS_ERRORS`) against the real deployment target.
4. **Retain cycles in closures** [GK] → `[weak self]`. *Check:* Xcode memory graph / Instruments Leaks; SwiftLint has no reliable rule [GK].
5. **Deployment-target mismatch** [GK]: using iOS 17/18 APIs with a lower minimum target without `if #available`. *Check:* compiler availability errors (build for the minimum target).
6. **Secrets/API keys in the bundle, ATS disabled** (`NSAllowsArbitraryLoads`) [GK]. *Check:* gitleaks; plist grep in CI; MobSF.

#### Kotlin / Android
1. **Deprecated Android APIs** [GK]: `AsyncTask`, `startActivityForResult`, `onBackPressed` override (predictive back), `kapt` → coroutines, Activity Result API, `OnBackPressedDispatcher`, **KSP**. *Check:* Android Lint (`./gradlew lint` with `warningsAsErrors`/baseline), `Deprecation` warnings.
2. **Gradle drift** [GK]: Groovy `build.gradle` snippets pasted into a `.kts` project; hard-coded versions instead of the version catalog (`libs.versions.toml`); old `compileSdk`/AGP DSL; Compose compiler plugin config differs for Kotlin 2.x. *Check:* `./gradlew build --warning-mode=fail`; the Gradle version catalog; Renovate.
3. **Main-thread I/O & lifecycle leaks** [GK]: network on main, `GlobalScope`, collecting flows without `repeatWithLifecycle` → `viewModelScope`, `collectAsStateWithLifecycle`. *Check:* StrictMode in debug; detekt; Lint `FlowOperatorInvokedInComposition` and Compose lint checks.
4. **Permissions / exported components** [GK]: missing runtime permission requests, `android:exported` missing (required since API 31). *Check:* Android Lint security checks, MobSF.
5. **Compose recomposition bugs** [GK]: state not `remember`ed, unstable params. *Check:* Compose lint (`compose-lints` by Slack), Compose compiler metrics.

#### Flutter / Dart
1. **Pre-null-safety or outdated widgets** [GK]: `FlatButton`/`RaisedButton` (removed) → `TextButton`/`ElevatedButton`; `WillPopScope` → `PopScope`; `Color.withOpacity` → `withValues` (deprecated in 3.27) [GK]. *Check:* `dart analyze --fatal-infos` with `flutter_lints`/`very_good_analysis`; `dart fix --apply`.
2. **`BuildContext` across async gaps** [GK]. *Check:* lint `use_build_context_synchronously`.
3. **`setState` after dispose / missing `mounted` check, undisposed controllers** [GK]. *Check:* the same lint plus widget tests; `close_sinks`, `cancel_subscriptions` lints.
4. **Platform config forgotten** [GK]: code added but the iOS `Info.plist` usage strings or Android manifest permissions are missing → runtime crash/rejection. *Check:* build for both platforms in CI (`flutter build apk`/`ios --no-codesign`).
5. **Dependency version conflicts in `pubspec`** [GK]. *Check:* `flutter pub get` + `dart pub outdated`; committing `pubspec.lock` for apps.

#### React Native
1. **Web-only APIs/DOM** [GK]: `<div>`, `localStorage`, `window` → `<View>`, AsyncStorage/MMKV. *Check:* TypeScript with RN types plus `tsc`; app run on device or emulator.
2. **Old architecture/libraries** [GK]: unmaintained native modules incompatible with the New Architecture (default since RN 0.76); bare-RN instructions in an Expo project (or `react-native link`) → `npx expo install`, config plugins. *Check:* `npx expo-doctor`; `npx react-native doctor`.
3. **Native config not updated** [GK]: forgetting `pod install`, Info.plist permissions, Gradle changes. *Check:* CI builds for iOS and Android (EAS build or Fastlane).
4. **Performance** [GK]: `ScrollView` over large lists, inline closures in `renderItem` → `FlatList`/`FlashList`, `useCallback`. *Check:* `eslint-plugin-react-native`, review; no reliable automation [GK].
5. **Secrets in the JS bundle** (`EXPO_PUBLIC_*` is public by design) [GK]. *Check:* gitleaks; review of env naming.

#### SQL, databases, ORMs, data pipelines
1. **N+1 queries** [GK, plus CodeRabbit's ~8× "excessive I/O" [S](https://www.coderabbit.ai/blog/state-of-ai-vs-human-code-generation-report)] → eager loading or batching. *Check:* a query-count assertion in tests (Django `assertNumQueries`, Bullet, Hibernate stats, `preventLazyLoading`).
2. **Unsafe migrations** [GK]: adding a NOT NULL column with a default to a huge table, `CREATE INDEX` without `CONCURRENTLY`, renaming or dropping a column in the same deploy as the code change, data migrations without batching, non-reversible migrations. *Check:* `squawk` (Postgres migration linter), `strong_migrations` (Rails), `django-migration-linter`, Atlas `migrate lint`. Also run migrate up→down→up in CI.
3. **Editing an already-applied migration** instead of adding a new one [GK]. *Check:* CI fails if a migration file in the main branch changed (checksum: Flyway `validate`, Liquibase checksums, Atlas `atlas.sum`).
4. **Missing transactions / wrong isolation, read-modify-write races** [GK]: `balance = get(); set(balance-10)` → `UPDATE … SET balance = balance - 10 WHERE … AND balance >= 10` or `SELECT … FOR UPDATE`. *Check:* concurrency integration tests on a real DB via Testcontainers; no static check is reliable.
5. **Dialect confusion** [GK]: MySQL `LIMIT x,y`/backticks in Postgres, `ILIKE` in MySQL, `AUTOINCREMENT` vs `SERIAL`/`IDENTITY`; SQLite in tests masking Postgres behaviour. *Check:* **sqlfluff** with the correct `dialect`; run tests against the same engine as prod (Testcontainers).
6. **SQL injection via string building** [S for the general CWE prevalence — [Fu et al.](https://arxiv.org/abs/2310.02059)]. *Check:* Semgrep/CodeQL/bandit S608.
7. **Data pipelines** [GK]: non-idempotent loads (append on retry → duplicates), timezone-naive timestamps, `SELECT *` in production transforms, silent schema drift, the whole dataset loaded into memory. → `MERGE`/upsert keyed by partition, UTC, explicit columns, schema contracts. *Check:* dbt tests (`unique`, `not_null`), Great Expectations/Soda/pandera checks, sqlfluff, a re-run test asserting the same row count.

#### Infrastructure
**Dockerfile** [GK; no LLM-specific study found]
1. `FROM node:latest` / unpinned tags → a pinned version (ideally by digest). *Check:* hadolint `DL3007`.
2. Running as root → `USER app`. *Check:* hadolint `DL3002` (last USER root), Trivy/Checkov `CKV_DOCKER_3`.
3. `apt-get install` without `--no-install-recommends`, no pin, no `rm -rf /var/lib/apt/lists/*`; `apt-get update` in a separate layer. *Check:* hadolint `DL3008`, `DL3009`, `DL3015`.
4. Secrets via `ARG`/`ENV`, or a `COPY . .` that leaks `.env`/`.git` → BuildKit `--mount=type=secret`, `.dockerignore`. *Check:* Docker build checks (`docker build --check`: `SecretsUsedInArgOrEnv`), Trivy secret scan.
5. Wrong architecture assumptions (amd64 vs arm64 on Apple Silicon/Graviton), shell-form `CMD` breaking signals → exec form `CMD ["node","server.js"]`. *Check:* hadolint `DL3025`; `docker buildx --platform`.
6. Base images bloated, no multi-stage build. *Check:* `dive`, image-size budget in CI.

**Kubernetes manifests** [S: >35% smells in ChatGPT manifests — [arXiv 2602.03648](https://arxiv.org/html/2602.03648)]
1. No resources requests/limits, no probes, `:latest` image, privileged/root containers, no `securityContext` (`runAsNonRoot`, `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false`), secrets in plain `env`. *Check:* **kube-linter**, **kubeconform** (schema validation against the cluster version), Checkov/Trivy `config`, Polaris; admission with Kyverno/Gatekeeper/Pod Security Admission `restricted` [GK].
2. Removed API versions (`extensions/v1beta1`, `policy/v1beta1 PodSecurityPolicy`). *Check:* **pluto** / kubeconform with `-kubernetes-version` [GK].

**Terraform / IaC** [S for the general finding, [GK] for specifics]
1. Public S3/storage, `0.0.0.0/0` ingress on 22/3389, unencrypted volumes, wildcard IAM `"Action":"*"`. *Check:* **Checkov**/**Trivy** (tfsec merged into Trivy), `tflint` with provider rulesets — benchmark use: [arXiv 2608.02672](https://arxiv.org/pdf/2608.02672).
2. Deprecated provider syntax (AWS provider v4+ split `aws_s3_bucket` sub-resources; `acl` inline), unpinned provider/module versions, no `required_version`. *Check:* `terraform validate`, `tflint` (`terraform_required_providers`, `terraform_module_pinned_source`), `.terraform.lock.hcl` committed.
3. Local state/hard-coded credentials → a remote backend with locking, OIDC. *Check:* gitleaks, Checkov secret checks.
4. "Deceptive fixes": the model makes the scanner pass without fixing the issue (e.g. adding skip annotations) [S — [TerraProbe](https://arxiv.org/pdf/2606.26590)]. *Check:* diff gate that flags new `#checkov:skip`, `# tfsec:ignore`, `# nosec`, `// eslint-disable`, `# type: ignore`, `#[allow(...)]`, `@SuppressWarnings` [inference].
5. Running `terraform apply` without plan review [GK]. *Check:* CI `plan` artefact + manual approval; never auto-apply from the agent.

**CI YAML (GitHub Actions)** [S]
1. Tag-pinned third-party actions: in the tj-actions/changed-files compromise (CVE-2025-30066, March 2025) the attacker moved existing tags onto a malicious commit. Workflows pinned to a SHA were not hit — [CISA](https://www.cisa.gov/news-events/alerts/2025/03/18/supply-chain-compromise-third-party-github-action-cve-2025-30066), [Unit42](https://unit42.paloaltonetworks.com/github-actions-supply-chain-attack/), [Semgrep](https://semgrep.dev/blog/2025/popular-github-action-tj-actionschanged-files-is-compromised). `uses: foo/bar@v4` → `uses: foo/bar@<40-char-sha> # v4.1.2`. *Check:* zizmor `unpinned-uses`, `ref-version-mismatch`, `impostor-commit`; `pinact run` to fix — [pinact write-up](https://dev.classmethod.jp/en/articles/hardening-github-actions-with-pinact-commit-sha-semver/). Note: SHA pins need Dependabot/Renovate to keep them updated.
2. Over-broad `permissions` (or none set, falling back to the org default) → top-level `permissions: {}` / `contents: read`, widened per job. *Check:* zizmor `excessive-permissions`, `undocumented-permissions` — [zizmor audits](https://docs.zizmor.sh/audits/).
3. Script injection: `run: echo "${{ github.event.pull_request.title }}"` → pass it through `env: TITLE: ${{ ... }}` and use `"$TITLE"`. *Check:* zizmor `template-injection`; actionlint (expression checks) [GK for actionlint].
4. `pull_request_target`/`workflow_run` that check out PR code with secrets. *Check:* zizmor `dangerous-triggers`, `dangerous-checkout`.
5. `actions/checkout` persisting credentials then uploading the workspace → `persist-credentials: false`. *Check:* zizmor `artipacked`.
6. `secrets: inherit` / whole `secrets` context; cache poisoning in release jobs. *Check:* zizmor `secrets-inherit`, `overprovisioned-secrets`, `cache-poisoning`.
7. Ad-hoc `npm install`/`pip install` in `run:` instead of locked installs. *Check:* zizmor `adhoc-packages`, `unpinned-tools`. Syntax and shellcheck of `run:` blocks: **actionlint** (integrates shellcheck) [GK].

**Shell scripts (bash vs zsh vs sh)** [GK]
1. No strict mode → `set -euo pipefail` (bash). Note that `pipefail` is POSIX only since 2024 and is absent in old `dash`, so do not put it in `#!/bin/sh` scripts for older systems. *Check:* shellcheck (`SC2039`/`SC3040` for non-POSIX in sh).
2. Unquoted variables / word splitting: `rm -rf $DIR/*` → `rm -rf -- "${DIR:?}"/*`. *Check:* shellcheck `SC2086`, `SC2115`.
3. Bashisms under `#!/bin/sh` (`[[ ]]`, arrays, `source`, `echo -e`); zsh differences (arrays 1-indexed, no word-splitting by default, `nomatch` errors on globs). *Check:* shellcheck with the correct `shell=`; `checkbashisms`.
4. GNU vs BSD tools (macOS): `sed -i ''` vs `sed -i`, `date -d`, `readlink -f`, `grep -P`. *Check:* run CI on `macos-latest` plus `ubuntu-latest`; prefer portable forms or `gsed` guards.
5. `cd` without failure handling, `$(cat file)` in loops, parsing `ls`. *Check:* shellcheck `SC2164`, `SC2045`.
6. CRLF in `.sh` → `/bin/bash^M: bad interpreter` [S]: Cursor agents wrote CRLF into `*.sh` on Remote-SSH Linux and on Windows even with LF configured — [Cursor forum 1](https://forum.cursor.com/t/on-remote-ssh-linux-the-agent-write-tool-or-file-sync-layer-can-persist-crlf-in-sh/173904), [Cursor forum 2](https://forum.cursor.com/t/agent-created-files-use-crlf-despite-unanimous-lf-workspace-configuration/168686). *Check:* `.gitattributes` `*.sh text eol=lf`; `.editorconfig`; CI `git ls-files --eol | grep crlf` or `file *.sh`.

**PowerShell / Windows** [S for agent-shell confusion]
1. Bash syntax sent to PowerShell/cmd (heredocs, `&&` in PS 5.1, `export`, `rm -rf`, `$(cat <<EOF)`). Cursor staff acknowledged the agent defaults to PowerShell whatever the terminal profile. On Windows, Claude Code's `bash` can resolve to WSL instead of Git Bash — [Cursor forum](https://forum.cursor.com/t/ai-shell-integration-ignores-default-git-bash-profile-on-windows-and-falls-back-to-powershell/135586), [Cursor heredoc commit failure](https://forum.cursor.com/t/windows-11-git-commit-fails-first-in-cursor-cat-eof/151384), [claude-code #26006](https://github.com/anthropics/claude-code/issues/26006), [HackerNoon](https://hackernoon.com/why-ai-coding-agents-struggle-on-windows-and-how-to-fix-them), [Codex #9581](https://github.com/openai/codex/issues/9581). *Check:* detect the shell first (`$PSVersionTable`, `$SHELL`, `uname`); PSScriptAnalyzer for `.ps1` [GK].
2. Windows PowerShell 5.1 vs PowerShell 7 differences [GK]: `&&`/`||`, ternary and `??` exist only in 7; default encoding (UTF-16LE/ANSI vs UTF-8 no BOM); aliases `curl`/`wget` → `Invoke-WebRequest` in 5.1. *Check:* PSScriptAnalyzer `PSUseCompatibleSyntax`/`PSUseCompatibleCommands` targeting 5.1; `#Requires -Version 7`.
3. Aliases and positional params in scripts (`ls`, `%`, `?`) [GK]. *Check:* PSScriptAnalyzer `PSAvoidUsingCmdletAliases`, `PSAvoidUsingPositionalParameters`.
4. Paths [GK]: hard-coded `/` or `\`, `MAX_PATH` 260, spaces in `C:\Program Files`, drive letters. → `Join-Path`, `path.join`, `pathlib`. *Check:* run tests on `windows-latest`.
5. Case-insensitive file systems (Windows/macOS default) [GK]: `import './Button'` vs `button.tsx` works locally and fails on Linux CI; git rename `Foo→foo` not detected. *Check:* `forceConsistentCasingInFileNames` (tsc), `eslint-plugin-import` `no-unresolved` with case sensitivity, `git config core.ignorecase false`; Linux CI.
6. Execution policy, admin rights, Defender locking files, `chmod +x` meaningless on NTFS (use `git update-index --chmod=+x`) [GK].

### Inferences
- The skill should open every task with an **environment fingerprint**: OS, shell, package manager, runtime versions and framework major versions read from the repo. Only after that should it write commands or code. Nearly all the environment bugs above (wrong shell, wrong lockfile, Pages vs App Router, Pydantic v1, eslintrc) are fingerprint failures.
- "Cheapest check" ranking: compiler/type-check at strict settings → ecosystem linter at the recommended+security preset → a single real-path test (or `build` for mobile) → a scanner (Semgrep/CodeQL/Checkov/zizmor/Trivy) → runtime tests (race detector, query count, Testcontainers).

### Gaps
- Exact newest rule IDs and defaults change often: eslint-plugin-react-hooks v6+ compiler rules, Ruff rule codes for preview rules, SwiftLint opt-in names, Android Lint IDs. Check them against the installed versions.
- I found no studies quantifying AI mistakes specific to Swift, Kotlin, Dart, PHP, Ruby or React Native. Those items are expert [GK] plus common forum patterns.

---

## Q3. Environment assumptions AI gets wrong, and mitigations (incl. deprecated APIs / training cutoff)

### Takeaway
Agents assume a "default dev box": Linux or macOS with bash, npm or pip, the latest runtime, internet access, a single-package repo and an existing test suite. Many real environments differ on one or more of these. The fix is to detect each one, then constrain the agent to what it detected, and to ground API use in installed versions and docs instead of memory.

### Cited Findings
- **OS/shell**: agents on Windows send bash syntax to PowerShell, pick the wrong bash (WSL vs Git Bash) and write CRLF — see the [Cursor forum threads](https://forum.cursor.com/t/agents-ignore-rule-to-use-powershell-commands-and-default-to-linux/133205), [claude-code #26006](https://github.com/anthropics/claude-code/issues/26006) and [Codex #7298](https://github.com/openai/codex/issues/7298) [S]. Agents also ignore user rules telling them to use PowerShell [S, same Cursor thread].
- **Training cutoff → deprecated/removed APIs**: [ICSE'25 study](https://arxiv.org/abs/2406.09834) [S]. Concrete cases: Next.js Pages Router [S] and ESLint eslintrc removed in v10 [S]. Mitigations: version-pinned doc retrieval ([Context7](https://github.com/upstash/context7)) [S]; ReplaceAPI/InsertPrompt-style steering [S]. Also read the installed package's `.d.ts`/source/CHANGELOG [inference].
- **Hallucinated or typosquat packages**: [Spracklen et al.](https://arxiv.org/abs/2406.10279) [S]. Mitigation: verify the package on its registry before adding it. Socket, `npm view <pkg>`, `pip index versions <pkg>` and OSV-Scanner are [GK] tools.
- **Package manager** [GK]: detect from the lockfile, the `packageManager` field (Corepack) or `uv.lock`/`poetry.lock`/`Pipfile.lock`/`requirements*.txt`, plus `.tool-versions`/`.nvmrc`/`.python-version`/`rust-toolchain.toml`/`global.json`/`go.mod` `toolchain`. Never mix managers.
- **Runtime versions** [GK]: using syntax newer than the target (Python `match` on 3.9, `str | None` annotations on <3.10 without `from __future__ import annotations`, Node `fetch` <18, Java records <16, C# 12 features on .NET 6). *Check:* CI matrix on the declared minimum version; Ruff `target-version`; `tsconfig` `target`/`lib`; `<LangVersion>`; Android `minSdk`; `vermin` for Python.
- **Monorepos** [GK]: running installs or tests from the root instead of the workspace (`pnpm --filter`, `nx affected`, `turbo run --filter`); adding a dependency to the root `package.json`; breaking other packages through shared tsconfig/ESLint configs; Bazel/Gradle composite builds ignored. *Check:* `nx affected -t test` / `turbo run test --filter=...[HEAD^]`; `syncpack`/`manypkg check`; `depcheck`/`knip`.
- **Offline / air-gapped / corporate proxy** [GK]: agents assume `npx`, `curl | sh`, CDN fonts, public registries, `pip install` from PyPI and telemetry calls. Corporate setups need `HTTPS_PROXY`/`NO_PROXY`, custom CA bundles (`NODE_EXTRA_CA_CERTS`, `REQUESTS_CA_BUNDLE`, `SSL_CERT_FILE`, `PIP_CERT`, Java truststore) and internal mirrors (Artifactory/Nexus via `.npmrc`/`pip.conf`/`settings.xml`). Wrong fix: `NODE_TLS_REJECT_UNAUTHORIZED=0`, `verify=False`, `--trusted-host`. *Check:* grep/Semgrep for TLS-disable patterns (bandit `S501`; Semgrep rules for `rejectUnauthorized: false`).
- **Legacy codebases with no tests** [GK]: agents refactor broadly, "modernise" unrelated code, upgrade frameworks implicitly, or add tests that assert current buggy behaviour as correct. Mitigation: characterization/golden-master tests before the change (e.g. ApprovalTests, snapshot tests); minimal diffs; tie changes to the change request; keep linters on changed lines only (baseline: PHPStan/detekt/Android Lint baselines, `ruff --diff`, reviewdog `-filter-mode=added`).
- **Mobile/embedded constraints** [GK]: memory/battery limits, background-execution limits (iOS BGTasks, Android Doze/WorkManager), app-store rules (permissions usage strings, private-API use), embedded C/C++ without heap, no exceptions/RTTI, MISRA, fixed-width ints, volatile/ISR safety. *Check:* `clang-tidy` (`cert-*`, `bugprone-*`), `cppcheck` with the MISRA addon, `-Wall -Wextra -Werror`, sanitizers (ASan/UBSan) in host tests, binary-size budgets.
- **C/C++** (ecosystem missing from the brief; added) [GK]: buffer overflows, `strcpy`/`sprintf`, use-after-free, signed overflow UB, mismatched `new[]/delete`, CMake <3 patterns (`include_directories` globally vs `target_*`). *Check:* `-fsanitize=address,undefined`, clang-tidy, cppcheck, CodeQL; `cmake --warn-uninitialized`. C is also among the languages in the original Copilot security study (Pearce et al.), which the replication paper references — [arXiv 2311.11177](https://arxiv.org/abs/2311.11177) [S].

### Inferences
- **Proposed skill actions (environment-neutral; apply at any developer level)**:
  1. *Fingerprint*: OS, shell, package manager, runtime/framework versions and monorepo layout, read from files. State them in one line before acting.
  2. *Ground*: for any API not already used in the repo, read the installed version's types/source/docs (or a version-pinned doc tool) and follow the repo's existing patterns.
  3. *Verify deps*: each new package must exist, be the intended one, be maintained and use a pinned version. Install it with the detected manager and update the lockfile.
  4. *Run the cheapest checks*: the repo's own `lint`/`typecheck`/`test` scripts first. Otherwise use the per-ecosystem table above, on changed files only if the repo has no baseline.
  5. *Guard the suppressions*: flag any newly added ignore/skip/disable/`any`/`!`/`unwrap`/`# type: ignore` in the diff.
  6. *Infra/CI changes*: run zizmor/actionlint, hadolint, kubeconform/kube-linter, tflint+Checkov/Trivy and shellcheck, plus a cross-OS line-ending check.
  7. *Security defaults*: parameterised queries, no TLS disabling, no secrets in code/ARG/ENV/bundles, least-privilege permissions. Check with Semgrep/CodeQL/gitleaks.
  8. *Report honestly*: list which checks ran, which were unavailable (offline, missing tool) and what remains unverified.

### Gaps
- No measured data on how often agents choose the wrong package manager or runtime version; this is forum and experience evidence only.
- The vendor fix status of Windows shell detection (Cursor, Claude Code, Codex) is unclear; the forum threads did not confirm resolutions.
- Air-gapped and corporate-proxy failure modes are [GK]; I found no systematic study.

---

### Roast & Iterate log (two rounds)

**Roast 1 (coverage):** *"The ecosystem list follows the brief and misses C/C++, embedded and Go modules in monorepos. It also mentions nothing about the AI gaming the checks themselves."*
→ Iteration 1: added C/C++/embedded (Q3), suppression-comment diff gating (Terraform item 4, skill action 5), backed by the TerraProbe "deceptive fixes" source. Added notebooks as their own item and data pipelines under SQL. Still missing and explicitly out of scope: Scala/Spark, Elixir, Haskell, Solidity/smart contracts, Unity/C# game dev, mainframe (COBOL), Salesforce Apex, and low-code. If the skill targets "any environment", a reviewer should at least add generic rules for them (compile + linter + tests).

**Roast 2 (are checks real and current?):** *"Half these rule IDs come from memory, and the tooling world moved in 2025–26: ESLint 10, golangci-lint v2, tfsec→Trivy, pandas 3 CoW, React 19. Are you recommending dead configs, the same mistake you're warning about?"*
→ Iteration 2: verified with sources that ESLint v10 removed eslintrc (Feb 2026) and that golangci-lint v2 needs `version: "2"`/`migrate`. Verified the zizmor audit names against its current audit list (unpinned-uses, excessive-permissions, template-injection, artipacked, dangerous-triggers, cache-poisoning, secrets-inherit, adhoc-packages, ref-version-mismatch, impostor-commit). Marked every unverified rule ID [GK] and added a gap noting that rule IDs must be checked against installed versions. Downgraded weak checks honestly (C# HttpClient, RN performance, Swift retain cycles have no reliable linter). Added the caveat that SHA pins need Renovate/Dependabot to update them. Remaining residual risk: specific newer rule codes (e.g. react-hooks compiler rules, Flutter `withValues` deprecation version, Docker `--check` rule names) were not fetched this session.
