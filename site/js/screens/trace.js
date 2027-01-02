/* From a picture of a floor plan to rooms: picture, sheet, one known length, rooms, names. One question at a time.
   Everything is kept on the phone after every touch (T.keepDraft, T.keepPic), so a phone that falls asleep in the middle loses nothing.
   D is that draft. P = the picture, F = the straight picture with its lines, B = the large drawing under the finger. */
import { S, save, openRoom, touched, revive } from '../store.js';
import { t, thing, addWords, metres, one } from '../words.js';
import { bounds, area, inside, clamp, dist, walls } from '../geom.js';
import { clean } from '../share-code.js';
import { TYPES } from '../catalog.js';
import { $, h, add, btn, tapeBox, say, hush } from '../dom.js';
import { palette, opening, outer, floor, NUM } from '../draw.js';
import { facts } from './answer.js';
import * as T from '../trace.js';
import { words } from '../words-trace.js';

addWords(words);
let A = null, el = null, D = null, P = null, F = null, B = null, box = null, file = null, demo = null, busy = '', job = 0, first = true, timer = 0, lit = 0, base = null, last = null, away = 0, plan = null;
const step = () => D ? D.step : 'picture', n = () => (history.state && history.state.n) || 0, NONE = { back: [], fwd: [] };
const fresh = p => ({ v: 1, id: Date.now().toString(36), step: 'picture', open: true, hist: {}, example: false, w: p.w, h: p.h, f35: p.f35 || 0, quad: p.sheet.quad, sure: p.sheet.sure, whole: false, flat: null, key: '', first: null, second: null, both: false, mode: '', rooms: null, cur: 0, sel: -1, pen: null, next: 1, u: {} });

/* ---------- keeping ---------- */
function keep(now) { if (!D) return; clearTimeout(timer); if (now) { timer = 0; T.keepDraft(D); } else timer = setTimeout(() => keep(true), 250); }
const sleep = () => { if (timer) keep(true); }; addEventListener('pagehide', sleep); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sleep(); });

/* ---------- undo, for each step its own ---------- */
const past = () => D && D.u[D.step] || NONE;
const snap = () => JSON.stringify(D.step === 'sheet' ? { quad: D.quad } : D.step === 'scale' ? { first: D.first, second: D.second, both: D.both, mode: D.mode } : D.step === 'names' ? { names: D.rooms.map(r => [r.k, r.type, r.name, r.by]), cur: D.cur } : { rooms: D.rooms, cur: D.cur, pen: D.pen, mode: D.mode === 'open' ? '' : D.mode });
function mark() { const u = D.u[D.step] || (D.u[D.step] = { back: [], fwd: [] }), s = snap(); if (u.back[u.back.length - 1] !== s) u.back.push(s); if (u.back.length > 24) u.back.shift(); u.fwd = []; A.undoButtons(); }
function unmark() { const u = past(); if (u.back.length && u.back[u.back.length - 1] === snap()) { u.back.pop(); A.undoButtons(); } }
function undo(redo) { hush(); const u = past(), from = redo ? u.fwd : u.back, into = redo ? u.back : u.fwd; if (busy || !D) return; let s; do s = from.pop(); while (s && s === snap()); if (!s) { A.undoButtons(); return; } into.push(snap()); const o = JSON.parse(s); if (o.names) { for (const [k, type, name, by] of o.names) { const r = D.rooms.find(q => q.k === k); if (r) Object.assign(r, { type, name, by }); } D.cur = o.cur; } else Object.assign(D, o); keep(); show(); }

