/* No tape measure? Count floor tiles, or use the Measure app that is already on every iPhone. Every such size is marked "about". */
import { S, mark, unmark } from '../store.js';
import { t, metres } from '../words.js';
import { setSize } from '../fit.js';
import { h, btn, sheet, shut, say, tapeBox } from '../dom.js';

const iphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
let tileCm = 30;
export function noTape(A) {
  const n = { a: 14, b: 11 }, out = btn('', () => { const w = Math.round(n.a * tileCm), d = Math.round(n.b * tileCm); mark(); const r = setSize(S.room, w, d); r.guess = { ...r.guess, size: true }; A.use(r); unmark(); A.changed(); shut(); A.draw(); say(t('aboutSize', { a: `${metres(w)} × ${metres(d)} ${t('m')}` }), null, 7000); }, 'main');
  const count = (k, wall) => { const val = h('b', { cls: 'cnt', 'aria-live': 'polite' }), go = d => { n[k] = Math.max(1, Math.min(60, n[k] + d)); fresh(); }, put = () => { val.textContent = String(n[k]).replace('.5', '½'); }; upd.push(put); return h('div', { cls: 'tilec' }, h('span', null, t(wall)), h('span', { cls: 'cntr' }, btn('−', () => go(n[k] % 1 ? -0.5 : -1), 'soft'), val, btn('½', () => go(n[k] % 1 ? -0.5 : 0.5), 'soft'), btn('+', () => go(1), 'soft'))); }, upd = [], fresh = () => { upd.forEach(f => f()); out.firstElementChild.textContent = t('tileUse', { a: metres(n.a * tileCm), b: metres(n.b * tileCm) }) + ' ' + t('m'); };
  const sizes = h('div', { cls: 'row', role: 'group', 'aria-label': t('tileSize') }), draw = () => sizes.replaceChildren(...[30, 33, 45, 60].map(c => { const b = btn(String(c), () => { tileCm = c; draw(); fresh(); }, 'soft' + (c === tileCm ? ' on' : '')); b.setAttribute('aria-pressed', c === tileCm); return b; })); draw();
  const tiles = [h('h3', null, t('tiles')), h('p', null, t('tileSize') + ' (' + t('cm') + ')'), sizes, h('p', { cls: 'hint' }, t('tileHint')), h('p', null, t('tileCount')), count('a', 'length'), count('b', 'width'), h('div', { cls: 'foot' }, out)], phone = iphone() ? [h('h3', null, t('iphone')), h('ol', { cls: 'steps' }, ['iphone1', 'iphone2', 'iphone3'].map(k => h('li', null, t(k)))), h('p', { cls: 'hint' }, t('iphoneWarn'))] : null; sheet(t('h_tape'), [phone, tiles]); fresh(); void tapeBox;
}
