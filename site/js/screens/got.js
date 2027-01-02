import {furnitureReady, furnitureAllowed, allowFurniture} from '../model-access.js';
/* "This is your room": the page after a photo (snap) or a round with the phone (aim, scan). It starts with the photo itself and every size drawn on it; plan and 3D are two more
   views of the same room with the same thing chosen. One length that the person knows corrects everything. Nothing touches the person's rooms before the main button.
     give(draft)  takes the draft of snap, aim or scan. New since the photo page: draft.view (view.js), draft.trust { by, err }, draft.doubt 'lost' | 'bad' | 'close' | 'odd' | 'net' | 'hand', draft.shot 'cam' | 'file'
   D = { id, how, room: the room as it will be kept, seen: the same as the photo shows it (only its scale changes, so the drawing never leaves the photo), k: how much larger than first read,
         sides: [{ cm, err, own, seen }], herr, hown, trust, first: { trust, sides, herr }, known: [{ t: 'side' | 'h' | 'line', id, raw, own, cm }], lines: [{ id, a, b }], mode: 'photo' | 'plan' | '3d', … }
   Lengths are cm, places in the photo [u, v] from 0 to 1. */
import { mark as short, unit } from '../units.js';
import { S, meta, mark, newRoom, put, save, touched, plain } from '../store.js';
import { t, thing, has, addWords, metres } from '../words.js';
import { bounds, area, walls, clamp } from '../geom.js';
import { newId, KINDS, GROUPS, OPEN, role } from '../catalog.js';
import { setSize, reshape, pushIn, blocked } from '../fit.js';
import { clean } from '../share-code.js';
import { $, h, add, btn, tapeBox, say, hush, sheet, shut } from '../dom.js';
import { kept, areaText, len } from '../start-kit.js';
import { stretch } from './shape.js';
import { facts } from './answer.js';
import { gap, grow } from '../view.js';
import { M as rec } from '../sure.js';
import { settle } from '../settle.js';
import { rescale } from '../scale.js';
import { check } from '../tape-check.js';
import { SIZES, widthOf, heightOf } from '../tv-size.js';
import { edges as tvEdges, raw as tvRaw } from '../tv-find.js';
import { plot, lies } from '../photo-marks.js';
import { PhotoRoom } from '../photo-room.js';
import { keepView, readView, dropView } from '../photo-keep.js';
import { load as loadCam, camera, source } from '../photo-cam.js';
import { words } from '../words-got.js';

addWords(words);
const css = (id, href) => new Promise(r => { if ($('#' + id)) r(); else document.head.append(h('link', { rel: 'stylesheet', href, id, on: { load: r, error: r } })); });
export const ready = css('gtcss', 'got.css');
let D = null, app = null, el = null, R = null, M = null, host = null, sel = null, tool = 'look', first = null, base = null, big = null, ar = false, boxes = {}; const copy = v => JSON.parse(JSON.stringify(v));
const box4 = () => D.room.poly.length === 4, dims = (r = D.room) => { const b = bounds(r.poly); return [b[2] - b[0], b[3] - b[1]]; }, touch = () => matchMedia('(pointer: coarse)').matches, long = cm => (metres(cm) + ' ' + t('m')).trim(), num = cm => short(cm);

/* ---------- the draft ---------- */
export function give(d) {
  close(); sel = first = base = null; tool = 'look'; M = null; const poly = d.poly.map(p => p.map(v => Math.round(v * 10) / 10)), ws = walls(poly), side = (s, i) => { const err = s && s.err === 0 ? 0 : Math.max(1, s && isFinite(s.err) ? s.err : ws[i].len * 0.1); return { cm: ws[i].len, err, own: Math.min(err, s && isFinite(s.own) ? s.own : err * 0.6), seen: !s || s.seen !== false }; };
  const room = { v: 2, id: 'got', name: '', type: 'living', poly, h: Math.round(d.h || 270), guess: { size: true, door: true, window: true }, openings: (d.openings || []).map((o, i) => ({ id: 'g' + i, hinge: 'a', swing: o.kind === 'window' || o.kind === 'opening' ? 'out' : 'in', sill: 0, ...o })), items: [], fixed: [], style: '', floor: '' }, sides = ws.map((w, i) => side(d.sides && d.sides[i], i));
  const herr = d.herr || 12, hown = d.hown || herr * 0.6, by = d.trust && d.trust.by || source(d.scale), trust = { by, err: d.trust && d.trust.err || relOf(sides) || 0.08 };
  D = { id: Date.now().toString(36), how: d.how || 'photo', shot: d.shot || 'file', doubt: d.doubt || '', noGeometry: !!(d.noGeometry || d.doubt === 'lost'), illustrative: !!d.illustrative, room, seen: null, k: 1, sides, herr, hown, trust, first: copy({ trust, sides, herr, hown }), known: [], lines: [], looked: !!d.looked, floor: !!d.floor, cam: d.cam ? { ...d.cam, M: Array.from(d.cam.M), eye: Array.from(d.cam.eye) } : null, photo: d.photo || null, sharp: d.sharp || null, exact: !!d.exact, round: d.round && d.round.length ? d.round : null, proof: d.proof || null, view0: d.view || null, view: null, found: null, looking: false, byHand: false, back: [], fwd: [], made: null, mode: 'photo' };
  D.seen = { poly: copy(poly), h: room.h, openings: copy(room.openings), items: [] }; setItems(d.items || []); sight(); if (kept().tall && canStand(kept().tall)) stand(kept().tall); if (!D.view) D.mode = 'plan'; remember(); if (D.photo && D.view0) keepView(D.id, D.photo, D.view0).catch(e => console.warn('keep', e)); /* "as it is" takes some seconds: it is begun while the person looks at the result */ const me = D; if (d.later) come(me, d.later); setTimeout(() => { if (me === D && S.screen === 'got' && !me.looking) asIs(); }, 1500); return D;
}
/* the furniture of a room whose walls were ready first (js/cam.js). Whoever has put a length right meanwhile keeps it: the things follow the new size. Whoever wants to keep the room already waits for them, a moment */
async function come(me, later) {
  me.looking = me.coming = true; let L = null; try { L = await later; } catch (e) { console.warn(e); } me.looking = me.coming = false; if (me !== D) return; const k = me.k, q = v => typeof v === 'number' ? v * k : v;
  if (L && L.length && !me.room.items.length) { setItems(k === 1 ? L : L.map(i => ({ ...i, x: i.x * k, y: i.y * k, w: q(i.w), d: q(i.d), h: q(i.h) }))); /* the steps back lead to a room without furniture: they begin again from here */ if (me.back.length || me.fwd.length) { me.back = []; me.fwd = []; } remember(); }
  if (S.screen !== 'got') return; if (me.wants) { const w = me.wants; me.wants = null; keepAsk(w.next); return; } if (!base) { if (!sel && tool === 'look') panel(); show(); app.undoButtons(); } offer(); setTimeout(() => { if (me === D && S.screen === 'got') asIs(); }, 500);
}
/* ---------- the second look ----------
   The same photo, measured once more by a net ten times as large (js/big.js). It is fetched once, after a yes; from then on every photo gets it by itself while the person already looks at the first result.
   X.on: '' | 'ask' | 'load' | 'work' | 'ready' (done, but the person has changed something by hand meanwhile) | 'no' | 'done' */
