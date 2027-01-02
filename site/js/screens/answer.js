import { headroom, roofKnown } from '../clearance.js';
import { ceilingText, roomLabel } from '../status.js';
/* Screen 4: the answer in one word, as large as the screen allows, and what to do about it. */
import { S, mark, unmark, meta } from '../store.js';
import { t, thing, one, bare } from '../words.js';
import { unit, squareFeet } from '../units.js';
import { KINDS, role, flat, seatsOf } from '../catalog.js';
import { bounds, overlap, area, turn } from '../geom.js';
import { blocked, gaps, pushIn, snap, setSize } from '../fit.js';
import { fit, check, reach } from '../engine.js';
import { spot, hardest, askFor, kindest, itemM, doorSure, note, soft, stamp } from '../sure.js';
import { word as four, askText, leftText, named, told } from '../words-sure.js';
import { h, add, icon, btn, tapeBox, say, sheet, shut } from '../dom.js';
import { pinchPoints, buzz } from '../plan.js';
import { panel as openingPanel } from './openings.js';
import { tile } from './pick.js';
import { point, badges, roughWall } from './point.js';
import { isEntered } from '../delivery.js';

/* ---------- what the engine said last ---------- */
export const facts = {
  fit: null, check: null, busy: false, gap: null, kind: null, road: null,
  /* other places for the chosen piece: green, at most three, not on top of each other or of where it stands */
  places() { const F = facts.fit, it = chosen(); if (!F || !it || F.id !== it.id || !F.f.places || KINDS[it.kind].sky) return []; const out = [], box = p => ({ x: p.x, y: p.y, w: it.w, d: it.d, r: p.r }), near = (a, b) => overlap(a, b) > Math.min(it.w, it.d) * 0.35; for (const p of F.f.places) { const q = box(p); if (out.length < 3 && !near(q, box(it)) && !out.some(o => near(q, box(o)))) out.push(p); } return out; },
  forPlan() {
    const it = chosen(), F = facts.fit, ok = it && F && F.id === it.id && F.f.map && !KINDS[it.kind].sky, C = facts.check, w = C && C.walk, hot = new Set(); for (const i of S.room.items) for (const b of hits(i)) { hot.add(i.id); if (b.door) hot.add(b.door); else if (b.with !== 'wall' && b.with !== 'door') hot.add(b.with); }
    let pass = null; if (w && w.at && w.cm < 200) { const ab = pinchPoints(S.room, w.at); if (ab) pass = { cm: w.cm, ab }; } if (ok && (!facts.glow || facts.glow.map !== F.f.map)) facts.glow = { map: F.f.map, item: { ...it } }; return { glow: ok ? facts.glow : null, places: ok ? facts.places() : [], hot, pass, quiet: hot.size > 0, vague: roughWall };
  }
};
export const chosen = () => S.room.items.find(i => i.id === S.sel) || null;
/* Estimated coordinates are not evidence that collisions are impossible. */
const hits = i => blocked(S.room,i), news = () => true;
/* ask the engine again; the drawing and the words follow when it answers */
let asked = 0, evaluatedRoom = null;
export async function think(A, o = {}) {
  const n = ++asked, it = chosen(), room = S.room; evaluatedRoom = room.id; facts.busy = true; const jobs = []; if (it) jobs.push(fit(room, it).then(async f => { const still = () => n === asked && room.id === S.room.id && it.id === S.sel; if (!f || !still()) return; let kind = null; if (f.state === 'no') { kind = await fit(...kindest(room, it, setSize)); if (!still()) return; } facts.kind = kind && { id: it.id, can: kind.state !== 'no' }; facts.fit = { id: it.id, f }; settle(A, it); }));
  jobs.push(check(room).then(c => { if (c && n === asked && room.id === S.room.id) { facts.check = c; if (A.walkNow || o.walk) { A.walkNow = false; A.plan.walk(c.walk); } else if (A.plan.w || o.still) A.plan.walk(c.walk, true); } })); facts.failed = false; try { await Promise.all(jobs); } catch (e) { console.warn(e); if (n === asked) facts.failed = true; } if (n !== asked) return; facts.busy = false; road(A, room, it, n); const s = A.sc; if (s && s.update && (S.screen === 'answer' || S.screen === 'pick')) s.update(A);
}
/* can it be carried, standing, from the door to where it stands? Asked last, told only when no way was found */
function road(A, room, it, n) { facts.road = null; if (!it || flat(it) || KINDS[it.kind].sky || Math.max(it.w, it.d) < 90) return; reach(room, it).then(r => { if (n !== asked || S.sel !== it.id) return; facts.road = { id: it.id, found: r }; if (r === false && S.screen === 'answer' && !A.openId) A.sc.extra(A, A.verdict, chosen()); }).catch(() => { }); }
/* a piece that the app placed itself follows the best place when it no longer fits where it stands */
function settle(A, it) { const f = facts.fit.f, now = chosen(); if (!now || now.id !== it.id || !(meta().auto || []).includes(it.id) || now.lock) return; if (f.place && blocked(S.room, now).length) { Object.assign(now, { x: f.place.x, y: f.place.y, r: f.place.r }); A.changed(); think(A, { still: true }); } }

