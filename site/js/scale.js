/* How long is a centimetre? The one place that decides the size of a room and how far one may trust it.
     size(room, o) → { k, sd, err, by, votes, odd, guess, net }
       room: { holes, H, cams, net, P } as finish() of scan-room.js has them: everything in the room's own units, right in shape, unknown in size
       k: cm per unit;  err: doubt in parts, right in 9 cases of 10;  sd: the same as 1 σ;  net: handed through
       by: 'track' | 'phone' | 'sheet' | 'typed' | 'height' | 'door' | 'none' (the last two are guesses: with a door, without).  votes: what each opinion says, for the lab
       odd: a true measure is there, but everything usual in the room says more than a quarter more or less: the page should ask
     o: raw (what the distances of the net were multiplied with since it gave them),
        metric (the phone tracked itself), unit (cm per height of the lens, already decided), lens { cm, err } (height of the lens as the phone measured it),
        sheet (from sheet.js), known [{ a, b, cm, err, why }] (lengths in the photo) or { door, top } (typed in the scan), photo, roof, eye, body
     unsure(err, bad)                          → the ± of a guess when the room was read badly (bad of photo())
     again({ draft, view, scale }, sheet)      → the same room with a sheet that was found afterwards, or null when there is nothing to change
     lineOf(view, a, b, cm, { room, wide })    → an entry for o.known from two dots that a person has put on the photo
     rescale(draft, k, err, by)                → a finished draft in another size, everything that was measured in the photo with it
   Every opinion is a curve over all sizes: a hill where it is right, and long flat tails, because every opinion can be plainly wrong (a door of 180 cm, a wrong sheet).
   All curves are multiplied; k is the middle of the product and ± is read off it. So one wrong opinion is outvoted, a true measure decides by being narrow,
   and opinions that contradict each other make the ± wide instead of being hidden. The numbers in USUAL are set by rooms with true depth (lab/votes.mjs).
   Plain sums, no page. */
import { spot, gap, name } from './view.js';
const med = L => { const a = L.slice().sort((x, y) => x - y); return a.length ? a[a.length >> 1] : NaN; }, sq = v => v * v, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

/* what is usual: [cm, spread in parts (1 σ), how often it is plainly wrong] */
export const USUAL = {
  held: [145, 0.1, 0.15], // the height at which a phone is held for a photo, 145 ± 14
  roof: [262, 0.12, 0.2], // ceilings 240 to 280
  leaf: [204, 0.11, 0.2], door: [204, 0.12, 0.3], // a leaf is 198 to 210 high here, 203 in the US; read out of one photo it comes out between 158 and 234
  net: [0.93, 0.13, 0.05], // the depth net, 1 = right: between 0.77 and 1.14 in 172 rooms
  exact: [0.985, 0.05, 0.01], // the large net of the second look (big.js): between 0.9 and 1.08 in 88 rooms
  // tops of things as the net sees them: tables between 44 and 95, so they weigh little
  work: [88, 0.12, 0.3], table: [66, 0.15, 0.3], seat: [45, 0.2, 0.3], chair: [45, 0.2, 0.5], bed: [55, 0.25, 0.3], low: [43, 0.2, 0.3], sink: [83, 0.15, 0.4],
};
/* the same for the scan by turning round: every door is seen whole and from several places, and the phone is held at eye height (body: the person said how tall they are) */
export const TURNED = { held: [150, 0.075, 0.05], body: 0.045, roof: [268, 0.075, 0.15], leaf: [208, 0.042, 0.1], door: [208, 0.042, 0.1], net: [1, 0.11, 0.08] };
/* how high the thing is on which a sheet lies: name of the net → [cm, spread in cm] */
const UNDER = { 15: [74, 4], 33: [74, 4], 45: [90, 4], 70: [90, 4], 73: [90, 4], 64: [43, 8], 7: [55, 9], 57: [55, 9], 23: [45, 7], 30: [45, 7] };
/* opinions out of one photo err together: two of them do not weigh as much as two */
export const TRUST = { guess: 0.7 };

