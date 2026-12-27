/* The screen "Ιδέες": what could be better in this room, each worked out by ideas.js in its own worker.
   A list of cards (picture of the room afterwards, one sentence, one number), then one idea alone: before and after under one finger, on the plan and in 3D if it is open.
   One button keeps it, undo brings the old room back, and the list is worked out anew. The search ends when the person leaves or touches the room. */
import { S, mark, meta, undo } from '../store.js';
import { t, lang } from '../words.js';
import { sentence, number, short, tag, mark as word, work, whoName, nowLine, note } from '../words-ideas.js';
import { WHO, notes } from '../ideas.js';
import '../words-plans.js';
import { turn, bounds, corners } from '../geom.js';
import { flat, parts } from '../catalog.js';
import { check } from '../engine.js';
import { styleOf } from '../three/style.js';
import { $, h, add, btn, say } from '../dom.js';
import { buzz } from '../plan.js';
import { thumb } from './rooms.js';
import { facts } from './answer.js';

export const ready = new Promise(r => { if ($('#idcss')) { r(); return; } const l = h('link', { rel: 'stylesheet', href: 'ideas.css', id: 'idcss' }); l.onload = l.onerror = () => r(); document.head.append(l); });
const copy = v => JSON.parse(JSON.stringify(v)), roomKey = () => JSON.stringify([S.room.id, S.room.poly, S.room.openings, S.room.items, S.room.h, S.room.type, S.room.look, S.room.style]) + who, ORDER = ['who', 'move', 'whole', 'buy', 'be', 'most', 'look'], HEAD = { move: 'id_gMove', whole: 'id_gWhole', buy: 'id_gBuy', be: 'id_gBe', most: 'id_gMost', look: 'id_gLook' };
/* are these the places where the things really stand? Those that the app chose itself are never called "before" or "now" */
const real = () => meta().real === true || !(meta().auto || []).length, ends = () => real() ? [t('before'), t('after')] : [t('onPlan'), t('proposal')];
let who = null, L = [], key = '', state = null, empty = false, over = true, failed = false, one = null, at = 1, raf = 0, kept = false, scroll = 0, lastCard = null, walks = new Map(), late3 = 0, app = null;

/* ---------- the search ---------- */
let W = null, W2 = null, serial = 0, up = false; const page = () => typeof Worker === 'undefined' || W2;
function stop() { serial++; over = true; if (W) { W.terminate(); W = null; } }
async function here(q, n) { try { const m = await import('../ideas-worker.js'); if (await m.hunt(q, out => got(n, out), () => n === serial, 9)) done(n); } catch (e) { fail(n, e); } }
const KEPT = new Map(), keepList = () => { KEPT.delete(key); KEPT.set(key, { ideas: L.slice(), state, empty }); if (KEPT.size > 8) KEPT.delete(KEPT.keys().next().value); };
function seek(A) {
  stop(); const n = serial, q = { id: n, room: copy(S.room), who, where: lang() === 'el' ? 'gr' : 'mid' }; key = roomKey(); L = []; state = null; empty = false; failed = false; over = false; walks = new Map(); app = A; const had = KEPT.get(key); if (had) { Promise.resolve().then(() => { got(n, had); done(n); }); return; } if (page()) { here(q, n); return; }
  try { W = new Worker(new URL('../ideas-worker.js', import.meta.url), { type: 'module' }); } catch { W2 = true; here(q, n); return; } up = false; const refuse = () => { if (n !== serial) return; if (W) { W.terminate(); W = null; } W2 = true; L = []; here(q, n); }, wait = setTimeout(() => { if (!up) refuse(); }, 6000);
  W.onmessage = e => { up = true; clearTimeout(wait); const m = e.data; if (m.id !== serial) return; if (m.out) got(m.id, m.out); else if (m.end) done(m.id); else if (m.error) fail(m.id, m.error); }; W.onerror = e => { if (e.preventDefault) e.preventDefault(); clearTimeout(wait); refuse(); }; W.postMessage(q);
}
function got(n, out) { if (n !== serial) return; if (out.state) state = out.state; if (out.empty) empty = true; for (const i of out.ideas) { const k = i.old ? L.findIndex(q => q.id === i.old) : -1; if (k >= 0) L[k] = i; else L.push(i); } if (S.screen === 'ideas' && !one) fill(out.ideas); }
function done(n) { if (n !== serial) return; over = true; keepList(); if (W) { W.terminate(); W = null; } if (S.screen === 'ideas' && !one) { fill([]); $('#live').textContent = $('#word').textContent + '. ' + $('#sub').textContent; } }
function fail(n, e) { if (n !== serial) return; console.warn('ideas', e); over = true; failed = true; if (S.screen === 'ideas' && !one) app.draw(); }