const red = w => ['overlap', 'outside', 'door'].includes(w.kind) || w.red === true || (w.kind === 'pass' || w.kind === 'bed') && w.cm < 60, itemOf = id => S.room.items.find(i => i.id === id), kindOf = id => { const i = itemOf(id) || S.room.openings.find(o => o.id === id); return i ? i.kind : 'other'; };
export function warnText(w, extra) { // extra: a piece that is only being tried and is not in the room
  const kindAt = id => extra && extra.id === id ? extra.kind : kindOf(id), cm = Math.max(0, Math.floor(w.cm + 0.05)), a = w.a && kindAt(w.a), b = w.b && kindAt(w.b), v = { cm: Math.max(1, cm), A: a && thing(a, 'A'), b: b && thing(b, 'b'), sb: b && thing(b, 's') };
  switch (w.kind) {
    case 'ceiling': return t('tooTall', {n: Math.ceil(w.cm)});
    case 'headroom': return t('closeTop', {n: cm});
    case 'overlap': return t('w_overlap', v); case 'outside': return t('w_outside', { ...v, cm: Math.max(1, Math.round(w.cm)) }); case 'door': { const i = itemOf(w.a) ? a : b; return t('w_door', { sb: thing(i || 'other', 's'), b: thing(i || 'other', 'b') }); }
    case 'pass': return cm < 25 ? t('w_passNo') : a || b ? t('w_passTo', { cm, sb: thing(itemOf(w.b) ? b : a || b, 's'), b: thing(itemOf(w.b) ? b : a || b, 'b') }) : t('w_pass', { cm }); case 'bed': return cm < 4 ? t('w_bedWall') : t('w_bed', { cm }); case 'window': return t('w_window', v);
    case 'front': return t(w.open ? 'w_open' : w.side ? 'w_side' : (KINDS[a] || {}).opens ? 'w_front' : 'w_frontSit', { ...v, cm, need: Math.round(w.need || 0) }); } return '';
}
/* { state, word, sub, plain } for one piece, or for the whole room */
let shown = '';
export function verdict(it) {
  const v = floorOnly(doubted(it), it), key = S.room.id + '/' + (it ? it.id : ''), wait = { state: 'none', word: t('su_wait'), sub: '', plain: '' };
  /* nothing is called a fit before the check of this very room and piece has come back: a page that was opened again says that it is working it out */
  if (v.state === 'fits' && facts.failed) return { state: 'unsure', word: four('unsure'), sub: t('oops'), plain: t('oops') };
  if (v.state === 'fits' && (facts.busy || S.room.items.length && !facts.check) && shown !== key) return wait;
  if (v.state === 'fits') shown = key; else if (v.state !== 'none') shown = '';
  return v;
}
/* a yes reaches only as far as what was measured: without a ceiling it is a yes for the floor */
function floorOnly(v, it) {
  if (v.state !== 'fits' || S.room.guess?.draft || !S.room.items.length || roofKnown(S.room)) return v;
  const word = t(it ? 'a_floor' : 'a_allFloor'); return { ...v, word, plain: word + '. ' + t('roofOpen') + ' ' + (v.sub || '') };
}
/* the answer for exact numbers, and then what the doubt of the numbers leaves of it */
function doubted(it) {
  if (S.room.guess?.draft) {
    const has = !!it || S.room.items.length > 0;
    return has ? { state: 'unsure', word: four('unsure'), sub: t('unknownWall'), plain: t('unknownWall'), lead: t('draftStatus') } : { state: 'none', word: t('draftStatus'), sub: t('unknownWall'), plain: t('unknownWall') };
  }
  const v = placementVerdict(it); if (v.state === 'none' || v.here && v.f && v.f.place) return v; const L = it ? [it] : S.room.items.filter(i => !flat(i)), all = L.map(i => ({ i, c: hardest(spot(S.room, i)) })).filter(q => q.c), up = L.map(i => ({ i, c: spot(S.room, i).find(c => c.axis === 'up') }));
  if (v.state === 'no') {
    const roof = up.find(q => headroom(S.room, q.i).state === 'no'); let c = null, i = it; if (roof) { if (roof.c.state === 'no') { const p = roof.c.soft && askFor(roof.c); return p ? { ...v, ask: p, lead: t('su_byGuessNo') } : v; } c = roof.c; i = roof.i; } else if (!it || !facts.kind || facts.kind.id !== it.id || !facts.kind.can) return v;
    if (!c) { c = spot(S.room, it).filter(q => q.axis !== 'up').sort((a, b) => b.e - a.e)[0]; if (!c) return v; } const weak = c.soft, p = c.parts.slice().sort((a, b) => soft(b.m) - soft(a.m) || b.m.e - a.m.e)[0], sub = askText(p, named(p, S.room));
    return { state: weak ? 'unsure' : 'tight', word: four(weak ? 'unsure' : 'tight'), sub, plain: (weak ? t('su_byGuessNo') + ' ' : v.sub ? v.sub + '. ' : '') + sub, ask: p, f: v.f, lead: weak ? t('su_byGuessNo') : v.sub };
  }
  const hard = all.sort((a, b) => ['fits', 'tight', 'unsure', 'no'].indexOf(b.c.state) - ['fits', 'tight', 'unsure', 'no'].indexOf(a.c.state) || a.c.low - b.c.low)[0]; if (!hard || hard.c.state === 'fits') return v;
  const c = hard.c, p = askFor(c); if (c.state === 'tight' && !p) return v.state === 'tight' ? v : { ...v, state: 'tight', word: four('tight'), sub: ceilingText(S.room, hard.i) || leftText(c), plain: leftText(c) };
  const name = p && named(p, S.room), sub = p ? askText(p, name) : leftText(c), lead = c.open && v.state !== 'no' ? t('roofFloor') : c.state === 'unsure' ? v.state === 'fits' ? t(c.parts.some(q => q.what !== 'item' && soft(q.m)) ? 'su_byGuess' : 'su_if_fits') + '.' : v.plain : leftText(c); return { ...v, state: c.state === 'no' ? 'tight' : c.state, word: four(c.state === 'no' ? 'tight' : c.state), sub, plain: lead + ' ' + sub, ask: p, lead, pass: false };
}

