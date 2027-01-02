/* A room that a LiDAR phone measured, made into a room of this app. Reads the file that Apple's RoomPlan writes (CapturedRoom as JSON), bare or inside the envelope of the companion in native/ios:
     { app: 'pithami', format: 'roomplan', made, device, stopped, hints: [...], captured: { walls, doors, windows, openings, objects } }
     read(data) → { ok, room, missing: [wall numbers], notes: ['open' | 'slope' | 'top' | 'low' | 'stopped'], walls, openings, items } or { ok: false, why }
   Metres and y up there, centimetres and y down the page here. Nothing is invented: a stretch of wall that the scan did not close is put in as a straight line and marked as not seen.
   The margins below are planning margins that this app chose for Apple's three words of confidence. Apple gives no numbers for them: they say how
   sure it is that this is a wall, not how many centimetres its length is off. So the word is kept beside the length (c), and the margin is never smaller than that of any other LiDAR length.
   The height of a room is not the middle of its walls: a piece has to pass under the lowest place. It counts as measured only if the top edge of every wall was seen and all of them are equally
   high. Beams, lamps and lowered parts are no walls, RoomPlan does not report them: cap_beam says so. */
import { walls, clockwise, bounds, facing } from './geom.js';
import { M, off } from './sure.js';
import { make } from './fit.js';

const OFF = { high: 3, medium: 6, low: 12 }, { hypot, abs, min, max, round, atan2, cos, sin, PI } = Math, num = v => typeof v === 'number' && Number.isFinite(v);
/* Explicit calibration status: default OFF values are chosen planning margins, NOT observed real-phone accuracy.
   Ground them with applyCalibration() only after empirical real-device measurements are collected. */
export const POLICY = { calibrated: false, basis: 'planning_margins_unverified_on_device', margins: { ...OFF } };
export function applyCalibration(policy) {
  if (!policy || !policy.margins) return POLICY;
  for (const k of ['high', 'medium', 'low']) if (num(policy.margins[k]) && policy.margins[k] > 0 && policy.margins[k] <= 50) OFF[k] = policy.margins[k];
  POLICY.calibrated = !!policy.calibrated; POLICY.basis = policy.basis || 'empirical'; POLICY.margins = { ...OFF };
  return POLICY;
}
/* an enum of Swift is written as { "high": {} }, by some tools as "high" */
const name = v => typeof v === 'string' ? v : v && typeof v === 'object' ? Object.keys(v)[0] || '' : '';
/* the margin of a length: by the device's word, and at least what this app allows for LiDAR */
const may = (v, conf, more = 0) => max(OFF[conf] + more, off(v, 'lidar'));
/* walls of one room that differ by more than this are not one level ceiling (cm) */
const LEVEL = 6;
/* how high the top of a wall is at its lowest: for a wall with a slanting top RoomPlan gives its corners */
function topOf(q, half) { const P = Array.isArray(q.polygonCorners) ? q.polygonCorners.map(p => Array.isArray(p) ? p[1] : p && p.y).filter(num).map(y => y * 100) : []; if (P.length < 3) return half; const low = min(...P), T = P.filter(y => y - low > 50); return T.length ? min(half, ...T) : half; }
const level = q => OFF[name(q.confidence)] ? name(q.confidence) : 'low';
function surface(q) {
  const m = Array.isArray(q?.transform) ? q.transform.flat(2) : [], d = Array.isArray(q?.dimensions) ? q.dimensions : q?.dimensions ? [q.dimensions.x, q.dimensions.y, q.dimensions.z] : []; if (m.length !== 16 || !m.every(num) || !num(d[0]) || !num(d[1]) || d[0] <= 0 || d[1] <= 0 || d[0] > 60 || d[1] > 20) return null;
  const l = hypot(m[0], m[2]) || 1, u = [m[0] / l, m[2] / l], c = [m[12] * 100, m[14] * 100], w = d[0] * 100; return { top: topOf(q, d[1] * 50), id: q.identifier, on: q.parentIdentifier, u, c, w, h: d[1] * 100, d: num(d[2]) ? d[2] * 100 : 0, y: m[13] * 100, a: [c[0] - u[0] * w / 2, c[1] - u[1] * w / 2], b: [c[0] + u[0] * w / 2, c[1] + u[1] * w / 2], conf: level(q), edges: Array.isArray(q.completedEdges) ? q.completedEdges.map(name) : null, kind: name(q.category), curved: !!q.curve };
}
const gapOf = (p, q) => hypot(p[0] - q[0], p[1] - q[1]);
/* the walls end to end: always the nearest end that is still free. → { list: [{ w, turned }], gaps } of the longest chain that closes best */
function chain(W) {
  let best = null; for (let s = 0; s < W.length; s++) {
    const left = new Set(W.map((_, i) => i)); left.delete(s); const L = [{ w: W[s], back: false }], gaps = []; let end = W[s].b; const start = W[s].a;
    while (left.size) { let n = null; for (const i of left) for (const back of [false, true]) { const g = gapOf(end, back ? W[i].b : W[i].a); if (!n || g < n.g) n = { i, back, g }; } const home = gapOf(end, start); if (L.length > 2 && home < n.g && home < 40) break; if (n.g > 400) break; gaps.push(n.g); L.push({ w: W[n.i], back: n.back }); left.delete(n.i); end = n.back ? W[n.i].a : W[n.i].b; }
    gaps.push(gapOf(end, start)); const score = L.reduce((q, l) => q + l.w.w, 0) - gaps.reduce((q, g) => q + 2 * g, 0); if (L.length > 1 && (!best || score > best.score)) best = { L, gaps, score };
  } return best;
}
const cross = (p, u, q, v) => { const D = u[0] * v[1] - u[1] * v[0]; if (abs(D) < 0.17) return null; const k = ((q[0] - p[0]) * v[1] - (q[1] - p[1]) * v[0]) / D; return [p[0] + u[0] * k, p[1] + u[1] * k]; };

