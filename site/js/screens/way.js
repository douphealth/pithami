import {linkDoor, routeOverrides, breakdown, shipment, cartonKey, validBox, isEntered, sure, doubts} from '../delivery.js';
import {M, DIM, itemM, askWay, soft, stamp} from '../sure.js';
import {named, askText, span} from '../words-sure.js';
/* Will it come in? The person puts together the way from the street to the room; the drawing plays how the piece must be turned at each place. */
import { S, meta, save, saveSoon } from '../store.js';
import { t, thing, bare, exact, readSize } from '../words.js';
import { unit, inches } from '../units.js';
import '../words-more.js';
import { ready } from '../way-parts.js';
import { flat } from '../catalog.js';
import { pictogram } from '../draw.js';
import { h, add, icon, btn, tapeBox, say, sheet, shut } from '../dom.js';
import { SIZES, KINDS, LIFTS, usual, pass } from '../path.js';
import { Show, sign } from '../way-draw.js';

export { ready };
const MAIN = { door: ['w', 'h'], side: ['w', 'a'], corner: ['a', 'b'], lift: ['dw', 'd'], stairs: ['w', 'c'], turn: ['w', 'e'], low: ['h', 'w'] }, MORE = { side: ['h', 'c'], corner: ['h'], lift: ['w', 'h', 'dh'], turn: ['c'] }, SHORT = { door: 'Door', side: 'Side', corner: 'Corner', lift: 'Lift', stairs: 'Stairs', turn: 'Turn', low: 'Low' }, SPECIAL = { 'door.w': 'wa_kd_w', 'low.w': 'wa_kd_w', 'side.w': 'wa_ks_w', 'side.h': 'wa_ks_h', 'lift.w': 'wa_kl_w', 'lift.d': 'wa_kl_d', 'lift.h': 'wa_kl_h', 'turn.w': 'wa_kt_w', 'stairs.w': 'wa_kt_w' };
const TABLES = ['dining', 'round', 'desk', 'coffee', 'console'], LEGS = { sofa: 10, corner: 10, armchair: 10, sideboard: 12, tv: 10 }, LOOSE = ['bed', 'single', 'wardrobe', 'bookcase', 'corner', 'crib', 'shelf', 'desk'];
const { min, max, floor, ceil, round } = Math, up = s => s.charAt(0).toUpperCase() + s.slice(1), label = (o, k) => t(SPECIAL[o.kind + '.' + k] || 'wa_k_' + k), RANK = { fits: 0, tight: 1, no: 2 };

