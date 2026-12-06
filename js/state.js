// Single source of truth + undo/redo + autosave. No framework, no backend.
import { BY_TYPE, footprintOBB, obbAABB, obbOverlap, seatCount } from './catalog.js';

const listeners = new Set();
let undoStack = [], redoStack = [], pending = null;

export const store = {
  doc: null,
  sel: new Set(),
  issues: { overlaps: [], outside: [], ids: new Set() },
};

export function blankDoc(name = 'Untitled layout', w = 20, d = 14) {
  return {
    v: 2, id: newId(), name,
    venue: { w, d, h: 4, unit: 'm', floor: 'wood', wall: '#efe9df', minAisle: 1.2, target: 0 },
    items: [], guests: [],
  };
}

export function on(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function emit(what = 'doc') {
  if (what === 'doc') analyse();
  for (const fn of listeners) fn(what);
}

export function setDoc(doc, { keepHistory = false } = {}) {
  if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; flush(); } // never lose the last edit of the layout we're leaving
  if (!doc.guests) doc.guests = [];
  if (!doc.id) doc.id = newId();
  if (!keepHistory) { undoStack = []; redoStack = []; }
  store.doc = doc;
  store.sel.clear();
  save();
  emit('doc'); emit('sel');
}

// Transaction helpers: begin() snapshots, end() commits if anything changed.
export function begin() { if (!pending) pending = JSON.stringify(store.doc); }
export function end() {
  if (!pending) return;
  const now = JSON.stringify(store.doc);
  if (now !== pending) { undoStack.push(pending); if (undoStack.length > 200) undoStack.shift(); redoStack = []; save(); }
  pending = null;
  emit('history');
}
export function change(fn) { begin(); fn(store.doc); end(); emit('doc'); }

export function undo() {
  if (!undoStack.length) return false;
  redoStack.push(JSON.stringify(store.doc));
  store.doc = JSON.parse(undoStack.pop());
  pruneSel(); save(); emit('doc'); emit('sel'); emit('history');
  return true;
}
export function redo() {
  if (!redoStack.length) return false;
  undoStack.push(JSON.stringify(store.doc));
  store.doc = JSON.parse(redoStack.pop());
  pruneSel(); save(); emit('doc'); emit('sel'); emit('history');
  return true;
}
export const canUndo = () => undoStack.length > 0;
export const canRedo = () => redoStack.length > 0;

function pruneSel() {
  const ids = new Set(store.doc.items.map((i) => i.id));
  for (const id of [...store.sel]) if (!ids.has(id)) store.sel.delete(id);
}

export function select(ids, additive = false) {
  if (!additive) store.sel.clear();
  for (const id of ids) store.sel.add(id);
  emit('sel');
}
export function toggleSel(id) { store.sel.has(id) ? store.sel.delete(id) : store.sel.add(id); emit('sel'); }
export function clearSel() { if (store.sel.size) { store.sel.clear(); emit('sel'); } }
export const selected = () => store.doc.items.filter((i) => store.sel.has(i.id));
export const byId = (id) => store.doc.items.find((i) => i.id === id);

