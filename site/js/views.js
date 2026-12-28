/* Which view of the room is seen: the plan, 3D, or on a wide screen both beside each other. Both show one room and one choice; the 3D stays alive behind the plan, so that changing over is instant.
     show(A, 'plan' | 'both' | '3d')   the person changes over; remembered on a wide screen
     begin(A)                          on a wide screen: the view that was used last, at first both
     now(), stage(), end()             what is seen; the 3D stage or null; give the 3D back
   A.see3d(room), A.end3d() and A.mark3d() are the three places where the app speaks to it. */
import { S, save, meta } from './store.js';
import { t, addWords, lang } from './words.js';
import { unit, feet } from './units.js';
import { $, h, btn, say, sheetOpen } from './dom.js';
import { css, phone } from './move-kit.js';
import { kept } from './start-kit.js';
import { details, turnIt } from './screens/answer.js';
import extra from './words-extra.js';

addWords(extra);
export const BIG = matchMedia('(min-width: 1000px) and (min-height: 480px) and (orientation: landscape)');
const ROOM = new Set(['answer', 'pick', 'size', 'door', 'window', 'ideas']), root = document.documentElement; let A = null, V = null, mode = 'plan', told = false, key = '', making = null, half = null, bar = null, line = null;
export const now = () => mode, stage = () => V && V.stage; const at3 = () => S.screen === 'answer' || !!(A.sc && A.sc.in3d), room3 = () => A.sc && A.sc.room3d ? A.sc.room3d() : S.room; /* the ideas show a room that is not kept yet */ const seen3 = () => !!V && V.el.isConnected; // while only the plan is seen the 3D lies beside the page, ready

async function make() {
  const [m, k] = await Promise.all([import('./three/index.js'), import('./three/hands.js')]); if (V || !at3()) return; const el = h('div', { id: 'three' }); $('#stage').insertBefore(el, $('#over'));
  try { const view = m.view(el, room3(), { calm: A.calm, dark: A.dark, words: t }), stage = view.stage; stage.cv.setAttribute('aria-label', t('mv_label')); V = { el, view, stage, room: S.room }; stage.o.space = () => A.space; stage.o.tape = cm => unit() === 'ft' ? feet(cm) : ''; stage.hot = S.sel || null;
    V.hands = new k.Hands(stage, { plan: A.plan, words: t, at: () => S.screen, room: () => S.room, sel: () => S.sel, open: () => S.screen === 'answer' ? A.openId : null, moved: () => { if (!told) sync(S.room); told = false; }, turn: () => turnIt(A), details: () => details(A), wallSize: i => import('./screens/shape.js').then(m => m.oneWall(A, i)).catch(A.lost), key: (e, arrow) => { if (!A.sc.key || !arrow && (e.ctrlKey || e.metaKey)) return false; A.sc.key(A, { key: arrow || (e.code === 'KeyR' ? 'r' : e.key), code: e.code, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, preventDefault: () => e.preventDefault() }); return !!arrow || e.key === 'Delete' || e.key === 'Backspace' || e.code === 'KeyR'; } });
  } catch (e) { el.remove(); V = null; throw e; } A.see3d = sync; A.mark3d = mark; A.end3d = left; asIs();
}
/* a room that was photographed shows itself as it is, when its picture was kept on this phone */
async function asIs() { const id = S.room.id; if (!V || V.own === id) return; V.own = id; const R = meta(id).pic ? await import('./real-room.js').then(m => m.load(id)).catch(() => null) : null; if (V && V.own === id) V.view.real(R); }
/* the room changed. While something is in the hand, here or on the plan, only what moved is drawn again */
function sync(r) { told = true; if (!V) return; V.room = r; if (!seen3()) { V.late = true; return; } V.stage.update(r, !!V.hands.g || !!(A.plan.g && A.plan.g.live)); asIs(); mark(); }
/* the same thing is marked in both, also after undo */
function mark() { if (!seen3()) return; if (V.room !== S.room && !(A.sc && A.sc.room3d)) { sync(S.room); return; } if (V.hands.g || V.hands.c) return; if (S.sel || A.openId) V.hands.wall = -1; const k = [S.sel, A.openId, [...(A.plan.o.hot || [])], (S.room.items.find(i => i.id === S.sel) || {}).lock].join(); if (k !== key) { key = k; V.stage.choose(S.sel); } }
/* another screen came: beside the plan it stays, as long as the plan shows this room */
function left() { if (mode === 'both' && BIG.matches && ROOM.has(S.screen)) return; end(); }
export function end() { if (V) { V.hands.stop(); try { V.view.stop(); } catch { } V.el.remove(); V = null; } if (A) A.see3d = A.mark3d = A.end3d = null; mode = 'plan'; key = ''; dress(); }

