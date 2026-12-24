/* Layout engine: tries many arrangements of the person's own furniture and keeps the best for three different goals.
   Every candidate is measured by score.js; nothing is taken from a template. Same input, same answer. */
import { facing, front, onWall, toWorld, toLocal, overlap, angleDiff, clamp, corners, bounds, inside, dist } from './geom.js';
import { KINDS, TYPES, parts, make, seatsOf, zones } from './catalog.js';
import { context, measure, cards, hard, total, report } from './score.js';

export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const role = it => KINDS[it.kind].role, anchorRank = it => ({ bed: 5, sofa: 4, table: 3, desk: 2, tv: 2 }[role(it)] || (role(it) === 'wall' ? 1 : 0)) * 1e6 + it.w * it.d;
const GOAL = {
  space: { walk: 2, free: 3.2, door: 1, bed: 1, front: 1, tv: 1.1, light: 0.5, desk: 0.6, table: 0.9, talk: 0.6, coffee: 0.8, tri: 1, tech: 0.8 },
  light: { light: 8, desk: 2.2, walk: 1, free: 0.7, tv: 1.1, bed: 0.9, table: 0.9, front: 0.8, talk: 0.7, coffee: 0.8, tri: 0.8, tech: 0.8 },
  people: { talk: 2.6, table: 2, coffee: 1.2, tv: 1.2, walk: 1, free: 0.5, light: 0.8, desk: 0.7, bed: 0.8, front: 0.8, tri: 1.6, tech: 0.7 },
  store: { front: 2, bed: 1.6, walk: 1, free: 0.8, desk: 1.2, light: 0.8, tv: 0.8, table: 0.8, talk: 0.6, coffee: 0.7, tri: 1, tech: 0.7 }
};
const goalScore = (cs, goal) => { let s = 0, w = 0; for (const c of cs) { const k = c.w * (GOAL[goal][c.id] || 1); s += c.s * k; w += k; } return w ? s / w : 0; };

/* small things a decorator would not leave: gaps that collect dust, backs in mid air, lone lamps */
function taste(ctx, items, M) {
  let p = M.crowd; const sofa = M.sofa;
  for (const it of items) {
    const k = KINDS[it.kind]; if (k.flat || it.lock) continue; const r = k.role, f = front(it.r); let near = 1e9, side = 1e9;
    for (const w of ctx.ws) { const d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1], s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1]; if (s < -5 || s > w.len + 5 || d < 0) continue; const c = f[0] * w.n[0] + f[1] * w.n[1]; if (c > 0.98) near = Math.min(near, d - it.d / 2); if (Math.abs(c) < 0.2) side = Math.min(side, d - it.w / 2); }
    if (k.back && r !== 'sofa' && near > 8) p += r === 'bed' ? 22 : 16; if (r === 'sofa' && near > 8 && near < 75) p += 7; else if (r === 'sofa' && near >= 75) p += 2.5;
    if (r !== 'chair' && r !== 'coffee' && r !== 'night' && side > 6 && side < 38) p += (r === 'sofa' || r === 'bed') ? 1.6 : 3; if (r === 'desk' && near > 6 && side > 6) p += 9;
    if (it.kind === 'armchair') {  if (sofa) { const d = dist([it.x, it.y], [sofa.x, sofa.y]); if (d > 330) p += (d - 330) * 0.03; } }
    if (r === 'small' || r === 'plant') { let c = 1e9; for (const q of ctx.poly) c = Math.min(c, dist(q, [it.x, it.y])); let s = 1e9; for (const o of items) if (role(o) === 'sofa' || role(o) === 'bed' || role(o) === 'chair') s = Math.min(s, dist([o.x, o.y], [it.x, it.y]) - o.w / 2); p += r === 'small' ? clamp(Math.min(c - 45, s - 40) * 0.06, 0, 6) : clamp((c - 55) * 0.05, 0, 6); }
    if (r === 'night') { const b = items.filter(o => role(o) === 'bed').sort((a, c) => dist([a.x, a.y], [it.x, it.y]) - dist([c.x, c.y], [it.x, it.y]))[0]; if (b) { const l = toLocal(b, it.x, it.y); p += clamp((Math.abs(Math.abs(l[0]) - b.w / 2 - it.w / 2 - 3) + Math.abs(l[1] + b.d / 2 - it.d / 2)) * 0.12, 0, 10) + angleDiff(b.r, it.r) * 0.05; } }
    if (r === 'pouf' && sofa) p += clamp((dist([sofa.x, sofa.y], [it.x, it.y]) - 200) * 0.03, 0, 5);
    if (it.kind === 'coffee' && !sofa) p += 0;
  }
  /* nobody should walk between the sofa and the screen, or sleep in the draught of the door */
  if (M.tv && M.tv.cm < 130) p += 8; if (sofa && ctx.main) { const l = toLocal(sofa, ctx.main.mid[0], ctx.main.mid[1]); if (l[1] < -sofa.d / 2 - 20 && Math.abs(l[0]) < sofa.w / 2) p += 3; }
  return p;
}
function similarity(a, b) { // 1 = same plan
  let s = 0, w = 0; for (const x of a) { const k = KINDS[x.kind]; if (k.flat || x.lock || k.role === 'small' || k.role === 'plant' || k.role === 'night' || k.role === 'coffee' || k.role === 'pouf') continue; const y = b.find(q => q.id === x.id), m = Math.sqrt(x.w * x.d) * (k.role === 'bed' || k.role === 'sofa' ? 2 : 1); w += m; if (!y) continue; const d = dist([x.x, x.y], [y.x, y.y]), t = angleDiff(x.r, y.r); s += m * clamp(1 - d / 130, 0, 1) * (t < 20 ? 1 : 0.35); } return w ? s / w : 0;
}
export { similarity };

