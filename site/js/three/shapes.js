/* Furniture from its real sizes. Back of the piece at -d/2, front to +z. Every piece fills exactly w × d × h;
   what only stands on it or around it (vases, a lamp, chairs) is an extra and is left out when bare = true. */
import { Mesh, S } from './mesh.js';
import { chairs, clamp } from './base.js';
import { upOf } from '../catalog.js';
import more from './shapes-more.js';
const rnd = s => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; };

/* ---- pieces of furniture that come back ---- */
const legs = (m, w, d, h, s, t = 2.2, inset = 5, splay = 0) => { for (const a of [-1, 1]) for (const b of [-1, 1]) m.tube([[a * (w / 2 - inset + splay), 0, b * (d / 2 - inset + splay)], [a * (w / 2 - inset), h, b * (d / 2 - inset)]], [t * 0.62, t], s, 8); };
const pillow = (m, x, y, z, w, h, t, s, rx, ry = 0, rz = 0) => m.at(x, y, z, () => m.box(0, 0, 0, w, h, t, s, { r: t * 0.42, seg: 2, puff: [0, 0, t * 0.55] }), { y: ry, x: rx, z: rz });
const vase = (m, x, y, z, h, R) => { const r = h * (0.22 + R() * 0.12); m.lathe(x, y, z, [[0, 0], [r * 0.6, 0], [r, h * 0.35], [r * 0.8, h * 0.68], [r * 0.38, h * 0.85], [r * 0.46, h], [r * 0.36, h], [r * 0.3, h * 0.84], [0, h * 0.82]], [S.pot, S.ceramic, S.cushA][Math.floor(R() * 3)], 16); };
const books = (m, x0, x1, y, z, h, d, R) => { let x = x0; while (x < x1 - 2) { if (R() < 0.12) { x += 6 + R() * 12; continue; } const w = 1.8 + R() * 3.4, k = h * (0.62 + R() * 0.3), e = d * (0.6 + R() * 0.2); if (x + w > x1) break; m.box(x + w / 2, y, z - d / 2 + e / 2 + 1, w - 0.25, k, e, [S.book1, S.book2, S.book3, S.linen, S.dark][Math.floor(R() * 4.4)], { r: 0 }); x += w; } };
/* a row of doors or drawers with handles. o: rows = drawers, low = handles near the top edge, knob 0 = none */
const front = (m, w, h, d, y, n, s, o = {}) => { for (let i = 0; i < n; i++) { const c = w / n, x = -w / 2 + c * (i + 0.5), drawer = o.rows; m.box(x, y, d / 2 + 0.3, c - 0.7, h, 1.6, s, { r: 0.3 }); if (o.knob !== 0) m.box(x + (drawer ? 0 : (i % 2 ? -1 : 1) * (c / 2 - 4)), y + (drawer ? h * 0.5 : h * (o.low ? 0.82 : 0.42)), d / 2 + 1.8, drawer ? Math.min(18, c * 0.4) : 1, drawer ? 1 : o.low ? 9 : 22, 1.6, S.metal, { r: 0.3 }); } };
function chair(m, wood = S.wood2, seat = S.fabric2) { // 45 wide, 46 deep, 82 high, facing +z
  m.box(0, 42, 1, 43, 4, 41, seat, { r: 1.8, seg: 2, puff: [0, 1, 0] }); legs(m, 43, 42, 42.5, wood, 1.7, 4, 2.5);
  m.at(0, 0, -18, () => { for (const a of [-1, 1]) m.tube([[a * 18, 42, 0], [a * 18.5, 62, 0], [a * 19, 82, -1]], 1.5, wood, 7); m.box(0, 62, -0.6, 41, 19, 2.8, seat, { r: 1.3, seg: 2 }); }, { x: -7 });
}
const bowl = (m, h) => { m.lathe(2, h, 0, [[0, 0], [6, 0], [13, 6], [14, 7.4], [13, 7.2], [6, 1.4], [0, 1.2]], S.pot, 22); for (let i = 0; i < 5; i++) { const a = i * 1.35, k = i ? 6 : 0; m.lathe(2 + Math.cos(a) * k, h + 2.5 + (i ? 0 : 3.4), Math.sin(a) * k, [[0, 0], [2.6, 0.8], [3.7, 3.4], [2.8, 6], [0, 6.8]], i % 2 ? S.cushA : S.cushB, 10); } };
const around = (m, it) => { for (const c of chairs(it)) m.at(c.x, 0, c.y, () => chair(m), { y: -c.r }); };
const kitchen = (m, { w, d, h }, plain) => { m.box(0, 0, -3, w - 1, 9, d - 9, S.dark, { r: 0.2 }); m.box(0, 9, -1, w, h - 13, d - 3, S.door, { r: 0.3 }); if (!plain) front(m, w - 0.6, h - 16, d - 3, 10, Math.max(1, Math.round(w / 50)), S.door, { low: 1 }); m.box(0, h - 4, 0, w, 4, d, S.stone, { r: 0.5 }); };
/* one seat: cushion to sit on and cushion to lean on */
const seat = (m, x, z0, w, d, h, s) => { m.box(x, 26, z0 + d / 2 + 11, w - 0.8, 17, d - 26, s, { r: 5, puff: [0, 2.6, 1.4] }); m.at(x, 40, z0 + 25, () => m.box(0, 0, 0, w - 1.5, h - 39, 17, s, { r: 6.5, puff: [0, 0.6, 3.4] }), { x: -13 }); };

