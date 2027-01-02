/* Every length with its doubt. One record M = { v, e, s, t, ok, gone, c }: the value in cm, how far it may be off to either side, where it came from, when (ms), whether a
   person confirmed it with a tape, and whether that part of the room was hidden or missing. c: how sure the device was that it recognised the part (high, medium, low): a word about recognition, never an error in cm. Plain sums, no page.
     room.sure = { walls: [M …], h: M }   opening.sure = { w: M, h: M }   item.sure = { w: M, d: M, h: M }
   A record counts only while its value is still the value of the room; a size that was changed some other way loses its history and is read from the older marks (guess, confirmed). */
import { walls, bounds, turn } from './geom.js';
import { OPEN } from './catalog.js';
import { gaps } from './fit.js';
import { headroom, doorCheck } from './clearance.js';

/* the order is part of the link format: only ever add at the end */
export const SOURCES = ['guess', 'photo', 'cal', 'track', 'depth', 'lidar', 'typed', 'tape', 'shop'];
/* what may be off when nothing better is known: at least so many cm, or that part of the length. Planning margins of this app, not promises of a maker */
const OFF = { guess: [6, 0.15], photo: [10, 0.12], cal: [4, 0.05], track: [4, 0.05], depth: [3, 0.03], lidar: [2, 0.01], typed: [0.4, 0], tape: [0.3, 0], shop: [0.5, 0] };
const WORDS = new Set(['high', 'medium', 'low']), READ = new Set(['typed', 'tape', 'shop']);
const finite = Number.isFinite, r1 = v => Math.round(v * 10) / 10;
export const off = (v, s) => r1(Math.max(OFF[s][0], OFF[s][1] * v));
export const M = (v, s = 'guess', o = {}) => ({ v: r1(v), e: finite(o.e) ? r1(Math.max(0, o.e)) : off(v, s), s, ...(o.t ? { t: o.t } : {}), ...(o.ok ? { ok: true } : {}), ...(o.gone ? { gone: true } : {}), ...(WORDS.has(o.c) ? { c: o.c } : {}) });
export const stamp = (v, s, o = {}) => M(v, s, { t: Date.now(), ...o });
/* a stored record, checked: only data, never trusted */
export function cleanM(q, v) {
  if (!q || typeof q !== 'object' || !finite(q.v) || Math.abs(q.v - v) > 0.6 || !SOURCES.includes(q.s) || !finite(q.e) || q.e < 0 || q.e > 2000) return null;
  return { v: r1(v), e: r1(q.e), s: q.s, ...(finite(q.t) && q.t > 1.6e12 && q.t < 4e12 ? { t: Math.round(q.t) } : {}), ...(q.ok === true ? { ok: true } : {}), ...(q.gone === true ? { gone: true } : {}), ...(WORDS.has(q.c) ? { c: q.c } : {}) };
}
const some = o => Object.values(o).some(q => Array.isArray(q) ? q.some(Boolean) : q) ? o : null;
export function cleanSure(q, sizes) { if (!q || typeof q !== 'object') return null; const o = {}; for (const [k, v] of Object.entries(sizes)) { if (Array.isArray(v)) { o[k] = v.map((x, i) => cleanM(Array.isArray(q[k]) ? q[k][i] : null, x)); if (!o[k].some(Boolean)) delete o[k]; } else { const m = cleanM(q[k], v); if (m) o[k] = m; } } return some(o); }

/* never enough for a yes: a usual size nobody measured, a photo without a known length in it, a wall nobody saw */
export const soft = m => m.gone || m.s === 'guess' || m.s === 'photo';
export const trust = m => soft(m) ? 'none' : m.e <= 1 ? 'high' : m.e <= Math.max(3, 0.02 * m.v) ? 'medium' : 'low';
/* the record as it is shown, exported and printed */
export const full = m => ({ value: m.v, low: r1(Math.max(0, m.v - m.e)), high: r1(m.v + m.e), source: m.s, confidence: trust(m), time: m.t ? new Date(m.t).toISOString() : null, verified: !!m.ok, missing: !!m.gone,
  /* what low and high rest on: a person read the length, or this app chose a margin that no test on real phones has confirmed yet */
  limits: READ.has(m.s) ? 'reading' : 'planning_margin', ...(m.c ? { deviceRecognition: m.c } : {}) });

