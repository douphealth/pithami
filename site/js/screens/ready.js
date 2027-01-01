/* Ready rooms. kinds: nine furnished pictures, one tap. ready: that room in the person's own size, three ways to furnish it, each with its numbers.
   Everything happens in a draft; the person's rooms change only with the main button. The furniture and every number come from starter.js. */
import { S, meta, mark, newRoom, put, save, touched } from '../store.js';
import { t, thing, metres, one } from '../words.js';
import { unit, inches, squareFeet } from '../units.js';
import { bounds, area } from '../geom.js';
import { newId } from '../catalog.js';
import { setSize, reshape, blocked } from '../fit.js';
import { pack, unpack } from '../share-code.js';
import { check } from '../engine.js';
import { pinchPoints } from '../plan.js';
import { $, h, add, btn, tapeBox, say } from '../dom.js';
import { TYPE, TYPES, ready as furnish, warmUp } from '../starter.js';
import { HOME, PICTURES } from '../demo-home.js';
import { kept, stage, unstage, areaText, typeName, len } from '../start-kit.js';
import { facts } from './answer.js';
import { thumb } from './rooms.js';

/* the draft: { room (with its furniture), key (the version shown), wish (the version the person chose), out (answer of starter.js), sized, own (id of the room it goes into), made } */
let D = null, L = null, W = null, base = null; const copy = v => JSON.parse(JSON.stringify(v)), dims = r => { const b = bounds(r.poly); return [b[2] - b[0], b[3] - b[1]]; };
/* the same kind of thing keeps its name from one version to the next, so that it glides to its new place */
const named = L => { const n = {}; return L.map(i => { n[i.kind] = (n[i.kind] || 0) + 1; return { ...i, id: 'r' + i.kind + n[i.kind] }; }); };
const draft = (room, key, o = {}) => { D = { room: { ...room, items: named(room.items) }, key, wish: key, out: null, sized: false, own: null, made: null, busy: false, again: false, walk: null, ...o }; return D; };
function begin(want) { // { home: a room of the drawn home } or { type } or { own: id of a room that is there already }
  if (want && want.own) { const r = S.rooms.find(q => q.id === want.own); if (r) return draft({ ...copy(r), items: [] }, null, { own: r.id, sized: !r.guess.size }); } if (want && want.home) { const q = HOME.find(r => r.type === want.home); if (q) return draft(unpack(q.code), q.key); }
  if (want && want.type) { const [key, code] = PICTURES[want.type] || PICTURES.living; return draft(unpack(code), key); } if (D) return D; const k = kept().ready, r = k && unpack(k.code); return r ? draft(r, k.key, { sized: !!k.sized, own: S.rooms.some(q => q.id === k.own) ? k.own : null }) : begin({ type: 'living' });
}
const remember = () => { kept().ready = { code: pack({ ...D.room, name: '' }), key: D.key, sized: D.sized, own: D.own }; save(); };

/* ---------- asking starter.js. While a wall is pulled the last answer counts until the next one is there ---------- */
async function think(A) {
  const me = D; if (me.busy) { me.again = true; return; } me.busy = true; me.again = false; const q = { ...me.room, items: [] }; let o = null; try { o = await furnish(q, p => soon(A, me, p)); } catch (e) { console.warn(e); } me.busy = false; if (me !== D) return; if (!o) { if (me.again) think(A); return; }
  me.out = o; choose(); if (S.screen === 'ready') show(A); if (me.again) { think(A); return; } remember(); let c = null; try { c = await check(me.room); } catch { } if (!c || me !== D || me.again || me.busy || S.screen !== 'ready' || base) return; me.walk = c.walk; A.plan.set(view()); A.plan.walk(c.walk);
}
/* the first versions are there before the last: a wish that is among them is shown at once, and when nothing is shown yet the first one is */
function soon(A, me, p) { if (me !== D || me.again || S.screen !== 'ready' || !p.plans.length) return; if (me.wish ? !p.plans.some(q => q.key === me.wish) : false) return; me.out = p; choose(); show(A); }
/* the version the person wants, or the first one that goes in */
function choose() { const o = D.out, p = o.plans.find(q => q.key === D.wish) || o.plans.find(q => q.key === D.key) || o.plans[0]; D.key = p ? p.key : null; D.walk = null; const items = named(p ? p.items : o.small && o.small.items || []), r = { ...D.room, items }; D.room = { ...r, items: items.filter(i => !blocked(r, i).length) }; }
const plan = () => D.out && D.out.plans.find(q => q.key === D.key) || null;

function view() { const w = D.walk, ab = w && w.at && w.cm < 200 ? pinchPoints(D.room, w.at) : null; return { room: D.room, mode: 'size', ready: true, sel: null, glow: null, places: [], hot: new Set(), quiet: false, pass: ab ? { cm: w.cm, ab, say: unit() === 'ft' ? inches(Math.floor(w.cm + 0.05), Math.floor) : '' } : null }; }