const BUILD = {
  sofa(m, { w, d, h }) {
    const aw = clamp(w * 0.08, 12, 18), n = Math.max(2, Math.round((w - 2 * aw) / 72)), cw = (w - 2 * aw) / n, z = -d / 2;
    legs(m, w - 6, d - 6, 12, S.wood2, 2.4, 7, 1.5); m.box(0, 11, 0, w, 16, d, S.fabric, { r: 4 }); m.at(0, 24, z + 9, () => m.box(0, 0, 0, w - 2 * aw + 6, h - 28, 15, S.fabric, { r: 6 }), { x: -7 });
    for (const a of [-1, 1]) m.box(a * (w / 2 - aw / 2), 13, 1, aw, Math.min(46, h - 20), d - 2, S.fabric, { r: 7, puff: [0, 1, 0] });
    for (let i = 0; i < n; i++) seat(m, -w / 2 + aw + cw * (i + 0.5), z, cw, d, h, S.fabric);
    pillow(m, -w / 2 + aw + 20, 43, z + 43, 44, 40, 12, S.cushA, -20, 14, 4); pillow(m, w / 2 - aw - 21, 43, z + 43, 44, 40, 12, S.cushB, -20, -15, -4); if (w > 170) pillow(m, -w / 2 + aw + 47, 43, z + 47, 36, 33, 11, S.cushB, -22, -4, -3);
  },
  corner(m, { w, d, h, flip }) {
    const s = flip ? -1 : 1, md = Math.min(95, d * 0.6), cw = Math.min(95, w * 0.42), aw = 17, z = -d / 2, L = w - cw - aw, n = Math.max(1, Math.round(L / 72)), cx = s * (w / 2 - cw / 2);
    m.box(0, 11, z + md / 2, w, 15, md, S.fabric, { r: 4 }); m.box(cx, 11, z + d / 2 + 2, cw, 15, d - 4, S.fabric, { r: 4 });
    for (const a of [[-1, z + 6], [1, z + 6], [-s, z + md - 7], [s, d / 2 - 8]]) m.cyl(a[0] * (w / 2 - 7), 0, a[1], 2.2, 12, S.wood2); m.at(0, 24, z + 9, () => m.box(0, 0, 0, w - aw, h - 28, 15, S.fabric, { r: 6 }), { x: -7 }); m.box(-s * (w / 2 - aw / 2), 13, z + md / 2, aw, 46, md - 1, S.fabric, { r: 7, puff: [0, 1, 0] });
    for (let i = 0; i < n; i++) seat(m, -s * (w / 2 - aw - L / n * (i + 0.5)), z, L / n, md, h, S.fabric); seat(m, cx, z, cw - 1, d + 2, h, S.fabric);
    pillow(m, cx + s * 14, 43, z + 44, 46, 42, 12, S.cushA, -20, -s * 12, 4); pillow(m, -s * (w / 2 - aw - 22), 43, z + 43, 44, 40, 12, S.cushB, -20, s * 14, -4);
  },
  armchair(m, { w, d, h }) {
    const a = 11; legs(m, w - 8, d - 8, 18, S.wood, 2, 5, 3); m.box(0, 17, 1, w, 10, d - 6, S.fabric2, { r: 4.5 }); m.box(0, 25, 6, w - 2 * a + 1, 17, d - 22, S.fabric2, { r: 6, puff: [0, 2.6, 1.6] });
    m.at(0, 27, -d / 2 + 12, () => m.box(0, 0, 0, w - 4, h - 26, 15, S.fabric2, { r: 7, puff: [0, 1, 2.4] }), { x: -12 }); for (const s of [-1, 1]) m.box(s * (w / 2 - a / 2), 21, 2, a, 37, d - 12, S.fabric2, { r: 5, puff: [0, 1, 0.5] }); pillow(m, 1, 41, -d / 2 + 34, 36, 28, 10, S.cushA, -20, 5);
  },
  pouf(m, { h }) { m.lathe(0, 0, 0, [[0, 0], [43, 0], [48.5, h * 0.14], [50, h * 0.5], [48, h * 0.86], [40, h * 0.98], [20, h * 1.02], [0, h * 1.03]], S.cushB, 30); },
  coffee(m, { w, d, h }) { m.box(0, h - 4, 0, w, 4, d, S.wood, { r: 1.6, seg: 2 }); legs(m, w, d, h - 4, S.wood, 2.2, 8, 4); m.box(0, h * 0.36, 0, w - 24, 1.6, d - 18, S.wood, { r: 0.6 }); m.extra(() => { m.box(-w * 0.2, h, -2, 27, 2.4, 20, S.book1, { r: 0.2 }); m.at(-w * 0.2, h + 2.4, -2, () => m.box(0, 0, 0, 23, 2, 17, S.linen, { r: 0.2 }), { y: 12 }); vase(m, w * 0.22, h, d * 0.08, 17, rnd(9)); }); },
  tv(m, { w, d, h, inch }) {
    legs(m, w - 6, d - 4, 12, S.wood2, 2, 6, 1.5); m.box(0, 11, -1, w, h - 11, d - 2, S.wood, { r: 0.8 }); front(m, w - 3, h - 17, d - 4, 14, Math.max(2, Math.round(w / 55)), S.wood, { rows: 1 });
    m.extra(() => { const i = inch || clamp(Math.round(w / 2.9 / 5) * 5, 32, 75), sw = i * 2.214, sh = i * 1.245; m.box(0, h, 2, sw * 0.4, 1.4, 20, S.dark, { r: 0.4 }); m.box(0, h + 1, 0, 5, 8, 3, S.dark); m.box(0, h + 7, 0, sw, sh, 3.4, S.dark, { r: 0.9 }); m.box(0, h + 7.9, 1.5, sw - 1.8, sh - 1.8, 0.6, S.screen, { r: 0 }); if (w > sw + 26) { vase(m, w / 2 - 10, h, 2, 20, rnd(w)); m.box(-w / 2 + 12, h, 2, 18, 2.2, 13, S.book2, { r: 0.2 }); } });
  },
  bookcase(m, { w, d, h }) {
    const R = rnd(Math.round(w * 7 + h)), n = Math.max(1, Math.round(w / 55)), k = Math.max(2, Math.round((h - 10) / 36)), t = 2.4, sh = (h - 6 - t) / k, c = (w - t) / n;
    m.box(0, 0, 0, w, 6, d - 3, S.wood, { r: 0.2 }); m.box(0, 5, -d / 2 + 0.7, w, h - 5, 1.4, S.wood, { r: 0 }); for (let i = 0; i <= n; i++) m.box(-w / 2 + t / 2 + c * i, 5, 0, t, h - 5, d, S.woodV, { r: 0.25 }); for (let j = 0; j <= k; j++) m.box(0, 5.5 + sh * j, 0, w - 0.6, t, d - 0.6, S.wood, { r: 0.25 });
    m.extra(() => { for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const x0 = -w / 2 + t + c * i + 1, x1 = x0 + c - t - 2, y = 5.5 + sh * j + t, q = R(), x = (x0 + x1) / 2; if (q < 0.2) { vase(m, x - 6, y, 0, sh * 0.62, R); m.lathe(x + 11, y, 2, [[0, 0], [4, 0], [7, 6], [6.4, 6], [3.4, 1], [0, 1]], S.ceramic, 12); } else if (q < 0.33 && j < 2) m.box(x, y, 1, x1 - x0 - 3, sh * 0.62, d - 6, S.pot, { r: 1.2 }); else if (q < 0.5) { books(m, x0, x + 4, y, 0, sh - t, d, R); m.box(x1 - 11, y, 1, 18, 2.4, 14, S.book2, { r: 0.2 }); m.box(x1 - 11, y + 2.4, 1, 16, 2, 13, S.linen, { r: 0.2 }); } else books(m, x0, x1, y, 0, sh - t, d, R); } });
  },
  sideboard(m, { w, d, h }) { legs(m, w - 6, d - 4, 16, S.wood2, 2, 6, 1.5); m.box(0, 15, -1, w, h - 15, d - 2, S.wood, { r: 0.8 }); front(m, w - 3, h - 21, d - 4, 18, Math.max(2, Math.round(w / 48)), S.woodV); m.extra(() => { const R = rnd(w); vase(m, -w * 0.3, h, 0, 30, R); m.box(w * 0.18, h, 2, 26, 2.6, 19, S.book1, { r: 0.2 }); m.box(w * 0.18, h + 2.6, 2, 22, 2.2, 17, S.linen, { r: 0.2 }); vase(m, w * 0.36, h, 0, 16, R); }); },
  console(m, { w, d, h }) { m.box(0, h - 4, 0, w, 4, d, S.wood, { r: 0.8 }); legs(m, w, d, h - 4, S.metal, 1.3, 3); m.box(0, 14, 0, w - 8, 2, d - 6, S.wood, { r: 0.4 }); m.extra(() => vase(m, w * 0.3, h, 0, 26, rnd(3))); },
  dining(m, it) { const { w, d, h } = it; m.box(0, h - 3.6, 0, w, 3.6, d, S.wood, { r: 1.5, seg: 2 }); m.box(0, h - 11, 0, w - 22, 7.5, d - 22, S.wood, { r: 0.4 }); legs(m, w, d, h - 3.6, S.wood, 3.4, 7, 1); m.extra(() => { around(m, it); bowl(m, h); }); },
  round(m, it) { const { w, h } = it; m.cyl(0, h - 3.4, 0, w / 2, 3.4, S.wood, w / 2, 40); m.lathe(0, 0, 0, [[0, 0], [w * 0.24, 0], [w * 0.24, 2.4], [5, 7], [4.4, h * 0.5], [6, h - 6], [w * 0.2, h - 3.3], [0, h - 3.3]], S.wood, 26); m.extra(() => { around(m, it); bowl(m, h); }); },
  bench(m, { w, d, h }) { m.box(0, h - 5, 0, w, 5, d, S.fabric2, { r: 2.2, puff: [0, 1, 0] }); m.box(0, h - 8, 0, w - 3, 3.4, d - 3, S.wood, { r: 0.5 }); legs(m, w, d, h - 7, S.wood, 2.2, 7, 2); },
  bed(m, { w, d, h }) {
    const z = 5, L = d - 10, two = w > 125, top = clamp(h * 0.5, 38, 52), hd = Math.max(h, top + 14), y0 = top - 20; m.box(0, 11, z, w, y0 - 10, L, S.wood, { r: 2 }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.cyl(a * (w / 2 - 8), 0, z + b * (L / 2 - 8), 2.5, 12, S.wood2);
    m.box(0, 9, -d / 2 + 5, w, hd - 9, 9, S.fabric2, { r: 4, puff: [0, 0, 1.2] }); if (two) m.box(0, 20, -d / 2 + 9.8, 0.8, hd - 26, 1.2, S.fabric2, { r: 0.4 }); m.box(0, y0, z, w - 5, 20, L - 4, S.linen, { r: 6, puff: [0, 1, 0] });
    m.box(0, y0 + 6, z + 21, w - 2, 18, L - 42, S.white, { r: 7, puff: [1, 3.2, 1] }); m.box(0, y0 + 10.5, z + L * 0.31, w, 15.5, L * 0.27, S.cushA, { r: 6, puff: [0, 2.8, 1] }); m.box(0, y0 + 20, z - L / 2 + 58, w - 2, 6, 20, S.linen, { r: 2.8, puff: [0, 1, 1] });
    for (let i = 0; i < (two ? 2 : 1); i++) { const x = two ? (i ? 1 : -1) * w * 0.245 : 0, pw = Math.min(68, w * (two ? 0.44 : 0.72)); pillow(m, x, y0 + 20, -d / 2 + 38, pw, 40, 15, S.white, -48); pillow(m, x, y0 + 20, -d / 2 + 50, pw - 8, 36, 13, S.linen, -54, i ? -3 : 3); }
  },
  crib(m, { w, d, h }) { for (const a of [-1, 1]) for (const b of [-1, 1]) m.box(a * (w / 2 - 2), 0, b * (d / 2 - 2), 4, h, 4, S.woodV, { r: 1 }); for (const a of [-1, 1]) { m.box(a * (w / 2 - 2), h - 5, 0, 3.4, 4, d - 6, S.wood, { r: 1 }); m.box(a * (w / 2 - 2), 26, 0, 3, 4, d - 6, S.wood, { r: 0.8 }); for (let i = 1; i < 14; i++) m.cyl(a * (w / 2 - 2), 28, -d / 2 + d * i / 14, 0.8, h - 32, S.wood, 0.8, 7); } for (const b of [-1, 1]) m.box(0, 26, b * (d / 2 - 2), w - 6, h - 27, 2.4, S.wood, { r: 0.8 }); m.box(0, 28, 0, w - 6, 13, d - 7, S.linen, { r: 4, puff: [0, 1, 0] }); m.box(0, 38, d * 0.16, w - 8, 5, d * 0.5, S.cushA, { r: 2.2, puff: [0, 1.4, 0] }); },
  night(m, { w, d, h }) { const q = (h - 19) / 2; legs(m, w - 2, d - 2, 14, S.wood2, 1.6, 4, 1.5); m.box(0, 13, -1, w, h - 13, d - 2, S.wood, { r: 0.8 }); front(m, w - 3, q, d - 4, 15.5, 1, S.wood, { rows: 1 }); front(m, w - 3, q, d - 4, 16.5 + q, 1, S.wood, { rows: 1 }); m.extra(() => { m.lathe(-w * 0.16, h, -4, [[0, 0], [6, 0], [7.5, 4], [4, 11], [2, 15], [1.4, 20], [0, 20]], S.pot, 18); m.lathe(-w * 0.16, h + 17, -4, [[13, 0], [9, 17], [8.4, 17], [12.4, 0]], S.shade, 22); m.box(w * 0.22, h, 5, 13, 2.2, 18, S.book2, { r: 0.2 }); }); },
  wardrobe(m, { w, d, h, slide }) { m.box(0, 0, 0, w - 1, 7, d - 4, S.dark, { r: 0.2 }); m.box(0, 6, -1.4, w, h - 6, d - 2.8, S.door, { r: 0.6 });
    if (slide) { const n = Math.max(2, Math.round(w / 95)); for (const y of [8, h - 5]) m.box(0, y, d / 2 - 1.2, w - 2, 3, 2.4, S.metal, { r: 0.2 }); for (let i = 0; i < n; i++) { const c = w / n, x = -w / 2 + c * (i + 0.5), z = d / 2 - (i % 2 ? 1 : 2); m.box(x, 10, z, c - 1, h - 15, 1.6, S.door, { r: 0.3 }); if (i === 0) m.box(x, 13, z + 0.7, c - 7, h - 21, 0.6, S.steel, { r: 0 }); for (const a of [-1, 1]) m.box(x + a * (c / 2 - 1.6), 10, z + 0.7, 2, h - 15, 0.8, S.metal, { r: 0.2 }); } return; }
    front(m, w - 2, h - 12, d - 4.4, 9, Math.max(2, Math.round(w / 50)), S.door); },
  dresser(m, { w, d, h }) { const n = w > 80 ? 2 : 1, q = (h - 19) / 3; legs(m, w - 6, d - 4, 14, S.wood2, 2, 6, 1.5); m.box(0, 13, -1, w, h - 13, d - 2, S.wood, { r: 0.8 }); for (let j = 0; j < 3; j++) front(m, w - 3, q - 1, d - 4, 16 + q * j, n, S.wood, { rows: 1 }); m.extra(() => { vase(m, -w * 0.3, h, 0, 24, rnd(w + 5)); m.box(w * 0.2, h, 0, 24, 9, 16, S.pot, { r: 1.4 }); }); },
  mirror(m, { w, d, h }) { const lean = Math.atan2(Math.max(0, d - 4), h) / Math.PI * 180; m.at(0, 0, d / 2 - 2, () => { m.box(0, 0, 0, w, h, 3, S.wood, { r: 1.4 }); m.box(0, 3, 1.3, w - 6, h - 6, 0.6, S.steel, { r: 0 }); }, { x: -lean }); if (d > 12) m.tube([[0, 0, -d / 2 + 1], [0, h * 0.8, d / 2 - 3 - Math.tan(lean / 57.3) * h * 0.8]], 1.2, S.wood2, 7); },
  desk(m, { w, d, h, seats }) {
    m.box(0, h - 3, 0, w, 3, d, S.wood, { r: 0.9, seg: 2 }); legs(m, w, d, h - 3, S.wood2, 2, 6, 2); m.box(w / 2 - 26, h - 15, -2, 40, 12, d - 14, S.wood, { r: 0.5 });
    m.extra(() => {
      m.at(-w * 0.04, h, -2, () => { m.box(0, 0, 4, 32, 1.3, 22, S.steel, { r: 0.5 }); m.at(0, 1, -7, () => { m.box(0, 0, 0, 32, 21, 0.9, S.steel, { r: 0.4 }); m.box(0, 1, 0.4, 30, 19, 0.4, S.screen, { r: 0 }); }, { x: -14 }); }); const x = -w / 2 + 14, z = -d / 2 + 14;
      m.cyl(x, h, z, 7.5, 1.6, S.dark); m.tube([[x, h + 1, z], [x + 3, h + 22, z], [x + 10, h + 40, z + 3]], 0.7, S.dark); m.at(x + 12, h + 34, z + 4, () => m.lathe(0, 0, 0, [[8.5, 0], [4, 10], [3.4, 10], [7.8, 0]], S.shade, 18), { z: 18 }); m.lathe(w / 2 - 12, h, -d / 2 + 14, [[0, 0], [4, 0], [4.2, 9.5], [3.6, 9.5], [3.4, 1], [0, 1]], S.pot, 14);
      if (seats !== 0) m.at(0, 0, d / 2 + 24, () => chair(m, S.wood2, S.cushB), { y: 189 });
    });
  },
  piano(m, { w, d, h }) { m.box(0, 8, -d / 2 + 18, w, h - 8, 36, S.dark, { r: 0.8 }); m.box(0, 60, 4, w, 14, d - 8, S.dark, { r: 1 }); m.box(0, 74, d / 2 - 14, w - 12, 1.6, 15, S.white, { r: 0.2 }); for (const a of [-1, 1]) m.box(a * (w / 2 - 4), 0, d / 2 - 12, 6, 62, 7, S.dark, { r: 0.8 }); m.box(0, 0, -4, w, 9, d - 24, S.dark, { r: 0.6 }); m.extra(() => m.at(0, 0, d / 2 + 26, () => { m.box(0, 46, 0, 60, 6, 32, S.fabric2, { r: 2.4, puff: [0, 1, 0] }); legs(m, 58, 32, 46, S.dark, 2, 5); })); },
  counter(m, it) { kitchen(m, it); },
  sink(m, it) { kitchen(m, it); const h = it.h, w = Math.min(56, it.w - 8); m.extra(() => { m.box(0, h - 0.3, 3, w, 0.7, 42, S.steel, { r: 0.2 }); m.box(0, h + 0.1, 5, w - 8, 0.5, 32, S.dark, { r: 0.2 }); m.tube([[0, h, -20], [0, h + 26, -20], [0, h + 32, -16], [0, h + 33, -9], [0, h + 29, -4], [0, h + 25, -3.5]], 1.2, S.metal, 9); }); },
  hob(m, it) { const { w, d, h } = it; kitchen(m, it, 1); m.box(0, 22, d / 2 - 1.6, Math.min(58, w - 2), 46, 1.4, S.dark, { r: 0.5 }); m.box(0, 62, d / 2 - 0.4, Math.min(48, w - 10), 1.6, 1.4, S.metal, { r: 0.6 }); m.extra(() => { m.box(0, h - 0.2, 1, Math.min(58, w - 2), 0.8, 50, S.dark, { r: 0.3 }); for (const a of [-1, 1]) for (const b of [-1, 1]) m.lathe(a * 14, h + 0.5, 1 + b * 12, [[0, 0], [8, 0], [8, 0.3], [6, 0.3], [0, 0.2]], S.steel, 20); m.lathe(-14, h + 0.8, -11, [[0, 0], [9, 0], [9.6, 2], [9.6, 13], [9, 13], [8.8, 1], [0, 1]], S.cushA, 22); m.cyl(-14, h + 13.6, -11, 9.8, 1.4, S.cushA, 8, 22); }); },
  fridge(m, { w, d, h }) { m.box(0, 1, -2, w, h - 1, d - 5, S.white, { r: 1.4 }); m.box(0, 0, -4, w - 6, 2, d - 14, S.dark, { r: 0.2 }); m.box(0, 3, d / 2 - 3.6, w - 0.6, h * 0.33, 3, S.white, { r: 1.2 }); m.box(0, h * 0.36, d / 2 - 3.6, w - 0.6, h * 0.635, 3, S.white, { r: 1.2 }); m.box(-w / 2 + 5, h * 0.42, d / 2 - 1, 1.6, h * 0.28, 2, S.metal, { r: 0.7 }); m.box(-w / 2 + 5, h * 0.2, d / 2 - 1, 1.6, h * 0.13, 2, S.metal, { r: 0.7 }); },
  island(m, { w, d, h }) { m.box(0, 0, 0, w - 8, 8, d - 10, S.dark, { r: 0.2 }); m.box(0, 7, 0, w - 3, h - 11, d - 4, S.door, { r: 0.5 }); front(m, w - 6, h - 16, d - 5, 9, Math.max(2, Math.round(w / 50)), S.door, { low: 1 }); m.box(0, h - 4, 0, w, 4, d, S.stone, { r: 0.8 }); m.extra(() => bowl(m, h)); },
  washer(m, { w, d, h }) { m.box(0, 0, -1, w, h, d - 2, S.white, { r: 1.4 }); m.at(0, h * 0.46, d / 2 - 2.2, () => { m.lathe(0, 0, 0, [[0, 0], [19, 0], [19, 1.4], [15, 2.2], [14, 1.4], [0, 1.2]], S.steel, 26); m.lathe(0, 0.9, 0, [[0, 0], [13.6, 0], [13, 0.7], [0, 0.6]], S.dark, 26); }, { x: 90 }); m.box(0, h - 13, d / 2 - 2, w - 4, 9, 1, S.steel, { r: 0.4 }); },
  lamp(m, { h }) { const r = 19; m.cyl(0, 0, 0, r * 0.72, 2, S.metal, r * 0.7, 26); m.cyl(0, 1.6, 0, 1, h - 30, S.metal, 1, 10); m.lathe(0, h - 32, 0, [[r, 0], [r * 0.72, 32], [r * 0.69, 32], [r * 0.97, 0.4]], S.shade, 30); m.lathe(0, h - 26, 0, [[0, 0], [4, 3], [5, 8], [3, 12], [0, 13]], S.shade, 12); },
  plant(m, { w, d, h }) {
    const r = Math.min(w, d) / 2, ph = Math.min(38, h * 0.3), pr = Math.min(r * 0.72, 19), R = rnd(Math.round(h * 3 + w)); m.lathe(0, 0, 0, [[0, 0], [pr * 0.72, 0], [pr * 0.98, ph * 0.5], [pr, ph], [pr * 0.9, ph], [pr * 0.86, ph * 0.86], [0, ph * 0.86]], S.pot, 26);
    if (h < 70) { for (let i = 0; i < 16; i++) m.at(0, ph * 0.8, 0, () => m.leaf((h - ph) * (0.8 + R() * 0.3), 9, 0.35, S.leaf), { y: i * 137.5, x: -58 + (i % 4) * 14 }); return; }
    for (let q = 0; q < 3; q++) {
      const a = q * 2.1 + 0.4, lean = r * 0.42, H = (h - ph) * [0.92, 0.72, 0.52][q], P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([Math.cos(a) * lean * t * t + Math.sin(t * 5 + q) * 1.2, ph * 0.8 + H * t, Math.sin(a) * lean * t * t]); } m.tube(P, [1.5, 1.4, 1.2, 1.1, 1, 0.8, 0.5], S.wood2, 6); const n = Math.round(H / 7);
      for (let i = 1; i <= n; i++) { const t = 0.24 + 0.76 * i / n, k = t * 6, j = Math.min(5, Math.floor(k)), f = k - j, c = P[j].map((v, u) => v + (P[j + 1][u] - v) * f), l = Math.min(r, 33) * (1.05 - 0.45 * t) * (0.85 + R() * 0.3), tip = -46 + 26 * (1 - t) + R() * 14; m.at(c[0], c[1], c[2], () => m.leaf(l, l * 0.5, 0.42, S.leaf), { y: i * 137.5 + q * 50, x: tip }); }
    }
  },
  /* a Christmas tree: a stand, a trunk, tiers of branches that hang a little, balls and a star */
  xmas(m, { w, d, h }) {
    const r = Math.min(w, d) / 2, foot = Math.max(5, h * 0.07), R = rnd(Math.round(h * 7 + w)), n = clampN(Math.round(h / 21), 5, 13), H = h - foot; m.lathe(0, 0, 0, [[0, 0], [r * 0.34, 0], [r * 0.3, foot * 0.45], [r * 0.1, foot * 0.6], [0, foot * 0.6]], S.wood2, 22); m.cyl(0, 0, 0, Math.max(1.8, r * 0.06), foot + H * 0.3, S.wood2, Math.max(1.2, r * 0.04), 10);
    for (let k = 0; k < n; k++) { const t = k / n, y = foot + H * t, q = r * (1 - t) * (0.98 + R() * 0.05) + 1.5, up = H / n * 1.75, drop = Math.min(foot * 0.7, H / n * 0.32); m.lathe(0, y - drop, 0, [[0, drop * 0.9], [q * 0.55, drop * 0.5], [q, 0], [q * 0.97, drop * 0.55], [q * 0.62, drop + up * 0.3], [q * 0.28, drop + up * 0.68], [0, Math.min(drop + up, h - y + drop - 1)]], S.leaf, 24);
      const m2 = Math.max(7, Math.round(q * 0.42)); for (let i = 0; i < m2; i++) m.at(0, y + drop * 0.4, 0, () => m.at(0, 0, q * 0.62, () => m.leaf(Math.max(4, q * 0.5), Math.max(3, q * 0.26), 0.25, S.leaf), { x: 74 }), { y: (i + R()) * 360 / m2 }); }
    m.extra(() => { for (let i = 0; i < Math.round(h / 7); i++) { const t = 0.05 + 0.85 * R(), a = i * 137.5 * Math.PI / 180, q = r * (1 - t) * 0.94 + 1, s = 2.1 + R() * 1.2; m.lathe(Math.sin(a) * q, foot + H * t - s, Math.cos(a) * q, [[0, 0], [s * 0.72, s * 0.3], [s, s], [s * 0.72, s * 1.7], [0, s * 2]], i % 3 ? S.cushA : S.metal, 8); } m.lathe(0, h - 7, 0, [[0, 0], [2.6, 3], [0, 7]], S.metal, 5); });
  },
  thing(m, o) { BUILD.other(m, o); },
  rug(m, { w, d, h }) { m.box(0, 0, 0, w, h, d, S.rug, { r: Math.min(0.4, h / 3) }); },
  shoes(m, { w, d, h }) { const k = Math.max(2, Math.round(h / 45)), q = (h - 8) / k; m.box(0, 0, -1.4, w, h, d - 2.8, S.door, { r: 0.6 }); for (let j = 0; j < k; j++) { m.box(0, 4 + q * j, d / 2 - 1.9, w - 3, q - 1, 1.6, S.door, { r: 0.4 }); m.box(0, 4 + q * (j + 0.86), d / 2 - 0.7, 16, 1.2, 1.4, S.metal, { r: 0.4 }); } m.extra(() => vase(m, w * 0.28, h, 0, 18, rnd(8))); },
  coat(m, { w, d, h }) { const b = -d / 2; m.box(0, h - 26, b + 1.4, w, 26, 2, S.wood, { r: 0.5 }); const n = Math.max(3, Math.round(w / 16)); for (let i = 0; i < n; i++) { const x = -w / 2 + w * (i + 0.5) / n; m.tube([[x, h - 18, b + 2], [x, h - 19, b + 8], [x, h - 16, b + 9]], 0.8, S.metal, 6); } m.box(0, 0, 0, w, 4, d, S.wood, { r: 0.8 }); m.box(-w / 2 + 2, 0, b + 1.4, 3, h - 20, 2, S.woodV); m.box(w / 2 - 2, 0, b + 1.4, 3, h - 20, 2, S.woodV); m.box(-w * 0.18, h - 118, b + 11, Math.min(34, w * 0.5), 100, 12, S.fabric, { r: 5, puff: [0, 0, 3] }); m.box(w * 0.26, h - 82, b + 10, Math.min(24, w * 0.34), 64, 9, S.cushA, { r: 4, puff: [0, 0, 2] }); },
  wc(m, { w, d, h }) { m.box(0, 36, -d / 2 + 9, w, h - 36, 17, S.ceramic, { r: 3 }); m.lathe(0, 0, d / 2 - w / 2 - 2, [[0, 0], [w * 0.3, 0], [w * 0.3, 14], [w * 0.47, 34], [w * 0.49, 40], [w * 0.46, 42], [0, 42]], S.ceramic, 26); m.box(0, 14, -4, w * 0.62, 26, d * 0.5, S.ceramic, { r: 4 }); },
  basin(m, { w, d, h }) { m.box(0, 28, -1, w - 2, h - 42, d - 4, S.wood, { r: 0.8 }); front(m, w - 6, h - 48, d - 6, 31, w > 70 ? 2 : 1, S.wood, { rows: 1 }); m.box(0, h - 14, 0, w, 14, d, S.ceramic, { r: 3 }); legs(m, w - 6, d - 6, 29, S.metal, 1.4, 4); m.extra(() => { m.box(0, h - 0.4, 3, w * 0.6, 0.8, d * 0.52, S.steel, { r: 0.3 }); m.tube([[0, h, -d / 2 + 8], [0, h + 14, -d / 2 + 8], [0, h + 16, -d / 2 + 14], [0, h + 14, -d / 2 + 19]], 1.1, S.metal, 8); m.box(0, h + 32, -d / 2 + 1.6, w * 0.8, 76, 2, S.steel, { r: 0.8 }); }); },
  bath(m, { w, d, h }) { m.box(0, 0, 0, w, h, d, S.ceramic, { r: 4 }); m.extra(() => { m.box(0, h - 0.6, 0, w - 16, 1, d - 14, S.steel, { r: 0.4 }); m.tube([[w / 2 - 9, h, -d / 4], [w / 2 - 9, h + 13, -d / 4], [w / 2 - 20, h + 14, -d / 4]], 1.2, S.metal, 8); }); },
  shower(m, { w, d, h }) { m.box(0, 0, 0, w, 5, d, S.ceramic, { r: 1.2 }); for (const a of [-1, 1]) m.box(a * (w / 2 - 1), 5, d / 2 - 1, 2, h - 5, 2, S.metal, { r: 0.3 }); m.box(0, h - 3, d / 2 - 1, w, 3, 2, S.metal, { r: 0.3 }); m.box(0, 6, d / 2 - 1, w - 4, h - 10, 0.6, S.glass, { r: 0 }); m.tube([[0, 95, -d / 2 + 4], [0, h - 4, -d / 2 + 4], [0, h - 2, -d / 2 + 16], [0, h - 4, -d / 2 + 26]], 1.1, S.metal, 8); m.cyl(0, h - 8, -d / 2 + 26, 10, 1.4, S.metal, 10, 22); },
  chair(m) { chair(m); },
  /* any other thing: a plain chest that says nothing it does not know */
  other(m, { w, d, h }) { m.box(0, 0, 0, w, h, d, S.wood, { r: Math.min(2, w / 6, d / 6, h / 6), seg: 2 }); }
};
function clampN(v, a, b) { return v < a ? a : v > b ? b : v; }
BUILD.single = BUILD.bed; BUILD.shelf = BUILD.bookcase;
more(BUILD, { rnd, legs, pillow, vase, books, front, chair, bowl, around, seat, chairs });

export const KNOWN = Object.keys(BUILD);
export function furniture(it, bare) {
  const m = new Mesh(); (BUILD[it.kind] || BUILD.other)(m, it); m.fit(it.w, it.h, it.d); const up = upOf(it); if (up) for (let k = 1; k < m.p.length; k += 3) m.p[k] += up; // what hangs, hangs at its height
  if (bare && m.loose.includes(1)) { const map = [], q = new Mesh(); m.s.forEach((s, k) => { if (m.loose[k]) return; map[k] = q.s.length; for (let i = 0; i < 3; i++) { q.p.push(m.p[3 * k + i]); q.n.push(m.n[3 * k + i]); } q.s.push(s); }); for (let i = 0; i < m.i.length; i += 3) if (map[m.i[i]] !== undefined) q.i.push(map[m.i[i]], map[m.i[i + 1]], map[m.i[i + 2]]); return q.done(); }
  return m.done();
}
export const meshKey = (it, bare) => [it.kind, it.w, it.d, it.h, it.seats === undefined ? '' : it.seats, upOf(it), it.slide ? 1 : 0, it.round ? 1 : 0, it.inch || 0, it.flip ? 1 : 0, bare ? 1 : 0].join('_');
