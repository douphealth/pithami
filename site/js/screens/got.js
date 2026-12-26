/* "This is your room": the step after a photo (snap) or a round with the phone (aim). Plan and 3D at once, every size with its honest ±,
   one measured wall corrects everything, the furniture seen in the photo is already in its place. Nothing touches the person's rooms before the main button.
     give(draft)  takes the draft of snap or aim (see the head of screens/snap.js and screens/aim.js)
   D = { how, room, sides: [{ cm, err, own, seen }], herr, hown, known: { walls, h }, cam, photo, found, looking, byHand, back, fwd, made } */
import { rescaleRoom, rescaleCamera, plausible, fitsWalls } from '../measure.js';
import { mark as mark2 } from '../units.js';
import { S, meta, mark, newRoom, put, save, touched } from '../store.js';
import { t, thing, addWords, metres } from '../words.js';
import { bounds, area, walls } from '../geom.js';
import { newId } from '../catalog.js';
import { setSize, reshape } from '../fit.js';
import { clean } from '../share-code.js';
import { $, h, add, btn, tapeBox, say, sheet, shut } from '../dom.js';
import { kept, areaText } from '../start-kit.js';
import { stretch } from './shape.js';
import { facts } from './answer.js';
import { thumb } from './rooms.js';
import { words } from '../words-got.js';

addWords(words);
export const ready = new Promise(r => { if ($('#gtcss')) r(); else document.head.append(h('link', { rel: 'stylesheet', href: 'got.css', id: 'gtcss', on: { load: r, error: r } })); });
let D = null, app = null, L = null, W = null, H = null, base = null, big = null, tile = null; const copy = v => JSON.parse(JSON.stringify(v));
const box4 = () => D.room.poly.length === 4, dims = (r = D.room) => { const b = bounds(r.poly); return [b[2] - b[0], b[3] - b[1]]; }, many = () => !box4();

/* ---------- the draft ---------- */
export function give(d) {
  const poly = d.poly.map(p => p.map(v => Math.round(v * 10) / 10)), ws = walls(poly), side = (s, i) => { const err = s && s.err === 0 ? 0 : Math.max(1, s && isFinite(s.err) ? s.err : ws[i].len * 0.1); return { cm: ws[i].len, err, own: Math.min(err, s && isFinite(s.own) ? s.own : err * 0.6), seen: !s || s.seen !== false }; };
  const room = { v: 2, id: 'got', name: '', type: 'living', poly, h: Math.round(d.h || 270), guess: { size: true, door: true, window: true }, openings: (d.openings || []).map((o, i) => ({ id: 'g' + i, hinge: 'a', swing: o.kind === 'window' || o.kind === 'opening' ? 'out' : 'in', sill: 0, ...o })), items: [], fixed: [], style: '', floor: '' };
  D = { how: d.how || 'photo', scale: d.scale || 'none', room, sides: ws.map((w, i) => side(d.sides && d.sides[i], i)), referenced: !!d.referenced, scanIssue:!!d.scanIssue, herr: d.herr ?? 12, hown: d.hown ?? (d.herr ?? 12) * 0.6, known: d.known || { walls: [], h: false }, looked: !!d.looked, cam: d.cam ? { ...d.cam, M: Array.from(d.cam.M), eye: Array.from(d.cam.eye) } : null, photo: d.photo || null, found: null, looking: false, byHand: false, back: [], fwd: [], made: null };
  setItems(d.items || []); remember(); return D;
}
/* a phone that falls asleep keeps the room, not the photo */
const remember = () => { if (!D) return; const { photo, found, back, fwd, looking, ...q } = D; void photo; void found; void back; void fwd; void looking; kept().got = q; save(); };
function wake() { const q = kept().got, r = q && q.room && clean(q.room); if (!r || !Array.isArray(q.sides) || q.sides.length !== r.poly.length) return false; for (const i of r.items) i.guess=!!i.guess; D = { ...q, room: r, photo: null, found: null, looking: false, back: [], fwd: [] }; D.known = D.known || { walls: [], h: false }; return true; }
/* what is given to "see": the same draft, as it is now */
const draft = () => ({ how: D.how, poly: D.room.poly, h: D.room.h, openings: D.room.openings, items: D.room.items, sides: D.sides, cam: D.cam, photo: D.photo, type: D.room.items.length ? D.room.type : undefined });
function setItems(list) { const n = {}, r = { ...D.room, items: [] }; for (const i of list) { n[i.kind] = (n[i.kind] || 0) + 1; const it = { ...i, id: 'g' + i.kind + n[i.kind], guess: i.guess !== false };
    r.items.push(it); } D.room = { ...r, type: typeOf(r.items) }; }
