// What stands in the room and nobody has a word for. The finder (things.js) knows furniture; a Christmas tree, a pile of boxes, a covered bicycle it does not.
//   rest(views, items, room, W, base) → items      the same list, with the Christmas trees ('xmas') and the unnamed things ('thing') that the distances show
// A thing is a piece of the picture that stands clearly before the walls, begins near the floor and ends below the ceiling, with a jump in the distance at its sides. Its size is measured, only its back is
// a guess. Nothing small, nothing doubtful: a thing that is not there is worse than one that is missing.
import { make } from './catalog.js';
import { inside } from './geom.js';
import { FLOOR, CEIL } from './scan-geo.js';
import { ray } from './view.js';

const RAD = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, cut = (L, q) => L[clamp(q * L.length | 0, 0, L.length - 1)], sorted = L => L.sort((a, b) => a - b), r2 = v => Math.round(v * 100) / 100;
/* names that never are such a thing: what is outside, glass, doors, curtains, mirrors, people, stairs, lamps under the ceiling, pictures */
const NEVER = new Uint8Array(256); for (const l of [2, 6, 8, 11, 12, 13, 14, 16, 18, 21, 22, 26, 27, 40, 53, 58, 59, 60, 63, 82, 85, 96, 109, 121, 126, 134]) NEVER[l] = 1; for (let l = 0; l < 256; l++) if (FLOOR[l] || CEIL[l]) NEVER[l] = 1;
const GREEN = new Uint8Array(256); for (const l of [4, 9, 17, 66, 72]) GREEN[l] = 1;
export const REST = { off: 20, far: 0.045, part: 0.016, tall: 45, wide: 200, high: 230, jump: 1.1, sure: 0.42, on: 1 };

/** the dots of a picture in the room, every second one */
function look(v, pix, room, W) {
  const st = Math.max(1, Math.round(v.dw / 200)), nx = Math.floor(v.dw / st), ny = Math.floor(v.dh / st), n = nx * ny, F = { nx, ny, n, z: new Float32Array(n), X: new Float32Array(3 * n), l: new Uint8Array(n), off: new Float32Array(n), g: new Uint8Array(n) };
  for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) {
    const u = (k * st + 0.5) / v.dw, w = (j * st + 0.5) / v.dh, z = v.dep[j * st * v.dw + k * st], d = ray(v, u, w), x = v.p[0] + d[0] * z, y = v.p[1] + d[1] * z; F.z[i] = z; F.X[3 * i] = x; F.X[3 * i + 1] = y; F.X[3 * i + 2] = v.p[2] + d[2] * z; F.l[i] = v.lab[Math.min(v.H - 1, w * v.H | 0) * v.W + Math.min(v.W - 1, u * v.W | 0)];
    let off = 1e9; if (!(z > 20) || !inside(room.poly, x, y)) off = -1; else for (const q of W) { const s = (x - q.a[0]) * q.t[0] + (y - q.a[1]) * q.t[1]; if (s > -10 && s < q.len + 10) { const e = (x - q.a[0]) * q.n[0] + (y - q.a[1]) * q.n[1]; if (e > -5) off = Math.min(off, e); } } F.off[i] = off;
    if (pix) { const p = 4 * (clamp(w * pix.h | 0, 0, pix.h - 1) * pix.w + clamp(u * pix.w | 0, 0, pix.w - 1)), r = pix.data[p], g = pix.data[p + 1], b = pix.data[p + 2]; if (g > 1.06 * r && g > 1.1 * b && g > 14) F.g[i] = 1; }
  } return F;
}
/** pieces of the picture that hang together, also in depth */
function pieces(F, may) {
  const id = new Int32Array(F.n).fill(-1), out = []; for (let s = 0; s < F.n; s++) { if (id[s] >= 0 || !may(s)) continue; const k = out.length, L = [s]; id[s] = k; for (let q = 0; q < L.length; q++) { const i = L[q], x = i % F.nx, z = F.z[i]; for (const j of [x > 0 ? i - 1 : -1, x < F.nx - 1 ? i + 1 : -1, i - F.nx, i + F.nx]) if (j >= 0 && j < F.n && id[j] < 0 && Math.abs(F.z[j] - z) < 0.05 * z + 2 && may(j)) { id[j] = k; L.push(j); } } out.push(L); } return { L: out, id };
}
const frame = (F, L) => { let a = 1e9, b = 1e9, c = -1, d = -1; for (const i of L) { const x = i % F.nx, y = i / F.nx | 0; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a / F.nx, b / F.ny, (c + 1) / F.nx, (d + 1) / F.ny]; };
/** at its left, right and upper edge: how often does the distance jump away behind it? */
function free(F, L, id, k) { const E = [[0, 0], [0, 0], [0, 0]]; for (const i of L) { const x = i % F.nx, z = F.z[i]; [[x > 2 ? i - 1 : -1, x > 3 ? i - 3 : -1], [x < F.nx - 3 ? i + 1 : -1, x < F.nx - 4 ? i + 3 : -1], [i - F.nx, i - 3 * F.nx]].forEach(([a, b], e) => { if (a < 0 || b < 0 || id[a] === k) return; E[e][1]++; if (F.z[b] > REST.jump * z || CEIL[F.l[b]]) E[e][0]++; }); } return E.map(([a, b]) => b > 2 ? a / b : 0); }
const plan = q => { const a = (q.r || 0) * RAD, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)); return [(c * q.w + s * q.d) / 2, (s * q.w + c * q.d) / 2]; }, near = (q, x, y, m) => { const [a, b] = plan(q); return Math.abs(x - q.x) < a + m && Math.abs(y - q.y) < b + m; };
/** one box over the other in the picture */
const shared = (a, b) => { const w = Math.min(a[2], b[2]) - Math.max(a[0], b[0]), h = Math.min(a[3], b[3]) - Math.max(a[1], b[1]); return w > 0 && h > 0 ? w * h : 0; }, area = a => (a[2] - a[0]) * (a[3] - a[1]);

