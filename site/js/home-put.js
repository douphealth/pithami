/* The rooms in their real places. A room is pulled with a finger, holds to the doors, corners and walls of the others (home-fit.js) and never lies on another one; it can be turned by 90 degrees.
   The places are kept beside the rooms (meta.at), not in them: links and older rooms stay as they are. From here also the whole home in 3D (three/home.js).
     draw(A, four, mode, api)   mode 'put' or '3d'; four = the row of the small buttons on the home screen; api = { mine(), open(A), hold(on) } of home-board.js
     leave(A)                   another screen, or back to the board */
import { S, meta, nameOf, openRoom, save } from './store.js';
import { t } from './words.js';
import { bounds, area, walls, inside } from './geom.js';
import { T, outer, trace } from './draw.js';
import { $, h, btn, icon, say, sheetOpen } from './dom.js';
import { buzz } from './plan.js';
import { areaText, roomArea, stage, kept, pic } from './start-kit.js';
import { css } from './move-kit.js';
import { settle, join, nearest, set, turned, drawHome, plate } from './home-fit.js';

let A = null, B = null, L = [], V = null, G = null, api = null, base = null, carry = null, three = null, mode = '', raf = 0; const past = [], fwd = [], ink = () => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#17332F';
const me = () => Math.max(0, L.findIndex(o => o.r === S.room)), rest = i => L.filter((o, k) => k !== i);

/* ---------- what is kept, and undo ---------- */
const snap = () => JSON.stringify(L.map(o => [o.r.id, o.at])), keep = () => { for (const o of L) meta(o.r.id).at = o.at.map(v => Math.round(v * 10) / 10); kept().home = 1; save(); };
function change(i, x, y, r) { past.push(snap()); if (past.length > 60) past.shift(); fwd.length = 0; L[i] = set(L[i].r, [x, y, r]); keep(); A.undoButtons(); }
function step(redo) { const [from, to] = redo ? [fwd, past] : [past, fwd]; let s; do { s = from.pop(); } while (s && s === snap()); if (!s) return A.undoButtons(); to.push(snap()); const P = new Map(JSON.parse(s)); L = settle(L.map(o => o.r), r => P.get(r.id) || meta(r.id).at); keep(); if (mode === 'put') lay(true); else A.draw(); A.undoButtons(); }

/* ---------- drawing ---------- */
const at = (x, y) => [(x - V.x) / V.s, (y - V.y) / V.s];
function fit() { // all rooms, with free paper around them to pull one out to
  const b = bounds(L.flatMap(o => o.ws.map(w => w.a))), W = b[2] - b[0] + 2 * T, H = b[3] - b[1] + 2 * T, s = Math.min(0.9, (B.W - 16) / (W + 190), (B.H - 16) / (H + 190)); return { s, x: B.W / 2 - (b[0] + b[2]) / 2 * s, y: B.H / 2 - (b[1] + b[3]) / 2 * s }; }
