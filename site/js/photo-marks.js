// The measurements drawn on the photo: the edges of the room with their lengths, every thing as a thin box that stands on the floor, doors and windows on their walls.
// Used by the photo under the finger (photo-room.js) and by the picture to send (photo-sheet.js), so both always say the same.
//   plot(v, G) → M     what is seen of G = { poly, h, openings, items } in the view v (view.js), in places [u, v] of the photo. Slow enough to keep, quick enough for a finger
//   paint(c, M, V, o)  draws it. V turns dots of the photo into dots of the drawing: { s, px([x, y]) }
//   where(M, V, x, y)  what lies under a finger
import { to, ahead, deep } from './view.js';
import { walls, onWall, corners, clamp } from './geom.js';
import { flat, upOf } from './catalog.js';
import { NUM } from './draw.js';

/* only what lies on the floor has no height of its own to show; a curtain has no depth worth a word */
export const lies = g => flat(g) && !upOf(g) && g.h < 12;
const NEAR = 14, YELLOW = '#FFCE1F', INK = '#1B1A12', DARK = 'rgba(20,34,31,.78)', PAPER = '#FCFAF4';

/* ---------- lines of the room in the photo ---------- */
/** the part of the line A–B that the photo shows: { a, b, ka, kb } with ka, kb = where on the line it begins and ends (0 to 1), or null */
export function line(v, A, B) {
  const P = k => A.map((q, i) => q + (B[i] - q) * k); let ka = 0, kb = 1; const s = ahead(v, ...A), t = ahead(v, ...B); if (s < NEAR && t < NEAR) return null; if (s < NEAR) ka = (NEAR - s) / (t - s); if (t < NEAR) kb = (NEAR - s) / (t - s);
  const a = to(v, ...P(ka)), b = to(v, ...P(kb)); if (!a || !b) return null; const d = [b[0] - a[0], b[1] - a[1]]; let e = 0, f = 1; for (const [p, q] of [[-d[0], a[0]], [d[0], 1 - a[0]], [-d[1], a[1]], [d[1], 1 - a[1]]]) { if (Math.abs(p) < 1e-12) { if (q < 0) return null; continue; } const r = q / p; if (p < 0) { if (r > e) e = r; } else if (r < f) f = r; } if (e >= f) return null;
  // halfway on the paper is not halfway in the room
  const za = ahead(v, ...P(ka)), zb = ahead(v, ...P(kb)), back = q => { const w = q / zb / ((1 - q) / za + q / zb); return ka + (kb - ka) * w; }, at = q => [a[0] + d[0] * q, a[1] + d[1] * q]; return { a: at(e), b: at(f), ka: back(e), kb: back(f) };
}
/** which parts of a line nothing stands in front of: [[from, to, free]] in parts of what the photo shows */
function runs(v, A, B, l, slack = 0.86) {
  if (!v.dep) return [[0, 1, true]]; const n = 26, out = []; const P = k => A.map((q, i) => q + (B[i] - q) * k), za = ahead(v, ...P(l.ka)), zb = ahead(v, ...P(l.kb));
  for (let i = 0; i < n; i++) { const q = (i + 0.5) / n, z = 1 / ((1 - q) / za + q / zb), u = l.a[0] + (l.b[0] - l.a[0]) * q, w = l.a[1] + (l.b[1] - l.a[1]) * q, free = deep(v, clamp(u, 0, 1), clamp(w, 0, 1))[0] > z * slack - 8, o = out[out.length - 1]; if (o && o[2] === free) o[1] = (i + 1) / n; else out.push([i / n, (i + 1) / n, free]); }
  // a crumb between two equal parts is noise
  for (let i = out.length - 2; i > 0; i--) if (out[i][1] - out[i][0] < 0.08) { out[i - 1][1] = out[i + 1][1]; out.splice(i, 2); } return out;
}
const longest = R => R.filter(r => r[2]).sort((p, q) => q[1] - q[0] - p[1] + p[0])[0] || [0.3, 0.7, false];
const size = (v, l) => Math.hypot((l.b[0] - l.a[0]) * v.w, (l.b[1] - l.a[1]) * v.h) / Math.max(v.w, v.h);
function mark(v, A, B, more) { const l = line(v, A, B); if (!l) return null; const R = runs(v, A, B, l), best = longest(R), free = R.reduce((s, r) => s + (r[2] ? r[1] - r[0] : 0), 0); return { ...l, A, B, runs: R, best, free, long: size(v, l), whole: (l.ka < 0.004 ? 1 : 0) + (l.kb > 0.996 ? 1 : 0), ...more }; }
// how well a line is suited to carry its length: long, free, both ends in the picture
const worth = m => m.long * (0.3 + 0.7 * m.free) * [0.72, 0.9, 1.2][m.whole];

