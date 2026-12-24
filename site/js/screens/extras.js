/* The door to the extras: 3D, the real room, the film, the own photo. Each is asked first whether this phone can; if not, there is no button. */
import { S } from '../store.js';
import { t, thing, addWords } from '../words.js';
import { $, h, btn, say, sheet, shut } from '../dom.js';
import { send } from './menu.js';
import { chosen } from './answer.js';
import more from '../words-extra.js';

addWords(more); const W = (k, v) => t(k, v), css = () => { if (!$('#xcss')) document.head.append(h('link', { rel: 'stylesheet', href: 'extras.css', id: 'xcss' })); };
const get = { three: () => import('../three/index.js'), ar: () => import('../ar.js'), film: () => import('../film.js'), photo: () => import('../photo.js') }; let found = null; const got = {};
/* ask all four once, quietly, after the first answer */
export function find(A) {
  return found || (found = (async () => { const ask = async n => { try { const m = got[n] = await get[n](); if (m.words) addWords(m.words); return !!(await m.can()); } catch { return false; } }; A.can3d = await ask('three'); if (S.screen === 'answer' && A.sc.over) A.sc.over(A); A.canFilm = await ask('film'); A.canPhoto = await ask('photo'); A.canAr = await ask('ar'); if (A.canAr && S.screen === 'answer' && A.sc.over) A.sc.over(A); })());
}
let live = null;
export async function open3d(A) {
  app = A; if (live) { close3d(); return; } if (S.screen !== 'answer') A.go('answer'); css(); const m = await get.three(), el = h('div', { id: 'three' }); $('#stage').append(el); document.documentElement.classList.add('is3d'); label(); A.see3d = r => live && live.update(r); A.end3d = close3d;
  try { live = m.view(el, S.room, { calm: A.calm, dark: A.dark, words: W, onPick: id => { S.sel = id || null; A.draw(); } }); } catch (e) { el.remove(); document.documentElement.classList.remove('is3d'); live = null; A.see3d = A.end3d = null; label(); throw e; }
}
export function close3d() { if (!live) return; try { live.stop(); } catch { } live = null; document.documentElement.classList.remove('is3d'); const e = $('#three'); if (e) e.remove(); label(); if (app) app.see3d = app.end3d = null; }
let app = null; const label = () => { const b = $('#b-3d'); if (b) b.lastElementChild.textContent = t(document.documentElement.classList.contains('is3d') ? 'view2d' : 'view3dShort'); };
export async function openReal(A) { const it = chosen(); const go = i => { shut(true); try { css(); got.ar.place(i, W, S.room).catch(A.lost); } catch (e) { A.lost(e); } }; /* straight in the tap: phones open the camera only then */ if (it) { go(it); return; } sheet(t('seeReal'), h('div', { cls: 'menu' }, S.room.items.map(i => btn(thing(i.kind), () => go(i), '')))); }
export async function openPhoto(A) { css(); const m = await get.photo(), el = h('div', { id: 'photo' }), s = sheet(t('inPhoto'), el, { cls: 'tall' }); try { await m.inPhoto(el, S.room, W); } catch (e) { s.shut(); A.lost(e); } }
export async function makeFilm(A, plan) { css(); say(t('making'), null, 30000); const m = await get.film(), blob = await m.film(S.room, plan.room, plan.moves, W, { gain: plan.gain }); say(t('making'), null, 1); send(blob, /^video\/mp4/.test(blob.type) ? 'pithami.mp4' : /^video/.test(blob.type) ? 'pithami.webm' : 'pithami.jpg', 'filmShort'); }