const canvas = (c, W, H) => { c = c || document.createElement('canvas'); c.width = Math.ceil(W * B.dpr); c.height = Math.ceil(H * B.dpr); const x = c.getContext('2d'); x.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); return [c, x]; };
function still() { const [c, x] = canvas(base, B.W, B.H); base = c; drawHome(x, L, V, { dark: A.dark, dpr: B.dpr, but: G && G.on ? S.room : null }); }
/* the room in the hand, once as a picture */
function lift(o) { const b = bounds(o.q.poly), m = 34, [c, x] = canvas(carry && carry.c, (b[2] + 2 * m) * V.s, (b[3] + 2 * m) * V.s); carry = { c, m, w: (b[2] + 2 * m) * V.s, h: (b[3] + 2 * m) * V.s }; drawHome(x, [set(o.r, [0, 0, o.at[2]])], { s: V.s, x: m * V.s, y: m * V.s }, { dark: A.dark, dpr: B.dpr }); }
function frame() {
  const c = B.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, B.cv.width, B.cv.height); c.drawImage(base, 0, 0); c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); const i = me(), o = L[i]; if (!o) return; const [x, y] = G && G.on ? [G.x, G.y] : o.at; if (G && G.on) { c.globalAlpha = G.no ? 0.72 : 1; c.drawImage(carry.c, V.x + (x - carry.m) * V.s, V.y + (y - carry.m) * V.s, carry.w, carry.h); c.globalAlpha = 1; }
  c.save(); c.translate(V.x + x * V.s, V.y + y * V.s); c.scale(V.s, V.s); c.beginPath(); trace(c, outer(walls(o.q.poly), T + (G && G.on ? 1.5 : 4.5) / V.s)); c.lineJoin = 'round'; c.lineWidth = (G && G.on ? 5 : 2.5) / V.s; c.strokeStyle = !G || !G.on ? ink() : G.no ? '#C9301A' : G.how === 'free' ? ink() : '#0E8A48'; c.stroke(); c.restore();
}
/* the names, as buttons for the keyboard; a finger takes hold of the drawing under them */
function names() { B.over.replaceChildren(...L.map((o, i) => { const on = o.r === S.room, n = nameOf(o.r), e = h('button', { type: 'button', cls: 'mh-r' + (on ? ' on' : ''), 'aria-pressed': String(on), 'aria-label': t('mh_room', { name: n, a: roomArea(o.r) }), on: { click: () => choose(i), focus: () => { if (o.r !== S.room && e.matches(':focus-visible')) choose(i, true); } } }, h('span', null, h('b', null, n))); return e; })); put(); }
function put() { [...B.over.children].forEach((e, i) => { const o = L[i], b = bounds(o.q.poly), [x, y] = G && G.on && o.r === S.room ? [G.x, G.y] : o.at; Object.assign(e.style, { left: V.x + (x - T) * V.s + 'px', top: V.y + (y - T) * V.s + 'px', width: (b[2] + 2 * T) * V.s + 'px', height: (b[3] + 2 * T) * V.s + 'px' }); plate(e.firstElementChild, o, V.s, T); }); }
function lay(glide) {
  if (mode !== 'put' || !B) return; const from = V; V = fit(); const old = base; if (!glide || A.calm || !from || !old || Math.abs(from.s - V.s) + Math.hypot(from.x - V.x, from.y - V.y) < 1) { still(); names(); frame(); return; }
  const to = V, t0 = performance.now(), pic = document.createElement('canvas'); pic.width = old.width; pic.height = old.height; pic.getContext('2d').drawImage(B.cv, 0, 0); still(); names(); cancelAnimationFrame(raf); B.over.style.visibility = 'hidden'; // the picture of before slides into its new size, then the sharp one stands there
  const go = n => { const u = Math.min(1, (n - t0) / 240), k = 1 - (1 - u) ** 3; if (u >= 1 || G || V !== to) { raf = 0; B.over.style.visibility = ''; frame(); return; } const s = from.s + (to.s - from.s) * k, r = s / from.s, x = from.x + (to.x - from.x) * k, y = from.y + (to.y - from.y) * k, c = B.c; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, B.cv.width, B.cv.height); c.drawImage(pic, (x - from.x * r) * B.dpr, (y - from.y * r) * B.dpr, pic.width * r, pic.height * r); raf = requestAnimationFrame(go); }; raf = requestAnimationFrame(go);
}
function head() { const g = G && G.on ? G : null; A.head({ word: g ? nameOf(S.room) : t('mh_h'), sub: g ? t(g.no ? 'mh_no' : g.how === 'door' ? 'mh_door' : g.how === 'wall' ? 'mh_wall' : 'mh_s') : t('mh_s'), state: 'none' }); }

