/* From boxes in a photo to furniture on the floor. Plain sums, no page, no picture: works in a worker and in node.
     settle(found, draft) → items for the room, each with guess: true
       found: [{ kind, score, box: [x, y, w, h], low?: [[x, y] ...], desk? }] in dots of the photo, low = lower edge of the thing; draft: { poly, h, openings, sides, cam: { M, eye, img } }
     as(q, kind, draft) → the item for one box when the person says what it is;  near(kind) → kinds a thing may be instead, nearest first;  plusMinus(item) → cm;  floorAt(cam, px, py, up = 0) → [x, y] on the floor (or at a height) under a dot, or null;  frame(cam, item) → its box in the photo
   How: the camera is known, so a block of furniture has one box in the photo. For every kind it may be, every direction the walls allow, against a wall and free on the floor, the block is
   moved and stretched (Levenberg-Marquardt) until its box fits; how common such a size is and whether such a piece stands at a wall count too. The best block wins. Then all pieces together: doubles out, chairs turned to their table, nothing overlapping. */
import { RAD, clamp, walls, onWall, facing, toWorld, toLocal, bounds, inside, corners, overlap, outside, angleDiff, turn, front, dist } from './geom.js';
import { KINDS, make, parts, role, mayShare, upOf } from './catalog.js';
import { pushIn, doorHit, isDoor } from './fit.js';
import { rayFrom, solve } from './three/base.js';

/* what a thing may be, and what it costs before looking: 0 = the usual case */
const MAY = {
  sofa: { sofa: 0, armchair: 2, corner: 1 }, bed: { bed: 0, single: 0.8 }, dining: { dining: 0, coffee: 0, round: 2, side: 1.5, desk: 2 }, chair: { chair: 0, office: 2, armchair: 1.6, stool: 4 }, plant: { plant: 0 },
  fridge: { fridge: 0, usfridge: 1 }, hob: { hob: 0, oven: 1.5 }, wc: { wc: 0 }, bench: { bench: 0, coffee: 2 }
};
/* what a person may have meant instead; the rest of the catalogue follows by likeness */
const LIKE = {
  sofa: ['corner', 'armchair', 'sofabed', 'bed', 'bench'], corner: ['sofa', 'sofabed', 'bed', 'armchair'], armchair: ['chair', 'recliner', 'pouf', 'sofa', 'office'], bed: ['single', 'sofabed', 'sofa', 'bunk'], single: ['bed', 'kidbed', 'sofa', 'crib', 'bunk'], dining: ['round', 'desk', 'coffee', 'oval', 'console', 'island'], round: ['dining', 'side', 'coffee', 'bistro'], coffee: ['side', 'pouf', 'bench', 'tv', 'dining'], side: ['night', 'coffee', 'pouf', 'plant'], desk: ['dining', 'console', 'dresser', 'vanity', 'cornerdesk'],
  chair: ['armchair', 'stool', 'office', 'highchair', 'pouf'], office: ['chair', 'armchair', 'stool'], stool: ['chair', 'side', 'pouf', 'plant'], plant: ['xmas', 'lamp', 'side', 'coat', 'speaker'], xmas: ['plant', 'lamp', 'coat'], thing: ['wardrobe', 'dresser', 'shelf', 'speaker', 'xmas', 'plant', 'night'], tv: ['sideboard', 'walltv', 'console', 'coffee'], walltv: ['tv', 'mirror', 'wallshelf', 'aircon'], fridge: ['usfridge', 'wardrobe', 'oven', 'shelf'], usfridge: ['fridge', 'wardrobe', 'vitrine'], hob: ['oven', 'counter', 'washer', 'dishwasher'], oven: ['fridge', 'hob', 'wardrobe'], sink: ['counter', 'basin', 'hob'], basin: ['sink', 'doublebasin', 'washer'], wc: ['bidet', 'chair', 'washer'], bench: ['coffee', 'shoes', 'tv', 'toybox'],
  wardrobe: ['bookcase', 'fridge', 'vitrine', 'dresser', 'hallunit'], bookcase: ['shelf', 'vitrine', 'wardrobe'], sideboard: ['tv', 'dresser', 'console', 'shoes'], dresser: ['sideboard', 'night', 'desk'], shelf: ['bookcase', 'dresser', 'shoes'], console: ['desk', 'sideboard', 'radiator'], lamp: ['plant', 'coat', 'speaker'], pouf: ['side', 'coffee', 'armchair'], night: ['side', 'dresser', 'pouf']
};
export const near = kind => { const K = KINDS[kind] || KINDS.other, a = LIKE[kind] || [], size = k => Math.abs(Math.log(KINDS[k].w[2] / K.w[2])) + Math.abs(Math.log(KINDS[k].d[2] / K.d[2])) + Math.abs(Math.log(KINDS[k].h[2] / K.h[2])); return a.concat(Object.keys(KINDS).filter(k => k !== kind && k !== 'other' && !a.includes(k) && !KINDS[k].sky && !K.flat === !KINDS[k].flat && (KINDS[k].g === K.g || KINDS[k].role === K.role)).sort((p, q) => size(p) - size(q))); };