/** which lengths of the room are written on the photo: { key, i (wall) } → the edge that shows it best */
function lengths(v, G, E) {
  /* a wall that shows both its corners but neither floor nor ceiling is measured across its middle */
  const n = G.poly.length, W = walls(G.poly), across = i => { if (E.some(e => e.up === false && e.i === i && e.whole === 2)) return []; const w = W[i]; if ((v.p[0] - w.a[0]) * w.n[0] + (v.p[1] - w.a[1]) * w.n[1] < 5) return []; return [0.35, 0.5, 0.65, 0.8].map(k => mark(v, [...w.a, G.h * k], [...w.b, G.h * k], { up: false, i, z: G.h * k, mid: true })).filter(m => m && m.whole === 2 && m.free > 0.4).map(m => ({ ...m, free: m.free * 0.8 })).sort((p, q) => worth(q) - worth(p)).slice(0, 1); };
  E = [...E, ...W.flatMap((_, i) => across(i))]; const out = [], cand = (list, key, i) => { const b = list.filter(Boolean).sort((p, q) => worth(q) - worth(p))[0]; if (b && b.long > 0.07) out.push({ ...b, key, i: i ?? b.i }); };
  if (n === 4) for (const k of [0, 1]) cand(E.filter(e => e.up === false && e.i % 2 === k), k ? 'w' : 'l'); else { const seen = E.filter(e => e.up === false).sort((p, q) => worth(q) - worth(p)), had = new Set(); for (const e of seen) { if (had.has(e.i) || out.length > 3 || e.long < 0.09) continue; had.add(e.i); out.push({ ...e, key: 's' }); } }
  // the height: the corner that shows it best, or a plain place of a wall when no corner is in the picture
  let H = E.filter(e => e.up); if (!H.some(e => e.whole === 2 && e.free > 0.5)) { for (const w of W) for (const t of [0.12, 0.3, 0.5, 0.7, 0.88]) { const p = onWall(w, w.len * t), m = mark(v, [...p, 0], [...p, G.h], { up: true, i: w.i, mid: true }); if (m && m.whole === 2) { m.free *= 0.85; H.push(m); } } } cand(H, 'h', -1);
  return out;
}