/* ---------- reading a room ---------- */
export function wallM(room, i, ws = walls(room.poly)) {
  const v = ws[i].len, g = room.guess || {}, q = cleanM(room.sure?.walls?.[i], v);
  if (g.draft) return q && q.gone ? q : M(v, 'guess', { e: Math.max(v * 0.5, 50), gone: true, t: q?.t });
  if (g.verified && !g.illustrative) return M(v, 'tape', { ok: true, t: q?.t }); if (q) return q;
  return M(v, g.photo ? 'photo' : g.size ? 'guess' : 'typed');
}
export function heightM(room) {
  const v = room.h, g = room.guess || {}, q = cleanM(room.sure?.h, v);
  if (g.draft) return q && q.gone ? q : M(v, 'guess', { e: Math.max(v * 0.3, 50), gone: true, t: q?.t });
  if (g.verified && !g.illustrative) return M(v, 'tape', { ok: true, t: q?.t }); return q || M(v, g.height === false ? 'typed' : g.photo ? 'photo' : 'guess');
}
export function provenance(room) {
  const g = room?.guess || {};
  if (g.draft) return 'no_geometry';
  if (g.illustrative) return 'illustrative';
  if (walls(room.poly).some((_, i) => wallM(room, i).gone)) return 'no_geometry';
  const w = roomWorst(room);
  if (w.s === 'tape' && w.ok) return 'measured';
  if (w.s === 'typed' || w.s === 'shop') return 'entered';
  if (w.s === 'lidar' || w.s === 'depth' || w.s === 'track' || w.s === 'cal') return 'calibrated_estimate';
  return 'uncalibrated_estimate';
}
/* a door that was put in with one tap has the usual size until somebody types or confirms another */
export function openM(room, o, k) {
  const q = cleanM(o.sure?.[k], o[k]); if (o.confirmed) return M(o[k], 'tape', { ok: true, t: q?.t }); if (q) return q;
  const g = room.guess || {}, side = o.kind === 'door' || o.kind === 'opening' ? g.door : g.window; return M(o[k], side || (OPEN[o.kind] || {})[k] === o[k] ? 'guess' : g.photo ? 'photo' : 'typed');
}
export function itemM(it, k) { return cleanM(it.sure?.[k], it[k] || 0) || M(it[k] || 0, it.guess ? 'guess' : 'typed'); }
export const DIM = ['w', 'd', 'h'];
/* everything that was measured in a room, in one list: { what, id, key, m } */
export function list(room) {
  const ws = walls(room.poly), L = ws.map((w, i) => ({ what: 'wall', i, m: wallM(room, i, ws) })); L.push({ what: 'height', m: heightM(room) });
  for (const o of room.openings) for (const k of ['w', 'h']) L.push({ what: 'opening', id: o.id, kind: o.kind, key: k, m: openM(room, o, k) });
  for (const i of room.items) for (const k of DIM) L.push({ what: 'item', id: i.id, kind: i.kind, key: k, m: itemM(i, k) }); return L;
}
/* the least certain of the lengths of the room, for one word about the whole */
const WORST = ['guess', 'photo', 'cal', 'track', 'depth', 'lidar', 'typed', 'shop', 'tape'];
export const worst = L => L.reduce((a, b) => WORST.indexOf(b.s) < WORST.indexOf(a.s) ? b : a);
export const roomWorst = room => worst([wallsWorst(room), heightM(room)]);
/* the walls alone: an unmeasured ceiling says nothing about them */
export const wallsWorst = room => { const ws = walls(room.poly); return worst(ws.map((w, i) => wallM(room, i, ws))); };

/* ---------- writing ---------- */
/* the same room with a note of where its new lengths come from; walls that kept their length keep their history */
export function noteWalls(was, now, s = 'typed') { const a = walls(was.poly), b = walls(now.poly), t = Date.now(); return { ...(now.sure || was.sure || {}), walls: b.map((w, i) => a.length === b.length && Math.abs(a[i].len - w.len) < 0.05 ? cleanM(was.sure?.walls?.[i], w.len) : M(w.len, s, { t })) }; }
export function confirmRoom(room) { const t = Date.now(), q = { t, ok: true }; return { walls: walls(room.poly).map(w => M(w.len, 'tape', q)), h: M(room.h, 'tape', q) }; }
export const note = (thing, k, s = 'typed', o) => { thing.sure = { ...(thing.sure || {}), [k]: stamp(thing[k], s, o) }; return thing; };

