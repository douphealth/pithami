import { allowModels, modelsAllowed } from '../model-access.js';
import { fourCorners } from '../calibration.js';
let pending = null;
const reviewed = () => D?.checked === JSON.stringify(D.q);
function review() { busy = ''; WORK = []; note = null; to('box'); }

/* From one photo to the room, by itself: photo, a few seconds of work, result (A.got(draft), screens/got.js). Nothing is asked on the way, also when something is doubtful: the
   result says so. The questions (corners, doors and windows, what was behind the person, size) are for whoever comes back from the result to put it right by hand (A.byHand).
   Everything is kept on the phone after every touch, so a phone that falls asleep in the middle loses nothing.
   D is that draft: q = the room as a box and how the phone was held (see snap-geo.js), pins = what the person has put right, H = doors and windows, refs = known sizes.
   P = the photo, B = the large picture under the finger. Places in the picture are dots here and [u, v] in the sums. */
import { S } from '../store.js';
import { t, thing, addWords, metres } from '../words.js';
import { clamp, area } from '../geom.js';
import { $, h, add, btn, icon, tapeBox, say, hush } from '../dom.js';
import { len } from '../start-kit.js';
import { NUM } from '../draw.js';
import { Board, knob, plate, tape } from '../trace.js';
import * as N from '../snap.js';
import * as G from '../snap-geo.js';
import { viewFrom } from '../view.js';
import { bounds } from '../geom.js';
import { load, camera, lose, source } from '../photo-cam.js';
import { words } from '../words-snap.js';
import { corners as sureOf, weak } from '../corner-sure.js';

addWords(words);
let E = null, made = null, note = null, halt = null, WORK = [], fresh4 = '', only = ''; // only: why the nets did not see this photo ('net': no download, 'hand': the person said no). E: what the nets saw in this photo; made: the box that belongs to the room on the result page; note: a question about loading; WORK: the steps of the work that are shown
let A = null, el = null, D = null, P = null, B = null, box = null, file = null, busy = '', job = 0, first = true, timer = 0, away = 0, base = null, live = null, held = -1, shot = false, tick = 0, ease = 0, Z = null, zKey = '';
const step = () => D ? D.step : 'photo', n = () => (history.state && history.state.n) || 0, NONE = { back: [], fwd: [] }, STEPS = ['photo', 'box', 'holes', 'back', 'size'], copy = o => JSON.parse(JSON.stringify(o));
const fresh = p => ({ v: 1, id: Date.now().toString(36), step: 'photo', open: true, hist: {}, w: p.w, h: p.h, f: p.f, example: false, q: null, pins: [], rows: [], sup: {}, sure: 0, ways: [], way: 0, lost: false, H: null, hq: null, lines: {}, sel: -1, back: { kind: '', g: 150, a: 0 }, refs: {}, ref: '', u: {}, unit: 0, uerr: 0, by: 'guess', shot: '', tell: null });
/* what a thing usually measures, and how far that is from the truth */
let noOwn = false, asked = false; // noOwn: this phone has no camera for the page, so its own camera app takes the photo
const USUAL = { door: [205, 5], height: [270, 22], phone: [145, 14], a4: [29.7, 0.1], wall: [0, 1.5] }, KNOWN = { door: 1.5, height: 1.5, phone: 3, a4: 0.1, wall: 1.5 }, BEHIND = [40, 12];
const half = () => { const s = Math.max(D.w, D.h); return [D.w / s / 2, D.h / s / 2]; }, uv = (x, y) => G.toUV(x, y, D.w, D.h), xy = p => G.toXY(p[0], p[1], D.w, D.h), view = () => G.inView(D.q, ...half()), long = v => (metres(v) + ' ' + t('m')).trim(), told = (k, v) => t(k, v).replace(/\.\.(?!\.)/g, '.');

/* which way through the screen an entry of the history belongs to */
const tag = () => { try { history.replaceState({ ...history.state, d: D.run }, ''); } catch { } };

/* ---------- keeping ---------- */
function keep(now) { if (!D) return; clearTimeout(timer); if (now) { timer = 0; N.keepDraft(D); } else timer = setTimeout(() => keep(true), 250); }
const sleep = () => { if (timer) keep(true); }; addEventListener('pagehide', sleep); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sleep(); });

/* ---------- undo, for each step its own ---------- */
const past = () => D && D.u[D.step] || NONE, PART = { photo: [], box: ['q', 'pins', 'rows', 'sup', 'sure', 'way'], holes: ['H', 'hq', 'sel'], back: ['back'], size: ['refs', 'ref'] }, snap = () => JSON.stringify(PART[D.step].map(k => D[k]));
function mark() { const u = D.u[D.step] || (D.u[D.step] = { back: [], fwd: [] }), s = snap(); if (u.back[u.back.length - 1] !== s) u.back.push(s); if (u.back.length > 16) u.back.shift(); u.fwd = []; A.undoButtons(); }
function unmark() { const u = past(); if (u.back.length && u.back[u.back.length - 1] === snap()) { u.back.pop(); A.undoButtons(); } }
function undo(redo) { hush(); if (busy || !D) return; tick++; const u = past(), from = redo ? u.fwd : u.back, into = redo ? u.back : u.fwd; let s; do s = from.pop(); while (s && s === snap()); if (!s) { A.undoButtons(); return; } into.push(snap()); JSON.parse(s).forEach((v, i) => { D[PART[D.step][i]] = v; }); keep(); show(); }

