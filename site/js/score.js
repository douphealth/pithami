/* Measures a layout: what is blocked, how wide the ways are, how well each thing can be used. All centimetres. */
import { walls, onWall, corners, overlap, outside, inside, toWorld, toLocal, front, segHitsRect, angleDiff, facing, area, RAD, clamp, Grid } from './geom.js';
import { KINDS, TYPES, parts, zones, chairs, seatsOf, litres } from './catalog.js';

export const curve = (v, pts) => { if (v <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (v <= pts[i][0]) { const [a, p] = pts[i - 1], [b, q] = pts[i]; return p + (q - p) * (v - a) / (b - a); } return pts[pts.length - 1][1]; };
const LIGHT = [[0, 0], [0.04, 15], [0.12, 50], [0.3, 82], [0.55, 100]];
export const isDoor = o => o.kind === 'door' || o.kind === 'balcony' || o.kind === 'opening';
export const isGlass = o => o.kind === 'window' || o.kind === 'balcony';

/* everything about the empty room that does not change while furniture moves */
export function context(room, g = 10) {
  const poly = room.poly, ws = walls(poly), ctx = { room, poly, ws, h: room.h, type: room.type, easy: room.needs === 'easy', area: area(poly), grid: new Grid(poly, g), doors: [], glass: [], fixed: [] };
  for (const o of room.openings) {
    const w = ws[o.wall]; if (!w) continue; const mid = onWall(w, o.at + o.w / 2), r = facing(w.n), zone = d => { const c = onWall(w, o.at + o.w / 2, d / 2); return { x: c[0], y: c[1], w: o.w, d, r }; };
    if (isDoor(o)) {
      const D = { o, w, mid, r, near: zone(o.kind === 'opening' ? 50 : 60), start: onWall(w, o.at + o.w / 2, 30), swing: null };
      if (o.swing === 'in') { const a = o.hinge === 'b' ? o.at + o.w : o.at, s = o.hinge === 'b' ? -1 : 1; D.swing = { p: onWall(w, a), u: [w.t[0] * s, w.t[1] * s], n: w.n, R: o.w }; }
      ctx.doors.push(D); const c = onWall(w, o.at + o.w / 2, -30); ctx.grid.carve({ x: c[0], y: c[1], w: o.w, d: 62, r });
    }
    if (isGlass(o)) ctx.glass.push({ o, w, mid, r, strip: zone(35), top: (o.sill || 0) + o.h, z: (o.sill || 0) + o.h / 2, A: o.w * o.h, pts: [0.2, 0.5, 0.8].map(f => onWall(w, o.at + o.w * f, 2)) });
  }
  for (const f of room.fixed || []) { const w = ws[f.wall]; if (w) ctx.fixed.push({ f, w, p: onWall(w, f.at + f.w / 2), r: facing(w.n) }); }
  const main = ctx.doors.filter(d => d.o.kind !== 'balcony'); ctx.main = main.sort((a, b) => (b.o.main ? 1 : 0) - (a.o.main ? 1 : 0))[0] || ctx.doors[0] || null;
  let ref = 0; for (const q of ctx.glass) { const p = onWall(q.w, q.o.at + q.o.w / 2, 110); ref = Math.max(ref, daylight(ctx, p[0], p[1], [])); } ctx.ref = ref || 1; return ctx;
}
/* share of window seen from a spot at table height: form factor of each window, blocked by tall things */
export function daylight(ctx, x, y, tall, z = 80) {
  let E = 0; for (const q of ctx.glass) for (const p of q.pts) { const dx = x - p[0], dy = y - p[1], dz = q.z - z, d2 = dx * dx + dy * dy + dz * dz, c = (dx * q.w.n[0] + dy * q.w.n[1]) / Math.sqrt(d2); if (c <= 0) continue; let b = false; for (const t of tall) if (segHitsRect(p, [x, y], t)) { b = true; break; } if (!b) E += q.A / 3 * c * (0.5 + 0.5 * Math.max(0, dz) / Math.sqrt(d2)) / (Math.PI * d2 + q.A / 3); } return E;
}
export function swingHit(s, q) { // how deep a rectangle stands in the way of an opening door
  if (Math.hypot(q.x - s.p[0], q.y - s.p[1]) > s.R + Math.hypot(q.w, q.d) / 2) return 0; let m = 0; const test = (x, y) => { const dx = x - s.p[0], dy = y - s.p[1], a = dx * s.u[0] + dy * s.u[1], b = dx * s.n[0] + dy * s.n[1], d = Math.hypot(a, b); return a > 0.5 && b > 0.5 && d < s.R - 0.5 ? s.R - d : 0; };
  for (const [x, y] of corners(q)) m = Math.max(m, test(x, y));
  for (let i = 0; i <= 6; i++) for (let k = 1; k <= 5; k++) { const a = i / 6 * Math.PI / 2, R = s.R * k / 5 - 1, x = s.p[0] + (s.u[0] * Math.cos(a) + s.n[0] * Math.sin(a)) * R, y = s.p[1] + (s.u[1] * Math.cos(a) + s.n[1] * Math.sin(a)) * R, l = toLocal(q, x, y); if (Math.abs(l[0]) < q.w / 2 && Math.abs(l[1]) < q.d / 2) m = Math.max(m, s.R - R + 1); } return m;
}
/* free distance from one side of a thing. side: 'f' front, 'b' back, 'l','r' */
export function gap(ctx, items, it, side, skip = () => false, from = 0, max = 400) {
  const add = { f: 0, r: -90, b: 180, l: 90 }[side], q = { x: it.x, y: it.y, r: it.r + add }, half = side === 'f' || side === 'b' ? it.d / 2 : it.w / 2, span = (side === 'f' || side === 'b' ? it.w : it.d) / 2 - 3; let m = max;
  const lo = -span + (side === 'l' || side === 'r' ? 0 : 0), hi = span; const a0 = side === 'r' ? Math.min(hi, lo + 0) : lo; // from: skip this much next to the back (head of a bed)
  const lim = side === 'r' ? [lo, hi] : [lo, hi]; if (from) { if (side === 'r') lim[1] = hi - from; else if (side === 'l') lim[0] = lo + from; }
  for (const o of items) { if (o === it || KINDS[o.kind].flat || skip(o)) continue; for (const p of parts(o)) { const C = corners(p).map(c => toLocal(q, c[0], c[1])); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const c of C) { x0 = Math.min(x0, c[0]); x1 = Math.max(x1, c[0]); y0 = Math.min(y0, c[1]); y1 = Math.max(y1, c[1]); } if (x1 > lim[0] && x0 < lim[1] && y1 > half) m = Math.min(m, Math.max(0, y0 - half)); } }
  for (const f of [0.02, 0.5, 0.98]) { const lx = lim[0] + (lim[1] - lim[0]) * f, p = toWorld(q, lx, half - 1), d = front(q.r); for (const w of ctx.ws) { const den = d[0] * w.n[0] + d[1] * w.n[1]; if (den > -1e-6) continue; const t = ((w.a[0] - p[0]) * w.n[0] + (w.a[1] - p[1]) * w.n[1]) / den; if (t < 0) continue; const s = (p[0] + d[0] * t - w.a[0]) * w.t[0] + (p[1] + d[1] * t - w.a[1]) * w.t[1]; if (s >= -1 && s <= w.len + 1) m = Math.min(m, Math.max(0, t - 1)); } }
  return m;
}
export const eyeOf = it => it.kind === 'corner' ? toWorld(it, (it.flip ? 1 : -1) * Math.min(95, it.w * 0.42) / 2, -it.d / 2 + 45) : toWorld(it, 0, it.d / 2 - 45);
const solidOk = (a, b) => { const x = KINDS[a.kind].role, y = KINDS[b.kind].role; return x === 'rug' || y === 'rug'; };
const mayUse = (owner, body) => { const a = KINDS[owner.kind].role, b = KINDS[body.kind].role; return b === 'rug' || (a === 'sofa' || a === 'chair') && (b === 'coffee' || b === 'pouf') || a === 'table' && b === 'pouf'; };