/* ---- the block in the photo ---- */
/* the front of a piece is lower than its back (the seat, the mattress), and what stands on the floor is narrower than the widest part (the pot of a plant) */
const FRONT = { sofa: 0.72, corner: 0.72, sofabed: 0.72, armchair: 0.72, bed: 0.56, single: 0.56, chair: 0.56, office: 0.5, wc: 0.55 }, BASE = { plant: 0.5, lamp: 0.7, round: 0.8, side: 0.85, office: 0.9 }, RING = Array.from({ length: 10 }, (_, i) => [Math.cos(i * Math.PI / 5) / 2, Math.sin(i * Math.PI / 5) / 2]), BOX = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
/* → { l, t, r, b, base: [[x, y] ...] } in dots; what lies behind the camera is cut off */
function view(cam, it) {
  const M = cam.M, [W, H] = cam.img, up = upOf(it), f = FRONT[it.kind] || 1, g = BASE[it.kind] || 1, o = { l: 1e9, t: 1e9, r: -1e9, b: -1e9, base: [] }, disc = KINDS[it.kind].disc && it.kind !== 'pouf';
  for (const q of parts(it)) {
    const R = disc ? RING : BOX, n = R.length, c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD), P = []; for (let k = 0; k < 2; k++) for (const [a, b] of R) { const lx = a * q.w * (k ? 1 : g), ly = b * q.d * (k ? 1 : g), X = q.x + lx * c - ly * s, Z = q.y + lx * s + ly * c, Y = up + (k ? it.h * (b > 0 ? f : 1) : 0); P.push([M[0] * X + M[4] * Y + M[8] * Z + M[12], M[1] * X + M[5] * Y + M[9] * Z + M[13], M[3] * X + M[7] * Y + M[11] * Z + M[15]]); }
    const put = (p, low) => { const x = (p[0] / p[2] * 0.5 + 0.5) * W, y = (0.5 - p[1] / p[2] * 0.5) * H; if (x < o.l) o.l = x; if (x > o.r) o.r = x; if (y < o.t) o.t = y; if (y > o.b) o.b = y; if (low) o.base.push([x, y]); return [x, y]; }, N = 15;
    if (P.every(p => p[2] > N)) { P.forEach((p, i) => put(p, i < n)); o.base.push(null); }
    else { const E = []; for (let i = 0; i < n; i++) E.push([i, (i + 1) % n, 1], [n + i, n + (i + 1) % n, 0], [i, n + i, 0]); for (const [a, b, low] of E) { let p = P[a], e = P[b]; if (p[2] <= N && e[2] <= N) continue; if (p[2] <= N || e[2] <= N) { const t = (N - p[2]) / (e[2] - p[2]), m = [0, 1, 2].map(i => p[i] + (e[i] - p[i]) * t); if (p[2] <= N) p = m; else e = m; } put(p, low); put(e, low); if (low) o.base.push(null); } }
  } return o;
}
export const frame = (cam, it) => { const v = view(cam, it); return [v.l, v.t, v.r - v.l, v.b - v.t]; };
/* how low the block reaches at this column of the photo */
function floorLine(base, x) { let y = -1e9, s = 0; for (let i = 0; i < base.length; i++) { if (base[i] !== null) continue; const n = i - s; for (let k = 0; k < n; k++) { const a = base[s + k], b = base[s + (k + 1) % n]; if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue; y = Math.max(y, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); } s = i + 1; } return y; }
export function floorAt(cam, px, py, up = 0) { const r = rayFrom(cam.M, px / cam.img[0] * 2 - 1, 1 - py / cam.img[1] * 2), t = (up - r.o[1]) / r.d[1]; return Number.isFinite(t) && t > 0 ? [r.o[0] + r.d[0] * t, r.o[2] + r.d[2] * t] : null; }

