/* The first screen. A stranger sees a furnished home from above: somebody walks through it, the tape says how wide the way is, every room can be tapped.
   Who comes back sees the own rooms (home-board.js, fetched only for them) and goes on with one tap. */
import { S, touched, nameOf, openRoom } from '../store.js';
import { t, metres } from '../words.js';
import { unpack } from '../share-code.js';
import { scene, tape, person, palette, T } from '../draw.js';
import { $, h, add, btn } from '../dom.js';
import { HOME } from '../demo-home.js';
import { stage, unstage, put, roads, shot, typeName, len } from '../start-kit.js';

/* the part of the home that is shown, in cm: x, y, width, height. The picture in index.html that stands there before the script has the same */
const BOX = [-30, -86, 974, 1030], CORRIDOR = 499, SPEED = 235;
let board = null, own = null, rooms = null, base = null, raf = 0, tour = null; const fetchBoard = () => own || (own = import('../home-board.js').then(m => { board = m.default; }));
if (document.documentElement.classList.contains('again')) fetchBoard().catch(() => { own = null; });

/* ---------- the way through the home: down the hall, into every room up to its narrowest spot, and out again ---------- */
function makeTour() {
  const P = [[1010, CORRIDOR]], stops = [], order = ['living', 'kitchen', 'kids', 'bath', 'bedroom'];
  for (const k of order) { const q = HOME.find(r => r.type === k), at = p => [p[0] + q.at[0], p[1] + q.at[1]], x = q.at[0] + q.door[0], near = q.path.reduce((b, p, i) => { const d = Math.hypot(p[0] - q.spot[0], p[1] - q.spot[1]); return d < b[0] ? [d, i] : b; }, [1e9, 0])[1], into = q.path.slice(1, near + 1).map(at); P.push([x, CORRIDOR], at(q.door), ...into); stops.push({ i: P.length - 1, q }); P.push(...into.slice(0, -1).reverse(), at(q.door), [x, CORRIDOR]); }
  /* round corners, but the stops stay where they are */
  const R = [P[0]], mark = new Map(stops.map(s => [s.i, s])), out = []; for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(26, la / 2, lc / 2); if (mark.has(i) || k < 4) { R.push(b); if (mark.has(i)) out.push({ n: R.length - 1, q: mark.get(i).q }); continue; } const p = [b[0] + (a[0] - b[0]) / la * k, b[1] + (a[1] - b[1]) / la * k], q = [b[0] + (c[0] - b[0]) / lc * k, b[1] + (c[1] - b[1]) / lc * k]; for (let m = 0; m <= 5; m++) { const u = m / 5, v = 1 - u; R.push([v * v * p[0] + 2 * u * v * b[0] + u * u * q[0], v * v * p[1] + 2 * u * v * b[1] + u * u * q[1]]); } } R.push(P[P.length - 1]);
  const L = [0]; for (let i = 1; i < R.length; i++) L.push(L[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); return { R, L, stops: out.map(s => ({ s: L[s.n], q: s.q })), all: L[L.length - 1], s: 0, stop: 0, wait: 0, round: 0, last: 0 };
}
function place(k) { const { R, L } = tour; let i = 1; while (i < L.length - 1 && L[i] < k) i++; const f = Math.max(0, Math.min(1, (k - L[i - 1]) / (L[i] - L[i - 1] || 1))), a = R[i - 1], b = R[i]; return { x: a[0] + (b[0] - a[0]) * f, y: a[1] + (b[1] - a[1]) * f, face: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }

/* ---------- drawing ---------- */
const view = B => { const s = Math.min(B.W / BOX[2], B.H / BOX[3]); return { s, x: (B.W - BOX[2] * s) / 2 - BOX[0] * s, y: (B.H - BOX[3] * s) / 2 - BOX[1] * s }; };
function still(A, B) { // everything that does not move, once per size
  rooms = rooms || HOME.map(q => ({ ...q, room: unpack(q.code) })); base = base || document.createElement('canvas'); base.width = B.cv.width; base.height = B.cv.height; const c = base.getContext('2d'), v = view(B); c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); c.clearRect(0, 0, B.W, B.H);
  for (const q of rooms) scene(c, q.room, { s: v.s, x: v.x + q.at[0] * v.s, y: v.y + q.at[1] * v.s }, { dark: A.dark, dpr: B.dpr });
  [...B.over.children].forEach((e, i) => { const q = rooms[i], b = q.room.poly[2], k = T / 2; put(e, v.x + (q.at[0] - k) * v.s, v.y + (q.at[1] - k) * v.s, (b[0] + 2 * k) * v.s, (b[1] + 2 * k) * v.s); put(e.firstElementChild, (q.tag[0] + k) * v.s, (q.tag[1] + k) * v.s); });
}
function frame(A, B, n) {
  const c = B.c, v = view(B), P = p => [p[0] * v.s + v.x, p[1] * v.s + v.y], u = tour; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, B.cv.width, B.cv.height); c.drawImage(base, 0, 0); c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
  const off = T + 13 / v.s + 5, grow = A.calm ? 1 : Math.min(1, Math.max(0, (n - u.born - 150) / 800)), th = Math.min(22, 62 * v.s), wide = rooms[1].room.poly[2][0]; tape(c, P([0, -off]), P([wide, -off]), grow > 0.85 ? metres(wide) + ' ' + t('m') : '', { thick: th, size: th * 0.8, px: v.s, dpr: B.dpr, grow: 1 - Math.pow(1 - grow, 3), stop: true });
  const w = place(u.s), st = u.wait > 0 ? u.stops[u.stop] : null, near = st && Math.min(1, u.wait / 220); c.save(); c.translate(v.x, v.y); c.scale(v.s, v.s); const k = Math.max(1, 0.3 / v.s); c.translate(w.x, w.y); c.scale(k, k); person(c, 0, 0, w.face, st || A.calm ? 0 : u.s / 11, 0, v.s * k, B.dpr, palette('shutter', A.dark)); c.restore();
  if (st && near > 0.3) { const q = st.q, a = P([q.ab[0][0] + q.at[0], q.ab[0][1] + q.at[1]]), b = P([q.ab[1][0] + q.at[0], q.ab[1][1] + q.at[1]]); tape(c, a, b, len(q.cm, Math.floor), { thick: 17, size: 15, px: v.s, dpr: B.dpr, stop: true, away: q.type === 'living' ? 1 : -1 }); }
}
function run(A, B) {
  cancelAnimationFrame(raf); if (A.calm) { tour.s = tour.stops[0].s; tour.stop = 0; tour.wait = 1e4; frame(A, B, 1e9); return; }
  const step = n => { if (S.screen !== 'home' || !B.el.isConnected || board && board.shown) return; const u = tour, dt = Math.min(60, n - (u.last || n)); u.last = n; if (!document.hidden) { if (u.wait > 0) { u.wait += dt; if (u.wait > 1500) { u.wait = 0; u.stop++; } } else if (n - u.born > 700) { const to = u.stops[u.stop], next = u.s + dt / 1000 * SPEED; if (to && next >= to.s) { u.s = to.s; u.wait = 1; } else u.s = next; if (u.s >= u.all - 60) { u.s = 90; u.stop = 0; u.round++; } } } frame(A, B, n); if (u.round < 3) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step);
}

