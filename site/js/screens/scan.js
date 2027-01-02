import { allowModels, modelsAllowed } from '../model-access.js';
/* Turn round once and the room measures itself: the page before the camera, the layer over the camera, and the moment after it.
   The eyes, the round of places and the work on the pictures are in js/scan.js; the outline in js/scan-geo.js; the finished room in js/scan-room.js. Ends with A.got(draft).
   Pictures are taken by themselves: when the phone looks near an open place and is calm. */
import { S } from '../store.js';
import { t, addWords, one, metresUnit } from '../words.js';
import { $, h, add, btn } from '../dom.js';
import { unit } from '../units.js';
import { buzz } from '../plan.js';
import { NUM } from '../draw.js';
import { stage, unstage } from '../start-kit.js';
import { css } from '../three/base.js';
import { words as aimWords } from '../words-aim.js';
import { words } from '../words-scan.js';
import { able, Eye, Round, Work, again as same, lens } from '../scan.js';
import { keepLens } from '../cam.js';

addWords(words); addWords(aimWords);
export const ADDRESS = 'https://pithami.pages.dev/#scan';
const RAD = Math.PI / 180, hyp = Math.hypot, clock = () => performance.now(), wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), CALM = { hold: 10, ar: 20 }, ENOUGH = 0.7;
let glass = 1, A = null, el = null, can = null, why = '', raf = 0, work = null, live = null, busy = false, bar = null, B = null;
/* the look of the layer has to be there before the camera opens */
export const ready = Promise.all([css(), new Promise(r => { if ($('#sccss')) { r(); return; } document.head.append(h('link', { rel: 'stylesheet', href: 'scan.css', id: 'sccss', on: { load: r, error: r } })); })]);
able().then(c => { can = c; if (A && S.screen === 'scan' && !live && !busy) draw(); });