/* rules that a proposal may never break. returns { sum, list } */
export function hard(ctx, items, list) {
  let sum = 0; const P = items.map(it => KINDS[it.kind].flat ? null : parts(it)), hit = (k, a, b, v) => { if (v > 1) { sum += v; if (list) list.push({ k, a, b, cm: Math.round(v) }); } };
  for (let i = 0; i < items.length; i++) {
    const it = items[i], k = KINDS[it.kind]; if (k.flat) { const o = outside(ctx.poly, ctx.ws, { x: it.x, y: it.y, w: it.w, d: it.d, r: it.r }); if (o > 3) sum += o * 0.5; continue; }
    for (const q of P[i]) {
      hit('out', it, null, outside(ctx.poly, ctx.ws, q)); if (it.lock && ctx.search) continue;
      for (const D of ctx.doors) { const v = D.swing ? swingHit(D.swing, q) : 0; hit('swing', it, D.o, v); if (!v) hit('door', it, D.o, overlap(q, D.near)); }
      for (const G of ctx.glass) if (k.tall && it.h > (G.o.sill || 0) + 20) hit('window', it, G.o, overlap(q, G.strip) > 12 ? overlap(q, G.strip) : 0);
    }
    for (let j = i + 1; j < items.length; j++) if (P[j] && !solidOk(it, items[j])) for (const a of P[i]) for (const b of P[j]) hit('hit', it, items[j], overlap(a, b));
    if (k.use || k.role === 'table') for (const z of zones(it)) { for (let j = 0; j < items.length; j++) if (j !== i && P[j] && !mayUse(it, items[j])) for (const b of P[j]) hit('use', it, items[j], overlap(z, b) * 0.8); if (it.lock && ctx.search) continue; const o = outside(ctx.poly, ctx.ws, z); if (o > 4 && k.role !== 'table') hit('use', it, null, o * 0.8); else if (k.role === 'table' && it.kind !== 'round' && o > 4) hit('use', it, null, o * 0.8); else if (it.kind === 'round') { const c = roundRoom(ctx, it); hit('use', it, null, c); } }
  }
  return sum;
}
const roundRoom = (ctx, it) => { let m = 0; for (const c of chairs(it)) { const p = toWorld(it, c.x * (it.w / 2 + 50) / (it.w / 2 + 12), c.y * (it.w / 2 + 50) / (it.w / 2 + 12)); if (!inside(ctx.poly, p[0], p[1])) m = 20; } return m; };