function placementVerdict(it) {
  const C = facts.check, W = C ? C.warnings.filter(news) : [], pass = C && C.walk && C.walk.cm, p = Math.max(0, Math.floor((pass || 0) + 0.05)), passLine = C && C.walk && C.walk.path && C.walk.path.length > 1 ? t(p >= 200 ? 'l_passWide' : p < 25 ? 'w_passNo' : p < 60 ? 'l_passOnly' : 'l_pass', { cm: p }) : C ? t('l_noDoor') : ''; // nothing is said before the engine has answered
  const tall = it || S.room.items.find(q => headroom(S.room,q).state === 'no');
  if (tall && headroom(S.room,tall).state === 'no') {
    const sub = ceilingText(S.room,tall);
    return {state:'no', word:t(it ? 'a_no' : 'a_allNo'), sub, plain:sub, no:true};
  }
  if (it) {
    const B = hits(it), F = facts.fit && facts.fit.id === it.id ? facts.fit.f : null;
    if (B.length) { if (F && F.state === 'no') { const l = F.lack && F.lack.cm > 0 ? t(F.lack.side === 'd' ? 'l_lackD' : 'l_lackW', { cm: Math.max(1, Math.ceil(F.lack.cm)) }) : t('l_noplace'); return { state: 'no', word: t('a_no'), sub: l, plain: t('a_no') + '. ' + l, no: true, f: F }; } if (!F && facts.busy) return { state: 'none', word: t('a_wait'), sub: '', plain: '' };
      const q = B[0], l = q.with === 'wall' ? t('w_outside', { A: thing(it.kind, 'A'), cm: Math.max(1, Math.round(q.cm)) }) : q.with === 'door' ? t('w_door', { sb: thing(it.kind, 's'), b: thing(it.kind, 'b') }) : t('w_overlap', { A: thing(it.kind, 'A'), b: thing(kindOf(q.with), 'b'), sb: thing(kindOf(q.with), 's'), cm: Math.max(1, Math.round(q.cm)) }); return { state: 'no', word: t('a_here'), sub: l, plain: l, here: true, f: F }; }
    const mine = W.filter(w => w.a === it.id || w.b === it.id || w.kind === 'pass'), tight = mine.length || headroom(S.room,it).state === 'tight' || F && F.state === 'tight'; return { state: tight ? 'tight' : 'fits', word: t(tight ? 'a_tight' : 'a_fits'), sub: ceilingText(S.room,it) || passLine, plain: t(tight ? 'a_tightLong' : 'a_fits') + '. ' + passLine, pass: true, f: F };
  }
  if (!S.room.items.length) return { state: 'none', word: t('a_empty'), sub: unit() === 'ft' ? t('st_areaFt', { n: squareFeet(area(S.room.poly)) }) : t('s_area', { n: one(area(S.room.poly) / 1e4) }), plain: '' }; const bad = S.room.items.some(i => hits(i).length); if (bad) return { state: 'no', word: t('a_allNo'), sub: '', plain: t('a_allNo') }; if (!C) return { state: 'none', word: t('a_wait'), sub: '', plain: '' };
  return { state: W.length ? 'tight' : 'fits', word: t(W.length ? 'a_allTight' : 'a_all'), sub: passLine, plain: passLine, pass: true };
}

