/* A piece of furniture in the real room, at true size.
     can() → Promise<boolean>
     place(item, words, room?) → Promise, done when it is closed. CALL IT DIRECTLY IN THE TAP, with no await before it:
     both iPhone and Android ask for the camera only straight out of a tap.
   iPhone and iPad: a USDZ file made on the phone, opened by Apple's own viewer. Android: WebXR, all messages inside the camera layer. */
import { usdz, tapes } from './three/usdz.js';
import { Painter, tapeCanvas } from './three/gl.js';
import { mul, rayFrom, wording, el, css, clamp, RAD, TAPE, INK } from './three/base.js';
import { Ground, request, probes } from './ground.js';

const apple = () => { try { const a = document.createElement('a'), u = navigator.userAgent; return !!(a.relList && a.relList.supports && a.relList.supports('ar')) && !(window.webkit && window.webkit.messageHandlers && /iPhone|iPad|iPod/.test(u) && !/Safari\/|CriOS|EdgiOS|FxiOS|GSA|DuckDuckGo/.test(u)); } catch (e) { return false; } };
/* a word that came later than the app's table */
export const words = { ar_table: ['Αυτό μοιάζει με τραπέζι. Δείξε το πάτωμα.', 'This looks like a table. Point at the floor.'] };
export async function can() { css(); if (apple()) return true; try { return !!navigator.xr && await navigator.xr.isSessionSupported('immersive-ar'); } catch (e) { return false; } }
const safe = it => ({ kind: String(it.kind || 'other'), id: it.id || 'x', w: clamp(+it.w || 60, 3, 600), d: clamp(+it.d || 60, 3, 600), h: clamp(+it.h || 60, 0.5, 400), x: 0, y: 0, r: 0, flip: it.flip });
let open = null;
export function place(item, words, room) { if (open) return open; const it = safe(item); if (apple()) { quick(it, room); return Promise.resolve('opened'); } open = session(it, wording(words), room).finally(() => { open = null; }); return open; }

/* ---- iPhone ---- */
const png = (cm, wide) => { const s = atob(tapeCanvas(cm, true, wide).toDataURL('image/png').split(',')[1]), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
export const file = (it, room) => new Blob([usdz(safe(it), room || {}, png)], { type: 'model/vnd.usdz+zip' });
function quick(it, room) { // Apple wants a link with rel="ar" holding exactly one picture
  const url = URL.createObjectURL(file(it, room)), a = el('a', 'x-hide', { rel: 'ar', href: url + '#allowsContentScaling=0', download: 'model.usdz' }); a.append(document.createElement('img')); document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 60000);
}

