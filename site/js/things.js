// The real things of a photo: which they are, where they stand in the room and how large they are.
//   things(p, r, boxes) → items            p: the photo as for photo() in scan-photo.js, r: what photo() gave back, boxes: brain.look().box
//   lift(views, room, o) → items           the same for one or several pictures of one room: views [{ v, boxes }] with v as in js/view.js, room { poly, h }, all in cm
//   tint(items, views)                     puts the colours in, out of the pictures that are there: views [{ v, boxes, pix }], pix { data (rgba), w, h }, small is enough. things() does it itself with p.pix
//   An item is what js/catalog.js make() gives (kind, x, y, r, w, d, h, up) and
//     box   [u0, v0, u1, v1] its frame in the photo          sure  0…1          col  '#rrggbb', its main colour, or ''
//     seen  { w, d, h } how much of that side the photo shows, 0 = nothing (then it is what such things usually measure) … 1 = from end to end
//     err   { w, d, h, at } doubt in cm, nine of ten (at: the place on the floor); the doubt of the whole photo's size is not in it
//   items.more: what the catalogue does not know or what stands on other things: [{ what: 'picture' | 'lamp' | 'screen' | 'mirror' | …, x, y, r, w, d, h, up, box, sure, col }]
//   items.out: what is surely seen but would stand outside the walls that were handed in, by: how many cm. A hint that a wall is wrong, not for the plan
//
// Three witnesses are joined. The finder (D-FINE) says which things there are and gives each a frame; the names of the dots (ADE20K) say which dots
// inside the frame belong to it; the distances say where these dots are in the room. Then for every kind that the thing could be, a box is laid through
// them: it has to fill the frame when it is looked at from the lens, its dots have to lie on its sides, it stands on the floor, it may lean
// on a wall, and its sizes are the more doubtful the further they are from what such furniture measures. What is seen decides; what is not seen
// comes from the usual sizes. The kind with the least contradiction wins, and how sharply the box is held tells the doubt.
import { ray, viewOf } from './view.js';
import { KINDS, make } from './catalog.js';
import { walls as wallsOf, onWall, facing, inside } from './geom.js';
import { FLOOR, CEIL } from './scan-geo.js';
import { rest } from './unknown.js';

const RAD = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; };
const cut = (L, q) => L.length ? L[clamp(q * L.length | 0, 0, L.length - 1)] : NaN;

/* ---------- what things measure ----------
   width, depth, height: [middle in cm, spread in parts]; up: height of the lower edge [cm, spread in cm], without it the thing stands on the floor.
   say: what the finder calls it and how well that name fits; like: the same for the names of the dots; names: the dots that may belong to it.
   wall: how many cm away a wall still draws it. Middle values from shops' usual sizes (see catalog.js), spreads fitted on two thirds of the measured rooms (lab/things-check.mjs). */
const SEAT = [19, 23, 30, 31, 39, 57, 69, 75, 97, 110, 7], TOP = [15, 33, 64, 56], STORE = [10, 24, 35, 44, 55, 62, 99, 45, 70, 73, 67], KITCHEN = [45, 70, 73, 10, 47, 71, 118, 129, 50];
export const USUAL = {
  chair: { w: [47, 0.17], d: [48, 0.17], h: [85, 0.1], say: { 3: 1, 48: 0.12, 25: 0.12, 51: 0.06 }, names: SEAT, back: 1 },
  office: { w: [62, 0.12], d: [62, 0.12], h: [98, 0.14], say: { 3: 0.75 }, like: { 75: 1 }, names: SEAT, back: 1 },
  armchair: { w: [80, 0.15], d: [80, 0.14], h: [80, 0.13], say: { 3: 0.35, 51: 0.75, 25: 0.1 }, like: { 30: 1, 23: 0.5 }, names: SEAT, wall: 20, back: 1 },
  sofa: { w: [190, 0.3], d: [92, 0.13], h: [80, 0.13], say: { 51: 1, 25: 0.25, 3: 0.03 }, like: { 23: 1 }, names: SEAT, wall: 30, back: 1 },
  bench: { w: [130, 0.35], d: [45, 0.25], h: [46, 0.12], say: { 25: 1, 48: 0.3, 51: 0.05 }, like: { 69: 1 }, names: SEAT.concat(TOP), wall: 20 },
  stool: { w: [38, 0.2], d: [38, 0.2], h: [62, 0.25], say: { 48: 1, 3: 0.15, 25: 0.1 }, like: { 110: 1 }, names: SEAT.concat(15), disc: 1 },
  pouf: { w: [58, 0.25], d: [58, 0.25], h: [42, 0.15], say: { 48: 0.6, 51: 0.3, 25: 0.3, 168: 0.15 }, like: { 97: 1 }, names: SEAT, disc: 1 },
  desk: { w: [140, 0.28], d: [72, 0.17], h: [74, 0.05], say: { 10: 1, 99: 0.35, 169: 0.1 }, like: { 33: 1 }, names: TOP.concat(10), wall: 30 },
  dining: { w: [135, 0.3], d: [88, 0.18], h: [74, 0.05], say: { 99: 1, 10: 0.7, 168: 0.1 }, like: { 15: 1 }, names: TOP },
  round: { w: [125, 0.25], d: [125, 0.25], h: [74, 0.05], say: {}, names: TOP, disc: 1 }, // never asked for by a name: slab() finds out that a table is round
  coffee: { w: [105, 0.25], d: [60, 0.22], h: [43, 0.17], say: { 168: 1, 169: 0.3, 10: 0.3, 99: 0.2, 25: 0.15 }, like: { 64: 1 }, names: TOP },
  side: { w: [54, 0.2], d: [54, 0.2], h: [55, 0.13], say: { 169: 1, 168: 0.4, 10: 0.3, 122: 0.3, 99: 0.1, 48: 0.1 }, like: { 64: 0.3 }, names: TOP, disc: 1 },
  night: { w: [48, 0.2], d: [43, 0.16], h: [56, 0.15], say: { 122: 1, 169: 0.35, 13: 0.15, 10: 0.1 }, like: { 44: 0.3 }, names: TOP.concat(STORE), wall: 25 },
  bed: { w: [165, 0.12], d: [208, 0.05], h: [92, 0.25], say: { 76: 1 }, like: { 7: 1 }, names: [7, 57, 131, 39, 23], wall: 60 },
  single: { w: [98, 0.1], d: [205, 0.05], h: [85, 0.3], say: { 76: 0.8, 51: 0.05 }, like: { 7: 0.8 }, names: [7, 57, 131, 39, 23], wall: 60 },
  wardrobe: { w: [150, 0.4], d: [60, 0.1], h: [215, 0.12], say: { 13: 0.8, 134: 0.05 }, like: { 35: 1, 10: 0.3 }, names: STORE, wall: 60 },
  bookcase: { w: [95, 0.35], d: [34, 0.2], h: [185, 0.18], say: { 13: 0.55 }, like: { 62: 1, 24: 0.8 }, names: STORE, wall: 60 },
  shelf: { w: [80, 0.35], d: [38, 0.2], h: [100, 0.22], say: { 13: 0.6 }, like: { 62: 0.7, 24: 0.8 }, names: STORE, wall: 40 },
  dresser: { w: [92, 0.3], d: [48, 0.15], h: [88, 0.18], say: { 13: 0.8, 122: 0.2 }, like: { 44: 1, 10: 0.3 }, names: STORE, wall: 40 },
  sideboard: { w: [160, 0.3], d: [46, 0.15], h: [76, 0.13], say: { 13: 0.7 }, like: { 99: 1, 10: 0.4 }, names: STORE, wall: 40 },
  filing: { w: [45, 0.15], d: [60, 0.17], h: [80, 0.35], say: { 13: 0.5, 122: 0.2 }, like: { 44: 0.3, 10: 0.3 }, names: STORE, wall: 25 },
  counter: { w: [180, 0.45], d: [63, 0.06], h: [90, 0.03], say: { 13: 0.7, 82: 0.1 }, like: { 45: 1, 70: 1, 73: 1 }, names: KITCHEN, wall: 60, kitchen: 1 },
  wallunit: { w: [120, 0.45], d: [35, 0.12], h: [72, 0.18], up: [145, 14], say: { 13: 0.7 }, like: { 10: 0.3 }, names: STORE, wall: 80, kitchen: 1 },
  wallshelf: { w: [90, 0.4], d: [26, 0.25], h: [40, 0.6], up: [150, 25], say: { 13: 0.5 }, like: { 24: 0.7 }, names: STORE, wall: 80 },
  fridge: { w: [64, 0.12], d: [67, 0.08], h: [172, 0.18], say: { 134: 1 }, like: { 50: 1 }, names: [50, 10, 35, 107], wall: 60 },
  hob: { w: [62, 0.12], d: [63, 0.07], h: [90, 0.05], say: { 150: 1, 135: 1, 269: 0.7 }, like: { 71: 1, 118: 1 }, names: [71, 118, 129, 10, 45, 70], wall: 60 },
  dishwasher: { w: [60, 0.04], d: [61, 0.05], h: [86, 0.04], say: { 311: 1, 221: 0.1 }, like: { 129: 1 }, names: [129, 10, 107, 118, 71], wall: 60 },
  washer: { w: [60, 0.05], d: [58, 0.09], h: [85, 0.05], say: { 221: 1, 311: 0.1 }, like: { 107: 1 }, names: [107, 129, 10], wall: 60 },
  sink: { w: [80, 0.3], d: [61, 0.08], h: [90, 0.04], say: { 82: 1 }, like: { 45: 0.5, 70: 0.5 }, names: [47, 45, 70, 73, 10], wall: 60, kitchen: 1 },
  basin: { w: [62, 0.25], d: [48, 0.14], h: [85, 0.06], say: { 82: 1 }, like: { 47: 0.6 }, names: [47, 45, 70, 10, 99, 65], wall: 60 },
  wc: { w: [39, 0.12], d: [68, 0.08], h: [76, 0.12], say: { 154: 1 }, like: { 65: 1 }, names: [65, 47], wall: 60 },
  bath: { w: [165, 0.08], d: [75, 0.1], h: [57, 0.1], say: { 192: 1 }, like: { 37: 1 }, names: [37, 47], wall: 60 },
  piano: { w: [150, 0.06], d: [60, 0.15], h: [116, 0.12], say: { 143: 1 }, like: { 108: 1 }, names: [108, 10, 15, 33], wall: 40 },
  lamp: { w: [38, 0.25], d: [38, 0.25], h: [152, 0.15], say: { 7: 1 }, like: { 36: 1 }, names: [36, 82, 85, 134], disc: 1 },
  plant: { w: [48, 0.4], d: [48, 0.4], h: [95, 0.5], say: { 26: 1 }, like: { 17: 1 }, names: [17, 4, 66, 72, 125, 135], disc: 1 },
  walltv: { w: [95, 0.4], d: [9, 0.4], h: [56, 0.4], up: [90, 25], say: { 38: 1 }, like: { 89: 1, 143: 1, 141: 1, 130: 0.5 }, names: [89, 143, 141, 130, 74], wall: 25, flat: 1 },
  radiator: { w: [100, 0.35], d: [10, 0.3], h: [58, 0.25], up: [12, 6], say: { 176: 1 }, like: { 146: 1 }, names: [146], wall: 60, flat: 1 },
  aircon: { w: [85, 0.12], d: [22, 0.2], h: [30, 0.15], up: [215, 20], say: { 84: 1 }, like: {}, names: [], wall: 60, flat: 1 },
  treadmill: { w: [80, 0.12], d: [175, 0.12], h: [135, 0.12], say: { 332: 1 }, like: {}, names: [] },
  bicycle: { w: [175, 0.07], d: [58, 0.15], h: [105, 0.08], say: { 47: 1 }, like: { 127: 1 }, names: [127] },
  pram: { w: [60, 0.12], d: [98, 0.15], h: [104, 0.1], say: { 131: 1 }, like: {}, names: [] }
};
/* what is found but has no kind of its own, or stands on something: only frame, place and size are handed on */
const MORE = { 17: 'picture', 21: 'box', 45: 'bin', 111: 'fan', 223: 'printer', 42: 'speaker', 74: 'laptop', 164: 'microwave', 202: 'hood', 102: 'board', 80: 'mirror' }, ON_WALL = { picture: 1, board: 1, mirror: 1, hood: 1 };
const OF = {}; for (const k in USUAL) for (const c in USUAL[k].say) (OF[c] ??= []).push(k);
const BACK = new Uint8Array(256); for (const l of [0, 1, 2, 3, 4, 5, 6, 8, 9, 11, 12, 13, 14, 16, 18, 20, 21, 22, 25, 26, 28, 29, 34, 38, 40, 42, 46, 48, 52, 53, 54, 58, 59, 60, 61, 63, 77, 79, 91, 94, 95, 96, 101, 104, 105, 106, 109, 113, 114, 121, 122, 123, 128]) BACK[l] = 1; for (let l = 0; l < 256; l++) if (FLOOR[l] || CEIL[l]) BACK[l] = 1; // wall, floor, window, door, curtain, people, out of doors …

