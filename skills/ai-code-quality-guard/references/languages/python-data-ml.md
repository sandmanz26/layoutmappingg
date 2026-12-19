# Python (Django, FastAPI, pandas, notebooks, ML)

## Frequent AI mistakes
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Pydantic v1 API in v2 (`orm_mode`, `.dict()`, `@validator`) | `ConfigDict(from_attributes=True)`, `.model_dump()`, `@field_validator` | pytest `filterwarnings = error` |
| SQLAlchemy 1.x `session.query(...).get()` | `session.get(Model, id)`, `select()` | warnings as errors; mypy |
| Blocking calls in `async def` (`requests`, `time.sleep`, file I/O) | `httpx.AsyncClient`, `await asyncio.sleep`, or a sync route | Ruff `ASYNC210`, `ASYNC230`, `ASYNC251` |
| Mutable defaults, bare/blind `except`, naive `datetime.utcnow()` | `None` sentinel, specific exceptions, `datetime.now(UTC)` | Ruff `B006`, `E722`, `BLE001`, `DTZ003`, `DTZ005` |
| pandas chained assignment, `df.append` | `.loc[...] =`, `pd.concat`, Copy-on-Write | pandas warnings as errors (**Ruff `PD` has no rule for these**; `PD002` only covers `inplace=True`) |
| f-string SQL, `shell=True` with input, `requests` without timeout | parameters, argv lists, `timeout=` | Ruff `S608`, `S602`, `S113`; `scan_diff` requests-no-timeout |
| `pip install` into system Python in a uv/poetry repo | `uv add` / `poetry add`; `uv run` | CI `uv sync --locked` / `poetry check --lock` |
| Notebooks: out-of-order state, absolute local paths, no seeds | restart-and-run-all; relative paths; seeds | `nbmake`/`papermill` in CI; nbQA + ruff |
| `verify=False` to get past a corporate proxy | `REQUESTS_CA_BUNDLE`/`SSL_CERT_FILE` | `scan_diff` insecure-tls |
| numpy/pandas imported for a one-liner | stdlib (`statistics`, `collections`, `itertools`) | manifest diff |

## Idiom table (Ruff 0.17.8 IDs)
| AI pattern -> idiomatic | Rule |
|---|---|
| list built with `append` in a loop -> comprehension | `PERF401`, `C416` (micro: only in hot paths) |
| `k in d.keys()` -> `k in d` | `SIM118` |
| loop reimplementing `any`/`all`; list inside `any(...)` | `SIM110`, `C419` |
| `open()` without `with`; manual read boilerplate | `SIM115`, `FURB101`, `PTH123` |
| `typing.List`/`Optional[X]` on 3.9+/3.10+ | `UP006`, `UP045`, `UP035` |
| `x == a or x == b` | `PLR1714` |
| `try/except` in a hot loop | `PERF203` |
| `zip()` without `strict=`; loop var captured in closure | `B905`, `B023` |
| `raise` in `except` without `from` | `B904` |
| f-strings in logging | `G004` |
| fire-and-forget `create_task` | `RUF006` |
| type-checking-only imports | `TC001`-`TC003` (**renamed from `TCH*`**) |

Strict typing: mypy `--strict`, `--warn-unreachable`, `--extra-checks`; pyright `typeCheckingMode: "strict"`, `reportUnnecessaryTypeIgnoreComment`. (`--no-implicit-optional` is gone from the mypy CLI page; implicit Optional is likely rejected by default - UNVERIFIED reason.)

## Data / ML specifics
Fit/scale/feature-select/SMOTE **after** the split (inside an sklearn `Pipeline` + CV); `GroupKFold`/`TimeSeriesSplit` for grouped or temporal data; no tuning on the test set; seeds + lockfile; PR-AUC/F1 on imbalanced data. Details: [domains.md](domains.md).

## Performance
`iterrows`/`.apply` -> vectorize; set/dict for membership; `chunksize`/pyarrow for big CSVs; `requests.Session` + timeout; ORM N+1 -> `select_related`/`prefetch_related`/`selectinload`; profile with `py-spy`/`scalene`. See [../performance.md](../performance.md).