/* ---------- what the person has said about the way; kept with the room, on this phone ---------- */
export function road() {
  const m = meta(), doors = S.room.openings.filter(o => o.kind === 'door' || o.kind === 'opening'), own = doors[0];
  if (!m.way) { const other = S.rooms.filter(r => r.id !== S.room.id && S.meta[r.id] && S.meta[r.id].way).sort((a, b) => (S.meta[b.id].t || 0) - (S.meta[a.id].t || 0))[0], w = other && S.meta[other.id].way; m.way = { list: w ? JSON.parse(JSON.stringify(w.list.filter(o => !o.room))) : [], air: w ? w.air : 3, off: {} }; m.way.list.push(usual('door', own ? { room: own.id } : {})); }
  const w = m.way; w.list = (Array.isArray(w.list) ? w.list : []).filter(o => o && SIZES[o.kind]); for (const o of w.list) { for (const k in SIZES[o.kind]) if (!isFinite(o[k])) o[k] = SIZES[o.kind][k][2]; o.set = o.set || {}; if (o.room) linkDoor(o,S.room); } w.off = w.off || {}; if (!Number.isFinite(w.air) || w.air < 0 || w.air > 15) w.air = 3;
  if (!Number.isFinite(w.error) || w.error < 0 || w.error > 15) w.error = 0;
  return w;
}
export const movable = () => S.room.items.filter(i => !flat(i));
function chosen(w = road()) { const L = movable(); if (w.piece === 'own' && w.own) return { kind: 'box', w: w.own[0], d: w.own[1], h: w.own[2], own: true }; return L.find(i => i.id === w.piece) || L.find(i => i.id === S.sel) || L.slice().sort((a, b) => b.w * b.d * b.h - a.w * a.d * a.h)[0] || { kind: 'sofa', w: 220, d: 95, h: 83, guess: true, none: true }; }
const legsOf = it => TABLES.includes(it.kind) ? it.h - 6 : LEGS[it.kind] || 0;
const memo = new Map(); function once(o, s, air) { const k = JSON.stringify([o.kind, Object.keys(SIZES[o.kind]).map(q => o[q]), o.back, s, air]); let r = memo.get(k); if (!r) { r = pass(o, s, air); if (memo.size > 400) memo.clear(); memo.set(k, r); } return r; }
/* legs off and without packing were said about one piece. A door leaf that is taken off is off for all of them */
const offOf = (w, it) => { const o = w.off || {}; return cartonKey(it) === (w.offFor || cartonKey(chosen(w))) ? o : o.leaf ? { leaf: true } : {}; };
/* the answer for one piece on the whole way */
export function solve(it, w = road(), off = offOf(w, it)) {
  const cartons = w.cartons?.[cartonKey(it)];
  const packed = !!cartons?.length;
  const dimensions = packed ? cartons : [[it.w,it.d,max(1,it.h - (off.legs ? legsOf(it) : 0))]];
  const air = (off.pack && !packed ? min(1,w.air) : w.air) + (w.error || 0);
  const list = w.list.map(o => off.leaf && ['door','side'].includes(o.kind) ? {...o,w:o.w+4,of:o} : o);
  /* the sizes of a box come from a label or a page, those of a piece from whoever measured it */
  const boxes = s => s.map((v,i) => packed ? M(v,'shop',{e:Number.isFinite(w.boxOff) ? w.boxOff : 1}) : {...itemM(it,DIM[i]),v});
  const all = shipment(list,dimensions,air,sure(once,S.room,boxes)), key = wholeKey(list,dimensions,[air,packed ? w.boxOff ?? 1 : 0]);
  /* one place after the other is not yet a way: a person who walked it has to say so */
  const each = all.state === 'fits' && ![].concat(w.whole || []).includes(key);
  /* for the largest size that comes in, every opening counts with its narrowest reading */
  const hard = list.map(o => { const D = doubts(o.of || o,S.room); return {...o,...Object.fromEntries(Object.keys(D).map(k => [k,soft(D[k]) ? o[k] : max(1,o[k] - D[k].e)]))}; });
  const out = {...all,state:each ? 'unsure' : all.state,each,key,hard,continuous:all.state === 'fits' && !each,it,packed,off,estimate:!!(off.leaf || !packed && (it.guess || off.legs || off.pack) || list.some(o => !isEntered(o,S.room)))};
  out.parts = breakdown(out, 'none', S.room);
  return out;
}

