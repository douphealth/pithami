/* For somebody who comes back: their own room first, one tap to go on. */
import { S, newRoom, nameOf } from '../store.js';
import { t, metres } from '../words.js';
import { bounds } from '../geom.js';
import { h, add, btn } from '../dom.js';
import { facts } from './answer.js';

export default {
  mode: 'room',
  draw(A, el) {
    const r = S.room, b = bounds(r.poly), n = r.items.length, real = !r.guess.door || n > 0; S.sel = null; A.head({ word: nameOf(r), sub: `${metres(b[2] - b[0])} × ${metres(b[3] - b[1])} ${t('m')}` + (n ? ', ' + (n === 1 ? t('one_thing') : t('n_things', { n })) : '') });
    add(el, h('div', { cls: 'foot' }, btn(t('goOn', { name: nameOf(r) }), () => A.go(real ? 'answer' : 'size'), 'main')), h('div', { cls: 'links' }, btn(t('newRoom'), () => { facts.fit = facts.check = null; newRoom(); A.go('size'); }, 'text'), S.rooms.length > 1 ? btn(t('myRooms'), () => import('./rooms.js').then(m => m.rooms(A)).catch(A.lost), 'text') : null));
  },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  on: { grab(A) { A.S.back.pop(); A.go('answer'); }, pick(A, id) { S.sel = id; A.go('answer'); }, open(A) { A.go('answer'); }, wall(A) { A.go('size'); }, live() { }, drop(A) { A.changed(); }, slide() { }, place() { }, gap() { } }
};