/* ================= the page before the camera ================= */
/* A room cut open, somebody in the middle with the phone before the eyes, an arrow round the feet; where the arrow has been, the edges of the room are taped. u: 0 to 1, once round */
function scene(B, u) {
  const c = B.c, W = B.W, H = B.H, dark = A.dark, L = 420, D = 420, Z = 265, C = Math.cos(Math.PI / 6), s = Math.min((W - 24) / ((L + D) * C), (H - 20) / ((L + D) / 2 + Z)), x0 = W / 2 + (D - L) * C * s / 2, y0 = (H - ((L + D) / 2 + Z) * s) / 2 + Z * s, P = (x, y, z = 0) => [x0 + (x - y) * C * s, y0 + (x + y) / 2 * s - z * s];
  const ink = dark ? '#CFE2DC' : '#17332F', K = dark ? { floor: '#2C3A36', a: '#22322E', b: '#1C2B28', rug: '#3B4B45', wood: '#5A4A3A', glass: '#33505A', soft: '#40605A', skin: '#D9A788', hair: '#0F1917', shirt: '#D9775B', legs: '#7FA39A', phone: '#0B1211' } : { floor: '#FCF6EC', a: '#EDF5F1', b: '#DDEAE4', rug: '#EFE1C6', wood: '#C99C6B', glass: '#BFE0F2', soft: '#7FAFA3', skin: '#E9B999', hair: '#3A2A22', shirt: '#E07B5C', legs: '#27433F', phone: '#14302D' };
  const poly = (Q, fill, line, w = 2) => { c.beginPath(); Q.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](p[0], p[1])); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.strokeStyle = line; c.lineWidth = w; c.stroke(); } }, thick = Math.max(2, 5 * s);
  c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); c.clearRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
  poly([P(0, 0), P(L, 0), P(L, D), P(0, D)], K.floor); poly([P(0, 0), P(0, D), P(0, D, Z), P(0, 0, Z)], K.a); poly([P(0, 0), P(L, 0), P(L, 0, Z), P(0, 0, Z)], K.b);
  poly([P(150, 0, 95), P(300, 0, 95), P(300, 0, 215), P(150, 0, 215)], K.glass, ink, thick * 0.5); c.beginPath(); c.moveTo(...P(225, 0, 95)); c.lineTo(...P(225, 0, 215)); c.stroke(); poly([P(0, 235), P(0, 325), P(0, 325, 205), P(0, 235, 205)], K.wood, ink, thick * 0.5); c.beginPath(); c.arc(...P(0, 250, 100), Math.max(1.5, 4 * s), 0, 7); c.fillStyle = ink; c.fill();
  const edges = () => { c.strokeStyle = ink; c.lineWidth = thick; c.beginPath(); c.moveTo(...P(0, D, Z)); c.lineTo(...P(0, D)); c.lineTo(...P(0, 0)); c.lineTo(...P(L, 0)); c.lineTo(...P(L, 0, Z)); c.lineTo(...P(0, 0, Z)); c.closePath(); c.moveTo(...P(0, 0)); c.lineTo(...P(0, 0, Z)); c.moveTo(...P(0, D)); c.lineTo(...P(L, D)); c.lineTo(...P(L, 0)); c.stroke(); };
  edges(); const box = (x, y, w, d, z, col) => { const m = (a, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, parseInt(a.slice(i, i + 2), 16) * k | 0)).toString(16).padStart(2, '0')).join(''); poly([P(x, y + d), P(x + w, y + d), P(x + w, y + d, z), P(x, y + d, z)], m(col, 0.86), ink, 1.5); poly([P(x + w, y), P(x + w, y + d), P(x + w, y + d, z), P(x + w, y, z)], m(col, 0.74), ink, 1.5); poly([P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)], col, ink, 1.5); };
  box(14, 40, 78, 160, 42, K.soft); box(14, 40, 26, 160, 78, K.soft);
  /* the tape: along the floor and along the ceiling, as far as the turn has come */
  const M = [L / 2, D / 2], from = -Math.PI * 0.75, rim = a => { const x = Math.cos(a), y = Math.sin(a), k = Math.min((L / 2) / Math.abs(x || 1e-9), (D / 2) / Math.abs(y || 1e-9)); return [M[0] + x * k, M[1] + y * k]; }, lay = (z, only) => { c.beginPath(); let on = false; for (let i = 0; i <= 120 * u; i++) { const a = from + i / 120 * 2 * Math.PI, p = rim(a); if (only && p[0] > 2 && p[1] > 2) { on = false; continue; } c[on ? 'lineTo' : 'moveTo'](...P(p[0], p[1], z)); on = true; } c.strokeStyle = ink; c.lineWidth = Math.max(6, 15 * s); c.stroke(); c.strokeStyle = '#FFCE1F'; c.lineWidth = Math.max(4, 11 * s); c.stroke(); }; if (u > 0.01) { lay(0, false); lay(Z, true); }
  /* the arrow round the feet */
  const r = 112, ring = a => P(M[0] + Math.cos(a) * r, M[1] + Math.sin(a) * r), a0 = Math.PI * 0.18, a1 = a0 + Math.PI * 1.62; c.beginPath(); for (let i = 0; i <= 60; i++) c[i ? 'lineTo' : 'moveTo'](...ring(a0 + (a1 - a0) * i / 60)); const e = ring(a1), q = ring(a1 - 0.3), an = Math.atan2(e[1] - q[1], e[0] - q[0]), hd = Math.max(9, 22 * s), tip = [e[0] + Math.cos(an) * hd * 0.5, e[1] + Math.sin(an) * hd * 0.5]; c.moveTo(tip[0] - Math.cos(an - 0.62) * hd, tip[1] - Math.sin(an - 0.62) * hd); c.lineTo(...tip); c.lineTo(tip[0] - Math.cos(an + 0.62) * hd, tip[1] - Math.sin(an + 0.62) * hd); c.strokeStyle = ink; c.lineWidth = Math.max(4, 9 * s); c.stroke();
  /* somebody who holds the phone upright before the eyes, seen from the side */
  const o = P(M[0] + 14, M[1] + 14), k = Math.max(s, 0.42) * 1.32, X = v => o[0] + v * k, Y = v => o[1] - v * k, limb = (Q, w, col) => { c.beginPath(); Q.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](X(p[0]), Y(p[1]))); c.strokeStyle = col; c.lineWidth = w * k; c.stroke(); };
  c.fillStyle = dark ? 'rgba(0,0,0,.35)' : 'rgba(20,48,45,.16)'; c.beginPath(); c.ellipse(X(2), Y(0), 34 * k, 15 * k, 0, 0, 7); c.fill();
  limb([[-7, 84], [-10, 44], [-9, 5], [1, 4]], 15, K.legs); limb([[6, 84], [9, 44], [8, 3], [18, 2]], 15, K.legs); limb([[-2, 126], [0, 92]], 34, K.shirt); limb([[0, 140], [0, 150]], 9, K.skin); c.fillStyle = K.skin; c.beginPath(); c.arc(X(3), Y(163), 14.5 * k, 0, 7); c.fill(); c.fillStyle = K.hair; c.beginPath(); c.arc(X(0), Y(166), 15.5 * k, Math.PI * 0.62, Math.PI * 1.86); c.closePath(); c.fill();
  limb([[-1, 134], [15, 116], [41, 143]], 11, K.shirt); limb([[33, 135], [43, 147]], 10, K.skin); c.save(); c.translate(X(47), Y(160)); c.beginPath(); c.roundRect ? c.roundRect(-3.5 * k, -17 * k, 7 * k, 34 * k, 2.5 * k) : c.rect(-3.5 * k, -17 * k, 7 * k, 34 * k); c.fillStyle = K.phone; c.fill(); c.strokeStyle = dark ? '#CFE2DC' : '#FFFFFF'; c.lineWidth = 1; c.stroke(); c.restore();
}
function show() { // once round when the page opens, then twice more; still with "less motion"
  cancelAnimationFrame(raf); const B = stage('sc-first', () => scene(B, 1)); B.el.setAttribute('role', 'img'); B.el.setAttribute('aria-label', t('sc_pic')); if (A.calm) { scene(B, 1); return; } const t0 = clock(), step = () => { if (S.screen !== 'scan' || !B.el.isConnected || !B.el.classList.contains('sc-first')) return; const n = Math.max(0, clock() - t0 - 500) / 4200, k = n % 1; scene(B, n >= 3 ? 1 : Math.min(1, k * 1.25)); if (n < 3) raf = requestAnimationFrame(step); }; scene(B, 0); raf = requestAnimationFrame(step);
}
async function code() { // the address for the phone
  cancelAnimationFrame(raf); const B = stage('am-code sc-code', () => { }), cv = h('canvas', { cls: 'qr', role: 'img', 'aria-label': t('sc_qr') }); try { const { drawQr } = await import('../qr.js'); drawQr(cv, ADDRESS, { px: 560 }); } catch (e) { console.warn(e); return; } if (B.el.isConnected && B.el.classList.contains('sc-code')) B.over.replaceChildren(cv, h('p', null, ADDRESS.slice(8)));
}
/* the nets are fetched while somebody reads; on a connection that is counted only after the tap */
const counted = () => !modelsAllowed();
function fetchNets(tap) { if (!work) work = new Work(can.ar ? 'ar' : 'hold', changed); if (tap || !counted()) work.open(); else if (work.load.mb === null && !work.asked) { work.asked = true; import('../brain.js').then(m => (m.brain || m.default).size()).then(mb => { if (work) { work.load.mb = mb; changed(); } }).catch(() => { }); } }
function progress() { // what still comes down, in megabytes, as long as something does
  if (!bar || !work) return; const L = work.load, mb = L.mb || 0, on = mb >= 0.5 && !L.ready; bar.classList.toggle('on', on); if (!on) return; const all = Math.round(mb), part = L.part, text = L.on || part ? t('sc_load', { a: Math.round(mb * part), b: all }) : t('sc_ask', { b: all }); if (bar.firstChild.textContent !== text) bar.firstChild.textContent = text; bar.style.setProperty('--p', part);
}
const other = first => [btn(t('am_takePhoto'), () => A.go('snap'), first || 'soft', 'camera'), h('div', { cls: 'sc-ways' }, can && can.hold ? btn(t('sc_aim'), () => A.go('aim'), 'soft') : null, btn(t('am_type'), () => A.go('size'), 'soft'))];
function draw() {
  if (live) return; /* the phone was turned on its side: the layer goes on */ el.replaceChildren(); bar = null; if (busy) { moment(); return; } if (!can) { A.head({ word: t('sc_h'), sub: '\u00a0' }); show(); return; }
  const old = work && work.load.why === 'old', bad = why || (old ? 'old' : !can.hand ? 'desk' : !can.ar && !can.hold ? (can.cam ? 'noSensor' : 'noCamera') : '');
  if (bad && bad !== 'cut' && bad !== 'walls' && bad !== 'net') { /* not with this device, or it was refused: one sentence and other ways on */
    const w = { desk: ['am_h3', 'am_s3'], denied: ['am_h4', 'am_s4'], noCamera: ['am_h5', 'am_s5'], noSensor: ['am_h6', 'am_s6'], old: ['sc_h_old', 'am_s5'], failed: ['am_h7', 'am_s5'] }[bad] || ['am_h7', 'am_s5']; A.head({ word: t(w[0]), sub: t(w[1]) }); if (bad === 'desk') code(); else show(); add(el, ...(/^(denied|failed)$/.test(bad) ? [btn(t('am_again'), begin, 'main'), h('div', { cls: 'sc-ways' }, btn(t('am_takePhoto'), () => A.go('snap'), 'soft', 'camera'), btn(t('am_type'), () => A.go('size'), 'soft'))] : other('main'))); return;
  }
  if (bad === 'net') { const mine = work && work.F.length; A.head({ word: t('sc_h_net'), sub: t(mine ? 'sc_s_net2' : 'sc_s_net') }); show(); add(el, btn(t('am_again'), () => { why = ''; work.open(); if (mine) after(); else draw(); }, 'main'), h('div', { cls: 'sc-ways' }, btn(t('am_type'), () => A.go('size'), 'soft'))); return; }
  fetchNets(); const again = bad === 'walls' ? ['sc_h_bad', 'sc_s_bad'] : bad === 'cut' ? ['sc_h_cut', 'sc_s_cut'] : null; A.head({ word: t(again ? again[0] : 'sc_h'), sub: t(again ? again[1] : 'sc_s') }); show(); bar = h('p', { cls: 'sc-load', role: 'status' }, h('span'), h('i', { 'aria-hidden': 'true' }));
  add(el, h('p', { cls: 'am-hint sc-note' }, t('sc_private')), bar, btn(t('sc_go'), begin, 'main'), btn(t('manualSize'),()=>A.go('size'),'soft'), again ? h('div', { cls: 'sc-ways' }, btn(t('am_takePhoto'), () => A.go('snap'), 'soft', 'camera'), can.hold ? btn(t('sc_aim'), () => A.go('aim'), 'soft') : null) : null); progress();
}
/* something changed in the work */
function changed() { if (live) { live.fresh = true; return; } if (busy) moment(); else if (work && work.load.why === 'old' && S.screen === 'scan' && !why) draw(); else progress(); }