/* a person walked one very way with one very piece: its turn, its sizes and what was to stay free all belong to that yes */
const wholeKey = (list,dims,margin) => JSON.stringify([2,list.map(o => [o.kind,o.kind === 'turn' && o.back ? 'half' : '',...Object.keys(SIZES[o.kind]).map(k => o[k])]),dims,margin]);
function editCartons(A,w,it) {
  const key = cartonKey(it), fields = h('div',{cls:'carton-rows'});
  const notice = h('p',{role:'alert',cls:'hint'});
  const commit = rows => {
    w.cartons ||= {};
    if (rows.length) w.cartons[key] = rows; else delete w.cartons[key];
    w.off = {}; sel = null; save(); shut(true); A.draw();
  };
  function addRow(values) {
    const row = h('fieldset',{cls:'carton-row'});
    const remove = btn(t('takeOut'), () => { row.remove(); renumber(); },'ic','bin');
    add(row,h('legend'),['width','depth','height'].map((k,i) => h('label',null,t(k),
      h('input',{inputmode:'decimal',type:'text',required:true,value:values?.[i] === undefined ? '' : exact(values[i]),maxlength:8}))),remove);
    fields.append(row); renumber();
  }
  function renumber() { fields.querySelectorAll('legend').forEach((e,i) => e.textContent = t('carton') + ' ' + (i+1)); }
  if (w.cartons?.[key]?.length) w.cartons[key].forEach(addRow); else addRow();
  function use() {
    const rows = [...fields.children].map(row => [...row.querySelectorAll('input')].map(e => {
      const v = e.value.trim().replace(',','.');
      const number = !/^\d+(?:\.\d+)?$/.test(v) ? NaN : unit() === 'ft' ? Math.round(readSize(v) * 10) / 10 : Number(v);
      e.setAttribute('aria-invalid', String(!(number >= 1 && number <= 2000)));
      return number;
    }));
    if (!rows.length || !rows.every(validBox)) {
      notice.textContent = t('boxError'); fields.querySelector('[aria-invalid=true]')?.focus(); return;
    }
    commit(rows);
  }
  sheet(t('cartons'), [h('p',{cls:'hint'},t('boxHint')),fields,notice,
    tapeBox({id:'wa-boxoff',label:t('su_boxOff'),value:Number.isFinite(w.boxOff) ? w.boxOff : 1,min:0,max:10,steps:true,on(x){w.boxOff=x;saveSoon();}}).el,
    btn(t('addBox'),()=>{addRow();fields.lastChild.querySelector('input').focus();},'soft','plus'),
    btn(t('wa_use'),use,'main'),btn(t('clearBoxes'),()=>commit([]),'text')]);
}
export const deliveryState = state => t(({fits:'wa_yes',tight:'wa_tight',no:'wa_no',unsure:'su_unsure',none:'wa_noneSub'})[state]);
/* no sum proves the whole way: a yes here is always the person's own */
export const routeWord = s => s === 'unsure' ? t('wa_v_unverified') : s === 'fits' ? t('wa_v_byYou') : s === 'none' ? '–' : deliveryState(s);
export function limitText(r) {
  if (r.at < 0) return t('wa_noneSub');
  const q = r.all[r.at];
  return t('limit') + ' #' + (r.at+1) + ' · ' + t('wa_'+r.list[r.at].kind) +
    (r.packed ? ' · ' + t('carton') + ' ' + (q.box+1) : '') + ' · ' + deliveryState(r.each ? 'fits' : r.state);
}
/* the name of one length of an obstacle, or of a side of the piece, for "measure …" */
function question(R) { const r = R.all[R.at], p = askWay(r); if (!p) return null; return {p, i:R.at, text:askText(p,named(p.what === 'item' && !R.packed ? {...p,kind:R.it.kind === 'box' ? 'other' : R.it.kind} : p,null,p.what === 'way' ? {key:label(R.list[R.at],p.key),what:t('wa_'+R.list[R.at].kind)} : null))}; }
/* what would change the answer of a way that is not open: legs off, packing off, the door off its hinges; one of them, or only all together. Worked out with the same sums; whether the legs do come off is for the person to look at */
export function options(it, w = road()) {
  const now = solve(it, w), R0 = { fits: 0, unsure: 1, tight: 1, no: 2 }, rank = r => r.each ? 0 : R0[r.state] ?? 3; if (now.at < 0 || rank(now) === 0) return [];
  const legs = legsOf(it), off = offOf(w, it), K = [!now.packed && legs > 0 && 'legs', !now.packed && w.air > 1 && 'pack', w.list.some(o => o.kind === 'door' || o.kind === 'side') && 'leaf'].filter(k => k && !off[k]);
  const go = keys => { const r = solve(it, w, { ...off, ...Object.fromEntries(keys.map(k => [k, true])) }); return { keys, rank: rank(r) }; }, better = o => o.rank < rank(now), one = K.map(k => go([k])).filter(better), best = one.filter(o => o.rank === 0); if (best.length) return best;
  const all = K.length > 1 ? go(K) : null; return all && better(all) && (all.rank === 0 || !one.length) ? [all] : one;
}
export const optionText = (L, it) => { if (!L.length) return []; const how = L.map(o => o.keys.map(k => t('wa_h_' + k)).join(' + ')).join(' / '); return [t(L[0].rank ? 'alt_tight' : 'alt_ok', { how }), ...(L.some(o => o.keys.includes('legs')) ? [t('alt_legs', { n: legsOf(it) })] : [])]; };
const cm = v => max(1, ceil(v - 0.05)); export const atName = o => t('wa_at' + SHORT[o.kind]);
export function verdict(R) {
  if (R.at < 0) return { state: 'none', word: t('wa_none'), sub: t('wa_noneSub') }; const r = R.all[R.at], o = R.list[R.at], at = atName(o), n = max(0, floor(r.air + 0.02)); if (R.state === 'no') return { state: 'no', word: t('wa_no'), sub: t(cm(r.lack.cm) === 1 && unit() !== 'ft' ? 'wa_stuck1' : 'wa_stuck', { at, n: cm(r.lack.cm) }) };
  const q = R.each ? null : question(R); if (R.each) return { state: 'unsure', word: t('su_each'), sub: t('su_eachS') };
  if (q && r.exact !== 'tight' || R.state === 'unsure') return { state: R.state, word: t(R.state === 'unsure' ? 'su_unsure' : 'su_tight'), sub: q ? q.text : t('su_L_' + R.state), ask: q };
  if (R.state === 'tight') return { state: 'tight', word: t('wa_tight'), sub: t(n ? 'wa_left' : 'wa_left0', { At: up(at), n }) }; return { state: 'fits', word: t('su_in'), sub: t('su_inS') };
}
/* how it must be turned, in one or two short sentences */
function howText(R, i) {
  const r = R.all[i], w = r.way; if (!w) return t('wa_howStuck'); const top = r.s[w.up], big = max(...r.s), n = bare(top) + (unit() === 'ft' ? '″' : ''), out = [w.raise ? t('wa_howRaise') : w.up === 2 ? t('wa_howStand', { n }) : t(top >= big - 0.5 ? 'wa_howEnd' : 'wa_howSide', { n })]; if (r.state === 'no') return r.stop && r.stop.tag === 'stand' ? t('wa_howCeil') : out[0] + ' ' + t('wa_howStuck');
  if (w.skew) out.push(t('wa_howSkew')); else if (w.yaw) out.push(t('wa_howYaw')); else if (w.tilt) out.push(t('wa_howTilt', { n: w.tilt })); else if (w.lean && !w.raise && R.list[i].kind !== 'stairs') out.push(t('wa_howLean', { n: w.lean })); else if (['corner', 'side', 'turn'].includes(R.list[i].kind) && !w.slide && big > 120) out.push(t('wa_howTurn')); return out.join(' ');
}
/* what would do */
function needText(R, i) { const r = R.all[i], o = R.list[i], L = r.lack; if (r.state !== 'no' || !L) return ''; const P = L.place, Q = L.piece, near = v => v && v.cm <= 40, side = Q && t(['wa_sideW', 'wa_sideD', 'wa_sideH'][Q.key]), m = Q && floor(r.s[Q.key] - Q.cm + 0.1), v = P && { what: t('wa_n_' + P.key), n: ceil(o[P.key] + P.cm - 0.05) }; if (near(P) && near(Q)) return t('wa_needOr', { ...v, side, m }); if (near(P)) return t('wa_need', v); if (near(Q)) return t('wa_needPiece', { side, m }); return t('wa_needAll'); }

