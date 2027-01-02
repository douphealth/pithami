/* Pithami as an app of its own: on the phone and on the computer, from the same page, without a shop.
     standing()   true inside the installed app: then nothing about installing is shown
     install(A)   a phone whose browser can ask: its question comes at once. A computer: one button for the computer and a code for the phone.
                  Every other browser: the two or three taps of exactly that browser
   boot.js catches the browser's offer (pithami.ask), which may come before the app is there. */
import { t, addWords } from './words.js';
import { h, icon, btn, sheet, shut, say, sheetOpen } from './dom.js';
import { S, touched } from './store.js';
import { css, phone } from './move-kit.js';

addWords({
  in_h: ['Εγκατάσταση της εφαρμογής', 'Install the app'], in_s: ['Ανοίγει με ένα πάτημα και δουλεύει και χωρίς ίντερνετ. Δωρεάν, χωρίς λογαριασμό.', 'Opens with one tap and also works offline. Free, no account.'],
  in_go: ['Εγκατάσταση', 'Install'], in_goPc: ['Εγκατάσταση στον υπολογιστή', 'Install on this computer'], in_done: ['Εγκαταστάθηκε. Θα τη βρεις στις εφαρμογές σου.', 'Installed. You will find it among your apps.'],
  in_onPhone: ['Και στο κινητό', 'On your phone too'], in_scan: ['Άνοιξε την κάμερα του κινητού και δείξε της τον κωδικό.', 'Open the camera of your phone and point it at the code.'], in_code: ['Κωδικός για το pithami.pages.dev', 'Code for pithami.pages.dev'],
  in_share: ['Πάτα «Κοινοποίηση». Αν δεν το βλέπεις, πάτα πρώτα τις τρεις τελείες.', 'Tap “Share”. If you do not see it, tap the three dots first.'], in_home: ['Κατέβα λίγο και πάτα «Προσθήκη στην οθόνη Αφετηρίας».', 'Scroll down a little and tap “Add to Home Screen”.'], in_add: ['Πάτα «Προσθήκη».', 'Tap “Add”.'],
  in_file: ['Στο Safari άνοιξε πάνω το μενού «Αρχείο».', 'In Safari, open the “File” menu at the top.'], in_dock: ['Πάτα «Προσθήκη στο Dock».', 'Choose “Add to Dock”.'],
  in_menu: ['Άνοιξε το μενού του browser, με τις τρεις τελείες ή γραμμές.', 'Open the browser menu, the three dots or lines.'], in_pick: ['Πάτα «Εγκατάσταση» ή «Προσθήκη στην αρχική οθόνη».', 'Tap “Install” or “Add to Home screen”.'],
  in_bar: ['Πάτα το εικονίδιο εγκατάστασης, δεξιά στη γραμμή της διεύθυνσης.', 'Click the install icon at the right end of the address bar.'], in_bar2: ['Δεν το βλέπεις; Άνοιξε το μενού με τις τρεις τελείες και διάλεξε εγκατάσταση της σελίδας ως εφαρμογής.', 'Not there? Open the three-dot menu and choose to install this page as an app.'], in_had: ['Αν την έχεις ήδη εγκαταστήσει, άνοιξέ την από τις εφαρμογές σου.', 'If you have installed it already, open it from your apps.'],
  in_fox: ['Στα Windows πάτα το κουμπί για εφαρμογές ιστού, στη γραμμή της διεύθυνσης.', 'On Windows, click the web app button in the address bar.'], in_fox2: ['Δεν υπάρχει; Άνοιξε το pithami.pages.dev με Chrome ή Edge.', 'Not there? Open pithami.pages.dev with Chrome or Edge.'],
  in_inside: ['Τώρα είσαι μέσα σε άλλη εφαρμογή. Από εδώ δεν γίνεται εγκατάσταση.', 'You are inside another app now. It cannot be installed from here.'], in_out: ['Άνοιξε το μενού της και πάτα «Άνοιγμα σε browser», ή αντέγραψε τη διεύθυνση.', 'Open its menu and choose “Open in browser”, or copy the address.'], in_copy: ['Αντιγραφή διεύθυνσης', 'Copy the address'], in_copied: ['Η διεύθυνση αντιγράφηκε', 'The address is copied'],
  in_offYes: ['Έτοιμη και χωρίς ίντερνετ: έλεγχος επίπλου, κάτοψη, διαδρομή και αναφορά. Η φωτογραφία και η 3D προβολή αποθηκεύονται όταν τις ανοίξεις πρώτη φορά.', 'Ready without internet: furniture check, plan, way in and report. Photo and 3D are kept once you have opened them.'], in_offNo: ['Χωρίς ίντερνετ: δεν έχει αποθηκευτεί ακόμη. Άφησε τη σελίδα ανοιχτή λίγο.', 'Without internet: not kept yet. Leave the page open for a moment.'],
  in_apart: ['Η εφαρμογή ξεκινά άδεια: τα δωμάτια που έφτιαξες εδώ μένουν σε αυτόν τον browser.', 'The app starts empty: the rooms you made here stay in this browser.']
});
const nav = navigator, ua = nav.userAgent, B = globalThis.pithami || {}, LINK = 'https://pithami.pages.dev/#install';
export const standing = () => matchMedia('(display-mode: standalone)').matches || nav.standalone === true;
/* → 'inside' | 'ios' | 'mac' | 'fox' | 'chrome' | 'phone': which browser this is, when it does not ask by itself */
export function kind(u = ua, touch = nav.maxTouchPoints) {
  if (/FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Pinterest\/|; wv\)/.test(u)) return 'inside';
  if (/iPhone|iPad|iPod/.test(u) || /Macintosh/.test(u) && touch > 1) return 'ios'; if (/Android|Mobile/.test(u)) return 'phone';
  return /Firefox\//.test(u) ? 'fox' : /Chrome\//.test(u) ? 'chrome' : /Macintosh/.test(u) && /Safari\//.test(u) ? 'mac' : 'fox';
}
const STEPS = { ios: ['in_share', 'in_home', 'in_add'], mac: ['in_file', 'in_dock', 'in_add'], phone: ['in_menu', 'in_pick'], chrome: ['in_bar', 'in_bar2'], fox: ['in_fox', 'in_fox2'], inside: ['in_inside', 'in_out'] };
/* the two signs an iPhone shows, drawn beside the words */
const sign = d => { const s = icon('more'); s.setAttribute('class', 'ico in-sign'); s.firstChild.setAttribute('d', d); return s; }, SHARE = 'M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2', PLUS = 'M4 4h16v16H4zM12 8v8M8 12h8';