let X = { on: '' }; const plainNow = () => !sel && tool === 'look' && !base, fresh = () => { if (S.screen === 'got' && plainNow()) { panel(); show(true); } };
async function offer() {
  const me = D; if (!me || X.me === me || !me.sharp || me.exact || me.coming || lost() || ['net', 'hand', 'dark', 'blur'].includes(me.doubt)) return; const my = X = { me, on: '', v: 0 }; try { my.b = await me.sharp.big(); if (!my.b.able()) return; my.has = await my.b.kept(); } catch (e) { console.warn('second look', e); return; }
  if (my !== X || me !== D || S.screen !== 'got') return; if (my.has) exact(); else if ((kept().noBig || 0) < 3) { my.on = 'ask'; fresh(); }
}
async function exact() {
  const me = D, my = X; if (my.me !== me || !my.b || my.on === 'load' || my.on === 'work') return; my.halt = new AbortController(); my.v = 0; my.on = my.has ? 'work' : 'load'; my.t0 = performance.now(); fresh(); let d, lamp = null, over = false; const off = () => { over = true; if (lamp) lamp.release().catch(() => { }); lamp = null; }; try { navigator.wakeLock.request('screen').then(l => { lamp = l; if (over) off(); }, () => { }); } catch { /* the screen may go dark */ }
  try { d = await me.sharp.run({ signal: my.halt.signal, progress(what, v) { if (my !== X) return; if (my.on !== what) { my.on = what; my.v = v; my.t0 = performance.now(); if (what === 'work') my.has = true; fresh(); } else { my.v = v; bar(); } } }); }
  catch (e) { if (my !== X || me !== D) return; const w = e && e.why; if (w !== 'stop' && w !== 'same') console.warn('second look', e); my.on = w === 'same' || w === 'broken' || my.has ? 'no' : 'ask'; if (S.screen !== 'got') return; fresh(); if (w !== 'stop') say(t(w === 'net' ? 'gt_xNet' : w === 'full' ? 'gt_xFull' : w === 'same' ? 'gt_xSame' : 'gt_xBad', { n: my.b.MB }), null, 8000); return; }
  finally { off(); }
  if (my !== X || me !== D) return; my.d = d; if (S.screen === 'got' && plainNow() && carries()) anewWith(); else { my.on = 'ready'; fresh(); }
}
/* lengths that the person typed are taken along into the new reading; furniture and corners that were moved by hand are not */
const carries = () => !D.byHand && D.known.every(q => q.t !== 'side' || box4() && X.d.poly.length === 4);
function anewWith() {
  const me = D, was = sums(), L = me.known.filter(q => q.t !== 'eye'), d = X.d, lines = me.lines.map(l => ({ ...l, a: l.a.slice(0, 2), b: l.b.slice(0, 2) })), take4 = carries(), mode = me.mode; hush(); give(d); X = { me: D, on: 'done' }; D.flown = me.flown;
  if (take4) { const tvq = lines.some(l => l.tv) ? screen() : null; D.lines = lines.map(l => !l.tv ? l : tvq ? { ...l, a: tvq.a, b: tvq.b, tv: { raw: tvq.raw, own: tvq.own } } : { ...l, tv: undefined }); for (const q of L) known(q.t === 'h' ? { t: 'dim', key: 'h', i: -1 } : q.t === 'line' ? { t: 'line', id: q.id } : { t: 'dim', key: 's', i: q.id }, q.cm); } if (mode !== 'photo') D.mode = mode; remember(); app.draw(); app.undoButtons(); const now = sums(); if (now !== was) say(t('gt_xDone', { a: was }), null, 6000);
}
/** the bar and the time that is left */
function bar() { const b = $('#gt-xbar'), l = $('#gt-xleft'); if (b) b.value = X.v; if (l) { const s = left(); if (l.textContent !== s) l.textContent = s; } }
function left() { const s = (performance.now() - X.t0) / 1000, r = X.v > 0.04 && s > 3 ? s / X.v * (1 - X.v) : X.on === 'work' ? X.b.wait() * (1 - X.v) : 0; return r < 4 ? '' : t(r > 90 ? 'gt_xMin' : 'gt_xSec', { n: r > 90 ? Math.round(r / 60) : Math.ceil(r / 5) * 5 }); }
function exactCard() {
  const on = X.me === D ? X.on : '', p = (a, b) => h('p', { cls: 'gt-why' }, h('b', null, t(a)), b ? ' ' : null, b || null); if (!['ask', 'load', 'work', 'ready'].includes(on)) return null; const go = (w, f, c, id) => { const b = btn(t(w), f, c); b.id = id; return b; };
  if (on === 'ask') return h('div', { cls: 'gt-exact', role: 'group', 'aria-label': t('gt_xH') }, p('gt_xH', t('gt_xS', { n: X.b.MB })), h('div', { cls: 'gt-xgo' }, go('gt_xGo', exact, 'soft', 'gt-xgo'), go('gt_xNo', () => { kept().noBig = (kept().noBig || 0) + 1; save(); X.on = 'no'; panel(); show(true); }, 'text', 'gt-xno')));
  if (on === 'ready') return h('div', { cls: 'gt-exact gt-help' }, h('p', { cls: 'gt-why' }, t(carries() ? 'gt_xReady' : 'gt_xReady2')), go('gt_xSee', anewWith, 'soft', 'gt-xsee'));
  return h('div', { cls: 'gt-exact', role: 'status' }, h('div', { cls: 'gt-help' }, h('p', { cls: 'gt-why' }, h('b', null, t(on === 'load' ? 'gt_xLoad' : 'gt_xWork')), ' ', h('span', { id: 'gt-xleft' }, left())), go('gt_xStop', () => X.halt && X.halt.abort(), 'text', 'gt-xstop')), h('progress', { cls: 'gt-bar', id: 'gt-xbar', max: '1', value: String(X.v), 'aria-label': t(on === 'load' ? 'gt_xLoad' : 'gt_xWork') }));
}
/* what the scale leaves in doubt, out of what the walls say: whole doubt less their own */
function relOf(L) { const q = L.filter(s => s.err > 0 && s.cm > 0).map(s => Math.sqrt(Math.max(0, s.err ** 2 - s.own ** 2)) / s.cm).sort((a, b) => a - b); return q.length ? Math.max(0.004, q[q.length >> 1]) : undefined; }
/* the view at the present scale */
const sight = () => { D.view = D.view0 ? { ...(D.k === 1 ? D.view0 : grow(D.view0, D.k)), rel: D.trust.err } : null; M = null; };
const marks = () => M || (M = D.view ? plot(D.view, D.seen) : null, M && lost() ? M = { ...M, dims: [], edges: [], things: [], holes: [] } : M), lost = () => (D.noGeometry || D.doubt === 'lost') && !D.byHand && !D.known.length;
/* a phone that falls asleep keeps the room in the small store and the photo in the large one */
const remember = () => { if (!D) return; const { photo, round, view, view0, found, back, fwd, looking, coming, wants, sharp, ...q } = D; void sharp; void coming; void wants; void photo; void round; void view; void view0; void found; void back; void fwd; void looking; kept().got = q; save(); };
function wake() {
  const q = kept().got, r = q && q.room && clean(q.room); if (!r || !Array.isArray(q.sides) || q.sides.length !== r.poly.length || !q.seen || !q.trust) return false; const me = D = { ...q, room: { ...r, items: q.room.items.filter(i => r.items.some(o => o.id === i.id)) }, photo: null, round: null, view: null, view0: null, found: null, looking: false, back: [], fwd: [], waiting: q.mode === 'photo' }; M = null; sel = first = null; tool = 'look';
  if (D.mode === 'photo') D.mode = 'plan'; if (q.how === 'photo' || q.shot === 'cam') readView(q.id).then(p => { if (me !== D) return; if (p && p.v) { D.photo = p.pic; D.view0 = p.v; sight(); if (D.waiting) D.mode = 'photo'; } else if (D.waiting && q.view !== null) say(t('gt_gone'), null, 7000); D.waiting = false; if (S.screen === 'got') app.draw(); }).catch(e => { console.warn('photo', e); D.waiting = false; if (me === D && S.screen === 'got') say(t('gt_gone'), null, 7000); }); return true;
}
/* the photo of this result leaves the page and the phone; the room stays. → puts it back */
export function wipe() {
  const d = D, q = d && { photo: d.photo, view: d.view, view0: d.view0, sharp: d.sharp, mode: d.mode }; dropView(); if (!d) return () => { }; if (X.halt) X.halt.abort(); X = { on: '' }; real = { key: '', R: null }; Object.assign(d, { photo: null, view: null, view0: null, sharp: null, mode: d.mode === 'photo' ? 'plan' : d.mode }); M = null; remember();
  return () => { if (D !== d || !q.photo) return; Object.assign(d, q); M = null; remember(); if (q.view0) keepView(d.id, q.photo, q.view0).catch(e => console.warn('keep', e)); };
}
/* what is given to "see" and to the 3D view "as it is": the same draft, as it is now */
const draft = () => ({ how: D.how, poly: D.room.poly, h: D.room.h, openings: D.room.openings, items: D.room.items, sides: D.sides, cam: D.cam, photo: D.photo, view: D.view, type: D.room.items.length ? D.room.type : undefined });
function setItems(list) { const n = {}, r = { ...D.room, items: [] }, seen = []; for (const i of list) { n[i.kind] = (n[i.kind] || 0) + 1; const it = { ...i, id: 'g' + i.kind + n[i.kind], guess: true }; seen.push({ ...it }); pushIn(r, it); r.items.push(it); } const s = settle(r, Object.fromEntries(list.length ? r.items.map(i => [i.id, i.err && i.err.at || 25]) : [])); /* in the room itself nothing stands in anything else */ D.seen = { ...D.seen, items: seen.filter(i => !s.gone.includes(i.id)) }; D.room = { ...s.room, type: typeOf(s.room.items) }; M = null; }
/* the kind of room follows from what stands in it */
function typeOf(items) { const k = new Set(items.map(i => i.kind)), any = (...a) => a.some(q => k.has(q)); return any('hob', 'fridge', 'sink') ? 'kitchen' : any('wc', 'bath', 'shower') ? 'bath' : any('bed', 'single', 'crib') ? 'bedroom' : any('sofa', 'corner', 'tv', 'armchair') ? 'living' : any('dining', 'round') ? 'dining' : any('desk') ? 'office' : 'living'; }

/* ---------- own steps for the undo buttons ---------- */
const PART = ['room', 'seen', 'k', 'sides', 'herr', 'hown', 'trust', 'known', 'lines', 'cam', 'byHand'], snap = () => JSON.stringify(PART.map(k => D[k])), load = s => { const k = D.k; JSON.parse(s).forEach((v, i) => { D[PART[i]] = v; }); if (D.k !== k || !D.view) sight(); else D.view = { ...D.view, rel: D.trust.err }; M = null; };
function step(redo) { hush(); const from = redo ? D.fwd : D.back, into = redo ? D.back : D.fwd; let s; do s = from.pop(); while (s && s === snap()); if (s) { into.push(snap()); load(s); first = null; if (sel && !there(sel)) sel = null; panel(); show(); remember(); } app.undoButtons(); }
const start = () => { if (!base) base = snap(); }, end = () => { if (!base) return; if (base !== snap()) { D.back.push(base); if (D.back.length > 30) D.back.shift(); D.fwd = []; } base = null; remember(); app.undoButtons(); }, act = f => { start(); f(); end(); };
const there = s => s.t === 'item' ? D.room.items.some(i => i.id === s.id) : s.t === 'open' ? D.room.openings.some(i => i.id === s.id) : s.t === 'line' ? D.lines.some(i => i.id === s.id) : s.key === 'h' || !!D.room.poly[s.i];

/* ---------- one length is known: everything takes the true scale ----------
   Every known length says how much larger the room is than it was read; the more exact its own ends are, the more it counts (only a length whose ends are vaguer than all that
   was found before is weighed against it). A wall that was typed is then exactly that long. A wall whose end the photo does not show says nothing about the scale: there only the wall itself changes. */