/* ---------- a yes only when the doubt leaves room for it ---------- */
/* slack: what is left over; e: everything that may be off, added up; need: what must stay free */
export function judge({ slack, e, need = 0, soft: s }) { if (slack + e < -0.05) return 'no'; if (slack - e >= need - 0.05) return s ? 'unsure' : 'fits'; return s ? 'unsure' : 'tight'; }
export const RANK = { fits: 0, tight: 1, unsure: 2, no: 3 };
/* of all that takes part, the one length worth measuring: the one that may be off most. Nothing, if no measurement could change the answer */
export function askFor(c) { if (c.open) return c.parts[0]; const L = c.parts.filter(p => p.m.e >= 0.5 || soft(p.m)); if (!L.length) return null; const state = judge(c); if (state === 'fits' || state === 'no') return null; if (!c.soft && c.slack - c.e >= 0 && c.slack + c.e < c.need) return null; return L.sort((a, b) => soft(b.m) - soft(a.m) || b.m.e - a.m.e)[0]; }
const check = (axis, slack, need, parts) => { const c = { axis, slack: r1(slack), need, parts, e: r1(parts.reduce((s, p) => s + p.m.e, 0)), soft: parts.some(p => soft(p.m)) }; return { ...c, state: judge(c), low: r1(slack - c.e), high: r1(slack + c.e) }; };

/* the doubt of the room along the page (0) or up the page (1), from the walls that run that way */
export function spanM(room, axis, ws = walls(room.poly)) {
  const b = bounds(room.poly), W = b[axis + 2] - b[axis], L = ws.filter(w => Math.abs(w.t[axis]) > 0.7).map(w => ({ w, m: wallM(room, w.i, ws) })), whole = L.filter(q => q.w.len > W - 1);
  if (whole.length) { const q = whole.slice().sort((x, y) => soft(x.m) - soft(y.m) || x.m.e - y.m.e)[0]; return { i: q.w.i, m: q.m }; }
  const q = L.slice().sort((x, y) => soft(y.m) - soft(x.m) || y.m.e / y.w.len - x.m.e / x.w.len)[0]; if (!q) return { i: 0, m: M(W, 'guess') }; return { i: q.w.i, m: { ...q.m, v: W, e: r1(q.m.e / q.w.len * W) } };
}
/* one piece where it stands: how much is left over across it, along it and above it, and how far each of these can be trusted */
export function spot(room, it) {
  const G = gaps(room, it.id && room.items.some(i => i.id === it.id) ? it.id : it) || {}, angled = Math.abs(turn(it.r) % 90) > 1e-6 && Math.abs(turn(it.r) % 90 - 90) > 1e-6, odd = Math.round(turn(it.r) / 90) % 2, ws = walls(room.poly), out = [], isDraft = !!room.guess?.draft, ungrounded = isDraft || !!room.guess?.illustrative;
  for (const [axis, a, b] of [[0, 'w', 'e'], [1, 'n', 's']]) {
    if (!G[a] || !G[b]) continue; const k = (axis === 1) === !odd ? 'd' : 'w', span = spanM(room, axis, ws), parts = [{ what: 'wall', i: span.i, m: span.m }, { what: 'item', id: it.id, kind: it.kind, key: k, m: itemM(it, k) }];
    if (angled) {
      const otherSpan = spanM(room, 1 - axis, ws), otherK = k === 'w' ? 'd' : 'w';
      if (otherSpan.i !== span.i) parts.push({ what: 'wall', i: otherSpan.i, m: otherSpan.m });
      parts.push({ what: 'item', id: it.id, kind: it.kind, key: otherK, m: itemM(it, otherK) });
    }
    for (const q of [G[a], G[b]]) { const n = q.to !== 'wall' && room.items.find(i => i.id === q.to); if (n) { const r = Math.round(turn(n.r) / 90) % 2, nk = (axis === 1) === !r ? 'd' : 'w'; parts.push({ what: 'item', id: n.id, kind: n.kind, key: nk, m: itemM(n, nk) }); } }
    const res = check(axis ? 'down' : 'across', G[a].cm + G[b].cm, 0, parts);
    out.push(isDraft ? { ...res, soft: true, state: 'unsure' } : ungrounded && res.state !== 'no' ? { ...res, soft: true, state: 'unsure' } : res);
  }
  /* above is its own question: without a measured ceiling it stays open, whatever the usual height says. aside: a piece lower than any ceiling does not hold up the answer about the floor */
  const H = headroom(room, it), up = check('up', H.gap, 3, [{ what: 'height', m: heightM(room) }, { what: 'item', id: it.id, kind: it.kind, key: 'h', m: itemM(it, 'h') }]); out.push(isDraft ? { ...up, soft: true, state: 'unsure' } : !H.known ? { ...up, soft: true, state: 'unsure', open: true, ...(H.low ? { aside: true } : {}) } : /* under a measured ceiling a piece of unmeasured height with far more than enough above it is no question worth asking */ !ungrounded && up.state === 'unsure' && up.low > 30 ? { ...up, soft: false, state: 'fits' } : up.soft && up.slack < -0.05 ? { ...up, state: 'no' } : ungrounded && up.state !== 'no' ? { ...up, soft: true, state: 'unsure' } : up); return out;
}
/* the axis that decides */
export const hardest = L => (L.some(c => !c.aside) ? L.filter(c => !c.aside) : L.slice()).sort((a, b) => RANK[b.state] - RANK[a.state] || a.low - b.low)[0] || null;

