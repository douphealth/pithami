/* No tape measure? Count something along the wall: floor tiles, your own shoe, sheets of A4, or steps. The picture shows what is counted, the yellow tape what it makes.
   Every size from here is marked "about". On an iPhone the Measure app that is already there is offered as well. */
import { S, mark, unmark } from '../store.js';
import { t, metres } from '../words.js';
import { setSize } from '../fit.js';
import { h, btn, sheet, shut, say } from '../dom.js';
import { tape } from '../draw.js';
import '../start-kit.js';

const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
/* cm of one, from the size that is chosen. A shoe of EU size n is made on a last of 2/3 n cm and is a little longer outside; a normal step is about 41.5 % of the height */
export const ONE = { tile: { pick: 30, sizes: [30, 33, 45, 60], cm: v => v }, shoe: { pick: 41, sizes: [37, 39, 41, 43, 45], cm: v => v * 2 / 3 + 1.8 }, paper: { cm: () => 29.7 }, step: { pick: 170, sizes: [160, 170, 180, 190], cm: v => v * 0.415 } };
const HINT = { tile: 'tileHint', shoe: 'st_shoeHint', paper: 'st_paperHint', step: 'st_stepHint' }, ASK = { tile: 'st_tileS', shoe: 'st_shoeS', step: 'st_stepS' };
let what = 'tile'; const size = { tile: 30, shoe: 41, step: 170 }, count = {}; const one = () => ONE[what].cm(size[what]), fresh = () => { if (!count[what]) count[what] = { a: Math.round(420 / one()), b: Math.round(340 / one()) }; return count[what]; };

/* a shoe seen from above: heel, waist, toes, and the opening for the foot */
function sole(c, x, y, L, w, colour) { c.beginPath(); c.moveTo(x, y); for (const s of [-1, 1]) { if (s === 1) c.moveTo(x, y); c.bezierCurveTo(x, y + s * w * 0.5, x + L * 0.26, y + s * w * 0.5, x + L * 0.42, y + s * w * 0.36); c.bezierCurveTo(x + L * 0.6, y + s * w * 0.62, x + L, y + s * w * 0.66, x + L, y); } c.fillStyle = colour; c.fill(); c.stroke(); c.beginPath(); c.ellipse(x + L * 0.31, y, L * 0.2, w * 0.24, 0, 0, 7); c.fillStyle = 'rgba(10,30,26,.55)'; c.fill(); }
/* the counted things in a row along a wall, and the tape under them */
function row(cv, n, dark) {
  const W = cv.clientWidth || 320, H = 74, k = Math.min(3, window.devicePixelRatio || 1), c = cv.getContext('2d'); cv.width = W * k; cv.height = H * k; c.scale(k, k); const m = Math.ceil(n), u = Math.min(what === 'step' ? 52 : 34, (W - 14) / n), x0 = 5, ink = dark ? '#CFE2DC' : '#17332F', paper = dark ? '#24322F' : '#FCF6EC'; c.fillStyle = ink; c.fillRect(0, 2, W, 7); c.lineWidth = 1.2; c.strokeStyle = ink;
  for (let i = 0; i < m; i++) { const w = Math.min(1, n - i), x = x0 + i * u; c.save(); c.beginPath(); c.rect(x, 9, u * w + 0.6, 34); c.clip(); c.fillStyle = what === 'tile' ? paper : '#FFFFFF'; if (what === 'tile') { c.fillRect(x, 10, u, 32); c.strokeRect(x + 0.6, 10.6, u - 1.2, 31); } else if (what === 'paper') { const hh = Math.min(30, u * 0.707); c.fillRect(x, 11, u, hh); c.strokeRect(x + 0.6, 11.6, u - 1.2, hh - 1.2); } else { const L = what === 'shoe' ? u - 1.5 : Math.min(20, u * 0.42), w2 = Math.min(13, L * 0.4), y = what === 'shoe' ? 25 : i % 2 ? 33 : 19; sole(c, x + (what === 'shoe' ? 0.8 : u - L), y, L, Math.max(w2, 9), i % 2 ? '#E77B5B' : '#7FB3A6'); } c.restore(); }
  const s = metres(n * one()) + ' ' + t('m'); tape(c, [x0, 57], [x0 + n * u, 57], s, { thick: 18, size: 14, px: u / one(), dpr: k, stop: true, soft: false });
}
export function noTape(A) {
  const box = h('div', { cls: 'st-count' }), out = btn('', () => { const n = fresh(), w = Math.round(n.a * one()), d = Math.round(n.b * one()); mark(); const r = setSize(S.room, Math.max(100, Math.min(1500, w)), Math.max(100, Math.min(1500, d))); r.guess = { ...r.guess, size: true }; A.use(r); unmark(); A.changed(); shut(); A.draw(); say(t('aboutSize', { a: `${metres(w)} × ${metres(d)} ${t('m')}` }), null, 7000); }, 'main'), seg = (on, click, label, cls = 'soft') => { const b = btn(label, click, cls + (on ? ' on' : '')); b.setAttribute('aria-pressed', !!on); return b; };
  const lines = {}, line = (k, side) => { const val = h('b', { cls: 'cnt', 'aria-live': 'polite' }), cv = h('canvas', { 'aria-hidden': 'true' }), go = d => { const n = fresh(); n[k] = Math.max(1, Math.min(90, n[k] + d)); paint(k); }; lines[k] = { val, cv }; const label = t(side), all = label + ', ' + t('st_' + what); return [h('div', { cls: 'tilec' }, h('span', null, label), h('span', { cls: 'cntr', role: 'group', 'aria-label': all }, btn('−', () => go(fresh()[k] % 1 ? -0.5 : -1), 'soft'), val, btn('½', () => go(fresh()[k] % 1 ? -0.5 : 0.5), 'soft'), btn('+', () => go(1), 'soft'))), cv]; };
  const paint = k => { const n = fresh(), L = lines[k]; L.val.textContent = String(n[k]).replace('.5', '½'); row(L.cv, n[k], A.dark); out.firstElementChild.textContent = (t('tileUse', { a: metres(n.a * one()), b: metres(n.b * one()) }) + ' ' + t('m')).trim(); };
  const draw = () => { const O = ONE[what]; box.replaceChildren(h('h3', null, t('st_with')), h('div', { cls: 'st-with', role: 'group', 'aria-label': t('st_with') }, Object.keys(ONE).map(k => seg(k === what, () => { what = k; draw(); }, t('st_' + k)))), ...(O.sizes ? [h('h3', null, t(ASK[what])), h('div', { cls: 'row', role: 'group', 'aria-label': t(ASK[what]) }, O.sizes.map(v => seg(v === size[what], () => { size[what] = v; draw(); }, String(v))))] : []), h('p', { cls: 'hint' }, t(HINT[what])), h('h3', null, t('st_count')), ...line('a', 'length'), ...line('b', 'width'), h('p', { cls: 'hint' }, t('st_doorHint'))); paint('a'); paint('b'); };
  const phone = iphone() ? [h('h3', null, t('iphone')), h('ol', { cls: 'steps' }, ['iphone1', 'iphone2', 'iphone3'].map(k => h('li', null, t(k)))), h('p', { cls: 'hint' }, t('iphoneWarn'))] : null; sheet(t('h_tape'), [h('div', { cls: 'menu' }, btn(t('st_fromPhoto'), () => { shut(true); A.go('snap'); }, '', 'camera'), btn(t('st_phone'), () => { shut(true); A.go('aim'); }, '', 'phone')), phone, box, h('div', { cls: 'foot' }, out)]); draw();
}
