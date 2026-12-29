/* The first page of measuring with the phone in the hand, and what comes when it cannot be done here.
   One button: the app takes the best way this phone has (the real room, otherwise standing and aiming). An Android phone in a browser without the real room is sent to Chrome first. A computer shows the address as a code for the phone.
   The measuring itself is js/aim.js. It ends with A.got(draft). */
import { S } from '../store.js';
import { t, addWords, metres } from '../words.js';
import { $, h, add, btn } from '../dom.js';
import { tape, person, palette } from '../draw.js';
import { stage, unstage } from '../start-kit.js';
import { words } from '../words-aim.js';
import * as M from '../aim.js';

addWords(words);
export const ADDRESS = 'https://pithami.pages.dev/#aim';
let A = null, el = null, can = null, why = '', way = '', raf = 0, here = false;
/* the look of the layer has to be there before the camera opens */
export const ready = new Promise(r => { if ($('#amcss')) { r(); return; } document.head.append(h('link', { rel: 'stylesheet', href: 'aim.css', id: 'amcss', on: { load: r, error: r } })); });
M.able().then(c => { can = c; if (A && S.screen === 'aim') draw(); });

/* ---------- the drawing: a room from above, a person who turns, a tape from corner to corner ---------- */
const ROOM = [[0, 0], [420, 0], [420, 150], [300, 150], [300, 330], [0, 330]], AT = [185, 180];
function frame(B, u) { // u: which corner is being aimed at, with its part on the way to the next
  const c = B.c, m = 46, s = Math.min((B.W - 2 * m) / 420, (B.H - 2 * m) / 330), x = (B.W - 420 * s) / 2, y = (B.H - 330 * s) / 2, P = p => [x + p[0] * s, y + p[1] * s], dark = A.dark, n = ROOM.length, k = Math.floor(u) % n, f = Math.min(1, (u % 1) * 1.6), byWall = !!(can && can.ar), mid = i => [(ROOM[i % n][0] + ROOM[(i + 1) % n][0]) / 2, (ROOM[i % n][1] + ROOM[(i + 1) % n][1]) / 2], a = byWall ? mid(k + n - 1) : ROOM[k], z = byWall ? mid(k) : ROOM[(k + 1) % n], e = f * f * (3 - 2 * f), q = [a[0] + (z[0] - a[0]) * e, a[1] + (z[1] - a[1]) * e];
  c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); c.clearRect(0, 0, B.W, B.H); c.beginPath(); ROOM.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...P(p))); c.closePath(); c.fillStyle = dark ? '#24322F' : '#FCF6EC'; c.fill(); c.lineJoin = 'round'; c.lineWidth = Math.max(5, 12 * s); c.strokeStyle = dark ? '#CFE2DC' : '#17332F'; c.stroke();
  const th = Math.max(13, 17 * s), lay = (a, z, full) => { const l = Math.hypot(z[0] - a[0], z[1] - a[1]); if (l > 8) tape(c, P(a), P(z), full && l * s > 44 ? metres(l) : '', { thick: th, size: th * 0.86, px: s, dpr: B.dpr, stop: true }); }; for (let i = 0; i < k; i++) lay(ROOM[i], ROOM[i + 1], true); if (!byWall) lay(a, q, f >= 1); else if (f >= 1) { lay(ROOM[k], ROOM[(k + 1) % n], true); c.lineWidth = Math.max(5, 12 * s); c.strokeStyle = '#2FBF78'; c.beginPath(); c.moveTo(...P(ROOM[k])); c.lineTo(...P(ROOM[(k + 1) % n])); c.stroke(); }
  c.setLineDash([6, 7]); c.lineWidth = 2; c.strokeStyle = dark ? '#E8F2EE' : '#14302D'; c.beginPath(); c.moveTo(...P(AT)); c.lineTo(...P(q)); c.stroke(); c.setLineDash([]); const g = P(q); c.lineWidth = 6; c.strokeStyle = '#16130A'; c.beginPath(); c.arc(...g, 13, 0, 7); c.stroke(); c.lineWidth = 3; c.strokeStyle = '#FFCE1F'; c.stroke();
  c.save(); c.translate(x, y); c.scale(s, s); c.translate(...AT); const big = Math.max(1, 0.55 / s); c.scale(big, big); person(c, 0, 0, Math.atan2(q[1] - AT[1], q[0] - AT[0]), 0, 0, s * big, B.dpr, palette('shutter', dark)); c.restore();
}
function show() { // drawn once, and then twice round; still with "less motion"
  cancelAnimationFrame(raf); const B = stage('am-first', () => frame(B, 4.999)); if (A.calm) { frame(B, 4.999); return; } const t0 = performance.now(), step = n => { if (S.screen !== 'aim' || !B.el.isConnected || !B.el.classList.contains('am-first')) return; const u = Math.max(0, (n - t0) / 900); frame(B, u < 11.99 ? u : 4.999); if (u < 11.99) raf = requestAnimationFrame(step); }; frame(B, 0); raf = requestAnimationFrame(step);
}
async function code() { // the address for the phone
  cancelAnimationFrame(raf); const B = stage('am-code', () => { }), cv = h('canvas', { cls: 'qr', role: 'img', 'aria-label': t('am_qr') }); try { const { drawQr } = await import('../qr.js'); drawQr(cv, ADDRESS, { px: 560 }); } catch (e) { console.warn(e); return; } if (B.el.isConnected && B.el.className === 'am-code') B.over.replaceChildren(cv, h('p', null, ADDRESS.slice(8)));
}

