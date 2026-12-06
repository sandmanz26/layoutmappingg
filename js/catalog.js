// The object catalog: every placeable thing knows how to describe itself,
// draw itself in 2D (in metres, local space) and build itself in 3D.
import { rad } from './units.js';

export const CHAIR = 0.46;          // chair footprint (m)
const SEAT_OFF = 0.34;              // table edge -> chair centre
const SEAT_REACH = SEAT_OFF + CHAIR / 2; // table edge -> outer chair edge

export const PALETTE = ['#e8553d', '#f2a541', '#e9c46a', '#2a9d8f', '#3a86ff', '#8338ec', '#ff70a6', '#6b705c', '#264653', '#ffffff'];

// ---------- seat generators (local coordinates, chair faces -y when rot=0) ----
function roundSeats(it) {
  const n = it.seats | 0, R = it.w / 2 + SEAT_OFF, out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    out.push({ x: Math.cos(a) * R, y: Math.sin(a) * R, r: a - Math.PI / 2 });
  }
  return out;
}
function rectSeats(it) {
  const n = it.seats | 0, out = [];
  if (!n) return out;
  const oneSide = it.seatSide === 'one' || it.seatSide === 'back';
  const ends = !oneSide && it.ends && n >= 6 ? 2 : 0;
  const rest = n - ends;
  const top = it.seatSide === 'back' ? rest : oneSide ? 0 : Math.ceil(rest / 2);
  const bottom = it.seatSide === 'back' ? 0 : oneSide ? rest : rest - top;
  const row = (k, y, r) => {
    for (let i = 0; i < k; i++) out.push({ x: -it.w / 2 + ((i + 0.5) * it.w) / k, y, r });
  };
  row(top, -it.d / 2 - SEAT_OFF, Math.PI);
  row(bottom, it.d / 2 + SEAT_OFF, 0);
  if (ends) {
    out.push({ x: -it.w / 2 - SEAT_OFF, y: 0, r: -Math.PI / 2 });
    out.push({ x: it.w / 2 + SEAT_OFF, y: 0, r: Math.PI / 2 });
  }
  return out;
}
const ROW_PITCH = 0.95, SEAT_PITCH = 0.55;
function blockSeats(it) {
  const out = [];
  const cols = it.cols | 0, rows = it.rows | 0;
  const aisle = it.aisle ? 1.2 : 0;
  const half = Math.ceil(cols / 2);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const gap = aisle && c >= half ? aisle : 0;
      out.push({ x: -it.w / 2 + SEAT_PITCH / 2 + c * SEAT_PITCH + gap, y: -it.d / 2 + ROW_PITCH / 2 + r * ROW_PITCH, r: 0 });
    }
  return out;
}

// ---------- 2D drawing helpers (ctx is in metres, centred on item) ----------
const INK = '#2b2823';
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  else ctx.rect(x, y, w, h);
}
function fillStroke(ctx, fill, stroke = INK, lw = 1) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw * ctx.px; ctx.stroke(); }
}
function drawChair(ctx, s, fill = '#d9d3c7') {
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.r);
  rr(ctx, -CHAIR / 2, -CHAIR / 2, CHAIR, CHAIR, 0.08);
  fillStroke(ctx, s.taken ? '#2f6f5e' : fill, INK, 0.8);
  // backrest on +y side
  rr(ctx, -CHAIR / 2, CHAIR / 2 - 0.1, CHAIR, 0.1, 0.04);
  fillStroke(ctx, s.taken ? '#1f4d41' : '#b9b1a2', null);
  ctx.restore();
}
function drawSeats(ctx, it, seats) { for (const s of seats) drawChair(ctx, s); }
function box(ctx, it, fill, stroke = INK, r = 0.06) { rr(ctx, -it.w / 2, -it.d / 2, it.w, it.d, r); fillStroke(ctx, fill, stroke, 1.2); }
function ellipse(ctx, it, fill, stroke = INK) {
  ctx.beginPath(); ctx.ellipse(0, 0, it.w / 2, it.d / 2, 0, 0, Math.PI * 2); fillStroke(ctx, fill, stroke, 1.2);
}
function hatch(ctx, it, color, step = 0.25) {
  ctx.save(); rr(ctx, -it.w / 2, -it.d / 2, it.w, it.d, 0); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = ctx.px;
  const m = Math.max(it.w, it.d);
  for (let t = -m; t < m; t += step) { ctx.beginPath(); ctx.moveTo(t - m, -m); ctx.lineTo(t + m, m); ctx.stroke(); }
  ctx.restore();
}
function frontMark(ctx, it, side = -1) { // small arrow showing which way it faces
  const y = side * (it.d / 2 - 0.05), t = side * 0.17;
  ctx.beginPath(); ctx.moveTo(-0.15, y - t); ctx.lineTo(0.15, y - t); ctx.lineTo(0, y); ctx.closePath();
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill();
}

