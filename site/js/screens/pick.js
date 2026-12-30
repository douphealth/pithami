/* Screen 3: what should fit? A search, the rooms, and eight pictures; one tap puts a piece in the room. The first piece leads straight to the answer;
   with more pieces the list stays where it is. The shelves of every room, the search itself and the special questions are in shelves.js, loaded when this screen opens. */
import { S, mark, meta } from '../store.js';
import { t, thing } from '../words.js';
import '../words-pieces.js';
import { KINDS, PICK, GROUPS, make } from '../catalog.js';
import { bounds } from '../geom.js';
import { fit, warm } from '../engine.js';
import { h, add as put, btn, sheetOpen, shut, $ } from '../dom.js';
import { pictogram } from '../draw.js';
import { buzz } from '../plan.js';
import { verdict, think, facts } from './answer.js';

/* ready sizes: [kind, what is different from the usual one]. A bed is its mattress and 10 cm of frame. */
export const SET = {
  sofa2: ['sofa', { w: 165, d: 88 }], sofa3: ['sofa', { w: 228, d: 95 }], bed80: ['single', { w: 90, d: 200 }], bed90: ['single', { w: 100, d: 210 }], bed120: ['bed', { w: 130, d: 210 }], bed140: ['bed', { w: 150, d: 210 }], bed160: ['bed', { w: 170, d: 210 }], bed180: ['bed', { w: 190, d: 210 }], bednight: ['bed', { w: 170, d: 210 }],
  sliding: ['wardrobe', { w: 180, d: 65, slide: true }], shower80: ['shower', { w: 80, d: 80 }], shower90: ['shower', { w: 90, d: 90 }], runner: ['rug', { w: 200, d: 70 }], plantS: ['plant', { w: 24, d: 24, h: 40 }], plantM: ['plant', {}], plantL: ['plant', { w: 80, d: 80, h: 190 }]
};
const KEEP = ['w', 'd', 'h', 'flip', 'slide', 'round', 'seats', 'inch', 'open', 'up'], some = o => Object.fromEntries(KEEP.filter(k => o && o[k] !== undefined).map(k => [k, o[k]]));

/* what was used last on this phone, newest first */
const LAST = 'pithami.used', known = k => typeof k === 'string' && k !== 'other' && (Object.hasOwn(SET, k) || Object.hasOwn(KINDS, k));
export const used = () => { try { const a = JSON.parse(localStorage.getItem(LAST)); return Array.isArray(a) ? a.filter(known).slice(0, 12) : []; } catch { return []; } };
const remember = what => { if (!known(what)) return; try { localStorage.setItem(LAST, JSON.stringify([what].concat(used().filter(k => k !== what)).slice(0, 12))); } catch { } };

let last = null, busy = false, order = null, sheetCss = null, top = 0, hold = false; // top: how far the shelves are pulled up, kept when the screen is drawn again (undo, turned phone)
export const view = { q: '', room: '' }; // what is typed, which room is open; shelves.js reads and fills it
const shelves = () => import('./shelves.js');
/* the look of this screen: fetched in a quiet moment, so that it is there when the screen opens */
const css = () => sheetCss || (sheetCss = new Promise(r => document.head.append(h('link', { rel: 'stylesheet', href: new URL('../../pieces.css', import.meta.url).href, on: { load: r, error: r } }))));
if (typeof window !== 'undefined' && typeof document !== 'undefined') (window.requestIdleCallback || (f => setTimeout(f, 200)))(css);

