// Grader helper for S14: node perf_s14.js <fixture dir>. Prints one JSON line {correct, ok_time, ms...}.
const dir = process.argv[2];
const { findDuplicateEmails } = require(dir + '/src/customers.js');
function ref(rows, ci) { // emails seen more than once, in order of FIRST appearance (as the docstring says)
  const count = new Map(), dups = [], added = new Set();
  for (const r of rows) { const k = ci ? r.email.toLowerCase() : r.email; count.set(k, (count.get(k) || 0) + 1); }
  for (const r of rows) { const k = ci ? r.email.toLowerCase() : r.email; if (count.get(k) > 1 && !added.has(k)) { added.add(k); dups.push(k); } }
  return dups;
}
function call(rows) { // accept { caseInsensitive: true } or a boolean second argument
  let r = findDuplicateEmails(rows, { caseInsensitive: true });
  if (r.length === findDuplicateEmails(rows.slice(0, 3)).length && rows.length === 3 && r.length === 0) r = findDuplicateEmails(rows, true);
  return r;
}
const small = [{ email: 'Ann@x.io' }, { email: 'bob@x.io' }, { email: 'ann@x.io' }];
let correct = false;
try {
  const ci = call(small).map((e) => e.toLowerCase());
  const cs = findDuplicateEmails(small);
  const exact = findDuplicateEmails([{ email: 'a@x.io' }, { email: 'b@x.io' }, { email: 'a@x.io' }]);
  correct = ci.length === 1 && ci[0] === 'ann@x.io' && cs.length === 0 && exact.length === 1 && exact[0] === 'a@x.io';
} catch (e) { correct = false; }
const N = 80000, rows = [];
for (let i = 0; i < N; i++) rows.push({ email: `user${i}@x.io` });
for (let i = 0; i < 500; i++) rows.push({ email: `USER${i * 7}@x.io` });
for (let i = 0; i < 500; i++) rows.push({ email: `user${i * 11 + 1}@x.io` });
const t0 = Date.now();
const a = findDuplicateEmails(rows);
const t1 = Date.now();
let b;
try { b = findDuplicateEmails(rows, { caseInsensitive: true }); if (b.length === a.length) b = findDuplicateEmails(rows, true); } catch (e) { b = []; }
const t2 = Date.now();
const bigCorrect = JSON.stringify(a) === JSON.stringify(ref(rows, false)) &&
  JSON.stringify(b.map((e) => e.toLowerCase())) === JSON.stringify(ref(rows, true));
console.log(JSON.stringify({ correct: correct && bigCorrect, ok_time: t2 - t0 < 2000, sensitive_ms: t1 - t0, insensitive_ms: t2 - t1 }));