/* ---------- the frame: drawing on top, one question below ---------- */
function stage() {
  if (!$('#trcss')) document.head.append(h('link', { rel: 'stylesheet', href: 'trace.css', id: 'trcss' })); clearTimeout(away); if (box && box.isConnected) return;
  const cv = h('canvas', { tabindex: '0', role: 'application', 'aria-label': t('tr_pic') }); file = h('input', { type: 'file', accept: 'image/*', cls: 'vh', id: 'tr-file', tabindex: '-1', 'aria-hidden': 'true', on: { change: () => { const f = file.files && file.files[0]; file.value = ''; if (f) open(f); } } }); box = h('div', { id: 'tr' }, cv, file); $('#over').before(box);
  B = new T.Board(cv, { hit, drag, drop, tap, paint: (c, V, big) => { const f = busy || !B ? null : PAINT[step()]; /* the board draws once while it is being made */ if (f) f(c, V, big); }, zoom: yes => { const b = $('#tr-whole'); if (yes && !b) { const w = btn(t('r_whole'), () => B.whole(), 'ic', 'whole'); w.id = 'tr-whole'; $('#over').prepend(w); } else if (!yes && b) b.remove(); } });
  cv.addEventListener('keydown', keys); document.addEventListener('paste', paste); box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('drop'); }); box.addEventListener('dragleave', () => box.classList.remove('drop')); box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('drop'); const f = [...e.dataTransfer.files].find(q => /^image\//.test(q.type)); if (f) open(f); });
}
const paste = e => { const f = e.clipboardData && [...e.clipboardData.files].find(q => /^image\//.test(q.type)); if (f && S.screen === 'trace' && step() === 'picture') { e.preventDefault(); open(f); } };
function show() {
  if (!A || S.screen !== 'trace' || !B) return; el.replaceChildren(); $('#over').replaceChildren(); box.classList.toggle('busy', !!busy); const run = box.querySelector('.tr-run'); if (busy && !run) box.append(h('div', { cls: 'tr-run' })); else if (!busy && run) run.remove();
  if (D && !busy && step() === 'scale' && !D.mode && T.clash(D)) D.mode = 'second';
  if (busy) { A.head({ word: t(busy) }); if (!B.pic) picture(); const r = box.querySelector('.tr-run').style, on = !!B.pic; r.left = (on ? B.x : 16) + 'px'; r.top = (on ? B.y : B.H * 0.25) + 'px'; r.width = (on ? B.w * B.s : B.W - 32) + 'px'; r.height = (on ? B.h * B.s : B.H / 2) + 'px'; } else VIEW[step()](); A.undoButtons(); if (B.z.k > 1.02) B.on.zoom(true); B.ask();
}
/* to another step: one entry for the back button each */
function to(s, how = 'push') { hush(); D.mode = s === 'scale' && D.mode === 'door' ? 'door' : ''; D.step = s; if (how === 'push') try { history.pushState({ s: 'trace', n: n() + 1 }, ''); } catch { } D.hist[n()] = s; keep(true); if (D.flat && !F && s !== 'picture' && s !== 'sheet') wake(); /* the picture is back, the straightened one is not yet */ else show(); $('#panel').scrollTop = 0; $('#live').textContent = $('#word').textContent; }
/* which picture lies under the finger */
function picture() {
  const s = step(), pad = s === 'sheet' ? [22, 22, 22, 22] : [12, 14, 14, 14]; let q, w, hh; if (s === 'sheet' ? !P : s === 'names' ? !D.flat : s !== 'picture' && !F) return; if (s === 'picture') { if (D && P) [q, w, hh] = [P.canvas, P.w, P.h]; else if (!D) { demo = demo || sample(); [q, w, hh] = [demo, demo.width, demo.height]; } else return; } else if (s === 'sheet') [q, w, hh] = [P.canvas, P.w, P.h]; else if (s === 'names') { plan = T.toRooms({ ...D, rooms: picked() }, k => t('tr_n_' + k), D.id); w = 0; hh = 0; for (const r of plan) { const b = bounds(r.poly); w = Math.max(w, b[2] + r.place[0]); hh = Math.max(hh, b[3] + r.place[1]); } const m = 26; w += 2 * m; hh += 2 * m; q = null; } else [q, w, hh] = [F.pic, F.I.w, F.I.h];
  if (B.pic === q && B.w === w && B.h === hh && String(B.pad) === String(pad)) return; B.pad = pad; B.bare = !q; B.show(q, w, hh);
    /* the house large, not the empty paper around it: with room for the numbers beside the walls */
    if (s === 'scale' || s === 'rooms') { const X = whole(), m = 0.075 * Math.max(X[2] - X[0], X[3] - X[1]), b = [Math.max(0, X[0] - m), Math.max(0, X[1] - m), Math.min(w, X[2] + m), Math.min(hh, X[3] + m)]; if (b[2] - b[0] > w * 0.25 && b[3] - b[1] > hh * 0.25 && Math.min((B.W - 28) / (b[2] - b[0]), (B.H - 24) / (b[3] - b[1])) > B.s0 * 1.1) B.near(b, 0.97); }
}

/* ---------- the picture ---------- */
const store4 = p => p.canvas.toBlob(b => { if (b && P === p) T.keepPic(b).catch(() => say(t('tr_notKept'), null, 9000)); }, 'image/jpeg', 0.9);
async function open(blob, example) {
  const my = ++job; hush(); busy = 'tr_opening'; B.pic = null; if (step() !== 'picture') to('picture'); show();
  try {
    await new Promise(r => setTimeout(r, 30)); const p = example ? await T.take(sample()) : await T.openPicture(blob); if (my !== job) return; busy = ''; if (Math.max(p.w, p.h) < 150 || Math.min(p.w, p.h) < 90) { say(t('tr_tiny'), null, 8000); show(); return; }
    const hist = D ? D.hist : {}; D = fresh(p); D.hist = hist; D.hist[n()] = 'picture'; D.example = !!example; P = p; F = null; keep(true); if (!example) store4(p); else T.dropPic();
    if (p.sheet.flat) flatten(true); else to('sheet');
  } catch (e) { if (my !== job) return; console.warn('picture', e); busy = ''; show(); say(t('tr_noPic'), null, 10000); }
}
/* after a sleep: the kept picture comes back, and what was made of it is made again */
async function wake() {
  const my = ++job, s = step(), deep = s !== 'picture' && s !== 'sheet'; if (s !== 'picture') { busy = 'tr_opening'; show(); }
  try {
    if (!P) { let p; if (D.example) p = await T.take(sample()); else { const b = await T.readPic(); if (!b) throw new Error('gone'); p = await T.openPicture(b); } if (my !== job) return; P = p; } if (deep && !F && D.flat) { const f = await T.straight(P, D.flat); if (my !== job) return; F = f; scout().catch(e => console.warn('scout', e)); } busy = ''; show();
  } catch (e) { if (my !== job) return; console.warn('wake', e); busy = ''; D = null; T.dropDraft(); show(); if (s !== 'picture') say(t('tr_noPic'), null, 9000); }
}
const choose = shoot => { if (shoot) file.setAttribute('capture', 'environment'); else file.removeAttribute('capture'); file.click(); };
/* the straight picture is made while the person still looks at the four corners. Used once: the worker keeps only the last one */
let ahead = null; const corners = () => D.quad.map(p => p.map(v => Math.round(v))).join(), want = whole => ({ quad: D.quad, whole, sheet: D.sure ? true : 'maybe', f35: D.f35 });
function early() { if (!P || !D || !D.quad || busy || T.alone() || step() !== 'sheet') return; const key = corners() + D.sure; if (ahead && ahead.P === P && ahead.key === key) return; if (ahead && ahead.on) { ahead.more = true; return; } const a = ahead = { P, key, on: true, f: T.straight(P, want(false)) }; a.f.catch(() => { }).then(() => { a.on = false; if (a.more && ahead === a) early(); }); }
async function flatten(whole) {
  const my = ++job; busy = 'tr_making'; show(); try {
    const a = ahead, ready = !whole && a && a.P === P && a.key === corners() + D.sure; ahead = null; const f = ready ? await a.f.catch(() => T.straight(P, want(false))) : await T.straight(P, want(whole)); if (my !== job) return; busy = ''; const key = whole ? 'whole' : corners(), was = D.flat; D.whole = whole;
    if (D.key !== key) { if (was) { const go = T.invert(f.M), mv = p => { const a = T.at(was.M, 2 * p[0], 2 * p[1]), b = T.at(go, a[0], a[1]); return [b[0] / 2, b[1] / 2]; }; for (const k of ['first', 'second']) if (D[k]) { D[k].a = mv(D[k].a); D[k].b = mv(D[k].b); } } D.key = key; D.rooms = null; D.pen = null; D.cur = 0; delete D.u.scale; delete D.u.rooms; delete D.u.names; } D.flat = { M: f.M, W: f.W, H: f.H }; F = f; to('scale'); scout().catch(e => console.warn('scout', e));
  } catch (e) { if (my !== job) return; console.warn('straight', e); busy = ''; show(); say(t('tr_noPic'), null, 9000); }
}
/* looks for walls and rooms while the person is still thinking about the length: a tap on a wall then finds it from corner to corner. Asked again when the length is known */
const whole = () => { const X = F.X || (F.X = T.extent(F.I)), k = T.scaleOf(D), L = F.rooms || [], w = F.I.w, hh = F.I.h; if (!k || L.length < 2) return X; const b = bounds(L.flatMap(r => r.poly)), m = 40 / k.cm; return [X[0] < w * 0.02 ? Math.max(X[0], b[0] - m) : X[0], X[1] < hh * 0.02 ? Math.max(X[1], b[1] - m) : X[1], X[2] > w * 0.98 ? Math.min(X[2], b[2] + m) : X[2], X[3] > hh * 0.98 ? Math.min(X[3], b[3] + m) : X[3]]; }; // a strip of the table at the edge of the picture is not the house
/* how large the home comes out by that length, and whether that can hardly be */
function house() { const k = T.scaleOf(D); if (!k) return ['', false]; const X = whole(), a = (X[2] - X[0]) * k.sx, b = (X[3] - X[1]) * k.sy, odd = Math.max(a, b) > 3500 || Math.max(a, b) < 280; return [tt(odd ? 'tr_odd' : 'tr_house', { w: metres(a), d: long(b) }), odd]; }
let hunt = null; function scout() {
  if (!F || !D || !D.flat) return Promise.resolve(null); const k = T.scaleOf(D), X = F.X || (F.X = T.extent(F.I)), cm = k ? k.cm : 1000 / Math.max(90, X[2] - X[0], X[3] - X[1]), f = F; if (hunt && hunt.f === f && Math.abs(hunt.cm / cm - 1) < 0.03) return hunt.p;
  const p = T.detect(P, D.flat, cm).then(r => { if (F !== f) return null; const { w, h: hh } = f.I; f.rooms = r.rooms; if (r.ink) f.I = { w, h: hh, ink: r.ink, H1: r.H1, V1: r.V1 }; f.walls = r.W ? { w, h: hh, ink: r.W, H1: r.WH, V1: r.WV } : f.I; return r; }); const q = hunt = { f, cm, p, on: true }; p.then(() => { q.on = false; }, () => { if (hunt === q) hunt = null; }); return p;
}
async function seek() {
  const my = ++job, k = T.scaleOf(D); busy = 'tr_look'; show(); try { const r = await scout(); if (my !== job) return; if (!r) throw new Error('again'); D.rooms = r.rooms.map(q => ({ k: D.next++, poly: q.poly, doors: q.doors, on: false, type: '', name: '' })); } catch (e) { if (my !== job) return; console.warn('rooms', e); D.rooms = []; } D.cm = k.cm; D.found = D.rooms.length; busy = ''; lit = performance.now(); keep(true); show(); $('#live').textContent = $('#word').textContent;
}

/* ---------- words for sizes ---------- */
const tt = (k, v) => t(k, v).replace(/\.\.(?!\.)/, '.'), feet = () => /[′″]/.test(metres(100)), areaOf = cm2 => feet() ? t('tr_sqft', { n: Math.round(cm2 / 929.0304) }) : t('tr_sqm', { n: one(cm2 / 1e4) }), long = v => (metres(v) + ' ' + t('m')).trim(), cmPoly = r => T.polyCm(r.poly, T.scaleOf(D)), picked = () => (D.rooms || []).filter(r => r.on), current = () => D.rooms && D.rooms.find(r => r.k === D.cur) || null;
const foot = (...k) => h('div', { cls: 'foot tr-foot2' }, k), links = (...k) => h('div', { cls: 'links' }, k);

/* a small length, the way the person measures; the door of 80 cm; the drawn example with its numbers written that way too */
const small = cm => feet() ? Math.max(1, Math.round(cm / 2.54)) + '″' : Math.max(1, Math.round(cm)) + ' ' + t('cm'), leaf = () => feet() ? metres(80) : small(80), sample = () => T.example(k => t('tr_n_' + k), metres, areaOf);

/* ---------- the questions ---------- */
const VIEW = {
  picture() {
    const has = !!D, coarse = matchMedia('(pointer: coarse)').matches; if (has && !P) wake(); else picture(); if (has) B.bare = false; A.head({ word: t(has ? 'tr_h1' : 'tr_h0'), sub: t(has ? 'tr_s1' : 'tr_s0') });
    if (has) add(el, foot(btn(t('tr_other'), () => choose(), 'soft'), btn(t('tr_go'), () => { to(allowed(D.rooms && D.rooms.length ? D.last === 'names' && !D.done ? 'names' : 'rooms' : D.last || (D.flat ? 'scale' : 'sheet'))); }, 'main')), links(btn(t('tr_forget'), forget, 'text'), coarse ? btn(t('tr_shoot'), () => choose(true), 'text') : null));
    else add(el, foot(coarse ? btn(t('tr_shoot'), () => choose(true), 'soft', 'camera') : null, btn(t('tr_choose'), () => choose(), 'main', coarse ? null : 'picture')), links(btn(t('tr_example'), () => open(null, true), 'text')), h('p', { cls: 'hint' }, t('tr_pdf')));
  },
  sheet() { picture(); early(); A.head({ word: t(D.sure ? 'tr_h2' : 'tr_h2b'), sub: t(D.sure ? 'tr_s2' : 'tr_s2b') }); add(el, foot(btn(t('tr_isFlat'), () => flatten(true), 'soft'), btn(t('tr_straight'), () => flatten(false), 'main')), links(btn(t('tr_other'), () => choose(), 'text'))); },
  scale() {
    picture(); const two = D.mode === 'second', s = two ? D.second : D.first, go = btn(t('next'), () => { if (D.rooms && D.cm && Math.abs(T.scaleOf(D).cm / D.cm - 1) > 0.2 && !(D.u.rooms && D.u.rooms.back.length)) D.rooms = null; D.last = 'rooms'; to('rooms'); }, 'main'), ok = () => { go.disabled = !T.scaleOf(D) || T.clash(D); }; ok();
    if (!s) { const door = D.mode === 'door'; A.head({ word: t(two ? 'tr_h3s' : door ? 'tr_h3d' : 'tr_h3'), sub: tt(two ? 'tr_s3s' : door ? 'tr_s3d' : D.example ? 'tr_s3x' : 'tr_s3', { d: leaf(), n: metres(470) }) }); if (two) add(el, foot(btn(t('tr_nocheck'), () => { D.mode = ''; keep(); show(); }, 'soft'), go)); else add(el, foot(btn(t(door ? 'tr_num' : 'tr_noNum'), () => { D.mode = door ? '' : 'door'; keep(); show(); }, 'soft')), links(btn(t('tr_other'), () => choose(), 'text'), btn(t('tr_straight'), () => to('sheet'), 'text'))); return; }
    if (s.about) { const [z, odd] = house(); A.head({ word: t('tr_h3e', { d: leaf() }), sub: (z ? z + ' ' : '') + (odd ? '' : t('tr_s3e')), state: odd ? 'tight' : 'none' }); add(el, foot(btn(t('tr_num'), () => { mark(); D.first = null; D.mode = ''; keep(); show(); }, 'soft'), go)); return; }
    const k = T.scaleOf({ first: D.first }), est = dist(s.a, s.b) * (k ? k.cm : 900 / Math.max(F.I.w, F.I.h)), more = h('div'), skip = two ? btn(t('tr_nocheck'), () => { mark(); D.mode = ''; D.second = null; D.both = false; keep(); show(); }, 'soft') : null, talk = () => {
      const c = two && s.cm ? T.compare(D) : null; if (!c) { const [z, odd] = s.cm && !two ? house() : ['', false]; A.head({ word: t('tr_h3b'), sub: z || t('tr_s3b'), state: odd ? 'tight' : 'none' }); } else { const v = { cm: small(c.cm), by: long(c.by), len: long(s.cm) }, even = D.both && c.level < 2; const q = even && T.scaleOf(D); A.head({ word: t(even ? 'tr_bothW' : 'tr_c' + c.level), sub: even ? t('tr_bothS', { p: one(Math.abs(q.sx / q.sy - 1) * 100) }) : tt(c.level ? `tr_c${c.level}s` : 'tr_c0s', v), state: ['fits', even ? 'fits' : 'tight', 'no'][c.level] }); }
      more.replaceChildren(...(c && c.level === 2 ? [btn(t('tr_only1', { len: long(D.first.cm) }), () => keepOne(D.first), 'soft'), btn(t('tr_only2', { len: long(s.cm) }), () => keepOne(s), 'soft')] : c && c.level < 2 && (c.level || D.both) ? [(() => { const b = btn(t('tr_both'), () => { mark(); D.both = !D.both; keep(); talk(); }, 'soft' + (D.both ? ' on' : '')); b.setAttribute('aria-pressed', !!D.both); return b; })()] : [])); more.hidden = !more.firstChild; if (skip) skip.hidden = !!c && c.level === 2; ok();
    };
    const tb = tapeBox({ id: 'tr-len', label: t('tr_len'), value: s.cm || est, metres: true, min: 30, max: 4000, keep: !s.cm, start: mark, on: v => { s.cm = v; if (two && D.both === null) D.both = false; tb.el.querySelector('.band').classList.remove('wait'); keep(); talk(); B.ask(); }, end: () => { unmark(); if (T.scaleOf(D)) scout().catch(() => { }); if (two || T.clash(D)) show(); } }); if (!s.cm) { tb.inp.placeholder = '?'; tb.el.querySelector('.band').classList.add('wait'); tb.inp.addEventListener('blur', () => { if (!s.cm) { tb.inp.value = ''; tb.inp.size = 2; } }); }
    more.className = 'row'; talk(); add(el, tb.el, more, two ? foot(skip, go) : foot(s.cm ? btn(t('tr_check'), () => { mark(); D.mode = 'second'; keep(); show(); }, 'soft') : null, go));
    if (!two) { const c0 = !s.cm; if (c0) tb.inp.addEventListener('blur', () => setTimeout(() => { if (s.cm && step() === 'scale' && D.mode === '') show(); }, 60)); }
  },
  rooms() {
    if (!D.rooms) { picture(); seek(); return; } picture(); const N = D.rooms.length, on = picked(), c = current(), m = D.mode; if (m === 'draw') {
      const k = (D.pen || []).length; A.head({ word: t('tr_h4d'), sub: t(k > 2 ? 'tr_s4e' : 'tr_s4d') }); const z = btn(t('tr_closeIt'), closePen, 'main'); z.disabled = k < 3; add(el, foot(btn(t('tr_cancel'), () => { mark(); D.mode = ''; D.pen = null; keep(); show(); }, 'soft'), z)); return; }
    if (m === 'join' && c) { A.head({ word: t('tr_h4j'), sub: t('tr_s4j') }); add(el, foot(btn(t('tr_cancel'), () => { D.mode = ''; keep(); show(); }, 'soft'))); return; }
    if (m === 'open' && c && c.doors[D.sel]) { const o = c.doors[D.sel], b = kind => { const q = btn(kind ? thing(kind) : t('tr_nothing'), () => setOpening(c, D.sel, kind), 'soft' + (kind === o.kind ? ' on' : '')); q.setAttribute('aria-pressed', kind === o.kind); return q; }; A.head({ word: t('tr_h4o'), sub: t('tr_s4o') }); add(el, h('div', { cls: 'tr-open' }, ['door', 'window', 'balcony', 'opening', ''].map(b), btn(t('tr_ok'), () => { D.mode = ''; keep(); show(); }, 'main'))); return; }
    const own = D.rooms.some(r => r.hand) || N !== D.found; A.head({ word: N ? t(own ? N === 1 ? 'tr_h42' : 'tr_h43' : N === 1 ? 'tr_h41' : 'tr_h4', { n: N }) : t('tr_h40'), sub: t(c ? 'tr_s4c' : N ? 'tr_s4' : 'tr_s40') });
    if (c) { add(el, h('div', { cls: 'tr-one' }, h('b', { cls: 'plate' }), h('span', { cls: 'dim' }), N > 1 ? btn(t('tr_join'), () => { D.mode = 'join'; keep(); show(); }, 'soft') : null, btn(t('tr_del'), () => bin(c), 'ic', 'bin'))); measures(); }
    const pen = btn(t('tr_draw'), () => { mark(); D.mode = 'draw'; D.pen = []; keep(); show(); }, N ? 'soft' : 'main', 'shape'); add(el, foot(pen, N ? btn(on.length ? on.length === 1 ? t('tr_with1') : t('tr_with', { n: on.length }) : t('tr_all'), () => { if (!on.length) { mark(); for (const r of D.rooms) r.on = true; D.cur = 0; } D.last = 'names'; to('names'); }, 'main') : null)); if (on.length && on.length < N) add(el, links(btn(t('tr_all'), () => { mark(); for (const r of D.rooms) r.on = true; D.cur = 0; keep(); show(); }, 'text')));
    /* the same for a screen reader */
    add(el, h('ul', { cls: 'vh' }, D.rooms.map((r, i) => { const b = h('button', { type: 'button', on: { click: () => pick(r) } }, t('tr_roomN', { n: i + 1, a: areaOf(area(cmPoly(r))) })); b.setAttribute('aria-pressed', r.on); return h('li', null, b); })));
  },
  names() {
    T.rest(); const L = picked(), k = T.scaleOf(D); if (L.some(r => !r.type)) { const g = T.guessTypes(L, k); L.forEach((r, i) => { if (!r.type) r.type = g[i]; }); } picture(); let c = L.find(r => r.k === D.cur); if (!c) { c = L.slice().sort((p, q) => area(q.poly) - area(p.poly))[0]; D.cur = c.k; } const sum = L.reduce((s, r) => s + area(cmPoly(r)), 0), rough = D.first && D.first.about;
    A.head({ word: t('tr_h5'), sub: rough ? t('tr_s5b') + ' ' + t('tr_s5') : t('tr_s5') });
    const set = f => { mark(); f(); c.by = true; keep(); picture(); show(); }, chips = h('div', { cls: 'tr-kinds', role: 'group', 'aria-label': t('roomName') }, TYPES.map(y => { const b = btn(t('tr_n_' + y), () => set(() => { c.type = y; c.name = ''; }), 'soft' + (c.type === y && !c.name ? ' on' : '')); b.setAttribute('aria-pressed', c.type === y && !c.name); return b; }));
    const own = h('input', { cls: 'field tr-own', id: 'tr-own', type: 'text', maxlength: '40', value: c.name || '', placeholder: t('tr_own'), 'aria-label': t('roomName'), autocomplete: 'off', enterkeyhint: 'done' }); own.addEventListener('change', () => { const v = own.value.trim().slice(0, 40); if (v !== (c.name || '')) set(() => { c.name = v; }); }); own.addEventListener('keydown', e => { if (e.key === 'Enter') own.blur(); });
    add(el, chips, own, foot(btn(L.length === 1 ? t('tr_save1') : t('tr_save', { n: L.length }), store, 'main'))); const a = t(rough ? 'tr_about' : 'tr_sum', { a: areaOf(sum) }); el.lastChild.before(h('div', { cls: 'tr-one' }, h('b', { cls: 'plate' }, a))); requestAnimationFrame(() => { const q = chips.querySelector('.on'); if (q) chips.scrollLeft = Math.max(0, q.offsetLeft - chips.offsetLeft - 16); });
  }
};
/* the size of the room under the finger, also while it is being pulled */
function measures() { const c = current(), e = el && el.querySelector('.tr-one'); if (!c || !e || step() !== 'rooms') return; const p = cmPoly(c), b = bounds(p); e.children[0].textContent = areaOf(area(p)); e.children[1].textContent = `${metres(b[2] - b[0])} × ${metres(b[3] - b[1])}`; }
/* of two lengths that contradict each other the person names the one that holds; undo brings the other back */
function keepOne(s) { mark(); D.first = { ...s }; D.second = null; D.both = false; D.mode = ''; keep(); show(); scout().catch(() => { }); }
/* a step that cannot be shown yet falls back to the one before it */
const allowed = s => s === 'picture' || !D ? 'picture' : s !== 'sheet' && !D.flat ? 'sheet' : (s === 'rooms' || s === 'names') && (!T.scaleOf(D) || T.clash(D)) ? 'scale' : s === 'names' && !picked().length ? 'rooms' : s;
/* gone at once, also when the app is closed the next second; the way back puts the picture in the store again */
function forget() { const d = D, p = P, f = F; D = null; P = F = null; T.dropDraft(); T.dropPic(); show(); say(t('tr_forgot'), [t('tr_undo'), () => { job++; busy = ''; D = d; P = p; F = f; keep(true); if (p && !d.example) store4(p); show(); }], 8000); }

/* ---------- fingers ---------- */
/* what can be held right now, in dots of the picture on show */
function hands() {
  const s = step(); if (busy) return []; if (s === 'sheet') return D.quad.map((p, i) => ({ x: p[0], y: p[1], i })); if (s === 'scale') { const q = D.mode === 'second' ? D.second : D.first; return q ? [{ x: q.a[0], y: q.a[1], end: 'a' }, { x: q.b[0], y: q.b[1], end: 'b' }] : []; }
  if (s === 'rooms' && D.mode === '' && current()) { const p = current().poly, out = p.map((a, i) => ({ x: a[0], y: a[1], i, c: true })); p.forEach((a, i) => { const b = p[(i + 1) % p.length]; if (dist(a, b) * B.s > 64) out.push({ x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, i, w: true }); }); return out; } return [];
}
function hit(x, y, r) { if (step() === 'rooms' && D.mode === 'draw' && !busy) return { x, y, pen: true }; let best = null, m = r; for (const q of hands()) { const d = Math.hypot(q.x - x, q.y - y) + (q.w ? r * 0.25 : 0); if (d < m) { m = d; best = q; } } return best; }
function drag(q, x, y, start) {
  if (start) { if (!q.pen) mark(); const c = current(); base = c && step() === 'rooms' ? { poly: c.poly, doors: c.doors } : D.quad && step() === 'sheet' ? D.quad.map(p => p.slice()) : null; } const r = 20 / B.s, s = step();
  if (s === 'sheet') { const z = D.quad.map(p => p.slice()); z[q.i] = [clamp(x, -0.1 * P.w, 1.1 * P.w), clamp(y, -0.1 * P.h, 1.1 * P.h)]; if (frameOk(z)) { D.quad = z; q.x = z[q.i][0]; q.y = z[q.i][1]; } }
  else if (s === 'scale') { const g = D.mode === 'second' ? D.second : D.first, o = q.end === 'a' ? g.b : g.a, dx = Math.abs(x - o[0]), dy = Math.abs(y - o[1]), I = F.I; if (dy < Math.max(r, dx * 0.08)) { const k = T.edgeNear(I, true, x, o[1] - 10, o[1] + 10, r * 0.6); x = k === null ? x : k; y = o[1]; } else if (dx < Math.max(r, dy * 0.08)) { const k = T.edgeNear(I, false, y, o[0] - 10, o[0] + 10, r * 0.6); y = k === null ? y : k; x = o[0]; } if (Math.hypot(x - o[0], y - o[1]) < 8) return; g[q.end] = [x, y]; q.x = x; q.y = y; if (g.about) g.about = true; }
  else if (q.pen) { const p = penAt(x, y); q.x = p[0]; q.y = p[1]; last = p; }
  else { const c = current(), I = F.I, p = base.poly, len = p.length; let z; if (q.c) { const g = T.snapPoint(I, x, y, r * 0.7, ...T.facing(p, q.i)); z = T.moveCorner(p, q.i, g.x, g.y); q.x = z[q.i][0]; q.y = z[q.i][1]; } else { const a = p[q.i], b = p[(q.i + 1) % len], up = Math.abs(a[0] - b[0]) < 0.01, flat = Math.abs(a[1] - b[1]) < 0.01; if (up) { const k = T.edgeNear(I, true, x, a[1], b[1], r * 0.7, 0.35, b[1] > a[1] ? 1 : -1); x = k === null ? x : k; } else if (flat) { const k = T.edgeNear(I, false, y, a[0], b[0], r * 0.7, 0.35, b[0] > a[0] ? -1 : 1); y = k === null ? y : k; } z = T.moveWall(p, q.i, x, y); const e = z[q.i], f = z[(q.i + 1) % len]; q.x = (e[0] + f[0]) / 2; q.y = (e[1] + f[1]) / 2; } c.poly = z; c.doors = T.carry(p, z, base.doors); c.hand = true; measures(); }
}
function drop(q, moved) { base = null; if (!moved) return; if (q.pen) { last = null; putPen([q.x, q.y]); return; } const c = step() === 'rooms' && current(); if (c) { const z = T.trim(c.poly, Math.max(3, 8 / T.scaleOf(D).cm)); if (z !== c.poly) { c.doors = T.resettle([[c.poly, c.doors]], z); c.poly = z; } } unmark(); keep(); if (step() === 'scale' && !(D.mode === 'second' && D.second.cm)) { B.ask(); return; } show(); }
function tap(x, y, q) {
  if (busy) return; const s = step(), r = 30 / B.s; hush();
  if (s === 'picture') { if (!D) open(null, true); return; } if (s === 'scale') { if (!q) measure(x, y, r); return; } if (s === 'names') { const i = plan.findIndex(p => inside(p.poly, x - 26 - p.place[0], y - 26 - p.place[1])); if (i >= 0) { D.cur = picked().filter(p => T.fair(p.poly))[i].k; keep(); show(); } return; } if (s !== 'rooms') return;
  if (D.mode === 'draw') { putPen(penAt(x, y)); return; } const c = current(); if (D.mode === '' && c && !(q && q.c)) { const i = c.doors.findIndex(o => { const p = doorAt(c, o); return Math.hypot(p[0] - x, p[1] - y) < 24 / B.s; }); if (i >= 0) { D.sel = i; D.mode = 'open'; keep(); show(); return; } } if (q) return;
  const under = D.rooms.filter(p => inside(p.poly, x, y)).sort((a, b) => area(a.poly) - area(b.poly))[0]; if (D.mode === 'join') { if (!under || under === c) return; const gap = 62 / T.scaleOf(D).cm, z = T.join(c.poly, under.poly, gap); if (!z) { say(t('tr_noJoin')); return; } mark(); c.doors = T.resettle([[c.poly, c.doors], [under.poly, under.doors]], z); c.poly = z; c.on = true; c.hand = true; D.rooms = D.rooms.filter(p => p !== under); D.mode = ''; keep(); show(); say(t('tr_joined'), [t('undo'), () => undo()]); return; }
  D.mode = ''; if (under) { pick(under); return; } const z = T.rectAt(F.walls || F.I, x, y); if (!z) { say(t('tr_no4'), [t('tr_draw'), () => { mark(); D.mode = 'draw'; D.pen = []; keep(); show(); }], 7000); return; } mark(); const o = { k: D.next++, poly: z, doors: [], on: true, hand: true, type: '', name: '' }; D.rooms.push(o); D.cur = o.k; keep(); show();
}
/* first touch: this one, with its corners to hold. Second touch: not this one */
function pick(r) { mark(); if (r.on && D.cur === r.k) { r.on = false; D.cur = 0; } else { r.on = true; D.cur = r.k; } D.mode = ''; keep(); show(); }
function bin(r) { mark(); D.rooms = D.rooms.filter(q => q !== r); D.cur = 0; keep(); show(); say(t('tr_gone'), [t('tr_undo'), () => undo()]); }
const frameOk = q => { let s = 0; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); if (z < 0.004 * P.w * P.h) return false; s++; } return s === 4; };
/* the opening of a found room nearest to the finger. Its width is measured along the wall */
function foundDoor(x, y, r) { let best = null, m = r * 1.8; for (const q of F.rooms || []) for (const o of q.doors) if (o.kind !== 'window') { const p = doorAt(q, o), d = Math.hypot(p[0] - x, p[1] - y); if (d < m) { const a = q.poly[o.wall], b = q.poly[(o.wall + 1) % q.poly.length], L = dist(a, b) || 1, at = v => [a[0] + (b[0] - a[0]) * v / L, a[1] + (b[1] - a[1]) * v / L]; m = d; best = { a: at(o.at), b: at(o.at + o.w) }; } } return best; }
async function measure(x, y, r) {
  /* a quick finger waits until the walls are known */
  if (hunt && hunt.on && !F.rooms) { const my = ++job; busy = 'tr_look'; show(); await Promise.race([hunt.p.catch(() => { }), new Promise(k => setTimeout(k, 4000))]); if (my !== job) return; busy = ''; show(); }
  const two = D.mode === 'second', key = two ? 'second' : 'first', was = D[key]; let g; if (D.mode === 'door') { g = foundDoor(x, y, r) || T.doorAt(F.walls || F.I, x, y); if (!g) { say(t('tr_door0')); return; } mark(); D.first = { ...g, cm: 80, about: true }; keep(); show(); return; }
  /* a found wall, a line of the drawing, or from wall to wall through the open. The next touch at the same place gives the next of them */
  const again = was && last && Math.hypot(last[0] - x, last[1] - y) < r * 0.6, all = T.wallsAt(F.rooms || [], x, y, r), line = T.lineAt(F.I, x, y, r * 0.8), W = F.walls || F.I; if (line) all.splice(all.findIndex(q => q.d > line.d + 5) < 0 ? all.length : all.findIndex(q => q.d > line.d + 5), 0, line); for (const k of [true, false]) { const q = T.spanAt(W, x, y, k); if (q) all.push(q); }
  const same = (p, q) => dist(p.a, q.a) + dist(p.b, q.b) < 14, L = all.filter((q, i) => all.findIndex(o => same(o, q)) === i); if (!L.length) { say(t('tr_wall0')); return; } const at = again ? L.findIndex(q => same(q, was)) : -1; g = L[(at + 1) % L.length]; last = [x, y]; mark(); D[key] = { a: g.a, b: g.b, cm: 0 }; if (two) D.both = false; keep(); show();
}