/* the kind of room follows from what stands in it */
function typeOf(items) { const k = new Set(items.map(i => i.kind)), has = (...a) => a.some(q => k.has(q)); return has('hob', 'fridge', 'sink') ? 'kitchen' : has('wc', 'bath', 'shower') ? 'bath' : has('bed', 'single', 'crib') ? 'bedroom' : has('sofa', 'corner', 'tv', 'armchair') ? 'living' : has('dining', 'round') ? 'dining' : has('desk') ? 'office' : 'living'; }

/* ---------- own steps for the undo buttons ---------- */
const snap = () => JSON.stringify([D.room, D.sides, D.herr, D.hown, D.known, D.cam, D.byHand]); const load = s => { [D.room, D.sides, D.herr, D.hown, D.known, D.cam, D.byHand] = JSON.parse(s); };
function step(redo) { const from = redo ? D.fwd : D.back, into = redo ? D.back : D.fwd; let s; do s = from.pop(); while (s && s === snap()); if (s) { into.push(snap()); load(s); app.draw(); remember(); } app.undoButtons(); }
const start = () => { if (!base) base = snap(); }, end = () => { if (!base) return; if (base !== snap()) { D.back.push(base); if (D.back.length > 30) D.back.shift(); D.fwd = []; } base = null; settleAgain(); show(true); remember(); app.undoButtons(); };

/* ---------- one length is known: is the whole room scaled, or only this length changed? What leaves less doubt wins ---------- */
const same = (a, b) => { const x = walls(D.room.poly)[a], y = walls(D.room.poly)[b]; return Math.abs(x.t[0] * y.t[1] - x.t[1] * y.t[0]) < 0.02 && Math.abs(x.len - y.len) < 1.5; };
function scale(k, rel) { // rel: the doubt that the measured thing itself leaves in k
  const m = v => v * k; D.room = rescaleRoom(D.room,k);
  D.sides = D.sides.map(s => ({ ...s, cm: m(s.cm), own: m(s.own), err: Math.hypot(m(s.own), m(s.cm) * rel) })); D.hown = m(D.hown); D.herr = Math.hypot(D.hown, D.room.h * rel); D.cam = rescaleCamera(D.cam,k);
}
const doubt = () => D.sides.reduce((s, q) => s + q.err, 0);
function measured(what, cm) { // what: number of a wall, or 'h'
  const now = what === 'h' ? D.room.h : walls(D.room.poly)[what].len, own = what === 'h' ? D.hown : D.sides[what].own, rel = own / now, k = cm / now, first = !D.known.h && !D.known.walls.length;
  const onlyDepth = D.how==='photo' && box4() && D.cam && !D.known.h && !D.known.all &&
    D.known.walls.length>0 && D.known.walls.every(i=>i%2 && !D.sides[i].seen);
  const visible = what === 'h' ? D.how !== 'photo' || D.hown < 25 : D.sides[what].seen;
  const useful = D.how === 'photo' || D.how === 'scan' || D.sides.reduce((s, q) => s + Math.hypot(q.own,q.cm*rel),0) < doubt();
  if ((first || onlyDepth) && visible && useful && !D.referenced && plausible(rescaleRoom(D.room,k))) {
    const depth=dims()[1];
    scale(k,rel); D.known.all=true;
    if (onlyDepth) {
      // The measured wall behind the camera is independent of the visible scale.
      const [w,d]=dims();
      D.room.poly=[[0,0],[w,0],[w,depth],[0,depth]];
      D.room.openings=D.room.openings.map(o=>o.wall===3 ? {...o,at:o.at+depth-d} : o);
      for(const i of [1,3]) D.sides[i]={...D.sides[i],cm:depth,err:0,own:0};
    }
  }
  if (what === 'h') { D.room = { ...D.room, h: cm, openings: D.room.openings.map(o => ({ ...o, h: Math.max(20,Math.min(o.h, cm - (o.sill || 0) - 2)) })) }; D.herr = D.hown = 0; D.known.h = true; return; }
  if (box4()) {
    const [w,d]=dims();
    // Changing only the wall behind the lens must not move any photographed item.
    if (D.how==='photo' && !visible && what%2 && D.cam) {
      const poly=[[0,0],[w,0],[w,cm],[0,cm]];
      D.room={...D.room,poly,openings: D.room.openings.map(o => o.wall===3 ? {...o,at:o.at+cm-d} : o)};
    } else if (Math.abs((what%2?d:w)-cm)>.001) {
      D.room=what%2 ? setSize(D.room,w,cm) : setSize(D.room,cm,d);
    }
  } else { const p = stretch(D.room, what, cm); if (!p) return; D.room = reshape(D.room, p); }
  D.known.walls = D.sides.map((_, i) => i).filter(i => i === what || box4() && same(i,what) || D.known.walls.includes(i) && Math.abs(walls(D.room.poly)[i].len-D.sides[i].cm)<.01); const ws = walls(D.room.poly); D.sides = D.sides.map((s, i) => D.known.walls.includes(i) ? { ...s, cm: ws[i].len, err: 0, own: 0 } : { ...s, cm: ws[i].len });
}
const type = (what,cm,how) => { if (!base) return; load(base); if (how!=='restore') measured(what,cm); show(); };

