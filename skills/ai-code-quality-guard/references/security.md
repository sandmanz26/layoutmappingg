# Security

Why: independent studies find roughly 40-50% of AI-generated code for security-relevant tasks is insecure (Veracode 2025: 45% of tasks; 2026 pass rate still ~56%); bigger models are not more secure. CodeRabbit measured 1.57x more security issues in AI-co-authored PRs (XSS 2.74x). The real 2025-26 AI-app breaches were mostly *missing authorization* (Supabase RLS off - Lovable CVE-2025-48757, Moltbook ~4.75M records; Firebase rules open) and *secrets in code/bundles*. CWE Top 25 2025: Missing Authorization +5 to #4, IDOR +6.

## Authorization (highest yield - scanners miss it)
- Every read/write of an object checks that *this* user may access *this* object (ownership/tenant/role), on the server.
- IDs from the client (path, body, query) are untrusted keys; scope queries by the authenticated principal.
- Mass assignment: whitelist writable fields; never `update(req.body)`.
- Client-side checks are UX only. Hidden buttons are not access control.

```ts
// BAD (IDOR): any logged-in user can read any invoice
app.get('/invoices/:id', auth, async (req, res) => res.json(await db.invoice.findUnique({ where: { id: req.params.id } })));
// GOOD
app.get('/invoices/:id', auth, async (req, res) => {
  const inv = await db.invoice.findFirst({ where: { id: req.params.id, orgId: req.user.orgId } });
  if (!inv) return res.status(404).end(); // don't leak existence
  res.json(inv);
});
```

```sql
-- BAD: table queried from the browser with the anon key, RLS never enabled
create table profiles (id uuid primary key, email text);
-- GOOD
alter table profiles enable row level security;
create policy "own row read" on profiles for select using (auth.uid() = id);
create policy "own row write" on profiles for update using (auth.uid() = id) with check (auth.uid() = id);
-- never ship service_role keys to the client
```
```
// BAD Firebase rules generated "to make it work"
match /{document=**} { allow read, write: if true; }
// GOOD
match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
```

## Injection and output handling
- SQL: parameterized queries / ORM bindings only. Never string-concatenate user input.
- Shell: avoid; if needed, pass argv arrays (`subprocess.run([...], shell=False)`, `execFile`).
- HTML: rely on framework escaping; no `innerHTML`/`dangerouslySetInnerHTML`/`v-html` with untrusted data (sanitize with DOMPurify if unavoidable); add a CSP.
- Paths: resolve and verify the result stays under the allowed root (path traversal).
- Outbound fetch of user-supplied URLs: allowlist hosts, block private IP ranges (SSRF).
- Deserialization: no `pickle`/`yaml.load`/`eval` on untrusted data; use safe loaders + schema validation.
- Logs: strip newlines/control chars from user input (log injection), never log tokens/passwords.
- LLM features: model output is untrusted input; don't give one agent private data + untrusted content + an exfiltration channel at once; no secrets or authz logic in prompts.

```python
# BAD
cur.execute(f"SELECT * FROM users WHERE email = '{email}'")
# GOOD
cur.execute("SELECT * FROM users WHERE email = %s", (email,))
```

## Authentication & sessions
- Use the framework's auth; never roll your own crypto or password hashing (use argon2/bcrypt/scrypt).
- Tokens: short-lived, httpOnly+Secure+SameSite cookies preferred over localStorage (XSS-readable).
- CSRF protection for cookie-authenticated state changes. Rate-limit login, reset, OTP endpoints.
- No default credentials; no debug/admin endpoints enabled in production.

## Secrets
- From env/secret manager only; validated at startup. `.env` in `.gitignore`; commit `.env.example` with placeholders.
- Nothing secret in `VITE_*`, `NEXT_PUBLIC_*`, `REACT_APP_*` or any client bundle. LLM/API keys go behind a server proxy with per-user rate limits.
- A key that was ever committed or pushed is compromised: rotate it, then clean history.
- Run secret scanning pre-commit and in CI (gitleaks, GitHub push protection).

## Supply chain (slopsquatting)
- ~5.2% (commercial) to ~21.7% (open-source models) of LLM-suggested packages don't exist; 43% of hallucinated names recur, so attackers pre-register them.
- Before adding a dependency: does the stdlib or an existing dep already do this? Check the exact name on the registry (npmjs.com / pypi.org / crates.io / pkg.go.dev), publisher, age, downloads, repo link, recent releases.
- Commit lockfiles; CI installs with `npm ci` / `pip install --require-hashes` / `--frozen-lockfile`. Consider `ignore-scripts` for npm and a release-age cooldown.
- Pin versions; enable Dependabot/Renovate + audit.

## Checklist for a diff
- [ ] New endpoint/query: authn + object-level authz + input validation + rate limit if abusable.
- [ ] No user input reaches SQL/shell/HTML/paths/URLs without parameterization/escaping/validation.
- [ ] No secrets in diff, logs, client code, tests or URLs.
- [ ] New deps verified real, needed, pinned.
- [ ] Errors don't leak stack traces/internal details to clients.
- [ ] Security-relevant config (CORS, CSP, cookie flags, RLS/rules) reviewed, not loosened "to make it work".
