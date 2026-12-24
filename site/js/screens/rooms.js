/* My rooms: open, new, rename, delete with a way back. */
import { S, meta, nameOf, openRoom, newRoom, removeRoom, touched, save } from '../store.js';
import { t, metres } from '../words.js';
import { bounds } from '../geom.js';
import { h, btn, sheet, shut, say } from '../dom.js';
import { scene } from '../draw.js';
import { facts } from './answer.js';

/* a small drawing of a whole room */
export function thumb(room, w, hh, dark) { const cv = h('canvas', { 'aria-hidden': 'true' }), k = Math.min(3, devicePixelRatio || 1), b = bounds(room.poly), s = Math.min((w - 8) / (b[2] - b[0] + 28), (hh - 8) / (b[3] - b[1] + 28)); cv.width = w * k; cv.height = hh * k; cv.style.width = w + 'px'; cv.style.height = hh + 'px'; const g = cv.getContext('2d'); g.scale(k, k); try { scene(g, { ...room, floor: room.floor || 'oak', style: room.style || 'shutter' }, { s, x: w / 2 - (b[0] + b[2]) / 2 * s, y: hh / 2 - (b[1] + b[3]) / 2 * s }, { dark, dpr: k, soft: false }); } catch { } return cv; }
/* where the rooms are kept, said plainly: Safari erases what was not opened for seven days, except apps on the home screen */
export const kept = () => t(S.kept ? 'keptHere' : 'notKept') + (S.kept && (/iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) && !navigator.standalone ? ' ' + t('keptApple') : '');
export function rooms(A) {
  const go = id => { shut(true); facts.fit = facts.check = facts.gap = null; openRoom(id); A.plan.walk(null); A.go(touched(S.room) ? 'answer' : 'size', S.screen === 'answer' ? 'same' : 'push'); };
  const line = r => { const b = bounds(r.poly), n = r.items.length, on = r === S.room; return h('li', null, h('button', { type: 'button', cls: 'open', 'aria-current': on ? 'true' : null, on: { click: () => go(r.id) } }, thumb(r, 84, 64, A.dark), h('span', null, h('b', null, nameOf(r)), h('span', null, `${metres(b[2] - b[0])} × ${metres(b[3] - b[1])} ${t('m')}, ` + (on ? t('openNow').toLowerCase() : n === 1 ? t('one_thing') : t('n_things', { n }))))), btn(t('deleteRoom') + ': ' + nameOf(r), () => { const name = nameOf(r), back = removeRoom(r.id); facts.fit = facts.check = null; shut(true); A.go(touched(S.room) ? 'answer' : 'size', 'same'); say(t('deleted', { name }), [t('bringBack'), () => { back(); facts.fit = facts.check = null; A.go('answer', 'same'); }], 9000); }, 'ic', 'bin')); };
  const name = h('input', { cls: 'field', id: 'rn', type: 'text', maxlength: '40', value: nameOf(S.room), autocomplete: 'off', enterkeyhint: 'done' }); name.addEventListener('change', () => { S.room.name = name.value.trim().slice(0, 40); save(); }); name.addEventListener('keydown', e => { if (e.key === 'Enter') { name.blur(); shut(); } });
  const L = S.rooms.filter(r => touched(r) || r === S.room).sort((a, b) => (b === S.room) - (a === S.room) || (meta(b.id).t || 0) - (meta(a.id).t || 0));
  sheet(t('myRooms'), [h('ul', { cls: 'rooms' }, L.map(line)), h('div', { cls: 'foot' }, btn(t('newRoom'), () => { shut(true); facts.fit = facts.check = facts.gap = null; newRoom(); A.plan.walk(null); A.go('size'); }, 'main', 'plus')), h('p', null, h('label', { for: 'rn' }, t('roomName') + ' (' + t('openNow').toLowerCase() + ')')), name, h('p', { cls: 'hint' }, kept())]);
}
