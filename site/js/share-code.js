/* A whole room in a short text for a link: #r=...   About 15 bytes a piece, sizes and places to 1 mm, with a check number, so a cut link opens nothing instead of a wrong room.
   Everything that comes in is only data: each value is checked and cut to size. Nothing here ever throws. */
import { walls, clockwise, simple, area, clamp, turn, bounds } from './geom.js';
import { KINDS, TYPES, newId } from './catalog.js';
import { colour, cleanLook, packLook, readLook } from './look-room.js';
import { cleanSure, SOURCES } from './sure.js';

/* the order is part of the format: only ever add at the end */
const KIND = ['sofa', 'corner', 'armchair', 'pouf', 'coffee', 'tv', 'bookcase', 'sideboard', 'console', 'dining', 'round', 'bench', 'bed', 'single', 'crib', 'night', 'wardrobe', 'dresser', 'mirror', 'desk', 'shelf', 'piano', 'sink', 'hob', 'counter', 'fridge', 'island', 'washer', 'lamp', 'plant', 'rug', 'shoes', 'coat', 'wc', 'basin', 'bath', 'shower', 'other', 'chair'];
const TYPE = ['living', 'bedroom', 'kitchen', 'dining', 'office', 'kids', 'studio', 'hall', 'bath'], OPENS = ['door', 'window', 'balcony', 'opening'], SWING = ['in', 'out', 'slide'], FIX = ['radiator', 'socket', 'tvsocket'];

const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, str = (v, n) => typeof v === 'string' ? v.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069<>]/g, '').trim().slice(0, n) : '', word = v => typeof v === 'string' && /^[a-z][a-z0-9-]{0,19}$/i.test(v) ? v : '';
/* any room, also one saved by the first Pithami, as a clean version 2 room, or null */
export function clean(r) {
  try {
    if (!r || typeof r !== 'object' || !Array.isArray(r.poly) || r.poly.length < 3 || r.poly.length > 24) return null; let poly = r.poly.map(p => [num(p[0], -9000, 9000, NaN), num(p[1], -9000, 9000, NaN)]); if (poly.some(p => isNaN(p[0]) || isNaN(p[1]))) return null;
    poly = clockwise(poly); if (!simple(poly) || area(poly) < 2500) return null; const ws = walls(poly), b = bounds(poly), ids = new Set(), id = (v, p) => { let q = typeof v === 'string' ? v.replace(/[^\w-]/g, '').slice(0, 24) : ''; if (!q) q = newId(p); while (ids.has(q)) q = newId(p); ids.add(q); return q; }, list = (v, n) => (Array.isArray(v) ? v : []).slice(0, n).filter(q => q && typeof q === 'object');
    const G = r.guess && typeof r.guess === 'object' ? r.guess : {}, o = { v: 2, id: id(r.id, 'm'), name: str(r.name, 40), type: TYPES.includes(r.type) ? r.type : 'living', poly, h: num(r.h, 150, 900, 270), guess: { size: !!G.size, height: G.height !== false, photo: !!G.photo, verified: G.verified === true && !G.draft && !G.illustrative, door: !!G.door, window: !!G.window, ...(G.draft ? { draft: true } : {}), ...(G.illustrative ? { illustrative: true } : {}) }, openings: [], items: [], fixed: [], style: word(r.style), floor: word(r.floor) };
    for (const q of list(r.openings, 30)) { const i = num(q.wall, 0, 99, -1); if (!OPENS.includes(q.kind) || !ws[i] || i % 1) continue; const L = ws[i].len, w = num(q.w, 20, 1000, 80); if (w > L + 0.5) continue; o.openings.push({ id: id(q.id, 'o'), kind: q.kind, confirmed: q.confirmed === true, wall: i, at: num(q.at, 0, Math.max(0, L - w), 0), w: Math.min(w, L), h: num(q.h, 20, 600, 200), sill: num(q.sill, 0, 500, 0), hinge: q.hinge === 'b' ? 'b' : 'a', swing: SWING.includes(q.swing) ? q.swing : 'in' }); }
    for (const q of list(r.items, 80)) { if (!Object.hasOwn(KINDS, q.kind)) continue; const K = KINDS[q.kind], it = { id: id(q.id, 'i'), kind: q.kind, x: num(q.x, b[0] - 500, b[2] + 500, (b[0] + b[2]) / 2), y: num(q.y, b[1] - 500, b[3] + 500, (b[1] + b[3]) / 2), r: turn(num(q.r, -3600, 3600, 0)), w: num(q.w, 1, 2000, K.w[2]), d: num(q.d, 1, 2000, K.d[2]), h: num(q.h, 0, 600, K.h[2]), lock: !!q.lock }; for (const k of ['flip', 'slide', 'round', 'guess']) if (q[k]) it[k] = true; if (K.role === 'table') it.seats = Math.round(num(q.seats, 0, 20, 4)); if ((q.kind === 'tv' || q.kind === 'walltv') && q.inch !== undefined) it.inch = Math.round(num(q.inch, 19, 120, 50)); if (K.role === 'desk' && q.seats === 0) it.seats = 0; if (K.up !== undefined && q.up !== undefined) it.up = Math.round(num(q.up, 0, 590, K.up)); if (K.open && q.open !== undefined) it.open = Math.round(num(q.open, K.open[0], K.open[1], K.open[2])); if (colour(q.c)) it.c = colour(q.c); o.items.push(it); }
    const look = cleanLook(r.look, poly.length); if (look) o.look = look;
    for (const q of list(r.fixed, 60)) { const i = num(q.wall, 0, 99, -1); if (!FIX.includes(q.kind) || !ws[i] || i % 1) continue; const w = Math.min(num(q.w, 4, 400, 60), ws[i].len); o.fixed.push({ id: id(q.id, 'f'), kind: q.kind, confirmed: q.confirmed === true, wall: i, at: num(q.at, 0, ws[i].len - w, 0), w, h: num(q.h, 4, 300, 60) }); }
    /* where each length came from and how far it may be off (js/sure.js); a record that does not belong to the length it stands beside is left out */
    const R = cleanSure(r.sure, { walls: ws.map(w => w.len), h: o.h }); if (R) o.sure = R; for (const [L, from, keys] of [[o.openings, list(r.openings, 30), ['w', 'h']], [o.items, list(r.items, 80), ['w', 'd', 'h']]]) for (const q of L) { const was = from.find(f => f.id === q.id), S = was && cleanSure(was.sure, Object.fromEntries(keys.map(k => [k, q[k]]))); if (S) q.sure = S; }
    if (typeof r.home === 'string' && /^[\w-]{1,24}$/.test(r.home) && Array.isArray(r.place)) { const p = [0, 1].map(i => num(r.place[i], -20000, 20000, NaN)); if (!p.some(isNaN)) { o.home = r.home; o.place = p; } } // which home, and where its 0, 0 lies there
    return o;
  } catch { return null; }
}