// ---- persistence: several layouts, each under its own key, plus a small index ----
const IDX = 'layoutmap.index.v1';
const DOCK = (id) => 'layoutmap.doc.' + id;
let saveTimer = null;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { saveTimer = null; flush(); }, 350);
}
function flush() {
  const d = store.doc;
  if (!d) return;
  try {
    if (!d.id) d.id = 'L' + Date.now().toString(36);
    localStorage.setItem(DOCK(d.id), JSON.stringify(d));
    const idx = listLayouts().filter((e) => e.id !== d.id);
    const st = stats();
    idx.unshift({ id: d.id, name: d.name, updated: Date.now(), seats: st.seats, items: d.items.length, guests: d.guests.length });
    localStorage.setItem(IDX, JSON.stringify(idx.slice(0, 50)));
    localStorage.setItem('layoutmap.current', d.id);
    emit('saved');
  } catch (e) { emit('savefail'); }
}
window.addEventListener('beforeunload', () => { if (saveTimer) { clearTimeout(saveTimer); flush(); } });
export function listLayouts() { try { return JSON.parse(localStorage.getItem(IDX)) || []; } catch { return []; } }
export function loadLayout(id) { try { return JSON.parse(localStorage.getItem(DOCK(id))); } catch { return null; } }
export function deleteLayout(id) {
  const doc = loadLayout(id);
  localStorage.removeItem(DOCK(id));
  localStorage.setItem(IDX, JSON.stringify(listLayouts().filter((e) => e.id !== id)));
  return doc;
}
export function restoreLayout(doc) {
  localStorage.setItem(DOCK(doc.id), JSON.stringify(doc));
  const idx = listLayouts(); idx.push({ id: doc.id, name: doc.name, updated: Date.now(), seats: 0, items: doc.items.length, guests: doc.guests?.length || 0 });
  localStorage.setItem(IDX, JSON.stringify(idx));
}
export function loadSaved() {
  try {
    const cur = localStorage.getItem('layoutmap.current');
    if (cur) { const d = loadLayout(cur); if (d) return d; }
    const legacy = localStorage.getItem('layoutmap.doc.v1'); // v1 single-slot save
    if (legacy) { const d = JSON.parse(legacy); localStorage.removeItem('layoutmap.doc.v1'); return d; }
    const first = listLayouts()[0];
    return first ? loadLayout(first.id) : null;
  } catch { return null; }
}
export const newId = () => 'L' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

// ---- analysis: overlaps, out-of-bounds, capacity ----
function analyse() {
  const { items, venue } = store.doc;
  const solid = items.filter((i) => BY_TYPE[i.type]?.collide);
  const obbs = solid.map(footprintOBB);
  const overlaps = [], ids = new Set(), outside = [];
  for (let a = 0; a < solid.length; a++) {
    for (let b = a + 1; b < solid.length; b++) {
      // walls & doors are allowed to touch each other
      const ta = solid[a].type, tb = solid[b].type;
      if ((ta === 'door' || ta === 'wall') && (tb === 'door' || tb === 'wall')) continue;
      if (obbOverlap(obbs[a], obbs[b])) { overlaps.push([solid[a].id, solid[b].id]); ids.add(solid[a].id); ids.add(solid[b].id); }
    }
  }
  for (const it of items) {
    if (it.type === 'door' || it.type === 'text') continue;
    const bb = obbAABB(footprintOBB(it));
    if (bb.x0 < -0.01 || bb.y0 < -0.01 || bb.x1 > venue.w + 0.01 || bb.y1 > venue.d + 0.01) { outside.push(it.id); ids.add(it.id); }
  }
  store.issues = { overlaps, outside, ids };
  // keep guest seats valid when tables are deleted or shrunk
  const taken = new Map();
  for (const g of store.doc.guests || []) {
    if (!g.table) continue;
    const t = items.find((i) => i.id === g.table);
    const n = t ? seatCount(t) : 0;
    if (!taken.has(g.table)) taken.set(g.table, new Set());
    const used = taken.get(g.table);
    if (!t || n === 0) { g.table = null; g.seat = null; continue; }
    if (g.seat == null || g.seat >= n || used.has(g.seat)) {
      let s = 0; while (s < n && used.has(s)) s++;
      if (s >= n) { g.table = null; g.seat = null; continue; }
      g.seat = s;
    }
    used.add(g.seat);
  }
}

export function stats() {
  const { items, venue, guests } = store.doc;
  let seats = 0, tables = 0;
  for (const it of items) { seats += seatCount(it); if (BY_TYPE[it.type]?.isTable) tables++; }
  const area = venue.w * venue.d;
  return { seats, tables, items: items.length, area, perSeat: seats ? area / seats : 0, guests: guests.length, seated: guests.filter((g) => g.table).length };
}
