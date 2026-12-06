// App shell: wires the store, 2D editor, lazy 3D view and all panels together.
import { CATALOG, BY_TYPE, CATEGORIES, makeItem, seatCount, footprintOBB, obbOverlap, obbAABB, bodyAABB, PALETTE } from './catalog.js';
import { store, on, emit, setDoc, change, begin, end, undo, redo, canUndo, canRedo, select, clearSel, selected, byId, loadSaved, stats, blankDoc, listLayouts, loadLayout, deleteLayout, restoreLayout, newId } from './state.js';
import { guestsPanelHTML, addGuestsModalHTML, parseGuests, autoSeat, assign, toCSV, seatingChartHTML, seatables, guestsAt, tableName, freeSeats, SAMPLE } from './guests.js';
import { Editor2D } from './editor2d.js';
import { TEMPLATES } from './templates.js';
import { fmtLen, fmtArea, toDisplay, fromDisplay, clamp, snap, rad, uid } from './units.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  dup: '<svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  rot: '<svg viewBox="0 0 24 24"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
  rotl: '<svg viewBox="0 0 24 24"><path d="M4 11a8 8 0 1 1 2.3 5.7"/><path d="M4 4v7h7"/></svg>',
  del: '<svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  unlock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/></svg>',
  eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>',
  alL: '<svg viewBox="0 0 24 24"><path d="M4 3v18"/><rect x="7" y="6" width="12" height="4" rx="1"/><rect x="7" y="14" width="7" height="4" rx="1"/></svg>',
  alC: '<svg viewBox="0 0 24 24"><path d="M12 3v18"/><rect x="5" y="6" width="14" height="4" rx="1"/><rect x="8" y="14" width="8" height="4" rx="1"/></svg>',
  alR: '<svg viewBox="0 0 24 24"><path d="M20 3v18"/><rect x="5" y="6" width="12" height="4" rx="1"/><rect x="10" y="14" width="7" height="4" rx="1"/></svg>',
  alT: '<svg viewBox="0 0 24 24"><path d="M3 4h18"/><rect x="6" y="7" width="4" height="12" rx="1"/><rect x="14" y="7" width="4" height="7" rx="1"/></svg>',
  alM: '<svg viewBox="0 0 24 24"><path d="M3 12h18"/><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="8" width="4" height="8" rx="1"/></svg>',
  alB: '<svg viewBox="0 0 24 24"><path d="M3 20h18"/><rect x="6" y="5" width="4" height="12" rx="1"/><rect x="14" y="10" width="4" height="7" rx="1"/></svg>',
  disH: '<svg viewBox="0 0 24 24"><path d="M3 4v16M21 4v16"/><rect x="9" y="7" width="6" height="10" rx="1"/></svg>',
  disV: '<svg viewBox="0 0 24 24"><path d="M4 3h16M4 21h16"/><rect x="7" y="9" width="10" height="6" rx="1"/></svg>',
};

// ---------------------------------------------------------------- boot
const stageEl = $('#stage');
const editor = new Editor2D($('#plan'), {
  dbl: (it) => { if (it) { select([it.id]); openInspector(); setTimeout(() => $('#inspBody [data-k="label"]')?.select(), 30); } },
  cursor: (x, y) => { const u = store.doc.venue.unit; $('#cursorPos').textContent = x >= 0 && y >= 0 && x <= store.doc.venue.w && y <= store.doc.venue.d ? `${fmtLen(x, u)}, ${fmtLen(y, u)}` : ''; },
  toast: (m) => toast(m),
});
let view3d = null, mode = '2d';

function boot() {
  const shared = location.hash.startsWith('#d=') ? location.hash.slice(3) : null;
  const saved = loadSaved();
  setDoc(saved && saved.items ? saved : TEMPLATES[0].build());
  editor._fitted = false; editor.resize();
  if (shared) {
    decodeDoc(shared).then((doc) => {
      begin(); store.doc = doc; end(); store.sel.clear(); emit('doc'); emit('sel'); editor.fit();
      history.replaceState(null, '', location.pathname + location.search);
      toast('Opened a shared layout. Your previous layout is one Undo away.', { action: 'Undo', fn: () => { undo(); editor.fit(); } });
    }).catch(() => toast('That share link looks broken.'));
  } else if (!saved) openTemplates(true);
}

// ---------------------------------------------------------------- library
function renderLibrary(q = '') {
  const term = q.trim().toLowerCase();
  const list = $('#libList');
  const u = store.doc?.venue.unit || 'm';
  let html = '';
  for (const cat of CATEGORIES) {
    const items = CATALOG.filter((c) => c.cat === cat && (!term || (c.name + ' ' + c.keys + ' ' + c.cat).toLowerCase().includes(term)));
    if (!items.length) continue;
    html += `<div class="lib-cat">${esc(cat)}</div><div class="lib-grid">`;
    for (const c of items) {
      const d = c.defaults, it = makeItem(c.type, 0, 0);
      const meta = c.isTable ? `${seatCount(it)} seats` : c.type === 'chairs' ? `${it.rows}×${it.cols} = ${seatCount(it)}` : `${fmtLen(it.w, u)} × ${fmtLen(it.d, u)}`;
      html += `<button class="lib-item" data-type="${c.type}" title="${esc(c.name)}">${c.icon}<span class="nm">${esc(c.name)}</span><span class="meta">${meta}</span></button>`;
      void d;
    }
    html += '</div>';
  }
  list.innerHTML = html || `<div class="lib-empty">Nothing matches “${esc(q)}”.<br/>Try “table”, “stage” or “bar”.</div>`;
}
$('#libSearch').addEventListener('input', (e) => renderLibrary(e.target.value));

// click or drag from the library
let libDrag = null;
$('#libList').addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.lib-item'); if (!b) return;
  libDrag = { type: b.dataset.type, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
  b.setPointerCapture(e.pointerId);
});
$('#libList').addEventListener('pointermove', (e) => {
  if (!libDrag || e.pointerId !== libDrag.id) return;
  if (!libDrag.moved && Math.hypot(e.clientX - libDrag.x, e.clientY - libDrag.y) > 6) {
    libDrag.moved = true;
    const c = BY_TYPE[libDrag.type];
    $('#ghost').innerHTML = `${c.icon}<span>${esc(c.name)}</span>`; $('#ghost').hidden = false;
    $('#lib').classList.remove('open');
  }
  if (libDrag.moved) { const g = $('#ghost'); g.style.left = e.clientX + 'px'; g.style.top = e.clientY + 'px'; }
});
$('#libList').addEventListener('pointerup', (e) => {
  if (!libDrag || e.pointerId !== libDrag.id) return;
  const d = libDrag; libDrag = null; $('#ghost').hidden = true;
  if (!d.moved) { addItem(d.type); return; }
  const r = stageEl.getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
  let pt;
  if (mode === '3d' && view3d) { const p = view3d.floorAt(e.clientX, e.clientY); if (p) pt = [p.x, p.z]; }
  else pt = editor.s2w(e.clientX - r.left, e.clientY - r.top);
  if (pt) addItem(d.type, pt[0], pt[1], { exact: true });
});
$('#libList').addEventListener('pointercancel', () => { libDrag = null; $('#ghost').hidden = true; });

function nextTableNumber() {
  let n = 0;
  for (const it of store.doc.items) if (BY_TYPE[it.type].isTable && /^\d+$/.test(it.label)) n = Math.max(n, +it.label);
  return n + 1;
}
function addItem(type, x, y, { exact = false } = {}) {
  const v = store.doc.venue;
  if (x == null) {
    const sel = selected();
    if (sel.length) { const bb = sel.map(bodyAABB).reduce(unionBB); x = bb.x1 + 1.5; y = (bb.y0 + bb.y1) / 2; }
    else if (mode === '3d' && view3d) { const t = view3d.controls.target; x = t.x; y = t.z; }
    else { x = editor.view.x; y = editor.view.y; }
  }
  x = clamp(x, 0.3, v.w - 0.3); y = clamp(y, 0.3, v.d - 0.3);
  const extra = {};
  const def = BY_TYPE[type];
  if (def.isTable && !['sweetheart', 'head'].includes(type)) extra.label = String(nextTableNumber());
  const it = makeItem(type, snap(x, editor.step), snap(y, editor.step), extra);
  if (!exact) placeFree(it);
  change((d) => d.items.push(it));
  select([it.id]);
  if (mode === '2d') editor.flash([it.id]);
  toast(`Added ${def.name.toLowerCase()}`, { action: 'Undo', fn: undo });
  return it;
}
// Spiral outwards from the requested point until the footprint fits.
function placeFree(it) {
  if (!BY_TYPE[it.type].collide) return;
  const v = store.doc.venue;
  const others = store.doc.items.filter((o) => BY_TYPE[o.type].collide).map(footprintOBB);
  const x0 = it.x, y0 = it.y;
  const fits = () => {
    const o = footprintOBB(it), bb = obbAABB(o);
    if (bb.x0 < 0 || bb.y0 < 0 || bb.x1 > v.w || bb.y1 > v.d) return false;
    return !others.some((p) => obbOverlap(o, p));
  };
  if (fits()) return;
  for (let r = 0.5; r < Math.max(v.w, v.d); r += 0.5) {
    const n = Math.max(8, Math.round((2 * Math.PI * r) / 0.5));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      it.x = snap(x0 + Math.cos(a) * r, 0.25); it.y = snap(y0 + Math.sin(a) * r, 0.25);
      if (fits()) return;
    }
  }
  it.x = x0; it.y = y0;
}