/* long names may break where the word is made of two */
const soft = s => s.replace('Παπουτσοθήκη', 'Παπουτσο\u00adθήκη').replace('Πετσετοκρεμάστρα', 'Πετσετο\u00adκρεμάστρα').replace('Εντοιχισμένος', 'Εντοιχι\u00adσμένος');
/* a picture with its name. what: a kind or a ready size; src: changes of size; later: a function that draws it when it comes into view */
export function tile(A, what, click, count, w = 62, hh = 44, name, src, later) {
  const set = SET[what], kind = set ? set[0] : what, text = soft(name || (set ? t(what) : kind === 'other' ? t('pc_own') : thing(kind))), it = make(kind, { ...(set ? set[1] : null), ...some(src), ...(what === 'bednight' ? { pair: true } : null) }), cv = h('canvas', { 'aria-hidden': 'true' }), draw = () => { try { pictogram(cv, it, w, hh, A.dark, S.room.style || 'shutter', kind === 'other' ? 0.5 : 9); } catch { } }; cv.style.width = w + 'px'; cv.style.height = hh + 'px';
  const b = h('button', { type: 'button', cls: 'tile' + (/[^\s\u00ad-]{11}|Μπουντουάρ|Ξαπλώστρα/.test(text) ? ' pc-long' : ''), 'data-kind': kind, 'data-set': set ? what : null, on: { click: () => click(b) } }, cv, h('span', null, text)); badge(b, count); if (later) later(cv, draw); else draw(); return b;
}
const badge = (b, n) => { let e = b.querySelector('.n'); if (!n) { if (e) e.remove(); return; } if (!e) b.append(e = h('b', { cls: 'n' })); e.textContent = n; };
export const count = what => { const s = SET[what]; return S.room.items.filter(i => i.kind === (s ? s[0] : what) && (!s || s[1].w === undefined || Math.abs(i.w - s[1].w) < 3)).length; };

/* some pieces have a place of their own: a lamp over the table, a curtain at the window, a screen above its board */
const OWN = new Set(['pendant', 'curtain', 'aircon', 'radiator', 'walltv', 'wallunit', 'speaker', 'office', 'stool', 'cornerdesk', 'cornerbath']);
/* put a new piece in the room, in the best place the engine finds. src: a piece to copy, or some of its fields */
export async function add(A, what, from, src) {
  if (busy) return; busy = true; buzz(10); const set = SET[what], kind = set ? set[0] : what, it = make(kind, { ...(set ? set[1] : null), ...some(src) }), b = bounds(S.room.poly), many = S.room.items.length > 0, side = what === 'bednight' ? 42 : 0; if (!(src && src.w && src.d && !src.guess)) it.guess = true; let f = null, start = null, own = null; remember(src && src.id ? src.kind : what);
  if (from && from.isConnected) { const q = from.getBoundingClientRect(), c = $('#plan').getBoundingClientRect(), p = A.plan.cm(q.left + q.width / 2 - c.left, q.top + q.height / 2 - c.top); start = { id: it.id, x: p[0], y: p[1], r: 0 }; } if (!many) A.head({ word: t('a_wait'), big: true });
  try { if (OWN.has(kind)) own = (await shelves()).near(S.room, it); } catch { } if (own) for (const k of ['w', 'h', 'up']) if (own[k]) it[k] = own[k];
  try { f = await Promise.race([fit(S.room, side ? { ...it, w: it.w + 2 * side } : it), new Promise(r => setTimeout(r, 3500))]); if (side && !(f && f.state !== 'no' && f.place)) f = await fit(S.room, it); } catch { } busy = false; mark(); const p = own || f && f.place || { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, r: 0 }; Object.assign(it, { x: p.x, y: p.y, r: p.r }); if (KINDS[kind].flat && !KINDS[kind].sky) it.lock = false;
  let items = S.room.items.concat(it); if (own && own.of) items = items.map(i => i.id === own.of ? { ...i, seats: 0 } : i); if (side) try { items = (await shelves()).beside(S.room, items, it); } catch { }
  A.use({ ...S.room, items }); const m = meta(); if (!own) m.auto = (m.auto || []).concat(it.id); S.sel = last = it.id; A.birth = start; if (f && !side) facts.fit = { id: it.id, f, key: '' }; if (sheetOpen()) shut(); A.walkNow = true; if (many && S.screen === 'pick') { view.q = ''; A.changed(); fresh(A); } else { A.go('answer', S.screen === 'answer' ? 'same' : 'push'); } think(A);
}
/* one tap on a picture: some kinds ask one thing first */
export function choose(A, what, b, src) { if (what === 'other') { shelves().then(m => m.own(A)).catch(A.lost); return; } if ((KINDS[what] || {}).hand && !(src && src.flip !== undefined)) { shelves().then(m => m.side(A, what, src)).catch(A.lost); return; } add(A, what, b, src); }

