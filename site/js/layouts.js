import { headroom } from './clearance.js';
/* Better layouts with the person's own furniture. The big things are placed first and the rest around them, many plans side by side;
   the best ones are walked through and measured, and only a plan that is clearly better than the present one is shown. Same room, same answer. */
import { dist, angleDiff, toLocal, clamp, corners, overlap } from './geom.js';
import { KINDS, role, flat, parts, seatsOf, sides, zones, mayShare, mayStandBefore } from './catalog.js';
import { ahead, edges } from './fit.js';
import { scene, Walk } from './walk.js';
import { single, pair, spots, clash, squeeze, sight, layRug } from './taste.js';
import { judge, toll, FINE, RED } from './core.js';

const ORDER = { bed: 0, night: 1, sofa: 2, tv: 3, coffee: 4, wall: 6, table: 7, desk: 8, chair: 5, free: 9, seat: 10, pouf: 11, small: 12 }, LIGHT = { seat: 1, small: 1, pouf: 1, night: 1, coffee: 1 };
const same = (a, b) => Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && angleDiff(a.r, b.r) < 1;
const effort = (it, old) => same(it, old) ? 0 : LIGHT[role(it)] ? 0.3 : 1.2 + Math.min(1.2, it.w * it.d / 20000);
/* points of one piece among others; big = no further than this, to stop early */
function worth(sc, items, it, old) { let p = single(sc, it) + effort(it, old) + sight(items, it); for (const o of items) if (o.id !== it.id && !flat(o)) p += pair(it, o); const s = squeeze(sc, items, it); return p + (s > 0.6 ? 6 + s * 0.35 : 0); }

/* how far from the window people sit, how many seats can really be used */
export function facts(sc, items) {
  let l = 0, w = 0, seats = 0; const W = { desk: 2, sofa: 1.5, table: 1, chair: 0.7 }; for (const it of items) {
    const R = role(it), k = W[R]; if (k && sc.glass.length) { l += k * Math.min(...sc.glass.map(G => { const c = clamp((it.x - G.w.a[0]) * G.w.t[0] + (it.y - G.w.a[1]) * G.w.t[1], G.o.at, G.o.at + G.o.w); return Math.hypot(it.x - G.w.a[0] - G.w.t[0] * c, it.y - G.w.a[1] - G.w.t[1] * c); })); w += k; }
    if (R === 'pouf' || R === 'seat' || !seatsOf(it)) continue; const Z = zones(it), E = edges({ ...sc.room, items }, b => b.id === it.id || mayStandBefore(it, b), sc.ws); let ok = 0; for (const z of Z) { const q = toLocal(it, z.x, z.y), side = Math.abs(q[0]) > Math.abs(q[1]) && R === 'table', r = side ? it.r + (q[0] > 0 ? 270 : 90) : it.r + (q[1] < 0 ? 180 : 0), f = ahead({ x: z.x, y: z.y, r }, -(side ? z.w : z.d) / 2, (side ? z.d : z.w) / 2, E); if (!f || f.cm > (R === 'table' ? 55 : 33)) ok++; } seats += R === 'table' ? Math.round(seatsOf(it) * ok / (Z.length || 1)) : ok ? seatsOf(it) : 0;
  } return { light: w ? Math.round(l / w) : null, seats };
}

/* many plans side by side: every step adds one piece to each plan and keeps the best */
export function* grow(sc, base, todo, old, width) {
  let P = [{ items: base, v: 0, key: '' }]; for (const it of todo) {
    const N = []; for (const p of P) { const L = spots(sc, p.items, it); L.push({ ...old.get(it.id) }); const seen = []; let any = false; for (const c of L) { if (clash(sc, p.items, c)) continue; const v = p.v + worth(sc, p.items, c, old.get(it.id)); if (seen.some(s => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) < 4 && s.r === c.r)) continue; seen.push(c); any = true; N.push({ items: p.items.concat([c]), v, key: p.items.length === base.length ? [Math.round(c.x / 40), Math.round(c.y / 40), c.r].join() : p.key }); } if (!any) p.dead = true; yield; }
    if (!N.length) return []; N.sort((a, b) => a.v - b.v); const cnt = {}, lim = Math.ceil(width / 5); P = []; for (const n of N) { cnt[n.key] = (cnt[n.key] || 0) + 1; if (cnt[n.key] > lim) continue; P.push(n); if (P.length >= width) break; }
  } return P;
}
const GOALS = { space: { way: 2, light: 0.01, seat: 1 }, light: { way: 1, light: 0.14, seat: 1 }, seats: { way: 1, light: 0.02, seat: 7 } };

