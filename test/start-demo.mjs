/* node start-demo.mjs [write]  : furnishes the home of the first picture with starter.js and prints what it chose; with "write" it makes site/js/demo-home.js.
   Run it again after catalog.js or starter.js has changed: whoever taps a room should get the furniture that the picture shows, because the ready rooms ask the same function.
   Six rooms that share their walls (14 cm). */
import { TYPES, blank, furnishNow } from '../site/js/starter.js'; import { pack, unpack } from '../site/js/share-code.js'; import { checkNow } from '../site/js/core.js'; import { pinchPoints } from '../site/js/plan.js'; import { onWall, walls } from '../site/js/geom.js'; import { writeFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
const R = (w, d) => [[0, 0], [w, 0], [w, d], [0, d]], door = (id, wall, at, w = 80, o = {}) => ({ id, kind: 'door', wall, at, w, h: 210, sill: 0, hinge: 'a', swing: 'in', ...o }), win = (id, wall, at, w, o = {}) => ({ id, kind: 'window', wall, at, w, h: 120, sill: 90, hinge: 'a', swing: 'out', ...o }), way = (id, wall, at, w) => ({ id, kind: 'opening', wall, at, w, h: 210, sill: 0, hinge: 'a', swing: 'out' });
/* wall 0 top, 1 right, 2 bottom (measured from the right), 3 left (measured from below). tag = where the name of the room stands */
const HOME = [
  ['hall', [0, 434], R(914, 130), 'olive', 'oak', [door('h1', 1, 20, 90, { hinge: 'b' }), way('h2', 0, 392, 110), way('h3', 0, 574, 80), way('h4', 2, 914 - 290 - 80, 80), way('h5', 2, 914 - 402 - 70, 70), way('h6', 2, 914 - 612 - 80, 80)], 'space', [245, 65]],
  ['living', [0, 0], R(540, 420), 'shutter', 'oak', [way('l1', 2, 540 - 392 - 110, 110), win('l2', 0, 170, 200), win('l3', 3, 150, 120)], 'seats', [385, 105]],
  ['kitchen', [554, 0], R(360, 420), 'night', 'tile', [door('k1', 2, 360 - 20 - 80, 80, { hinge: 'b' }), win('k2', 0, 110, 140)], 'eat', [180, 122]],
  ['bedroom', [0, 578], R(380, 340), 'lavender', 'oak', [door('b1', 0, 290, 80, { hinge: 'b' }), win('b2', 2, 130, 140)], 'space', [205, 312]],
  ['bath', [394, 578], R(190, 340), 'shutter', 'tile', [door('t1', 0, 8, 70), win('t2', 2, 65, 60, { h: 60, sill: 150 })], 'shower', [95, 212]],
  ['kids', [598, 578], R(316, 340), 'pome', 'oak', [door('c1', 0, 14, 80), win('c2', 1, 120, 130)], 'desk', [110, 190]]];
const ten = v => Math.round(v * 10) / 10, neat = L => L.map(i => ({ ...i, x: ten(i.x), y: ten(i.y) }));
/* fewer points for the same line: what is off by less than 5 cm is left out */
const thin = p => { if (p.length < 3) return p; const [a, b] = [p[0], p[p.length - 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let m = 0, k = 0; p.forEach((q, i) => { const d = Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / L; if (d > m) { m = d; k = i; } }); return m < 5 ? [a, b] : thin(p.slice(0, k + 1)).slice(0, -1).concat(thin(p.slice(k))); };
const L = HOME.map(([type, at, poly, style, floor, openings, key, tag]) => {
  const room = { v: 2, id: 'm', name: '', type, poly, h: 270, guess: { size: true, door: true, window: true }, openings, items: [], fixed: [], style, floor }, o = furnishNow(room), p = o.plans.find(q => q.key === key) || o.plans[0], items = neat(p.items), c = checkNow({ ...room, items }), ws = walls(poly), d = openings[0], into = onWall(ws[d.wall], d.at + d.w / 2, 0), P = c.walk.path.map(q => q.map(Math.round));
  console.log(type, o.plans.map(q => q.key + ' ' + q.cm + (q.tight ? ' tight' : '')).join(', '), '->', p.key, c.warnings.map(w => w.id + (w.red ? ' RED' : '')).join()); if (c.warnings.some(w => w.red)) throw Error('red in ' + type);
  /* the way starts at the door */
  let path = P; if (P.length && Math.hypot(P[0][0] - into[0], P[0][1] - into[1]) > Math.hypot(P[P.length - 1][0] - into[0], P[P.length - 1][1] - into[1])) path = P.slice().reverse(); const ab = pinchPoints({ ...room, items }, c.walk.at);
  return { type, at, tag, key: p.key, cm: c.walk.cm, spot: c.walk.at, ab: ab && ab.map(q => q.map(Math.round)), door: into.map(Math.round), path: thin(path), code: pack({ ...room, items }) }; });
/* one small picture for each kind of room */
const S = {}, LOOK = { living: ['shutter', 'oak', 'eat'], bedroom: ['lavender', 'oak', 'space'], kids: ['pome', 'oak', 'play'], office: ['night', 'walnut', 'light'], dining: ['olive', 'herring', 'many'], kitchen: ['shutter', 'tile', 'eat'], bath: ['chalk', 'tile', 'tub'], studio: ['night', 'oak', 'apart'], hall: ['olive', 'mosaic', 'sit'] };
for (const t of TYPES) { const r = blank(t), o = furnishNow(r), [style, floor, key] = LOOK[t], p = o.plans.find(q => q.key === key) || o.plans[0]; S[t] = [p.key, pack({ ...r, style, floor, items: neat(p.items) })]; }
const J = v => JSON.stringify(v).replace(/"/g, "'"), js = `/* Written by test/start-demo.mjs. The home on the first picture and one small picture for each kind of room, as share codes: every room was furnished and checked by starter.js.
   at: corner in the home, tag: place of the name, path: the way from the door to the narrowest spot (spot, between the points ab, cm wide). */
export const HOME = [\n${L.map(q => '  { ' + Object.entries(q).map(([k, v]) => k + ': ' + J(v)).join(', ') + ' }').join(',\n')}\n];
export const PICTURES = {\n${Object.entries(S).map(([k, v]) => `  ${k}: ${J(v)}`).join(',\n')}\n};\n`;
for (const q of [...L.map(x => x.code), ...Object.values(S).map(x => x[1])]) if (!unpack(q) || !unpack(q).items.length) throw Error('code does not open'); console.log(js.length, 'letters'); if (process.argv[2] === 'write') writeFileSync(fileURLToPath(new URL('../site/js/demo-home.js', import.meta.url)), js);