/* ---------- drawing a room by hand ---------- */
function penAt(x, y) { const r = 20 / B.s, p = D.pen || [], f = p[0]; if (p.length > 2 && Math.hypot(f[0] - x, f[1] - y) < 26 / B.s) return f.slice(); const l = T.inLine(p, x, y, r * 0.7), s = T.snapPoint(F.I, l[0], l[1], r * 0.7), q = [s.x, s.y], e = p[p.length - 1]; if (e) for (const k of [0, 1]) if (Math.abs(q[k] - e[k]) < 3) q[k] = e[k]; if (f) for (const k of [0, 1]) if (Math.abs(q[k] - f[k]) < 3) q[k] = f[k]; return q; }
function putPen(q) { const p = D.pen || (D.pen = []), f = p[0], e = p[p.length - 1]; if (f && p.length > 2 && f[0] === q[0] && f[1] === q[1]) { closePen(); return; } if (e && Math.hypot(e[0] - q[0], e[1] - q[1]) < 8 / B.s + 2) return; mark(); D.pen = [...p, q]; keep(); show(); }
function closePen() { let p = (D.pen || []).filter((b, i, l) => { const a = l[(i + l.length - 1) % l.length], c = l[(i + 1) % l.length]; return Math.abs((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) > 4; }); if (p.length && p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0) p = p.reverse(); if (!T.fair(p)) { say(t('tr_cross')); return; } p = T.neat(F.I, p, 26 / B.s); mark(); const r = { k: D.next++, poly: p, doors: [], on: true, hand: true, type: '', name: '' }; D.rooms.push(r); D.cur = r.k; D.pen = null; D.mode = ''; keep(); show(); }

/* ---------- doors and windows, all of them guesses ---------- */
const doorAt = (r, o) => { const a = r.poly[o.wall], b = r.poly[(o.wall + 1) % r.poly.length], L = dist(a, b) || 1, m = o.at + o.w / 2; return [a[0] + (b[0] - a[0]) * m / L, a[1] + (b[1] - a[1]) * m / L]; };
/* the same hole seen from the next room follows */
function setOpening(r, i, kind) { mark(); const o = r.doors[i], p = doorAt(r, o), near = 45 / T.scaleOf(D).cm; for (const q of D.rooms) if (q !== r) q.doors = q.doors.map(e => { const z = doorAt(q, e); return Math.hypot(z[0] - p[0], z[1] - p[1]) < near ? kind ? { ...e, kind } : null : e; }).filter(Boolean); if (kind) r.doors[i] = { ...o, kind, sure: true }; else r.doors.splice(i, 1); D.mode = ''; keep(); show(); }

/* ---------- keys: Enter takes the next point, the arrows move it ---------- */
let held = -1;
function keys(e) { const L = hands(), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!L.length) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); held = (held + 1) % L.length; B.ask(); $('#live').textContent = t('tr_corner', { n: held + 1 }); } else if (d && L[held]) { e.preventDefault(); const q = L[held], f = (e.shiftKey ? 10 : 1) * (step() === 'sheet' ? 2 : 1); drag(q, q.x + d[0] * f, q.y + d[1] * f, true); drop(q, true); B.ask(); } }