export class Search {
  constructor(room, items, goal, opt = {}) {
    this.room = room; this.goal = goal; this.rnd = rng(opt.seed || 7); this.ctx = context(room, 10); this.ctx.search = true; this.items = items.map(i => Object.assign({}, i)); this.avoid = opt.avoid || []; this.tried = 0;
    this.rugs = this.items.filter(i => role(i) === 'rug'); this.free = this.items.filter(i => !i.lock && role(i) !== 'rug'); const wt = { bed: 4, sofa: 4, table: 3, desk: 3, tv: 2.5, wall: 2.2, chair: 1.6, coffee: 0.8, night: 0.5, small: 0.8, plant: 0.8, pouf: 0.7, free: 2 }; this.bag = []; for (const i of this.free) for (let k = 0; k < Math.round((wt[role(i)] || 1) * 4); k++) this.bag.push(i.id); this.by = {};
  }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }
  get(L, id) { return L.find(i => i.id === id); }
  put(it, w, at, gapB = 0, turn = 0) { const r = (facing(w.n) + turn) % 360, side = turn === 90 || turn === 270, half = (side ? it.w : it.d) / 2, along = (side ? it.d : it.w) / 2, c = onWall(w, clamp(at, along + 0.2, Math.max(along + 0.2, w.len - along - 0.2)), half + gapB); it.x = c[0]; it.y = c[1]; it.r = r; }
  spots(it, w) { // places along a wall worth trying: corners, middle, window middle, next to neighbours
    const h = it.w / 2, s = [h, w.len - h, w.len / 2]; for (const o of this.room.openings) if (o.wall === w.i) { s.push(o.at + o.w / 2, o.at - h - 4, o.at + o.w + h + 4); if (o.swing === 'in') s.push(o.at - h - 4); } s.push(h + this.rnd() * Math.max(0, w.len - it.w)); return s;
  }
  neighbours(L, it, w) { const s = []; for (const o of L) if (o !== it && !KINDS[o.kind].flat) { const dx = o.x - w.a[0], dy = o.y - w.a[1], d = dx * w.n[0] + dy * w.n[1]; if (d > o.d) continue; const t = dx * w.t[0] + dy * w.t[1], e = Math.abs(front(o.r)[0] * w.n[0] + front(o.r)[1] * w.n[1]) > 0.7 ? o.w / 2 : o.d / 2; s.push(t - e - it.w / 2 - 2, t + e + it.w / 2 + 2); } return s; }
  follow(L, it) { // things that belong to it come along
    const r = role(it), rnd = this.rnd;
    if (r === 'sofa') {
      const c = L.find(i => i.kind === 'coffee' && !i.lock); if (c) { const m = it.kind === 'corner' ? toWorld(it, (it.flip ? 1 : -1) * Math.min(95, it.w * 0.42) / 2, -it.d / 2 + Math.min(95, it.d * 0.6) + 43 + c.d / 2) : toWorld(it, 0, it.d / 2 + 43 + c.d / 2); c.x = m[0]; c.y = m[1]; c.r = it.r; }
      let k = 0; for (const a of L) if (a.kind === 'armchair' && !a.lock && rnd() < 0.8) this.seat(a, it, L, k++);
      const t = L.find(i => i.kind === 'tv' && !i.lock); if (t && rnd() < 0.8) this.oppose(t, it);
      for (const s of L) if (role(s) === 'small' && !s.lock && rnd() < 0.7) { const q = rnd() < 0.5 ? 1 : -1, m = toWorld(it, q * (it.w / 2 + s.w / 2 + 3), -it.d / 2 + s.d / 2 + 2); s.x = m[0]; s.y = m[1]; s.r = it.r; }
      const p = L.find(i => i.kind === 'pouf' && !i.lock); if (p && c) { const m = toWorld(it, (rnd() < 0.5 ? 1 : -1) * (c.w / 2 + p.w / 2 + 8), it.d / 2 + 43 + c.d / 2); p.x = m[0]; p.y = m[1]; p.r = it.r; }
    }
    if (r === 'bed') { let s = rnd() < 0.5 ? 1 : -1; for (const n of L) if (role(n) === 'night' && !n.lock) { const m = toWorld(it, s * (it.w / 2 + n.w / 2 + 3), -it.d / 2 + n.d / 2); n.x = m[0]; n.y = m[1]; n.r = it.r; s = -s; } }
  }
  seat(a, s, L, k = 0) { // an armchair in talking distance of the sofa
    const c = L.find(i => i.kind === 'coffee'), cd = c ? c.d : 60, m = this.rnd(), q = this.rnd() < 0.5 ? 1 : -1; let p, r; const base = s.kind === 'corner' ? -s.d / 2 + Math.min(95, s.d * 0.6) : s.d / 2;
    if (m < 0.55) { const w = Math.max(s.w / 2 - 20, (c ? c.w / 2 : 50) + 40); p = toWorld(s, q * (w + a.d / 2 - 10), base + 43 + cd / 2 + (this.rnd() - 0.5) * 30); r = s.r + (q > 0 ? 90 : 270); if (this.rnd() < 0.3) r += (this.rnd() < 0.5 ? 1 : -1) * 20; }
    else { p = toWorld(s, (k ? 1 : -1) * (a.w / 2 + 8) * (this.rnd() < 0.3 ? 0 : 1), base + 86 + cd + a.d / 2 - 5); r = s.r + 180; } a.x = p[0]; a.y = p[1]; a.r = ((r % 360) + 360) % 360;
  }
  oppose(t, s) { // screen on the wall the sofa looks at
    const f = front(s.r), e = toWorld(s, s.kind === 'corner' ? (s.flip ? 1 : -1) * 45 : 0, 0); let best = null, bd = 1e9; for (const w of this.ctx.ws) { const c = f[0] * w.n[0] + f[1] * w.n[1]; if (c > -0.8) continue; const d = ((w.a[0] - e[0]) * w.n[0] + (w.a[1] - e[1]) * w.n[1]) / c, at = (e[0] + f[0] * d - w.a[0]) * w.t[0] + (e[1] + f[1] * d - w.a[1]) * w.t[1]; if (d > 0 && at > -20 && at < w.len + 20 && d < bd) { bd = d; best = [w, at]; } } if (best) this.put(t, best[0], best[1]);
  }
  place(L, it) {
    const r = role(it), rnd = this.rnd, ws = this.ctx.ws, big = ws.filter(w => w.len >= it.w - 2), W = big.length ? this.pick(big) : this.pick(ws), b = bounds(this.ctx.poly);
    if (r === 'table') { const m = rnd(); if (m < 0.45) { const p = [b[0] + it.d / 2 + 60 + rnd() * Math.max(1, b[2] - b[0] - it.d - 120), b[1] + it.d / 2 + 60 + rnd() * Math.max(1, b[3] - b[1] - it.d - 120)]; it.x = p[0]; it.y = p[1]; it.r = rnd() < 0.5 ? 0 : 90; } else { const at = this.pick(this.spots(it, W)), t = rnd() < 0.5 ? 90 : 0, S = zones(Object.assign({}, it, { x: 0, y: 0, r: 0 })).length > 2 ? 64 : t ? 64 : 64; this.put(it, W, at, m < 0.6 ? 82 : S, t); } return; }
    if (r === 'desk') { const m = rnd(), g = this.ctx.glass.length ? this.pick(this.ctx.glass).w : null, side = g && ws.filter(w => Math.abs(w.n[0] * g.n[0] + w.n[1] * g.n[1]) < 0.3 && w.len > it.w); const w = side && side.length && m < 0.5 ? this.pick(side) : W; let at = this.pick(this.spots(it, w)); if (g && side && side.includes(w) && rnd() < 0.7) { const q = ((g.a[0] + g.b[0]) / 2 - w.a[0]) * w.t[0] + ((g.a[1] + g.b[1]) / 2 - w.a[1]) * w.t[1]; at = q < w.len / 2 ? it.w / 2 + 8 : w.len - it.w / 2 - 8; } if (rnd() < 0.12) this.put(it, w, at, 0, rnd() < 0.5 ? 90 : 270); else this.put(it, w, at); return; }
    if (r === 'sofa') { const at = this.pick(this.spots(it, W)); this.put(it, W, at, rnd() < 0.72 ? 3 : 85 + rnd() * Math.max(0, Math.min(b[2] - b[0], b[3] - b[1]) - 300)); if (it.kind === 'corner') it.flip = rnd() < 0.5; this.follow(L, it); return; }
    if (r === 'bed') { this.put(it, W, this.pick(this.spots(it, W)), 1); this.follow(L, it); return; }
    if (r === 'tv') { const s = L.find(i => role(i) === 'sofa'); if (s && rnd() < 0.6) this.oppose(it, s); else this.put(it, W, this.pick(this.spots(it, W))); return; }
    if (r === 'chair') { const s = L.find(i => role(i) === 'sofa'); if (s && rnd() < 0.85) this.seat(it, s, L, rnd() < 0.5 ? 0 : 1); else { const w = this.pick(ws); this.put(it, w, this.pick(this.spots(it, w)), 10 + rnd() * 20); if (rnd() < 0.5) it.r = (it.r + (rnd() < 0.5 ? 35 : 325)) % 360; } return; }
    if (r === 'coffee' || r === 'night' || r === 'pouf') { const s = L.find(i => role(i) === (r === 'night' ? 'bed' : 'sofa')); if (s) { this.follow(L, s); return; } }
    if (r === 'small' || r === 'plant') { if (rnd() < 0.7) { const i = Math.floor(rnd() * ws.length), w = ws[i]; this.put(it, w, rnd() < 0.5 ? it.w / 2 + 4 : w.len - it.w / 2 - 4, 4); } else { const o = this.pick(L), m = toWorld(o, (rnd() < 0.5 ? 1 : -1) * (o.w / 2 + it.w / 2 + 4), -o.d / 2 + it.d / 2 + 2); it.x = m[0]; it.y = m[1]; it.r = o.r; } return; }
    if (r === 'free') { it.x = b[0] + rnd() * (b[2] - b[0]); it.y = b[1] + rnd() * (b[3] - b[1]); it.r = rnd() < 0.5 ? 0 : 90; return; }
    const sp = this.spots(it, W).concat(this.neighbours(L, it, W)); this.put(it, W, this.pick(sp));
  }
  move(L) {
    const it = this.get(L, this.pick(this.bag)), m = this.rnd(), rnd = this.rnd;
    if (m < 0.5) this.place(L, it);
    else if (m < 0.82) { const s = [5, 10, 20, 40, 80][Math.floor(rnd() * 5)] * (rnd() < 0.5 ? 1 : -1), a = it.r * Math.PI / 180, dir = KINDS[it.kind].back || rnd() < 0.6 ? [Math.cos(a), Math.sin(a)] : [-Math.sin(a), Math.cos(a)], dx = dir[0] * s, dy = dir[1] * s; it.x += dx; it.y += dy; if (role(it) === 'sofa' || role(it) === 'bed') for (const o of L) if (!o.lock && (role(it) === 'sofa' && ['coffee', 'chair', 'pouf', 'small'].includes(role(o)) || role(it) === 'bed' && role(o) === 'night') && dist([o.x, o.y], [it.x, it.y]) < 260) { o.x += dx; o.y += dy; } }
    else if (m < 0.93) { const o = this.get(L, this.pick(this.bag)); if (o !== it) { const a = nearestWall(this.ctx, it), b = nearestWall(this.ctx, o); if (a && b) { this.put(it, b.w, b.at, KINDS[it.kind].back ? 0 : 2); this.put(o, a.w, a.at, KINDS[o.kind].back ? 0 : 2); if (role(it) === 'sofa' || role(it) === 'bed') this.follow(L, it); if (role(o) === 'sofa' || role(o) === 'bed') this.follow(L, o); } } }
    else if (['table', 'chair', 'free', 'desk'].includes(role(it))) it.r = (it.r + 90) % 360; else if (it.kind === 'corner') it.flip = !it.flip; else this.place(L, it);
  }
  energy(L, limit = 1e9) { // limit: stop as soon as the plan can no longer be accepted
    this.tried++; const h = hard(this.ctx, L); if (h > 40) return 260 + Math.min(900, h); const M = measure(this.ctx, L, true); let rest = taste(this.ctx, L, M) * 0.8 + (h > 0 ? 30 + h * 2.2 : 0); if (M.talk.length && this.goal === 'people') rest += M.talk.filter(t => t.ok < 0.5).length * 4; for (const b of M.beds) if (b.win) rest += 9; for (const a of this.avoid) { const s = similarity(L, a); rest += s > 0.42 ? (s - 0.42) * 75 : 0; }
    let e = 100 - goalScore(cards(this.ctx, M), this.goal) + rest; if (e > limit) return e; M.ways(); M.ways = null; e = 100 - goalScore(cards(this.ctx, M), this.goal) + rest;
    for (const w of M.walk) if (w.cm < (this.ctx.easy ? 80 : 58)) e += (w.soft ? 0.08 : 0.4) * ((this.ctx.easy ? 80 : 58) - w.cm); return e;
  }
  clone(L) { return L.map(i => ({ ...i })); }
  /* one restart of simulated annealing; tick(best) is called now and then so the person can watch */
  *run(iter = 1500, starts = 3) {
    const base = this.items.filter(i => role(i) !== 'rug'); let gold = null, ge = 1e9; if (!this.free.length) { this.best = this.items; this.e = 0; return; }
    for (let s = 0; s < starts; s++) {
      let L = this.clone(base), e; if (s > 0 || this.scatter) for (const it of L.filter(i => !i.lock).sort((a, b) => anchorRank(b) - anchorRank(a))) { let bl = null, be = 1e9; for (let k = 0; k < 14; k++) { const T = this.clone(L); this.place(T, this.get(T, it.id)); const h = hard(this.ctx, T); this.tried++; if (h < be) { be = h; bl = T; } if (h < 1) break; } L = bl; }
      e = this.energy(L); let best = L, bE = e; const T0 = 12, T1 = 0.3;
      for (let k = 0; k < iter; k++) { const T = T0 * Math.pow(T1 / T0, k / iter), N = this.clone(L); this.move(N); if (this.rnd() < 0.25) this.move(N); const lim = e - T * Math.log(this.rnd() + 1e-9), n = this.energy(N, lim); if (n < lim) { L = N; e = n; if (e < bE) { bE = e; best = L; } } if (k % 60 === 59) yield { items: bE < ge ? best : gold, tried: this.tried }; if (k === (iter >> 1)) { L = best; e = bE; } }
      if (bE < ge) { ge = bE; gold = best; }
    }
    /* polish: small shifts only */
    for (const step of [20, 10, 5, 2]) for (let pass = 0; pass < 2; pass++) for (const f of this.free) for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) { const N = this.clone(gold), it = this.get(N, f.id); it.x += dx; it.y += dy; const n = this.energy(N, ge); if (n < ge - 0.02) { ge = n; gold = N; } }
    this.e = ge; this.best = gold.concat(this.layRugs(gold)); yield { items: this.best, tried: this.tried };
  }
  layRugsFor(items, it) { this.rugs = [it]; return this.layRugs(items)[0]; }
  layRugs(L) { // rugs go under the group they belong to
    const used = new Set(); return this.rugs.map(r => { const q = { ...r }; if (q.lock) return q; const t = L.filter(i => !used.has(i.id) && ['sofa', 'bed', 'table'].includes(role(i))).sort((a, b) => ({ sofa: 3, bed: 3, table: 1 }[role(b)]) - ({ sofa: 3, bed: 3, table: 1 }[role(a)]))[0]; if (!t) return q; used.add(t.id); q.r = t.r; const c = L.find(i => i.kind === 'coffee'); const p = role(t) === 'sofa' ? (c ? [c.x, c.y] : toWorld(t, 0, t.d / 2 + q.d / 2 - 25)) : role(t) === 'bed' ? toWorld(t, 0, t.d / 2 - q.d / 2 + 45) : [t.x, t.y]; if (role(t) === 'table') q.r = t.r; q.x = p[0]; q.y = p[1]; return fitRug(this.ctx, q); });
  }
}
export function fitRug(ctx, q) { for (let k = 0; k < 40; k++) { const c = corners(q); let dx = 0, dy = 0; for (const w of ctx.ws) { let m = 0; for (const p of c) { const s = (p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1]; if (s < -200 || s > w.len + 200) continue; m = Math.min(m, (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1] - 3); } if (m < 0 && ctx.poly.length === 4) { dx -= w.n[0] * m; dy -= w.n[1] * m; } } if (!dx && !dy) break; q.x += dx; q.y += dy; } return q; }
function nearestWall(ctx, it) { let b = null, m = 1e9; for (const w of ctx.ws) { const dx = it.x - w.a[0], dy = it.y - w.a[1], at = dx * w.t[0] + dy * w.t[1], d = dx * w.n[0] + dy * w.n[1]; if (at < 0 || at > w.len || d < 0) continue; if (d < m) { m = d; b = { w, at }; } } return b; }

