// Guest list + seating chart. Pure front-end: guests live inside the layout document.
import { BY_TYPE, seatCount } from './catalog.js';
import { store, change, emit, byId, select, undo } from './state.js';
import { uid } from './units.js';

const NO_AUTO = new Set(['sweetheart', 'head']); // reserved for the couple / wedding party

export const seatables = () => store.doc.items.filter((i) => seatCount(i) > 0 && i.type !== 'chair');
export function tableName(it) {
  if (!it) return 'Not seated';
  const def = BY_TYPE[it.type];
  if (def.isTable && /^\d+$/.test(it.label)) return 'Table ' + it.label;
  return it.label || def.name;
}
export function guestsAt(id) { return store.doc.guests.filter((g) => g.table === id).sort((a, b) => a.seat - b.seat); }
export function freeSeats(it) { return seatCount(it) - guestsAt(it.id).length; }

function sortTables(list) {
  return [...list].sort((a, b) => {
    const na = /^\d+$/.test(a.label) ? +a.label : Infinity, nb = /^\d+$/.test(b.label) ? +b.label : Infinity;
    return na - nb || tableName(a).localeCompare(tableName(b));
  });
}

// mutate inside a change()
function placeIn(g, it) {
  const n = seatCount(it), used = new Set(guestsAt(it.id).filter((x) => x !== g).map((x) => x.seat));
  for (let s = 0; s < n; s++) if (!used.has(s)) { g.table = it.id; g.seat = s; return true; }
  return false;
}
export function assign(guestIds, tableId) {
  const it = byId(tableId);
  const gs = guestIds.map((id) => store.doc.guests.find((g) => g.id === id)).filter(Boolean);
  if (!it) { change(() => gs.forEach((g) => { g.table = null; g.seat = null; })); return { ok: gs.length, full: 0 }; }
  let ok = 0, full = 0;
  change(() => { for (const g of gs) { if (g.table === it.id) { ok++; continue; } if (placeIn(g, it)) ok++; else full++; } });
  return { ok, full };
}

// Seat groups together: biggest groups first, into the tightest table that fits them
// (preferring tables that already hold their people). Groups too big for any table are split.
export function autoSeat() {
  const tables = seatables().filter((t) => !NO_AUTO.has(t.type));
  const waiting = store.doc.guests.filter((g) => !g.table);
  if (!waiting.length) return { placed: 0, left: 0 };
  const groups = new Map();
  for (const g of waiting) { const k = (g.group || '').trim().toLowerCase() || '#' + g.id; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(g); }
  const ordered = [...groups.values()].sort((a, b) => b.length - a.length);
  let placed = 0;
  change(() => {
    const free = new Map(tables.map((t) => [t.id, freeSeats(t)]));
    const groupOf = (t) => new Set(guestsAt(t.id).map((g) => (g.group || '').trim().toLowerCase()).filter(Boolean));
    const order = sortTables(tables);
    for (const grp of ordered) {
      const key = (grp[0].group || '').trim().toLowerCase();
      let queue = [...grp];
      while (queue.length) {
        const fits = order.filter((t) => free.get(t.id) >= queue.length);
        let t = (key && fits.find((x) => groupOf(x).has(key))) || fits.sort((a, b) => free.get(a.id) - free.get(b.id))[0];
        if (!t) t = order.filter((x) => free.get(x.id) > 0).sort((a, b) => free.get(b.id) - free.get(a.id))[0];
        if (!t) return;
        const take = Math.min(queue.length, free.get(t.id));
        for (const g of queue.splice(0, take)) { if (placeIn(g, t)) { placed++; free.set(t.id, free.get(t.id) - 1); } }
      }
    }
  });
  return { placed, left: store.doc.guests.filter((g) => !g.table).length };
}

export function parseGuests(text) {
  const out = [];
  for (let line of text.split(/\r?\n/)) {
    line = line.trim();
    if (!line || /^name\s*[,\t]/i.test(line)) continue; // skip CSV header
    const [name, group = ''] = line.split(/\t|,|;/).map((s) => s.trim().replace(/^"|"$/g, ''));
    if (name) out.push({ id: uid(), name: name.slice(0, 60), group: group.slice(0, 40), table: null, seat: null });
  }
  return out;
}

export function toCSV() {
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [['Name', 'Group', 'Table', 'Seat']];
  for (const g of [...store.doc.guests].sort((a, b) => a.name.localeCompare(b.name))) {
    const t = byId(g.table);
    rows.push([g.name, g.group, t ? tableName(t) : '', t ? g.seat + 1 : '']);
  }
  return rows.map((r) => r.map(q).join(',')).join('\n');
}

export function seatingChartHTML(esc) {
  const tables = sortTables(seatables()).filter((t) => guestsAt(t.id).length);
  const alpha = [...store.doc.guests].sort((a, b) => a.name.localeCompare(b.name));
  return `
  <section class="print-page"><h2>Find your seat</h2><div class="print-cols">${alpha.map((g) => `<div><span>${esc(g.name)}</span><b>${esc(g.table ? tableName(byId(g.table)) : '—')}</b></div>`).join('')}</div></section>
  <section class="print-page"><h2>Tables</h2><div class="print-tables">${tables.map((t) => `<div class="pt"><h3>${esc(tableName(t))} <small>${guestsAt(t.id).length}/${seatCount(t)}</small></h3><ol>${guestsAt(t.id).map((g) => `<li>${esc(g.name)}</li>`).join('')}</ol></div>`).join('')}</div></section>`;
}