/* ---------- many opinions → one ---------- */
/** L: [{ v: log of cm per unit, sd, by, wild: how often it is plainly wrong }] → { v: the middle, lo, hi: 9 of 10 lie between } */
export function weigh(L, trust = 1) {
  if (!L.length) return null; const c = med(L.map(q => q.v)), a = Math.min(c - 0.7, ...L.map(q => q.v - 0.2)), b = Math.max(c + 0.7, ...L.map(q => q.v + 0.2)), st = Math.min(0.004, Math.max(0.0008, Math.min(...L.map(q => q.sd)) / 5)), n = Math.ceil((b - a) / st), P = new Float64Array(n); let top = -1e9;
  for (let i = 0; i < n; i++) { const x = a + i * st; let s = 0; for (const q of L) { const w = q.wild ?? 0.1; s += Math.log((1 - w) * Math.exp(-0.5 * sq((x - q.v) / q.sd)) / q.sd + w * Math.exp(-0.5 * sq((x - q.v) / 0.35)) / 0.35); } P[i] = s * trust; if (P[i] > top) top = P[i]; }
  let all = 0; for (let i = 0; i < n; i++) all += P[i] = Math.exp(P[i] - top); const at = t => { let s = 0, i = 0; while (i < n - 1 && s + P[i] < t * all) s += P[i++]; return a + (i + (t * all - s) / (P[i] || 1)) * st; }; return { v: at(0.5), lo: at(0.05), hi: at(0.95) };
}

/* ---------- true measures ---------- */
/** v: a view (view.js) in any unit, room: { poly, h } in the same unit → cm per unit out of what was really measured */
export function measured(v, room, o) {
  const T = [], p2 = v.p[2], add = (k, sd, by, wild) => { if (k > 0 && isFinite(k)) T.push({ v: Math.log(k), sd: Math.max(0.006, sd), by, wild }); };
  if (o.lens && o.lens.cm > 20) add(o.lens.cm / p2, Math.hypot((o.lens.err || 2) / o.lens.cm, 0.028)/* a phone that is one degree off moves the floor too */, 'phone', 0.01);
  const S = o.sheet; if (S && S.at) {
    if (S.eye) { // the height of the lens, and the way to the sheet along the floor of this room. Where the two differ the room was read with the phone tilted a little wrong: the way is then the better measure for walls
      const D = v.R ? [0, 1, 2].map(i => v.R[i * 3] * (S.mid[0] - 0.5) / v.fx + v.R[i * 3 + 1] * (0.5 - S.mid[1]) / v.fy + v.R[i * 3 + 2]) : null, kh = S.eye.cm / p2, kd = D && D[2] < -0.05 ? S.dist * -D[2] / p2 / Math.hypot(...D) : 0, off = kd ? Math.abs(Math.log(kd / kh)) : 0;
      if (!(off < 0.25)) add(kh, Math.hypot(S.err || 0.02, 0.03), 'sheet', 0.03); else { add(kh, Math.hypot(S.err || 0.02, 0.012, off), 'sheet', 0.02); if (kd) add(kd, Math.hypot(S.errd || S.err || 0.02, 0.012, 0.5 * off), 'sheet', 0.02); }
    }
    else if (v.dep) { const q = spot(v, ...S.mid, room), e = S.err || 0.02; if (q) { const d = Math.hypot(q[0] - v.p[0], q[1] - v.p[1], q[2] - p2), low = S.at.reduce((a, b) => b[1] > a[1] ? b : a), u = UNDER[name(v, ...S.mid)] || UNDER[name(v, low[0], Math.min(0.999, low[1] + 0.02))];
      if (S.on === 'wall') add(S.dist / d, Math.hypot(e, q.on !== null ? 0.025 : 0.07), 'sheet', 0.03); else if (u) add((S.over + u[0]) / p2, Math.hypot(e, u[1] / (S.over + u[0])), 'sheet', 0.04); else add(S.dist / d, Math.hypot(e, 0.08), 'sheet', 0.05); } }
  }
  if (Array.isArray(o.known) && v.dep) for (const e of o.known) {
    if (e.why === 'sheet' || !(e.cm > 0)) continue; const A = spot(v, ...e.a, room), B = spot(v, ...e.b, room); if (!A || !B) continue; const d = [0, 1, 2].map(i => A[i] - B[i]), L = Math.hypot(...d); if (!(L > 0)) continue;
    // across the view a length is good, towards the lens it lives on the distances
    const m = [0, 1, 2].map(i => (A[i] + B[i]) / 2 - v.p[i]), away = Math.abs(d[0] * m[0] + d[1] * m[1] + d[2] * m[2]) / L / Math.hypot(...m), on = A.on !== null && B.on !== null; add(e.cm / L, Math.hypot((e.err || 1) / e.cm / 1.65, on ? 0.02 : 0.05, (on ? 0.03 : 0.12) * away), 'typed', 0.03);
  }
  return T;
}