/* ---------- the screen ---------- */
let show = null, sel = null, more = false, R = null, timer = 0;
const mount = A => { const st = document.getElementById('stage'); let cv = document.getElementById('wa'); if (!cv) { cv = h('canvas', { id: 'wa', role: 'img' }); st.append(cv); show = new Show(cv, () => cv.setAttribute('aria-label', t('wa_scrub'))); show.watch = new ResizeObserver(() => show && show.fit()); show.watch.observe(cv); } cv.setAttribute('aria-label', t('wa_scrub')); document.getElementById('app').classList.add('wa-on'); };
const current = w => sel !== null && w.list[sel] ? sel : R.at;
function paint(A, w) { const i = current(w); if (i < 0) { show.halt(); show.cv.hidden = true; return; } show.cv.hidden = false; const o = R.list[i], r = R.all[i], it = R.it, keys = MAIN[o.kind].slice(); if (r.lack && r.lack.key && typeof r.lack.key === 'string' && !keys.includes(r.lack.key)) keys.push(r.lack.key); show.set(o, r, { kind: R.packed ? 'box' : it.kind, s: r.s, off: !!(!R.packed && R.off.legs && legsOf(it)), floor: S.room.floor, style: S.room.style }, { dark: A.dark, calm: A.calm, keys, hot: r.lack && typeof r.lack.key === 'string' ? r.lack.key : null, note: r.lack ? '−' + (unit() === 'ft' ? inches(r.lack.cm, ceil) : cm(r.lack.cm) + ' ' + t('cm')) : '', want: R.air }); }
/* new numbers: the word, the drawing and the marks follow; the number box in use stays as it is */
function live(A) { const w = road(); R = solve(chosen(w), w); const v = verdict(R), i = current(w), ov = i >= 0 ? routeOverrides(w.list[i], S.room) : { overrides: [] }, P = R.parts || breakdown(R, 'none', S.room), stateLabel = s => s === 'none' ? '–' : deliveryState(s); paint(A, w); document.querySelectorAll('.wa-road .tile[data-i]').forEach(b => mark(b, R.all[+b.dataset.i], +b.dataset.i === i)); const e = document.getElementById('wa-how'); if (e) e.replaceChildren(...[
    ...lines(w,i),
    ...wholeWay(A,w),
    onward(A,w),
    h('p',{cls:'accuracy',id:'wa-limit'},limitText(R)),
    h('details',{cls:'fold',open:unfolded,on:{toggle:e => { unfolded = e.target.open; }}},h('summary',null,t('nx_more')),
    h('p',{cls:'hint',id:'wa-basis'},t(R.estimate ? 'estimated' : 'entered') + ' · ' + (R.packed ? t('carton') + ' ' + (R.all[i].box+1) : t('assembled')) + ' · ' + R.all[i].s.map(exact).join(' × ') + ' ' + t('cm') + ' · ' + t('wa_air') + ' ' + exact(R.air) + ' ' + t('cm')),
    h('p',{cls:'hint',id:'wa-breakdown'},t('wa_v_openings') + ': ' + stateLabel(P.openings) + ' · ' + t('wa_v_turns') + ': ' + stateLabel(P.turns) + ' · ' + t('wa_v_continuous') + ': ' + routeWord(P.continuousRoute))),
    ov.overrides.length ? h('p',{cls:'hint',id:'wa-override'},t('wa_v_override',{k:ov.overrides.map(k => label(w.list[i], k)).join(', '), w:round(ov.door.w), h:round(ov.door.h)}),' ',btn(t('wa_v_useDoor'),()=>{ for (const k of ov.overrides) { delete w.list[i].set[k]; if (w.list[i].sure) delete w.list[i].sure[k]; } linkDoor(w.list[i],S.room); save(); A.draw(); },'text')) : null,
    ...(R.packed ? R.loads.map((load,j) => h('p',{cls:'hint'},t('carton') + ' ' + (j+1) + ' · ' + load.s.map(exact).join(' × ') + ' · ' + deliveryState(load.state) + ' (#' + (load.at+1) + ')')) : [])].filter(Boolean));
  A.head({word:v.word, sub:v.sub, big:true, state:v.state,
    detail:e ? [e.querySelector('#wa-limit').textContent,e.querySelector('#wa-basis').textContent,e.querySelector('#wa-breakdown')?.textContent,t('limitations')].filter(Boolean).join('. ') : ''});
  if (e) {
    for (const b of document.querySelectorAll('.wa-road [data-i]')) b.classList.toggle('limiting', +b.dataset.i === R.at);
  } }
