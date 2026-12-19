# Performance: patterns, per-language catalog, balancing rules, check ladder

**Why:** correct AI code is usually 1.3-3x slower than expert code on average with a long >10x tail (EffiBench, EffiBench-X: best models ~60% of expert efficiency; gap widest in Java, Go, C++ and I/O-heavy code). In real PRs, excessive I/O was ~8x more common in AI-co-authored code (CodeRabbit, 470 PRs, vendor). When asked to *optimize*, agents misidentify bottlenecks, micro-optimize, break correctness or game the benchmark (PERFOPT-Bench, PerfAgent, GSO <5% success). Normal tests can't tell fast from slow code (COFFE) - you need a size-aware check. Prompt adjectives ("make it efficient") alone don't help; measurement does (ECCO, Code Llama energy study).

## Balancing rules (read first)
1. **Correctness first.** Never trade a failing test for speed.
2. **Big-O and I/O shape by default, micro only when profiled.** Fixing N+1, per-item calls, quadratic lookups and unbounded loads is cheap and safe; comprehension-vs-loop or `memo` is not worth a diff without a profile (Ruff calls its perf rules "negligible impact in most cases").
3. **State n.** O(n²) on n <= 100 that stays small is fine - say so in a comment or the report.
4. **No cache without a measurement and an invalidation story.**
5. **Never edit benchmarks, timing harnesses, tests or fixtures**; never special-case benchmark inputs.
6. **Bound concurrency** (semaphore/pool/`p-limit`/`errgroup.SetLimit`), don't maximize it. Sequential `await` is right when iterations depend on each other, for rate limits, or ordered streams.