/* ================= over the camera ================= */
/* straight in the tap: nothing may be awaited before eye.start() */
function begin() {
  if (!modelsAllowed() && work?.load.mb !== 0) {
    if (!confirm(t('allowNets'))) { A.go('size'); return; }
    allowModels();
  }
  why = ''; if (work) work.clear(); const way = can.ar ? 'ar' : 'hold'; open(way); fetchNets(true); }
function open(way) {
  if (!work) work = new Work(way, changed); work.way = way; const l = live = layer(way); l.promise.then(r => {
    if (live === l) live = null; if (S.screen !== 'scan') return; if (r.why === 'done') { after(); return; }
    if (way === 'ar' && /^(failed|denied)$/.test(r.why) && can.hold && !work.F.length) { open('hold'); return; } // no pictures out of the real room: camera and sensor do it too
    why = r.why === 'closed' ? '' : r.why; draw(); });
}
function layer(way) {
  const ar = way === 'ar', root = h('div', { cls: 'x-root sc', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('sc_title'), 'data-way': way, 'data-step': 'open' }), say = h('p', { cls: 'sc-say', role: 'status', 'aria-live': 'polite' }, t('sc_open')), b = (word, click, cls = '') => h('button', { type: 'button', cls: 'x-btn ' + cls, on: { click } }, word), stop = b(t('sc_pause'), () => pause(true), 'sc-pause'), ring = h('div', { cls: 'sc-ring', 'aria-hidden': 'true' }), arrow = h('div', { cls: 'sc-arrow', 'aria-hidden': 'true' }), sky = h('div', { cls: 'sc-sky', 'aria-hidden': 'true' }), map = h('canvas', { cls: 'sc-map', role: 'img', 'aria-label': t('sc_map') }), count = h('p', { cls: 'sc-n' }), enough = b(t('sc_enough'), () => close('done'), 'main sc-enough'), card = h('div', { cls: 'sc-card' }), pane = h('div', { cls: 'sc-pane' }, map, count); enough.hidden = true; card.hidden = true;
  root.append(sky, ring, arrow, h('div', { cls: 'sc-top' }, say), stop, pane, enough, card); document.body.append(root); const app = $('#app'); if (app) app.inert = true;
  const eye = new Eye[way](root), asked = eye.start(); /* nothing was awaited up to here */
  let over = false, on = false, held = false, taking = false, round = null, inside = 0, quick = 0, dim = 0, lostAt = 0, link = null, line = { k: 'sc_open', t: 0 }, low = false, drawn = 0, W2 = null, ids = [], done, spin = 0, big = 0; const promise = new Promise(r => { done = r; }), dots = [];
  /* one sentence at a time; it stays long enough to be read */
  const tell = (k, now, must) => { if (line.k === k || !must && now - line.t < (line.min || 900)) return; line = { k, t: now, min: k === 'sc_low' || k === 'sc_found' ? 2600 : k === 'sc_dark' || k === 'sc_flat' ? 1600 : 900 }; say.textContent = t(k); };

  /* --- with every picture of the camera --- */
  eye.tick = q => {
    if (over || !on) return; const now = clock(); paintDots(q); if (now - drawn > 32) { drawn = now; sketch(q); } if (held) return;
    if (!q) { if (!lostAt) lostAt = now; if (now - lostAt > 900) tell(ar ? 'sc_lost' : 'sc_open', now); inside = 0; return; } lostAt = 0;
    if (Math.abs(q.el) > 58 * RAD) { inside = 0; tell('sc_flat', now, true); return; }
    if (link) { find(q, now); return; } if (!round) round = new Round(eye.view.fx, q.yaw);
    if (q.speed > 60) { if (!quick) quick = now; if (now - quick > 450) { tell('sc_fast', now, true); return; } } else quick = 0;
    const was = round.row, to = round.next(q), near = round.near(q); if (!to) return; if (round.row === 1 && was === 0 && !low) { low = true; tell('sc_low', now, true); }
    if (near) { if (!inside) inside = now; if (!taking && (q.speed < CALM[way] || now - inside > 1100 && q.speed < 2 * CALM[way])) shoot(near, now); else if (!taking && now - inside > 260) tell('sc_hold', now); return; } inside = 0;
    if (now - dim < 2500) return; const dy = wrap(to.yaw - q.yaw), de = to.el - q.el; tell(!ids.length ? 'sc_dot' : Math.abs(dy) > 12 * RAD ? (dy > 0 ? 'sc_right' : 'sc_left') : Math.abs(de) > 8 * RAD ? (de > 0 ? 'sc_up' : 'sc_down') : 'sc_dot', now);
  };
  async function shoot(place, now) {
    taking = true; let p = null; try { p = await eye.take(); } catch (e) { console.warn(e); } if (over) return; if (!p) { taking = false; return; }
    if (p.light < 16 || p.light < 30 && now - dim > 6000) { dim = clock(); tell('sc_dark', dim, true); if (p.light < 16) { p.img.width = 0; setTimeout(() => { taking = false; }, 700); return; } }
    if (round.near({ yaw: Math.atan2(p.R[2], p.R[5]), el: Math.asin(p.R[8]) }) !== place) { p.img.width = 0; taking = false; return; } // the phone went on in the meantime
    work.places = round.all; const id = work.add(p); ids.push(id); round.mark(place, id); inside = 0; buzz(14); root.classList.add('took'); setTimeout(() => root.classList.remove('took'), 420); counts(); if (round.done === round.all) { setTimeout(() => close('done'), 500); return; } setTimeout(() => { taking = false; }, ar ? 120 : 220);
  }
  const counts = () => { count.textContent = round ? t('sc_count', { n: round.done, all: round.all }) : ''; const e = !!round && round.part >= ENOUGH && !held; if (enough.hidden === e) { enough.hidden = !e; } };

  /* --- after a sleep the phone may count its turn from somewhere else: something already shown is looked at again --- */
  async function find(q, now) {
    tell('sc_find', now, true); if (taking || q.speed > CALM.hold || now - link.t < 450) return; taking = true; link.t = now; const p = eye.take(), r = p && same(work.F, p); if (p) p.img.width = 0; taking = false; if (!r) { if (now - link.since > 14000 && card.hidden) pause(true); return; }
    eye.by += r.by; eye.T.clear(); const near = work.F.reduce((b, f) => { const d = Math.abs(wrap(Math.atan2(f.R[2], f.R[5]) - q.yaw - r.by)); return d < b[0] ? [d, f] : b; }, [9, null])[1]; if (near) eye.T.turned = near.turned + wrap(q.yaw + r.by - Math.atan2(near.R[2], near.R[5])); link = null; round.to = null; tell('sc_found', now, true); buzz(14);
  }
  const wake = () => { if (over || !on || ar || document.visibilityState !== 'visible') return; inside = 0; taking = false; if (ids.length) link = { t: 0, since: clock() }; else round = null; eye.again(); };
  eye.jumped = () => { if (over || !on || !ids.length) { round = null; return; } if (round.part >= ENOUGH) close('done'); else close('cut'); }; // the room was learned anew: old and new pictures no longer fit together
  eye.grounded = () => work.mend(f => { if (f.raw) f.p = eye.above(f.raw); });
  eye.gone = r => { if (r === 'closed' && round && round.part >= ENOUGH) close('done'); else close(r === 'closed' && ids.length ? 'cut' : r); };

  /* --- pause --- */
  function pause(v) {
    held = v; card.hidden = !v; root.classList.toggle('held', v); counts(); if (!v) { inside = 0; if (link) link.since = clock(); stop.focus({ preventScroll: true }); return; }
    const L = [h('h2', null, t('sc_paused')), b(t('sc_goon'), () => pause(false), 'main'), ids.length ? b(t('sc_back'), () => { const id = ids.pop(); work.drop(id); round.drop(id); pause(true); }) : null, ids.length ? b(t('sc_fresh'), () => { for (const id of ids) work.drop(id); ids = []; round = null; low = false; link = null; pause(false); counts(); }) : null, b(t('sc_out'), () => close('closed'))]; card.replaceChildren(...L.filter(Boolean)); card.querySelector('.main').focus({ preventScroll: true });
  }

  /* --- the dots in the room, the arrow at the ring --- */
  function paintDots(q) {
    const W = innerWidth, H = innerHeight, V = eye.view, s = ar ? 0 : Math.max(W / V.w, H / V.h), fx = ar ? V.fx * W : V.fx * V.w * s, fy = ar ? V.fy * H : V.fy * V.h * s, ox = ar ? (V.ox || 0) * W : 0, oy = ar ? (V.oy || 0) * H : 0; if (big !== Math.round(fy)) { big = Math.round(fy); root.style.setProperty('--ring', Math.round(Math.max(92, Math.min(150, 2 * Math.tan(7 * RAD) * fy))) + 'px'); }
    const L = q && round && !held && !link ? round.L : [], R = q && q.R; let away = null;
    L.forEach((p, i) => { const e = dots[i] || (dots[i] = sky.appendChild(h('i'))), ce = Math.cos(p.el), x = Math.sin(p.yaw) * ce, y = Math.cos(p.yaw) * ce, z = Math.sin(p.el), a = R[0] * x + R[3] * y + R[6] * z, u = R[1] * x + R[4] * y + R[7] * z, c = R[2] * x + R[5] * y + R[8] * z, px = c > 0.15 ? W / 2 + fx * a / c - ox : -999, py = c > 0.15 ? H / 2 - fy * u / c + oy : -999, to = round.to === p, see = px > -30 && px < W + 30 && py > -30 && py < H + 30; if (to) away = { a, u, c, x: px - W / 2, y: py - H / 2 }; e.className = p.id ? 'done' : to ? 'to' : ''; e.style.transform = see ? `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)` : 'translate(-99px,-99px)'; });
    for (let i = L.length; i < dots.length; i++) dots[i].style.transform = 'translate(-99px,-99px)'; const r = Math.max(46, Math.min(75, Math.tan(7 * RAD) * fy)), far = away && (away.c < 0.15 || hyp(away.x, away.y) > r + 26); arrow.classList.toggle('on', !!far); if (far) { const an = away.c < 0.15 ? (away.a > 0 ? 0 : Math.PI) : Math.atan2(-away.u, away.a); arrow.style.transform = `rotate(${an}rad) translateX(${r + 24}px)`; } ring.classList.toggle('in', !!away && !far && !!inside);
  }

  /* --- the round map: two rings of what is done (outside up, inside down), in the middle the room as it grows. The way you look is always up --- */
  function sketch(q) {
    const W = map.clientWidth; if (!W) return; const k = Math.min(3, devicePixelRatio || 1); const px = Math.round(W * k); if (map.width !== px || map.height !== px) map.width = map.height = px; const c = map.getContext('2d'), m = W / 2, st = W2 || (W2 = getComputedStyle(root)), ink = st.getPropertyValue('--x-ink').trim() || '#16130A', paper = st.getPropertyValue('--x-sheet').trim() || '#fff', soft = st.getPropertyValue('--x-line').trim() || '#ccc'; if (q) spin = q.yaw; const at = a => a - spin - Math.PI / 2;
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, W); c.beginPath(); c.arc(m, m, m - 1, 0, 7); c.fillStyle = paper; c.fill(); c.lineCap = 'butt'; const w = Math.max(6, W * 0.062);
    if (round) for (const p of round.L) { const r = m - 3 - w / 2 - p.row * (w + 3), a = at(p.yaw), g = round.step / 2 - 1.6 / r; c.beginPath(); c.arc(m, m, r, a - g, a + g); if (p.id) { c.strokeStyle = ink; c.lineWidth = w; c.stroke(); c.beginPath(); c.arc(m, m, r, a - g + 1.4 / r, a + g - 1.4 / r); c.strokeStyle = '#FFCE1F'; c.lineWidth = w - 2.8; c.stroke(); } else { c.strokeStyle = round.to === p ? ink : soft; c.lineWidth = w - 2; c.stroke(); } }
    const in2 = m - 3 - 2 * w - 9, half = Math.atan(0.5 / eye.view.fx); c.beginPath(); c.moveTo(m, m); c.arc(m, m, in2, -Math.PI / 2 - half, -Math.PI / 2 + half); c.closePath(); c.fillStyle = 'rgba(255,206,31,.38)'; c.fill();
    plan(c, m, m, in2 - 2, work.plan, spin, ink, k); c.beginPath(); c.arc(m, m, 4.5, 0, 7); c.fillStyle = ink; c.fill(); if (live && live.fresh) { live.fresh = false; counts(); const p = work.plan, s = sizeOf(p); if (s) count.dataset.size = s; else delete count.dataset.size; }
  }

  function close(r) { if (over) return; over = true; work.known = ar && eye.Y !== null; work.proof = { way: eye.way, ...eye.proof }; eye.end(); document.removeEventListener('visibilitychange', wake); removeEventListener('resize', turned); root.remove(); if (app) app.inert = false; if (r === 'closed' || r === 'cut') { for (const id of ids) work.drop(id); } done({ why: r }); }
  const turned = () => { big = 0; W2 = null; };
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); if (held) pause(false); else pause(true); } else if (e.key === 'Tab') { const L = [...root.querySelectorAll('button')].filter(q => q.getClientRects().length), i = L.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === L.length - 1) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } } });
  document.addEventListener('visibilitychange', wake); addEventListener('resize', turned); stop.focus({ preventScroll: true }); counts();
  asked.then(() => { if (over) return; on = true; root.dataset.step = 'on'; line = { k: '', t: 0 }; }).catch(e => { if (!over) close(/^(denied|noCamera|noSensor|failed)$/.test(e && e.message) ? e.message : (console.warn(e), 'failed')); });
  return { promise, close, eye, root, get round() { return round; }, get ids() { return ids; }, fresh: true };
}

