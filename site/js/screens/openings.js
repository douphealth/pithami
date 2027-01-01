/* Screen 2: tap where the door is, then the window. Also the small panel for changing one of them later. */
import { S, mark, unmark } from '../store.js';
import { t, thing } from '../words.js';
import { walls } from '../geom.js';
import { addOpening, flipDoor } from '../fit.js';
import { OPEN } from '../catalog.js';
import { note, stamp } from '../sure.js';
import { h, add, btn, tapeBox } from '../dom.js';
import { buzz } from '../plan.js';

const isDoor = o => o.kind === 'door' || o.kind === 'opening', fixedUp = () => S.room.items.length > 0;
let kind = 'window';
function put(A, k, x, y) { mark(); const r = addOpening(S.room, k, x, y); if (r.openings.length === S.room.openings.length && r.openings.every((o, i) => o.id === S.room.openings[i].id)) { unmark(); return false; } const o = r.openings[r.openings.length - 1]; A.plan.fresh = o.id; A.plan.t.open = performance.now(); A.use(r); buzz(12); A.changed(); return true; }
function turnDoor(A, id) { mark(); A.use(flipDoor(S.room, id)); A.plan.fresh = id; A.plan.t.open = performance.now(); buzz(8); A.changed(); }
/* a tap on something that is already there: a door opens the other way, a window can be taken out */
function touch(A, id) { const o = S.room.openings.find(q => q.id === id); if (!o) return; const g = S.room.guess, k = isDoor(o) ? 'door' : 'window'; if (g[k]) { mark(); A.use({ ...S.room, guess: { ...g, [k]: false } }); if (o.kind === 'door' && S.screen === 'door') { A.changed(); A.go('window'); return; } } if (o.kind === 'door' || o.kind === 'balcony') { turnDoor(A, id); return; } A.openId = id; A.draw(); }

export const door = {
  mode: 'door',
  draw(A, el) { const real = !S.room.guess.door && S.room.openings.some(isDoor); A.head({ word: t('h_door'), sub: t('s_door') }); add(el, h('div', { cls: 'foot' }, btn(t(fixedUp() ? 'done' : 'next'), () => { A.go(fixedUp() ? 'answer' : 'window'); }, 'main'))); if (real) A.head({ word: t('h_door'), sub: t('s_window') }); },
  on: { spot(A, x, y) { if (put(A, 'door', x, y)) A.go(fixedUp() ? 'answer' : 'window'); }, open: touch, wall() { } }
};
export const windows = {
  get mode() { return kind; },
  draw(A, el) {
    if (A.openId && S.room.openings.some(o => o.id === A.openId)) { panel(A, el, A.openId); return; } const has = !S.room.guess.window && S.room.openings.some(o => !isDoor(o)); const door = S.room.openings.some(o => o.id === A.plan.fresh && o.kind === 'door'); /* "tap the door again" only right after it was placed */ A.head({ word: t(has ? 'h_window2' : 'h_window'), sub: t(has ? 's_window2' : door ? 's_window' : 's_door') }); const pick = k => btn(t(k === 'window' ? 'aWindow' : 'aBalcony'), () => { kind = k; A.draw(); }, 'soft' + (kind === k ? ' on' : '')), a = pick('window'), b = pick('balcony'); a.setAttribute('aria-pressed', kind === 'window'); b.setAttribute('aria-pressed', kind === 'balcony');
    const on = () => { if (S.room.guess.window) { mark(); A.use({ ...S.room, guess: { ...S.room.guess, window: false } }); unmark(); } A.go(fixedUp() ? 'answer' : 'pick'); };
    add(el, h('div', { cls: 'row' }, a, b), h('div', { cls: 'foot' }, btn(has ? t(fixedUp() ? 'done' : 'next') : t('noWindow'), on, 'main')));
  },
  leave() { kind = 'window'; },
  on: { spot(A, x, y) { if (put(A, kind === 'balcony' ? 'balcony' : 'window', x, y)) { kind = 'window'; A.draw(); } }, open: touch, wall() { } }
};