## Cross-language patterns
| Category | AI-typical pattern | Better default |
|---|---|---|
| Algorithm | `x in list` / `includes` / `indexOf` / nested loop inside a loop -> O(n²) | Build a set/map once |
| Algorithm | Recomputing invariants (regex compile, `len`, config read) in the loop | Hoist |
| Algorithm | Sort everything to take top-k | Heap / partial select |
| Allocation | String `+=` in loops (Java, C#, Go; Python sometimes) | Builder / `join` |
| Memory | Read whole file, `fetchAll()` whole table, `io.ReadAll` big body | Stream, iterate, paginate |
| DB | N+1: query per row | Join / eager-load / batched `IN` |
| DB | `SELECT *`; function on an indexed column; `OFFSET` paging on big tables | Named columns; sargable predicate or functional index; keyset paging |
| DB | Bulk insert row by row, no transaction | Batch in one transaction |
| Concurrency | Sync I/O inside async code; `await` in loop over independent items | Async I/O; bounded parallel |
| Concurrency | Unbounded fan-out (thousands of goroutines/promises) | Bounded pool |
| Network | Per-item HTTP calls; new client/connection per request; no timeout | Batch endpoint; reuse a pooled client; set timeouts |
| Frontend | New object/function props every render; state too high; missing keys; whole-library imports; long lists unvirtualized | Stable props, local state, keys, path imports, virtualization |
| Regex | Nested quantifiers `(a+)+` on user input | Rewrite; linear-time engine (RE2) |
| Logging | Logging or eager formatting in hot loops | Log outside; lazy formatting |

## Per-language catalog (pattern -> fix -> tool)
- **Python:** pandas `.apply`/`iterrows` -> vectorize; list where set/dict/generator fits; whole CSV -> `chunksize`/pyarrow; `requests` without `Session`/timeout; sync `requests` in `async def`; Django/SQLAlchemy N+1 -> `select_related`/`prefetch_related`/`selectinload`. Tools: Ruff `PERF`, `ASYNC210`, `S113`; `cProfile`, `py-spy`, `scalene`; `assertNumQueries`.
- **JS/TS (Node, browser):** `await` in loops (`no-await-in-loop`); sync `fs` in handlers; CPU work on the event loop; unbounded `Promise.all` (use `p-limit`); React re-renders, `useEffect` chains; barrel/whole-lib imports. Tools: ESLint, React Profiler, bundle analyzer (`vite-bundle-visualizer`, `source-map-explorer`), `node --cpu-prof`, `clinic`.
- **Java/Kotlin:** boxing in streams (`IntStream`); connection/`HttpClient` per call (pool, HikariCP); JPA N+1 (`JOIN FETCH`, `@EntityGraph`, batch size); unclosed resources (try-with-resources); Kotlin `runBlocking` in coroutines, `GlobalScope`. Tools: JFR/JMC, async-profiler, JMH, Hibernate statistics.
- **C#/.NET:** `.Result`/`.Wait()` (VSTHRD002, CA1849); `new HttpClient()` per request -> `IHttpClientFactory`; multiple enumeration (CA1851); EF Core N+1, missing `AsNoTracking`; `new JsonSerializerOptions()` per call (CA1869). Tools: BenchmarkDotNet, dotnet-trace/-counters, EF query log.
- **Go:** goroutine leaks (no ctx cancel; `goleak`); unbounded goroutines -> `errgroup.SetLimit`; append without capacity (`prealloc`); regex compiled in loop; `defer` in loop (gocritic `deferInLoop`); `http.Client` without timeout; `io.ReadAll` on big bodies. Tools: pprof, `go test -bench`, `-race`.
- **Rust:** `.clone()` to satisfy the borrow checker (clippy `redundant_clone`, nursery - enable it); `collect()` then iterate (`needless_collect`, nursery); `String` where `&str` works; blocking calls in tokio tasks (`spawn_blocking`). Tools: clippy `perf` group, `cargo flamegraph`, criterion.
- **C/C++:** pass-by-value copies (`performance-unnecessary-value-param`); missing `reserve` (`performance-inefficient-vector-operation`); `std::endl` in loops; unbuffered I/O; cache-unfriendly layouts; missing `-O2`/LTO. Tools: perf, valgrind/cachegrind, clang-tidy `performance-*`, sanitizers.
- **SQL:** `SELECT *` (sqlfluff `AM04`); non-sargable predicates; `OFFSET` paging; missing composite index; `COUNT(*)` to test existence (`EXISTS`). Tools: `EXPLAIN (ANALYZE)`, `pg_stat_statements`, slow-query log.
- **Mobile:** network/disk on the main thread (StrictMode, Main Thread Checker); full-resolution image decode; unbounded lists; Flutter rebuilding big trees. Tools: Android Studio Profiler, Instruments, Flutter DevTools.
- **Others:** Apex SOQL/DML in loops (governor limits); Spark `collect()`/UDFs; Unity `GetComponent` in `Update`; Apps Script per-cell `getValue`; Power Fx non-delegable queries. See [languages/longtail.md](languages/longtail.md), [languages/domains.md](languages/domains.md).

## Check ladder (cheapest first)
| # | Check | Cost | When |
|---|---|---|---|
| 1 | For each loop over data: any I/O, query, HTTP call or linear search inside? Batch, hoist, set/map | ~0 | Always |
| 2 | Write down n and the complexity when n can grow | ~0 | Loops over user/DB data |
| 3 | Stream or paginate anything unbounded | Low | Always |
| 4 | Run the perf-aware linter (Ruff PERF, ESLint `no-await-in-loop`, clippy perf, staticcheck/`prealloc`, clang-tidy `performance-*`, CA18xx) | Low | Each change |
| 5 | Query-count assertion or SQL log for new endpoints | Low | ORM code |
| 6 | `EXPLAIN` new/changed queries | Low | SQL changes |
| 7 | Bundle size diff | Low | New frontend dependency |
| 8 | Micro-benchmark at realistic n, 3-5 runs, median (pytest-benchmark, JMH, BenchmarkDotNet, `go test -bench`, criterion) | Medium | Claimed optimization |
| 9 | Profile before optimizing (py-spy, `--cpu-prof`, JFR, pprof, perf, dotnet-trace) | Medium | Perf complaint / hot path |
| 10 | Full test suite after any optimization; benchmark and tests untouched | ~0 | Always |

Sources: EffiBench (arXiv 2402.02037), EffiBench-X (2505.13004), COFFE (2502.02827), ECCO (2407.14044), SWE-fficiency (2511.06090), GSO (2505.23671), PERFOPT-Bench (2607.07744), PerfAgent (2607.19653), CodeRabbit Dec 2025 report, Sonar Aug 2025 (Java resource leaks), Ruff PERF401 and ESLint `no-await-in-loop` docs. Per-language rows are practitioner consensus, not measured frequencies.