/* ---------- the room between before (0) and after (1) ---------- */
/* first what goes, then what changes its size, then the moves in the order in which they can be made, then what is new */
export function between(room, i, k) {
  if (k <= 0) return room; if (k >= 1) return i.room; if (i.group === 'look' || i.doors) return { ...room, ...(k < 0.5 ? {} : { style: i.room.style, look: i.room.look, openings: i.room.openings, wall: i.room.wall }) };
  const P = [], N = new Map(i.room.items.map(q => [q.id, q])), S1 = q => q * q * (3 - 2 * q), mix = (a, b, e) => a + (b - a) * e, ang = (a, b, e) => turn(a + (((b - a) % 360 + 540) % 360 - 180) * e), small = (q, e) => ({ ...q, w: q.w * (0.3 + 0.7 * e), d: q.d * (0.3 + 0.7 * e) }), news = i.put.map(id => N.get(id)).filter(Boolean);
  if (i.gone.length) P.push((I, e) => I.map(q => i.gone.includes(q.id) ? (e > 0.98 ? null : small(q, 1 - e)) : q).filter(Boolean)); if (i.size.length) P.push((I, e) => I.map(q => { const b = i.size.includes(q.id) && N.get(q.id); return b ? { ...(e < 0.5 ? q : b), x: mix(q.x, b.x, e), y: mix(q.y, b.y, e), r: ang(q.r, b.r, e), w: mix(q.w, b.w, e), d: mix(q.d, b.d, e) } : q; }));
  for (const m of i.moves) P.push((I, e) => I.map(q => q.id === m.id ? { ...q, x: mix(m.from.x, m.to.x, e), y: mix(m.from.y, m.to.y, e), r: ang(m.from.r, m.to.r, e) } : q)); const step = Math.max(1, Math.ceil(news.length / 6)); for (let a = 0; a < news.length; a += step) P.push((I, e) => e < 0.02 ? I : I.concat(news.slice(a, a + step).map(q => small(q, e))));
  const n = P.length || 1; let I = room.items; P.forEach((f, j) => { const q = Math.max(0, Math.min(1, k * n - j)); if (q > 0) I = f(I, S1(q)); }); return { ...room, items: I };
}
const parts1 = i => Math.min(9, (i.gone.length ? 1 : 0) + (i.size.length ? 1 : 0) + i.moves.length + Math.min(6, i.put.length)) || 1;
function show(A, k) {
  at = k; const r = between(S.room, one, k), end = k >= 0.995; A.plan.o.calm = true; A.plan.set({ room: r, mode: 'room', sel: null, glow: null, places: [], hot: new Set(), pass: null, quiet: !end }); A.plan.o.calm = A.calm; const w = walks.get(one.id); if (end && w && A.plan.shownWalk !== w) { A.plan.shownWalk = w; A.plan.walk(w); } else if (!end) A.plan.shownWalk = null;
  if (A.see3d) { const n = performance.now(); clearTimeout(late3); if (k <= 0 || k >= 1 || n - (show.t || 0) > 110) { show.t = n; A.see3d(r); } else late3 = setTimeout(() => { if (one && A.see3d) A.see3d(between(S.room, one, at)); }, 120); }
}
const slider = k => { const s = $('#ba'); if (s) s.value = Math.round(k * 1000); };
function play(A) { cancelAnimationFrame(raf); if (A.calm) { show(A, 1); slider(1); return; } show(A, 0); slider(0); const me = one, t0 = performance.now() + 450, D = 650 + 520 * parts1(me), f = n => { if (S.screen !== 'ideas' || one !== me) return; const k = Math.max(0, Math.min(1, (n - t0) / D)); show(A, k); slider(k); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }

/* ---------- the list ---------- */
/* the room afterwards, small; what changed carries a yellow edge, what went is a dashed one */
function small(A, i, w, hh) {
  const cv = thumb(i.room, w, hh, A.dark), g = cv.getContext('2d'), b = bounds(i.room.poly), s = Math.min((w - 8) / (b[2] - b[0] + 28), (hh - 8) / (b[3] - b[1] + 28)), X = p => [(p[0] - (b[0] + b[2]) / 2) * s + w / 2, (p[1] - (b[1] + b[3]) / 2) * s + hh / 2], ring = (q, dash) => { for (const p of parts(q)) { g.beginPath(); corners(p).map(X).forEach((c, k) => k ? g.lineTo(...c) : g.moveTo(...c)); g.closePath(); g.setLineDash(dash ? [3, 2.5] : []); g.lineWidth = 4; g.strokeStyle = '#17332F'; if (!dash) g.stroke(); g.lineWidth = dash ? 1.8 : 2.2; g.strokeStyle = dash ? (A.dark ? '#FFCE1F' : '#8A2A12') : '#FFCE1F'; g.stroke(); } };
  if (i.group === 'look') { /* the colour of the walls all around the plan */ g.globalCompositeOperation = 'destination-over'; g.fillStyle = styleOf(i.room).wall; g.fillRect(0, 0, w, hh); return cv; } if (i.group === 'be') return cv; const ch = new Set([...i.put, ...i.size, ...i.moves.map(m => m.id)]); for (const q of i.room.items) if (ch.has(q.id) && !(flat(q) && ch.size > 1)) ring(q); for (const q of S.room.items) if (i.gone.includes(q.id)) ring(q, true); return cv;
}
const plate = i => { const [n, l, was] = number(i, real()); return h('span', { cls: 'id-num' }, h('span', { cls: 'plate' }, n), h('span', { cls: 'id-un' }, l, was ? h('span', { cls: 'id-was' }, (l ? ' · ' : '') + was) : null)); }, badge = i => { const s = word(i); return s ? h('span', { cls: 'id-tag' + (i.free ? ' free' : '') }, s) : null; };
function card(A, i) { const b = h('button', { type: 'button', cls: 'id-card', 'data-id': i.id, on: { click: () => open(A, i) } }, h('span', { cls: 'id-pic' }, small(A, i, 104, 92), badge(i)), h('span', { cls: 'id-tx' }, h('span', { cls: 'id-say' }, sentence(i)), plate(i))); return h('li', null, b); }
const sect = i => i.mine ? 'who' : i.group;
function box(k) { let s = document.getElementById('id-' + k); if (s) return s.lastElementChild; const root = $('#id-list'); s = h('section', { id: 'id-' + k }, h('h2', null, k === 'who' ? t('id_for', { w: whoName(who) }) : t(HEAD[k])), h('ul')); const next = ORDER.slice(ORDER.indexOf(k) + 1).map(q => document.getElementById('id-' + q)).find(Boolean); root.insertBefore(s, next || null); return s.lastElementChild; }
/* new ideas come in: only their cards are made, so that nothing jumps under the finger */
function fill(N) {
  const A = app, root = $('#id-list'); if (!root) return; for (const i of N) { const old = root.querySelector(`[data-id="${CSS.escape(i.old || i.id)}"]`), c = card(A, i); if (old) old.closest('li').replaceWith(c); else box(sect(i)).append(c); }
  const n = L.length, w = $('#id-wait'), real = L.filter(i => i.group !== 'look').length; if (w) w.hidden = over; document.documentElement.classList.toggle('id-busy', !over); const e = $('#id-end'); if (e) e.replaceChildren(...foot());
  A.head(failed ? { word: t('id_failed'), sub: t('id_failedMore') } : empty ? { word: t('id_empty'), sub: t('id_emptyMore') } : over && !real ? { word: t('id_none'), sub: t(S.room.items.some(q => q.lock) ? 'id_noneLock' : 'id_noneMore'), state: 'fits' } : { word: t('id_h'), sub: n ? t((n === 1 ? 'id_n1' : 'id_n') + (over ? '' : 'More'), { n }) : t('id_look') }); const st = $('#id-now'); if (st) { const l = who && state ? [nowLine(state)] : []; if (who && over && !L.some(i => i.mine)) l.push(t('id_nowOk')); st.textContent = l.join(' '); st.hidden = !st.textContent; }
}
const foot = () => { if (!over) return []; const N = notes(S.room, who).map(note), g = S.room.guess || {}; if (who === 'wheel') N.push(t('id_wheelNote')); if (g.size || g.door || S.room.items.filter(i => i.guess).length > 1) N.push(t('id_guess')); return N.map(s => h('p', { cls: 'hint' }, s)); };
function list(A, el) {
  const chips = h('div', { cls: 'id-who', role: 'group', 'aria-label': t('id_who') }, [null, ...WHO].map(k => { const b = btn(t('id_c_' + (k || 'all')), () => { if (who === k) return; who = k; const f = 'c' + (k || 'all'); scroll = 0; A.draw(); const n = $(`[data-w="${f}"]`); if (n) n.focus({ preventScroll: true }); }, 'soft' + (who === k ? ' on' : '')); b.dataset.w = 'c' + (k || 'all'); b.setAttribute('aria-pressed', String(who === k)); if (k) b.append(h('span', { cls: 'vh' }, ': ' + whoName(k))); return b; }));
  add(el, h('div', { cls: 'id-top' }, S.room.items.some(i => !flat(i)) ? [h('p', { cls: 'id-q' }, t('id_who')), chips] : null, !empty && S.room.items.some(i => !flat(i)) ? h('div', { cls: 'id-plans' }, btn(t('pl_open'), () => A.go('plans'), 'soft', 'plan')) : null, h('p', { id: 'id-now', cls: 'hint', hidden: true }), h('div', { id: 'id-list' }), h('p', { id: 'id-wait', cls: 'id-wait', role: 'status' }, h('i', { 'aria-hidden': 'true' }), t('id_working')), h('div', { id: 'id-end' }), failed ? h('div', { cls: 'row foot' }, btn(t('back'), () => A.back(), 'soft'), btn(t('tryAgain'), () => { failed = false; key = ''; A.draw(); }, 'main')) : null));
}

/* ---------- one idea ---------- */
function open(A, i) { scroll = $('#panel').scrollTop; lastCard = i.id; one = i; const n = (history.state && history.state.n) || 0; one.n0 = n + 1; try { history.pushState({ s: 'ideas', n: n + 1 }, ''); } catch { } at = 0; A.draw(); $('#panel').scrollTop = 0; $('#live').textContent = sentence(i); const s = $('#ba'); if (s) s.focus({ preventScroll: true }); if (i.group !== 'look' && !walks.has(i.id) && ['pass', 'turn', 'door'].includes(i.n.key)) check(i.room).then(c => { if (c && one === i) { walks.set(i.id, c.walk); if (at >= 0.995) show(A, 1); } }).catch(() => { }); play(A); }
function alone(A, el) {
  const i = one, [a, b] = ends(), g = { pass: 'pass', seats: 'seats', near: 'light' }[i.n.key], film = A.canFilm && i.free && i.moves.length && !i.gone.length ? btn(t('filmShort'), () => import('./extras.js').then(m => m.makeFilm(A, { room: i.room, moves: i.moves, gain: g ? { key: g, from: i.n.from, to: i.n.to } : null })).catch(A.lost), 'ic', 'film') : null, s = h('input', { type: 'range', id: 'ba', min: '0', max: '1000', value: String(Math.round(at * 1000)), 'aria-label': t('id_slide') }), tell = () => s.setAttribute('aria-valuetext', s.value > 960 ? b : s.value < 40 ? a : Math.round(s.value / 10) + '%'); tell(); s.addEventListener('input', () => { cancelAnimationFrame(raf); show(A, s.value / 1000); tell(); }); s.addEventListener('change', () => { const v = s.value > 960 ? 1 : s.value < 40 ? 0 : null; if (v !== null) { slider(v); show(A, v); } });
  A.head({ word: short(i), sub: [tag(i) ? h('b', null, tag(i)) : null, tag(i) && work(i) ? '. ' : '', work(i)].filter(Boolean), state: 'fits' });
  add(el, h('div', { cls: 'id-one' }, h('div', { cls: 'slide' }, h('span', null, a), s, h('span', null, b)), h('div', { cls: 'id-what' }, h('div', { cls: 'id-top2' }, plate(i), film), h('p', null, sentence(i))), h('div', { cls: 'row foot' }, btn(t('id_list'), () => A.back(), 'soft'), btn(t('id_keep'), () => keep(A), 'main'))));
}
function keep(A) {
  const i = one; if (!i) return; cancelAnimationFrame(raf); clearTimeout(late3); mark(); const r = copy(i.room), m = meta(); r.id = S.room.id; r.name = S.room.name; m.auto = [...new Set([...(m.auto || []), ...i.put, ...i.size, ...i.moves.map(q => q.id)])]; m.real = false; S.sel = null; A.use(r); A.changed(); buzz(14); facts.check = null; facts.fit = null; A.walkNow = true; stop(); L = []; key = ''; kept = true; scroll = 0; lastCard = null; A.back();
}

/* the back button of the phone goes from one idea to the list, and from there to the answer */
function where() { const n = history.state && history.state.n; if (one && one.n0 !== n) one = null; }
const look = p => { const g = p.g, [a, b] = [...p.P.values()], z = p.z; if (!g) return; g.hit = { k: 'floor' }; p.g = b ? { pinch: { d: Math.hypot(b.x - a.x, b.y - a.y), k: z.k, zx: z.x, zy: z.y, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }, hit: { k: 'none' }, live: true } : { ...g, zx: z.x, zy: z.y, live: true }; };
const quiet = () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true });
export default {
  mode: 'room', up: 'answer', in3d: true,
  draw(A, el) {
    app = A; where(); if (key !== roomKey()) { one = null; seek(A); } document.documentElement.classList.toggle('id-many', !one); if (one) document.documentElement.classList.remove('id-busy'); this.over(A); if (one) { alone(A, el); requestAnimationFrame(() => { if (one && S.screen === 'ideas') show(A, at); }); return; }
    cancelAnimationFrame(raf); A.plan.shownWalk = null; A.plan.walk(null); if (A.see3d) A.see3d(S.room); list(A, el); fill(L); const p = $('#panel'); requestAnimationFrame(() => { if (S.screen === 'ideas' && !one) { p.scrollTop = scroll; const c = lastCard && $(`[data-id="${CSS.escape(lastCard)}"]`); if (c) c.focus({ preventScroll: true }); lastCard = null; } });
    if (kept) { kept = false; setTimeout(() => { if (S.screen === 'ideas') say(t('id_kept'), [t('undo'), () => A.step(undo)], 6500); }, 60); }
  },
  over(A) { if (A.can3d && !$('#b-3d')) { const b = btn(t(A.see3d ? 'view2d' : 'view3dShort'), () => import('./extras.js').then(m => m.open3d(A)).catch(A.lost), 'soft', 'cube'); b.id = 'b-3d'; $('#b-back').after(b); } else if (A.can3d === undefined) { /* the app was opened right here */ A.can3d = false; import('./extras.js').then(m => m.find(A)).then(() => { if (S.screen === 'ideas') this.over(A); }).catch(() => { }); } },
  /* undo, redo: another room, so another list */
  again(A) { scroll = 0; if (one) { one = null; A.back(); } },
  leave(A) { cancelAnimationFrame(raf); clearTimeout(late3); stop(); if (!L.length || !over) key = ''; one = null; lastCard = null; document.documentElement.classList.remove('id-many', 'id-busy'); A.plan.shownWalk = null; A.plan.walk(null); A.plan.set({ room: S.room }); if (A.see3d) A.see3d(S.room); },
  facts: quiet,
  room3d: () => one ? between(S.room, one, at) : S.room,
  /* the plan is only looked at here: a finger on it moves the view, never a piece; in the list it leads back to the room */
  on: { grab(A) { look(A.plan); if (!one) A.back(); }, pick(A, id) { if (one || !id) return; S.sel = id; A.back(); }, open() { }, wall() { }, place() { }, gap() { }, live() { }, drop() { }, slide() { }, spot() { }, locked() { } }
};