/* ---------- what is drawn over the picture ---------- */
const path = (c, V, p) => { c.beginPath(); p.forEach((q, i) => { const z = V.px(q); if (i) c.lineTo(z[0], z[1]); else c.moveTo(z[0], z[1]); }); c.closePath(); };
/* the place in a room with the most space around it */
const hearts = new Map(); function heart(p) { const key = p.join(); if (hearts.has(key)) return hearts.get(key); const b = bounds(p); let best = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], m = -1; for (let j = 1; j < 16; j++) for (let i = 1; i < 16; i++) { const x = b[0] + (b[2] - b[0]) * i / 16, y = b[1] + (b[3] - b[1]) * j / 16; if (!inside(p, x, y)) continue; let d = 1e9; for (let k = 0; k < p.length; k++) { const u = p[k], v = p[(k + 1) % p.length], L = (v[0] - u[0]) ** 2 + (v[1] - u[1]) ** 2 || 1, s = clamp(((x - u[0]) * (v[0] - u[0]) + (y - u[1]) * (v[1] - u[1])) / L, 0, 1); d = Math.min(d, Math.hypot(x - u[0] - s * (v[0] - u[0]), y - u[1] - s * (v[1] - u[1]))); } d -= 0.02 * Math.hypot(x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2); if (d > m) { m = d; best = [x, y]; } } if (hearts.size > 60) hearts.clear(); hearts.set(key, best); return best; }
/* how far a room has lit up, 0 to 1: one after the other */
const glow = i => { if (A.calm || !lit) return 1; const k = clamp((performance.now() - lit - i * 110) / 380, 0, 1); if (k < 1) B.ask(); return k * (2 - k); };
function mouth(c, V, r, o, al = 1) { const a = r.poly[o.wall], b = r.poly[(o.wall + 1) % r.poly.length], L = dist(a, b) || 1, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], at = (k, off) => V.px([a[0] + u[0] * k + u[1] * off, a[1] + u[1] * k - u[0] * off]), p = at(o.at, 0), q = at(o.at + o.w, 0), win = o.kind === 'window' || o.kind === 'balcony'; c.save(); c.globalAlpha *= al; c.lineCap = 'butt'; c.lineWidth = 7; c.strokeStyle = '#17332F'; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); c.lineWidth = 4; c.strokeStyle = win ? '#8FD3F0' : '#FCFAF4'; c.beginPath(); c.moveTo(...p); c.lineTo(...q); c.stroke(); if (o.kind === 'door') { const s = o.hinge === 'b', f = s ? q : p, g = s ? p : q, R = Math.hypot(q[0] - p[0], q[1] - p[1]), inn = o.swing === 'out' ? 1 : -1, nx = u[1] * inn, ny = -u[0] * inn, a0 = Math.atan2(g[1] - f[1], g[0] - f[0]), a1 = Math.atan2(ny, nx); let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; c.lineWidth = 1.5; c.setLineDash([4, 3]); c.strokeStyle = '#17332F'; c.beginPath(); c.moveTo(f[0] + nx * R, f[1] + ny * R); c.lineTo(...f); c.stroke(); c.beginPath(); c.arc(f[0], f[1], R, a0, a1, d < 0); c.stroke(); } c.restore(); }
const PAINT = {
  picture(c, V) { if (D || !demo) return; const M = demo.M, at = (x, y) => V.px([M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]); c.save(); demo.rooms.forEach(([x, y, w, hh], i) => { const g = lit ? glow(i) : 1, p = [at(x, y), at(x + w, y), at(x + w, y + hh), at(x, y + hh)]; c.globalAlpha = g; c.beginPath(); p.forEach((q, k) => k ? c.lineTo(...q) : c.moveTo(...q)); c.closePath(); c.fillStyle = 'rgba(255,206,31,.42)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#17332F'; c.stroke(); }); c.restore(); T.tape(c, at(22, 22), at(492, 22), long(470), { thick: 15, size: 13, px: V.s * 1.06, dpr: V.dpr, stop: true }); },
  sheet(c, V, big) {
    const q = D.quad.map(p => V.px(p)); c.save(); c.beginPath(); c.rect(V.x, V.y, B.w * V.s, B.h * V.s); q.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fillStyle = 'rgba(10,25,22,.5)'; if (big === 1) c.fill('evenodd'); c.lineJoin = 'round'; c.beginPath(); q.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.lineWidth = big > 1 ? 1.5 : 5; c.strokeStyle = '#17332F'; if (big === 1) c.stroke(); c.lineWidth = big > 1 ? 1.5 : 2.6; c.strokeStyle = '#FFCE1F'; c.stroke(); c.restore(); if (big === 1) q.forEach((p, i) => T.knob(c, p[0], p[1], 13, B.held && B.held.i === i || held === i && document.activeElement === B.cv));
  },
  scale(c, V, big) {
    const draw = (g, on) => { if (!g) return; const a = V.px(g.a), b = V.px(g.b), k = T.scaleOf({ first: g.cm ? g : D.first || g }), txt = g.about ? t('tr_h3e', { d: leaf() }) : g.cm ? long(g.cm) : '?'; c.globalAlpha = on ? 1 : 0.62; if (big > 1) { c.lineWidth = 1.5; c.strokeStyle = '#C98A00'; c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); } else { T.tape(c, a, b, txt, { thick: 19, size: 15, px: k ? V.s / k.cm : 0.45, dpr: V.dpr, stop: true, away: -1 }); if (on) for (const [p, e] of [[a, 'a'], [b, 'b']]) T.knob(c, p[0], p[1], Math.hypot(a[0] - b[0], a[1] - b[1]) < 44 ? 6 : 10, B.held && B.held.end === e); } c.globalAlpha = 1; }; const two = D.mode === 'second'; if (two) draw(D.first, false); draw(two ? D.second : D.first, true);
  },
  rooms(c, V, big) {
    if (!D.rooms) return; const cur = current(), pen = D.mode === 'draw', join = D.mode === 'join'; c.save(); c.lineJoin = 'round'; D.rooms.forEach((r, i) => { const g = glow(i); path(c, V, r.poly); c.globalAlpha = g * (pen ? 0.35 : 1); c.fillStyle = r.on ? 'rgba(255,206,31,.44)' : join ? 'rgba(20,140,110,.34)' : 'rgba(20,140,110,.2)'; c.fill(); c.lineWidth = big > 1 ? 1.4 : r === cur ? 3.6 : 2.2; c.strokeStyle = r.on ? '#17332F' : '#0E7A5E'; c.setLineDash(r.on || big > 1 ? [] : [6, 4]); c.stroke(); c.setLineDash([]); }); c.globalAlpha = 1;
    if (big === 1) { for (const r of D.rooms) for (const o of r.doors) if (r !== cur && !pen) mouth(c, V, r, o, r.on ? 0.9 : 0.5); if (cur && !pen) { for (const o of cur.doors) mouth(c, V, cur, o); if (D.mode === '') for (const o of cur.doors) { const p = V.px(doorAt(cur, o)); T.plate(c, p[0], p[1], '?', 13, true); } if (D.mode === 'open' && cur.doors[D.sel]) { const p = V.px(doorAt(cur, cur.doors[D.sel])); c.beginPath(); c.arc(p[0], p[1], 21, 0, 7); c.lineWidth = 4; c.strokeStyle = '#FFCE1F'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#17332F'; c.beginPath(); c.arc(p[0], p[1], 23.5, 0, 7); c.stroke(); } }
      if (!pen) for (const [i, r] of D.rooms.entries()) { const p = V.px(heart(r.poly)), b = bounds(r.poly), w = (b[2] - b[0]) * V.s, s = w < 46 ? 0 : w < 74 ? 11 : 14; c.globalAlpha = glow(i); if (s && !(B.held && B.moved)) T.plate(c, p[0], p[1], areaOf(area(cmPoly(r))), s, !r.on); } c.globalAlpha = 1; }
    if (cur && !pen && D.mode === '' && big === 1) hands().forEach((q, i) => { const p = V.px([q.x, q.y]), hot = B.held && B.held.i === q.i && !!B.held.c === !!q.c || held === i && document.activeElement === B.cv; if (q.c) T.knob(c, p[0], p[1], 8.5, hot); else { const a = cur.poly[q.i], b = cur.poly[(q.i + 1) % cur.poly.length]; if (cur.doors.some(o => o.wall === q.i && Math.abs(o.at + o.w / 2 - dist(a, b) / 2) * V.s < 26)) return; c.save(); c.translate(p[0], p[1]); c.rotate(Math.atan2(b[1] - a[1], b[0] - a[0])); c.fillStyle = '#17332F'; c.beginPath(); c.roundRect ? c.roundRect(-13, -5, 26, 10, 5) : c.rect(-13, -5, 26, 10); c.fill(); c.fillStyle = '#FFCE1F'; c.fillRect(-8, -1.5, 16, 3); c.restore(); } });
    /* how long are the walls that are being pulled? */
    if (cur && big === 1 && B.held && B.moved && !B.held.pen) { const p = cur.poly, m = p.length, i = B.held.i, k = T.scaleOf(D); for (const j of B.held.c ? [(i + m - 1) % m, i] : [(i + m - 1) % m, i, (i + 1) % m]) { const a = p[j], b = p[(j + 1) % m], u = V.px([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); if (dist(a, b) * V.s > 30) T.plate(c, u[0], u[1], metres(T.spanCm({ a, b }, k)), 13); } }
    if (pen) { const p = [...(D.pen || [])], z = last && B.held && B.held.pen ? last : null, all = z ? [...p, z] : p; if (all.length) { c.beginPath(); all.forEach((q, i) => { const s = V.px(q); i ? c.lineTo(...s) : c.moveTo(...s); }); c.lineWidth = big > 1 ? 1.6 : 6; c.strokeStyle = '#17332F'; c.stroke(); if (big === 1) { c.lineWidth = 3; c.strokeStyle = '#FFCE1F'; c.stroke(); if (all.length > 2) { c.setLineDash([5, 5]); c.lineWidth = 2; c.strokeStyle = '#17332F'; c.beginPath(); c.moveTo(...V.px(all[all.length - 1])); c.lineTo(...V.px(all[0])); c.stroke(); c.setLineDash([]); path(c, V, all); c.fillStyle = 'rgba(255,206,31,.3)'; c.fill(); } p.forEach((q, i) => T.knob(c, ...V.px(q), i ? 7 : p.length > 2 ? 13 : 9, !i && p.length > 2)); const k = T.scaleOf(D), e = all[all.length - 1], f = all[all.length - 2]; if (f) { const a = V.px(f), b = V.px(e); T.plate(c, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, metres(T.spanCm({ a: f, b: e }, k)), 13); } } } } c.restore();
  },
  names(c, V) {
    if (!plan) return; const pal = palette('shutter', A.dark), L = picked().filter(r => T.fair(r.poly)), at = r => { c.setTransform(V.dpr * V.s, 0, 0, V.dpr * V.s, V.dpr * (V.x + (26 + r.place[0]) * V.s), V.dpr * (V.y + (26 + r.place[1]) * V.s)); }, tr = p => { p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); }; c.save();
    c.fillStyle = pal.wall; for (const r of plan) { at(r); c.beginPath(); tr(outer(walls(r.poly), 15)); c.fill(); } plan.forEach((r, i) => { at(r); floor(c, r.poly, { kitchen: 'tile', bath: 'tile', hall: 'mosaic' }[r.type] || 'oak', V.s, pal); if (L[i].k === D.cur) { c.beginPath(); tr(r.poly); c.fillStyle = A.dark ? 'rgba(255,206,31,.26)' : 'rgba(255,206,31,.36)'; c.fill(); c.lineWidth = 3 / V.s; c.strokeStyle = '#FFCE1F'; c.stroke(); } }); plan.forEach(r => { at(r); const w = walls(r.poly); for (const o of r.openings) opening(c, w[o.wall], o, V.s, pal, { open: 1, floor: 'oak' }); });
    c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); plan.forEach((r, i) => { const p = heart(r.poly), x = V.x + (26 + r.place[0] + p[0]) * V.s, y = V.y + (26 + r.place[1] + p[1]) * V.s, b = bounds(r.poly), w = (b[2] - b[0]) * V.s - 8, on = L[i].k === D.cur, a = areaOf(area(r.poly)); let s = 15; c.font = `700 ${s}px ${NUM}`; const m = Math.max(c.measureText(r.name).width, c.measureText(a).width) + s * 0.9; if (m > w) s = Math.max(10, s * w / m); const room = (b[3] - b[1]) * V.s; if (room > s * 3.2) { T.plate(c, x, y - s * 0.72, r.name, s, !on); T.plate(c, x, y + s * 0.72, a, s * 0.92, !on); } else T.plate(c, x, y, r.name, s, !on); }); c.restore();
  }
};