// ---------- icons for the library (24x24) ----------
const I = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICONS = {
  round: I('<circle cx="12" cy="12" r="5"/><circle cx="12" cy="3.5" r="1.4"/><circle cx="12" cy="20.5" r="1.4"/><circle cx="3.5" cy="12" r="1.4"/><circle cx="20.5" cy="12" r="1.4"/><circle cx="6" cy="6" r="1.4"/><circle cx="18" cy="18" r="1.4"/><circle cx="18" cy="6" r="1.4"/><circle cx="6" cy="18" r="1.4"/>'),
  rect: I('<rect x="4" y="8" width="16" height="8" rx="1"/><circle cx="8" cy="5" r="1.3"/><circle cx="16" cy="5" r="1.3"/><circle cx="8" cy="19" r="1.3"/><circle cx="16" cy="19" r="1.3"/>'),
  banquet: I('<rect x="2" y="9.5" width="20" height="5" rx="1"/><circle cx="5" cy="6.5" r="1.1"/><circle cx="9.5" cy="6.5" r="1.1"/><circle cx="14.5" cy="6.5" r="1.1"/><circle cx="19" cy="6.5" r="1.1"/><circle cx="5" cy="17.5" r="1.1"/><circle cx="9.5" cy="17.5" r="1.1"/><circle cx="14.5" cy="17.5" r="1.1"/><circle cx="19" cy="17.5" r="1.1"/>'),
  head: I('<rect x="3" y="7" width="18" height="5" rx="1"/><circle cx="7" cy="16" r="1.4"/><circle cx="12" cy="16" r="1.4"/><circle cx="17" cy="16" r="1.4"/>'),
  sweet: I('<path d="M5 9h14v4H5z"/><circle cx="9.5" cy="16.5" r="1.5"/><circle cx="14.5" cy="16.5" r="1.5"/><path d="M12 6.5c-.6-1.2-2.4-1-2.4.3 0 1 2.4 2.4 2.4 2.4s2.4-1.4 2.4-2.4c0-1.3-1.8-1.5-2.4-.3z"/>'),
  classroom: I('<rect x="3" y="6" width="18" height="4" rx="1"/><circle cx="8" cy="14" r="1.4"/><circle cx="16" cy="14" r="1.4"/><path d="M3 20h18"/>'),
  highboy: I('<circle cx="12" cy="7" r="4"/><path d="M12 11v9M8.5 20h7"/>'),
  chair: I('<rect x="7" y="9" width="10" height="9" rx="1.5"/><path d="M7 9V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3"/>'),
  rows: I('<path d="M4 6h3M10.5 6h3M17 6h3M4 11h3M10.5 11h3M17 11h3M4 16h3M10.5 16h3M17 16h3"/><path d="M3 20h18" opacity=".4"/>'),
  sofa: I('<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M3 11h18v6H3z"/><path d="M5 17v2M19 17v2"/>'),
  stage: I('<path d="M3 15h18v4H3z"/><path d="M5 15V7l7-3 7 3v8"/>'),
  dance: I('<rect x="4" y="4" width="16" height="16"/><path d="M4 12h16M12 4v16"/><path d="M4 4l8 8M12 12l8 8" opacity=".5"/>'),
  bar: I('<path d="M3 10h18v8H3z"/><path d="M7 10V6M12 10V5M17 10V7"/>'),
  buffet: I('<rect x="2" y="10" width="20" height="5" rx="1"/><path d="M5 10a2.5 2.5 0 0 1 5 0M14 10a2.5 2.5 0 0 1 5 0"/>'),
  cake: I('<path d="M6 20h12v-5H6zM8 15v-4h8v4M10 11V8h4v3M12 8V5"/>'),
  gift: I('<rect x="4" y="9" width="16" height="11"/><path d="M4 13h16M12 9v11M12 9c-2-4-6-3-4 0M12 9c2-4 6-3 4 0"/>'),
  desk: I('<path d="M3 9h18v3H3zM5 12v7M19 12v7"/><circle cx="12" cy="5" r="1.6"/>'),
  dj: I('<rect x="3" y="9" width="18" height="9" rx="1"/><circle cx="8" cy="13.5" r="2.2"/><circle cx="16" cy="13.5" r="2.2"/>'),
  screen: I('<rect x="3" y="4" width="18" height="11" rx="1"/><path d="M8 20l4-5 4 5"/>'),
  speaker: I('<rect x="7" y="3" width="10" height="18" rx="1.5"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7" r="1.2"/>'),
  podium: I('<path d="M7 9h10l-1 11H8z"/><path d="M6 6h12v3H6z"/>'),
  photo: I('<rect x="3" y="7" width="18" height="12" rx="2"/><circle cx="12" cy="13" r="3.5"/><path d="M8 7l1.5-2h5L16 7"/>'),
  arch: I('<path d="M5 21V11a7 7 0 0 1 14 0v10"/><path d="M3 21h4M17 21h4"/>'),
  runner: I('<path d="M9 3h6v18H9z"/><path d="M12 6v2M12 11v2M12 16v2"/>'),
  wall: I('<path d="M3 10h18v4H3z"/>'),
  door: I('<path d="M4 20h16"/><path d="M6 20V8a12 12 0 0 1 12 12"/><path d="M6 8v12"/>'),
  pillar: I('<rect x="8" y="4" width="8" height="16"/><path d="M6 4h12M6 20h12"/>'),
  plant: I('<path d="M8 15h8l-1 6H9z"/><path d="M12 15c0-5-4-7-6-7 0 4 2 7 6 7zM12 15c0-6 3-9 6-9 0 5-2 9-6 9z"/>'),
  booth: I('<path d="M3 20V5h18v15"/><path d="M3 5l3 3h12l3-3"/><rect x="8" y="14" width="8" height="3"/>'),
  zone: I('<rect x="3" y="5" width="18" height="14" rx="2" stroke-dasharray="3 2"/>'),
  text: I('<path d="M5 6h14M12 6v13"/>'),
};