// ---------------------------------------------------------------- inspector
let inspFocusLock = false, tab = 'design', gFilter = '';
function renderInspector() {
  const body = $('#inspBody');
  const sel = selected();
  $('#gBadge').textContent = store.doc.guests.length || '';
  $$('.insp-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  if (tab === 'guests') {
    const focused = document.activeElement?.id === 'gSearch', pos = focused ? document.activeElement.selectionStart : 0;
    const st = body.scrollTop;
    body.innerHTML = guestsPanelHTML(esc, gFilter);
    body.scrollTop = st;
    if (focused) { const i = $('#gSearch'); i.focus(); i.setSelectionRange(pos, pos); }
    return;
  }
  if (sel.length === 0) body.innerHTML = venueHTML();
  else if (sel.length === 1) body.innerHTML = itemHTML(sel[0]);
  else body.innerHTML = multiHTML(sel);
}
const lenField = (label, k, val, u, extra = '') => `<div class="field"><label>${label}</label><div class="inp"><input type="number" step="${u === 'ft' ? 0.5 : 0.05}" data-k="${k}" data-kind="len" value="${toDisplay(val, u)}" ${extra}/><span class="unit">${u === 'ft' ? 'ft' : 'm'}</span></div></div>`;

function venueHTML() {
  const v = store.doc.venue, u = v.unit;
  const floors = [['wood', 'Wood'], ['carpet', 'Carpet'], ['concrete', 'Concrete'], ['marble', 'Marble'], ['tile', 'Tile'], ['grass', 'Grass / outdoor']];
  const walls = ['#efe9df', '#ffffff', '#d9cbb6', '#c7d3cf', '#3a3632', '#e8d5d0'];
  return `
    <div class="empty-state"><b>Nothing selected</b>Click an item to edit it, or drag across empty floor to select several. Add items from the left.</div>
    <div class="divider"></div>
    <h2 style="margin-bottom:12px">Room</h2>
    <div class="row">${lenField('Width', 'v.w', v.w, u, 'min="2"')}${lenField('Length', 'v.d', v.d, u, 'min="2"')}</div>
    <div class="row">${lenField('Ceiling', 'v.h', v.h, u, 'min="2"')}${lenField('Min. aisle', 'v.minAisle', v.minAisle, u, 'min="0.3"')}</div>
    <p class="hint" style="margin:-6px 0 12px">Gaps narrower than the minimum aisle turn red while you drag. 1.2 m suits wheelchairs and servers.</p>
    <div class="field"><label>Expected guests</label><div class="inp"><input type="number" min="0" max="10000" data-k="v.target" data-kind="int" value="${v.target || ''}" placeholder="${store.doc.guests.length || 'e.g. 150'}"/><span class="unit">people</span></div><p class="hint">We’ll tell you if you’re short on seats.</p></div>
    <div class="field"><label>Units</label><div class="seg" style="width:100%"><button style="flex:1" data-act="unit" data-v="m" class="${u === 'm' ? 'on' : ''}">Metres</button><button style="flex:1" data-act="unit" data-v="ft" class="${u === 'ft' ? 'on' : ''}">Feet</button></div></div>
    <div class="field"><label>Floor</label><div class="inp"><select data-k="v.floor" data-kind="select">${floors.map(([k, n]) => `<option value="${k}" ${v.floor === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
    <div class="field"><label>Walls</label><div class="swatches">${walls.map((c) => `<button class="swatch ${v.wall === c ? 'on' : ''}" style="background:${c}" data-act="wall" data-v="${c}" aria-label="Wall colour ${c}"></button>`).join('')}</div></div>
    <div class="divider"></div>
    <div class="btn-row"><button class="btn" data-act="fit">Fit to screen</button><button class="btn danger" data-act="clear">Clear room</button></div>`;
}

function itemHTML(it) {
  const def = BY_TYPE[it.type], u = store.doc.venue.unit;
  const seats = seatCount(it);
  const issue = issueText(it);
  let html = `<div class="insp-title"><span class="ic">${def.icon}</span><div><b>${esc(def.name)}</b><small>${seats ? `${seats} seat${seats > 1 ? 's' : ''}` : def.cat}${it.locked ? ' · locked' : ''}</small></div></div>`;
  if (issue) html += `<p class="hint warn" style="margin:-4px 0 12px">⚠ ${esc(issue)}</p>`;
  html += `<div class="field"><label>${it.type === 'text' ? 'Text' : 'Label'}</label><div class="inp text"><input data-k="label" data-kind="text" value="${esc(it.label)}" placeholder="${def.isTable ? 'e.g. 12 or Family' : 'Optional'}" maxlength="40"/></div></div>`;
  for (const p of def.props || []) {
    if (p.type === 'int') html += `<div class="field"><label>${p.label}</label><div class="stepper"><button data-act="step" data-k="${p.k}" data-d="-1" aria-label="Fewer">−</button><input type="number" data-k="${p.k}" data-kind="int" min="${p.min}" max="${p.max}" value="${it[p.k]}"/><button data-act="step" data-k="${p.k}" data-d="1" aria-label="More">+</button></div></div>`;
    else if (p.type === 'bool') html += `<label class="check"><input type="checkbox" data-k="${p.k}" data-kind="bool" ${it[p.k] ? 'checked' : ''}/> ${p.label}</label>`;
    else if (p.type === 'select') html += `<div class="field"><label>${p.label}</label><div class="inp"><select data-k="${p.k}" data-kind="select">${p.options.map(([k, n]) => `<option value="${k}" ${it[p.k] === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>`;
    else if (p.type === 'color') html += `<div class="field"><label>${p.label}</label><div class="swatches">${PALETTE.map((c) => `<button class="swatch ${it[p.k] === c ? 'on' : ''}" style="background:${c}" data-act="color" data-k="${p.k}" data-v="${c}" aria-label="${c}"></button>`).join('')}</div></div>`;
    else if (p.type === 'len') html += lenField(p.label, p.k, it[p.k], u);
  }
  if (def.resize === 'uniform') html += lenField(it.type === 'round' || it.type === 'highboy' || it.type === 'cake' ? 'Diameter' : 'Size', 'size', it.w, u);
  else if (def.resize && def.resize !== 'grid') html += `<div class="row">${lenField('Width', 'w', it.w, u)}${lenField('Depth', 'd', it.d, u)}</div>`;
  else if (def.resize === 'grid') html += `<p class="hint" style="margin:-4px 0 12px">Footprint ${fmtLen(it.w, u)} × ${fmtLen(it.d, u)}. Drag the handles to add rows or seats.</p>`;
  html += `<div class="row">${lenField('X', 'x', it.x, u)}${lenField('Y', 'y', it.y, u)}</div>`;
  if (seats && it.type !== 'chair') html += tableGuestsHTML(it);
  html += `<div class="field"><label>Rotation</label><div class="row3"><button class="btn" data-act="rot" data-d="-90" title="Rotate left">${ICON.rotl}</button><div class="inp"><input type="number" data-k="rot" data-kind="num" value="${it.rot}" step="15"/><span class="unit">°</span></div><button class="btn" data-act="rot" data-d="90" title="Rotate right">${ICON.rot}</button></div></div>`;
  html += `<div class="divider"></div>
    <div class="btn-row">
      <button class="btn" data-act="dup">${ICON.dup} Duplicate</button>
      <button class="btn" data-act="lock">${it.locked ? ICON.unlock + ' Unlock' : ICON.lock + ' Lock'}</button>
    </div>
    <div class="btn-row">
      <button class="btn" data-act="array">${ICON.grid} Repeat…</button>
      <button class="btn" data-act="view3d">${ICON.eye} View from here</button>
    </div>
    <div class="btn-row"><button class="btn danger" data-act="del">${ICON.del} Delete</button></div>`;
  return html;
}

function tableGuestsHTML(it) {
  const here = guestsAt(it.id), waiting = store.doc.guests.filter((g) => !g.table);
  let h = `<div class="field table-guests"><span class="lbl">Guests here · ${here.length}/${seatCount(it)}</span>`;
  h += here.map((g) => `<div class="g-row"><span class="g-name"><b>${esc(g.name)}</b>${g.group ? `<small>${esc(g.group)}</small>` : ''}</span><button class="g-x" data-act="unseat" data-gid="${g.id}" aria-label="Unseat ${esc(g.name)}">×</button></div>`).join('');
  if (freeSeats(it) > 0 && waiting.length) h += `<div class="inp" style="margin-top:6px"><select data-act-change="seatHere"><option value="">+ Seat a guest here…</option>${waiting.map((g) => `<option value="${g.id}">${esc(g.name)}${g.group ? ' · ' + esc(g.group) : ''}</option>`).join('')}</select></div>`;
  else if (!store.doc.guests.length) h += `<p class="hint">No guest list yet. <a href="#" data-act="toGuests">Add guests</a> to plan who sits here.</p>`;
  return h + '</div>';
}

function multiHTML(sel) {
  const seats = sel.reduce((a, i) => a + seatCount(i), 0);
  const types = new Set(sel.map((i) => i.type));
  const one = types.size === 1 ? BY_TYPE[sel[0].type] : null;
  let html = `<div class="insp-title"><span class="ic">${ICON.grid}</span><div><b>${sel.length} items</b><small>${seats ? seats + ' seats · ' : ''}${one ? esc(one.name) : 'mixed'}</small></div></div>`;
  html += `<div class="field"><span class="lbl">Align</span><div class="icon-row">
    <button class="btn" data-act="align" data-v="l" title="Align left">${ICON.alL}</button><button class="btn" data-act="align" data-v="c" title="Align centres horizontally">${ICON.alC}</button><button class="btn" data-act="align" data-v="r" title="Align right">${ICON.alR}</button>
    <button class="btn" data-act="align" data-v="t" title="Align top">${ICON.alT}</button><button class="btn" data-act="align" data-v="m" title="Align middles">${ICON.alM}</button><button class="btn" data-act="align" data-v="b" title="Align bottom">${ICON.alB}</button></div></div>`;
  html += `<div class="field"><span class="lbl">Distribute evenly</span><div class="btn-row" style="margin:0"><button class="btn" data-act="dist" data-v="h" ${sel.length < 3 ? 'disabled' : ''}>${ICON.disH} Across</button><button class="btn" data-act="dist" data-v="v" ${sel.length < 3 ? 'disabled' : ''}>${ICON.disV} Down</button></div></div>`;
  if (one?.props?.some((p) => p.k === 'seats')) {
    const vals = new Set(sel.map((i) => i.seats));
    html += `<div class="field"><label>Seats on each</label><div class="stepper"><button data-act="stepAll" data-d="-1">−</button><input type="number" data-k="seats" data-kind="intAll" value="${vals.size === 1 ? sel[0].seats : ''}" placeholder="mixed"/><button data-act="stepAll" data-d="1">+</button></div></div>`;
  }
  html += `<div class="divider"></div>
    <div class="btn-row"><button class="btn" data-act="grot">${ICON.rot} Rotate group</button><button class="btn" data-act="dup">${ICON.dup} Duplicate</button></div>
    <div class="btn-row"><button class="btn" data-act="lockAll">${ICON.lock} Lock all</button><button class="btn danger" data-act="del">${ICON.del} Delete</button></div>`;
  return html;
}

function issueText(it) {
  const { overlaps, outside } = store.issues;
  if (outside.includes(it.id)) return 'Sticks out past the walls.';
  const other = overlaps.find((p) => p.includes(it.id));
  if (other) {
    const o = byId(other[0] === it.id ? other[1] : other[0]);
    if (o?.type === 'door' || it.type === 'door') return `Blocks ${o?.type === 'door' ? 'a doorway' : describe(o)}. Keep about 1.5 m clear in front of doors.`;
    if (['bar', 'buffet', 'desk', 'dj'].includes(o?.type) || ['bar', 'buffet', 'desk', 'dj'].includes(it.type)) return `Crowds ${describe(o)}. Leave room for the queue or the staff behind it.`;
    return `Too close to ${describe(o)}. Chairs and clearances overlap.`;
  }
  return '';
}
const describe = (o) => (o ? (BY_TYPE[o.type].isTable && o.label ? `table ${o.label}` : (o.label || BY_TYPE[o.type].name).toLowerCase()) : 'something');

// inspector input handling
const inspBody = $('#inspBody');
inspBody.addEventListener('focusin', (e) => { if (e.target.dataset.k && e.target.dataset.kind) { inspFocusLock = true; begin(); } });
inspBody.addEventListener('focusout', (e) => { if (e.target.dataset.k && e.target.dataset.kind) { inspFocusLock = false; end(); emit('doc'); } });
inspBody.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'gSearch') { gFilter = t.value; renderInspector(); return; }
  if (t.dataset.kind === 'text' || t.dataset.kind === 'bool' || t.dataset.kind === 'select') applyField(t);
});
inspBody.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.actChange === 'seatHere') { const it = selected()[0]; if (t.value && it) assign([t.value], it.id); return; }
  if (t.classList.contains('g-sel')) { const r = assign([t.dataset.gid], t.value || null); if (r.full) toast('That table is full.'); return; }
  if (t.dataset.k && !['text', 'bool', 'select'].includes(t.dataset.kind)) applyField(t);
});
inspBody.addEventListener('keydown', (e) => {
  if (e.target.id === 'gSearch' && e.key === 'Enter') { // jump to the first match's table
    const f = gFilter.trim().toLowerCase();
    const g = store.doc.guests.find((x) => x.table && (x.name.toLowerCase().includes(f) || (x.group || '').toLowerCase().includes(f)));
    if (g) showTable(g.table, `${g.name} → ${tableName(byId(g.table))}`);
    else toast('No seated guest matches that.');
    return;
  }
  if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); if (e.key === 'Escape') e.target.blur();
});
function showTable(id, msg) {
  if (mode !== '2d') setMode('2d');
  store.sel = new Set([id]); emit('sel');
  editor.centerOn([id]); editor.flash([id]);
  if (msg) toast(msg);
}

