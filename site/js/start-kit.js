/* What the first screen, the ready rooms and the whole home share: their words, small drawings, the roads, an own drawing in place of the plan. */
import { S } from './store.js';
import { t, one, addWords, lang } from './words.js';
import { area } from './geom.js';
import { squareFeet, unit, setUnit, guessUnit, inches } from './units.js';
import { $, h } from './dom.js';
import { en, el } from './words-start.js';

addWords(Object.fromEntries(Object.keys(en).map(k => [k, { el: el[k], en: en[k] }])));

/* small things that are remembered next to the rooms: { unit, ready } */
export const kept = () => S.meta.start && typeof S.meta.start === 'object' ? S.meta.start : (S.meta.start = {});
/* feet or metres: what the person chose, otherwise what the phone's language suggests */
export const units = () => { const u = kept().unit, nav = navigator.languages && navigator.languages[0] || navigator.language || ''; setUnit(u === 'ft' || u === 'm' ? u : lang() === 'el' ? 'm' : guessUnit(nav)); }; // whoever reads Greek measures in metres, also on an American phone
export const areaText = a => unit() === 'ft' ? t('st_sqft', { n: squareFeet(a) }) : t('st_sqm', { n: one(a / 1e4) }), roomArea = r => areaText(area(r.poly)), typeName = type => t('st_n_' + type);
/* a short length with its unit: 136 cm, or 4′ 5″ */
export const len = (cm, way) => unit() === 'ft' ? inches(cm, way) : cm + ' ' + t('cm');

/* ---------- small line drawings with one yellow part ---------- */
const P = {
  snap: ['M7 11.500h10V17H7z', 'M4 8h4l2-3h4l2 3h4v11H4zM7 17v-5.500h10V17M7 17h10M12 11.500V17'],
  scan: ['M9.500 6h5v11h-5z', 'M9.500 6h5v11h-5zM6.500 17A8 8 0 016.500 6.500M17.500 6.500a8 8 0 010 10.500M17.200 13.800l.3 3.200 3.200-.3'],
  furnish: ['M4 13h16v5H4z', 'M4 13V9.500A2.500 2.500 0 016.500 7h11A2.500 2.500 0 0120 9.500V13M3 12.500h18V18H3zM12 7v5.500M5.500 18v2M18.500 18v2'],
  way: ['M5 4h8v16H5z', 'M5 20V4h8v16M3 20h18M10.500 12.300h.01M21 12h-5.500M18 9.500L15.500 12l2.500 2.500'],
  trace: ['M12 11h8v9h-8z', 'M4 4h16v16H4zM12 4v4M12 11v9M12 11h2.500M17.500 11H20M4 13h4'],
  materials: ['M5 4h12v5H5z', 'M5 4h12v5H5zM17 6.500h3V12h-8v3M10.500 15h3v5.500h-3z'],
  move: ['M3 8h8v8H3z', 'M3 8h8v8H3zM14 12h7M18 9l3 3-3 3'], copy: ['M4 4h11v11H4z', 'M4 4h11v11H4zM18 8h2v12H8v-2'], name: ['M4 16l10-10 3.500 3.500-10 10H4z', 'M4 20v-4L14.500 5.500l4 4L8 20zM12.500 7.500l4 4'], bin: ['', 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5'], plus: ['', 'M12 5v14M5 12h14'], place: ['M13 4h7v7h-7z', 'M4 4h9v16H4zM13 4h7v7h-7M13 11v9M16.500 15v5M14.500 17l2-2 2 2']
};
const N = 'http://www.w3.org/2000/svg';
export function pic(name) { const s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'st-pic'); P[name].forEach((d, i) => { if (!d) return; const p = document.createElementNS(N, 'path'); p.setAttribute('d', d); p.setAttribute('class', i ? 'l' : 'y'); s.append(p); }); return s; }

/* the way in that needs no numbers: a photo. Large on the first screen, one more road for who has rooms already */
export const shot = (A, small) => { const b = h('button', { type: 'button', cls: 'b st-shot' + (small ? '' : ' st-fit'), id: 'b-snap', on: { click: () => { b.classList.add('busy'); A.go('snap'); } } }, small ? pic('snap') : null, h('span', null, t('st_snap')), small ? null : h('small', null, t('st_snapMore'))); return b; };

/* ---------- the roads: what else a person may want. A road whose file is not there is not shown ---------- */
const ROADS = ['scan', 'furnish', 'way', 'trace', 'materials'], gone = new Set(); let asked = false;
export function roads(A, skip = []) {
  const box = h('div', { cls: 'st-roads', role: 'group', 'aria-label': t('st_roads') }, ROADS.filter(k => !skip.includes(k) && !gone.has(k)).map(k => { const b = h('button', { type: 'button', cls: 'b soft', id: 'b-' + k, on: { click: () => { b.classList.add('busy'); if (k === 'furnish') { A.readyFor = null; A.go('kinds'); } else A.go(k); } } }, pic(k), h('span', null, t('st_' + k))); return b; })); if (!asked) { asked = true; (window.requestIdleCallback || (f => setTimeout(f, 400)))(look); } return box;
}
/* asks for the head of each file once, when the page is idle. No internet is no answer: then the road stays.
   A missing one leaves its place empty until the next drawing: nothing may move while a finger is on its way to the big button */
async function look() { for (const k of ROADS) if (k !== 'furnish') try { const r = await fetch('js/screens/' + k + '.js', { method: 'HEAD' }); if (r.status === 404) { gone.add(k); const b = $('#b-' + k); if (b) b.classList.add('st-gone'); } } catch { } }

/* ---------- an own drawing over the plan, with real buttons on it ---------- */
let B = null;
export function stage(cls, draw) {
  if (!B) { const cv = h('canvas', { 'aria-hidden': 'true' }), over = h('div', { cls: 'st-over' }); B = { el: h('div', { id: 'st-stage' }, cv, over), cv, over, c: cv.getContext('2d'), W: 0, H: 0, dpr: 1, draw: null }; if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => { if (B.el.isConnected && size() && B.draw) B.draw(); }).observe($('#stage')); }
  if (!B.el.isConnected) $('#over').before(B.el); B.el.className = cls; B.over.replaceChildren(); B.draw = draw; size(true); return B;
}
export function unstage() { if (B) { B.el.remove(); B.over.replaceChildren(); B.draw = null; } }
function size(force) { const b = $('#stage').getBoundingClientRect(), W = Math.max(40, Math.round(b.width)), H = Math.max(40, Math.round(b.height)), dpr = Math.min(3, window.devicePixelRatio || 1, Math.sqrt(3.4e6 / (W * H))); if (!force && W === B.W && H === B.H && dpr === B.dpr) return false; B.W = W; B.H = H; B.dpr = dpr; B.cv.width = Math.round(W * dpr); B.cv.height = Math.round(H * dpr); B.cv.style.width = W + 'px'; B.cv.style.height = H + 'px'; return true; }
export const put = (e, x, y, w, hh) => { const s = e.style; s.left = x + 'px'; s.top = y + 'px'; if (w !== undefined) { s.width = w + 'px'; s.height = hh + 'px'; } return e; };