/* ---------- words and numbers ---------- */
/* "94 cm|to pass": the first part on the yellow plate */
function fact(f) {
  const ft = unit() === 'ft', way = ['pass', 'between', 'play'].includes(f.k) ? Math.floor : Math.round, v = { ...f, len: len(f.cm || 0, way), u: ft ? '' : t('cm') + ' ' }; let k = 'st_f_' + f.k; if (f.k === 'pass' && f.cm >= 200) { k += 'Wide'; v.len = ft ? inches(200, way) : '2 ' + t('m'); } if (f.k === 'desk' && f.bare) k += 'Bare'; if (f.w) v.size = ft ? inches(f.w, way) + ' × ' + inches(f.d, way) : f.w + ' × ' + f.d;
  if (f.k === 'tv') v.far = ft ? inches(f.cm) : one(f.cm / 100) + ' ' + t('m'); if (f.k === 'free') v.area = ft ? t('st_sqft', { n: squareFeet(f.sqm * 1e4) }) : t('st_sqm', { n: String(f.sqm).replace('.', t('cm') === 'εκ.' ? ',' : '.') }); const [a, b] = t(k, v).split('|'); return h('p', null, h('span', { cls: 'plate' }, a), h('span', null, b));
}
const lower = s => s.charAt(0).toLowerCase() + s.slice(1);
function head(A) {
  const o = D.out, p = plan(), name = typeName(D.room.type), n = areaText(area(D.room.poly)); if (!o) { A.head({ word: name, sub: n + ', ' + lower(t('st_working')), state: 'none' }); return; }
  if (!p) { const l = o.small && o.small.lack; A.head({ word: t('st_small', { room: lower(name) }), sub: l ? t('st_lack', { A: thing(l.kind), len: len(Math.max(1, Math.ceil(l.cm)), Math.ceil) }) : t('st_smallMore'), state: D.room.items.length ? 'tight' : 'no' }); return; }
  A.head({ word: name, sub: n + ', ' + lower(t(p.tight ? 'st_long' : 'st_p_' + p.key)), state: p.tight ? 'tight' : 'fits' });
}
/* everything but the two number boxes, which may be in use */
function show(A) {
  head(A); A.plan.set(view()); const a = $('#st-three'), b = $('#st-facts'), m = $('#st-take'); if (!a) return; const o = D.out, p = plan();
  /* the buttons stay the same ones while versions are still coming, so that a finger on its way never misses */
  const have = new Map([...a.children].map(e => [e.dataset.key, e])), L3 = (o ? o.plans : []).map(q => { const e = have.get(q.key) || btn(t('st_p_' + q.key), () => pickPlan(A, q.key), 'soft'); e.dataset.key = q.key; e.classList.toggle('on', q.key === D.key); e.setAttribute('aria-pressed', q.key === D.key); return e; }), soonMore = !o || o.part; while (soonMore && L3.length < 3) L3.push(h('span', { cls: 'st-wait' })); if (L3.length !== a.children.length || L3.some((e, i) => a.children[i] !== e)) a.replaceChildren(...L3); a.setAttribute('aria-busy', !!soonMore); a.hidden = !soonMore && L3.length < 2;
  if (!o) b.replaceChildren(h('p', null, t('st_working'))); else if (p) b.replaceChildren(...p.facts.map(fact)); else { const N = [...new Set(D.room.items.map(i => thing(i.kind)))]; b.replaceChildren(h('p', { cls: 'st-list' }, N.length ? [h('b', null, t('st_goes') + ' '), N.join(', ')] : t('st_nothing'))); }
  m.firstElementChild.textContent = t(!o || p ? D.own ? 'st_takeInto' : 'st_take' : D.room.items.length ? 'st_takeSome' : 'st_takeEmpty'); document.querySelectorAll('#scr .st-usual .b').forEach(e => { const [w, d] = dims(D.room), on = Math.round(w) === +e.dataset.w && Math.round(d) === +e.dataset.d; e.classList.toggle('on', on); e.setAttribute('aria-pressed', on); });
}
function pickPlan(A, key) { D.wish = key; choose(); A.plan.walk(null); show(A); remember(); const me = D; check(me.room).then(c => { if (c && me === D && S.screen === 'ready' && !base) { me.walk = c.walk; A.plan.set(view()); A.plan.walk(c.walk); } }).catch(() => { }); }
function resize(A, w, d, sized) { const r = setSize(base || D.room, w, d); D.room = tidy(r); if (sized) D.sized = true; A.plan.walk(null); D.walk = null; const [a, b] = dims(D.room); L.set(a); W.set(b); show(A); think(A); }
/* what no longer fits while the size changes is not shown; starter.js puts it somewhere else in a moment */
const tidy = r => ({ ...r, items: r.items.filter(i => !blocked(r, i).length) });

