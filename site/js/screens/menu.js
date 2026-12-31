/* Everything that is not needed on the way to the answer: rooms, sending, paper, colours, shape. */
import { S, mark, meta, nameOf, flush, plain, setPlain } from '../store.js';
import { t, lang, metres } from '../words.js';
import { bounds } from '../geom.js';
import { pack } from '../share-code.js';
import { h, btn, sheet, shut, say } from '../dom.js';
import { STYLES, FLOORS, floor as drawFloor, palette } from '../draw.js';
import { facts, verdict } from './answer.js';
import { rooms, kept } from './rooms.js';
import { shapes } from './shape.js';
import { items as onward } from '../onward.js';
import '../words-more.js';

export function menu(A) {
  const go = f => () => { shut(true); f(); }, load = (file, f) => go(() => import(file).then(f).catch(A.lost)), item = (w, ic, f) => btn(t(w), f, '', ic);
  const L = [item('myRooms', 'rooms', go(() => rooms(A))), item('cap_h', 'camera', go(() => A.go('capture'))), item('cmp_h', 'bag', go(() => A.go('compare'))), item('rep_h', 'print', load('../report.js', m => m.report(A))), item('su_file', 'copy', load('./doubt.js', m => m.file(A))), item('sendPic', 'picture', go(() => share(A, 'picture'))), item('sendRoom', 'link', go(() => share(A, 'link'))), item('print', 'print', load('../print.js', m => m.print(A))), item('lineDraw', 'plan', load('../lines.js', m => m.lines(A))), item('look', 'look', go(() => A.go('look'))), item('size', 'ruler', go(() => A.go('size'))), item('doors', 'door', go(() => A.go('door'))), item('windowsToo', 'window', go(() => A.go('window'))), item('shape', 'shape', go(() => shapes(A)))];
  L.splice(4, 0, item('wa_way', 'come', go(() => A.go('way'))), item('wa_shop', 'bag', go(() => A.go('shop'))), item('wa_mat', 'bucket', go(() => A.go('materials'))));
  if (A.can3d) L.push(item('view3d', 'cube', load('./extras.js', m => m.open3d(A)))); if (A.canPhoto && S.room.items.length) L.push(item('inPhoto', 'camera', load('./extras.js', m => m.openPhoto(A)))); if (A.canAr && S.room.items.length) L.push(item('seeReal', 'phone', load('./extras.js', m => m.openReal(A))));
  L.splice(3, 0, ...onward(A).map(([w, ic, f]) => item(w, ic, go(f))));
  if (navigator.serviceWorker && navigator.serviceWorker.controller) L.push(item('offlinePack', 'check', go(() => packOffline())));
  L.push(btn(t('otherLang'), go(() => A.language(lang() === 'el' ? 'en' : 'el')), '', 'send')); L[L.length - 1].firstElementChild.style.visibility = 'hidden'; sheet(nameOf(S.room), [h('div', { cls: 'menu two' }, L), h('p', { cls: 'hint' }, kept())]);
}
function packOffline() {
  const sw = navigator.serviceWorker && navigator.serviceWorker.controller; if (!sw) return;
  say(t('making'), null, 20000);
  const ch = new MessageChannel();
  ch.port1.onmessage = e => {
    const d = e.data || {};
    say(d.ok ? t('offlineReady', { n: d.cached || 0 }) : t('offlineFail'), null, 6000);
  };
  sw.postMessage({ pack: 'all' }, [ch.port2]);
}

/* colours of walls and floor: shown at once on the drawing behind the sheet */
export function look(A) {
  const swatch = (key, val, f) => { const cv = h('canvas', { 'aria-hidden': 'true' }), g = cv.getContext('2d'); cv.width = 144; cv.height = 96; cv.style.width = '72px'; cv.style.height = '48px'; f(g); const on = (S.room[key] || (key === 'style' ? 'shutter' : 'oak')) === val, b = btn(t((key === 'style' ? 'st_' : 'fl_') + val), () => { mark(); A.use({ ...S.room, [key]: val }); A.changed(); shut(true); A.draw(); look(A); }, 'soft' + (on ? ' on' : '')); b.setAttribute('aria-pressed', on); b.prepend(cv); return b; };
  sheet(t('look'), [h('h3', null, t('walls')), h('div', { cls: 'sw' }, Object.keys(STYLES).map(k => swatch('style', k, g => { const s = STYLES[k]; [[s.wall, 0, 144], [s.f, 0, 48], [s.a, 48, 48], [s.b, 96, 48]].forEach(([c, x, w], i) => { g.fillStyle = c; g.fillRect(x, i ? 62 : 0, w, i ? 34 : 62); }); }))), h('h3', null, t('floor')), h('div', { cls: 'sw' }, Object.keys(FLOORS).map(k => swatch('floor', k, g => { g.scale(1.3, 1.3); drawFloor(g, [[0, 0], [111, 0], [111, 74], [0, 74]], k, 1, palette('shutter', A.dark)); })))]);
}

