/* The screen "Δες καλύτερη διαρρύθμιση": the person's own room and things, two or three arrangements by plans.js, one at a time. The things glide from where they stand to where they would stand;
   the slider goes back and forth. "Κράτα την" keeps it (undo brings the old one back), "Επόμενη ιδέα" shows the next. Comes right after a photo or a round (got.js), and from the list of ideas. */
import { S, mark, meta, undo } from '../store.js';
import { t } from '../words.js';
import { name, number, why, costs, way, stay, moved } from '../words-plans.js';
import { flat } from '../catalog.js';
import { $, h, add, btn, say } from '../dom.js';
import { buzz } from '../plan.js';
import { between } from './better.js';
import { facts } from './answer.js';

export const ready = new Promise(r => { if ($('#plcss')) { r(); return; } const l = h('link', { rel: 'stylesheet', href: 'plans.css', id: 'plcss' }); l.onload = l.onerror = () => r(); document.head.append(l); });
const copy = v => JSON.parse(JSON.stringify(v)), roomKey = () => JSON.stringify([S.room.id, S.room.poly, S.room.openings, S.room.items]), real = () => meta().real === true || !(meta().auto || []).length;
/* what the pictures left open: walls that nobody saw, things whose place is not sure. Kept by got.js, true as long as the walls are the same */
const open = () => { const q = meta().seen; return q && q.n === S.room.poly.length ? { unseen: q.walls || [], doubt: q.doubt || {} } : {}; };
let L = null, now = 0, at = 1, key = '', over = true, failed = false, few = false, raf = 0, late = 0, serial = 0, W = null, page = typeof Worker === 'undefined', app = null, shown = '';

/* ---------- the search, in its own worker ---------- */
function stop() { serial++; over = true; if (W) { W.terminate(); W = null; } }
async function here(q, n) { try { const m = await import('../plans-worker.js'); await m.seek(q, out => got(n, out), () => n === serial); } catch (e) { lost(n, e); } }
const KEPT = new Map(); // room → its ideas: the same room gives the same ones, at once
function seek() {
  stop(); const n = serial, q = { id: n, room: copy(S.room), o: open() }; key = roomKey(); L = null; now = 0; over = false; failed = false; few = false; shown = ''; const had = KEPT.get(key + JSON.stringify(q.o)); if (had) { Promise.resolve().then(() => got(n, had)); return; } if (page) { here(q, n); return; }
  try { W = new Worker(new URL('../plans-worker.js', import.meta.url), { type: 'module' }); } catch { page = true; here(q, n); return; } let up = false; const refuse = () => { if (n !== serial || page) return; if (W) { W.terminate(); W = null; } page = true; here(q, n); }, wait = setTimeout(() => { if (!up) refuse(); }, 6000);
  W.onmessage = e => { up = true; clearTimeout(wait); const m = e.data; if (m.id !== n) return; if (m.error) lost(n, m.error); else got(n, m.out); }; W.onerror = e => { if (e.preventDefault) e.preventDefault(); clearTimeout(wait); if (up) lost(n, e.message); else refuse(); }; W.postMessage(q);
}
/* the idea that is being looked at stays where it is; what comes later stands behind it */
function got(n, out) {
  if (n !== serial) return; const I = out.ideas, had = L && L[now]; if (out.end) { over = true; KEPT.set(key + JSON.stringify(open()), out); if (KEPT.size > 8) KEPT.delete(KEPT.keys().next().value); few = !!out.few; if (W) { W.terminate(); W = null; } } if (!I.length && !out.end) return; const same = i => JSON.stringify(i.moves.filter(m => !m.wait)), seen = had && at > 0 && shown === had.id + same(had);
  if (!had) L = I; else { const k = I.findIndex(i => same(i) === same(had)); L = k >= 0 ? [had, ...I.filter((i, j) => j !== k && i.name !== had.name)] : seen && I.length ? [had, ...I.filter(i => i.name !== had.name).slice(0, 2)] : I.length ? I : [had]; } if (S.screen !== 'plans') return; app.draw(); if (L.length && L[now] !== had) play();
}
function lost(n, e) { if (n !== serial) return; console.warn('plans', e); over = true; failed = true; if (W) { W.terminate(); W = null; } if (S.screen === 'plans') app.draw(); }

