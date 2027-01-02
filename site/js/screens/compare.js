/* Two or more real products tried in the person's own room: does it stand there, does it come in, what is left, what is still open, and which one to take and why.
   try1(product) is the whole judgement, without the page; js/report.js prints the same. */
import { S, meta, mark, put, save, flush } from '../store.js';
import { t, thing, lang, exact, readSize } from '../words.js';
import { unit } from '../units.js';
import '../words-more.js';
import { $, h, add, btn, icon, sheet, shut, say } from '../dom.js';
import { KINDS, newId } from '../catalog.js';
import { make, setSize } from '../fit.js';
import { fit, check } from '../engine.js';
import { stage, unstage, kept } from '../start-kit.js';
import { M, spot, hardest, kindest, askFor, RANK } from '../sure.js';
import { word, longWord, span, named, askText, leftText, tidy } from '../words-sure.js';
import { road, solve, verdict as wayVerdict, deliveryState, routeWord, options, optionText } from './way.js';
import { breakdown } from '../delivery.js';
import { mini } from '../shop-card.js';
import { READY, product } from '../products.js';
import { readProduct } from '../product-read.js';
import { facts, warnText } from './answer.js';
import { ceilingNote } from '../status.js';

export const ready = new Promise(r => { if ($('#mocss')) { r(); return; } document.head.append(h('link', { rel: 'stylesheet', href: '/more.css', id: 'mocss', on: { load: r, error: r } })); });
const mine = () => (Array.isArray(kept().mine) ? kept().mine : []).map(product).filter(Boolean);
export const all = () => [...READY, ...mine()];
const picked = () => { const m = meta(), L = all(); if (!Array.isArray(m.cmp)) { const k = (S.room.items.find(i => i.id === S.sel) || {}).kind, same = READY.filter(p => p.kind === k); m.cmp = (same.length > 1 ? same : READY.slice(0, 2)).map(p => p.id); } return m.cmp.map(id => L.find(p => p.id === id)).filter(Boolean); };
const day = d => d ? new Date(d + 'T12:00:00').toLocaleDateString(lang() === 'el' ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '–';
export const source = p => t(p.by === 'mine' ? 'cmp_srcMine' : 'cmp_src', { d: day(p.checked) });
/* a product as a piece of this room; a size from a maker's page is good to half a centimetre, one that a person typed to 0.4 */
const piece = p => { const [w, d, H] = p.dims, s = v => M(v, p.by === 'mine' ? 'typed' : 'shop', p.checked ? { t: Date.parse(p.checked + 'T12:00:00Z') } : {}); return { ...make(p.kind, { w, d, h: H, ...(KINDS[p.kind].role === 'round' ? { d: w } : {}) }), id: 'cmp', sure: { w: s(w), d: s(d), h: s(H) } }; };
/* a sofa is compared with the sofa that is chosen in the plan: it would stand in its place, not beside it */
const yields = p => { const i = S.room.items.find(q => q.id === S.sel), role = k => KINDS[k].role; return i && (i.kind === p.kind || /^(sofa|bed)$/.test(role(i.kind)) && role(i.kind) === role(p.kind)) ? i : null; };
const patient = async (f, ...a) => { for (let i = 0; i < 5; i++) { const r = await f(...a); if (r) return r; } return null; };

export async function try1(p, turn = 0) {
  const old = yields(p), room = old ? { ...S.room, items: S.room.items.filter(i => i !== old) } : S.room, base = room, it = piece(p), F = await patient(fit, base, it), places = F ? [F.place, ...(F.places || [])].filter((q, i, L) => q && L.findIndex(o => o && Math.hypot(o.x - q.x, o.y - q.y) < 25 && Math.abs(o.r - q.r) < 5) === i).slice(0, 4) : [], w = { ...road(), cartons: p.cartons.length ? { cmp: p.cartons } : {} }, way = solve(it, w), W = wayVerdict(way);
  const out = { p, it, old, rest: room.items, places, at: 0, way, wayWord: W, room: 'none', state: 'none', low: 0, high: 0, walk: null, asks: [], hard: null, boxed: !!p.cartons.length, alt: optionText(options(it, w), it) };
  if (room.guess?.draft) {
    out.room = 'unsure'; out.asks.push(t('unknownWall'));
    if (way.each) out.asks.push(t('cmp_o_turn')); else if (W.ask) out.asks.push(W.ask.text || W.sub);
    out.state = way.state !== 'none' && RANK[way.state] > RANK[out.room] ? way.state : out.room;
    return out;
  }
  if (!places.length || F.state === 'no') { const K = await patient(fit, ...kindest(base, it, setSize)); out.room = K && K.state !== 'no' ? 'tight' : 'no'; if (out.room !== 'no') { const c = spot({ ...room, items: [...room.items, { ...it, ...(F && F.place || { x: 0, y: 0 }) }] }, { ...it, ...(F && F.place || {}) }).filter(q => q.axis !== 'up').sort((a, b) => b.e - a.e)[0]; if (c) { if (c.soft) out.room = 'unsure'; const q = c.parts.slice().sort((a, b) => b.m.e - a.m.e)[0]; out.asks.push(askText(q, named(q, room))); } } }
  else {
    out.at = turn % places.length; const q = places[out.at], at = { ...it, x: q.x, y: q.y, r: q.r }, whole = { ...room, items: [...room.items, at] }, L = spot(whole, at), H = hardest(L), c = await patient(check, whole); out.placed = at; out.hard = H; out.up = L.find(s => s.axis === 'up'); out.roof = ceilingNote(whole, at); const F0 = H.open ? hardest(L.filter(s => s.axis !== 'up')) : H; /* what is left over is counted on measured sides only */ if (F0) { out.low = Math.max(0, F0.low); out.high = F0.high; } out.walk = c && c.walk ? Math.max(0, Math.floor(c.walk.cm)) : null; out.warnings = c ? c.warnings.filter(v => v.a === 'cmp' || v.b === 'cmp') : [];
    out.room = RANK[H.state] > RANK[F.state] ? H.state : F.state; if (room.guess?.illustrative && out.room === 'fits') out.room = 'unsure'; const ask = askFor(H); if (ask) out.asks.push(askText(ask, named(ask, room)));
  }
  if (way.each) out.asks.push(t('cmp_o_turn')); else if (W.ask) out.asks.push(W.ask.text || W.sub); out.state = way.state !== 'none' && RANK[way.state] > RANK[out.room] ? way.state : out.room; out.parts = breakdown(way, out.room, room); return out;
}
/* best first: the answer, then what is left over at the worst end of the measurements, then the room to walk */
export const order = L => L.slice().sort((a, b) => RANK[a.state] - RANK[b.state] || Number(b.boxed) - Number(a.boxed) || b.low - a.low || (b.walk || 0) - (a.walk || 0));
/* tight because of what stands around it, not because of a length that is still a guess */
const crowd = r => r.room === 'tight' ? (r.warnings || []).map(w => warnText(w, r.it)).filter(Boolean)[0] || '' : '';
const short = p => p.by === 'mine' ? p.name.length > 24 ? p.name.slice(0, 23) + '…' : p.name : p.name.split(' ')[0];
/* which one, and why. Never more than the numbers say */
export function advice(L) {
  const O = order(L), top = O[0]; if (!top) return null; if (top.state === 'no') return { word: t('cmp_none'), state: 'no', why: O.map(o => o.p.name + ': ' + t(o.room === 'no' ? 'su_no' : 'cmp_why_noway')), top: null };
  if (top.state === 'tight' && !top.asks.length && crowd(top)) return { word: t('cmp_tightFit', { name: short(top.p) }), state: 'tight', why: [tidy(crowd(top) + '.')], top };
  if (top.state === 'unsure' || top.state === 'tight') return { word: t(top.way.each && top.room === 'fits' ? 'cmp_best' : 'cmp_first', { name: short(top.p) }), state: top.state, why: [top.way.each && top.room === 'fits' ? tidy(t('cmp_why_fits', { n: span(top.low) })) : top.p.name + ': ' + longWord(top.state) + '.', ...top.asks.slice(0, 2).map(what => t('cmp_why_open', { what })), ...(top.room === 'fits' && top.roof ? [top.roof] : [])], top };
  const next = O[1], why = [t('cmp_why_fits', { n: span(top.low) })]; if (O.length > 1 && O.slice(1).every(o => o.state !== 'fits')) why.push(t('cmp_why_only')); else if (next && top.low - next.low >= 1) why.push(t('cmp_why_more', { n: span(top.low - next.low), other: next.p.name })); if (top.way.state !== 'none') why.push(t('cmp_why_way')); if (top.roof) why.push(top.roof); return { word: t('cmp_best', { name: short(top.p) }), state: 'fits', why: why.map(tidy), top };
}
/* everything for the report */
export async function results() { const out = []; for (const p of picked()) out.push(await try1(p, (meta().cmpAt || {})[p.id] || 0)); return out; }

const unfolded = new Set();
let A, el, B = null, R = [], run = 0, sel = null;
const example = () => !!S.room.guess?.draft || (S.room.guess.size && !S.room.items.length && !S.room.name && !meta().mine);
async function work() { const n = ++run, L = picked(); R = R.filter(r => L.some(p => p.id === r.p.id)); draw(true); const out = []; for (const p of L) { const r = await try1(p, (meta().cmpAt || {})[p.id] || 0); if (n !== run) return; out.push(r); } R = out; if (S.screen !== 'compare') return; draw(false); }
function paint() { if (!B) return; const c = B.c, r = R.find(q => q.p.id === sel) || R[0]; c.setTransform(B.dpr, 0, 0, B.dpr, 0, 0); c.clearRect(0, 0, B.W, B.H); const at = r && r.placed; mini(c, at ? { ...S.room, items: [...r.rest, at] } : S.room, [6, 6, B.W - 12, B.H - 12], { sel: at ? 'cmp' : null, dark: A.dark }); B.el.setAttribute('role', 'img'); B.el.setAttribute('aria-label', r ? `${r.p.name}. ${t('cmp_room')}: ${longWord(r.room)}. ${t('cmp_way')}: ${r.way.each ? t('su_each') + ' — ' + t('cmp_o_turn') : r.way.state === 'none' ? t('wa_none') : r.wayWord.word}.` : t('cmp_h')); }
function card(r) {
  const p = r.p, on = r.p.id === sel, chip = (s, w) => h('span', { cls: 'chip', 'data-fit': s }, icon(s === 'fits' ? 'check' : s === 'no' ? 'close' : 'alert'), w), lines = [];
  if (r.old) lines.push(t('cmp_instead', { A: thing(r.old.kind) }));
  if (r.placed) { lines.push(...[r.hard.open ? '' : leftText(r.hard), r.roof].filter(Boolean)); if (r.walk !== null) lines.push(t('cmp_walk', { n: span(r.walk) })); if (crowd(r)) lines.unshift(crowd(r)); }
  const W = r.wayWord, turns = r.way.each, P = r.parts || breakdown(r.way, r.room, S.room), lbl = s => s === 'none' ? '–' : deliveryState(s);
  const routeDetail = r.way.at >= 0 ? `${t('wa_v_openings')}: ${lbl(P.openings)} · ${t('wa_v_turns')}: ${lbl(P.turns)} · ${t('wa_v_continuous')}: ${routeWord(P.continuousRoute)}` : null;
  return h('li', { cls: 'cmp-card' + (on ? ' on' : '') }, h('button', { type: 'button', cls: 'cmp-top', 'aria-pressed': String(on), on: { click: () => { sel = p.id; draw(false); } } }, h('b', null, p.name), h('small', null, [p.maker, p.dims.map(exact).join(' × ') + ' ' + t('cm')].filter(Boolean).join(' · '))),
    h('div', { cls: 'cmp-chips' }, chip(r.room, t('cmp_room') + ': ' + (r.room === 'fits' && r.roof ? t('cmp_onFloor') : word(r.room))), chip(turns ? 'unsure' : r.way.state, t('cmp_way') + ': ' + (turns ? t('su_each') : r.way.state === 'none' ? t('wa_none') : W.word))),
    ...lines.map(s => h('p', null, s)), ...r.alt.map(s => h('p', { cls: 'cmp-alt' }, s)), ...r.asks.map(what => h('p', { cls: 'cmp-ask' }, icon('ruler'), t('cmp_why_open', { what }))), h('p', { cls: 'cmp-src' }, source(p) + ' ', p.url ? h('a', { href: p.url, target: '_blank', rel: 'noopener noreferrer nofollow' }, t('cmp_page')) : null), h('details', { cls: 'fold', open: unfolded.has(p.id), on: { toggle: e => { if (e.target.open) unfolded.add(p.id); else unfolded.delete(p.id); } } }, h('summary', null, t('nx_more')), routeDetail ? h('p', { cls: 'cmp-src' }, routeDetail) : null, h('p', { cls: 'cmp-src' }, r.boxed ? t('cmp_boxes', { l: p.cartons.map(b => b.map(exact).join('×')).join(', ') }) : t('cmp_noBox'))),
    on ? h('div', { cls: 'cmp-acts' }, r.places.length > 1 ? btn(t('cmp_other'), () => { const m = meta(); m.cmpAt = { ...(m.cmpAt || {}), [p.id]: (r.at + 1) % r.places.length }; save(); work(); }, 'soft', 'turn') : null, r.placed ? btn(t('cmp_put'), () => place(r), 'soft', 'plan') : null, r.placed ? btn(t('cmp_3d'), () => place(r, true), 'soft', 'cube') : null, turns ? btn(t('wa_way'), () => { flush(); A.go('way'); }, 'soft', 'come') : null, btn(t('cmp_drop'), () => { meta().cmp = picked().map(q => q.id).filter(id => id !== p.id); save(); work(); }, 'text', 'bin')) : null);
}
/* the chosen one becomes a piece of the room, with its sizes, their source and its boxes */
function place(r, three) { mark(); const id = newId('i'), it = { ...r.placed, id }; put({ ...S.room, items: [...S.room.items.filter(i => !r.old || i.id !== r.old.id), it] }); if (r.p.cartons.length) { const w = road(); w.cartons = { ...(w.cartons || {}), [id]: r.p.cartons.map(b => b.slice()) }; w.piece = id; } S.sel = id; meta().mine = 1; facts.fit = facts.check = null; A.walkNow = true; save(); A.go('answer'); if (three) import('../views.js').then(v => v.show(A, '3d')).catch(A.lost); }

function draw(busy) {
  el.replaceChildren(); if (!B) B = stage('cmp-plan', paint); const L = picked();
  if (example()) { A.head({ word: t('cmp_h'), sub: t('cmp_noRoom') }); add(el, btn(t('cmp_roomGo'), () => A.go('size'), 'main', 'ruler'), btn(t('cap_h'), () => A.go('capture'), 'soft', 'camera')); paint(); return; }
  if (!sel || !L.some(p => p.id === sel)) sel = L[0] && L[0].id; const V = !busy && R.length > 1 ? advice(R) : null; if (V && V.top && !draw.told) { sel = V.top.p.id; draw.told = true; }
  A.head(busy ? { word: t('su_wait'), sub: t('cmp_busy') } : V ? { word: V.word, sub: V.why.join(' '), state: V.state } : { word: t('cmp_h'), sub: t('cmp_s') }); paint();
  add(el, busy ? h('p', { cls: 'hint', role: 'status' }, t('cmp_busy')) : h('ul', { cls: 'cmp-list' }, order(R).map(card)), h('div', { cls: 'row foot' }, btn(t('cmp_choose'), choose, R.length > 1 ? 'soft' : 'main', 'plus'), R.length > 1 && !busy ? btn(t('cmp_report'), () => import('../report.js').then(m => m.report(A, true)).catch(A.lost), 'main', 'print') : null), h('p', { cls: 'hint' }, t('cmp_ads') + ' ' + t('cmp_again') + ' ' + t('cmp_picture')));
}
function choose() {
  const on = new Set(picked().map(p => p.id)), row = p => { const i = h('input', { type: 'checkbox', checked: on.has(p.id), on: { change: e => { if (e.target.checked) on.add(p.id); else on.delete(p.id); } } }); return h('li', null, h('label', { cls: 'cmp-pick' }, i, h('span', null, h('b', null, p.name), h('small', null, [thing(p.kind), p.maker, p.dims.map(exact).join(' × ')].filter(Boolean).join(' · '))))); };
  sheet(t('cmp_choose'), [h('ul', { cls: 'cmp-picks' }, all().map(row)), btn(t('cmp_add'), () => form(), 'soft', 'plus'), h('div', { cls: 'foot' }, btn(t('cmp_save'), () => { meta().cmp = [...on].slice(0, 6); draw.told = false; save(); shut(true); work(); }, 'main', 'check'))], { cls: 'tall' });
}
/* a product that another app handed over (share → Pithami) waits here until the comparison is open */
let shared = ''; export const take = s => { shared = String(s || '').slice(0, 20000); };
const FORM = ['sofa', 'sofabed', 'corner', 'armchair', 'bed', 'single', 'wardrobe', 'dresser', 'sideboard', 'bookcase', 'dining', 'desk', 'tv', 'fridge', 'washer', 'other'];
function form(text = '') {
  const num = (id, label) => h('input', { cls: 'field', id, type: 'text', inputmode: 'decimal', autocomplete: 'off', maxlength: '7', 'aria-label': label, placeholder: label }), val = i => { const s = i.value.trim().replace(',', '.'); return s ? unit() === 'ft' ? Math.round(readSize(s) * 10) / 10 : Number(s) : null; }, err = h('p', { cls: 'q-error', role: 'alert' }), kind = h('select', { cls: 'field', id: 'cmp-kind' }, FORM.map(k => h('option', { value: k }, thing(k)))), txt = (id, max, mode) => h('input', { cls: 'field', id, type: 'text', maxlength: String(max), autocomplete: 'off', ...(mode ? { inputmode: mode } : {}) }), name = txt('cmp-name', 60), maker = txt('cmp-maker', 40), url = txt('cmp-url', 400, 'url'), dims = ['width', 'depth', 'height'].map((k, i) => num('cmp-d' + i, t(k))), boxes = [0, 1, 2].map(n => ['width', 'height', 'cmp_long'].map((k, i) => { const f = num('cmp-b' + n + i, t(k)); f.setAttribute('aria-label', t('cmp_box', { n: n + 1 }).split(':')[0] + ', ' + t(k)); return f; }));
  const L = (w, ...f) => h('label', { cls: 'cmp-f' }, h('span', null, w), ...f), three = (w, f) => h('fieldset', { cls: 'cmp-f' }, h('legend', null, w), h('div', { cls: 'cmp-3' }, f));
  /* what was pasted goes into the boxes below, where it is seen and can be changed; nothing is kept before "save" */
  const note = h('p', { cls: 'hint', role: 'status' }, t('cmp_pasteS')), paste = h('textarea', { cls: 'field', id: 'cmp-paste', rows: '2', maxlength: '20000', autocomplete: 'off', spellcheck: 'false' }), put = (i, v) => { i.value = v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? exact(v) : v; };
  const read = () => { const q = readProduct(paste.value, unit() === 'ft' ? 'in' : 'cm'); if (!q) { note.textContent = t(paste.value.trim() ? 'cmp_readNo' : 'cmp_pasteS'); return; } if (q.kind && FORM.includes(q.kind)) kind.value = q.kind; if (q.name) put(name, q.name); if (q.url) put(url, q.url); const got = q.dims.some(v => v !== null); if (got) dims.forEach((i, k) => put(i, q.dims[k])); if (q.cartons.length) boxes.flat().forEach((i, k) => put(i, (q.cartons[Math.floor(k / 3)] || [])[k % 3])); const n = Math.min(3, q.cartons.length); note.textContent = got || n ? t('cmp_read', { what: [got ? q.dims.map(v => v === null ? '?' : exact(v)).join(' × ') + ' ' + t('cm') : '', n ? t(n === 1 ? 'cmp_1Box' : 'cmp_nBox', { n }) : ''].filter(Boolean).join(', ') }) + (q.order ? ' ' + t('cmp_order') : '') : t('cmp_readNo'); err.textContent = ''; };
  paste.addEventListener('input', read);
  sheet(t('cmp_edit'), [L(t('cmp_paste'), paste), note, L(t('cmp_kind'), kind), L(t('cmp_name'), name), L(t('cmp_maker'), maker), L(t('cmp_url'), url), three([t('width'), t('depth'), t('height')].join(', ') + ' (' + t('cm') + ')', dims), ...boxes.map((b, n) => three(t('cmp_box', { n: n + 1 }), b)), err, h('div', { cls: 'foot' }, btn(t('cmp_save'), () => { if (boxes.some(b => { const n = b.filter(i => i.value.trim()).length; return n > 0 && n < 3; })) { err.textContent = t('cmp_badBox'); boxes.flat().find(i => !i.value.trim() && boxes.find(b => b.includes(i)).some(o => o.value.trim())).focus(); return; } const q = product({ kind: kind.value, name: name.value, maker: maker.value, url: url.value, checked: new Date().toISOString().slice(0, 10), dims: dims.map(val), cartons: boxes.map(b => b.map(val)).filter(b => b.every(v => v !== null)) }); if (!q) { err.textContent = t('cmp_bad'); name.focus(); return; } if (url.value.trim() && !q.url) { err.textContent = t('cmp_badUrl'); url.focus(); return; } kept().mine = [...mine(), q].slice(-20); meta().cmp = [...picked().map(p => p.id), q.id].slice(-6); draw.told = false; save(); shut(true); work(); }, 'main', 'check'))], { cls: 'tall' });
  if (text) { paste.value = text; read(); }
}

export default {
  mode: 'room', up: 'answer',
  draw(app, scr) { A = app; el = scr; if (example()) draw(false); else work(); if (shared) { const s = shared; shared = ''; setTimeout(() => { if (S.screen === 'compare') form(s); }, 60); } },
  leave() { run++; unstage(); B = null; R = []; sel = null; draw.told = false; },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  on: { grab() { }, pick() { }, open() { }, wall() { }, live() { }, drop() { }, slide() { }, place() { }, gap() { } }
};
void say;
