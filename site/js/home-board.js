/* The whole home: every room of the person on one board, all at the same scale, with its name and its size.
   When the rooms were put in their places (home-put.js), they lie here as in the real home.
   Tap = choose, tap again = open. A piece can be dragged into another room, or sent there with a button: whether it goes in is said at once (engine.js), and nothing moves when it does not. */
import { S, touched, nameOf, meta, openRoom, newRoom, removeRoom, save, forget } from './store.js';
import { t, thing, addWords } from './words.js';
import { bounds, area, toLocal, inside } from './geom.js';
import { parts, flat, newId } from './catalog.js';
import { scene, piece, placed, shadow, palette, outline, order, T } from './draw.js';
import { fit } from './engine.js';
import { blocked } from './fit.js';
import { roofKnown } from './clearance.js';
import { $, h, btn, icon, say, sheet, shut, sheetOpen } from './dom.js';
import { buzz } from './plan.js';
import { areaText, roomArea, stage, put, pic, len, kept } from './start-kit.js';
import { facts } from './screens/answer.js';
import { tile } from './screens/pick.js';
import { thumb } from './screens/rooms.js';

const LABEL = 38, GAP = 10, mine = () => S.rooms.filter(r => touched(r)); let seen = false, B = null, V = null, G = null, base = null, serial = 0, F = null, P = null; // F: the numbers of the places, P: the screen where they are changed; both are fetched when they are needed
addWords({ mh_put: ['Βάλε τα στη θέση τους', 'Put them in place'], mh_all3: ['Όλα σε 3D', 'All in 3D'] }); // the two buttons that lead there; all other words of it come with it
const mode = () => history.state && history.state.put && mine().length > 1 ? history.state.put : null, inPlace = () => !!kept().home && mine().length > 1, places = () => F ? null : Promise.all([import('./home-fit.js'), import('./move-kit.js').then(m => m.css())]).then(([m]) => { F = m; });

/* rows of rooms at the largest scale that still shows all of them; the last place is for a new one.
   Too many for one view: a scale at which a room can still be told from the next, and the board scrolls (long). */
export function pack(rooms, W, H) {
  const D = rooms.map(r => { const b = bounds(r.poly); return [b[2] - b[0] + 2 * T, b[3] - b[1] + 2 * T]; });
  const at = s => {
    const C = D.map(([w, d], i) => ({ r: rooms[i], pw: w * s, ph: d * s, w: Math.max(w * s + 6, Math.min(W * 0.46, Math.max(84, nameOf(rooms[i]).length * 9.2 + 12))), h: d * s + LABEL + 6 }));
    C.push({ r: null, w: Math.max(84, Math.min(150, 250 * s)), h: Math.max(64, Math.min(130, 210 * s)) });
    const rows = []; let row = null; for (const c of C) { if (!row || row.w + GAP + c.w > W) { row = { L: [], w: -GAP, h: 0 }; rows.push(row); } row.L.push(c); row.w += GAP + c.w; row.h = Math.max(row.h, c.h); }
    return { s, C, rows, all: rows.reduce((a, q) => a + q.h, 0) + GAP * (rows.length - 1), wide: rows.some(q => q.w > W) };
  };
  let q = null; for (let s = 0.95; s > 0.07; s *= 0.965) { const k = at(s); if (k.all <= H && !k.wide) { q = k; break; } }
  const long = !q; if (long) for (let s = 0.22; s > 0.005; s *= 0.93) { q = at(s); if (!q.wide) break; }
  let y = Math.max(0, (H - q.all) / 2); for (const o of q.rows) { let x = Math.max(0, (W - o.w) / 2); for (const c of o.L) { c.x = x; c.y = y + o.h - c.h; x += c.w + GAP; } y += o.h + GAP; }
  return { s: q.s, C: q.C, all: q.all, long };
}
/* the rooms as they lie in the real home; the place for a new one is under them */
function together(L, W, H) { const E = F.settle(L, r => meta(r.id).at), b = bounds(E.flatMap(e => e.ws.map(w => w.a))), s = Math.min(0.95, (W - 6) / (b[2] - b[0] + 2 * T), (H - 72) / (b[3] - b[1] + 2 * T)), px = (W - (b[2] - b[0]) * s) / 2 - b[0] * s, py = (H - 66 - (b[3] - b[1]) * s) / 2 - b[1] * s, C = E.map(o => { const k = bounds(o.ws.map(w => w.a)); return { r: o.r, o, x: px + (k[0] - T) * s, y: py + (k[1] - T) * s, w: (k[2] - k[0] + 2 * T) * s, h: (k[3] - k[1] + 2 * T) * s }; }); C.push({ r: null, x: W - 150, y: H - 56, w: 150, h: 54 }); return { s, C, E, px, py }; }
const into = (c, p) => { if (!c.o) return p; const q = c.o.q.map(p.x, p.y); return { ...p, x: q[0], y: q[1], r: (p.r + c.o.q.turn) % 360 }; }; // a spot of the room as it lies on this board
const origin = c => { if (c.o) return { s: V.s, x: B.ox + V.px + c.o.at[0] * V.s, y: B.oy + V.py + c.o.at[1] * V.s }; const b = bounds(c.r.poly); return { s: V.s, x: B.ox + c.x + (c.w - c.pw) / 2 + (T - b[0]) * V.s, y: B.oy + c.y + 3 + (T - b[1]) * V.s }; };