// ---------- the catalog ----------
// layer: 0 floor finishes, 1 furniture, 2 structure, 3 annotations
export const CATALOG = [
  // TABLES
  {
    type: 'round', name: 'Round table', cat: 'Tables', icon: ICONS.round, layer: 1, collide: true, isTable: true,
    keys: 'banquet round dinner wedding 10 guests',
    defaults: { w: 1.8, d: 1.8, seats: 10 }, resize: 'uniform', min: 0.6, max: 3.0,
    props: [{ k: 'seats', label: 'Seats', type: 'int', min: 0, max: 16 }],
    seatsOf: roundSeats,
    footprint: (it) => ({ w: it.w + (it.seats ? 2 * SEAT_REACH : 0), d: it.d + (it.seats ? 2 * SEAT_REACH : 0), round: true }),
    draw(ctx, it, seats) { drawSeats(ctx, it, seats); ellipse(ctx, it, '#fffdf8'); },
    build(k, it) { k.table(it, 'round', 0.76); k.chairs(it); },
  },
  {
    type: 'rect', name: 'Rectangle table', cat: 'Tables', icon: ICONS.rect, layer: 1, collide: true, isTable: true,
    keys: 'trestle 6ft 8ft rectangular',
    defaults: { w: 1.83, d: 0.76, seats: 6, ends: false }, resize: 'free', min: 0.5,
    props: [{ k: 'seats', label: 'Seats', type: 'int', min: 0, max: 24 }, { k: 'ends', label: 'Seats at ends', type: 'bool' }],
    seatsOf: rectSeats,
    footprint: (it) => {
      const s = rectSeats(it), hasT = s.some((p) => p.y < 0), hasB = s.some((p) => p.y > 0 && Math.abs(p.x) < it.w / 2);
      const e = it.ends && it.seats >= 6 ? 2 * SEAT_REACH : 0;
      return { w: it.w + e, d: it.d + (hasT ? SEAT_REACH : 0) + (hasB ? SEAT_REACH : 0), oy: ((hasB ? SEAT_REACH : 0) - (hasT ? SEAT_REACH : 0)) / 2 };
    },
    draw(ctx, it, seats) { drawSeats(ctx, it, seats); box(ctx, it, '#fffdf8', INK, 0.03); },
    build(k, it) { k.table(it, 'rect', 0.76); k.chairs(it); },
  },
  {
    type: 'banquet', name: 'Banquet / long table', cat: 'Tables', icon: ICONS.banquet, layer: 1, collide: true, isTable: true,
    keys: 'family style feast long harvest',
    defaults: { w: 6, d: 1.0, seats: 20, ends: true }, resize: 'free', min: 0.6,
    props: [{ k: 'seats', label: 'Seats', type: 'int', min: 0, max: 60 }, { k: 'ends', label: 'Seats at ends', type: 'bool' }],
    seatsOf: rectSeats,
    footprint: (it) => ({ w: it.w + (it.ends && it.seats >= 6 ? 2 * SEAT_REACH : 0), d: it.d + 2 * SEAT_REACH }),
    draw(ctx, it, seats) { drawSeats(ctx, it, seats); box(ctx, it, '#fffdf8', INK, 0.03); },
    build(k, it) { k.table(it, 'rect', 0.76); k.chairs(it); },
  },
  {
    type: 'head', name: 'Head table', cat: 'Tables', icon: ICONS.head, layer: 1, collide: true, isTable: true,
    keys: 'top table wedding party panel',
    defaults: { w: 5.4, d: 0.9, seats: 8, seatSide: 'back' }, resize: 'free', min: 0.6,
    props: [{ k: 'seats', label: 'Seats', type: 'int', min: 0, max: 30 }],
    seatsOf: rectSeats,
    footprint: (it) => ({ w: it.w, d: it.d + SEAT_REACH, oy: -SEAT_REACH / 2 }),
    draw(ctx, it, seats) { drawSeats(ctx, it, seats); box(ctx, it, '#fff7e6', INK, 0.03); frontMark(ctx, it, 1); },
    build(k, it) { k.table(it, 'rect', 0.76, '#fff3dc'); k.chairs(it); },
  },
  {
    type: 'sweetheart', name: 'Sweetheart table', cat: 'Tables', icon: ICONS.sweet, layer: 1, collide: true, isTable: true,
    keys: 'couple bride groom wedding two',
    defaults: { w: 1.5, d: 0.8, seats: 2, seatSide: 'back', label: 'Couple' }, resize: 'free', min: 0.6,
    props: [{ k: 'seats', label: 'Seats', type: 'int', min: 0, max: 4 }],
    seatsOf: rectSeats,
    footprint: (it) => ({ w: it.w, d: it.d + SEAT_REACH, oy: -SEAT_REACH / 2 }),
    draw(ctx, it, seats) { drawSeats(ctx, it, seats); box(ctx, it, '#ffe9ef', INK, 0.05); frontMark(ctx, it, 1); },
    build(k, it) { k.table(it, 'rect', 0.76, '#ffe3ea'); k.chairs(it); k.flowers(it, 0, 0, 0.76); },
  },
  {
    type: 'classroom', name: 'Classroom desk', cat: 'Tables', icon: ICONS.classroom, layer: 1, collide: true, isTable: true,
    keys: 'training workshop school desk',
    defaults: { w: 1.8, d: 0.6, seats: 3, seatSide: 'one' }, resize: 'free', min: 0.5,
    props: [{ k: 'seats', label: 'Seats', type: 'int', min: 0, max: 8 }],
    seatsOf: rectSeats,
    footprint: (it) => ({ w: it.w, d: it.d + SEAT_REACH, oy: SEAT_REACH / 2 }),
    draw(ctx, it, seats) { drawSeats(ctx, it, seats); box(ctx, it, '#f3efe6', INK, 0.02); frontMark(ctx, it); },
    build(k, it) { k.table(it, 'rect', 0.74, '#e9e2d3', false); k.chairs(it); },
  },
  {
    type: 'highboy', name: 'Cocktail table', cat: 'Tables', icon: ICONS.highboy, layer: 1, collide: true,
    keys: 'highboy standing poseur bar table',
    defaults: { w: 0.8, d: 0.8 }, resize: 'uniform', min: 0.5, max: 1.4,
    footprint: (it) => ({ w: it.w + 0.8, d: it.d + 0.8, round: true }),
    draw(ctx, it) {
      ctx.beginPath(); ctx.arc(0, 0, it.w / 2 + 0.4, 0, Math.PI * 2); ctx.setLineDash([0.08, 0.08]);
      fillStroke(ctx, null, 'rgba(43,40,35,.35)', 1); ctx.setLineDash([]);
      ellipse(ctx, it, '#fffdf8');
    },
    build(k, it) { k.highboy(it); },
  },
  // SEATING
  {
    type: 'chairs', name: 'Chair rows', cat: 'Seating', icon: ICONS.rows, layer: 1, collide: true,
    keys: 'theatre theater ceremony audience rows seating block',
    defaults: { rows: 6, cols: 8, aisle: false }, resize: 'grid',
    props: [{ k: 'rows', label: 'Rows', type: 'int', min: 1, max: 60 }, { k: 'cols', label: 'Seats per row', type: 'int', min: 1, max: 60 }, { k: 'aisle', label: 'Centre aisle', type: 'bool' }],
    sizeFrom: (it) => ({ w: (it.cols | 0) * SEAT_PITCH + (it.aisle ? 1.2 : 0), d: (it.rows | 0) * ROW_PITCH }),
    gridFrom: (it, w, d) => ({ cols: Math.max(1, Math.round((w - (it.aisle ? 1.2 : 0)) / SEAT_PITCH)), rows: Math.max(1, Math.round(d / ROW_PITCH)) }),
    seatsOf: blockSeats,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it, seats) {
      rr(ctx, -it.w / 2, -it.d / 2, it.w, it.d, 0.05); fillStroke(ctx, 'rgba(43,40,35,.04)', 'rgba(43,40,35,.25)', 0.8);
      for (const s of seats) drawChair(ctx, s);
      frontMark(ctx, it);
    },
    build(k, it) { k.chairs(it); },
  },
  {
    type: 'chair', name: 'Single chair', cat: 'Seating', icon: ICONS.chair, layer: 1, collide: true,
    keys: 'seat stool',
    defaults: { w: CHAIR, d: CHAIR }, resize: false,
    seatsOf: () => [{ x: 0, y: 0, r: 0 }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it, seats) { drawChair(ctx, seats[0]); },
    build(k, it) { k.chairs(it); },
  },
  {
    type: 'sofa', name: 'Lounge sofa', cat: 'Seating', icon: ICONS.sofa, layer: 1, collide: true,
    keys: 'couch lounge vip soft seating',
    defaults: { w: 2.0, d: 0.9, color: '#6b705c' }, resize: 'free', min: 0.8,
    props: [{ k: 'color', label: 'Colour', type: 'color' }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) {
      box(ctx, it, it.color, INK, 0.15);
      rr(ctx, -it.w / 2 + 0.12, -it.d / 2 + 0.25, it.w - 0.24, it.d - 0.3, 0.08); fillStroke(ctx, 'rgba(255,255,255,.18)', null);
    },
    build(k, it) { k.sofa(it); },
  },
  // STAGE & AV
  {
    type: 'stage', name: 'Stage / riser', cat: 'Stage & AV', icon: ICONS.stage, layer: 1, collide: true,
    keys: 'platform riser band ceremony',
    defaults: { w: 6, d: 3, h: 0.6, label: 'Stage' }, resize: 'free', min: 1,
    props: [{ k: 'h', label: 'Height', type: 'len', min: 0.1, max: 2 }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) { box(ctx, it, '#4a443d', INK, 0.04); hatch(ctx, it, 'rgba(255,255,255,.07)', 0.3); frontMark(ctx, it, 1); },
    build(k, it) { k.stage(it); },
    labelColor: '#fff',
  },
  {
    type: 'dance', name: 'Dance floor', cat: 'Stage & AV', icon: ICONS.dance, layer: 0, collide: false,
    keys: 'parquet floor party',
    defaults: { w: 6, d: 6, style: 'checker', label: 'Dance floor' }, resize: 'free', min: 1,
    props: [{ k: 'style', label: 'Finish', type: 'select', options: [['checker', 'Black & white'], ['wood', 'Parquet'], ['led', 'LED / white']] }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) {
      const s = 0.5;
      ctx.save(); rr(ctx, -it.w / 2, -it.d / 2, it.w, it.d, 0); ctx.clip();
      const base = it.style === 'wood' ? '#c99a6b' : it.style === 'led' ? '#f4f4f6' : '#f4f1ea';
      const alt = it.style === 'wood' ? '#b48352' : it.style === 'led' ? '#e3e6ff' : '#2b2823';
      ctx.fillStyle = base; ctx.fillRect(-it.w / 2, -it.d / 2, it.w, it.d);
      ctx.fillStyle = alt;
      for (let x = 0; x * s < it.w; x++) for (let y = 0; y * s < it.d; y++) if ((x + y) % 2) ctx.fillRect(-it.w / 2 + x * s, -it.d / 2 + y * s, s, s);
      ctx.restore(); box(ctx, it, null, INK, 0);
    },
    build(k, it) { k.danceFloor(it); },
  },
  {
    type: 'screen', name: 'Projection screen', cat: 'Stage & AV', icon: ICONS.screen, layer: 2, collide: true,
    keys: 'projector led wall display tv',
    defaults: { w: 4, d: 0.3, label: 'Screen' }, resize: 'free', min: 0.5,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) { box(ctx, it, '#1d1b18', INK, 0.02); frontMark(ctx, it, 1); },
    build(k, it) { k.screen(it); },
    labelColor: '#fff',
  },
  {
    type: 'dj', name: 'DJ booth', cat: 'Stage & AV', icon: ICONS.dj, layer: 1, collide: true,
    keys: 'music band console decks',
    defaults: { w: 2, d: 0.9, label: 'DJ' }, resize: 'free', min: 0.6,
    footprint: (it) => ({ w: it.w, d: it.d + 0.6, oy: -0.3 }),
    draw(ctx, it) {
      box(ctx, it, '#2b2823'); ctx.fillStyle = '#5c564d';
      for (const x of [-it.w / 4, it.w / 4]) { ctx.beginPath(); ctx.arc(x, 0, Math.min(it.d, it.w) * 0.28, 0, 7); ctx.fill(); }
      frontMark(ctx, it, 1);
    },
    build(k, it) { k.dj(it); },
    labelColor: '#fff',
  },
  {
    type: 'podium', name: 'Podium / lectern', cat: 'Stage & AV', icon: ICONS.podium, layer: 1, collide: true,
    keys: 'speech lectern speaker mic',
    defaults: { w: 0.6, d: 0.5 }, resize: false,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) { box(ctx, it, '#7a5a3a'); frontMark(ctx, it, 1); },
    build(k, it) { k.podium(it); },
  },
  {
    type: 'speaker', name: 'Speaker', cat: 'Stage & AV', icon: ICONS.speaker, layer: 1, collide: true,
    keys: 'sound pa audio',
    defaults: { w: 0.5, d: 0.45 }, resize: false,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) { box(ctx, it, '#1d1b18'); ctx.beginPath(); ctx.arc(0, 0, 0.12, 0, 7); fillStroke(ctx, '#5c564d', null); },
    build(k, it) { k.speaker(it); },
  },
  // SERVICE
  {
    type: 'bar', name: 'Bar', cat: 'Service', icon: ICONS.bar, layer: 1, collide: true,
    keys: 'drinks cocktail beverage counter',
    defaults: { w: 3.6, d: 0.8, label: 'Bar' }, resize: 'free', min: 0.8,
    footprint: (it) => ({ w: it.w, d: it.d + 1.5, oy: 0.25 }),
    draw(ctx, it) {
      rr(ctx, -it.w / 2, -it.d / 2 - 1, it.w, 1, 0); fillStroke(ctx, 'rgba(176,122,74,.08)', 'rgba(176,122,74,.4)', 0.8);
      box(ctx, it, '#b07a4a', INK, 0.08); frontMark(ctx, it, 1);
    },
    build(k, it) { k.bar(it); },
    labelColor: '#fff',
  },
  {
    type: 'buffet', name: 'Buffet line', cat: 'Service', icon: ICONS.buffet, layer: 1, collide: true,
    keys: 'food catering station serving',
    defaults: { w: 3.6, d: 0.9, label: 'Buffet' }, resize: 'free', min: 0.8,
    footprint: (it) => ({ w: it.w, d: it.d + 1.2, oy: 0.6 }),
    draw(ctx, it) {
      box(ctx, it, '#fffdf8', INK, 0.03);
      const n = Math.max(1, Math.floor(it.w / 0.6));
      for (let i = 0; i < n; i++) { rr(ctx, -it.w / 2 + 0.08 + i * (it.w - 0.16) / n, -it.d / 4, (it.w - 0.16) / n - 0.08, it.d / 2, 0.05); fillStroke(ctx, '#e6dfd2', 'rgba(43,40,35,.5)', 0.6); }
    },
    build(k, it) { k.buffet(it); },
  },
  {
    type: 'cake', name: 'Cake table', cat: 'Service', icon: ICONS.cake, layer: 1, collide: true,
    keys: 'dessert wedding cake',
    defaults: { w: 0.9, d: 0.9, label: 'Cake' }, resize: 'uniform', min: 0.5, max: 2,
    footprint: (it) => ({ w: it.w, d: it.d, round: true }),
    draw(ctx, it) { ellipse(ctx, it, '#fff7e6'); ctx.beginPath(); ctx.arc(0, 0, it.w * 0.22, 0, 7); fillStroke(ctx, '#ffe9ef', INK, 0.8); },
    build(k, it) { k.cake(it); },
  },
  {
    type: 'gift', name: 'Gift / card table', cat: 'Service', icon: ICONS.gift, layer: 1, collide: true,
    keys: 'presents guestbook card favors',
    defaults: { w: 1.8, d: 0.75, label: 'Gifts' }, resize: 'free', min: 0.5,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) { box(ctx, it, '#f3ecff', INK, 0.03); },
    build(k, it) { k.table(it, 'rect', 0.76, '#efe6ff', false); k.gifts(it); },
  },
  {
    type: 'desk', name: 'Registration desk', cat: 'Service', icon: ICONS.desk, layer: 1, collide: true,
    keys: 'check-in welcome reception info',
    defaults: { w: 2.4, d: 0.8, label: 'Check-in' }, resize: 'free', min: 0.6,
    footprint: (it) => ({ w: it.w, d: it.d + 1.2 }),
    draw(ctx, it) { box(ctx, it, '#e8f1ee', INK, 0.04); frontMark(ctx, it, 1); },
    build(k, it) { k.desk(it); },
  },
  {
    type: 'photo', name: 'Photo booth', cat: 'Service', icon: ICONS.photo, layer: 1, collide: true,
    keys: 'backdrop selfie camera',
    defaults: { w: 2.5, d: 2.0, label: 'Photo' }, resize: 'free', min: 1,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) {
      box(ctx, it, 'rgba(255,112,166,.12)', 'rgba(43,40,35,.4)'); rr(ctx, -it.w / 2, -it.d / 2, it.w, 0.12, 0); fillStroke(ctx, '#ff70a6', INK, 0.8);
      ctx.beginPath(); ctx.arc(0, it.d / 2 - 0.35, 0.15, 0, 7); fillStroke(ctx, '#2b2823', null);
    },
    build(k, it) { k.photo(it); },
  },
  // DECOR
  {
    type: 'arch', name: 'Ceremony arch', cat: 'Decor', icon: ICONS.arch, layer: 2, collide: true,
    keys: 'altar wedding arbor ceremony chuppah',
    defaults: { w: 2.4, d: 0.6, color: '#f6d6de' }, resize: 'free', min: 1,
    props: [{ k: 'color', label: 'Flowers', type: 'color' }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) {
      for (const x of [-it.w / 2 + 0.12, it.w / 2 - 0.12]) { ctx.beginPath(); ctx.arc(x, 0, 0.12, 0, 7); fillStroke(ctx, '#e6dfd2', INK, 1); }
      ctx.beginPath(); ctx.moveTo(-it.w / 2 + 0.12, 0); ctx.lineTo(it.w / 2 - 0.12, 0); ctx.strokeStyle = it.color; ctx.lineWidth = 0.18; ctx.stroke();
    },
    build(k, it) { k.arch(it); },
  },
  {
    type: 'runner', name: 'Aisle runner', cat: 'Decor', icon: ICONS.runner, layer: 0, collide: false,
    keys: 'carpet aisle walkway red carpet',
    defaults: { w: 1.2, d: 10, color: '#ffffff' }, resize: 'free', min: 0.5,
    props: [{ k: 'color', label: 'Colour', type: 'color' }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) { box(ctx, it, it.color, 'rgba(43,40,35,.35)', 0); },
    build(k, it) { k.flat(it, it.color, 0.006); },
  },
  {
    type: 'plant', name: 'Plant / florals', cat: 'Decor', icon: ICONS.plant, layer: 1, collide: true,
    keys: 'tree flowers greenery pot',
    defaults: { w: 0.6, d: 0.6 }, resize: 'uniform', min: 0.3, max: 2,
    footprint: (it) => ({ w: it.w, d: it.d, round: true }),
    draw(ctx, it) {
      ctx.beginPath();
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; ctx.moveTo(0, 0); ctx.ellipse(Math.cos(a) * it.w * 0.22, Math.sin(a) * it.w * 0.22, it.w * 0.24, it.w * 0.24, 0, 0, 7); }
      fillStroke(ctx, '#7fa36b', '#4f6f43', 0.8);
    },
    build(k, it) { k.plant(it); },
  },
  {
    type: 'booth', name: 'Expo booth', cat: 'Decor', icon: ICONS.booth, layer: 1, collide: true,
    keys: 'exhibitor stand trade show expo vendor market stall',
    defaults: { w: 3, d: 3, color: '#3a86ff', label: 'Booth' }, resize: 'free', min: 1,
    props: [{ k: 'color', label: 'Brand colour', type: 'color' }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) {
      box(ctx, it, 'rgba(255,255,255,.7)', 'rgba(43,40,35,.4)', 0);
      ctx.beginPath(); ctx.moveTo(-it.w / 2, it.d / 2); ctx.lineTo(-it.w / 2, -it.d / 2); ctx.lineTo(it.w / 2, -it.d / 2); ctx.lineTo(it.w / 2, it.d / 2);
      ctx.strokeStyle = it.color; ctx.lineWidth = 0.1; ctx.stroke();
      rr(ctx, -it.w * 0.3, it.d / 2 - 0.7, it.w * 0.6, 0.5, 0.03); fillStroke(ctx, '#fffdf8', INK, 0.8);
    },
    build(k, it) { k.booth(it); },
  },
  // STRUCTURE
  {
    type: 'wall', name: 'Wall / partition', cat: 'Structure', icon: ICONS.wall, layer: 2, collide: true,
    keys: 'divider partition pipe drape',
    defaults: { w: 4, d: 0.15 }, resize: 'free', min: 0.1,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) { box(ctx, it, '#5c564d', INK, 0); },
    build(k, it) { k.wall(it); },
  },
  {
    type: 'door', name: 'Door / exit', cat: 'Structure', icon: ICONS.door, layer: 2, collide: true,
    keys: 'entrance exit fire door doorway',
    defaults: { w: 1.8, d: 0.2, exit: false }, resize: 'free', min: 0.7,
    props: [{ k: 'exit', label: 'Emergency exit', type: 'bool' }],
    footprint: (it) => ({ w: it.w, d: it.d + 1.5, oy: 0.75 }),
    draw(ctx, it) {
      ctx.fillStyle = it.exit ? '#2f9e5b' : '#fffdf8'; ctx.fillRect(-it.w / 2, -it.d / 2, it.w, it.d);
      ctx.strokeStyle = INK; ctx.lineWidth = ctx.px; ctx.strokeRect(-it.w / 2, -it.d / 2, it.w, it.d);
      ctx.setLineDash([0.08, 0.06]);
      const half = it.w / 2;
      for (const sgn of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(sgn * half, it.d / 2); ctx.arc(sgn * half, it.d / 2, half, sgn < 0 ? 0 : Math.PI / 2, sgn < 0 ? Math.PI / 2 : Math.PI); ctx.stroke();
      }
      ctx.setLineDash([]);
    },
    build(k, it) { k.door(it); },
  },
  {
    type: 'pillar', name: 'Pillar / column', cat: 'Structure', icon: ICONS.pillar, layer: 2, collide: true,
    keys: 'column post obstruction',
    defaults: { w: 0.6, d: 0.6, shape: 'square' }, resize: 'free', min: 0.15,
    props: [{ k: 'shape', label: 'Shape', type: 'select', options: [['square', 'Square'], ['round', 'Round']] }],
    footprint: (it) => ({ w: it.w, d: it.d, round: it.shape === 'round' }),
    draw(ctx, it) { if (it.shape === 'round') ellipse(ctx, it, '#8a8378'); else box(ctx, it, '#8a8378', INK, 0); },
    build(k, it) { k.pillar(it); },
  },
  // ANNOTATIONS
  {
    type: 'zone', name: 'Area / zone', cat: 'Annotate', icon: ICONS.zone, layer: 0, collide: false,
    keys: 'area region section vip cocktail hour lounge kids zone',
    defaults: { w: 6, d: 4, color: '#2a9d8f', label: 'Zone' }, resize: 'free', min: 0.5,
    props: [{ k: 'color', label: 'Colour', type: 'color' }],
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw(ctx, it) {
      rr(ctx, -it.w / 2, -it.d / 2, it.w, it.d, 0.2);
      ctx.globalAlpha = 0.14; ctx.fillStyle = it.color; ctx.fill(); ctx.globalAlpha = 1;
      ctx.setLineDash([0.2, 0.12]); ctx.strokeStyle = it.color; ctx.lineWidth = 1.5 * ctx.px; ctx.stroke(); ctx.setLineDash([]);
    },
    build(k, it) { k.zone(it); },
  },
  {
    type: 'text', name: 'Text label', cat: 'Annotate', icon: ICONS.text, layer: 3, collide: false,
    keys: 'note annotation label',
    defaults: { w: 2, d: 0.6, label: 'Label' }, resize: 'free', min: 0.3,
    footprint: (it) => ({ w: it.w, d: it.d }),
    draw() {},
    build() {},
  },
];

