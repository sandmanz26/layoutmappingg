# Production readiness

Why: most outages come from *changes* (deploys and config pushes) and from error-handling code that was never exercised; a typical major incident combines a latent bug in an edge/error path, a data/config trigger, instant global propagation, and a slow or broken recovery path. DORA 2024/2025: AI adoption is associated with lower delivery stability unless small batches, tests and rollback are strong. Review quality falls sharply above a few hundred changed lines.

## Definition of done (per PR)
- [ ] Requirements checklist matches the diff; nothing extra.
- [ ] Tests, typecheck, lint, build pass - output attached.
- [ ] Behaviour exercised for real (curl / e2e / screenshot), including one failure case.
- [ ] Diff < ~400 changed lines (excluding lockfiles/generated); otherwise split.
- [ ] Risky change behind a feature flag or staged rollout; rollback documented.
- [ ] Logs/metrics/alerts for new critical paths.
- [ ] Docs/config/env examples updated if behaviour or config changed.

## Data & migrations (expand -> migrate -> contract)
1. Expand: add new nullable column/table/index (concurrently where supported); deploy code that writes both.
2. Migrate: backfill in batches with progress and resumability; verify counts.
3. Contract: switch reads; only after all old code is gone, drop the old column - in a later deploy.
- Old and new app versions run side by side during rollout: every migration must be compatible with both.
- Never rename/drop in the same deploy as the code change. Avoid long locks on big tables (add indexes concurrently, set `lock_timeout`).
- Have a tested rollback (down migration or forward fix) and a backup you have actually restored.
- Destructive data operations: dry run first, scope with WHERE, count before/after, require human approval.

```sql
-- BAD: breaks every running old instance immediately
ALTER TABLE users RENAME COLUMN name TO full_name;
-- GOOD (deploy 1)
ALTER TABLE users ADD COLUMN full_name text;
-- app writes both, backfill in batches, then reads full_name (deploy 2); drop name later (deploy 3)
```

## API & contract compatibility
- Additive changes only for public/consumed APIs; version or deprecate otherwise.
- Validate all data crossing service boundaries (internal services and config are inputs too - several global outages were caused by malformed internal config/feature files).
- Webhooks/queues are at-least-once and unordered: idempotent consumers with dedup by event ID.

## Resilience
- Timeouts on every remote call (connect + total), smaller than the caller's timeout.
- Retries: transient only, backoff + jitter, capped, with a retry budget - avoid retry amplification and metastable overload.
- Bounded everything: queues, caches, connection pools, batch sizes, uploads, request bodies, result sets.
- Graceful degradation that is *visible* (flag/banner/metric), plus a kill switch for new features.
- Avoid shared fate: a failing optional dependency must not take down the core path.

## Config & delivery
- Config is code: reviewed, validated at load, rolled out progressively, not pushed globally at once.
- Canary/staged rollout with automatic rollback on error-rate/latency SLOs.
- Dev/debug endpoints, test data, verbose logging and coverage hooks never ship to prod (build tags / env guards). One reported AI-built app shipped a dev-only endpoint into the production binary and it took the site down.
- Separate prod and dev credentials/databases; agents never get prod write access.

## Observability
- Structured logs with request/trace IDs; errors include context, no secrets/PII.
- Metrics for rate, errors, latency of new endpoints/jobs; alerts tied to user impact.
- Health checks that check dependencies meaningfully (not just "200 OK").
- Time bombs: certificate expiry, token expiry, disk growth, ID/counter overflow - monitored.

## Performance
- No N+1 queries; indexes for new query patterns; pagination.
- Avoid excessive I/O in loops (CodeRabbit measured ~8x more excessive-I/O issues in AI PRs).
- Measure before optimizing; add a benchmark or load test for hot paths you changed.