/* ---------- drawing ---------- */
function still(A) { base = base || document.createElement('canvas'); base.width = B.cv.width; base.height = B.cv.height; const c = base.getContext('2d'); c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); if (V.E) { F.drawHome(c, V.E, { s: V.s, x: B.ox + V.px, y: B.oy + V.py }, { dark: A.dark, dpr: B.dpr, skip: G && G.on ? G.it.id : null, from: G && G.from }); return; } for (const q of V.C) if (q.r) scene(c, { ...q.r, floor: q.r.floor || 'oak', style: q.r.style || 'shutter' }, origin(q), { dark: A.dark, dpr: B.dpr, skip: G && G.on && G.from === q.r ? G.it.id : null }); }
function draw(A) {
  const c = B.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, B.cv.width, B.cv.height); c.drawImage(base, 0, 0); if (!G || !G.on) return; c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0);
  const it = G.show, pal = palette(G.from.style || 'shutter', A.dark), ghost = G.over && G.res && G.res.state !== 'no' && into(G.over, spotOf(G)); if (ghost) { const v = origin(G.over); c.save(); c.translate(v.x, v.y); c.scale(v.s, v.s); placed(c, { ...it, ...ghost }, () => { outline(c, it, 0); c.fillStyle = G.res.state === 'fits' ? 'rgba(20,150,80,.28)' : 'rgba(200,110,0,.3)'; c.fill(); c.setLineDash([9, 7]); c.lineWidth = 2.2 / v.s; c.strokeStyle = G.res.state === 'fits' ? '#0E8A48' : '#B25C00'; c.stroke(); }); c.restore(); }
  c.save(); c.translate(G.x, G.y); c.scale(V.s * 1.04, V.s * 1.04); const at = { ...it, x: 0, y: 0 }; placed(c, at, () => { shadow(c, at, V.s, B.dpr, pal, 1); piece(c, it, V.s, pal); }); c.restore();
}
/* the place that the engine offers nearest to the finger */
function spotOf(g) { const v = origin(g.over), x = (g.x - v.x) / v.s, y = (g.y - v.y) / v.s; return g.res.places.concat(g.res.place).reduce((b, p) => { const q = into(g.over, p), d = Math.hypot(q.x - x, q.y - y); return d < b[0] ? [d, p] : b; }, [1e9, g.res.place])[1]; }