const THINGS = { sofa: q => q.w > 170 ? 'sofa' : q.w > 115 ? 'sofabed' : 'armchair', bed: q => min(q.w, q.d) < 118 ? 'single' : 'bed', table: q => q.h < 58 ? 'coffee' : 'dining', chair: q => max(q.w, q.d) > 72 ? 'armchair' : 'chair', storage: q => q.h > 150 ? q.d < 38 ? 'bookcase' : 'wardrobe' : 'sideboard', television: () => 'walltv', refrigerator: () => 'fridge', stove: () => 'hob', oven: () => 'oven', sink: () => 'sink', dishwasher: () => 'dishwasher', washerDryer: () => 'washer', toilet: () => 'wc', bathtub: () => 'bath', fireplace: () => 'fireplace', stairs: () => 'thing' };

export function read(data, now = Date.now()) {
  const env = data && data.captured ? data : null, cap = env ? env.captured : data; if (!cap || !Array.isArray(cap.walls)) return { ok: false, why: 'format' };
  const W = cap.walls.map(surface).filter(q => q && q.w >= 8); if (W.length < 3) return { ok: false, why: 'walls' }; const C = chain(W); if (!C || C.L.length < 3) return { ok: false, why: 'walls' };
  const t = env && Date.parse(env.made) || now, notes = new Set(), sides = []; let P = [];
  /* corners: where two lines meet; where they do not, both ends stay and the piece between them is a wall that nobody saw */
  const seg = C.L.map(l => ({ ...l, a: l.back ? l.w.b : l.w.a, b: l.back ? l.w.a : l.w.b })); seg.forEach((s, i) => { const n = seg[(i + 1) % seg.length], g = gapOf(s.b, n.a), x = cross(s.b, s.w.u, n.a, n.w.u); sides.push({ w: s.w }); if (g < 45 && x && gapOf(x, s.b) < 60 && gapOf(x, n.a) < 60) P.push(x); else if (g < 12) P.push([(s.b[0] + n.a[0]) / 2, (s.b[1] + n.a[1]) / 2]); else { P.push(s.b, n.a); sides.push({ w: null }); notes.add('open'); } });
  /* P[i] is the end of side i, so side i runs from P[i-1] to P[i] */ P = [P[P.length - 1], ...P.slice(0, -1)];
  /* the longest seen wall straight across the page */ const long = seg.slice().sort((a, b) => b.w.w - a.w.w)[0].w, an = -atan2(long.u[1], long.u[0]), co = cos(an), si = sin(an), R = p => [p[0] * co - p[1] * si, p[0] * si + p[1] * co]; P = P.map(R); const b0 = bounds(P), at = p => { const q = R(p); return [q[0] - b0[0], q[1] - b0[1]]; }; P = P.map(p => [round((p[0] - b0[0]) * 10) / 10, round((p[1] - b0[1]) * 10) / 10]);
  /* small leans of the scan are not leans of the house: a wall within 1.5 degrees of straight is straight */ for (let n = 0; n < 2; n++) P.forEach((p, i) => { const q = P[(i + 1) % P.length], dx = abs(q[0] - p[0]), dy = abs(q[1] - p[1]); if (dy > 0 && dy < dx * 0.026) p[1] = q[1] = round((p[1] + q[1]) * 5) / 10; if (dx > 0 && dx < dy * 0.026) p[0] = q[0] = round((p[0] + q[0]) * 5) / 10; });
  const poly = clockwise(P), flip = poly[1][0] !== P[1][0] || poly[1][1] !== P[1][1]; const ws = walls(poly); if (ws.length !== sides.length || ws.length > 24 || ws.some(w => w.len < 5)) return { ok: false, why: 'shape' };
  /* which side of the scan belongs to which wall of the finished room */ const mid = w => [(w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2], of = ws.map(w => { const m = mid(w); let best = null; P.forEach((p, i) => { const q = P[(i + 1) % P.length], g = gapOf(m, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); if (!best || g < best.g) best = { g, s: sides[i] }; }); return best.s; }); void flip;
  const seen = q => !!q && !(q.edges && !(q.edges.includes('left') && q.edges.includes('right'))), WM = ws.map((w, i) => { const q = of[i].w; if (q && q.conf === 'low') notes.add('low'); return M(w.len, 'lidar', { e: may(w.len, q ? q.conf : 'low'), t, gone: !seen(q), c: q ? q.conf : undefined }); });
  const H = seg.map(s => s.w.h / 2 + s.w.top), h = min(...H), range = max(...seg.map(s => s.w.h)) - h, slope = range > LEVEL; if (slope) notes.add('slope'); const unseen = sides.some(s => !s.w || !s.w.edges || !s.w.edges.includes('top')); if (unseen) notes.add('top'); const top = unseen || slope, room = { v: 2, id: 'scan', name: '', type: 'living', poly, h: round(h), guess: { size: false, height: false, photo: false, verified: false, door: true, window: true }, openings: [], items: [], fixed: [], style: '', floor: '' };
  room.sure = { walls: WM, h: M(round(h), 'lidar', { e: max(...seg.map(s => may(h, s.w.conf))) + (slope ? range : 0), t, gone: top, c: ['low', 'medium', 'high'].find(k => seg.some(s => s.w.conf === k)) }) };
  const floorY = min(...seg.map(s => s.w.y - s.w.h / 2)), near = p => ws.map((w, i) => { const x = (p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1], y = (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]; return { i, x, off: abs(y) + max(0, -x, x - w.len) }; }).sort((a, b) => a.off - b.off)[0];
  let n = 0; for (const [list, kind] of [[cap.doors, 'door'], [cap.windows, 'window'], [cap.openings, 'opening']]) for (const raw of Array.isArray(list) ? list : []) { const q = surface(raw); if (!q) continue; const k = near(at(q.c)), w = ws[k.i]; if (k.off > 45) continue; const width = min(round(q.w), w.len - 2), o = { id: 'o' + (++n), kind, wall: k.i, at: max(0, min(w.len - width, k.x - width / 2)), w: width, h: min(round(q.h), round(h) - 2), sill: kind === 'window' ? max(0, round(q.y - q.h / 2 - floorY)) : 0, hinge: 'a', swing: kind === 'door' ? 'in' : 'out' }; const wGone = !!(q.edges && !(q.edges.includes('left') && q.edges.includes('right'))), hGone = !!(q.edges && !(q.edges.includes('top') && q.edges.includes('bottom'))); o.sure = { w: M(o.w, 'lidar', { e: may(o.w, q.conf), t, c: q.conf, ...(wGone ? { gone: true } : {}) }), h: M(o.h, 'lidar', { e: may(o.h, q.conf), t, c: q.conf, ...(hGone ? { gone: true } : {}) }) }; room.openings.push(o); }
  room.guess.door = !room.openings.some(o => o.kind !== 'window'); room.guess.window = !room.openings.some(o => o.kind === 'window');
  let m = 0; for (const raw of Array.isArray(cap.objects) ? cap.objects : []) { const q = surface(raw); if (!q || !THINGS[q.kind] || q.d < 2) continue; const c = at(q.c), a = R(q.u), k = near(c); let r = ((atan2(a[1], a[0]) * 180 / PI) % 360 + 360) % 360; const back = facing(ws[k.i].n); /* of its two directions the one with its back to the nearest wall */ if (abs(((r - back + 540) % 360) - 180) > 90) r = (r + 180) % 360; const it = make(THINGS[q.kind](q), { id: 'i' + (++m), x: c[0], y: c[1], r: abs(r - round(r / 90) * 90) < 3 ? round(r / 90) * 90 % 360 : round(r), w: round(q.w), d: round(q.d), h: round(q.h) }); const s = v => M(v, 'lidar', { e: may(v, q.conf, 1), t, c: q.conf }); it.sure = { w: s(it.w), d: s(it.d), h: s(it.h) }; room.items.push(it); }
  if (env && env.stopped) notes.add('stopped');
  const missing = WM.map((q, i) => q.gone ? i + 1 : 0).filter(Boolean);
  const reasons = [...notes, ...(missing.length ? ['incomplete_walls'] : []), ...(unseen ? ['unseen_ceiling'] : [])];
  const quality = { closed: !notes.has('open'), complete: !missing.length && !top && !notes.has('low') && !notes.has('stopped'), needsRescan: missing.length > 0 || notes.has('open') || notes.has('low') || notes.has('stopped'), reasons, policy: { ...POLICY } };
  return { ok: true, device: env && typeof env.device === 'string' ? env.device.slice(0, 40) : '', room, missing, notes: [...notes], quality, hints: env && Array.isArray(env.hints) ? env.hints.filter(q => typeof q === 'string').slice(0, 6).map(q => q.slice(0, 60)) : [], walls: ws.length, openings: room.openings.length, items: room.items.length };
}