const key = s => s.t === 'line' ? { t: 'line', id: s.id } : s.key === 'h' ? { t: 'h', id: 'h' } : { t: 'side', id: s.i }, knownOf = s => { const q = key(s); return D.known.find(k => k.t === q.t && k.id === q.id); };
const place = p => p[2] ? [p[0], p[1], p[2].map(v => v * D.k)] : p, gapOf = l => D.view && gap(D.view, place(l.a), place(l.b), D.seen);
const same = (a, b) => { const x = walls(D.room.poly)[a], y = walls(D.room.poly)[b]; return Math.abs(x.t[0] * y.t[1] - x.t[1] * y.t[0]) < 0.02 && Math.abs(x.len - y.len) < 1.5; };
const tells = q => q.t !== 'side' || D.first.sides[q.id].seen;
function refit() {
  const L = D.known.filter(tells); let K = 1, err = D.first.trust.err, by = D.first.trust.by; if (L.length) { let s = 0, w = 0; for (const q of L) { const e = 1 / Math.max(0.004, q.own) ** 2; s += e * Math.log(q.cm / q.raw); w += e; } const old = 1 / err ** 2; if (w > old) by = L.some(q => q.t !== 'eye') ? 'typed' : 'body'; K = Math.exp(s / (w + Math.max(0, old - w))); err = Math.max(0.004, 1 / Math.sqrt(w + old)); }
  const f = K / D.k, now = rescale({ ...draft(), photo: undefined, view: undefined, sides: D.first.sides.map((s, i) => ({ ...s, cm: s.cm * D.k, own: s.own * D.k, id: i })), herr: D.first.herr * D.k, hown: D.first.hown * D.k }, f, err, by), seen = rescale({ ...D.seen, sides: [] }, f, err, by);
  D.k = K; D.trust = { by, err }; D.room = { ...D.room, poly: now.poly, h: now.h, openings: now.openings, items: now.items }; D.seen = { poly: seen.poly, h: seen.h, openings: seen.openings, items: seen.items }; if (now.cam) D.cam = now.cam; D.herr = now.herr; D.hown = now.hown;
  // a wall that the person measured is exact, whatever the rest says
  const pin = new Set(); for (const q of D.known) { if (q.t === 'h') { D.room = { ...D.room, h: q.cm, openings: D.room.openings.map(o => ({ ...o, h: Math.min(o.h, q.cm - (o.sill || 0) - 2) })) }; D.herr = D.hown = 0; } if (q.t !== 'side') continue; if (box4()) { const [w, d] = dims(); D.room = q.id % 2 ? setSize(D.room, w, q.cm) : setSize(D.room, q.cm, d); } else { const p = stretch(D.room, q.id, q.cm); if (p) D.room = reshape(D.room, p); } D.sides.forEach((_, i) => { if (i === q.id || same(i, q.id)) pin.add(i); }); }
  const ws = walls(D.room.poly); D.sides = D.first.sides.map((s, i) => { const cm = ws[i].len, own = s.own * K; return pin.has(i) ? { ...s, cm, err: 0, own: 0 } : { ...s, cm, own, err: Math.hypot(own, cm * err) }; }); sight();
}
function known(s, cm) {
  const q = key(s), W = walls(D.seen.poly), l = q.t === 'line' ? D.lines.find(l => l.id === q.id) : null, g = l ? gapOf(l) : null, now = g ? g.cm : q.t === 'h' ? D.seen.h : q.t === 'side' ? W[q.id].len : 0, /* a screen the app found itself was read as a whole (js/tv-find.js), not as two dots */ raw = l && l.tv ? l.tv.raw : now / D.k, own = l && l.tv ? l.tv.own : g ? Math.hypot(g.own / Math.max(1, g.cm), 0.4 / Math.max(20, cm)) : q.t === 'h' ? D.first.hown / Math.max(1, raw) : D.first.sides[q.id].own / Math.max(1, raw);
  if (!(raw > 1)) return; D.known = [...D.known.filter(k => k.t !== q.t || k.id !== q.id), { ...q, raw, own: clamp(own, 0.004, 0.4), cm }]; refit();
}
const forget = s => { const q = key(s); if (!D.known.some(k => k.t === q.t && k.id === q.id)) return; D.known = D.known.filter(k => k.t !== q.t || k.id !== q.id); refit(); };
/* The height of the person says how high the lens was, and with it how large everything in the photo is: held before the face it is at nine tenths of the height, give or take a hand. Asked once, one tap, kept on this phone */
/* only if the photo itself looks as if it was taken near the eyes: a phone held low, on a table or up on a shelf would make the whole room wrong */ const canStand = (tall = 172) => { if (!(D.how === 'photo' ? D.floor : D.how === 'round') || D.trust.by !== 'guess' || !D.cam || lost()) return false; const r = 0.9 * tall / D.cam.eye[1]; return r > 0.68 && r < 1.48; };
function stand(tall) { D.known = [...D.known.filter(k => k.t !== 'eye'), { t: 'eye', id: 'eye', raw: D.cam.eye[1] / D.k, own: 0.055, cm: 0.9 * tall }]; refit(); }
/* ---------- a TV in the photo ----------
   A screen is found by itself (js/tv-find.js) and the person only says how many inches it is: a ruler that hung in the room already. The line down the middle of the screen
   is then one of the person's own lengths like any other: it can be dragged, typed over, taken away, and it is weighed with the doubt that is its own. */
let TVF = { id: '', q: null };
function screen() {
  /* a photo of its own, or the first of a round with the app's camera: both come with what the nets saw */ if (!D || D.how !== 'photo' && D.how !== 'round' || !D.photo || !D.view0 || !D.view0.lab || !D.view0.dep) return null; if (TVF.id === D.id) return TVF.q; TVF = { id: D.id, q: null };
  try { const v = D.view0, c = document.createElement('canvas'); c.width = Math.min(900, D.photo.width); c.height = Math.round(D.photo.height * c.width / D.photo.width); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(D.photo, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height); c.width = c.height = 1;
    const e = tvEdges(v.lab, v.W, v.H, { data: d.data, w: d.width, h: d.height }), r = e && e.sure >= 0.5 ? tvRaw(v, { poly: D.seen.poly.map(p => p.map(q => q / D.k)), h: D.seen.h / D.k }, e) : null; if (r) TVF.q = r; } catch (e) { console.warn('tv', e); }
  return TVF.q;
}
const tvAsk = () => D.mode === 'photo' && !D.noTv && D.first.trust.by === 'guess' && !D.lines.some(l => l.tv) && !D.known.some(k => k.t !== 'eye') && !!screen();
const tvSay = (d, was) => { const p = Math.round(Math.abs(D.k / was - 1) * 100); say(t(p < 1 ? 'gt_tvSame' : D.k > was ? 'gt_tvUp' : 'gt_tvDown', { n: d, p }), null, 7000); };
function tvPick(d) { const q = screen(); if (!q) return; const id = newId('l'), was = D.k; act(() => { D.lines = [...D.lines, { id, a: q.a, b: q.b, tv: { raw: q.raw, own: q.own } }]; known({ t: 'line', id }, Math.round(heightOf(d))); }); panel(); show(); tvSay(d, was); }
const tvCard = () => h('div', { cls: 'gt-tall gt-tv', role: 'group', 'aria-label': t('gt_tvSeenH') }, h('p', { cls: 'gt-why' }, h('b', null, t('gt_tvSeenH')), ' ', t('gt_tvSeenS')), h('div', { cls: 'gt-chips' }, SIZES.map(d => { const b = btn(d + '″', () => tvPick(d), 'soft'); b.dataset.tv = d; return b; })), h('div', { cls: 'links' }, btn(t('gt_tvNo'), () => { act(() => { D.noTv = true; }); remember(); panel(); show(); }, 'text')));
const TALL = [155, 160, 165, 170, 175, 180, 185, 190];
const tallCard = () => h('div', { cls: 'gt-tall', role: 'group', 'aria-label': t('gt_tallH') }, h('p', { cls: 'gt-why' }, h('b', null, t('gt_tallH')), ' ', t('gt_tallS')), h('div', { cls: 'gt-chips' }, TALL.map(v => { const b = btn(unit() === 'ft' ? short(v) : String(v), () => { kept().tall = v; save(); act(() => stand(v)); panel(); show(); say(t('gt_tallOk'), null, 3500); }, 'soft'); b.dataset.tall = v; return b; })));
/* two of the person's own lengths that cannot both be right */
function apart() { const L = D.known.filter(q => tells(q) && q.t !== 'eye'); if (L.length < 2) return 0; const f = L.map(q => Math.log(q.cm / q.raw)); return Math.max(...L.flatMap((a, i) => L.map((b, j) => Math.abs(f[i] - f[j]) - Math.hypot(a.own, b.own)))); }