/* ---------- changing the piece ---------- */
/* a new size keeps the piece at the walls it stood against */
function grow(it, key, v) {
  const G = gaps(S.room, it.id) || {}, odd = Math.round(turn(it.r) / 90) % 2, X = o => (odd ? o.d : o.w) / 2, Y = o => (odd ? o.w : o.d) / 2, x0 = X(it), y0 = Y(it), at = k => G[k] && G[k].cm < 1.2; it[key] = v; if (turn(it.r) % 90 !== 0) { pushIn(S.room, it); return; }
  const dx = X(it) - x0, dy = Y(it) - y0; if (at('w') && !at('e')) it.x += dx; else if (at('e') && !at('w')) it.x -= dx; if (at('n') && !at('s')) it.y += dy; else if (at('s') && !at('n')) it.y -= dy; pushIn(S.room, it);
}
function edit(A, f) { mark(); f(chosen()); buzz(8); A.changed(); A.draw(); think(A, { still: true }); }
export const turnIt = (A, step = 90) => { const it = chosen(); if (!it) return; if (it.lock) { say(t('locked'), [t('unlock'), () => lockIt(A)]); return; } edit(A, q => { q.r = turn(Math.round(q.r / step) * step + step); pushIn(S.room, q); hand(q.id); }); }, lockIt = A => edit(A, q => { q.lock = !q.lock; }), takeOut = A => { const n = S.sel; mark(); A.use({ ...S.room, items: S.room.items.filter(i => i.id !== n) }); S.sel = null; facts.gap = null; A.changed(); A.draw(); think(A, { still: true }); };
/* from now on this piece stands where the person put it */
const hand = id => { const m = meta(); m.auto = (m.auto || []).filter(i => i !== id); };
function moveTo(A, p) { const it = chosen(); if (!it || !p) return; mark(); Object.assign(it, { x: p.x, y: p.y, r: p.r }); buzz(10); A.walkNow = true; A.changed(); A.draw(); think(A); }