/* ---- Android ---- */
function session(it, t, room) {
  /* no await up to requestSession */
  css(); const root = el('div', 'x-root ar', { role: 'dialog', 'aria-label': t('ar_title') }), say = el('p', 'ar-say', { role: 'status', 'aria-live': 'polite' }), bar = el('div', 'ar-bar'), out = el('button', 'x-btn ar-x', { type: 'button' }), main = el('button', 'x-btn main', { type: 'button' }), turn = el('button', 'x-btn', { type: 'button' }), redo = el('button', 'x-btn', { type: 'button' }); out.textContent = t('ar_out'); turn.textContent = t('ar_turn'); redo.textContent = t('ar_floor'); bar.append(main, turn, redo); root.append(say, out, bar); document.body.append(root);
  let ask; try { ask = request({ requiredFeatures: ['hit-test', 'dom-overlay'], optionalFeatures: ['plane-detection', 'anchors'], domOverlay: { root } }); } catch (e) { ask = Promise.reject(e); }
  return new Promise(done => {
    let xr = null, p = null, state = '', since = 0, floor = new Ground(), Y = null, quiet = 0, tried = false, finger = 0, spot = null, ring = null, me = { x: 0, z: 0, r: 0 }, VP = null, eye = null, lost = 0, note = 0, anchor = null, over = false, frameNow = null, ref = null, src = []; const list = tapes(it).map(q => ({ cm: q.cm, wide: q.wide, small: 1, P: [q.P[7], q.P[6], q.P[5], q.P[4]] }));
    const tell = k => { const s = t(k); if (say.textContent !== s) say.textContent = s; };
    const go = s => { state = s; since = performance.now(); root.dataset.state = s; main.hidden = s === 'stand' || s === 'sorry'; turn.hidden = redo.hidden = s !== 'stand'; main.textContent = t(s === 'aim' ? 'ar_put' : s === 'look' ? 'ar_touch' : 'ar_yes'); main.disabled = s === 'look'; quiet = 0; if (s !== 'sorry') tell({ look: 'ar_look', ask: 'ar_isfloor', aim: 'ar_tap', stand: 'ar_drag' }[s]); };
    const end = () => { if (over) return; over = true; removeEventListener('popstate', back); if (p) p.end(); root.remove(); done('closed'); }, close = () => { if (xr) xr.end().catch(end); else end(); }, back = () => close(); out.onclick = close; addEventListener('popstate', back);
    const face = () => { if (eye) me.r = Math.atan2(-(eye[0] - me.x), eye[2] - me.z) / RAD; }, stand = (x, z) => { me.x = x; me.z = z; face(); go('stand'); pin(); };
    /* let the phone hold the spot in the real room while it learns more about it */
    const pin = () => { if (anchor) { try { anchor.a.delete(); } catch (e) { /* already gone */ } anchor = null; } const at = { x: me.x, z: me.z }; if (frameNow && frameNow.createAnchor && typeof XRRigidTransform === 'function') try { frameNow.createAnchor(new XRRigidTransform({ x: me.x, y: Y, z: me.z }), ref).then(a => { if (over || at.x !== me.x || at.z !== me.z) a.delete(); else anchor = { a }; }, () => {}); } catch (e) { /* works without */ } };
    /* the phone stands on the floor: that needs no pattern and no light */
    const touch = () => { const r = floor.touch(finger || performance.now(), tried); if (r === 'ok') { Y = floor.y; go('aim'); return; } if (r === 'high') tried = true; tell({ moved: 'ar_still', high: 'ar_lower', lost: 'ar_look' }[r]); quiet = performance.now() + 4000; };
    main.onpointerdown = () => { finger = performance.now(); }; main.onclick = () => { if (state === 'look') touch(); else if (state === 'ask') { Y = floor.y; go('aim'); } else if (state === 'aim' && spot) stand(spot[0], spot[2]); }; turn.onclick = () => { me.r = Math.round(me.r + 45); }; redo.onclick = () => { floor = new Ground(); tried = false; Y = null; anchor = null; go('look'); };

    /* fingers: the piece follows one to one, because the finger's line meets the known floor */
    const P = new Map(); let grab = null, far = false, start = null, tw = 0; const xy = e => [e.clientX, e.clientY], onFloor = q => { if (!VP || Y === null) return null; const r = rayFrom(VP, q[0] / innerWidth * 2 - 1, 1 - q[1] / innerHeight * 2), k = (Y - r.o[1]) / r.d[1]; if (!(k > 0)) return null; const x = r.o[0] + r.d[0] * k, z = r.o[2] + r.d[2] * k; return Math.hypot(x - eye[0], z - eye[2]) < 9 ? [x, Y, z] : null; }, two = () => { const [a, b] = [...P.values()]; return Math.atan2(b[1] - a[1], b[0] - a[0]); };
    root.onpointerdown = e => { if (e.target.closest('button')) return; P.set(e.pointerId, xy(e)); try { root.setPointerCapture(e.pointerId); } catch (x) { /* gone */ } if (P.size === 1) { far = false; start = xy(e); const f = onFloor(start); grab = f && state === 'stand' ? [me.x - f[0], me.z - f[2]] : null; } else { far = true; tw = two(); } };
    root.onpointermove = e => { if (!P.has(e.pointerId)) return; const q = xy(e); if (!far && Math.hypot(q[0] - start[0], q[1] - start[1]) < 10) return; far = true; P.set(e.pointerId, q); if (state !== 'stand') return; if (P.size === 2) { const a = two(), d = ((a - tw + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; tw = a; me.r += d / RAD; return; } const f = grab && onFloor(q); if (f) { me.x = f[0] + grab[0]; me.z = f[2] + grab[1]; anchor = null; } };
    root.onpointerup = root.onpointercancel = e => { if (!P.delete(e.pointerId)) return; if (P.size) { tw = 0; grab = null; return; } if (state === 'stand' && far) { pin(); note = performance.now() + 100; } else if (!far && e.type === 'pointerup' && (state === 'aim' || state === 'stand')) { const f = onFloor(xy(e)); if (f) stand(f[0], f[2]); } };

    const frame = (now, f) => {
      if (over) return; xr.requestAnimationFrame(frame); frameNow = f; const L = xr.renderState.baseLayer, pose = f.getViewerPose(ref), gl = p.gl; if (!pose) { if (++lost > 45 && state !== 'sorry') tell('ar_look'); return; } if (lost > 45) go(state); lost = 0;
      eye = [pose.transform.position.x, pose.transform.position.y, pose.transform.position.z]; floor.body(pose.transform.matrix, performance.now(), ((screen.orientation && screen.orientation.angle) ?? window.orientation) || 0); if (pose.views[0]) floor.depth(f, pose.views[0], now); for (const s of src) for (const h of f.getHitTestResults(s)) { const q = h.getPose(ref); if (q && q.transform.matrix[5] > 0.94 && eye[1] - q.transform.matrix[13] > 0.25) floor.add(q.transform.matrix[13], now); }
      if (f.detectedPlanes) for (const q of f.detectedPlanes) if (q.orientation === 'horizontal') { const s = f.getPose(q.planeSpace, ref), b = q.polygon.reduce((o, v) => [Math.min(o[0], v.x), Math.max(o[1], v.x), Math.min(o[2], v.z), Math.max(o[3], v.z)], [9, -9, 9, -9]); if (s && (b[1] - b[0]) * (b[3] - b[2]) > 0.4 && eye[1] - s.transform.matrix[13] > 0.25) floor.add(s.transform.matrix[13], now); }
      const best = floor.y, wait = performance.now() - since;
      if (state === 'look') { if (best !== null) go('ask'); else if (wait > 6000 && performance.now() > quiet) { main.disabled = false; tell('ar_dark'); } }
      if (state === 'ask') { const low = eye[1] - best < 0.75; main.disabled = low && wait < 4000; tell(low ? 'ar_table' : 'ar_isfloor'); }
      if ((state === 'aim' || state === 'stand') && best !== null && best < Y - 0.08) { Y = best; tell('ar_high'); note = performance.now() + 3500; anchor = null; } // it was a table after all
      if (note && performance.now() > note) { note = 0; if (state === 'stand') tell('ar_about'); else if (state === 'aim') tell('ar_tap'); } else if (state === 'stand' && !note && wait > 7000) tell('ar_about');
      if (anchor && !P.size) { const a = f.getPose(anchor.a.anchorSpace, ref); if (a) { me.x = a.transform.position.x; me.z = a.transform.position.z; if (Math.abs(a.transform.position.y - Y) < 0.06) Y = a.transform.position.y; } }
      const y = state === 'ask' ? best : Y; pose.views.forEach((v, i) => {
        if (v.requestViewportScale && v.recommendedViewportScale) v.requestViewportScale(v.recommendedViewportScale); const o = L.getViewport(v), V = mul(v.projectionMatrix, v.transform.inverse.matrix); if (!i) VP = V;
        const r = rayFrom(V, 0, 0), k = y === null ? -1 : (y - r.o[1]) / r.d[1]; spot = k > 0.2 && k < 9 ? [r.o[0] + r.d[0] * k, y, r.o[2] + r.d[2] * k] : null; if (state === 'aim') { main.disabled = !spot; if (spot) { me.x = spot[0]; me.z = spot[2]; face(); } }
        const at = (x, z, a) => { const c = Math.cos(a * RAD) * 0.01, s = Math.sin(a * RAD) * 0.01; return mul(V, [c, 0, s, 0, 0, 0.01, 0, 0, -s, 0, c, 0, x, y, z, 1]); }, show = state === 'stand' || (state === 'aim' && spot);
        if (show) { const c = Math.cos(me.r * RAD), s = Math.sin(me.r * RAD), dx = (eye[0] - me.x) * 100, dz = (eye[2] - me.z) * 100; p.draw({ M: at(me.x, me.z, me.r), eye: [dx * c + dz * s, (eye[1] - y) * 100, -dx * s + dz * c], x: o.x, y: o.y, w: o.width, h: o.height, fb: L.framebuffer, photo: { shadow: 0.72 }, tapes: list, clear: !i }); }
        else { gl.bindFramebuffer(gl.FRAMEBUFFER, L.framebuffer); gl.viewport(o.x, o.y, o.width, o.height); gl.clearColor(0, 0, 0, 0); if (!i) gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
        if (spot && state !== 'stand' && y !== null) { gl.bindFramebuffer(gl.FRAMEBUFFER, L.framebuffer); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); const q = state === 'ask' ? 34 : 14; ring = p.paint('ring', circle); p.strip(at(spot[0], spot[2], 0), [[-q, 0.3, -q], [q, 0.3, -q], [q, 0.3, q], [-q, 0.3, q]], { k: 3, a: 1, tex: ring }); }
      });
    };
    go('look'); ask.then(async s => {
      xr = s; if (over) { s.end(); return; } s.addEventListener('end', end); const cv = document.createElement('canvas'); p = new Painter(cv, { bare: true, plain: true, keep: true, context: { xrCompatible: true } }); try { if (p.gl.makeXRCompatible) await p.gl.makeXRCompatible(); } catch (e) { /* the context was already asked for that way */ } const m = Math.max(it.w, it.d) / 2 + 70; p.setRoom({ poly: [[-m, -m], [m, -m], [m, m], [-m, m]], h: 270, openings: [], items: [], style: room && room.style }); p.setItems([it], new Map([[it.id, { x: 0, y: 0, r: 0, k: 1, lift: 0 }]]));
      s.updateRenderState({ baseLayer: new XRWebGLLayer(s, p.gl, { alpha: true, antialias: true }), depthNear: 0.05, depthFar: 40 }); ref = await s.requestReferenceSpace('local'); const view = await s.requestReferenceSpace('viewer'); src = [await s.requestHitTestSource({ space: view }), ...await probes(s, view)]; s.requestAnimationFrame(frame);
    }).catch(e => { if (over) return; go('sorry'); tell(e && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'ar_denied' : 'ar_failed'); if (xr) { const s = xr; xr = null; s.removeEventListener('end', end); s.end().catch(() => {}); } });
  });
}
/* the found floor: a ring of measuring tape */
function circle() { const n = 256, c = el('canvas', '', { width: n, height: n }), x = c.getContext('2d'); x.translate(n / 2, n / 2); x.lineWidth = 30; x.strokeStyle = TAPE; x.beginPath(); x.arc(0, 0, 104, 0, 7); x.stroke(); x.lineWidth = 3; x.strokeStyle = INK; for (const r of [89, 119]) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } x.fillStyle = INK; for (let i = 0; i < 48; i++) { x.save(); x.rotate(i * Math.PI / 24); x.fillRect(-1.5, i % 4 ? 107 : 99, 3, i % 4 ? 11 : 19); x.restore(); } x.fillStyle = TAPE; x.beginPath(); x.arc(0, 0, 9, 0, 7); x.fill(); x.stroke(); return c; }