/* the most generous reading of the same room and piece: if even that has no place, the answer is no */
export function kindest(room, it, size) {
  const b = bounds(room.poly), w = spanM(room, 0).m.e, d = spanM(room, 1).m.e, less = i => { const o = { ...i }; for (const k of DIM) o[k] = Math.max(0.5, i[k] - itemM(i, k).e); return o; }, big = size(room, b[2] - b[0] + w, b[3] - b[1] + d);
  big.h = room.h + heightM(room).e; big.items = big.items.map(less); const me = less(it), at = big.items.find(i => i.id === it.id); return [big, at || { ...me, x: it.x, y: it.y }];
}

/* ---------- one obstacle on the way ---------- */
/* the lengths of an obstacle: what a person typed there, the door of the room it stands for, or the usual size */
export function wayM(o, k, room) {
  if (o.set?.[k]) return cleanM(o.sure?.[k], o[k]) || M(o[k], 'typed'); const d = o.room && room && room.openings.find(q => q.id === o.room); if (d && (k === 'w' || k === 'h') && Math.abs(d[k] - o[k]) < 0.05) return openM(room, d, k); return M(o[k], 'guess');
}
/* test(o, sizes, air) → { state, … } for exact numbers; here the same with doubt: the narrowest reading must pass for a yes, the widest must fail for a no */
/* a height nobody measured is left aside while 30 cm more or less of it would change nothing: a door is no question for a sofa that needs half of it */
const TALL = new Set(['h', 'c', 'dh']), FAR = 30;
export function certain(test, o, s, air, at, box) {
  const r = test(o, s, air), keys = Object.keys(at), move = (k, dir) => ({ ...o, ...Object.fromEntries(keys.map(q => [q, Math.max(1, o[q] - dir * at[q].e)])) }), size = dir => s.map((v, i) => Math.max(1, v + dir * box[i].e)), tight = move(0, 1), large = size(1), same = k => [FAR, -FAR].every(d => test({ ...o, [k]: Math.max(1, o[k] + d) }, s, air).state === r.state) && test({ ...tight, [k]: Math.max(1, o[k] - FAR) }, large, air).state === test(tight, large, air).state,
    parts = [...keys.map(k => ({ what: 'way', key: k, m: at[k], ...(TALL.has(k) && soft(at[k]) && !at[k].gone && same(k) ? { far: true } : {}) })), ...box.map((m, i) => ({ what: 'item', key: DIM[i], m }))], weak = parts.some(p => soft(p.m) && !p.far); let state;
  if (r.state === 'no') state = test(move(0, -1), size(-1), 0).state === 'no' ? 'no' : weak ? 'unsure' : 'tight'; else if (r.state === 'fits') state = test(move(0, 1), size(1), air).state === 'fits' ? weak ? 'unsure' : 'fits' : weak ? 'unsure' : 'tight'; else state = weak ? 'unsure' : 'tight';
  return { ...r, exact: r.state, state, parts, weak };
}
/* a piece and one door of its room, with the doubt of both: 'unsure' and who was not measured ('door' or 'piece'), or the plain answer */
export function doorSure(room, it, id) {
  const o = room.openings.find(q => q.id === id); if (!o) return null;
  const r = certain((d, s, air) => ({ state: doorCheck(d, s, air).state }), o, DIM.map(k => it[k]), 3, { w: openM(room, o, 'w'), h: openM(room, o, 'h') }, DIM.map(k => itemM(it, k)));
  return { state: r.state, exact: r.exact, open: r.state !== 'unsure' ? null : r.parts.some(p => p.what === 'way' && soft(p.m) && !p.far) ? 'door' : 'piece' };
}
/* which one length of an obstacle to measure: the softest one that takes part in the narrow place */
export function askWay(r) {
  if (!r || r.state === 'fits' || r.state === 'no') return null; const L = r.parts.filter(p => !p.far && (soft(p.m) || p.m.e >= 0.5)); if (!L.length) return null; const hot = r.lack && r.lack.key, near = p => p.what === 'way' && p.key === hot || p.what === 'item' && DIM[hot] === p.key ? 1 : 0;
  return L.sort((a, b) => soft(b.m) - soft(a.m) || near(b) - near(a) || b.m.e - a.m.e)[0];
}