/* ---------- moving ---------- */
function choose(i, quiet) { const r = L[i].r; if (r !== S.room) { openRoom(r.id); still(); } [...B.over.children].forEach((e, k) => { e.classList.toggle('on', k === i); e.setAttribute('aria-pressed', String(k === i)); }); frame(); if (!quiet) $('#live').textContent = nameOf(r); }
/* where the finger holds the room, and what the walls beside it say */
function pull(x, y) { const o = L[G.i], j = join(o.q, x, y, rest(G.i), Math.max(24, 24 / V.s)); const was = G.no ? 'no' : G.how; if (j) { G.no = false; G.how = j.how; G.x = j.x; G.y = j.y; G.good = [j.x, j.y]; } else { G.no = true; G.how = ''; G.x = x; G.y = y; } if (was !== (G.no ? 'no' : G.how)) { head(); if (G.how === 'door' || G.how === 'wall') buzz(G.how === 'door' ? 14 : 7); } }
function fingers() {
  const o = B.over, spot = e => { const b = o.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  o.onpointerdown = e => { if (e.button || G) return; const [x, y] = spot(e), [u, v] = at(x, y), i = L.findIndex(q => inside(q.big, u, v)); if (i < 0) return; if (L[i].r !== S.room) choose(i); G = { id: e.pointerId, i, x0: x, y0: y, from: L[i].at, x: L[i].at[0], y: L[i].at[1], how: 'free', on: false }; try { o.setPointerCapture(e.pointerId); } catch { } };
  o.onpointermove = e => { if (!G || e.pointerId !== G.id) { if (!G && e.pointerType === 'mouse') { const [u, v] = at(...spot(e)); o.style.cursor = L.some(q => inside(q.big, u, v)) ? 'grab' : ''; } return; } const [x, y] = spot(e); if (!G.on) { if (Math.hypot(x - G.x0, y - G.y0) < 6) return; if (raf) { cancelAnimationFrame(raf); raf = 0; o.style.visibility = ''; } G.on = true; api.hold(true); lift(L[G.i]); still(); o.style.cursor = 'grabbing'; } G.to = [G.from[0] + (x - G.x0) / V.s, G.from[1] + (y - G.y0) / V.s]; if (!G.raf) G.raf = requestAnimationFrame(() => { if (!G) return; G.raf = 0; pull(G.to[0], G.to[1]); put(); frame(); }); };
  const end = (e, ok) => { if (!G || e.pointerId !== G.id) return; const g = G; if (g.on && ok && g.to) pull(g.to[0], g.to[1]); G = null; cancelAnimationFrame(g.raf); o.style.cursor = ''; if (!g.on) return; o.addEventListener('click', q => { q.preventDefault(); q.stopPropagation(); }, { once: true, capture: true }); setTimeout(() => o.dispatchEvent(new Event('click')), 0); api.hold(false); const p = ok && g.good; if (p && Math.hypot(p[0] - g.from[0], p[1] - g.from[1]) > 0.5) change(g.i, p[0], p[1], g.from[2]); if (ok && g.no) say(t('mh_no'), null, 2600); head(); lay(true); };
  o.onpointerup = e => end(e, true); o.onpointercancel = e => end(e, false);
}
function turn() { const i = me(), o = L[i], b = bounds(o.q.poly), r = (o.at[2] + 90) % 360, q = turned(o.r, r), p = nearest(q, o.at[0] + (b[2] - b[3]) / 2, o.at[1] + (b[3] - b[2]) / 2, rest(i), 24); change(i, p.x, p.y, r); buzz(8); lay(true); }
/* as far as asked, or up to the wall of the neighbour */
function nudge(dx, dy) { const i = me(), o = L[i], n = Math.max(Math.abs(dx), Math.abs(dy)); for (let k = n; k > 0.4; k -= 1) { const j = join(o.q, o.at[0] + dx * k / n, o.at[1] + dy * k / n, rest(i), 0.6); if (!j) continue; change(i, j.x, j.y, o.at[2]); lay(true); const f = B.over.children[i]; if (f) f.focus({ preventScroll: true }); return; } }
function keys(e) { if (sheetOpen() || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target && e.target.tagName) || G) return; if (e.key === 'Escape') { e.preventDefault(); done(); return; } if (mode !== 'put') return; const s = e.shiftKey ? 50 : 10, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (d) { e.preventDefault(); nudge(d[0], d[1]); } else if (e.code === 'KeyR') { e.preventDefault(); turn(); } }