/* ---------- before and after ---------- */
const slider = k => { const s = $('#ba'); if (s) { s.value = Math.round(k * 1000); tell(s); } }, ends = () => real() ? [t('before'), t('after')] : [t('onPlan'), t('proposal')], tell = s => s.setAttribute('aria-valuetext', s.value > 960 ? ends()[1] : s.value < 40 ? ends()[0] : Math.round(s.value / 10) + '%');
function show(k) {
  const A = app, i = L && L[now]; if (!i) return; at = k; const r = k <= 0 ? S.room : k >= 1 ? i.room : between(S.room, i, k); A.plan.o.calm = true; A.plan.set({ room: r, mode: 'room', sel: null, glow: null, places: [], hot: new Set(), pass: null, quiet: true }); A.plan.o.calm = A.calm; const b = $('#pl-ba'); if (b) for (const [n, q] of [...b.children].entries()) q.setAttribute('aria-pressed', String(n === (k > 0.5 ? 1 : 0)));
  if (A.see3d) { const n = performance.now(); clearTimeout(late); if (k <= 0 || k >= 1 || n - (show.t || 0) > 110) { show.t = n; A.see3d(r); } else late = setTimeout(() => { if (S.screen === 'plans' && A.see3d && L && L[now]) A.see3d(between(S.room, L[now], at)); }, 120); }
}
/* the things glide to their new places, in the order in which they are carried */
function glide(to) { cancelAnimationFrame(raf); const i = L && L[now]; if (!i) return; if (app.calm) { show(to); slider(to); return; } const from = at, t0 = performance.now(), D = Math.min(3600, 500 + 380 * i.moves.length) * Math.abs(to - from), f = n => { if (S.screen !== 'plans' || L[now] !== i) return; const q = D ? Math.max(0, Math.min(1, (n - t0) / D)) : 1, k = from + (to - from) * q; show(k); slider(k); if (q < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
function play() { const i = L[now]; shown = i.id + JSON.stringify(i.moves.filter(m => !m.wait)); if (app.calm) { show(1); slider(1); return; } show(0); slider(0); clearTimeout(play.t); play.t = setTimeout(() => { if (S.screen === 'plans' && L && L[now] === i && at === 0) glide(1); }, 500); }

function keep(A) {
  const i = L && L[now]; if (!i) return; cancelAnimationFrame(raf); clearTimeout(late); clearTimeout(play.t); stop(); mark(); const r = copy(i.room), m = meta(); r.id = S.room.id; r.name = S.room.name; m.auto = [...new Set([...(m.auto || []), ...i.moves.map(q => q.id)])]; m.real = false; S.sel = null; A.use(r); A.changed(); buzz(14); facts.check = facts.fit = null; A.walkNow = true; L = null; key = ''; A.go('answer', 'same'); say(t('pl_kept'), [t('pl_undo'), () => A.step(undo)], 8000);
}
const foot = (...k) => h('div', { cls: 'row foot' }, k);
export default {
  mode: 'room', up: 'answer', in3d: true,
  draw(A, el) {
    app = A; if (key !== roomKey()) seek(); this.over(A); const i = L && L[now];
    if (failed && !i) { A.head({ word: t('pl_failed'), sub: t('pl_failedS') }); add(el, foot(btn(t('back'), () => A.back(), 'soft'), btn(t('tryAgain'), () => { key = ''; A.draw(); }, 'main'))); return; }
    if (!i && !over) { A.head({ word: t('pl_open'), sub: t('pl_look') }); add(el, h('p', { cls: 'pl-wait', role: 'status' }, h('i', { 'aria-hidden': 'true' }), t('pl_look'))); return; }
    if (!i) { A.head(few ? { word: t('pl_few'), sub: t('pl_fewS') } : { word: t('pl_none'), sub: t(S.room.items.some(q => q.lock && !flat(q)) ? 'pl_noneLock' : 'pl_noneS'), state: 'fits' }); add(el, foot(btn(t('pl_more'), () => A.go('ideas'), 'soft'), few ? btn(t('pl_add'), () => A.go('pick'), 'main') : btn(t('pl_done'), () => A.go('answer', 'same'), 'main'))); return; }
    const [v, u, w] = number(i, real()), [a, b] = ends(), o = open(), kind = id => (S.room.items.find(q => q.id === id) || {}).kind || 'other', s = h('input', { type: 'range', id: 'ba', min: '0', max: '1000', value: String(Math.round(at * 1000)), 'aria-label': t('slider') }), end = (k, l) => { const q = h('button', { type: 'button', on: { click: () => glide(k) } }, l); q.setAttribute('aria-pressed', String((at > 0.5 ? 1 : 0) === k)); return q; }; tell(s);
    s.addEventListener('input', () => { cancelAnimationFrame(raf); clearTimeout(play.t); show(s.value / 1000); tell(s); }); s.addEventListener('change', () => { const k = s.value > 960 ? 1 : s.value < 40 ? 0 : null; if (k !== null) { slider(k); show(k); } });
    A.head({ word: name(i), sub: (L.length > 1 ? t('pl_of', { i: now + 1, n: L.length }) + ', ' : '') + moved(i), state: 'fits' }); const next = L.length > 1 ? btn(t('pl_next'), () => { now = (now + 1) % L.length; A.draw(); play(); $('#panel').scrollTop = 0; $('#live').textContent = name(L[now]); }, 'soft') : btn(t('pl_more'), () => A.go('ideas'), 'soft'), yes = btn(t('pl_keep'), () => keep(A), 'main'); next.id = 'pl-next'; yes.id = 'pl-keep';
    add(el, h('div', { cls: 'pl-ba' }, h('div', { cls: 'pl-seg', id: 'pl-ba', role: 'group', 'aria-label': t('slider') }, end(0, a), end(1, b)), s), h('div', { cls: 'pl-num' }, h('span', { cls: 'plate' }, (i.about ? t('pl_about') + ' ' : '') + v), h('span', null, u, w ? h('small', null, w) : null)), h('ul', { cls: 'pl-why' }, why(i).map(q => h('li', null, q))), i.costs.length ? h('p', { cls: 'pl-but' }, t('pl_lose', { l: costs(i) })) : null,
      h('p', { cls: 'pl-order' }, way(i, kind), ' ', stay(i)), i.notes.map(n => h('p', { cls: 'hint' }, t('pl_' + n))), (o.unseen || []).length ? h('p', { cls: 'hint' }, t(o.unseen.length < S.room.poly.length ? 'pl_part' : 'pl_partAll')) : null, i.about ? h('p', { cls: 'hint' }, t('pl_doubt')) : null, foot(next, yes)); requestAnimationFrame(() => { if (S.screen === 'plans' && L && L[now] === i) show(at); });
  },
  over(A) { if (A.can3d && !$('#b-3d')) { const b = btn(t(A.see3d ? 'view2d' : 'view3dShort'), () => import('./extras.js').then(m => m.open3d(A)).catch(A.lost), 'soft', 'cube'); b.id = 'b-3d'; $('#b-back').after(b); } else if (A.can3d === undefined) { A.can3d = false; import('./extras.js').then(m => m.find(A)).then(() => { if (S.screen === 'plans') this.over(A); }).catch(() => { }); } },
  again() { L = null; key = ''; now = 0; }, leave(A) { cancelAnimationFrame(raf); clearTimeout(late); clearTimeout(play.t); if (!over) { stop(); key = ''; L = null; } A.plan.set({ room: S.room }); if (A.see3d) A.see3d(S.room); },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }), room3d: () => L && L[now] ? between(S.room, L[now], at) : S.room,
  /* the plan is only looked at: a finger on it moves nothing */
  on: { grab() { const p = app.plan; if (p.g) p.g.hit = { k: 'floor' }; }, pick() { }, open() { }, wall() { }, place() { }, gap() { }, live() { }, drop() { }, slide() { }, spot() { }, locked() { } }
};
export const peek = () => ({ L, now, at, over, page }); // for the tests