/* ---------- the stranger's first picture ---------- */
function start(A, el) {
  A.head({ word: t('st_h'), sub: t('st_s') }); const B = stage('st-first', () => { still(A, B); frame(A, B, performance.now()); });
  add(B.over, HOME.map(q => { const n = t(q.type === 'bath' || q.type === 'kids' ? 'st_t_' + q.type : 'st_n_' + q.type), b = h('button', { type: 'button', cls: 'st-rm', 'data-type': q.type, 'aria-label': t('st_see', { room: typeName(q.type) }), on: { pointerdown: ahead, click: () => { b.classList.add('busy'); A.readyFor = { home: q.type }; A.go('ready'); } } }, h('span', null, n)); return b; }));
  if (!tour) { tour = makeTour(); tour.born = performance.now(); } still(A, B); frame(A, B, performance.now()); run(A, B);
  const fit = h('button', { type: 'button', cls: 'b main st-fit', id: 'b-fit', on: { click: () => { A.go('size'); $('#len').focus(); } } }, h('span', null, t('st_fit')), h('small', null, t('st_fitMore'))); const other = h('details',{cls:'st-options'},h('summary',null,t('moreTools')),
    roads(A,['way','scan','trace']),h('strong',null,t('assistants')),shot(A,true),roads(A,['way','furnish','materials']),
    h('details',null,h('summary',null,t('guideLink')),
      h('nav',{'aria-label':t('guideLink')},[
        ['furniture-fit','st_fit'],['door-clearance','st_way'],['room-planner','st_furnish'],
        ['paint-flooring','st_materials'],['floor-plan','st_trace'],['photo-estimate','photoGuide'],['room-scan','st_scan']
      ].map(([slug,label])=>h('a',{href:'/'+document.documentElement.lang+'/'+slug+'/'},t(label))))));
  add(el, fit, roads(A,['scan','furnish','trace','materials']), other);
}
/* the finger is on a room: its files are asked for before it lifts */
let asked = false; const ahead = () => { if (!asked) { asked = true; import('./ready.js').then(m => m.warm()).catch(() => { asked = false; }); } };

export default {
  mode: 'room',
  draw(A, el) {
    cancelAnimationFrame(raf); if (!S.rooms.some(touched)) { if (board) board.shown = false; start(A, el); return; }
    if (!touched(S.room)) openRoom(S.rooms.find(touched).id); /* the buttons are there at once and stay; the drawing and the small buttons follow with their file */
    const four = h('div', { cls: 'st-acts' }); add(el, btn(t('goOn', { name: nameOf(S.room) }), () => A.go(S.room.items.length || !S.room.guess.door ? 'answer' : 'size'), 'main'), four, roads(A), shot(A, true)); if (board) { board.shown = true; board.draw(A, four); return; }
    A.head({ word: t(A.asked ? 'myRooms' : 'st_home'), sub: '\u00a0' }); const turn = A.turn; fetchBoard().then(() => { if (S.screen === 'home' && four.isConnected && turn === A.turn) { board.shown = true; board.draw(A, four); } }).catch(e => { own = null; A.lost(e); });
  },
  leave(A) { cancelAnimationFrame(raf); A.asked = false; if (board && board.shown) { board.leave(A); board.shown = false; } unstage(); if (tour) tour.last = 0; },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  on: { grab() { }, pick() { }, open() { }, wall() { }, live() { }, drop() { }, slide() { }, place() { }, gap() { } }
};