/* what the person may have changed since: not only the furniture */
const face = r => JSON.stringify([r.items, r.openings, r.fixed, r.poly, r.h, r.name || '', r.guess, r.floor, r.style]);
/* into the person's rooms */
function take(A) {
  const items = D.room.items.map(i => ({ ...i, id: newId('i'), guess: true })), there = S.rooms.find(r => r.id === D.own), same = D.made && S.rooms.find(r => r.id === D.made.id && face(r) === D.made.was); let r;
  if (there) { if (S.room !== there) { S.room = there; S.back = []; S.fwd = []; } mark(); r = { ...there, poly: D.room.poly, openings: D.room.openings, items: there.items.concat(items) }; }
  else { if (same) S.room = same; else if (touched(S.room)) newRoom(); S.back = []; S.fwd = []; const T = D.room.type; r = { ...D.room, id: S.room.id, name: T === 'kids' || T === 'studio' ? typeName(T) : '', items, guess: { size: !D.sized, door: true, window: true } }; }
  S.sel = null; put(r); const m = meta(); m.auto = items.map(i => i.id); delete m.real; D.made = { id: r.id, was: face(S.room) }; delete kept().ready; facts.fit = facts.check = facts.gap = null; A.walkNow = true; if (!items.length) { A.go('door'); return; } A.go('answer'); say(t('st_taken'), null, 4200);
}

export const warm = () => warmUp();
export const ready = {
  mode: 'size',
  draw(A, el) {
    if (A.readyFor || !D) { begin(A.readyFor); A.readyFor = null; } const [w, d] = dims(D.room), box = (id, key, value, f) => tapeBox({ id, label: t(key), value, metres: true, min: 100, max: 1500, on: f, end() { remember(); }, wrong: s => say(t(s ? 'minRoom' : 'maxRoom')) });
    L = box('st-len', 'length', w, v => resize(A, v, dims(D.room)[1], true)); W = box('st-wid', 'width', d, v => resize(A, dims(D.room)[0], v, true)); const U = (TYPE[D.room.type] || TYPE.living).usual;
    add(el, h('div', { cls: 'st-in' }, L.el, W.el), h('div', { cls: 'st-row st-usual', role: 'group', 'aria-label': t('st_sizes') }, U.map(([a, b]) => { const e = btn(metres(a).replace(/0$/, '') + ' × ' + metres(b).replace(/0$/, ''), () => { resize(A, a, b, false); }, 'soft'); e.dataset.w = a; e.dataset.d = b; e.setAttribute('aria-label', t('st_usualSize', { a: metres(a), b: metres(b) })); return e; })),
      h('div', { cls: 'st-row', id: 'st-three', role: 'group', 'aria-label': t('st_versions') }), h('div', { cls: 'st-facts', id: 'st-facts', 'aria-live': 'polite' }), (() => { const m = btn(t('st_take'), () => take(A), 'main'); m.id = 'st-take'; return m; })());
    if (!D.own) { const o = btn(t('st_other'), () => A.go('kinds'), 'soft'); $('#over').append(o); } show(A); if (!D.out) think(A); else if (D.walk) A.plan.walk(D.walk);
  },
  facts: () => view(),
  leave(A) { base = null; A.plan.walk(null); A.plan.set({ ready: false, room: S.room, pass: null }); },
  on: {
    grab(A) { base = copy(D.room); A.plan.walk(null); D.walk = null; },
    pull(A, poly) { const b = bounds(poly); if (b[2] - b[0] < 100 || b[3] - b[1] < 100 || b[2] - b[0] > 1500 || b[3] - b[1] > 1500) return; const o = base; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], a = o.poly[i], c = o.poly[(i + 1) % poly.length]; if (Math.hypot(q[0] - p[0], q[1] - p[1]) < 15 || (q[0] - p[0]) * (c[0] - a[0]) + (q[1] - p[1]) * (c[1] - a[1]) <= 0) return; } D.room = tidy(reshape({ ...o, items: D.room.items }, poly)); D.sized = true; const [w, d] = dims(D.room); L.set(w); W.set(d); show(A); think(A); },
    drop(A) { base = null; think(A); }, wall(A, i) { if (D.room.poly.length === 4) (i % 2 ? W : L).inp.focus(); }, pick() { }, open() { }, place() { }, gap() { }, slide() { }, spot() { }, live() { }, locked() { }
  }
};

export const kinds = {
  mode: 'room',
  draw(A) {
    A.head({ word: t('st_h_kinds'), sub: t('st_s_kinds') }); warmUp(); const small = (r, w, hh) => { const [a, b] = dims(r); return thumb(r, w, Math.min(hh, Math.round((w - 8) * (b + 28) / (a + 28)) + 8), A.dark); }, fill = () => { const W = (B.W - 32 - 12) / 3, H = (B.H - 12 - 2 * Math.min(22, innerHeight * 0.024)) / 3; B.over.replaceChildren(...TYPES.map(k => { const b = h('button', { type: 'button', cls: 'st-kd', 'data-type': k, on: { click: () => { A.readyFor = { type: k }; A.go('ready'); } } }, small(unpack(PICTURES[k][1]), Math.min(230, W - 6), Math.max(40, Math.min(190, H - 40))), h('span', null, typeName(k))); return b; })); }, B = stage('st-kinds', fill); fill();
  },
  leave() { unstage(); }, facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }), on: { grab() { }, pick() { }, open() { }, wall() { }, live() { }, drop() { }, slide() { }, place() { }, gap() { }, spot() { } }
};
