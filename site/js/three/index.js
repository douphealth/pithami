/* 3D view of the room. Loaded only when somebody asks for it.
     can() → Promise<boolean>
     view(el, room, { onPick(id|null), onWall(i), onFloor(), onWalk(), onQuiet(), calm, words, paper, onStand(on), pad, real, onReal(on) }) → { update, pose, picture, stand, choose, real, stop, stage }
   One finger turns, two zoom and shift, a tap chooses a piece, a double tap steps inside and out again.
   real: the room as the photo shows it (js/real-room.js: make or load), or a promise of it. Then there is a switch "As it is / Drawing", and the photo comes first
   when it fits the measured room (R.good). view.real(R) brings it later or, with null, takes it away.
   With words (the app's t) the view brings its own "stand inside" button; without, the app calls stand(true). */
import { Stage } from './stage.js';
import { el, wording, css } from './base.js';
import { word } from '../words-real.js';
export { REAL as words } from '../words-real.js';

let looks; const style = () => looks || (looks = document.head.appendChild(el('link', '', { rel: 'stylesheet', href: new URL('../../real.css', import.meta.url).href })));

let ok;
export function can() {
  if (ok === undefined) { ok = false; try { const c = document.createElement('canvas'), gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: false }); if (gl) { const p = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT); ok = !!p && p.precision >= 16 && gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS) >= 64 && typeof ResizeObserver === 'function'; const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } } catch (e) { ok = false; } }
  return Promise.resolve(ok);
}
export function view(box, room, o = {}) {
  css(); const t = o.words ? wording(o.words) : null; if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
  let b = null; const paint = on => { if (b) { b.textContent = t(on ? 'x3_above' : 'x3_inside'); b.setAttribute('aria-pressed', on ? 'true' : 'false'); } }, calm = o.calm === undefined ? matchMedia('(prefers-reduced-motion: reduce)').matches : o.calm;
  const s = new Stage(box, room, { onPick: o.onPick, onRest: o.onRest, onWall: o.onWall, onFloor: o.onFloor, onWalk: o.onWalk, onQuiet: o.onQuiet, quick: o.quick, paper: o.paper, screen: getComputedStyle(document.documentElement).getPropertyValue('--g').trim() || undefined, calm, onStand: on => { paint(on); if (o.onStand) o.onStand(on); } }); if (o.pad) s.pad = { ...s.pad, ...o.pad };
  if (t) { s.cv.setAttribute('aria-label', t('x3_label')); b = el('button', 'x-btn x3-in', { type: 'button', on: { click: () => s.stand(!s.inTo) } }); Object.assign(b.style, { left: '12px', right: 'auto', borderRadius: '22px' }); box.append(b); paint(false); } // on the left: the app's own round buttons are on the right
  /* the switch: two buttons side by side, the chosen one is filled */
  let sw = null, R = null, stopped = false; const show = on => { const ok = s.asIs(on ? R : null), now = !!(on && ok); if (sw) for (const [k, q] of sw.b) q.setAttribute('aria-pressed', k === now ? 'true' : 'false'); if (o.onReal) o.onReal(now); return now; };
  const real = q => {
    if (stopped) return; R = q || null; if (!R) { if (sw) { sw.box.remove(); sw = null; } if (s.real) show(false); return; }
    if (!sw && t) { style(); const c = el('div', 'x3-as', { role: 'group', 'aria-label': word('real_what', t) }), b = [[true, 'real_as'], [false, 'real_draw']].map(([on, k]) => [on, el('button', 'x3-one', { type: 'button', textContent: word(k, t), on: { click: () => show(on) } })]); c.append(...b.map(q => q[1])); box.append(c); sw = { box: c, b }; } if (R.good === false) show(false); else if (!show(true) && sw) { sw.box.remove(); sw = null; R = null; } // the chip cannot take it: no switch that does nothing
  };
  if (o.real) Promise.resolve(o.real).then(real, () => {});
  return { real, update: r => s.update(r), pose: (r, k) => s.mix(r, k), picture: (w, h) => s.picture(w, h), stand: on => s.stand(on), choose: id => s.choose(id), stop: () => { stopped = true; s.stop(); if (b) b.remove(); if (sw) sw.box.remove(); }, stage: s };
}