/* a free spot for something new */
export function autoPlace(room, items, it, seed = 5) { const s = new Search(room, items.concat([it]), TYPES[room.type].goals[0], { seed }); let b = null, be = 1e9; for (let k = 0; k < 90; k++) { const L = s.clone(s.items), q = s.get(L, it.id); s.place(L, q); const N = items.concat([q]), h = hard(s.ctx, N); if (h > be) continue; const e = h > 0 ? h + 1000 : s.energy(N); if (e < be) { be = e; b = q; } } if (KINDS[it.kind].flat) return s.layRugsFor(items, it); return b || it; }
/* what could come in or go out for each goal */
function variants(room, items, goal) {
  const V = [{ add: [], drop: [] }], has = k => items.some(i => i.kind === k), sofa = items.find(i => role(i) === 'sofa'), n = k => items.filter(i => i.kind === k).length;
  if (goal === 'space') { const o = ['pouf', 'console', 'armchair', 'bench', 'mirror', 'plant', 'sideboard', 'coffee'].map(k => items.find(i => i.kind === k && !i.lock)).filter(Boolean); if (o[0]) V.push({ add: [], drop: [o[0].id] }); if (o[1]) V.push({ add: [], drop: [o[0].id, o[1].id] }); }
  if (goal === 'people') { if (sofa) { V.push({ add: [make('armchair', { fresh: 1 })], drop: [] }); if (!n('armchair')) V.push({ add: [make('armchair', { fresh: 1 }), make('armchair', { fresh: 1 })], drop: [] }); } const t = items.find(i => role(i) === 'table' && !i.lock); if (t && t.seats < 8) { const big = t.kind === 'round' ? { w: Math.min(135, t.w + 20) } : { w: Math.min(220, t.w + 40) }; if (t.kind === 'round') big.d = big.w; V.push({ add: sofa ? [make('armchair', { fresh: 1 })] : [], drop: [], grow: [t.id, { ...big, seats: t.seats + 2 }] }); } if (!t && !sofa) V.push({ add: [make('round', { fresh: 1, w: 90, d: 90 })], drop: [] }); }
  if (goal === 'store') { const bed = room.type === 'bedroom' || room.type === 'kids', k = room.type === 'office' ? 'bookcase' : room.type === 'hall' ? 'shoes' : has('wardrobe') && bed ? 'dresser' : bed ? 'wardrobe' : 'bookcase'; for (const w of k === 'wardrobe' ? [200, 150, 100] : k === 'bookcase' ? [160, 120, 80] : [120, 90, 70]) V.push({ add: [make(k, { fresh: 1, w })], drop: [] }); }
  if (goal === 'light' && !has('lamp') && room.type !== 'bath' && room.type !== 'kitchen') V.push({ add: [make('lamp', { fresh: 1 })], drop: [] });
  return V;
}
const apply = (items, v) => items.filter(i => !v.drop.includes(i.id)).map(i => v.grow && v.grow[0] === i.id ? { ...i, ...v.grow[1], grown: { w: i.w, seats: i.seats } } : { ...i }).concat(v.add.map(a => ({ ...a })));

