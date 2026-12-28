/* A better arrangement of the whole room, with the person's own things, the way an interior architect would go about it.
     plans(room, { unseen, doubt, ms }) → generator; every yield is null (a bite is done) or { ideas, now, end }: the two or three best arrangements, really different from each other
     plansNow(room, o) → the last word at once, for tests
       unseen = numbers of the walls that no picture showed: nothing is put there     doubt = { id: cm } how far off the place of a thing may be
   An idea: { name, n: { key, ref, from, to }, why: [{ key, from, to, kind }], moves, room, pts, about, notes }; name and why are keys of words-plans.js, n is the number that got better.
   How: 1. what little moving can do from where things stand; 2. whole plans, piece after piece, many side by side (a bed or a sofa at every wall that can take it);
   3. the best of both are polished, walked through and measured. All of them get points by the same rules (rules() below); less is better, moving heavy things costs points too.
   Never shown: a piece over another, in a door, a thing left out, a new narrow spot. When nothing is clearly better than what is there, the list stays empty: that is an answer too. */
import { dist, angleDiff, toLocal, toWorld, front, facing, overlap, clamp, turn, onWall, centroid, reach } from './geom.js';
import { KINDS, role, flat, parts } from './catalog.js';
import { pair, spots, clash, squeeze, sight, layRug, stance, apart } from './taste.js';
import { judge } from './core.js';
import { order, alike } from './layouts.js';
import { Lab, stays, eyes, glare, winGap, follows } from './ideas.js';

const TURN = { bed: 0, night: 1, sofa: 2, coffee: 3, tv: 4, chair: 5, wall: 6, table: 7, desk: 8, free: 9, seat: 10, pouf: 11, small: 12 }, BIG = ['bed', 'sofa', 'tv', 'table', 'desk', 'wall', 'chair', 'free'];
/* what it costs to move a thing: a full wardrobe has to be emptied first */
const LOAD = { bed: 5, sofa: 3.5, tv: 5, table: 2, desk: 3.5, wall: 4.5, free: 3, chair: 0.8, coffee: 0.5, night: 0.6, pouf: 0.2, seat: 0.2, small: 0.5, rug: 0.4 }, load = i => i.kind === 'piano' ? 12 : KINDS[i.kind].tall ? 6.5 : LOAD[role(i)] || 1;
const same = (a, b) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && angleDiff(a.r, b.r) < 1, solid = L => L.filter(i => !flat(i)), tall = i => KINDS[i.kind].tall || i.h > 130;
/* points for a way that is too narrow; goal = from here on it is comfortable */
const strait = (cm, goal) => cm >= goal ? 0 : cm >= 75 ? (goal - cm) * 0.2 : cm >= 60 ? 3 + (75 - cm) * 0.8 : 15 + (60 - cm) * 1.1;
/* free cm between a piece and a point */
const off = (it, p) => { const l = toLocal(it, p[0], p[1]); return Math.hypot(Math.max(0, Math.abs(l[0]) - it.w / 2), Math.max(0, Math.abs(l[1]) - it.d / 2)); };
const dust = v => v > 2 && v < 40 ? 1 : 0;

class Desk {
  constructor(room, o) {
    this.room = room; this.o = o; this.t0 = performance.now(); this.lab = new Lab(room, { ms: 9e9 }); this.sc = this.lab.sc; this.L = room.items; this.old = new Map(this.L.map(i => [i.id, i])); this.free = this.L.filter(i => !stays(i) && !flat(i) && KINDS[i.kind].up === undefined).sort((a, b) => TURN[role(a)] - TURN[role(b)] || b.w * b.d - a.w * a.d); this.base = this.L.filter(i => !flat(i) && !this.free.includes(i)); this.un = new Map(); this.Q = this.lab.Q; this.mid = centroid(room.poly);
    /* a radiator warms the room, not the back of a sofa */
    this.heat = this.L.filter(i => ['radiator', 'fireplace', 'stove'].includes(i.kind)).map(i => { const u = i.kind === 'radiator' ? 45 : 90, c = toWorld(i, 0, i.d / 2 + u / 2); return { id: i.id, x: c[0], y: c[1], w: i.w, d: u, r: i.r }; }); const n = this.sc.ws.length, U = [...new Set(o.unseen || [])].filter(i => i < n); this.unseen = U.length < n ? U.map(i => this.sc.ws[i]) : []; this.cook = this.L.filter(i => ['hob', 'sink', 'fridge', 'oven', 'counter'].includes(i.kind));
  }
  late(ms) { return performance.now() - this.t0 > ms * (this.o.ms || 1); }
  /* no picture showed this wall: a door, a radiator or anything else may be there */
  blind(it) { const p = this.old.get(it.id); return this.unseen.some(w => { const g = q => (q.x - w.a[0]) * w.n[0] + (q.y - w.a[1]) * w.n[1] - reach(q, w.n); return g(it) < 60 && g(it) < g(p) - 5; }); }

