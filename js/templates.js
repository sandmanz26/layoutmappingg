// Starter layouts. Each returns a fresh doc. Coordinates in metres, origin top-left.
import { makeItem } from './catalog.js';
import { blankDoc } from './state.js';

function doc(name, w, d, floor = 'wood') {
  const D = blankDoc(name, w, d);
  D.venue.floor = floor;
  const put = (type, x, y, extra = {}) => { const it = makeItem(type, x, y, extra); D.items.push(it); return it; };
  return { D, put };
}

export const TEMPLATES = [
  {
    id: 'wedding', name: 'Wedding reception', blurb: '200 guests · rounds of 10 · dance floor', emoji: '💍',
    build() {
      const { D, put } = doc('Wedding reception', 28, 24, 'wood');
      put('stage', 14, 1.5, { w: 6, d: 2.4, label: 'Band' });
      put('dj', 19.6, 1.3, {});
      put('sweetheart', 14, 4.0);
      put('dance', 14, 8.0, { w: 7, d: 6 });
      const xs = [3.5, 7.7, 11.9, 16.1, 20.3, 24.5], ys = [5.8, 10.0, 14.2, 18.4];
      let n = 1;
      for (const y of ys) for (const x of xs) {
        if (x > 10 && x < 18 && y < 12) continue;
        put('round', x, y, { label: String(n++) });
      }
      put('bar', 14, 22.6, { rot: 180, w: 4.2 });
      put('cake', 24.5, 2.2);
      put('gift', 3.5, 2.0, { label: 'Gifts & cards' });
      put('desk', 8.5, 22.8, { rot: 180, label: 'Escort cards', w: 2.4 });
      put('door', 3.5, 23.9, { rot: 180, label: 'Entrance' });
      put('photo', 24.2, 22.3, { rot: 180 });
      for (const [x, y] of [[0.6, 0.6], [27.4, 0.6]]) put('plant', x, y);
      put('door', 27.9, 12, { rot: 90, exit: true, label: 'Exit' });
      return D;
    },
  },
  {
    id: 'ceremony', name: 'Wedding ceremony', blurb: '192 seats · centre aisle · arch', emoji: '🌸',
    build() {
      const { D, put } = doc('Wedding ceremony', 20, 24, 'grass');
      put('arch', 10, 2.6, {});
      put('podium', 10, 3.6, { label: '' });
      put('plant', 7.4, 2.6, { w: 0.9, d: 0.9 }); put('plant', 12.6, 2.6, { w: 0.9, d: 0.9 });
      put('runner', 10, 13.4, { w: 1.4, d: 18 });
      put('chairs', 6.6, 12.2, { rows: 12, cols: 8, label: "Bride's side" });
      put('chairs', 13.4, 12.2, { rows: 12, cols: 8, label: "Groom's side" });
      put('speaker', 3.0, 3.0); put('speaker', 17.0, 3.0);
      put('desk', 15.5, 22.7, { rot: 180, label: 'Programs' });
      put('zone', 4.5, 22, { w: 5, d: 3, color: '#ff70a6', label: 'Guest photos' });
      return D;
    },
  },
  {
    id: 'conference', name: 'Conference / theatre', blurb: '300 seats · stage · dual screens', emoji: '🎤',
    build() {
      const { D, put } = doc('Conference keynote', 26, 22, 'carpet');
      put('stage', 13, 2.1, { w: 9, d: 3.2, h: 0.8, label: 'Stage' });
      put('screen', 4.6, 1.2, { w: 3.6 }); put('screen', 21.4, 1.2, { w: 3.6 });
      put('chairs', 13, 11.4, { rows: 12, cols: 14, label: 'Centre' });
      put('chairs', 4.5, 11.4, { rows: 12, cols: 10, label: 'Left' });
      put('chairs', 21.5, 11.4, { rows: 12, cols: 10, label: 'Right' });
      put('speaker', 7.6, 1.2); put('speaker', 18.4, 1.2);
      put('desk', 6, 20.6, { rot: 180, w: 4, label: 'Registration' });
      put('buffet', 19, 20.9, { rot: 180, w: 5, label: 'Coffee' });
      put('door', 13, 21.9, { rot: 180, w: 2.4, label: 'Main doors' });
      put('door', 0.1, 6, { rot: -90, exit: true, label: 'Exit' });
      put('door', 25.9, 6, { rot: 90, exit: true, label: 'Exit' });
      return D;
    },
  },
  {
    id: 'gala', name: 'Gala / banquet', blurb: '160 guests · long feasting tables', emoji: '🥂',
    build() {
      const { D, put } = doc('Gala dinner', 26, 20, 'marble');
      put('stage', 13, 1.6, { w: 7, d: 2.4, label: 'Stage' });
      put('podium', 13, 1.6);
      put('head', 13, 4.6, { w: 7.2, seats: 10, label: 'Head table' });
      let n = 1;
      for (const x of [5, 10.2, 15.8, 21]) put('banquet', x, 12, { w: 9.6, d: 1.1, rot: 90, seats: 32, ends: true, label: 'Table ' + n++ });
      put('bar', 2.0, 18.6, { rot: 180, w: 3.2 });
      put('bar', 24.0, 18.6, { rot: 180, w: 3.2 });
      put('door', 13, 19.9, { rot: 180, w: 2.4, label: 'Entrance' });
      for (const x of [0.6, 25.4]) put('plant', x, 0.6, { w: 0.9, d: 0.9 });
      return D;
    },
  },
  {
    id: 'classroom', name: 'Workshop / classroom', blurb: '60 seats · desks facing front', emoji: '📚',
    build() {
      const { D, put } = doc('Workshop', 16, 14, 'carpet');
      put('screen', 8, 0.5, { w: 4 });
      put('podium', 3.5, 1.6);
      for (let r = 0; r < 5; r++) for (const x of [3.6, 8, 12.4]) put('classroom', x, 3.6 + r * 2.0, { w: 2.6, seats: 4 });
      put('buffet', 8, 13.3, { rot: 180, w: 3, label: 'Refreshments' });
      put('door', 15.9, 12.5, { rot: 90, label: 'Door' });
      return D;
    },
  },
  {
    id: 'expo', name: 'Expo / market', blurb: '28 booths · 3 m aisles', emoji: '🏪',
    build() {
      const { D, put } = doc('Expo hall', 32, 24, 'concrete');
      const colors = ['#e8553d', '#3a86ff', '#2a9d8f', '#f2a541', '#8338ec', '#ff70a6', '#264653'];
      let n = 1;
      for (const rowY of [4.5, 7.5, 13.5, 16.5]) for (let c = 0; c < 7; c++) {
        const x = 5 + c * 3.6;
        put('booth', x, rowY, { w: 3, d: 3, rot: rowY === 7.5 || rowY === 16.5 ? 180 : 0, color: colors[(n + c) % colors.length], label: 'B' + n++ });
      }
      put('stage', 29.5, 10.5, { w: 3, d: 6, rot: -90, label: 'Demo' });
      put('desk', 16, 22.6, { rot: 180, w: 4, label: 'Info' });
      put('door', 8, 23.9, { rot: 180, w: 3, label: 'Entry' });
      put('door', 24, 23.9, { rot: 180, w: 3, label: 'Exit', exit: true });
      put('zone', 3.5, 21.5, { w: 6, d: 3.5, color: '#f2a541', label: 'Food court' });
      return D;
    },
  },
  {
    id: 'cocktail', name: 'Cocktail party', blurb: 'Standing · lounges · bars', emoji: '🍸',
    build() {
      const { D, put } = doc('Cocktail party', 22, 16, 'marble');
      put('bar', 11, 1.3, { w: 5, label: 'Main bar' });
      put('dj', 20, 8, { rot: -90 });
      put('dance', 15.5, 8, { w: 5, d: 5, style: 'led' });
      const spots = [[4, 5], [7.5, 4.5], [10.5, 6.5], [4.5, 9], [8, 9.5], [11, 11], [6, 13]];
      for (const [x, y] of spots) put('highboy', x, y);
      put('zone', 3.5, 13.2, { w: 6, d: 4.5, color: '#8338ec', label: 'VIP lounge' });
      put('sofa', 2.5, 14.8, { rot: 0 }); put('sofa', 4.8, 14.8);
      put('buffet', 15.5, 14.9, { rot: 180, w: 4, label: 'Canapés' });
      put('door', 0.1, 8, { rot: -90, w: 2, label: 'Entrance' });
      put('photo', 19.8, 2.0, {});
      return D;
    },
  },
  {
    id: 'blank', name: 'Blank room', blurb: 'Start from an empty 20 × 14 m room', emoji: '⬜',
    build() {
      const { D, put } = doc('Untitled layout', 20, 14, 'wood');
      put('door', 10, 13.9, { rot: 180, w: 2, label: 'Entrance' });
      return D;
    },
  },
];