/* ---------- the furniture in the photo ---------- */
let eyes = null; const see = () => eyes || (eyes = import('../see.js').catch(e => { eyes = null; throw e; }));
async function look() {
  const me = D; if (!me.photo || !me.cam || me.found || me.looked || me.looking || me.room.items.length) return; me.looking = true; line();
  try { const m = await see(), f = await m.find(me.photo); if (me !== D) return; me.found = f; const L = f.length ? await m.settle(f, draft()) : []; if (me !== D || me.byHand || S.screen !== 'got') return; me.scanIssue=m.find.why; setItems(L); remember(); } catch (e) { console.warn(e); if (me === D) me.found = me.found || []; } finally { me.looking = false; if (me === D && S.screen === 'got') show(true); }
}
/* the room changed its size: the places are worked out again from the same photo, unless the person has put them right by hand */
function settleAgain() { const me = D; if (!me.found || !me.found.length || me.looked || me.byHand || !me.cam || me.known.walls.length > 2) return; see().then(m => m.settle(me.found, draft())).then(L => { if (me === D && !base && !me.byHand) { setItems(L); remember(); if (S.screen === 'got') show(true); } }).catch(() => { }); }
function review(warn=false) {
  const me=D;
  import('../survey.js').then(({inventory})=>{
    if (me!==D || S.screen!=='got') return;
    inventory(draft(), list=>{
      if (me!==D || S.screen!=='got') return;
      start(); D.byHand=true; setItems(list); end();
    });
    if(warn===true) say(t('gt_outside'));
  }).catch(app.lost);
}
function mend() {
  see().then(m => {
    if (!m.openSee || S.screen !== 'got') return; const me = D, el = h('div', { cls: 'gt-see' }); let last = null, view = null;
    const keep = () => { if (view) { view.stop(); view = null; } if (!last || me !== D) return; if (JSON.stringify(last)===JSON.stringify(me.room.items)) return; const was = snap(); D.byHand = true; setItems(last); last = null; D.back.push(was); D.fwd = []; app.undoButtons(); show(true); remember(); };
    sheet(t('gt_seeH'), el, { cls: 'tall gt-seeS', close: keep }); view = m.openSee(el, draft(), t, { dark: app.dark, calm: app.calm, look: !me.found && !me.looked, onChange: items => { last = items; }, onDone: items => { last = items; shut(); } }); if (!view) shut();
  }).catch(app.lost);
}

