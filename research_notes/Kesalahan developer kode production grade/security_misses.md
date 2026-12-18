# Security Misses That Keep Code From Being Production-Grade (incl. AI-generated code) — research notes, Dec 2026

> Research process: Pass 1 covered the standards lists and vendor stats. Roast #1 found the notes were list-heavy, leaned on vendor data, and had no business-logic or incident evidence. Pass 2 added incident tables, Apiiro's business-logic data, academic user studies, and frontend guidance. Roast #2 found that the supply-chain incidents were not tied to concrete fixes and the LLM section was thin. Pass 3 added Shai-Hulud/s1ngularity, the lethal trifecta, and EchoLeak. The full roast log is in the last section.
>
> Source-type legend: **[STD]** standards body (OWASP/MITRE); **[ACAD]** peer-reviewed or academic; **[VENDOR]** vendor research (has an incentive to sell a tool, so treat the numbers as directional); **[INCIDENT]** a real-world case; **[TRAINING]** from model knowledge, not re-fetched in this session; verify before quoting.

---

## 1. What do the current reference lists say (OWASP Top 10 2021/2025, API Top 10 2023, LLM Top 10 2025, CWE Top 25 2025), and which items come from developer code vs. configuration?

### Takeaway
Across every list, access control (authorization) is the #1 or near-#1 weakness. Missing Authorization (CWE-862) jumped +5 to #4 in the 2025 CWE Top 25, and IDOR (CWE-639) rose +6. OWASP 2025 added Supply Chain Failures (A03) and Mishandling of Exceptional Conditions (A10), and moved Security Misconfiguration up to #2. These are the areas where both humans and AI "write working code" that is still insecure.