function applyField(t) {
  const k = t.dataset.k, kind = t.dataset.kind, u = store.doc.venue.unit;
  let val;
  if (kind === 'len') { val = fromDisplay(t.value, u); if (val == null) return; }
  else if (kind === 'int' || kind === 'intAll') { val = parseInt(t.value, 10); if (t.value === '' && k === 'v.target') val = 0; if (!isFinite(val)) return; }
  else if (kind === 'num') { val = parseFloat(t.value); if (!isFinite(val)) return; }
  else if (kind === 'bool') val = t.checked;
  else val = t.value;
  const wasLocked = inspFocusLock;
  if (!wasLocked) begin();
  if (k.startsWith('v.')) {
    const key = k.slice(2);
    if (key === 'w' || key === 'd' || key === 'h') val = clamp(val, 2, 300);
    store.doc.venue[key] = val;
    if (key === 'w' || key === 'd') editor.fit();
  } else if (kind === 'intAll') {
    for (const it of selected()) setProp(it, k, val);
  } else {
    const it = selected()[0]; if (!it) return;
    if (k === 'size') { const def = BY_TYPE[it.type]; it.w = it.d = clamp(val, def.min || 0.3, def.max || 50); }
    else if (k === 'rot') it.rot = ((Math.round(val) % 360) + 360) % 360;
    else setProp(it, k, val);
  }
  if (!wasLocked) end();
  emit('doc');
  if (kind !== 'text') refreshInspectorValues();
}
function setProp(it, k, val) {
  const def = BY_TYPE[it.type];
  const p = def.props?.find((q) => q.k === k);
  if (p && p.type === 'int') val = clamp(val, p.min, p.max);
  if ((k === 'w' || k === 'd') && def.min) val = clamp(val, def.min, def.max || 300);
  it[k] = val;
  if (def.sizeFrom) Object.assign(it, def.sizeFrom(it));
}
function refreshInspectorValues() {
  // keep focus where it is; refresh everything else
  const a = document.activeElement;
  const k = a && inspBody.contains(a) ? a.dataset.k : null;
  renderInspector();
  if (k) { const n = inspBody.querySelector(`[data-k="${CSS.escape(k)}"]`); n?.focus(); }
}

