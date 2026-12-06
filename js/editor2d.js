// 2D plan editor on a <canvas>. World units are metres; view.s = pixels per metre.
import { BY_TYPE, seatsOf, footprintOBB, obbCorners, obbAABB, bodyAABB } from './catalog.js';
import { store, emit, begin, end, select, toggleSel, clearSel, byId } from './state.js';
import { fmtLen, rad, deg, snap, clamp } from './units.js';

const ACCENT = '#e8553d';
const FLOORS = {
  wood: '#f1e6d6', carpet: '#e8e5ee', concrete: '#e9e8e4', marble: '#f8f7f4', grass: '#e3edd6', tile: '#eef0f1',
};
const HANDLE = 9; // px

export class Editor2D {
  constructor(canvas, hooks = {}) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.view = { x: 10, y: 7, s: 40 };
    this.snapOn = true;
    this.gridOn = true;
    this.tool = 'select';
    this.drag = null;
    this.hover = null;
    this.guides = [];
    this.pointers = new Map();
    this.space = false;
    this.measure = null;
    this.highlight = null; // { ids:Set, until }
    this._raf = 0;
    this.bind();
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement);
    this.resize();
  }

  // ---------- coordinates ----------
  get W() { return this.c.clientWidth; }
  get H() { return this.c.clientHeight; }
  w2s(x, y) { return [(x - this.view.x) * this.view.s + this.W / 2, (y - this.view.y) * this.view.s + this.H / 2]; }
  s2w(px, py) { return [(px - this.W / 2) / this.view.s + this.view.x, (py - this.H / 2) / this.view.s + this.view.y]; }
  evPos(e) { const r = this.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  get step() { return store.doc.venue.unit === 'ft' ? 0.1524 : 0.25; }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.dpr = dpr;
    this.c.width = Math.round(this.W * dpr);
    this.c.height = Math.round(this.H * dpr);
    if (!this._fitted && this.W > 0 && store.doc) { this.fit(); this._fitted = true; }
    this.render();
  }

  fit(pad = 60) {
    const v = store.doc.venue;
    const W = this.W, H = this.H;
    if (!W || !H) return;
    this.view.s = clamp(Math.min((W - pad * 2) / v.w, (H - pad * 2) / v.d), 4, 400);
    this.view.x = v.w / 2; this.view.y = v.d / 2;
    this.request(); emit('view');
  }
  zoomBy(f, px = this.W / 2, py = this.H / 2) {
    const [wx, wy] = this.s2w(px, py);
    this.view.s = clamp(this.view.s * f, 4, 400);
    const [nx, ny] = this.s2w(px, py);
    this.view.x += wx - nx; this.view.y += wy - ny;
    this.request(); emit('view');
  }
  centerOn(ids) {
    const items = ids.map(byId).filter(Boolean);
    if (!items.length) return;
    const bb = union(items.map((i) => obbAABB(footprintOBB(i))));
    this.view.x = (bb.x0 + bb.x1) / 2; this.view.y = (bb.y0 + bb.y1) / 2;
    this.request();
  }
  flash(ids) { this.highlight = { ids: new Set(ids), until: performance.now() + 1400 }; this.request(); }

  request() { if (!this._raf) this._raf = requestAnimationFrame(() => { this._raf = 0; this.render(); }); }

  // ---------- hit testing ----------
  itemsSorted() {
    return store.doc.items.map((it, i) => ({ it, i })).sort((a, b) => (BY_TYPE[a.it.type].layer - BY_TYPE[b.it.type].layer) || a.i - b.i).map((o) => o.it);
  }
  hitItem(wx, wy) {
    const tol = 4 / this.view.s;
    const list = this.itemsSorted().reverse();
    for (const it of list) {
      if (inOBB(footprintOBB(it), wx, wy, tol) || inOBB(bodyOBB(it), wx, wy, tol)) return it;
    }
    return null;
  }
  handles(it) {
    const def = BY_TYPE[it.type];
    const hs = [];
    const a = rad(it.rot), c = Math.cos(a), s = Math.sin(a);
    const P = (lx, ly) => [it.x + lx * c - ly * s, it.y + lx * s + ly * c];
    hs.push({ kind: 'rot', p: P(0, -it.d / 2 - 28 / this.view.s) });
    if (def.resize && !it.locked) {
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) hs.push({ kind: 'size', sx, sy, p: P((sx * it.w) / 2, (sy * it.d) / 2) });
      if (def.resize === 'free' || def.resize === 'grid') {
        hs.push({ kind: 'size', sx: 1, sy: 0, p: P(it.w / 2, 0) }, { kind: 'size', sx: -1, sy: 0, p: P(-it.w / 2, 0) });
        hs.push({ kind: 'size', sx: 0, sy: 1, p: P(0, it.d / 2) }, { kind: 'size', sx: 0, sy: -1, p: P(0, -it.d / 2) });
      }
    }
    return hs;
  }
  hitHandle(px, py) {
    if (store.sel.size !== 1) return null;
    const it = byId([...store.sel][0]);
    if (!it || it.locked) return null;
    for (const h of this.handles(it)) {
      const [hx, hy] = this.w2s(...h.p);
      if (Math.hypot(hx - px, hy - py) <= HANDLE + 3) return { ...h, it };
    }
    return null;
  }

  // ---------- events ----------
  bind() {
    const c = this.c;
    c.addEventListener('pointerdown', (e) => this.down(e));
    c.addEventListener('pointermove', (e) => this.move(e));
    c.addEventListener('pointerup', (e) => this.up(e));
    c.addEventListener('pointercancel', (e) => this.up(e, true));
    c.addEventListener('pointerleave', () => { if (this.hover) { this.hover = null; this.request(); } });
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('dblclick', (e) => {
      const [wx, wy] = this.s2w(...this.evPos(e));
      const it = this.hitItem(wx, wy);
      this.hooks.dbl?.(it);
    });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [px, py] = this.evPos(e);
      const mouseWheel = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY));
      if (e.ctrlKey || e.metaKey || mouseWheel) this.zoomBy(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), px, py);
      else { this.view.x += e.deltaX / this.view.s; this.view.y += e.deltaY / this.view.s; this.request(); emit('view'); }
    }, { passive: false });
    window.addEventListener('keydown', (e) => { if (e.code === 'Space' && !isTyping(e)) { this.space = true; this.c.style.cursor = 'grab'; } });
    window.addEventListener('keyup', (e) => { if (e.code === 'Space') { this.space = false; this.c.style.cursor = ''; } });
  }

  down(e) {
    this.c.setPointerCapture(e.pointerId);
    const [px, py] = this.evPos(e);
    this.pointers.set(e.pointerId, [px, py]);
    if (this.pointers.size === 2) { // pinch
      if (this.drag?.kind === 'move' || this.drag?.kind === 'size' || this.drag?.kind === 'rot') this.cancelDrag();
      const [a, b] = [...this.pointers.values()];
      this.drag = { kind: 'pinch', d0: Math.hypot(a[0] - b[0], a[1] - b[1]), s0: this.view.s, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w: this.s2w((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) };
      return;
    }
    const [wx, wy] = this.s2w(px, py);
    const touch = e.pointerType === 'touch';
    if (e.button === 1 || e.button === 2 || this.space || this.tool === 'pan') {
      this.drag = { kind: 'pan', px, py, vx: this.view.x, vy: this.view.y };
      this.c.style.cursor = 'grabbing';
      return;
    }
    if (this.tool === 'measure') { this.measure = { a: this.snapPt(wx, wy, e), b: this.snapPt(wx, wy, e) }; this.drag = { kind: 'measure' }; return; }
    const h = this.hitHandle(px, py);
    if (h) {
      begin();
      const it = h.it;
      this.drag = { kind: h.kind, h, it, start: { ...it }, px, py };
      return;
    }
    const it = this.hitItem(wx, wy);
    if (it) {
      if (e.shiftKey || e.metaKey || e.ctrlKey) { toggleSel(it.id); this.drag = null; return; }
      const wasSel = store.sel.has(it.id);
      if (!wasSel) select([it.id]);
      const moving = [...store.sel].map(byId).filter((i) => i && !i.locked);
      this.drag = {
        kind: 'move', px, py, wx, wy, moved: false, wasSel, hitId: it.id, alt: e.altKey,
        items: moving.map((i) => ({ i, x: i.x, y: i.y })),
        bb: moving.length ? union(moving.map((i) => bodyAABB(i))) : null,
        lockedHit: it.locked,
      };
      return;
    }
    if (touch) { this.drag = { kind: 'pan', px, py, vx: this.view.x, vy: this.view.y, tapClear: !e.shiftKey }; return; }
    if (!e.shiftKey) clearSel();
    this.drag = { kind: 'marquee', a: [wx, wy], b: [wx, wy], base: new Set(store.sel) };
  }

  move(e) {
    const [px, py] = this.evPos(e);
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, [px, py]);
    const d = this.drag;
    const [wx, wy] = this.s2w(px, py);
    if (!d) {
      if (this.tool === 'select' && !this.space && e.pointerType !== 'touch') {
        const h = this.hitHandle(px, py);
        const it = h ? null : this.hitItem(wx, wy);
        this.c.style.cursor = h ? (h.kind === 'rot' ? 'alias' : 'nwse-resize') : it ? (it.locked ? 'not-allowed' : 'move') : 'default';
        const id = it?.id || null;
        if (id !== this.hover) { this.hover = id; this.request(); this.hooks.hover?.(it, e); }
      }
      this.hooks.cursor?.(wx, wy);
      return;
    }
    if (d.kind === 'pinch') {
      const [a, b] = [...this.pointers.values()];
      if (!b) return;
      const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
      this.view.s = clamp(d.s0 * (dist / d.d0), 4, 400);
      const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      this.view.x = d.w[0] - (mid[0] - this.W / 2) / this.view.s;
      this.view.y = d.w[1] - (mid[1] - this.H / 2) / this.view.s;
      this.request(); emit('view');
      return;
    }
    if (d.kind === 'pan') {
      if (Math.hypot(px - d.px, py - d.py) > 4) d.tapClear = false;
      this.view.x = d.vx - (px - d.px) / this.view.s;
      this.view.y = d.vy - (py - d.py) / this.view.s;
      this.request(); emit('view');
      return;
    }
    if (d.kind === 'measure') { this.measure.b = this.snapPt(wx, wy, e); this.request(); return; }
    if (d.kind === 'marquee') {
      d.b = [wx, wy];
      const r = { x0: Math.min(d.a[0], wx), y0: Math.min(d.a[1], wy), x1: Math.max(d.a[0], wx), y1: Math.max(d.a[1], wy) };
      store.sel = new Set(d.base);
      for (const it of store.doc.items) {
        const bb = bodyAABB(it);
        const floor = BY_TYPE[it.type].layer === 0;
        const hit = floor ? (bb.x0 >= r.x0 && bb.x1 <= r.x1 && bb.y0 >= r.y0 && bb.y1 <= r.y1) : !(bb.x1 < r.x0 || bb.x0 > r.x1 || bb.y1 < r.y0 || bb.y0 > r.y1);
        if (hit) store.sel.add(it.id);
      }
      emit('sel'); this.request();
      return;
    }
    if (d.kind === 'move') {
      if (!d.moved && Math.hypot(px - d.px, py - d.py) < 4) return;
      if (d.lockedHit || !d.items.length) { if (!d.toast) { d.toast = 1; this.hooks.toast?.('That item is locked — unlock it in the panel to move it.'); } return; }
      if (!d.moved) { d.moved = true; begin(); }
      let dx = wx - d.wx, dy = wy - d.wy;
      this.guides = [];
      if (!e.altKey) {
        const thr = 7 / this.view.s;
        const others = store.doc.items.filter((i) => !store.sel.has(i.id) && BY_TYPE[i.type].layer > 0).map(bodyAABB);
        const v = store.doc.venue;
        others.push({ x0: 0, y0: 0, x1: v.w, y1: v.d });
        const gx = snapAxis([d.bb.x0 + dx, (d.bb.x0 + d.bb.x1) / 2 + dx, d.bb.x1 + dx], others.flatMap((o) => [o.x0, (o.x0 + o.x1) / 2, o.x1]), thr);
        const gy = snapAxis([d.bb.y0 + dy, (d.bb.y0 + d.bb.y1) / 2 + dy, d.bb.y1 + dy], others.flatMap((o) => [o.y0, (o.y0 + o.y1) / 2, o.y1]), thr);
        if (gx) { dx += gx.diff; this.guides.push({ axis: 'x', at: gx.at }); }
        else if (this.snapOn) { const ax = d.items[0].x; dx = snap(ax + dx, this.step) - ax; }
        if (gy) { dy += gy.diff; this.guides.push({ axis: 'y', at: gy.at }); }
        else if (this.snapOn) { const ay = d.items[0].y; dy = snap(ay + dy, this.step) - ay; }
      }
      for (const o of d.items) { o.i.x = +(o.x + dx).toFixed(3); o.i.y = +(o.y + dy).toFixed(3); }
      emit('live'); this.request();
      return;
    }
    if (d.kind === 'rot') {
      const it = d.it;
      let a = deg(Math.atan2(wy - it.y, wx - it.x)) + 90;
      if (!e.altKey) a = snap(a, e.shiftKey ? 1 : 15);
      it.rot = ((Math.round(a) % 360) + 360) % 360;
      emit('live'); this.request();
      return;
    }
    if (d.kind === 'size') this.resizeDrag(d, wx, wy, e);
  }

  resizeDrag(d, wx, wy, e) {
    const it = d.it, s0 = d.start, def = BY_TYPE[it.type];
    const a = rad(s0.rot), c = Math.cos(a), s = Math.sin(a);
    // pointer in start-local coords
    const lx = (wx - s0.x) * c + (wy - s0.y) * s, ly = -(wx - s0.x) * s + (wy - s0.y) * c;
    const { sx, sy } = d.h;
    const oppX = -sx * s0.w / 2, oppY = -sy * s0.d / 2;
    const min = def.min || 0.3, max = def.max || 200;
    let w = s0.w, dd = s0.d;
    const st = e.altKey ? 0.01 : this.step;
    if (sx) w = clamp(snap(Math.abs(lx - oppX), st), min, max);
    if (sy) dd = clamp(snap(Math.abs(ly - oppY), st), min, max);
    if (def.resize === 'uniform') { const m = sx && sy ? Math.max(w, dd) : sx ? w : dd; w = dd = m; }
    if (def.resize === 'grid') {
      Object.assign(it, def.gridFrom(it, w, dd));
      const sz = def.sizeFrom(it); w = sz.w; dd = sz.d;
    }
    const sgx = sx || 0, sgy = sy || 0;
    const clx = sx ? oppX + sgx * w / 2 : 0, cly = sy ? oppY + sgy * dd / 2 : 0;
    it.w = +w.toFixed(3); it.d = +dd.toFixed(3);
    it.x = +(s0.x + clx * c - cly * s).toFixed(3);
    it.y = +(s0.y + clx * s + cly * c).toFixed(3);
    emit('live'); this.request();
  }

  up(e, cancel = false) {
    this.pointers.delete(e.pointerId);
    const d = this.drag;
    if (!d) return;
    if (d.kind === 'pinch') { if (this.pointers.size < 2) this.drag = null; return; }
    this.drag = null;
    this.guides = [];
    this.c.style.cursor = '';
    if (d.kind === 'pan') { if (d.tapClear) clearSel(); return; }
    if (d.kind === 'measure') { this.request(); return; }
    if (d.kind === 'marquee') { this.request(); return; }
    if (d.kind === 'move') {
      if (d.moved) { end(); emit('doc'); }
      else if (d.wasSel && store.sel.size > 1) select([d.hitId]);
      this.request();
      return;
    }
    if (d.kind === 'rot' || d.kind === 'size') { end(); emit('doc'); this.request(); }
  }
  cancelDrag() {
    const d = this.drag;
    if (d?.kind === 'move' && d.moved) { for (const o of d.items) { o.i.x = o.x; o.i.y = o.y; } end(); }
    if (d?.kind === 'rot' || d?.kind === 'size') { Object.assign(d.it, d.start); end(); }
    this.drag = null; this.guides = [];
    emit('doc');
  }
  snapPt(wx, wy, e) { return e.altKey ? [wx, wy] : [snap(wx, this.step), snap(wy, this.step)]; }

  // ---------- render ----------
  render(opts = {}) {
    const doc = store.doc;
    if (!doc) return;
    const ctx = this.ctx, { s } = this.view, dpr = this.dpr, v = doc.venue;
    const clean = !!opts.clean;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.W, this.H);
    ctx.fillStyle = clean ? '#ffffff' : '#e9e5de';
    ctx.fillRect(0, 0, this.W, this.H);
    if (!clean) { // subtle dot texture outside venue
      ctx.fillStyle = 'rgba(43,40,35,.08)';
      const g = 24;
      for (let x = ((this.W / 2 - this.view.x * s) % g + g) % g; x < this.W; x += g) for (let y = ((this.H / 2 - this.view.y * s) % g + g) % g; y < this.H; y += g) ctx.fillRect(x, y, 1, 1);
    }
    const toWorld = () => ctx.setTransform(dpr * s, 0, 0, dpr * s, dpr * (this.W / 2 - this.view.x * s), dpr * (this.H / 2 - this.view.y * s));
    toWorld();
    ctx.px = 1 / s;

    // venue shadow + floor
    ctx.save();
    ctx.shadowColor = 'rgba(43,40,35,.18)'; ctx.shadowBlur = 30 * dpr; ctx.shadowOffsetY = 8 * dpr;
    ctx.fillStyle = FLOORS[v.floor] || FLOORS.wood; ctx.fillRect(0, 0, v.w, v.d);
    ctx.restore();
    if (v.floor === 'wood') { // plank hint
      ctx.strokeStyle = 'rgba(150,110,60,.08)'; ctx.lineWidth = ctx.px;
      for (let y = 0.2; y < v.d; y += 0.2) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(v.w, y); ctx.stroke(); }
    }
    if (this.gridOn && !clean) this.drawGrid(v);
    // walls
    const t = 0.25;
    ctx.fillStyle = '#3a3632';
    ctx.beginPath(); ctx.rect(-t, -t, v.w + 2 * t, v.d + 2 * t); ctx.rect(0, 0, v.w, v.d); ctx.fill('evenodd');

    // items
    const issues = store.issues.ids;
    const items = this.itemsSorted();
    const guestMap = seatedMap();
    for (const it of items) {
      const def = BY_TYPE[it.type];
      ctx.save(); ctx.translate(it.x, it.y); ctx.rotate(rad(it.rot));
      const seats = seatsOf(it);
      const taken = guestMap.get(it.id);
      if (taken) seats.forEach((st, i) => { st.taken = taken.has(i); });
      def.draw(ctx, it, seats);
      ctx.restore();
    }
    // issues
    if (!clean) for (const it of items) {
      if (!issues.has(it.id)) continue;
      const o = footprintOBB(it);
      pathOBB(ctx, o);
      ctx.fillStyle = 'rgba(214,69,69,.10)'; ctx.fill();
      ctx.setLineDash([6 * ctx.px, 4 * ctx.px]); ctx.strokeStyle = '#d64545'; ctx.lineWidth = 1.5 * ctx.px; ctx.stroke(); ctx.setLineDash([]);
    }
    // flash highlight
    if (this.highlight && performance.now() < this.highlight.until) {
      for (const id of this.highlight.ids) { const it = byId(id); if (!it) continue; pathOBB(ctx, footprintOBB(it)); ctx.strokeStyle = '#f2a541'; ctx.lineWidth = 4 * ctx.px; ctx.stroke(); }
      this.request();
    } else this.highlight = null;
    // hover
    if (!clean && this.hover && !store.sel.has(this.hover) && !this.drag) {
      const it = byId(this.hover);
      if (it) { pathOBB(ctx, footprintOBB(it)); ctx.strokeStyle = 'rgba(232,85,61,.55)'; ctx.lineWidth = 1.5 * ctx.px; ctx.stroke(); }
    }
    // selection
    if (!clean) this.drawSelection(ctx);
    // gaps while moving one item
    if (!clean && this.drag?.kind === 'move' && this.drag.moved && store.sel.size === 1) this.drawGaps(ctx, byId([...store.sel][0]));

    // ---- screen space overlay ----
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawLabels(ctx, items, guestMap);
    this.drawVenueDims(ctx, v);
    if (clean) return;
    for (const g of this.guides) {
      ctx.strokeStyle = '#ff2d87'; ctx.lineWidth = 1; ctx.setLineDash([4, 3]); ctx.beginPath();
      if (g.axis === 'x') { const [x] = this.w2s(g.at, 0); ctx.moveTo(x, 0); ctx.lineTo(x, this.H); }
      else { const [, y] = this.w2s(0, g.at); ctx.moveTo(0, y); ctx.lineTo(this.W, y); }
      ctx.stroke(); ctx.setLineDash([]);
    }
    const d = this.drag;
    if (d?.kind === 'marquee') {
      const [ax, ay] = this.w2s(...d.a), [bx, by] = this.w2s(...d.b);
      ctx.fillStyle = 'rgba(232,85,61,.08)'; ctx.strokeStyle = ACCENT; ctx.lineWidth = 1;
      ctx.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
      ctx.strokeRect(Math.min(ax, bx) + 0.5, Math.min(ay, by) + 0.5, Math.abs(bx - ax), Math.abs(by - ay));
    }
    if (d?.kind === 'rot') this.tip(`${d.it.rot}°`, ...this.w2s(d.it.x, d.it.y));
    if (d?.kind === 'size') {
      const it = d.it, u = v.unit;
      const extra = it.type === 'chairs' ? ` · ${it.rows}×${it.cols} = ${it.rows * it.cols} seats` : '';
      this.tip(`${fmtLen(it.w, u)} × ${fmtLen(it.d, u)}${extra}`, ...this.w2s(it.x, it.y));
    }
    if (this.measure) {
      const [ax, ay] = this.w2s(...this.measure.a), [bx, by] = this.w2s(...this.measure.b);
      ctx.strokeStyle = '#2b2823'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.setLineDash([]);
      for (const [x, y] of [[ax, ay], [bx, by]]) { ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fillStyle = '#2b2823'; ctx.fill(); }
      const len = Math.hypot(this.measure.b[0] - this.measure.a[0], this.measure.b[1] - this.measure.a[1]);
      this.tip(fmtLen(len, v.unit), (ax + bx) / 2, (ay + by) / 2 - 18, '#2b2823');
    }
  }

  drawGrid(v) {
    const ctx = this.ctx, s = this.view.s;
    const unit = v.unit === 'ft' ? 0.3048 : 1;
    const minor = v.unit === 'ft' ? unit : 0.5, major = v.unit === 'ft' ? unit * 5 : 1, big = v.unit === 'ft' ? unit * 10 : 5;
    const line = (step, color, lw) => {
      if (step * s < 7) return;
      ctx.strokeStyle = color; ctx.lineWidth = lw * ctx.px; ctx.beginPath();
      for (let x = step; x < v.w - 1e-6; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, v.d); }
      for (let y = step; y < v.d - 1e-6; y += step) { ctx.moveTo(0, y); ctx.lineTo(v.w, y); }
      ctx.stroke();
    };
    line(minor, 'rgba(43,40,35,.05)', 1);
    line(major, 'rgba(43,40,35,.09)', 1);
    line(big, 'rgba(43,40,35,.14)', 1);
  }

  drawSelection(ctx) {
    const sel = [...store.sel].map(byId).filter(Boolean);
    if (!sel.length) return;
    for (const it of sel) {
      pathOBB(ctx, bodyOBB(it));
      ctx.strokeStyle = ACCENT; ctx.lineWidth = 2 * ctx.px; ctx.stroke();
      const f = footprintOBB(it);
      if (Math.abs(f.hw - it.w / 2) > 0.05 || Math.abs(f.hd - it.d / 2) > 0.05) {
        pathOBB(ctx, f); ctx.setLineDash([4 * ctx.px, 4 * ctx.px]); ctx.strokeStyle = 'rgba(232,85,61,.6)'; ctx.lineWidth = 1 * ctx.px; ctx.stroke(); ctx.setLineDash([]);
      }
    }
    if (sel.length > 1) {
      const bb = union(sel.map(bodyAABB)), p = 6 * ctx.px;
      ctx.setLineDash([5 * ctx.px, 4 * ctx.px]); ctx.strokeStyle = ACCENT; ctx.lineWidth = ctx.px;
      ctx.strokeRect(bb.x0 - p, bb.y0 - p, bb.x1 - bb.x0 + 2 * p, bb.y1 - bb.y0 + 2 * p); ctx.setLineDash([]);
      return;
    }
    const it = sel[0];
    if (it.locked || this.drag?.kind === 'move') return;
    const hs = this.handles(it);
    const rot = hs[0];
    const a = rad(it.rot);
    ctx.beginPath(); ctx.moveTo(it.x + Math.sin(a) * it.d / 2, it.y - Math.cos(a) * it.d / 2); ctx.lineTo(...rot.p);
    ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.5 * ctx.px; ctx.stroke();
    for (const h of hs) {
      ctx.beginPath();
      if (h.kind === 'rot') ctx.arc(h.p[0], h.p[1], 6 * ctx.px, 0, 7);
      else ctx.rect(h.p[0] - 4.5 * ctx.px, h.p[1] - 4.5 * ctx.px, 9 * ctx.px, 9 * ctx.px);
      ctx.fillStyle = h.kind === 'rot' ? ACCENT : '#fff'; ctx.fill();
      ctx.strokeStyle = ACCENT; ctx.lineWidth = 1.5 * ctx.px; ctx.stroke();
    }
  }

  drawGaps(ctx, it) {
    if (!it) return;
    const v = store.doc.venue, fp = obbAABB(footprintOBB(it));
    const others = store.doc.items.filter((o) => o.id !== it.id && BY_TYPE[o.type].collide).map((o) => obbAABB(footprintOBB(o)));
    const best = { l: [fp.x0, null], r: [v.w - fp.x1, null], u: [fp.y0, null], d: [v.d - fp.y1, null] };
    for (const o of others) {
      const ovY = o.y1 > fp.y0 && o.y0 < fp.y1, ovX = o.x1 > fp.x0 && o.x0 < fp.x1;
      if (ovY && o.x0 >= fp.x1 - 1e-3 && o.x0 - fp.x1 < best.r[0]) best.r = [o.x0 - fp.x1, o];
      if (ovY && o.x1 <= fp.x0 + 1e-3 && fp.x0 - o.x1 < best.l[0]) best.l = [fp.x0 - o.x1, o];
      if (ovX && o.y0 >= fp.y1 - 1e-3 && o.y0 - fp.y1 < best.d[0]) best.d = [o.y0 - fp.y1, o];
      if (ovX && o.y1 <= fp.y0 + 1e-3 && fp.y0 - o.y1 < best.u[0]) best.u = [fp.y0 - o.y1, o];
    }
    const cy = (fp.y0 + fp.y1) / 2, cx = (fp.x0 + fp.x1) / 2;
    const lines = [
      ['l', fp.x0 - best.l[0], cy, fp.x0, cy], ['r', fp.x1, cy, fp.x1 + best.r[0], cy],
      ['u', cx, fp.y0 - best.u[0], cx, fp.y0], ['d', cx, fp.y1, cx, fp.y1 + best.d[0]],
    ];
    for (const [k, x0, y0, x1, y1] of lines) {
      const gap = best[k][0];
      if (gap < 0.02 || gap > 8) continue;
      const tight = gap < v.minAisle;
      ctx.strokeStyle = tight ? '#d64545' : '#2f6f5e'; ctx.lineWidth = 1.5 * ctx.px;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const T = 4 * ctx.px;
      ctx.beginPath();
      if (y0 === y1) { ctx.moveTo(x0, y0 - T); ctx.lineTo(x0, y0 + T); ctx.moveTo(x1, y1 - T); ctx.lineTo(x1, y1 + T); }
      else { ctx.moveTo(x0 - T, y0); ctx.lineTo(x0 + T, y0); ctx.moveTo(x1 - T, y1); ctx.lineTo(x1 + T, y1); }
      ctx.stroke();
      (this._gapTips ||= []).push([fmtLen(gap, v.unit) + (tight ? ' ⚠' : ''), (x0 + x1) / 2, (y0 + y1) / 2, tight]);
    }
    ctx.save(); ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const [txt, x, y, tight] of this._gapTips || []) this.tip(txt, ...this.w2s(x, y), tight ? '#d64545' : '#2f6f5e');
    ctx.restore();
    this._gapTips = [];
  }

  drawLabels(ctx, items, guestMap) {
    const s = this.view.s, u = store.doc.venue.unit;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const it of items) {
      const def = BY_TYPE[it.type];
      const [x, y] = this.w2s(it.x, it.y);
      if (x < -100 || y < -100 || x > this.W + 100 || y > this.H + 100) continue;
      if (it.type === 'text') {
        const fs = clamp(it.d * s * 0.75, 6, 200);
        ctx.save(); ctx.translate(x, y); ctx.rotate(rad(it.rot));
        ctx.font = `600 ${fs}px ${FONT}`; ctx.fillStyle = '#2b2823'; ctx.fillText(it.label || '', 0, 0);
        ctx.restore();
        continue;
      }
      const size = Math.min(it.w, it.d) * s;
      if (!it.label || size < 14) continue;
      const floor = def.layer === 0;
      const fs = clamp(Math.min(it.w * s / Math.max(3, it.label.length) * 1.3, 13 + s * 0.05), 9, 16);
      ctx.font = `${def.isTable ? 700 : 600} ${fs}px ${FONT}`;
      const txt = it.label;
      const taken = guestMap.get(it.id);
      const occ = def.isTable && store.doc.guests.length && it.seats && size > 34 ? `${taken ? taken.size : 0}/${it.seats}` : '';
      if (floor) {
        const [tx, ty] = this.w2s(...localToWorld(it, -it.w / 2, -it.d / 2));
        ctx.textAlign = 'left';
        const m = ctx.measureText(txt).width;
        const lx = tx + 6, ly = ty + 13;
        if (it.rot % 360 === 0) {
          ctx.fillStyle = 'rgba(255,255,255,.85)'; roundRectPath(ctx, lx - 4, ly - 9, m + 8, 18, 9); ctx.fill();
          ctx.fillStyle = it.color && it.type === 'zone' ? shade(it.color) : '#2b2823'; ctx.fillText(txt, lx, ly);
        } else { ctx.textAlign = 'center'; ctx.fillStyle = '#2b2823'; ctx.fillText(txt, x, y); }
        ctx.textAlign = 'center';
        continue;
      }
      // shrink to fit the item; skip if it still wouldn't fit
      const room = Math.max(it.w, it.d) * s * 0.95 + 8;
      let tw = ctx.measureText(txt).width, f2 = fs;
      while (tw > room && f2 > 8) { f2 -= 1; ctx.font = `${def.isTable ? 700 : 600} ${f2}px ${FONT}`; tw = ctx.measureText(txt).width; }
      if (tw > room * 1.25) continue;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3; ctx.strokeStyle = def.labelColor ? 'rgba(0,0,0,.35)' : 'rgba(255,253,248,.9)';
      const ty = occ ? y - f2 * 0.35 : y;
      ctx.strokeText(txt, x, ty); ctx.fillStyle = def.labelColor || '#2b2823'; ctx.fillText(txt, x, ty);
      if (occ) {
        const full = taken && taken.size >= it.seats;
        ctx.font = `600 ${Math.max(8, f2 - 3)}px ${FONT}`;
        ctx.fillStyle = full ? '#2f6f5e' : '#8a8378'; ctx.fillText(occ, x, ty + f2 * 0.95);
      }
      if (it.locked) { ctx.font = `11px ${FONT}`; ctx.fillText('🔒', x, y + fs); }
    }
  }

  drawVenueDims(ctx, v) {
    const [x0, y0] = this.w2s(0, 0), [x1, y1] = this.w2s(v.w, v.d);
    ctx.font = `600 11px ${FONT}`; ctx.fillStyle = '#6d665c'; ctx.strokeStyle = '#6d665c'; ctx.lineWidth = 1;
    const off = 22;
    ctx.beginPath(); ctx.moveTo(x0, y0 - off); ctx.lineTo(x1, y0 - off); ctx.moveTo(x0, y0 - off - 4); ctx.lineTo(x0, y0 - off + 4); ctx.moveTo(x1, y0 - off - 4); ctx.lineTo(x1, y0 - off + 4);
    ctx.moveTo(x0 - off, y0); ctx.lineTo(x0 - off, y1); ctx.moveTo(x0 - off - 4, y0); ctx.lineTo(x0 - off + 4, y0); ctx.moveTo(x0 - off - 4, y1); ctx.lineTo(x0 - off + 4, y1);
    ctx.stroke();
    const lab = (t, x, y, r = 0) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(r);
      const m = ctx.measureText(t).width + 10;
      ctx.fillStyle = '#e9e5de'; ctx.fillRect(-m / 2, -8, m, 16); ctx.fillStyle = '#6d665c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(t, 0, 0);
      ctx.restore();
    };
    lab(fmtLen(v.w, v.unit), (x0 + x1) / 2, y0 - off);
    lab(fmtLen(v.d, v.unit), x0 - off, (y0 + y1) / 2, -Math.PI / 2);
  }

  tip(text, x, y, bg = ACCENT) {
    const ctx = this.ctx;
    ctx.font = `600 12px ${FONT}`;
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = bg; roundRectPath(ctx, x - w / 2, y - 11, w, 22, 11); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, x, y + 0.5);
  }

  // Render a clean, high-res PNG of the whole venue
  exportPNG(scalePx = 60, title = '') {
    const v = store.doc.venue;
    const pad = 80;
    const W = Math.round(v.w * scalePx + pad * 2), H = Math.round(v.d * scalePx + pad * 2 + (title ? 50 : 0));
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const saved = { c: this.c, ctx: this.ctx, view: { ...this.view }, dpr: this.dpr, hover: this.hover };
    const fake = { clientWidth: W, clientHeight: H - (title ? 50 : 0) };
    this.ctx = off.getContext('2d'); this.dpr = 1; this.hover = null;
    Object.defineProperty(this, 'W', { get: () => fake.clientWidth, configurable: true });
    Object.defineProperty(this, 'H', { get: () => fake.clientHeight, configurable: true });
    this.view = { x: v.w / 2, y: v.d / 2, s: scalePx };
    if (title) { this.ctx.translate(0, 50); }
    const sel = store.sel; store.sel = new Set();
    try {
      this.ctx.save();
      const origSet = this.ctx.setTransform.bind(this.ctx);
      if (title) this.ctx.setTransform = (a, b, c, d, e, f) => origSet(a, b, c, d, e, f + 50);
      this.render({ clean: true });
      this.ctx.setTransform = origSet;
      this.ctx.restore();
      if (title) {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.fillStyle = '#fff'; this.ctx.fillRect(0, 0, W, 50);
        this.ctx.fillStyle = '#2b2823'; this.ctx.font = `700 22px ${FONT}`; this.ctx.textAlign = 'left'; this.ctx.textBaseline = 'middle';
        this.ctx.fillText(title, pad, 30);
      }
    } finally {
      store.sel = sel;
      delete this.W; delete this.H;
      Object.assign(this, saved);
      this.c = saved.c;
    }
    this.render();
    return off;
  }
}