/* ---------- things of the room: the same change in the room and in the photo ---------- */
const both = (what, id, f) => { for (const q of ['room', 'seen']) D[q] = { ...D[q], [what]: D[q][what].map(i => i.id === id ? f({ ...i }, q === 'room') : i) }; M = null; };
function patch(id, p) { // from the photo: a place in the seen room, brought into the room as it is (its walls may have been corrected since)
  const s = D.seen.items.find(i => i.id === id), r = D.room.items.find(i => i.id === id); if (!s || !r) return; const a = bounds(D.seen.poly), b = bounds(D.room.poly), at = { ...s, ...p }; pushIn({ ...D.room, poly: D.seen.poly, h: D.seen.h }, at); const dx = at.x - s.x, dy = at.y - s.y, fx = (b[2] - b[0]) / (a[2] - a[0]), fy = (b[3] - b[1]) / (a[3] - a[1]);
  D.seen = { ...D.seen, items: D.seen.items.map(i => i.id === id ? at : i) }; const n = { ...r, ...p, x: r.x + dx * fx, y: r.y + dy * fy }; pushIn(D.room, n); D.room = { ...D.room, items: D.room.items.map(i => i.id === id ? n : i) }; D.byHand = true; M = null;
}
function remove(s) { const what = s.t === 'open' ? 'openings' : 'items', g = D.room[what].find(i => i.id === s.id); if (!g) return; act(() => { for (const q of ['room', 'seen']) D[q] = { ...D[q], [what]: D[q][what].filter(i => i.id !== s.id) }; D.byHand = true; M = null; sel = null; }); panel(); show(); say(t('gt_out', { what: thing(g.kind) }), [t('undo'), () => step()], 6000); }

/* ---------- the furniture in a photo that was read without the nets ---------- */
let eyes = null; const see = () => eyes || (eyes = import('../see.js').catch(e => { eyes = null; throw e; }));
async function look() {
  const me = D; if (!me.photo || !me.cam || me.found || me.looked || me.looking || me.room.items.length) return;
  if ((!furnitureAllowed() && !await furnitureReady()) || me !== D || S.screen !== 'got') return;
  me.looking = true; if (!sel && tool === 'look') panel();
  try { const m = await see(), f = await m.find(me.photo); if (me !== D) return; me.found = f; const L = f.length ? await m.settle(f, draft()) : []; if (me !== D || me.byHand) return; setItems(L); remember(); } catch (e) { console.warn(e); if (me === D) me.found = me.found || []; } finally { me.looking = false; if (me === D && S.screen === 'got' && !base) { if (!sel && tool === 'look') panel(); show(); } }
}
/* the older way to point at furniture that is missing */
async function mend() {
  const source = D;
  let detect = !D.found && !D.looked;
  if (detect && !furnitureAllowed() && !await furnitureReady()) {
    if (D!==source || S.screen!=='got') return;
    if (confirm(t('furnitureDownload'))) allowFurniture();
    else detect=false;
  }
  if (D!==source || S.screen!=='got') return;
  see().then(m => {
    if (!m.openSee || S.screen !== 'got') return; const me = D, box = h('div', { cls: 'gt-see' }); let last = null, view = null;
    const keep = () => { if (view) { view.stop(); view = null; } if (!last || me !== D) return; act(() => { D.byHand = true; setItems(last); }); last = null; sel = null; panel(); show(); };
    sheet(t('gt_seeH'), box, { cls: 'tall gt-seeS', close: keep }); view = m.openSee(box, draft(), t, { dark: app.dark, calm: app.calm, look: detect, onChange: items => { last = items; }, onDone: items => { last = items; shut(); } }); if (!view) shut();
  }).catch(app.lost);
}

/* ---------- the photo ---------- */
const lineText = l => { const k = D.known.find(q => q.t === 'line' && q.id === l.id); if (k) return len(Math.round(k.cm)); const g = gapOf(l); return g ? len(Math.round(g.cm)) : '?'; };
/* a length whose end the photo does not show is a guess and gets a ~: a wall that goes on, a ceiling nobody sees (-1: the height) */
/* … and so does every length that may be a quarter off. Walls that face each other in a room of four corners are one length: what is known of one is known of both */
const mates = i => (box4() ? [D.sides[i], D.sides[(i + 2) % 4]] : [D.sides[i]]).filter(Boolean), errOf = i => i < 0 ? D.herr : Math.min(...mates(i).map(s => s.err)), vague = i => i < 0 ? D.hown > 0.07 * D.room.h || D.herr > 0.25 * D.room.h : errOf(i) > 0 && (mates(i).every(s => !s.seen) || errOf(i) > 0.25 * D.sides[i].cm), wave = i => vague(i) ? '~' : '';
/* a thing whose sizes may be a quarter off gets the ~ too, and one whose name is hardly more than a guess a question mark */
const rough = (g, k) => !!g.err && (k ? [k] : ['w', 'd', 'h']).some(q => g.err[q] > 0.25 * g[q]), maybe = g => (g.sure ?? 1) < 0.5, ask = g => maybe(g) ? t('gt_ask') : '';
const state = () => ({ v: D.view, G: D.seen, M: marks(), room: D.room, sel, mode: tool, first: first && first.slice(0, 2), lines: D.lines.map(l => ({ id: l.id, a: l.a.slice(0, 2), b: l.b.slice(0, 2), text: lineText(l) })), word: thing, num, long, unsure: vague, rough, ask, keepOut: () => { const o = $('#over').getBoundingClientRect(), b = host.getBoundingClientRect(); return o.width > 4 ? [[o.left - b.left - 4, o.top - b.top - 4, o.width + 8, o.height + 8]] : []; } });
function photoOn() {
  if (host || !D.view || !D.photo) return; host = h('div', { id: 'gt-photo' }); $('#over').before(host);
  R = new PhotoRoom(host, D.photo, state, {
    pick(ref) { choose(ref); },
    point(p) { if (!gap(D.view, place(own(p)), place(own(p)), D.seen)) { say(t('gt_noDepth'), null, 5000); return; } if (!first) { first = own(p); panel(); R.ask(); return; } const a = first; if (Math.hypot((a[0] - p[0]) * D.view.w, (a[1] - p[1]) * D.view.h) < 6) return; first = null; const id = newId('l'); act(() => { D.lines = [...D.lines, { id, a, b: own(p) }]; }); sel = { t: 'line', id }; panel(); R.ask(); buzz(); },
    move(id, e, p, phase) { if (phase === 'start') { start(); sel = { t: 'line', id }; } D.lines = D.lines.map(l => l.id === id ? { ...l, [e]: own(p), tv: undefined } : l); if (phase === 'end') { /* a typed length whose ends moved says something else about the room */ const k = D.known.find(q => q.t === 'line' && q.id === id); if (k) { known({ t: 'line', id }, k.cm); show(); } end(); panel(); } else if (phase === 'start') panel(); else numbers(); R.ask(); },
    box(id, p, phase) { if (phase === 'start') start(); if (p) patch(id, p); if (phase === 'end') { end(); numbers(); show(); } else numbers(); R.ask(); },
    zoom(yes) { const b = $('#gt-whole'); if (yes && !b) { const w = btn(t('r_whole'), () => R && R.whole(), 'ic', 'whole'); w.id = 'gt-whole'; $('#over').prepend(w); } else if (!yes && b) b.remove(); }
  }); R.cv.setAttribute('aria-label', t('gt_canvas'));
}
/* a place that came with its corner of the room is kept in the scale of the first reading */
const own = p => p[2] ? [p[0], p[1], p[2].map(v => v / D.k)] : p.slice(0, 2), buzz = () => { try { if (navigator.vibrate && !app.calm) navigator.vibrate(6); } catch { } };
function photoOff() { if (R) R.stop(); R = null; if (host) host.remove(); host = null; }

/* ---------- 3D ---------- */
let three = null, can = true, flight = null; const get3 = () => three || (three = Promise.all([import('../three/index.js'), import('../words-extra.js'), import('../three/base.js')]).then(async ([m, w, b]) => { addWords(w.default); if (m.words) addWords(m.words); can = await m.can(); return { ...m, ray: b.rayFrom }; }).catch(e => { three = null; throw e; }));
function space() {
  const me = D; get3().then(m => {
    if (me !== D || D.mode !== '3d' || big || S.screen !== 'got') return; if (!can) { app.lost(new Error('no 3D')); view('plan'); return; } const box = h('div', { id: 'three' }); $('#over').before(box); document.documentElement.classList.add('is3d');
    big = m.view(box, D.room, { calm: app.calm, dark: app.dark, words: t, onPick: id => choose(id ? { t: 'item', id } : null, true) }); if (sel && sel.t === 'item') big.choose(sel.id); if (!D.flown) fly(m, box);
  }).catch(e => { app.lost(e); if (D.mode === '3d') view('plan'); });
}
/* The 3D room is drawn, never the photo laid over it: that was bent wherever something stood that has no box of its own */
let real = { key: '', R: null }; const asIs = () => null;
/* the first time: the 3D room stands exactly where the photo saw it, the photo fades, then the eye steps back. So one sees that it is the same room. A tap ends it */
function fly(m, box) {
  D.flown = true; if (!D.photo || !D.cam || app.calm) return; const b = box.getBoundingClientRect(), [IW, IH] = D.cam.img, s = Math.min(b.width / IW, b.height / IH), f = D.cam.f || D.cam.fpx, r = m.ray(D.cam.M, 0, 0).d, g = big.stage, my = flight = {}; if (!(f > 0)) return;
  const pic = h('canvas', { cls: 'gt-still', 'aria-hidden': 'true' }), veil = h('div', { cls: 'gt-veil', on: { click: () => my.stop() } }, pic); pic.width = Math.round(IW * s * 1.5); pic.height = Math.round(IH * s * 1.5); pic.style.width = Math.round(IW * s) + 'px'; pic.style.height = Math.round(IH * s) + 'px'; pic.getContext('2d').drawImage(D.photo, 0, 0, pic.width, pic.height); box.append(veil);
  g.be({ x: D.cam.eye[0], y: D.cam.eye[2], h: D.cam.eye[1], yaw: Math.atan2(r[0], -r[2]), pitch: Math.asin(clamp(r[1], -1, 1)) }); g.me.fov = 2 * Math.atan(b.height / 2 / (f * s)) / (b.width > b.height ? 0.82 : 1); g.in = 1; g.touch();
  const T = [], at = (ms, q) => T.push(setTimeout(() => { if (flight === my) q(); }, ms)); my.stop = () => { if (flight !== my) return; flight = null; T.forEach(clearTimeout); veil.remove(); if (big) g.stand(false); }; at(450, () => pic.classList.add('off')); at(1700, my.stop);
}
function close() { if (flight && flight.stop) flight.stop(); flight = null; if (big) { try { big.stop(); } catch { } big = null; } document.documentElement.classList.remove('is3d'); const e = $('#three'); if (e) e.remove(); }
/* the switch between the three views; the chosen thing stays chosen */
function view(mode) { if (lost() && D.view && D.photo) mode = 'photo'; else if (mode === 'photo' && (!D.view || !D.photo)) mode = 'plan'; D.mode = mode; D.waiting = false; if (tool === 'lines' && mode !== 'photo') { tool = 'look'; first = null; if (sel && sel.t === 'line') sel = null; } stage(); panel(); show(); remember(); }
function stage() { if (D.mode === 'photo') { close(); photoOn(); } else photoOff(); if (D.mode === '3d') { if (!big) space(); } else close(); document.documentElement.classList.toggle('gt-pic', D.mode === 'photo'); tools(); }