function sizeBox(A, it, key) {
  const K = KINDS[it.kind], go = v => { const q = chosen(); if (!q) return; grow(q, key, v); note(q, key); A.changed(true); live(A); think(A, { still: true }); };
  return tapeBox({ id: 'p-' + key, label: t({ w: 'width', d: 'depth', h: 'height' }[key]) + (itemM(it, key).s === 'guess' ? ', ' + t('usual') : ''), value: it[key], min: Math.min(it[key], K[key][0]), max: Math.max(it[key], K[key][1]), steps: true, start() { mark(); A.undoButtons(); }, end() { unmark(); A.changed(); soon(A); }, on: go, wrong(small) { say(t(small ? 'least' : 'most', { cm: K[key][small ? 0 : 1] })); } });
}
/* One thing to do next, and only one: what is missing for the answer is asked first (v.ask); then the way in, with the sizes of the door; then the file for the shop. */
function nextStep(A, v, it) {
  if (v.ask || v.no || v.here || !/^(fits|tight|unsure)$/.test(v.state) || !S.room.items.length || S.room.guess?.draft || S.room.guess?.illustrative) return null; const list = meta().way?.list, in1 = it && flat(it) || (list?.length && list.every(o => isEntered(o, S.room)));
  const go = in1 ? () => import('../report.js').then(m => m.report(A)).catch(A.lost) : () => A.go('way'); return h('button', { type: 'button', cls: 'next1', id: 'b-next1', on: { click: go } }, icon(in1 ? 'print' : 'come'), h('span', null, h('small', null, t('nx_t')), h('b', null, t(in1 ? 'nx_rep' : 'nx_way')), h('span', null, t(in1 ? 'nx_repS' : !S.room.guess?.door && S.room.openings.some(o => o.kind === 'door' && o.confirmed) ? 'nx_wayK' : 'nx_wayS'))), icon('back'));
}
/* without a door nobody can say how one walks past the furniture: then the line leads to the door */
const noDoor = () => !S.room.openings.some(o => o.kind === 'door' || o.kind === 'opening');
let late = 0; const soon = A => { clearTimeout(late); late = setTimeout(() => { if (S.screen === 'answer' && !A.openId) A.sc.update(A); }, 60); };
/* the word and the line under it, quickly, also while a finger moves */
function live(A) { const v = verdict(chosen()), det = roomLabel(S.room, chosen()); A.verdict = v; A.head({ word: v.word, big: true, state: v.state, detail: det, sub: v.pass && v.sub ? noDoor() && v.sub === t('l_noDoor') ? h('button', { type: 'button', id: 'add-door', on: { click: () => A.go('door') } }, t('l_addDoor')) : h('button', { type: 'button', on: { click: () => { if (facts.check) A.plan.walk(facts.check.walk); } } }, v.sub) : v.sub }); A.plan.set(facts.forPlan()); }

function warnings(A, it) {
  const C = facts.check; if (!C) return []; const W = C.warnings.filter(w => news(w) && (!it || !hits(it).length || !(w.a === it.id || w.b === it.id))); if (!W.length) return []; const row = w => h('div', { cls: 'warn' }, icon('alert'), h('button', { type: 'button', cls: 'tx', on: { click: () => { shut(); const id = itemOf(w.a) ? w.a : itemOf(w.b) ? w.b : null; if (id && id !== S.sel) { S.sel = id; A.draw(); think(A, { still: true }); } if (w.kind === 'pass' && facts.check) A.plan.walk(facts.check.walk); } } }, warnText(w)), w.fix ? btn(t('fix'), () => { shut(); mark(); const id = S.sel; A.use(w.fix); S.sel = S.room.items.some(i => i.id === id) ? id : null; buzz(12); A.walkNow = true; A.changed(); A.draw(); think(A); }, 'soft') : null);
  const more = W.length - 1, out = [row(W[0])]; if (more > 0) { const b = btn(t('moreWarn', { n: more }), () => sheet(t('warnTitle'), W.slice(0, 6).map(row)), 'text'), tx = out[0].querySelector('.tx'), col = h('div', { cls: 'col' }); tx.replaceWith(col); col.append(tx, b); } return out;
}

/* through the door: only a clear "no" with sizes that were not guessed is a warning; the rest is told in the sheet */
function doorLine(it, F) {
  const d = F?.door;
  if (!d?.have) return null;
  const q = doorSure(S.room, it, d.id); // a door or a piece that nobody measured blocks nothing yet
  if (q?.open) return { bad: d.state !== 'fits', guess: true, text: t(q.open === 'door' ? 'openingAsk' : 'openingAskPiece', { w: d.have, h: d.height, s: t(d.state === 'fits' ? 'openingFit' : d.state === 'tight' ? 'openingJust' : 'openingNot') }) };
  const s = t(d.state === 'fits' ? 'openingFit' : d.state === 'tight' ? 'openingTight' : 'openingNo');
  const text = s === t('openingNo') ? t('openingBlocked',{w:d.have,h:d.height}) : t('openingOnly',{w:d.have,h:d.height,s});
  return { bad: d.state !== 'fits', text };
}

