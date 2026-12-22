# Go, Rust, C, C++ (incl. embedded)

## Go (golangci-lint v2, staticcheck)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `f, _ := os.Open(p)`, ignored or shadowed `err` | handle every error | `errcheck`; govet `shadow` analyzer (**opt in**) |
| `err == ErrX`, type assertion on errors | `errors.Is` / `errors.As` | `errorlint` |
| golangci-lint v1 config in v2 | `version: "2"`; `golangci-lint migrate` | `golangci-lint config verify`. In v2 **`gosimple` and `stylecheck` are inside `staticcheck`**; `exportloopref` is gone -> `copyloopvar` |
| Goroutine leaks, missing `ctx`, HTTP without context | context + cancellation; `errgroup.SetLimit` | `go test -race`, `goleak`, `noctx` |
| `ioutil.*`, `rand.Seed`, other deprecated APIs | `os.ReadFile`, default seeding | staticcheck `SA1019` |
| Unclosed `resp.Body`, `defer` in loops, unchecked `rows.Err` | close per iteration | `bodyclose`, gocritic `deferInLoop`, `rowserrcheck`, `sqlclosecheck` |
| Loop `append` without capacity; elementwise append; `Sprintf` for concat | `make([]T,0,n)`; `append(a, b...)`; `+`/`strconv` | `prealloc`, `S1011`, `perfsprint`, `S1039` |
| C-style `for i := 0; i < n; i++` (Go 1.22+), `x := x` copies | `for i := range n` | `intrange`, `copyloopvar`, `modernize` |
| Error strings capitalised; `Id`/`Url` naming; magic `"GET"`/`200` | lowercase errors; `ID`/`URL`; `http.MethodGet`/`StatusOK` | `ST1005`, `ST1003`, `usestdlibvars` |
| Invented modules / wrong `/v2` path | check pkg.go.dev | `go mod tidy && go build ./...`, `govulncheck ./...` |

## Rust (Clippy stable; group in brackets)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `.unwrap()`/`.expect()` in library paths | `?` + `thiserror`/`anyhow` | `unwrap_used`, `expect_used` [restriction, **opt in**]; `scan_diff` rust-unwrap (MEDIUM) |
| `.clone()` to please the borrow checker | borrow / restructure | `redundant_clone` [**nursery, off by default**: `#![warn(clippy::redundant_clone)]`]; `clone_on_copy` [complexity], `unnecessary_to_owned` [perf] |
| `for i in 0..v.len()`; `&Vec<T>`/`&String` params | iterators; `&[T]`/`&str` | `needless_range_loop`, `ptr_arg` [style] |
| `match` to propagate errors | `?` / `let ... else` | `question_mark` [style], `manual_let_else` [pedantic] |
| `collect()` then iterate; `unwrap_or(f())` | iterate directly; `unwrap_or_else` | `needless_collect`, `or_fun_call` [nursery] |
| Lock held across `.await`; blocking in tokio | scope the guard; `spawn_blocking` | `await_holding_lock` [suspicious, default warn] |
| Truncating `as` casts; panicking indexing | `try_from`; `get` | `cast_possible_truncation` [pedantic], `indexing_slicing` [restriction] |
| Gratuitous `unsafe` (C->Rust ports wrap most code in `unsafe`) | safe abstractions | `#![forbid(unsafe_code)]`; `cargo deny check`, `cargo audit` |

## C (clang-tidy, LLVM 24)
| AI mistake | Check |
|---|---|
| `strcpy`/`sprintf`/`gets` | `clang-analyzer-security.insecureAPI.strcpy`, `bugprone-not-null-terminated-result` |
| `sizeof(ptr)`, memset fill/size mixups | `bugprone-sizeof-expression`, `bugprone-suspicious-memset-usage` |
| `char` sign issues; implicit narrowing | `bugprone-signed-char-misuse`, `cert-str34-c`, `bugprone-narrowing-conversions` |
| Overflows, UAF, UB | `-Wall -Wextra -Werror`; `-fsanitize=address,undefined` in tests |
| Heap/recursion on targets that forbid them; MISRA | cppcheck `addons/misra`; `-fstack-usage` |

## C++ (clang-tidy)
| AI pattern -> idiomatic | Check |
|---|---|
| `NULL`/`0` -> `nullptr`; `typedef` -> `using`; missing `override` | `modernize-use-nullptr`, `modernize-use-using`, `modernize-use-override` |
| raw `new`/`delete`/`malloc`; C arrays | `modernize-make-unique`, `cppcoreguidelines-owning-memory`, `cppcoreguidelines-no-malloc` (not `hicpp-no-malloc`), `modernize-avoid-c-arrays` |
| index loops; copies in range-for; pass-by-value; `push_back(T(...))`; no `reserve` | `modernize-loop-convert`, `performance-for-range-copy`, `performance-unnecessary-value-param`, `modernize-use-emplace`, `performance-inefficient-vector-operation` |
| `std::move` of const; use after move | `performance-move-const-arg`, `bugprone-use-after-move` |
| C-style casts; pointer arithmetic | `cppcoreguidelines-pro-type-cstyle-cast`, `cppcoreguidelines-pro-bounds-pointer-arithmetic` |
| printf/iostream chains on C++23; manual algorithms on C++20 | `modernize-use-std-print`, `modernize-use-ranges` |
| unchecked `optional`; `using namespace std` in headers; include hygiene | `bugprone-unchecked-optional-access`, `google-build-using-namespace`, `misc-include-cleaner` |
| global `include_directories` in CMake | `target_*` commands |

Suppressions (`// NOLINT`, `#pragma warning disable`, `#[allow]`, `//nolint`) are flagged by `scan_diff`. Performance: see [../performance.md](../performance.md); embedded/GPU: [domains.md](domains.md).