/* ================= the room as far as it is known ================= */
/* spin: what is up on the drawing (radians, clockwise from the start) */
function plan(c, x, y, r, P, spin, ink, dpr, large) {
  if (!P || !P.pts) return; const good = P.ok && P.cover > 0.5, Q = good ? P.poly.flat() : P.pts; if (Q.length < 8) return; const D = []; for (let i = 0; i < Q.length; i += 2) D.push(hyp(Q[i], Q[i + 1])); D.sort((a, b) => a - b); const far = Math.max(150, good ? D[D.length - 1] : D[D.length * 0.92 | 0]), s = r / (far * 1.04), co = Math.cos(spin), si = Math.sin(spin), at = (a, b) => [x + (a * co - b * si) * s, y - (a * si + b * co) * s]; c.lineCap = c.lineJoin = 'round';
  if (good) { c.beginPath(); P.poly.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...at(p[0], p[1]))); c.closePath(); c.fillStyle = 'rgba(255,206,31,.22)'; c.fill(); P.poly.forEach((p, i) => { const q = P.poly[(i + 1) % P.poly.length]; c.beginPath(); c.moveTo(...at(p[0], p[1])); c.lineTo(...at(q[0], q[1])); c.setLineDash(P.seen[i] ? [] : [4, 6]); c.strokeStyle = ink; c.lineWidth = large ? 6 : 3; c.stroke(); }); c.setLineDash([]); return; }
  c.fillStyle = ink; c.globalAlpha = 0.55; const d = large ? 2.4 : 1.3; for (let i = 0; i < P.pts.length; i += 2) { const p = at(P.pts[i], P.pts[i + 1]); if (hyp(p[0] - x, p[1] - y) > r + 1) continue; c.fillRect(p[0] - d / 2, p[1] - d / 2, d, d); } c.globalAlpha = 1;
}
/* about how large: only when nearly the whole way round was seen, and only as exact as it is */
function sizeOf(P) { if (!P || !P.ok || P.cover < 0.8) return ''; let best = null; const n = P.poly.length; for (let i = 0; i < n; i++) { const a = P.poly[i], b = P.poly[(i + 1) % n], l = hyp(b[0] - a[0], b[1] - a[1]); if (!best || l > best[0]) best = [l, (b[0] - a[0]) / l, (b[1] - a[1]) / l]; } const u = P.poly.map(p => p[0] * best[1] + p[1] * best[2]), v = P.poly.map(p => p[0] * best[2] - p[1] * best[1]), a = Math.max(...u) - Math.min(...u), b = Math.max(...v) - Math.min(...v), ft = unit() === 'ft', f = q => ft ? metresUnit(Math.round(q / 30.48) * 30.48).trim() : one(q / 100); return '≈ ' + f(a) + ' × ' + f(b) + (ft ? '' : ' ' + t('m')); }