  /* ---------- the rules ---------- */
  /* one piece alone in the room */
  one(it) {
    const k = ((Math.round(it.x * 10) * 40009 + Math.round(it.y * 10)) * 3607 + Math.round(it.r * 10)), M = this.un.get(it.id) || this.un.set(it.id, new Map()).get(it.id); let v = M.get(k); if (v === undefined) M.set(k, v = this.alone(it)); return v;
  }
  alone(it) {
    const { sc } = this, R = role(it), S = stance(sc, it), f = front(it.r), big = it.w * it.d > 3000 && R !== 'seat', side = Math.min(S.l, S.r), gap = dust(S.l) + dust(S.r), m = sc.main; let p = 0;
    if (R !== 'seat' && R !== 'rug') for (const h of this.heat) if (h.id !== it.id && parts(it).some(q => overlap(h, q) > 3)) p += big ? 18 : 5;
    for (const d of sc.doors) { const g = off(it, d.m); if (d.o.kind === 'balcony') { if (R !== 'seat' && g < 75) p += (75 - g) * (big ? 0.25 : 0.1); } else if (R === 'bed') p += g < 100 ? 9 : 0; else if (R === 'tv') p += g < 110 ? 9 : 0; else if (R === 'sofa' || R === 'desk') p += g < 75 ? 6 : 0; else if (tall(it) && g < 60) p += 4; else if (R === 'small' && g < 95) p += 4; }
    if (R === 'bed') { if (S.back > 2) p += 60; if (S.win > 5 && S.back < 60) p += S.sill < 40 ? 60 : 9; if (it.w >= 120) for (const g of [S.l, S.r]) p += g < 58 ? 8 + (60 - g) * 0.36 : g < 72 ? 1 : 0; else p += side < 3 ? 0 : 2 + gap * 8; if (m) { const l = toLocal(it, m.m[0], m.m[1]); if (S.wall === m.w) p += 3; if (l[1] > it.d / 2 && Math.abs(l[0]) < it.w / 2 && l[1] < it.d / 2 + 130) p += 4; } return p; }
    if (R === 'sofa') { p += S.back <= 2 ? 0 : S.back < 12 ? 2 : S.back < 75 ? 17 : 8; p += gap * 4; if (S.win > 5 && S.back < 50) p += S.sill < 40 ? 45 : it.h > S.sill + 5 ? 12 : 3; if (S.wall) p += Math.abs(S.at - S.wall.len / 2) * 0.008; if (m) { const l = toLocal(it, m.m[0], m.m[1]); if (l[1] < 5 - it.d / 2) p += S.back > 40 ? 18 : Math.abs(l[0]) < it.w / 2 + 120 ? 5 : 2; } return p; }
    if (R === 'tv') { if (S.back > 2) p += 50; if (S.win > 5 && S.back < 60) p += S.sill < 40 ? 45 : 16; for (const G of sc.glass) { const c = f[0] * G.w.n[0] + f[1] * G.w.n[1], l = toLocal(it, G.m[0], G.m[1]); if (c < -0.9 && l[1] > 0) p += Math.abs(l[0]) < G.o.w / 2 + 70 ? 11 : 3; } return p + gap * 5 + (S.wall ? Math.abs(S.at - S.wall.len / 2) * 0.006 : 0); }
    if (R === 'desk') { if (S.back > 2) p += 14; if (it.kind === 'cornerdesk' && (it.flip ? S.l : S.r) > 2) p += 20; p += gap * 4; let g = 1e9, a = 0; for (const G of sc.glass) { const d = winGap(it, G), c = f[0] * G.w.n[0] + f[1] * G.w.n[1]; if (d < g) { g = d; a = c > 0.7 ? 2.5 : c < -0.7 ? 14 : 0; } } if (g < 1e9) p += clamp((g - 40) * 0.06, 0, 13) + (g < 380 ? a : 0); if (S.win > 5 && it.h > S.sill + 4) p += 8; if (m) { const l = toLocal(it, m.m[0], m.m[1]); if (l[1] > it.d / 2 + 60 && Math.abs(l[0]) < it.w / 2 + 60) p += 3; } return p; }
    if (R === 'table') { let g = 1e9; for (const w of sc.ws) { const d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1] - reach(it, w.n), s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1]; if (s < 0 || s > w.len || d < -1) continue; g = Math.min(g, d); if (d > 2 && d < 45) p += 7; } for (const G of sc.glass) p += Math.min(4, dist(G.m, [it.x, it.y]) * 0.008) / sc.glass.length; if (this.cook.length) p += clamp((Math.min(...this.cook.map(c => apart(c, it))) - 130) * 0.03, 0, 6); return p; }
    if (R === 'wall') { if (S.back > 2) p += 50; p += gap * 5; if (S.win > 5) p += it.h > S.sill + 10 ? 40 : 3; else if (tall(it) && S.winNear < 20) p += 3; if (tall(it) || it.w > 100) p += side < 2 ? -2 : 1.5; else if (S.wall) p += side < 2 ? 0 : Math.min(3, Math.abs(S.at - S.wall.len / 2) * 0.02); return p; }
    if (R === 'small') { let c = 1e9; for (const q of sc.poly) c = Math.min(c, dist(q, [it.x, it.y])); return p + clamp((c - it.w) * 0.05, 0, 6); }
    if (R === 'chair') { let g = 1e9; for (const w of sc.ws) { const s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1] - reach(it, w.n); if (s > 0 && s < w.len && d > -1) g = Math.min(g, d); } p += g > 3 && g < 12 ? 1 : g >= 12 && g < 45 ? 2.5 : 0; for (const G of sc.glass) if (G.o.kind === 'balcony' && winGap(it, G) < 60) p += 10; if (m) { const l = toLocal(it, m.m[0], m.m[1]); if (l[1] < -it.d / 2 && S.back > 40) p += 2; } return p; }
    if (R === 'free') return p + (S.back <= 2 ? gap * 4 : 6); return p;
  }
  /* two pieces together */
  two(a, b) {
    const A = role(a), B = role(b); if (A === 'sofa' && B === 'tv' || A === 'tv' && B === 'sofa') { const s = A === 'sofa' ? a : b, t = s === a ? b : a, l = toLocal(s, t.x, t.y), seat = s.kind === 'corner' ? Math.min(95, s.d * 0.6) - s.d / 2 : s.d / 2, e = l[1] - t.d / 2 - seat + 45, F = angleDiff(s.r, t.r); if (l[1] < 0) return 60; if (F < 170) return F > 80 ? 26 : 50; return Math.min(26, Math.max(0, Math.abs(l[0]) - 15) * 0.13) + (e < 175 ? (175 - e) * 0.2 : e > 370 ? Math.min(20, (e - 370) * 0.07) : 0); }
    let p = pair(a, b); if (A === 'coffee' && B === 'sofa' || A === 'sofa' && B === 'coffee') p *= 1.4; if (A === 'night' && B === 'bed' || A === 'bed' && B === 'night') p *= 1.2;
    const X = A === 'bed' ? b : B === 'bed' ? a : null; if (X && ['hob', 'sink', 'fridge'].includes(X.kind) && apart(a, b) < 130) p += 7;
    /* between two heavy things there is either nothing or a way */ if (LOAD[A] >= 2 && LOAD[B] >= 2) { const g = apart(a, b); if (g > 2 && g < 60) p += 3 + (60 - g) * 0.12; } return p;
  }
  /* what a new piece adds to those that already stand */
  joins(L, it) { let v = this.one(it) + sight(L, it); for (const o of L) if (o.id !== it.id) v += this.two(it, o); const s = squeeze(this.sc, L, it); return v + (s > 0.6 ? 5 + s * 0.45 : 0); }
  soft(L) { let v = 0, s = 0, t = null; for (let i = 0; i < L.length; i++) { const it = L[i]; v += this.one(it); for (let k = i + 1; k < L.length; k++) v += this.two(it, L[k]); s += squeeze(this.sc, L, it); if (role(it) === 'tv') t = it; } for (const b of L) if (role(b) === 'bed' && !L.some(n => role(n) === 'night' && apart(b, n) < 8) && L.some(n => role(n) === 'night')) v += 6; return v + (t ? sight(L, t) : 0) + (s > 1 ? 5 + s * 0.24 : 0); }
  effort(L) { let v = 0; for (const i of L) { const o = this.old.get(i.id); if (!same(i, o)) v += load(i) + dist([i.x, i.y], [o.x, o.y]) * 0.004; } return v; }
  /* everything: also the ways, the free floor and the balance of the room */
  rules(L) {
    const m = this.Q.run(L); let worst = 0, sum = 0; for (const s of m.stops) { const it = s.door ? null : this.old.get(s.to), v = (s.door ? 1.5 : { bed: 1.1, sofa: 1, desk: 0.9, table: 0.8, wall: 0.8, chair: 0.4 }[role(it)] || 0.5) * strait(s.cm, s.door ? 90 : 80); sum += v; worst = Math.max(worst, v); } for (const G of this.sc.glass) if (G.o.kind === 'window') { const w = this.lab.toWin(this.Q, G); if (w < 55) worst += 2 + (55 - w) * 0.06; }
    let x = 0, y = 0, w = 0; for (const i of L) { const k = i.w * i.d; x += i.x * k; y += i.y * k; w += k; } const B = this.sc.B, tilt = w ? Math.hypot((x / w - this.mid[0]) / (B[2] - B[0]), (y / w - this.mid[1]) / (B[3] - B[1])) : 0; return worst + 0.35 * (sum - worst) - Math.min(9, this.lab.open(L)) * 2.4 + Math.max(0, tilt - 0.08) * 22;
  }
  whole(L, k = 1) { return this.soft(L) + this.rules(L) + this.effort(L) * k; }
  legal(L) { return L.every(i => { const o = this.old.get(i.id); return !this.free.includes(o) || !clash(this.sc, L, i); }); }

  /* ---------- the search ---------- */
  /* a piece goes somewhere else and takes along what belongs to it */
  carry(L, it, c) {
    const F = L.filter(o => o.id !== it.id && this.free.some(q => q.id === o.id) && follows(it, o)), ids = new Set(F.map(f => f.id)), now = L.filter(o => o.id !== it.id && !ids.has(o.id)), me = { ...it, x: c.x, y: c.y, r: c.r }; if (clash(this.sc, now, me) || this.blind(me)) return null; now.push(me);
    for (const f of F) { const p = toLocal(it, f.x, f.y), q = toWorld(me, p[0], p[1]); let g = { ...f, x: q[0], y: q[1], r: turn(f.r + me.r - it.r) }, v = clash(this.sc, now, g) || this.blind(g) ? 1e9 : this.joins(now, g); if (v > 6) for (const s of spots(this.sc, now, f)) { if (clash(this.sc, now, s) || this.blind(s)) continue; const w = this.joins(now, s); if (w < v - 1) { v = w; g = s; } } if (v > 1e8) return null; now.push(g); } return now;
  }
  /* one piece after the other to a better place, as long as it helps; heavy = how much moving counts. Every state on the way is kept in "trail" */
  *polish(L, heavy, rounds, trail) {
    let now = this.whole(L, heavy); for (let n = 0; n < rounds; n++) {
      let best = null; const T = []; for (const it of this.free) { const me = L.find(i => i.id === it.id), others = L.filter(i => i.id !== it.id && !(this.free.some(q => q.id === i.id) && follows(me, i))), C = spots(this.sc, others, me).concat([{ ...this.old.get(it.id) }]), seen = []; let k = 0; for (const c of C) { if (same(c, me) || seen.some(q => same(q, c)) || clash(this.sc, others, c) || this.blind(c)) continue; seen.push(c); const quick = this.joins(others, c) + (same(c, it) ? 0 : load(it) * heavy); T.push({ it: me, c, v: quick - this.joins(others, me) - (same(me, it) ? 0 : load(it) * heavy) }); if (++k % 40 === 0) yield; } yield; }
      T.sort((a, b) => a.v - b.v); let k = 0; for (const t of T.slice(0, 26)) { const N = this.carry(L, t.it, t.c); if (!N) continue; const v = this.whole(N, heavy); if (v < now - 0.3 && (!best || v < best.v)) best = { L: N, v }; if (++k % 4 === 0) yield; } if (!best) break; L = best.L; now = best.v; if (trail) trail.push(L);
    } return L;
  }
  /* whole plans, many side by side. first = the kind of piece that is placed before all others */
  *grow(todo, width) {
    let P = [{ L: this.base, v: 0, key: '' }]; for (const it of todo) {
      const N = []; for (const p of P) { const C = spots(this.sc, p.L, it); C.push({ ...it }); const seen = []; let k = 0; for (const c of C) { if (clash(this.sc, p.L, c) || this.blind(c) || seen.some(s => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 4 && s.r === c.r)) continue; seen.push(c); N.push({ p, c, v: p.v + this.joins(p.L, c) + (same(c, it) ? 0 : load(it)) }); if (++k % 60 === 0) yield; } yield; } if (!N.length) return [];
      N.sort((a, b) => a.v - b.v); const cnt = {}, lim = Math.max(3, Math.ceil(width / 6)); P = []; for (const n of N) { const key = n.p.key || (BIG.includes(role(it)) ? [Math.round(n.c.x / 70), Math.round(n.c.y / 70), n.c.r].join() : ''); cnt[key] = (cnt[key] || 0) + 1; if (key && cnt[key] > lim) continue; P.push({ L: n.p.L.concat([n.c]), v: n.v, key }); if (P.length >= width) break; }
    } return P.map(p => p.L);
  }
  /* less than a hand's breadth is no move, and two equal things change names when that saves one */
  tidy(L) {
    const o = L.map(i => ({ ...i })), D = (p, q) => dist([p.x, p.y], [q.x, q.y]) + (angleDiff(p.r, q.r) > 1 ? 40 : 0); for (let i = 0; i < o.length; i++) for (let k = i + 1; k < o.length; k++) { const a = o[i], b = o[k]; if (a.kind !== b.kind || a.w !== b.w || a.d !== b.d || !a.flip !== !b.flip || a.lock || b.lock) continue; const A = this.old.get(a.id), B = this.old.get(b.id); if (D(a, B) + D(b, A) < D(a, A) + D(b, B) - 1) for (const f of ['x', 'y', 'r']) [a[f], b[f]] = [b[f], a[f]]; }
    for (const a of o) { const w = this.old.get(a.id), near = Math.max(12, (this.o.doubt || {})[a.id] || 0); if (same(a, w)) { Object.assign(a, { x: w.x, y: w.y, r: w.r }); continue; } if (angleDiff(a.r, w.r) > 1 || dist([a.x, a.y], [w.x, w.y]) > near) continue; const v = this.whole(o), was = { x: a.x, y: a.y }; Object.assign(a, { x: w.x, y: w.y }); if (clash(this.sc, o, a) || this.whole(o) > v + 3) Object.assign(a, was); } return o;
  }

  /* ---------- in words that a person understands ---------- */
  /* what can be counted in a plan */
  count(L) {
    const { lab, sc } = this, J = judge(sc, L, lab.W), m = J.m, C = { J, pass: Math.min(200, Math.round(m.cm)), open: lab.open(L), stop: {}, win: {}, front: {}, bed: {}, light: {}, back: {}, hit: lab.hits(L) }; for (const s of m.stops) C.stop[s.to] = Math.min(200, Math.round(s.cm)); for (const G of sc.glass) if (G.o.kind === 'window') C.win[G.o.id] = lab.toWin(lab.W, G);
    for (const i of L) { const R = role(i); if (KINDS[i.kind].opens || R === 'desk') C.front[i.id] = lab.front(L, i); if (R === 'bed') C.bed[i.id] = lab.sides(L, i)[i.w >= 120 ? 0 : 1]; if (R === 'desk' && sc.glass.length) { const G = sc.glass.slice().sort((a, b) => winGap(i, a) - winGap(i, b))[0], f = front(i.r); C.light[i.id] = Math.round(winGap(i, G)); C.back[i.id] = f[0] * G.w.n[0] + f[1] * G.w.n[1] < -0.7; } }
    const s = L.find(i => role(i) === 'sofa'), t = L.find(i => role(i) === 'tv'), e = s && t ? eyes(s, t) : null; C.tv = e ? Math.round(e / 5) * 5 : null; C.glare = t && s ? glare(sc, t) : 0; if (s && sc.main) { const l = toLocal(s, sc.main.m[0], sc.main.m[1]); C.rear = l[1] < -s.d / 2 - 15 && Math.abs(l[0]) < s.w / 2 + 120; } if (s) C.view = sc.glass.some(G => { const f = front(s.r), l = toLocal(s, G.m[0], G.m[1]); return f[0] * G.w.n[0] + f[1] * G.w.n[1] < -0.9 && l[1] > 0 && Math.abs(l[0]) < G.o.w / 2 + 60; }); C.heat = this.heat.filter(h => L.some(i => i.id !== h.id && i.w * i.d > 3000 && parts(i).some(q => overlap(h, q) > 6))).length; const ch = L.filter(i => role(i) === 'chair'); C.talk = s && ch.length ? Math.round(Math.max(...ch.map(c => dist([c.x, c.y], [s.x, s.y]))) / 5) * 5 : null; return C;
  }
  /* what got better: [{ key, ref, kind, from, to, v: how much it matters, num: it has a number that can stand alone }], the most important first */
  gains(A, B, L) {
    const G = [], add = (key, v, o) => { if (v > 0) G.push({ key, v, ...o }); }, up = (a, b, goal) => Math.min(goal, b) - Math.min(goal, a), kind = id => (this.old.get(id) || this.room.openings.find(o => o.id === id) || {}).kind; for (const w of A.J.warnings) if (w.kind === 'door' && !B.J.warnings.some(q => q.kind === 'door' && q.a === w.a)) add('door', kind(w.a) === 'balcony' ? 34 : 30, { ref: w.a, kind: kind(w.a), by: kind(w.b) });
    for (const d of this.sc.doors) if (d !== this.sc.main) { const a = A.stop[d.o.id], b = B.stop[d.o.id], g = up(a, b, 110); if (g >= 12 && a < 85 && b >= 60) add(d.o.kind === 'balcony' ? 'balcony' : 'door2', g * 0.55, { ref: d.o.id, kind: d.o.kind, from: a, to: b, num: true }); } { const g = up(A.pass, B.pass, 110); if (g >= 10 && A.pass < 85) add('pass', g * 0.45, { from: A.pass, to: B.pass, num: true }); }
    for (const id in A.bed) { const it = this.old.get(id), a = A.bed[id], b = B.bed[id]; if (a < 58 && b >= 58) add(it.w >= 120 ? 'bed' : 'bed1', 8 + (Math.min(b, 90) - a) * 0.3, { ref: id, kind: it.kind, from: a, to: b, num: true }); } for (const id in A.front) { const it = this.old.get(id), a = A.front[id], b = B.front[id], need = role(it) === 'desk' ? 75 : 70; if (a < need - 6 && b >= a + 12 && b >= 58) add(role(it) === 'desk' ? 'chair' : 'front', (5 + (Math.min(b, 90) - a) * 0.26) * (/wardrobe|pax|hob|sink/.test(it.kind) || role(it) === 'desk' ? 1 : 0.4), { ref: id, kind: it.kind, from: a, to: b, num: true }); }
    if (B.open - A.open >= Math.max(0.6, A.open * 0.15)) add('open', Math.min(26, (B.open - A.open) * 6.5), { from: A.open, to: B.open, num: true }); for (const id in A.light) { const a = A.light[id], b = B.light[id]; if (a - b >= 50 && b < 200) add('light', 5 + (a - b) * 0.06, { ref: id, kind: kind(id), from: a, to: b, num: true }); if (A.back[id] && !B.back[id]) add('back', 13, { ref: id, kind: kind(id) }); }
    const s = L.find(i => role(i) === 'sofa'); if (B.tv && B.tv >= 150 && B.tv <= 450) { if (!A.tv) add('tv', 24, { ref: s.id, from: null, to: B.tv, num: true }); else if (Math.abs(A.tv - 270) - Math.abs(B.tv - 270) > 60 && (A.tv < 175 || A.tv > 390)) add('tvfar', 14, { ref: s.id, from: A.tv, to: B.tv, num: true }); } if (A.glare > B.glare) add('glare', A.glare > 1 ? 12 : 9, {}); if (A.rear && !B.rear) add('rear', 13, {}); if (A.heat > B.heat) add('heat', 13, {}); if (A.talk && B.talk && A.talk > 290 && B.talk < 260) add('talk', 10, { from: A.talk, to: B.talk, num: true }); if (B.view && !A.view && !B.glare) add('view', 7, {}); for (const id in A.win) if (A.win[id] < 45 && B.win[id] >= 60) add('win', 8, { ref: id, from: A.win[id], to: B.win[id], num: true }); return G.sort((a, b) => b.v - a.v);
  }
  /* what got worse and has to be said; null = so much worse that it is no idea */
  losses(A, B, L) {
    const C = []; for (const w of B.J.warnings) { const o = A.J.warnings.find(q => q.id === w.id); if (['overlap', 'outside', 'door'].includes(w.kind) && !(o && o.cm >= w.cm - 0.5) || w.red && !(o && o.red && o.cm <= w.cm + 0.5) && !(w.kind === 'pass' && B.pass >= A.pass + 10)) return null; if (w.kind === 'window' && !o) return null; } if (B.pass < 60 && B.pass < A.pass + 5 && B.pass < Math.max(A.pass - 4, 50)) return null; if (B.pass < A.pass - 5 && B.pass < 75) return null; if (A.tv && !B.tv) return null; if (B.pass < 58) C.push({ key: 'still', to: B.pass });
    if (B.open < A.open * 0.55 && A.open - B.open > 1.5) return null; if (B.open < A.open * 0.8 && A.open - B.open > 0.8) C.push({ key: 'open', from: A.open, to: B.open }); for (const id in A.bed) if (A.bed[id] >= 58 && B.bed[id] < 52) { if (this.old.get(id).w >= 120 || B.bed[id] < 40) C.push({ key: 'bed', ref: id, from: A.bed[id], to: B.bed[id] }); } for (const id in A.light) if (B.light[id] > A.light[id] + 60 && B.light[id] > 120) C.push({ key: 'light', ref: id, from: A.light[id], to: B.light[id] }); if (B.glare > A.glare) C.push({ key: 'glare' }); if (B.heat > A.heat) C.push({ key: 'heat' }); void L; return C;
  }
  /* ready to be shown, or null */
  offer(L, pts0) {
    const T = this.tidy(L); if (!this.legal(T)) return null; const pts = this.whole(T), A = this.now, B = this.count(T), C = this.losses(A, B, T); if (!C || C.length > (pts0 - pts > 100 ? 2 : 1) || pts0 - pts < 9) return null; const G = this.gains(A, B, T), n = G.find(g => g.num); if (!n || G.reduce((s, g) => s + g.v, 0) < 11 + C.length * 8) return null;
    const before = solid(this.L), moves = order(this.sc, before, before.map(i => T.find(q => q.id === i.id))); if (!moves) return null; const used = new Set(), items = this.L.map(i => { if (flat(i)) return role(i) === 'rug' && !KINDS[i.kind].sky && !i.lock ? layRug(this.sc, T, i, used) : i; return T.find(q => q.id === i.id); }), pose = i => ({ x: i.x, y: i.y, r: i.r }); for (const i of items) if (flat(i)) { const o = this.old.get(i.id); if (!same(i, o)) moves.push({ id: i.id, from: pose(o), to: pose(i) }); }
    if (!moves.length) return null; const heavy = moves.filter(m => !m.wait && load(this.old.get(m.id)) >= 2).length, t = this.old.get((T.find(i => role(i) === 'tv') || {}).id), t1 = t && T.find(i => i.id === t.id), notes = []; if (t && !same(t, t1) && angleDiff(t.r, t1.r) > 1) notes.push('socket'); return { L: T, bare: pts - this.effort(T), B, G, C, n, moves, heavy, pts, items, notes };
  }
}
/* which name an idea can carry, the best first. What its number says comes before what is only true as well */
const NAMES = { balcony: 'balcony', door2: 'door2', pass: 'pass', bed: 'bed', bed1: 'bed1', front: 'front', chair: 'chair', open: 'open', light: 'light', tv: 'tv', tvfar: 'tvfar', talk: 'talk', win: 'win', door: 'door', view: 'view', glare: 'glare', rear: 'rear', heat: 'heat', back: 'back' };
/* really another room: two heavy things stand elsewhere, or the bed or the sofa at another wall */
const other = (A, B) => { let n = 0; const first = A.filter(i => !i.lock && ['bed', 'sofa'].includes(role(i))).length; for (const a of A) { if (a.lock || (LOAD[role(a)] || 1) < 2) continue; const b = B.find(q => q.id === a.id), d = dist([a.x, a.y], [b.x, b.y]), t = angleDiff(a.r, b.r) > 20 && !(role(a) === 'table' && angleDiff(a.r, b.r) > 160); if (d > 90 || t) n += ['bed', 'sofa'].includes(role(a)) && (t || d > 150) ? 2 : 1; } return n > (first ? 1 : 0) && (first && n > 2 || !first && A.every(a => { const b = B.find(q => q.id === a.id); return a.lock || !['table', 'desk'].includes(role(a)) || dist([a.x, a.y], [b.x, b.y]) > 90; }) || first && A.some(a => { const b = B.find(q => q.id === a.id); return ['bed', 'sofa'].includes(role(a)) && (dist([a.x, a.y], [b.x, b.y]) > 90 || angleDiff(a.r, b.r) > 20); })); };
/* two or three of all that was found: the best, then what is really another room */
function pick(D, O) {
  O.sort((a, b) => a.pts - b.pts); const out = [], best = O[0]; if (!best) return out; const gain = D.pts0 - best.pts, names = new Set(), said = D.said && O.includes(D.said.q) ? D.said : null, name = q => { if (said && q === said.q) return said.g; for (const g of q.G) if (NAMES[g.key] && !names.has(g.key) && !(said && g.key === said.g.key)) return g; return null; }, take = (q, few) => { if (out.length > 2 || out.some(o => !other(o.L, q.L))) return; let g = name(q); if (few && q.heavy < 3 && out.length) g = { ...(g || q.n), few: true }; if (!g) return; names.add(g.few ? 'few' : g.key); const n = g.num ? g : q.G.find(o => o.num && !out.some(p => p.n.key === o.key && p.n.to === o.to)) || q.n; out.push({ ...q, q, few: !!few, name: g.few ? 'few' : g.key, g, n }); };
  take(best); /* the same for less work: worth a place of its own */ const few = O.filter(q => q.heavy < best.heavy - 1 && D.pts0 - q.pts > gain * 0.5 && q.bare < best.bare + 26).sort((a, b) => a.heavy - b.heavy || a.pts - b.pts)[0]; for (const q of O) { if (out.length > (few ? 1 : 2)) break; if (D.pts0 - q.pts > gain * 0.55 && q.pts < best.pts + 24) take(q); } if (few) take(few, true); return out;
}
const early1 = (D, all) => { const q = pick(D, all.slice())[0]; if (!q) return []; D.said = { q: q.q, g: q.g }; return [show(D, q, 0)]; };
const show = (D, q, i) => { const why = q.G.filter(g => g.key !== q.n.key && g.key !== q.name && !(g.key === 'pass' && ['balcony', 'door2'].includes(q.n.key)) && !(q.n.key === 'pass' && ['balcony', 'door2'].includes(g.key)) && !(g.key === 'door' && ['balcony', 'door2'].includes(q.name))); return { id: 'plan:' + i + ':' + q.name, kind: 'plan', group: 'whole', free: true, name: q.name, on: q.g.kind || null, n: { key: q.n.key, ref: q.n.ref || null, kind: q.n.kind || null, from: q.n.from === undefined ? null : q.n.from, to: q.n.to }, why: why.filter((g, k) => why.findIndex(o => o.key === g.key) === k).slice(0, 2).map(({ key, from, to, kind, by }) => ({ key, from, to, kind, by })), costs: q.C, moves: q.moves, heavy: q.heavy, stay: D.free.filter(f => !q.moves.some(m => m.id === f.id)).map(f => f.kind), put: [], gone: [], size: [], notes: q.notes, about: Object.values(D.o.doubt || {}).some(v => v >= 20), pts: Math.round(q.pts), room: { ...D.room, items: q.items } }; };