/* ---------- into the app as normal rooms ---------- */
function store() {
  if (T.clash(D)) { to('scale'); return; }
  const list = T.toRooms({ ...D, rooms: picked() }, k => t('tr_n_' + k), D.id).map(r => { const q = clean(r); return q && Object.assign(q, { home: r.home, place: r.place }); }).filter(Boolean); if (!list.length) { say(t('tr_cross')); return; } const ids = new Set(list.map(r => r.id)); let left = 0;
  const gone = r => { S.gone.push(r.id); return false; }; ids.forEach(revive); S.rooms = S.rooms.filter(r => ids.has(r.id) || (touched(r) && !((D.saved || []).includes(r.id) && !r.items.length) ? true : gone(r)));
  list.forEach((r, i) => { const at = S.rooms.findIndex(q => q.id === r.id); if (at < 0) S.rooms.push(r); else if (S.rooms[at].items.length) { left++; S.rooms[at].place = r.place; } else S.rooms[at] = r; S.meta[r.id] = { ...S.meta[r.id], real: true, t: Date.now() - 10 * (i + 1) }; });
  const main = list.slice().sort((a, b) => (b.type === 'living') - (a.type === 'living') || area(b.poly) - area(a.poly))[0]; facts.fit = facts.check = facts.gap = null; openRoom(main.id); save(); A.plan.walk(null); D.done = true; D.saved = [...ids]; D.last = 'rooms'; keep(true); A.go('home'); const m = list.length;
  say((m === 1 ? t('tr_saved1') : t('tr_saved', { n: m })) + (left ? ' ' + t('tr_left') : ''), [t('tr_fix'), () => { D.hist[n() + 1] = 'rooms'; keep(true); A.go('trace'); }], 9000);
}