inspBody.addEventListener('click', (e) => {
  const gb = e.target.closest('[data-gact],[data-gdel],[data-gtable]');
  if (gb) return guestAction(gb);
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.tagName === 'A') e.preventDefault();
  const act = b.dataset.act, sel = selected();
  switch (act) {
    case 'unit': change((d) => { d.venue.unit = b.dataset.v; }); renderLibrary($('#libSearch').value); break;
    case 'wall': change((d) => { d.venue.wall = b.dataset.v; }); break;
    case 'fit': editor.fit(); break;
    case 'clear': {
      if (!store.doc.items.length) break;
      change((d) => { d.items = []; }); clearSel();
      toast('Room cleared', { action: 'Undo', fn: undo });
      break;
    }
    case 'step': { const it = sel[0]; change(() => setProp(it, b.dataset.k, (it[b.dataset.k] | 0) + +b.dataset.d)); break; }
    case 'stepAll': change(() => sel.forEach((it) => setProp(it, 'seats', (it.seats | 0) + +b.dataset.d))); break;
    case 'color': change(() => { sel[0][b.dataset.k] = b.dataset.v; }); break;
    case 'rot': change(() => sel.forEach((it) => { it.rot = (((it.rot + +b.dataset.d) % 360) + 360) % 360; })); break;
    case 'dup': duplicate(); break;
    case 'lock': change(() => { sel[0].locked = !sel[0].locked; }); break;
    case 'lockAll': { const to = !sel.every((i) => i.locked); change(() => sel.forEach((i) => { i.locked = to; })); toast(to ? 'Locked. Locked items can’t be dragged by accident.' : 'Unlocked'); break; }
    case 'del': removeSelected(); break;
    case 'align': align(b.dataset.v); break;
    case 'dist': distribute(b.dataset.v); break;
    case 'grot': rotateGroup(90); break;
    case 'array': openArray(sel[0]); break;
    case 'view3d': viewFrom(sel[0]); break;
    case 'unseat': assign([b.dataset.gid], null); break;
    case 'toGuests': tab = 'guests'; renderInspector(); openAddGuests(); break;
  }
});
$$('.insp-tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; renderInspector(); openInspector(); }));

// ---------------------------------------------------------------- guests
function guestAction(b) {
  if (b.dataset.gdel) {
    const id = b.dataset.gdel, g = store.doc.guests.find((x) => x.id === id);
    change((d) => { d.guests = d.guests.filter((x) => x.id !== id); });
    toast(`Removed ${g?.name || 'guest'}`, { action: 'Undo', fn: undo });
    return;
  }
  if (b.dataset.gtable) { showTable(b.dataset.gtable); return; }
  const a = b.dataset.gact;
  if (a === 'add') openAddGuests();
  if (a === 'auto') {
    if (!seatables().length) { toast('Add some tables first.'); return; }
    const r = autoSeat();
    toast(r.left ? `Seated ${r.placed}. ${r.left} still need a seat. Add tables or seats.` : `Seated ${r.placed} guests, keeping groups together.`, { action: 'Undo', fn: undo });
  }
  if (a === 'unseat') { change((d) => d.guests.forEach((g) => { g.table = null; g.seat = null; })); toast('Everyone unseated', { action: 'Undo', fn: undo }); }
  if (a === 'csv') download(new Blob([toCSV()], { type: 'text/csv' }), fileName('guests.csv').replace('.guests.csv', '-guests.csv'));
  if (a === 'print') printPlan(true);
}
function openAddGuests() {
  openModal(addGuestsModalHTML(), 'narrow');
  const ta = $('#gText'), count = () => { $('#gCount').textContent = `${parseGuests(ta.value).length} guests`; };
  ta.addEventListener('input', count);
  $('[data-gsample]').onclick = () => { ta.value = SAMPLE; count(); };
  $('#gGo').onclick = () => {
    const list = parseGuests(ta.value);
    if (!list.length) { ta.focus(); return; }
    change((d) => d.guests.push(...list));
    closeModal(); tab = 'guests'; renderInspector();
    const st = stats();
    toast(`Added ${list.length} guests${st.seats < st.guests ? ` · you need ${st.guests - st.seats} more seats` : ''}`, { action: 'Undo', fn: undo });
  };
  setTimeout(() => ta.focus(), 40);
}
// drag a guest row onto a table in the 2D plan
let gDrag = null;
inspBody.addEventListener('pointerdown', (e) => {
  const grip = e.target.closest('.g-grip'); if (!grip) return;
  const row = grip.closest('[data-gid]');
  gDrag = { id: row.dataset.gid, x: e.clientX, y: e.clientY, moved: false, pid: e.pointerId };
  grip.setPointerCapture(e.pointerId);
});
inspBody.addEventListener('pointermove', (e) => {
  if (!gDrag || e.pointerId !== gDrag.pid) return;
  if (!gDrag.moved && Math.hypot(e.clientX - gDrag.x, e.clientY - gDrag.y) > 5) {
    gDrag.moved = true;
    const g = store.doc.guests.find((x) => x.id === gDrag.id);
    $('#ghost').innerHTML = `🪑 <span>${esc(g?.name)}</span>`; $('#ghost').hidden = false;
    if (mode !== '2d') setMode('2d');
    if (window.innerWidth <= 820) $('#insp').classList.remove('open');
  }
  if (gDrag.moved) {
    const gh = $('#ghost'); gh.style.left = e.clientX + 'px'; gh.style.top = e.clientY + 'px';
    const r = $('#plan').getBoundingClientRect();
    const it = editor.hitItem(...editor.s2w(e.clientX - r.left, e.clientY - r.top));
    const tgt = it && seatCount(it) > 0 && it.type !== 'chair' ? it.id : null;
    if (tgt !== editor.hover) { editor.hover = tgt; editor.request(); }
  }
});
inspBody.addEventListener('pointerup', (e) => {
  if (!gDrag || e.pointerId !== gDrag.pid) return;
  const d = gDrag; gDrag = null; $('#ghost').hidden = true; editor.hover = null;
  if (!d.moved) return;
  const r = $('#plan').getBoundingClientRect();
  const it = editor.hitItem(...editor.s2w(e.clientX - r.left, e.clientY - r.top));
  if (!it || !(seatCount(it) > 0)) { toast('Drop the name onto a table.'); return; }
  const res = assign([d.id], it.id);
  toast(res.full ? `${tableName(it)} is full.` : `Seated at ${tableName(it)}`);
  editor.flash([it.id]);
});

// ---------------------------------------------------------------- operations
function duplicate() {
  const sel = selected(); if (!sel.length) return;
  const bb = sel.map(bodyAABB).reduce(unionBB);
  const dx = sel.length === 1 ? 0 : 0, offs = bb.x1 - bb.x0 + 1;
  let n = nextTableNumber();
  const copies = sel.map((it) => {
    const c = { ...structuredClone(it), id: uid(), locked: false };
    c.x += sel.length === 1 ? 0 : offs + dx;
    if (BY_TYPE[c.type].isTable && /^\d+$/.test(c.label)) c.label = String(n++);
    return c;
  });
  if (sel.length === 1) placeFree(Object.assign(copies[0], { x: copies[0].x + (bb.x1 - bb.x0) + 0.5 }));
  change((d) => d.items.push(...copies));
  select(copies.map((c) => c.id));
}
function removeSelected() {
  const ids = new Set(store.sel); if (!ids.size) return;
  const locked = selected().filter((i) => i.locked).length;
  change((d) => { d.items = d.items.filter((i) => !ids.has(i.id) || i.locked); d.guests?.forEach((g) => { if (ids.has(g.table)) { g.table = null; g.seat = null; } }); });
  clearSel();
  toast(locked ? `Deleted ${ids.size - locked}. ${locked} locked item${locked > 1 ? 's' : ''} kept.` : `Deleted ${ids.size} item${ids.size > 1 ? 's' : ''}`, { action: 'Undo', fn: undo });
}
function align(how) {
  const sel = selected().filter((i) => !i.locked); if (sel.length < 2) return;
  const bbs = sel.map(bodyAABB), all = bbs.reduce(unionBB);
  change(() => sel.forEach((it, i) => {
    const b = bbs[i];
    if (how === 'l') it.x += all.x0 - b.x0; if (how === 'r') it.x += all.x1 - b.x1; if (how === 'c') it.x += (all.x0 + all.x1) / 2 - (b.x0 + b.x1) / 2;
    if (how === 't') it.y += all.y0 - b.y0; if (how === 'b') it.y += all.y1 - b.y1; if (how === 'm') it.y += (all.y0 + all.y1) / 2 - (b.y0 + b.y1) / 2;
  }));
}
function distribute(axis) {
  const sel = selected().filter((i) => !i.locked); if (sel.length < 3) return;
  const k = axis === 'h' ? 'x' : 'y';
  const s = [...sel].sort((a, b) => a[k] - b[k]);
  const a = s[0][k], b = s[s.length - 1][k];
  change(() => s.forEach((it, i) => { it[k] = +(a + ((b - a) * i) / (s.length - 1)).toFixed(3); }));
}
function rotateGroup(deg) {
  const sel = selected().filter((i) => !i.locked); if (!sel.length) return;
  const bb = sel.map(bodyAABB).reduce(unionBB), cx = (bb.x0 + bb.x1) / 2, cy = (bb.y0 + bb.y1) / 2;
  const a = rad(deg), c = Math.cos(a), s = Math.sin(a);
  change(() => sel.forEach((it) => {
    const dx = it.x - cx, dy = it.y - cy;
    it.x = +(cx + dx * c - dy * s).toFixed(3); it.y = +(cy + dx * s + dy * c).toFixed(3);
    it.rot = (((it.rot + deg) % 360) + 360) % 360;
  }));
}
function nudge(dx, dy) {
  const sel = selected().filter((i) => !i.locked); if (!sel.length) return;
  change(() => sel.forEach((it) => { it.x = +(it.x + dx).toFixed(3); it.y = +(it.y + dy).toFixed(3); }));
}
let clipboard = null;
function copy() { const s = selected(); if (s.length) { clipboard = structuredClone(s); toast(`Copied ${s.length} item${s.length > 1 ? 's' : ''}`); } }
function paste() {
  if (!clipboard) return;
  let n = nextTableNumber();
  const copies = clipboard.map((it) => { const c = { ...structuredClone(it), id: uid(), x: it.x + 1, y: it.y + 1, locked: false }; if (BY_TYPE[c.type].isTable && /^\d+$/.test(c.label)) c.label = String(n++); return c; });
  clipboard = copies.map((c) => structuredClone(c));
  change((d) => d.items.push(...copies));
  select(copies.map((c) => c.id));
}

// ---------------------------------------------------------------- repeat (array) dialog
function openArray(it) {
  if (!it) return;
  const u = store.doc.venue.unit;
  const o = obbAABB(footprintOBB(it));
  const gapX = +(o.x1 - o.x0 + store.doc.venue.minAisle).toFixed(2), gapY = +(o.y1 - o.y0 + store.doc.venue.minAisle).toFixed(2);
  openModal(`
    <h1>Repeat ${esc(BY_TYPE[it.type].name.toLowerCase())}</h1>
    <p class="sub">Make a grid of copies. Spacing is centre to centre and starts with your minimum aisle (${fmtLen(store.doc.venue.minAisle, u)}) between footprints.</p>
    <div class="row"><div class="field"><label>Columns</label><div class="inp"><input id="arC" type="number" min="1" max="40" value="3"/></div></div><div class="field"><label>Rows</label><div class="inp"><input id="arR" type="number" min="1" max="40" value="2"/></div></div></div>
    <div class="row"><div class="field"><label>Across</label><div class="inp"><input id="arX" type="number" step="0.1" value="${toDisplay(gapX, u)}"/><span class="unit">${u}</span></div></div><div class="field"><label>Down</label><div class="inp"><input id="arY" type="number" step="0.1" value="${toDisplay(gapY, u)}"/><span class="unit">${u}</span></div></div></div>
    <p class="hint" id="arInfo"></p>
    <div class="btn-row" style="margin-top:16px"><button class="btn" data-close="modal">Cancel</button><button class="btn accent" id="arGo">Create copies</button></div>`, 'narrow');
  const info = () => { const c = +$('#arC').value || 1, r = +$('#arR').value || 1; $('#arInfo').textContent = `${c * r - 1} new item${c * r - 1 === 1 ? '' : 's'} · ${seatCount(it) * c * r} seats in total`; };
  $$('#modalBody input').forEach((i) => i.addEventListener('input', info)); info();
  $('#arGo').onclick = () => {
    const c = clamp(+$('#arC').value | 0, 1, 40), r = clamp(+$('#arR').value | 0, 1, 40);
    const sx = fromDisplay($('#arX').value, u) || gapX, sy = fromDisplay($('#arY').value, u) || gapY;
    let n = nextTableNumber();
    const made = [];
    for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
      if (!i && !j) continue;
      const cp = { ...structuredClone(it), id: uid(), x: +(it.x + i * sx).toFixed(3), y: +(it.y + j * sy).toFixed(3), locked: false };
      if (BY_TYPE[cp.type].isTable && /^\d+$/.test(cp.label)) cp.label = String(n++);
      made.push(cp);
    }
    change((d) => d.items.push(...made));
    select([it.id, ...made.map((m) => m.id)]);
    closeModal();
    const ids = new Set(made.map((m) => m.id));
    const out = store.issues.outside.filter((id) => ids.has(id)).length;
    const clash = made.filter((m) => store.issues.overlaps.some((p) => p.includes(m.id))).length;
    toast(`Created ${made.length} copies${out ? ` · ${out} outside the room` : ''}${clash ? ` · ${clash} clashing` : ''}`, { action: 'Undo', fn: undo });
    if (out || clash) editor.fit();
  };
}