/** a cone: how wide it is low down and near its top, seen from the lens. → { x, y, r, h } or null */
function cone(F, v, L, room) {
  const p = v.p, P = L.map(i => [F.X[3 * i], F.X[3 * i + 1], F.X[3 * i + 2]]), Z = sorted(P.map(q => q[2])), top = cut(Z, 0.985), low = Math.max(0, cut(Z, 0.02)), box = frame(F, L); if (top < 75 || top - low < 60) return null;
  const mx = P.reduce((s, q) => s + q[0], 0) / P.length, my = P.reduce((s, q) => s + q[1], 0) / P.length, l = Math.hypot(mx - p[0], my - p[1]) || 1, ax = (mx - p[0]) / l, ay = (my - p[1]) / l, side = q => (q[0] - p[0]) * ay - (q[1] - p[1]) * ax, deep = q => (q[0] - p[0]) * ax + (q[1] - p[1]) * ay;
  const at = (a, b) => { const S = sorted(P.filter(q => q[2] >= low + a * (top - low) && q[2] < low + b * (top - low)).map(side)); return S.length < 6 ? null : { w: cut(S, 0.95) - cut(S, 0.05), m: (cut(S, 0.95) + cut(S, 0.05)) / 2 }; }, B = [[0, 0.25], [0.25, 0.5], [0.5, 0.75], [0.75, 1]].map(q => at(...q)); if (B.some(b => !b)) return null;
  const wide = Math.max(B[0].w, B[1].w); if (wide < 30 || wide > 230 || box[1] < 0.012 && B[3].w > 0.9 * wide) return null; const open = box[1] < 0.012, slim = B[3].w / wide; if (open ? !(B[2].w < 0.93 * wide && B[3].w < 0.86 * wide) : !(slim < 0.62 && B[2].w < 0.88 * wide)) return null;
  const rows = new Map(); for (const i of L) { const x = i % F.nx, y = i / F.nx | 0, e = rows.get(y); if (!e) rows.set(y, [x, x]); else { if (x < e[0]) e[0] = x; if (x > e[1]) e[1] = x; } } const RW = sorted([...rows.values()].map(e => e[1] - e[0] + 1)), du = cut(RW, 0.975) / F.nx, zf = cut(sorted(L.map(i => F.z[i])), 0.06), kk = clamp(du / 2 / v.fx, 0.01, 0.4), line = kk * zf / (1 - kk); // its outline is as far away as its trunk
  const cutL = box[0] < 0.012, cutR = box[2] > 0.988, S = sorted(P.filter(q => q[2] < low + 0.5 * (top - low)).map(side)), tip = open ? (cut(S, 0.05) + cut(S, 0.95)) / 2 : B[3].m, half = cutL && !cutR ? cut(S, 0.96) - tip : cutR && !cutL ? tip - cut(S, 0.04) : wide / 2 * 1.02, r = clamp(cutL || cutR ? Math.max(half, line) : line, 18, 110), D = sorted(P.filter(q => q[2] < low + 0.5 * (top - low)).map(deep)), axis = D.length ? cut(D, 0.06) + r : l + r / 2;
  const T = P.filter(q => q[2] > low + 0.8 * (top - low)).map(deep), tipD = T.length > 5 && !open ? cut(sorted(T), 0.5) + 0.12 * r : axis, dd = 0.5 * axis + 0.5 * clamp(tipD, axis - r, axis + r), h = open ? Math.max(top, clamp(top + r * (B[3].w / wide), top, room.h - 5)) : top;
  return { x: p[0] + ax * dd + ay * tip, y: p[1] + ay * dd - ax * tip, r, h: clamp(h, 60, room.h - 3), box, cut: cutL || cutR || open, n: L.length };
}
/** a plain box along the walls through the dots, its back as deep as such a front lets one expect */
function chest(F, v, L, room, W, base) {
  const a = base * RAD, ca = Math.cos(a), sa = Math.sin(a), U = [], V = [], Z = []; for (const i of L) { const x = F.X[3 * i], y = F.X[3 * i + 1]; U.push(x * ca + y * sa); V.push(y * ca - x * sa); Z.push(F.X[3 * i + 2]); } for (const q of [U, V, Z]) sorted(q);
  let u0 = cut(U, 0.04), u1 = cut(U, 0.96), v0 = cut(V, 0.04), v1 = cut(V, 0.96); const p = [v.p[0] * ca + v.p[1] * sa, v.p[1] * ca - v.p[0] * sa], top = cut(Z, 0.97), low = cut(Z, 0.03), box = frame(F, L), away = [(u0 + u1) / 2 - p[0], (v0 + v1) / 2 - p[1]], along = Math.abs(away[0]) > Math.abs(away[1]) ? 0 : 1, seen = [u1 - u0, v1 - v0];
  /* the side that looks away from the lens is not seen: at least 0.6 of the front's width, at most 60 cm, up to the wall when that is near */ const front = seen[1 - along], want = clamp(0.6 * front, 25, 60), grow = Math.max(0, want - seen[along]); if (along === 0) { if (away[0] > 0) u1 += grow; else u0 -= grow; } else if (away[1] > 0) v1 += grow; else v0 -= grow;
  const w = u1 - u0, d = v1 - v0, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2; return { x: cu * ca - cv * sa, y: cu * sa + cv * ca, w, d, r: base, h: top, low, box, seen, along, n: L.length };
}
/** nothing sticks in a wall, and what nearly touches one stands at it */
function settle(q, W) { for (let n = 0; n < 2; n++) for (const w of W) { const on = (q.x - w.a[0]) * w.t[0] + (q.y - w.a[1]) * w.t[1]; if (on < 0 || on > w.len) continue; const [a, b] = plan(q), e = (q.x - w.a[0]) * w.n[0] + (q.y - w.a[1]) * w.n[1] - Math.abs(w.n[0]) * a - Math.abs(w.n[1]) * b; if (e < 1 && e > -90 || e < 14 && e > 1 && !n) { q.x -= w.n[0] * (e - 1); q.y -= w.n[1] * (e - 1); } } }

