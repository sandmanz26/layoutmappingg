// Unit helpers. Everything is stored in metres; only display/input converts.
export const FT = 0.3048;

export function fmtLen(m, unit = 'm', precise = false) {
  if (unit === 'ft') {
    const totalIn = Math.round((m / FT) * 12);
    const ft = Math.floor(totalIn / 12);
    const inch = totalIn - ft * 12;
    return inch ? `${ft}′ ${inch}″` : `${ft}′`;
  }
  const v = precise ? m.toFixed(2) : (Math.abs(m) >= 10 ? m.toFixed(1) : m.toFixed(2));
  return `${parseFloat(v)} m`;
}

export function toDisplay(m, unit) {
  return unit === 'ft' ? +(m / FT).toFixed(2) : +m.toFixed(2);
}

export function fromDisplay(v, unit) {
  const n = parseFloat(v);
  if (!isFinite(n)) return null;
  return unit === 'ft' ? n * FT : n;
}

export function fmtArea(m2, unit = 'm') {
  if (unit === 'ft') return `${Math.round(m2 / (FT * FT)).toLocaleString()} ft²`;
  return `${Math.round(m2).toLocaleString()} m²`;
}

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const snap = (v, step) => Math.round(v / step) * step;
export const uid = () => 'i' + Math.random().toString(36).slice(2, 9);
export const deg = (r) => (r * 180) / Math.PI;
export const rad = (d) => (d * Math.PI) / 180;