/* The work is cut in jobs so that several processor cores can share it. A job is plain data. */
export function jobs(room, items, goal, g, avoid, power = 1) {
  const n = items.filter(i => !i.lock && role(i) !== 'rug').length, iter = Math.round((420 + 120 * n) * power), out = []; if (!n) return [{ room, goal, g, v: 0, items, change: { add: [], drop: [] }, avoid, iter: 0, seed: 1 }];
  variants(room, items, goal).forEach((c, v) => { for (let k = 0; k < (v ? 2 : 3); k++) out.push({ room, goal, g, v, change: c, items: apply(items, c), avoid, iter, seed: 11 + g * 101 + v * 17 + k * 1009, scatter: !!(g || v || k) }); }); return out;
}
export function* runJob(j) {
  const s = new Search(j.room, j.items, j.goal, { seed: j.seed, avoid: j.avoid }); s.scatter = j.scatter; for (const x of s.run(j.iter, 1)) yield { items: x.items, tried: x.tried };
  const c = j.change, R = report(j.room, s.best), bad = R.M.issues.length, walk = Math.min(...R.M.walk.filter(w => !w.soft).map(w => w.cm), 999); let val = -s.e - bad * 60 - (walk < 55 ? 40 : 0);
  if (j.goal === 'people') val += c.add.length * 9 + (c.grow ? 7 : 0); if (j.goal === 'store') val += c.add.reduce((a, x) => a + 7 + x.w / 40, 0); if (j.goal === 'light') val += c.add.length * 1.5 + (R.cards.find(x => x.id === 'light') || { s: 0 }).s * 0.2; if (j.goal === 'space') val -= c.drop.length * 3.5;
  yield { done: true, tried: s.tried, val, e: s.e, goal: j.goal, items: s.best, change: c, total: R.total, issues: bad, walk, circle: R.M.circle.d, seats: R.M.seats, litres: R.M.litres, light: (R.cards.find(x => x.id === 'light') || { s: 0 }).s, cards: R.cards.map(x => ({ id: x.id, s: Math.round(x.s) })) };
}
export const best = R => R.reduce((a, b) => b.val > a.val ? b : a);
/* three plans, one after the other on a single core */
export function* propose(room, items, opt = {}) {
  const goals = opt.goals || TYPES[room.type].goals, plans = []; let tried = 0;
  for (let g = 0; g < goals.length; g++) { const R = []; for (const j of jobs(room, items, goals[g], g, plans.map(p => p.items), opt.power || 1)) { let x; for (x of runJob(j)) if (!x.done) yield { goal: goals[g], g, items: x.items, tried: tried + x.tried }; R.push(x); tried += x.tried; } plans.push(best(R)); if (opt.log) opt.log(goals[g], R); }
  yield { done: true, plans, tried };
}