/* put on the page what belongs to this view */
function dress() {
  const big = BIG.matches && S.screen !== 'look', on = !!A && ROOM.has(S.screen); root.classList.toggle('is3d', mode === '3d'); root.classList.toggle('mvboth', big && mode === 'both'); root.classList.toggle('mvdesk', big && on && !!A.can3d); if (V && mode === 'plan') V.el.remove(); else if (V && !V.el.isConnected) $('#stage').insertBefore(V.el, $('#over'));
  const plan = $('#plan'), stage = $('#stage'); if (big && !half) { half = h('div', { id: 'half' }); stage.insertBefore(half, plan); half.append(plan); new ResizeObserver(() => A.plan.fit()).observe(half); } if (big && on && !bar) rail(stage); if (bar) for (const b of bar.querySelectorAll('[data-v]')) { const y = b.dataset.v === mode; b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); }
  const b = $('#b-3d'); if (b) b.lastElementChild.textContent = t(mode === '3d' ? 'view2d' : 'view3dShort'); if (bar && said !== lang()) { said = lang(); relabel(); } if (A && A.plan) { A.plan.fit(); A.fitHead(); }
}
function rail(stage) {
  bar = h('div', { id: 'views', role: 'group', 'aria-label': t('mv_views') }, ['plan', 'both', '3d'].map(v => { const b = btn(t('mv_' + v), () => show(A, v), 'soft'); b.dataset.v = v; return b; })); const q = btn(t('mv_keys'), () => import('./desk.js').then(m => m.keys()), 'ic mv-q'); q.replaceChildren('?'); const f = btn(t(phone() ? 'mo_onPc' : 'mo_onPhone'), () => import('./onward.js').then(m => m.onward(A)).catch(A.lost), 'ic mv-q mv-f', phone() ? 'send' : 'phone'); bar.append(f, q);
  line = h('div', { id: 'divide', role: 'separator', tabindex: '0', 'aria-orientation': 'vertical', 'aria-label': t('mv_divide'), 'aria-valuemin': '28', 'aria-valuemax': '72' }); stage.insertBefore(line, $('#over')); stage.insertBefore(bar, $('#over')); let g = false; split(kept().split || 50);
  line.addEventListener('pointerdown', e => { if (e.button) return; g = true; try { line.setPointerCapture(e.pointerId); } catch { } e.preventDefault(); line.focus({ preventScroll: true }); }); line.addEventListener('pointermove', e => { if (!g) return; const r = stage.getBoundingClientRect(); split((e.clientX - r.left) / r.width * 100); }); const up = () => { if (g) { g = false; save(); } }; line.addEventListener('pointerup', up); line.addEventListener('pointercancel', up);
  line.addEventListener('keydown', e => { const d = { ArrowLeft: -3, ArrowRight: 3 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); split((kept().split || 50) + d); save(); }); line.addEventListener('dblclick', () => { split(50); save(); });
}
function split(v) { v = Math.max(28, Math.min(72, Math.round(v))); kept().split = v; $('#stage').style.setProperty('--split', v + '%'); line.setAttribute('aria-valuenow', v); }
/* the words of the bar in the other language */
let said = '';
function relabel() { bar.setAttribute('aria-label', t('mv_views')); for (const b of bar.querySelectorAll('[data-v]')) b.lastElementChild.textContent = t('mv_' + b.dataset.v); for (const [s, w] of [['.mv-q:last-child', 'mv_keys'], ['.mv-f', phone() ? 'mo_onPc' : 'mo_onPhone']]) { const b = bar.querySelector(s); b.title = t(w); b.setAttribute('aria-label', t(w)); } line.setAttribute('aria-label', t('mv_divide')); if (V) V.stage.cv.setAttribute('aria-label', t('mv_label')); }

export async function show(app, v, quiet) {
  A = app; css(); if (v === 'both' && !BIG.matches) v = '3d'; if (!quiet && BIG.matches) { kept().view = v; save(); } if (v !== 'plan' && !V) { if (!at3()) A.go('answer'); try { await (making || (making = make())); } finally { making = null; } if (!V) return; }
  mode = v; dress(); if (seen3()) { if (V.late || V.room !== S.room) { V.late = false; V.room = room3(); V.stage.calm = true; V.stage.update(V.room); V.stage.calm = A.calm; } key = ''; mark(); V.stage.touch(); if (!kept().hint3 && !quiet && S.room.items.length && !sheetOpen()) { kept().hint3 = 1; save(); say(t('mv_hint'), null, 2600); } }
}
/* a wide screen shows what the person used last. Called each time the answer is drawn */
let seen = false;
export function begin(app) { A = app; css(); if (!seen) { seen = true; const f = () => { if (S.screen !== 'answer') { if (!BIG.matches && mode === 'both') end(); else dress(); return; } if (BIG.matches) begin(A); else if (mode === 'both') show(A, 'plan', true); else dress(); }; BIG.addEventListener('change', f); } if (!BIG.matches || !A.can3d) { dress(); return; } const v = ['plan', 'both', '3d'].includes(kept().view) ? kept().view : 'both'; if (v === mode && (v === 'plan' || V)) { dress(); return; } if (!making) show(A, v, true).catch(A.lost); }
