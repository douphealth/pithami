/* What a mouse and a keyboard can do on the answer: keys that work wherever the focus is, right click, shifting the picture. Loaded on the answer when there is a mouse or a wide screen.
     start(A)   listen from now on (once)     keys()   the list of all keys */
import { S } from './store.js';
import { t, addWords } from './words.js';
import { bounds } from './geom.js';
import { $, h, sheet, sheetOpen } from './dom.js';
import { chosen, details } from './screens/answer.js';
import { words } from './words-move.js';

addWords(words); let A = null, over = null;
/* the letter on the key, also when the keyboard writes Greek */
export const letter = e => /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : /^Key[A-Z]$/.test(e.code || '') ? e.code[3].toLowerCase() : '';
export function keys() { const L = t('mv_k').split('|'), rows = []; for (let i = 0; i < L.length; i += 2) rows.push(h('div', null, h('dt', null, L[i]), h('dd', null, L[i + 1]))); sheet(t('mv_keys'), h('dl', { cls: 'mv-keys' }, rows)); }
export const double = A => { const it = chosen(); if (it) import('./screens/pick.js').then(m => m.add(A, it.kind, null, it)).catch(A.lost); };

/* the plan, shifted by the hand (it can only be shifted when it is enlarged) */
const shift = (dx, dy) => { const P = A.plan; if (P.z.k <= 1) return; P.z.x += dx; P.z.y += dy; P.goal = P.v = P.fitted(bounds(S.room.poly)); P.ask(); };
function plan() {
  const cv = $('#plan'), stage = $('#stage'); let g = null; stage.addEventListener('pointerdown', e => { if (e.target !== cv || e.pointerType !== 'mouse' || !(e.button === 2 || e.button === 0 && A.space) || g) return; e.stopPropagation(); g = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, right: e.button === 2, far: false }; try { cv.setPointerCapture(e.pointerId); } catch { } }, true);
  stage.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); if (!g.far && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 5) return; g.far = true; shift(e.clientX - g.x, e.clientY - g.y); g.x = e.clientX; g.y = e.clientY; }, true);
  const up = e => { if (!g || e.pointerId !== g.id) return; e.stopPropagation(); const q = g; g = null; if (q.far || !q.right || e.type !== 'pointerup' || S.screen !== 'answer') return; const [x, y] = A.plan.spot(e), hit = A.plan.hit(x, y, false); if (hit.k === 'item') { A.plan.on.pick(hit.id); details(A); } else if (hit.k === 'open') A.plan.on.open(hit.id); }; stage.addEventListener('pointerup', up, true); stage.addEventListener('pointercancel', up, true);
}
function down(e) {
  if (sheetOpen() || S.screen !== 'answer' || e.altKey || document.documentElement.classList.contains('is3d') || document.activeElement?.closest('#three')) return; const f = document.activeElement, free = !f || f === document.body || f.tagName === 'CANVAS'; if (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) || f && f.getAttribute('role') === 'separator') return; const ctrl = e.ctrlKey || e.metaKey, k = letter(e), done = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (e.key === '?') { done(); keys(); return; } if (ctrl) { if (k === 'd' && chosen()) { done(); if (!e.repeat) double(A); } return; }
  if (e.key === ' ' && free) { if (over) { e.preventDefault(); A.space = true; over.style.cursor = 'grab'; } return; } if (e.key === 'Escape') { if (S.sel || A.openId) { done(); A.plan.on.pick(null); } return; }
  if (f && f.tagName === 'CANVAS' && f.id !== 'plan' && f.closest('#three')) return; // the 3D picture turns the arrows the way one looks
  if (f && f.id === 'plan') return; if (/^Arrow/.test(e.key) && chosen() || (e.key === 'Delete' || e.key === 'Backspace' || k === 'r') && free && chosen()) { done(); A.sc.key(A, { key: k === 'r' ? 'r' : e.key, code: e.code, shiftKey: e.shiftKey, preventDefault() { } }); }
}
export function start(app) {
  if (A) return; A = app; A.space = false; plan(); addEventListener('keydown', down, true); addEventListener('keyup', e => { if (e.key === ' ' && A.space) { A.space = false; if (over) over.style.cursor = ''; } }); addEventListener('blur', () => { A.space = false; });
  $('#stage').addEventListener('pointerover', e => { if (over && over !== e.target) over.style.cursor = ''; over = e.target.tagName === 'CANVAS' ? e.target : null; }); $('#stage').addEventListener('pointerleave', () => { over = null; });
}
