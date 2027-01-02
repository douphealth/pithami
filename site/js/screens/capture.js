/* "Scan my room": one way in. Looks at what this device really offers, takes the best of it, and says plainly what it cannot do.
     LiDAR            only inside the companion app (native/ios), which answers over window.webkit.messageHandlers.pithamiScan; a web page has no access to it
     motion tracking  the browser's own augmented reality, on Android that is ARCore: screens/scan.js, with real centimetres
     camera + sensor  pictures all the way round, right in their proportions only; screens/got.js then asks for one known length
     nothing          one photo, a file, or a tape
   A scan file (RoomPlan or a room of this app) can be opened on any device. */
import { S, meta, mark, newRoom, put, touched } from '../store.js';
import { t } from '../words.js';
import '../words-more.js';
import { $, h, add, btn, icon, say } from '../dom.js';
import { able } from '../scan.js';
import { stage, unstage } from '../start-kit.js';
import { art, ready as artReady } from './scan.js';
import { read } from '../roomplan.js';
import { clean, unpack } from '../share-code.js';
import { facts } from './answer.js';

export const ready = Promise.all([artReady, new Promise(r => { if ($('#mocss')) { r(); return; } document.head.append(h('link', { rel: 'stylesheet', href: '/more.css', id: 'mocss', on: { load: r, error: r } })); })]);
const u = navigator.userAgent, ios = () => /iPhone|iPad|iPod/.test(u) || /Macintosh/.test(u) && navigator.maxTouchPoints > 1, android = /Android/.test(u), chrome = /Chrome\/\d/.test(u) && !/SamsungBrowser|EdgA|OPR|OPX|YaBrowser|DuckDuckGo|; wv\)/.test(u);
/* the companion says itself what it can do; the page never assumes it */
const bridge = () => { const m = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.pithamiScan; return m && window.pithamiNative && window.pithamiNative.lidar === true ? m : null; };
/* → { way: 'lidar' | 'track' | 'round' | 'photo' | 'desk', ar, hold, cam, hand, ios, lidar } */
export async function capabilities() { const c = await able(), lidar = !!bridge(); return { ...c, ios: ios(), lidar, way: lidar ? 'lidar' : c.ar ? 'track' : c.hold ? 'round' : c.hand && c.cam ? 'photo' : c.hand ? 'photo' : 'desk' }; }

