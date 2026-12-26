/* Two numbers. The boxes are already in the page. Usual sizes can be tapped; the numbers are metres, or feet and inches. */
import { S, mark, unmark, save } from '../store.js';
import { t, one, readSize, metres } from '../words.js';
import { area, bounds } from '../geom.js';
import { setSize } from '../fit.js';
import { $, h, btn, tapeBox, say } from '../dom.js';
import { unit, setUnit, squareFeet } from '../units.js';
import { kept, units } from '../start-kit.js';

const USUAL = [[300, 300], [400, 350], [500, 400]]; let invalid = false; let L, D, base = null, A, quick = null; const boxes = {};
const dims = () => { const b = bounds(S.room.poly); return [b[2] - b[0], b[3] - b[1]]; }, settled = () => S.room.items.length || !S.room.guess.door, ft = () => unit() === 'ft';
function set(w, d, guess = false) { invalid = false; const r = setSize(base || S.room, w, d); r.guess = { ...r.guess, size: guess }; A.use(r); A.changed(true); live(); }
function live() { const [w, d] = dims(); L.set(w); D.set(d); head(); if (quick) for (const b of quick.children) { const on = +b.dataset.w === Math.round(w) && +b.dataset.d === Math.round(d) && S.room.poly.length === 4; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
function head() { const g = S.room.guess.size, a = area(S.room.poly), n = ft() ? squareFeet(a) : one(a / 1e4), [w, d] = dims(); A.head({ word: t('h_size'), sub: S.room.poly.length !== 4 ? t('s_shape') : ft() ? t(g ? 'st_ftHow' : 'st_areaFt', { n }) : g && w === 420 && d === 340 ? t('s_example') : t(g ? 's_area_about' : settled() ? 's_area' : 's_areaGuest', { n }) }); }
/* one undo step for a whole number, not for every digit */
const start = () => { if (!base) { mark(); base = JSON.parse(JSON.stringify(S.room)); A.undoButtons(); } }, end = () => { if (!base) return; base = null; unmark(); A.changed(); };
/* in feet a number may still grow (131 becomes 1311), so there the next box waits for the key */
const following = () => { boxes.len.next = ft() ? null : boxes.len.go; };
function change(u) { setUnit(u); kept().unit = u; save(); following(); for (const q of [L, D]) q.inp.blur(); A.draw(); A.plan.ask(); }

export default {
  mode: 'size', live, measure: () => { if (boxes.len) following(); },
  adopt(app, len, wid) {
    A = app; units(); const [w, d] = dims(), box = (id, value, on, next) => { const i = $('#' + id), o = boxes[id] = { input: i, band: i.parentElement, unitEl: i.nextElementSibling, keep: true, metres: true, label: t(id === 'len' ? 'length' : 'width'), value, min: 100, max: 1500, on: (v,how) => {
        if (how === 'restore' && base) { A.use(base); A.changed(true); live(); } else on(v);
      }, start, end, strict:true, invalid: () => { invalid = true; say(t('measureBad')); }, next, go: next, wrong: small => say(t(small ? 'minRoom' : 'maxRoom')) }; return tapeBox(o); };
    L = box('len', w, v => set(v, dims()[1]), () => D.inp.focus()); D = box('wid', d, v => set(dims()[0], v), byKey => { if (byKey) D.inp.blur(); }); following(); L.inp.addEventListener('keydown', e => { if (e.key === 'Enter' && ft()) D.inp.focus(); });
    $('#b-next').onclick = () => { if (document.activeElement) document.activeElement.blur(); if (invalid) { invalid = false; say(t('measureBad')); return; } A.go(settled() ? 'answer' : 'door'); }; $('#b-notape').onclick = () => import('./tape.js').then(m => m.noTape(A)).catch(A.lost); $('#b-notrect').onclick = () => import('./shape.js').then(m => m.shapes(A)).catch(A.lost);
    const a = readSize(len, true), b = readSize(wid, true); if (S.first && (len !== '4.20' || wid !== '3.40') && a >= 100 && b >= 100 && a <= 1500 && b <= 1500) { start(); set(a, b); if (document.activeElement !== L.inp && document.activeElement !== D.inp) end(); }
  },
  draw() {
    for (const [id, k] of [['len', 'length'], ['wid', 'width']]) { const i = $('#' + id); $(`label[for=${id}]`).textContent = t(k); i.setAttribute('aria-label', t(k) + ', ' + t(ft() ? 'st_toFt' : 'm')); i.nextElementSibling.textContent = t('m'); if (document.activeElement !== i) i.size = 4; }
    $('#b-next').textContent = t(settled() ? 'done' : 'next'); $('#b-notape').textContent = t('noTape'); $('#b-notrect').textContent = t(S.room.poly.length === 4 ? 'notRect' : 'shape');
    if (quick) quick.remove(); quick = h('div', { cls: 'st-row st-usual st-sizes', role: 'group', 'aria-label': t('st_sizes') }, USUAL.map(([w, d]) => { const b = btn(metres(w).replace(/0$/, '') + ' × ' + metres(d).replace(/0$/, ''), () => { if (document.activeElement) document.activeElement.blur(); start(); set(w, d, true); end(); }, 'soft'); b.dataset.w = w; b.dataset.d = d; b.setAttribute('aria-label', t('st_usualSize', { a: metres(w), b: metres(d) })); return b; })); $('#size .pair').after(quick);
    const other = ft() ? 'm' : 'ft', u = btn(t(other === 'ft' ? 'st_ft' : 'st_m'), () => change(other), 'soft'); u.id = 'b-unit'; u.setAttribute('aria-label', t(other === 'ft' ? 'st_toFt' : 'st_toM')); $('#over').append(u); live();
  },
  leave: end,
  on: { wall(_, i) { if (S.room.poly.length === 4) (i % 2 ? D : L).inp.focus(); else import('./shape.js').then(m => m.oneWall(A, i)).catch(A.lost); } }
};