/* ---- one thing: the block that explains its box best ---- */
const spread = r => Math.max(0.1, Math.min(0.24, Math.log(r[1] / r[0]) / 4.5));
function fitOne(q, all, D) {
  const { cam, ws, room } = D, [W, H] = cam.img, [bx, by, bw, bh] = q.box, L = bx, T = by, R = bx + bw, B = by + bh, sx = Math.max(0.01 * W, 0.022 * bw), sy = Math.max(0.01 * H, 0.022 * bh), e = 0.012;
  /* an edge at the rim of the photo says only "at least so far"; one with something standing in front of it may in truth lie further out */
  const cut = { l: L < W * e, r: R > W * (1 - e), t: T < H * e, b: B > H * (1 - e) }, open = { l: 0, r: 0, b: 0 }; for (const o of all) { if (o === q || o.gone) continue; const [x, y, w, h] = o.box, xr = x + w, yb = y + h; if (yb < B - 0.02 * bh) continue; const ox = Math.min(R, xr) - Math.max(L, x), oy = Math.min(B, yb) - Math.max(T, y); if (yb > B + 0.03 * bh && y < B + 0.02 * H && ox > 0.25 * bw) open.b = Math.max(open.b, yb); if (oy > 0.4 * bh) { if (x < L + 0.02 * W && xr > L - 0.01 * W && xr < R) open.l = x + 1; if (xr > R - 0.02 * W && x < R + 0.01 * W && x > L) open.r = xr; } }
  const side = (v, at, s, no, free) => { let d = v - at; if (no) d = d * no > 0 ? 0 : d; if (free && (v - at) * (free - at) > 0) d = Math.abs(v - at) < Math.abs(free - at) ? d * 0.15 : d - (free - at) * 0.85; return d / s; };
  const mid = floorAt(cam, bx + bw / 2, B) || [0, 0], home = bounds(room.poly), middle = [(home[0] + home[2]) / 2, (home[1] + home[3]) / 2], best = [], low = q.low && q.low.length > 12 && !cut.b ? q.low : null;
  const wide = dist(floorAt(cam, L, B) || mid, floorAt(cam, R, B) || mid), dirs = [...new Set(ws.map(w => facing(w.n)))], M = !q.only && MAY[q.kind] || { [KINDS[q.kind] ? q.kind : 'other']: 0 };
  for (const kind in M) {
    const K = KINDS[kind], disc = !!K.disc, sw = spread(K.w), sd = spread(K.d), sh = spread(K.h), uw = kind === 'plant' ? 0.5 : 1, uh = kind === 'plant' ? 0.4 : 1, base = make(kind), before = M[kind] + (kind === 'corner' && !q.only && (cut.l || cut.r || cut.b) ? 1.2 : 0) + (q.kind !== 'dining' ? 0 : (kind === 'desk') === !!(q.beds || q.desk) ? -1.5 : kind === 'dining' || kind === 'round' || kind === 'desk' ? 1 : 0);
    /* p: [place along the wall] or [x, y], then width, depth, height as logs of "times the usual" */
    const item = (p, r, w) => { const k = w ? 1 : 2, a = Math.exp(clamp(p[k], -2, 2)), it = { ...base, r, w: K.w[2] * a, d: disc ? K.w[2] * a : K.d[2] * Math.exp(clamp(p[k + 1], -1, 1)), h: K.h[2] * Math.exp(clamp(p[k + (disc ? 1 : 2)], -2, 2)) }; if (w) [it.x, it.y] = onWall(w, p[0], it.d / 2 + 2); else { it.x = p[0]; it.y = p[1]; } return it; };
    const past = (v, [a, b]) => Math.max(0, Math.log(a / v), Math.log(v / b)) * 25;
    const wrong = (p, r, w) => {
      const it = item(p, r, w), v = view(cam, it), o = [side(clamp(v.l, 0, W), L, sx, cut.l && -1, open.l), side(clamp(v.r, 0, W), R, sx, cut.r && 1, open.r), side(clamp(v.t, 0, H), T, sy, cut.t && -1), side(clamp(v.b, 0, H), B, sy, cut.b && 1, open.b), Math.log(it.w / K.w[2]) / sw * uw, disc ? 0 : Math.log(it.d / K.d[2]) / sd * 1.3, Math.log(it.h / K.h[2]) / sh * uh, past(it.w, K.w), disc ? 0 : past(it.d, K.d), past(it.h, K.h)];
      let out = 0; for (const c of parts(it)) out = Math.max(out, ...ws.map(w => { if ((c.x - w.a[0]) * w.t[0] + (c.y - w.a[1]) * w.t[1] < -5 || (c.x - w.a[0]) * w.t[0] + (c.y - w.a[1]) * w.t[1] > w.len + 5) return 0; const f = front(c.r), a = Math.abs(w.n[0] * f[1] - w.n[1] * f[0]) * c.w / 2 + Math.abs(w.n[0] * f[0] + w.n[1] * f[1]) * c.d / 2, s = (c.x - w.a[0]) * w.n[0] + (c.y - w.a[1]) * w.n[1]; return s > -80 ? a - s : 0; })); o.push(Math.max(0, out) / 4, w ? Math.max(0, it.w / 2 - p[0], p[0] - w.len + it.w / 2) / 4 : 0);
      if (low) for (let i = 1; i < low.length - 1; i += 2) { const y = floorLine(v.base, low[i][0]), d = y < -1e8 ? 2 : (y - low[i][1]) / (sy * 1.6); o.push(0.42 * d / Math.sqrt(1 + d * d / 3)); } return o;
    };
    const cost = o => o.reduce((s, v) => s + v * v, 0), run = (p, r, w, extra) => {
      let o = wrong(p, r, w), c = cost(o), mu = 0.05; for (let n = 0; n < 16; n++) {
        const J = p.map((v, j) => { const e = j < (w ? 1 : 2) ? 0.5 : 0.01, y = p.slice(); y[j] += e; return wrong(y, r, w).map((u, i) => (u - o[i]) / e); }), A = J.map(a => J.map(b => a.reduce((s, v, i) => s + v * b[i], 0))), g = J.map(a => -a.reduce((s, v, i) => s + v * o[i], 0)); let ok = false;
        for (let k = 0; k < 6; k++) { const d = solve(A.map((row, i) => row.map((v, j) => i === j ? v * (1 + mu) + 1e-9 : v)), g); if (!d) break; const y = p.map((v, i) => v + d[i]), u = wrong(y, r, w), z = cost(u); if (z < c) { ok = c - z > 1e-3; p = y; o = u; c = z; mu = Math.max(1e-4, mu / 6); break; } mu *= 5; } if (!ok) break;
      }
      const it = item(p, r, w); let door = 0; for (const u of room.openings) if (isDoor(u)) for (const c of parts(it)) door = Math.max(door, doorHit(room, u, c, ws)); best.push({ it, wall: w ? w.i : -1, cost: c + before + extra + Math.min(3, door / 15), box: o.slice(0, 4).reduce((s, v) => s + v * v, 0) });
    };
    const back = [mid[0] - cam.eye[0], mid[1] - cam.eye[2]], far = Math.hypot(...back) || 1, flip = K.hand ? [false, true] : [false];
    for (const f of flip) for (const r of disc ? [0] : dirs) {
      base.flip = f || undefined; const fr = front(r), along = Math.abs(back[0] * fr[1] - back[1] * fr[0]) / far, s0 = [Math.log(clamp(wide * (along > 0.75 ? 1 : 0.8), K.w[0], K.w[1]) / K.w[2]), ...(disc ? [] : [0]), 0];
      if (K.back) ws.forEach(w => { if (Math.abs(angleDiff(facing(w.n), r)) > 1 || w.len < K.w[0]) return; const s = (mid[0] - w.a[0]) * w.t[0] + (mid[1] - w.a[1]) * w.t[1], g = (mid[0] - w.a[0]) * w.n[0] + (mid[1] - w.a[1]) * w.n[1]; if (g > K.d[1] * 2.2 + 60) return; run([clamp(s, K.w[0] / 2, w.len - K.w[0] / 2), ...s0], r, w, D.sides[w.i] && D.sides[w.i].seen === false ? 1 : 0); });
      /* free on the floor: rare for a sofa or a bed, usual for a table. An armchair looks into the room */
      const c = [mid[0] + back[0] / far * K.d[2] / 2, mid[1] + back[1] / far * K.d[2] / 2], look = (middle[0] - c[0]) * fr[0] + (middle[1] - c[1]) * fr[1], extra = K.back ? 7 : K.role === 'chair' || K.role === 'seat' ? 1.2 * (1 - look / (Math.hypot(middle[0] - c[0], middle[1] - c[1]) || 1)) : 0; run([c[0], c[1], ...s0], r, null, extra);
    }
  }
  return best.filter(b => Number.isFinite(b.cost)).sort((a, b) => a.cost - b.cost);
}

