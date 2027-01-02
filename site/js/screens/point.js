/* One length, measured again: a sheet with one empty field, and back to the answer. Nothing else of the room is asked for again.
   And the badges under the answer: what was measured, what was only said, what is an estimate and what nobody looked at. */
import { S, mark, unmark, meta } from '../store.js';
import { t, lang, metres, readSize, tallText } from '../words.js';
import { unit } from '../units.js';
import { bounds } from '../geom.js';
import { setSize } from '../fit.js';
import { M, noteWalls, soft, wallsWorst, wallM, heightM, itemM, openM, worst } from '../sure.js';
import { span } from '../words-sure.js';
import { roomLabel } from '../status.js';
import { h, btn, icon, sheet, shut, say } from '../dom.js';

const EST = new Set(['photo', 'cal', 'track', 'depth', 'lidar']), LOW = { height: 120, wall: 50 }, HIGH = { height: 900, wall: 1500 };
/* a wall whose number on the plan stands for an estimate: ~ before it */
export const roughWall = i => { const m = wallM(S.room, i); return soft(m) || EST.has(m.s) && m.s !== 'lidar'; };
/* ok: with a tape or confirmed · said: typed in, or from the maker · est: read by a camera or LiDAR · none: not enough for an answer */
export const grade = m => soft(m) ? 'none' : m.s === 'tape' || m.ok ? 'ok' : EST.has(m.s) ? 'est' : 'said';
const say1 = m => { const g = grade(m); return g === 'est' ? '±' + span(Math.ceil(m.e)) : t('tb_' + g); };
export function badges(room, it) {
  if (room.guess?.draft || room.guess?.illustrative) return [h('span', null, roomLabel(room, it))];
  const doors = room.openings.filter(o => o.kind === 'door' || o.kind === 'opening'), L = [['tb_room', wallsWorst(room)], ['tb_roof', heightM(room)], it ? ['tb_piece', worst(['w', 'd', 'h'].map(k => itemM(it, k)))] : null, doors.length ? ['tb_door', worst(doors.flatMap(o => ['w', 'h'].map(k => openM(room, o, k))))] : null].filter(Boolean);
  return L.map(([name, m]) => h('span', { cls: 'tb-b', 'data-grade': grade(m) }, icon({ ok: 'check', said: 'check', est: 'ruler', none: 'alert' }[grade(m)]), h('b', null, t(name)), ' ', h('span', { cls: /^(ok|said)$/.test(grade(m)) ? 'vh' : '' }, say1(m))));
}

/* what the marks mean, above the list of all lengths */
export const legend = () => h('p', { cls: 'tb-key' }, [['ok', 'check'], ['said', 'check'], ['est', 'ruler'], ['none', 'alert']].flatMap(([g, i]) => [h('span', { cls: 'tb-b', 'data-grade': g }, icon(i), t('tb_' + g)), ' ']));

/* p: { what: 'height' } or { what: 'wall', i } of a room with four corners. → false if this length has no sheet of its own */
export function point(A, p, back) {
  const room = S.room, tall = p.what === 'height'; if (room.guess?.draft || !tall && (p.what !== 'wall' || room.poly.length !== 4)) return false;
  const b = bounds(room.poly), now = tall ? room.h : p.i % 2 ? b[3] - b[1] : b[2] - b[0], m = tall ? heightM(room) : wallM(room, p.i), name = t(tall ? 'ceiling' : p.i % 2 ? 'width' : 'length'), err = h('p', { cls: 'q-error', role: 'alert' }), ft = unit() === 'ft';
  const f = h('input', { cls: 'field', id: 'pt-v', type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', maxlength: '12', 'aria-label': name + ', ' + t('m'), placeholder: ft ? '8′ 2″' : (tall ? '2,45' : '4,20').replace(',', lang() === 'el' ? ',' : '.') });
  const keep = () => {
    const v = readSize(f.value, true), k = tall ? 'height' : 'wall'; if (!Number.isFinite(v) || v < LOW[k] || v > HIGH[k]) { err.textContent = t('pt_bad', { a: metres(LOW[k]), b: metres(HIGH[k]) }); f.setAttribute('aria-invalid', 'true'); f.focus(); return; }
    const q = M(v, 'tape', { ok: true, t: Date.now() }); mark(); let r;
    if (tall) r = { ...room, h: v, guess: { ...room.guess, height: false }, sure: { ...(room.sure || {}), h: q } };
    else { r = setSize(room, p.i % 2 ? b[2] - b[0] : v, p.i % 2 ? v : b[3] - b[1]); const s = noteWalls(room, r, 'tape'), walls = (s.walls || []).slice(); for (let i = 0; i < 4; i++) { if (i % 2 === p.i % 2) walls[i] = q; else if (!walls[i]) walls[i] = wallM(room, i); } r.sure = { ...s, walls }; if (walls.every(w => w && !soft(w))) r.guess = { ...r.guess, size: false, photo: false }; }
    A.use(r); meta().mine = 1; unmark(); A.changed(); shut(true); back?.(); say(t('pt_done', { what: name + ' ' + (tall ? tallText(v) : metres(v) + ' ' + t('m')) }));
  };
  f.addEventListener('input', () => { err.textContent = ''; f.removeAttribute('aria-invalid'); }); f.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); keep(); } });
  sheet(t(tall ? 'pt_hTall' : 'pt_hWall', { what: name }), [h('p', null, t(tall ? 'pt_tall' : 'pt_wall')), h('div', { cls: 'pt-row' }, f, h('span', null, ft ? '' : t('m'))), h('p', { cls: 'hint' }, soft(m) && m.s === 'guess' ? t('pt_noneYet') : t('pt_now', { v: (EST.has(m.s) ? '~' : '') + metres(now) + ' ' + t('m') })), err, h('div', { cls: 'foot' }, btn(t('pt_keep'), keep, 'main', 'check'))]); f.focus(); return true;
}
