# Correctness bugs, edge cases, and the testing gaps that let them through (developers + AI assistants), as of late 2026

> Method note: 3 research rounds (first pass, then 2 rounds of critique ("roasts") and more searching). The roast log is inside the "Gaps" subsection of Key Question 1, so these notes keep the required 3-section shape. Links marked "(reference doc, not fetched this session)" are standard language docs cited for well-known language behaviour. They were not re-checked in this session. Every number below comes from a source that was fetched or searched in this session.

## Key Question 1: The catalog of edge-case bug classes (falsehoods, numeric, time, text, async, state, storage, data, performance), with concrete examples

### Takeaway
Most production bugs are not new. They repeat a small set of known classes. The best-documented ones for an app like this are wrong assumptions about real-world data (the "falsehoods" lists), missing corner cases, error paths that were never exercised, async/order violations, and environment limits (storage quota and eviction, canvas size). For a vanilla-JS app that uses localStorage, URL state and canvas/three.js, the highest-yield classes are: storage failure and eviction, bad or hostile URL/state input, schema versions of persisted state, async ordering, float/rounding, and device limits on mobile Safari.

### Cited Findings

**A. The "Falsehoods programmers believe" catalog (wrong assumptions about real-world data)**
- kdeldycke/awesome-falsehood groups the lists by domain: Dates and Time, Emails, Human Identity (names), Postal Addresses, Phone Numbers, Internationalization/Typography (plain text, Unicode), Business (prices, IBAN), Geography/Maps, and Software Engineering (CSV, file paths, pagination, search, versions, event-driven systems, build systems) — [awesome-falsehood](https://github.com/kdeldycke/awesome-falsehood)
- Time: the seminal lists are "Falsehoods about Time" and "More Falsehoods about Time" (infiniteundo). Also "Falsehoods about Time and Time Zones" (creativedeletion), "Falsehoods about Unix Time" (leap seconds; alexwlchan) and "Falsehoods about Time Zones" (DST transitions; zainrizvi) — [awesome-falsehood](https://github.com/kdeldycke/awesome-falsehood); [infiniteundo](http://infiniteundo.com/post/25326999628/falsehoods-programmers-believe-about-time); [Unix time](https://alexwlchan.net/2019/05/falsehoods-programmers-believe-about-unix-time/)
- Names: Patrick McKenzie's "Falsehoods Programmers Believe About Names" started the genre. Wired's "Hello, I'm Mr. Null" shows the real-world impact: a surname of "Null" breaks systems that treat it as a sentinel value — [kalzumeus](https://www.kalzumeus.com/2010/06/17/falsehoods-programmers-believe-about-names/); [Wired](https://www.wired.com/2015/11/null/)
- Email: "I Knew How to Validate an Email Address Until I Read the RFC" and "Your E-Mail Validation Logic is Wrong" (regex validation rejects valid addresses) — [haacked](https://haacked.com/archive/2007/08/21/i-knew-how-to-validate-an-email-address-until-i.aspx/); [netmeister](https://www.netmeister.org/blog/email.html)
- Phone numbers: Google's libphonenumber keeps a FALSEHOODS.md — [libphonenumber](https://github.com/google/libphonenumber/blob/master/FALSEHOODS.md)
- Text/Unicode: falsehoods about plain text, normalization, surrogate pairs and grapheme clusters; "Dark corners of Unicode"; Joel Spolsky's Unicode minimum — [awesome-falsehood](https://github.com/kdeldycke/awesome-falsehood); [eev.ee](https://eev.ee/blog/2015/09/12/dark-corners-of-unicode/); [Joel on Software](https://www.joelonsoftware.com/2003/10/08/the-absolute-minimum-every-software-developer-absolutely-positively-must-know-about-unicode-and-character-sets-no-excuses/)
- Money: "Falsehoods about Prices" (currencies, amounts, localization). Real incidents include "Twenty five thousand dollars of funny money" (rachelbythebay, integer/float money errors) and an Etsy decimal-point postage error — [prices gist](https://gist.github.com/rgs/6509585); [rachelbythebay archive](https://web.archive.org/web/20250326135824/http://rachelbythebay.com/w/2022/12/02/25k/)
- Pagination: "Falsehoods programmers believe about pagination" (unstable ordering, items shifting between pages, offset drift) — [hezmatt](https://www.hezmatt.org/~mpalmer/blog/2018/12/12/falsehoods-programmers-believe-about-pagination.html)
- CSV, file paths, maps/coordinates and event-driven systems all have their own lists — [CSV](https://donatstudios.com/Falsehoods-Programmers-Believe-About-CSVs); [file paths](https://yakking.branchable.com/posts/falsehoods-programmers-believe-about-file-paths/); [event-driven](https://dimtion.fr/blog/falsehoods-event-driven/); [maps](https://web.archive.org/web/20250516080728/http://www.atlefren.net/post/2014/09/falsehoods-programmers-believe-about-maps/)

**B. Error handling and partial failure (strongest empirical evidence)**
- Yuan et al., OSDI 2014 studied 198 user-reported failures in Cassandra, HBase, HDFS, MapReduce and Redis. 92% of catastrophic failures came from incorrect handling of non-fatal errors that the software had explicitly signaled. In 35% of the catastrophic failures, the faulty error-handling code fit three trivial patterns, such as empty handlers or handlers containing only "TODO"/"FIXME". In 58%, simple testing of the error-handling code would have caught the fault — [USENIX OSDI'14](https://www.usenix.org/conference/osdi14/technical-sessions/presentation/yuan); [;login: summary](https://www.usenix.org/publications/login/feb15/yuan)
- The Morning Paper's summary adds that 77% of the production failures could be reproduced by a unit test — [acolyer](https://blog.acolyer.org/2016/10/06/simple-testing-can-prevent-most-critical-failures/)
- JS translation of the "trivial pattern":
  ```js
  try { state = JSON.parse(localStorage.getItem('layout')); } catch (e) { /* TODO */ }
  // state stays undefined -> crash 200 lines later, far from the cause
  ```

**C. Concurrency and async ordering**
- Lu et al., ASPLOS 2008 studied 105 real concurrency bugs from 4 applications (MySQL, Apache, Mozilla, OpenOffice). About one third of the non-deadlock bugs were order violations, which locks do not express well. About 34% of non-deadlock bugs involved multiple variables. About 92% could be triggered reliably by forcing an order among at most 4 memory accesses. Many fixes were wrong on the first attempt — [paper PDF](https://www.cs.columbia.edu/~junfeng/08fa-e6998/sched/readings/concurrency-bugs.pdf); [MSR page](https://www.microsoft.com/en-us/research/?p=1123215)
- The two main non-deadlock classes are atomicity violations and order violations — [OSTEP/educative summary](https://educative.io/courses/operating-systems-virtualization-concurrency-persistence/non-deadlock-bugs)
- In single-threaded JS these show up as async interleavings. Example of an order violation / stale response:
  ```js
  input.oninput = async () => {
    const r = await fetch(`/search?q=${input.value}`);   // also: value is not encodeURIComponent'd
    render(await r.json());                              // a slow, older response can overwrite a newer one
  };
  // Fix: AbortController, or keep a requestId and ignore stale responses
  ```
- Unhandled promise rejections: in Node.js 15 the default `--unhandled-rejections` mode changed from `warn` to `throw`. A rejection nobody handles now crashes the process, and code that used to swallow rejections silently can break on upgrade — [IBM Node 15 blog](https://developer.ibm.com/blogs/nodejs-15-release-blog/); [Node PR #33475](https://github.com/nodejs/node/pull/33475)
- Missing `await` / floating promise:
  ```js
  function save() { db.put(state); showToast('Saved'); } // put() is async: the toast is shown even when the write fails
  ```

**D. Browser storage, URL state, device limits (directly relevant to this app)**
- MDN: localStorage and sessionStorage each allow up to about 5 MiB per origin. Past that, `setItem` throws `QuotaExceededError`, which "should be handled by using a try...catch block" — [MDN storage quotas](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- Older Safari private mode made every `setItem` throw `QuotaExceededError` even though localStorage appeared to exist. Modern Safari has largely fixed this, but a full store throws the same error, and Firefox historically used another name (`NS_ERROR_DOM_QUOTA_REACHED`) — [WebKit bug 157010](https://bugs.webkit.org/show_bug.cgi?id=157010); [TrackJS](https://trackjs.com/javascript-errors/failed-to-execute-setitem-on-storage/); [Drupal issue](https://www.drupal.org/project/drupal/issues/2711707)
- Safari ITP deletes all script-writable storage (localStorage, IndexedDB, SessionStorage, service-worker caches) after 7 days of Safari use with no user interaction on the site. Reports differ on edge cases, such as home-screen apps — [WebKit ITP 2.3 / policy](https://webkit.org/?p=9521); [WebKit bug 211775](https://bugs.webkit.org/show_bug.cgi?id=211775); [The Register](https://www.theregister.com/2020/03/26/apple_relax_were_not_totally/)
- iOS Safari canvas limits: area above 16,777,216 px (for example 4096×4096) triggers "Canvas area exceeds the maximum limit". There is a separate cap on total canvas memory (reported as 224 MB on iOS 12, 256 MB, and 384 MB on iOS 15, varying by device). Canvases that are never released add up toward that cap — [pqina area](https://pqina.nl/blog/canvas-area-exceeds-the-maximum-limit/); [pqina memory](https://www.pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/); [WebKit bug 271002](https://bugs.webkit.org/show_bug.cgi?id=271002)
- Classic trap: `canvas.width = cssWidth * devicePixelRatio` on a 3x phone with a large layout quietly goes past the area limit. The result is a blank canvas, not an exception — [pqina area](https://pqina.nl/blog/canvas-area-exceeds-the-maximum-limit/)
- Client-side JS bug studies: Ocariza et al. (ESEM 2013, 317 bug reports, 12 apps) found 65% of JS faults were DOM-related, and 80% of the highest-impact faults were DOM-related. The extended TSE study covered 502 bug reports in 19 repos. The 2012 AutoFLox paper reported at least 79% DOM-related on a different dataset — [ESEM'13 PDF](https://people.ece.ubc.ca/amesbah/resources/papers/frolin-esem13.pdf); [TSE PDF](https://people.ece.ubc.ca/amesbah/resources/papers/frolin-tse16.pdf); [ICST'12](https://people.ece.ubc.ca/amesbah/resources/papers/icst12.pdf)

**E. Classic JS language-level edge cases (reference docs, not fetched this session)**
- Floating point: `0.1 + 0.2 !== 0.3`, and `(1.005).toFixed(2) === "1.00"`. Use integer minor units (cents) or a decimal library for money, and an epsilon or integer grid for geometry snapping — [MDN Number.toFixed](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/toFixed)
- `Array.prototype.sort()` with no comparator compares as strings: `[10, 9, 1].sort()` gives `[1, 10, 9]` — [MDN Array.sort](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/sort)
- `Date` months start at 0. `new Date('2026-03-08')` is parsed as UTC, while `new Date(2026, 2, 8)` uses local time. Around DST, "add 24h" is not the same as "add 1 day" — [MDN Date](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date)
- `parseInt('08')`, `Number('')` gives 0, `Number(null)` gives 0, `JSON.parse('null')` gives null, `typeof null === 'object'`. Each of these lets bad input pass a naive validation check (reference doc: [MDN Number](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number))
- String length counts UTF-16 code units: `'👍🏽'.length === 4`. `slice` can cut a surrogate pair in half; use `Intl.Segmenter` for user-perceived characters — [MDN Intl.Segmenter](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter)
- URL state: `URLSearchParams` turns `+` into a space, and values that are not `encodeURIComponent`-ed get corrupted. Anything decoded from the URL is untrusted input: it may be truncated, an old version, or hand-edited — [MDN URLSearchParams](https://developer.mozilla.org/en-US/docs/Web/API/URLSearchParams)

**F. Bugs in AI-generated code (why "AI is in the loop but it's still buggy")**
- Tambon et al. (arXiv 2403.08937) studied 333 bugs from Codex, CodeGen and PanGu-Coder on CoderEval. They found 10 bug patterns. Share of bug labels: Misinterpretation 20.77%, Missing Corner Case 15.27%, Silly Mistake 9.57%, Hallucinated Object 9.57%, Incomplete Generation 9.57%, Wrong Attribute 8.55%, Non-Prompted Consideration 8.15%, Prompt-biased Code 6.52%, Syntax Error 6.11%, Wrong Input Type 5.91%. Example of a missing corner case: `is_local()` checked only 'localhost', '127.0.0.1' and '::1' and skipped the machine's own hostname — [arXiv 2403.08937](https://arxiv.org/html/2403.08937v2)
- A larger follow-up classified 5,072 bugs from 7 LLMs into 3 primary and 12 secondary types — [arXiv 2407.06153](https://arxiv.org/pdf/2407.06153)

**G. Type-detectable bugs (what TypeScript would and would not catch)**
- Gao, Bird and Barr (ICSE 2017) added type annotations to the buggy code behind public JS bugs. Flow 0.30 and TypeScript 2.0 each caught about 15% (95% CI 11.5–18.5%), and they mostly caught the same bugs. The authors call this conservative, because these bugs had already survived testing and review. The flip side is that about 85% of bugs are logic/specification errors that types do not catch — [paper PDF](https://discovery-pp.ucl.ac.uk/id/eprint/10064729/1/typestudy.pdf); [Morning Paper](https://blog.acolyer.org/2017/09/19/to-type-or-not-to-type-quantifying-detectable-bugs-in-javascript)

### Inferences
- For a front-end-only app, three classes dominate: (1) persistence failure and bad persisted data (quota, Safari eviction, corrupt or old-schema JSON in localStorage or the URL), (2) unhandled error paths (empty catch, missing await), and (3) device limits (canvas area/memory, WebGL context loss). All three are invisible in desktop-Chrome happy-path testing.
- Persisted state needs a schema version and a migration path. The falsehood "the data I read back is what this version of the code wrote" is the JS equivalent of the backward-compatibility and schema-evolution classes.
- AI bug patterns ("Missing Corner Case", "Misinterpretation") match the human falsehood lists closely. The AI writes the typical case and does not list the edges unless prompted with an explicit edge-case checklist.

### Gaps
- No single study gives the relative frequency of all these classes in front-end apps. The frequency evidence is spread across separate studies: JS DOM bugs, distributed-systems error handling, C/C++ concurrency, LLM bug patterns.
- Not covered with primary sources here: WebGL context loss in three.js, the N+1 / O(n²) performance-cliff literature, idempotency/double-submit incident studies, and data-migration failure studies. These are known classes, but no source for them was gathered this session.
- **Roast log.**
  - **Roast 1 (after first pass: falsehoods list, type study, Lu 2008, Google mutation testing):** Too generic and mostly from server/C++ studies. There was no front-end evidence, no evidence about AI-specific bugs, and nothing about the user's real stack (localStorage, canvas). Error handling was missing even though it may be the biggest class. → Round 2 searched for Yuan OSDI'14, Ocariza JS bugs, Safari ITP, localStorage quota, and the LLM bug taxonomy.
  - **Roast 2:** Still weak on (a) the AI-generated *tests* problem, (b) evidence that better testing techniques actually help, (c) async-specific facts in JS, and (d) canvas limits for the three.js/canvas app. → Round 3 searched for LLM test oracles (fetched Konstantinou et al.), PBT effectiveness, metamorphic testing, Node unhandled rejections, and iOS canvas limits.
  - **Residual gaps after round 3:** listed above (WebGL context loss, N+1, idempotency, migration studies, and a unified frequency ranking).

## Key Question 2: Empirical bug studies (JS/TS types, concurrency, production failures, front-end)

### Takeaway
The findings repeat across studies. Static types catch about 15% of JS bugs, client-side JS bugs are mostly DOM-interaction bugs (65%), concurrency bugs are about one-third order violations and mostly need only a few ordered accesses to trigger, and catastrophic production failures come overwhelmingly (92%) from mishandled, explicitly signaled errors.

### Cited Findings
- TypeScript/Flow detect about 15% of public JS bugs (CI 11.5–18.5%) — [Gao et al. ICSE'17](https://discovery-pp.ucl.ac.uk/id/eprint/10064729/1/typestudy.pdf)
- 65% of client-side JS faults are DOM-related, and 80% of the highest-impact faults are DOM-related (317 reports) — [Ocariza ESEM'13](https://people.ece.ubc.ca/amesbah/resources/papers/frolin-esem13.pdf). The TSE version adds that most faults come from mistakes in the JS code itself, not in server code — [TSE'16](https://people.ece.ubc.ca/amesbah/resources/papers/frolin-tse16.pdf)
- 105 concurrency bugs: about 1/3 of non-deadlock bugs are order violations, 34% involve multiple variables, 92% can be triggered by ordering 4 or fewer accesses, and fixes were often wrong the first time — [Lu et al. ASPLOS'08](https://www.cs.columbia.edu/~junfeng/08fa-e6998/sched/readings/concurrency-bugs.pdf)
- 92% of catastrophic failures come from mishandling non-fatal errors, and in 58% simple tests of the error-handling code would have caught them — [Yuan et al. OSDI'14](https://www.usenix.org/conference/osdi14/technical-sessions/presentation/yuan)
- LLM-generated code: Missing Corner Case is 15.27% and Misinterpretation 20.77% of bug labels — [Tambon et al.](https://arxiv.org/html/2403.08937v2)

### Inferences
- The "small number of orderings" result (Lu) and the "simple tests of error handlers" result (Yuan) both suggest that cheap, targeted tests can catch a large share of severe bugs, if they cover error paths and forced orderings and not only the happy path.
- Adopting TypeScript is worth doing but covers only about 15%. Most bugs need tests that check behaviour against the spec.

### Gaps
- No found study of bugs specific to localStorage, URL state, or three.js apps. Frequency for that stack has to be inferred.
- Python/web-app bug-type studies were not gathered this session.

## Key Question 3: Testing gaps that let these through, and the evidence for better techniques

### Takeaway
Coverage is a weak proxy for whether tests catch bugs. Flaky tests come mostly from async waits. LLM-generated tests tend to encode the code's *current* behaviour, bugs included. Mutation testing, property-based/metamorphic testing and explicit tests of error paths have measurable evidence of catching what example-based happy-path tests miss.

### Cited Findings
- **Coverage ≠ effectiveness:** once suite size is controlled for, the correlation between coverage and mutation-kill effectiveness is low to moderate. Stronger coverage criteria (decision, MC/DC) add no insight. Coverage "should not be used as a quality target" (ICSE 2014 Distinguished Paper) — [Inozemtseva & Holmes](https://cs.ubc.ca/~rtholmes/papers/icse_2014_inozemtseva.pdf); [Morning Paper](https://blog.acolyer.org/2014/10/21/coverage-is-not-strongly-correlated-with-test-suite-effectiveness/). A related study found the number of assertions correlates strongly with effectiveness — [arXiv 1611.07163](https://arxiv.org/pdf/1611.07163)
- **Mutation testing at Google:** Petrović & Ivanković (ICSE-SEIP 2018) describe mutation testing integrated into code review. After the feedback loop was improved, developers rated the surfaced mutants useful about 80% of the time, up from 20%. The 2021 follow-up covers almost 17M mutants and mutates only changed lines — [Google Research](https://research.google/pubs/state-of-mutation-testing-at-google/); [TSE 2021 PDF](https://homes.cs.washington.edu/~rjust/publ/practical_mutation_testing_tse_2021.pdf)
- **Flaky tests:** Luo et al. (FSE 2014) studied 201 fix commits in 51 Apache projects. Top causes: Async Wait about 45%, Concurrency about 20%, Test Order Dependency about 12%. 34% of async-wait flaky tests used plain sleeps, and 54% were fixed with waitFor-style constructs — [Luo et al. PDF](https://huang.isis.vanderbilt.edu/cs8395/paper/flakytest.pdf); [JS flaky-test study](https://arxiv.org/pdf/2207.01047). A UI-test study replicated Async Wait as the top cause at 45.1% of 235 tests, while a SAP HANA study found the ranking depends on the test target — [arXiv 2602.03556](https://arxiv.org/pdf/2602.03556)
- **AI-generated tests assert buggy behaviour:** Konstantinou, Degiovanni & Papadakis (24 Java repos) concluded that LLM test generation "mainly captures actual program behaviour". When asked to judge whether a correct assertion is correct, the LLM's accuracy fell from about 41–46% (correct code) to about 32–37% (buggy code). Overall oracle classification accuracy was below 50%. Renaming tests and variables to meaningless names cut accuracy by up to 16 points. LLM oracles still beat EvoSuite slightly on mutation score (about 18–20% vs about 17%) — [arXiv 2410.21136](https://arxiv.org/html/2410.21136v1)
- Design choices in LLM test generators can make things worse "by validating bugs in the generated test suite" — [arXiv 2412.14137](https://arxiv.org/html/2412.14137v1)
- A 2026 preprint blind-spot analysis of 14,320 LLM-generated tests found 15.6% had incorrect assertions ("wrong-oracle failures"), and noted coverage does not establish oracle correctness. Treat as preliminary, from search snippet only — [arXiv 2610.32548](https://arxiv.org/pdf/2610.32548)
- Prompting strategy affects oracle quality more than the choice of LLM — [arXiv 2601.05542](https://arxiv.org/html/2601.05542v1)
- **Property-based testing evidence:** a TOSEM 2025 study on 40 Python projects found that each property-based test killed about 50× as many mutants as the average unit test, mostly within the first 20 generated inputs (from search snippet; verify before quoting) — [crossref 10.1145/3764068](https://api.crossref.org/works/10.1145%2F3764068). Agentic PBT (Maaz, DeVoe, Hatfield-Dodds, Carlini) ran LLM-written Hypothesis tests on 100 Python packages. 56% of its bug reports were valid bugs and 32% were valid and worth reporting — [arXiv 2510.09907](https://arxiv.org/html/2510.09907v1). Goldstein et al. (ICSE 2024) interviewed practitioners who use PBT for complex components and who want more visible feedback on how effective it is — [ICSE'24](https://cis.upenn.edu/~bcpierce/papers/icse24-pbt-in-practice)
- **Metamorphic properties:** these check relations across inputs and outputs (for example `decode(encode(x)) == x`), so the test needs no exact expected value. In John Hughes's experiment, metamorphic properties found 90% of the bugs injected into a BST implementation — [Hillel Wayne](https://hillelwayne.com/post/metamorphic-testing/); [InfoQ PBT guide](https://www.infoq.com/news/2020/02/property-based-testing-guide)
- **Error-path testing:** 58% of catastrophic failures were catchable by simple tests of error-handling code — [Yuan et al.](https://www.usenix.org/conference/osdi14/technical-sessions/presentation/yuan)

### Inferences
- Concrete properties for this app (fast-check in JS): (1) round trip, `deserialize(serialize(state)) ≈ state` for URL and localStorage state, including Unicode names, empty arrays and very large layouts; (2) old-version state still loads (migration property); (3) `parse` never throws on arbitrary strings, fuzzing hash/query input; (4) geometry invariants such as non-negative areas and transforms that compose to identity.
- Failure-injection tests: stub `localStorage.setItem` to throw `QuotaExceededError`, return `null` or corrupt JSON from `getItem`, reject fetches, and simulate canvas sizes above 16.7M px. Each of these targets a class that happy-path tests never exercise.
- When an AI writes tests, ask for tests derived from the spec or requirements *before* showing it the implementation, give tests descriptive names, and run mutation testing (for example StrykerJS) to see whether the assertions are real. This responds to the evidence that LLMs mirror the code's current behaviour.
- Replace `sleep` in tests with event- or condition-based waits (the waitFor-style fix used in 54% of async-wait fixes).

### Gaps
- No study of mutation scores for typical front-end vanilla-JS suites was found.
- Contract testing (Pact etc.) evidence was not gathered. It matters less for a front-end-only app.
- Fuzzing evidence for browser-app input parsing (as opposed to native code) was not gathered.
- The 2025–2026 PBT and LLM-test preprints were read from abstracts or snippets only (except arXiv 2410.21136 and 2403.08937, which were fetched). Their exact numbers should be checked before they are quoted in a final report.
