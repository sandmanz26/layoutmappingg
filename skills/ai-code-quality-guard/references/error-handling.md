# Error handling: fail loud, never fake

Why: the r/ClaudeAI report "the biggest time sink isn't bugs - it's silent fake success" (API auth failed, agent added try/catch returning sample data, found 3 days later); issues #5273 "default to faking it", #5941 "unauthorized fallbacks and synthetic data". A study of distributed-system outages found 92% of catastrophic failures came from mishandled, explicitly signalled errors, many trivially testable. OWASP 2025 added A10 "Mishandling of Exceptional Conditions".

## Rules
1. Catch only errors you can *handle* (retry, translate, compensate). Otherwise let them propagate.
2. Never: empty catch, `except: pass`, `catch { return [] }`, `.catch(() => null)`, `|| {}` on a failed fetch, `?? defaultUser` hiding a missing record.
3. When you catch, preserve context: wrap with what you were doing + the cause (`raise X(...) from e`, `new Error(msg, { cause })`, `fmt.Errorf("...: %w", err)`).
4. Log once at the boundary that handles it (not at every layer), with structured context, without secrets/PII.
5. UI: show an error state with a retry, never sample data. Degraded responses must be explicitly marked (e.g. `stale: true`, banner).
6. No mock/sample/placeholder data in production code paths. If credentials, an API or a service is missing, stop and report the blocker.
7. Validate config/env at startup and crash with a clear message if required values are missing.
8. Every network/DB call has a timeout. Retry only transient errors on idempotent operations, with exponential backoff + jitter + max attempts.

## Bad -> good

```ts
// BAD: silent fake success
async function getOrders(userId: string) {
  try { return await api.get(`/orders?user=${userId}`); }
  catch { return SAMPLE_ORDERS; }
}
// GOOD: typed failure surfaced to caller; UI renders an error state
async function getOrders(userId: string): Promise<Order[]> {
  const res = await fetch(`/api/orders?user=${encodeURIComponent(userId)}`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`getOrders(${userId}) failed: HTTP ${res.status}`);
  return OrderList.parse(await res.json()); // schema-validate external data
}
```

```python
# BAD
def load_config(path):
    try:
        return json.load(open(path))
    except Exception:
        return {}
# GOOD
def load_config(path: Path) -> Config:
    try:
        raw = path.read_text(encoding="utf-8")
    except FileNotFoundError as e:
        raise ConfigError(f"config file missing: {path}") from e
    try:
        return Config.model_validate_json(raw)
    except ValidationError as e:
        raise ConfigError(f"invalid config in {path}: {e}") from e
```

```go
// BAD
v, _ := strconv.Atoi(s)
// GOOD
v, err := strconv.Atoi(s)
if err != nil { return 0, fmt.Errorf("parse quantity %q: %w", s, err) }
```

```ts
// BAD: retry storm, no timeout, retries non-idempotent POST
for (;;) { try { return await post(url, body) } catch {} }
// GOOD
async function withRetry<T>(fn: () => Promise<T>, attempts = 4): Promise<T> {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      if (i + 1 >= attempts || !isTransient(e)) throw e;
      const delay = Math.min(8000, 250 * 2 ** i) * (0.5 + Math.random()); // backoff + jitter
      await new Promise(r => setTimeout(r, delay));
    }
  }
}
// use only for GET/PUT or POST with an Idempotency-Key header
```

## Checklist
- [ ] Each new external call: timeout, error path, test for the error path.
- [ ] No catch block that returns a "valid-looking" value on failure.
- [ ] Errors carry context and cause; logged once; no secrets in messages.
- [ ] Partial failure leaves data consistent (transaction / compensation / outbox).
- [ ] UI has loading, empty, error states; error state is reachable in a test.
- [ ] Startup validates required env/config.