let unfolded = false;
/* the way is described and open: the file for the shop is what is left to do */
const onward = (A,w) => (R.state === 'fits' || R.each) && w.list.every(o => isEntered(o,S.room)) && S.room.items.length ? h('button',{type:'button',cls:'next1',on:{click:() => import('../report.js').then(m => m.report(A)).catch(A.lost)}},icon('print'),h('span',null,h('small',null,t('nx_t')),h('b',null,t('nx_rep')),h('span',null,t('nx_repS'))),icon('back')) : null;
/* what no sum can prove: that nothing is missing, and that there is room to turn between two places */
function wholeWay(A,w) {
  if (!R.each && !R.continuous) return []; const ways = R.all.map(r => r.way && r.way.up), turns = ways.some((v,i) => i && v !== ways[i-1]) || R.list.length > 1, two = R.s.slice().sort((a,b) => a - b);
  const box = h('input',{type:'checkbox',id:'wa-whole',checked:!!R.continuous,on:{change:e => { const L = [].concat(w.whole || []).filter(k => k !== R.key); w.whole = (e.target.checked ? [...L,R.key] : L).slice(-12); save(); live(A); document.getElementById('wa-whole')?.focus(); }}});
  return [h('label',{cls:'su-whole'},box,h('span',null,t('su_whole'))),turns ? h('p',{cls:'hint'},t('su_turn',{n:span(ceil(Math.hypot(two[0],two[1])))})) : null].filter(Boolean);
}
const soon = A => { clearTimeout(timer); timer = setTimeout(() => { if (S.screen === 'way') live(A); }, 40); };
function mark(b, r, on) { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); let m = b.querySelector('.wa-mark'); if (!m) { m = h('span', { cls: 'wa-mark' }); b.append(m); } m.className = 'wa-mark ' + r.state; m.replaceChildren(icon(r.state === 'no' ? 'close' : r.state === 'fits' ? 'check' : 'alert')); b.setAttribute('aria-label', b.dataset.name + ': ' + t({ no: 'wa_no', tight: 'wa_tight', fits: 'wa_yes', unsure: 'su_unsure' }[r.state])); }
function lines(w, i) { if (i < 0) return []; const o = w.list[i], need = needText(R, i), fresh = !Object.keys(o.set).length; return [h('p', { cls: 'wa-say' }, need || howText(R, i)), R.it.guess ? h('p', { cls: 'hint' }, t('wa_pieceGuess')) : need || !fresh ? null : h('p', { cls: 'hint wa-tip' }, t('wa_hint' + SHORT[o.kind]))].filter(Boolean); }

