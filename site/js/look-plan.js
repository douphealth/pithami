/* The colours of the look on the drawing from above: the six new sets, the four new floors, and the paint a person chose.
   Small, because the drawing needs it at the start. The full colours stand in three/style.js. */
import { STYLES, FLOORS, mix } from './draw.js';
import { colour } from './look-room.js';
/* same shape as in draw.js: wall paint, main cloth, two cushions, wood; floor: base, line, by day and in the dark */
for (const [k, wall, f, a, b, w] of [['warm', '#D9C3A3', '#C9BBA3', '#D79B2E', '#5F7F78', '#D9B283'], ['sage', '#A9B697', '#D9CFB9', '#C8784B', '#5E6E50', '#E3C393'], ['clay', '#C08262', '#DDCBB0', '#8E4A33', '#D9A679', '#CF9C6C'], ['sea', '#6FA3A6', '#DDD7C6', '#E9B45A', '#7FB2B4', '#E3C79E'], ['denim', '#6E8BA3', '#7E96AD', '#E6D3B4', '#B4553A', '#D6AC7E'], ['forest', '#5E7763', '#C79D70', '#E0C48E', '#2F4335', '#C99B6B']]) if (!STYLES[k]) STYLES[k] = { wall, f, a, b, w };
for (const [k, v] of Object.entries({ birch: ['#FDF8EE', '#EFE3CD', '#28332F', '#36443F'], cotto: ['#F3D9C6', '#E2BCA2', '#332823', '#45372F'], slate: ['#DDE0E1', '#C3C8CA', '#1D2528', '#2B363A'], carpet: ['#F1ECE2', '#E6DFD1', '#262E2C', '#2E3835'] })) if (!FLOORS[k]) FLOORS[k] = v;
const kept = new Map();
export function tint(pal, room) { const l = room.look, w = l && colour(l.w); if (!w) return pal; const k = w + pal.dark + pal.f; if (!kept.has(k)) { if (kept.size > 40) kept.clear(); kept.set(k, { ...pal, paint: pal.dark ? mix(w, '#16211F', 0.2) : w }); } return kept.get(k); }