### Cited Findings
**OWASP Top 10:2025 [STD]**. Announced in November 2025 at OWASP Global AppSec. Sources disagree on when it was finalized: The Register (Nov 2025) says the list was final with the write-up in preview, and Parasoft says the final release was January 2026.
- A01 Broken Access Control: still #1, found in ~3.73% of tested apps, 40 CWEs. **SSRF (A10:2021) is now merged into A01.** — [OWASP Top 10:2025 Introduction](https://top10.owasp.org/2025/0x00_2025-Introduction)
- A02 Security Misconfiguration: up from #5 to #2 (3.00% of apps, 16 CWEs), "as more application behavior depends on configuration." — [OWASP](https://top10.owasp.org/2025/0x00_2025-Introduction)
- A03 Software Supply Chain Failures: expanded from A06:2021 "Vulnerable and Outdated Components" to cover dependencies, build systems, and distribution. It was "overwhelmingly voted a top concern in the community survey" but has limited data presence because it is hard to test. — [OWASP](https://top10.owasp.org/2025/0x00_2025-Introduction)
- A04 Cryptographic Failures (down from #2), A05 Injection (down from #3; XSS is frequent and low-impact, SQLi is rarer and high-impact; 38 CWEs), A06 Insecure Design (down from #4), A07 Authentication Failures (renamed), A08 Software or Data Integrity Failures, A09 Security Logging & **Alerting** Failures (renamed; survey-promoted), **A10 Mishandling of Exceptional Conditions (NEW; 24 CWEs; improper error handling, logical errors, failing open)**. — [OWASP](https://top10.owasp.org/2025/0x00_2025-Introduction)
- Eight categories came from data and two (A03, A09) from the community survey. The data covered 175k+ CVEs mapped to 643 CWEs. — [OWASP](https://top10.owasp.org/2025/0x00_2025-Introduction); [Qualys blog, Jun 2026](https://blog.qualys.com/qualys-insights/2026/06/15/what-changed-in-owasp-top-10-2025-and-recommendations-for-each-category); [The Register, 11 Nov 2025](https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/)
- OWASP itself says the Top 10 should not be used as a compliance standard or checklist. — [summary via search of OWASP/secondary](https://www.securityweek.com/two-new-web-application-risk-categories-added-to-owasp-top-10/)
- OWASP Top 10:2021 for comparison [TRAINING]: A01 Broken Access Control, A02 Cryptographic Failures, A03 Injection, A04 Insecure Design, A05 Security Misconfiguration, A06 Vulnerable & Outdated Components, A07 Identification & Authentication Failures, A08 Software & Data Integrity Failures, A09 Security Logging & Monitoring Failures, A10 SSRF. — [OWASP Top 10 2021](https://owasp.org/Top10/)

**CWE Top 25 (2025) [STD]**. Released December 2025 and based on 39,080 CVEs published Jun 2024 to Jun 2025. It is the first edition that does not normalize mappings to View-1003. — [MITRE 2025 Top 25 list](https://cwe.mitre.org/top25/archive/2025/2025_top25_list.html); [key insights](https://cwe.mitre.org/top25/archive/2025/2025_key_insights.html)

| Rank | CWE | Name | Δ vs 2024 |
|---|---|---|---|
| 1 | 79 | XSS | 0 |
| 2 | 89 | SQL Injection | +1 |
| 3 | 352 | CSRF | +1 |
| 4 | **862** | **Missing Authorization** | **+5** |
| 5 | 787 | Out-of-bounds Write | −3 |
| 6 | 22 | Path Traversal | −1 |
| 7 | 416 | Use After Free | +1 |
| 8 | 125 | Out-of-bounds Read | −2 |
| 9 | 78 | OS Command Injection | −2 |
| 10 | 94 | Code Injection | +1 |
| 11 | 120 | Classic Buffer Overflow | new |
| 12 | 434 | Unrestricted File Upload | −2 |
| 13 | 476 | NULL Pointer Dereference | +8 |
| 14 | 121 | Stack-based Buffer Overflow | new |
| 15 | 502 | Deserialization of Untrusted Data | +1 |
| 16 | 122 | Heap-based Buffer Overflow | new |
| 17 | 863 | Incorrect Authorization | +1 |
| 18 | 20 | Improper Input Validation | −6 |
| 19 | 284 | Improper Access Control | new |
| 20 | 200 | Exposure of Sensitive Info | −3 |
| 21 | 306 | Missing Authentication for Critical Function | +4 |
| 22 | 918 | SSRF | −3 |
| 23 | 77 | Command Injection | −10 |
| 24 | **639** | **Authorization Bypass Through User-Controlled Key (IDOR)** | **+6** |
| 25 | 770 | Allocation of Resources Without Limits/Throttling | +1 |
— [MITRE CWE 2025 Top 25](https://cwe.mitre.org/top25/archive/2025/2025_top25_list.html)
- On the 2025 KEV-based list (actually exploited weaknesses), OS Command Injection CWE-78 ranks #1. — [MITRE (search summary of KEV insights)](https://cwe.mitre.org/top25/archive/2025/2025_kev_insights.html)

**OWASP API Security Top 10 (2023) [TRAINING — not re-fetched]**: API1 Broken Object Level Authorization (BOLA = IDOR), API2 Broken Authentication, API3 Broken Object Property Level Authorization (mass assignment and excessive data exposure), API4 Unrestricted Resource Consumption, API5 Broken Function Level Authorization, API6 Unrestricted Access to Sensitive Business Flows, API7 SSRF, API8 Security Misconfiguration, API9 Improper Inventory Management, API10 Unsafe Consumption of APIs. Three of the ten are authorization items. — [OWASP API Security Top 10 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/)

**OWASP Top 10 for LLM Applications 2025 [STD, partially verified]**: LLM01 Prompt Injection (still #1); LLM02 Sensitive Information Disclosure; LLM03 Supply Chain; LLM04 Data and Model Poisoning; **LLM05 Improper Output Handling** (down from #2; trusting model output leads to XSS/CSRF/SSRF/RCE); LLM06 Excessive Agency; **LLM07 System Prompt Leakage (new; don't put credentials in system prompts)**; LLM08 Vector and Embedding Weaknesses (new); LLM09 Misinformation; LLM10 Unbounded Consumption. LLM01, LLM05, and LLM07 were confirmed via search; the other names are [TRAINING]. — [HackerOne summary](https://www.hackerone.com/ai/owasp-top-10-llms-2025); [Barracuda, Nov 2024](https://blog.barracuda.com/2024/11/20/owasp-top-10-risks-large-language-models-2025-updates); [OWASP GenAI project](https://genai.owasp.org/llm-top-10/)

### Inferences
- **Mostly introduced by developer code**: Broken Access Control / Missing Authorization / IDOR (CWE-862/863/639, API1/API3/API5), Injection (XSS, SQLi, command, path traversal), insecure deserialization, Mishandling of Exceptional Conditions (fail-open `catch {}`), CSRF, unrestricted upload, missing rate limits (CWE-770), and LLM05 improper output handling.
- **Mostly introduced by configuration or platform choices**: Security Misconfiguration (A02: default creds, open DB, Supabase RLS off, Firebase rules `allow read: if true`, CORS `*`, missing headers/CSP), Supply Chain (A03: unpinned deps, no lockfile, postinstall scripts), Logging/Alerting (A09).
- **Grey zone**: Crypto failures (a dev picks MD5 or writes their own JWT verification) and auth failures (config of an auth library vs. custom code). In vibe-coding the boundary blurs further: the AI writes the config (SQL migrations without `ENABLE ROW LEVEL SECURITY`, Firebase rules), so "config" is now "generated code."
- The CWE ranking rise of 862/639/306 lines up with the incident table in §4: almost every vibe-coding breach is "no authorization layer," not an exotic exploit.

### Gaps
- I did not fetch the official OWASP API 2023 or LLM 2025 pages in this session; the item names marked [TRAINING] should be checked before publishing.
- The exact finalization date of OWASP 2025 is inconsistent across sources (Nov 2025 vs. Jan 2026).

---

## 2. Which vulnerabilities are most frequent in AI-generated code (Veracode, Snyk, academic studies)?

### Takeaway
Independent academic work and vendor reports agree: roughly 40–50% of AI-generated code for security-relevant tasks is insecure. Bigger or newer models do **not** make it more secure. Code becomes more functional, but not more secure. The most common failures are XSS, log injection, SQLi, weak crypto, and above all missing authorization/design flaws, which pattern scanners miss.

### Cited Findings
- **Veracode 2025 GenAI Code Security Report [VENDOR]** (published 30 Jul 2025): it tested 100+ LLMs on 80 tasks in Java, Python, C#, and JS. **45%** of samples introduced OWASP Top-10 vulnerabilities. Java failed 72%, C# 45%, JS 43%, Python 38%. **XSS (CWE-80) failed in 86%** of relevant samples. Security performance was "flat regardless of model size, release date, or training sophistication," while functional correctness improved. — [Veracode blog](https://www.veracode.com/blog/genai-code-security-report/)
- From the same report: **log injection (CWE-117) failed in 88%** (87.97%), and XSS in 86.47%. — [Help Net Security, 7 Aug 2025](https://www.helpnetsecurity.com/2025/08/07/create-ai-code-security-risks/); [BusinessWire press release](https://www.businesswire.com/news/home/20250730694951/en)
- **BaxBench (ETH Zurich et al., ICML 2025) [ACAD]**: 392 backend-generation tasks with real exploits run against the result. The best model (OpenAI o1) reached only ~60–62% functional correctness, and **about half of the *correct* programs could be exploited**. Models produced incorrect or insecure solutions >60% of the time. — [arXiv 2502.11844](https://arxiv.org/abs/2502.11844); [ICML poster](https://icml.cc/virtual/2025/poster/44337)
  - A third-party leaderboard reports that the best model (GPT-5) reached only 53.8% "correct & secure." This is unverified against the official site. — [alphaxiv](https://www.alphaxiv.org/benchmarks/eth-zurich/baxbench)
- **Perry et al., Stanford, CCS 2023 [ACAD]** (user study, Codex): participants with an AI assistant wrote **less secure** code in 4 of 5 tasks (especially string encryption and SQL injection) **and were more confident their code was secure**. Users who distrusted the AI and actively reworded prompts produced fewer vulnerabilities. — [arXiv 2211.03622](https://arxiv.org/abs/2211.03622)
- **Pearce et al., "Asleep at the Keyboard?" (IEEE S&P 2022) [ACAD, TRAINING]**: about 40% of Copilot completions in CWE-targeted scenarios were vulnerable. This was not re-verified in this session. — [arXiv 2108.09293](https://arxiv.org/abs/2108.09293)
- **Apiiro, Sep 2025 [VENDOR]** (Fortune-50 repos): AI-assisted devs shipped 3–4× more code and **10× more security findings**. Syntax errors fell 76% and logic bugs 60%, **but privilege-escalation paths rose 322% and architectural design flaws rose 153%**. — [Apiiro blog "4x Velocity, 10x Vulnerabilities"](https://apiiro.com/blog/4x-velocity-10x-vulnerabilities); [The Register, 5 Sep 2025](https://www.theregister.com/2025/09/05/ai_code_assistants_security_problems/)
- **Secrets**: public repos with Copilot enabled had a 6.4% secret-leak rate, ~40% higher than repos without Copilot (GitGuardian 2025 report on 2024 data). Claude Code–assisted commits leaked at 3.2% vs. a 1.5% baseline (2026 report on 2025 data). — [GitGuardian 2025 report](https://www.gitguardian.com/state-of-secrets-sprawl-report-2025); [SC World](https://www.scworld.com/news/ai-coding-assistants-twice-as-likely-to-leak-secrets-as-overall-leaks-rise-34) [VENDOR]

### Inferences
- **Priority by evidence weight** (what AI gets wrong most often, highest first):
  1. **Missing/incorrect authorization (IDOR, BOLA, privilege escalation)**. Strongest signal: Apiiro +322%, CWE-862 +5, and nearly every incident in §4. Scanners can't see it because it requires knowing *who should own what*.
  2. **Output encoding / XSS** (86% fail; CWE #1).
  3. **Log injection** (88% fail). Developers rarely think about it; logs with raw user input enable log forging and downstream injection into SIEM/log viewers.
  4. **SQL/command injection**: rarer in modern ORMs, but still appears when the AI builds raw strings (Perry: SQLi).
  5. **Weak crypto** (Perry: string encryption; MD5/SHA1 for passwords, ECB mode, `Math.random()` tokens, hardcoded IV).
  6. **Hardcoded secrets** (2× baseline leak rate).
  7. Path traversal, SSRF, insecure deserialization, unrestricted upload. These are on the CWE list, but this session found no per-CWE AI-specific rates beyond Veracode's.
- "The model is getting smarter, so the code will be safer" is not supported by the data (Veracode flat; BaxBench ~50% exploitable even among correct solutions).
- Human factor: overconfidence (Perry) means AI code gets **less** review, not more.

### Gaps
- I did not find Snyk's AI code security survey/report figures this session. Snyk's well-known Dec 2023 survey ("AI Code Security Report") reported that developers believe AI code is more secure. Not verified; do not cite numbers.
- The full Veracode CWE breakdown (SQLi pass rate, crypto pass rate) was not on the blog page; it is in the gated PDF. Commonly cited secondary figures (SQLi relatively well handled, ~80% pass) are not verified here.
- No large-scale peer-reviewed study measures IDOR frequency specifically in AI code; Apiiro's "privilege escalation paths" is the closest proxy and it is vendor data.

### Concrete vulnerable pattern → fix (most common AI misses)
```js
// ❌ IDOR / BOLA – typical AI-generated Express route: authenticated, but not authorized
app.get('/api/invoices/:id', requireAuth, async (req, res) => {
  const invoice = await db.invoice.findUnique({ where: { id: req.params.id } });
  res.json(invoice);            // any logged-in user can read any invoice by changing the id
});
// ✅ scope every query by the owner/tenant from the *server-side session*, never from the request body
app.get('/api/invoices/:id', requireAuth, async (req, res) => {
  const invoice = await db.invoice.findFirst({
    where: { id: req.params.id, orgId: req.user.orgId } });
  if (!invoice) return res.sendStatus(404);   // 404, don't leak existence
  res.json(pick(invoice, ['id','amount','status'])); // also avoid excessive data exposure (API3)
});
```
```js
// ❌ Mass assignment (API3) – AI loves spreading req.body
await db.user.update({ where: { id: req.user.id }, data: req.body }); // attacker sends {"role":"admin"}
// ✅ allow-list + schema validation (zod/joi/pydantic)
const Input = z.object({ name: z.string().max(100), avatarUrl: z.string().url().optional() }).strict();
await db.user.update({ where: { id: req.user.id }, data: Input.parse(req.body) });
```
```python
# ❌ Log injection (CWE-117) – 88% failure in Veracode
log.info(f"Login failed for user {username}")      # username = "bob\nINFO Login succeeded for admin"
# ✅ structured logging; encode CR/LF
log.info("login_failed", extra={"user": username.replace("\n","\\n").replace("\r","\\r")})
```
```python
# ❌ SQLi   cursor.execute(f"SELECT * FROM users WHERE email = '{email}'")
# ✅        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
# ❌ crypto hashlib.md5(password.encode()).hexdigest() ; token = str(random.random())
# ✅        argon2/bcrypt (passlib/argon2-cffi) ; secrets.token_urlsafe(32)
```
```java
// ❌ Fail-open (A10:2025 Mishandling of Exceptional Conditions)
boolean allowed; try { allowed = authz.check(user, doc); } catch (Exception e) { allowed = true; }
// ✅ fail closed, and log+alert
try { allowed = authz.check(user, doc); } catch (Exception e) { log.error("authz error", e); allowed = false; }
```

---

## 3. Why is broken access control / IDOR the most common miss, and how does it slip through review?

### Takeaway
Authorization is business logic: it depends on "who owns what," which exists only in the product's domain model, not in the code's syntax. AI models and SAST tools both optimize for "does it work / does it match a known bad pattern," so an endpoint that works for the happy path but has no ownership check passes tests, linting, and casual review.

### Cited Findings
- Broken Access Control is #1 in OWASP 2021 and 2025, found in ~3.73% of tested apps across 40 CWEs. — [OWASP 2025](https://top10.owasp.org/2025/0x00_2025-Introduction)
- Missing Authorization CWE-862 rose +5 to #4 and IDOR CWE-639 rose +6 to #24 in the 2025 CWE Top 25. Missing Authentication for Critical Function CWE-306 rose +4. — [MITRE](https://cwe.mitre.org/top25/archive/2025/2025_top25_list.html); Japanese coverage headlined "Missing authorization jumps to #4." — [@IT, Jan 2026](https://atmarkit.itmedia.co.jp/ait/spv/2601/08/news021.html)
- AI-assisted code produced 322% more privilege-escalation paths while syntax/logic bugs fell. — [Apiiro](https://apiiro.com/blog/4x-velocity-10x-vulnerabilities) [VENDOR]
- Real IDOR breaches: **McHire (McDonald's/Paradox.ai), Jun 2025**: default credentials "123456" plus an IDOR on applicant IDs, potentially exposing 64M job applicants (Ian Carroll & Sam Curry). **Bondu AI toy, Jan 2026**: the console accepted any Google account, plus IDOR, exposing 50k+ children's chat transcripts. — [Barrack.ai incident compilation](https://blog.barrack.ai/every-ai-app-data-breach-2025-2026/) (aggregator citing Krebs on Security and WIRED)
- Base44 (Wix), Jul 2025: authentication bypass via undocumented API endpoints, affecting 170+ private enterprise apps (Wiz Research). — [Barrack.ai compilation](https://blog.barrack.ai/every-ai-app-data-breach-2025-2026/)

### Inferences
- **Why it slips through**:
  1. Tests are written by the same author or AI with a single user, so cross-tenant access is never exercised. Unit tests prove "user A can read A's invoice," never "user B *cannot*."
  2. Diff review shows only the new route; the missing line (`where orgId = ...`) is invisible. Reviewers catch what's wrong, not what's absent.
  3. SAST has no ownership model, so it can't flag it (this is consistent with Veracode's high detection on XSS/log injection, which are pattern-based).
  4. Frameworks give you authentication middleware by default (`requireAuth`) but not object-level authorization, so "logged in = allowed" becomes the default mental model.
  5. AI frequently trusts IDs/roles from the client (`req.body.userId`, `req.body.role`, a hidden form field, JWT claims without verifying the signature).
  6. In BaaS stacks (Supabase/Firebase), authorization **must** live in RLS/security rules. AI-generated frontends call the DB directly with the public anon key, so no backend exists to put a check in (see §4).
- **Fixes that work in practice**: deny-by-default policy layer (centralized `can(user, action, resource)`, e.g., CASL, Oso, Cerbos, OPA); repository functions that *require* tenant/owner params; automated "two-user" negative tests in CI for every endpoint (user B gets 403/404 for user A's resources); RLS enabled on every table with CI checks; use UUIDs (defense-in-depth only, not a fix).

### Gaps
- No independent (non-vendor) quantitative study isolating IDOR rate in AI-generated code was found; BaxBench measures exploitable backends overall, not per CWE in this session's summary.

---

## 4. Supply chain, secrets and real vibe-coding incidents (2025–2026)

### Takeaway
The dominant real-world failure in AI/vibe-coded apps in 2025–26 was not a clever exploit. It was **a database reachable from the internet with no authorization layer** (Supabase RLS off, Firebase rules open) plus **secrets shipped in client bundles or commits**. On the dependency side, AI adds a new risk: hallucinated package names (slopsquatting). Meanwhile, npm worms (s1ngularity → Shai-Hulud) showed that a single `npm install` with postinstall scripts can steal every token on a dev machine or CI runner.

### Cited Findings
**Secrets sprawl [VENDOR – GitGuardian, but based on scans of public GitHub]**
- 2025 report (2024 data): 23.77M new hardcoded secrets added to public GitHub in 2024. Copilot-enabled repos had a 6.4% leak rate, ~40% higher than repos without Copilot. — [GitGuardian State of Secrets Sprawl 2025](https://www.gitguardian.com/state-of-secrets-sprawl-report-2025); [blog](https://blog.gitguardian.com/the-state-of-secrets-sprawl-2025/)
- 2026 report (2025 data): ~28.65M new secrets (+34% YoY, the largest jump recorded). **AI-service secrets (OpenAI/Anthropic/etc. keys) totaled 1,275,105, up 81% YoY**. Claude Code–assisted commits had a 3.2% leak rate vs. a 1.5% baseline (~2×). — [TechRadar](https://www.techradar.com/pro/security/over-29-million-secrets-were-leaked-on-github-in-2025-and-ai-really-isnt-helping); [Help Net Security, 14 Apr 2026](https://www.helpnetsecurity.com/2026/04/14/gitguardian-ai-agents-credentials-leak/); [SC World](https://www.scworld.com/news/ai-coding-assistants-twice-as-likely-to-leak-secrets-as-overall-leaks-rise-34)
- Cybernews Android audit (Jan 2026, 38,630 apps): 72% of apps contained hardcoded secrets (197,092 secrets); 285 open Firebase instances. — [Barrack.ai compilation](https://blog.barrack.ai/every-ai-app-data-breach-2025-2026/)

**Slopsquatting / package hallucination [ACAD]**
- Spracklen et al., USENIX Security 2025, "We Have a Package for You!": 16 code models, Python and JS. **19.7% of recommended packages did not exist.** Open-source models averaged 21.7% vs. 5.2% for commercial models. **43% of hallucinated names reappeared in all 10 reruns** (predictable, so attackers can pre-register them). Only 13.4% were within edit distance 2 of a real package, so typo-detection tools don't catch them. Sample-size figures conflict across secondary sources (576k vs. 2.23M samples). — [USENIX](https://www.usenix.org/conference/usenixsecurity25/presentation/spracklen); [CSA research note](https://labs.cloudsecurityalliance.org/research/csa-research-note-slopsquatting-ai-supply-chain-20260419/); [Socket](https://socket.dev/blog/slopsquatting-how-ai-hallucinations-are-fueling-a-new-class-of-supply-chain-attacks)
- The term "slopsquatting" was coined by Seth Larson (PSF) in April 2025. — [Socket glossary](https://socket.dev/glossary/slopsquatting.md)

**npm worm incidents [INCIDENT]**
- **s1ngularity / Nx (26–27 Aug 2025)**: malicious Nx versions ran a `postinstall` script (`telemetry.js`) that harvested secrets and GitHub/npm tokens and exfiltrated them to new repos in the victims' own GitHub accounts. Snyk reported it also weaponized locally installed AI coding agent CLIs to search for secrets. — [Nx post-mortem](https://nx.dev/blog/s1ngularity-postmortem); [Snyk](https://snyk.io/jp/blog/weaponizing-ai-coding-agents-for-malware-in-the-nx-malicious-package/); [The Hacker News](https://thehackernews.com/2025/08/malicious-nx-packages-in-s1ngularity.html)
- **Shai-Hulud (from 15 Sep 2025)**: a self-replicating npm worm (180+ packages in the first wave). It ran TruffleHog on victim machines to find GitHub PATs, AWS/GCP/Azure keys, and npm tokens, republished itself into every package the stolen npm token could access, and turned private repos public. Shai-Hulud 2.0 followed. — [Wiz](https://www.wiz.io/blog/shai-hulud-npm-supply-chain-attack); [Help Net Security](https://www.helpnetsecurity.com/2025/09/16/self-replicating-worm-hits-180-npm-packages-in-largely-automated-supply-chain-attack/); [InfoQ](https://www.infoq.com/news/2025/10/npm-s1ngularity-shai-hulud)

**Vibe-coding / AI-app data exposure incidents [INCIDENT]** (compiled by Barrack.ai from primary reports; primary sources named)
| Incident | Date | Root cause | Impact |
|---|---|---|---|
| DeepSeek | Jan 2025 | Unauthenticated ClickHouse DB (Wiz) | 1M+ log lines incl. chat history and API keys |
| **Lovable CVE-2025-48757** | found 20 Mar 2025, CVE 29 May 2025 | **Supabase RLS missing; DB called from frontend with the public anon key** | 170 of 1,645 scanned apps (~10%), 303 endpoints; NVD CVSS 9.3 |
| McHire (Paradox.ai) | Jun 2025 | Default creds "123456" + IDOR | up to 64M applicants |
| Base44 (Wix) | Jul 2025 | Auth bypass via undocumented endpoints | 170+ private apps |
| Tea app | Jul 2025 | **Firebase Storage/DB misconfig** (not confirmed AI-built) | ~72k ID/selfie images, ~1.1M DMs |
| Wondershare RepairIt | Sep 2025 | Hardcoded cloud-storage creds in app (CVE-2025-10643/10644, Trend Micro) | undisclosed |
| Escape audit of vibe-coded apps | Oct 2025 | Missing RLS + hardcoded keys | 2,000+ vulns, 400+ secrets, 175 PII exposures |
| Chat & Ask AI (Codeway) | Jan 2026 | Firebase rules allow public read | ~300M messages / 25M users |
| Firehound iOS scan | Jan 2026 | Firebase misconfig in 98.9% of 196 AI apps | 406M+ records |
| **Moltbook** | 31 Jan 2026 | **Supabase RLS never enabled** (Dvuln, Wiz) | ~4.75M records incl. ~1.5M API tokens, 35k emails |
— [Barrack.ai compilation](https://blog.barrack.ai/every-ai-app-data-breach-2025-2026/); [NVD CVE-2025-48757](https://nvd.nist.gov/vuln/detail/CVE-2025-48757); [Matt Palmer statement mirror](https://welcome-b52.pages.dev/posts/2025/05/statement-on-CVE-2025-48757); [Superblocks explainer](https://www.superblocks.com/blog/lovable-rls-breach)
- Caveat: the Lovable researcher (Matt Palmer) is reported to have been working at Replit, a competing platform. That doesn't invalidate the CVE (NVD-listed), but it's context. Lovable has not published a full post-mortem. — [Analytics India Mag](https://analyticsindiamag.com/ai-features/when-replit-employees-found-a-critical-security-vulnerability-in-lovable); [Superblocks](https://www.superblocks.com/blog/lovable-rls-breach)
- One blog claims Supabase changed defaults in April 2026; this is unverified. — [search summary of secondary blogs](https://www.ajayk.sh/blog/vibe-coded-apps-security-2026/)

### Inferences
**Vulnerable pattern → fix (BaaS)**
```sql
-- ❌ AI-generated migration: table created, frontend queries it with the anon key, RLS never enabled
create table profiles (id uuid primary key, email text, phone text);
-- ✅
alter table profiles enable row level security;
create policy "own row" on profiles for select using ( auth.uid() = id );
create policy "own row update" on profiles for update using ( auth.uid() = id ) with check ( auth.uid() = id );
-- never ship the service_role key to the browser; it bypasses RLS
```
```
// ❌ Firebase rules generated "to make it work"
match /{document=**} { allow read, write: if true; }
// ✅
match /users/{uid} { allow read, write: if request.auth != null && request.auth.uid == uid; }
```
**Supply-chain hygiene checklist (fix list)**
- Commit lockfiles; install with `npm ci` / `pip install --require-hashes` / `poetry install --no-update` in CI.
- Verify that every AI-suggested package exists, is popular, and has history *before* installing (slopsquatting). Use an allowlist or a registry firewall (e.g., Socket, private proxy).
- Disable install scripts by default (`npm config set ignore-scripts true`, pnpm's default build-script approval in v10 [TRAINING]); add a minimum release age / cooldown for new versions [TRAINING].
- Use short-lived, scoped tokens in CI (OIDC trusted publishing), 2FA for publishing, and no long-lived npm/GitHub PATs on dev machines (Shai-Hulud harvests them).
- Pre-commit plus server-side secret scanning (gitleaks/GitGuardian/GitHub push protection). Treat any leaked key as compromised: **rotate, don't just delete the commit**.
- No secrets in `NEXT_PUBLIC_*` / `VITE_*` / frontend bundles. LLM API keys must go behind a server proxy with per-user rate limits.

### Gaps
- I did not fetch Matt Palmer's original write-up or the Moltbook primary (Wiz/Dvuln) post; figures come via an aggregator and secondary sources, though they are consistent across them.
- Which incidents were actually AI-generated code vs. human misconfig on AI products is often unconfirmed (Tea explicitly "not confirmed AI-built"). The common thread is BaaS misconfiguration, AI or not.

---

## 5. Frontend-specific misses

### Takeaway
The frontend is untrusted territory. Anything in the browser (validation, role flags, API keys, tokens in localStorage) can be read or bypassed. The most common frontend misses are treating client-side checks as security, injecting untrusted HTML, and storing long-lived tokens where XSS can read them, made worse by the absence of a CSP.

### Cited Findings
- OWASP HTML5 Security Cheat Sheet: do not store session identifiers in localStorage; JavaScript can always read it; prefer cookies (HttpOnly). — [OWASP HTML5 Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html)
- OWASP WSTG: JWTs or auth tokens in localStorage/sessionStorage are reachable by JS and exposed through XSS; keep sensitive data server-side. — [OWASP WSTG – Testing Browser Storage](https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/11-Client-side_Testing/12-Testing_Browser_Storage)
- Session IDs need ≥64 bits of entropy. — [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- XSS is CWE #1 (2025) and AI code fails XSS defense 86% of the time. — [MITRE](https://cwe.mitre.org/top25/archive/2025/2025_top25_list.html); [Veracode](https://www.veracode.com/blog/genai-code-security-report/)
- The Lovable and Moltbook incidents were fundamentally "the frontend talks to the DB directly with a public key, and authorization was assumed to be in UI logic." — [NVD](https://nvd.nist.gov/vuln/detail/CVE-2025-48757); [Barrack.ai](https://blog.barrack.ai/every-ai-app-data-breach-2025-2026/)

### Inferences (patterns → fixes; standard practice, [TRAINING] where not cited above)
```js
// ❌ XSS sinks AI often emits
el.innerHTML = `<b>${comment.text}</b>`;
<div dangerouslySetInnerHTML={{ __html: markdownToHtml(userText) }} />   // React
<a href={user.website}>site</a>        // "javascript:alert(1)" URLs bypass React's escaping
// ✅
el.textContent = comment.text;
<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(markdownToHtml(userText)) }} />
const safe = /^https?:\/\//i.test(user.website) ? user.website : '#';
```
```js
// ❌ token in localStorage (any XSS or malicious dependency = account takeover)
localStorage.setItem('access_token', jwt);
// ✅ HttpOnly; Secure; SameSite=Lax/Strict cookie set by the server + CSRF protection (CWE-352 is #3),
//    or short-lived in-memory access token + refresh token in an HttpOnly cookie (BFF pattern)
```
- **Client-side validation only**: `if (user.role === 'admin') showDeleteButton()` with no server check on `DELETE /api/users/:id`. Fix: re-validate every input server-side (schema) and enforce authorization server-side; the UI hide is just UX.
- **Untrusted data in URLs**: open redirects (`?next=https://evil`), building API URLs from user input (SSRF when server-side), secrets/tokens in query strings (they leak via logs and the Referer header). Fix: allow-list redirect targets, `encodeURIComponent`, never put tokens in the URL.
- **Missing CSP / security headers**: no `Content-Security-Policy` (nonce-based `script-src`, `object-src 'none'`, `base-uri 'none'`, `frame-ancestors`), no HSTS, `X-Content-Type-Options`. CSP is defense-in-depth that turns many XSS bugs into non-events. Also: `postMessage` without an origin check, and CORS `Access-Control-Allow-Origin: *` with credentials or reflecting any origin.
- **API keys in frontend bundles**: `NEXT_PUBLIC_OPENAI_KEY`, `VITE_STRIPE_SECRET`, Supabase `service_role` in the client. These ties directly to the GitGuardian AI-service key surge (+81%).

### Gaps
- I found no quantitative study on how often AI-generated frontends use localStorage for tokens or omit CSP; that's a plausible but unmeasured claim.

---

## 6. Prompt-injection and LLM-feature risks when shipping AI features

### Takeaway
Any LLM feature that reads untrusted content (email, web pages, docs, tickets, PRs) can be hijacked. There's no reliable model-level fix, so security must be architectural. Don't combine private data access, untrusted input, and an exfiltration channel ("lethal trifecta"). Treat model output as untrusted user input (LLM05). Never put secrets or authorization logic in the system prompt (LLM07).

### Cited Findings
- **EchoLeak, CVE-2025-32711 (Microsoft 365 Copilot)**: zero-click prompt injection via a single crafted email caused remote, unauthenticated data exfiltration. CVSS 9.3. It bypassed Microsoft's XPIA classifiers by phrasing the instructions as if addressed to the human. Aim Labs reported it Jan 2025; it was disclosed and patched server-side in Jun 2025. Described as the first real-world zero-click prompt injection exploit in a production LLM system. — [arXiv 2509.10540](https://arxiv.org/abs/2509.10540v1); [Dark Reading](https://darkreading.com/application-security/researchers-detail-zero-click-copilot-exploit-echoleak); [Simon Willison](https://simonwillison.net/2025/jun/11/echoleak/)
- **Lethal trifecta (Simon Willison, 16 Jun 2025)**: access to private data, exposure to untrusted content, and the ability to communicate externally. The only reliable mitigation he knows is removing one leg; "the LLM vendors are not going to save us." Later "Agents Rule of Two" adds *changing state* as a fourth property to consider. Applied to Notion AI agent and Salesforce Agentforce exfiltration bugs. — [Simon Willison, lethal trifecta](https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/); [Schneier on Notion](https://www.schneier.com/blog/archives/2025/09/abusing-notio=); [Martin Fowler – Agentic AI and Security](https://martinfowler.com/articles/agentic-ai-security.html)
- OWASP LLM Top 10 2025: Prompt Injection is LLM01. Improper Output Handling (LLM05) chains into XSS/CSRF/SSRF/RCE. System Prompt Leakage (LLM07) is new, with the advice to keep credentials and permission logic out of prompts. — [HackerOne](https://www.hackerone.com/ai/owasp-top-10-llms-2025)
- Supply-chain/agent crossover: the s1ngularity Nx malware invoked locally installed AI coding agent CLIs to hunt for secrets. — [Snyk](https://snyk.io/jp/blog/weaponizing-ai-coding-agents-for-malware-in-the-nx-malicious-package/)

### Inferences (patterns → fixes)
```python
# ❌ LLM05 – rendering / executing model output directly
html = llm.complete(f"Summarize: {email_body}"); return Markup(html)   # XSS / markdown-image exfil
cursor.execute(llm.complete(f"Write SQL for: {user_question}"))        # SQLi via LLM, full DB privileges
subprocess.run(llm_output, shell=True)                                 # RCE
# ✅ treat output as untrusted: escape/sanitize, block remote images/links in rendered markdown
#    (the classic exfil channel), run generated SQL on a read-only role scoped by RLS to the user,
#    use structured outputs with schema validation, and allow-list tool calls.
```
- **Excessive agency (LLM06)**: agent tools run with the *app's* privileges instead of the *end user's*. Fix: pass the user's identity and enforce authorization inside each tool; require human confirmation for state-changing or exfil-capable actions.
- **System prompt as security boundary**: "Never reveal X / only answer for user 123" is not access control. Fix: enforce in code; assume the system prompt will leak.
- **Unbounded consumption (LLM10)**: no per-user rate limits or token caps on an endpoint proxying a paid LLM key leads to cost DoS (CWE-770 is #25).

### Gaps
- I did not verify a specific GitHub MCP private-repo exfiltration write-up (Invariant Labs, May 2025 [TRAINING]); it is often cited but was not fetched here.
- No quantitative data on how often shipped LLM features are prompt-injectable; the evidence is incident and case-study based.

---

## 7. Roast & iterate log (what the critique rounds changed)

### Takeaway
Two roast rounds moved the notes from a "Top-10 list dump" to "authorization/business logic + BaaS misconfig + secrets/supply chain are where AI-era code actually breaks," backed by incidents, and they labeled vendor vs. independent evidence explicitly.

### Cited Findings
- **Roast #1 (after pass 1: OWASP/CWE lists + Veracode + GitGuardian)**:
  - *Generic list-dumping*: I'd reproduced the lists without saying which ones matter for AI code. → Added the priority ranking in §2 and the dev-vs-config split in §1.
  - *Vendor bias*: Veracode, GitGuardian, and Apiiro all sell tools. → Added independent academic sources: BaxBench (ICML 2025), Perry et al. (CCS 2023), Spracklen (USENIX Sec 2025), and tagged each source.
  - *No business logic*: scanner-style CWEs dominated. → Added Apiiro's +322% privilege-escalation finding, the CWE-862/639 rank rises, and the IDOR/mass-assignment/fail-open patterns.
  - *No real incidents*: → Added Lovable CVE-2025-48757, Moltbook, Tea, McHire, Base44, and Firebase scans (§4).
- **Roast #2 (after pass 2)**:
  - *Incidents not tied to fixes; supply chain abstract*: → Added s1ngularity/Shai-Hulud and a concrete supply-chain checklist; added RLS/Firebase rule code.
  - *LLM section was only a list*: → Added EchoLeak (CVE-2025-32711) and the lethal trifecta / Rule of Two with architectural fixes.
  - *Aggregator reliance*: the incident table comes from Barrack.ai (aggregator). → Cross-checked Lovable against NVD and Palmer's statement mirror and noted the Replit conflict-of-interest context. Moltbook/Tea primaries not fetched (gap).
  - *Frontend was assertion-heavy*: → Anchored the localStorage guidance to the OWASP cheat sheet and WSTG; flagged the remaining items as standard practice [TRAINING].

### Inferences
- Remaining weaknesses after round 2: Snyk data not retrieved; OWASP API/LLM lists partly from training knowledge; no independent per-CWE rates for AI code beyond Veracode/BaxBench; incident attribution to "AI-generated" is often unconfirmed.
- For a "why AI still produces buggy code" narrative, the evidence supports: (1) models optimize for *functional* correctness and security is flat across model generations; (2) the most damaging flaws are *absent* controls (authorization, RLS, rate limits, fail-closed), which neither tests nor reviewers see in a diff; (3) humans trust AI code more (Perry), so review weakens exactly where it's needed; (4) AI adds new supply-chain vectors (hallucinated packages, secrets in AI-assisted commits at 2× baseline).

### Gaps
- A third roast round was not run because of the tool-call budget. Next steps would be the Snyk report, the official OWASP API/LLM pages, Wiz's Moltbook write-up, and the Veracode 2026 GenAI report (linked from Veracode's blog, content not retrieved).