// ---------------------------------------------------------------- selection bar
const selBar = $('#selBar');
function updateSelBar() {
  const sel = selected();
  if (!sel.length || mode !== '2d' || editor.drag) { selBar.hidden = true; return; }
  const bb = sel.map((i) => obbAABB(footprintOBB(i))).reduce(unionBB);
  const [x0, y0] = editor.w2s(bb.x0, bb.y0), [x1] = editor.w2s(bb.x1, bb.y0);
  const one = sel.length === 1 ? sel[0] : null;
  selBar.innerHTML = `
    <button data-sb="dup" title="Duplicate (Ctrl+D)">${ICON.dup}</button>
    <button data-sb="rot" title="Rotate 90° (R)">${ICON.rot}</button>
    ${one ? `<button data-sb="view" title="See this spot in 3D">${ICON.eye} 3D</button>` : ''}
    <button data-sb="lock" title="Lock (L)">${sel.every((i) => i.locked) ? ICON.unlock : ICON.lock}</button>
    <button data-sb="del" class="warn" title="Delete (Del)">${ICON.del}</button>`;
  selBar.hidden = false;
  const w = selBar.offsetWidth, W = stageEl.clientWidth;
  const top = y0 - 14 - (sel.length === 1 && !one.locked ? 34 : 0);
  selBar.style.left = clamp((x0 + x1) / 2, w / 2 + 8, W - w / 2 - 8) + 'px';
  selBar.style.top = Math.max(top, 56) + 'px';
}
selBar.addEventListener('pointerdown', (e) => e.stopPropagation());
selBar.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sb]'); if (!b) return;
  const sel = selected();
  if (b.dataset.sb === 'dup') duplicate();
  if (b.dataset.sb === 'rot') sel.length > 1 ? rotateGroup(90) : change(() => sel.forEach((it) => { if (!it.locked) it.rot = (it.rot + 90) % 360; }));
  if (b.dataset.sb === 'lock') { const to = !sel.every((i) => i.locked); change(() => sel.forEach((i) => { i.locked = to; })); }
  if (b.dataset.sb === 'del') removeSelected();
  if (b.dataset.sb === 'view') viewFrom(sel[0]);
});

// ---------------------------------------------------------------- stats
function renderStats() {
  const s = stats(), u = store.doc.venue.unit;
  const per = s.perSeat;
  let label = '—', pct = 0, color = 'var(--muted)';
  if (s.seats) {
    if (per < 0.9) { label = 'Packed'; color = 'var(--warn)'; }
    else if (per < 1.3) { label = 'Snug'; color = 'var(--amber)'; }
    else if (per < 2.2) { label = 'Comfortable'; color = 'var(--ok)'; }
    else { label = 'Roomy'; color = 'var(--ok)'; }
    pct = clamp((per / 3) * 100, 4, 100);
  }
  const { overlaps, outside } = store.issues;
  const nIss = overlaps.length + outside.length;
  const perTxt = u === 'ft' ? `${(per / 0.0929).toFixed(0)} ft²` : `${per.toFixed(1)} m²`;
  const need = Math.max(store.doc.venue.target || 0, s.guests);
  const cap = !need ? '' : s.seats >= need
    ? `<div class="cap-line ok">✓ <b>${s.seats}</b> seats for <b>${need}</b> guests · ${s.seats - need} spare</div>`
    : `<div class="cap-line bad">⚠ <b>${need - s.seats}</b> seats short for ${need} guests</div>`;
  $('#statsCard').innerHTML = `
    <div class="stats-grid">
      <div class="stat"><b>${s.seats.toLocaleString()}</b><small>Seats</small></div>
      ${s.tables ? `<div class="stat"><b>${s.tables}</b><small>Tables</small></div>` : `<div class="stat"><b>${s.items}</b><small>Items</small></div>`}
      <div class="stat"><b>${fmtArea(s.area, u).replace(/ .*/, '')}</b><small>${u === 'ft' ? 'ft²' : 'm²'} room</small></div>
    </div>
    <div class="density">${s.seats ? `Space per seat: <b>${perTxt}</b> · <b style="color:${color}">${label}</b>` : 'Add tables or chairs to see capacity.'}<div class="meter"><i style="width:${pct}%;background:${color}"></i></div></div>${cap}
    ${nIss ? `<button class="issue-btn" id="issueBtn">⚠ ${overlaps.length ? `${overlaps.length} clash${overlaps.length > 1 ? 'es' : ''}` : ''}${overlaps.length && outside.length ? ' · ' : ''}${outside.length ? `${outside.length} outside the room` : ''}<span style="margin-left:auto">Show →</span></button>`
      : `<div class="issue-btn ok">✓ No clashes. Everything fits.</div>`}`;
  $('#issueBtn')?.addEventListener('click', nextIssue);
}
let issueIdx = 0;
function nextIssue() {
  const { overlaps, outside } = store.issues;
  const list = [...overlaps, ...outside.map((id) => [id])];
  if (!list.length) return;
  const pair = list[issueIdx++ % list.length];
  select(pair);
  if (mode === '2d') { editor.centerOn(pair); editor.flash(pair); }
  openInspector();
}