/* ---------- usual things ---------- */
/** how high the flat tops of tables, worktops, beds and seats lie, in units: { name: [height, how many places, part of all places of that name] } */
const TOPS = { 45: 'work', 70: 'work', 73: 'work', 15: 'table', 33: 'table', 64: 'low', 7: 'bed', 23: 'seat', 30: 'seat', 31: 'seat', 19: 'chair', 75: 'chair', 47: 'sink' };
export function tops(m) {
  const out = {}; m.cams.forEach((C, i) => { const f = C.f, a = m.net[i], L = {}; if (!a || !f || !f.dep) return; const R = C.R, s = 2, lab = (u, v) => C.lab[Math.min(C.H - 1, v * C.H | 0) * C.W + Math.min(C.W - 1, u * C.W | 0)], at = (x, y) => { const z = a.k * f.dep[y * f.dw + x] * 100 + a.b, p = ((x + 0.5) / f.dw - 0.5) / C.fx, q = (0.5 - (y + 0.5) / f.dh) / C.fy; return [C.p[0] + (R[0] * p + R[1] * q + R[2]) * z, C.p[1] + (R[3] * p + R[4] * q + R[5]) * z, C.p[2] + (R[6] * p + R[7] * q + R[8]) * z, z]; };
    for (let y = s; y < f.dh - s; y += 2) for (let x = s; x < f.dw - s; x += 2) { const g = TOPS[lab((x + 0.5) / f.dw, (y + 0.5) / f.dh)]; if (!g) continue; const p = at(x, y); if (!(p[3] > 30 && p[3] < 600) || p[2] < 0.1 * C.p[2] || p[2] > C.p[2] * 0.95) continue; const b = at(x + s, y), c = at(x - s, y), d = at(x, y - s), e = at(x, y + s), u = [b[0] - c[0], b[1] - c[1], b[2] - c[2]], v = [d[0] - e[0], d[1] - e[1], d[2] - e[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n); if (l > 0 && Math.abs(n[2]) > 0.88 * l) (L[g] ??= []).push(p[2]); }
    for (const g in L) { const Z = L[g].sort((p, q) => p - q); if (Z.length < 40) continue; const w = 0.018 * C.p[2]; let best = 0, z = 0; for (let j = 0, i0 = 0, i1 = 0; j < Z.length; j++) { while (Z[i0] < Z[j] - w) i0++; while (i1 < Z.length && Z[i1] <= Z[j] + w) i1++; if (i1 - i0 > best) { best = i1 - i0; z = med(Z.slice(i0, i1)); } } if (!out[g] || best > out[g][1]) out[g] = [z, best, best / Z.length]; }
  }); return out;
}
/** r: { eye: height of the lens, H, doors: [{ h, leaf }], net: [1 = right], tops } in units */
export function guesses(r, o) {
  const L = [], U = o.photo ? USUAL : TURNED, add = ([cm, sd, wild], unit, by, f = 1) => { const v = Math.log(cm / unit); if (isFinite(v)) L.push({ v, sd: sd * f, by, wild }); };
  if (o.eye !== 0 || !r.net.length) add(o.body && (!o.photo || o.tracked) ? [o.body * 0.936 + 1, U.body || TURNED.body, 0.05] : U.held, r.eye, 'held'); if ((!o.photo && !o.bare) || o.roof) add(U.roof, r.H, 'ceiling');
  if (r.doors.length) { const leaf = r.doors.filter(d => d.leaf), D = leaf.length ? leaf : r.doors; add(leaf.length ? U.leaf : U.door, med(D.map(d => d.h)), 'door', D.length > 1 ? 0.85 : 1); }
  if (r.net.length) add(o.photo && o.sharp ? U.exact : U.net, med(r.net), 'depth'); for (const g in r.tops || {}) { const [z, n, part] = r.tops[g]; if (U[g] && n > 150 && part > 0.45) add(U[g], z, g); }
  return L;
}
export function size(m, o = {}) {
  const { holes, H, cams, net, P } = m, C = cams[0], K = Array.isArray(o.known) ? {} : o.known || {}, flat = (k, sd, by) => ({ k, sd, err: sd * 1.65, by, net, votes: [], odd: false });
  if (o.unit) return flat(o.unit / C.p[2], 0.02, 'none'); if (o.metric) return flat(1, o.metric === true ? 0.012 : o.metric, 'track'); if (K.top) return flat(K.top / H, 0.012, 'height');
  const D = holes.filter(h => h.kind === 'door' && h.sure && h.h < H - 12); if (K.door && D.length) return flat(K.door / med(D.map(d => d.h)), 0.018, 'door');
  const r = { eye: C.p[2], H, doors: D.map(d => ({ h: d.h, leaf: !!d.leaf })), net: net.filter(Boolean).map(q => q.k1 * (o.raw || 1)), tops: o.photo ? tops(m) : {} }, G = guesses(r, o), a = net[0], f = C.f, ask = o.sheet || Array.isArray(o.known) && o.known.length;
  const v = { p: C.p, R: C.R, fx: C.fx, fy: C.fy, lab: C.lab, W: C.W, H: C.H, ...(ask && f && f.dep ? { dep: Float32Array.from(f.dep, q => a ? a.k * q * 100 + a.b : q * 100), dw: f.dw, dh: f.dh } : {}) }, T = measured(v, { poly: P, h: H }, o);
  return { ...settle(T, G, o.photo ? TRUST.guess : 1), by: T.length ? first(T) : D.length ? 'door' : 'none', net, raw: r };
}
/** true measures decide; what is usual only tips the balance where they contradict each other, and says when something is odd */
function settle(T, G, trust = TRUST.guess) {
  const g = weigh(G, trust), b = T.length ? weigh([...T, { v: g.v, sd: Math.max(0.08, (g.hi - g.lo) / 3.3), by: 'usual', wild: 0.3 }]) : g, err = Math.max(T.length ? 0.01 : 0.05, (b.hi - b.lo) / 2);
  return { k: Math.exp(b.v), sd: err / 1.65, err, votes: [...T, ...G].map(q => q.by + ' ×' + Math.exp(q.v - b.v).toFixed(2)), odd: !!T.length && Math.abs(g.v - b.v) > Math.max(Math.log(1.25), (g.hi - g.lo) / 2), guess: Math.exp(g.v) };
}
/* whose word it is: the narrowest of the measures that agree with the result */
const first = T => { const v = weigh(T).v; return T.slice().sort((p, q) => Math.max(p.sd, Math.abs(p.v - v) / 2) - Math.max(q.sd, Math.abs(q.v - v) / 2))[0].by; };

/** a guess about a room that was read badly is worth less than its votes say. bad: how far the finished walls lie from what the net sees (photo() of scan-photo.js); from 0.08 on it tells */
export const unsure = (err, bad) => Math.hypot(err, clamp(((bad || 0) - 0.08) * 3, 0, 0.5));

/* ---------- for the page ---------- */
/** z: a finished room { draft, view, scale: { by, err } } whose size was a guess; sheet: found with the help of its view (find(P, { view })), known: lengths that the person knows
    → { draft, view, scale } in the true size */
export function again(z, sheet, known) {
  const v = z.view, d = z.draft; if (!v || !v.dep || !d) return null; const T = measured(v, { poly: d.poly, h: d.h }, { sheet, known }); if (!T.length) return null;
  const s = settle(T, [{ v: 0, sd: Math.max(0.05, (z.scale && z.scale.err || 0.15) / 1.65), by: 'before', wild: 0.1 }]), by = first(T), n = rescale({ ...d, view: v }, s.k, s.err, by); return { draft: n, view: n.view, scale: { by, err: s.err, votes: s.votes, odd: s.odd } };
}
/** a, b: [u, v]; cm: what the person says; room: { poly, h } of the draft; wide: how many dots of the screen the photo is wide just now (zoomed in: more). A finger is 4 dots off */
export function lineOf(view, a, b, cm, { room = null, wide = 380, finger = 4 } = {}) {
  const g = gap(view, a, b, room); if (!g || !(g.cm > 0) || !(cm > 0)) return null; const d = [finger / wide, finger / wide * view.w / view.h]; let s = 0;
  // each end is moved by a finger, once across and once up and down: how much does the length change?
  for (const i of [0, 1]) for (const j of [0, 1]) { let e = 0, n = 0; for (const t of [-0.7, 0.7]) { const p = [a.slice(0, 2), b.slice(0, 2)]; p[i][j] += t * d[j]; const h = gap(view, ...p, room); if (h && Math.abs(Math.log(h.cm / g.cm)) < 0.4) { e += Math.abs(h.cm - g.cm); n++; } } if (n) s += sq(e / n); }
  return { a: a.slice(0, 2), b: b.slice(0, 2), cm, err: Math.max(0.3, Math.hypot(0.4, Math.sqrt(s) * cm / g.cm)), why: 'typed' };
}
/** k: how many times as large; err: what doubt of the size is left, in parts; by: 'phone' | 'sheet' | 'typed' | 'guess' */
export function rescale(d, k, err, by) {
  const m = v => typeof v === 'number' ? v * k : v, some = (o, w) => { const q = { ...o }; for (const n of w) if (typeof q[n] === 'number') q[n] *= k; return q; }, out = { ...d };
  out.poly = d.poly.map(p => p.map(m)); out.h = m(d.h); if (d.openings) out.openings = d.openings.map(o => some(o, ['at', 'w', 'h', 'sill']));
  // seen: { w, d, h } = which part of a side the photo shows. What was not seen is a usual size and stays as it is; what was seen grows with the room
  if (d.items) out.items = d.items.map(i => { const s = i.seen, q = some(i, ['x', 'y', 'up']); for (const n of ['w', 'd', 'h']) if (typeof q[n] === 'number') q[n] *= k ** (s && s[n] !== undefined ? Math.min(1, 2 * +s[n]) : 1); if (i.err) q.err = some(i.err, ['w', 'd', 'h', 'at']); return q; });
  if (d.sides) out.sides = d.sides.map(s => { const cm = m(s.cm), own = m(s.own ?? s.err); return { ...s, cm, own, err: s.err === 0 ? 0 : Math.hypot(own, cm * err) }; });
  if (d.herr !== undefined) { out.hown = m(d.hown ?? d.herr); out.herr = d.herr === 0 ? 0 : Math.hypot(out.hown, out.h * err); }
  if (d.cam) out.cam = { ...d.cam, eye: Array.from(d.cam.eye, m), M: Array.from(d.cam.M, (v, i) => i < 12 ? v / k : v) };
  if (d.view) out.view = { ...d.view, p: Array.from(d.view.p, m), dep: d.view.dep && d.view.dep.map(q => q * k), ...(d.view.fit ? { fit: d.view.fit * k } : {}), rel: err };
  if (by) out.scale = by; out.trust = { by: by || d.trust && d.trust.by || 'guess', err }; return out;
}
export default { size, again, lineOf, rescale };