/* ---------- choosing ---------- */
function choose(ref, quiet) { hush(); if (document.activeElement && el.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') document.activeElement.blur(); sel = ref; if (!ref || ref.t !== 'line') { if (tool === 'lines') { if (!ref) first = null; else tool = 'look'; } } else tool = 'lines'; panel(); show(quiet); }
function measuring(on) { tool = on ? 'lines' : 'look'; first = null; sel = null; if (on && D.mode !== 'photo') { D.mode = 'photo'; stage(); } tools(); panel(); show(); }

/* ---------- words and numbers ---------- */
const typed = i => D.known.some(k => k.t === 'side' && (k.id === i || same(k.id, i)));
function head() { if (lost()) { app.head({ word: t('gt_hLost'), sub: t('gt_subLost') }); return; } app.head({ word: t(D.illustrative ? 'illustrativeStatus' : 'estimated'), sub: D.illustrative ? t('gt_illustrative') + ' · ' + sums() : sums() }); }
const sums = () => { const [l, w] = dims(), any = D.sides.some((s, i) => vague(i)), A0 = area(D.room.poly), a = (any ? '~' : '') + (any ? areaText(Math.round(A0 / 1e4) * 1e4).replace(/[.,]0(?=\s)/, '') : areaText(A0)), H = wave(-1) + long(D.room.h); return box4() ? t('gt_sub', { l: wave(0) + metres(l), w: wave(1) + long(w), h: H, a }) : t('gt_subMany', { l: (any ? '~' : '') + metres(l), w: (any ? '~' : '') + long(w), h: H, a }); };
/* how the scale was found, and what it leaves in doubt: on the longest wall that is seen from end to end, or else on what is known best */
function trust() {
  if (lost()) return t('gt_tLost');
  const L = D.sides.map((s, i) => ({ ...s, i })).filter(s => s.err > 0), w = L.filter(s => s.seen && s.cm > 100 && s.err < s.cm * 0.25).sort((a, b) => b.cm - a.cm)[0] || [...L, ...(D.herr > 0 ? [{ cm: D.room.h, err: D.herr, up: true }] : [])].sort((a, b) => a.err / a.cm - b.err / b.cm)[0]; if (lost()) return t('gt_tLost'); if (!w || !L.length) return t('gt_tAll'); if (w.up) return t({ phone: 'gt_tPart', sheet: 'gt_tPartS', typed: 'gt_tPartT', body: 'gt_tPartB' }[D.trust.by] || 'gt_tRough'); const e = Math.max(1, Math.round(w.err)); return t({ phone: 'gt_tPhone', sheet: 'gt_tSheet', typed: 'gt_tTyped', body: 'gt_tBody', guess: D.exact ? 'gt_tExact' : 'gt_tGuess' }[D.trust.by] || 'gt_tGuess', { e, on: t(w.up ? 'gt_onH' : 'gt_onWall', { m: long(w.cm) }) }).replace(/±(\d{3,}) (?:εκ\.?|cm)/, (q, v) => '±' + long(+v)).replace(/\.?$/, '.').replace(/ (μ|εκ|m|cm)(?=[.\s])/g, '\u00a0$1');
}
/* to the photo page: the corners by hand in the scale of now, or another photo */
const corners = () => { app.byHand = { k: D.k, trust: D.trust }; app.go('snap'); }, anew = how => { app.fresh = how; app.go('snap'); };
/* the camera that measures opens right here in the tap; its photos go the way of every photo */
const measure = () => { const c = camera(), me = D; if (!c) { anew('new'); return; } try { c.open({ done: (p, more) => { if (me === D && S.screen === 'got') { app.shot = [p, more]; app.go('snap'); } }, cancel: o => { if (o && o.pick) anew('new'); } }); } catch (e) { console.warn('camera', e); anew('new'); } };
/* the one thing that helps most now: [why, what the button says, what it does], or null */
function next() {
  const fix = corners, again = () => anew('sheet'), half = D.how === 'photo' || D.how === 'round' ? D.sides.map((s, i) => i).filter(i => !D.sides[i].seen && !typed(i)) : [], own = D.known.filter(k => k.t !== 'eye').length, rough = D.trust.by === 'guess';
  if (D.how === 'photo' && D.photo && !D.byHand) { if (lost()) return ['gt_dLost', 'gt_bShow', fix]; if (D.doubt === 'net' || D.doubt === 'hand') return [D.doubt === 'net' ? 'gt_dNet' : 'gt_dHand', 'gt_bRetry', () => { app.again = true; app.go('snap'); }]; if ((D.doubt === 'dark' || D.doubt === 'blur') && !own) return [D.doubt === 'dark' ? 'gt_dDark' : 'gt_dBlur', 'gt_bAgain', () => anew('new')]; if (D.doubt === 'bad' && !own) return ['gt_dBad', 'gt_bFix', fix]; }
  if (D.doubt === 'close' && !own) return ['gt_dFloor', ...(ar ? ['gt_bCam', measure] : ['gt_bAgain', () => anew('new')])];
  if (D.doubt === 'odd' && !own) return ['gt_dOdd', 'gt_bType', type];
  if (rough) return ar ? ['gt_nCam', 'gt_bCam', measure] : D.how === 'photo' && touch() && D.shot === 'cam' ? ['gt_nSheet', 'gt_bSheet', again] : [half.length && half.length === D.sides.length ? 'gt_nEnd' : 'gt_nType', 'gt_bType', type];
  /* from where somebody stood not much of it could be seen */ if (D.how === 'round' && D.shot === 'cam' && half.length * 2 >= D.sides.length) return ['gt_dSpot', 'gt_bSpot', () => anew('new')];
  /* measured by the phone, yet half of the walls or more were not looked at to their end: the rest of the way round is worth more than any typed length */ if ((D.how === 'round' || D.trust.by === 'phone') && ar && half.length * 2 >= D.sides.length) return ['gt_dClose', 'gt_bRound', measure];
  if (half.length === D.sides.length && half.length) return ['gt_nEnd', 'gt_bType', type]; if (half.length) return ['gt_dWall', 'gt_bWall', () => { choose(sideRef(half[0])); focus('gt-x'); }]; return null;
}
const sideRef = i => ({ t: 'dim', key: box4() ? (i % 2 ? 'w' : 'l') : 's', i }), focus = id => requestAnimationFrame(() => { const e = $('#' + id); if (e) e.focus(); });
/* "type a length": what helps most is offered, a wall without an end or else one that is seen whole; any other can be tapped */
function type() {
  const open = D.sides.map((s, i) => i).filter(i => !D.sides[i].seen && !typed(i)), on = D.view ? marks().dims.filter(d => d.key !== 'h').sort((a, b) => b.long * b.free - a.long * a.free).map(d => d.i) : D.sides.map((s, i) => i), i = open.length === D.sides.length || !D.sides.some((s, i) => s.seen && !typed(i)) ? on.find(i => open.includes(i)) : on.find(i => D.sides[i].seen && !typed(i));
  if (i !== undefined) choose(sideRef(i)); else if (D.first.hown / D.first.sides[0].cm < 0.05) choose({ t: 'dim', key: 'h', i: -1 }); else if (D.view && D.photo) { measuring(true); return; } else choose(sideRef(0)); focus('gt-x');
}

/* ---------- below the picture ---------- */
const seg = () => { if (lost()) return null; return h('div', { cls: 'gt-seg', role: 'group', 'aria-label': t('gt_views') }, [['photo', 'gt_photo'], ['plan', 'gt_plan'], ['3d', 'gt_3d']].map(([m, w]) => { if (m === 'photo' && !(D.photo && D.view) && !D.waiting) return null; const b = h('button', { type: 'button', id: 'gt-v-' + m, 'aria-pressed': String(D.mode === m), on: { click: () => { if (D.mode !== m) view(m); } } }, t(w)); return b; })); };
const foot = (...k) => h('div', { cls: 'foot gt-foot' }, k);
/* the round button on the picture */
function tools() { const o = $('#over'); for (const b of o.querySelectorAll('#gt-ruler')) b.remove(); if (D.mode !== 'photo' || tool === 'lines' || lost()) return; const b = btn(t('gt_measure'), () => measuring(true), 'soft', 'ruler'); b.id = 'gt-ruler'; o.append(b); }
function panel() {
  if (!el || S.screen !== 'got') return; const had = document.activeElement && el.contains(document.activeElement) ? document.activeElement.id : ''; boxes = {}; el.replaceChildren(); el.dataset.card = sel ? sel.t : tool; tools();
  if (tool === 'lines') lineCard(); else if (sel && there(sel)) { add(el, seg()); (sel.t === 'dim' ? dimCard : pieceCard)(); } else { sel = null; plainCard(); } if (had && $('#' + had) && had !== 'gt-x') $('#' + had).focus({ preventScroll: true }); numbers();
}
/* on a low screen the photo and the main button come first: the offer of a second look waits in the menu */
const low = () => innerHeight < 700 && innerWidth < 560;
function plainCard() {
  const none = lost(), poor = D.doubt === 'dark' || D.doubt === 'blur', x = !none && !poor && !D.looking && !(X.on === 'ask' && low()) ? exactCard() : null, tvc = !none && !poor && !x && tvAsk() ? tvCard() : null, tall = !none && !poor && !x && !tvc && canStand() ? tallCard() : null, n = (D.looking || tall || tvc || x) && !poor ? null : next(), plans = !none && D.room.items.some(i => ROOMY.has(role(i)) && !i.lock) ? btn(t('gt_plans'), () => keepAsk('plans'), 'main') : null, keep = none ? btn(t('gt_bAgain'), () => anew('new'), 'main', 'camera') : btn(t('gt_keep'), () => keepAsk(), plans ? 'soft' : 'main'), send = btn(t('gt_send'), share, 'ic', 'send'), more = btn(t('gt_more'), others, 'ic', 'more'); if (plans) plans.id = 'gt-plans'; keep.id = 'gt-keep'; send.id = 'gt-send'; more.id = 'gt-more'; const go = n && btn(t(n[1]), n[2], 'soft'); if (go) go.id = 'gt-next';
  const c = D.room.items.length, tell = !none && !poor && D.photo && D.cam && D.how === 'photo' && !D.looking && !(low() && (tvc || tall)) ? h('div', { cls: 'gt-found' }, h('p', null, t(c > 1 ? 'gt_found' : c ? 'gt_found1' : 'gt_found0', { n: c })), btn(t('gt_foundB'), mend, 'soft')) : null; if (tell) tell.lastChild.id = 'gt-mend';
  add(el, seg(), tell, tvc, tall, x, h('div', { cls: 'gt-trust' }, h('p', { id: 'gt-trust' }), D.looking && !n ? h('p', { cls: 'gt-why', role: 'status' }, t(D.coming ? 'gt_look2' : 'gt_look')) : n ? h('div', { cls: 'gt-help' }, h('p', { cls: 'gt-why' }, t(n[0])), go) : null), plans, foot(D.photo && D.view && !none ? send : null, more, keep));
  /* the same for a screen reader: everything that was measured, as a list to choose from */ if (D.mode === 'photo' && !none) { const it = (text, ref) => h('li', null, h('button', { type: 'button', on: { click: () => choose(ref) } }, text)), W = walls(D.room.poly); add(el, h('ul', { cls: 'vh', 'aria-label': t('gt_list') }, box4() ? [it(t('length') + ' ' + wave(0) + long(W[0].len), sideRef(0)), it(t('width') + ' ' + wave(1) + long(W[1].len), sideRef(1))] : W.map(w => it(t('gt_wall') + ' ' + (w.i + 1) + ' ' + wave(w.i) + long(w.len), sideRef(w.i))), it(t('height') + ' ' + wave(-1) + long(D.room.h), { t: 'dim', key: 'h', i: -1 }), D.room.items.map(i => it(`${thing(i.kind)}${ask(i)} ${rough(i) ? '~' : ''}${num(i.w)} × ${num(i.d)} × ${num(i.h)} ${t('cm')}`, { t: 'item', id: i.id })), D.room.openings.map(o => it(`${thing(o.kind)} ${num(o.w)} × ${num(o.h)} ${t('cm')}`, { t: 'open', id: o.id })), D.lines.map((l, i) => it(t('gt_line', { n: i + 1 }) + ' ' + lineText(l), { t: 'line', id: l.id })))); }
}
const shutB = () => btn(t('close'), () => choose(null), 'ic', 'close'), pm = e => t('gt_pm', { e: Math.max(1, Math.round(e)) });
/* a length of the room: what it is, how sure, and the box for the tape measure */
function dimCard() {
  const s = sel, i = s.i, H = s.key === 'h', w = H ? null : walls(D.room.poly)[i], name = H ? t('height') : s.key === 's' ? t('gt_wall') : t(i % 2 ? 'width' : 'length'), q = tapeBox({ id: 'gt-x', label: t('gt_exact'), value: H ? D.room.h : w.len, metres: true, steps: true, min: H ? 150 : 15, max: H ? 700 : 2000, start, end: () => { const was = base; end(); if (was && was !== snap()) after(s); }, on: v => { const b = base; load(b); known(s, v); show(); }, wrong: low => say(t(low ? 'minRoom' : 'maxRoom')) }); boxes.x = q;
  add(el, h('div', { cls: 'gt-top' }, h('p', { cls: 'gt-name' }, name + ' ', h('b', { id: 'gt-now' }), ' ', h('small', { id: 'gt-pm' })), shutB()), q.el, h('p', { cls: 'hint', id: 'gt-hint' }));
}
function after(s) { const a = apart(); say(!tells(key(s)) ? t('gt_wallSet') : a > 0.03 ? t('gt_apart') : t('gt_fixed'), null, a > 0.03 ? 8000 : 3500); if (R) R.ask(); numbers(); }
/* a thing, a door or a window: its name, its sizes, out with it */
function pieceCard() {
  const s = sel, hole = s.t === 'open', what = hole ? 'openings' : 'items', g = D.room[what].find(i => i.id === s.id), nm = h('button', { type: 'button', cls: 'nm', id: 'gt-name', 'aria-label': t('gt_rename', { what: thing(g.kind) }), on: { click: () => rename(s) } }, thing(g.kind) + (hole ? '' : ask(g))), bin = btn(t('takeOut'), () => remove(s), 'ic', 'bin'); bin.id = 'gt-bin';
  const box = (k, label) => { const q = tapeBox({ id: 'gt-' + k, label: t(label), value: g[k], min: 3, max: k === 'h' ? 400 : 900, start, end: () => { end(); show(); }, on: v => { if (hole) both('openings', s.id, (o, real) => { const L = walls(D[real ? 'room' : 'seen'].poly)[o.wall].len; if (k === 'w') { const m = o.at + o.w / 2; o.w = Math.min(v, L); o.at = clamp(m - o.w / 2, 0, L - o.w); } else o.h = v; o.mine = { ...(o.mine || {}), [k]: 1 }; return o; }); else { const now = D.room.items.find(i => i.id === s.id); patch(s.id, { [k]: v, ...(now && now.err ? { err: { ...now.err, [k]: 0 } } : {}) }); } show(); } }); boxes[k] = q; q.el.append(h('small', { id: 'gt-' + k + '-e' })); return q.el; };
  add(el, h('div', { cls: 'who gt-who' }, nm, bin, shutB()), h('div', { cls: 'gt-in' }, box('w', 'width'), hole || g.kind === 'curtain' ? null : box('d', 'depth'), !hole && lies(g) ? null : box('h', 'height')), h('p', { cls: 'hint' }, t(!hole && maybe(g) ? 'gt_maybe' : D.mode === 'photo' && !hole ? 'gt_boxS' : 'gt_boxP')));
}
/* another name for the same thing: its own part of the house first */
function rename(s) {
  const hole = s.t === 'open', what = hole ? 'openings' : 'items', g = D.room[what].find(i => i.id === s.id), put = kind => { shut(); if (kind === g.kind) return; act(() => { both(what, s.id, i => { i.kind = kind; if (!hole) i.sure = 1; /* the person said what it is */ if (hole && kind !== 'window' && i.sill) { i.h += i.sill; i.sill = 0; } if (hole) i.swing = kind === 'window' || kind === 'opening' ? 'out' : 'in'; return i; }); D.byHand = true; D.room = { ...D.room, type: typeOf(D.room.items) }; }); panel(); show(); }, b = k => { const q = btn(thing(k), () => put(k), 'text' + (k === g.kind ? ' on' : '')); q.setAttribute('aria-pressed', String(k === g.kind)); return q; };
  if (hole) { sheet(t('gt_what'), h('div', { cls: 'menu' }, Object.keys(OPEN).map(b))); return; } const mine = (KINDS[g.kind] || {}).g, G = [mine, ...GROUPS.filter(q => q !== mine)].filter(q => q && has('g_' + q)); sheet(t('gt_what'), G.map(q => [h('h3', null, t('g_' + q)), h('div', { cls: 'menu two' }, Object.keys(KINDS).filter(k => KINDS[k].g === q && k !== 'box' && k !== 'other').map(b))]), { cls: 'tall' });
}
/* measure something: two touches, then the number, and the box for its true value */
function lineCard() {
  const l = sel && sel.t === 'line' && D.lines.find(q => q.id === sel.id), done = btn(t('done'), () => measuring(false), l || D.lines.length && !first ? 'main' : 'soft'); done.id = 'gt-done'; if (!l) { add(el, h('div', { cls: 'gt-ask' }, h('p', { cls: 'gt-big', role: 'status' }, t(first ? 'gt_m2' : 'gt_m1')), h('p', { cls: 'hint' }, t('gt_mS'))), foot(first ? btn(t('gt_stop'), () => { first = null; panel(); R.ask(); }, 'soft') : null, done)); return; }
  const g = gapOf(l), k = knownOf(sel), id = l.id, q = tapeBox({ id: 'gt-x', label: t('gt_exact'), value: k ? k.cm : g ? g.cm : 100, steps: true, min: 5, max: 2000, start, end: () => { const was = base; end(); if (was && was !== snap()) after({ t: 'line', id }); }, on: v => { const b = base; load(b); known({ t: 'line', id }, v); show(); } }); boxes.x = q; const bin = btn(t('gt_del'), () => { act(() => { D.lines = D.lines.filter(z => z.id !== id); forget({ t: 'line', id }); }); sel = null; panel(); show(); }, 'ic', 'bin'); bin.id = 'gt-bin';
  /* a TV screen is the one thing in the house whose size everybody knows. The number on the box is its diagonal, what the person taps is its width,
     so the width is worked out from the diagonal before it puts the room right; for a line that runs from the top of the screen to its bottom, the height. */
  const up = Math.abs((l.b[1] - l.a[1]) * D.view.h) > Math.abs((l.b[0] - l.a[0]) * D.view.w), tv = d => { const was = D.k; act(() => known({ t: 'line', id }, Math.round((up ? heightOf : widthOf)(d)))); tvSay(d, was); panel(); show(); };
  const tvRow = h('div', { cls: 'gt-tall', role: 'group', 'aria-label': t('gt_tvH') }, h('p', { cls: 'gt-why' }, h('b', null, t('gt_tvH')), ' ', t('gt_tvS')), h('div', { cls: 'gt-chips' }, SIZES.map(d => btn(d + '″', () => tv(d), 'soft'))));
  add(el, h('div', { cls: 'gt-top' }, h('p', { cls: 'gt-name' }, h('b', { id: 'gt-now' }), ' ', h('small', { id: 'gt-pm' })), bin), q.el, tvRow, h('p', { cls: 'hint' }, t(k ? 'gt_mPull' : 'gt_exactS')), foot(btn(t('gt_another'), () => { sel = null; first = null; panel(); R.ask(); }, 'soft', 'plus'), done));
}
/* the numbers of the card that is open, while something is pulled or typed */
function numbers() {
  const set = (id, s) => { const e = $('#' + id); if (e && e.textContent !== s) e.textContent = s; }; set('gt-trust', trust()); if (!sel) return; if (sel.t === 'dim') { const H = sel.key === 'h', cm = H ? D.room.h : walls(D.room.poly)[sel.i].len, err = H ? D.herr : errOf(sel.i); set('gt-now', long(cm)); set('gt-pm', err > 0 ? pm(err) : t('gt_yours')); set('gt-hint', t(vague(H ? -1 : sel.i) ? !H && mates(sel.i).every(s => !s.seen) ? 'gt_unseen' : 'gt_rough' : !H && !D.sides[sel.i].seen && err === 0 ? 'gt_wallSet' : 'gt_exactS')); if (boxes.x) boxes.x.set(cm); }
  else if (sel.t === 'line') { const l = D.lines.find(q => q.id === sel.id), g = l && gapOf(l), k = l && knownOf(sel); if (l) { set('gt-now', lineText(l)); set('gt-pm', k ? t('gt_yours') : g ? pm(g.err) : ''); if (boxes.x && g) boxes.x.set(k ? k.cm : g.cm); } }
  else { const g = D.room[sel.t === 'open' ? 'openings' : 'items'].find(i => i.id === sel.id); if (g) for (const k of ['w', 'd', 'h']) if (boxes[k]) { boxes[k].set(g[k]); const e = g.err && g.err[k]; set('gt-' + k + '-e', e > 0 ? pm(Math.hypot(e, g[k] * D.trust.err)) : e === 0 ? t('gt_yours') : ''); } }
}
/* everything that shows the room */
function show(quiet) { head(); numbers(); name(); if (R) { marks(); R.ask(); } app.plan.set({ ...facts2(), room: D.room }); if (big && !quiet) { big.update(D.room); big.choose(sel && sel.t === 'item' ? sel.id : null); } }
/* the plan's name for a screen reader is this room, not the one that is in the person's rooms now */
const name = () => { if (!D || S.screen !== 'got') return; if (lost()) { $('#plan').setAttribute('aria-label', t('r_planUnknown')); return; } const [l, w] = dims(), n = D.room.items.length; $('#plan').setAttribute('aria-label', (D.illustrative ? t('illustrativeStatus') + '. ' : '') + t('r_plan', { w: metres(l), d: metres(w), n: n === 1 ? t('one_thing') : t('n_things', { n }) })); };
const facts2 = () => ({ room: D ? D.room : S.room, mode: 'room', ready: true, sel: sel && sel.t === 'item' ? sel.id : null, openId: sel && sel.t === 'open' ? sel.id : null, glow: null, places: [], hot: new Set(), pass: null, quiet: true, vague: D ? vague : null, dim: !(D && lost()), lost: !!(D && lost()) });

/* ---------- what is needed less often ---------- */
function others() {
  const row = (label, ic, f) => btn(label, () => { shut(true); f(); }, 'text', ic), can = D.photo && D.how === 'photo', none = lost(); sheet(t('gt_more'), [h('p', { cls: 'hint' }, t(none ? 'unknownWall' : D.illustrative ? 'gt_illustrative' : 'previewSize')), h('div', { cls: 'menu' }, none ? row(t('gt_keepDraft'), 'check', () => keepAsk()) : null, row(t('manualSize'), 'ruler', () => app.go('size')), kept().tall && D.known.some(k => k.t === 'eye') ? row(t('gt_tallCh', { n: unit() === 'ft' ? short(kept().tall) : kept().tall + ' ' + t('cm') }), 'ruler', () => { kept().tall = 0; save(); act(() => { D.known = D.known.filter(k => k.t !== 'eye'); refit(); }); panel(); show(); }) : null, can ? row(t('gt_byHand'), 'move', corners) : null, X.me === D && X.b && X.b.able() && (X.on === 'no' || X.on === 'ask' && low()) ? row(t('gt_xMenu') + (X.has ? '' : ' (' + X.b.MB + ' MB)'), 'ruler', exact) : null, can && D.cam && !none && (D.looking || low()) ? row(t('gt_miss'), 'plus', mend) : null, !none ? row(t('lineDraw'), 'plan', () => import('../lines.js').then(m => m.lines(app, { ...D.room })).catch(app.lost)) : null, row(t('gt_other'), 'camera', () => anew('new')), can ? row(t('gt_drop'), 'bin', () => { photoOff(); wipe(); if (D.made) import('../real-room.js').then(m => m.drop(D.made.id)).catch(() => { }); import('./snap.js').then(m => m.wipe()).catch(() => { }); sel = first = null; tool = 'look'; view('plan'); say(t('gt_dropped')); }) : null)]);
}
async function share() {
  try {
    const m = await import('../photo-sheet.js'), n = await import('./menu.js'), [l, w] = dims(), make = () => m.sheet({ pic: D.photo, M: marks(), room: D.room, lines: state().lines, word: thing, num, long, short: cm => metres(cm), unsure: vague, rough, ask, title: t('gt_h'), sums: sums(), trust: trust() + (vague(-1) || D.sides.some((s, i) => vague(i)) || D.room.items.some(i => rough(i)) ? ' ' + t('gt_wave') : ''), legend: t(unit() === 'ft' ? 'gt_legendFt' : 'gt_legend'), brand: plain() ? '' : t('brand') }), go = async () => { const blob = await make(); n.send(blob, `pithami-${metres(l)}x${metres(w)}.jpg`.replace(/,/g, '.').replace(/[′″\s]/g, ''), 'sendPic', () => go().catch(app.lost)); }; await go();
  } catch (e) { app.lost(e); }
}

/* A size that only the picture gave is a guess, however good it looks. Before such a room goes into the person's rooms, where furniture is checked against it to the centimetre,
   one tape measure is asked for: one true length puts the whole room right. Whoever only wants a rough idea can say so and go on. Asked every time, never decided silently. */
const unchecked = () => !lost() && D.trust.by === 'guess' && !D.known.some(k => k.t !== 'eye' && tells(k)) && !D.sides.every(s => s.err === 0);
/* The tape and the photo do not agree, or two tapes do not agree with each other: said in plain words with both numbers, and nothing is kept before the person has answered */
const nameOf = q => q.t === 'h' ? t('height') : q.t === 'line' ? t('gt_line', { n: D.lines.findIndex(l => l.id === q.id) + 1 }) : box4() ? t(q.id % 2 ? 'width' : 'length') : t('gt_wall') + ' ' + (q.id + 1), refOf = q => q.t === 'h' ? { t: 'dim', key: 'h', i: -1 } : q.t === 'line' ? { t: 'line', id: q.id } : sideRef(q.id);
function tapeAsk(bad, next) {
  const row = b => h('li', null, b.kind === 'apart' ? t('gt_chkApart', { a: nameOf(b.a), x: long(b.a.cm), b: nameOf(b.b), y: long(b.b.cm), p: b.pct }) : t('gt_chkFar', { a: nameOf(b.a), x: long(b.a.cm), y: long(b.was), p: b.pct }));
  const fix = btn(t('gt_chkFix'), () => { shut(true); choose(refOf(bad[0].a)); focus('gt-x'); }, 'main', 'ruler'), on = btn(t('gt_chkKeep'), () => { shut(true); take(next); }, 'text'); fix.id = 'gt-chk-fix'; on.id = 'gt-chk-keep';
  sheet(t('gt_chkH'), [h('p', null, t('gt_chkP')), h('ul', { cls: 'gt-chk' }, bad.slice(0, 3).map(row)), h('div', { cls: 'menu' }, fix, on)]);
}
function keepAsk(next) {
  if (D.coming) { take(next); return; }
  if (lost()) {
    const can = D.photo && D.how === 'photo';
    const fix = btn(t(can ? 'gt_bShow' : 'manualSize'), () => { shut(true); if (can) corners(); else app.go('size'); }, 'main', can ? 'move' : 'ruler');
    const manual = can ? btn(t('manualSize'), () => { shut(true); app.go('size'); }, 'soft', 'ruler') : null;
    const on = btn(t('gt_draftKeep'), () => { shut(true); take(next); }, 'text');
    fix.id = 'gt-draft-fix'; on.id = 'gt-draft-keep';
    sheet(t('gt_draftH'), [h('p', null, t('gt_draftP')), h('div', { cls: 'menu' }, fix, manual, on)]);
    return;
  }
  if (!unchecked()) { const bad = check(D.known.filter(tells), D.first.trust.err); if (bad.length) tapeAsk(bad, next); else take(next); return; }
  const w = D.sides.map((s, i) => ({ ...s, i })).filter(s => s.err > 0).sort((a, b) => b.cm - a.cm)[0], off = w ? t('gt_gateOff', { e: unit() === 'ft' ? short(Math.max(1, Math.round(w.err))) : Math.max(1, Math.round(w.err)) + '\u00a0' + t('cm'), m: long(w.cm) }) : '';
  const go = btn(t('gt_bType'), () => { shut(true); type(); }, 'main', 'ruler'), on = btn(t('gt_gateKeep'), () => { shut(true); take(next); }, 'text'); go.id = 'gt-gate-type'; on.id = 'gt-gate-keep';
  sheet(t('gt_gateH'), [h('p', null, t('gt_gateP')), off ? h('p', { cls: 'hint' }, off) : null, h('div', { cls: 'menu' }, go, on)]);
}

/* into the person's rooms. The same draft kept twice changes the same room, as long as nothing was done with it */
const ROOMY = new Set(['bed', 'sofa', 'table', 'desk', 'wall', 'tv']); // with one of these in the room there is something to arrange
function remind(r, ids) {
  const now = Date.now(), ws = walls(r.poly);
  if (lost()) {
    r.sure = { walls: ws.map(w => rec(w.len, 'guess', { e: Math.max(w.len * 0.5, 50), t: now, gone: true })), h: rec(r.h, 'guess', { e: Math.max(r.h * 0.3, 50), t: now, gone: true }) };
    return;
  }
  const src = { phone: 'track', sheet: 'cal', typed: 'cal' }[D.trust.by] || 'photo', rel = D.trust.err, mk = (v, e, gone) => e === 0 ? rec(v, 'typed', { t: now }) : rec(v, src, { e: Math.max(1, e), t: now, gone });
  if (ws.length === D.sides.length) r.sure = { walls: ws.map((w, i) => mk(w.len, D.sides[i].err, D.sides[i].seen === false)), h: mk(r.h, D.herr, vague(-1)) };
  for (const o of D.room.openings) { const q = r.openings.find(p => p.id === ids[o.id]); if (q) q.sure = Object.fromEntries(['w', 'h'].map(k => [k, mk(q[k], o.mine && o.mine[k] ? 0 : Math.hypot(4, q[k] * Math.max(0.05, rel)))])); }
  for (const i of D.room.items) { const q = r.items.find(p => p.id === ids[i.id]); if (q) q.sure = Object.fromEntries(['w', 'd', 'h'].map(k => { const e = i.err && i.err[k]; return [k, mk(q[k], e === 0 ? 0 : Math.hypot(e || q[k] * 0.12, q[k] * rel))]; })); }
}
const asMade = r => JSON.stringify([r.items, r.openings, r.name, r.type, r.style, r.floor, r.look, r.h, r.poly, !!(r.guess && r.guess.verified)]);
function take(next) {
  if (D.coming) { D.wants = { next }; say(t('gt_look2'), null, 6000); return; }
  const isDraft = lost(), ids = {}, as = isDraft ? null : asIs(); // new names of the things, for the picture of the room "as it is"
  const items = isDraft ? [] : D.room.items.map(({ seen, err, box, sure, col, ...i }) => { void seen; void err; void box; void sure; const id = newId('i'); ids[i.id] = id; const c = i.c || (typeof col === 'string' && /^#[0-9a-f]{6}$/i.test(col) ? col.toUpperCase() : ''); return { ...i, id, guess: true, ...(c ? { c } : {}) }; }), made = D.made && S.rooms.find(r => r.id === D.made.id && asMade(r) === D.made.was), door = !isDraft && D.room.openings.some(o => o.kind === 'door' || o.kind === 'opening' || o.kind === 'balcony'), whole = !isDraft && D.sides.every(s => s.err === 0); if (made) S.room = made; else if (touched(S.room)) newRoom(); S.back = []; S.fwd = []; S.sel = null; mark();
  const r = clean({ ...D.room, id: S.room.id, poly: D.room.poly.map(p => p.map(v => Math.round(v))), h: Math.round(D.room.h), items, openings: isDraft ? [] : D.room.openings.map(o => { const id = newId('o'); ids[o.id] = id; return { ...o, id }; }), guess: { size: isDraft || !whole, photo: true, height: isDraft || D.herr > 0, door: !door, window: isDraft || !D.room.openings.some(o => o.kind === 'window' || o.kind === 'balcony'), ...(isDraft ? { draft: true } : {}), ...(D.illustrative ? { illustrative: true } : {}) } }); if (!r) return; /* once more, now that every length is a whole number */ { const q = settle(r, Object.fromEntries(r.items.map(i => [i.id, 15]))).room; r.items = q.items.filter(i => !blocked(q, i).some(b => b.with === 'wall' && b.cm > 3)); r.openings = q.openings; } remind(r, ids); put(r); S.back = [];
  const m = meta(); m.real = true; m.pic = !!as; /* for the arrangements: walls that no picture showed to their end, things whose place is not sure */ m.seen = { n: D.sides.length, walls: D.sides.map((s, i) => s.seen === false && s.err > 0 ? i : -1).filter(i => i >= 0), doubt: Object.fromEntries(D.room.items.map(i => [ids[i.id], Math.round(i.err && i.err.at || (i.sure < 0.5 ? 40 : 0))]).filter(q => q[0] && q[1])) }; m.was = Object.fromEntries(S.room.items.map(i => [i.id, [i.x, i.y, i.r, i.w, i.d].map(v => Math.round(v * 10) / 10)])); m.how = D.how; if (D.proof) m.proof = D.proof; else delete m.proof; D.made = { id: r.id, was: asMade(S.room) }; remember(); if (as) Promise.all([as, import('../real-room.js')]).then(([q, m]) => q && m.save(r.id, m.renamed(q, ids))).catch(() => { }); facts.fit = facts.check = facts.gap = null; app.walkNow = true; if (next === 'plans') { app.go('answer'); app.go('plans'); if (!S.kept || S.full) { app.told = true; say(t(S.kept ? 'full' : 'notKept'), [t('sendRoom'), () => app.share('link')], 12000); } return; } const to = door || items.length ? 'answer' : 'door'; app.go(to === 'answer' && !items.length ? 'pick' : to); if (S.kept && !S.full) say(t(to === 'door' ? 'gt_askDoor' : items.length ? 'gt_kept' : 'gt_empty'), null, 5200); else { app.told = true; say(t(S.kept ? 'full' : 'notKept'), [t('sendRoom'), () => app.share('link')], 12000); }
}

export const got = {
  mode: 'room', up: 'home',
  draw(A, e) {
    app = A; el = e; css('trcss', 'trace.css'); if (!D && !wake()) { A.go('home', 'same'); return; } if (R) photoOff(); stage(); panel(); show(); look(); offer(); Promise.resolve().then(name); // app.js names the plan after this
    if (navigator.xr && navigator.xr.isSessionSupported && !ar) navigator.xr.isSessionSupported('immersive-ar').then(async y => { if (y && !ar && await loadCam()) { ar = true; if (S.screen === 'got' && !sel && tool === 'look') panel(); } }).catch(() => { });
  },
  facts: facts2, past: () => D || { back: [], fwd: [] }, step,
  leave(A) { if (X.halt) X.halt.abort(); X = { on: '' }; base = null; close(); photoOff(); document.documentElement.classList.remove('gt-pic'); el = null; first = null; A.plan.set({ ready: false, room: S.room, openId: null, vague: null, dim: true, lost: false }); },
  /* the back button of the phone first ends what is open on this page: measuring, then a card. → true when it did */
  pop() { if (tool === 'lines') { measuring(false); return true; } if (sel) { choose(null); return true; } return false; },
  on: {
    /* the plan: a thing can be moved there too; it moves in the photo as well */
    grab(A, id) { start(); if (id) { sel = { t: 'item', id }; panel(); } }, drop() { end(); show(); }, pick(A, id) { choose(id ? { t: 'item', id } : null); }, open(A, id) { choose({ t: 'open', id }); }, wall(A, i) { choose(sideRef(i)); focus('gt-x'); },
    slide(A, r) { for (const i of r.items) { const o = D.room.items.find(q => q.id === i.id); if (o && (o.x !== i.x || o.y !== i.y || o.r !== i.r)) D.seen = { ...D.seen, items: D.seen.items.map(q => q.id === i.id ? { ...q, x: q.x + i.x - o.x, y: q.y + i.y - o.y, r: i.r } : q) }; } for (const i of r.openings) { const o = D.room.openings.find(q => q.id === i.id); if (o && (o.at !== i.at || o.wall !== i.wall)) D.seen = { ...D.seen, openings: D.seen.openings.map(q => q.id === i.id ? { ...q, wall: i.wall, at: i.at } : q) }; } D.room = r; D.byHand = true; M = null; show(); },
    pull() { }, place() { }, gap() { }, spot() { }, live() { }, locked(A, id) { choose({ t: 'item', id }); }
  }
};
export const peek = () => ({ D, R, M, sel, tool, first, big, X }); // for the tests
export default got;