const pic = (it, w, hh, A) => { const cv = h('canvas', { 'aria-hidden': 'true' }); cv.style.width = w + 'px'; cv.style.height = hh + 'px'; pictogram(cv, it.kind === 'box' ? { ...it, kind: 'other' } : it, w, hh, A.dark, S.room.style); return cv; };
/* which one it is: the door of the room itself is told apart from the others on the way */
const placeName = o => t('wa_' + o.kind) + (o.room ? ', ' + t('wa_ofRoom') : '');
const nameOf = it => it.own ? t('wa_ownName') : thing(it.kind);
function strip(A, w) {
  const it = R.it, L = [h('button', { type: 'button', cls: 'tile wa-it', 'aria-label': nameOf(it) + '. ' + t('wa_which'), on: { click: () => pieces(A) } }, pic(it, 64, 34, A), h('span', null, nameOf(it)), h('small', null, [it.w, it.d, it.h].map(v => bare(v)).join('×'))), h('span', { cls: 'wa-go', 'aria-hidden': 'true' })];
  w.list.forEach((o, i) => { const cv = h('canvas', { 'aria-hidden': 'true' }); cv.style.width = '64px'; cv.style.height = '46px'; sign(cv, o, 64, 46, A.dark, S.room.style, S.room.floor); const many = w.list.some((q, k) => k !== i && q.kind === o.kind), b = h('button', { type: 'button', cls: 'tile', 'data-i': String(i), 'data-name': '#' + (i + 1) + ' ' + placeName(o), on: { click: () => { sel = i; more = false; A.draw(); if (show) show.play(); } } }, cv, h('span', null, (many ? (i + 1) + '. ' : '') + t('wa_s' + SHORT[o.kind]))); L.push(b); });
  L.push(h('button', { type: 'button', cls: 'tile wa-plus', on: { click: () => adding(A) } }, icon('plus'), h('span', null, t('wa_add')))); return h('div', { cls: 'strip wa-road' }, L);
}
function box(A, w, i, k) { const o = w.list[i], [lo, hi] = SIZES[o.kind][k], b = tapeBox({ id: 'wa-' + k, label: label(o, k), value: o[k], min: lo, max: hi, steps: true, on(v) { o[k] = v; o.sure = { ...(o.sure || {}), [k]: stamp(v, 'typed', Number.isFinite(o.off) ? { e: o.off } : {}) }; if (!o.set[k]) { o.set[k] = 1; const l = document.querySelector('label[for="wa-' + k + '"]'); if (l) l.textContent = label(o, k); } saveSoon(); soon(A); }, end() { save(); live(A); }, wrong(small) { say(t(small ? 'least' : 'most', { cm: small ? lo : hi })); } }).el; if (!o.set[k] && !o.room) b.querySelector('label').append(h('small', null, ' ' + t('wa_usual'))); return b; }
function drop(A, w, i) { const o = w.list[i]; w.list.splice(i, 1); sel = null; save(); A.draw(); say(t('wa_removed', { A: t('wa_' + o.kind) }), [t('wa_putBack'), () => { w.list.splice(i, 0, o); sel = i; save(); A.draw(); }], 7000); }

