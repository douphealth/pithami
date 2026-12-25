/* Colours and light of a room: saving, sending, old links, bad data; when the sun comes in; the good angle; the words. node look-room.mjs */
import { readFileSync } from 'node:fs';
import { cleanLook, colour } from '../site/js/look-room.js';
import { clean, pack, unpack } from '../site/js/share-code.js';
import { comesIn, floorHours, riseSet, turnFor, hours } from '../site/js/three/sun.js';
import { angle, score, light, areaOf } from '../site/js/three/shot.js';
import { clean as tidy, walls } from '../site/js/three/base.js';
import { STYLES, SETS, FLOORS, PAINTS, CLOTHS, WOODS } from '../site/js/three/style.js';
import * as D from '../site/js/draw.js'; import { tint } from '../site/js/look-plan.js';
import words from '../site/js/words-look.js';
import * as X from './extras-rooms.js'; import * as L from './look-rooms.js';
let bad = 0; const ok = (c, s) => { console.log((c ? '  ok   ' : '  FAIL ') + s); if (!c) bad++; }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

console.log('saving and sending');
const R = clean(X.living), full = clean({ ...R, look: { w: '#a9b697', ws: { 1: '#5e7763', 3: '#FFFFFF' }, c: '#EEEEEE', s: { a: 131.4, p: 'gr' } }, items: R.items.map((i, k) => (k % 2 ? i : { ...i, c: '#7A2F3B' })) });
ok(full.look.w === '#A9B697' && full.look.ws[1] === '#5E7763' && full.look.s.a === 131, 'a clean look stays, letters become large, the direction a whole degree');
const back = unpack(pack(full)); ok(back && same(back.look, full.look) && same(back.items.map(i => i.c), full.items.map(i => i.c)), 'colours and sun come back from the link'); ok(same(clean(clean(full)), clean(full)), 'cleaning twice changes nothing');
for (const s of [{ a: 0, l: -34 }, { n: true }, { a: 359, l: 71 }, { p: 'no' }, { a: 12, l: 0 }]) { const q = clean({ ...R, look: { s } }), z = unpack(pack(q)); ok(z && same(z.look, q.look) && same(q.look.s, s), 'sun ' + JSON.stringify(s)); }
const plain = pack(R); ok(!('look' in R) && plain.length < pack(full).length && !unpack(plain).look && unpack(plain).items.every(i => !('c' in i)), `a room without a look stays without; link ${plain.length} letters, with colours ${pack(full).length}`);
/* links that the app of today makes, one for each test room: they must come out letter for letter the same */
const OLD = JSON.parse(readFileSync(new URL('./look-links.json', import.meta.url), 'utf8')); let eq = 0; for (const [k, v] of Object.entries(OLD)) { const r = { ...X, ...L }[k]; if (pack(r) === v && unpack(v)) eq++; else console.log('     differs: ' + k); } ok(eq === Object.keys(OLD).length && eq > 5, `${eq} old links: same letters, and they open`);
const cut = pack(full); ok(unpack(cut.slice(0, -3)) === null && unpack(cut.slice(0, 40)) === null, 'a cut link opens nothing');

console.log('bad data');
for (const l of [null, 5, 'red', [], { w: 'red' }, { w: '#12345' }, { w: '#1234567' }, { w: 'url(x)' }, { ws: { 99: '#FFFFFF', '-1': '#FFFFFF', a: '#FFFFFF' } }, { s: { a: 'north' } }, { s: { a: NaN } }, { s: { p: 'constructor' } }, { ws: [] }]) if (cleanLook(l, 4) !== null) ok(false, 'must be nothing: ' + JSON.stringify(l)); ok(true, 'nonsense becomes nothing');
ok(cleanLook({ s: { a: -90 } }, 4).s.a === 270 && cleanLook({ s: { a: 725 } }, 4).s.a === 5 && cleanLook({ s: { l: 89 } }, 4).s.l === 71, 'directions and latitudes are cut to size'); ok(colour('#abcdef') === '#ABCDEF' && colour('#abc') === '' && colour(7) === '', 'colour() takes six digits only'); ok(!clean({ ...R, items: [{ ...R.items[0], c: 'javascript:1' }] }).items[0].c, 'a bad colour of a piece is dropped');
const m = clean({ ...R, look: { w: '#A9B697' } }); ok(!Object.hasOwn(cleanLook(JSON.parse('{"w":"#A9B697","__proto__":{"x":1}}'), 4), 'x') && m.look.w, 'nothing else is taken over');