/* numbers as little groups of 7 bits; places and sizes in tenths of a cm */
class Out { constructor() { this.b = []; } u(v) { v = Math.max(0, Math.round(v)); while (v > 127) { this.b.push(v % 128 + 128); v = Math.floor(v / 128); } this.b.push(v); } s(v) { v = Math.round(v); this.u(v < 0 ? -2 * v - 1 : 2 * v); } c(v) { this.u(v * 10); } p(v) { this.s(v * 10); } t(s) { const e = new TextEncoder().encode(s); this.u(e.length); this.b.push(...e); } }
class In { constructor(b) { this.b = b; this.i = 0; } u() { let v = 0, m = 1, x; do { if (this.i >= this.b.length || m > 1e9) throw 0; x = this.b[this.i++]; v += (x & 127) * m; m *= 128; } while (x > 127); return v; } s() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; } c() { return this.u() / 10; } p() { return this.s() / 10; } t() { const n = this.u(); if (n > 200 || this.i + n > this.b.length) throw 0; const s = new TextDecoder().decode(Uint8Array.from(this.b.slice(this.i, this.i + n))); this.i += n; return s; } n(max) { const v = this.u(); if (v > max) throw 0; return v; } }
/* the doubt of the lengths, at the very end of the link. Before it stands the list of newer pieces; when nothing stands there, a 0 says so */
const SURE = 83, SINCE = Date.UTC(2026, 0, 1) / 6e4;
function packSure(o, r, after) {
  const O = r.openings.map((q, i) => [q, i, ['w', 'h']]).filter(([q]) => q.sure), I = r.items.map((q, i) => [q, i, ['w', 'd', 'h']]).filter(([q]) => q.sure); if (!r.sure && !O.length && !I.length) return; if (!after) o.u(0); o.u(SURE); let last = 0;
  const m = q => { if (!q) { o.u(0); return; } const t = q.t ? Math.max(1, Math.round(q.t / 6e4 - SINCE)) : 0; o.u(1 + SOURCES.indexOf(q.s) * 8 + (q.ok ? 2 : 0) + (q.gone ? 4 : 0)); o.c(q.e); if (!t) o.u(0); else { o.u(1 + Math.max(0, last ? t - last < 0 ? 2 * (last - t) + 1 : 2 * (t - last) : 2 * t)); last = t; } };
  const W = r.sure && r.sure.walls || []; o.u(W.length); W.forEach(m); m(r.sure && r.sure.h); for (const L of [O, I]) { o.u(L.length); for (const [q, i, k] of L) { o.u(i); k.forEach(x => m(q.sure[x])); } }
}
function readSure(i, r) {
  if (i.i >= i.b.length || i.b[i.i] !== SURE) return; i.u(); let last = 0;
  const m = v => { const f = i.u(); if (!f) return null; const e = i.c(), d = i.u(), q = { v, e, s: SOURCES[f >> 3], ok: !!(f & 2), gone: !!(f & 4) }; if (d) { const k = d - 1; last = last ? last + (k % 2 ? -(k - 1) / 2 : k / 2) : k / 2; q.t = (last + SINCE) * 6e4; } return q; };
  const w = walls(clockwise(r.poly)), S = { walls: Array.from({ length: i.n(24) }, (_, k) => m(w[k] ? w[k].len : 0)) }; S.h = m(r.h); r.sure = S; for (const [L, keys] of [[r.openings, ['w', 'h']], [r.items, ['w', 'd', 'h']]]) for (let n = i.n(80); n > 0; n--) { const q = L[i.u()] || {}, o = {}; for (const k of keys) o[k] = m(q[k] === undefined && q.kind ? KINDS[q.kind].h[2] : q[k]); q.sure = o; }
}
const sum = b => { let a = 1, c = 0; for (const x of b) { a = (a + x) % 251; c = (c + a) % 251; } return [a, c]; }, bits = (...f) => f.reduce((s, x, i) => s + (x ? 1 << i : 0), 0);
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const text = b => { let s = ''; for (let i = 0; i < b.length; i += 3) { const v = b[i] * 65536 + (b[i + 1] || 0) * 256 + (b[i + 2] || 0); s += AB[v >> 18] + AB[v >> 12 & 63] + (i + 1 < b.length ? AB[v >> 6 & 63] : '') + (i + 2 < b.length ? AB[v & 63] : ''); } return s; };
const bytes = s => { const o = []; for (let i = 0; i < s.length; i += 4) { const q = [0, 1, 2, 3].map(k => s[i + k] === undefined ? -1 : AB.indexOf(s[i + k])); if (q[1] < 0) throw 0; const v = q.reduce((a, x) => a * 64 + Math.max(0, x), 0); o.push(v >> 16); if (q[2] >= 0) o.push(v >> 8 & 255); if (q[3] >= 0) o.push(v & 255); } return o; };

