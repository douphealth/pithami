/* The same room on another device, and the app on the screen of this one.
     items(A)     lines for the menu: [word, icon, what happens]
     onward(A)    on a computer: a code for the phone's camera; on a phone: the link through the phone's own sharing. Nothing is uploaded: the link itself holds the room.
     install(A)   asks the browser (A.askInstall, kept by app.js), or says in one sentence how it is done
     room(u)      how a link can travel: 'code' | 'long' (too long for a code that a camera reads) | 'none' (too long for a link) */
import { S, flush, nameOf } from './store.js';
import { t } from './words.js';
import { h, btn, sheet, shut, say } from './dom.js';
import { address } from './screens/menu.js';
import { css, phone } from './move-kit.js';

/* 640 bytes make 97 squares a side, about 1 mm each in the sheet of a computer; denser ones are not offered */
const MOST = 640, LINK = 9000; export const room = u => { const n = u.length, code = n - u.indexOf('#r=') - 3; return code > LINK ? 'none' : n > MOST ? 'long' : 'code'; };

export async function onward(A) {
  flush(); await css(); const u = address(), how = room(u), far = !phone(), title = t(far ? 'mo_onPhone' : 'mo_onPc'); if (how === 'none') { sheet(title, [h('p', null, t('mo_none'))]); return; }
  const copy = async () => { let ok = false; try { await navigator.clipboard.writeText(u); ok = true; } catch { const f = h('input', { cls: 'field', type: 'text', readonly: true, value: u, 'aria-label': t('mo_copy') }); row.before(f); f.focus(); f.setSelectionRange(0, u.length); try { ok = document.execCommand('copy'); } catch { } if (ok) f.remove(); } if (ok) say(t('mo_copied')); }, share = navigator.share ? () => navigator.share({ title: nameOf(S.room), url: u }).catch(e => { if (e && e.name !== 'AbortError') copy(); }) : null;
  let show = null, why = far ? 'mo_scan' : 'mo_pcHow'; if (far) { if (how === 'code') try { const { drawQr } = await import('./qr.js'), cv = h('canvas', { cls: 'mo-qr', role: 'img', 'aria-label': t('mo_code') }); drawQr(cv, u); show = cv; } catch (e) { console.info(String(e)); } if (!show) why = 'mo_long'; }
  const main = !show && share, row = h('div', { cls: 'row foot' }, btn(t(main ? 'mo_copyS' : 'mo_copy'), copy, main || show ? 'soft' : 'main', 'copy'), share && !show ? btn(t('mo_send'), share, 'main', 'send') : null); sheet(title, [show, h('p', null, t(why)), h('p', { cls: 'hint' }, t('mo_copyOf')), row]);
}

const nav = navigator, apple = /iPhone|iPad|iPod/.test(nav.userAgent) || /Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1, mac = !apple && /Macintosh/.test(nav.userAgent) && /Version\/\d+.*Safari/.test(nav.userAgent) && !/Chrome|Chromium|Edg/.test(nav.userAgent), on = () => matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
export async function install(A) { const e = A.askInstall; if (e) { A.askInstall = null; try { await e.prompt(); } catch { } return; } sheet(t('mo_put'), [h('p', null, t(mac ? 'mo_mac' : 'mo_iphone')), h('div', { cls: 'row foot' }, btn(t('mh_done'), () => shut(), 'main'))]); }
export const items = A => [[phone() ? 'mo_onPc' : 'mo_onPhone', phone() ? 'send' : 'phone', () => onward(A).catch(A.lost)], ...(!on() && (A.askInstall || apple || mac) ? [['mo_put', 'whole', () => install(A)]] : [])];
