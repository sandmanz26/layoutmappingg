# SQL, migrations, data pipelines, Docker, Kubernetes, Terraform, GitHub Actions

## SQL and migrations (sqlfluff 4.6.1, squawk)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Wrong dialect (Postgres `::`/`ILIKE`/`RETURNING` in MySQL; `IFNULL`/`NVL` in Postgres) | dialect SQL; `COALESCE`, `CAST()` | sqlfluff `CV11`, `CV02` with `--dialect`; test on the prod engine, not SQLite |
| `SELECT *` | named columns | sqlfluff `AM04`; `scan_diff` select-star (MEDIUM) |
| `= NULL`; join condition in `WHERE`; bare `JOIN`; subquery in `FROM` | `IS NULL`; `JOIN ... ON`; `INNER`/`LEFT`; CTE | `CV05`, `CV12`, `AM05`, `ST05` |
| Unused join/alias, unqualified columns, `DISTINCT` + `GROUP BY` | clean up | `ST11`, `RF02`, `AL05`, `AM01`, `ST08` |
| N+1 queries / excessive I/O | eager load / batch | query-count assertions (`assertNumQueries`, Bullet, Hibernate stats) |
| Index without `CONCURRENTLY`; `NOT NULL` add on a big table; int PK; `timestamp` without tz; constraint without `NOT VALID`; no lock timeout | expand -> migrate -> contract | squawk `require-concurrent-index-creation`, `adding-not-nullable-field`, `prefer-bigint-over-int`, `prefer-timestamptz`, `constraint-missing-not-valid`, `require-timeout-settings`; `strong_migrations`; `django-migration-linter` (`lintmigrations`); Atlas `migrate lint` (UNVERIFIED) |
| Editing an already-applied migration | add a new migration | Flyway `validate` / Liquibase checksums / `atlas.sum` |
| Read-modify-write races | atomic `UPDATE ... WHERE`, `SELECT ... FOR UPDATE` | concurrency test on the real engine (Testcontainers) |
| Non-idempotent loads, naive timestamps | upsert/MERGE keyed by partition, UTC | dbt `unique`/`not_null`; rerun gives the same row count |

## Docker (hadolint)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| `FROM x:latest` / no tag | pinned version (ideally digest) | hadolint `DL3007`; `scan_diff` docker-latest |
| Runs as root | `USER app` | hadolint `DL3002` ("Last user should not be root"); Trivy/Checkov |
| Secrets in `ARG`/`ENV`; `COPY . .` leaking `.env`/`.git` | BuildKit `--mount=type=secret`; `.dockerignore` | `docker build --check`; Trivy secret scan |
| Shell-form `CMD` (signals lost); amd64-only | exec form; `buildx --platform` | hadolint `DL3025` |

## Kubernetes
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| No requests/limits/probes; `:latest`; root/privileged; no `securityContext` | `runAsNonRoot`, `readOnlyRootFilesystem`, `allowPrivilegeEscalation: false` | kube-linter, kubeconform, Checkov/Trivy; `scan_diff` k8s-privileged |
| Removed API versions | current `apiVersion` for the cluster | `pluto`, kubeconform `-kubernetes-version` |

## Terraform / IaC
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Public buckets, `0.0.0.0/0` on 22/3389, wildcard IAM, unencrypted volumes | least privilege, encryption | Checkov / Trivy (tfsec merged into Trivy), tflint |
| Old provider syntax, unpinned providers/modules | pins; commit `.terraform.lock.hcl` | `terraform validate`, tflint |
| `#checkov:skip` / `tfsec:ignore` to pass | fix the resource | `scan_diff` lint-suppress |
| `terraform apply` without a reviewed plan | plan artefact + human approval | CI; `block_destructive` blocks `-auto-approve` |

## GitHub Actions / CI YAML (zizmor, actionlint)
| AI mistake | Do instead | Cheapest check |
|---|---|---|
| Third-party actions pinned by tag (tags can move: tj-actions, CVE-2025-30066) | `uses: owner/repo@<40-char SHA> # vX.Y.Z` + Dependabot/Renovate | `scan_diff` unpinned-action; zizmor `unpinned-uses`; `pinact run` |
| No/over-broad `permissions` | `permissions: contents: read`, widen per job | zizmor `excessive-permissions` |
| `${{ github.event.* }}` inside `run:` | pass via `env:`, quote `"$VAR"` | zizmor `template-injection`; actionlint |
| `pull_request_target` checking out PR code with secrets | `pull_request`, or no checkout of PR head | zizmor `dangerous-triggers` |
| `checkout` keeps credentials; ad-hoc installs in jobs | `persist-credentials: false`; locked installs | zizmor `artipacked`, `adhoc-packages` |

Data engineering and ML pipeline pitfalls: [domains.md](domains.md).
