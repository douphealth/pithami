/* "My rooms" is the whole home on one board (home-board.js). Here is what other screens borrow from it. */
import { S, meta } from '../store.js';
import { t } from '../words.js';
import { bounds } from '../geom.js';
import { h } from '../dom.js';
import { scene } from '../draw.js';

/* a small drawing of a whole room */
export function thumb(room, w, hh, dark) { const cv = h('canvas', { 'aria-hidden': 'true' }), k = Math.min(3, devicePixelRatio || 1), b = bounds(room.poly), s = Math.min((w - 8) / (b[2] - b[0] + 28), (hh - 8) / (b[3] - b[1] + 28)); cv.width = w * k; cv.height = hh * k; cv.style.width = w + 'px'; cv.style.height = hh + 'px'; const g = cv.getContext('2d'); g.scale(k, k); try { scene(g, { ...room, floor: room.floor || 'oak', style: room.style || 'shutter' }, { s, x: w / 2 - (b[0] + b[2]) / 2 * s, y: hh / 2 - (b[1] + b[3]) / 2 * s }, { dark, dpr: k, soft: false }); } catch { } return cv; }
/* where the rooms are kept, said plainly: Safari erases what was not opened for seven days, except apps on the home screen */
export const kept = () => t(S.kept ? 'keptHere' : 'notKept') + (S.kept && (/iPhone|iPad/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) && !navigator.standalone ? ' ' + t('keptApple') : '');
/* the room of this moment belongs to them too, even if only a usual size was tapped: otherwise the board stayed away and the example home for strangers opened */
export function rooms(A) { A.plan.walk(null); meta().mine = 1; A.asked = true; A.go('home'); }
