/* The optional part of a room that belongs to its look: colours of the walls and the way it lies to the sun.
     room.look = { w: colour of all walls, ws: { wall number: colour }, c: ceiling, s: { a: compass direction of "up the page", n: true = never any sun, p: region or l: latitude } }
     item.c = the colour a person gave to one piece
   Small, because share-code.js needs it at the start. All that comes in is checked; a room without it stays as it was. */
const HEX = /^#[0-9a-f]{6}$/i, REGION = ['gr', 'it', 'es', 'mid', 'uk', 'no']; // the order is part of the link format: only add at the end
export const colour = v => (typeof v === 'string' && HEX.test(v) ? v.toUpperCase() : '');
export function cleanLook(l, walls) {
  if (!l || typeof l !== 'object') return null; const o = {}; for (const k of ['w', 'c']) if (colour(l[k])) o[k] = colour(l[k]);
  if (l.ws && typeof l.ws === 'object') { const q = {}; for (let i = 0; i < walls; i++) if (Object.hasOwn(l.ws, i) && colour(l.ws[i])) q[i] = colour(l.ws[i]); if (Object.keys(q).length) o.ws = q; }
  const s = l.s; if (s && typeof s === 'object') { const q = {}; if (Number.isFinite(s.a)) q.a = ((Math.round(s.a) % 360) + 360) % 360; if (s.n) q.n = true; if (REGION.includes(s.p)) q.p = s.p; else if (Number.isFinite(s.l)) q.l = Math.round(Math.max(-66, Math.min(71, s.l))); if (Object.keys(q).length) o.s = q; }
  return Object.keys(o).length ? o : null;
}
const n = c => parseInt(c.slice(1), 16), hex = v => '#' + (v & 0xFFFFFF).toString(16).padStart(6, '0').toUpperCase();
const TAG = 76; // begins this part of the link, so that other parts may stand before or after it
/* goes to the end of the link; o and i are the writer and reader of share-code.js. Nothing is written when there is nothing.
   Before it stands the list of the newer pieces. When there is none, a 0 says so (after = that list is there). */
export function packLook(o, r, after) {
  const l = r.look || {}, s = l.s || {}, C = r.items.map((q, i) => [i, q.c]).filter(q => q[1]), W = Object.entries(l.ws || {}); if (!r.look && !C.length) return; if (!after) o.u(0); o.u(TAG);
  o.u((l.w ? 1 : 0) + (l.c ? 2 : 0) + (s.a !== undefined ? 4 : 0) + (s.n ? 8 : 0) + (s.p ? 16 : 0) + (s.l !== undefined ? 32 : 0)); if (l.w) o.u(n(l.w)); if (l.c) o.u(n(l.c)); if (s.a !== undefined) o.u(s.a); if (s.p) o.u(REGION.indexOf(s.p)); if (s.l !== undefined) o.s(s.l);
  o.u(W.length); for (const [i, c] of W) { o.u(+i); o.u(n(c)); } o.u(C.length); for (const [i, c] of C) { o.u(i); o.u(n(c)); }
}
export function readLook(i, r) {
  if (i.b[i.i] === 0 && i.b[i.i + 1] === TAG) i.u();
  if (i.i >= i.b.length || i.b[i.i] !== TAG) return; i.u(); const f = i.u(), l = r.look = { ws: {}, s: {} }; if (f & 1) l.w = hex(i.u()); if (f & 2) l.c = hex(i.u()); if (f & 4) l.s.a = i.u(); if (f & 8) l.s.n = true; if (f & 16) l.s.p = REGION[i.u()]; if (f & 32) l.s.l = i.s();
  for (let k = i.n(24); k > 0; k--) { const w = i.u(); l.ws[w] = hex(i.u()); } for (let k = i.n(80); k > 0; k--) { const q = r.items[i.u()], c = hex(i.u()); if (q) q.c = c; }
}