/* ---------- 1 frames: the same thing under several names is one ---------- */
const size = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]), both = (a, b) => size([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]), same = (a, b) => { const i = both(a, b); return i / (size(a) + size(b) - i || 1); };
const sort = c => [3, 25, 48, 51].includes(c) ? 'seat' : [10, 99, 168, 169, 122].includes(c) ? 'table' : c === 13 ? 'store' : [150, 135, 269].includes(c) ? 'hob' : String(c);
export function frames(boxes, least = 0.25) {
  const L = []; for (const b of boxes.slice().sort((a, b) => b[5] - a[5])) {
    const f = b.slice(0, 4).map(v => clamp(v, 0, 1)); if (size(f) < 0.0004) continue; const g = sort(b[4]); let m = null, best = 0; for (const c of L) { const o = same(c.box, f), thr = c.sort === g ? (g === 'seat' ? 0.76 : 0.62) : 0.8; if (o > thr && o > best) { best = o; m = c; } }
    if (!m) { m = { box: f, sort: g, say: {}, top: b[5], sum: [0, 0, 0, 0], w: 0 }; L.push(m); } for (let i = 4; i < b.length; i += 2) m.say[b[i]] = Math.max(m.say[b[i]] || 0, b[i + 1]); if (b[5] > 0.5 * m.top) { const w = b[5] ** 2; m.w += w; for (let i = 0; i < 4; i++) m.sum[i] += w * f[i]; }
  }
  for (const c of L) c.box = c.sum.map(v => v / c.w);
  const hasTable = L.some(c => c.top >= least && ((c.say[99] || 0) >= least || (c.say[10] || 0) >= least));
  return L.filter(c => { if (c.top >= least) return true; if (hasTable && (c.say[3] || 0) >= Math.min(least, 0.15)) { c.softSeat = true; return true; } return false; });
}

/* ---------- 2 the dots of the picture in the room ---------- */
function field(v) {
  const st = 2, nx = Math.floor(v.dw / st), ny = Math.floor(v.dh / st), n = nx * ny, F = { nx, ny, z: new Float32Array(n), l: new Uint8Array(n), ok: new Uint8Array(n), D: new Float32Array(3 * n) };
  for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) { const x = k * st, y = j * st, a = v.dep[y * v.dw + x], u = (x + 0.5) / v.dw, w = (y + 0.5) / v.dh, d = ray(v, u, w); F.z[i] = a; F.D[3 * i] = d[0]; F.D[3 * i + 1] = d[1]; F.D[3 * i + 2] = d[2]; F.l[i] = v.lab[Math.min(v.H - 1, w * v.H | 0) * v.W + Math.min(v.W - 1, u * v.W | 0)];
    if (x > 0 && y > 0 && x < v.dw - 1 && y < v.dh - 1) { const o = y * v.dw + x, e = Math.max(Math.abs(v.dep[o + 1] - v.dep[o - 1]), Math.abs(v.dep[o + v.dw] - v.dep[o - v.dw])) / 2; F.ok[i] = a > 20 && a < 1000 && e < 0.045 * a ? 1 : 0; } } // not the smeared rim of a thing
  return F;
}
const CLASH = { seat: new Uint8Array(256), table: new Uint8Array(256) };
for (const l of TOP) CLASH.seat[l] = 1;
for (const l of SEAT) CLASH.table[l] = 1;
/** the dots inside a frame that belong to the thing: right name (or at least something that stands in the room), and one piece on the floor plan */
function dots(c, F, v, room, W, names) {
  const b = c.box, clash = CLASH[c.sort] || null, x0 = clamp(Math.floor(b[0] * F.nx), 0, F.nx - 1), x1 = clamp(Math.ceil(b[2] * F.nx), 1, F.nx), y0 = clamp(Math.floor(b[1] * F.ny), 0, F.ny - 1), y1 = clamp(Math.ceil(b[3] * F.ny), 1, F.ny), all = (x1 - x0) * (y1 - y0), st = Math.max(1, Math.round(Math.sqrt(all / 2600))), L = []; let strong = 0, n = 0;
  for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) { const i = y * F.nx + x, l = F.l[i], good = names[l], occl = !good && clash && clash[l]; if (!occl) n++; if (good) strong++; if (!F.ok[i]) continue; const z = F.z[i], X = v.p[0] + F.D[3 * i] * z, Y = v.p[1] + F.D[3 * i + 1] * z, Z = v.p[2] + F.D[3 * i + 2] * z; if (Z < 2 && !good || Z > room.h + 10) continue; let w = good ? 1 : (BACK[l] || occl) ? 0 : 0.3;
    if (!good && !occl && BACK[l] && !FLOOR[l] && !CEIL[l]) { let off = 1e9; for (const q of W) { const s = (X - q.a[0]) * q.t[0] + (Y - q.a[1]) * q.t[1]; if (s > -20 && s < q.len + 20) off = Math.min(off, (X - q.a[0]) * q.n[0] + (Y - q.a[1]) * q.n[1]); } if (off > 12 + 0.03 * z && Z > 6) w = 0.08; } if (!w) continue;
    const cx = ((x + 0.5) / F.nx - (b[0] + b[2]) / 2) / (b[2] - b[0]), cy = ((y + 0.5) / F.ny - (b[1] + b[3]) / 2) / (b[3] - b[1]); L.push({ u: (x + 0.5) / F.nx, v: (y + 0.5) / F.ny, z, x: X, y: Y, h: Z, w, c: Math.exp(-5 * (cx * cx + cy * cy)), l }); }
  /* thin or partially occluded furniture (e.g. far-side dining chair backs) loses pixels on the coarse depth grid: retry at full depth resolution for labeled pixels */
  if (L.length < 10 && v.dep) {
    const fx0 = clamp(Math.floor(b[0] * v.dw), 1, v.dw - 2), fx1 = clamp(Math.ceil(b[2] * v.dw), 2, v.dw - 1), fy0 = clamp(Math.floor(b[1] * v.dh), 1, v.dh - 2), fy1 = clamp(Math.ceil(b[3] * v.dh), 2, v.dh - 1);
    const fst = Math.max(1, Math.round(Math.sqrt((fx1 - fx0) * (fy1 - fy0) / 1200))), L2 = []; let s2 = 0, n2 = 0;
    for (let y = fy0; y < fy1; y += fst) for (let x = fx0; x < fx1; x += fst) {
      const u = (x + 0.5) / v.dw, vv = (y + 0.5) / v.dh, l = v.lab[Math.min(v.H - 1, vv * v.H | 0) * v.W + Math.min(v.W - 1, u * v.W | 0)], good = names[l], occl = !good && clash && clash[l];
      if (!occl) n2++; if (good) s2++; if (!good) continue;
      const o = y * v.dw + x, a = v.dep[o]; if (!(a > 20 && a < 1000)) continue;
      const e = Math.max(Math.abs(v.dep[o + 1] - v.dep[o - 1]), Math.abs(v.dep[o + v.dw] - v.dep[o - v.dw])) / 2; if (e >= 0.13 * a) continue;
      const d = ray(v, u, vv), X = v.p[0] + d[0] * a, Y = v.p[1] + d[1] * a, Z = v.p[2] + d[2] * a; if (Z > room.h + 10) continue;
      const cx = (u - (b[0] + b[2]) / 2) / (b[2] - b[0]), cy = (vv - (b[1] + b[3]) / 2) / (b[3] - b[1]);
      L2.push({ u, v: vv, z: a, x: X, y: Y, h: Z, w: 1, c: Math.exp(-5 * (cx * cx + cy * cy)), l });
    }
    if (L2.length > L.length) { L.length = 0; L.push(...L2); strong = Math.max(strong, s2); n = Math.max(n, n2); }
  }
  c.share = strong / Math.max(1, n); if (c.share > 0.12) for (let i = L.length; i--;) if (L[i].w < 0.2) L.splice(i, 1);
  return L.length < (strong >= 3 ? 4 : 8) ? null : pieceAll(L, 14);
}
/** distinct spatial clusters on the floor plan (up to 3, strongest first): separates an occluded furniture piece behind another piece of the same class (e.g. far-side dining chairs behind near chairs) */
function pieceAll(L, B) {
  const M = new Map(), key = (a, b) => a * 10007 + b; L.forEach(p => { const a = Math.floor(p.x / B), b = Math.floor(p.y / B), k = key(a, b); (M.get(k) || M.set(k, { a, b, L: [], id: -1 }).get(k)).L.push(p); });
  const C = []; for (const q of M.values()) { if (q.id >= 0) continue; const id = C.length, S = [q], c = { L: [], w: 0, n: 0 }; q.id = id; while (S.length) { const e = S.pop(); c.L.push(...e.L); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const f = M.get(key(e.a + i, e.b + j)); if (f && f.id < 0) { f.id = id; S.push(f); } } } for (const p of c.L) { const sw = p.w >= 0.9 ? 2.2 : p.w; c.w += sw * p.c; c.n += sw; } C.push(c); }
  C.sort((a, b) => b.w - a.w);
  const used = new Uint8Array(C.length), totalN = C.reduce((s, c) => s + c.n, 0) || 1, groups = [];
  for (let a = 0; a < C.length && groups.length < 3; a++) {
    if (used[a]) continue;
    const m = C[a];
    if (groups.length > 0 && (m.L.length < 4 || m.n < 0.06 * totalN)) continue;
    used[a] = 1;
    let out = m.L;
    for (let b = a + 1; b < C.length; b++) {
      if (used[b]) continue;
      const c = C[b];
      if (c.n < 0.12 * m.n) continue;
      let near = 1e9;
      for (let i = 0; i < c.L.length; i += 3) for (let j = 0; j < m.L.length; j += 7) near = Math.min(near, Math.hypot(c.L[i].x - m.L[j].x, c.L[i].y - m.L[j].y));
      if (near < 34) { used[b] = 1; out = out.concat(c.L); }
    }
    if (out.length >= 4) groups.push(out);
  }
  return groups.length ? groups : null;
}
/** which sides of the frame are the thing's own end: 1 = yes, 0 = the picture ends there, or something nearer hides the rest */
function ends(c, P, F) {
  const b = c.box, z = med(P.map(p => p.z)), out = [1, 1, 1, 1], at = (u, w) => { const x = Math.floor(u * F.nx), y = Math.floor(w * F.ny); return x < 0 || y < 0 || x >= F.nx || y >= F.ny ? -1 : y * F.nx + x; }; c.cut = [b[0] < 0.012, b[1] < 0.012, b[2] > 0.988, b[3] > 0.988];
  for (let k = 0; k < 4; k++) { if (c.cut[k]) { out[k] = 0; continue; } let hid = 0, n = 0; for (let i = 1; i < 12; i++) { const t = i / 12, e = 0.02, u = k === 0 ? b[0] - e : k === 2 ? b[2] + e : b[0] + (b[2] - b[0]) * t, w = k === 1 ? b[1] - e : k === 3 ? b[3] + e : b[1] + (b[3] - b[1]) * t, u1 = k === 0 ? b[0] + e : k === 2 ? b[2] - e : u, w1 = k === 1 ? b[1] + e : k === 3 ? b[3] - e : w, a = at(u, w), d = at(u1, w1); if (a < 0 || d < 0) continue; n++; if ((F.z[a] < 0.9 * z && !FLOOR[F.l[a]]) || (k === 3 && F.z[d] < 0.88 * z && !FLOOR[F.l[d]])) hid++; } if (n && hid > 0.45 * n) out[k] = 0; } return out;
}

/* ---------- 3 a box through them ---------- */
const soft = (x, c) => x / Math.sqrt(1 + x * x / c);
/** the best box of one kind with its width along the angle r (degrees; 0 = along x), from one or several looks at the thing.
    unknown: [x, y, ln width, ln depth, ln height, (lower edge), then for each look ln s: its dots are s times as far as the net says] */