/* ---------- 3D: small in the panel, large on the stage. One of the two is always there ---------- */
let three = null, can = false; const get3 = () => three || (three = Promise.all([import('../three/index.js'), import('../words-extra.js'), import('../three/base.js')]).then(async ([m, w, b]) => { addWords(w.default); if (m.words) addWords(m.words); can = await m.can(); return { ...m, ray: b.rayFrom }; }).catch(e => { three = null; throw e; }));
function little() {
  const slot = $('#gt-tile'); if (!slot) return; if (tile) { try { tile.stop(); } catch { } tile = null; } slot.replaceChildren(); const b = slot.parentElement; b.setAttribute('aria-label', t(big ? 'gt_plan' : 'gt_3d')); b.lastElementChild.textContent = t(big ? 'gt_plan' : 'gt_3d');
  if (big) { slot.append(thumb(D.room, slot.clientWidth || 130, slot.clientHeight || 92, app.dark)); return; }
  get3().then(m => { if (!can) { b.hidden = true; return; } if (big || !slot.isConnected || slot.firstChild) return; tile = m.view(slot, D.room, { calm: app.calm, dark: app.dark }); tile.stage.cv.tabIndex = -1; tile.stage.cv.style.pointerEvents = 'none'; tile.stage.cv.setAttribute('aria-hidden', 'true'); }).catch(() => { b.hidden = true; });
}
function swap() {
  if (big) { close(); little(); return; } get3().then(m => { if (!can || big || S.screen !== 'got') return; if (tile) { tile.stop(); tile = null; } const el = h('div', { id: 'three' }); $('#stage').append(el); document.documentElement.classList.add('is3d'); big = m.view(el, D.room, { calm: app.calm, dark: app.dark, words: t }); little(); }).catch(app.lost);
}
/* once, right after the photo: the 3D room stands exactly where the photo saw it, the photo fades, the eye rises over the room and looks down, and there is the plan. A tap ends it */
let flight = null;
function fly() {
  if (!D.photo || !D.cam || D.flown || app.calm) return; D.flown = true; const me = D, my = flight = {}; get3().then(m => {
    if (!can || big || me !== D || S.screen !== 'got' || flight !== my) return; const box = $('#stage').getBoundingClientRect(), [IW, IH] = me.cam.img, W = box.width, HH = box.height, s = Math.min(W / IW, HH / IH), f = me.cam.f || me.cam.fpx, r = m.ray(me.cam.M, 0, 0).d; if (!(f > 0)) return; if (tile) { tile.stop(); tile = null; }
    const el = h('div', { id: 'three' }), pic = h('canvas', { cls: 'gt-photo', 'aria-hidden': 'true' }), veil = h('div', { cls: 'gt-veil', on: { click: () => stop() } }, pic); pic.width = Math.round(IW * s * 1.5); pic.height = Math.round(IH * s * 1.5); pic.style.width = Math.round(IW * s) + 'px'; pic.style.height = Math.round(IH * s) + 'px'; pic.getContext('2d').drawImage(me.photo, 0, 0, pic.width, pic.height); $('#stage').append(el, veil); document.documentElement.classList.add('is3d');
    big = m.view(el, D.room, { dark: app.dark }); little(); const g = big.stage; g.be({ x: me.cam.eye[0], y: me.cam.eye[2], h: me.cam.eye[1], yaw: Math.atan2(r[0], -r[2]), pitch: Math.asin(Math.max(-1, Math.min(1, r[1]))) }); g.me.fov = 2 * Math.atan(HH / 2 / (f * s)) / (W > HH ? 0.82 : 1); g.in = 1; g.touch();
    const T = [], at = (ms, q) => T.push(setTimeout(() => { if (flight === my) q(); }, ms)), stop = () => { if (flight !== my) return; flight = null; T.forEach(clearTimeout); veil.remove(); close(); if (S.screen === 'got') little(); }; my.stop = stop;
    at(500, () => pic.classList.add('off')); at(1700, () => g.stand(false)); at(2500, () => { Object.assign(g.to, { yaw: 0, pitch: 1.5 }); g.touch(); }); at(3700, stop);
  }).catch(() => { });
}
function close() { if (flight && flight.stop) flight.stop(); flight = null; if (big) { try { big.stop(); } catch { } big = null; } document.documentElement.classList.remove('is3d'); const e = $('#three'); if (e) e.remove(); }

