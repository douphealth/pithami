/* 3D view of the room. Loaded only when somebody asks for it.
     can() → Promise<boolean>
     view(el, room, { onPick(id|null), onWall(i), onFloor(), onWalk(), onQuiet(), calm, words, paper, onStand(on), pad }) → { update, pose, picture, stand, choose, stop, stage }
   One finger turns, two zoom and shift, a tap chooses a piece, a double tap steps inside and out again.
   With words (the app's t) the view brings its own "stand inside" button; without, the app calls stand(true). */
import { Stage } from './stage.js';
import { el, wording, css } from './base.js';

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
  return { update: r => s.update(r), pose: (r, k) => s.mix(r, k), picture: (w, h) => s.picture(w, h), stand: on => s.stand(on), choose: id => s.choose(id), stop: () => { s.stop(); if (b) b.remove(); }, stage: s };
}
