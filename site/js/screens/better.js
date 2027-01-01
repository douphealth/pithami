/* Screen 5: up to three better layouts with the person's own pieces, before and after under one finger.
   "Before" is only shown as theirs if they said that the pieces really stand there. */
import { S, mark, meta } from '../store.js';
import { t } from '../words.js';
import { unit, inches } from '../units.js';
import { turn } from '../geom.js';
import { layouts, check } from '../engine.js';
import { h, add, btn } from '../dom.js';
import { buzz } from '../plan.js';
import { facts } from './answer.js';

let L = null, failed = false, now = 0, at = 1, run = 0, key = '', walks = [], raf = 0;
const roomKey = () => JSON.stringify([S.room.poly, S.room.openings, S.room.items]), real = () => meta().real === true || !(meta().auto || []).length;
/* the room somewhere between before (0) and after (1); pieces go one after the other, in the order in which they can be moved */
export function between(room, plan, k) {
  const n = plan.moves.length || 1, items = room.items.map(i => ({ ...i })); plan.moves.forEach((m, j) => { const it = items.find(i => i.id === m.id), q = Math.max(0, Math.min(1, k * n - j)), e = q * q * (3 - 2 * q), a = m.from, b = m.to; if (!it) return; it.x = a.x + (b.x - a.x) * e; it.y = a.y + (b.y - a.y) * e; it.r = turn(a.r + (((b.r - a.r) % 360 + 540) % 360 - 180) * e); }); return { ...room, items };
}
const plate = (s, n) => { const k = unit() === 'ft' ? inches(n, Math.floor) : n + ' ' + t('cm'), i = s.indexOf(k); return i < 0 ? s : [s.slice(0, i), h('span', { cls: 'plate' }, k), s.slice(i + k.length)]; };
const words = (g, less) => { if (!g) return t('nothing'); const w = ({ pass: 'k_pass', warnings: 'k_warnings', light: 'k_light', seats: 'k_seats', free: 'k_free' })[g.key] || 'k_pass', k = less ? { k_pass: 'k_passLess', k_light: 'k_lightLess', k_seats: 'k_seatsLess', k_free: 'k_freeLess' }[w] || w : w, r = v => typeof v === 'number' ? Math.floor(v + 0.05) : v; return plate(t(!real() && g.key === 'pass' && !less ? 'k_passAlone' : k, { from: r(g.from), to: r(g.to) }), r(g.to)); };
function show(A, k, glide) { at = k; const p = L[now]; A.plan.o.calm = !glide || A.calm; A.plan.set({ room: between(S.room, p, k), sel: null, glow: null, places: [], hot: new Set(), pass: null, quiet: k < 0.995 }); A.plan.o.calm = A.calm; const w = walks[now]; if (k >= 0.995 && w && A.plan.shownWalk !== w) { A.plan.shownWalk = w; A.plan.walk(w.walk); } else if (k < 0.995) A.plan.shownWalk = null; }
function play(A) { cancelAnimationFrame(raf); if (A.calm) { show(A, 1); slider(1); return; } const t0 = performance.now() + 350, D = 700 + 650 * L[now].moves.length, f = n => { if (S.screen !== 'better' || !L) return; const k = Math.max(0, Math.min(1, (n - t0) / D)); show(A, k); slider(k); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
const slider = k => { const s = document.getElementById('ba'); if (s) s.value = Math.round(k * 1000); };
async function seek(A) { const n = ++run; L = null; failed = false; key = roomKey(); let r = null; try { r = await layouts(JSON.parse(JSON.stringify(S.room))); } catch (e) { console.info('layouts', e); } if (n !== run || S.screen !== 'better') return; if (!r) { failed = true; A.draw(); return; } L = r; now = 0; walks = L.map(() => null); A.draw(); if (L.length) { play(A); L.forEach((p, i) => check(p.room).then(c => { if (c && L && L[i] === p) { walks[i] = c; if (at >= 0.995 && i === now) show(A, 1); } })); } }

export default {
  mode: 'room',
  draw(A, el) {
    if (!real() && meta().real === undefined) { A.head({ word: t('q_real'), sub: t('q_why') }); add(el, h('div', { cls: 'row foot' }, btn(t('q_yes'), () => { meta().real = true; A.draw(); }, 'main'), btn(t('q_no'), () => { meta().real = false; A.draw(); }, 'soft')), h('p', { cls: 'hint' }, t('q_move'))); return; }
    if (failed && key === roomKey()) { A.head({ word: t('b_failed'), sub: t('b_failedMore') }); add(el, h('div', { cls: 'row foot' }, btn(t('back'), () => A.back(), 'soft'), btn(t('tryAgain'), () => { failed = false; key = ''; A.draw(); }, 'main'))); return; } // an error is never shown as "yours is the best"
    if (key !== roomKey() || !L) { A.head({ word: t('b_looking') }); add(el, h('div', { cls: 'foot' }, btn(t('back'), () => A.back(), 'soft'))); seek(A); return; }
    if (!L.length) { A.head({ word: t('b_none'), sub: t('b_noneMore'), state: facts.check && facts.check.warnings.length ? 'tight' : 'fits' }); add(el, h('div', { cls: 'foot' }, btn(t('done'), () => A.back(), 'main'))); return; }
    const p = L[now], n = p.moves.length; A.head({ word: t('goal_' + p.goal), sub: t(n === 1 ? 'moves1' : 'movesN', { n }), state: 'fits' }); const s = h('input', { type: 'range', id: 'ba', min: '0', max: '1000', value: String(Math.round(at * 1000)), 'aria-label': t('slider') }); s.addEventListener('input', () => { cancelAnimationFrame(raf); show(A, s.value / 1000); }); s.addEventListener('change', () => { if (s.value > 960) { slider(1); show(A, 1); } else if (s.value < 40) { slider(0); show(A, 0); } });
    if (L.length > 1) add(el, h('div', { cls: 'goals', role: 'group' }, L.map((q, i) => { const b = btn(t('goalShort_' + q.goal), () => { if (now === i) { play(A); return; } now = i; A.draw(); play(A); }, 'soft' + (i === now ? ' on' : '')); b.setAttribute('aria-pressed', i === now); return b; })));
    add(el, h('div', { cls: 'slide' }, h('span', null, t(real() ? 'before' : 'onPlan')), s, h('span', null, t(real() ? 'after' : 'proposal'))), h('div', { cls: 'facts' }, h('p', null, h('b', null, t('gain')), h('span', null, words(p.gain))), h('p', null, h('b', null, t('lose')), h('span', null, words(p.loss, true)))),
      h('div', { cls: 'row foot' }, A.canFilm && n ? btn(t('filmShort'), () => import('./extras.js').then(m => m.makeFilm(A, p)).catch(A.lost), 'soft', 'film') : btn(t('keepMine'), () => A.back(), 'soft'), btn(t('keepIt'), () => { cancelAnimationFrame(raf); mark(); const r = JSON.parse(JSON.stringify(p.room)); r.id = S.room.id; r.name = S.room.name; const m = meta(); m.real = undefined; delete m.real; m.auto = r.items.map(i => i.id); m.real = false; S.sel = null; L = null; A.use(r); A.changed(); buzz(14); facts.check = null; facts.fit = null; A.walkNow = true; A.go('answer'); }, 'main')));
  },
  leave(A) { cancelAnimationFrame(raf); run++; A.plan.shownWalk = null; A.plan.walk(null); A.plan.set({ room: S.room }); if (!L) key = ''; failed = false; },
  again() { L = null; failed = false; key = ''; }, facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  on: { grab(A) { A.back(); }, pick() { }, open() { }, wall() { }, place() { }, gap() { }, live() { }, drop() { }, locked() { } }
};