/* a screen hangs on a wall or stands on a board: its box gives the wall, the height and the inches */
function screen(q, D) {
  const { cam, ws, room } = D, [x, y, w, h] = q.box; let best = null;
  for (const u of ws) for (const off of [6, 22]) {
    const hit = (px, py) => { const r = rayFrom(cam.M, px / cam.img[0] * 2 - 1, 1 - py / cam.img[1] * 2), k = r.d[0] * u.n[0] + r.d[2] * u.n[1], t = (off - ((r.o[0] - u.a[0]) * u.n[0] + (r.o[2] - u.a[1]) * u.n[1])) / k; if (k > -0.05 || !(t > 0)) return null; const X = r.o[0] + r.d[0] * t, Z = r.o[2] + r.d[2] * t; return [(X - u.a[0]) * u.t[0] + (Z - u.a[1]) * u.t[1], r.o[1] + r.d[1] * t]; }, l = hit(x, y + h / 2), r = hit(x + w, y + h / 2), t = hit(x + w / 2, y), b = hit(x + w / 2, y + h); if (!l || !r || !t || !b) continue;
    const sw = Math.abs(r[0] - l[0]), sh = t[1] - b[1], at = (l[0] + r[0]) / 2, up = b[1], board = up < 78; if (board !== off > 10 || at < 0 || at > u.len || sh < 15 || sw < 30 || up < 15 || t[1] > room.h + 10) continue; const c = (Math.log(sh / sw / 0.565) / 0.2) ** 2 + (Math.log(sw / 118) / 0.35) ** 2 + Math.max(0, sw / 2 - at, at - u.len + sw / 2) / 8; if (!best || c < best.c) best = { c, u, at, up, sw, sh, board };
  } if (!best || best.c > 14) return null; const { u, sw } = best, wide = clamp((sw + best.sh / 0.5625) / 2, 45, 220), inch = Math.round(clamp(wide / 2.214, 19, 100)), it = best.board ? make('tv', { inch, w: Math.round(clamp(Math.max(wide * 1.15, 100), 60, Math.min(300, u.len))), h: Math.round(clamp(best.up, 30, 80)) }) : make('walltv', { w: Math.round(wide), h: Math.round(wide * 0.577), up: Math.round(best.up) }); it.r = facing(u.n); [it.x, it.y] = onWall(u, clamp(best.at, it.w / 2, Math.max(it.w / 2, u.len - it.w / 2)), it.d / 2); return { it, wall: u.i, cost: best.c, box: 0 };
}
/* a sink: its rim is about 87 cm high, and a wall is behind it */
function bowl(q, D) {
  const { cam, ws, room } = D, [x, y, w, h] = q.box, p = floorAt(cam, x + w / 2, y + h / 2, 87), a = floorAt(cam, x, y + h / 2, 87), b = floorAt(cam, x + w, y + h / 2, 87); if (!p || !a || !b) return null; let best = null; for (const u of ws) { const s = (p[0] - u.a[0]) * u.t[0] + (p[1] - u.a[1]) * u.t[1], g = (p[0] - u.a[0]) * u.n[0] + (p[1] - u.a[1]) * u.n[1]; if (s > 0 && s < u.len && g > -40 && g < 110 && (!best || Math.abs(g - 28) < best.g)) best = { g: Math.abs(g - 28), u, s }; } if (!best) return null;
  const it = q.kitchen ? make('sink', { w: 80 }) : make('basin', { w: Math.round(clamp(dist(a, b), 45, 100)) }); it.r = facing(best.u.n); [it.x, it.y] = onWall(best.u, clamp(best.s, it.w / 2, Math.max(it.w / 2, best.u.len - it.w / 2)), it.d / 2); return { it, wall: best.u.i, cost: best.g / 15, box: 0 };
}

