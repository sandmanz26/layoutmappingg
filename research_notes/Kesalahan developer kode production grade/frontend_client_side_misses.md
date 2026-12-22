# Front-end / Client-side Production Misses (SPA, vanilla JS, localStorage, URL state, canvas, three.js/WebGL)

Scope: what breaks after "works on my machine" in browser-only apps. This note does not cover backend incidents, XSS or token security, general edge cases, or testing, because other notes cover those. Research was done in December 2026 in 2 rounds: a first pass, then a roast, then a gap-filling round (see the last section).

Code snippets are illustrative fix patterns derived from the cited sources. They are not quoted from those sources unless stated.

---

## 1. Persisted client state (localStorage/IndexedDB, URL-encoded state, share links)

### Takeaway
Persisted client data is the database you cannot migrate centrally. It gets deleted by the browser (Safari's 7-day cap and quota eviction), it throws when full, it races across tabs, and it is read by newer code versions. State in URLs is cut short by servers, CDNs and proxies long before browsers hit their own limits. Every read must be versioned, validated and wrapped in try/catch, and every write must handle failure.

### Cited Findings
- **Safari's 7-day cap:** WebKit's ITP "7-Day Cap on All Script-Writeable Storage" deletes all script-writable storage for a site after 7 days of Safari use without user interaction (click, tap, keyboard) on that site. Covered storage: IndexedDB, LocalStorage, Media keys, SessionStorage, Service Worker registrations and cache — [Didomi summary of WebKit announcement](https://docs.didomi.io/releases-and-announcements/announcements/apple-implements-7-day-cap-on-script-writable-storage); [Simo Ahava](https://www.simoahava.com/privacy/first-party-cookies-webkit-revisited/). A WebKit maintainer confirmed the policy applies to all script-writable storage types when ITP is enabled — [WebKit Bugzilla 211775](https://bugs.webkit.org/show_bug.cgi?id=211775). Developers reported real data loss; one disabled "Prevent cross-site tracking" because of it — [WebKit Bugzilla](https://bugs.webkit.org/show_bug.cgi?id=211775).
  - Conflict: whether home-screen web apps are exempt is unsettled. A 2020 Bugzilla report argued they should be, but other developers say installed apps are affected too — [WebKit Bugzilla 209501/209563](https://bugs.webkit.org/show_bug.cgi?id=209563).
- **Quota and eviction:** MDN says Web Storage is capped at 10 MiB on all browsers, and that private-browsing quotas differ and data is usually deleted when the session ends — [MDN Storage quotas and eviction criteria](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria). Web.dev and many secondary sources cite about 5 MB — [web.dev storage-for-the-web](https://web.dev/articles/storage-for-the-web). (Conflict: 5 MB vs 10 MiB. Do not hard-code either figure.)
- **WebKit storage behaviour:** When a limit is hit, "the storage operation that requires space will fail, and a QuotaExceededError exception will be thrown". Since Safari 17 there is an overall quota across origins, and reaching it can trigger eviction (automatic deletion not initiated by the user or the site) — [WebKit blog, Updates to Storage Policy](https://webkit.org/?p=14403).
- **Old private-mode trap:** Older Safari threw QuotaExceededError on *any* `localStorage.setItem` in private mode, so unguarded `setItem` crashed the app — [WebKit Bugzilla 157010](https://bugs.webkit.org/show_bug.cgi?id=157010).
- **IndexedDB is not reliable either:** In Safari 14.1 / iOS 14.6 the first `indexedDB.open()` on a page could hang in "pending" forever, with no events fired. A reload fixed it, and a workaround package (`safari-14-idb-fix`) was published — [WebKit Bugzilla 226547](https://bugs.webkit.org/show_bug.cgi?id=226547); [The Register](https://www.theregister.com/2021/06/16/apple_safari_indexeddb_bug); [npm safari-14-idb-fix](https://www.npmjs.com/package/safari-14-idb-fix).
- **Multi-tab races:** localStorage has only `getItem` and `setItem`, with no atomic compare-and-set. A "refresh in progress" flag is not a real lock, and a crashed tab can leave it stuck — [OpenReplay, token refresh race / Web Locks](https://blog.openreplay.com/ja/token-refresh-race-web-locks-api-修正/). Chromium WPT notes that "localStorage is racy when there are multiple instances" — [Chromium WPT change](https://chromium.googlesource.com/external/w3c/web-platform-tests/+/refs/tags/merge_pr_36951). Firefox bug 1740144 tracks a race between localStorage.getItem and BroadcastChannel — [Mozilla Bugzilla 1740144](https://bugzilla.mozilla.org/show_bug.cgi?id=1740144).
- **Web Locks fix:** The Web Locks API lets a tab or worker acquire a lock, do work, then release it. The lock is released automatically if the holder dies. It has been available across browsers since March 2022 and works only in secure contexts — [MDN Web Locks API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API).
- **URL length, browsers:** Chromium caps URLs at 2 MB at its IPC boundary. Firefox's standard limit is 1 MB, but history and bookmarks have a stricter 2,000-character limit — [Simon Willison, Browser URL size limits investigation, Dec 2025](https://feeds.simonwillison.net/2025/Dec/23/url-limits-investigation/). Safari figures conflict across secondary sources (~80,000 vs ~8,000 characters) — [Baeldung](https://www.baeldung.com/cs/max-url-length); [Microsoft IEInternals (legacy IE 2,083)](https://learn.microsoft.com/en-us/archive/blogs/ieinternals/url-length-limits).
- **URL length, infrastructure (the real bottleneck):** Cloudflare's connection-limits doc says 16 KB, while its 414 page says it generates a 414 when the URI exceeds 32 KB (the two docs conflict) — [Cloudflare connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/); [Cloudflare error 414](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/4xx-client-error/error-414). The AWS ALB URL limit is 8,192 bytes, and the Apache default request line is about 8 KB (8,190 bytes) — [DZone](https://dzone.com/articles/tips-to-handle-request-response-size-more-than-8k); [MDN 414](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/414). The HTTP spec sets no maximum and recommends supporting at least 8,000 octets — [MDN 414 / RFC 9110 as summarized](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status/414).

### Inferences
- **Fix pattern: a versioned, validated, fail-safe store.** This covers corrupted or partial JSON, schema drift across deploys, quota errors and private mode:

```js
// BUG: trusts storage blindly; crashes on corrupt JSON / old schema / quota
const state = JSON.parse(localStorage.getItem('app'));      // null or throws
state.items.forEach(render);                               // TypeError on old shape
localStorage.setItem('app', JSON.stringify(big));          // QuotaExceededError -> uncaught

// FIX
const KEY = 'app', VERSION = 3;
const migrations = {                       // run in order: v1->v2, v2->v3
  1: s => ({ ...s, items: s.list ?? [], version: 2 }),
  2: s => ({ ...s, items: s.items.map(i => ({ unit: 'cm', ...i })), version: 3 }),
};
function load() {
  let raw;
  try { raw = localStorage.getItem(KEY); } catch { return defaults(); } // storage disabled
  if (!raw) return defaults();
  try {
    let s = JSON.parse(raw);
    while ((s.version ?? 1) < VERSION) s = migrations[s.version ?? 1](s);
    return isValid(s) ? s : defaults();       // schema check (zod/hand-written)
  } catch (e) {
    report(e, { raw: raw.slice(0, 200) });    // observe corruption, never crash
    return defaults();
  }
}
function save(s) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...s, version: VERSION })); return true; }
  catch (e) { report(e); showToast('Could not save locally'); return false; } // quota/private
}
```

- Treat local storage as a cache, not a source of truth. Because of Safari's 7-day cap and eviction, anything the user cannot afford to lose needs an export/download option or server sync. Call `navigator.storage.persist()` where it helps (MDN documents persistent mode as excluded from eviction — [MDN](https://developer.mozilla.org/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)).
- **Multi-tab fix pattern:**

```js
// BUG: two tabs read-modify-write the same key -> last writer wins, data lost
const s = load(); s.items.push(x); save(s);

// FIX: serialize across tabs, and re-read inside the lock
await navigator.locks.request('app-state', async () => {
  const s = load(); s.items.push(x); save(s);
});
// and refresh in-memory state when another tab writes
addEventListener('storage', e => { if (e.key === KEY) state = load(); rerender(); });
```

- **URL-state fix pattern:** version the payload (`?v=2&s=...`), keep decoders for every old version forever (old share links are permanent contracts), compress it (e.g., CompressionStream/deflate + base64url), and enforce a budget of about 2,000 characters. Fall back to a server-stored short ID when it is over budget. Prefer `#fragment` over `?query` for large state, because the fragment is not sent to servers or CDNs (standard HTTP behaviour), which avoids 414s and logs. Messaging apps (WhatsApp/Slack/email) may also wrap or truncate long links — see Gaps.

```js
// BUG: atob/JSON.parse on an old or truncated link crashes the whole app
const state = JSON.parse(atob(location.hash.slice(1)));
// FIX
function decodeShare(hash) {
  try {
    const { v, d } = JSON.parse(b64urlDecode(hash));
    const decoder = DECODERS[v];             // DECODERS[1], [2], ... kept forever
    return decoder ? decoder(d) : null;
  } catch { return null; }                   // show "link is invalid/expired" UI
}
```

### Gaps
- I found no authoritative per-messaging-app truncation limits (WhatsApp, Telegram, Slack, SMS). Test empirically.
- Whether ITP's 7-day cap currently applies to home-screen PWAs in iOS 18/19/26 could not be confirmed against a 2026 primary source.
- Exact current Safari URL limit: sources conflict.

---

## 2. WebGL / three.js / canvas

### Takeaway
GPU resources are not garbage-collected the way JS objects are. three.js requires explicit `dispose()`, browsers cap live WebGL contexts at about 16 and silently kill the oldest, contexts can be lost at any time (GPU reset, backgrounding, driver crash), and iOS Safari has hard canvas memory and area caps. Apps tested only on a desktop GPU with one canvas miss all of this.

### Cited Findings
- **three.js does not free GPU memory automatically.** Geometries, materials and textures must each be `dispose()`d. Shared resources should only be disposed when nothing uses them. `renderer.info.memory` may still show cached objects after cleanup without being a leak — [three.js manual: How to dispose of objects](https://threejs.org/manual/en/how-to-dispose-of-objects.html).
- **Texture leaks are the most common forum complaint.** The texture count stays high while any material still references it — [three.js forum](https://discourse.threejs.org/t/understanding-relationship-with-texture-dispose-and-webglrenderer-info-textures/51459); [three.js forum](https://discourse.threejs.org/t/help-cant-dispose-texture-and-free-up-renderer-memory-instead-dispose-geometries-works/33931). A maintainer's advice: if the official examples do not leak but your app does, the leak is in your code — [three.js forum](https://discourse.threejs.org/t/does-threejs-leak-memory/51054).
- **Context limits:** Chrome and WebKit cap live WebGL contexts at 16, and when exceeded "Too many active WebGL contexts. Oldest context will be lost." Firefox historically capped 16 per browser and 8 per principal, and other tabs consume the same budget — [WebKit commit: recycle older contexts](https://webkit.googlesource.com/WebKit/+/70e10861eb2fbd9d0862fd8702874c25ae5d8bfd%5E%21); [WebKit Bugzilla 156689](https://bugs.webkit.org/show_bug.cgi?id=156689); [Mozilla Bugzilla 790138](https://bugzilla.mozilla.org/show_bug.cgi?id=790138); [three.js forum](https://discourse.threejs.org/t/i-have-a-problem-in-warning-too-many-active-webgl-contexts-oldest-context-will-be-lost/41300). Real-world triggers include Zoom Web SDK video tiles, Plotly with 10 graphs per page, and ArcGIS 3.x using one context per layer — [Zoom devforum](https://devforum.zoom.us/t/too-many-active-webgl-contexts-and-all-videos-disappears-after-that/51620); [Plotly community](https://community.plotly.com/t/too-many-active-webgl-contexts/16379); [Esri community](https://community.esri.com/cs/discussion/comment/1409197).
- **Context loss handling:** You must call `event.preventDefault()` in `webglcontextlost`, or the context is not restorable. Then rebuild all GPU resources in `webglcontextrestored`. `WEBGL_lose_context` can simulate loss for testing — [Khronos wiki HandlingContextLost](https://wikis.khronos.org/webgl/HandlingContextLost); [Khronos WEBGL_lose_context](https://registry.khronos.org/webgl/extensions/WEBGL_lose_context); [MDN webglcontextrestored](https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/webglcontextrestored_event); [MDN WEBGL_lose_context](https://developer.mozilla.org/en-US/docs/Web/API/WEBGL_lose_context).
- **Max texture size varies (crowd-sourced):** On Android (WebGL2), 100% of reporting devices support ≥4096, about 79% ≥8192, about 39–47% ≥16384 and about 2% ≥32768. On iOS, about 100% support ≥8192 and about 98% ≥16384 — [web3dsurvey WebGL2 MAX_TEXTURE_SIZE](https://web3dsurvey.com/webgl2/parameters/MAX_TEXTURE_SIZE); [web3dsurvey WebGL1](https://web3dsurvey.com/webgl/parameters/MAX_TEXTURE_SIZE). (A preview snapshot gives much lower Android numbers, a conflict that is unresolved.)
- **iOS canvas memory cap:** "Total canvas memory use exceeds the maximum limit" — reported caps were 224 MB (iOS 12) and 384 MB in other reports. WebKit lowered the allowance from 448 to 224 MB in 2018. Safari keeps unreferenced canvases alive, and setting `width = height = 0` before dropping them frees memory — [Apple dev forums](https://developer.apple.com/forums/thread/112218); [WebKit Bugzilla 195325](https://bugs.webkit.org/show_bug.cgi?id=195325); [PQINA](https://www.pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/). A separate per-canvas area cap of 16,777,216 pixels (4096×4096) produces "Canvas area exceeds the maximum limit" — [PQINA](https://pqina.nl/blog/canvas-area-exceeds-the-maximum-limit/). There is no official Apple documentation of these limits.

### Inferences
- **dispose fix pattern:**

```js
// BUG: removing from scene does NOT free GPU memory; grows every reload/level
scene.remove(mesh);

// FIX: traverse and dispose geometry, material(s) and every texture slot
function disposeObject(root) {
  root.traverse(o => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
  root.removeFromParent();
}
// teardown of the whole view (SPA route change):
cancelAnimationFrame(rafId); disposeObject(scene);
renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
// verify in dev: console.log(renderer.info.memory) must plateau across N mount/unmount cycles
```

- **Context loss fix pattern:**

```js
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();               // without this it never comes back
  cancelAnimationFrame(rafId);
  showOverlay('Graphics reset, restoring…');
});
canvas.addEventListener('webglcontextrestored', () => {
  rebuildGpuResources();            // re-upload textures/buffers, recompile shaders
  hideOverlay(); rafId = requestAnimationFrame(loop);
});
// test it: renderer.getContext().getExtension('WEBGL_lose_context').loseContext();
```

- **devicePixelRatio cost:** pixel count scales with DPR², so DPR 3 is 9× the fragment work of DPR 1. Clamp it with `renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`. Size render targets and canvases against `gl.getParameter(gl.MAX_TEXTURE_SIZE)` and the iOS 16.7 MP area cap instead of assuming the desktop value. (Arithmetic inference, not from a cited benchmark.)
- Use one renderer and context per page (scissor/viewport for multiple views) instead of one canvas per widget, to stay under the 16-context cap.

### Gaps
- No primary source found that quantifies how often context loss happens in the field on mobile.
- No official Apple documentation for current (iOS 18–26) canvas memory caps.

---

## 3. Performance and memory (main thread, INP, leaks)

### Takeaway
Mobile is where front-ends fail. In 2025 only 48% of mobile origins passed all Core Web Vitals, and median mobile Total Blocking Time was about 1.9 s, which is 20× desktop. Long synchronous tasks, plus leaks from listeners and rAF loops that are never torn down, make the app feel broken even when nothing throws.

### Cited Findings
- **Core Web Vitals pass rates:** mobile CWV pass rate rose from 36% in 2023 to 44% in 2024 and 48% in 2025. Desktop was 56% in 2025 — [Web Almanac 2025 Performance](https://almanac.httparchive.org/en/2025/performance).
- **INP 2025:** mobile 77% good / 21% needs improvement / 3% poor. Desktop 97% good — [Web Almanac 2025 Performance](https://almanac.httparchive.org/en/2025/performance).
- **TBT 2025:** median mobile TBT was 1,916 ms, up 58% from 1,209 ms in 2024. Median desktop TBT was 92 ms. At the mobile 90th percentile it was 7,555 ms — [Web Almanac 2025 Performance](https://almanac.httparchive.org/en/2025/performance).
- **LCP good:** 62% mobile and 74% desktop. **CLS good:** 81% mobile and 72% desktop — [Web Almanac 2025](https://almanac.httparchive.org/en/2025/performance).
- **CrUX context:** about 87% of origins had good INP in the Feb 2026 CrUX release. This is a different methodology from the Almanac — [CrUX release notes](https://developer.chrome.com/docs/crux/release-notes).
- **Fixing long tasks:** break up long loops with `scheduler.yield()`, checking a deadline. It prioritizes the continuation over new tasks, unlike `setTimeout`. Support: Chrome 129, Firefox 142, **not Safari**, so a setTimeout fallback is needed — [web.dev Optimize long tasks](https://web.dev/articles/optimize-long-tasks); [Chrome: use scheduler.yield](https://developer.chrome.com/blog/use-scheduler-yield); [Chrome: Break up long tasks](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/break-up-long-tasks).

### Inferences
- **Long-task fix pattern:**

```js
// BUG: 50k-item loop blocks input for seconds on a mid-range phone
items.forEach(processAndRender);

// FIX: yield every ~50ms (Safari has no scheduler.yield -> fallback)
const yieldToMain = () => globalThis.scheduler?.yield?.() ??
  new Promise(r => setTimeout(r, 0));
async function processAll(items) {
  let deadline = performance.now() + 50;
  for (const it of items) {
    processAndRender(it);
    if (performance.now() > deadline) { await yieldToMain(); deadline = performance.now() + 50; }
  }
}
```

- **Leak and teardown pattern** for vanilla SPA "views": listeners on `window` or `document`, `setInterval`, `ResizeObserver` and rAF loops all outlive the DOM they were made for. Bind them all to one `AbortController`:

```js
// BUG: every route visit adds another resize listener + another rAF loop
function mountView() {
  window.addEventListener('resize', onResize);
  (function loop() { draw(); requestAnimationFrame(loop); })();   // never stops
}
// FIX
function mountView() {
  const ac = new AbortController(); let raf;
  window.addEventListener('resize', onResize, { signal: ac.signal });
  const ro = new ResizeObserver(onResize); ro.observe(el);
  const loop = () => { draw(); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => document.hidden ? cancelAnimationFrame(raf)
     : (raf = requestAnimationFrame(loop)), { signal: ac.signal });
  return () => { ac.abort(); ro.disconnect(); cancelAnimationFrame(raf); }; // unmount
}
```

- **Layout thrashing:** interleaving `el.offsetHeight` reads with style writes in a loop forces synchronous layout on each iteration. Batch all reads, then all writes (or write inside rAF). This is standard guidance; I did not fetch a dedicated source in this round (see Gaps).
- The TBT jump (+58% year over year on mobile) suggests sites are adding more JS faster than devices improve. Test on a throttled mid-range Android profile, not a developer MacBook.

### Gaps
- I found no large-scale stat on how common event-listener or rAF leaks are in production. Evidence is anecdotal or forum-based.
- Layout thrashing and forced-reflow costs were not sourced this round.

---

## 4. Browser and device diversity (iOS Safari, viewport, IME, locale, input)

### Takeaway
Bugs in this group only show up for specific users: Japanese, Chinese or Korean IME typists, German or Indonesian decimal-comma users, iPhone users with collapsing toolbars. They rarely show up in the developer's own setup, so they reach production unnoticed.

### Cited Findings
- **100vh on mobile:** `vh` does not change as dynamic toolbars (address bar) appear and disappear, so `100vh` elements bleed out of the viewport. The fix is `svh` (small, toolbar shown), `lvh` (large) and `dvh` (dynamic), which are now available in all three engines — [web.dev viewport units](https://web.dev/blog/viewport-units).
- **IME and Enter-to-submit:** Safari can dispatch the Enter `keydown` that confirms IME conversion after `compositionend`, with `isComposing === false`, so naive handlers submit half-typed CJK text. The recommended guard combines `isComposing`, `keyCode === 229` and a short window after `compositionend` — [Chrome: IME-safe enter-to-submit](https://developer.chrome.com/docs/modern-web-guidance/guides/forms/ime-safe-enter-submit); [WebKit Bugzilla 165004](https://bugs.webkit.org/show_bug.cgi?id=165004). WordPress hit the same issue — [WordPress Trac 45371](https://core.trac.wordpress.org/ticket/45371). Gutenberg as well — [Gutenberg #45605](https://github.com/WordPress/gutenberg/issues/45605).
- **Decimal separators:** `parseFloat('0,01')` returns 0, not 0.01 — [David Walsh, valueAsNumber](https://davidwalsh.name/input-valueasnumber). Browsers differ in how `<input type=number>` accepts comma vs dot by locale (Firefox uses the locale; Chrome parses differently). Use `valueAsNumber` instead of `parseFloat` — [Mozilla Bugzilla 1199665](https://bugzilla.mozilla.org/show_bug.cgi?id=1199665); [Mozilla Bugzilla 1253606](https://bugzilla.mozilla.org/show_bug.cgi?id=1253606); [Mozilla Bugzilla 1197113 (dot treated as grouping separator)](https://bugzilla.mozilla.org/show_bug.cgi?id=1197113).

### Inferences
```js
// BUG: submits mid-composition for JP/CN/KR users on Safari
input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
// FIX
let lastCompositionEnd = 0;
input.addEventListener('compositionend', () => { lastCompositionEnd = performance.now(); });
input.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return;
  if (e.isComposing || e.keyCode === 229 || performance.now() - lastCompositionEnd < 50) return;
  submit();
});

// BUG: "2,5" (id-ID/de-DE user) -> 2 ; "1.234,5" -> 1.234
const width = parseFloat(textInput.value);
// FIX: use number inputs' valueAsNumber, or parse with the user's locale explicitly
const n = numberInput.valueAsNumber;           // NaN if empty/invalid -> validate!
function parseLocaleNumber(str, locale = navigator.language) {
  const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
  const group = parts.find(p => p.type === 'group')?.value ?? ',';
  const dec = parts.find(p => p.type === 'decimal')?.value ?? '.';
  return Number(str.trim().replaceAll(group, '').replace(dec, '.'));
}
```
- CSS: `height: 100vh; height: 100dvh;` (fallback first). Use `svh` for modals or hero sections that must never hide under the toolbar.
- **Touch vs mouse:** use Pointer Events (`pointerdown/move/up` plus `setPointerCapture`) and CSS `touch-action: none` on drawing or 3D canvases, otherwise the page scrolls or zooms while the user drags. This is standard platform guidance, but it was not sourced this round (see Gaps).

### Gaps
- Pointer/touch-event pitfalls, `touch-action`, iOS double-tap zoom and the `-webkit-` quirks were not sourced this round.
- Whether WebKit bug 165004 (IME ordering) is fixed in Safari 18–26 was not verified.

---

## 5. Deploys, caching and service workers (users stuck on old or broken versions)

### Takeaway
The deploy is not finished when the server updates. Users' open tabs, cached HTML and service workers keep running old code against new assets or APIs. Deleted hashed chunks produce ChunkLoadErrors, and a buggy service worker can trap users on a broken version until a replacement worker is deployed at the same URL.

### Cited Findings
- **Buggy service workers persist:** A buggy worker may mishandle `fetch` (blank pages) or cache HTML so aggressively that returning visitors keep stale markup. The browser keeps running it until it is replaced — [Chrome/Workbox: Removing buggy service workers](https://developer.chrome.com/docs/workbox/remove-buggy-service-workers).
- **Recovery:** Deploy a no-op worker at the **same URL** (a different URL leaves the buggy one running) with `skipWaiting()` and **no fetch handler**, optionally reloading clients on activate. Keep one tested and ready. `Clear-Site-Data: "storage"` can unregister workers, but it wipes all origin storage (localStorage and IndexedDB too), does not clear the HTTP cache, and has incomplete support — [Chrome/Workbox](https://developer.chrome.com/docs/workbox/remove-buggy-service-workers).
- A Mozilla bug notes that a site that pushes a broken worker may be unable to update it, which can effectively brick the site — [Mozilla Bugzilla 1267733](https://bugzilla.mozilla.org/show_bug.cgi?id=1267733). In one developer's account, the update check for the worker returned 404, so the old worker stayed alive serving cache — [DEV: I broke the refresh button](https://dev.to/tvanantwerp/i-broke-the-refresh-button-dealing-with-a-rogue-service-worker-m2m).
- **ChunkLoadError / version skew:** An open tab running the old build requests a chunk that the new deploy deleted. Retrying cannot fix it. Fixes: keep old assets for a while, serve `index.html` with `Cache-Control: no-cache`, and catch the error and prompt a reload — [Sentry: Fixing ChunkLoadErrors](https://sentry.io/answers/chunk-load-errors-javascript); [Rollbar](https://rollbar.com/?p=4497); [OpenReplay: failed fetch dynamic import](https://blog.openreplay.com/fix-failed-fetch-dynamic-import/). A `.js` request that returns 200 with `text/html` points to an SPA fallback rewrite, not version skew — [OpenReplay](https://blog.openreplay.com/fix-failed-fetch-dynamic-import/).
- **Real fix on record:** A CloudFront/S3 site showed blank pages to returning visitors because bundle names were not hashed and S3 sent no Cache-Control, so browsers cached old files for months. The fix was hashed filenames plus invalidation — [GitHub PR live-resume #149](https://github.com/guilhermeborgesbastos/live-resume/pull/149). Uptime monitors miss this, because the server still returns HTTP 200 for a blank page — [DEV: 5 things uptime monitors miss](https://dev.to/samreid/the-5-things-traditional-uptime-monitors-miss-and-how-to-catch-them-315m).
- **Real postmortem — a front-end bug took down an API (Cloudflare, Sept 12 2025):** A dashboard React `useEffect` "mistakenly included a problematic object in its dependency array". The object was recreated on every render, so the Tenant Service API call fired "many times during a single dashboard render instead of just once", with retries on failure. Combined with a service update, this overloaded the Tenant Service (which handles API authorization) and caused 5xx errors across the dashboard and many APIs for about 75 minutes (17:57–19:12 UTC). Remediations: random delays (jitter) on retries, a thundering-herd hotfix, metadata marking retry vs new request, more capacity and alerting, and automated rollback — [Cloudflare blog postmortem](https://blog.cloudflare.com/deep-dive-into-cloudflares-sept-12-dashboard-and-api-outage/); [The Register](https://www.theregister.com/2025/09/18/cloudflare_ddosed_itself/).
- Caveat: a widely shared DEV "postmortem" about deleted bundles is explicitly a *composite/illustrative* story, not a real incident — [DEV composite postmortem](https://dev.to/linkbruno/postmortem-the-deploy-deleted-last-weeks-javascript-bundles-and-cached-pages-kept-asking-for-them-393b).

### Inferences
```js
// BUG: lazy route after a deploy -> old hash 404 -> white screen, error swallowed
const mod = await import('./editor.js');
// FIX: detect version skew once and reload (guard against reload loops)
async function safeImport(loader) {
  try { return await loader(); }
  catch (e) {
    if (!sessionStorage.getItem('reloaded-for-skew')) {
      sessionStorage.setItem('reloaded-for-skew', '1'); location.reload();
    }
    report(e); throw e;
  }
}
// Vite also emits 'vite:preloadError' on window for this case.

// BUG (front-end self-DDoS, Cloudflare-style): retry immediately in a loop, no jitter
async function fetchOrg() { while (true) { try { return await api(); } catch {} } }
// FIX: bounded exponential backoff with full jitter, and dedupe in-flight requests
async function withRetry(fn, max = 4) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) { if (i >= max) throw e; await new Promise(r => setTimeout(r, Math.random() * 2 ** i * 500)); }
  }
}
```
- Cache policy for a static SPA: `index.html` → `Cache-Control: no-cache`; `/assets/*.[hash].js` → `max-age=31536000, immutable`; never delete the previous one or two builds' assets on deploy. Keep the service worker URL fixed (`/sw.js`), served with `no-cache`, and have the app show an "update available, reload" prompt.
- AI-generated SPAs often add a service worker for "PWA" support without an update strategy. Do not add one unless offline support is a requirement.

### Gaps
- No public, formal postmortem from a large company specifically about a service worker bricking users was found. The evidence is the Chrome docs, Mozilla bugs and individual developer accounts.

---

## 6. Accessibility misses as production bugs

### Takeaway
On WebAIM's automated checks, about 95% of the top million home pages fail WCAG, and six simple error types make up 96% of detected errors. These are production bugs: a button with no accessible name cannot be used by a screen-reader user, and a missing label is a broken form.

### Cited Findings
- WebAIM Million 2025 (Feb 2025 data): 94.8% of home pages had detected WCAG 2 failures (95.9% in 2024), with an average of about 51 errors per page (down 10.3% from 56.8) — [WebAIM Million 2025](https://webaim.org/projects/million/2025).
- Top failures by share of pages: low-contrast text 79.1%, missing alt text 55.5%, missing form labels 48.2%, empty links 45.4%, empty buttons 29.6%, missing document language 15.8%. Together these account for 96% of detected errors — [WebAIM Million 2025](https://webaim.org/projects/million/2025).
- ARIA: 79.4% of pages use ARIA (about 106 attributes on average). Pages with ARIA averaged 57 errors vs 27 without. WebAIM cautions this is a correlation driven by page complexity — [WebAIM Million 2025](https://webaim.org/projects/million/2025).
- Automated tools cannot detect all failures: "Absence of detected errors does not indicate that a page is accessible or conformant." — [WebAIM Million 2025](https://webaim.org/projects/million/2025).

### Inferences
```html
<!-- BUG: icon-only button / div-button / unlabeled input (typical AI-generated UI) -->
<div class="btn" onclick="save()"><svg>…</svg></div>
<input placeholder="Width (cm)">
<!-- FIX -->
<button type="button" aria-label="Save layout" onclick="save()"><svg aria-hidden="true">…</svg></button>
<label for="w">Width (cm)</label><input id="w" inputmode="decimal">
```
- Canvas and WebGL content is invisible to assistive tech. Provide a parallel DOM or text description, keyboard controls for the canvas, and `<html lang>`. Add axe-core to CI to catch the "big six", then do manual keyboard and screen-reader passes, since automation does not catch everything.
- Prefer native elements over ARIA. The ARIA/error correlation suggests misused ARIA adds risk.

### Gaps
- I could not verify a primary source for the "automated tools catch ~30–40% of WCAG issues" figure that circulates in vendor blogs.

---

## 7. Front-end observability (errors that nobody sees)

### Takeaway
A front-end error happens on the user's device. Without a global handler that ships it somewhere, the team never learns about it. Server logs and uptime checks still show 200 OK while users see a white screen. Cross-origin scripts without `crossorigin` and CORS headers report only an opaque "Script error.", and unhandled promise rejections need their own listener.

### Cited Findings
- Errors from cross-origin scripts reach `window.onerror` as "Script error." with no details unless the `<script>` has `crossorigin="anonymous"` **and** the file is served with `Access-Control-Allow-Origin` — [Sentry: What is Script error](https://blog.sentry.io/what-is-script-error/); [Rollbar docs](https://docs.rollbar.com/docs/unknown-script-error). If the attribute is present but the CORS header is missing, Firefox won't execute the script — [Sentry forum / search summary](https://forum.sentry.io/t/microsoft-edge-14-crossorigin-attribute-issue-woes/684).
- Promise errors are captured only by the `unhandledrejection` listener — [Raygun docs](https://raygun.com/documentation/language-guides/javascript/crash-reporting/script-errors/); [Sentry legacy SDK docs](https://docs.sentry.io/platforms/javascript/legacy-sdk/install/).
- HTTP uptime monitoring cannot detect blank or partial renders, because the server still returns 200 — [DEV: 5 things uptime monitors miss](https://dev.to/samreid/the-5-things-traditional-uptime-monitors-miss-and-how-to-catch-them-315m).
- Cloudflare's postmortem lists missing request metadata (retry vs new) as a factor that made the client-side loop harder to see — [Cloudflare postmortem](https://blog.cloudflare.com/deep-dive-into-cloudflares-sept-12-dashboard-and-api-outage/).

### Inferences
```js
// BUG: async errors and rejections vanish; user sees a frozen UI, team sees nothing
btn.onclick = async () => { const d = await load(); render(d); };   // rejection -> console only

// FIX (minimal, no vendor): report both channels with build version + context
const BUILD = '__BUILD_SHA__';
function report(err, extra = {}) {
  const body = JSON.stringify({ msg: String(err?.message ?? err), stack: err?.stack,
    build: BUILD, url: location.href.slice(0, 500), ua: navigator.userAgent, ...extra });
  navigator.sendBeacon?.('/err', body) || fetch('/err', { method: 'POST', body, keepalive: true });
}
addEventListener('error', e => report(e.error ?? e.message, { src: e.filename, line: e.lineno }));
addEventListener('unhandledrejection', e => report(e.reason, { kind: 'unhandledrejection' }));
// + resource load failures (404 chunk/CDN): listen in capture phase
addEventListener('error', e => { if (e.target?.src || e.target?.href) report('resource', { res: e.target.src || e.target.href }); }, true);
```
- Upload source maps to the tracker privately instead of publishing them, so minified stacks become readable. Tag every error with the build SHA, so version-skew errors (section 5) can be told apart from real regressions. Sample and rate-limit, so an error loop does not itself become the Cloudflare-style retry flood.
- A front-end-only app with no backend still needs a sink (Sentry, Bugsnag or a free-tier collector) or an in-app "copy debug report" button. Otherwise every bug report is "it doesn't work".

### Gaps
- **I found no rigorous primary study quantifying what share of front-end errors go unreported or unnoticed.** Claims that "most front-end errors go unseen" are vendor assertions, not measured. Treat this as reasoning (errors happen on client devices with no default reporting), not a statistic.

---

## 8. Roast and iteration log

### Takeaway
After round 1, the catalog leaned on docs and forum threads, had few real incidents, and was weak on GPU limits, multi-tab coordination, IME/locale and the observability evidence. Round 2 added the Cloudflare useEffect postmortem, WebGL context caps, texture-size distribution, IME and decimal-comma bugs, Web Locks and the Safari IndexedDB bug. It also found that the most-shared "bundle deletion postmortem" was fiction (a composite story).

### Cited Findings
- **Roast of round 1 (self-critique):**
  1. *"Incidents" were mostly how-to guides.* There was no real postmortem showing front-end code causing an outage. Round 2 found Cloudflare's Sept 2025 postmortem — [Cloudflare](https://blog.cloudflare.com/deep-dive-into-cloudflares-sept-12-dashboard-and-api-outage/) — and flagged the DEV "postmortem" as a composite — [DEV](https://dev.to/linkbruno/postmortem-the-deploy-deleted-last-weeks-javascript-bundles-and-cached-pages-kept-asking-for-them-393b).
  2. *WebGL coverage was only "call dispose()".* It missed the 16-context cap and device texture limits. Round 2 added [WebKit commit](https://webkit.googlesource.com/WebKit/+/70e10861eb2fbd9d0862fd8702874c25ae5d8bfd%5E%21) and [web3dsurvey](https://web3dsurvey.com/webgl2/parameters/MAX_TEXTURE_SIZE).
  3. *"Multiple tabs" was hand-waved.* Round 2 added a concrete lock primitive — [MDN Web Locks](https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API).
  4. *Browser diversity was only about viewport.* It ignored non-English or non-US users, which matters for an Indonesian user base (comma decimals) — [Mozilla 1199665](https://bugzilla.mozilla.org/show_bug.cgi?id=1199665); [Chrome IME guide](https://developer.chrome.com/docs/modern-web-guidance/guides/forms/ime-safe-enter-submit).
  5. *It assumed IndexedDB is the "robust" alternative to localStorage.* Round 2 found the Safari 14.1 hang bug — [WebKit 226547](https://bugs.webkit.org/show_bug.cgi?id=226547).
  6. *URL limits quoted browser numbers (2 MB) as if they were the constraint.* Infrastructure limits (8–32 KB) and the Firefox history cap (2,000 characters) bind first — [Simon Willison](https://feeds.simonwillison.net/2025/Dec/23/url-limits-investigation/); [Cloudflare](https://developers.cloudflare.com/fundamentals/reference/connection-limits/).
- **Remaining roast after round 2:** many numeric limits (localStorage 5 vs 10 MiB, Cloudflare 16 vs 32 KB, iOS canvas 224 vs 384 MB, Android texture-size snapshots) conflict between sources and are version-dependent. They are documented as conflicts rather than resolved.

### Inferences
- **The cross-cutting lesson for AI-assisted code:** every bug class here is invisible in a single-tab, desktop-Chrome, en-US, fresh-storage, fast-GPU, just-deployed dev environment. Production-grade front-end review should explicitly ask:
  1. What happens with old, corrupt or missing stored data?
  2. What happens with two tabs open?
  3. What happens on iPhone Safari after 8 days away?
  4. What happens on a 4 GB Android phone with throttled CPU?
  5. What happens after context loss and after 20 mount/unmount cycles?
  6. What happens for an id-ID or ja-JP user?
  7. What happens to an open tab during a deploy?
  8. Would we even know if it broke?

### Gaps
- Not covered and worth a further round: Pointer/touch events and `touch-action`; iOS-specific audio/video autoplay and fullscreen; `bfcache` (back/forward cache) restore bugs (stale UI state on `pageshow`); memory pressure tab discards on mobile (state loss when Android or iOS kills a background tab); a primary measurement of unreported front-end error rates; layout-thrashing benchmarks.