export const BY_TYPE = Object.fromEntries(CATALOG.map((c) => [c.type, c]));
export const CATEGORIES = [...new Set(CATALOG.map((c) => c.cat))];

export function makeItem(type, x, y, extra = {}) {
  const def = BY_TYPE[type];
  const it = { id: 'i' + Math.random().toString(36).slice(2, 9), type, x, y, rot: 0, w: 1, d: 1, label: '', locked: false, ...structuredClone(def.defaults), ...extra };
  if (def.sizeFrom) Object.assign(it, def.sizeFrom(it));
  return it;
}

export function seatsOf(it) {
  const def = BY_TYPE[it.type];
  return def && def.seatsOf ? def.seatsOf(it) : [];
}
export function seatCount(it) {
  const def = BY_TYPE[it.type];
  if (!def || !def.seatsOf) return 0;
  if (it.type === 'chairs') return (it.rows | 0) * (it.cols | 0);
  if (it.type === 'chair') return 1;
  return it.seats | 0;
}

// Oriented footprint in world coordinates (centre, half sizes, angle)
export function footprintOBB(it) {
  const def = BY_TYPE[it.type];
  const f = def.footprint ? def.footprint(it) : { w: it.w, d: it.d };
  const a = rad(it.rot || 0), c = Math.cos(a), s = Math.sin(a);
  const ox = f.ox || 0, oy = f.oy || 0;
  return { x: it.x + ox * c - oy * s, y: it.y + ox * s + oy * c, hw: f.w / 2, hd: f.d / 2, a, round: !!f.round };
}
export function obbCorners(o) {
  const c = Math.cos(o.a), s = Math.sin(o.a);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [o.x + u * o.hw * c - v * o.hd * s, o.y + u * o.hw * s + v * o.hd * c]);
}
export function obbAABB(o) {
  if (o.round && Math.abs(o.hw - o.hd) < 1e-6) return { x0: o.x - o.hw, y0: o.y - o.hd, x1: o.x + o.hw, y1: o.y + o.hd };
  const pts = obbCorners(o);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
// Item body AABB (without chairs) - used for selection boxes
export function bodyAABB(it) {
  const a = rad(it.rot || 0), c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (it.w / 2) * c + (it.d / 2) * s, hd = (it.w / 2) * s + (it.d / 2) * c;
  return { x0: it.x - hw, y0: it.y - hd, x1: it.x + hw, y1: it.y + hd };
}

// SAT overlap test between two OBBs (circles approximated sensibly)
export function obbOverlap(A, B, tol = 0.02) {
  if (A.round && B.round && Math.abs(A.hw - A.hd) < 1e-6 && Math.abs(B.hw - B.hd) < 1e-6) {
    return Math.hypot(A.x - B.x, A.y - B.y) < A.hw + B.hw - tol;
  }
  const axes = [A.a, A.a + Math.PI / 2, B.a, B.a + Math.PI / 2].map((t) => [Math.cos(t), Math.sin(t)]);
  const ca = obbCorners(A), cb = obbCorners(B);
  for (const [ax, ay] of axes) {
    const pa = ca.map((p) => p[0] * ax + p[1] * ay), pb = cb.map((p) => p[0] * ax + p[1] * ay);
    if (A.round) { const c = A.x * ax + A.y * ay; pa.length = 0; pa.push(c - A.hw, c + A.hw); }
    if (B.round) { const c = B.x * ax + B.y * ay; pb.length = 0; pb.push(c - B.hw, c + B.hw); }
    if (Math.max(...pa) - tol <= Math.min(...pb) || Math.max(...pb) - tol <= Math.min(...pa)) return false;
  }
  return true;
}
