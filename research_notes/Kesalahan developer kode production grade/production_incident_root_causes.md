# Production Incident Root Causes & the Reliability "Misses" Developers Make

Scope: why code that passes tests and code review still fails in production. Evidence comes from research papers and official postmortems. The goal is generic lessons that application developers can reuse. Research date: 2026-12-18. Three research passes were done (initial pass plus 2 roast/iterate rounds); see the final section.

## Q1. What do empirical studies of production failures find?

### Takeaway
Most catastrophic failures come from (a) **changes**, meaning deploys and config pushes, and (b) **error-handling code that was never exercised**. Both are cheap to test and often trivial. Bugs that are hard to find (non-deterministic, large-scale) are the minority. Timeouts are a separate, recurring class of bug that is hard to diagnose.

### Cited Findings
- Google SRE: "roughly 70% of outages are due to changes in a live system." The recommended remedies are progressive rollouts, fast and accurate problem detection, and safe rollback. — [Google SRE Book, Introduction](https://sre.google/sre-book/introduction/)
- Yuan et al., OSDI 2014, "Simple Testing Can Prevent Most Critical Failures". The sample was 198 random user-reported failures (Blocker/Critical/Major, 2010 or later) in Cassandra, HBase, HDFS, Hadoop MapReduce and Redis. — [USENIX abstract](https://www.usenix.org/conference/osdi14/technical-sessions/presentation/yuan); [paper PDF](https://www.usenix.org/system/files/conference/osdi14/osdi14-paper-yuan.pdf)
  - **92%** of catastrophic failures were caused by "incorrect handling of non-fatal errors explicitly signaled in software."
  - **58%** of catastrophic failures "could easily have been detected through simple testing of error handling code."
  - **35%** fit three trivial patterns: (i) an empty handler, or one that only logs; (ii) aborting the whole cluster on an overly general exception; (iii) a handler containing "FIXME"/"TODO". These "are easily detectable by tools or code reviews."
  - In another **23%**, the handler logic was so wrong that statement-coverage testing would have caught it.
  - **77%** of failures can be reproduced by a unit test. **74%** are deterministic. **98%** manifest on ≤3 nodes (84% on ≤2). 77% need more than one input event, so tests must chain events (e.g. "error during X, then Y").
  - In **76%** of failures the system emits explicit failure messages, and in **84%** all triggering events are already in the logs. The problem is noisy logs, not missing ones.
  - Their checker, Aspirator, found 121 new bugs and 379 bad practices in 9 production systems that already used FindBugs and error injection. 143 were fixed or confirmed.
- Gunawi et al., SoCC 2016, "Why Does the Cloud Stop Computing?". The study covered 597 unplanned outages in 32 services (2009–2015), using 1,247 news reports and public postmortems. Among outages with a known cause, the leading categories were UPGRADE, NETWORK, BUGS, CONFIG, LOAD and CROSS (cross-service dependency). Power caused about 6% and natural disasters about 3%. 355 of 597 outages had an unknown root cause. The key lesson is that "No-SPOF" depends on the failover and recovery chain working, not just on redundancy, and that software itself is a single point of failure. 31% of services missed 99% uptime in their worst year, and 84% missed 99.9%. Among reported fixes: fix software 22%, restore data 14%, rollback 8%, fix misconfiguration 7%, and "nothing" (waiting on a cross-dependency) 12%. — [Murat Demirbas review](https://muratbuffalo.blogspot.com/2016/11/why-does-cloud-stop-computing-lessons.html); [paper PDF](https://www.ece.iastate.edu/%7Emai/docs/papers/2016_SoCC_COS.pdf)
- Dai, He, Gu, Lu, IC2E 2018. Of 156 timeout bugs in 11 cloud systems, **81%** were caused by misused timeout values or **missing timeout checks**. Network communication was the main location of missing timeouts. **60%** of these bugs produced no error message and 12% produced misleading ones. — [paper](https://tingdai.github.io/files/understanding_IC2E18.pdf); [search summary of TFix+](https://arxiv.org/abs/2110.04101)
- Huang, Magnus, Charapko, OSDI 2022, "Metastable Failures in the Wild". They studied 22 metastable failures across 11 organizations. At least 4 of 15 major AWS outages in a decade were metastable. The amplifiers are **workload amplification (retries)** and **capacity degradation** (including GC, per a Twitter case). The system stays down even after the trigger is gone. — [USENIX OSDI22](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang)
- Microsoft Azure studies (abstract-level only):
  - "What bugs cause production cloud incidents?" (HotOS) finds software bugs a major cause across hundreds of high-severity incidents. — [MSR](https://www.microsoft.com/en-us/research/?p=610323)
  - AutoARTS (USENIX ATC 2023) analyzed over 2,000 incidents in over 450 Azure services. It argues for a taxonomy of *multiple contributing factors* rather than one root cause. — [MSR](https://www.microsoft.com/en-us/research/?p=1068153)
  - Ghosh et al. (SoCC 2022, Best Paper) studied hundreds of high-severity incidents and gaps in detection and mitigation. — [MSR](https://www.microsoft.com/en-us/research/wp-json/wp/v2/msr-research-item/881646)
  - A 2025 study covers incidents in GenAI cloud services (Azure OpenAI). — [arXiv 2504.08865](https://arxiv.org/html/2504.08865v2)

### Inferences
- The Yuan data shows that "review harder" will not fix the problem. What fixes it is mechanically targeting `catch` blocks: lint for empty or log-only catches and TODO/FIXME in handlers, unit tests that inject each signaled error, and multi-event test sequences. This applies directly to AI-generated code, which tends to produce plausible-looking but generic `try/except: log` handlers.
- Because 70% of outages come from changes, **deploy and config hygiene** matters more than code correctness alone.

### Gaps
- I could not extract the numeric category breakdown (e.g. % config vs code) from the Azure papers (HotOS, AutoARTS, SoCC'22). Only abstracts were retrieved.
- Alibaba incident studies were not retrieved in this session.
- The Gunawi per-category percentages were not extracted, only the ranking.

## Q2. Famous postmortems → the generic developer miss in each

### Takeaway
Almost every major outage combines a latent bug (often in an error or edge path), a trigger from **data or config rather than code**, **instant global propagation**, and a recovery path that was slow or itself broken (kill switch missing, retries without backoff, tooling down, backups untested).

### Cited Findings
- **Cloudflare, 2 Jul 2019 (~27 min, global 502s).** A WAF regex with catastrophic backtracking exhausted CPU on every core. Rules were deployed globally through Quicksilver in seconds, with no staged rollout. A CPU-limit safeguard had been removed by mistake during a refactor. Tests checked match correctness but not CPU cost. Rollback required running the full WAF build twice. Engineers' access to internal tools depended on Cloudflare itself. Fixes: profile rule performance in tests, use re2/Rust regex (linear-time guarantees), and stage WAF deploys. — [Cloudflare blog](https://blog.cloudflare.com/details-of-the-cloudflare-outage-on-july-2-2019/)
  - *Generic miss:* unbounded work on input, no resource guard, performance not tested, config treated as "not code" so it skipped the canary.
- **Fastly, 8 Jun 2021.** A software deploy on 12 May introduced a latent bug. On 8 Jun a *valid* customer config change triggered it, and 85% of the network returned errors. It was detected in 1 min, and 95% of the network recovered within 49 min. — [Fastly blog](https://www.fastly.com/blog/summary-of-june-8-outage)
  - *Generic miss:* untested input combinations, and one tenant's input able to break every tenant (no blast-radius isolation).
- **CrowdStrike Channel File 291, 19 Jul 2024.** The IPC Template Type defined 21 input fields, but the sensor provided only 20. Tests used a wildcard for the 21st field, so the out-of-bounds read stayed latent until a non-wildcard criterion shipped. The Content Validator had a logic error. There was no runtime array bounds check. Rapid Response Content was not deployed in stages. — [CrowdStrike RCA PDF, 6 Aug 2024](https://www.crowdstrike.com/wp-content/uploads/2024/08/Channel-File-291-Incident-Root-Cause-Analysis-08.06.2024.pdf)
  - *Generic miss:* a contract or schema mismatch between producer and consumer, tests that cover only the "happy" wildcard case, missing bounds validation, and "content/data" updates bypassing the release discipline applied to code.
- **Google Cloud, 12 Jun 2025.** A new Service Control quota-check code path (rolled out 29 May) had no error handling and **no feature flag**. A null pointer was reachable but never exercised during the region-by-region rollout. A policy row with unintended blank fields replicated globally through Spanner within seconds, and the binary crash-looped worldwide. The red-button kill switch took ~40 min. In us-central1, restarting tasks caused a **herd effect** on Spanner because there was **no randomized exponential backoff**, and recovery took ~2h40m. Remediations: feature flags off by default for critical binaries, fail-open, incremental propagation of global data, error-handling static analysis, and an audit for backoff. — [Google Cloud incident report](https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW)
  - *Generic miss:* null and blank data not handled, new code not behind a flag, a staged code rollout made meaningless by un-staged data, retries without jitter.
- **AWS us-east-1 DynamoDB, 19–20 Oct 2025 (~14.5 h total impact).** A latent race between redundant DNS Enactors let a delayed Enactor apply a stale plan, using a freshness check that was out of date by then. Cleanup then deleted that plan, leaving an **empty DNS record** for the regional endpoint. Cascade: EC2 DWFM leases expired and recovery entered **congestive collapse**; NLB health checks flapped and AZ failover removed capacity; Lambda, STS, IAM sign-in, ECS/EKS and others were affected. Fixes: disable the automation until fixed, add a velocity control on NLB capacity removal, add queue-size-based throttling, and test the recovery workflow. — [AWS summary](https://aws.amazon.com/message/101925/)
  - *Generic miss:* a check-then-act race (TOCTOU), automation allowed to write an "empty/invalid" state with no sanity guard, recovery paths never load-tested, health-check-driven automation that amplifies the failure.
- **Cloudflare, 18 Nov 2025 (~11:20–17:06 UTC).** A database permissions change exposed a second schema (`r0`). A query that did not filter by database name returned duplicate rows, doubling the Bot Management feature file. That exceeded a hard 200-feature preallocated limit (normal use is ~60). Rust `Result::unwrap()` then panicked, producing 5xx. The file regenerated every 5 min, so the network flapped and the incident first looked like a DDoS. Fixes: treat internal config like user input, add global kill switches, and stop core dumps from exhausting resources. — [Cloudflare blog](https://blog.cloudflare.com/18-november-2025-outage/)
  - *Generic miss:* implicit assumptions in queries, `unwrap`/crash on a size limit instead of degrading to last-known-good, and internal data trusted blindly.
- **Cloudflare, Dec 2025.** A config change to disable an internal WAF testing tool propagated globally without gradual rollout and caused HTTP 500s. — [danluu/post-mortems](https://github.com/danluu/post-mortems)
  - The same company repeated the global-config-push miss three weeks after the November incident. This shows the lesson does not stick without enforcement in tooling.
- **Facebook, 4 Oct 2021.** A maintenance command meant to assess backbone capacity took down the whole backbone. An audit tool meant to block it had a bug. DNS servers that could not reach the data centers withdrew their BGP routes, as designed. Out-of-band access depended on the same network. Restore had to be gradual to avoid power and traffic surges. — [Engineering at Meta](https://engineering.fb.com/2021/10/05/networking-traffic/outage-details/)
  - *Generic miss:* the safety tool itself was untested, a "health-based self-removal" policy turned a partial failure into a total one, and the recovery tools shared a fate with production.
- **GitLab, 31 Jan 2017.** Spam load and a background job caused replication lag. While rebuilding the secondary, an engineer ran `rm` on the **primary** data directory (~300 GB). `pg_dump` backups had silently failed for some time because of a 9.2-vs-9.6 version mismatch. Failure alert emails were rejected (DMARC). Azure disk snapshots were not enabled for the DB. ~6 h of data was lost, and the site was down ~18 h. No one owned backup testing. — [GitLab postmortem](https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/)
  - *Generic miss:* untested restore, silent failure of a scheduled job, an alerting channel that can itself fail, destructive commands with no host or context guard.
- **Atlassian, 5 Apr 2022.** A cleanup script was given **site IDs instead of app IDs**. The deletion API accepted both without type checking and permanently deleted 883 sites (775 customers), with some out for up to 14 days. Review focused on the endpoint, and staging lacked the wrong IDs. Restore worked for a single site but had no bulk path: ~70 steps and ~48 h per batch. Customer contact data was deleted along with the sites. Fixes: universal soft delete, bulk-restore DR tested regularly, drills. — [Atlassian PIR](https://www.atlassian.com/engineering/post-incident-review-april-2022-outage)
  - *Generic miss:* weakly typed IDs (stringly typed), hard delete with no dry-run, soft-delete or blast-radius cap, and restore not designed for N>1.
- **Knight Capital, 1 Aug 2012.** New code for the NYSE Retail Liquidity Program was deployed incorrectly to a router that still contained an unused, defective function left since 2005. It sent over 4M orders in 45 min to fill 212 customer orders, causing a $460M+ loss. **97 automated error emails** before market open were not acted on. There were no pre-trade risk limits and no deployment or testing procedures. SEC fine: $12M. — [SEC press release 2013-222](https://www.sec.gov/newsroom/press-releases/2013-222)
  - *Generic miss:* dead code left live, a flag reused, deploys that are not atomic or verified across hosts, alert fatigue, no business-level circuit breaker or kill switch.
- **Slack, 4 Jan 2021.** Post-holiday cold client caches caused a traffic surge that saturated AWS Transit Gateways. Autoscaling **scaled down** because CPU fell while threads waited on the network, then scaled up ~1,200 instances. The provisioning service hit the Linux open-files limit and an AWS quota. Dashboards and alerting depended on the same degraded network. — [Slack Engineering](https://slack.engineering/slacks-outage-on-january-4th-2021/)
  - *Generic miss:* a single autoscaling signal, cold-cache thundering herd, control-plane limits never load-tested, monitoring sharing fate with production.
- Other entries from danluu's collection: — [danluu/post-mortems](https://github.com/danluu/post-mortems)
  - **GitHub, May 2021:** an INT32 foreign key hit its max value; 9h48m of failures.
  - **Heroku, Jun 2023:** a FK type smaller than the referenced PK overflowed.
  - **Mandrill:** Postgres XID wraparound; ~1.5-day partial outage.
  - **Azure, 29 Feb 2012:** certificate expiry computed as "current date + 1 year" produced invalid dates on leap day; near-day-long global outage.
  - **Cloudflare, leap second:** assumed `time.Now()` was monotonic; a negative duration panicked in `rand.Int63n`.
  - **AWS Seoul:** a config change removed the min-healthy-hosts setting so it fell to a low default; ~84 min DNS outage.
  - **GitHub, 2018:** a 43 s network partition led to MySQL failover with lost writes.
  - **GitHub, Aug 2024:** a config change broke health-check responses; 36 min read outage.
  - **Slack, Feb 2022:** removing cache nodes overloaded another cluster.

### Inferences
- The recurring structure is: **latent bug in a rarely run path, triggered by data or config, propagated instantly and globally, with recovery slowed by retry storms or shared-fate tooling.** Code review at PR time sees only the first element.
- "Config/data/content is not code" is the single most expensive belief. It appears in CrowdStrike, Cloudflare 2019, Nov 2025 and Dec 2025, GCP 2025, AWS Seoul and Fastly.

### Gaps
- The SEC press release does not mention the details commonly cited about Knight: the repurposed "Power Peg" flag and the server that missed the deploy (1 of 8). These are in the SEC administrative order, which was not fetched here. Treat them as unverified in these notes.

## Q3. Taxonomy of recurring reliability misses (what passes tests and review but breaks in prod)

### Takeaway
There are 12 categories. Each is listed with its typical "looks fine in PR" symptom and at least one real incident. Categories 1–4 cover most catastrophic cases according to the studies.

### Cited Findings
1. **Untested error/edge paths**
   - Pattern: empty or log-only catch, overly broad catch that aborts, TODO in a handler, `unwrap`/null deref on "impossible" data.
   - Incidents: Yuan 92%/35% ([OSDI'14](https://www.usenix.org/conference/osdi14/technical-sessions/presentation/yuan)); GCP null pointer ([GCP](https://status.cloud.google.com/incidents/ow5i3PPK96RduMcb1SsW)); Cloudflare `unwrap` ([CF 2025](https://blog.cloudflare.com/18-november-2025-outage/)).
2. **Unsafe change delivery**
   - Pattern: global push with no canary, no feature flag or kill switch, no fast rollback. Applies to config, data, rules and ML feature files as much as to code.
   - Incidents: 70% of outages are changes ([SRE book](https://sre.google/sre-book/introduction/)); CrowdStrike, Cloudflare 2019 and Dec 2025, GCP 2025.
3. **Untrusted internal input / contract drift**
   - Pattern: producer and consumer disagree on schema, field count or size; a query returns more than assumed; ID types get confused.
   - Incidents: CrowdStrike 21 vs 20; Cloudflare duplicate rows; Atlassian site vs app ID ([PIR](https://www.atlassian.com/engineering/post-incident-review-april-2022-outage)).
4. **Missing or misused timeouts, retries without backoff and jitter, retry amplification leading to metastable failure**
   - Incidents: 81% of timeout bugs are misuse or missing ([IC2E'18](https://tingdai.github.io/files/understanding_IC2E18.pdf)); GCP herd effect; metastable failures in 4 of 15 major AWS outages ([OSDI'22](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang)); AWS DWFM congestive collapse ([AWS](https://aws.amazon.com/message/101925/)).
5. **Unbounded resources**
   - Pattern: unbounded regex or CPU, queues, file descriptors, memory; hard-coded limits that crash instead of shedding load.
   - Incidents: CF 2019 regex; CF 2025 200-feature limit; Slack open-files limit ([Slack](https://slack.engineering/slacks-outage-on-january-4th-2021/)). AWS guidance "fail fast and limit queues" ([AWS WA REL05](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/design-interactions-in-a-distributed-system-to-mitigate-or-withstand-failures.html)).
6. **Concurrency / check-then-act races** in automation and state machines.
   - Incidents: AWS DNS Enactor ([AWS](https://aws.amazon.com/message/101925/)); GitHub 2018 failover write loss ([danluu](https://github.com/danluu/post-mortems)).
7. **Cascading failure through dependencies and shared fate**
   - Pattern: hard dependencies with no graceful degradation; monitoring, tooling or out-of-band access on the same infra.
   - Incidents: Facebook 2021, Slack 2021, CF 2019 tool access. AWS REL05-BP01 recommends "transform hard dependencies into soft".
8. **Automation that amplifies failure**
   - Pattern: health checks or autoscaling that remove capacity when the problem is elsewhere; self-withdrawal policies.
   - Incidents: Facebook DNS/BGP withdrawal, AWS NLB failover (fixed with a velocity control), Slack downscaling on low CPU, GitHub Aug 2024 health-check config.
9. **Data-layer time bombs**
   - Pattern: INT32 overflow, FK/PK type mismatch, XID wraparound, lock-taking migrations, backfills mixed with schema changes, staging without production-scale data.
   - Incidents: GitHub 2021, Heroku 2023, Mandrill ([danluu](https://github.com/danluu/post-mortems)); OpenAI migration lock ([status](https://status.openai.com/incidents/j6rhhcxtsrf4)); GitLab migration-lock incidents ([GitLab issue](https://gitlab.com/gitlab-com/gl-infra/production/-/issues/6642)).
10. **Time and expiry**
    - Pattern: leap day or leap second, non-monotonic clocks, certificate or root CA expiry, stale trust stores.
    - Incidents: Azure 2012, Cloudflare leap second ([danluu](https://github.com/danluu/post-mortems)); Let's Encrypt DST Root CA X3 expiry on 30 Sep 2021 broke Slack, Xero and Shopify internals despite about a year of notice ([Shopify Eng](https://shopify.engineering/that-old-certificate-expired-and-started-an-outage-this-is-what-happened-next); [The Register](https://www.theregister.com/2021/09/30/lets_encrypt_xero_slack_outages/)).
11. **Destructive operations without guardrails, and untested recovery**
    - Pattern: hard delete, no dry run, wrong host, backups never restored, restore that does not scale to N.
    - Incidents: GitLab 2017, Atlassian 2022.
12. **Observability that does not help**
    - Pattern: alerts ignored or undeliverable, noisy logs, timeouts that log nothing, monitoring that shares fate.
    - Incidents: Knight's 97 emails ([SEC](https://www.sec.gov/newsroom/press-releases/2013-222)); GitLab DMARC-rejected alerts; 60% of timeout bugs silent ([IC2E'18](https://tingdai.github.io/files/understanding_IC2E18.pdf)); Yuan found the logs usually contained the evidence but were noisy.

### Inferences
- Categories 1, 3, 4, 5 and 9 can be caught at code level (lint, property tests, fault injection, prod-scale migration tests). Categories 2, 7, 8 and 11 are design or process problems and need platform guardrails. A team that only improves code review will miss about half of the taxonomy.
- A cross-cutting meta-miss: **safety mechanisms are rarely tested.** Examples include the audit tool (Facebook), the content validator (CrowdStrike), the CPU guard removed in a refactor (Cloudflare), backups (GitLab), and the recovery workflow (AWS DWFM).

### Gaps
- I found no rigorous quantitative study of cache stampede or resource leak frequency in production. Only incident anecdotes exist (Slack cold caches, Slack 2022 cache removal).

## Q4. Industry production-readiness checklists

### Takeaway
The checklists line up with the taxonomy: staged rollout and rollback, timeouts and retries, throttling and queue limits, graceful degradation, emergency levers, and disaster drills. They are useful as a gate, but their items are high-level.

### Cited Findings
- AWS Well-Architected Reliability, REL05 "Design interactions in a distributed system to mitigate or withstand failures" — [AWS docs](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/design-interactions-in-a-distributed-system-to-mitigate-or-withstand-failures.html):
  - BP01 graceful degradation (hard dependencies made soft)
  - BP02 throttle requests
  - BP03 control and limit retry calls
  - BP04 fail fast and limit queues
  - BP05 set client timeouts
  - BP06 stateless where possible
  - BP07 emergency levers
  - (This whitepaper page is marked historical; current guidance lives in the Well-Architected Framework.)
- Google SRE: progressive rollouts, fast detection, and safe rollback as the core of change management. — [SRE book](https://sre.google/sre-book/introduction/)
- Susan Fowler, *Production-Ready Microservices* (O'Reilly 2016), based on standardizing more than 1,000 Uber microservices. Its checklist pillars are Stability & Reliability, Scalability & Performance, Fault Tolerance & Catastrophe-Preparedness, Monitoring, and Documentation. Items include a standardized development cycle, lint, unit, integration and end-to-end tests, a fully automated build and release, and a canary that receives a random sample of production traffic. One reviewer found the book too high-level for engineers. — [O'Reilly Appendix A](https://www.oreilly.com/library/view/production-ready-microservices/9781491965962/app01.html); [Appendix B](https://www.oreilly.com/library/view/production-ready-microservices/9781491965962/app02.html)

### Inferences
- A checklist distilled from the postmortems above, beyond the generic checklists:
  - (a) Every network call has a timeout, plus a retry budget with exponential backoff and jitter.
  - (b) Every new code path is behind a flag that is off by default, with a tested kill switch.
  - (c) Config, data, rules and ML features go through the same canary as binaries.
  - (d) Consumers validate internal inputs (size, count, nulls) and fall back to last-known-good instead of crashing.
  - (e) Each signaled error has a test that injects it.
  - (f) Migrations are tested on production-scale data, with lock_timeout, and kept separate from backfills.
  - (g) Destructive operations are soft delete, dry-run and capped, and bulk restore has been rehearsed.
  - (h) Counters and IDs are 64-bit, and certificates and expiries are monitored.
  - (i) Monitoring and break-glass access do not share fate with production.
  - (j) Autoscaling and health checks have velocity limits.

### Gaps
- Nygard's *Release It!* stability patterns (timeouts, circuit breaker, bulkheads, steady state, fail fast, handshaking; antipatterns such as integration points, cascading failures, unbounded result sets and blocked threads) are relevant, but no primary source was fetched in this session. Cite them from the book directly.
- The full text of Google's PRR (Production Readiness Review) checklist was not retrieved.

## Q5. Roast & iterate log (2 rounds)

### Takeaway
The first-pass taxonomy was biased toward hyperscaler infrastructure and network or config incidents. The rounds added data-layer, time/cert, timeout-study, metastable and autoscaling evidence. Frontend, mobile and data-correctness failures remain thin.

### Cited Findings
- **Roast #1** (after studies plus CF, GCP, AWS and CrowdStrike):
  - The pass was survivor-biased toward big-company infrastructure with public postmortems. Gunawi itself notes that the public data is incomplete and skewed to popular services, and that 355/597 outages had unknown causes ([review](https://muratbuffalo.blogspot.com/2016/11/why-does-cloud-stop-computing-lessons.html)).
  - The pass lacked app-level misses: DB migrations, ID overflow, destructive scripts, timeouts as a code smell.
  - The "retry storm" category rested on a single anecdote.
  - Action: fetched Atlassian, GitLab, Knight, Fastly and Facebook; searched timeout-bug studies, metastable failures and migration-lock postmortems.
- **Roast #2** (after round 2):
  - Overlap: "cascading failure" overlaps with "automation amplifies failure" and "retry storms". I kept them separate because the developer fixes differ (soft dependencies vs velocity limits vs backoff).
  - Still missing: capacity and autoscaling behaviour, certificate and time expiry, and the checklists.
  - Action: fetched the Slack 2021 postmortem, the AWS Well-Architected REL05 page and the Fowler checklist, and searched certificate-expiry incidents ([Shopify](https://shopify.engineering/that-old-certificate-expired-and-started-an-outage-this-is-what-happened-next)).
- **Remaining critique (not resolved):**
  - No frontend or mobile incidents (e.g. client releases that cannot be rolled back, bad JS bundles), no silent data-corruption or correctness incidents, and no security-misconfiguration outages.
  - The migration evidence is mostly blogs, except the OpenAI status and GitLab issue pages.
  - The Azure and Alibaba quantitative breakdowns are missing.
  - There is no study of AI-generated-code incidents specifically.

### Inferences
- For the user's concern that AI-generated code still has many bugs: most of the taxonomy (error paths, timeouts and backoff, input bounds, contract drift, migrations) is exactly what LLMs produce plausibly but generically. Those categories need **automated, adversarial checks** (lint rules for empty catches, fault injection, property and fuzz tests, prod-scale migration tests) rather than reliance on review. The studies suggest these checks are cheap: Yuan found 58% of catastrophic failures were catchable by simple tests.

### Gaps
- Frontend, mobile and data-pipeline failure studies need a separate research pass.
- A quantitative breakdown of cloud incident causes from Microsoft and Alibaba papers needs full-text access.