export function* search(room) {
  if (room.items.some(it => headroom(room,it).state === 'no')) { yield {done: []}; return; }
  const sc = scene(room), items = room.items, old = new Map(items.map(i => [i.id, i])), todo = items.filter(i => !i.lock && !flat(i)).sort((a, b) => ORDER[role(a)] - ORDER[role(b)] || b.w * b.d - a.w * a.d), base = items.filter(i => i.lock && !flat(i)), solid = items.filter(i => !flat(i)); if (!todo.length || todo.length > 24) { yield { done: [] }; return; }
  const W = new Walk(sc), Q = new Walk(sc, 10), J0 = judge(sc, items, W), F0 = facts(sc, items), n = todo.length, cheap = L => { let v = 0; for (let i = 0; i < L.length; i++) { const it = L[i], o = old.get(it.id); v += single(sc, it) + effort(it, o); for (let k = i + 1; k < L.length; k++) v += pair(it, L[k]); } let s = 0, t = null; for (const it of L) { s += squeeze(sc, L, it); if (role(it) === 'tv') t = it; } if (t) v += sight(L, t); return v + (s > 1 ? 6 + s * 0.2 : 0); };
  let pool = yield* grow(sc, base, todo, old, n > 6 ? 40 : 60); if (!pool.length) { yield { done: [] }; return; }
  for (const p of pool) { p.v = cheap(p.items); p.cm = Q.run(p.items).cm; p.f = facts(sc, p.items); yield; }
  const score = (p, g) => p.v + toll(Math.min(p.cm, 110)) * GOALS[g].way - Math.min(p.cm, 110) * 0.04 * GOALS[g].way + (p.f.light || 0) * GOALS[g].light - p.f.seats * GOALS[g].seat, done = [], out = [];
  for (const g of ['space', 'light', 'seats']) {
    let T = pool.slice().sort((a, b) => score(a, g) - score(b, g)).slice(0, 4);
    /* one piece after the other: is there a better place for it now? */
    for (let k = 0; k < T.length; k++) for (let pass = 0; pass < 2; pass++) { let moved = false; for (const t of todo) { const p = T[k], o = p.items.filter(i => i.id !== t.id), now = worth(sc, o, p.items.find(i => i.id === t.id), old.get(t.id)), L = spots(sc, o, t).concat([{ ...old.get(t.id) }]).filter(c => !clash(sc, o, c)); for (const c of L) c.v = worth(sc, o, c, old.get(t.id)); L.sort((a, b) => a.v - b.v); for (const c of L.slice(0, 3)) { if (c.v > now + 6) break; const { v, ...it } = c, q = { items: o.concat([it]) }; q.v = cheap(q.items); q.cm = Q.run(q.items).cm; q.f = facts(sc, q.items); if (score(q, g) < score(T[k], g) - 0.05) { T[k] = q; moved = true; } } yield; } if (!moved) break; }
    pool = pool.concat(T); T = pool.slice().sort((a, b) => score(a, g) - score(b, g)).slice(0, 14);
    for (const p of T) { yield; const L = tidy(sc, items, p.items); if (done.some(d => alike(d, L) > 0.72)) continue; const q = offer(sc, room, L, g, J0, F0, W); if (!q || out.some((o, i) => alike(done[i], L) > 0.45 && (g === 'light' ? o.f.light < q.f.light + 25 : g === 'seats' && o.f.seats >= q.f.seats))) continue; const m = order(sc, solid, L); if (!m) continue; q.moves = m; done.push(L); const used = new Set(), all = items.map(i => flat(i) ? i : L.find(k => k.id === i.id)), rugs = items.filter(flat).map(r => layRug(sc, all.filter(i => !flat(i)), r, used)); q.room = { ...room, items: all.map(i => flat(i) ? rugs.find(r => r.id === i.id) : i) }; for (const r of rugs) if (!same(r, old.get(r.id))) m.push(step(old.get(r.id), r)); out.push(q); break; }
  }
  for (const q of out) delete q.f; yield { done: out };
}
/* two equal pieces change names if that saves a move */
function tidy(sc, items, L) { const o = L.map(i => ({ ...i })); for (let i = 0; i < o.length; i++) for (let k = i + 1; k < o.length; k++) { const a = o[i], b = o[k]; if (a.kind !== b.kind || a.w !== b.w || a.d !== b.d || !a.flip !== !b.flip || a.lock || b.lock) continue; const A = items.find(q => q.id === a.id), B = items.find(q => q.id === b.id), d = (p, q) => dist([p.x, p.y], [q.x, q.y]) + (angleDiff(p.r, q.r) > 1 ? 40 : 0); if (d(a, B) + d(b, A) < d(a, A) + d(b, B) - 1) for (const f of ['x', 'y', 'r']) [a[f], b[f]] = [b[f], a[f]]; }
  for (const a of o) { const w = items.find(q => q.id === a.id), p = { ...a, x: w.x, y: w.y, r: w.r }; if (same(a, w) && !clash(sc, o, p)) Object.assign(a, p); } return o; } // less than a centimetre is no move