/* ---------- moving a piece ---------- */
const swap = r => { const i = S.rooms.findIndex(q => q.id === r.id); if (i >= 0) S.rooms[i] = r; if (S.room.id === r.id) S.room = r; };
function move(A, from, to, it, p) {
  const was = [JSON.stringify(from), JSON.stringify(to)], id = newId('i'), nu = { ...it, x: p.x, y: p.y, r: p.r, lock: false, id }; if (!flat(it) && blocked(to, nu).length) return false; swap({ ...from, items: from.items.filter(q => q.id !== it.id) }); swap({ ...to, items: to.items.concat(nu) }); forget(); S.sel = null; facts.fit = facts.check = facts.gap = null; const m = meta(to.id); m.auto = (m.auto || []).concat(id); save(); buzz(12); A.draw();
  say(t('st_moved', { A: thing(it.kind), room: nameOf(to) }), [t('bringBack'), () => { was.forEach(q => swap(JSON.parse(q))); m.auto = m.auto.filter(q => q !== id); facts.fit = facts.check = null; save(); if (S.screen === 'home') A.draw(); say(t('st_undone')); }], 9000); return true;
}
/* one sentence about a piece in a room: [state, words] */
export function saying(f, it) { if (!f) return ['', t('st_measuring')]; if (f.state === 'no') return ['no', f.lack ? t('st_goesNoBy', { len: len(Math.max(1, Math.ceil(f.lack.cm)), Math.ceil) }) : t('st_goesNo')]; if (flat(it) || !f.pass) return [f.state, t(f.state === 'fits' ? 'a_fits' : 'a_tight')]; const cm = Math.floor(f.pass + 0.05); return [f.state, t(f.state === 'tight' ? 'st_goesTight' : cm >= 200 ? 'st_goesWide' : 'st_goesHere', { len: len(cm, Math.floor) })]; }
const ask = (room, it) => fit(room, { ...it, id: 'moving', lock: false });

function sendSheet(A) { // with buttons: which piece, then every other room with its answer
  const from = S.room, others = mine().filter(r => r !== from); if (!others.length) { say(t('st_oneRoom'), [t('st_new'), () => fresh(A)]); return; } if (!from.items.length) { say(t('st_moveNone')); return; }
  sheet(t('st_moveWhat'), [h('div', { cls: 'tiles' }, order(from.items).reverse().map(i => tile(A, i.kind, () => where(A, from, i, others))))]);
}
async function where(A, from, it, others) {
  const n = ++serial, rows = others.map(r => { const dot = h('i', null, h('span', { cls: 'st-dot' }), t('st_measuring')), b = h('button', { type: 'button', cls: 'b soft', disabled: true }, thumb(r, 92, 68, A.dark), h('span', null, h('b', null, nameOf(r)), dot)); return { r, b, dot }; }); sheet(t('st_moveWhere', { A: thing(it.kind) }), [h('div', { cls: 'st-to' }, rows.map(q => q.b))]);
  for (const q of rows) { let f = null; try { f = await ask(q.r, it); } catch { } if (n !== serial || !sheetOpen()) return; const [state, words] = f ? saying(f, it) : ['no', t('noOpen')]; q.dot.replaceChildren(h('span', { cls: 'st-dot ' + state }), words); if (f && f.state !== 'no') { q.b.disabled = false; q.b.onclick = () => { shut(true); move(A, from, q.r, it, f.place); }; } }
}