// ---------------------------------------------------------------- panel
export function guestsPanelHTML(esc, filter = '') {
  const gs = store.doc.guests;
  const seated = gs.filter((g) => g.table).length;
  const tables = sortTables(seatables());
  const cap = tables.reduce((a, t) => a + seatCount(t), 0);
  const f = filter.trim().toLowerCase();
  const match = (g) => !f || g.name.toLowerCase().includes(f) || (g.group || '').toLowerCase().includes(f);
  const opts = (g) => `<option value="">Not seated</option>` + tables.map((t) => {
    const free = freeSeats(t), mine = g.table === t.id;
    return `<option value="${t.id}" ${mine ? 'selected' : ''} ${!mine && free <= 0 ? 'disabled' : ''}>${esc(tableName(t))} (${mine ? 'here' : free + ' free'})</option>`;
  }).join('');
  const row = (g) => `<div class="g-row" data-gid="${g.id}">
      <span class="g-grip" title="Drag onto a table">⋮⋮</span>
      <span class="g-name"><b>${esc(g.name)}</b>${g.group ? `<small>${esc(g.group)}</small>` : ''}</span>
      <select class="g-sel" data-gid="${g.id}" aria-label="Table for ${esc(g.name)}">${opts(g)}</select>
      <button class="g-x" data-gdel="${g.id}" aria-label="Remove ${esc(g.name)}">×</button></div>`;
  if (!gs.length) {
    return `<div class="empty-state" style="padding-top:20px"><div style="font-size:32px">🪑</div><b>Plan who sits where</b>Paste your guest list, then auto-seat it or drag names onto tables. Families stay together.</div>
      <button class="btn accent block" data-gact="add" style="margin-top:14px">Add guests</button>
      <p class="hint" style="text-align:center;margin-top:10px">${cap ? `${cap} seats available on ${tables.length} tables` : 'Add some tables first.'}</p>`;
  }
  const unseated = gs.filter((g) => !g.table && match(g));
  let html = `<div class="g-sum"><div><b>${seated}</b> of ${gs.length} seated</div><small>${cap} seats · ${Math.max(0, cap - gs.length)} spare</small>
      <div class="meter"><i style="width:${gs.length ? (seated / gs.length) * 100 : 0}%;background:var(--ok)"></i></div></div>
    <div class="btn-row"><button class="btn" data-gact="add">+ Add guests</button><button class="btn accent" data-gact="auto" ${unseated.length || gs.some((g) => !g.table) ? '' : 'disabled'}>Auto-seat</button></div>
    <div class="btn-row"><button class="btn small" data-gact="csv">Download CSV</button><button class="btn small" data-gact="print">Print seating chart</button><button class="btn small danger" data-gact="unseat">Unseat all</button></div>
    <div class="search" style="margin:12px 0 8px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="gSearch" placeholder="Find a guest or group…" value="${esc(filter)}" aria-label="Find a guest"/></div>`;
  html += `<div class="g-sec"><h4>Not seated yet <span>${gs.filter((g) => !g.table).length}</span></h4>${unseated.map(row).join('') || `<p class="hint">${f ? 'No matches.' : 'Everyone has a seat. 🎉'}</p>`}</div>`;
  for (const t of tables) {
    const list = guestsAt(t.id).filter(match);
    if (!list.length) continue;
    html += `<div class="g-sec"><h4 data-gtable="${t.id}" title="Show on plan">${esc(tableName(t))} <span>${guestsAt(t.id).length}/${seatCount(t)}</span></h4>${list.map(row).join('')}</div>`;
  }
  return html;
}

export function addGuestsModalHTML() {
  return `<h1>Add guests</h1>
    <p class="sub">One guest per line. Add a group after a comma to keep people together, e.g. <code>Maria Lopez, Lopez family</code>. You can paste straight from a spreadsheet.</p>
    <textarea id="gText" rows="10" class="ta" placeholder="Maria Lopez, Lopez family&#10;Diego Lopez, Lopez family&#10;Sam Chen, College friends&#10;Priya Patel"></textarea>
    <p class="hint" id="gCount">0 guests</p>
    <div class="btn-row" style="margin-top:14px"><button class="btn" data-gsample>Use sample list</button><span style="flex:1"></span><button class="btn" data-close="modal">Cancel</button><button class="btn accent" id="gGo">Add</button></div>`;
}

export const SAMPLE = (() => {
  const fams = [['Lopez', 4], ['Chen', 3], ['Patel', 5], ['Okafor', 2], ['Müller', 4], ['Rossi', 6], ['Kim', 2], ['Haddad', 3], ['Silva', 4], ['Nguyen', 5]];
  const first = ['Ana', 'Ben', 'Cleo', 'Dev', 'Eli', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jules', 'Kai', 'Lena', 'Milo', 'Nia', 'Omar', 'Pia', 'Quinn', 'Rui', 'Sofia', 'Theo', 'Uma', 'Vik', 'Wren', 'Yara', 'Zed'];
  const out = []; let i = 0;
  for (const [f, n] of fams) for (let k = 0; k < n; k++) out.push(`${first[i++ % first.length]} ${f}, ${f} family`);
  for (let k = 0; k < 14; k++) out.push(`${first[(k * 7) % first.length]} ${['Hart', 'Brooks', 'Lane', 'Wells', 'Frost', 'Moss', 'Reed'][k % 7]}, ${k < 8 ? 'College friends' : 'Work'}`);
  return out.join('\n');
})();

export { emit, select, undo };
