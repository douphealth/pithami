/* node start-rooms.mjs [rooms per kind = 500] [first seed = 1] [every n-th room: ways on the slow net = 10]
   Ready rooms must be true. For every kind of room: random sizes, random doors and windows, some rooms with corners cut off. Each version is judged by the second,
   slow method (engine-ref.mjs takes nothing from starter.js or the engine): nothing overlaps, nothing stands in a door, everything has its free floor, no high thing before
   a window, the promised way is there. Then the "no": when nothing is offered, the smallest thing that makes such a room really does not go in. */
import { TYPE, TYPES, blank, furnishNow, openFloor } from '../site/js/starter.js';
import { checkNow } from '../site/js/core.js'; import { KINDS } from '../site/js/catalog.js';
import { dice, randomRoom, standsAt, usableAt, anywhere, ways, rect, shared, lies, doorFloor } from './engine-ref.mjs';
const N = +process.argv[2] || 500, S0 = +process.argv[3] || 1, EVERY = +process.argv[4] || 10, bad = [], sum = {}, T = []; let all = 0, plans = 0, waysRun = 0, noRun = 0;
const role = i => KINDS[i.kind].role, ok = (a, b) => { const p = new Set([role(a), role(b)]); return p.has('rug'); };
/* floor before a window, 40 cm deep */
const pane = (room, o) => { const a = room.poly[o.wall], b = room.poly[(o.wall + 1) % room.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-t[1], t[0]], P = (s, d) => [a[0] + t[0] * s + n[0] * d, a[1] + t[1] * s + n[1] * d]; return [P(o.at, 0.1), P(o.at + o.w, 0.1), P(o.at + o.w, 40), P(o.at, 40)]; };
for (const type of TYPES) {
  const s = sum[type] = { rooms: 0, three: 0, two: 0, one: 0, none: 0, tight: 0 }, [uw, ud] = TYPE[type].size;
  for (let n = 0; n < N; n++) {
    const seed = S0 + n, R = dice(seed * 31 + TYPES.indexOf(type)), room = blank(type, R.int(Math.round(uw * 0.4), Math.round(uw * 1.6)), R.int(Math.round(ud * 0.4), Math.round(ud * 1.6))), note = m => { if (bad.length < 40) bad.push(type + ' ' + seed + ' ' + room.poly[2].join('x') + ' ' + m); else bad.push(''); };
    if (n % 5 === 4) { const q = randomRoom(R); room.poly = q.poly; room.openings = q.openings; } else {
      room.openings = []; const D = R.of([1, 1, 1, 2]), G = R.of([0, 1, 1, 2]); for (let i = 0; i < D + G; i++) for (let t = 0; t < 10; t++) { const door = i < D, kind = door ? R.of(['door', 'door', 'door', 'opening', 'balcony']) : 'window', w = kind === 'door' ? R.int(65, 95) : kind === 'balcony' ? R.int(80, 180) : kind === 'opening' ? R.int(70, 120) : R.int(50, 180), wall = R.int(0, 3), len = wall % 2 ? room.poly[2][1] : room.poly[2][0]; if (len < w + 2) continue; const at = R() < 0.3 ? 5 : R.int(0, Math.floor(len - w)); if (at + w > len || room.openings.some(q => q.wall === wall && q.at < at + w && at < q.at + q.w)) continue; room.openings.push({ id: 'o' + i, kind, wall, at, w, h: 210, sill: door ? 0 : 90, hinge: R.of(['a', 'b']), swing: kind === 'opening' ? 'out' : R() < 0.75 ? 'in' : 'out' }); break; } }
    const before = JSON.stringify(room), t = performance.now(), out = furnishNow(room); T.push(performance.now() - t); all++; s.rooms++; if (JSON.stringify(room) !== before) note('the room itself was changed');
    s[['none', 'one', 'two', 'three'][out.plans.length]]++;
    const test = (L, tight, name) => { const ids = new Set(L.map(i => i.id)); if (ids.size !== L.length) note(name + ' same id twice');
      for (const i of L) { const K = KINDS[i.kind]; if (i.w < K.w[0] - 1e-6 || i.w > K.w[1] + 1e-6 || i.d < K.d[0] - 1e-6 || i.d > K.d[1] + 1e-6 || ![i.x, i.y, i.r, i.w, i.d, i.h].every(Number.isFinite)) note(name + ' odd size ' + i.kind + ' ' + i.w + 'x' + i.d); if (i.lock) note(name + ' locked ' + i.kind); const o = L.filter(q => q !== i), hit = standsAt(room, o, i, 0.05); if (hit) note(name + ' ' + i.kind + ' hits ' + (hit.length > 5 ? hit : (L.find(q => q.id === hit) || {}).kind || hit));
        if (role(i) === 'rug') { for (const d of room.openings) if (d.kind === 'door' && d.swing === 'in') for (const F of doorFloor(room, d)) if (shared(rect(i.x, i.y, i.w, i.d, i.r, -1), F) > 1) note(name + ' rug under a door'); }
        else if (!tight) { const X = o.filter(q => !(role(i) === 'bed' && role(q) === 'night')), u = usableAt(room, X, i, 0.8); if (u && !(role(i) === 'night' && u.startsWith('floor of'))) note(name + ' ' + i.kind + ' ' + u); }
        if (i.h > 125) for (const d of room.openings) if (d.kind === 'window' && role(i) !== 'small' && shared(rect(i.x, i.y, i.w, i.d, i.r, -1), pane(room, d)) > 30) note(name + ' ' + i.kind + ' hides a window'); } };
    for (const p of out.plans) {
      plans++; if (p.tight) s.tight++; test(p.items, p.tight, p.key); const C = checkNow({ ...room, items: p.items }); if (C.warnings.some(w => w.red)) note(p.key + ' red ' + C.warnings.find(w => w.red).id); if (!p.tight && C.warnings.length) note(p.key + ' orange but not said ' + C.warnings[0].id);
      const pass = p.facts.find(f => f.k === 'pass'); if (pass && pass.cm < 59) note(p.key + ' pass ' + pass.cm); if (!p.tight && p.cm < 74) note(p.key + ' tight not said ' + p.cm);
      if (n % EVERY === 0) { waysRun++; const V = ways(room, p.items, 1); if (V) { let m = 1e9, w = ''; for (const [k, v] of V) if (v < m) { m = v; w = k; } if (m < 1e9 && p.cm > m + 2.1) note(p.key + ' promised ' + p.cm + ' net ' + m.toFixed(1) + ' to ' + ((p.items.find(i => i.id === w) || {}).kind || w)); }
        const f = openFloor(room, p.items); if (f.w && (!lies(room.poly, { x: f.x + f.w / 2, y: f.y + f.d / 2, w: f.w, d: f.d, r: 0 }) || p.items.some(i => role(i) !== 'rug' && i.kind !== 'corner' && shared(rect(f.x + f.w / 2, f.y + f.d / 2, f.w, f.d, 0, -0.5), rect(i.x, i.y, i.w, i.d, i.r, 0)) > 1))) note(p.key + ' free floor is not free'); }
    }
    if (out.small) { test(out.small.items, true, 'small'); if (out.small.lack && noRun < 400) { noRun++; const L = out.small.lack, q = { id: 'k', kind: L.kind, w: L.w, d: L.d, h: 80 }, a = anywhere(room, [], q, 3, [0, 90], q => standsAt(room, [], q, 0)); if (a) note('"' + L.kind + ' does not go in" but it does at ' + JSON.stringify([a.x, a.y, a.r])); } }
  }
}
T.sort((a, b) => a - b); for (const k of TYPES) console.log(k.padEnd(8), JSON.stringify(sum[k])); console.log(`${all} rooms, ${plans} versions, ${waysRun} ways on the net, ${noRun} "no" checked; ms middle ${T[all >> 1].toFixed(0)}, 95 of 100 under ${T[Math.floor(all * 0.95)].toFixed(0)}, worst ${T[all - 1].toFixed(0)}`); for (const b of bad.slice(0, 40)) console.log('  ' + b); console.log(bad.length ? bad.length + ' wrong' : 'all right'); process.exitCode = bad.length ? 1 : 0; void ok;