/* ---------- the page ---------- */
const type = () => btn(t('am_type'), () => A.go('size'), 'soft'), photo = kind => btn(t('am_takePhoto'), () => A.go('snap'), kind, 'camera');
/* straight in the tap: nothing may be awaited before M.measure */
function go(D) { const run = M.measure(D); run.then(r => { if (r.why === 'done') { why = ''; A.got(r.draft); return; } if (r.why === 'other') { M.forget(); go(M.fresh('aim')); return; } /* the real room could not be made out here */ if (r.why !== 'closed') { why = r.why; way = D.way; if (!D.n && !D.closed) M.forget(); } if (S.screen === 'aim') draw(); }); }
const begin = () => { why = ''; M.forget(); go(M.fresh(can.ar ? 'ar' : 'aim')); };
/* an Android phone whose browser cannot see how deep the room is (Samsung Internet and others): Chrome on the same phone can. The address opens Chrome; without Chrome this page comes back */
const inChrome = () => h('a', { cls: 'b main', href: `intent://${location.host}/#aim#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.origin + '/?here=1#aim')};end` }, h('span', null, t('am_chrome')));
function draw() {
  el.replaceChildren(); const old = M.kept(), hand = can && can.hand; if (M.isOpen()) M.stop();
  if (!can) { A.head({ word: t('am_h'), sub: '\u00a0' }); show(); return; }
  if ((why === 'failed' || why === 'denied') && way === 'ar' && can.aim) { A.head({ word: t('am_h7'), sub: t('am_s7') }); show(); add(el, btn(t('am_other'), () => { why = ''; go(M.fresh('aim')); }, 'main'), h('div', { cls: 'am-ways' }, photo('soft'), type())); return; }
  if (why || !hand || !can.ar && !can.aim) { /* no way with this device, or it was refused: one sentence and three ways on */
    const k = why === 'denied' ? 4 : why === 'noCamera' || hand && !why && !can.cam ? 5 : why === 'noSensor' || hand && !why ? 6 : why ? 7 : 3; A.head({ word: t('am_h' + k), sub: t(k === 7 ? 'am_s5' : 'am_s' + k) }); if (k === 3) code(); else show(); const again = why && k !== 3 ? btn(t('am_again'), begin, 'soft') : null;
    add(el, photo('main'), h('div', { cls: 'am-ways' }, type(), again)); return;
  }
  if (can.chrome && can.aim && !old && !here && !/[?&]here=1/.test(location.search)) { A.head({ word: t('am_h8'), sub: t('am_s8') }); show(); add(el, inChrome(), h('div', { cls: 'am-ways' }, btn(t('am_stay'), () => { here = true; draw(); }, 'soft'), type())); return; }
  if (old && old.draft) { A.head({ word: t('am_h2'), sub: t('am_s2') }); show(); add(el, btn(t('am_show'), () => A.got(old.draft), 'main'), h('div', { cls: 'am-ways' }, btn(t('am_fresh'), begin, 'soft')), h('p', { cls: 'am-hint' }, t('am_private'))); return; }
  if (old && (old.way === 'aim' ? can.aim : can.ar)) { A.head({ word: old.n === 1 ? t('am_h11') : t('am_h1', { n: old.n }), sub: t('am_s1') }); show(); add(el, h('p', { cls: 'am-hint' }, t('am_private')), btn(t('am_goon'), () => go(old), 'main'), h('div', { cls: 'am-ways' }, btn(t('am_fresh'), begin, 'soft'), type())); return; }
  A.head({ word: t('am_h'), sub: t(can.ar ? 'am_sA' : 'am_sB') }); show(); add(el, h('p', { cls: 'am-hint' }, t('am_private')), btn(t('am_start'), begin, 'main'), h('div', { cls: 'am-ways' }, photo('soft'), type()));
}

export default {
  mode: 'room', up: 'home',
  draw(app, scr) { A = app; el = scr; draw(); },
  leave() { cancelAnimationFrame(raf); M.stop(); unstage(); why = ''; },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  past: () => ({ back: [], fwd: [] }), step(redo) { if (!redo) M.undoing(); },
  on: { grab() { }, pick() { }, open() { }, wall() { }, live() { }, drop() { }, slide() { }, place() { }, gap() { } }
};
