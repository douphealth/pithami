/* Every length of the room in one list: its limits, where it came from, how sure it is, when it was measured. And the room as a file that carries all of it. */
import { S, nameOf, meta } from '../store.js';
import { t, thing, lang } from '../words.js';
import { h, btn, sheet, shut } from '../dom.js';
import { list, full, soft, provenance } from '../sure.js';
import { named, told, span } from '../words-sure.js';
import { measureIt } from './answer.js';
import { legend } from './point.js';
import { send, fileName } from './menu.js';
import { clean } from '../share-code.js';

const when = m => m.t ? ' · ' + new Date(m.t).toLocaleDateString(lang() === 'el' ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '';
export const labelOf = (q, room) => q.what === 'opening' ? thing(q.kind) + ' · ' + t(q.key === 'w' ? 'width' : 'height') : q.what === 'item' ? thing(q.kind) + ' · ' + t({ w: 'width', d: 'depth', h: 'height' }[q.key]) : q.what === 'height' ? t('ceiling') : room.poly.length === 4 ? t(q.i % 2 ? 'width' : 'length') : named(q, room);
/* the walls of a room of four corners are two lengths, not four */
export const lines = room => list(room).filter(q => !(q.what === 'wall' && room.poly.length === 4 && q.i > 1));
export function doubt(A) {
  const L = lines(S.room), row = q => h('li', { cls: soft(q.m) ? 'weak' : '' }, h('button', { type: 'button', on: { click: () => { shut(true); if (q.what === 'opening') { A.openId = q.id; S.sel = null; A.go('answer', 'same'); A.openId = q.id; A.draw(); } else measureIt(A, q, null); } } }, h('b', null, labelOf(q, S.room) + ' · ' + span(q.m.v)), h('small', null, told(q.m, true) + (q.m.c ? ' · ' + t('su_dev', { c: t('su_d_' + q.m.c) }) : '') + when(q.m))));
  sheet(t('su_how'), [h('p', { cls: 'hint' }, t('su_howS')), legend(), h('ul', { cls: 'su-list' }, L.map(row)), h('div', { cls: 'foot' }, btn(t('su_file'), () => file(A), 'soft', 'copy'))], { cls: 'tall' });
}
/* the same room, readable by this app and by anything else: every length with value, low, high, source, confidence, time */
export const roomFile = room => ({ app: 'pithami', format: 1, made: new Date().toISOString(), units: 'cm', name: nameOf(room), provenance: provenance(room), ...(room === S.room && meta().proof ? { capture: meta().proof } : {}), room: clean(room), measurements: lines(room).map(q => ({ what: q.what, ...(q.i !== undefined ? { wall: q.i + 1 } : {}), ...(q.id ? { id: q.id, kind: q.kind, side: { w: 'width', d: 'depth', h: 'height' }[q.key] } : {}), ...full(q.m) })) });
export function file(A) { void A; send(new Blob([JSON.stringify(roomFile(S.room), null, 1)], { type: 'application/json' }), fileName('json'), 'su_file'); }