/* ---------- send ---------- */
export const address = () => location.origin + location.pathname + '#r=' + pack({ ...S.room, name: nameOf(S.room) });
export async function share(A, what) { flush(); if (what === 'link') { link(A); return; } say(t('making'), null, 9000); try { const { picture } = await import('../picture.js'), it = S.room.items.find(i => i.id === S.sel), blob = await picture(S.room, { verdict: facts.check || it ? verdict(it || null) : null, item: it, walk: facts.check && facts.check.walk, name: nameOf(S.room) }), name = fileName('png'); say(t('making'), null, 1); send(blob, name, 'sendPic', () => share(A, 'picture')); } catch (e) { A.lost(e); } }
export const fileName = x => { if (S.room.guess?.draft) return 'pithami-draft.' + x; const b = bounds(S.room.poly); return `pithami-${metres(b[2] - b[0])}x${metres(b[3] - b[1])}.${x}`.replace(/,/g, '.'); };
/* a picture, film or paper: the phone's own "send to" if it takes files, otherwise save; the picture itself can always be held and saved.
   again = makes the same picture once more: then the name of the app can be left out with one tap */
let tapped = false;
export function send(blob, name, title, again) {
  const file = typeof File === 'function' ? new File([blob], name, { type: blob.type }) : null, can = file && navigator.canShare && navigator.canShare({ files: [file] }), url = URL.createObjectURL(blob), video = /^video/.test(blob.type), show = video ? h('video', { cls: 'pic', src: url, playsinline: true, controls: true, loop: true }) : /^image/.test(blob.type) ? h('img', { cls: 'pic', src: url, alt: nameOf(S.room) }) : null; if (video) { show.muted = true; show.autoplay = true; }
  const save = h('a', { cls: 'b ' + (can ? 'soft' : 'main'), href: url, download: name }, h('span', null, t(video ? 'saveFilm' : show ? 'savePic' : /pdf/.test(blob.type) ? 'p_pdf' : 'saveFile'))), bare = again && show ? btn(t('noName'), () => { tapped = true; setPlain(!plain()); shut(true); again(); }, 'soft' + (plain() ? ' on' : '')) : null; if (bare) bare.setAttribute('aria-pressed', plain()); sheet(t(title), [show, show && !video ? h('p', { cls: 'hint' }, t('holdPic')) : null, bare, h('div', { cls: 'row foot' }, save, can ? btn(t('share'), () => navigator.share({ files: [file], title: nameOf(S.room) }).catch(e => { if (e && e.name !== 'AbortError') save.click(); }), 'main', 'send') : null)], { close: () => setTimeout(() => URL.revokeObjectURL(url), 60000) });
  if (tapped && bare) requestAnimationFrame(() => requestAnimationFrame(() => bare.focus({ preventScroll: true }))); tapped = false;
}
function link(A) {
  const u = address(), f = h('input', { cls: 'field', id: 'lk', type: 'text', readonly: true, value: u, 'aria-label': t('copyThis') }), copy = async () => { let ok = false; try { await navigator.clipboard.writeText(u); ok = true; } catch { f.focus(); f.setSelectionRange(0, u.length); try { ok = document.execCommand('copy'); } catch { } } if (ok) say(t('copied')); else { f.focus(); f.setSelectionRange(0, u.length); } };
  f.addEventListener('focus', () => f.setSelectionRange(0, u.length)); sheet(t('sendRoom'), [h('p', null, t('linkWhy')), f, h('div', { cls: 'row foot' }, btn(t('copy'), copy, navigator.share ? 'soft' : 'main', 'copy'), navigator.share ? btn(t('share'), () => navigator.share({ title: nameOf(S.room), url: u }).catch(e => { if (e && e.name !== 'AbortError') copy(); }), 'main', 'send') : null)]); void A; void meta;
}