function fit(obs, K, r, W) {
  const a = r * RAD, ca = Math.cos(a), sa = Math.sin(a), hung = !!K.up, n0 = hung ? 6 : 5, n = n0 + obs.length, O = obs[0].v.p, disc = K.disc, wn = Math.sqrt(1 / obs.length ** 0.5), turn = (x, y) => [x * ca + y * sa, y * ca - x * sa]; // local axes: the first lens at 0, 0
  const E = obs.map(c => { const v = c.v, [ox, oy] = turn(v.p[0] - O[0], v.p[1] - O[1]); return { c, v, ox, oy, hz: v.p[2], box: c.box, sw: 0.009 + 0.035 * (c.box[2] - c.box[0]), sh: 0.009 + 0.035 * (c.box[3] - c.box[1]), D: c.P.map(p => [...turn(p.x - v.p[0], p.y - v.p[1]), p.h - v.p[2], wn * Math.sqrt(p.w * 14 / c.sum), p.z]) }; }); for (const e of E) { const q = i => { const L = e.D.map(d => d[i]).sort((x, y) => x - y); return [cut(L, 0.03), cut(L, 0.97)]; }; e.q = [...q(0), ...q(1)]; e.z = med(e.D.map(d => d[4])); }
  const A = [], B = [], Z = []; for (const e of E) for (const d of e.D) { A.push(d[0] + e.ox); B.push(d[1] + e.oy); Z.push(d[2] + e.hz); } for (const L of [A, B, Z]) L.sort((x, y) => x - y);
  const a0 = cut(A, 0.03), a1 = cut(A, 0.97), b0 = cut(B, 0.03), b1 = cut(B, 0.97), w0 = Math.max(a1 - a0, K.w[0] * (1 - 1.3 * K.w[1])), d0 = Math.max(b1 - b0, K.d[0] * (1 - K.d[1])), mid = (lo, hi, s) => obs.length > 1 || hi - lo >= 0.8 * s ? (lo + hi) / 2 : lo > 0 ? lo + s / 2 : hi < 0 ? hi - s / 2 : (lo + hi) / 2, up0 = hung ? clamp(cut(Z, 0.04), 0, 260) : 0;
  let t = [mid(a0, a1, w0), mid(b0, b1, d0), Math.log(w0), Math.log(d0), Math.log(clamp(cut(Z, 0.97) - up0, K.h[0] * (1 - 1.5 * K.h[1]), K.h[0] * (1 + 1.5 * K.h[1])))]; if (hung) t.push(up0); for (const e of E) { void e; t.push(0); }
  const low = [Math.log(K.w[0]), Math.log(K.d[0]), Math.log(K.h[0])], solid = W.map(w => ({ o: (O[0] - w.a[0]) * w.n[0] + (O[1] - w.a[1]) * w.n[1], nx: w.n[0] * ca + w.n[1] * sa, ny: w.n[1] * ca - w.n[0] * sa, s: (O[0] - w.a[0]) * w.t[0] + (O[1] - w.a[1]) * w.t[1], tx: w.t[0] * ca + w.t[1] * sa, ty: w.t[1] * ca - w.t[0] * sa, len: w.len })), near = K.wall ? solid.filter(q => Math.abs(q.ny) > 0.985) : [];
  const res = t => {
    const o = [], w = Math.exp(t[2]) / 2, d = Math.exp(t[3]) / 2, h = Math.exp(t[4]), lo = hung ? t[5] : 0;
    for (let j = 0; j < E.length; j++) { const e = E[j], R = e.v.R, z0 = lo - e.hz, z1 = z0 + h, s = Math.exp(t[n0 + j]), X0 = t[0] - e.ox, Y0 = t[1] - e.oy, box = e.box; let u0 = 9, v0 = 9, u1 = -9, v1 = -9;
      for (let i = 0, m = disc ? 8 : 4; i < m; i++) { const q = (i + 0.5) / m * 2 * Math.PI, X = X0 + (disc ? Math.cos(q) * w * 1.04 : i === 1 || i === 2 ? -w : w), Y = Y0 + (disc ? Math.sin(q) * d * 1.04 : i > 1 ? -d : d), x = X * ca - Y * sa, y = X * sa + Y * ca; for (let g = 0; g < 2; g++) { const z = g ? z1 : z0, k = Math.max(12, R[2] * x + R[5] * y + R[8] * z), a = 0.5 + (R[0] * x + R[3] * y + R[6] * z) / k * e.v.fx, b = 0.5 - (R[1] * x + R[4] * y + R[7] * z) / k * e.v.fy; if (a < u0) u0 = a; if (a > u1) u1 = a; if (b < v0) v0 = b; if (b > v1) v1 = b; } }
      const N = e.c.ends, C = e.c.cut, g = [(u0 - box[0]) / e.sw, (v0 - box[1]) / e.sh, (box[2] - u1) / e.sw, (box[3] - v1) / e.sh]; for (let k = 0; k < 4; k++) o.push(N[k] || g[k] > 0 ? soft(g[k], 14) : C[k] ? 0 : 0.06 * g[k]); // an end that is not the thing's own only says: at least this far
      const ina = Math.abs(X0) < w, inb = Math.abs(Y0) < d, ga = X0 < 0 ? 1 : -1, gb = Y0 < 0 ? 1 : -1; // the sides that can be seen from this lens
      for (const p of e.D) { const a = p[0] * s - X0, b = p[1] * s - Y0, z = p[2] * s, oa = Math.abs(a) - w, ob = Math.abs(b) - d, oz = Math.max(z - z1, z0 - z); let q; if (oa > 0 || ob > 0 || oz > 0) q = Math.hypot(Math.max(0, oa), Math.max(0, ob), Math.max(0, oz)) / (3.5 + 0.012 * p[4]); else { let m = 1e9; if (!ina) m = w - ga * a; if (!inb) m = Math.min(m, d - gb * b); if (z1 < 0) m = Math.min(m, z1 - z); if (m > 1e8) m = Math.min(w - Math.abs(a), d - Math.abs(b)); q = m / (K.flat ? 6 : 16); } o.push(soft(q, 5) * p[3]); }
      // seen from above, its dots reach to all four sides: a side that lies in the picture, uncovered, but beyond the last dot is too far out
      for (let k = 0; k < 4; k++) { if (z1 > -8) { o.push(0); continue; } const X = X0 + (k === 0 ? -w : k === 1 ? w : 0), Y = Y0 + (k === 2 ? -d : k === 3 ? d : 0), x = X * ca - Y * sa, y = X * sa + Y * ca, m = R[2] * x + R[5] * y + R[8] * z1, a = 0.5 + (R[0] * x + R[3] * y + R[6] * z1) / m * e.v.fx, b = 0.5 - (R[1] * x + R[4] * y + R[7] * z1) / m * e.v.fy; if (m < 20 || a < 0.015 || a > 0.985 || b < 0.015 || b > 0.985 || e.v.dep[(b * e.v.dh | 0) * e.v.dw + (a * e.v.dw | 0)] < 0.86 * m) { o.push(0); continue; } const g = (k === 0 ? e.q[0] * s - X : k === 1 ? X - e.q[1] * s : k === 2 ? e.q[2] * s - Y : Y - e.q[3] * s) - 2; o.push(g > 0 ? soft(g / (5 + 0.02 * e.z), 8) * (K.back ? 0.5 : 1) * wn : 0); }
      o.push(t[n0 + j] / 0.05); }
    o.push((t[2] - low[0]) / K.w[1], (t[3] - low[1]) / K.d[1], (t[4] - low[2]) / K.h[1]); if (hung) o.push((t[5] - K.up[0]) / K.up[1]);
    if (K.wall) { let g = 1e9; for (const q of near) { const e = q.o + t[0] * q.nx + t[1] * q.ny - d; if (e > -60) g = Math.min(g, Math.abs(e - 1)); } o.push(g > 1e8 ? 1.4 : 1.4 * soft(g / 6, 1)); } // a wall behind it draws it …
    for (const q of solid) { const e = q.o + t[0] * q.nx + t[1] * q.ny - Math.abs(q.nx) * w - Math.abs(q.ny) * d, l = q.s + t[0] * q.tx + t[1] * q.ty; o.push(e < 0 && e > -160 && l > 0 && l < q.len ? soft(e / 6, 16) : 0); } // … and no thing stands in a wall; but a wall may be a little wrong too
    return o;
  };
  const sum = o => { let s = 0; for (const e of o) s += e * e; return s; }, step = t.map((_, i) => i < 2 || hung && i === 5 ? 1 : i >= n0 ? 0.01 : 0.02); let r0 = res(t), f0 = sum(r0), lam = 0.02, H = null;
  for (let it = 0; it < 14; it++) {
    const J = []; for (let k = 0; k < n; k++) { const q = t.slice(); q[k] += step[k]; const r1 = res(q); for (let i = 0; i < r1.length; i++) r1[i] = (r1[i] - r0[i]) / step[k]; J.push(r1); } H = []; const g = []; for (let i = 0; i < n; i++) { H.push([]); for (let j = 0; j < n; j++) { let s = 0; for (let k = 0; k < r0.length; k++) s += J[i][k] * J[j][k]; H[i][j] = s; } let s = 0; for (let k = 0; k < r0.length; k++) s -= J[i][k] * r0[k]; g.push(s); }
    let won = false; for (let tr = 0; tr < 5; tr++) { const x = solve(H.map((q, i) => q.map((e, j) => i === j ? e * (1 + lam) + 1e-9 : e)), g); if (!x) { lam *= 8; continue; } const q = t.map((e, i) => e + (i < 2 || hung && i === 5 ? clamp(x[i], -60, 60) : clamp(x[i], -0.35, 0.35))), r1 = res(q), f1 = sum(r1); if (f1 < f0) { const gain = f0 - f1; t = q; r0 = r1; f0 = f1; lam = Math.max(1e-4, lam * 0.3); won = gain > 1e-3 * f0; break; } lam *= 6; } if (!won) break;
  }
  const I = invert(H, n), sd = i => I ? Math.sqrt(Math.max(0, I[i][i])) : 1, w = Math.exp(t[2]), d = Math.exp(t[3]), h = Math.exp(t[4]);
  return { cost: f0 / obs.length ** 0.7, r, x: O[0] + t[0] * ca - t[1] * sa, y: O[1] + t[0] * sa + t[1] * ca, w, d, h, up: hung ? t[5] : 0, sd: { w: sd(2) * w, d: sd(3) * d, h: sd(4) * h, at: Math.hypot(sd(0), sd(1)) }, ext: { w: a1 - a0, d: b1 - b0 } };
}
function solve(M, g) { const n = g.length, A = M.map((r, i) => [...r, g[i]]); for (let i = 0; i < n; i++) { let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[p][i])) p = j; if (Math.abs(A[p][i]) < 1e-14) return null; [A[i], A[p]] = [A[p], A[i]]; for (let j = i + 1; j < n; j++) { const f = A[j][i] / A[i][i]; if (f) for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k]; } } const x = new Array(n); for (let i = n; i--;) { let s = A[i][n]; for (let k = i + 1; k < n; k++) s -= A[i][k] * x[k]; x[i] = s / A[i][i]; } return x; }
function invert(H, n) { if (!H) return null; const O = []; for (let k = 0; k < n; k++) { const e = new Array(n).fill(0); e[k] = 1; const x = solve(H.map((q, i) => q.map((v, j) => i === j ? v + 1e-9 : v)), e); if (!x) return null; O.push(x); } return O; }