/* ---------- words and numbers ---------- */
const half = i => D.sides[i] && D.sides[i].seen === false && D.sides[i].err > 0 && D.how === 'photo'; // the photo does not show where this wall ends
const doubtText = (err, cm) => { const e = Math.max(1, Math.round(err)); return err === 0 ? t('gt_yours') : err > Math.max(12, cm * 0.06) ? t('gt_check', { e: mark2(e) }) : t('gt_err', { e }); };
function head() { app.head({ word: t('gt_h'), sub: t(D.known.walls.length ? 'gt_sKnown' : 'gt_s', { area: areaText(area(D.room.poly)) }) }); }
function line() {
  const p = $('#gt-line'); if (!p) return; const N = {}; for (const i of D.room.items) N[i.kind] = (N[i.kind] || 0) + 1; const list = Object.entries(N).map(([k, n]) => thing(k) + (n > 1 ? '\u00a0×\u00a0' + n : '')).join(', '), can = D.photo && D.cam, b = can && !D.looking ? btn(t(list ? 'gt_mend' : 'gt_show'), mend, 'soft') : null;
  const checks=btn(t('gt_review',{n:D.room.items.length}), review, 'soft','ruler');
  checks.id='gt-review';
  p.replaceChildren(...[h('p', { role: 'status' }, D.looking ? t('gt_look') : list ? [h('b', null, t(D.how === 'photo' ? 'gt_found' : 'gt_seen') + ' '), list] : t(D.scanIssue ? 'gt_unavailable' : can ? 'gt_none' : 'gt_bare')), b, !D.looking ? checks : null].filter(Boolean));
}
function notes() { for (const [id, err, cm] of [...(box4() ? [['gt-l', D.sides[0].err, D.sides[0].cm], ['gt-w', D.sides[1].err, D.sides[1].cm]] : []), ['gt-h', D.herr, D.room.h]]) { const e = $('#' + id + '-e'); if (e) { const cut = half({ 'gt-l': 0, 'gt-w': 1 }[id]); e.textContent = cut ? t('gt_half') : doubtText(err, cm); e.classList.toggle('far', cut || err > Math.max(12, cm * 0.06)); } } }
/* all = also what is slow: the small picture and the list */
function show(all) { head(); app.plan.set({ room: D.room }); if (box4() && L) { const [w, d] = dims(); L.set(w); W.set(d); } if (H) H.set(D.room.h); notes(); if (big) big.update(D.room); else if (tile) tile.update(D.room); if (all) { line(); if (big) little(); } const tip = $('#gt-tip'); if (tip) { const ask = !D.referenced && !D.known.walls.length && !D.known.h; tip.textContent = t(!ask && !D.known.all ? 'gt_verified' : D.known.all ? 'gt_fixed' : D.how === 'photo' && box4() && !D.known.walls.length ? (!half(0) ? 'gt_tipFront' : !half(1) ? 'gt_tipSide' : 'gt_tipBoth') : many() ? 'gt_tipMany' : ask ? 'gt_tipNone' : 'gt_tip'); tip.classList.toggle('ask', ask); if (ask && D.how === 'photo' && box4() && !D.known.walls.length && half(0) && half(1) && matchMedia('(pointer: coarse)').matches) tip.replaceChildren(t('gt_part'), btn(t('gt_turn'), () => app.go('scan'), 'soft gt-turn')); } }

/* into the person's rooms. The same draft kept twice changes the same room, as long as nothing was done with it */
function take() {
  if (base) end();
  if (D.looking) { say(t('gt_look')); return; }
  if (!plausible(D.room)) { say(t('gt_bad')); return; }
  if (D.room.items.some(i=>!fitsWalls(D.room,i,1))) { review(true); return; }
  const items = D.room.items.map(i => ({ ...i, id: newId('i'), guess: i.guess !== false })), made = D.made && S.rooms.find(r => r.id === D.made.id && JSON.stringify([r.items, r.openings]) === D.made.was), door = D.room.openings.some(o => o.kind === 'door' || o.kind === 'opening' || o.kind === 'balcony'), known = D.known.walls.length === D.sides.length;
  const r = clean({ ...D.room, id: S.room.id, poly: D.room.poly.map(p => p.map(v => Math.round(v*10)/10)), h: Math.round(D.room.h), items, openings: D.room.openings.map(o => ({ ...o, id: newId('o') })), guess: { size: !known, door: !door, window: !D.room.openings.some(o => o.kind === 'window' || o.kind === 'balcony') } });
  if (!r || r.items.length!==items.length || r.openings.length!==D.room.openings.length) { say(t('gt_bad')); return; }
  if (made) S.room=made; else if (touched(S.room)) newRoom();
  r.id=S.room.id; S.back=[]; S.fwd=[]; S.sel=null; mark(); put(r); S.back=[];
  const m = meta(); m.real = true; m.how = D.how; D.made = { id: r.id, was: JSON.stringify([S.room.items, S.room.openings]) }; remember(); facts.fit = facts.check = facts.gap = null; app.walkNow = true; const to = door || items.length ? 'answer' : 'door'; app.go(to === 'answer' && !items.length ? 'pick' : to); say(t(to === 'door' ? 'gt_askDoor' : items.length ? 'gt_kept' : 'gt_empty'), null, 5200);
}