/* the text for one room; '' if it is not a room */
export function pack(room) {
  const r = clean(room); if (!r) return ''; const o = new Out(), b = bounds(r.poly); o.u(TYPE.indexOf(r.type)); o.u(bits(r.guess.size, r.guess.door, r.guess.window, !r.guess.height, r.guess.photo, r.guess.verified, !!r.guess.draft, !!r.guess.illustrative)); o.t(r.name); o.c(r.h); o.t(r.style); o.t(r.floor); o.u(r.poly.length); for (const p of r.poly) { o.c(p[0] - b[0]); o.c(p[1] - b[1]); }
  o.u(r.openings.length); for (const q of r.openings) { o.u(OPENS.indexOf(q.kind) + 4 * SWING.indexOf(q.swing) + (q.hinge === 'b' ? 16 : 0) + (q.confirmed ? 32 : 0)); o.u(q.wall); o.c(q.at); o.c(q.w); o.c(q.h); o.c(q.sill); }
  o.u(r.items.length); for (const q of r.items) { const as = KINDS[q.kind].as || q.kind, t = q.r % 90 === 0 ? q.r / 90 : 4, K = KINDS[as], e = q.inch !== undefined, s = q.seats !== undefined; o.u(KIND.indexOf(as)); o.u(t + 8 * bits(q.lock, q.flip, q.slide, q.round, q.guess, s, e, q.h !== K.h[2])); if (t === 4) o.u(q.r * 1000); o.p(q.x - b[0]); o.p(q.y - b[1]); o.c(q.w); o.c(q.d); if (q.h !== K.h[2]) o.c(q.h); if (s) o.u(q.seats); if (e) o.u(q.inch); }
  o.u(r.fixed.length); for (const q of r.fixed) { o.u(FIX.indexOf(q.kind)); o.u(q.wall); o.c(q.at); o.c(q.w); o.c(q.h); }
  const X = r.items.map((q, n) => [q, n]).filter(([q]) => KINDS[q.kind].as || q.up !== undefined || q.open !== undefined); if (X.length) { o.u(X.length); for (const [q, n] of X) { o.u(n); o.u(KINDS[q.kind].n || 0); o.u(bits(q.up !== undefined, q.open !== undefined)); if (q.up !== undefined) o.u(q.up); if (q.open !== undefined) o.u(q.open); } } const n0 = o.b.length; packLook(o, r, X.length); packSure(o, r, X.length || o.b.length > n0); return '2' + text(o.b.concat(sum(o.b)));
}
/* back to a room, or null. Takes the code, "#r=code", a whole link, and the room files of the first Pithami. */
export function unpack(s) {
  try {
    if (typeof s !== 'string' || s.length > 4e6) return null; s = s.trim(); if (s[0] === '{') { const d = JSON.parse(s); return clean(Array.isArray(d.rooms) ? d.rooms[0] : d.room && typeof d.room === 'object' ? d.room : d); }
    const m = /[#&?]r=([^&\s]*)/.exec(s); if (m) s = m[1]; s = s.replace(/%2D/gi, '-').replace(/%5F/gi, '_').replace(/[^\w-].*$/, ''); if (s[0] !== '2' || s.length > 9000) return null; const b = bytes(s.slice(1)), z = b.splice(-2), k = sum(b); if (k[0] !== z[0] || k[1] !== z[1]) return null;
    const i = new In(b), r = { type: TYPE[i.u()] }, g = i.u(); r.guess = { size: g & 1, door: g & 2, window: g & 4, height: !(g & 8), photo: !!(g & 16), verified: !!(g & 32), ...(g & 64 ? { draft: true } : {}), ...(g & 128 ? { illustrative: true } : {}) }; r.name = i.t(); r.h = i.c(); r.style = i.t(); r.floor = i.t(); r.poly = Array.from({ length: i.n(24) }, () => [i.c(), i.c()]);
    r.openings = Array.from({ length: i.n(30) }, (_, n) => { const f = i.u(); return { id: 'o' + (n + 1), kind: OPENS[f & 3], swing: SWING[f >> 2 & 3], confirmed: !!(f & 32), hinge: f & 16 ? 'b' : 'a', wall: i.u(), at: i.c(), w: i.c(), h: i.c(), sill: i.c() }; });
    r.items = Array.from({ length: i.n(80) }, (_, n) => { const q = { id: 'i' + (n + 1), kind: KIND[i.u()] }, f = i.u(), t = f & 7, B = k => f >> (3 + k) & 1; q.r = t === 4 ? i.u() / 1000 : t * 90; q.x = i.p(); q.y = i.p(); q.w = i.c(); q.d = i.c(); ['lock', 'flip', 'slide', 'round', 'guess'].forEach((n, k) => { if (B(k)) q[n] = true; }); if (B(7)) q.h = i.c(); if (B(5)) q.seats = i.u(); if (B(6)) q.inch = i.u(); return q; });
    r.fixed = Array.from({ length: i.n(60) }, (_, n) => ({ id: 'f' + (n + 1), kind: FIX[i.u()], wall: i.u(), at: i.c(), w: i.c(), h: i.c() }));
    if (i.i < b.length) for (let n = i.n(80); n > 0; n--) { const q = r.items[i.u()] || {}, v = i.u(), f = i.u(), k = Object.keys(KINDS).find(k => v && KINDS[k].n === v); if (f & 1) q.up = i.u(); if (f & 2) q.open = i.u(); if (k && q.kind) { if (q.h === undefined) q.h = KINDS[q.kind].h[2]; q.kind = k; } } readLook(i, r); readSure(i, r); return clean(r);
  } catch { return null; }
}