/* ---------- the whole home in 3D ---------- */
async function space() {
  const box = h('div', { cls: 'mh-3d' }); B.over.before(box); B.over.replaceChildren(...L.map(o => h('button', { type: 'button', cls: 'mh-n', 'data-id': o.r.id, 'aria-label': t('st_open', { name: nameOf(o.r) }), on: { click: () => into(o.r) } }, nameOf(o.r)))); const tags = [...B.over.children];
  try { const m = await import('./three/home.js'); if (mode !== '3d' || !box.isConnected) return; three = new m.Home(box, L, { calm: A.calm, tap: into, hover: r => tags.forEach((e, i) => e.classList.toggle('on', L[i].r === r)), lost: () => change3('put'), frame: f => L.forEach((o, i) => { const b = bounds(o.ws.map(w => w.a)), c = plate(null, o, 0.5, T), p = f(o.at[0] + c[0], o.at[1] + c[1], 60); tags[i].style.transform = `translate(${Math.round(p[0])}px, ${Math.round(p[1])}px) translate(-50%, -50%)`; tags[i].hidden = !b; }) }); three.cv.setAttribute('aria-label', t('mh_view')); }
  catch (e) { console.warn(e); box.remove(); if (mode === '3d') { change3('put'); say(t('noOpen'), null, 4000); } }
}
function into(r) { if (r !== S.room) openRoom(r.id); api.open(A); if (S.screen === 'answer' && !document.documentElement.classList.contains('mvboth')) import('./views.js').then(m => { if (S.screen === 'answer' && m.now() === 'plan') return m.show(A, m.BIG.matches ? 'both' : '3d', true); }).catch(A.lost); }
const change3 = to => { try { history.replaceState({ ...history.state, put: to }, ''); } catch { } A.draw(); }, done = () => { keep(); if (history.state && history.state.put && history.state.n > 0) history.back(); else { try { history.replaceState({ ...history.state, put: null }, ''); } catch { } A.draw(); } };

/* ---------- the screen ---------- */
const act = (ic, word, long, f) => h('button', { type: 'button', cls: 'b soft', 'aria-label': long, title: long, on: { click: f } }, ic, h('span', null, word));
export function draw(app, four, m, a) {
  A = app; api = a; css(); if (three) { three.end(); three = null; } G = null; S.sel = null; if (mode !== m) removeEventListener('keydown', keys, true); mode = m; addEventListener('keydown', keys, true); A.sc.past = () => ({ back: past, fwd }); A.sc.step = step; L = settle(api.mine(), r => meta(r.id).at); const el = four.parentNode; document.querySelectorAll('.mh-3d').forEach(e => e.remove());
  if (m === 'put') {
    V = null; B = stage('st-board mh', () => { if (!G) lay(); }); B.cv.hidden = false; css().then(() => { if (mode === 'put' && B.el.isConnected && !G) lay(); }); lay(); fingers(); head();
    el.replaceChildren(h('div', { cls: 'st-acts mh-acts' }, act(icon('turn'), t('mh_turnS'), t('mh_turn') + ': ' + nameOf(S.room), turn), act(pic('way'), t('mh_openS'), t('mh_open') + ': ' + nameOf(S.room), () => api.open(A)), A.can3d === false ? null : act(icon('cube'), '3D', t('mh_3d'), () => { keep(); change3('3d'); })), btn(t('mh_done'), done, 'main')); el.lastElementChild.id = 'mh-done';
  } else { B = stage('st-board mh mh3', () => { }); B.cv.hidden = true; B.over.onpointerdown = B.over.onpointermove = B.over.onpointerup = B.over.onpointercancel = null; A.head({ word: t('st_home'), sub: t('mh_3dS') }); el.replaceChildren(h('div', { cls: 'st-roads' }, h('button', { type: 'button', cls: 'b soft', id: 'mh-plan', on: { click: () => change3('put') } }, pic('place'), h('span', null, t('mh_put2')))), btn(t('mh_done'), done, 'main')); el.lastElementChild.id = 'mh-done'; space(); }
}
export function leave(app) { if (!mode) return; mode = ''; removeEventListener('keydown', keys, true); cancelAnimationFrame(raf); raf = 0; G = null; if (three) { three.end(); three = null; } if (B) { B.cv.hidden = false; B.over.style.visibility = ''; document.querySelectorAll('.mh-3d').forEach(e => e.remove()); } delete app.sc.past; delete app.sc.step; api.hold(false); base = carry = null; }
export const now = () => ({ mode, L, V, three }); // for the tests
