/* Screen 1: two numbers. The boxes are already in the page, so what was typed before this script came is kept. */
import { S, mark, unmark } from '../store.js';
import { t, one, readSize } from '../words.js';
import { area, bounds } from '../geom.js';
import { setSize } from '../fit.js';
import { $, tapeBox, say } from '../dom.js';

let L, D, base = null, A;
const dims = () => { const b = bounds(S.room.poly); return [b[2] - b[0], b[3] - b[1]]; }, settled = () => S.room.items.length || !S.room.guess.door;
function set(w, d) { const r = setSize(base || S.room, w, d); r.guess = { ...r.guess, size: false }; A.use(r); A.changed(true); live(); }
function live() { const [w, d] = dims(); L.set(w); D.set(d); head(); }
function head() { const g = S.room.guess.size, n = one(area(S.room.poly) / 1e4), [w, d] = dims(); A.head({ word: t('h_size'), sub: S.room.poly.length !== 4 ? t('s_shape') : g && w === 420 && d === 340 ? t('s_example') : t(g ? 's_area_about' : settled() ? 's_area' : 's_areaGuest', { n }) }); }
/* one undo step for a whole number, not for every digit */
const start = () => { if (!base) { mark(); base = JSON.parse(JSON.stringify(S.room)); A.undoButtons(); } }, end = () => { if (!base) return; base = null; unmark(); A.changed(); };

export default {
  mode: 'size', live,
  adopt(app, len, wid) {
    A = app; const [w, d] = dims(), box = (id, value, on, next) => { const i = $('#' + id); return tapeBox({ input: i, band: i.parentElement, unitEl: i.nextElementSibling, keep: true, metres: true, label: t(id === 'len' ? 'length' : 'width'), value, min: 100, max: 1500, on, start, end, next, wrong: small => say(t(small ? 'minRoom' : 'maxRoom')) }); };
    L = box('len', w, v => set(v, dims()[1]), () => D.inp.focus()); D = box('wid', d, v => set(dims()[0], v), byKey => { if (byKey) D.inp.blur(); });
    $('#b-next').onclick = () => { if (document.activeElement) document.activeElement.blur(); A.go(settled() ? 'answer' : 'door'); }; $('#b-notape').onclick = () => import('./tape.js').then(m => m.noTape(A)).catch(A.lost); $('#b-notrect').onclick = () => import('./shape.js').then(m => m.shapes(A)).catch(A.lost);
    const a = readSize(len, true), b = readSize(wid, true); if (S.first && (len !== '4.20' || wid !== '3.40') && a >= 100 && b >= 100 && a <= 1500 && b <= 1500) { start(); set(a, b); if (document.activeElement !== L.inp && document.activeElement !== D.inp) end(); }
  },
  draw() {
    for (const [id, k] of [['len', 'length'], ['wid', 'width']]) { const i = $('#' + id); $(`label[for=${id}]`).textContent = t(k); i.setAttribute('aria-label', t(k) + ', ' + t('m')); i.nextElementSibling.textContent = t('m'); }
    $('#b-next').textContent = t(settled() ? 'done' : 'next'); $('#b-notape').textContent = t('noTape'); $('#b-notrect').textContent = t(S.room.poly.length === 4 ? 'notRect' : 'shape'); live();
  },
  leave: end,
  on: { wall(_, i) { if (S.room.poly.length === 4) (i % 2 ? D : L).inp.focus(); else import('./shape.js').then(m => m.oneWall(A, i)).catch(A.lost); } }
};