let A, el, C = null, B = null, raf = 0, onRoom = null, scanning = false;
const go = name => () => A.go(name);
function picture() { cancelAnimationFrame(raf); B = stage('cap-pic', () => art(A, B, 0.62)); B.el.setAttribute('role', 'img'); B.el.setAttribute('aria-label', t('sc_pic')); if (A.calm) return; const t0 = performance.now(), step = n => { if (S.screen !== 'capture' || !B) return; const k = Math.min(1, (n - t0) / 3600); art(A, B, k * 0.62); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
function chooser() { const f = h('input', { type: 'file', accept: '.json,application/json', cls: 'vh', id: 'cap-file', tabindex: '-1', 'aria-label': t('cap_file'), on: { change: async e => { const q = e.target.files[0]; e.target.value = ''; if (q) await open(q); } } }); return [f, btn(t('cap_file'), () => f.click(), 'soft', 'copy')]; }

function draw() {
  el.replaceChildren(); if (!C) { A.head({ word: t('cap_h'), sub: t('cap_wait') }); return; } const w = C.way; A.head({ word: t('cap_h'), sub: t({ lidar: 'cap_s_native', track: 'cap_s_ar', round: C.ios ? 'cap_s_ios' : 'cap_s_hold', photo: 'cap_s_cam', desk: 'cap_s_desk' }[w]) });
  const main = { lidar: [t('cap_go'), native], track: [t('cap_go'), go('scan')], round: [t('cap_go'), go('scan')], photo: [t('cap_goPhoto'), go('snap')], desk: [t('cap_goPhone'), go('scan')] }[w], b = btn(main[0], main[1], 'main', w === 'desk' ? 'phone' : 'camera'); b.id = 'cap-go';
  const others = h('div', { cls: 'cap-ways' }, w !== 'photo' ? btn(t('cap_photo'), go('snap'), 'soft') : null, w === 'track' || w === 'round' ? btn(t('cap_aim'), go('aim'), 'soft') : null, btn(t('cap_type'), go('size'), 'soft'), ...chooser());
  const row = (name, yes, text) => h('li', { cls: yes ? 'on' : '' }, icon(yes ? 'check' : 'close'), h('span', null, h('b', null, t(name) + ': ' + t(yes ? 'cap_yes' : 'cap_no')), h('small', null, text)));
  add(el, b, w === 'track' || w === 'round' ? h('p', { cls: 'hint', id: 'cap-cost' }, t('cap_cost')) : null, others, android && !C.ar && !chrome ? h('p', { cls: 'hint' }, t('cap_chrome')) : null, h('details', { cls: 'cap-can' }, h('summary', null, t('cap_can')), h('ul', null, row('cap_lidar', C.lidar, t(C.lidar ? 'cap_lidarYes' : 'cap_lidarNo')), row('cap_track', C.ar, t(C.ar ? 'cap_trackYes' : 'cap_trackNo')), C.ar ? h('li', { cls: 'later' }, icon('alert'), h('span', null, h('b', null, t('cap_depth') + ': ' + t('cap_later')), h('small', null, t('cap_depthS')))) : null, row('cap_move', C.hold, t(C.hold ? 'cap_moveYes' : 'cap_moveNo')), row('cap_tape', true, t('cap_tapeS')))), h('p', { cls: 'hint' }, t('cap_priv')));
}
/* the companion scans and sends the room back as an event with the same text that a file would hold; clean single-flight + cancel/denied handling */
function clearNative() { if (onRoom) { removeEventListener('pithami-room', onRoom); onRoom = null; } scanning = false; }
function native() {
  const b = bridge(); if (!b || scanning) return;
  clearNative(); scanning = true;
  onRoom = e => {
    clearNative();
    const d = e && e.detail;
    if (d === null || d === undefined || d === '') { say(t('cap_cancelled'), null, 5000); return; }
    if (typeof d === 'object' && d.error === 'denied') { say(t('cap_denied'), null, 9000); return; }
    if (typeof d === 'string') {
      try { const parsed = JSON.parse(d); if (parsed && parsed.error === 'denied') { say(t('cap_denied'), null, 9000); return; } } catch { }
      take(d);
    } else take(JSON.stringify(d));
  };
  addEventListener('pithami-room', onRoom);
  try { b.postMessage({ ask: 'scan', version: 1 }); } catch { clearNative(); say(t('cap_bad_format'), null, 7000); }
}
async function open(file) { if (file.size > 12e6) { say(t('cap_bad_format'), null, 7000); return; } take(await file.text()); }

/* text → a new room of the person's own, with everything that is known about its lengths */
export function parse(text) { let d; try { d = JSON.parse(text); } catch { return { ok: false, why: 'format' }; } if (d && d.app === 'pithami' && d.room) { const r = unpack(text); return r ? { ok: true, room: r, missing: [], notes: [], own: true } : { ok: false, why: 'format' }; } try { return read(d); } catch (e) { console.warn(e); return { ok: false, why: 'format' }; } }
function take(text) {
  const q = parse(text); if (!q.ok) { say(t('cap_bad_' + q.why), null, 9000); return; } if (touched(S.room)) newRoom(); mark(); const r = clean({ ...q.room, id: S.room.id }); if (!r) { say(t('cap_bad_shape'), null, 9000); return; } put(r); S.back = []; S.fwd = []; S.sel = null; meta().mine = 1; meta().real = true; if (!q.own) meta().proof = { way: 'roomplan', tracking: true, depth: 'used', device: q.device || '' }; facts.fit = facts.check = facts.gap = null; A.walkNow = true; A.go(r.guess.door ? 'door' : r.items.length ? 'answer' : 'pick');
  if (q.own) { say(t('gotRoom')); return; } const m = q.missing, lines = [t('cap_got', { w: q.walls, o: q.openings, i: q.items }), m.length ? t(m.length > 1 ? 'cap_missing' : 'cap_missing1', { n: m.join(', ') }) : '', q.notes.includes('slope') ? t('cap_slope') : q.notes.includes('top') ? t('cap_top') : t('cap_beam')].filter(Boolean).join(' '); say(lines, m.length ? [t('su_how'), () => import('./doubt.js').then(d => d.doubt(A)).catch(A.lost)] : null, m.length ? 14000 : 6000);
}

export default {
  mode: 'room', up: 'home',
  draw(app, scr) { A = app; el = scr; picture(); draw(); if (!C) capabilities().then(c => { C = c; if (S.screen === 'capture') { draw(); setTimeout(() => { if (S.screen === 'capture') A.photoSoon(); }, 300); } }); },
  leave() { cancelAnimationFrame(raf); clearNative(); unstage(); B = null; C = null; },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  on: { grab() { }, pick() { }, open() { }, wall() { }, live() { }, drop() { }, slide() { }, place() { }, gap() { } }
};