/* change one door or window: width, way it opens, kind, out */
export function panel(A, el, id) {
  const get = () => S.room.openings.find(o => o.id === id), o = get(); if (!o) return; const w = walls(S.room.poly)[o.wall], edit = f => { const r = { ...S.room, openings: S.room.openings.map(q => q.id === id ? f({ ...q }) : q), guess: { ...S.room.guess, [isDoor(o) ? 'door' : 'window']: false } }; A.use(r); }, leave = () => { A.openId = null; A.draw(); };
  A.head({ word: thing(o.kind), sub: S.room.guess[isDoor(o) ? 'door' : 'window'] ? t('doorGuess') : '' }); let b0 = null; const free = () => { const q = get(), L = S.room.openings.filter(p => p.wall === q.wall && p.id !== id), a = Math.max(0, ...L.filter(p => p.at < q.at).map(p => p.at + p.w)), b = Math.min(w.len, ...L.filter(p => p.at > q.at).map(p => p.at)); return [a, b]; };
  const box = (key, label, value, min, max, f) => tapeBox({ id: 'o-' + key, label, value, min, max, steps: true, start() { if (!b0) { mark(); b0 = 1; } }, end() { b0 = null; unmark(); A.changed(); A.think && A.think(); }, on(v) { edit(q => f(q, v)); A.changed(true); } });
  const [a, b] = free(), W = box('w', t('width'), o.w, 40, Math.max(41, Math.min(600, b - a)), (q, v) => { q.confirmed = false; const mid = q.at + q.w / 2, wall = q.at - a < 1 ? 'a' : b - q.at - q.w < 1 ? 'b' : ''; q.w = v; q.at = wall === 'a' ? a : wall === 'b' ? b - v : Math.max(a, Math.min(b - v, mid - v / 2)); queueMicrotask(lim); return note(q, 'w'); }), far = o.at > w.len - o.at - o.w, P = box('at', t('fromCorner'), far ? w.len - o.at - o.w : o.at, 0, Math.max(1, w.len - o.w), (q, v) => { q.at = Math.max(a, Math.min(b - q.w, far ? w.len - q.w - v : v)); return q; }), // measured from the nearer corner
    lim = () => { const q = get(), lo = Math.ceil((far ? w.len - b : a) - 0.05), hi = Math.floor((far ? w.len - a : b) - q.w + 0.05); P.limits(lo, Math.max(lo, hi)); P.set(far ? w.len - q.at - q.w : q.at); }; lim(); // the free stretch between its neighbours: the box never says more than what is kept
  const swapTo = { window: 'balcony', balcony: 'window', door: 'opening', opening: 'door' }[o.kind], name = { window: 'aWindow', balcony: 'aBalcony', door: 'aDoor', opening: 'anOpening' }[swapTo];
  const hUnknown = !!(o.sure && o.sure.h && o.sure.h.gone);
  const hHint = hUnknown ? h('p', { cls: 'hint', id: 'o-h-unknown' }, t('doorHeightUnknown')) : null;
  add(el, h('div', { cls: 'who' }, o.kind === 'door' || o.kind === 'balcony' ? btn(t('flip'), () => { turnDoor(A, id); A.think && A.think(); }, 'soft', 'turn') : null, h('span', { cls: 'grow' }), btn(t('takeOut'), () => { mark(); A.use({ ...S.room, openings: S.room.openings.filter(q => q.id !== id), guess: { ...S.room.guess, [isDoor(o) ? 'door' : 'window']: false } }); A.changed(); leave(); A.think && A.think(); }, 'ic', 'bin')), h('div', { cls: 'pair' }, W.el,
    box('h', t('height'), o.h, 20, 600, (q,v) => { q.h = v; q.confirmed = false; if (hHint) hHint.hidden = true; return note(q, 'h'); }).el, P.el), hHint, h('label',{cls:'accuracy'},h('input',{type:'checkbox',checked:!!o.confirmed,on:{change(e){mark();edit(q=>({...q,confirmed:e.target.checked,sure:e.target.checked?{w:stamp(q.w,'tape',{ok:true}),h:stamp(q.h,'tape',{ok:true})}:(q.sure?.h?.gone?q.sure:undefined)}));if(e.target.checked&&hHint)hHint.hidden=true;A.changed();A.think&&A.think();}}}), ' ', t('measured')), h('div', { cls: 'row foot' }, btn(t(name), () => { mark(); edit(q => { const D = OPEN[swapTo]; q.kind = swapTo; if (swapTo === 'window' || swapTo === 'balcony') q.h = Math.min(D.h, S.room.h - D.sill); q.sill = D.sill; if (swapTo === 'balcony') q.w = Math.min(Math.max(q.w,90), b - a); q.at = Math.max(a, Math.min(b - q.w, q.at)); q.swing = swapTo === 'door' || swapTo === 'balcony' ? 'in' : 'out'; return q; }); A.changed(); A.draw(); A.think && A.think(); }, 'soft'), btn(t('done'), leave, 'main')));
}