// ---------------------------------------------------------------- 2D / 3D
async function setMode(m) {
  if (m === mode) return;
  mode = m;
  $('#v2d').classList.toggle('on', m === '2d'); $('#v3d').classList.toggle('on', m === '3d');
  $('#v2d').setAttribute('aria-selected', m === '2d'); $('#v3d').setAttribute('aria-selected', m === '3d');
  $('#tools2d').hidden = m !== '2d'; $('#tools3d').hidden = m !== '3d';
  $('#plan').hidden = m !== '2d'; $('#gl').hidden = m !== '3d';
  $('#zoomBar').hidden = m !== '2d'; $('#cursorPos').hidden = m !== '2d';
  if (m === '3d') {
    if (!view3d) {
      $('#gl').innerHTML = '<div style="position:absolute;inset:0;display:grid;place-items:center;color:#8a8378;font-weight:600">Building 3D…</div>';
      const { View3D } = await import('./view3d.js');
      $('#gl').innerHTML = '';
      view3d = new View3D($('#gl'), {
        mode: (md) => { $('#walkHint').hidden = md !== 'walk'; $$('[data-cam]').forEach((b) => b.classList.toggle('on', md === 'walk' ? b.dataset.cam === 'walk' : b.dataset.cam === camPreset)); },
        dblItem: (it) => viewFrom(it),
      });
    }
    if (mode === '3d') view3d.setActive(true);
    $('#hint3d').hidden = localStorage.getItem('layoutmap.hint3d') === '1';
  } else {
    $('#hint3d').hidden = true;
    view3d?.setActive(false);
    $('#walkHint').hidden = true;
    editor.resize();
  }
  updateSelBar();
}
$('#hint3dX').onclick = () => { $('#hint3d').hidden = true; localStorage.setItem('layoutmap.hint3d', '1'); };
$('#v2d').onclick = () => setMode('2d');
$('#v3d').onclick = () => setMode('3d');
let camPreset = 'iso';
$$('[data-cam]').forEach((b) => b.addEventListener('click', () => {
  camPreset = b.dataset.cam === 'walk' ? camPreset : b.dataset.cam;
  $$('[data-cam]').forEach((x) => x.classList.toggle('on', x === b));
  view3d?.preset(b.dataset.cam);
  $('#walkHint').hidden = b.dataset.cam !== 'walk';
}));
$('#labels3d').onclick = (e) => { if (!view3d) return; view3d.labelsOn = !view3d.labelsOn; e.currentTarget.classList.toggle('on', view3d.labelsOn); view3d.rebuild(); };
$('#exitWalk').onclick = () => { view3d?.preset(camPreset); $('#walkHint').hidden = true; };
$$('[data-walk]').forEach((b) => {
  const k = b.dataset.walk;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); view3d?.walk.keys.add(k); });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => view3d?.walk.keys.delete(k));
});
async function viewFrom(it) {
  await setMode('3d');
  view3d.viewFrom(it);
  $('#hint3d').hidden = true; localStorage.setItem('layoutmap.hint3d', '1');
  $('#walkHint').hidden = false;
  toast(BY_TYPE[it.type].seatsOf ? 'Seated view from the hardest seat to see from. Drag to look around.' : 'Eye-level view from here.');
}

// ---------------------------------------------------------------- top bar
$('#docName').addEventListener('focus', () => begin());
$('#docName').addEventListener('input', (e) => { store.doc.name = e.target.value; });
$('#docName').addEventListener('blur', () => { end(); });
$('#docName').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
$('#undoBtn').onclick = () => undo();
$('#redoBtn').onclick = () => redo();
$('#newBtn').onclick = () => openTemplates(false);
$('#helpBtn').onclick = openHelp;
$('#moreBtn').onclick = (e) => openMenu(e.currentTarget, [
  ['Layouts & templates', 'Open, duplicate or start a new layout', () => openTemplates(false)],
  ['Guests & seating', 'Guest list and seating chart', () => { tab = 'guests'; renderInspector(); $('#insp').classList.add('open'); }],
  ['Share link', 'Send this layout to someone', openShare],
  ['Help', 'Gestures and shortcuts', openHelp],
]);
$('#shareBtn').onclick = openShare;
$('#exportBtn').onclick = (e) => openMenu(e.currentTarget, [
  ['Floor plan image', 'High-res PNG of the 2D plan', exportPNG],
  ['3D snapshot', 'PNG of the current 3D camera', export3DShot],
  ['Print or save as PDF', 'Plan, plus the seating chart if you have guests', () => printPlan()],
  ['Guest list (.csv)', 'Name, group, table and seat', () => download(new Blob([toCSV()], { type: 'text/csv' }), fileName('csv'))],
  null,
  ['Download layout file', '.json you can reopen later', exportJSON],
  ['Open layout file…', 'Load a .json you saved before', importJSON],
  ['3D model (.glb)', 'For Blender, SketchUp, AR viewers', exportGLB],
]);