/* ---------- fingers ---------- */
/* the words above change while the finger drags: they keep their height, or the whole board would move away under the finger */
const hold = on => { const q = $('#head'), k = q.getBoundingClientRect().height; q.classList.toggle('st-hold', on); q.style.height = on ? k + 'px' : ''; };
const cellAt = (x, y) => !V ? null : V.E ? V.C.find(c => c.o && inside(c.o.big, (x - B.ox - V.px) / V.s, (y - B.oy - V.py) / V.s)) : V.C.find(c => c.r && x >= B.ox + c.x && x <= B.ox + c.x + c.w && y >= B.oy + c.y && y <= B.oy + c.y + c.h);
function pieceAt(c, x, y) { const v = origin(c), cx = (x - v.x) / v.s, cy = (y - v.y) / v.s, near = 9 / v.s, L = order((c.o ? c.o.q : c.r).items).reverse(), on = g => L.find(i => parts(i).some(q => { const p = toLocal(q, cx, cy); return Math.abs(p[0]) <= q.w / 2 + g && Math.abs(p[1]) <= q.d / 2 + g; })); return on(0) || on(near); }
function fingers(A) {
  const o = B.over, at = e => { const b = o.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, mark = () => { for (const c of V.C) if (c.e) { c.e.classList.remove('fits', 'tight', 'no'); if (G && G.on && c === G.over && G.res) c.e.classList.add(G.res.state); } };
  const over = () => { const c = cellAt(G.x, G.y), to = c && c.r !== G.from ? c : null; if (to === G.over) return; G.over = to; G.res = null; mark(); tell(); if (!to) return; const n = ++serial, g = G; ask(to.r, G.it).then(f => { if (!f || n !== serial || G !== g || g.over !== to) return; g.res = f; mark(); tell(); draw(A); if (f.state !== 'no') buzz(8); }).catch(() => { }); };
  const tell = () => { if (!G || !G.on) { top(A); return; } const a = thing(G.it.kind); if (!G.over) { A.head({ word: a, sub: t('st_dragHint'), state: 'none' }); return; } const f = G.res, to = t('st_to', { A: a, room: nameOf(G.over.r) }), cm = f && f.pass ? Math.floor(f.pass + 0.05) : 0; A.head({ word: !f ? t('st_measuring') : f.state === 'no' ? saying(f, G.it)[1] : t(f.state !== 'fits' ? 'a_tight' : flat(G.it) || roofKnown(G.over.r) ? 'a_fits' : 'a_floor'), sub: to + (cm && f.state !== 'no' ? ', ' + (cm >= 200 ? t('st_passWide') : t('st_passCm', { len: len(cm, Math.floor) })) : ''), state: f ? f.state : 'none' }); };
  o.onpointerdown = e => { if (e.button || G || V.long && e.pointerType === 'touch') return; /* there the finger scrolls; the button Move sends a piece */ const [x, y] = at(e), c = cellAt(x, y), it = c && pieceAt(c, x, y); if (!it) return; const v = origin(c); G = { id: e.pointerId, from: c.r, it: c.r.items.find(i => i.id === it.id), show: it, x0: x, y0: y, px: v.x + it.x * v.s, py: v.y + it.y * v.s, x: 0, y: 0, touch: e.pointerType === 'touch', on: false, over: null, res: null }; };
  o.onpointermove = e => { if (!G || e.pointerId !== G.id) return; const [x, y] = at(e); if (!G.on) { if (Math.hypot(x - G.x0, y - G.y0) < 7) return; G.on = true; try { o.setPointerCapture(e.pointerId); } catch { } buzz(5); hold(true); still(A); tell(); } const up = G.touch ? 34 : 0; G.x = G.px + x - G.x0; G.y = G.py + y - G.y0 - up; over(); if (!B.raf) B.raf = requestAnimationFrame(() => { B.raf = 0; draw(A); }); };
  const end = (e, ok) => { if (!G || e.pointerId !== G.id) return; const g = G; G = null; serial++; if (!g.on) return; hold(false); o.addEventListener('click', q => { q.preventDefault(); q.stopPropagation(); }, { once: true, capture: true }); setTimeout(() => o.dispatchEvent(new Event('click')), 0); mark(); if (ok && g.over && g.res && g.res.state !== 'no' && move(A, g.from, g.over.r, g.it, spotOf({ ...g }))) return; still(A); draw(A); top(A); if (ok && g.over) { if (g.res && g.res.state === 'no') say(t('st_to', { A: thing(g.it.kind), room: nameOf(g.over.r) }) + ': ' + saying(g.res, g.it)[1]); else if (!g.res) drop(A, g); } };
  o.onpointerup = e => end(e, true); o.onpointercancel = e => end(e, false);
}
/* the finger was faster than the answer */
async function drop(A, g) { const n = ++serial, f = await ask(g.over.r, g.it).catch(() => null); if (!f || n !== serial || S.screen !== 'home') return; if (f.state === 'no') say(t('st_to', { A: thing(g.it.kind), room: nameOf(g.over.r) }) + ': ' + saying(f, g.it)[1]); else move(A, g.from, g.over.r, g.it, spotOf({ ...g, res: f })); }

/* ---------- rooms ---------- */
const clear = () => { facts.fit = facts.check = facts.gap = null; }, open = A => { const r = S.room; clear(); A.walkNow = true; A.go(r.items.length || !r.guess.door ? 'answer' : 'size'); }, fresh = A => { clear(); newRoom(); A.go('size'); };
function choose(A, r) { if (r === S.room) { open(A); return; } clear(); openRoom(r.id); A.draw(); const e = B.over.querySelector('.st-cell.on'); if (e) e.focus({ preventScroll: true }); }
function double(A) { const r = S.room, c = JSON.parse(JSON.stringify(r)), stem = nameOf(r).replace(/ \d+$/, ''), names = S.rooms.map(nameOf); let n = 2; while (names.includes(stem + ' ' + n)) n++; c.id = newId('m'); c.name = (stem + ' ' + n).slice(0, 40); S.rooms.splice(S.rooms.indexOf(r) + 1, 0, c); const m = meta(r.id); S.meta[c.id] = JSON.parse(JSON.stringify({ auto: m.auto, real: m.real })); clear(); openRoom(c.id); A.draw(); say(t('st_copied', { name: c.name })); }
/* its photo goes with it, as soon as it can no longer be brought back. What is left over after a sleep goes at the next start (app.js) */
function unphoto(id) { try { localStorage.setItem('pithami.sweep', '1'); } catch { } setTimeout(() => { if (!S.rooms.some(q => q.id === id)) import('./real-room.js').then(m => m.drop(id)).catch(() => { }); }, 11000); }
function remove(A) { const r = S.room, name = nameOf(r), pic = meta(r.id).pic, back = removeRoom(r.id); /* read before: the record goes with the room */ if (pic) unphoto(r.id); clear(); if (!touched(S.room) && mine().length) openRoom(mine()[0].id); A.draw(); say(t('deleted', { name }), [t('bringBack'), () => { back(); clear(); if (S.screen === 'home') A.draw(); else A.go('home', 'same'); }], 9000); }
function rename(A) { const f = h('input', { cls: 'field', id: 'rn', type: 'text', maxlength: '40', value: nameOf(S.room), autocomplete: 'off', enterkeyhint: 'done' }), keep = () => { const v = f.value.trim().slice(0, 40); if (v !== nameOf(S.room)) { S.room.name = v; save(); } }; f.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); shut(); } }); sheet(t('roomName'), [h('label', { for: 'rn', cls: 'vh' }, t('roomName')), f, h('div', { cls: 'foot' }, btn(t('done'), () => shut(), 'main'))], { close() { keep(); if (S.screen === 'home') A.draw(); } }); f.focus(); f.select(); }

