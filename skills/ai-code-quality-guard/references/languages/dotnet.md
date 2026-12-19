# C# / .NET

## Frequent AI mistakes
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `.Result`/`.Wait()`, `async void`, unobserved async result | `await` all the way, `async Task` | `VSTHRD002`, `CA1849`, `VSTHRD100`, `VSTHRD110`; CS4014 as error |
| `new HttpClient()` per request | `IHttpClientFactory` | review + load test (weak automation) |
| `Startup.cs`/Newtonsoft/old EF patterns in modern templates | minimal hosting, `System.Text.Json` | `dotnet build -warnaserror`, `<AnalysisLevel>latest-recommended</AnalysisLevel>` |
| Nullable warnings silenced with `!` / `#pragma warning disable` | handle null | `<Nullable>enable</Nullable>`, `<WarningsAsErrors>nullable</WarningsAsErrors>`; `scan_diff` |
| Interpolated SQL in `FromSqlRaw` | `FromSql($"...")` / parameters | `CA2100` covers SQL command text generally (an EF `FromSqlRaw`-specific analyzer is UNVERIFIED) |
| No `CancellationToken` propagation | pass it through | `CA2016` |
| `IDisposable` not disposed | `using` | `CA2000` |

## Idiom/perf table (verified CA rules)
| AI pattern -> idiomatic | Rule |
|---|---|
| `.Count() > 0` -> `.Any()` / `Count` property; `Any()` on a collection -> `Count != 0` | `CA1827`, `CA1829`, `CA1860` |
| `ContainsKey` then indexer -> `TryGetValue` | `CA1854` |
| multiple enumeration of `IEnumerable` | `CA1851` |
| `ToLower()` compare -> `StringComparison.OrdinalIgnoreCase` | `CA1862` |
| interpolated log messages -> templates / `LoggerMessage` | `CA2254`, `CA1848` |
| `new JsonSerializerOptions()` per call -> cached | `CA1869` |
| `System.Random` for tokens -> `RandomNumberGenerator` | `CA5394` |
| `ConfigureAwait` missing in library code | `CA2007` |
| instance method using no state | `CA1822` |

## Performance
EF Core N+1, missing `AsNoTracking` on read-only queries, LINQ in hot paths, string concat in loops. Tools: BenchmarkDotNet, dotnet-trace/-counters, EF query log. See [../performance.md](../performance.md).