/* full measurement */
export function measure(ctx, items, split) {
  const M = { hard: 0, issues: [], walk: [], tv: null, talk: [], coffee: null, tables: [], beds: [], desks: [], fronts: [], light: [], tri: null, seats: 0, litres: 0 }, g = ctx.grid;
  M.hard = hard(ctx, items, ctx.search ? null : M.issues);
  const solid = [], tall = []; for (const it of items) { const k = KINDS[it.kind]; M.seats += k.role === 'pouf' ? 0 : seatsOf(it); M.litres += litres(it); if (k.flat) continue; const p = parts(it); solid.push(...p); if (k.tall || it.h > 125 && k.role !== 'small' && k.role !== 'plant' && k.role !== 'bed') tall.push(...p); }
  const chairRects = []; for (const it of items) if (KINDS[it.kind].role === 'table') for (const c of chairs(it)) { const p = toWorld(it, c.x, c.y); chairRects.push({ x: p[0], y: p[1], w: 42, d: 30, r: it.r + c.r }); }
  const ways = () => { g.fill(solid.concat(chairRects)); const st = ctx.main ? ctx.main.start : null; if (st) { g.flow(st[0], st[1]); g.start = g.at(st[0], st[1]);
  /* ways from the door */
    for (const it of items) { const k = KINDS[it.kind]; if (k.role === 'bed') { const a = sideZone(it, 'l'), b = sideZone(it, 'r'); M.walk.push({ it, cm: Math.max(g.widest(a), g.widest(b)) }); continue; } if (!k.use && k.role !== 'table' && it.kind !== 'corner' || it.kind === 'mirror') continue; let m = 0; for (const z of reach(it)) m = Math.max(m, g.widest(z)); M.walk.push({ it, cm: m }); }
    for (const D of ctx.doors) if (D !== ctx.main) M.walk.push({ o: D.o, cm: g.widest(D.near) });
    for (const G of ctx.glass) if (G.o.kind === 'window') { const c = onWall(G.w, G.o.at + G.o.w / 2, 45); M.walk.push({ o: G.o, cm: Math.max(g.widest({ x: c[0], y: c[1], w: G.o.w, d: 90, r: G.r })), soft: 1 }); }
  }
  M.circle = g.circle(); M.open = st ? g.open(75) : 0; return M; }; M.free = Math.max(0, ctx.area - solid.reduce((s, q) => s + q.w * q.d, 0));
  const sofa = items.filter(i => KINDS[i.kind].role === 'sofa').sort((a, b) => b.w - a.w)[0], arm = items.filter(i => i.kind === 'armchair'), tv = items.find(i => i.kind === 'tv'), seat = sofa || arm[0];
  const face = it => front(it.r), dl = (x, y) => Math.min(1, daylight(ctx, x, y, tall) / ctx.ref);
  if (tv && seat) { const e = eyeOf(seat), n = face(tv), dx = e[0] - tv.x, dy = e[1] - tv.y, D = Math.hypot(dx, dy), off = Math.acos(clamp((dx * n[0] + dy * n[1]) / (D || 1), -1, 1)) / RAD, f = face(seat), look = Math.acos(clamp(-(dx * f[0] + dy * f[1]) / (D || 1), -1, 1)) / RAD; let glare = 0; for (const G of ctx.glass) { const c = n[0] * G.w.n[0] + n[1] * G.w.n[1]; glare = Math.max(glare, c < -0.7 ? 1 : c > 0.7 && Math.abs((tv.x - G.mid[0]) * G.w.n[0] + (tv.y - G.mid[1]) * G.w.n[1]) < 90 && Math.abs((tv.x - G.mid[0]) * G.w.t[0] + (tv.y - G.mid[1]) * G.w.t[1]) < G.o.w / 2 ? 0.8 : 0); } const blocked = tall.some(t => segHitsRect(e, [tv.x, tv.y], t)); M.tv = { it: tv, seat, cm: D, ideal: (tv.inch || 50) * 2.54 * 1.63, off, look, glare, blocked }; }
  if (sofa) { const e = eyeOf(sofa), f = face(sofa); for (const a of arm) { const p = eyeOf(a), dx = p[0] - e[0], dy = p[1] - e[1], D = Math.hypot(dx, dy) || 1, h = face(a), s1 = (dx * f[0] + dy * f[1]) / D, s2 = -(dx * h[0] + dy * h[1]) / D; M.talk.push({ it: a, cm: D, ok: clamp(Math.min(s1 + 0.35, s2 + 0.35) / 0.7, 0, 1) }); } }
  const cof = items.find(i => i.kind === 'coffee'); if (cof && sofa) { const cg = sofa.kind === 'corner' ? [0.5, 0.8].map(() => cornerGap(sofa, cof))[0] : null; const l = toLocal(sofa, cof.x, cof.y), c = toLocal(cof, sofa.x, sofa.y); M.coffee = { it: cof, cm: cg !== null ? cg : l[1] - sofa.d / 2 - (angleDiff(cof.r, sofa.r) % 180 > 45 && angleDiff(cof.r, sofa.r) % 180 < 135 ? cof.w : cof.d) / 2, off: Math.abs(l[0]), c }; }
  const loose = o => { const r = KINDS[o.kind].role; return r === 'pouf' || r === 'coffee' && false; };
  for (const it of items) {
    const k = KINDS[it.kind], p = k.role === 'desk' ? toWorld(it, 0, it.d / 2 - 15) : k.role === 'sofa' ? eyeOf(it) : [it.x, it.y];
    if (k.role === 'table' && it.seats) { const sides = new Set(it.kind === 'round' ? ['f', 'b', 'l', 'r'] : chairs(it).map(c => c.y > it.d / 2 ? 'f' : c.y < -it.d / 2 ? 'b' : c.x > 0 ? 'r' : 'l')); let m = 400; const L = []; for (const s of sides) { const v = gap(ctx, items, it, s, loose); L.push(v); m = Math.min(m, v); } if (it.kind === 'round' && it.seats < 4) { L.sort((a, b) => b - a); m = L[Math.min(L.length, it.seats) - 1]; } M.tables.push({ it, cm: m }); }
    if (k.role === 'bed') { const sk = o => KINDS[o.kind].role === 'night' || KINDS[o.kind].role === 'pouf'; M.beds.push({ it, l: gap(ctx, items, it, 'l', sk, 60), r: gap(ctx, items, it, 'r', sk, 60), f: gap(ctx, items, it, 'f', sk), head: gap(ctx, items, it, 'b', sk), win: ctx.glass.some(G => overlap({ x: it.x, y: it.y, w: it.w, d: it.d, r: it.r }, G.strip) > 5 && angleDiff(G.r, it.r) < 10), single: it.w < 120 }); }
    if (k.role === 'desk') { let a = 90; const n = face(it); let near = 1e9; for (const G of ctx.glass) { const d = Math.hypot(G.mid[0] - it.x, G.mid[1] - it.y); if (d < near) { near = d; const c = Math.abs(n[0] * G.w.n[0] + n[1] * G.w.n[1]); a = Math.acos(clamp(c, 0, 1)) / RAD; } } const L = Math.max(dl(toWorld(it, 0, it.d / 2 + 10)[0], toWorld(it, 0, it.d / 2 + 10)[1]), dl(it.x, it.y)); M.desks.push({ it, light: L, angle: a, near: near > 1e8 ? null : near, back: gap(ctx, items, it, 'f', loose), glass: ctx.glass.length }); }
    if (k.use >= 45 && k.role !== 'desk' && it.kind !== 'mirror' && it.kind !== 'console') M.fronts.push({ it, cm: gap(ctx, items, it, it.kind === 'crib' ? 'r' : 'f', loose), easy: k.easy });
    if (ctx.glass.length && (k.role === 'desk' || k.role === 'sofa' || k.role === 'table' && it.seats || it.kind === 'armchair' || it.kind === 'sink')) M.light.push({ it, v: k.role === 'desk' ? M.desks[M.desks.length - 1].light : dl(p[0], p[1]), w: k.role === 'desk' ? 2 : 1 });
  }
  M.cover = 0; for (const G of ctx.glass) for (const it of items) { const k = KINDS[it.kind]; if (k.flat || k.role === 'small' || k.role === 'plant' || it.h < (G.o.sill || 0) + 8 && G.o.kind === 'window') continue; for (const q of parts(it)) { const o = overlap(q, G.strip); if (o > 5) M.cover = Math.max(M.cover, clamp((it.h - (G.o.sill || 0)) / G.o.h, 0.15, 1)); } }
  M.heat = 0; for (const F of ctx.fixed) if (F.f.kind === 'radiator') { const c = onWall(F.w, F.f.at + F.f.w / 2, 18); for (const it of items) if (!KINDS[it.kind].flat && it.h > 35) for (const q of parts(it)) if (overlap(q, { x: c[0], y: c[1], w: F.f.w - 10, d: 30, r: F.r }) > 6) M.heat = Math.max(M.heat, 1); }
  const S = ctx.fixed.filter(F => F.f.kind !== 'radiator'); M.plug = null; if (S.length) for (const it of items) if (it.kind === 'tv' || it.kind === 'desk') { let m = 1e9; for (const s of S) { const l = toLocal(it, s.p[0], s.p[1]); m = Math.min(m, Math.hypot(Math.max(0, Math.abs(l[0]) - it.w / 2), Math.max(0, Math.abs(l[1]) - it.d / 2))); } M.plug = Math.max(M.plug || 0, m); }
  const kt = ['sink', 'hob', 'fridge'].map(k => items.find(i => i.kind === k)); if (kt[0] && kt[1] && kt[2]) { const p = kt.map(i => toWorld(i, 0, i.d / 2)), L = [[0, 1], [1, 2], [2, 0]].map(([a, b]) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1])); M.tri = { L, sum: L[0] + L[1] + L[2], line: Math.max(...L) > (L[0] + L[1] + L[2]) / 2 - 8 }; }
  M.sofa = sofa; M.crowd = crowd(items, M, sofa); if (split) { M.circle = { d: 400 }; M.ways = ways; return M; } return ways();
}
/* things too close to each other to walk between, yet not side by side */
function crowd(items, M, sofa) {
  let p = 0; const R = i => KINDS[i.kind].role, fam = (a, b) => { const x = R(a), y = R(b), s = new Set([x, y]); return s.has('coffee') && (s.has('sofa') || s.has('chair') || s.has('pouf')) || s.has('chair') && s.has('sofa') || s.has('pouf') || s.has('small') || s.has('plant') || s.has('night'); };
  for (let i = 0; i < items.length; i++) { const a = items[i]; if (KINDS[a.kind].flat) continue; for (let j = i + 1; j < items.length; j++) { const b = items[j]; if (KINDS[b.kind].flat || a.lock && b.lock || fam(a, b)) continue; if (Math.hypot(a.x - b.x, a.y - b.y) > (a.w + a.d + b.w + b.d) / 2 + 60) continue; const big = q => { const t = parts(q); return t; }; let g = 1e9; for (const x of big(a)) for (const y of big(b)) g = Math.min(g, apart(x, y)); const c = R(a) === 'coffee' || R(b) === 'coffee', loose = c || R(a) === 'table' || R(b) === 'table' || R(a) === 'chair' || R(b) === 'chair'; if (g < 52 && (g > 5 || loose)) p += (c ? 8 : loose ? 4 : 2.2) * Math.min(1, (52 - g) / 15); } }
  if (M.tv && M.tv.seat) { const e = eyeOf(M.tv.seat), t = [M.tv.it.x, M.tv.it.y]; for (const i of items) if (i !== M.tv.it && i !== M.tv.seat && !KINDS[i.kind].flat && R(i) !== 'coffee' && R(i) !== 'pouf') for (const q of parts(i)) if (segHitsRect(e, t, { ...q, w: q.w + 30, d: q.d + 30 })) { p += 12; break; } }
  return p;
}
function apart(a, b) { const A = corners(a), B = corners(b); let x = 1e9; for (const [P, q] of [[A, b], [B, a]]) for (const c of P) { const l = toLocal(q, c[0], c[1]); x = Math.min(x, Math.hypot(Math.max(0, Math.abs(l[0]) - q.w / 2), Math.max(0, Math.abs(l[1]) - q.d / 2))); } return x; }
/* where you stand just before you use a thing: a little wider than its own free space, so that the thing itself does not count as a narrow spot */
const reach = it => zones(it, KINDS[it.kind].role === 'table' ? 'easy' : 'use').map(z => ({ ...z, w: z.w + 50, d: z.d + 50 }));
function sideZone(it, s) { const c = toWorld(it, (s === 'r' ? 1 : -1) * (it.w / 2 + 25), 20); return { x: c[0], y: c[1], w: 50, d: it.d - 70, r: it.r }; }
function cornerGap(s, c) { const m = Math.min(95, s.d * 0.6), l = toLocal(s, c.x, c.y), t = angleDiff(c.r, s.r) % 180, d = t > 45 && t < 135 ? c.w : c.d; return l[1] - (-s.d / 2 + m) - d / 2; }