const headline = A => { const it = S.room.items.find(i => i.id === last); if (it) { S.sel = it.id; const v = verdict(it); A.head({ word: v.word, sub: thing(it.kind) + (v.sub ? '. ' + v.sub : ''), state: v.state }); } else { S.sel = null; A.head({ word: t('h_pick'), sub: t('s_pick') }); } };
/* the piece stands in the room: the words, the numbers on the pictures and the drawing change, the list itself stays untouched under the finger */
function fresh(A) {
  headline(A); const el = $('#scr'); for (const b of el.querySelectorAll('.tile')) { const k = b.dataset.set || b.dataset.kind; badge(b, k === 'other' ? 0 : count(k)); } done(A, el); const i = $('#pc-q'); if (i && i.value !== view.q) { i.value = view.q; i.blur(); fill(A); }
  A.plan.set({ room: S.room, sel: S.sel, ...screen.facts(A), birth: A.birth }); A.birth = null; A.top(); A.label();
}
const done = (A, el) => { const top = el.querySelector('.pc-top'), b = top && top.querySelector('.main'), n = S.room.items.length; if (top && n && !b) top.append(btn(t('done'), () => A.go('answer'), 'main')); else if (b && !n) b.remove(); };
/* the part under the rooms: the eight common ones, and what shelves.js knows */
function fill(A) {
  const box = $('#pc-view'); if (!box) return; const plain = !view.q.trim() && !view.room; for (const b of document.querySelectorAll('.pc-rooms .b')) { const on = !view.q.trim() && b.dataset.room === view.room; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } const x = $('#pc-x'); if (x) x.hidden = !view.q;
  if (plain) { if (!order) { const u = used().slice(0, 4), D = PICK.filter(k => k !== 'other' && !u.includes(k)); order = u.concat(D).slice(0, PICK.length - 1).concat('other'); } box.replaceChildren(h('div', { cls: 'tiles pc-shelf' }, order.map(k => tile(A, k, b => choose(A, k, b), k === 'other' ? 0 : count(k), 62, 44, null)))); }
  Promise.all([shelves(), css()]).then(([m]) => { if (S.screen !== 'pick' || !box.isConnected) return; m.show(A, box); if (hold) { hold = false; $('#panel').scrollTop = top; } }).catch(e => { console.warn(e); if (!plain) A.lost(e); });
}

const screen = {
  mode: 'room',
  draw(A, el) {
    warm(); css(); headline(A); const q = h('input', { id: 'pc-q', cls: 'field', type: 'text', inputmode: 'search', enterkeyhint: 'search', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '40', placeholder: t('pc_find'), 'aria-label': t('pc_find'), value: view.q, on: { input: () => { view.q = q.value; fill(A); }, focus: () => { const p = $('#panel'); p.scrollTop = 0; }, keydown: e => { if (e.key === 'Enter') { e.preventDefault(); q.blur(); } else if (e.key === 'Escape' && view.q) { e.stopPropagation(); clear(); } } } }), clear = () => { view.q = q.value = ''; fill(A); q.focus(); }, x = btn(t('pc_clear'), clear, 'ic', 'close'); x.id = 'pc-x'; x.hidden = !view.q;
    const room = k => h('button', { type: 'button', cls: 'b soft', 'data-room': k, on: { click: e => { view.room = k; view.q = q.value = ''; fill(A); const p = $('#panel'), b = e.currentTarget; p.scrollTop = 0; b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: A.calm ? 'auto' : 'smooth' }); } } }, h('span', null, t(k === '' ? 'pc_often' : k === 'small' ? 'pc_small' : 'g_' + k)));
    put(el, h('div', { cls: 'pc' }, h('div', { cls: 'row pc-top' }, h('div', { cls: 'pc-q' }, q, x)), h('div', { cls: 'strip pc-rooms' }, [''].concat(GROUPS).map(room)), h('div', { id: 'pc-view' }))); done(A, el); fill(A); const p = $('#panel'); hold = top > 0; p.onscroll = () => { if (S.screen === 'pick' && !hold) top = p.scrollTop; }; if (view.room) { const b = el.querySelector('.pc-rooms .on'), r = b && b.parentElement; if (r) r.scrollLeft = b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2; }
  },
  update(A) { fresh(A); },
  facts: A => last && S.sel === last ? { ...facts.forPlan(), quiet: true } : { glow: null, places: [], hot: new Set(), pass: null, quiet: true },
  leave() { last = order = null; view.q = view.room = ''; top = 0; hold = false; $('#panel').onscroll = null; },
  on: { pick(A, id) { if (id) { S.sel = id; A.go('answer'); } }, open() { }, place(A, i) { const f = facts.places()[i]; if (f) { S.sel = last; } }, wall() { }, gap() { }, live() { } }
};
export default screen;