export function rest(views, items, room, W, base) {
  if (!REST.on) return items; const more = items.more, out = items.out, trees = [], loose = [];
  views.forEach(({ v, pix }, vi) => {
    if (!v.dep || !v.lab) return; const F = look(v, pix, room, W), lim = i => F.off[i] > REST.off + REST.far * F.z[i];
    /* trees: green by its name or by its colour */
    { const may = i => F.z[i] > 20 && (GREEN[F.l[i]] || F.off[i] > 8 && F.g[i] && !FLOOR[F.l[i]] && !CEIL[F.l[i]] && F.l[i] !== 8) && F.X[3 * i + 2] > 3; const { L } = pieces(F, may);
      for (const l of L) { if (l.length < REST.part * F.n) continue; let g = 0, own = 0; for (const i of l) { if (GREEN[F.l[i]]) g++; if (F.off[i] > 8) own++; } if (own < 0.6 * l.length) continue; /* the rest stands behind the walls: a tree in the garden */ const c = cone(F, v, l, room); if (!c) continue; if (g < 0.12 * l.length && c.h < 110) continue; trees.push({ ...c, vi, sure: clamp(0.5 + 0.35 * g / l.length + (c.cut ? 0 : 0.1), 0, 0.92) }); } }
    /* and everything else that stands free and has no name yet */
    { const known = i => { const x = F.X[3 * i], y = F.X[3 * i + 1], z = F.X[3 * i + 2]; return items.some(q => near(q, x, y, 22) && z < (q.up || 0) + q.h + 25) || trees.some(t => t.vi === vi && Math.hypot(t.x - x, t.y - y) < t.r + 25); }, all = new Uint8Array(F.n); for (let i = 0; i < F.n; i++) all[i] = !NEVER[F.l[i]] && lim(i) && F.X[3 * i + 2] > 12 && F.X[3 * i + 2] < room.h - 12 && !known(i) ? 1 : 0;
      const { L, id } = pieces(F, i => all[i] === 1); L.forEach((l, k) => { if (l.length < REST.part * 1.3 * F.n) return; const c = chest(F, v, l, room, W, base); if (REST.say) REST.say.push([c.box.map(r2).join(' '), 'size', c.w | 0, c.d | 0, c.h | 0, 'low', c.low | 0, 'free', free(F, l, id, k).map(r2).join(' '), 'fills', r2(l.length / area(c.box) / F.n)].join(' ')); if (c.h < REST.tall || c.low > 70 || Math.max(c.w, c.d) > REST.wide || Math.min(c.w, c.d) < 14 || c.seen[1 - c.along] < 22 || l.length < 0.3 * area(c.box) * F.n) return; if (c.h > Math.min(room.h - 40, REST.high)) return; /* that is a piece of wall */
        const f = free(F, l, id, k), n = f.filter(e => e > 0.5).length; if (n < 2) return; /* a frame of a known thing over most of it: that thing once more */ if (items.some(q => q.vi === vi && q.box && shared(q.box, c.box) > 0.6 * area(c.box))) return; loose.push({ ...c, vi, sure: clamp(0.3 + 0.1 * n, 0, 0.55) }); }); }
  });
  let keep = items; const best = L => { const K = []; for (const t of L.sort((a, b) => b.sure * Math.sqrt(b.n) - a.sure * Math.sqrt(a.n))) if (!K.some(k => Math.hypot(k.x - t.x, k.y - t.y) < 0.6 * ((k.r2 || k.r || 40) + (t.r2 || t.r || 40)) + 25)) K.push(t); return K; };
  for (const t of best(trees)) { /* what the finder made of the same tree goes */ keep = keep.filter(q => { const one = q.vi === t.vi && q.box, s = one ? shared(q.box, t.box) : 0, green = q.kind === 'plant' || q.kind === 'lamp'; return !(green && (near(q, t.x, t.y, t.r) || s > 0.5 * area(q.box || t.box)) || one && s > 0.6 * area(q.box) && s > 0.45 * area(t.box) || Math.hypot(q.x - t.x, q.y - t.y) < 0.6 * t.r && q.h > 60 && !['sofa', 'bed', 'single'].includes(q.kind)); });
    const q = { x: t.x, y: t.y, r: 0, w: 2 * t.r, d: 2 * t.r }; settle(q, W); const e = Math.round((t.cut ? 0.3 : 0.2) * 2 * t.r); keep.push(Object.assign(make('xmas', { x: r2(q.x), y: r2(q.y), w: Math.round(clamp(2 * t.r, 30, 220)), d: Math.round(clamp(2 * t.r, 30, 220)), h: Math.round(clamp(t.h, 40, 300)) }), { box: t.box.map(r2), vi: t.vi, sure: r2(t.sure), col: '', seen: { w: t.cut ? 0.7 : 1, d: t.cut ? 0.7 : 1, h: t.box[1] < 0.012 ? 0.6 : 1 }, err: { w: e, d: e, h: Math.round(0.12 * t.h), at: 22 }, score: t.sure })); if (more) for (let k = more.length; k--;) if (more[k].vi === t.vi && more[k].box && shared(more[k].box, t.box) > 0.7 * area(more[k].box)) more.splice(k, 1); }
  for (const c of best(loose.map(c => ({ ...c, r2: Math.max(c.w, c.d) / 2 })))) { if (keep.some(q => q.kind === 'xmas' && near(q, c.x, c.y, 20))) continue; const q = { x: c.x, y: c.y, r: c.r, w: c.w, d: c.d }; settle(q, W); if (!inside(room.poly, q.x, q.y)) continue; keep.push(Object.assign(make('thing', { x: r2(q.x), y: r2(q.y), r: Math.round(q.r) % 360, w: Math.round(clamp(q.w, 10, 400)), d: Math.round(clamp(q.d, 10, 300)), h: Math.round(clamp(c.h, 10, room.h - 5)) }), { box: c.box.map(r2), vi: c.vi, sure: r2(c.sure), col: '', seen: { w: c.along ? 1 : 0.3, d: c.along ? 0.3 : 1, h: 1 }, err: { w: Math.round(0.25 * q.w), d: Math.round(0.4 * q.d), h: Math.round(0.1 * c.h), at: 25 }, score: c.sure })); }
  if (keep !== items) { keep.more = more; keep.out = out; } return keep;
}