/* the +- we show beside a width that came out of a photo. test/see-settle.mjs counts how often the true width lies inside it */
export const plusMinus = it => Math.max(10, Math.round(it.w * 0.15 / 5) * 5);

/* ---- all of them together ---- */
const both = (a, b) => { const w = Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]), h = Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]); if (w <= 0 || h <= 0) return [0, 0]; const s = w * h; return [s / (a[2] * a[3] + b[2] * b[3] - s), s / Math.min(a[2] * a[3], b[2] * b[3])]; };
const deep = (a, b) => { if (mayShare(a, b)) return 0; let m = 0; for (const p of parts(a)) for (const q of parts(b)) m = Math.max(m, overlap(p, q)); return m; };
/* a second look at each piece, now that the others are known: an armchair looks at the low table or the screen, the pieces of a kitchen share a wall */
function again(L, D) {
  const COOK = ['fridge', 'usfridge', 'hob', 'oven', 'sink'], b = bounds(D.room.poly), mid = { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2 };
  for (const f of L) { if (!f.all) continue; const k = f.it.kind, seat = role(f.it) === 'chair' || role(f.it) === 'seat', cook = COOK.includes(k); if (!seat && !cook) continue; let more;
    if (cook) { const n = {}; for (const o of L) if (o !== f && COOK.includes(o.it.kind) && o.wall >= 0) n[o.wall] = (n[o.wall] || 0) + 1; more = c => n[c.wall] ? -4 : 0; }
    else { const o = L.filter(o => o !== f && (o.it.kind === 'coffee' || role(o.it) === 'tv')).sort((p, q) => dist([p.it.x, p.it.y], [f.it.x, f.it.y]) - dist([q.it.x, q.it.y], [f.it.x, f.it.y]))[0]; if (!o) continue; more = c => { const v = front(c.it.r), x = o.it.x - c.it.x, y = o.it.y - c.it.y; return 2.5 * (1 - (v[0] * x + v[1] * y) / (Math.hypot(x, y) || 1)); }; }
    const w = f.all.map(c => [c.cost + more(c), c]).sort((a, b) => a[0] - b[0])[0][1]; Object.assign(f, { it: w.it, wall: w.wall, cost: w.cost, box: w.box }); }
}
export const settle = (found, draft) => place(found, draft).map(f => f.item);
/* one box again, now that the person said what it is; null when no such piece looks like that from here */
export function as(q, kind, draft) { const r = place([{ ...q, kind, only: true, score: 1 }], draft)[0]; return r && r.item.kind === kind ? r.item : null; }
/* the same with the box each piece came from: [{ item, from }] */
export function place(found, draft) {
  const cam = draft && draft.cam; if (!cam || !cam.M || !found || !found.length) return []; const room = { poly: draft.poly, h: draft.h || 270, openings: draft.openings || [], items: [] }, D = { cam, room, ws: walls(draft.poly), sides: draft.sides || [] }, bath = found.some(q => q.kind === 'wc'), cook = found.some(q => q.kind === 'fridge' || q.kind === 'hob');
  const beds = found.some(q => q.kind === 'bed') || ['bedroom', 'office', 'kids'].includes(draft.type), Q = found.filter(q => KINDS[q.kind] && q.box && q.box[2] > 3 && q.box[3] > 3).map(q => ({ ...q, score: q.score === undefined ? 1 : q.score, kitchen: cook || !bath && draft.type === 'kitchen', beds })).sort((a, b) => b.score - a.score);
  /* two boxes round one thing: the surer one stays */
  const like = k => ({ armchair: 'seat', chair: 'seat', sofa: 'seat', corner: 'seat', bed: 'seat', single: 'seat', bench: 'seat' }[k] || k); Q.forEach((q, i) => { for (let j = 0; j < i; j++) { const o = Q[j]; if (o.gone) continue; const [u, s] = both(o.box, q.box); if (like(o.kind) === like(q.kind) && (u > 0.5 || s > 0.85 && u > 0.2 && o.kind === q.kind) || u > 0.75) q.gone = true; } });
  const L = []; for (const q of Q) { if (q.gone) continue; let f = q.kind === 'tv' || q.kind === 'walltv' ? screen(q, D) : q.kind === 'sink' || q.kind === 'basin' ? bowl(q, D) : fitOne(q, Q, D); if (!f || Array.isArray(f) && !f.length) continue; if (Array.isArray(f)) { const all = f; f = all[0]; f.all = all; } if (f.box > 40 || f.cost > 60 || !inside(room.poly, f.it.x, f.it.y) && Math.max(...parts(f.it).map(p => outside(room.poly, D.ws, p))) > 40) continue; /* no block in this room looks like that: outside a window, on a shelf, or not there at all */ L.push({ ...f, q }); }
  again(L, D);
  /* what stands on something is not furniture on the floor: a pot on a table, a screen on a desk */
  const top = f => { const [x, y, w, h] = f.q.box, px = x + w / 2, py = y + h - 0.03 * h; return L.find(o => o !== f && !o.gone && o.it.h > 25 && role(o.it) !== 'seat' && (() => { const [a, b, c, d] = frame(cam, o.it); return px > a && px < a + c && py > b && y + h < b + d * 0.72 && h < d * 1.6 && (f.it.kind === 'plant' || role(f.it) === 'tv' && (role(o.it) === 'table' || role(o.it) === 'desk')); })()); };
  for (const f of L) { const t = top(f); if (t) { f.gone = true; if (role(f.it) === 'tv' && role(t.it) === 'table') t.it.kind = 'desk'; } }
  let P = L.filter(f => !f.gone); /* two of one kind on one spot */ P = P.filter((f, i) => !P.slice(0, i).some(o => like(o.it.kind) === like(f.it.kind) && deep(o.it, f.it) > 0.55 * Math.min(o.it.w, o.it.d, f.it.w, f.it.d)));
  /* chairs look at the table (or desk) they stand at */
  for (const f of P) if (role(f.it) === 'seat') { let t = null, m = 75; for (const o of P) if (role(o.it) === 'table' || role(o.it) === 'desk') { const l = toLocal(o.it, f.it.x, f.it.y), d = Math.hypot(Math.max(0, Math.abs(l[0]) - o.it.w / 2), Math.max(0, Math.abs(l[1]) - o.it.d / 2)); if (d < m) { m = d; t = { o, l }; } } if (t) { const { o, l } = t, a = Math.abs(l[0]), b = Math.abs(l[1]), W = o.it.w / 2, Z = o.it.d / 2, x = -Math.hypot(a - W - 12, Math.max(0, b - Z + 15)), y = -Math.hypot(b - Z - 12, Math.max(0, a - W + 15)); f.it.r = turn(KINDS[o.it.kind].disc ? Math.round(Math.atan2(l[0], -l[1]) / RAD) + o.it.r : o.it.r + (y >= x ? (l[1] > 0 ? 180 : 0) : l[0] > 0 ? 90 : 270)); f.at = o; } }
  for (const f of P) { const it = f.it; for (const k of ['w', 'd', 'h']) it[k] = Math.round(it[k]); const S = KINDS[it.kind].sizes; if (role(it) === 'bed' && S) { const s = S.reduce((a, b) => Math.abs(b[0] - it.w) < Math.abs(a[0] - it.w) ? b : a); if (Math.abs(s[0] - it.w) < 9) it.w = s[0]; if (Math.abs(s[1] - it.d) < 12) it.d = s[1]; } if (f.wall >= 0 && role(it) !== 'tv') { const w = D.ws[f.wall], s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1]; [it.x, it.y] = onWall(w, s, it.d / 2); } if (role(it) === 'table' || role(it) === 'desk') it.seats = 0; if (it.flip === undefined) delete it.flip; it.guess = true; }
  /* nothing in a wall, nothing in another piece: the smaller one makes way, what stands at a wall slides along it */
  const mass = f => f.it.w * f.it.d * (f.wall >= 0 ? 2 : 1), shift = (f, v) => { if (f.wall >= 0) { const t = D.ws[f.wall].t, k = v[0] * t[0] + v[1] * t[1]; v = [t[0] * k, t[1] * k]; } f.it.x += v[0]; f.it.y += v[1]; };
  for (const f of P) pushIn(room, f.it, D.ws);
  for (let n = 0; n < 40; n++) { let bad = 0; for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) { const a = P[i], b = P[j]; if (mayShare(a.it, b.it)) continue; for (const p of parts(a.it)) for (const q of parts(b.it)) { const m = overlap(p, q); if (m < 0.06) continue; bad++; /* the shortest way out */ let v = null, l = 1e9; for (const z of [p, q]) for (const r of [0, 90]) { const f = front(z.r + r), A = corners(p).map(c => c[0] * f[0] + c[1] * f[1]), B = corners(q).map(c => c[0] * f[0] + c[1] * f[1]), up = Math.max(...B) - Math.min(...A), dn = Math.max(...A) - Math.min(...B), cant = (u, k) => u.wall >= 0 && Math.abs(D.ws[u.wall].t[0] * f[0] + D.ws[u.wall].t[1] * f[1]) < 0.3 ? 1 : 0, no = cant(a) && cant(b) ? 60 : 0; if (up + no < l) { l = up + no; v = [f[0] * up, f[1] * up]; } if (dn + no < l) { l = dn + no; v = [-f[0] * dn, -f[1] * dn]; } } const ma = mass(a), mb = mass(b), k = mb / (ma + mb); shift(a, [v[0] * k * 1.03, v[1] * k * 1.03]); shift(b, [-v[0] * (1 - k) * 1.03, -v[1] * (1 - k) * 1.03]); } } for (const f of P) pushIn(room, f.it, D.ws); if (!bad) break; if (n === 24) for (const f of P) f.wall = -1; }
  /* what still finds no place: a little to the side, a little smaller, or not at all */
  const out = [], clear = it => Math.max(...parts(it).map(p => outside(room.poly, D.ws, p))) < 0.06 && out.every(o => deep(o.item, it) < 0.06); for (const f of P.sort((a, b) => mass(b) - mass(a))) { const it = f.it; let ok = clear(it); for (let s = 1; s >= 0.85 && !ok; s -= 0.05) for (let R = 0; R <= 90 && !ok; R += 6) for (let a = 0; a < 16 && !ok; a++) { const t = { ...it, w: Math.max(KINDS[it.kind].w[0], Math.round(it.w * s)), d: Math.max(KINDS[it.kind].d[0], Math.round(it.d * s)), x: it.x + Math.cos(a * Math.PI / 8) * R, y: it.y + Math.sin(a * Math.PI / 8) * R }; if (clear(t)) { Object.assign(it, t); ok = true; } } if (ok) out.push({ item: it, from: f.q }); }
  for (const { item: it } of out) { it.x = Math.round(it.x * 10) / 10; it.y = Math.round(it.y * 10) / 10; } return out;
}