export function details(A) { // everything about one piece, in a sheet
  const it = chosen(); if (!it) return; const F = facts.fit && facts.fit.id === it.id && facts.fit.f, D = F && F.door, K = KINDS[it.kind], again = () => { shut(true); A.draw(); details(A); }, sizes = K.sizes || [];
  const L = [h('div', { cls: 'pair' }, ['w', 'd', 'h'].map(k => sizeBox(A, it, k).el)),
    it.guess ? btn(t('verifiedDims'), () => { edit(A, q => { delete q.guess; q.sure = Object.fromEntries(['w', 'd', 'h'].map(k => [k, stamp(q[k], 'tape', { ok: true })])); }); again(); }, 'soft') : null, sizes.length ? h('div', { cls: 'row', id: 'usual' }, sizes.map(([w, d]) => btn(bare(w) + ' × ' + bare(d), () => { edit(A, q => { grow(q, 'w', w); grow(q, 'd', d); q.guess = true; delete q.sure; }); again(); }, 'soft' + (Math.round(it.w) === w && Math.round(it.d) === d ? ' on' : '')))) : null,
    role(it) === 'table' ? tapeBoxSeats(A, it) : null, D && D.have ? h('p', { cls: 'hint' }, doorLine(it, F).text) : null, F && F.largest && F.largest.w && F.state !== 'no' ? h('p', { cls: 'hint' }, t('largest', { cm: Math.floor(F.largest.w) })) : null];
  const M = [[it.lock ? t('unlock') : t('lock'), it.lock ? 'unlock' : 'lock', () => { lockIt(A); again(); }], [t('turn')+' 90°', 'turn', () => { shut(); turnIt(A); }], [t('turn')+' 45°', 'turn', () => { shut(); turnIt(A,45); }], flat(it) ? null : [t('wa_way'), 'come', () => { shut(true); A.go('way'); }], K.hand ? [t('flipSide'), 'move', () => { edit(A, q => { q.flip = !q.flip; }); again(); }] : null, K.open || K.up || it.kind === 'wardrobe' || K.role === 'tv' ? [t(K.role === 'tv' ? 'pc_inch' : K.open ? 'pc_open' : K.up ? 'pc_up' : 'pc_doors'), 'ruler', () => { shut(); import('./shelves.js').then(m => m.more(A, it.id)).catch(A.lost); }] : null, [t('another'), 'copy', () => { shut(); import('./pick.js').then(m => m.add(A, it.kind, null, it)); }], A.canAr ? [t('seeReal'), 'phone', () => import('./extras.js').then(m => m.openReal(A)).catch(A.lost)] : null, [t('takeOut'), 'bin', () => { shut(); takeOut(A); }]].filter(Boolean);
  sheet(thing(it.kind), [L, h('div', { cls: 'menu two' }, M.map(([w, i, f]) => btn(w, f, '', i)))]);
}
const tapeBoxSeats = (A, it) => h('div', { cls: 'row', role: 'group', 'aria-label': t('seats') }, h('span', null, t('seats')), [2, 4, 6, 8].map(n => btn(String(n), () => { edit(A, q => { q.seats = n; }); shut(true); details(A); }, 'soft' + ((it.seats || 0) === n ? ' on' : ''))));

/* how far from the wall: type the number that the tape shows */
function gapBox(A, el, it) {
  const G = gaps(S.room, it.id)[facts.gap]; if (!G || G.cm < 1) { facts.gap = null; return false; } const d = [(G.a[0] - G.b[0]) / G.cm, (G.a[1] - G.b[1]) / G.cm], o = { x: it.x, y: it.y, cm: G.cm }, across = ((gaps(S.room, it.id)[{ n: 's', s: 'n', e: 'w', w: 'e' }[facts.gap]] || {}).cm || 0), box = tapeBox({ id: 'p-gap', label: t('gapHow'), value: G.cm, min: 0, max: Math.max(1, Math.floor(G.cm + across)), steps: true, start() { mark(); }, end() { unmark(); A.changed(); think(A, { still: true }); }, on(v) { const q = chosen(); q.x = o.x + d[0] * (v - o.cm); q.y = o.y + d[1] * (v - o.cm); hand(q.id); A.changed(true); live(A); } });
  add(el, h('div', { cls: 'who' }, h('span', { cls: 'nm' }, thing(it.kind))), box.el, h('div', { cls: 'foot' }, btn(t('done'), () => { facts.gap = null; A.draw(); }, 'main'))); return true;
}