/* ---------- the frame: photo on top, one question below ---------- */
const css = (id, href) => { if (!$('#' + id)) document.head.append(h('link', { rel: 'stylesheet', href, id })); };
function stage() {
  css('trcss', 'trace.css'); css('sncss', 'snap.css'); clearTimeout(away); if (box && box.isConnected) return;
  const cv = h('canvas', { tabindex: '0', role: 'application', 'aria-label': t('sn_pic') }); file = h('input', { type: 'file', accept: 'image/*', cls: 'vh', id: 'sn-file', tabindex: '-1', 'aria-hidden': 'true', on: { change: () => { const f = file.files && file.files[0]; file.value = ''; if (f) open(f, shot ? 'cam' : 'file'); }, cancel: () => { if (shot) say(t('sn_noCam'), null, 9000); } } }); box = h('div', { id: 'tr' }, cv, file); $('#over').before(box);
  B = new Board(cv, { hit, drag, drop, tap, paint: (c, V, big) => { if (!B) return; const f = busy && busy !== 'sn_lookH' ? null : PAINT[step()]; if (f) f(c, V, big); }, zoom: yes => { const b = $('#sn-whole'); if (yes && !b) { const w = btn(t('r_whole'), () => B.whole(), 'ic', 'whole'); w.id = 'sn-whole'; $('#over').prepend(w); } else if (!yes && b) b.remove(); } });
  cv.addEventListener('keydown', keys); cv.addEventListener('blur', () => { held = -1; if (B) B.ask(); }); document.addEventListener('paste', paste); box.addEventListener('dragover', e => { e.preventDefault(); box.classList.add('drop'); }); box.addEventListener('dragleave', () => box.classList.remove('drop')); box.addEventListener('drop', e => { e.preventDefault(); box.classList.remove('drop'); const f = [...e.dataTransfer.files].find(q => /^image\//.test(q.type)); if (f) open(f); });
}
const paste = e => { const f = e.clipboardData && [...e.clipboardData.files].find(q => /^image\//.test(q.type)); if (f && S.screen === 'snap' && step() === 'photo') { e.preventDefault(); open(f); } };
function show() {
  if (!A || S.screen !== 'snap' || !B) return; el.replaceChildren(); $('#over').replaceChildren(); const run = box.querySelector('.tr-run'); if (busy && !run) box.append(h('div', { cls: 'tr-run' })); else if (!busy && run) run.remove(); picture();
  if (busy) { A.head({ word: note && note.word || t(busy), sub: note ? note.sub : WORK.length ? t('sn_workS') : '' }); if (note) add(el, ...note.parts()); else if (WORK.length) add(el, steps()); const r = box.querySelector('.tr-run').style, on = !!B.pic; r.left = (on ? B.x : 16) + 'px'; r.top = (on ? B.y : B.H * 0.25) + 'px'; r.width = (on ? B.w * B.s : B.W - 32) + 'px'; r.height = (on ? B.h * B.s : B.H / 2) + 'px'; } else VIEW[step()](); A.undoButtons(); if (B.z.k > 1.02) B.on.zoom(true); B.ask();
}
/* to another step: one entry for the back button each */
function to(s) { hush(); held = -1; D.sel = -1; D.ref = ''; D.step = s; try { history.pushState({ s: 'snap', n: n() + 1, d: D.run }, ''); } catch { } D.hist[n()] = s; keep(true); show(); $('#panel').scrollTop = 0;  }
/* the photo, or before there is one, how to stand in the room: a plan of 420 × 330 cm */
function picture() { const p = P ? P.canvas : null, w = P ? P.w : 470, hh = P ? P.h : 380; if (B.pic === p && B.w === w && B.h === hh) return; B.pad = !P ? [8, 20, 8, 20] : A.wide ? [10, 12, 10, 12] : [4, 0, 8, 0]; /* on a phone the photo gets the whole width */ B.bare = !p; B.show(p, w, hh); }

/* ---------- the photo ---------- */
/* src: a file, 'example', or what the camera of the app gives (screens/cam.js): { canvas, w, h, f, ferr, up, uperr, eye, how, full } */
async function open(src, how = 'file') {
  const my = ++job; hush(); WORK = [['open', 1], ['lines', 0], ['see', 0], ['size', 0]]; busy = 'sn_work'; if (step() !== 'photo') to('photo'); else show();
  try {
    await new Promise(r => setTimeout(r, 30)); const sample = src === 'example', p = sample ? await N.example(!A.wide) : src.canvas ? src : Object.assign(await N.openPhoto(src), { full: src }); if (my !== job) return; if (Math.max(p.w, p.h) < 300 || Math.min(p.w, p.h) < 200) { busy = ''; WORK = []; show(); say(t('sn_tiny'), null, 8000); return; }
    const hist = D ? D.hist : {}, run = D && D.run; D = fresh(p); D.run = run || D.id; D.hist = hist; D.hist[n()] = 'photo'; tag(); D.example = sample; D.shot = how; D.fault = p.no || ''; if (p.no && p.no !== 'blur') D.no = p.no; fresh4 = ''; /* what the phone knew when the photo was taken */ D.tell = src.canvas ? { ferr: p.ferr, up: p.up, uperr: p.uperr, eye: p.eye, how: p.how } : null; P = p; keep(true); N.keepPic(p).catch(() => say(t('sn_notKept'), null, 9000)); if (D.no) { refuse(D.no); return; } await look(my);
  } catch (e) { if (my !== job) return; console.warn('photo', e); busy = ''; WORK = []; show(); if (/import|module/i.test(e && e.message || '')) A.lost(e); /* the app is missing a part, the photo is fine */ else say(t('sn_noPic'), null, 10000); }
}
/* No room is made out of what is none: the reason stands above the photo, with another photo as the way on, and with "go on all the same" for whoever knows better (D.sure2) */
function refuse(why) { D.no = why; D.q = null; busy = ''; WORK = []; keep(true); show();  }
/* what the nets see instead of a room. In 201 photos of rooms at hand at most 2 % is sky, trees, ground, water, and at most 29 % a person */
const OUTSIDE = new Set([1, 2, 4, 6, 9, 11, 13, 16, 20, 21, 25, 26, 29, 32, 34, 46, 48, 52, 54, 60, 61, 68, 72, 76, 80, 84, 87, 91, 94, 102, 104, 109, 113, 128, 140]);
function other4(lab) { let a = 0, b = 0, up = 0, low = 0, sky = 0; for (const l of lab) { if (l === 2) sky++; if (OUTSIDE.has(l)) a++; else if (l === 12) b++; else if (l === 5) up++; else if (l === 3 || l === 28) low++; } const n = lab.length; return sky > 0.9 * n ? '' /* nothing but one pale surface: that may be a bare wall */ : a > 0.35 * n ? 'out' : b > 0.45 * n ? 'face' : up > 0.6 * n && low < 0.01 * n ? 'little' : ''; }
/* sizes no room has: then the photo was not read, whatever the sums say */
function wild(d) { const b = bounds(d.poly), w = Math.min(b[2] - b[0], b[3] - b[1]); return w < 125 || d.h < 195 || d.h > 480 || area(d.poly) < 2.5e4 || area(d.poly) > 9e5; }
/* the steps of the work, each with a mark when it is really done */
const steps = () => h('ul', { cls: 'sn-steps', role: 'status' }, WORK.map(([k, v]) => h('li', { cls: v > 1 ? 'did' : v ? 'now' : '' }, h('i', null, v > 1 ? icon('check') : null), t('sn_w_' + k)))), work = (k, v) => { const q = WORK.find(w => w[0] === k); if (!q || q[1] === v) return; q[1] = v; const u = el && el.querySelector('.sn-steps'); if (u && !note) u.replaceWith(steps()); };
/* A guessed box can be adjusted, but it never becomes a result without review. */
async function look(my) {
  pending = null; delete D.checked;
  E = made = null; lateJob = null; lastPlus = {}; lastLines = null; note = null; only = ''; busy = 'sn_work'; if (!WORK.length) WORK = [['open', 1], ['lines', 0], ['see', 0], ['size', 0]]; show(); work('open', 2); work('lines', 1); const lines = N.read(P).then(r => { if (my === job) work('lines', 2); return r; }).catch(e => { console.warn('read', e); return null; }); if (!D.example) work('see', 1); else { WORK = WORK.filter(w => w[0] !== 'see'); show(); }
  const w = D.example ? null : await seeing(my), a4 = w ? lines.then(q => sheet(w, q)) : null, r = await lines; if (my !== job) return; const no = w && !D.sure2 ? other4(w.lab) : ''; if (no) { refuse(no); return; } if (w) work('see', 2); else if (!D.example) { WORK = WORK.filter(q => q[0] !== 'see'); show(); } work('size', 1);
  if (w) { let z = null; let plus = {}; try { const s = await a4; if (my !== job) return; z = await N.more(P, 'room', { ...w, ...plus = (s ? { sheet: s, /* a sheet that lies on the floor also shows which way is up */ ...(s.up && !w.up ? { up: s.up, uperr: Math.max(0.3, s.uperr || 0) } : {}) } : {}) }); } catch (e) { console.warn('room', e); } if (my !== job) return; if (z && z.ok && !D.sure2 && (z.scale && z.scale.by) !== 'typed' && (z.close && D.fault === 'blur' || wild(z.draft))) { refuse(D.fault === 'blur' ? 'blur' : 'little'); return; } E = z && z.ok && z.corr ? { ...w, corr: z.corr } : w; lastPlus = plus; lastLines = r; if (z && z.ok) { done(...reading(z, E, r, { items: [], later: pieces(E, plus, z.draft.items), sharp: second(E, plus, r) })); return; } }
  /* only the lines */ if (r && r.q) Object.assign(D, { q: r.q, rows: r.rows, sup: r.sup, sure: r.sure, ways: [r.q, ...r.more], lost: false }); else { const f = P.f || G.F0, tall = P.h > P.w; Object.assign(D, { q: [Math.log(f), tall ? 0.5 : 0, -0.07, 0, Math.log(1.3), Math.log(tall ? 1.5 : 1.3), Math.log(0.86), Math.log(tall ? 2.3 : 3.5 * f)], rows: [], sup: {}, sure: 0, ways: [], lost: true }); } D.pins = []; D.way = 0; D.unit = D.unit0 = 0; D.by = 'guess'; D.H = D.lost ? [] : null; D.hq = D.q; D.back = { kind: '', g: 150, a: 0 };
  if (D.example) await build(my);
  else review();
}
/** a room that the nets have read → what done() takes: the draft, the view, the word of doubt. The page keeps what it needs for the corners by hand */
function reading(z, w, r, more) {
    const b = bounds(z.draft.poly), rel = doubt(z.draft.sides); Object.assign(D, { q: z.q, rows: z.rows, sup: {}, sure: z.bad < 0.1 ? 0.9 : 0, ways: [z.q, ...(r && r.q ? [r.q] : [])], way: 0, pins: [], lost: false, H: doors(z), hq: z.q, unit: z.unit, unit0: z.unit, uerr: rel, by: source(z.scale && z.scale.by), /* what lies behind the lens, as the sums took it */ back: { kind: 'more', g: Math.max(20, Math.round(b[3] - z.at[1])), a: 0 } });
    const v = view(); if (!v.L || !v.R) D.back.a = Math.max(BEHIND[0], Math.round(!v.L ? z.at[0] : b[2] - z.at[0])); return [{ ...z.draft, cam: G.camera(z.q, z.unit, z.at, P.w, P.h), looked: true, floor: z.floor, ...more }, z.view || viewFrom({ q: z.q, unit: z.unit, at: z.at, poly: z.draft.poly, top: z.draft.h, w: P.w, h: P.h, rel }, w), D.fault === 'dark' || D.fault === 'blur' ? D.fault : z.close ? 'close' : z.bad >= 0.1 ? 'bad' : z.scale && z.scale.odd ? 'odd' : ''];
}
/* The second look at the same photo (js/big.js): a net ten times as large tells the distances once more, and the room is read anew with them. Names, lines and the frames of the furniture stay.
   → for screens/got.js, which offers it: { big(): the net's page side, run({ progress(what, 0…1), signal }) → the new draft } */
function second(w, plus, r) {
  const p = P, me = D; return { big: () => import('../big.js').then(m => m.big), run: async ({ progress, signal }) => {
    const { big } = await import('../big.js'), S1 = Math.max(p.w, p.h); if (!await big.kept()) await big.fetch({ signal, progress: v => progress('load', v) }); progress('work', 0);
    const d = await big.look(p.canvas, { f: p.f ? p.f * S1 / p.w : undefined, signal, progress: v => progress('work', v * 0.97) }), all = { ...w, ...plus, ...(E && E.boxes ? { boxes: E.boxes, pix: E.pix } : {}), dep: d.dep, dw: d.dw, dh: d.dh, sharp: true };
    try { const z = await N.more(p, 'room', all); if (P !== p || D !== me) throw Object.assign(new Error('another photo'), { why: 'stop' }); if (!z || !z.ok || wild(z.draft)) throw Object.assign(new Error('no room'), { why: 'same' });
      E = all; const [q, v, word] = reading(z, all, r, {}); made = { q: D.q }; keep(true); return { ...q, photo: p.canvas, view: v, doubt: word, shot: D.shot, trust: { by: D.by, err: D.uerr }, exact: true }; } finally { if (S.screen !== 'snap') N.rest(); }
  } };
}
/* what the scale alone leaves in doubt, in parts: the whole doubt of the longest wall less its own */
const doubt = L => { const s = L.filter(s => s.err > 0).sort((a, b) => b.cm - a.cm)[0]; return s ? Math.max(0.004, Math.sqrt(Math.max(0, s.err ** 2 - s.own ** 2)) / s.cm) : 0.004; };
/* an A4 sheet lying in the photo is the best measure there is without a camera that measures (js/sheet.js) → what it found, or null */
const sheet = (w, r) => import('../sheet.js').then(m => m.find(P, { lab: w.lab, dep: w.dep, dw: w.dw, dh: w.dh, q: r && r.q || undefined })).catch(e => { if (!e || e.why !== 'stop') console.warn('sheet', e); return null; });
/* a small copy of the photo in dots, for the colours of the things (js/things.js) */
function small(pic, most = 400) { const k = Math.min(1, most / Math.max(pic.width, pic.height)), c = document.createElement('canvas'); c.width = Math.round(pic.width * k); c.height = Math.round(pic.height * k); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(pic, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height); c.width = c.height = 1; return { data: d.data, w: d.width, h: d.height }; }
/* → { lab, dep, … } or null. The first time the nets have to be loaded: with mobile data only after a yes, and it also works without them, only less well */
async function seeing(my, quiet) {
  const way = halt = new AbortController(), here = () => my === job && !way.signal.aborted; try {
    const b = await N.nets(); if (!b.able()) return null; const mb = await b.size(undefined, 'boxes'), n = Math.max(1, Math.round(mb)); if (!here() || quiet && mb > 1) return null;
    if (mb > 1) {
      if (!modelsAllowed() && !await new Promise(r => { way.signal.addEventListener('abort', () => r(false)); note = { word: t('sn_getH', { n }), sub: t('sn_getS'), parts: () => [foot(btn(t('sn_hand'), () => r(false), 'soft'), btn(t('sn_load'), () => { allowModels(); r(true); }, 'main'))] }; show(); })) { note = null; only = 'hand'; return null; } if (!here()) return null;
      const bar = h('progress', { cls: 'sn-bar', max: '1', value: '0', 'aria-label': t('sn_get', { n }) }); note = { word: t('sn_get', { n }), sub: t('sn_getS'), parts: () => [bar, h('div', { cls: 'links' }, btn(t('sn_hand'), () => way.abort(), 'text'))] }; show(); let last = performance.now(), still = false; const t0 = last, eye = setInterval(() => { if (performance.now() - last > (window.STILL || 25000)) { still = true; way.abort(); } }, 500);
      try { await b.start({ skip: 'boxes', signal: way.signal, progress: v => { last = performance.now(); bar.value = v; const s = (last - t0) / 1000, left = v > 0.02 && s > 4 ? s / v * (1 - v) : 0; if (left > 8 && note && S.screen === 'snap') { const e = $('#sub'), w = t('sn_left', { t: left > 90 ? t('sn_min', { n: Math.round(left / 60) }) : t('sn_sec', { n: Math.ceil(left / 10) * 10 }) }); if (e && e.textContent !== w) e.textContent = w; } } }); } catch (e) { if (still) throw Object.assign(new Error('stands still'), { why: 'net' }); throw e; } finally { clearInterval(eye); } if (!here()) return null;
    }
    note = null; if (busy) show(); const S1 = Math.max(P.w, P.h), w = await b.look(P.canvas, { f: P.f ? P.f * S1 / P.w : undefined, fine: true, boxes: false, signal: way.signal }), T = D.tell || {}; return here() ? { lab: w.lab, W: 512, H: 512, dep: w.dep, dw: w.dw, dh: w.dh, w: P.w, h: P.h, f: P.f, f0: P.f || 0.77, ...(w.box ? { boxes: w.box, pix: small(P.canvas) } : {}), ...(T.up ? { up: T.up, uperr: T.uperr } : {}), ...(T.eye ? { eye: T.eye } : {}), ...(T.ferr ? { ferr: T.ferr } : {}) } : null;
  } catch (e) { if (e && e.why !== 'stop') { console.warn('nets', e); if (e.why === 'net') only = 'net'; } else only = 'hand'; return null; } finally { if (halt === way) halt = null; if (my === job) note = null; }
}
/* The furniture comes after the room: the finder looks at the photo while the person already looks at the walls. → Promise of the things for screens/got.js (come). The room is read once more with the frames, which takes less than a second and gives the same walls */
let late = 0, lateJob = null, lastPlus = {}, lastLines = null;
function pieces(w, extra, old) {
  const p = P; late++;
  const run = (async () => { try { const b = await N.nets(), q = await b.look(p.canvas, { just: 'boxes' }); if (P !== p) return []; if (!q.box) return old; const all = { ...w, ...extra, ...(E && E.corr ? { corr: E.corr } : {}), boxes: q.box || [], pix: small(p.canvas) }; if (E === w || E && E.lab === w.lab) E = all; const r = await N.more(p, 'room', all); return P === p && r && r.ok ? r.draft.items : old; } catch (e) { if (!e || e.why !== 'stop') console.warn('things', e); return old; } finally { if (!--late && S.screen !== 'snap') { N.blink(); N.rest(); } } })();
  lateJob = { p, run };
  return run;
}
/* while somebody looks for the best corner the nets are fetched and made ready, so that the photo does not wait for them */
let woken = false; const wakeNets = () => { if (woken || !modelsAllowed()) return; woken = true; N.nets().then(async b => { if (!b.able()) return; await b.start({ skip: 'boxes' }); await b.ahead('boxes'); }).catch(() => { woken = false; }); };
/* doors and windows of the finished room on the walls of the box, for whoever wants to change them on the photo */
function doors(z) {
  const b = z.draft, X = b.poly.map(p => p[0]), Y = b.poly.map(p => p[1]), k = z.unit; if (b.poly.length !== 4) return null; const dep = Math.max(...Y), W = Math.max(...X); void W;
  return b.openings.filter(o => o.wall !== 2).map(o => { const side = { 0: 'B', 1: 'R', 3: 'L' }[o.wall], u0 = side === 'B' ? (o.at - z.at[0]) / k : side === 'R' ? (o.at - z.at[1]) / k : (dep - o.at - o.w - z.at[1]) / k; return { side, kind: o.kind, u0, u1: u0 + o.w / k, y0: o.sill / k - 1, y1: (o.sill + o.h) / k - 1, on: true }; });
}
/* the room goes to the result page. made: the box it was made of, so that nobody who only had a look at the corners loses what was changed there since */
function done(d, v, doubt) {
  if (!D.example && !reviewed()) {
    pending = {key:JSON.stringify(D.q), id:D.id, d,v,doubt}; review(); return;
  }
  pending = null;
  D.done = true; D.last = ''; busy = ''; WORK = []; made = { q: D.q }; keep(true); A.got({ ...d, photo: P.canvas, view: v, doubt, noGeometry: !!D.lost, illustrative: !!D.example, shot: D.shot, trust: { by: Object.values(D.refs).some(r => r && r.cm) ? 'typed' : D.by, err: D.uerr } }); }
/* the room out of the box as it stands now: after a hand has put the corners right, and when only lines were found */
async function build(my, hand) {
  if (!D.H) { try { const r = await N.more(P, 'holes', { q: D.q }); if (my !== job) return; list(r); } catch (e) { console.warn('holes', e); D.H = []; D.hq = D.q; } if (my !== job) return; } else if (hand && D.hq && !same(D.hq, D.q)) carry();
  if (!D.back.kind) { D.back = { kind: 'wall', g: 150, a: 0 }; const v = least(); if (v && v.cm > BEHIND[0] + 25) D.back.a = Math.round(v.cm * 1.12); }
  const [o, z] = measure(); o.scale = z.by.slice().sort((a, b) => b.part - a.part)[0].kind; const d = G.draft(o, z, P.canvas), w0 = view(); let net = E;
  if (D.lost) { d.sides.forEach(s => { s.seen = false; s.own = Math.max(s.cm * 0.5, 50); s.err = Math.max(s.cm * 0.5, 50); }); d.herr = Math.max(d.h * 0.3, 50); d.hown = d.herr; d.openings = []; d.items = []; }
  /* a wall that goes on outside the photo is a guess, as long as the person has not said what was behind */ else if (!D.back.own) d.sides.forEach((s, i) => { if (i % 2 === 0 && w0.L && w0.R) return; s.seen = false; s.own = Math.max(s.own, 0.28 * s.cm); s.err = Math.hypot(s.own, s.cm * z.uerr); });
  /* the furniture, on the walls as they are now */ if (!D.example && !D.lost) try { net = E = E || (hand ? await seeing(my, true) : null); if (my !== job) return; const r = E && await N.more(P, 'room', { ...E, box: D.q, unit: z.unit, behind: Math.max(0.2, (z.D - z.d) / z.unit) }); if (r && r.ok) { const x = d.cam.eye[0] - r.at[0], y = d.cam.eye[2] - r.at[1]; d.items = r.draft.items.map(i => ({ ...i, x: i.x + x, y: i.y + y })); d.looked = true; }
    if (E) {
      d.sharp = second(E, lastPlus, lastLines);
      if (!E.boxes) {
        const pNow = P, qBox = D.q.slice(), unitNow = z.unit, behindNow = Math.max(0.2, (z.D - z.d) / z.unit), baseItems = d.items;
        late++;
        d.later = (async () => {
          try {
            if (lateJob && lateJob.p === pNow) await lateJob.run;
            else { const b = await N.nets(), q = await b.look(pNow.canvas, { just: 'boxes' }); if (P === pNow && q && q.box) E = { ...E, boxes: q.box, pix: small(pNow.canvas) }; }
            if (P !== pNow || !E || !E.boxes) return baseItems;
            const r2 = await N.more(pNow, 'room', { ...E, box: qBox, unit: unitNow, behind: behindNow });
            if (P !== pNow || !r2 || !r2.ok) return baseItems;
            const x2 = d.cam.eye[0] - r2.at[0], y2 = d.cam.eye[2] - r2.at[1];
            return r2.draft.items.map(i => ({ ...i, x: i.x + x2, y: i.y + y2 }));
          } catch (e) { if (!e || e.why !== 'stop') console.warn('things', e); return baseItems; }
          finally { if (!--late && S.screen !== 'snap') { N.blink(); N.rest(); } }
        })();
      }
    }
  } catch (e) { console.warn('things', e); } if (my !== job) return;
  D.unit = D.unit0 = z.unit; D.uerr = z.uerr; if (D.lost) d.looked = true; done(d, viewFrom({ q: D.q, unit: z.unit, at: [z.a, z.d], poly: d.poly, top: d.h, w: P.w, h: P.h, rel: z.uerr }, net), D.lost ? 'lost' : hand ? '' : only ? only : D.example || D.sure >= 0.45 ? '' : 'bad');
}
const same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-4), byHand = () => { if (!reviewed()) { review(); return; } const my = ++job; WORK = [['size', 1]]; busy = 'sn_work'; show(); build(my, true); };
/* after a sleep: the kept photo comes back */
async function wake() {
  const my = ++job, s = step(); busy = 'sn_opening'; show();
  try { const p = await N.readPic(); if (my !== job) return; P = p; D.w = p.w; D.h = p.h; if (!D.q && !D.no) { await look(my); return; } busy = ''; show(); } catch (e) { if (my !== job) return; console.warn('wake', e); busy = ''; D = null; N.dropDraft(); show(); if (s !== 'photo') say(t('sn_noPic'), null, 9000); }
}
/* the camera of the app itself (screens/cam.js) knows how the phone is held and how high; where it is missing or refuses, the phone's own camera */
function shoot() {
  const cam = camera(); if (!cam) { choose(true); return; } const my = ++job, here = () => my === job && S.screen === 'snap';
  try { cam.open({ done: (p, more) => { if (here()) took(p, more); }, cancel: o => { if (!here()) return; if (o && o.pick) choose(); else show(); } }); } catch (e) { console.warn('camera', e); lose(); choose(true); }
}
/* photos of the app's own camera. Several that belong together, or one with what the camera saw around it, are one room already; else the photo goes the way of every photo */
/* no room that somebody furnishes: over 90 square metres, under two and a half, or a wall longer than 16 metres */
const strange = d => { const P = d.poly, n = P.length; let a = 0, far = 0; P.forEach((p, k) => { const q = P[(k + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; far = Math.max(far, Math.hypot(q[0] - p[0], q[1] - p[1])); }); a = Math.abs(a) / 2e4; return a > 90 || a < 2.5 || far > 1600; };
async function took(p, more = {}) {
  let r = more.draft ? more : null; if (!r && more.join) { const my = ++job; WORK = [['open', 2], ['lines', 1], ['size', 0]]; busy = 'sn_work'; if (step() !== 'photo') to('photo'); else show(); try { r = await more.join(); } catch (e) { console.warn('join', e); } if (my !== job || S.screen !== 'snap') return; }
  const d = r && r.draft, v = d && (d.view || r.views && r.views[0]); if (!d) { open(p, 'cam'); return; } job++; busy = ''; WORK = []; D = P = null; N.dropDraft(); A.got({ ...d, how: 'round', shot: 'cam', photo: p.canvas, view: v || null, round: r.round, later: r.later, doubt: strange(d) ? 'odd' : '', trust: { by: source(d.scale), err: doubt(d.sides) }, looked: true });
}
const choose = shoot => { shot = shoot; if (shoot) file.setAttribute('capture', 'environment'); else file.removeAttribute('capture'); file.click(); };
/* gone means gone at once, also from the result page and also when the app is closed the next second; the way back puts the photo in the store again */
function forget() { const d = D, p = P, res = d.done ? import('./got.js').then(m => m.wipe()).catch(() => null) : Promise.resolve(); D = P = null; N.dropDraft(); N.dropPic(); show(); say(t('sn_forgot'), [t('sn_back'), () => { job++; busy = ''; D = d; P = p; keep(true); if (p) N.keepPic(p).catch(() => say(t('sn_notKept'), null, 9000)); res.then(f => f && f()); show(); }], 8000); }
/* from the result page: nothing of the photo stays in this page either, so that the way back cannot write it down again */
export function wipe() { clearTimeout(timer); timer = 0; job++; D = P = E = made = null; lateJob = null; lastPlus = {}; lastLines = null; N.dropDraft(); return N.dropPic(); }

/* ---------- the box ---------- */
/* How much of each edge the photo shows, for the box as it stands: what the reader said, or else asked once for this very box. null while that is on its way */
let seen = null, asking = '', retag = null;
const supNow = () => { if (!D || !D.q) return null; if (D.sup && Object.keys(D.sup).length) return D.sup; const k = JSON.stringify(D.q); if (seen && seen.key === k) return seen.sup; if (asking !== k && P && !D.lost) { asking = k; const p = P; N.more(P, 'support', { q: D.q }).catch(e => { console.warn('support', e); return {}; }).then(sup => { if (asking === k) asking = ''; if (!D || P !== p || JSON.stringify(D.q) !== k) return; seen = { key: k, sup }; if (retag) retag(); if (B) B.ask(); }); } return null; };
const sures = () => D.lost ? [0, 1, 2, 3].map(() => ({ level: 'guess', sure: 0 })) : sureOf(D.q, supNow(), ...half(), D.pins);
/* moves to another box in a quarter of a second */
function glide(q) { delete D.checked; cancelAnimationFrame(ease); const a = D.q, t0 = performance.now(); D.q = q; if (A.calm || a.every((v, i) => Math.abs(v - q[i]) < 0.003)) { live = null; B.ask(); return; } const go = () => { const k = clamp((performance.now() - t0) / 240, 0, 1), e = k * (2 - k); live = k < 1 ? a.map((v, i) => v + (q[i] - v) * e) : null; if (B) B.ask(); if (live) ease = requestAnimationFrame(go); }; go(); }
/* what the person put right stays; everything else is looked for anew around it */
async function again() {
  const my = ++tick, q = D.q, pins = D.pins.map(({ e, k, p }) => ({ e, k, p })); let r = null; try { r = await N.more(P, 'again', { q, pins }); } catch (e) { console.warn('again', e); } if (my !== tick || !r || !D || step() !== 'box' || B.held) return; const T = G.turn(r.q), off = pins.some(k => { if (k.e) { const l = G.line(r.q, k.e, T); return Math.abs(l[0] * k.p[0] + l[1] * k.p[1] + l[2]) > 0.008; } const c = G.corner(r.q, k.k[0], k.k[1], T); return !c || Math.hypot(c[0] - k.p[0], c[1] - k.p[1]) > 0.01; }); if (off || r.q.some(v => !isFinite(v))) return; D.rows = r.rows; D.sup = r.sup; glide(r.q); keep(); show();
}
async function other() { mark(); D.way = (D.way + 1) % D.ways.length; D.pins = []; D.sup = {}; glide(D.ways[D.way]); keep(); show(); const my = ++tick; try { const r = await N.more(P, 'near', { q: D.q }); if (my !== tick || !D || step() !== 'box' || B.held) return; D.rows = r.rows; D.sup = r.sup; glide(r.q); keep(); show(); } catch (e) { console.warn('near', e); } }

/* ---------- doors and windows ---------- */
const flat = (side, u, y, q = D.q) => { const b = G.box(q); return side === 'B' ? [u, y, -b.d] : [side === 'L' ? -b.a : b.b, y, u]; }, spot = (o, u, y) => { const p = G.see(D.q, ...flat(o.side, u, y)); return p && xy(p); }, along = (side, x, y) => { const p = G.onSide(D.q, side, ...uv(x, y)); return p && [side === 'B' ? p[0] : p[2], p[1]]; }, ends = side => { const b = G.box(D.q); return side === 'B' ? [-b.a, b.b] : [-b.d, 0.6]; };
const floorBound = o => o.kind !== 'window', pane = o => [[o.u0, o.y1], [o.u1, o.y1], [o.u1, o.y0], [o.u0, o.y0]].map(p => spot(o, ...p));
/* the rectangles that the lines allow, as doors and windows */
function list(r) { D.H = r ? r.list.map(o => ({ side: o.side, kind: !o.door ? 'window' : o.u1 - o.u0 > 0.82 ? 'balcony' : 'door', u0: o.u0, u1: o.u1, y0: o.y0, y1: o.y1, on: o.sure > 0.5 })) : []; D.lines = r ? r.lines : {}; D.hq = D.q; }
async function seek() { const my = ++job; busy = 'sn_lookH'; show(); let r = null; try { r = await N.more(P, 'holes', { q: D.q }); } catch (e) { console.warn('holes', e); } if (my !== job) return; list(r); busy = ''; keep(true); show();
}
/* the corners were pulled again: what the person had set stays where it is in the picture */
function carry() { const a = D.hq; D.H = D.H.map(o => { const w = floorBound(o), p = G.see(a, ...flat(o.side, o.u0, o.y1, a)), q = G.see(a, ...flat(o.side, o.u1, w ? o.y1 : o.y0, a)); const i = p && G.onSide(D.q, o.side, ...p), j = q && G.onSide(D.q, o.side, ...q), k = o.side === 'B' ? 0 : 2; return i && j && j[k] - i[k] > 0.15 ? { ...o, u0: i[k], u1: j[k], y1: i[1], y0: w ? -1 : j[1] } : null; }).filter(Boolean); D.hq = D.q; }
function hang(kind) { const v = view(), c = G.hit(D.q, 0, 0.02), side = 'LRB'.includes(c[0]) ? c[0] : v.B ? 'B' : v.R ? 'R' : 'L', at = 'LRB'.includes(c[0]) ? (side === 'B' ? c[1] : c[3]) : side === 'B' ? 0 : -G.box(D.q).d / 2, [lo, hi] = ends(side), w = kind === 'door' ? 0.56 : 0.85, u = clamp(at - w / 2, lo, Math.max(lo, hi - w)), top = Math.min(kind === 'door' ? 0.42 : 0.5, G.box(D.q).c - 0.03); mark(); D.H.push({ side, kind, u0: u, u1: Math.min(hi, u + w), y0: kind === 'door' ? -1 : -0.35, y1: top, on: true }); D.sel = D.H.length - 1; keep(); show(); }
const near = (L, v, r) => { let b = v, m = r; for (const x of L || []) if (Math.abs(x - v) < m) { m = Math.abs(x - v); b = x; } return b; };

/* ---------- centimetres ---------- */
function refs() { const L = [], R = D.refs, put = (k, more = {}) => { const r = R[k], own = r && r.cm; L.push({ kind: k, cm: own ? r.cm : USUAL[k][0], err: own ? KNOWN[k] : USUAL[k][1], own: !!own, ...more }); }; put('phone'); if (D.unit && !L[0].own) { L[0].cm = D.unit; L[0].err = D.unit * Math.max(0.004, D.uerr / 1.65); } else if (!L[0].own && D.tell && D.tell.eye) { L[0].cm = D.tell.eye.cm; L[0].err = Math.max(0.5, D.tell.eye.err); } if (view().C && !D.unit || R.height && R.height.cm) put('height'); const d = R.door || D.H && D.H.filter(o => o.on && o.kind === 'door').map(o => ({ side: o.side, p: G.see(D.q, ...flat(o.side, (o.u0 + o.u1) / 2, o.y1)) })).find(o => o.p); if (d && (!D.unit || R.door && R.door.cm)) put('door', { side: d.side, p: d.p }); if (R.a4 && R.a4.cm) put('a4', { p: R.a4.p, r: R.a4.r }); if (R.wall && R.wall.cm) put('wall', { id: R.wall.id }); return L; }
function setup() { const own = k => D.pins.some(p => p.id === 'e' + k || p.id === 'k' + k[1] + (k[0] === 'C' ? 1 : 0) || k[1] === 'B' && p.k && p.k[1] === (k[0] === 'C' ? 1 : 0) || k[0] === 'V' && p.k && (p.k[0] < 0 ? 'L' : 'R') === k[1]), sure = {}; for (const k of G.EDGES) sure[k] = own(k) || !D.sup || D.sup[k] === undefined || D.sup[k] > 0.3; const [hx, hy] = half(), more = D.back.kind === 'more'; return { q: D.q, hx, hy, lens: G.LENS(D.f), rows: D.rows, sure, refs: refs(), back: { g: more ? D.back.g : BEHIND[0], gerr: more ? D.back.g * 0.12 + 6 : BEHIND[1], a: D.back.a || BEHIND[0], aerr: D.back.a ? D.back.a * 0.2 + 6 : BEHIND[1] }, holes: (D.H || []).filter(o => o.on) }; }
const measure = () => { const o = setup(), k = JSON.stringify([o.q, o.refs, o.back]); if (k !== zKey) { Z = G.sizes(o); zKey = k; } return [o, Z]; };
/* a side wall that is not in the picture is at least as far away as the wall in front is seen to go on */
function least() { const v = view(), side = !v.L ? -1 : !v.R ? 1 : 0; if (!side) return null; const [hx] = half(), k = measure()[1].unit; let m = 0; for (const y of [-0.3, 0, 0.3]) { const p = G.onSide(D.q, 'B', side * hx, y * hx); if (p) m = Math.max(m, p[0] * side); } return { side, cm: Math.round(Math.max(BEHIND[0], m * k + 5)) }; }

/* ---------- the questions ---------- */
const touch = () => matchMedia('(pointer: coarse)').matches, foot = (...k) => h('div', { cls: 'foot tr-foot2' }, k), links = (...k) => h('div', { cls: 'links' }, k), wide = (label, small, click, on) => { const b = h('button', { type: 'button', cls: 'b soft sn-big' + (on ? ' on' : ''), on: { click } }, h('span', null, label), h('small', null, small)); b.setAttribute('aria-pressed', !!on); return b; };
const VIEW = {
  photo() {
    const has = !!D; if (has && !P) { wake(); return; } if (has && D.no) { const T = touch(); if (T) load(); A.head({ word: t('sn_no_' + D.no), sub: t('sn_noS_' + D.no) }); add(el, h('p',{cls:'accuracy'},t('unknownWall')),btn(t('manualSize'),()=>A.go('size'),'soft'),h('div', { cls: 'foot sn-go' }, btn(t(T ? 'sn_shoot' : 'sn_choose'), () => T ? shoot() : choose(), 'main', T ? 'camera' : 'picture'), T ? btn(t('sn_mine2'), () => choose(), 'soft', 'picture') : null), D.no === 'cut' ? null : links(btn(t('sn_anyway'), () => { D.no = ''; D.sure2 = true; look(++job); }, 'text'))); return; } if (has && !D.q) { look(++job); return; } if (has) { A.head({ word: t('sn_h1'), sub: t(D.done ? 'sn_s1d' : 'sn_s1') });
      add(el, foot(btn(t('sn_other'), () => { D = P = null; N.dropDraft(); show(); }, 'soft'), btn(t(D.done ? 'sn_see' : 'sn_go'), () => D.done ? A.go('got') : to('box'), 'main')), links(btn(t('sn_forget'), forget, 'text'))); return; }
    const T = touch(); if (T) load(); wakeNets(); const own = T && !noOwn; if (T && !asked) { asked = true; load().then(m => { if (!m) { noOwn = true; if (S.screen === 'snap' && !D && !busy) show(); } }); } A.head({ word: t(own ? 'sn_h0m' : 'sn_h0'), sub: t(fresh4 === 'sheet' ? 'sn_s0a' : own ? 'sn_s0m' : 'sn_s0') });
    add(el, h('div', { cls: 'foot sn-go' }, btn(t(own ? 'sn_start' : T ? 'sn_shoot' : 'sn_choose'), () => T ? shoot() : choose(), 'main', T ? 'camera' : 'picture'), T ? btn(t('sn_mine'), () => choose(), 'soft', 'picture') : null), links(btn(t('sn_example'), () => open('example'), 'text')), h('p', { cls: 'hint sn-calm' }, t(T ? 'sn_stay' : 'sn_drop')));
  },
  box() {
    const good = !D.lost && (D.pins.length || D.sure >= 0.45); A.head({ word: t(good ? 'sn_h2' : 'sn_h2b'), sub: t(good ? 'sn_s2' : D.lost ? 'sn_s2c' : 'sn_s2b') });
    if (!good) A.head({word:t('wallsUnknown'),sub:t('unknownWall')});
    const key = JSON.stringify(D.q), checked = new Set(), T = G.turn(D.q);
    const points = [[-1,1],[1,1],[1,0],[-1,0]].map(([a,b])=>G.corner(D.q,a,b,T));
    const valid = () => !D.lost && key === JSON.stringify(D.q) && fourCorners(points,checked);
    const next = btn(t('next'), () => {
      if (!valid()) { show(); return; }
      D.checked = key;
      if (pending?.key === key && pending.id === D.id) done(pending.d,pending.v,pending.doubt);
      else if (made && D.done && same(made.q,D.q)) A.go('got');
      else byHand();
    },'main');
    next.disabled = true;
    /* beside each corner: how well the photo itself shows it */
    const tags = points.map((p,i) => h('small',{cls:'sn-sure',id:'sn-sure'+i})), first = h('p',{cls:'hint sn-first',role:'status'});
    retag = () => { if (!D || step() !== 'box' || !tags[0].isConnected) return; const L = sures(); tags.forEach((e,i) => { e.className = 'sn-sure ' + L[i].level; e.textContent = L[i].level === 'wait' ? '' : t('sn_c_' + L[i].level); }); const w = weak(L); first.textContent = L.some(c => c.level === 'wait') ? '' : D.lost ? '' : w.length ? t('sn_c_first', { list: w.map(i => t('corner' + i)).join(', ') }) : t('sn_c_all'); };
    const checks = points.map((p,i) => h('div',{cls:'sn-corner'},h('label',null,h('input',{type:'checkbox',disabled:!!D.lost,'aria-describedby':'sn-sure'+i,on:{change(e){
      if (key !== JSON.stringify(D.q)) { show(); return; }
      if (e.target.checked) checked.add(i); else checked.delete(i);
      next.disabled = !valid();
    }}}),' ',t('corner'+i)),tags[i]));
    /* a photo that went through a chat app has lost what the camera wrote about its lens: the sizes are less sure, and the person can do something about it */
    add(el, h('p',{cls:'accuracy'},t('previewSize')), !D.f && !D.example && D.shot === 'file' ? h('p',{cls:'hint sn-nolens'},t('sn_nolens')) : null, first,
      h('fieldset',{cls:'sn-check'},h('legend',null,t('four')),checks),
      foot(D.ways.length > 1 ? btn(t('sn_try'), other, 'soft') : null, next),
      links(btn(t('manualSize'),()=>A.go('size'),'text'),btn(t('sn_chain'),()=>{
        if (!valid()) { say(t('four')); return; }
        D.checked=key; pending=null;
        if (D.H && !same(D.hq || D.q, D.q)) { if (D.u.holes && D.u.holes.back.length) carry(); else D.H = null; } to('holes');
      },'text')));
    retag();
  },
  holes() {
    if (!D.H) { seek(); return; } const o = D.H[D.sel]; if (o) {
      const b = kind => { const q = btn(kind ? thing(kind) : t('sn_none'), () => { mark(); if (!kind) { D.H.splice(D.sel, 1); D.sel = -1; } else { if (kind === 'window' && floorBound(o)) o.y0 = -0.36; if (kind !== 'window') o.y0 = -1; o.kind = kind; } keep(); show(); }, 'soft' + (kind === o.kind ? ' on' : '')); q.setAttribute('aria-pressed', kind === o.kind); return q; };
      A.head({ word: t('sn_h3o'), sub: t('sn_s3o') }); add(el, h('div', { cls: 'tr-open' }, ['door', 'window', 'balcony', 'opening', ''].map(b), btn(t('sn_fine'), () => { D.sel = -1; keep(); show(); }, 'main'))); return;
    }
    A.head({ word: t('sn_h3'), sub: t(D.H.length ? 'sn_s3' : 'sn_s3n') }); add(el, h('div', { cls: 'row' }, btn(t('sn_addD'), () => hang('door'), 'soft', 'plus'), btn(t('sn_addW'), () => hang('window'), 'soft', 'plus')), foot(btn(t('sn_next'), () => to('back'), 'main')));
    /* the same for a screen reader */ if (D.H.length) add(el, h('ul', { cls: 'vh' }, D.H.map((q, i) => { const b = h('button', { type: 'button', on: { click: () => { mark(); q.on = true; D.sel = i; keep(); show(); } } }, t('sn_hole', { kind: thing(q.kind), n: 'LBR'.indexOf(q.side) + 1 })); b.setAttribute('aria-pressed', q.on); return h('li', null, b); })));
  },
  back() {
    const v = least(), k = D.back.kind, more = k === 'more', ask = v && (more || v.cm > BEHIND[0] + 25); if (v && ask && D.back.a < v.cm) D.back.a = Math.round(v.cm * 1.12); if (!v || !ask) D.back.a = 0; A.head({ word: t('sn_h4'), sub: t(ask && k ? 'sn_side' : 'sn_s4') });
    const pick = kind => { mark(); D.back.kind = kind; D.back.own = true; keep(); if (kind === 'wall' && !ask) to('size'); else show(); }, num = (key, id, label) => { const b = tapeBox({ id, label: t(label), value: D.back[key], metres: true, min: key === 'a' ? v.cm : 20, max: 1200, start: mark, on: x => { D.back[key] = x; keep(); }, end: unmark }); return b.el; };
    add(el, h('div', { cls: 'sn-two' }, wide(t('sn_wall'), t('sn_wallS'), () => pick('wall'), k === 'wall'), wide(t('sn_more'), t('sn_moreS'), () => pick('more'), more)), k && (more || ask) ? h('div', { cls: 'pair' }, more ? num('g', 'sn-g', 'sn_behind') : null, ask ? num('a', 'sn-a', v.side < 0 ? 'sn_leftOf' : 'sn_rightOf') : null) : null, k ? foot(btn(t('sn_next'), () => to('size'), 'main')) : h('p', { cls: 'hint' }, t('sn_shape')));
  },
  size() {
    const [, z] = measure(), k = D.ref, R = D.refs; if (k) { known(k); return; } sum(z); const v = view(), top = z.by.slice().sort((a, b) => b.part - a.part)[0], has = c => R[c] && R[c].cm, name = { door: 'sn_door', height: 'sn_height', a4: 'sn_a4', wall: 'sn_one', phone: 'sn_phone' }, chip = c => { const b = btn(has(c) && c !== 'a4' ? t('sn_has', { what: t(name[c]), v: c === 'wall' || c === 'height' ? metres(R[c].cm) : len(R[c].cm) }) : t(name[c]), () => begin(c), 'soft' + (has(c) ? ' on' : ''), has(c) ? 'check' : null); b.setAttribute('aria-pressed', !!has(c)); b.id = 'sn-r-' + c; return b; };
    add(el, h('p', { cls: 'hint' + (z.far ? '' : ' sn-hint') }, z.far ? t('sn_far') : told('sn_by' + top.kind, { v: top.kind === 'height' || top.kind === 'wall' ? long(top.cm) : len(top.cm) }) + ' ' + t('sn_s5b')), h('div', { cls: 'sn-refs' }, ['door', v.C ? 'height' : null, 'a4', 'wall', 'phone'].filter(Boolean).map(chip)), foot(btn(t('sn_done'), byHand, 'main')));
  }
};
function sum(z) { A.head({ word: t('sn_h5', { w: metres(z.W), d: long(z.D) }), sub: told(z.see.C || D.refs.height && D.refs.height.cm ? 'sn_s5' : 'sn_s5c', { h: long(z.H), w: len(z.Werr), d: len(z.Derr), e: len(z.Herr) }), state: z.far ? 'tight' : 'none' }); }
/* one known size: where it is in the picture, and how much it measures */
function begin(k) {
  mark(); const [, z] = measure(), R = D.refs, v = view(), [hx, hy] = half(); if (k === 'door' && !R.door) { const o = (D.H || []).find(o => o.on && o.kind === 'door'); if (o) R.door = { side: o.side, w: o.u1 - o.u0, p: G.see(D.q, ...flat(o.side, (o.u0 + o.u1) / 2, o.y1)) }; else { const c = G.hit(D.q, 0, 0.02), side = 'LRB'.includes(c[0]) ? c[0] : 'B'; R.door = { side, w: 0.56, p: null }; const p = G.onSide(D.q, side, 0, 0.02), u = p ? (side === 'B' ? p[0] : p[2]) : 0; R.door.p = G.see(D.q, ...flat(side, u, Math.min(205 / z.unit - 1, G.box(D.q).c - 0.02))); } }
  if (k === 'a4' && !R.a4) { const y = -hy * 0.62; R.a4 = { p: [-0.05, y], r: [0.05, y] }; } if (k === 'wall' && !R.wall) R.wall = { id: v.L && v.R ? 'W' : 'D' }; if (!R[k]) R[k] = {}; D.ref = k; keep(); show();
}
function known(k) {
  const R = D.refs[k], [, z] = measure(), side = k === 'wall' && R.id === 'D', word = { door: 'sn_doorH', a4: 'sn_a4H', height: 'sn_heightH', wall: 'sn_oneH', phone: 'sn_phoneH' }[k], sub = k === 'wall' ? t(side ? 'sn_oneD' : 'sn_oneS') : told({ door: 'sn_doorS', a4: 'sn_a4S', height: 'sn_heightS', phone: 'sn_phoneS' }[k], { v: k === 'height' ? long(270) : len(USUAL[k][0]) }); A.head({ word: t(word), sub });
  const about = { door: 205, height: Math.round(z.H), phone: 145, wall: Math.round(side ? z.D : z.W) }[k], big = k === 'height' || k === 'wall', ok = () => { if (!R.cm) R.cm = k === 'a4' ? USUAL.a4[0] : box1 ? box1.value : about; D.ref = ''; keep(); show(); }, box1 = k === 'a4' ? null : tapeBox({ id: 'sn-cm', label: t({ door: 'sn_doorL', height: 'sn_heightL', phone: 'sn_phoneL', wall: 'sn_oneL' }[k]), value: R.cm || about, metres: big, steps: true, ...{ door: { min: 150, max: 300 }, height: { min: 180, max: 700 }, phone: { min: 60, max: 260 }, wall: { min: 80, max: 2000 } }[k], start: mark, on: v => { R.cm = v; keep(); B.ask(); }, end: unmark });
  add(el, box1 && box1.el, foot(btn(t('sn_skip'), () => { mark(); delete D.refs[k]; D.ref = ''; keep(); show(); }, 'soft'), btn(t('sn_take'), ok, 'main')));
}
const allowed = s => !D || !STEPS.includes(s) ? 'photo' : s !== 'photo' && !D.q ? 'photo' : (s === 'back' || s === 'size') && !D.H ? 'holes' : s === 'size' && !D.back.kind ? 'back' : s;

/* ---------- fingers ---------- */
/* what can be held right now, in dots of the photo */
function hands() {
  if (busy || !D || !D.q) return []; const s = step(), at = p => p && { x: p[0], y: p[1] }; if (s === 'box') return G.handles(D.q, ...half()).map(q => ({ ...at(xy(q.p)), id: q.id, k: q.k, e: q.e }));
  if (s === 'holes' && D.H && D.H[D.sel]) { const o = D.H[D.sel], c = floorBound(o) ? [[o.u0, o.y1, 0], [o.u1, o.y1, 1]] : [[o.u0, o.y1, 0], [o.u1, o.y0, 2]]; return c.map(([u, y, i]) => { const p = spot(o, u, y); return p && { ...at(p), c: i, id: 'c' + i }; }).filter(Boolean); }
  if (s === 'size' && D.ref === 'door' && D.refs.door.p) return [{ ...at(xy(D.refs.door.p)), id: 'door' }]; if (s === 'size' && D.ref === 'a4') return ['p', 'r'].map(k => ({ ...at(xy(D.refs.a4[k])), id: k })); return [];
}
const within = (p, x, y) => { if (p.some(q => !q)) return false; let k = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k; return k; };
function hit(x, y, r) { let best = null, m = r * (step() === 'box' ? 1.3 : 1); for (const q of hands()) { const d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; best = q; } } if (!best && step() === 'holes' && D.H && D.H[D.sel] && within(pane(D.H[D.sel]), x, y)) return { x, y, move: true, loupe: false }; return best; }
function drag(q, x, y, start) {
  if (start) { mark(); tick++; live = null; cancelAnimationFrame(ease); base = step() === 'box' ? { q: D.q, pins: D.pins.filter(p => p.id !== q.id) } : copy(D.H && D.H[D.sel] || {}); } const s = step(), m = 0.06 * Math.max(D.w, D.h); x = clamp(x, -m, D.w + m); y = clamp(y, -m, D.h + m); const p = uv(x, y);
  if (s === 'box') { /* a corner pulled to the very side of the photo lies outside it: that wall is not in the picture */ const side = q.k ? q.k[0] : q.e && q.e[0] === 'V' ? (q.e[1] === 'L' ? -1 : 1) : 0, hx = half()[0]; if (side && p[0] * side > hx * 0.975) p[0] = side * hx * 1.1; const pin = { id: q.id, k: q.k, e: q.e, p }, r = G.adjust(base.q, [...base.pins, pin], D.rows, G.LENS(D.f)); if (r.q.some(v => !isFinite(v))) return; D.q = r.q; base.now = pin; const c = q.k ? G.corner(D.q, q.k[0], q.k[1]) : (() => { const l = G.line(D.q, q.e), d = l[0] * p[0] + l[1] * p[1] + l[2]; return [p[0] - l[0] * d, p[1] - l[1] * d]; })(); if (c) [q.x, q.y] = xy(c); return; }
  if (s === 'holes') {
    const o = D.H[D.sel], b = G.box(D.q), r = 11 / B.s / Math.max(D.w, D.h) * 3, L = D.lines[o.side] || [[], []]; if (q.move) { const w = G.hit(D.q, ...p)[0]; if ('LRB'.includes(w) && w !== o.side) o.side = w; const a = along(o.side, x, y), g = base.side === o.side && along(base.side, q.x0 === undefined ? (q.x0 = q.x) : q.x0, q.y0 === undefined ? (q.y0 = q.y) : q.y0); if (!a) return; const wd = base.u1 - base.u0, [lo, hi] = ends(o.side), u = clamp((g ? base.u0 + a[0] - g[0] : a[0] - wd / 2), lo, Math.max(lo, hi - wd)); o.u0 = u; o.u1 = u + wd; if (!floorBound(o) && g) { const dy = clamp(a[1] - g[1], -1 - base.y0, b.c - base.y1); o.y0 = base.y0 + dy; o.y1 = base.y1 + dy; } return; }
    const a = along(o.side, x, y); if (!a) return; const [lo, hi] = ends(o.side), u = clamp(near(L[0], a[0], r), lo, hi), v = clamp(near(L[1], a[1], r), -1, b.c); if (q.c === 0) { o.u0 = Math.min(u, o.u1 - 0.2); o.y1 = Math.max(v, o.y0 + 0.25); } else if (q.c === 1) { o.u1 = Math.max(u, o.u0 + 0.2); o.y1 = Math.max(v, o.y0 + 0.25); } else { o.u1 = Math.max(u, o.u0 + 0.2); o.y0 = Math.min(v, o.y1 - 0.25); } const z = spot(o, q.c ? o.u1 : o.u0, q.c === 2 ? o.y0 : o.y1); if (z) [q.x, q.y] = z; return;
  }
  if (q.id === 'door') { const d = D.refs.door, w = G.hit(D.q, ...p)[0]; if ('LRB'.includes(w)) d.side = w; const a = G.onSide(D.q, d.side, ...p); if (!a || a[1] < -0.6) return; d.p = p; } else D.refs.a4[q.id] = [clamp(p[0], ...half().slice(0, 1).flatMap(v => [-v, v])), clamp(p[1], -half()[1], half()[1])]; [q.x, q.y] = [x, y];
}
function drop(q, moved) {
  if (!moved) return; const s = step(); if (s === 'box') { delete D.checked; show(); } if (s === 'box' && base && base.now) { const T = G.turn(D.q), odd = k => { if (k.e) { const l = G.line(D.q, k.e, T); return Math.abs(l[0] * k.p[0] + l[1] * k.p[1] + l[2]) > 0.015; } const c = G.corner(D.q, k.k[0], k.k[1], T); return !c || Math.hypot(c[0] - k.p[0], c[1] - k.p[1]) > 0.02; }; /* what no longer agrees with the last pull is given up */ D.pins = [...base.pins.filter(k => !odd(k)), base.now]; D.lost = false; base = null; keep(); show(); setTimeout(() => { if (D && step() === 'box' && P) again(); }, 0); return; } base = null; unmark(); keep(); if (s === 'size') B.ask(); else show();
}
function tap(x, y, q) {
  if (busy || q && !q.move) return; const s = step(); hush(); if (s === 'photo') { if (!D || D.no) touch() ? shoot() : choose(); return; }
  if (s === 'holes') { const i = D.H.map((o, i) => [i, pane(o)]).filter(o => within(o[1], x, y)).map(o => o[0]).sort((a, b) => { const z = o => (o.u1 - o.u0) * (o.y1 - o.y0); return z(D.H[a]) - z(D.H[b]); })[0]; if (i === undefined || i === D.sel) { D.sel = -1; show(); return; } mark(); D.H[i].on = true; D.sel = i; unmark(); keep(); show(); return; }
  if (s === 'size' && D.ref === 'wall') { const w = G.hit(D.q, ...uv(x, y))[0], v = view(), id = w === 'B' ? (v.L && v.R ? 'W' : '') : w === 'L' || w === 'R' ? 'D' : ''; if (!id || id === D.refs.wall.id) return; mark(); D.refs.wall = { id }; keep(); show(); }
}
/* ---------- keys: Enter takes the next dot, the arrows move it ---------- */
function keys(e) { const L = hands(), d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!L.length) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); held = (held + 1) % L.length; B.ask(); $('#live').textContent = t('sn_corner', { n: held + 1, m: L.length }); } else if (d && L[held]) { e.preventDefault(); const q = L[held], f = (e.shiftKey ? 12 : 2) * Math.max(D.w, D.h) / 1400; drag(q, q.x + d[0] * f, q.y + d[1] * f, true); drop(q, true); const i = hands().findIndex(o => o.id === q.id); if (i >= 0) held = i; B.ask(); } }

/* ---------- what is drawn over the photo ---------- */
const seg = (c, a, b) => { c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.stroke(); }, shape = (c, V, p) => { c.beginPath(); p.forEach((q, i) => { const z = V.px(q); if (i) c.lineTo(...z); else c.moveTo(...z); }); c.closePath(); }, frame = (c, V) => { c.beginPath(); c.rect(V.x, V.y, D.w * V.s, D.h * V.s); c.clip(); };
/* a flat part of the room as a shape in the picture, cut off just before the lens */
function plane(q, L) { const T = G.turn(q), z = p => -(T[6] * p[0] + T[7] * p[1] + T[8] * p[2]) - 0.05, o = []; L.forEach((p, i) => { const r = L[(i + 1) % L.length], a = z(p), b = z(r); if (a >= 0) o.push(p); if (a * b < 0) { const k = a / (a - b); o.push(p.map((v, j) => v + (r[j] - v) * k)); } }); return o.map(p => G.see(q, ...p, T)).filter(Boolean).map(xy); }
const wallShape = (q, w) => { const { a, b, c, d } = G.box(q); return plane(q, w === 'F' ? [[-a, -1, -d], [b, -1, -d], [b, -1, 1], [-a, -1, 1]] : w === 'B' ? [[-a, c, -d], [b, c, -d], [b, -1, -d], [-a, -1, -d]] : [[w === 'L' ? -a : b, c, -d], [w === 'L' ? -a : b, c, 1], [w === 'L' ? -a : b, -1, 1], [w === 'L' ? -a : b, -1, -d]]); };
function lines(c, V, big, soft) {
  const q = live || D.q, SUP = supNow(), E = G.edges(q, ...half()), set = k => D.pins.some(p => p.e === k || p.k && (k[0] === 'V' ? (p.k[0] < 0 ? 'L' : 'R') === k[1] : p.k[1] === (k[0] === 'C' ? 1 : 0) && (k[1] === 'B' || (p.k[0] < 0 ? 'L' : 'R') === k[1]))); c.save(); frame(c, V); if (big === 1 && !soft) { shape(c, V, wallShape(q, 'F')); c.fillStyle = 'rgba(255,206,31,.17)'; c.fill(); } c.lineCap = 'round';
  for (const pass of [0, 1]) for (const e of E) { const a = V.px(xy(e.p)), b = V.px(xy(e.r)), weak = !set(e.id) && SUP && SUP[e.id] !== undefined && SUP[e.id] < 0.3; c.setLineDash(weak && pass && big === 1 ? [9, 7] : []); c.lineWidth = big > 1 ? (pass ? 1.5 : 3) : (pass ? 3 : 6) * (soft ? 0.7 : 1); c.strokeStyle = pass ? '#FFCE1F' : big > 1 ? 'rgba(23,51,47,.55)' : '#17332F'; c.globalAlpha = soft ? 0.55 : 1; seg(c, a, b); } c.restore();
}
const dots = (c, V, r = 12) => hands().forEach((q, i) => { const p = V.px([q.x, q.y]); knob(c, p[0], p[1], q.e ? r - 2 : r, B.held && B.held.id === q.id || held === i && document.activeElement === B.cv); });
const PAINT = {
  photo(c, V) {
    if (D && !D.q) return; if (D) { lines(c, V, 1, true); return; } const p = (x, y) => V.px([25 + x, 25 + y]), poly = L => { c.beginPath(); L.forEach((q, i) => i ? c.lineTo(...p(...q)) : c.moveTo(...p(...q))); c.closePath(); }, k = V.s; c.save(); c.fillStyle = A.dark ? '#CFE2DC' : '#17332F'; poly([[-15, -15], [435, -15], [435, 345], [-15, 345]]); c.fill(); c.fillStyle = A.dark ? '#24322F' : '#FCF6EC'; poly([[0, 0], [420, 0], [420, 330], [0, 330]]); c.fill(); poly([[392, 300], [0, 262], [0, 0], [330, 0]]); c.fillStyle = 'rgba(255,206,31,.5)'; c.fill(); tape(c, p(0, 3), p(420, 3), '', { thick: 13, size: 11, px: k, dpr: V.dpr });
    c.lineWidth = 3.5; c.strokeStyle = '#FFCE1F'; c.beginPath(); c.arc(...p(0, 0), 17, 0, 7); c.stroke(); c.lineWidth = 1.5; c.strokeStyle = A.dark ? '#E8F2EE' : '#17332F'; c.beginPath(); c.arc(...p(0, 0), 20, 0, 7); c.stroke(); const m = p(392, 300); knob(c, ...m, Math.max(11, 19 * k)); c.font = `700 ${Math.max(15, 24 * k)}px ${NUM}`; c.textAlign = 'right'; c.fillStyle = A.dark ? '#E8F2EE' : '#17332F'; c.fillText(t('sn_you'), m[0] - Math.max(18, 30 * k), m[1] + 7 * k); c.restore();
  },
  box(c, V, big) { lines(c, V, big); if (big !== 1) return; dots(c, V, A.wide ? 11 : 13); if (B.held || live || D.lost) return;
    /* a mark at every corner that the photo does not show clearly: these want a look first */ const L = sures(), T = G.turn(D.q), [hx, hy] = half(); [[-1, 1], [1, 1], [1, 0], [-1, 0]].forEach(([s, up], i) => { if (L[i].level !== 'guess' && L[i].level !== 'part') return; const p = G.corner(D.q, s, up, T); if (!p || Math.abs(p[0]) > hx || Math.abs(p[1]) > hy) return; const z = V.px(xy(p)); plate(c, z[0], z[1] + (up ? 30 : -30), '?', 15, L[i].level === 'part'); }); },
  holes(c, V, big) {
    lines(c, V, big, true); if (!D.H) return; c.save(); frame(c, V); D.H.forEach((o, i) => { const p = pane(o); if (p.some(q => !q)) return; const sel = i === D.sel; shape(c, V, p); if (big === 1) { c.fillStyle = o.on ? (sel ? 'rgba(255,206,31,.36)' : 'rgba(255,206,31,.2)') : 'rgba(23,51,47,.12)'; c.fill(); } c.setLineDash([]); c.lineJoin = 'round'; c.lineWidth = big > 1 ? 3 : 6; c.strokeStyle = 'rgba(23,51,47,.9)'; c.stroke(); c.lineWidth = big > 1 ? 1.5 : 3; c.strokeStyle = o.on ? '#FFCE1F' : '#FCFAF4'; if (!o.on) c.setLineDash([6, 6]); c.stroke(); c.setLineDash([]); if (big === 1 && !(B.held && B.moved)) { const m = V.px([p.reduce((a, q) => a + q[0], 0) / 4, p.reduce((a, q) => a + q[1], 0) / 4]), w = Math.abs(V.px(p[1])[0] - V.px(p[0])[0]); if (w > 34) plate(c, m[0], m[1], o.on ? thing(o.kind) : w > 70 ? t('sn_maybe', { kind: thing(o.kind) }) : '?', w > 84 ? 14 : 12, !o.on); } }); c.restore(); if (big === 1) dots(c, V, 11);
  },
  back(c, V) { lines(c, V, 1, true); },
  size(c, V, big) {
    const k = D.ref; lines(c, V, big, true); c.save(); frame(c, V); if (k === 'wall' && big === 1) { const v = view(), w = D.refs.wall.id === 'W' ? 'B' : v.R && (!v.L || G.box(D.q).b > G.box(D.q).a) ? 'R' : 'L'; shape(c, V, wallShape(D.q, w)); c.fillStyle = 'rgba(255,206,31,.45)'; c.fill(); }
    if (k === 'door' && D.refs.door.p) { const d = D.refs.door, a = G.onSide(D.q, d.side, ...d.p), i = d.side === 'B' ? 0 : 2; if (a) { const o = { side: d.side, u0: a[i] - (d.w || 0.56) / 2, u1: a[i] + (d.w || 0.56) / 2, y0: -1, y1: a[1] }, p = pane(o); if (p.every(Boolean)) { shape(c, V, p); if (big === 1) { c.fillStyle = 'rgba(255,206,31,.24)'; c.fill(); } c.lineWidth = big > 1 ? 1.5 : 3.5; c.strokeStyle = '#FFCE1F'; c.stroke(); } } }
    if (k === 'a4') { const p = V.px(xy(D.refs.a4.p)), r = V.px(xy(D.refs.a4.r)); c.lineWidth = big > 1 ? 3 : 7; c.strokeStyle = '#17332F'; seg(c, p, r); c.lineWidth = big > 1 ? 1.5 : 4; c.strokeStyle = '#FFCE1F'; seg(c, p, r); } if (k === 'height' && big === 1) { const v = G.edges(D.q, ...half()).filter(e => e.id[0] === 'V').sort((a, b) => Math.hypot(b.p[0] - b.r[0], b.p[1] - b.r[1]) - Math.hypot(a.p[0] - a.r[0], a.p[1] - a.r[1]))[0]; if (v) { c.lineWidth = 9; c.strokeStyle = '#17332F'; seg(c, V.px(xy(v.p)), V.px(xy(v.r))); c.lineWidth = 6; c.strokeStyle = '#FFCE1F'; seg(c, V.px(xy(v.p)), V.px(xy(v.r))); } } c.restore();
    if (big > 1) return; if (k) { if (k === 'a4') dots(c, V, 9); else dots(c, V, 12); return; }
    /* the sizes stand where they belong */ const z = measure()[1], E = G.edges(D.q, ...half()), at = (id, txt, f = 0.5) => { const e = E.find(e => e.id === id); if (!e) return false; const a = V.px(xy(e.p)), b = V.px(xy(e.r)); if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 46) return false; const x = clamp(a[0] + (b[0] - a[0]) * f, V.x + 34, V.x + D.w * V.s - 34), y = clamp(a[1] + (b[1] - a[1]) * f, V.y + 14, V.y + D.h * V.s - 14); plate(c, x, y, txt, 15); return true; }; at('FB', metres(z.W)) || at('CB', metres(z.W)); const big1 = z.see.R && (!z.see.L || z.b > z.a) ? 'R' : 'L'; at('F' + big1, metres(z.D)) || at('C' + big1, metres(z.D)) || at('F' + (big1 === 'R' ? 'L' : 'R'), metres(z.D)); if (z.see.C) at('VR', metres(z.H)) || at('VL', metres(z.H));
  }
};

export const snapScreen = {
  mode: 'room', past, step: undo,
  draw(app, e) {
    A = app; el = e; stage(); setTimeout(() => { if (S.screen !== 'snap') return; N.early(); N.nets().catch(() => { }); import('./got.js').then(m => m.ready).catch(() => { }); }, 300); if (D === null && first && !(D = N.readDraft())) N.dropPic(); /* a photo without its draft belongs to nobody */ const k = n(), hand = A.byHand, anew = A.fresh, retry = A.again; A.byHand = A.fresh = A.again = null;
    /* from the result page: another photo, or the corners of this one by hand, in the scale that the result has now */
    if (anew) { D = P = E = made = null; lateJob = null; lastPlus = {}; lastLines = null; first = false; N.dropDraft(); fresh4 = anew; } else if (hand && D && D.q) { first = false; /* k is counted from the first result, not from the last visit here */ if (hand.k) { D.unit0 = D.unit0 || D.unit; D.unit = D.unit0 * hand.k; } if (hand.trust) { D.by = hand.trust.by; D.uerr = hand.trust.err; } D.hist = { [k]: 'box' }; D.step = D.last = 'box'; D.u = {}; D.sel = -1; D.ref = ''; D.open = true; keep(); tag(); if (!P) wake(); else show(); return; } else if (hand) say(t('sn_noPic'), null, 8000);
    /* the same photo once more, now that there may be internet */ if (retry && D) { Object.assign(D, { q: null, done: false, step: 'photo', last: '', hist: { [k]: 'photo' }, u: {}, open: true }); first = false; keep(); tag(); if (P) look(++job); else wake(); return; }
    /* a new visit, not the way back: a finished room makes place for the next photo, an unfinished one starts with its photo */ if (D && (!D.run || (history.state || {}).d !== D.run)) { if (D.done) { D = P = null; N.dropDraft(); N.dropPic(); } else { D.hist = {}; D.open = false; D.run = D.run || D.id; } }
    if (D) { if (first && D.open) D.hist[k] = D.step; D.step = allowed(D.hist[k] || 'photo'); D.sel = -1; D.ref = ''; D.open = true; if (D.step !== 'photo') D.last = D.step; keep(); tag(); } first = false;
    /* photos of the camera that was opened on the result page */ if (A.shot) { const [p, more] = A.shot; A.shot = null; D = P = E = made = null; N.dropDraft(); took(p, more); return; }
    /* a photo that was already chosen on the first page */ if (A.file) { const f = A.file; A.file = null; open(f); return; }
    if (busy) { show(); return; } if (D && !P) { wake(); return; } show();
  },
  leave() { if (D) { D.open = false; if (D.step !== 'photo') D.last = D.step; keep(true); } job++; tick++; busy = ''; WORK = []; note = null; if (halt) halt.abort(); if (!late) N.blink(); cancelAnimationFrame(ease); live = null; B.stop(); box.remove(); box = B = null; document.removeEventListener('paste', paste); if (!late) N.rest(); away = setTimeout(() => { if (S.screen !== 'got') P = E = made = null; }, 60000); },
  on: { spot() { }, wall() { }, open() { }, pick() { }, grab(app) { app.S.back.pop(); }, live() { }, drop() { }, slide() { } }
};
export { snapScreen as snap };
export const peek = () => ({ D, P, B, busy }); // for the tests
export default snapScreen;