/* ---------- 4 which kind ---------- */
/** how well the names say that it is this kind: s how sure the finder is of anything like it, all 0…1 against the other kinds */
function word(obs, K) {
  let no = 1, all = 0; for (const c of obs) { let s = 0, t = 0, n = 1, l = 0; for (const k in c.say) { t = Math.max(t, c.say[k]); const q = c.say[k] * (K.say[k] || 0); s = Math.max(s, q); if (K.say[k]) n *= 1 - c.say[k] * Math.min(1, 2.5 * K.say[k]); } for (const k in K.like || {}) l += (c.names[k] || 0) * K.like[k]; all += (0.8 * s / t + 0.45 * Math.min(1, l)) / obs.length; no = Math.min(no, n); }
  return { s: 1 - no, all };
}
function turns(obs, K, base) { const A = [base, base + 90], sq = Math.abs(Math.log(K.w[0] / K.d[0])) < 0.15; if (sq) A.length = 1; if (sq && !K.disc) A.push(base + 45); const s = obs.map(c => c.askew).find(a => a !== null); if (s !== undefined && !K.flat) for (const a of sq ? [s] : [s, s + 90]) A.push(a); return A; }
/** the way the dots lie when that is clearly not along the walls: the turn of the smallest rectangle around them, 0…90, or null */
function askew(P, base) { const at = a => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD), U = P.map(p => p.x * c + p.y * s).sort((x, y) => x - y), V = P.map(p => p.y * c - p.x * s).sort((x, y) => x - y); return (cut(U, 0.97) - cut(U, 0.03) + 6) * (cut(V, 0.97) - cut(V, 0.03) + 6); }; const z = at(base); let m = z, b = null; for (let g = 10; g <= 80; g += 5) { const q = at(base + g); if (q < m) { m = q; b = base + g; } } return b !== null && m < 0.8 * z ? b : null; }
/** how well the best of the finder's names for this frame fits the kind, against its surest name: 0…1 */
const fits = (c, K) => { let s = 0, t = 0; for (const n in c.say) { t = Math.max(t, c.say[n]); s = Math.max(s, c.say[n] * (K.say[n] || 0)); } return s / t; };
/** the kind and the box with the least contradiction */
function judge(obs, W, base, only, turn) {
  const kinds = new Set(); for (const c of obs) for (const k in c.say) for (const q of OF[k] || []) kinds.add(q); let best = null;
  for (const k of kinds) { if (only && k !== only) continue; const K = USUAL[k], w = word(obs, K); if (!obs.some(c => fits(c, K) > 0.12)) continue; for (const r of turn === undefined ? turns(obs, K, base) : [turn]) { const f = fit(obs, K, r, W), off = Math.abs((r - base) % 90) > 1; f.kind = k; f.word = w; f.v = f.cost - 2.2 * Math.log(w.all + 0.02) + Math.log(K.w[1] * K.d[1] * K.h[1] / 0.004) + (off ? (K.wall >= 40 ? 9 : 2.5) : 0) + (K.up ? 1 : 0) + (k === 'bookcase' && !obs.some(c => (c.names[62] || 0) + (c.names[24] || 0) > 0.1) ? 3 : 0) + (k === 'office' && !obs.some(c => c.names[75] > 0.08) ? 2.5 : 0); if (!best || f.v < best.v) best = f; } }
  if (!best) return null; const share = Math.max(...obs.map(c => c.share)), area = Math.max(...obs.map(c => size(c.box))); best.sure = clamp(best.word.s * (0.5 + 0.5 * Math.exp(-Math.max(0, best.cost - 6) / 25)) * (0.6 + 0.4 * Math.min(1, share * 3)) * (SHY[best.kind] || 1), 0, 1); best.rank = best.sure * (0.7 + 0.3 * Math.min(1, area * 12)); return best;
}

/* ---------- 5 one or several pictures of the room ---------- */
const LEAST = 0.28, SHY = { stool: 0.75, pouf: 0.75, lamp: 0.8, mirror: 0.6 }; // SHY: names the finder gives too easily
export function lift(views, room, o = {}) {
  const W = wallsOf(room.poly), base = (() => { let b = 0, r = 0; for (const w of W) if (w.len > b) { b = w.len; r = Math.atan2(w.t[1], w.t[0]) / RAD; } return ((r % 90) + 90) % 90; })(), all = [], small = [], out = [];
  views.forEach(({ v, boxes }, vi) => {
    const F = field(v), own = []; for (const c of frames(boxes, o.least).sort((a, b) => b.top - a.top)) {
      c.v = v; c.vi = vi; c.F = F; const top = +Object.keys(c.say).reduce((a, b) => c.say[b] > c.say[a] ? b : a); if (MORE[top]) { const s = loose(c, MORE[top], F, v, room, W); if (s) small.push(s); continue; } if (top === 61 || top === 29) continue; // rugs come from the names of the floor, cushions belong to their sofa
      const names = new Uint8Array(256); let any = 0; for (const k in USUAL) if (fits(c, USUAL[k]) > 0.15) { any++; for (const l of USUAL[k].names) names[l] = 1; } if (!any) continue;
      const groups = dots(c, F, v, room, W, names); if (!groups) continue;
      let best = null;
      for (const P of groups) {
        const ck = groups.length === 1 ? c : { ...c };
        ck.names = {}; let s = 0; for (const p of P) { s += p.w; ck.names[p.l] = (ck.names[p.l] || 0) + p.w; } for (const k in ck.names) ck.names[k] /= s;
        const st = Math.max(1, Math.ceil(P.length / 90)); ck.P = P.filter((_, i) => i % st === 0); ck.sum = ck.P.reduce((s, p) => s + p.w, 0); ck.ends = ends(ck, P, F); ck.askew = askew(ck.P, base);
        const f = judge([ck], W, base); if (!f) continue;
        const g = sort2(f.kind), dup = g !== 'seat' && own.some(q => sort2(q.kind) === g && Math.min(f.up + f.h, q.up + q.h) - Math.max(f.up, q.up) > 0.3 * Math.min(f.h, q.h) && over(f, q) > 0.45);
        const sc = f.v + (dup ? 22 : 0);
        if (!best || sc < best.sc) best = { f, ck, sc };
      }
      if (best) own.push(slab({ ...best.f, obs: [best.ck], box: best.ck.box }, F, base)); }
    const M = small.filter(s => s.vi === vi && s.what === 'mirror' && s.sure > 0.4); all.push(settle(seats(own, v, room, W, base).filter(f => !M.some(m => both(m.box, f.box) > 0.92 * size(f.box) && size(f.box) < 0.6 * size(m.box))), room, 0.6 * (o.sure ?? LEAST), out)); });
  const L = settle(views.length > 1 ? join(all, W, base, views) : all[0], room, o.sure ?? LEAST), beds = L.filter(f => sort2(f.kind) === 'bed' && f.obs.some(c => (c.say[76] || 0) > 1.6 * (c.say[51] || 0))); if (beds.length > 1) { // two beds in one room stand the same way, and are single beds if what is seen of them allows it
    let best = null; for (const r of [base, base + 90]) { const Q = beds.map(f => { const one = judge(f.obs, W, base, 'single', r), two = f.kind === 'bed' ? judge(f.obs, W, base, 'bed', r) : null; return !one || two && one.cost > two.cost + 9 ? two : one; }), sum = Q.reduce((s, q) => s + (q ? q.cost : 99), 0); if (!best || sum < best.sum) best = { Q, sum }; }
    beds.forEach((f, i) => { if (best.Q[i] && best.Q[i].cost < f.cost + 20) Object.assign(f, best.Q[i], { sure: f.sure, rank: f.rank }); }); }
  turned(L, W, base); let items = gather(L, small, room, W); if (cooks(views, items)) items = kitchen(items, W); items.out = out; try { items = rest(views, items, room, W, base); } catch (e) { console.warn('rest', e); } return items;
}
/** the frame that a thing at this place would have in the picture, or null */
function project(v, f) {
  const R = v.R; let a = 9, b = 9, c = -9, d = -9; for (const [x, y] of corner(f)) for (const z of [f.up || 0, (f.up || 0) + f.h]) { const p = x - v.p[0], q = y - v.p[1], e = z - v.p[2], k = R[2] * p + R[5] * q + R[8] * e; if (k < 5) return null; const u = 0.5 + (R[0] * p + R[3] * q + R[6] * e) / k * v.fx, w = 0.5 - (R[1] * p + R[4] * q + R[7] * e) / k * v.fy; a = Math.min(a, u); c = Math.max(c, u); b = Math.min(b, w); d = Math.max(d, w); }
  const f4 = [a, b, c, d].map(q => clamp(q, 0, 1)); return size(f4) > 1e-4 ? f4 : null;
}
/** The finder gives several frames to one chair and, in a row of chairs, frames around parts of two. Which chairs are there is asked the other way round: each fitted chair is
    looked at from the lens again, and the frames that it explains are its witnesses. The chair that explains most of what is still open is taken, until too little is left. */
const EXPLAIN = { from: 0.35, full: 0.75, least: 0.36, apart: 34, more: 0.3, trust: 0.8, same: 0.55, slide: 60, lone: 8, feet: 1 };
function seats(own, v, room, W, base) {
  const T = own.filter(f => sort2(f.kind) === 'table' && f.h > 60 && f.sure >= 0.3 && f.w * f.d > 2500).sort((a, b) => b.sure - a.sure), rest = [], C = [];
  const reach = f => T.some(t => gapTo(t, f.x, f.y) < 110);
  for (const f of own) {
    const c = f.obs[0], top = +Object.keys(c.say).reduce((a, b) => c.say[b] > c.say[a] ? b : a); if (top !== 3 || !reach(f) && f.kind !== 'chair') { rest.push(f); continue; }
    let q = f; if (f.kind !== 'chair') { const g = judge([c], W, base, 'chair'); if (!g || f.kind === 'sofa' && f.v + 6 < g.v && f.sure > 0.1) { /* a sofa at the table stays one */ rest.push(f); continue; } q = { ...g, obs: [c], box: c.box }; } if (outBy(room.poly, q.x, q.y) > 45) { if (!c.softSeat) rest.push(f); continue; } const put = (f0, more) => { const f = snug(f0, T, v), t = T.filter(t => gapTo(t, f.x, f.y) < 150).map(t => atTable(t, f)).sort((a, b) => b - a)[0]; C.push({ f, id: C.id, p: c.top, box: c.box, see: project(v, f0) || c.box, k: Math.exp(-Math.max(0, f.cost + more - 12) / 60) * ((t ?? 0.8) * (1 - EXPLAIN.trust * clamp((c.top - 0.35) / 0.35, 0, 1)) + EXPLAIN.trust * clamp((c.top - 0.35) / 0.35, 0, 1)) }); }; C.id = (C.id || 0) + 1; put({ ...q, obs: [c] }, 0);
    if (T.length) { /* the distances of thin things are often those of what stands behind them: the same frame once more, held by its rim and the usual size alone */ const g = judge([{ ...c, sum: c.sum * 30 }], W, base, 'chair'); if (g && outBy(room.poly, g.x, g.y) <= 45 && Math.hypot(g.x - q.x, g.y - q.y) > 12) put({ ...g, obs: [c], box: c.box, sure: q.sure, rank: q.rank }, 5); }
  }
  if (!C.length) return own; const g = i => clamp((i - EXPLAIN.from) / (EXPLAIN.full - EXPLAIN.from), 0, 1), n = C.length, G = C.map((a, i) => C.map((b, j) => a.id === b.id ? 1 : Math.max(g(same(a.see, b.box)), g(same(a.box, b.box) - 0.05)))), open = C.map(() => 1), gone = new Set(), out = [];
  for (;;) {
    let best = -1, m = 0; for (let i = 0; i < n; i++) { if (gone.has(i)) continue; let s = 0; for (let j = 0; j < n; j++) if (!j || C[j].id !== C[j - 1].id) s += (C[j].id === C[i].id ? 1 : EXPLAIN.more) * C[j].p * Math.min(open[j], G[i][j]); s *= C[i].k; if (s > m) { m = s; best = i; } }
    if (best < 0) break; if (m < EXPLAIN.least) { /* a weak frame that no other chair explains, that a chair fits exactly and that stands at the table: the back of a chair on the far side */ best = -1; for (let i = 0; i < n; i++) if (!gone.has(i) && C[i].p >= 0.18 && C[i].f.cost < EXPLAIN.lone && C[i].k > 0.9 && open[i] > 0.9 && reach(C[i].f) && !out.some(q => same(q.box, C[i].box) > 0.2 || both(q.box, C[i].box) > 0.5 * size(C[i].box)) && (best < 0 || C[i].p > C[best].p)) best = i; if (best < 0) break; m = C[best].p; } const b = C[best]; gone.add(best); for (let j = 0; j < n; j++) { open[j] = Math.min(open[j], 1 - G[best][j]); if (C[j].id === b.id || twin(C[j].box, b.box) && (C[j].p < 0.5 || same(C[j].box, b.box) > 0.5) || Math.hypot(C[j].f.x - b.f.x, C[j].f.y - b.f.y) < EXPLAIN.apart && (C[j].p < 0.5 || same(C[j].box, b.box) > EXPLAIN.same)) gone.add(j); }
    out.push(Object.assign(b.f, { set: 1, sure: clamp(Math.max(b.f.sure, 0.5 * Math.min(1.6, m)), 0.3, 0.95), rank: Math.max(b.f.rank, 0.3) }));
  }
  // chairs of one set measure the same: what one photo shows badly of the one, it shows of another
  const set = out.filter(f => reach(f)); if (set.length > 2) for (const k of ['w', 'd', 'h']) { const m = med(set.map(f => f[k])); for (const f of set) if (Math.abs(f[k] / m - 1) < 0.35) f[k] = m; }
  // and a stool or a bench that is made of parts of these chairs is none
  const part = f => { const b = f.obs[0].box; let n = 0; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = b[0] + (b[2] - b[0]) * (i + 0.5) / 8, y = b[1] + (b[3] - b[1]) * (j + 0.5) / 8; if (out.some(q => q.box[0] < x && q.box[2] > x && q.box[1] < y && q.box[3] > y)) n++; } return n / 64; };
  return [...rest.filter(f => !(out.length > 1 && ['stool', 'pouf', 'bench', 'office', 'chair'].includes(f.kind) && f.obs[0].top < 0.6 && part(f) > 0.6)), ...out];
}
/** how well a chair stands at a table, 0…1: before it or half under it, not in the middle of it and not far behind */
const atTable = (t, f) => { const a = t.r * RAD, c = Math.cos(a), s = Math.sin(a), p = f.x - t.x, q = f.y - t.y, u = Math.abs(p * c + q * s) - t.w / 2, w = Math.abs(q * c - p * s) - t.d / 2, out = Math.hypot(Math.max(0, u), Math.max(0, w)), inn = Math.max(0, Math.min(-u, -w)); return Math.exp(-Math.max(0, out - 42) / 40 - Math.max(0, inn - 14) / 20); };
/** Sideways a photo is exact, along the line of sight it is not: a chair that seems to stand in the table or some way behind it is moved on that line, to the edge of the table */
function snug(f, T, v) {
  let best = null; for (const t of T) { const g = gapTo(t, f.x, f.y); if (g < 110 && (!best || g < best.g)) best = { t, g }; } if (!best) return f; const { t, g } = best, deep = q => { const a = t.r * RAD, C = Math.cos(a), S = Math.sin(a), p = q[0] - t.x, e = q[1] - t.y; return Math.min(t.w / 2 - Math.abs(p * C + e * S), t.d / 2 - Math.abs(e * C - p * S)); };
  if (g > 0 && g <= 34 || !g && deep([f.x, f.y]) <= 6) return f; const dx = f.x - v.p[0], dy = f.y - v.p[1], z = Math.hypot(dx, dy) || 1; let m = null, want = 0;
  /* where its feet are seen, the floor says how far away it is */ const c = f.obs && f.obs[0], D = c && c.ends[3] ? ray(v, (c.box[0] + c.box[2]) / 2, c.box[3]) : null; if (D && D[2] < -0.12) want = clamp(-v.p[2] / D[2] * Math.hypot(D[0], D[1]) + f.d * 0.4 - z, -EXPLAIN.slide, EXPLAIN.slide) * EXPLAIN.feet;
  for (let s = -EXPLAIN.slide; s <= EXPLAIN.slide; s += 3) { const q = [f.x + dx / z * s, f.y + dy / z * s], o = gapTo(t, ...q), i = o ? 0 : deep(q), bad = Math.max(0, o - 22) + Math.max(0, i) * 1.5 + (o < 8 ? (8 - o) * 0.5 : 0) + 0.25 * Math.abs(s - want); if (!m || bad < m.bad) m = { bad, q }; } return { ...f, x: m.q[0], y: m.q[1] };
}
/** two frames of one chair: they begin at the same height and stand on the same line of sight. A chair further away begins higher up, or lower when the lens is low */
const twin = (a, b) => { const w = Math.min(a[2] - a[0], b[2] - b[0]), h = Math.min(a[3] - a[1], b[3] - b[1]); return Math.abs(a[0] + a[2] - b[0] - b[2]) / 2 < 0.35 * w && Math.abs(a[1] - b[1]) < 0.18 * h || both(a, b) > 0.9 * Math.min(size(a), size(b)) && Math.abs(a[1] - b[1]) < 0.12 * h; /* or one lies in the other and begins with it: its back alone, and all of it */ };
/** The top of a table is a flat piece at a known height: every dot of it, seen from the lens, has one place on the plan, whatever the distances say. That gives its real outline: how
    long and how wide it is, how it is turned, and whether it is round (then its corners are empty) */