export default {
  mode: 'room', up: 'answer',
  draw(A, el) {
    mount(A); const w = road(); R = solve(chosen(w), w); const i = current(w), o = w.list[i]; add(el, strip(A, w));
    if (o) {
      const move = d => () => { const j = i + d; [w.list[i], w.list[j]] = [w.list[j], w.list[i]]; sel = j; save(); A.draw(); }; add(el, h('div', { cls: 'who wa-who' }, h('b', { cls: 'wa-name' }, '#' + (i + 1) + ' ' + placeName(o)), i > 0 ? btn(t('wa_earlier'), move(-1), 'ic', 'back') : null, i < w.list.length - 1 ? btn(t('wa_later'), move(1), 'ic wa-flip', 'back') : null, btn(t('wa_remove'), () => drop(A, w, i), 'ic', 'bin')));
      if (o.kind === 'lift') add(el, h('div', { cls: 'row wa-pick' }, LIFTS.map(([n, a, d, q]) => btn(String(n), () => { Object.assign(o, { w: a, d, dw: q, set: { w: 1, d: 1, dw: 1 }, sure: {} }); save(); A.draw(); }, 'soft' + (o.w === a && o.d === d && o.dw === q ? ' on' : ''))), h('span', { cls: 'wa-unit' }, t('wa_persons', { n: '' }).trim()))); if (o.kind === 'turn') add(el, h('div', { cls: 'row wa-pick' }, [[false, 'wa_quarter'], [true, 'wa_half']].map(([v, k]) => { const b = btn(t(k), () => { o.back = v; save(); A.draw(); }, 'soft' + (!!o.back === v ? ' on' : '')); b.setAttribute('aria-pressed', !!o.back === v); return b; })));
      add(el, h('div', { cls: 'pair' }, MAIN[o.kind].concat(more ? MORE[o.kind] || [] : []).map(k => box(A, w, i, k)), more ? tapeBox({ id: 'wa-off', label: t('su_plusminus'), value: Number.isFinite(o.off) ? o.off : 0.4, min: 0, max: 30, steps: true, on(v) { o.off = v; o.sure = Object.fromEntries(Object.keys(SIZES[o.kind]).filter(k => o.set[k]).map(k => [k, stamp(o[k], 'typed', { e: v })])); saveSoon(); soon(A); }, end() { save(); live(A); } }).el : null)); if (o) add(el, h('div', { cls: 'links wa-links' }, btn(t(more ? 'wa_lessNums' : 'wa_moreNums'), () => { more = !more; A.draw(); }, 'text')));
      add(el, h('div', { id: 'wa-how' }));
    }
    add(el, h('p',{cls:'hint'},t('limitations')), btn(t('cartons') + (R.packed ? ' (' + R.loads.length + ')' : ''), () => editCartons(A,w,R.it), 'soft carton-edit'));
    const bad = R.state === 'no' || R.state === 'tight', H = btn(t('wa_help'), () => helps(A), bad ? 'main' : 'soft'), P = btn(t('wa_add'), () => adding(A), bad ? 'soft' : 'main', 'plus'); add(el, h('div', { cls: 'row foot' }, bad ? [P, H] : [H, P])); live(A); const on = el.querySelector('.wa-road .on'), st = el.querySelector('.wa-road'); if (on && st) st.scrollLeft = max(0, on.offsetLeft - st.clientWidth / 2 + on.offsetWidth / 2);
  },
  again() { memo.clear(); },
  leave() { clearTimeout(timer); if (show) { show.halt(); show.watch.disconnect(); show.cv.remove(); show = null; } sel = null; more = false; document.getElementById('app').classList.remove('wa-on'); },
  facts: () => ({ quiet: true, glow: null, places: [], hot: new Set(), pass: null })
};