/* 0..100 for each question a person would ask, with the facts behind it */
export function cards(ctx, M) {
  const out = [], easy = ctx.easy, add = (id, w, s, src, f) => out.push({ id, w, s: clamp(s, 0, 100), src, f });
  const W = easy ? [[60, 0], [80, 40], [91, 80], [107, 100]] : [[40, 0], [60, 48], [75, 74], [91, 100]];
  if (M.ways) add('walk', 3, 100, 'walk', {}); if (M.walk.length) { let s = 0, w = 0, min = null; for (const t of M.walk) { const c = curve(t.cm, W), k = t.soft ? 0.5 : 1; s += c * k; w += k; if (!t.soft && (!min || t.cm < min.cm)) min = t; } min = min || M.walk[0]; add('walk', 3, 0.5 * s / w + 0.5 * curve(min.cm, W), 'walk', { cm: min.cm, it: min.it, o: min.o }); }
  { const bad = M.issues.filter(i => i.k === 'swing' || i.k === 'door'); if (ctx.doors.length && !ctx.search) add('door', 1.5, bad.length ? 20 : 100, 'door', { n: bad.length, it: bad[0] && bad[0].a }); }
  if (M.tv) { const t = M.tv, r = t.cm / t.ideal; add('tv', 1.4, (curve(r, [[0.45, 10], [0.74, 80], [0.9, 100], [1.25, 100], [1.7, 60], [2.6, 15]]) * 0.45 + curve(Math.max(t.off, t.look), [[8, 100], [30, 75], [55, 25], [90, 0]]) * 0.4 + (1 - t.glare) * 15) * (t.blocked ? 0.3 : 1), 'tv', { cm: t.cm, ideal: t.ideal, off: Math.max(t.off, t.look), glare: t.glare }); }
  if (M.talk.length) { let s = 0; for (const t of M.talk) s += t.ok * curve(t.cm, [[90, 40], [130, 100], [275, 100], [360, 40], [480, 0]]); add('talk', 1, s / M.talk.length, 'talk', { cm: M.talk.reduce((a, t) => Math.max(a, t.cm), 0) }); }
  if (M.coffee) add('coffee', 0.6, curve(M.coffee.cm, [[15, 0], [34, 70], [40, 100], [47, 100], [60, 70], [110, 0]]) * curve(M.coffee.off, [[15, 1], [60, 0.6], [150, 0.1]]), 'coffee', { cm: M.coffee.cm });
  for (const t of M.tables) add('table', 1.2, curve(t.cm, [[45, 0], [62, 45], [81, 85], [91, 95], [112, 100]]), 'table', { cm: t.cm, it: t.it });
  for (const b of M.beds) { const S = v => curve(v, easy ? [[50, 0], [75, 50], [91, 100]] : [[30, 0], [55, 50], [75, 100]]), a = S(b.l), c = S(b.r), side = b.single ? Math.max(a, c) : (a + c) / 2 * 0.5 + Math.min(a, c) * 0.5; add('bed', 2, side * 0.6 + S(b.f) * 0.2 + (b.head < 12 ? 12 : 0) + (b.win ? 0 : 8), 'bed', { l: b.l, r: b.r, f: b.f, single: b.single, win: b.win }); }
  for (const d of M.desks) add('desk', 1.6, (d.glass ? curve(d.light, LIGHT) * 0.55 + curve(d.angle, [[0, 10], [45, 60], [80, 100]]) * 0.2 : 60) + curve(d.back, [[60, 0], [75, 50], [95, 100]]) * 0.25 + (d.glass ? 0 : 15), 'desk', { cm: d.back, near: d.near, light: d.light, angle: d.angle });
  if (M.light.length) { let s = 0, w = 0; for (const l of M.light) { s += curve(l.v, LIGHT) * l.w; w += l.w; } add('light', 1.4, s / w * 0.7 + (1 - M.cover) * 30, 'light', { v: M.light.reduce((a, l) => a + l.v * l.w, 0) / w, cover: M.cover }); }
  if (M.fronts.length) { let s = 0, min = M.fronts[0]; for (const f of M.fronts) { s += curve(f.cm, [[f.easy * 0.5, 0], [f.easy * 0.78, 60], [f.easy, 100]]); if (f.cm - f.easy < min.cm - min.easy) min = f; } add('front', 1, s / M.fronts.length, ctx.type === 'kitchen' ? 'aisle' : 'front', { cm: min.cm, it: min.it, need: min.easy }); }
  if (M.tri) { let s = 100; for (const l of M.tri.L) s -= l < 120 ? (120 - l) * 0.35 : l > 270 ? (l - 270) * 0.4 : 0; if (M.tri.sum > 790) s -= (M.tri.sum - 790) * 0.2; if (M.tri.line) s = Math.min(s, 78); add('tri', 1.6, s, 'tri', { cm: M.tri.sum, L: M.tri.L }); }
  add('free', 1.3, curve(M.circle.d, [[60, 0], [90, 30], [120, 55], [152, 85], [200, 100]]) * 0.6 + curve(M.free / ctx.area, [[0.35, 0], [0.5, 50], [0.7, 100]]) * 0.4, 'free', { cm: M.circle.d, m2: M.free / 1e4 });
  if (ctx.fixed.length) add('tech', 0.6, 100 - M.heat * 55 - (M.plug === null ? 0 : clamp((M.plug - 60) / 2.4, 0, 45)), 'tech', { heat: M.heat, plug: M.plug });
  return out;
}
export const total = cs => { let s = 0, w = 0; for (const c of cs) { s += c.s * c.w; w += c.w; } return w ? s / w : 0; };
/* the tightest spot on the way from the door: where it is and how wide, for the tape on the floor */
export function narrow(ctx, M) {
  let t = null; for (const w of M.walk) if (!w.soft && (!t || w.cm < t.cm)) t = w; if (!t) return null; const g = ctx.grid, Z = t.it ? (KINDS[t.it.kind].role === 'bed' ? [sideZone(t.it, 'l'), sideZone(t.it, 'r')] : reach(t.it)) : ctx.doors.filter(d => d.o === t.o).map(d => d.near); let k = -1, b = 0; for (const z of Z) g.each(z, i => { if (g.best[i] > b) { b = g.best[i]; k = i; } }); if (k < 0) return { cm: 0, it: t.it, o: t.o, a: null, b: null };
  const p = g.path(g.cx(k % g.w), g.cy(k / g.w | 0)); if (!p || !p.length) return { cm: b, it: t.it, o: t.o, a: null, b: null }; const s = ctx.main.start; let P = p.filter(q => Math.hypot(q[0] - s[0], q[1] - s[1]) > 35); if (!P.length) P = p;
  let best = null; for (const m of P) for (let i = 0; i < 36; i += 2) { const a = i * 5 * RAD, u = [Math.cos(a), Math.sin(a)], run = q => { let d = 0; while (d < 300 && (!best || d < best.cm)) { const j = g.at(m[0] + u[0] * d * q, m[1] + u[1] * d * q); if (j < 0 || g.full[j]) break; d += 1; } return d; }, x = run(1), y = run(-1) + 1; if (!best || x + y < best.cm) best = { cm: x + y, a: [m[0] + u[0] * x, m[1] + u[1] * x], b: [m[0] - u[0] * y, m[1] - u[1] * y] }; } return { ...best, it: t.it, o: t.o };
}
/* honest overall mark: real blockages cost points */
export function report(room, items) {
  const ctx = context(room, 5), M = measure(ctx, items), cs = cards(ctx, M), n = M.issues.filter(i => i.k !== 'use' || i.cm > 8).length; return { ctx, M, cards: cs, narrow: narrow(ctx, M), total: Math.round(clamp(total(cs) - Math.min(30, n * 5), 0, 100)) };
}