const TABLE = 75, OFTOP = new Uint8Array(256); for (const l of [15, 33, 64]) OFTOP[l] = 1;
function slab(f, F, base) {
  if (!(f.kind === 'dining' || f.kind === 'desk') || f.h < 60) return f; const c = f.obs[0], v = c.v, b = c.box, P = [], K = []; let edge = 0; if (v.p[2] < TABLE + 35) return f; // too flat a look at it
  for (let y = Math.max(0, Math.floor(b[1] * F.ny)), y1 = Math.min(F.ny, Math.ceil(b[3] * F.ny)); y < y1; y++) for (let x = Math.max(0, Math.floor(b[0] * F.nx)), x1 = Math.min(F.nx, Math.ceil(b[2] * F.nx)); x < x1; x++) { const i = y * F.nx + x, dz = F.D[3 * i + 2]; if (!OFTOP[F.l[i]] || dz > -0.08 || v.p[2] + dz * F.z[i] < TABLE - 17) continue; const s = (TABLE - v.p[2]) / dz; if (s < 900) { P.push([v.p[0] + F.D[3 * i] * s, v.p[1] + F.D[3 * i + 1] * s]); K.push(F.z[i] / s); if (x < 2 || y < 2 || x > F.nx - 3 || y > F.ny - 3) edge++; } }
  if (P.length < 120) return f; const k = clamp(med(K), 0.92, 1.08); for (const p of P) for (const i of [0, 1]) p[i] = v.p[i] + (p[i] - v.p[i]) * k; const span = r => { const a = r * RAD, C = Math.cos(a), S = Math.sin(a), U = P.map(p => p[0] * C + p[1] * S).sort((x, y) => x - y), V = P.map(p => p[1] * C - p[0] * S).sort((x, y) => x - y); return { r, u0: cut(U, 0.01), u1: cut(U, 0.99), v0: cut(V, 0.01), v1: cut(V, 0.99) }; }, area = q => (q.u1 - q.u0) * (q.v1 - q.v0);
  let m = span(base); const own = 0.86 * area(m); let least = own; for (let g = 10; g <= 80; g += 5) { const q = span(base + g); if (area(q) < least) { least = area(q); m = q; } }
  const a = m.r * RAD, C = Math.cos(a), S = Math.sin(a); const q = 1.02 * k ** -0.4; let w = q * (m.u1 - m.u0), d = q * (m.v1 - m.v0), n = 0, far = 0; const mu = (m.u0 + m.u1) / 2, mv = (m.v0 + m.v1) / 2; for (const p of P) { const x = 2 * (p[0] * C + p[1] * S - mu) / w, y = 2 * (p[1] * C - p[0] * S - mv) / d; if (Math.abs(x) < 1 && Math.abs(y) < 1) { n++; if (x * x + y * y > 1.05) far++; } }
  const long = Math.max(w, d), short = Math.min(w, d); if (long < 60 || short < 45 || long > 330 || short > 190) return f; const round = f.kind !== 'desk' && short > 0.82 * long && far < 0.15 * n && long <= 200; if (!round && short > 145) return f;
  let x = mu * C - mv * S, y = mu * S + mv * C, r = m.r; if (edge > 4 && long * short < f.w * f.d) return f; /* the picture shows only a part of it */ if (d > w) { [w, d] = [d, w]; r += 90; } if (round) w = d = Math.min(180, (w + d) / 2);
  return { ...f, kind: round ? 'round' : f.kind, x, y, w, d, r: round ? 0 : r, slab: P.length, sd: { ...f.sd, w: 0.02 * w, d: 0.02 * d, at: Math.min(f.sd.at, 3) }, ext: { w, d } };
}
/** how far a place on the floor is from the edge of a thing, 0 = in it */
const gapTo = (t, x, y) => { const a = t.r * RAD, c = Math.cos(a), s = Math.sin(a), p = x - t.x, q = y - t.y; return Math.hypot(Math.max(0, Math.abs(p * c + q * s) - t.w / 2), Math.max(0, Math.abs(q * c - p * s) - t.d / 2)); };
/** a thing that would stand in surer things may stand the other way */
function turned(L, W, base) { L = L.slice();
  const tall = (a, b) => Math.min(a.up + a.h, b.up + b.h) - Math.max(a.up, b.up) > 6, pair = (a, b) => { const p = sort2(a.kind), q = sort2(b.kind); return p === 'seat' && q === 'table' || p === 'table' && q === 'seat'; }; L.sort((a, b) => b.rank - a.rank);
  for (let i = 1; i < L.length; i++) { const f = L[i], bad = g => 25 * L.slice(0, i).reduce((s, q) => s + (tall(q, g) && !pair(q, g) ? over(q, g) : 0), 0), b0 = bad(f); if (b0 < 5) continue; let best = null, m = f.v + b0; for (const r of [base, base + 90]) { const q = judge(f.obs, W, base, undefined, r); if (q && q.v + bad(q) < m - 1) { m = q.v + bad(q); best = q; } } if (best) Object.assign(f, best, { sure: Math.min(f.sure, best.sure), rank: f.rank }); }
}
const corner = q => { const a = q.r * RAD, c = Math.cos(a), s = Math.sin(a); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, w]) => [q.x + c * u * q.w / 2 - s * w * q.d / 2, q.y + s * u * q.w / 2 + c * w * q.d / 2]); };
/** the part of the smaller of two things that lies in the other, on the floor plan */
const over = (a, b) => { const [p, q] = a.w * a.d < b.w * b.d ? [a, b] : [b, a], A = corner(p), B = corner(q); let n = 0; for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const u = (i + 0.5) / 6, w = (j + 0.5) / 6; if (inside(B, A[0][0] + (A[1][0] - A[0][0]) * u + (A[3][0] - A[0][0]) * w, A[0][1] + (A[1][1] - A[0][1]) * u + (A[3][1] - A[0][1]) * w)) n++; } return n / 36; };
/** how far a place is outside the room, 0 = inside */
const outBy = (P, x, y) => inside(P, x, y) ? 0 : Math.min(...P.map((p, i) => { const e = P[(i + 1) % P.length], t = clamp(((x - p[0]) * (e[0] - p[0]) + (y - p[1]) * (e[1] - p[1])) / ((e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2 || 1), 0, 1); return Math.hypot(p[0] + (e[0] - p[0]) * t - x, p[1] + (e[1] - p[1]) * t - y); }));
const sort2 = k => ({ chair: 'seat', office: 'seat', armchair: 'seat', sofa: 'seat', bench: 'seat', stool: 'seat', pouf: 'seat', desk: 'table', dining: 'table', round: 'table', coffee: 'table', side: 'table', night: 'table', bed: 'bed', single: 'bed', wardrobe: 'store', bookcase: 'store', shelf: 'store', dresser: 'store', sideboard: 'store', filing: 'store', counter: 'store', wallunit: 'store', wallshelf: 'store', sink: 'store', hob: 'store', basin: 'store' })[k] || k;
/** the surer thing keeps its place; what lies in it is the same thing once more */
function settle(L, room, least, out) {
  const softMin = Math.min(least, 0.13), tables = L.filter(f => f.sure >= least && (f.kind === 'dining' || f.kind === 'round' || f.kind === 'desk') && outBy(room.poly, f.x, f.y) <= 45);
  const keep = []; for (const f of L.filter(f => f.sure >= least || (f.kind === 'chair' && f.obs.some(c => c.softSeat) && f.sure >= softMin && tables.some(t => Math.hypot(f.x - t.x, f.y - t.y) < Math.max(t.w, t.d) / 2 + 105))).sort((a, b) => b.rank - a.rank)) {
    const far = outBy(room.poly, f.x, f.y); if (far > (USUAL[f.kind].wall || f.kind === 'chair' ? 45 : 30)) { if (out && f.sure > 0.5 && !out.some(q => q.kind === f.kind && Math.hypot(q.x - f.x, q.y - f.y) < 80)) out.push({ kind: f.kind, x: Math.round(f.x), y: Math.round(f.y), w: Math.round(f.w), d: Math.round(f.d), h: Math.round(f.h), r: f.r, by: Math.round(far), sure: r2(f.sure), box: r4(f.box) }); continue; } const g = sort2(f.kind); if (keep.some(q => {
      const one = q.obs[0].v === f.obs[0].v, in2 = one ? both(q.box, f.box) / Math.min(size(q.box), size(f.box)) : 1, tall = Math.min(f.up + f.h, q.up + q.h) - Math.max(f.up, q.up); if (tall < 0.3 * Math.min(f.h, q.h)) return false; const ov = over(f, q), h = sort2(q.kind), chairs = f.kind === 'chair' && q.kind === 'chair';
      if (chairs && one && f.set && q.set) return false; if (chairs) return ov > 0.62 && in2 > 0.55 || ov > 0.78 || (Math.hypot(q.x - f.x, q.y - f.y) < 20 && in2 > 0.5);
      return h === g ? ov > 0.3 && in2 > 0.35 || ov > 0.6 : one && ov > 0.55 && in2 > 0.6 && !(g === 'seat' && h === 'table' || g === 'table' && h === 'seat'); })) continue;
    // beside a table that is surely there, a doubtful second one is mostly a part of it, or what stands on it
    if (g === 'table' && f.h > 60 && f.sure < 0.45 && keep.some(q => q.obs[0].v === f.obs[0].v && sort2(q.kind) === 'table' && q.h > 60 && q.sure > 0.6)) continue;
    // a frame around several things that are known already
    const inn = keep.filter(q => q.obs[0].v === f.obs[0].v && sort2(q.kind) === g && both(q.box, f.box) > 0.8 * size(q.box) && size(q.box) < 0.75 * size(f.box)); if (inn.length > 1 && f.sure < 0.75 * Math.max(...inn.map(q => q.sure))) continue; keep.push(f); }
  return keep;
}
/** the same thing in several pictures: one box through all of them */
function join(all, W, base, views) {
  // the nearest pairs first, never two things of one picture. Sideways a picture is exact, along the line of sight it is not
  const G = all.flat().map(f => ({ f, L: [f] })), at = G.map((_, i) => i), top = i => { while (at[i] !== i) i = at[i]; return i; }, S = []; for (let i = 0; i < G.length; i++) for (let j = 0; j < i; j++) { const a = G[i].f, b = G[j].f, p = a.obs[0], q = b.obs[0]; if (p.vi === q.vi || sort2(a.kind) !== sort2(b.kind)) continue; const x = a.x - b.x, y = a.y - b.y, ex = (a.x + b.x - p.v.p[0] - q.v.p[0]) / 2, ey = (a.y + b.y - p.v.p[1] - q.v.p[1]) / 2, z = Math.hypot(ex, ey) || 1, far = Math.abs(x * ex + y * ey) / z, side = Math.abs(x * ey - y * ex) / z, w = (a.w + b.w + a.d + b.d) / 4, s = 1 - Math.hypot(side / (0.35 * w + 12), far / (0.45 * w + 0.08 * z + 12)); if (s > 0 && Math.min(a.up + a.h, b.up + b.h) - Math.max(a.up, b.up) > 0.3 * Math.min(a.h, b.h)) S.push([s, i, j]); }
  for (const [, i, j] of S.sort((a, b) => b[0] - a[0])) { const a = top(i), b = top(j); if (a === b || G[a].L.some(f => G[b].L.some(q => q.obs[0].vi === f.obs[0].vi))) continue; G[a].L.push(...G[b].L); if (G[b].f.rank > G[a].f.rank) G[a].f = G[b].f; at[b] = a; }
  return G.filter((_, i) => at[i] === i).map(g => { const best = g.L.reduce((m, q) => Math.max(m, q.sure), 0), M = g.L.filter(q => q.sure > 0.45 * best).sort((a, b) => worth(b.obs[0]) - worth(a.obs[0])).slice(0, 4); let could = 0, obs = []; for (const { v } of views) if (faces(v, g.f)) could++; let f = M[0]; for (let n = M.length; n > 1; n--) { const L = M.slice(0, n), q = judge(L.map(m => m.obs[0]), W, base), more = q ? q.cost * n ** 0.7 - L.reduce((s, m) => s + m.cost, 0) : 1e9; if (more < 9 * (n - 1)) { f = q; obs = L.map(m => m.obs[0]); break; } } if (!obs.length) obs = f.obs; /* pictures that contradict each other are not mixed */ const no = g.L.reduce((s, q) => s * (1 - 0.8 * q.sure), 1), part = Math.min(1, g.L.length / Math.max(1, could)); const t = g.L.filter(q => q.slab).sort((a, b) => b.slab - a.slab)[0]; if (t && sort2(f.kind) === 'table') f = { ...f, kind: t.kind, x: t.x, y: t.y, w: t.w, d: t.d, r: t.r, sd: t.sd, ext: t.ext, slab: t.slab }; return { ...f, obs, box: obs[0].box, sure: clamp((1 - no) * (0.55 + 0.45 * Math.min(1, part * 1.6)), 0, 1), rank: clamp((1 - no) * (0.5 + 0.5 * part), 0, 1) }; });
}
const worth = c => c.top * Math.sqrt(size(c.box)) * (c.ends.reduce((a, b) => a + b, 0) + 1);
/** would this picture show it? */
function faces(v, f) { const d = [f.x - v.p[0], f.y - v.p[1], f.up + f.h / 2 - v.p[2]], R = v.R, k = R[2] * d[0] + R[5] * d[1] + R[8] * d[2]; if (k < 40 || k > 500) return false; const u = 0.5 + (R[0] * d[0] + R[3] * d[1] + R[6] * d[2]) / k * v.fx, w = 0.5 - (R[1] * d[0] + R[4] * d[1] + R[7] * d[2]) / k * v.fy; if (u < 0.1 || u > 0.9 || w < 0.1 || w > 0.9) return false; return v.dep[Math.min(v.dh - 1, w * v.dh | 0) * v.dw + Math.min(v.dw - 1, u * v.dw | 0)] > 0.75 * k; }

/* ---------- 6 small things, and things on other things ---------- */
const r4 = b => b.map(q => Math.round(q * 1e4) / 1e4), r2 = v => Math.round(clamp(v, 0, 1) * 100) / 100;
/** only a frame, a distance and a size */
function loose(c, what, F, v, room, W) {
  const b = c.box, L = [], x0 = Math.floor((0.8 * b[0] + 0.2 * b[2]) * F.nx), x1 = Math.ceil((0.2 * b[0] + 0.8 * b[2]) * F.nx), y0 = Math.floor((0.8 * b[1] + 0.2 * b[3]) * F.ny), y1 = Math.ceil((0.2 * b[1] + 0.8 * b[3]) * F.ny), st = Math.max(1, Math.round(Math.sqrt((x1 - x0) * (y1 - y0) / 300))); for (let y = y0; y < y1; y += st) for (let x = x0; x < x1; x += st) if (x >= 0 && y >= 0 && x < F.nx && y < F.ny) L.push(F.z[y * F.nx + x]);
  if (L.length < 2) return null; let z = med(L); const um = (b[0] + b[2]) / 2, wm = (b[1] + b[3]) / 2, D = ray(v, um, wm); let wall = null, r = 0;
  if (ON_WALL[what]) { let t = 1e9; for (const w of W) { const k = D[0] * w.n[0] + D[1] * w.n[1], s = -((v.p[0] - w.a[0]) * w.n[0] + (v.p[1] - w.a[1]) * w.n[1]) / k; if (k < -0.05 && s > 20 && s < t) { const at = (v.p[0] + D[0] * s - w.a[0]) * w.t[0] + (v.p[1] + D[1] * s - w.a[1]) * w.t[1]; if (at > -5 && at < w.len + 5) { t = s; wall = w; } } } if (wall && Math.abs(t / z - 1) < 0.25) z = t; else if (what !== 'mirror') return null; else wall = null; if (wall) r = facing(wall.n); }
  const x = v.p[0] + D[0] * z, y = v.p[1] + D[1] * z, far = Math.hypot(x - v.p[0], y - v.p[1]), lim = (u, w) => { const e = ray(v, u, w); return v.p[2] + e[2] * far / Math.max(1e-6, Math.hypot(e[0], e[1])); }, hi = lim(um, b[1]), lo = lim(um, b[3]); let w = (b[2] - b[0]) / v.fx * z; if (wall) w /= Math.max(0.35, Math.abs(D[0] * wall.n[0] + D[1] * wall.n[1]) / Math.hypot(D[0], D[1])); // seen from the side it looks narrower
  const h = hi - lo; if (!(h > 2 && w > 2) || w > 400 || !inside(room.poly, x, y) && !wall) return null;
  return { what, x, y, r, w: Math.round(w), d: Math.round(wall ? 4 : Math.min(w, 45)), h: Math.round(h), up: Math.round(Math.max(0, lo)), wall: wall ? wall.i : undefined, box: r4(b), sure: r2(c.top), col: '', vi: c.vi };
}
/** how high above the floor the frame of a thing ends */
function lowest(f) { const c = f.obs[0], v = c.v, um = (c.box[0] + c.box[2]) / 2, z = med(c.P.map(p => p.z)), D = ray(v, um, (c.box[1] + c.box[3]) / 2), e = ray(v, um, c.box[3]); return v.p[2] + e[2] * z * Math.hypot(D[0], D[1]) / Math.max(1e-6, Math.hypot(e[0], e[1])); }
/** a screen, a small lamp or a plant: on a low cupboard, on a desk, or on the wall */
function onTop(f, items, more, room, W) {
  const c = f.obs[0], tv = f.kind === 'walltv', lo = tv ? f.up : lowest(f), P = c.P, x = tv ? f.x : med(P.map(p => p.x)), y = tv ? f.y : med(P.map(p => p.y)), base = items.filter(i => !i.up && ['store', 'table'].includes(sort2(i.kind)) && Math.abs(i.h - lo) < 28 && inside(corner({ ...i, w: i.w + 24, d: i.d + 24 }), x, y)).sort((a, b) => Math.abs(a.h - lo) - Math.abs(b.h - lo))[0], dot = P.flatMap(p => [p.u, p.v]);
  if (tv) {
    const wall = W.some(w => { const e = (f.x - w.a[0]) * w.n[0] + (f.y - w.a[1]) * w.n[1], s = (f.x - w.a[0]) * w.t[0] + (f.y - w.a[1]) * w.t[1]; return e < 30 && e > -25 && s > 0 && s < w.len; });
    if (base && sort2(base.kind) === 'store' && base.h < 90 && f.w > 48) { base.kind = 'tv'; base.inch = Math.round(clamp(f.w / 2.214, 19, 100)); base.d = clamp(base.d, 20, 65); base.h = clamp(base.h, 30, 80); base.w = clamp(Math.max(base.w, f.w), 60, 300); }
    else if (!base && wall && f.w > 48) { items.push(item(f, [], room, W)); return; }
    more.push({ what: 'screen', vi: c.vi, x: f.x, y: f.y, r: face(f, [], room, W), w: Math.round(f.w), d: Math.round(f.d), h: Math.round(f.h), up: Math.round(base ? base.h : f.up), box: r4(c.box), sure: r2(f.sure), col: '', dot }); return;
  }
  const s = loose({ box: c.box, top: f.sure, vi: c.vi }, f.kind, c.F, c.v, room, W); if (!s) return; if (base) s.up = base.h; else if (f.kind === 'lamp' && s.up > 140 && (outBy(room.poly, s.x, s.y) === 0 && Math.min(...W.map(w => { const e = (s.x - w.a[0]) * w.n[0] + (s.y - w.a[1]) * w.n[1]; return e > 0 ? e : 1e9; })) > 45 || s.up + s.h > room.h - 12)) { items.push(Object.assign(make('pendant', { x: s.x, y: s.y, w: clamp(s.w, 12, 160), d: clamp(s.w, 12, 160), h: Math.round(clamp(room.h - s.up, 10, 150)), up: s.up }), { box: s.box, vi: s.vi, sure: s.sure, col: '', seen: { w: 1, d: 0, h: 1 }, err: { w: Math.round(0.2 * s.w), d: Math.round(0.3 * s.w), h: 15, at: 25 }, dot, score: f.rank })); return; } s.dot = dot; more.push(s);
}

/* ---------- 7 the list that is handed on ---------- */
function gather(L, small, room, W) {
  const items = [], val = s => s.sure * (s.box[0] < 0.01 || s.box[1] < 0.01 || s.box[2] > 0.99 || s.box[3] > 0.99 ? 0.5 : 1), more = small.filter(s => s.sure * (SHY[s.what] || 1) > 0.35).sort((a, b) => val(b) - val(a)).filter((s, i, A) => !A.slice(0, i).some(q => q.what === s.what && (q.vi === s.vi ? same(q.box, s.box) > 0.5 : Math.hypot(q.x - s.x, q.y - s.y) < 0.55 * (q.w + s.w) && Math.min(q.up + q.h, s.up + s.h) > Math.max(q.up, s.up)))), S = []; halves(more, W);
  for (const f of L) { if (f.kind === 'walltv' || (f.kind === 'lamp' || f.kind === 'plant') && f.obs[0].ends[3] && lowest(f) > 35) S.push(f); else items.push(item(f, L, room, W)); }
  for (const i of items) back(i, W); for (const f of S) onTop(f, items, more, room, W); seatTable(items, W); const L2 = apart(items, W); L2.more = more; return L2;
}
/** chairs around a dining table face the nearest table edge, and a chair whose depth scatter dropped its center deep inside the table is nudged cleanly to that edge */
function seatTable(items, W) {
  const T = items.filter(i => i.kind === 'dining' || i.kind === 'round');
  if (!T.length) return;
  for (const ch of items) {
    if (ch.kind !== 'chair' && ch.kind !== 'stool') continue;
    let best = null;
    for (const tb of T) {
      const a = (tb.r || 0) * RAD, ca = Math.cos(a), sa = Math.sin(a), dx = ch.x - tb.x, dy = ch.y - tb.y;
      const u = dx * ca + dy * sa, v = -dx * sa + dy * ca, hw = tb.w / 2, hd = tb.d / 2;
      const outU = Math.max(0, Math.abs(u) - hw), outV = Math.max(0, Math.abs(v) - hd), dist = Math.hypot(outU, outV);
      if (dist < 75 && (!best || dist < best.dist)) best = { tb, ca, sa, u, v, hw, hd, dist };
    }
    if (!best) continue;
    const { tb, ca, sa, u, v, hw, hd } = best;
    const du = hw - Math.abs(u), dv = hd - Math.abs(v);
    let nu = u, nv = v, side = 0; // 0: +v (bottom), 1: -v (top), 2: +u (right), 3: -u (left)
    if (du > 0 && dv > 0) {
      // center landed inside table footprint: nudge out to nearest edge (still tucked partly under)
      if (dv <= du) { side = v >= 0 ? 0 : 1; nv = (v >= 0 ? 1 : -1) * (hd + 10); }
      else { side = u >= 0 ? 2 : 3; nu = (u >= 0 ? 1 : -1) * (hw + 10); }
      ch.x = tb.x + nu * ca - nv * sa; ch.y = tb.y + nu * sa + nv * ca; hold(ch, W);
    } else {
      if (Math.abs(v) - hd >= Math.abs(u) - hw) side = v >= 0 ? 0 : 1;
      else side = u >= 0 ? 2 : 3;
    }
    if (tb.kind === 'round') { const m = Math.hypot(u, v) || 1, far = Math.max(m, hw + 8); ch.x = tb.x + (ch.x - tb.x) / m * far; ch.y = tb.y + (ch.y - tb.y) / m * far; ch.r = ((Math.atan2(ch.x - tb.x, tb.y - ch.y) / RAD) % 360 + 360) % 360; hold(ch, W); continue; }
    // face the table edge cleanly: front(r) = [-sin(r), cos(r)]
    const deg = [180, 0, 90, 270][side];
    ch.r = (((tb.r || 0) + deg) % 360 + 360) % 360;
  }
}
/** a picture on the wall that the edge of one photo and the edge of the next cut in two is one picture */
function halves(more, W) {
  const cut2 = s => s.box[0] < 0.01 || s.box[2] > 0.99; for (let i = 0; i < more.length; i++) for (let j = more.length; --j > i;) { const a = more[i], b = more[j]; if (a.what !== b.what || a.wall === undefined || a.wall !== b.wall || a.vi === b.vi || !cut2(a) && !cut2(b) || Math.abs(a.up + a.h / 2 - b.up - b.h / 2) > 15 || Math.abs(a.h - b.h) > 0.35 * Math.max(a.h, b.h)) continue;
    const w = W.find(w => w.i === a.wall), at = s => (s.x - w.a[0]) * w.t[0] + (s.y - w.a[1]) * w.t[1], p = at(a), q = at(b); if (Math.abs(p - q) - (a.w + b.w) / 2 > (cut2(a) && cut2(b) ? 40 : 12)) continue; const lo = Math.min(p - a.w / 2, q - b.w / 2), hi = Math.max(p + a.w / 2, q + b.w / 2), go = (lo + hi) / 2 - p; a.x += w.t[0] * go; a.y += w.t[1] * go; a.w = Math.round(hi - lo); more.splice(j, 1); }
}
/** what belongs at a wall and stands nearly there, stands there */
function back(i, W) { const K = USUAL[i.kind]; if (!K || !K.wall || i.up) return; const q = behind(i, W, 60); if (q && q.gap < 24 && q.gap > 1 && q.gap < Math.max(8, i.err.at)) { const e = (i.x - q.w.a[0]) * q.w.n[0] + (i.y - q.w.a[1]) * q.w.n[1], half = Math.abs(-Math.sin(i.r * RAD) * q.w.n[0] + Math.cos(i.r * RAD) * q.w.n[1]) > 0.7 ? i.d / 2 : i.w / 2, go = half + 1 - e; i.x += q.w.n[0] * go; i.y += q.w.n[1] * go; } }
/** two things cannot stand in one another: the less certain one gives way, and goes when there is no room for it. A chair may be pushed under a table */
function apart(items, W) {
  const L = items.slice(), out = new Set(), under = (a, b) => ['chair', 'office', 'stool', 'pouf'].includes(a.kind) && sort2(b.kind) === 'table', ends2 = (P, x, y) => { let a = 1e9, b = -1e9; for (const p of P) { const e = p[0] * x + p[1] * y; a = Math.min(a, e); b = Math.max(b, e); } return [a, b]; };
  for (const i of L) hold(i, W); for (let n = 0; n < 14; n++) for (let j = 1; j < L.length; j++) for (let i = 0; i < j; i++) { const a = L[i], b = L[j]; if (out.has(a) || out.has(b) || under(a, b) || under(b, a)) continue; const ua = a.up || 0, ub = b.up || 0; if (Math.min(ua + a.h, ub + b.h) - Math.max(ua, ub) < 6) continue;
    const P = corner(a), Q = corner(b); let m = null; for (const r of [a.r, a.r + 90, b.r, b.r + 90]) { const x = Math.cos(r * RAD), y = Math.sin(r * RAD), p = ends2(P, x, y), q = ends2(Q, x, y), o = Math.min(p[1] - q[0], q[1] - p[0]); if (o <= 0) { m = null; break; } if (!m || o < m.o) m = { o, x, y, s: p[0] + p[1] < q[0] + q[1] ? 1 : -1 }; } if (!m || m.o < 1.5) continue;
    const less = a.sure < b.sure ? a : b, small = Math.min(a.w, a.d, b.w, b.d), chairs = a.kind === 'chair' && b.kind === 'chair';
    if (chairs) {
      if (over(a, b) > 0.68 && Math.hypot(a.x - b.x, a.y - b.y) < 18) { out.add(less); continue; }
      if (n >= 10 && m.o > 2 && m.o < 16 && a.w > 36 && b.w > 36) { const trim = Math.min(m.o / 2, 4); a.w = Math.max(36, Math.round(a.w - trim)); b.w = Math.max(36, Math.round(b.w - trim)); continue; }
      if (n === 13 && m.o > 18 && over(a, b) > 0.45) { out.add(less); continue; }
    } else if (n === 13 ? m.o > 12 && over(a, b) > 0.15 : sort2(a.kind) === sort2(b.kind) && m.o > 0.7 * small && over(a, b) > 0.5) { out.add(less); continue; }
    const k = a.err.at ** 2 / (a.err.at ** 2 + b.err.at ** 2 || 1), go = Math.min(m.o, 40) + 0.5; a.x -= m.x * m.s * go * k; a.y -= m.y * m.s * go * k; b.x += m.x * m.s * go * (1 - k); b.y += m.y * m.s * go * (1 - k); hold(a, W); hold(b, W); }
  return L.filter(i => !out.has(i));
}
/** which side is the front: away from the wall behind it, away from the backrest, a chair looks at its table */
function face(f, L, room, W) {
  const K = USUAL[f.kind], F = [f.r, f.r + 180], front = r => [-Math.sin(r * RAD), Math.cos(r * RAD)], seat = ['chair', 'office', 'armchair', 'sofa'].includes(f.kind); let best = f.r, m = -1e9; if (seat && f.kind !== 'sofa') F.push(f.r + 90, f.r + 270);
  const g = [0, 1].map(i => room.poly.reduce((s, p) => s + p[i], 0) / room.poly.length), T = f.kind === 'chair' || f.kind === 'office' ? L.filter(q => q !== f && sort2(q.kind) === 'table' && q.h > 60).map(q => { const c = corner(q); return { q, far: inside(c, f.x, f.y) ? 0 : Math.min(...c.map((p, i) => { const e = c[(i + 1) % 4], t = clamp(((f.x - p[0]) * (e[0] - p[0]) + (f.y - p[1]) * (e[1] - p[1])) / ((e[0] - p[0]) ** 2 + (e[1] - p[1]) ** 2 || 1), 0, 1); return Math.hypot(p[0] + (e[0] - p[0]) * t - f.x, p[1] + (e[1] - p[1]) * t - f.y); })) }; }).filter(t => t.far < 60).sort((a, b) => a.far - b.far)[0] : null;
  // where the backrest is: the upper dots against the dots of the seat, each picture for itself
  let bx = 0, by = 0, bn = 0; if (seat) for (const c of f.obs) { const hi = c.P.filter(p => p.h > 0.66 * f.h), lo = c.P.filter(p => p.h < 0.55 * f.h && p.h > 0.3 * f.h); if (hi.length < 5 || lo.length < 5) continue; const w = Math.min(hi.length, lo.length, 25); bx += w * (med(hi.map(p => p.x)) - med(lo.map(p => p.x))); by += w * (med(hi.map(p => p.y)) - med(lo.map(p => p.y))); bn += w; } if (bn) { bx /= bn; by /= bn; }
  for (const r of F) { const n = front(r); let s = 0.1 * ((g[0] - f.x) * n[0] + (g[1] - f.y) * n[1]) / 300; for (const w of W) { const q = w.n[0] * n[0] + w.n[1] * n[1], e = (f.x - w.a[0]) * w.n[0] + (f.y - w.a[1]) * w.n[1] - f.d / 2, l = (f.x - w.a[0]) * w.t[0] + (f.y - w.a[1]) * w.t[1]; if (q > 0.95 && e < 25 && e > -60 && l > -10 && l < w.len + 10) s += K.wall ? 0.8 : 0.25; } if (bn) s -= clamp((bx * n[0] + by * n[1]) / (0.3 * f.d), -1.2, 1.2); if (T) { const d = [T.q.x - f.x, T.q.y - f.y]; s += 0.7 * (d[0] * n[0] + d[1] * n[1]) / (Math.hypot(...d) || 1); } if (s > m) { m = s; best = r; } } return ((best % 360) + 360) % 360;
}
/** doubts as the measured rooms showed them: the sums alone are too sure of themselves */
const DOUBT = { w: 3.6, d: 3.1, h: 3.1, at: 2.9 };
function item(f, L, room, W) {
  const K = KINDS[f.kind], r = face(f, L, room, W), turned = Math.abs(Math.round((r - f.r) / 90)) % 2 === 1, w = turned ? f.d : f.w, d = turned ? f.w : f.d, fitTo = (v, q) => Math.round(clamp(v, q[0], q[1])), k = 1.65;
  const it = make(f.kind, { x: f.x, y: f.y, r: Math.abs(r - Math.round(r)) < 0.01 ? Math.round(r) % 360 : r, w: fitTo(w, K.w), d: K.disc ? fitTo(w, K.w) : fitTo(d, K.d), h: fitTo(f.h, K.h) }); if (USUAL[f.kind].up) it.up = Math.round(f.up); if (K.role === 'table' || K.role === 'desk') it.seats = 0;
  const own = f.obs.some(c => c.ends[0] && c.ends[2]), sw = clamp(f.ext.w / f.w, 0, 1) * (own ? 1 : 0.9), sd = clamp(f.ext.d / f.d, 0, 1); it.box = r4(f.box); it.vi = f.obs[0].vi; it.sure = r2(f.sure); it.col = ''; it.seen = { w: r2(turned ? sd : sw), d: r2(turned ? sw : sd), h: f.obs.some(c => c.ends[1]) ? 1 : 0.5 };
  it.err = { w: Math.round(k * DOUBT.w * (turned ? f.sd.d : f.sd.w)), d: Math.round(k * DOUBT.d * (turned ? f.sd.w : f.sd.d)), h: Math.round(k * DOUBT.h * f.sd.h), at: Math.round(k * DOUBT.at * f.sd.at) }; for (const [n, s] of [['w', it.w], ['d', it.d], ['h', it.h], ['at', (it.w + it.d) / 2]]) it.err[n] = Math.min(it.err[n], Math.round(0.6 * s)); it.score = f.rank; it.dot = f.obs[0].P.flatMap(p => p.w > 0.25 ? [p.u, p.v] : []); return it;
}
/** nothing sticks in a wall */
function hold(i, W) { for (let n = 0; n < 2; n++) for (const w of W) { const on = (i.x - w.a[0]) * w.t[0] + (i.y - w.a[1]) * w.t[1]; if (on < 0 || on > w.len) continue; const d = Math.min(...corner(i).map(p => (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1])); if (d < 0 && d > -90) { i.x -= w.n[0] * d; i.y -= w.n[1] * d; } } i.x = Math.round(i.x * 10) / 10; i.y = Math.round(i.y * 10) / 10; }

/* ---------- 8 the kitchen: cupboards stand in rows along the walls ---------- */
const LOWER = { filing: 1, dresser: 1, shelf: 1, sideboard: 1, counter: 1, sink: 2, basin: 2, hob: 3, dishwasher: 3, washer: 3 }, UPPER = { wallunit: 1, wallshelf: 1 }, COOK = { 45: 1, 70: 1, 73: 1, 50: 1, 71: 1, 118: 1, 129: 1, 124: 1 };
function cooks(views, items) { let n = 0, k = 0, dev = 0; for (const { v, boxes } of views) { for (let i = 0; i < v.lab.length; i += 37) { n++; if (COOK[v.lab[i]]) k++; } for (const b of boxes) if (b[5] > 0.45 && [134, 135, 150, 269, 202, 311].includes(b[4])) dev++; } if (items.some(i => ['wc', 'bath', 'bed', 'single'].includes(i.kind))) return false; k /= n; return k > 0.03 || dev > 0 && k > 0.008 || dev > 1; }
/** the wall behind a thing: { w, a, b: from where to where along it, gap } */
function behind(i, W, lim) { let m = null; const r = (i.r || 0) * RAD; for (const w of W) { const c = Math.abs(-Math.sin(r) * w.n[0] + Math.cos(r) * w.n[1]), s = Math.sqrt(Math.max(0, 1 - c * c)), at = (i.x - w.a[0]) * w.t[0] + (i.y - w.a[1]) * w.t[1], e = (i.x - w.a[0]) * w.n[0] + (i.y - w.a[1]) * w.n[1] - (c * i.d + s * i.w) / 2, h = (c * i.w + s * i.d) / 2; if (at < -10 || at > w.len + 10 || e > lim || e < -70) continue; const g = Math.abs(e) + (c < 0.7 ? 25 : 0); if (!m || g < m.gap) m = { w, a: Math.max(0, at - h), b: Math.min(w.len, at + h), gap: g }; } return m; }
function kitchen(items, W) {
  const R = new Map(W.map(w => [w, { low: [], high: [] }])), out = [], more = items.more;
  for (const i of items) { const low = LOWER[i.kind] && i.h < 118 && !(i.up > 60), high = UPPER[i.kind] || STORES[i.kind] && i.up > 90, q = low || high ? behind(i, W, 70) : null; if (!q) { if (low && LOWER[i.kind] === 1 && i.w > 90 && i.h > 76) Object.assign(i, { kind: 'island', d: clamp(i.d, 50, 120), h: clamp(i.h, 80, 100) }); out.push(i); continue; } R.get(q.w)[low ? 'low' : 'high'].push({ i, a: q.a, b: q.b }); }
  const rows = (L, gap) => { const O = []; for (const s of L.sort((p, q) => p.a - q.a)) { const l = O.at(-1); if (l && s.a - l.b < gap) { l.b = Math.max(l.b, s.b); l.L.push(s); } else O.push({ a: s.a, b: s.b, L: [s] }); } return O; }, runs = []; for (const [w, q] of R) for (const r of rows(q.low, 45)) runs.push({ ...r, w });
  // in a corner one of the two walls keeps the square: the longer run
  runs.sort((p, q) => q.b - q.a - (p.b - p.a)); const n = W.length, kept = []; for (const r of runs) { for (const k of kept) { if (k.w === r.w) continue; if (W[(k.w.i + 1) % n] === r.w && k.b > k.w.len - 45) r.a = Math.max(r.a, 62); if (W[(k.w.i + n - 1) % n] === r.w && k.a < 45) r.b = Math.min(r.b, r.w.len - 62); } if (r.b - r.a > 30) kept.push(r); }
  const put = (kind, r, a, b, L, o) => { const w = r.w, c = onWall(w, (a + b) / 2, o.d / 2 + 1), at = med(L.map(s => s.i.err.at)), vi = L[0].i.vi, B = L.filter(s => s.i.vi === vi).map(s => s.i.box), it = make(kind, { x: c[0], y: c[1], r: facing(w.n), w: Math.round(clamp(b - a, KINDS[kind].w[0], KINDS[kind].w[1])), ...o }); Object.assign(it, { vi, box: [Math.min(...B.map(q => q[0])), Math.min(...B.map(q => q[1])), Math.max(...B.map(q => q[2])), Math.max(...B.map(q => q[3]))], sure: Math.max(...L.map(s => s.i.sure)), col: '', seen: { w: Math.max(...L.map(s => s.i.seen.w)), d: L[0].i.seen.d, h: 1 }, err: { w: Math.round(Math.min(0.5 * (b - a), 1.2 * at)), d: 4, h: 5, at }, score: Math.max(...L.map(s => s.i.score)), dot: L.filter(s => s.i.vi === vi).flatMap(s => s.i.dot || []) }); out.push(it); };
  for (const r of kept) {
    const cuts = []; for (const s of r.L.filter(s => LOWER[s.i.kind] > 1).sort((p, q) => q.i.sure - p.i.sure)) { const kind = s.i.kind === 'basin' ? 'sink' : s.i.kind, wide = kind === 'sink' ? clamp(s.b - s.a, 60, 100) : 60, m = clamp((s.a + s.b) / 2, r.a + wide / 2, Math.max(r.a + wide / 2, r.b - wide / 2)); if (!cuts.some(c => Math.abs(c.m - m) < (c.wide + wide) / 2 - 12)) cuts.push({ kind, wide, m, s }); }
    const tops = r.L.filter(s => LOWER[s.i.kind] === 1), h = Math.round(clamp(tops.length ? med(tops.map(s => s.i.h)) : 90, 85, 95)), fill = (a, b) => { if (b - a > 24) { const L = r.L.filter(s => s.b > a && s.a < b); put('counter', r, a, b, L.length ? L : r.L, { d: 62, h }); } }; let x = r.a; for (const c of cuts.sort((p, q) => p.m - q.m)) { const a = Math.max(x, c.m - c.wide / 2), b = a + c.wide; fill(x, a); put(c.kind, r, a, b, [c.s], { d: KINDS[c.kind].d[2], h: c.kind === 'dishwasher' || c.kind === 'washer' ? 85 : h }); x = b; } fill(x, r.b); }
  for (const [w, q] of R) for (const r of rows(q.high, 30)) put('wallunit', { w }, r.a, r.b, r.L, { d: 35, h: Math.round(clamp(med(r.L.map(s => s.i.h)), 30, 115)), up: Math.round(clamp(med(r.L.map(s => s.i.up)), 120, 200)) });
  for (const i of out) if (i.kind === 'dining' && i.h > 78 && i.w > 110) Object.assign(i, { kind: 'island', d: clamp(i.d, 50, 120), h: clamp(i.h, 80, 100) }); out.more = more; return out;
}
const STORES = { wardrobe: 1, bookcase: 1, shelf: 1, dresser: 1, sideboard: 1, filing: 1 };

/* ---------- 9 what only the names of the dots know: curtains, rugs, a fireplace … ---------- */
const OLD = { curtain: 1, rug: 1, roundrug: 1, fireplace: 1, crib: 1, shower: 1, radiator: 1, stove: 1 };
/** items: the new list, old: the list of the old way (scan-room.js) in the same room. What the finder has no word for comes over */
export function add(items, old, views) {
  for (const i of old) { if (!OLD[i.kind] || items.some(q => !['rug', 'roundrug', 'curtain'].includes(i.kind) && over(q, i) > 0.3 && Math.min((q.up || 0) + q.h, (i.up || 0) + i.h) > Math.max(q.up || 0, i.up || 0))) continue; items.push({ ...i, ...frameOf(i, views), sure: 0.5, col: '', seen: { w: 0.8, d: 0, h: 0.8 }, err: { w: Math.round(Math.max(8, 0.15 * i.w)), d: Math.round(Math.max(3, 0.25 * i.d)), h: Math.round(Math.max(1, 0.12 * i.h)), at: 20 } }); if (i.kind === 'fireplace') for (let k = items.more.length; k--;) { const m = items.more[k]; if (m.what === 'picture' && m.up < 60 && Math.hypot(m.x - i.x, m.y - i.y) < 80) items.more.splice(k, 1); } } return items; // the opening of a fireplace is no picture
}
/** the frame of a thing in the first picture that shows it */
function frameOf(i, views) { for (let vi = 0; vi < views.length; vi++) { const v = views[vi].v; let a = 9, b = 9, c = -9, d = -9, n = 0; for (const [x, y] of corner(i)) for (const z of [i.up || 0, (i.up || 0) + i.h]) { const R = v.R, p = x - v.p[0], q = y - v.p[1], s = z - v.p[2], k = R[2] * p + R[5] * q + R[8] * s; if (k < 5) continue; n++; const u = 0.5 + (R[0] * p + R[3] * q + R[6] * s) / k * v.fx, w = 0.5 - (R[1] * p + R[4] * q + R[7] * s) / k * v.fy; a = Math.min(a, u); c = Math.max(c, u); b = Math.min(b, w); d = Math.max(d, w); } const f = [a, b, c, d].map(q => clamp(q, 0, 1)); if (n > 3 && size(f) > 0.001) return { box: r4(f), vi }; } return { box: null, vi: 0 }; }

/* ---------- 10 colours ---------- */
/** the main colour of every thing. White walls and ceiling tell the tint of the light: half of it is taken out */
export function paint(items, pix, lab, W, H) {
  const lin = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, out = v => Math.round(255 * clamp(v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055, 0, 1)), at = (u, v) => { const x = clamp(u * pix.w | 0, 0, pix.w - 1), y = clamp(v * pix.h | 0, 0, pix.h - 1), i = 4 * (y * pix.w + x); return [lin(pix.data[i]), lin(pix.data[i + 1]), lin(pix.data[i + 2])]; }; let gain = [1, 1, 1];
  if (lab) { const L = []; for (let y = 4; y < H; y += 9) for (let x = 4; x < W; x += 9) { const l = lab[y * W + x]; if (l !== 0 && l !== 5) continue; const c = at((x + 0.5) / W, (y + 0.5) / H), m = Math.max(...c); if (m < 0.97 && m > 0.08) L.push(c); } if (L.length > 60) { L.sort((a, b) => b[1] - a[1]); L.length = L.length / 3 | 0; const m = [0, 1, 2].map(i => med(L.map(c => c[i]))), g = (m[0] + m[1] + m[2]) / 3; if (Math.max(...m) < 1.7 * Math.min(...m)) gain = m.map(v => clamp(Math.sqrt(g / v), 0.75, 1.33)); } }
  for (const it of [...items, ...(items.more || [])]) { let D = it.dot; delete it.dot; if (!D || D.length < 12) { const b = it.box; if (!b) continue; D = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) D.push(b[0] + (b[2] - b[0]) * (0.2 + 0.1 * i), b[1] + (b[3] - b[1]) * (0.2 + 0.1 * j)); }
    const C = []; for (let i = 0; i < D.length; i += 2) C.push(at(D[i], D[i + 1]).map(Math.cbrt)); // cube roots: near to how the eye sees steps
    const T = C.slice().sort((a, b) => a[1] - b[1]), S = [0.15, 0.5, 0.85].map(q => [...T[q * C.length | 0], 0]); for (let n = 0; n < 8; n++) { const G = S.map(() => [0, 0, 0, 0]); for (const c of C) { let m = 0, d = 9; S.forEach((s, i) => { const e = (s[0] - c[0]) ** 2 + (s[1] - c[1]) ** 2 + (s[2] - c[2]) ** 2; if (e < d) { d = e; m = i; } }); for (let i = 0; i < 3; i++) G[m][i] += c[i]; G[m][3]++; } G.forEach((g, i) => { S[i] = g[3] ? [g[0] / g[3], g[1] / g[3], g[2] / g[3], g[3]] : [...S[i].slice(0, 3), 0]; }); }
    let best = null; for (const s of S) { const w = s[3] * (s[1] < 0.3 || s[1] > 0.97 ? 0.6 : 1) * (1 + Math.max(s[0], s[1], s[2]) - Math.min(s[0], s[1], s[2])); if (!best || w > best.w) best = { s, w }; } // deep shade and glare count less, a colour counts more than grey
    it.col = '#' + best.s.slice(0, 3).map((v, i) => out(v ** 3 * gain[i]).toString(16).padStart(2, '0')).join(''); }
  return items;
}

/** the colours of all things, each out of the picture that its frame belongs to: views [{ v, boxes, pix }]. What was only needed for that goes away; pic: the number of that picture */
export function tint(items, views) {
  const all = [...items, ...(items.more || [])]; views.forEach(({ v, pix }, vi) => { const L = all.filter(i => i.vi === vi && i.box); if (pix && L.length) paint(L, pix, v.lab, v.W, v.H); });
  for (const i of all) { if (views.length > 1) i.pic = i.vi; delete i.vi; delete i.dot; } return items;
}

/* ---------- 11 one photo ---------- */
export function things(p, r, boxes) {
  const v = r.s && r.F && r.plan ? viewOf(r, p.w, p.h) : (r.view || viewOf(r, p.w, p.h)), D = r.draft, V = [{ v, boxes, pix: p.pix }]; return tint(add(lift(V, { poly: D.poly, h: D.h }), D.items || [], V), V);
}