export function* plans(room, o = {}) {
  const D = new Desk(room, o), all = [], start = solid(room.items); if (D.free.filter(i => BIG.includes(role(i))).length < 1 || D.free.length > 22) { yield { ideas: [], now: 0, end: true, few: true }; return; } D.pts0 = D.whole(start); D.now = D.count(start); yield null;
  const add = L => { const q = D.offer(L, D.pts0); if (q && !all.some(a => alike(a.L, q.L) > 0.97)) all.push(q); };
  /* 1. from where things stand, little by little: moving counts double */
  const trail = []; yield* D.polish(start, 2, 6, trail); for (const L of trail) { add(L); yield; } const first = early1(D, all); if (first.length) yield { ideas: first, now: Math.round(D.pts0) };
  /* 2. whole plans: the usual order, then with the cupboards and tables first */
  const T = D.free, W = T.length > 14 ? 16 : T.length > 9 ? 24 : 34, late = i => ['sofa', 'coffee', 'tv', 'chair'].includes(role(i)) ? 1 : 0; let P = yield* D.grow(T, W); if (!D.late(2200)) { const N = T.slice().sort((a, b) => late(a) - late(b)); if (N.some((i, k) => i !== T[k])) P = P.concat(yield* D.grow(N, W >> 1)); }
  if (o.debug) Object.assign(o.debug, { P: P.length, D }); const V = []; for (const L of P) { if (D.legal(L)) V.push({ L, v: D.whole(L) }); yield; } V.sort((a, b) => a.v - b.v); const S = []; for (const q of V) { if (S.length > 7) break; if (S.every(s => alike(s.L, q.L) < 0.75)) S.push(q); }
  if (o.debug) Object.assign(o.debug, { V: V.slice(0, 3).map(v => Math.round(v.v)), S: S.slice() });
  let told = first.length > 0; for (const q of S) { if (D.late(3500)) { add(q.L); continue; } add(q.L); const early = () => { if (told || !all.length) return null; told = true; return { ideas: early1(D, all), now: Math.round(D.pts0) }; }; yield early(); const L = yield* D.polish(q.L, 1, 5); add(L); yield early(); }
  const out = pick(D, all); yield { ideas: out.map((q, i) => show(D, q, i)), now: Math.round(D.pts0), end: true };
}
/* the same room in the words of ideas.js: which of its characters a plan has, and the number that proves it */
export const asWhole = i => ({ balcony: ['space', 'pass'], door2: ['space', 'pass'], pass: ['space', 'pass'], open: ['open', 'open'], light: ['light', 'near'], talk: ['talk', 'talk'], front: ['fix', 'front', i.n.ref], bed: ['fix', 'bed', i.n.ref] })[i.n.key] || ['fix', 'pass'];
export function plansNow(room, o) { let r = { ideas: [], now: 0 }; for (const x of plans(room, o)) if (x) r = x; return r; }