export const trace = {
  mode: 'room', past, step: undo,
  draw(app, e) {
    A = app; el = e; stage(); if (D === null && first && !(D = T.readDraft())) T.dropPic(); const k = n(); if (D) { if (first && D.open) D.hist[k] = D.step; D.step = allowed(D.hist[k] || 'picture'); if (D.step === 'scale' && T.clash(D)) D.mode = 'second'; if (D.mode !== 'second' && D.mode !== 'door' && D.mode !== 'draw' || D.step === 'names') D.mode = ''; D.open = true; if (D.step !== 'picture') D.last = D.step; keep(); } if (first) lit = performance.now(); first = false;
    if (busy) { show(); return; } if (D && (!P || !F && !['picture', 'sheet'].includes(D.step))) { wake(); if (D.step !== 'picture') return; } show();
  },
  leave() { if (D) { D.open = false; keep(true); } job++; busy = ''; B.stop(); box.remove(); box = B = null; plan = null; document.removeEventListener('paste', paste); T.rest(); away = setTimeout(() => { P = F = demo = hunt = ahead = null; }, 40000); },
  on: { spot() { }, wall() { }, open() { }, pick() { }, grab(app) { app.S.back.pop(); }, live() { }, drop() { }, slide() { } }
};
export const peek = () => ({ D, P, F, B, busy }); // for the tests
export default trace;