/* 1 = the same plan */
export function alike(a, b) { let s = 0, w = 0; for (const x of a) { if (x.lock || LIGHT[role(x)]) continue; const y = b.find(q => q.id === x.id), m = Math.sqrt(x.w * x.d); w += m; s += m * clamp(1 - dist([x.x, x.y], [y.x, y.y]) / 120, 0, 1) * (angleDiff(x.r, y.r) < 20 ? 1 : 0.4); } return w ? s / w : 1; }
const LESS = { outside: 1, overlap: 1, door: 1 }; // here fewer cm are better, elsewhere more
/* does the plan earn its place? Ten more centimetres at the narrowest spot, or a warning fewer, and no new red one; and it must bring what its name says. */
function offer(sc, room, L, goal, J0, F0, W) {
  const J = judge(sc, L, W), F = facts(sc, L), a = Math.round(J0.m.cm), b = Math.round(J.m.cm), n0 = J0.warnings.length, n1 = J.warnings.length; if (J.warnings.some(w => w.red && !J0.warnings.some(o => o.red && o.id === w.id && (LESS[w.kind] ? w.cm <= o.cm : w.cm >= o.cm)))) return null;
  const wider = Math.min(b, 100) - Math.min(a, 100) >= 10, fewer = n1 < n0; if (!wider && !fewer || b < Math.min(a, FINE) || n1 > n0) return null; let gain = wider ? { key: 'pass', from: a, to: b } : { key: 'warnings', from: n0, to: n1 };
  if (goal === 'light') { if (F.light === null || F0.light - F.light < 40) return null; gain = { key: 'light', from: F0.light, to: F.light }; } if (goal === 'seats') { if (F.seats <= F0.seats) return null; gain = { key: 'seats', from: F0.seats, to: F.seats }; }
  const loss = [['seats', F0.seats, F.seats, (F0.seats - F.seats) * 2], ['pass', a, b, b < 100 ? (a - b) / 8 : 0], ['light', F0.light, F.light, F.light === null ? 0 : (F.light - F0.light) / 40]].filter(q => q[3] >= 1 && q[0] !== gain.key).sort((x, y) => y[3] - x[3])[0]; return { goal, room: null, f: F, gain, loss: loss ? { key: loss[0], from: loss[1], to: loss[2] } : null, moves: [] };
}
const pose = i => ({ x: i.x, y: i.y, r: i.r }), step = (a, b, o) => ({ id: a.id, from: pose(a), to: pose(b), ...o });
/* an order in which every piece finds its new place empty. If two stand in each other's way, one waits somewhere free (wait: true); as few as possible wait. */
export function order(sc, before, after) {
  const start = new Map(before.map(i => [i.id, i])), size = i => i.w * i.d, hits = (a, b) => !mayShare(a, b) && parts(a).some(p => parts(b).some(q => overlap(p, q) > 0.2)), todo = after.filter(a => { const b = start.get(a.id); return a.x !== b.x || a.y !== b.y || a.r !== b.r; }).sort((a, b) => size(b) - size(a));
  const go = (now, left, waits, out) => {
    now = new Map(now); left = left.slice(); out = out.slice(); for (let i; (i = left.findIndex(a => [...now.values()].every(o => o.id === a.id || !hits(a, o)))) >= 0;) { const [a] = left.splice(i, 1); out.push(step(now.get(a.id), a)); now.set(a.id, a); } if (!left.length) return out; if (!waits) return null;
    for (const a of left.filter(a => !out.some(m => m.wait && m.id === a.id) && left.some(b => b.id !== a.id && hits(now.get(a.id), b))).reverse()) {
      const it = now.get(a.id), O = [...now.values()].filter(o => o.id !== a.id), L = spots(sc, O, { ...it, kind: 'other' }).map(p => ({ ...p, kind: it.kind, v: dist([p.x, p.y], [it.x, it.y]) })).sort((p, q) => p.v - q.v).find(p => !clash({ ...sc, doors: [] }, O, p) && left.every(b => b.id === a.id || !hits(b, p))); if (!L) continue; const { v, ...p } = L, r = go(new Map(now).set(a.id, p), left, waits - 1, out.concat([step(it, p, { wait: true })])); if (r) return r;
    } return null;
  };
  for (let k = 0; k < 4; k++) { const r = go(start, todo, k, []); if (r) return r; } return null;
}