console.log('when the sun comes in');
/* one window 200 wide in the wall to the right (looks to compass direction a + 90) of an empty room: the sun must stand in front of the window, so between -90 and +90 degrees of it, and not flat along the wall */
const box = tidy({ v: 2, poly: [[0, 0], [400, 0], [400, 300], [0, 300]], h: 260, openings: [{ id: 'w', kind: 'window', wall: 1, at: 50, w: 200, h: 130, sill: 90 }], items: [], fixed: [] });
const E = comesIn(box, { a: 0, where: 'mid' }, 2), W = comesIn(box, { a: 180, where: 'mid' }, 2), S = comesIn(box, { a: 90, where: 'mid' }, 2), N = comesIn(box, { a: 270, where: 'mid' }, 11), day = riseSet('mid', 2);
ok(E.length === 1 && Math.abs(E[0][0] - day.rise) < 0.4 && E[0][1] < day.noon + 0.1 && E[0][1] > day.noon - 1.2, `window to the east in March: ${E[0].map(v => v.toFixed(1))}, sunrise ${day.rise.toFixed(1)}, noon ${day.noon.toFixed(1)}`); ok(W.length === 1 && Math.abs(W[0][1] - day.set) < 0.4 && Math.abs((W[0][0] + E[0][1]) / 2 - day.noon) < 0.2, 'to the west: the mirror of it'); ok(S.length === 1 && S[0][1] - S[0][0] > 10.5, 'to the south: nearly all day'); ok(N.length === 0, 'to the north in December: never');
ok(comesIn(box, { a: 0, never: true }, 2).length === 0 && comesIn(box, {}, 2).length === 0 && comesIn({ ...box, openings: [] }, { a: 0, where: 'mid' }, 2).length === 0, 'never, not known, or no window: nothing');
for (const mo of [0, 3, 6, 9]) { const f = floorHours(box, { a: 0, where: 'gr' }, mo), c = comesIn(box, { a: 0, where: 'gr' }, mo); if (f.length) ok(c.length && c[0][0] <= f[0][0] + 0.1 && c[0][1] >= f[0][1] - 0.35, `month ${mo + 1}: sun on the floor lies within the time that it comes in`); }
const T = tidy(X.living), noon = turnFor(T, 'noon', 38), sofa = T.items.find(i => i.kind === 'sofa'), in12 = hours(T, sofa, { a: noon, where: 'gr' }, 11), c12 = comesIn(T, { a: noon, where: 'gr' }, 11); ok(in12.every(([a, b]) => c12.some(([p, q]) => a >= p - 0.1 && b <= q + 0.1)), 'the sun on the sofa lies within the time that it comes in');

console.log('the good angle');
for (const [k, r] of Object.entries({ ...L, living: X.living, bedroom: X.bedroom })) {
  const q = tidy(r), t0 = performance.now(), a = angle(q, 0.8), ms = performance.now() - t0, all = Array.from({ length: 24 }, (_, i) => score(q, i / 24 * 2 * Math.PI, a.pitch, 0.8)), own = score(q, a.yaw, a.pitch, 0.8), main = q.items.filter(i => ['sofa', 'corner', 'bed', 'single'].includes(i.kind))[0], front = main ? -Math.sin(main.r * Math.PI / 180) * Math.sin(a.yaw) + Math.cos(main.r * Math.PI / 180) * Math.cos(a.yaw) : 1, l = light(q, a.yaw);
  ok(own >= Math.max(...all) - 1e-6 && (front > -0.35 || main.kind === 'bed') && a.pitch > 0.3 && a.pitch < 1.1 && ms < 1500 && (l.free || l.alt > 0), `${k}: ${Math.round(a.yaw * 57.3)}°, from ${Math.round(a.pitch * 57.3)}° up, ${main ? main.kind + ' seen from the ' + (front > 0.2 ? 'front' : front > -0.35 ? 'side' : 'head end, over the low headboard') : 'no sofa or bed'}, ${Math.round(ms)} ms`);
}
ok(Math.abs(areaOf(box) - 12) < 1e-9, 'area of 4 by 3 is 12');

console.log('names and tables');
const all = (T, p) => Object.keys(T).every(k => words[p + k] && words[p + k].length === 2 && words[p + k].every(Boolean)), W0 = readFileSync(new URL('../site/js/words.js', import.meta.url), 'utf8');
ok(Object.keys(PAINTS).length >= 24 && Object.keys(FLOORS).length === 10 && SETS.length === 12, `${Object.keys(PAINTS).length} wall colours, ${Object.keys(FLOORS).length} floors, ${SETS.length} sets, ${Object.keys(CLOTHS).length} cloths, ${Object.keys(WOODS).length} woods`); ok(all(PAINTS, 'cw_') && all(CLOTHS, 'cf_') && all(WOODS, 'cv_'), 'every colour has a name in both languages');
ok(Object.keys(STYLES).every(k => words['st_' + k] || new RegExp('\\bst_' + k + ':').test(W0)) && Object.keys(FLOORS).every(k => words['fl_' + k] || new RegExp('\\bfl_' + k + ':').test(W0)), 'every set and floor has a name'); ok(SETS.every(([s, f]) => STYLES[s] && FLOORS[f]), 'every set has its floor');
ok(Object.keys(STYLES).every(k => D.STYLES[k]) && Object.keys(FLOORS).every(k => D.FLOORS[k]), 'the drawing from above knows them all too'); ok(new Set(Object.values(PAINTS)).size === Object.keys(PAINTS).length, 'no wall colour twice');
const P = D.palette('warm', false); ok(tint(P, {}) === P && tint(P, { look: { w: '#A9B697' } }).paint === '#A9B697' && tint(P, { look: { w: 'x' } }) === P, 'the drawing takes the paint, and stays the same without one');
const el = Object.entries(words).filter(([, v]) => Array.isArray(v)); ok(el.every(([k, v]) => { const h = s => (s.match(/\{\w+\}/g) || []).sort().join(); return h(v[0]) === h(v[1]) || /_(reach|noReach|on|at|yellow|wallsF|setF)$/.test(k); }), 'the same gaps in both languages'); ok(el.every(([, v]) => !/\bsafe\b|ασφαλ/i.test(v.join(' '))), 'never the word "safe"'); void walls;
console.log(bad ? bad + ' FAILED' : 'PASS'); process.exitCode = bad ? 1 : 0;