// ---------- helpers ----------
const FONT = 'Inter, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
function isTyping(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); }
function union(bbs) { return bbs.reduce((a, b) => ({ x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) })); }
function bodyOBB(it) { return { x: it.x, y: it.y, hw: it.w / 2, hd: it.d / 2, a: rad(it.rot), round: false }; }
function inOBB(o, x, y, tol = 0) {
  const dx = x - o.x, dy = y - o.y, c = Math.cos(-o.a), s = Math.sin(-o.a);
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  if (o.round) return (lx * lx) / ((o.hw + tol) ** 2) + (ly * ly) / ((o.hd + tol) ** 2) <= 1;
  return Math.abs(lx) <= o.hw + tol && Math.abs(ly) <= o.hd + tol;
}
function pathOBB(ctx, o) {
  ctx.beginPath();
  if (o.round) { ctx.ellipse(o.x, o.y, o.hw, o.hd, o.a, 0, Math.PI * 2); return; }
  const p = obbCorners(o); ctx.moveTo(...p[0]); for (let i = 1; i < 4; i++) ctx.lineTo(...p[i]); ctx.closePath();
}
function snapAxis(moving, targets, thr) {
  let best = null;
  for (const m of moving) for (const t of targets) { const diff = t - m; if (Math.abs(diff) < thr && (!best || Math.abs(diff) < Math.abs(best.diff))) best = { diff, at: t }; }
  return best;
}
function localToWorld(it, lx, ly) { const a = rad(it.rot), c = Math.cos(a), s = Math.sin(a); return [it.x + lx * c - ly * s, it.y + lx * s + ly * c]; }
function roundRectPath(ctx, x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function shade(hex) { // darken for legible text
  const n = parseInt(hex.slice(1), 16); const f = 0.55;
  return `rgb(${((n >> 16) & 255) * f | 0},${((n >> 8) & 255) * f | 0},${(n & 255) * f | 0})`;
}
export function seatedMap() {
  const m = new Map();
  for (const g of store.doc.guests || []) if (g.table) { if (!m.has(g.table)) m.set(g.table, new Set()); m.get(g.table).add(g.seat); }
  return m;
}