/* ---------- sheets ---------- */
let late = 0, pressed = false; addEventListener('pointerdown', () => { pressed = true; }, true); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { pressed = false; }, true);
function pieces(A) {
  const w = road(), L = movable(), own = (w.own || [200, 90, 85]).slice(), take = id => { w.piece = id; if (id !== 'own') S.sel = id; w.off = {}; sel = null; save(); shut(true); A.draw(); };
  const tiles = L.map(it => { const r = solve(it, w, {}), b = h('button', { type: 'button', cls: 'tile', 'data-name': thing(it.kind), on: { click: () => take(it.id) } }, pic(it, 72, 46, A), h('span', null, thing(it.kind)), h('small', null, [it.w, it.d, it.h].map(v => bare(v)).join('×'))); if (r.at >= 0) mark(b, r.all[r.at], false); b.classList.toggle('on', R.it.id === it.id); return b; });
  const f = (k, i, lo, hi) => tapeBox({ id: 'wo-' + i, label: t(k), value: own[i], min: lo, max: hi, steps: true, on: v => { own[i] = v; } }).el;
  sheet(t('wa_which'), [L.length ? h('div', { cls: 'tiles' }, tiles) : null, h('h3', null, t('wa_own')), h('p', { cls: 'hint' }, t('wa_ownHint')), h('div', { cls: 'pair' }, f('width', 0, 5, 500), f('depth', 1, 2, 300), f('height', 2, 2, 300)), h('div', { cls: 'foot' }, btn(t('wa_use'), () => { if (w.cartons && String(w.own) !== String(own)) delete w.cartons.own; /* the boxes belonged to the sizes before */ w.own = own; take('own'); }, 'main'))]);
}
function adding(A) { const w = road(); sheet(t('wa_addTitle'), [h('p', { cls: 'hint' }, t('wa_addHint')), h('div', { cls: 'tiles wa-adds' }, KINDS.map(k => { const o = usual(k), cv = h('canvas', { 'aria-hidden': 'true' }); cv.style.width = '132px'; cv.style.height = '96px'; sign(cv, o, 132, 96, A.dark, S.room.style, S.room.floor); return h('button', { type: 'button', cls: 'tile', on: { click: () => { const at = w.list.length && w.list[w.list.length - 1].room ? w.list.length - 1 : w.list.length; w.list.splice(at, 0, { ...o, set: {} }); sel = at; more = false; save(); shut(true); A.draw(); } } }, cv, h('span', null, t('wa_' + k))); }))]); }
export function helps(A) {
  const w = road(), it = chosen(w), now = solve(it, w), legs = legsOf(it), wins = S.room.openings.filter(o => o.kind === 'window' || o.kind === 'balcony').sort((a, b) => b.w * b.h - a.w * a.h), has = w.list.some(o => o.kind === 'door' || o.kind === 'side'), again = () => { save(); const y = document.querySelector('.sb').scrollTop; helps(A); document.querySelector('.sb').scrollTop = y; A.draw(); },
    off = offOf(w, it), later = id => { save(); clearTimeout(late); const go = () => { if (pressed) { late = setTimeout(go, 200); return; } const e = document.getElementById(id); if (e && e === was[id] && !document.activeElement?.closest?.('.sb .tb')) again(); }; late = setTimeout(go, 300); }, was = {}; // leaving a box must not swap the button under the finger: first the tap, then the new answers
  const row = (k, how) => { const on = !!off[k], r = solve(it, w, { ...off, [k]: true }), plain = solve(it, w, { ...off, [k]: false }), b = h('button', { type: 'button', cls: 'wa-row ' + r.state, 'aria-pressed': on, on: { click: () => { w.off = { ...off, [k]: !on }; w.offFor = cartonKey(it); again(); } } }, h('span', { cls: 'wa-tick' }, on ? icon('check') : null), h('span', { cls: 'wa-tx' }, h('b', null, t('wa_h_' + k)), h('small', null, how)), h('em', null, t(plain.state === 'fits' || plain.each ? 'wa_then_was' : 'wa_then_' + (r.each ? 'fits' : r.state === 'unsure' ? 'tight' : r.state)))); return b; };
  const L = [!now.packed && legs > 0 ? row('legs', t(TABLES.includes(it.kind) ? 'wa_h_legsTable' : 'wa_h_legsHow', { n: TABLES.includes(it.kind) ? 6 : legs })) : null, !now.packed && w.air > 1 ? row('pack', t('wa_h_packHow', { n: w.air })) : null, has ? row('leaf', t('wa_h_leafHow')) : null];
  if (!now.packed && wins.length) { const q = wins[0], s = [it.w, it.d, it.h - (off.legs ? legs : 0)], r = pass({ kind: 'door', w: q.w, h: q.h }, s, 5); L.push(h('div', { cls: 'wa-row flat ' + r.state }, h('span', { cls: 'wa-tick' }, icon('window')), h('span', { cls: 'wa-tx' }, h('b', null, t(q.kind === 'window' ? 'wa_h_win' : 'wa_h_balcony')), h('small', null, t(r.state === 'no' ? 'wa_h_winNo' : 'wa_h_winHow', { s: bare(q.w) + ' × ' + bare(q.h) + (unit() === 'ft' ? ' ' + t('cm') : '') }))))); }
  if (LOOSE.includes(it.kind)) L.push(h('div', { cls: 'wa-row flat' }, h('span', { cls: 'wa-tick' }, icon('cube')), h('span', { cls: 'wa-tx' }, h('b', null, t('wa_h_loose')), h('small', null, t('wa_h_looseHow')))));
  const v = verdict(now); sheet(t('wa_helpTitle'), [h('p', { cls: 'wa-now ' + now.state }, h('b', null, v.word), ' ', v.sub), h('div', { cls: 'wa-rows' }, L), tapeBox({ id: 'wa-air', label: t('wa_air'), value: w.air, min: 0, max: 15, steps: true, on(x) { w.air = x; saveSoon(); }, end: () => later('wa-air') }).el, tapeBox({id:'wa-error',label:t('marginError'),value:w.error,min:0,max:15,steps:true,on(x){w.error=x;saveSoon();},end:()=>later('wa-error')}).el, h('p', { cls: 'hint' }, t('wa_airHint')), h('h3', null, t('wa_limits')), h('ul', { cls: 'wa-limits' }, [1, 2, 3, 4].map(i => h('li', null, t('wa_limit' + i)))), h('div', { cls: 'foot' }, btn(t('wa_shopLink'), () => { shut(true); A.go('shop'); }, 'soft'))]);
  for (const id of ['wa-air', 'wa-error']) was[id] = document.getElementById(id);
}