/* ---------- things and openings ---------- */
const FACE = [[0, 1], [1, 2], [2, 3], [3, 0]]; // back, right, front, left of a piece that looks down the plan
function hull(P) { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (P.length < 3) return P; const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = L => { const h = []; for (const p of L) { while (h.length > 1 && c(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; }; return [...half(P), ...half(P.reverse())]; }
/** a shape of the room in the photo, cut off just before the lens */
function sheet(v, L) { const z = p => ahead(v, ...p) - NEAR, o = []; L.forEach((p, i) => { const r = L[(i + 1) % L.length], a = z(p), b = z(r); if (a >= 0) o.push(p); if (a * b < 0) { const k = a / (a - b); o.push(p.map((q, j) => q + (r[j] - q) * k)); } }); return o.map(p => to(v, ...p)).filter(Boolean); }
export function box(v, it) {
  const C = corners(it), z0 = upOf(it), floor = lies(it), z1 = z0 + (floor ? 0 : it.h), [cx, cy, cz] = v.p, seen = FACE.map(([i, j]) => { const a = C[i], b = C[j]; return (cx - a[0]) * (b[1] - a[1]) - (cy - a[1]) * (b[0] - a[0]) > 0; }), top = cz > z1, low = !floor && cz < z0, E = [];
  if (floor) FACE.forEach(([i, j], k) => E.push([[...C[i], z0], [...C[j], z0], k % 2 ? 'd' : 'w', true])); else {
    FACE.forEach(([i, j], k) => { const what = k % 2 ? 'd' : 'w'; if (seen[k] || low) E.push([[...C[i], z0], [...C[j], z0], what, seen[k]]); if (seen[k] || top) E.push([[...C[i], z1], [...C[j], z1], what, seen[k]]); });
    for (let i = 0; i < 4; i++) if (seen[i] || seen[(i + 3) % 4]) E.push([[...C[i], z0], [...C[i], z1], 'h', seen[i] && seen[(i + 3) % 4]]);
  }
  const edges = E.map(([A, B, what, front]) => { const l = line(v, A, B); return l && { ...l, A, B, what, front, low: A[2] === z0 && B[2] === z0, long: size(v, l), runs: runs(v, A, B, l, 0.72) }; }).filter(Boolean), all = [], P = z => C.map(p => [...p, z]);
  for (const f of [P(z0), P(z1), ...FACE.map(([i, j]) => [[...C[i], z0], [...C[j], z0], [...C[j], z1], [...C[i], z1]])]) all.push(...sheet(v, f));
  return { edges, foot: sheet(v, P(z0)), shape: hull(all), C, z0, z1, seen, top };
}
const inside = (P, x, y) => { let k = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) k = !k; return k; };
const bound = (P, w = 1, h = 1) => { const X = P.map(p => clamp(p[0], 0, 1) * w), Y = P.map(p => clamp(p[1], 0, 1) * h); return [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)]; };

export function plot(v, G) {
  const n = G.poly.length, E = []; for (let i = 0; i < n; i++) { const a = G.poly[i], b = G.poly[(i + 1) % n]; for (const z of [0, G.h]) { const m = mark(v, [...a, z], [...b, z], { up: false, i, z }); if (m) E.push(m); } const m = mark(v, [...a, 0], [...a, G.h], { up: true, i }); if (m) E.push(m); }
  const things = G.items.map(it => { const b = box(v, it); if (b.shape.length < 3) return null; const r = bound(b.shape), area = (r[2] - r[0]) * (r[3] - r[1]); return area < 0.0012 ? null : { id: it.id, kind: it.kind, sure: it.sure ?? 0.7, r, area, far: Math.hypot(it.x - v.p[0], it.y - v.p[1]), ...b }; }).filter(Boolean);
  const W = walls(G.poly), holes = G.openings.map(o => { const w = W[o.wall]; if (!w) return null; const a = onWall(w, o.at), b = onWall(w, o.at + o.w), y0 = o.sill || 0, y1 = y0 + o.h, Q = [[...a, y0], [...b, y0], [...b, y1], [...a, y1]], shape = sheet(v, Q); if (shape.length < 3 || (v.p[0] - w.a[0]) * w.n[0] + (v.p[1] - w.a[1]) * w.n[1] < 5) return null; const r = bound(shape), area = (r[2] - r[0]) * (r[3] - r[1]); if (area < 0.0015) return null; const edges = Q.map((A, i) => { const B = Q[(i + 1) % 4], l = line(v, A, B); return l && { ...l, A, B, what: i % 2 ? 'h' : 'w', low: i === 0, long: size(v, l), runs: runs(v, A, B, l) }; }).filter(Boolean); return { id: o.id, kind: o.kind, sill: y0, shape, edges, r, area }; }).filter(Boolean);
  // a door behind a wardrobe is known from the plan but not seen: nothing is written there
  return { v, w: v.w, h: v.h, edges: E, dims: lengths(v, G, E), things, holes: holes.filter(o => !v.dep || o.edges.some(e => e.runs.some(r => r[2] && r[1] - r[0] > 0.3))) };
}

/* ---------- drawing ---------- */
const seg = (c, a, b) => { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, at = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
function shape(c, P) { c.beginPath(); P.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); }
/** a thin line with a dark rim, so that it is seen on white walls and on dark ones. What something stands in front of is only hinted at */
function thin(c, e, P, u, col, wide = 1.6) { const a = P(e.a), b = P(e.b); for (const [w, s] of [[wide + 2.2, 'rgba(20,34,31,.5)'], [wide, col]]) { c.lineWidth = w * u; c.strokeStyle = s; for (const [f, t, free] of e.runs) { c.globalAlpha = free ? 1 : 0.28; seg(c, at(a, b, f), at(a, b, t)); } } c.globalAlpha = 1; }
/** a line of measurement: arrows where it ends, fading out where the photo ends */
export function ruler(c, a, b, u, { ca, cb, runs, wide = 3, col = YELLOW } = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) return; const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-d[1], d[0]], tip = Math.min(12 * u, L * 0.3), R = runs || [[0, 1, true]]; c.lineCap = 'butt';
  for (const [w, s] of [[wide + 3, DARK], [wide, col]]) { c.lineWidth = w * u; c.strokeStyle = s; for (const [f, t, free] of R) { const x = Math.max(f * L, ca ? 0 : tip * 0.7), y = Math.min(t * L, cb ? L : L - tip * 0.7); if (y <= x) continue; c.globalAlpha = free ? 1 : 0.5; c.setLineDash(free ? [] : [5 * u, 5 * u]); seg(c, [a[0] + d[0] * x, a[1] + d[1] * x], [a[0] + d[0] * y, a[1] + d[1] * y]); } c.setLineDash([]); c.globalAlpha = 1; }
  const head = (p, s) => { const w = tip * 0.46; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + s * d[0] * tip + n[0] * w, p[1] + s * d[1] * tip + n[1] * w); c.lineTo(p[0] + s * d[0] * tip - n[0] * w, p[1] + s * d[1] * tip - n[1] * w); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 3 * u; c.strokeStyle = DARK; c.stroke(); c.fillStyle = col; c.fill(); }; if (!ca) head(a, 1); if (!cb) head(b, -1);
}
/** the size of a small plate with one or two lines of text */
function measure(c, L, u, big) { let w = 0; L.forEach((s, i) => { c.font = font(i, L.length, u, big); w = Math.max(w, c.measureText(s).width); }); return [w + 13 * u, (L.length > 1 ? 34 : big ? 24 : 21) * u]; }
const font = (i, n, u, big) => n > 1 ? (i ? `700 ${13.5 * u}px ${NUM}` : `600 ${13.5 * u}px ${NUM}`) : `700 ${(big ? 17 : 14) * u}px ${NUM}`;
function plate(c, b, L, u, col, big) { const [x, y, w, h] = b; c.save(); c.shadowColor = 'rgba(12,26,23,.45)'; c.shadowBlur = 5 * u; c.shadowOffsetY = 1.2 * u; c.fillStyle = col; c.beginPath(); const r = 3 * u; c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); c.fill(); c.shadowColor = 'transparent'; c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; L.forEach((s, i) => { c.font = font(i, L.length, u, big); c.fillText(s, x + w / 2, L.length > 1 ? y + (14.5 + i * 14.5) * u : y + h / 2 + (big ? 6 : 5) * u); }); c.restore(); }
const over = (p, q, m) => p[0] < q[0] + q[2] + m && q[0] < p[0] + p[2] + m && p[1] < q[1] + q[3] + m && q[1] < p[1] + p[3] + m;
/** where the number of a line may stand: on the line, or beside it when the line is so short that it would vanish under its own number */
function along(c, T, a, b, u, k) {
  const [w, h] = measure(c, T, u, true), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, tight = L < Math.abs(dx) * w + Math.abs(dy) * h + 46 * u, off = Math.abs(dy) * w / 2 + Math.abs(dx) * h / 2 + 11 * u, m = at(a, b, 0.5);
  return [...[0, 0.16, -0.16, 0.3, -0.3, 0.42, -0.42].map((e, i) => [...at(a, b, clamp(k + e, 0.06, 0.94)), i + (tight ? 9 : 0)]), ...[1, -1].map((s, i) => [m[0] - dy * off * s, m[1] + dx * off * s, i + (tight ? 0 : 12)])];
}
/** does a line run through a rectangle? */
function crosses(a, b, r, m) { const x0 = r[0] - m, y0 = r[1] - m, x1 = r[0] + r[2] + m, y1 = r[1] + r[3] + m; let s = 0, t = 1; const d = [b[0] - a[0], b[1] - a[1]]; for (const [p, q] of [[-d[0], a[0] - x0], [d[0], x1 - a[0]], [-d[1], a[1] - y0], [d[1], y1 - a[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; } const k = q / p; if (p < 0) s = Math.max(s, k); else t = Math.min(t, k); } return s < t; }

/** Draws the marks. o = { u: one screen dot, sel: { t: 'dim' | 'item' | 'open' | 'line', … } or null, word(kind), num(cm), long(cm), room: the numbers to write (they may be corrected ones),
    lines: [{ id, a, b, text }], keepOut: [[x, y, w, h]] where buttons lie, max: how many plates at most, quiet: no plates (under the magnifier) }. → the plates: [{ ref, box }], for the finger */
export function paint(c, M, V, o) {
  const u = o.u || 1, P = p => V.px([p[0] * M.w, p[1] * M.h]), S = o.sel, tags = (o.keepOut || []).map(box => ({ ref: null, box })), room = o.room, W = walls(room.poly), frame = [...V.px([0, 0]), M.w * V.s, M.h * V.s], view = o.view || frame, x0 = Math.max(frame[0], view[0]) + 4 * u, y0 = Math.max(frame[1], view[1]) + 4 * u, x1 = Math.min(frame[0] + frame[2], view[0] + view[2]) - 4 * u, y1 = Math.min(frame[1] + frame[3], view[1] + view[3]) - 4 * u;
  c.save(); c.beginPath(); c.rect(...frame); c.clip(); c.lineCap = 'round'; c.lineJoin = 'round'; const alone = S && S.t !== 'line', it = alone && S.t === 'item' ? M.things.find(q => q.id === S.id) : null, hole = alone && S.t === 'open' ? M.holes.find(q => q.id === S.id) : null, lines = o.lines || [], only = o.mode === 'lines';
  // the edges of the room
  const soft = it || hole || only; c.globalAlpha = 1; for (const e of M.edges) { if (!soft && M.dims.some(d => d.A === e.A)) continue; if (soft) { c.globalAlpha = 0.5; c.lineWidth = u; c.strokeStyle = PAPER; seg(c, P(e.a), P(e.b)); c.globalAlpha = 1; } else thin(c, e, P, u, PAPER, 1.3); }
  // the light over everything else goes down a little when one thing is chosen
  if ((it || hole) && !o.quiet) { c.save(); c.beginPath(); c.rect(...frame); const s = (it || hole).shape.map(P); s.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = 'rgba(12,24,21,.42)'; c.fill('evenodd'); c.restore(); }
  const put = (L, spots, ref, col, big, keep) => { // the first place where nothing else is; keep: rather over a line than not at all
    const [w, h] = measure(c, L, u, big); let best = null, cost = 1e9; for (const [x, y, extra = 0] of spots) { const b = [clamp(x - w / 2, x0, Math.max(x0, x1 - w)), clamp(y - h / 2, y0, Math.max(y0, y1 - h)), w, h], away = Math.hypot(b[0] + w / 2 - x, b[1] + h / 2 - y); if (tags.some(t => over(t.box, b, 3 * u)) || away > 46 * u) continue; let k = extra + away * 0.6; for (const l of blocks) if (l.id !== (ref.id || ref.key + ref.i) && crosses(l.a, l.b, b, 1.5 * u)) k += 30; for (const d of dots) if (d.id !== ref.id && over([d.x - 7 * u, d.y - 7 * u, 14 * u, 14 * u], b, 0)) k += 12; if (k < cost) { cost = k; best = b; } }
    if (!best || cost > 45 && !keep) return false; tags.push({ ref, box: best }); plates.push([best, L, u, col, big]); return true; }, plates = [], blocks = [], dots = [];
  const dimText = d => d.key === 'h' ? (o.unsure && o.unsure(-1) ? '~' : '') + o.long(room.h) : (d.i >= 0 && o.unsure && o.unsure(d.i) ? '~' : '') + o.long(W[d.i] ? W[d.i].len : 0);
  // boxes and openings
  const list = it || hole || only ? [] : M.things.slice().sort((p, q) => q.far - p.far); if (!it && !hole && !only) for (const q of M.holes) { for (const e of q.edges) thin(c, e, P, u, '#BFE9FF', 1.5); }
  for (const q of list) for (const e of q.edges) thin(c, e, P, u, PAPER, 1.5);
  if (!it && !hole && !only) for (const d of M.dims) { const a = P(d.a), b = P(d.b); ruler(c, a, b, u, { ca: d.ka > 0.004, cb: d.kb < 0.996, runs: d.runs, wide: S && S.t === 'dim' && S.key === d.key && S.i === d.i ? 5 : 3 }); blocks.push({ a, b, id: d.key + d.i }); }
  if (it || hole) single(c, M, it || hole, P, u, o, put, room);
  for (const l of lines) { const a = P(l.a), b = P(l.b), on = S && S.t === 'line' && S.id === l.id; if ((it || hole)) continue; ruler(c, a, b, u, { wide: on ? 4 : 3, col: on ? YELLOW : '#FFE58A' }); blocks.push({ a, b, id: l.id }); }
  if (o.quiet) { c.restore(); return []; }
  // the numbers: first the person's own lengths, then the room, then the things, the largest first
  for (const l of lines) { if (it || hole) break; const a = P(l.a), b = P(l.b); put([l.text], [...along(c, [l.text], a, b, u, 0.5), [b[0], b[1] + 30 * u, 14], [a[0], a[1] - 30 * u, 14]], { t: 'line', id: l.id }, YELLOW, true, true); }
  if (!it && !hole && !only) {
    for (const d of M.dims) { const a = P(d.a), b = P(d.b), k = (d.best[0] + d.best[1]) / 2, T = [dimText(d)]; put(T, along(c, T, a, b, u, k), { t: 'dim', key: d.key, i: d.i }, YELLOW, true, true); }
    const ref = q => ({ t: M.holes.includes(q) ? 'open' : 'item', id: q.id }), all = [...M.things.map(q => [q, q.area * (0.35 + q.sure)]), ...M.holes.map(q => [q, q.area * 0.8])].filter(([q]) => q.r[2] - q.r[0] > 0.03).sort((p, q) => q[1] - p[1]), max = (o.max || 6) - M.dims.length + 1;
    for (const [q] of all) { const c2 = middle(q); dots.push({ id: q.id, x: P(c2)[0], y: P(c2)[1] }); } let n = 0; for (const [q] of all) {
      const e = [q.r[0] * M.w, q.r[1] * M.h, q.r[2] * M.w, q.r[3] * M.h], a = V.px([e[0], e[1]]), b = V.px([e[2], e[3]]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2, R = ref(q), g = (R.t === 'open' ? room.openings : room.items).find(z => z.id === q.id); if (!g) continue; const L = [o.word(q.kind) + (R.t === 'item' && o.ask ? o.ask(g) : ''), (R.t === 'item' && o.rough && o.rough(g) ? '~' : '') + (R.t === 'open' ? `${o.num(g.w)} × ${o.num(g.h)}` : lies(g) ? `${o.num(g.w)} × ${o.num(g.d)}` : g.kind === 'curtain' || g.kind === 'mirror' ? `${o.num(g.w)} × ${o.num(g.h)}` : `${o.num(g.w)} × ${o.num(g.d)} × ${o.num(g.h)}`)];
      const S1 = q.shape.map(P), near = M.things.filter(z => z !== q && (z.far ?? 0) < (q.far ?? 1e9) - 5).map(z => z.shape.map(P)), spots = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) { const X = a[0] + (b[0] - a[0]) * (i + 0.5) / 7, Y = a[1] + (b[1] - a[1]) * (j + 0.5) / 7; if (inside(S1, X, Y)) spots.push([X, Y, Math.hypot(X - cx, Y - cy) * 0.09 / u + near.filter(z => inside(z, X, Y)).length * 16]); }
      const done = n < max && put(L, spots.length ? spots : [[cx, cy, 0]], R, PAPER, false); if (done) { n++; dots.splice(dots.findIndex(d => d.id === q.id), 1); }
    }
    // what has no plate shows that it can be touched
    for (const d of dots) if (!tags.some(t => over(t.box, [d.x - 6 * u, d.y - 6 * u, 12 * u, 12 * u], 0))) { c.beginPath(); c.arc(d.x, d.y, 6.5 * u, 0, 7); c.fillStyle = DARK; c.fill(); c.beginPath(); c.arc(d.x, d.y, 4 * u, 0, 7); c.fillStyle = PAPER; c.fill(); }
  }
  for (const p of plates) plate(c, ...p); c.restore(); return tags;
}
export const middle = q => { const r = q.r; return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2]; };
/** one thing alone, every size at its own edge */
function single(c, M, q, P, u, o, put, room) {
  const g = (q.sill === undefined ? room.items : room.openings).find(z => z.id === q.id); if (!g) return; if (q.foot && q.foot.length > 2) { shape(c, q.foot.map(P)); c.fillStyle = 'rgba(255,206,31,.22)'; c.fill(); } for (const e of q.edges) thin(c, e, P, u, YELLOW, 2.2); if (o.quiet) return;
  const mid = P(middle(q)), pick = what => q.edges.filter(e => e.what === what).map(e => ({ e, s: e.long * (e.low ? 1.25 : 1) * (e.front ? 1.15 : 1) * (what === 'h' ? 1 + 0.3 * Math.abs(P(e.a)[0] - mid[0]) / 60 : 1) })).sort((a, b) => b.s - a.s);
  for (const what of ['w', 'd', 'h']) { if (!(g[what] > 0) || what === 'd' && g.kind === 'curtain') continue; /* the best edge whose number finds a free place */ for (const k of pick(what).filter((k, i, L) => k.s > L[0].s * 0.3)) { const a = P(k.e.a), b = P(k.e.b), m = at(a, b, 0.5), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L]; if (n[0] * (m[0] - mid[0]) + n[1] * (m[1] - mid[1]) < 0) n = n.map(z => -z); const f = d => [m[0] + n[0] * d * u, m[1] + n[1] * d * u]; if (!put([(q.sill === undefined && o.rough && o.rough(g, what) ? '~' : '') + o.num(g[what])], [[...f(20)], [...f(34), 2], [...m, 4], [...f(-24), 6], [a[0] + n[0] * 22 * u, a[1] + n[1] * 22 * u, 7], [b[0] + n[0] * 22 * u, b[1] + n[1] * 22 * u, 7]], { t: 'size', what }, YELLOW, true, true)) continue; ruler(c, a, b, u, { ca: k.e.ka > 0.004, cb: k.e.kb < 0.996 }); break; } }
}