/* one wall of a room that is no rectangle: tap it, type it */
function oneWall(i) { const w = walls(D.room.poly)[i], q = tapeBox({ id: 'gt-one', label: t('gt_wall'), value: w.len, metres: true, min: 15, max: 1500, steps: true, strict:true, invalid:()=>say(t('measureBad')), start, on:(v,how)=>type(i,v,how) }); sheet(t('gt_wall') + ': ' + metres(w.len) + ' ' + t('m'), [q.el, h('p', { cls: 'hint' }, doubtText(D.sides[i].err, w.len)), h('div', { cls: 'foot' }, btn(t('done'), () => { q.settle(); shut(); }, 'main'))], { close: end }); q.inp.focus(); }

export const got = {
  mode: 'size', up: 'home',
  draw(A, el) {
    app = A; if (!D && !wake()) { A.go('home', 'same'); return; } const [w, d] = dims(), box = (id, key, value, what, min, max) => { const q = tapeBox({ id, label: t(key), value, metres: true, min, max, start, end, strict:true, invalid:()=>say(t('measureBad')), on:(v,how)=>type(what,v,how), wrong: s => say(t(s ? 'minRoom' : 'maxRoom')) }); q.el.append(h('small', { id: id + '-e' })); return q; };
    L = W = null; if (box4()) { L = box('gt-l', 'length', w, 0, 100, 1500); W = box('gt-w', 'width', d, 1, 100, 1500); } H = box('gt-h', 'height', D.room.h, 'h', 180, 600);
    const go = h('button', { type: 'button', cls: 'gt-3d', on: { click: swap } }, h('span', { id: 'gt-tile' }), h('span', { cls: 'gt-lab' })), keep = btn(t('gt_keep'), take, 'main'); keep.id = 'gt-keep';
    add(el, h('div', { cls: 'gt-in' + (box4() ? '' : ' one') }, L && L.el, W && W.el, H.el), h('p', { cls: 'hint', id: 'gt-tip' }), h('div', { cls: 'gt-row' }, go, h('div', { id: 'gt-line' })), h('div', { cls: 'foot' }, keep)); const ln = btn(t('lineDraw'), () => import('../lines.js').then(m => m.lines(A, { ...D.room, guess: {} })).catch(A.lost), 'soft', 'plan'); ln.id = 'gt-lines'; ln.setAttribute('aria-label', t('lineDraw')); $('#over').append(ln); show(true); little(); look(); fly();
  },
  facts: () => ({ room: D ? D.room : S.room, ready: true, sel: null, glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  past: () => D || { back: [], fwd: [] }, step,
  leave(A) { base = null; close(); if (tile) { try { tile.stop(); } catch { } tile = null; } L = W = H = null; A.plan.set({ ready: false, room: S.room }); },
  on: {
    grab() { start(); }, drop() { end(); }, wall(A, i) { if (box4()) (i % 2 ? W : L).inp.focus(); else setTimeout(oneWall, 60, i); },
    /* a wall pulled by hand is what the person knows better */
    pull(A, poly) { const b = bounds(poly), o = JSON.parse(base)[0]; if (b[2] - b[0] < 100 || b[3] - b[1] < 100 || b[2] - b[0] > 1500 || b[3] - b[1] > 1500 || poly.some((p, i) => { const q = poly[(i + 1) % poly.length], a = o.poly[i], c = o.poly[(i + 1) % poly.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) < 15 || (q[0] - p[0]) * (c[0] - a[0]) + (q[1] - p[1]) * (c[1] - a[1]) <= 0; })) return; load(base); D.room = reshape(D.room, poly); const ws = walls(poly); D.sides = D.sides.map((s, i) => ({ ...s, cm: ws[i].len })); D.byHand = true; show(); },
    slide(A, r) { D.room = r; show(); }, pick() { }, open() { }, place() { }, gap() { }, spot() { }, live() { }, locked() { }
  }
};
export default got;