function top(A) { const L = mine(), n = L.length; A.head({ word: t(A.asked ? 'myRooms' : 'st_home'), sub: t('st_total', { rooms: n === 1 ? t('st_rooms1') : t('st_roomsN', { n }), area: areaText(L.reduce((s, r) => s + area(r.poly), 0)) }) }); }
/* more rooms than fit: the drawing gets its full height and the stage scrolls over it */
function tall(H) { B.el.classList.toggle('st-long', !!H); B.over.style.height = H ? H + 'px' : ''; if (!H) return; B.dpr = Math.min(B.dpr, Math.sqrt(6e6 / (B.W * H))); B.cv.width = Math.round(B.W * B.dpr); B.cv.height = Math.round(H * B.dpr); B.cv.style.height = H + 'px'; }
function lay(A) {
  if (inPlace() && !F) { places().then(() => { if (S.screen === 'home' && !mode()) lay(A); }).catch(A.lost); return; }
  const L = mine(); B.ox = 8; B.oy = 4; V = inPlace() ? together(L, B.W - 16, B.H - 10) : pack(L, B.W - 16, B.H - 10); tall(V.long ? Math.ceil(V.all) + 10 : 0); B.over.replaceChildren(...V.C.map(c => { if (!c.r) return put(h('button', { type: 'button', cls: 'st-cell st-new', on: { click: () => fresh(A) } }, pic('plus'), h('span', null, t('st_new'))), B.ox + c.x, B.oy + c.y, c.w, c.h); const on = c.r === S.room, n = nameOf(c.r), a = roomArea(c.r); c.e = h('button', { type: 'button', cls: 'st-cell' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': on ? t('st_open', { name: n }) : t('st_pick', { name: n, area: a }), on: { click: e => { const b = B.over.getBoundingClientRect(), q = c.o && e.detail ? cellAt(e.clientX - b.left, e.clientY - b.top) : c; if (q) choose(A, q.r); } } }, h('span', null, h('b', null, n), h('i', null, a))); if (c.o) { c.e.classList.add('mh-in'); F.plate(c.e.firstElementChild, c.o, V.s, T); } return put(c.e, B.ox + c.x, B.oy + c.y, c.w, c.h); })); still(A); draw(A);
}
const act = (icon, word, long, f) => { const b = h('button', { type: 'button', cls: 'b soft', 'aria-label': long, title: long, on: { click: f } }, pic(icon), h('span', null, word)); return b; };

export default {
  /* four = the row for the small buttons; the large ones above and below are made by home.js */
  draw(A, four) {
    const m = mode(); G = null; S.sel = null; if (P && !m) P.leave(A); if (m) { if (P) P.draw(A, four, m, { mine, open, hold }); else { B = stage('st-board', () => { }); import('./home-put.js').then(q => { P = q; if (S.screen === 'home') A.draw(); }).catch(e => { history.replaceState({ ...history.state, put: null }, ''); A.lost(e); A.draw(); }); } return; }
    top(A); const r = S.room, n = nameOf(r), full = r.items.length > 0, y = B && B.el.isConnected && seen ? B.el.scrollTop : -1; B = stage('st-board', () => { if (!G) lay(A); }); lay(A); fingers(A); seen = true;
    if (V && V.long) { const c = V.C.find(q => q.r === r); B.el.scrollTop = y >= 0 ? y : c ? c.y - (B.H - c.h) / 2 : 0; }
    four.replaceChildren(full ? act('move', t('st_move'), t('st_moveLong'), () => sendSheet(A)) : act('furnish', t('st_furnishIt'), t('st_furnishLong', { name: n }), () => { A.readyFor = { own: r.id }; A.go('ready'); }), act('copy', t('st_copy'), t('st_copyLong', { name: n }), () => double(A)), act('name', t('st_name'), t('st_nameLong', { name: n }), () => rename(A)), act('bin', t('st_delete'), t('deleteRoom') + ': ' + n, () => remove(A)));
    if (mine().length > 1) { const to = v => { try { history.pushState({ s: 'home', n: (history.state && history.state.n || 0) + 1, put: v }, ''); } catch { } A.draw(); }; const row = h('div', { cls: 'st-roads', id: 'mh-row' }, h('button', { type: 'button', cls: 'b soft', id: 'mh-put', on: { click: () => to('put') } }, pic('place'), h('span', null, t('mh_put'))), A.can3d === false ? null : h('button', { type: 'button', cls: 'b soft', id: 'mh-all', on: { click: () => to('3d') } }, icon('cube'), h('span', null, t('mh_all3')))); row.style.gridTemplateColumns = innerWidth < 560 && row.children.length > 1 ? '1fr 1fr' : ''; four.after(row); }
  },
  leave(A) { serial++; G = null; seen = false; if (P) P.leave(A); $('#head').classList.remove('st-hold'); $('#head').style.height = ''; const o = B && B.over; if (o) o.onpointerdown = o.onpointermove = o.onpointerup = o.onpointercancel = null; }
};
