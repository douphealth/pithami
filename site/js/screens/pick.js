/* Screen 3: what should fit? Eight pictures, one tap. The first piece leads straight to the answer; with more pieces the list stays where it is. */
import { S, mark, meta } from '../store.js';
import { t, thing } from '../words.js';
import { KINDS, PICK, GROUPS, make } from '../catalog.js';
import { bounds } from '../geom.js';
import { fit, warm } from '../engine.js';
import { h, add as put, btn, sheet, shut, $ } from '../dom.js';
import { pictogram } from '../draw.js';
import { buzz } from '../plan.js';
import { verdict, think, facts } from './answer.js';

let last = null, busy = false;
export function tile(A, kind, click, count, w = 62, hh = 44, name) {
  const cv = h('canvas', { 'aria-hidden': 'true' }), it = make(kind); cv.style.width = w + 'px'; cv.style.height = hh + 'px'; if (kind === 'dining') it.seats = 4; const b = h('button', { type: 'button', cls: 'tile', 'data-kind': kind, on: { click: () => click(b) } }, cv, h('span', null, name || thing(kind)), count ? h('b', { cls: 'n' }, String(count)) : null); try { pictogram(cv, it, w, hh, A.dark, S.room.style || 'shutter', kind === 'other' ? 0.5 : 9); } catch { } return b;
}
/* put a new piece in the room, in the best place the engine finds */
export async function add(A, kind, from) {
  if (busy) return; busy = true; buzz(10); const it = make(kind), b = bounds(S.room.poly), many = S.room.items.length > 0; it.guess = true; let f = null, start = null;
  if (from) { const q = from.getBoundingClientRect(), c = $('#plan').getBoundingClientRect(), p = A.plan.cm(q.left + q.width / 2 - c.left, q.top + q.height / 2 - c.top); start = { id: it.id, x: p[0], y: p[1], r: 0 }; } if (!many) A.head({ word: t('a_wait'), big: true });
  try { f = await Promise.race([fit(S.room, it), new Promise(r => setTimeout(r, 3500))]); } catch { } busy = false; mark(); const p = f && f.place || { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, r: 0 }; Object.assign(it, { x: p.x, y: p.y, r: p.r }); if (KINDS[kind].flat) it.lock = false;
  A.use({ ...S.room, items: S.room.items.concat(it) }); const m = meta(); m.auto = (m.auto || []).concat(it.id); S.sel = last = it.id; A.birth = start; if (f) facts.fit = { id: it.id, f, key: '' }; if (sheetIsOpen()) shut(); A.walkNow = true; if (many && S.screen === 'pick') { A.changed(); A.draw(); } else { A.go('answer', S.screen === 'answer' ? 'same' : 'push'); } think(A);
}
const sheetIsOpen = () => $('#sheet').classList.contains('on');
export function allKinds(A) { const count = k => S.room.items.filter(i => i.kind === k).length; sheet(t('allThings'), GROUPS.concat('own').map(g => { const K = g === 'own' ? ['other'] : Object.keys(KINDS).filter(k => KINDS[k].g === g && k !== 'other'); return [h('h3', null, g === 'own' ? thing('other') : t('g_' + g)), h('div', { cls: 'tiles' }, K.map(k => tile(A, k, b => add(A, k, b), count(k))))]; })); }

export default {
  mode: 'room',
  draw(A, el) {
    warm(); const n = S.room.items.length, count = k => S.room.items.filter(i => i.kind === k).length, it = S.room.items.find(i => i.id === last); if (it) { S.sel = it.id; const v = verdict(it); A.head({ word: v.word, sub: thing(it.kind) + (v.sub ? '. ' + v.sub : ''), state: v.state }); } else { S.sel = null; A.head({ word: t('h_pick'), sub: t('s_pick') }); }
    put(el, h('div', { cls: 'tiles' }, PICK.map(k => tile(A, k, b => k === 'other' ? allKinds(A) : add(A, k, b), k === 'other' ? 0 : count(k), 62, 44, k === 'other' ? t('other') : null))), n ? h('div', { cls: 'foot' }, btn(t('done'), () => A.go('answer'), 'main')) : null);
  },
  update(A) { A.draw(); },
  facts: A => last && S.sel === last ? { ...facts.forPlan(), quiet: true } : { glow: null, places: [], hot: new Set(), pass: null, quiet: true },
  leave() { last = null; },
  on: { pick(A, id) { if (id) { S.sel = id; A.go('answer'); } }, open() { }, place(A, i) { const f = facts.places()[i]; if (f) { S.sel = last; } }, wall() { }, gap() { }, live() { } }
};