/** what lies under a finger, in dots of the drawing: a plate first, then the smallest thing, then a line of the room */
export function where(M, V, x, y, tags = [], reach = 20) {
  const t = tags.find(t => t.ref && x > t.box[0] - 5 && x < t.box[0] + t.box[2] + 5 && y > t.box[1] - 7 && y < t.box[1] + t.box[3] + 7); if (t) return t.ref; const P = p => V.px([p[0] * M.w, p[1] * M.h]), near = (a, b) => { const p = P(a), q = P(b), dx = q[0] - p[0], dy = q[1] - p[1], k = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(p[0] + dx * k - x, p[1] + dy * k - y); };
  const d = M.dims.map(d => [near(d.a, d.b), d]).sort((p, q) => p[0] - q[0])[0]; if (d && d[0] < 9) return { t: 'dim', key: d[1].key, i: d[1].i };
  const L = [...M.things.map(q => ({ t: 'item', id: q.id, q })), ...M.holes.map(q => ({ t: 'open', id: q.id, q }))].filter(o => inside(o.q.shape.map(P), x, y)).sort((p, q) => p.q.area - q.q.area); if (L.length) return { t: L[0].t, id: L[0].id }; return d && d[0] < reach ? { t: 'dim', key: d[1].key, i: d[1].i } : null;
}