$('#zoomIn').onclick = () => editor.zoomBy(1.25);
$('#zoomOut').onclick = () => editor.zoomBy(0.8);
$('#zoomLabel').onclick = () => editor.fit();
$('#gridBtn').onclick = (e) => { editor.gridOn = !editor.gridOn; e.currentTarget.classList.toggle('on', editor.gridOn); editor.request(); };
$('#snapBtn').onclick = (e) => { editor.snapOn = !editor.snapOn; e.currentTarget.classList.toggle('on', editor.snapOn); };
$$('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool)));
function setTool(t) {
  editor.tool = t; editor.measure = null; editor.request();
  $$('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  $('#plan').style.cursor = t === 'pan' ? 'grab' : t === 'measure' ? 'crosshair' : '';
  if (t === 'measure') toast('Drag anywhere to measure. Press Esc when done.');
}

// mobile sheets
$('#fabAdd').onclick = () => $('#lib').classList.add('open');
$$('[data-close="lib"]').forEach((b) => (b.onclick = () => $('#lib').classList.remove('open')));
$('#statsCard').addEventListener('click', (e) => { if (window.innerWidth <= 820 && !e.target.closest('button')) $('#insp').classList.toggle('open'); });
function openInspector() { if (window.innerWidth <= 820) $('#insp').classList.add('open'); }

// ---------------------------------------------------------------- modals, menus, toasts
function openModal(html, cls = '') {
  $('#toasts').innerHTML = '';
  $('#modalBody').innerHTML = html;
  $('.modal-card').className = 'modal-card ' + cls;
  $('#modal').hidden = false;
  setTimeout(() => $('#modalBody').querySelector('input,button:not(.modal-x)')?.focus(), 30);
}
function closeModal() { $('#modal').hidden = true; }
$('#modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('[data-close="modal"]')) closeModal(); });

function openTemplates(first) {
  const lays = listLayouts().filter((l) => loadLayout(l.id));
  const ago = (t) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  openModal(`
    <h1>${first ? 'What are you planning?' : 'Your layouts'}</h1>
    <p class="sub">${first ? 'Pick a starting point. Everything is editable, and it all stays in your browser.' : 'Each layout is saved separately in this browser. Starting a new one never overwrites another.'}</p>
    ${lays.length && !first ? `<div class="layouts">${lays.map((l) => `<div class="lay ${l.id === store.doc.id ? 'cur' : ''}"><div><b>${esc(l.name)}</b><small>${l.seats} seats · ${l.items} items${l.guests ? ` · ${l.guests} guests` : ''} · ${ago(l.updated)}</small></div>
      ${l.id === store.doc.id ? '<button class="btn small" data-close="modal">Keep editing</button>' : `<button class="btn small" data-open="${l.id}">Open</button>`}
      <button class="icon-btn" data-dup="${l.id}" title="Duplicate">${ICON.dup}</button><button class="icon-btn" data-del="${l.id}" title="Delete">${ICON.del}</button></div>`).join('')}</div>` : ''}
    ${first ? '' : '<p class="h3">Start something new</p>'}
    <div class="tpl-grid">${TEMPLATES.filter((t) => t.id !== 'blank').map((t) => `<button class="tpl" data-tpl="${t.id}"><div class="thumb" data-thumb="${t.id}"></div><div class="tx"><b>${t.emoji} ${esc(t.name)}</b><small>${esc(t.blurb)}</small></div></button>`).join('')}</div>
    <form class="custom-room" id="customRoom"><b>Or measure your own room:</b>
      <div class="inp"><input id="crW" type="number" min="2" max="300" step="0.5" value="20" aria-label="Room width"/></div> ×
      <div class="inp"><input id="crD" type="number" min="2" max="300" step="0.5" value="14" aria-label="Room length"/></div>
      <div class="seg"><button type="button" data-cru="m" class="on">m</button><button type="button" data-cru="ft">ft</button></div>
      <button class="btn accent" type="submit">Create empty room</button></form>`);
  requestAnimationFrame(() => renderThumbs());
  let cru = 'm';
  $$('[data-cru]').forEach((b) => (b.onclick = () => { cru = b.dataset.cru; $$('[data-cru]').forEach((x) => x.classList.toggle('on', x === b)); }));
  const startNew = (doc, msg) => {
    doc.id = first ? store.doc.id : newId();
    setDoc(doc);
    closeModal(); editor.fit(); tab = 'design'; renderInspector();
    if (view3d) { view3d._framed = false; if (mode === '3d') view3d.preset('iso'); }
    if (!first && msg) toast(msg);
  };
  $('#customRoom').onsubmit = (e) => {
    e.preventDefault();
    const w = fromDisplay($('#crW').value, cru), d = fromDisplay($('#crD').value, cru);
    if (!w || !d) return;
    const doc = TEMPLATES.find((t) => t.id === 'blank').build();
    doc.venue.w = clamp(w, 2, 300); doc.venue.d = clamp(d, 2, 300); doc.venue.unit = cru;
    doc.items[0].x = doc.venue.w / 2; doc.items[0].y = doc.venue.d - 0.1;
    startNew(doc, 'New empty room. Your other layouts are under Layouts.');
  };
  $$('[data-tpl]').forEach((b) => b.addEventListener('click', () => {
    const t = TEMPLATES.find((x) => x.id === b.dataset.tpl);
    startNew(t.build(), `Started “${t.name}”. Your other layouts are under Layouts.`);
  }));
  $$('[data-open]').forEach((b) => (b.onclick = () => { const d = loadLayout(b.dataset.open); if (d) { setDoc(d); closeModal(); editor.fit(); if (view3d) view3d._framed = false; } }));
  $$('[data-dup]').forEach((b) => (b.onclick = () => { const d = loadLayout(b.dataset.dup); if (d) { d.name += ' (copy)'; startNew(d, 'Duplicated'); } }));
  $$('[data-del]').forEach((b) => (b.onclick = () => {
    const id = b.dataset.del;
    if (id === store.doc.id) {
      const other = listLayouts().find((l) => l.id !== id && loadLayout(l.id));
      const gone = deleteLayout(id);
      if (other) setDoc(loadLayout(other.id)); else setDoc(TEMPLATES.find((t) => t.id === 'blank').build());
      editor.fit();
      toast(`Deleted “${gone?.name}”`, { action: 'Undo', fn: () => { restoreLayout(gone); setDoc(gone); editor.fit(); } });
    } else {
      const gone = deleteLayout(id);
      toast(`Deleted “${gone?.name}”`, { action: 'Undo', fn: () => restoreLayout(gone) });
    }
    openTemplates(false);
  }));
}
const thumbCache = {};
function renderThumbs() {
  const real = store.doc, realIssues = store.issues;
  for (const t of TEMPLATES) {
    const el = $(`[data-thumb="${t.id}"]`); if (!el) continue;
    if (!thumbCache[t.id]) {
      store.doc = t.build();
      const c = editor.exportPNG(14);
      thumbCache[t.id] = c.toDataURL('image/png');
    }
    el.style.backgroundImage = `url(${thumbCache[t.id]})`;
  }
  store.doc = real; store.issues = realIssues;
  editor.render();
}

function openHelp() {
  const rows = [
    ['Add an item', 'Click it in the Add panel, or drag it onto the plan'],
    ['Select several', 'Drag across empty floor, or <kbd>Shift</kbd>-click'],
    ['Pan', 'Hold <kbd>Space</kbd> and drag, right-drag, or two-finger scroll'],
    ['Zoom', '<kbd>Ctrl</kbd> + scroll, pinch, or <kbd>+</kbd> / <kbd>−</kbd>'],
    ['Fit room to screen', '<kbd>Shift</kbd> <kbd>1</kbd>'],
    ['Move precisely', 'Arrow keys (<kbd>Shift</kbd> = 1 m)'],
    ['Skip snapping', 'Hold <kbd>Alt</kbd> while dragging'],
    ['Rotate 90° / 15°', '<kbd>R</kbd> / <kbd>Shift</kbd> <kbd>R</kbd>'],
    ['Duplicate', '<kbd>Ctrl</kbd> <kbd>D</kbd>'],
    ['Copy / paste', '<kbd>Ctrl</kbd> <kbd>C</kbd> / <kbd>Ctrl</kbd> <kbd>V</kbd>'],
    ['Delete', '<kbd>Del</kbd> or <kbd>Backspace</kbd>'],
    ['Lock / unlock', '<kbd>L</kbd>'],
    ['Undo / redo', '<kbd>Ctrl</kbd> <kbd>Z</kbd> / <kbd>Ctrl</kbd> <kbd>Shift</kbd> <kbd>Z</kbd>'],
    ['Measure tool', '<kbd>M</kbd>'],
    ['2D plan / 3D view', '<kbd>2</kbd> / <kbd>3</kbd>'],
    ['Walk in 3D', '<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, drag to look, double-click to jump'],
  ];
  openModal(`<h1>Shortcuts & tips</h1><p class="sub">Your layout autosaves in this browser. Use Share to send it, or Export to download a file.</p>
    <table class="kbd-table">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`, 'narrow');
}

async function openShare() {
  openModal(`<h1>Share this layout</h1><p class="sub">The whole layout is packed into the link itself. Nothing is uploaded. Anyone with the link gets their own copy to edit.</p>
    <div class="share-box"><input id="shareUrl" readonly value="Generating…"/><button class="btn accent" id="copyShare">Copy link</button></div>
    <p class="hint" id="shareInfo"></p>`, 'narrow');
  const code = await encodeDoc(store.doc);
  const url = `${location.origin}${location.pathname}#d=${code}`;
  $('#shareUrl').value = url;
  $('#shareInfo').textContent = url.length > 8000 ? `Long link (${(url.length / 1000).toFixed(0)}k characters). Some chat apps may cut it off. For big layouts, Export → Download layout file instead.` : `${url.length.toLocaleString()} characters`;
  $('#copyShare').onclick = async () => {
    try { await navigator.clipboard.writeText(url); } catch { $('#shareUrl').select(); document.execCommand('copy'); }
    $('#copyShare').textContent = 'Copied ✓';
  };
}

function openMenu(anchor, items) {
  const m = $('#menu');
  m.innerHTML = items.map((x, i) => (x ? `<button data-i="${i}"><span><b>${x[0]}</b><small>${x[1]}</small></span></button>` : '<hr/>')).join('');
  m.hidden = false;
  const r = anchor.getBoundingClientRect();
  m.style.top = r.bottom + 6 + 'px';
  m.style.left = Math.min(r.right - m.offsetWidth, window.innerWidth - m.offsetWidth - 8) + 'px';
  m.onclick = (e) => { const b = e.target.closest('[data-i]'); if (!b) return; m.hidden = true; items[+b.dataset.i][2](); };
  setTimeout(() => document.addEventListener('pointerdown', function off(e) { if (!m.contains(e.target)) { m.hidden = true; document.removeEventListener('pointerdown', off); } }), 0);
}

function toast(msg, opts = {}) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span>${esc(msg)}</span>${opts.action ? `<button>${esc(opts.action)}</button>` : ''}`;
  if (opts.action) el.querySelector('button').onclick = () => { opts.fn(); el.remove(); };
  const box = $('#toasts');
  while (box.children.length > 1) box.firstChild.remove();
  box.appendChild(el);
  setTimeout(() => el.remove(), opts.action ? 5000 : 2600);
}

// ---------------------------------------------------------------- export / import / share encoding
const fileName = (ext) => (store.doc.name || 'layout').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').toLowerCase() + '.' + ext;
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function exportPNG() {
  const v = store.doc.venue;
  const px = clamp(Math.floor(4000 / Math.max(v.w, v.d)), 20, 120);
  const c = editor.exportPNG(px, `${store.doc.name} · ${stats().seats} seats · ${fmtLen(v.w, v.unit)} × ${fmtLen(v.d, v.unit)}`);
  c.toBlob((b) => download(b, fileName('png')));
}
async function export3DShot() {
  await setMode('3d');
  await new Promise((r) => setTimeout(r, 300));
  const url = view3d.snapshot();
  const b = await (await fetch(url)).blob();
  download(b, fileName('3d.png'));
}
function printPlan(withChart = store.doc.guests.some((g) => g.table)) {
  const v = store.doc.venue;
  const c = editor.exportPNG(clamp(Math.floor(3000 / Math.max(v.w, v.d)), 20, 100), `${store.doc.name} · ${stats().seats} seats`);
  let p = $('#printOut'); if (!p) { p = document.createElement('div'); p.id = 'printOut'; document.body.appendChild(p); }
  p.innerHTML = `<img src="${c.toDataURL('image/png')}" alt="Floor plan"/>` + (withChart ? seatingChartHTML(esc) : '');
  setTimeout(() => window.print(), 100);
}
function exportJSON() { download(new Blob([JSON.stringify(store.doc, null, 1)], { type: 'application/json' }), fileName('json')); }
function importJSON() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    try {
      const doc = JSON.parse(await inp.files[0].text());
      if (!doc.venue || !Array.isArray(doc.items)) throw new Error('bad');
      doc.items = doc.items.filter((i) => BY_TYPE[i.type]);
      begin(); store.doc = doc; doc.guests ||= []; end(); store.sel.clear(); emit('doc'); emit('sel'); editor.fit();
      toast(`Opened “${doc.name}”`, { action: 'Undo', fn: undo });
    } catch { toast('That file isn’t a LayoutMap layout.'); }
  };
  inp.click();
}
async function exportGLB() {
  if (!view3d) await setMode('3d');
  toast('Preparing 3D model…');
  const blob = await view3d.exportGLB();
  download(blob, fileName('glb'));
}
async function encodeDoc(doc) {
  const bytes = new TextEncoder().encode(JSON.stringify(doc));
  let out = bytes;
  if (window.CompressionStream) out = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  let bin = ''; for (const b of out) bin += String.fromCharCode(b);
  return (window.CompressionStream ? 'z' : 'j') + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function decodeDoc(code) {
  const kind = code[0], b64 = code.slice(1).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64), bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  let text;
  if (kind === 'z') text = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  else text = new TextDecoder().decode(bytes);
  const doc = JSON.parse(text);
  if (!doc.venue || !Array.isArray(doc.items)) throw new Error('bad');
  doc.items = doc.items.filter((i) => BY_TYPE[i.type]); doc.guests ||= [];
  return doc;
}

// ---------------------------------------------------------------- keyboard
window.addEventListener('keydown', (e) => {
  const t = e.target;
  const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  const mod = e.ctrlKey || e.metaKey;
  if (e.key === 'Escape') {
    if (!$('#modal').hidden) return closeModal();
    if (!$('#menu').hidden) { $('#menu').hidden = true; return; }
    if (editor.tool !== 'select') return setTool('select');
    if (view3d?.mode === 'walk') { view3d.preset(camPreset); $('#walkHint').hidden = true; return; }
    clearSel(); $('#lib').classList.remove('open'); return;
  }
  if (typing || !$('#modal').hidden) return;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
  if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
  if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicate(); return; }
  if (mod && e.key.toLowerCase() === 'c') { copy(); return; }
  if (mod && e.key.toLowerCase() === 'v') { paste(); return; }
  if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); select(store.doc.items.map((i) => i.id)); return; }
  if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); toast('Already autosaved in this browser. Use Export to download a file.'); return; }
  if (mod) return;
  if (view3d?.mode === 'walk' && mode === '3d' && /^(KeyW|KeyA|KeyS|KeyD|Arrow)/.test(e.code)) return;
  const big = e.shiftKey ? 1 : editor.step;
  switch (e.key) {
    case 'Delete': case 'Backspace': e.preventDefault(); removeSelected(); break;
    case 'ArrowLeft': e.preventDefault(); nudge(-big, 0); break;
    case 'ArrowRight': e.preventDefault(); nudge(big, 0); break;
    case 'ArrowUp': e.preventDefault(); nudge(0, -big); break;
    case 'ArrowDown': e.preventDefault(); nudge(0, big); break;
    case 'r': case 'R': { const sel = selected(); if (!sel.length) break; const d = e.shiftKey ? 15 : 90; sel.length > 1 && !e.shiftKey ? rotateGroup(90) : change(() => sel.forEach((it) => { if (!it.locked) it.rot = (it.rot + d) % 360; })); break; }
    case 'l': case 'L': { const sel = selected(); if (!sel.length) break; const to = !sel.every((i) => i.locked); change(() => sel.forEach((i) => { i.locked = to; })); toast(to ? 'Locked' : 'Unlocked'); break; }
    case 'g': case 'G': $('#gridBtn').click(); break;
    case 'm': case 'M': setTool(editor.tool === 'measure' ? 'select' : 'measure'); break;
    case 'v': case 'V': setTool('select'); break;
    case 'h': case 'H': setTool('pan'); break;
    case '+': case '=': editor.zoomBy(1.25); break;
    case '-': case '_': editor.zoomBy(0.8); break;
    case '!': editor.fit(); break;
    case '2': setMode('2d'); break;
    case '3': setMode('3d'); break;
    case '?': openHelp(); break;
  }
  if (e.code === 'Digit1' && e.shiftKey) editor.fit();
});

// ---------------------------------------------------------------- keyboard access to the canvas
$('#plan').addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' || !store.doc.items.length) return;
  const list = [...store.doc.items].sort((a, b) => a.y - b.y || a.x - b.x);
  const cur = list.findIndex((i) => store.sel.has(i.id));
  const next = cur + (e.shiftKey ? -1 : 1);
  if (next < 0 || next >= list.length) { clearSel(); return; } // let focus leave the canvas at either end
  e.preventDefault();
  select([list[next].id]);
  editor.centerOn([list[next].id]);
});
function announce() {
  const sel = selected();
  if (!sel.length) return;
  const it = sel[0], n = seatCount(it);
  $('#sr').textContent = sel.length > 1 ? `${sel.length} items selected` :
    `${it.label ? it.label + ', ' : ''}${BY_TYPE[it.type].name}${n ? `, ${n} seats` : ''}, at ${fmtLen(it.x, store.doc.venue.unit)} across, ${fmtLen(it.y, store.doc.venue.unit)} down${issueText(it) ? '. Warning: ' + issueText(it) : ''}`;
}

// ---------------------------------------------------------------- reactive wiring
let lastSaveTxt = '';
on((what) => {
  if (what === 'doc') {
    editor.request();
    if (!inspFocusLock) renderInspector();
    renderStats();
    if ($('#docName') !== document.activeElement) $('#docName').value = store.doc.name;
    if (view3d && mode === '3d') { clearTimeout(on._t); on._t = setTimeout(() => view3d.rebuild(), 30); } else if (view3d) view3d.dirty = true;
    updateSelBar();
    $('#saveState').textContent = 'Saving…'; $('#saveState').classList.add('dirty');
  }
  if (what === 'live') {
    editor.request();
    if (view3d && mode === '3d') view3d.liveUpdate();
    if (!inspFocusLock) refreshPos();
    selBar.hidden = true;
  }
  if (what === 'sel') {
    editor.request();
    renderInspector();
    view3d?.syncSelection();
    updateSelBar();
    if (store.sel.size) openInspector();
    announce();
  }
  if (what === 'view') { $('#zoomLabel').textContent = Math.round((editor.view.s / 40) * 100) + '%'; updateSelBar(); }
  if (what === 'history') { $('#undoBtn').disabled = !canUndo(); $('#redoBtn').disabled = !canRedo(); }
  if (what === 'saved') { lastSaveTxt = 'Saved'; $('#saveState').textContent = lastSaveTxt; $('#saveState').classList.remove('dirty'); }
  if (what === 'savefail') { $('#saveState').textContent = 'Not saved (storage full)'; }
});
function refreshPos() {
  const it = selected()[0]; if (!it || store.sel.size !== 1) return;
  const u = store.doc.venue.unit;
  for (const k of ['x', 'y', 'w', 'd']) { const n = inspBody.querySelector(`[data-k="${k}"]`); if (n) n.value = toDisplay(it[k], u); }
  const r = inspBody.querySelector('[data-k="rot"]'); if (r) r.value = it.rot;
}
function unionBB(a, b) { return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }; }

// pointer up anywhere ends 2D drags (selection bar re-appears)
window.addEventListener('pointerup', () => setTimeout(updateSelBar, 0));

renderLibrary();
boot();
emit('history');
void blankDoc;