/* order of moves so that nothing has to pass through something that still stands there */
export function steps(before, after) {
  const now = new Map(before.map(i => [i.id, { ...i }])), goal = new Map(after.map(i => [i.id, i])), out = [], solid = i => !KINDS[i.kind].flat, done = new Set();
  for (const b of before) if (!goal.has(b.id)) { out.push({ do: 'out', it: b }); now.delete(b.id); }
  const need = after.filter(a => { const b = now.get(a.id); if (!b) return false; return dist([a.x, a.y], [b.x, b.y]) > 4 || angleDiff(a.r, b.r) > 2 || a.grown || !!a.flip !== !!b.flip; }), rugs = need.filter(a => !solid(a)); let left = need.filter(solid).sort((a, b) => b.w * b.d - a.w * a.d), guard = 0; for (const r of rugs) out.push({ do: 'roll', it: now.get(r.id) });
  const clash = (a, id) => [...now.values()].find(o => o.id !== id && solid(o) && !(parkable.has(o.id)) && parts(a).some(p => parts(o).some(q => overlap(p, q) > 1))), parkable = new Set();
  while (left.length && guard++ < 200) { const i = left.findIndex(a => !clash(a, a.id)); if (i >= 0) { const a = left.splice(i, 1)[0], b = now.get(a.id), d = [a.x - b.x, a.y - b.y]; out.push({ do: 'move', it: a, from: b, d, turn: ((a.r - b.r + 540) % 360) - 180, back: parkable.has(a.id) }); now.set(a.id, a); parkable.delete(a.id); continue; } const c = left.filter(a => !parkable.has(a.id)).sort((a, b) => a.w * a.d - b.w * b.d)[0]; if (!c) break; parkable.add(c.id); out.push({ do: 'park', it: now.get(c.id) }); }
  for (const r of rugs) out.push({ do: 'unroll', it: r }); for (const a of after) if (!before.some(b => b.id === a.id)) out.push({ do: 'in', it: a }); return out;
}
