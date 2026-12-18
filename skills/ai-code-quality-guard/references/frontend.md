# Front-end and client-side

Why: front-end failures happen on the user's device, where the team cannot see them. Client-side JS bugs are mostly DOM-related (~65%); only 48% of mobile origins passed all Core Web Vitals in 2025 and median mobile Total Blocking Time was ~1.9 s (20x desktop); ~95% of top home pages fail automated WCAG checks. A desktop dev machine with a fast GPU, one tab and en-US locale hides most of these.

## Persisted client state = a database you cannot migrate centrally
- localStorage/sessionStorage ~5 MiB per origin; `setItem` throws `QuotaExceededError` when full (older Safari private mode threw on every write).
- Safari ITP deletes all script-writable storage (localStorage, IndexedDB, SW caches) after 7 days without user interaction. Storage is a cache: anything users can't lose needs server sync or export. Consider `navigator.storage.persist()`.
- Newer code reads data written by older versions: version it, validate it, migrate it, and fall back *visibly* (not silently resetting the user's work).
- Multiple tabs race on the same keys: `storage` event, BroadcastChannel, Web Locks.

```js
// BAD
const state = JSON.parse(localStorage.getItem('app'));          // throws on corrupt; null on first run
localStorage.setItem('app', JSON.stringify(big));                // QuotaExceededError uncaught
// GOOD
const KEY = 'app', VERSION = 3;
function loadState() {
  let raw;
  try { raw = localStorage.getItem(KEY); } catch (e) { reportError(e); return { state: initialState(), error: 'storage-unavailable' }; }
  if (!raw) return { state: initialState() };
  try {
    const parsed = JSON.parse(raw);
    return { state: StateSchema.parse(migrate(parsed, parsed.v ?? 1, VERSION)) };
  } catch (e) {
    reportError(e);
    localStorage.setItem(`${KEY}.corrupt.${Date.now()}`, raw); // keep a copy, don't silently wipe
    return { state: initialState(), error: 'state-reset' };     // UI shows a notice
  }
}
function saveState(state) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...state, v: VERSION })); return true; }
  catch (e) { reportError(e); showToast('Could not save locally - export your work'); return false; }
}
```

## URL state
- Servers/CDNs/proxies cut URLs far below browser limits (e.g. ~8-32 KB); keep URL state small, compress, or store server-side with a short ID.
- Treat URL params as hostile input: validate, clamp, and never inject into HTML.

## WebGL / three.js / canvas
- GPU memory is not garbage-collected: `dispose()` geometries, materials and every texture; dispose shared resources only when unused.
- Browsers keep ~16 live WebGL contexts and silently kill the oldest: use one renderer per page (scissor/viewports) instead of one per widget.
- Handle context loss: `preventDefault()` in `webglcontextlost`, rebuild resources in `webglcontextrestored`; test with `WEBGL_lose_context`.
- Clamp DPR (`renderer.setPixelRatio(Math.min(devicePixelRatio, 2))`); DPR 3 = 9x fragment work.
- iOS caps canvas area (~16.7 MP) and total canvas memory (hundreds of MB): oversize canvases render blank without throwing. Check `MAX_TEXTURE_SIZE`.

```js
// GOOD teardown
function disposeObject(root) {
  root.traverse(o => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) { for (const v of Object.values(m)) if (v?.isTexture) v.dispose(); m.dispose(); }
  });
}
cancelAnimationFrame(rafId); disposeObject(scene);
renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
```

## Async UI
- Every async view has loading, empty, error (with retry) and success states.
- Cancel/ignore stale requests; disable double submit; optimistic updates roll back on failure.
- Tear down listeners, intervals, observers, rAF loops and subscriptions on unmount (React effects return cleanup; avoid effects that refetch on every render - Cloudflare had an outage from a `useEffect` dependency loop hammering its own API).
- Long synchronous work (>50 ms) blocks input on mobile: chunk, defer, or use a worker.

## Input, locale, devices
- IME composition (Japanese/Chinese/Korean): don't submit on Enter while `event.isComposing`.
- Decimal comma locales (id-ID, de-DE): `parseFloat("1,5")` is 1. Use `Intl.NumberFormat` and locale-aware parsing.
- Mobile viewport: `100vh` vs collapsing toolbars (`dvh`), safe areas, touch targets >= 44 px, no hover-only actions.

## Accessibility (these are bugs, not polish)
- Every input has a label; every icon button has an accessible name; images have `alt`.
- Keyboard: all actions reachable, visible focus, no focus traps; dialogs manage focus.
- Contrast meets WCAG AA; don't convey meaning by colour alone.

## Deploy skew
- Open tabs run old code against new APIs/assets: keep APIs backward compatible for a while; handle `ChunkLoadError` (reload prompt); keep old hashed assets for a grace period.
- Service workers can trap users on a broken version: have a kill-switch/update path.

## Observability
- Global `window.addEventListener('error')` and `'unhandledrejection'` reporting to monitoring (Sentry etc.).
- Cross-origin scripts need `crossorigin` + CORS headers or you only get "Script error.".
- Upload source maps privately; scrub PII.

## Checklist
- [ ] Storage reads validated/versioned; writes handle quota errors; data loss is visible.
- [ ] GPU/canvas resources disposed; context loss handled; tested on a real phone.
- [ ] Loading/empty/error states; stale requests cancelled; cleanup on unmount.
- [ ] IME, decimal comma, mobile viewport, keyboard and screen-reader basics checked.
- [ ] Front-end errors reach monitoring.