async function prompt() { const e = B.ask; if (!e) return; B.ask = null; try { await e.prompt(); } catch { } }
async function copy() { try { await nav.clipboard.writeText(LINK); say(t('in_copied')); } catch { say('pithami.pages.dev', null, 12000); } }
/* true only if every file of the core of this very version lies on the device (sw.js); null: this browser keeps no files at all */
export async function offline() {
  if (!nav.serviceWorker || !globalThis.caches) return null;
  try { const r = await nav.serviceWorker.getRegistration(), w = r && r.active; if (!w) return false; return await new Promise(yes => { const c = new MessageChannel(), late = setTimeout(() => yes(null), 8000); c.port1.onmessage = e => { clearTimeout(late); yes(!!(e.data && e.data.ok)); }; w.postMessage({ ask: 'core' }, [c.port2]); }); } catch { return false; }
}
/* one line that says so, filled in as soon as it is known; nothing waits for it */
export function offlineLine() {
  const p = h('p', { cls: 'hint', id: 'in-off', role: 'status', hidden: true }); let n = 0;
  const look = async () => { const ok = await offline(); if (ok === null) return; p.hidden = false; p.textContent = t(ok ? 'in_offYes' : 'in_offNo'); if (!ok && n++ < 60) setTimeout(() => { if (p.isConnected) look(); }, 2000); };
  look(); return p;
}
let qr = null;
export async function install() {
  if (B.ask && phone()) { await prompt(); return; }
  const ready = offlineLine(), k = kind(), far = !phone() && k !== 'ios' && k !== 'inside' && k !== 'phone', box = h('div', { cls: 'in-box' }); let code = null;
  const draw = () => box.replaceChildren(...[h('p', null, t('in_s')), ready,
    B.ask ? btn(t(far ? 'in_goPc' : 'in_go'), () => { const p = prompt(); shut(); return p; }, 'main', 'plus') :
      h('ol', { cls: 'in-steps' }, STEPS[k].map(w => h('li', null, h('span', null, t(w)), w === 'in_share' ? sign(SHARE) : w === 'in_home' ? sign(PLUS) : null))),
    !B.ask && k === 'inside' ? btn(t('in_copy'), copy, 'main', 'copy') : null, !B.ask && k === 'chrome' ? h('p', { cls: 'hint' }, t('in_had')) : null,
    !B.ask && (k === 'ios' || k === 'mac') && S.rooms.some(touched) ? h('p', { cls: 'hint' }, t('in_apart')) : null,
    code ? h('div', { cls: 'in-far' }, code, h('div', null, h('h3', null, t('in_onPhone')), h('p', null, t('in_scan')))) : null].filter(Boolean));
  await css(); draw(); sheet(t('in_h'), box, { close: () => { B.onask = null; } });
  B.onask = draw; // the browser's offer may come a moment after the page
  if (far) try { const { drawQr } = await (qr || (qr = import('./qr.js'))); code = h('canvas', { cls: 'mo-qr', role: 'img', 'aria-label': t('in_code') }); drawQr(code, LINK); if (box.isConnected) draw(); } catch (e) { qr = null; console.info(String(e)); }
}
if (globalThis.document) addEventListener('appinstalled', () => { if (sheetOpen() && document.querySelector('.in-box')) shut(); say(t('in_done'), null, 8000); });
