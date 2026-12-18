# Edge cases

Why: in an annotated study of 5,741 LLM-code bugs, functional/logic errors dominate and *missing corner-case checks* were 54% of "misunderstanding" errors on HumanEval+ and 53% on a real-world benchmark; pass rates roughly halved on real-world code (GPT-4 85% -> 44%, Claude-3 79% -> 46%). Before coding, list the edge cases; after coding, test the ones that matter.

## Prompt yourself before writing code
"What inputs, states and environments break this?" Write the list into the plan/tests. Typical answers below.

## Input & data
- null/undefined/None, empty string/list/map, whitespace-only, one element, duplicates, very large (10^6 items, 10 MB string), negative, zero, NaN/Infinity, max int / overflow.
- Wrong type or shape from external sources (API, file, URL, storage, LLM). Validate with a schema (zod, pydantic, JSON Schema) at the boundary.
- Real-world data falsehoods: names with one word / apostrophes / "Null"; emails with `+` and long TLDs; phone numbers need libphonenumber; addresses vary by country; IDs can have leading zeros (keep as strings).
- Pagination: last page, empty page, items inserted between pages (use cursors), limit caps.

## Numbers
```js
0.1 + 0.2 === 0.3            // false
(1.005).toFixed(2)           // "1.00"
[10, 9, 1].sort()            // [1, 10, 9]  - sort compares strings
parseInt("08")               // 8, but parseInt("0x1f") is 31; use Number() + validation
```
- Money: integer minor units (cents) or a decimal type; define rounding mode explicitly.
- Geometry/snapping: epsilon comparisons or integer grid.
- Division by zero, averages of empty sets, percentage of 0 total.
- Locale: `1.234,5` (de/id) vs `1,234.5` (en); parse with locale-aware tools or force a format.

## Time
- Store and compute in UTC; convert at display. Keep the user's IANA time zone, not an offset.
- DST: "+24h" != "+1 day"; some local times don't exist or occur twice.
- JS: `new Date(2026, 0, 31)` month 0 = January; `new Date('2026-03-08')` parses as UTC, `new Date('2026-03-08T00:00')` as local.
- Month arithmetic: Jan 31 + 1 month? Leap years (Feb 29), leap seconds ignored by Unix time.
- Expiry: certs, tokens, cache TTLs, `Date.now()` in tests (inject a clock).

```js
// BAD: off by one day for users west of UTC
const d = new Date('2026-12-18'); d.getDate();
// GOOD: date-only values stay date-only
const [y, m, day] = '2026-12-18'.split('-').map(Number); // or Temporal.PlainDate / date-fns parseISO
```

## Text & Unicode
- Length in code points vs UTF-16 units vs bytes vs grapheme clusters (`'👍🏽'.length === 4`). Truncate with `Intl.Segmenter`.
- Normalize (NFC) before comparing; case-insensitive compare with `localeCompare`/`casefold()`; Turkish i.
- RTL text, combining marks, zero-width chars, emoji in names/filenames.
- Encoding: always explicit UTF-8 for files/HTTP; BOM in CSV.
- CSV: quoted commas, newlines in fields, formula injection (`=cmd`) on export.

## Concurrency & async
- Check-then-act races (read, decide, write) -> use transactions, unique constraints, compare-and-swap, or locks.
- Double submit / double click / webhook redelivery / retries -> idempotency keys, dedup by event ID.
- Out-of-order responses (search-as-you-type): cancel stale requests (`AbortController`) or ignore stale results.
- Unawaited promises; `forEach` with async callbacks (doesn't await); missing `await` in try blocks.
- Multiple tabs/processes writing the same storage/file.
- Timers and subscriptions outliving the component/request.

```js
// BAD: stale response overwrites newer one
input.oninput = async e => { results = await search(e.target.value); render(); };
// GOOD
let ctrl;
input.oninput = async e => {
  ctrl?.abort(); ctrl = new AbortController();
  try { results = await search(e.target.value, { signal: ctrl.signal }); render(); }
  catch (err) { if (err.name !== 'AbortError') showError(err); }
};
```

## State & persistence
- Data written by an older version must still load (versioned schema + migrations + validation on read).
- Corrupt/partial data (crash mid-write): write temp then rename; validate on read.
- Feature flags off/on, first run (no data), user with huge data.

## Environment
- Missing env var, read-only filesystem, disk full, slow network, offline, clock skew, different OS paths (`\` vs `/`), case-insensitive filesystems.

## Checklist
- [ ] Edge-case list written before coding; each relevant one has a test.
- [ ] External data validated at the boundary with a schema.
- [ ] Money/time/locale handled explicitly.
- [ ] Concurrent/duplicate calls are safe.
- [ ] Old persisted data still loads.