/* ================= after the last picture ================= */
async function after() {
  busy = true; const w = work; draw(); try {
    if (!w.load.ready && !w.load.on && !w.opening) w.open(); const fail = new Promise((_, no) => { w.trouble = no; }); await Promise.race([w.all(), fail]); w.trouble = null; if (work !== w || !busy) return; if (!w.F.length) throw Object.assign(new Error('walls'), { why: 'walls' });
    w.last = true; moment(); await new Promise(r => setTimeout(r, 40)); const draft = await room(w); if (work !== w || !busy) return; busy = false; if (!draft) { why = 'walls'; draw(); return; } draft.proof = w.proof || null; finish(); /* the lines of a whole turn fit each other to 3 in 100, the room only to 7: all of them are off the same way */ if (draft.sides) for (const s of draft.sides) if (s.seen) s.err = Math.max(s.err, 0.07 * s.cm); if (draft.herr) draft.herr = Math.max(draft.herr, 0.07 * draft.h); A.got(draft);
  } catch (e) { if (work !== w || !busy) return; busy = false; console.warn(e); why = e && e.why || 'walls'; draw(); }
}
function finish() { const w = work; work = null; if (!w) return; w.end(); if (w.brain && w.brain.stop) w.brain.stop(); }
function moment() {
  const w = work, L = w.load, all = w.F.length, n = all - w.todo, mb = L.mb || 0; if (L.why && !L.on && w.trouble) { w.trouble(Object.assign(new Error(L.why), { why: L.why })); return; }
  A.head({ word: t('sc_w'), sub: t(w.last ? 'sc_wr' : !L.ready && mb >= 0.5 ? 'sc_load' : 'sc_ws', { a: Math.round(mb * L.part), b: Math.round(mb), n: Math.max(0, n), all }) });
  if (!B || !B.el.isConnected || !B.el.classList.contains('sc-work')) { cancelAnimationFrame(raf); B = stage('sc-work', () => paintPlan()); B.el.setAttribute('role', 'img'); B.el.setAttribute('aria-label', t('sc_plan')); } paintPlan();
  let p = el.querySelector('.sc-part'); if (!p) { p = h('p', { cls: 'sc-part', role: 'progressbar', 'aria-label': t('sc_w'), 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i')); el.replaceChildren(p, btn(t('sc_out'), () => { stopAll(); why = ''; draw(); }, 'soft')); } const v = w.last ? 1 : (L.ready ? 0.3 : 0.3 * L.part) + 0.7 * Math.max(0, n) / Math.max(1, all); p.style.setProperty('--p', v.toFixed(3)); p.setAttribute('aria-valuenow', String(Math.round(v * 100)));
}
function paintPlan() { const c = B.c, st = getComputedStyle(document.documentElement), ink = st.getPropertyValue('--ink').trim(), P = work && work.plan; c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); c.clearRect(0, 0, B.W, B.H); const r = Math.min(B.W, B.H) / 2 - 26; if (P) { plan(c, B.W / 2, B.H / 2, r, P, 0, ink, B.dpr, true); const s = sizeOf(P); if (s) { c.font = `700 ${B.W > 560 ? 30 : 26}px ${NUM}`; c.textAlign = 'center'; c.textBaseline = 'middle'; const w = c.measureText(s).width + 22, y = B.H / 2; c.fillStyle = '#FFCE1F'; c.fillRect(B.W / 2 - w / 2, y - 20, w, 40); c.fillStyle = '#1B1A12'; c.fillText(s, B.W / 2, y + 1); } } }
/* the finished room: scan-room.js in the worker; if that fails, the bare walls */
async function room(w) {
  if (w.way === 'hold') { const k = glass = lens(w.F); if (k !== 1) { w.mend(q => { q.fx *= k; q.fy *= k; }); const q = w.F[0], long = Math.max(q.w, q.h); keepLens(q.fy * q.h / long, Math.min(q.w, q.h) / long); /* the next photo knows it (screens/cam.js) */ } }
  /* the phone knew where it stood: cam-room.js is more exact then (walls off 3.9 instead of 4.5 of 100, the worst tenth 7 instead of 23: lab/ring.mjs). It needs the whole way round; else, and for camera and sensor, as before */
  const F = w.F; let r0 = w.known ? await w.room({ tracked: true, err: 0.015 }).catch(e => { console.warn(e); return null; }) : null; if (!r0 || !r0.draft || !r0.whole) r0 = await w.room({ metric: !!w.known }); if (r0.draft) r0.draft.round = await w.round(r0.turn); if (r0.draft || !/^error/.test(r0.why)) return r0.draft; console.warn(r0.why);
  const { outline } = await import('../scan-geo.js'), r = outline(F); if (!r.ok) { console.warn('outline', r.why); return null; } const c = Math.cos(r.th), s = Math.sin(r.th), P = r.poly.map(p => [p[0] * c + p[1] * s, p[0] * s - p[1] * c]), known = !!w.known, scale = known ? 0.012 : 0.07; // turned so that the walls lie straight on the page; y down
  const x = Math.min(...P.map(p => p[0])), y = Math.min(...P.map(p => p[1])), poly = P.map(p => [p[0] - x, p[1] - y]), n = poly.length; return { how: 'scan', scale: known ? 'ar' : 'none', poly, h: r.H, openings: [], items: [], sides: poly.map((p, i) => { const q = poly[(i + 1) % n], cm = hyp(q[0] - p[0], q[1] - p[1]), own = hyp(r.err[(i + n - 1) % n], r.err[(i + 1) % n]); return { cm, own, err: hyp(own, cm * scale), seen: r.walls[i].span > 0 && r.walls[i].seen > 0 }; }), herr: hyp(4, r.H * scale), hown: 4, cam: null, photo: null };
}
function stopAll() { busy = false; if (live) live.close('closed'); live = null; finish(); }

export default {
  mode: 'room', up: 'home',
  draw(app, scr) { A = app; el = scr; draw(); },
  leave() { cancelAnimationFrame(raf); stopAll(); unstage(); B = null; why = ''; },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  past: () => ({ back: [], fwd: [] }), step() { },
  on: { grab() { }, pick() { }, open() { }, wall() { }, live() { }, drop() { }, slide() { }, place() { }, gap() { } }
};
/* the drawing of somebody turning in a room, for screens/capture.js */
export function art(app, stage, u) { A = app; scene(stage, u); }
export const looking = () => ({ live, work, busy, why, lens: glass }); // for the tests