const DESK = matchMedia('(min-width: 1000px) and (min-height: 480px) and (orientation: landscape)'), MOUSE = matchMedia('(hover: hover) and (pointer: fine)'); // plan and 3D beside each other; keys and right click
let slid = 0;
export default {
  mode: 'room',
  draw(A, el) {
    if (evaluatedRoom !== S.room.id) {
      ++asked; facts.check = facts.fit = facts.glow = facts.gap = null; facts.busy = false;
    }
    if (A.openId && S.room.openings.some(o => o.id === A.openId)) { A.think = () => think(A, { still: true }); openingPanel(A, el, A.openId); return; } const it = chosen(), m = S.room.items.length, v = verdict(it); live(A); if (!facts.check && !facts.busy) { A.walkNow = true; think(A); }
    if (it && facts.gap && gapBox(A, el, it)) return;
    if (it) {
      const W = sizeBox(A, it, 'w'), D = sizeBox(A, it, 'd'); add(el, h('div', { cls: 'who' }, h('button', { type: 'button', cls: 'nm', on: { click: () => details(A) } }, thing(it.kind)), btn(t('turn'), () => turnIt(A), 'ic', 'turn'), (() => { const b = btn(t('lock'), () => lockIt(A), 'ic' + (it.lock ? ' on' : ''), it.lock ? 'lock' : 'unlock'); b.setAttribute('aria-pressed', !!it.lock); return b; })(), btn(t('takeOut'), () => takeOut(A), 'ic', 'bin')), h('div', { cls: 'pair' }, W.el, D.el)); A.boxes = [W, D];
    } else { A.boxes = null; if (m) add(el, h('div', { cls: 'strip' }, S.room.items.map(i => tile(A, i.kind, () => { S.sel = i.id; A.draw(); think(A, { still: true }); }, 0, 58, 38)))); }
    add(el, h('div', { id: 'more' }), h('div', { cls: 'row foot' }, v.no ? null : btn(t('ideasShort'), () => A.go('ideas'), 'soft'), btn(t(m ? 'addMore' : 'h_pick'), () => A.go('pick'), 'main'))); this.extra(A, v, it); this.over(A);
  },
  /* only the parts that change, so that a number box in use stays as it is */
  update(A) { if (A.openId) return; live(A); const it = chosen(); if (it && A.boxes) A.boxes.forEach((b, i) => { b.set(it[i ? 'd' : 'w']); const l = b.el.querySelector('label'), s = t(i ? 'depth' : 'width') + (itemM(it, i ? 'd' : 'w').s === 'guess' ? ', ' + t('usual') : ''); if (l.textContent !== s) l.textContent = s; }); this.extra(A, A.verdict, it); this.over(A); },
  extra(A, v, it) {
    const m = document.getElementById('more'); if (!m) return; const out = []; if (v.no && v.f && v.f.largest && v.f.largest.w >= KINDS[it.kind].w[0]) { const cm = Math.floor(v.f.largest.w); out.push(h('div', { cls: 'warn' }, h('span', { cls: 'tx' }, t('largest', { cm })), btn(t('makeIt', { cm }), () => { mark(); const q = chosen(); grow(q, 'w', cm); const m = meta(); m.auto = (m.auto || []).concat(q.id); A.walkNow = true; A.changed(); A.draw(); think(A); }, 'soft'))); }
    if (v.here && v.f && v.f.place) out.push(h('div', { cls: 'warn' }, h('span', { cls: 'tx' }, t('l_elsewhere')), btn(t('moveThere'), () => moveTo(A, v.f.place), 'soft'))); const D = it && doorLine(it, v.f); if (D && D.bad) out.push(h('div', { cls: 'warn' }, icon('alert'), h('span', { cls: 'tx' }, D.text), btn(t('wa_seeWay'), () => A.go('way'), 'soft'))); if (!out.length) out.push(...warnings(A, it)); if (!out.length && it && it.guess) out.push(h('p', { cls: 'hint' }, facts.places().length ? [h('i', { cls: 'dot' }), ' ', t('green')] : t('sizeGuess'))); if (it && facts.road && facts.road.id === it.id && facts.road.found === false && v.state !== 'no') out.push(h('p', { cls: 'hint', id: 'no-road' }, t('su_noRoad'))); const ask = v.ask ? h('div', { cls: 'warn su-ask' }, h('span', { cls: 'tx' }, v.lead || ''), btn(t('su_measureIt'), () => measureIt(A, v.ask, it), 'soft', 'ruler')) : null; if (ask) out.unshift(ask); m.replaceChildren(...[nextStep(A, v, it)].filter(Boolean), h('button', { type: 'button', cls: 'accuracy su-how', on: { click: () => import('./doubt.js').then(m => m.doubt(A)).catch(A.lost) } }, badges(S.room, it).flatMap(b => [b, ' ']), h('span', { cls: 'su-more' }, t('su_how'))), ...out.filter(Boolean));
  },
  over(A) { if (S.room.items.length && !document.getElementById('b-look')) { const l = btn(t('look'), () => A.go('look'), 'soft', 'look'); l.id = 'b-look'; document.getElementById('over').append(l); } if (A.can3d && !document.getElementById('b-3d')) { const b = btn(t(document.documentElement.classList.contains('is3d') ? 'view2d' : 'view3dShort'), () => import('./extras.js').then(m => m.open3d(A)).catch(A.lost), 'soft', 'cube'); b.id = 'b-3d'; document.getElementById('b-back').after(b); } if (A.can3d === undefined && facts.check) { A.can3d = false; import('./extras.js').then(m => m.find(A)).catch(() => { }); } if (DESK.matches || document.getElementById('half')) import('../views.js').then(m => m.begin(A)).catch(() => { }); if (MOUSE.matches || DESK.matches) import('../desk.js').then(m => m.start(A)).catch(() => { }); },
  again(A) { facts.gap = null; facts.fit = null; think(A, { still: true }); },
  leave(A) { facts.gap = null; A?.plan?.set?.({ vague: null }); },
  facts: A => ({ ...facts.forPlan(), open: A.openId }),
  on: {
    grab(A, id) { mark(); A.base = JSON.parse(JSON.stringify(S.room)); if (id && id !== S.sel) { S.sel = id; facts.fit = null; facts.gap = null; A.plan.set({ sel: id, glow: null, places: [] }); A.fresh = true; } if (id) A.openId = null; A.undoButtons(); if (id) fit(S.room, chosen()).then(f => { if (f && chosen() && chosen().id === id) { facts.fit = { id, f }; A.plan.set({ glow: facts.glow = { map: f.map, item: { ...chosen() } }, places: [] }); } }).catch(() => { }); },
    live(A, it) { saveLater(A); const v = verdict(it); if (v.word !== A.liveWord || v.state !== A.liveState) { A.liveWord = v.word; A.liveState = v.state; A.head({ word: v.word, big: true, state: v.state, sub: v.here || v.no ? v.sub : ' ' }); } },
    drop(A, hit) { A.liveWord = null; if (hit.k === 'item') hand(hit.id); unmark(); A.changed(); A.draw(); think(A, { still: true }); }, pick(A, id) { facts.gap = null; const was = S.sel; if (id === was && !A.openId) { A.plan.ask(); return; } A.openId = null; S.sel = id; A.changed(true); A.draw(); think(A, { still: true }); },
    slide(A, r) { A.use(r); A.changed(true); const n = performance.now(); if (n - slid > 90) { slid = n; A.draw(); } }, // a door or a window along its wall: the numbers below follow
    open(A, id) { A.openId = id; S.sel = null; A.draw(); }, place(A, i) { moveTo(A, facts.places()[i]); }, gap(A, side) { facts.gap = side; A.draw(); const i = document.getElementById('p-gap'); if (i) i.focus(); }, wall(A, i) { A.go('size'); if (S.room.poly.length !== 4) A.sc.on.wall(A, i); },
    locked(A, id) { say(t('locked'), [t('unlock'), () => { if (!S.room.items.some(i => i.id === id && i.lock)) return; S.sel = id; lockIt(A); }]); }
  },
  key(A, e) {
    const it = chosen(), D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (e.key === 'Tab' || !it && !D) return; if (!it) { S.sel = S.room.items[0] && S.room.items[0].id; A.draw(); return; }
    if (D && !it.lock) { e.preventDefault(); mark(); const n = snap(S.room, it.id, it.x + D[0] * (e.shiftKey ? 10 : 1), it.y + D[1] * (e.shiftKey ? 10 : 1), 0, false); it.x = n.x; it.y = n.y; hand(it.id); A.changed(true); live(A); think(A, { still: true }); } else if ((/^r$/i.test(e.key) || e.code === 'KeyR') && !e.ctrlKey && !e.metaKey) turnIt(A); else if (e.key === 'Delete' || e.key === 'Backspace') takeOut(A);
  }
};
/* straight to the box of the one length that would settle it */
export function measureIt(A, p, it) { if (p.what === 'item') { if (p.id && p.id !== S.sel) { S.sel = p.id; A.draw(); } /* width and depth have their boxes on this screen; the height is in the sheet */ const box = document.querySelector('#scr #p-' + p.key); if (box) { box.focus(); box.select(); return; } details(A); setTimeout(() => document.querySelector('#sheet #p-' + p.key)?.focus(), 90); return; } /* one length is missing: one length is asked for */ if (point(A, p, () => { if (S.screen !== 'answer') return; facts.check = facts.fit = null; A.draw(); think(A, { still: true }); })) return; A.go('size'); requestAnimationFrame(() => { if (p.what === 'height') document.getElementById('room-h')?.focus(); else A.sc.on.wall(A, p.i); }); void it; void told; }
const saveLater = A => A.changed(true); void flat; void seatsOf; void bounds;
