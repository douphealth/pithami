/* The screen "look": how the room will look and feel. Four parts: colours, light through the day, standing inside, the picture.
   Loaded when somebody opens it. The 3D stays while one goes from part to part; every change can be undone like all others. */
import { S, mark, nameOf, plain } from '../store.js';
import { t, thing, metres, one, lang, addWords } from '../words.js';
import { $, h, add, btn, icon, say, sheet, shut } from '../dom.js';
import { cleanLook, colour } from '../look-room.js';
import { send } from './menu.js';
import { screenOf } from './shelves.js';
import { pushIn } from '../fit.js';
import { can, view } from '../three/index.js';
import { PlanView } from '../three/plan-view.js';
import { STYLES, SETS, FLOORS, PAINTS, CLOTHS, WOODS, styleOf, floorOf, table, mainSlot, MAT } from '../three/style.js';
import { furniture } from '../three/shapes.js';
import { S as SLOT } from '../three/mesh.js';
import { bounds, isWindow, clean, walls, isRug, roleOf } from '../three/base.js';
import { PLACES, latOf, sunNow, riseSet, towards, looks, mainWindow, turnFor, hours, comesIn, clockText, matters } from '../three/sun.js';
import { ADULT, CHILD, seats, atDoor, inchFor, shopSize, SIZES } from '../three/walk.js';
import { angle, shot, mini, areaOf } from '../three/shot.js';
import { Sky, Compass, inchTape, drawSun } from './look-sky.js';
import words from '../words-look.js';

addWords(words);
for (const f of ['extras', 'look']) if (!document.getElementById('css-' + f) && !(f === 'extras' && document.getElementById('xcss'))) document.head.append(h('link', { rel: 'stylesheet', href: f + '.css', id: f === 'extras' ? 'xcss' : 'css-' + f }));

let A = null, V = null, box = null, over = null, opening = 0, tab = 'colours', target = 'walls', seat = null, eyes = 'adult', best = true, wipe = 1, lite = 'day', hour = 12, month = new Date().getMonth(), lamps = null, who = '', asking = false, sky = null, comp = null, playing = 0, smallKey = '', timer = 0, thumbs = '', film6 = false;
const first = new Map(), bars = new Map(), clone = v => JSON.parse(JSON.stringify(v)), low = s => s.toLocaleLowerCase(lang()), list = k => t(k).split('|'), up = s => s.charAt(0).toLocaleUpperCase(lang()) + s.slice(1);
const colours = r => JSON.stringify([r.style || '', r.floor || 'oak', r.look && [r.look.w, r.look.ws, r.look.c], r.items.map(i => [i.id, i.c])]), base = () => first.get(S.room.id);

/* ---------- names ---------- */
const nameIn = (hex, T, k) => { const f = Object.keys(T).find(q => T[q] === hex); return f ? t(k + f) : t('lo_ownC'); }, floorName = f => t('fl_' + (FLOORS[f] ? f : 'oak')), setName = () => t('st_' + (STYLES[S.room.style] ? S.room.style : 'warm'));
function saying() { const l = S.room.look || {}, f = low(floorName(S.room.floor)), n = new Set(walls(S.room.poly).map(w => (l.ws && l.ws[w.i]) || l.w || '')).size; return n > 1 ? t('lo_manyF', { c: n, f }) : l.w ? t('lo_wallsF', { c: lang() === 'el' ? low(nameIn(l.w, PAINTS, 'cw_')) : nameIn(l.w, PAINTS, 'cw_'), f }) : t('lo_setF', { c: lang() === 'el' ? low(setName()) : setName(), f }); }
/* cloth or wood: asked of the shape itself, so that it is right for new pieces too */
const kinds = new Map(), slotOf = it => { if (!kinds.has(it.kind)) { let s = SLOT.wood; try { s = mainSlot(furniture(it, true)); } catch { } kinds.set(it.kind, Object.keys(SLOT).find(k => SLOT[k] === s)); } return kinds.get(it.kind); }, soft = it => { const m = table(S.room)[slotOf(it)]; return !!m && [MAT.cloth, MAT.rug, MAT.veil].includes(m[1]); }, own = it => it.c || (table(S.room)[slotOf(it)] || ['#BE8E5B'])[0];
const big = () => S.room.items.filter(i => !['plant', 'lamp', 'mirror', 'wc', 'basin', 'bath', 'shower', 'hob', 'coat', 'speaker', 'bidet', 'doublebasin', 'cornerbath', 'radiator', 'aircon', 'towelrail', 'pendant', 'oven', 'dishwasher', 'dryer', 'stove', 'bbq', 'bicycle', 'fridge', 'usfridge', 'washer', 'treadmill', 'bike', 'rack', 'pram'].includes(i.kind) && roleOf(i) !== 'tv').sort((a, b) => b.w * b.d - a.w * a.d), itemOf = id => S.room.items.find(i => i.id === id);

/* ---------- change something: one step to undo ---------- */
function change(f) {
  clearTimeout(flash); if (V) V.choose(null); mark(); const r = clone(S.room); f(r); r.look = cleanLook(r.look, r.poly.length) || undefined; if (!r.look) delete r.look; for (const i of r.items) if (!colour(i.c)) delete i.c; A.use(r); A.changed(); show(); refresh();
}
const paint = hex => change(r => { const l = r.look = r.look || {}; if (target === 'walls') { l.w = hex; delete l.ws; } else if (target[0] === '#') { l.ws = l.ws || {}; l.ws[target.slice(1)] = hex; } else if (target === 'ceil') l.c = hex; else { const i = r.items.find(q => q.id === target); if (i) i.c = hex; } });
const useSet = (s, f) => change(r => { r.style = s; r.floor = f; if (r.look) for (const k of ['w', 'ws', 'c']) delete r.look[k]; for (const i of r.items) delete i.c; });

/* ---------- the light that the picture shows ---------- */
const place = () => { const s = S.room.look && S.room.look.s || {}; return s.p || (s.l !== undefined ? s.l : lang() === 'el' ? 'gr' : 'mid'); }, sure = () => { const s = S.room.look && S.room.look.s || {}; return !!s.p || s.l !== undefined; }, turnOf = () => { const s = S.room.look && S.room.look.s; return s && !s.n ? s.a : undefined; }, never = () => !!(S.room.look && S.room.look.s && S.room.look.s.n), hasWin = () => S.room.openings.some(isWindow);
const auto = alt => Math.max(0, Math.min(1, (4 - alt) / 7));
function lightNow(k = lite) {
  if (k === 'day') return never() ? { alt: 38, dir: [0, -1, 0], lamps: 0 } : { free: true }; if (k === 'eve') return { alt: -5, dir: [0, -1, 0], lamps: 1 };
  const a = turnOf(), s = sunNow(place(), month, hour); return { alt: s.alt, dir: a === undefined ? [0, -1, 0] : towards(s, a), lamps: lamps === null ? auto(s.alt) : lamps };
}
const relight = () => { if (V) V.light(lightNow()); };

/* ---------- the 3D picture stays the same through all parts ---------- */
async function open() {
  const n = ++opening, ok = !window.pithamiFlat && await can(); if (n !== opening || S.screen !== 'look') return; box = h('div', { id: 'three', cls: 'lo-three' }); $('#stage').append(box); document.documentElement.classList.add('is3d');
  const o = { calm: A.calm, words: null, onPick: id => { if (tab === 'colours' && id && big().some(i => i.id === id)) aim(id); else if (tab === 'colours') V.choose(null); else if (tab === 'light' && id && matters(itemOf(id)) !== undefined) { who = id; V.choose(null); panel(); } }, onWall: i => { if (tab === 'colours') aim('#' + i); }, onFloor: () => { if (tab === 'colours') aim('floor'); }, onWalk: () => { if (seat) { seat = null; head(); if (tab === 'inside') panel(); } }, onStand: on => { if (!on) seat = null; stepBtn(); head(); if (tab === 'inside') panel(); }, onQuiet: () => two() };
  let v = null; if (ok) try { const q = view(box, S.room, { ...o, paper: undefined }); v = q.stage; v.cv.setAttribute('aria-label', t('lo_view')); } catch (e) { console.warn(e); } if (!v) v = new PlanView(box, S.room, o); V = v; if (!V.flat) { const c = angle(clean(S.room), box.clientWidth / Math.max(1, box.clientHeight)); Object.assign(V.cam, c); Object.assign(V.to, c); } if (V.flat && tab === 'inside') tab = 'colours'; over = h('div', { cls: 'lo-over' }); box.append(over); show(); relight(); panel(); head(); stepBtn();
}
function close() { opening++; clearTimeout(timer); cancelAnimationFrame(playing); playing = 0; if (V) { try { V.stop(); } catch { } V = null; } if (box) box.remove(); box = over = sky = comp = null; smallKey = ''; thumbs = ''; seat = null; document.documentElement.classList.remove('is3d'); }
/* the room as it is now, with the one before behind the slider */
function room3() { if (!V) return; if (V.flat) { V.corner = over && over.firstChild ? [over.offsetWidth + 6, over.offsetHeight + 8] : null; V.touch(); return; } const w = box.clientWidth, low = box.clientHeight < 290, L = tab === 'light' && hasWin() && w < 700; V.pad = { l: L ? (low ? 104 : 44) : 0, r: 0, t: 0, b: tab === 'picture' || L && low || tab === 'inside' ? 0 : 34 }; V.touch(); } // keeps the picture clear of what lies on it
function show() { if (!V) return; V.update(S.room); const b = base(), diff = b && colours(b) !== colours(S.room) && tab === 'colours'; if (V.flat) V.before(diff ? b : null); else V.p.before(diff ? clean(b) : null); if (!diff) wipe = 0; V.wipe = diff ? wipe : undefined; relight(); if (V.touch) V.touch(); }
function stepBtn() { const o = $('#over'); if (!o) return; let b = $('#lo-step'); if (!V || V.flat) { if (b) b.remove(); return; } const s = t(V.inTo ? 'lo_above' : 'lo_step'); if (!b) { b = btn(s, () => V.stand(!V.inTo), 'soft', V.inTo ? 'cube' : 'walk'); b.id = 'lo-step'; o.append(b); } else { b.lastElementChild.textContent = s; b.firstElementChild.replaceWith(icon(V.inTo ? 'cube' : 'walk')); } }

/* ---------- the same view small, by day and in the evening ---------- */
function two() {
  if (!V || !over) return; const key = tab === 'colours' ? colours(S.room) + JSON.stringify([V.cam && [V.cam.yaw, V.cam.pitch, V.cam.zoom, V.cam.pan], V.inTo, V.inTo ? V.me : 0, box.clientWidth]) : ''; if (!key || key === smallKey || V.held || playing) return; smallKey = key; clearTimeout(timer);
  timer = setTimeout(() => { if (!V || !over) return; for (const [k, l] of [['day', lightNow('day')], ['eve', lightNow('eve')]]) { const cv = over.querySelector('.lo-two [data-k=' + k + '] canvas'); if (!cv) return; const n = Math.round(cv.clientWidth * Math.min(2, window.devicePixelRatio || 1)); let I = null; try { I = V.small(l, n, n); } catch { } if (I) { cv.width = cv.height = n; cv.getContext('2d').putImageData(I, 0, 0); } } }, 60);
}
function overlay() {
  if (!over) return; over.replaceChildren(); comp = null; if (tab === 'colours') { smallKey = ''; const b = (k, l, s) => h('button', { type: 'button', 'data-k': k, 'aria-label': l, 'aria-pressed': String(lite === k), on: { click: () => { lite = k; relight(); for (const q of over.querySelectorAll('[data-k]')) q.setAttribute('aria-pressed', String(q.dataset.k === lite)); } } }, h('canvas', { 'aria-hidden': 'true' }), h('span', null, s)); over.append(h('div', { cls: 'lo-two' }, b('day', t('lo_dayL'), t('lo_day')), b('eve', t('lo_eveL'), t('lo_eve')))); }
  if (tab === 'light' && hasWin()) { const D = list('lo_dirs'), dir = a => D[Math.round(a / 45) % 8]; comp = new Compass({ label: t('lo_compass', { d: '' }).replace(/\s*\.?\s*$/, ''), north: t('lo_N'), say: a => t('lo_compass', { d: dir(a) }), on: (a, held) => { turnTo(a, held); } }); comp.room = clean(S.room); comp.a = turnOf(); over.append(comp.cv); comp.draw(); follow(); }
}
/* the compass lies like the picture: it follows when the picture is turned */
function follow() { const me = comp; let last = NaN, still = 0; const f = () => { if (comp !== me || !V || !me.cv.isConnected) return; const y = V.flat ? 0 : V.inTo ? -V.me.yaw : V.cam.yaw; if (Math.abs(y - last) > 0.004) { last = y; still = 0; me.set({ yaw: y }); } else still++; if (still < 30) requestAnimationFrame(f); else setTimeout(f, 150); }; f(); } // one for each compass, and hardly any work while nothing turns

/* ---------- head: always an answer ---------- */
const spanText = L => L.slice(0, 2).map(([a, z]) => t(clockText(a) === clockText(z) ? 'lo_brief' : 'lo_from', { a: clockText(a), z: clockText(z) })).join(t('lo_and'));
function head() {
  let word = '', sub = ''; if (tab === 'colours') { word = saying(); sub = V && V.flat ? t('lo_tapFlat') : t('lo_tap'); }
  else if (tab === 'light') {
    const w = whom(), it = itemOf(w); if (!hasWin()) { word = t('lo_noWin'); sub = t('lo_noWinS'); } else if (asking || turnOf() === undefined && !never()) { word = t(S.room.openings.filter(isWindow).length > 1 ? 'lo_whenBig' : 'lo_when'); sub = t('lo_dial'); } else if (never()) { word = t('lo_noSun'); sub = t('lo_noSunS'); }
    else { const B = barsOf(w), n = B[month], q = { s: it ? thing(it.kind, 's') : '', b: it ? thing(it.kind, 'b') : '' }, say1 = L => (L && L.length ? spanText(L) : t('lo_neverIn')); word = n && n.length ? t(it ? 'lo_reach' : 'lo_floorSun', { ...q, h: spanText(n) }) : t(it ? 'lo_noReach' : 'lo_floorNo', q); const N = list('lo_monIn'); sub = !B.some(q => q && q.length) ? t('lo_notEver') : N[month] + '. ' + [5, 11].filter(m => m !== month).map((m, i) => (i ? N[m].charAt(0).toLocaleLowerCase(lang()) + N[m].slice(1) : N[m]) + ' ' + say1(B[m])).join(', ') + '.'; }
  } else if (tab === 'inside') { const q = seat && spot(); if (q && q.tv) { word = t('lo_tv', { m: metres(q.tv.cm) + ' ' + t('m') }); const [a, b] = suits(q.tv.cm); sub = t(a === b ? 'lo_tvFit1' : 'lo_tvFit', { a, b }); } else { word = t(q ? 'lo_sitW' : 'lo_standW', { m: metres(q ? q.h : eyes === 'child' ? CHILD : ADULT) + ' ' + t('m') }); sub = q && ['sofa', 'chair'].includes(roleOf(q)) ? t('lo_noTv') : t('lo_walk'); } }
  else { word = t('lo_picW'); sub = t('lo_picS'); } A.head({ word, sub });
}

/* ---------- the panel ---------- */
const TABS = [['colours', 'lo_colours'], ['light', 'lo_light'], ['inside', 'lo_inside'], ['picture', 'lo_pic']];
function goTab(k) { if (k === tab) return; const was = tab; tab = k; stopPlay(); if (V) V.choose(null); if (k === 'light') { lite = 'sun'; if (was !== 'light') goodHour(); } else if (k === 'colours' && lite === 'sun' && !hasWin()) lite = 'day'; if (k === 'inside' && V && !V.flat && !V.inTo) V.stand(true); if (k === 'light' || k === 'picture') { if (V && !V.flat && V.inTo && k === 'picture' && best) V.stand(false); } wipe = 0; show(); panel(); head(); $('#panel').scrollTop = 0; $('#live').textContent = $('#word').textContent; }
let body = null; const keepX = new Map();
function panel() {
  if (S.screen !== 'look' || !body) return; for (const e of body.querySelectorAll('[data-x]')) keepX.set(tab + e.dataset.x, e.scrollLeft); const T = TABS.filter(([k]) => k !== 'inside' || !V || !V.flat), at = document.activeElement && body.contains(document.activeElement) ? document.activeElement.dataset.f : ''; sky = null;
  body.replaceChildren(h('div', { cls: 'lo-tabs', role: 'tablist', 'aria-label': t('lo_tabs') }, T.map(([k, w]) => h('button', { type: 'button', role: 'tab', cls: 'b', 'data-f': 't' + k, 'aria-selected': String(k === tab), on: { click: () => goTab(k) } }, h('span', null, t(w)))))); const part = h('div', { cls: 'lo-part lo-' + tab, role: 'tabpanel' }); body.append(part); ({ colours: colourPart, light: lightPart, inside: insidePart, picture: picturePart })[tab](part); overlay();
  for (const e of body.querySelectorAll('[data-x]')) e.scrollLeft = keepX.get(tab + e.dataset.x) || 0; if (sky) sky.draw(); requestAnimationFrame(room3); if (at) { const f = body.querySelector(`[data-f="${CSS.escape(at)}"]`); if (f) f.focus({ preventScroll: true }); }
}
const refresh = () => { panel(); head(); };
const chip = (label, on, f, hex, id) => { const b = h('button', { type: 'button', cls: 'b soft lo-chip' + (on ? ' on' : ''), 'aria-pressed': String(on), 'data-f': id || label, on: { click: f } }, hex ? h('i', { 'aria-hidden': 'true' }) : null, h('span', null, label)); if (hex) b.firstElementChild.style.setProperty('--c', hex); return b; }, strip = (id, label, ...kids) => h('div', { cls: 'lo-strip', 'data-x': id, role: 'group', 'aria-label': label }, ...kids);
const seeChip = () => { const e = body && body.querySelector('.lo-strip .on'); if (e) { const p = e.parentElement, a = e.offsetLeft - p.offsetLeft; if (a < p.scrollLeft + 16 || a + e.offsetWidth > p.scrollLeft + p.clientWidth - 16) p.scrollLeft = a - p.clientWidth / 2 + e.offsetWidth / 2; } };

/* ----- colours ----- */
let flash = 0; // the chosen piece lights up for a moment only: its colour must be seen as it is
function aim(k) { target = k; clearTimeout(flash); if (V) { V.choose(itemOf(k) ? k : null); flash = setTimeout(() => { if (V && tab === 'colours') V.choose(null); }, 650); } panel(); seeChip(); }
/* a floor from above, true colours, drawn once and kept */
const floorPics = new Map();
function floorPic(k, W = 144, H = 88) {
  const key = k + W; if (floorPics.has(key)) return floorPics.get(key); const cv = h('canvas', { 'aria-hidden': 'true' }), c = cv.getContext('2d'), [col, p] = FLOORS[k]; cv.width = W; cv.height = H; c.fillStyle = col; c.fillRect(0, 0, W, H); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, tone = (x, y, w, h2, a) => { c.fillStyle = R() < 0.5 ? `rgba(60,34,10,${a * R()})` : `rgba(255,240,215,${a * R()})`; c.fillRect(x, y, w, h2); };
  if (p === 0) for (let y = 0, i = 0; y < H; y += 15, i++) for (let x = -((i * 67) % 90); x < W; x += 90) { tone(x, y, 90, 15, 0.3); c.fillStyle = 'rgba(40,22,8,.3)'; c.fillRect(x, y, 90, 1); c.fillRect(x, y, 1, 15); } else if (p === 1) { c.save(); c.rotate(Math.PI / 4); for (let i = -12; i < 22; i++) for (let j = -14; j < 14; j++) { const u = 11; for (const v of [0, 1]) { const x = (i * 4 + j * 1) * u + (v ? u : 0), y = (j * 1 - i * 0) * u; const q = v ? [x + 2 * u - u, y, u, 3 * u] : [x - 2 * u, y, 3 * u, u]; tone(...q, 0.34); c.strokeStyle = 'rgba(40,22,8,.32)'; c.lineWidth = 0.8; c.strokeRect(...q); } } c.restore(); }
  else if (p === 2) for (let y = 0; y < H; y += 30) for (let x = 0; x < W; x += 30) { tone(x, y, 30, 30, 0.12); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x, y, 30, 1.4); c.fillRect(x, y, 1.4, 30); } else if (p === 3) for (let i = 0; i < 7; i++) { c.beginPath(); let x = R() * W, y = -4; c.moveTo(x, y); while (y < H) c.lineTo(x += (R() - 0.4) * 26, y += 9); c.lineWidth = 0.6 + R() * 1.8; c.strokeStyle = `rgba(110,112,116,${0.15 + R() * 0.3})`; c.stroke(); } else if (p === 4) for (let i = 0; i < 260; i++) { c.save(); c.translate(R() * W, R() * H); c.rotate(R() * 6); c.fillStyle = ['#8C6F55', '#F5F0E6', '#5B5F5E', '#B7886A', '#DDD5C6'][i % 5]; const a = 1.5 + R() * 4; c.fillRect(-a, -a * 0.6, a * 2, a * 1.2); c.restore(); } else for (let i = 0; i < 2600; i++) { c.fillStyle = R() < 0.5 ? 'rgba(40,28,14,.14)' : 'rgba(255,250,240,.2)'; c.fillRect(R() * W, R() * H, 2, 2); }
  floorPics.set(key, cv); return cv;
}
const twin = cv => { const c = h('canvas', { 'aria-hidden': 'true' }); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; };
function setPic(s, f) { const cv = h('canvas', { 'aria-hidden': 'true' }), c = cv.getContext('2d'), q = STYLES[s]; cv.width = 176; cv.height = 88; c.fillStyle = q.wall; c.fillRect(0, 0, 176, 88); c.fillStyle = q.accent; c.fillRect(0, 0, 62, 88); c.drawImage(floorPic(f, 176, 88), 0, 0, 176, 88, 0, 62, 176, 60); const r = (x, y, w, h2, a, k) => { c.fillStyle = k; c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h2, a); else c.rect(x, y, w, h2); c.fill(); }; r(38, 32, 104, 30, 8, q.fabric); r(30, 40, 22, 32, 8, q.fabric); r(128, 40, 22, 32, 8, q.fabric); r(50, 50, 80, 18, 5, q.fabric); r(54, 34, 22, 20, 5, q.cushA); r(104, 34, 22, 20, 5, q.cushB); r(36, 72, 4, 7, 1, q.wood2); r(140, 72, 4, 7, 1, q.wood2); return cv; }
function swatch(label, on, f, face, id) { const b = h('button', { type: 'button', cls: 'lo-sw', 'aria-pressed': String(on), 'data-f': id, on: { click: f } }, face.nodeType ? face : h('i', { cls: face === 'none' ? 'none' : null, 'aria-hidden': 'true' }), h('span', null, label)); if (typeof face === 'string' && face !== 'none') b.firstElementChild.style.setProperty('--c', face); return b; }
function ownColour(now) { const i = h('input', { type: 'color', value: now, 'aria-label': t('lo_own') }); i.addEventListener('change', () => { const v = colour(i.value); if (v) paint(v); }); return h('label', { cls: 'lo-sw' }, h('i', { cls: 'own', 'aria-hidden': 'true' }), i, h('span', null, t('lo_own'))); }
function colourPart(el) {
  const r = S.room, l = r.look || {}, st = styleOf(r), P = big(), one = target[0] === '#' ? +target.slice(1) : -1; if (one >= r.poly.length || !(['sets', 'walls', 'floor', 'ceil'].includes(target) || one >= 0 || P.some(i => i.id === target))) target = 'walls'; const n = new Map(), many = k => P.filter(i => i.kind === k).length > 1, label = i => { n.set(i.kind, (n.get(i.kind) || 0) + 1); return thing(i.kind) + (many(i.kind) ? ' ' + n.get(i.kind) : ''); };
  const C = [chip(t('lo_sets'), target === 'sets', () => aim('sets'), null, 'sets'), chip(t('walls'), target === 'walls', () => aim('walls'), l.w || st.wall, 'walls'), one >= 0 && target[0] === '#' ? chip(t('lo_thisWall'), true, () => { }, (l.ws && l.ws[one]) || l.w || st.wall, target) : null, chip(t('floor'), target === 'floor', () => aim('floor'), floorOf(r)[0], 'floor'), chip(t('lo_ceil'), target === 'ceil', () => aim('ceil'), l.c || '#F6F5F1', 'ceil'), ...P.map(i => [i, label(i)]).filter(([i], k) => k < 9 || i.id === target).map(([i, s]) => chip(s, target === i.id, () => aim(i.id), own(i), i.id))];
  el.append(strip('what', t('lo_what'), C.filter(Boolean))); const it = itemOf(target), G = [];
  if (target === 'sets') for (const [s, f] of SETS) G.push(swatch(t('st_' + s), (r.style || 'warm') === s && (r.floor || 'oak') === f && !l.w && !l.ws, () => useSet(s, f), setPic(s, f), 's' + s)); else if (target === 'floor') for (const f of Object.keys(FLOORS)) G.push(swatch(t('fl_' + f), (r.floor || 'oak') === f, () => change(q => { q.floor = f; }), twin(floorPic(f)), 'f' + f));
  else { const T = it ? soft(it) ? CLOTHS : WOODS : PAINTS, k = it ? soft(it) ? 'cf_' : 'cv_' : 'cw_', now = it ? it.c : target === 'ceil' ? l.c : one >= 0 ? l.ws && l.ws[one] : l.w && !l.ws ? l.w : ''; G.push(swatch(t(one >= 0 ? 'lo_asWalls' : 'lo_asSet'), !now, () => paint(''), 'none', 'none')); G.push(ownColour(now || (it ? own(it) : target === 'ceil' ? '#F6F5F1' : st.wall))); for (const q of Object.keys(T)) G.push(swatch(t(k + q), now === T[q], () => paint(T[q]), T[q], 'c' + q)); }
  el.append(h('div', { cls: 'lo-grid' + (target === 'sets' || target === 'floor' ? ' wide' : ''), 'data-x': 'grid-' + (it ? 'p' : target), role: 'group', 'aria-label': t('lo_which') }, G));
  if (base() && colours(base()) !== colours(r)) { const i = h('input', { type: 'range', min: 0, max: 1000, step: 1, value: Math.round((1 - wipe) * 1000), 'aria-label': t('lo_wipe'), 'data-f': 'wipe' }); i.addEventListener('input', () => { wipe = 1 - i.value / 1000; if (V) { V.wipe = wipe; V.touch(); } }); el.append(h('div', { cls: 'slide lo-wipe' }, h('span', null, t('before')), i, h('span', null, t('after')))); } else el.append(h('p', { cls: 'hint lo-note' }, t('lo_screen')));
}

/* ----- light ----- */
const whom = () => { if (who === 'floor' || who && itemOf(who)) return who; const L = suited(); return who = L.length ? L[0].id : 'floor'; }, suited = () => { const o = ['sofa', 'corner', 'bed', 'desk', 'single', 'crib', 'armchair', 'dining', 'round', 'tv', 'plant', 'piano', 'bench']; const at = i => { const k = o.indexOf(i.kind); return k < 0 ? (o.indexOf({ chair: 'armchair', table: 'dining' }[roleOf(i)] || roleOf(i)) + 20.5) % 20 : k; }; /* a sofa bed stands right behind the sofa */ return S.room.items.filter(i => matters(i) !== undefined).sort((a, b) => at(a) - at(b)); };
/* the twelve months for one piece, worked out once and kept */
function barsOf(w) { const r = S.room, key = JSON.stringify([r.poly, r.openings, r.items.map(i => [i.id, i.kind, i.x, i.y, i.r, i.w, i.d, i.h]), turnOf(), place(), w]); if (!bars.has(key)) { if (bars.size > 24) bars.clear(); const R = clean(r), it = R.items.find(i => i.id === w), sun = { a: turnOf(), where: place() }; bars.set(key, Array.from({ length: 12 }, (_, m) => (it ? hours(R, it, sun, m) : comesIn(R, sun, m)))); } return bars.get(key); }
/* a moment when there is something to see: the middle of the longest sun of this month, or of the nearest month that has one */
function goodHour() { if (turnOf() === undefined) { hour = 12; return; } const long = L => (L || []).slice().sort((a, b) => b[1] - b[0] - a[1] + a[0])[0]; for (const w of [whom(), 'floor']) { const B = barsOf(w); for (let d = 0; d < 7; d++) for (const m of [(month + d) % 12, (month + 12 - d) % 12]) { const q = long(B[m]); if (q) { month = m; hour = Math.round((q[0] + q[1]) * 2) / 4; return; } } } const { noon } = riseSet(place(), month); hour = Math.round(noon * 4) / 4; }
function setSun(f) { mark(); const r = clone(S.room); r.look = r.look || {}; r.look.s = r.look.s || {}; f(r.look.s); r.look = cleanLook(r.look, r.poly.length) || undefined; if (!r.look) delete r.look; A.use(r); A.changed(); }
let turning = false; function turnTo(a, held) { if (!turning) { mark(); turning = true; } const r = S.room, look = { ...(r.look || {}), s: { ...(r.look && r.look.s || {}), a } }; delete look.s.n; A.use({ ...r, look }); if (held) { lite = 'sun'; relight(); if (sky) sky.set({ bars: [] }); A.changed(true); if (comp) comp.set({ sun: sunNow(place(), month, hour) }); const w = mainWindow(S.room); if (w) { const D = list('lo_dirs'); A.head({ word: t('lo_faces', { d: D[Math.round(looks(walls(S.room.poly)[w.wall], a) / 45) % 8] }), sub: '' }); } return; } turning = false; asking = false; A.changed(); if (V) V.update(S.room); relight(); refresh(); }
function answerSun(k) { setSun(s => { if (k === 'never') { s.n = true; delete s.a; } else { delete s.n; s.a = Math.round(turnFor(S.room, k, latOf(place()))); } }); asking = false; lite = 'sun'; lamps = null; who = ''; goodHour(); if (k === 'never') hour = 13; if (V) V.update(S.room); relight(); refresh(); if (k !== 'never') play(true); }
const setMoment = (H, M, held) => { hour = H; month = M; lite = 'sun'; relight(); if (comp) comp.set({ sun: sunNow(place(), month, hour) }); head(); void held; };
const stopPlay = () => { cancelAnimationFrame(playing); playing = 0; };
/* the whole day in a few seconds, and back to the hour that was set */
function play(short) {
  if (playing) { stopPlay(); return; } if (A.calm || !V) return; const { rise, set, up: U } = riseSet(place(), month), home = hour, a = U === undefined ? Math.max(4, rise - 0.3) : 4, z = short ? home : U === undefined ? Math.min(23, set + 1.4) : 23, ms = short ? 1700 : 6500, t0 = performance.now(), was = lamps; if (!short) lamps = null; lite = 'sun';
  const f = n => { if (!V || tab !== 'light') { playing = 0; return; } const k = Math.min(1, (n - t0) / ms), e = short ? 1 - Math.pow(1 - k, 3) : k; hour = a + (z - a) * e; relight(); const s = sunNow(place(), month, hour); if (sky) sky.set({ hour }); if (comp) comp.set({ sun: s }); if (k < 1) { playing = requestAnimationFrame(f); return; } playing = 0; const end = () => { if (playing || tab !== 'light') return; hour = home; lamps = was; relight(); if (sky) sky.set({ hour }); if (comp) comp.set({ sun: sunNow(place(), month, hour) }); }; if (short) end(); else setTimeout(end, 900); }; playing = requestAnimationFrame(f);
}
function sunIcon(k) { const cv = h('canvas', { 'aria-hidden': 'true', cls: 'lo-si' }); requestAnimationFrame(() => { const d = Math.min(3, window.devicePixelRatio || 1), W = 56, H = 34; cv.width = W * d; cv.height = H * d; const c = cv.getContext('2d'), ink = getComputedStyle(cv).color; c.scale(d, d); c.strokeStyle = ink; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(3, H - 4); c.lineTo(W - 3, H - 4); c.stroke(); const [x, y] = { morning: [13, 21], noon: [28, 14], evening: [43, 21], never: [28, 16] }[k]; if (k !== 'never') { c.setLineDash([1, 4.5]); c.beginPath(); c.arc(28, 36, 23, Math.PI * 1.12, Math.PI * 1.88); c.stroke(); c.setLineDash([]); } drawSun(c, x, y, 6.6, k !== 'never', ink); if (k === 'never') { c.lineWidth = 2.6; c.beginPath(); c.moveTo(16, 28); c.lineTo(40, 5); c.stroke(); } }); return cv; }
function lampBtn() { const on = lamps === null ? auto(sunNow(place(), month, hour).alt) > 0.5 : lamps > 0.5; return chip(t('lo_lamps'), on, () => { lamps = on ? 0 : 1; lite = 'sun'; relight(); panel(); }, null, 'lamps'); }
function lightPart(el) {
  if (!hasWin()) { el.append(h('div', { cls: 'row' }, lampBtn(), btn(t('lo_addWin'), () => A.go('window'), 'main', 'window'))); return; }
  if (asking || turnOf() === undefined && !never()) { el.append(h('div', { cls: 'lo-ask' }, [['morning', 'lo_am'], ['noon', 'lo_noon'], ['evening', 'lo_pm'], ['never', 'lo_never']].map(([k, w]) => h('button', { type: 'button', cls: 'b soft', 'data-f': k, on: { click: () => answerSun(k) } }, sunIcon(k), h('span', null, t(w)))))); return; }
  const change1 = btn(t('lo_ask'), () => { asking = true; stopPlay(); refresh(); }, 'soft'); change1.classList.add('lo-chip'); if (never()) { el.append(h('div', { cls: 'lo-strip' }, lampBtn(), change1)); return; }
  const w = whom(), L = suited().slice(0, 9), n = new Map(), many = k => L.filter(i => i.kind === k).length > 1; el.append(strip('who', t('lo_who'), L.map(i => { n.set(i.kind, (n.get(i.kind) || 0) + 1); return chip(thing(i.kind) + (many(i.kind) ? ' ' + n.get(i.kind) : ''), w === i.id, () => { who = i.id; panel(); head(); }, null, 'w' + i.id); }), chip(t('lo_floorN'), w === 'floor', () => { who = 'floor'; panel(); head(); }, null, 'wfloor')));
  sky = new Sky({ months: list('lo_mon'), clock: clockText, hourLabel: t('lo_hour'), monthLabel: t('lo_month'), say: (H, M) => list('lo_monIn')[M] + ', ' + clockText(H), on: (H, M, held) => { stopPlay(); lamps = null; setMoment(H, M, held); } }); sky.hour = hour; sky.month = month; sky.where = place(); sky.bars = barsOf(w); el.append(sky.el); const it = itemOf(w); el.append(h('p', { cls: 'hint lo-key1' }, h('i', { 'aria-hidden': 'true' }), it ? t('lo_yellow', { s: thing(it.kind, 's'), b: thing(it.kind, 'b') }) : t('lo_yellowR')));
  const p = place(), pn = typeof p === 'number' ? t('lo_latV', { n: p }) : t('lo_p_' + p), go = A.calm ? null : btn(t('lo_play'), () => play(false), 'soft', 'film'); if (go) go.classList.add('lo-chip'); const reg = chip(pn + (sure() ? '' : ', ' + t('lo_guess')), false, where, null, 'where'); reg.removeAttribute('aria-pressed'); el.append(strip('more', t('lo_light'), go, lampBtn(), reg, change1)); requestAnimationFrame(() => { if (sky) { sky.keys(); sky.draw(); } if (comp) comp.set({ sun: sunNow(place(), month, hour), a: turnOf() }); });
}
/* where the home is: a region in plain words, or a latitude */
function where() {
  const now = place(), put = f => { shut(true); setSun(f); goodHour(); if (V) V.update(S.room); relight(); refresh(); }, i = h('input', { cls: 'field', id: 'lo-lat', type: 'text', inputmode: 'text', autocomplete: 'off', maxlength: '6', value: typeof now === 'number' ? String(now) : '', placeholder: '38' }), take = () => { const v = parseFloat(i.value.replace(',', '.').replace('−', '-')); if (!isFinite(v) || v < -66 || v > 71) { i.focus(); i.select(); return; } put(s => { delete s.p; s.l = Math.round(v); }); }; i.addEventListener('keydown', e => { if (e.key === 'Enter') take(); });
  sheet(t('lo_where'), [h('p', null, t('lo_whereS')), h('div', { cls: 'lo-where' }, Object.keys(PLACES).map(k => { const b = btn(t('lo_p_' + k), () => put(s => { s.p = k; delete s.l; }), 'soft' + (now === k && sure() ? ' on' : '')); b.setAttribute('aria-pressed', String(now === k && sure())); return b; })), h('label', { for: 'lo-lat', cls: 'lo-latl' }, t('lo_lat')), h('div', { cls: 'row' }, i, btn(t('lo_take'), take, 'main')), h('p', { cls: 'hint' }, t('lo_latH'))]);
}

/* ----- inside ----- */
const spot = () => (seat && seat !== 'door' ? seats(clean(S.room)).find(q => q.id === seat) : null), suits = cm => [shopSize(inchFor(cm, 30)), shopSize(inchFor(cm, 40))];
function sit(id) { if (!V || V.flat) return; if (id === 'door') { const o = S.room.openings.find(q => q.kind === 'door' || q.kind === 'opening'), p = o && atDoor(clean(S.room), o); if (p) { seat = null; V.eye(eyes === 'child' ? CHILD : ADULT); V.be({ ...p, h: 0 }); } } else { const q = seats(clean(S.room)).find(s => s.id === id); if (q) { V.be(q); seat = id; } } stepBtn(); refresh(); seeChip(); }
function insidePart(el) {
  const eye = (k, w) => { const b = chip(t(w), !seat && eyes === k, () => { eyes = k; if (!V) return; V.eye(k === 'child' ? CHILD : ADULT); if (seat || !V.inTo) { seat = null; V.stand(false); V.stand(true); } refresh(); }, null, 'e' + k); return b; }, Q = seats(clean(S.room)), n = new Map(), many = k => Q.filter(q => q.kind === k).length > 1, o = S.room.openings.some(q => q.kind === 'door' || q.kind === 'opening');
  el.append(strip('eyes', t('lo_eyes'), eye('adult', 'lo_adult'), eye('child', 'lo_child'), o ? chip(t('lo_door'), false, () => sit('door'), null, 'door') : null, Q.map(q => { n.set(q.kind, (n.get(q.kind) || 0) + 1); return chip(up(t(roleOf(q) === 'desk' ? 'lo_at' : 'lo_on', { s: thing(q.kind, 's'), b: thing(q.kind, 'b') })) + (many(q.kind) ? ' ' + n.get(q.kind) : ''), seat === q.id, () => sit(q.id), null, 'q' + q.id); })));
  const q = spot(); if (q && q.tv) { const [a, b] = suits(q.tv.cm), cv = h('canvas', { cls: 'lo-inch', role: 'img', 'aria-label': t('lo_inches') + ': ' + a + ' - ' + b + ', ' + t('lo_yours', { n: q.tv.inch }) }), P = SIZES.filter(s => s >= a && s <= b), pick = [...new Set([P[0], P[Math.floor((P.length - 1) / 2)], P[P.length - 1]])].filter(s => s && s !== q.tv.inch); el.append(cv, h('p', { cls: 'hint' }, t('lo_rule')), pick.length ? h('div', { cls: 'row lo-inches' }, pick.map(s => btn(t('lo_setTv', { n: s }), () => { change(r => { const i = r.items.find(x => x.id === q.tv.id); if (!i) return; i.inch = s; if (i.kind === 'walltv') { Object.assign(i, screenOf(s)); delete i.guess; pushIn(r, i); } }); }, 'soft'))) : null); requestAnimationFrame(() => { if (cv.isConnected) inchTape(cv, a, b, q.tv.inch, t('lo_yours', { n: q.tv.inch })); }); }
}

/* ----- the picture ----- */
const oldest = () => { const b = base(), now = JSON.stringify([colours(S.room), S.room.items.map(i => [i.id, i.x, i.y, i.r, i.w, i.d])]), diff = r => r && r.items.length && JSON.stringify(r.poly) === JSON.stringify(S.room.poly) && JSON.stringify([colours(r), r.items.map(i => [i.id, i.x, i.y, i.r, i.w, i.d])]) !== now; if (diff(b)) return b; for (const s of S.back) { try { const r = JSON.parse(s); if (diff(r)) return r; } catch { } } return null; };
function sheetOf(form, small) {
  const b = bounds(S.room.poly), l = S.room.look || {}, r = S.room, st = styleOf(r), it = big().filter(i => i.c && !isRug(i))[0], L = [];
  const is = (a, b) => a + ': ' + low(b); L.push(l.w ? { c: l.w, n: is(t('walls'), nameIn(l.w, PAINTS, 'cw_')) } : { c: st.accent, n: is(t('lo_set'), setName()) }, { c: floorOf(r)[0], n: is(t('floor'), floorName(r.floor)) }); if (it) L.push({ c: it.c, n: is(thing(it.kind), nameIn(it.c, soft(it) ? CLOTHS : WOODS, soft(it) ? 'cf_' : 'cv_')) }); const bx = metres(b[2] - b[0]) + ' × ' + metres(b[3] - b[1]) + ' ' + t('m');
  return { form, title: nameOf(r), left: bx, small: t('m') ? one(areaOf(r)) + ' ' + (lang() === 'el' ? 'τ.μ.' : 'm²') : '', mark: plain() ? '' : t('brand'), samples: L, words: [t('before'), t('after')], before: form === 'pair' ? oldest() : null, flat: !V || V.flat, ...(small ? { w: form === 'wide' ? 600 : 420, passes: 8, limit: 1500, canvas: true } : {}) };
}
async function make(form) {
  if (form === 'pair' && !oldest()) { say(t('lo_noChange'), null, 6000); return; } say(t('making'), null, 30000); await new Promise(r => setTimeout(r, 60)); try { const o = sheetOf(form); if (!best && V && !V.flat && form !== 'pair') o.stage = V; const b = await shot(S.room, o); say(t('making'), null, 1); send(b, `pithami-${form}.jpg`, 'sendPic', () => make(form)); } catch (e) { A.lost(e); }
}
async function tour() { say(t('making'), null, 30000); try { const m = await import('../film.js'), s = h('div', { cls: 'lo-film' }); say('', null, 1); const w = sheet(t('lo_film'), s, { cls: 'tall' }), ctl = new AbortController(), o = sheetOf('tall'); let b = null; const root = $('#sheet'), gone = new MutationObserver(() => { if (!s.isConnected) ctl.abort(); }); gone.observe(root, { childList: true, subtree: true }); try { b = await m.tour(S.room, { el: s, calm: A.calm, signal: ctl.signal, title: o.title, left: o.left, mark: o.mark, where: place(), month, making: t('lo_making') }); } finally { gone.disconnect(); } if (!b) return; w.shut(); send(b, /^video\/mp4/.test(b.type) ? 'pithami.mp4' : /^video/.test(b.type) ? 'pithami.webm' : 'pithami.jpg', 'filmShort'); } catch (e) { if (e && e.name === 'AbortError') return; A.lost(e); } }
function picturePart(el) {
  const ba = !!oldest(), tile = (form, name, note, f) => { const b = h('button', { type: 'button', cls: 'lo-shot ' + form, 'data-f': form, on: { click: f } }, h('span', { cls: 'fr' }, h('canvas', { 'data-form': form, 'aria-hidden': 'true' }), form === 'film' ? icon('film') : null), h('span', { cls: 'nm' }, h('b', null, name), note ? h('small', null, note) : null)); return b; };
  el.append(h('div', { cls: 'lo-strip lo-shots', 'data-x': 'shots' }, tile('tall', t('lo_tall'), '4:5', () => make('tall')), tile('wide', t('lo_wide'), '16:9', () => make('wide')), ba ? tile('pair', t('lo_ba'), '', () => make('pair')) : null, film6 ? tile('film', t('lo_film'), t('lo_sec'), tour) : null));
  if (V && !V.flat) el.append(h('div', { cls: 'goals lo-angle', role: 'group', 'aria-label': t('lo_angle') }, chip(t('lo_best'), best, () => { best = true; panel(); }, null, 'best'), chip(t('lo_here'), !best, () => { best = false; panel(); }, null, 'here'))); if (!ba) el.append(h('p', { cls: 'hint' }, t('lo_noChange'))); preview();
}
/* small pictures of what comes out, one after the other, with one 3D for all */
const shown = new Map();
async function preview() {
  const key = colours(S.room) + JSON.stringify([S.room.items, S.room.poly, S.room.openings, S.room.look, lang()]), put = () => { for (const c of body.querySelectorAll('canvas[data-form]')) { const p = shown.get(c.dataset.form === 'film' ? 'tall' : c.dataset.form); if (p) { c.width = p.width; c.height = p.height; c.getContext('2d').drawImage(p, 0, 0); c.classList.add('on'); } } }; if (thumbs === key && shown.size) { put(); return; } if (thumbs === key) return; thumbs = key; shown.clear();
  try { await new Promise(r => setTimeout(r, 120)); let st = null; if (V && !V.flat) try { st = mini(S.room); } catch { } try { for (const f of ['tall', 'wide', 'pair']) { if (thumbs === key && tab !== 'picture') { thumbs = ''; break; } /* left early: they are made again on the way back */ if (thumbs !== key || f === 'pair' && !oldest()) break; shown.set(f, await shot(S.room, { ...sheetOf(f, true), st })); put(); await new Promise(r => setTimeout(r, 30)); } } finally { if (st) st.p.end(); } } catch (e) { console.warn(e); }
}

/* ---------- the screen, as the app sees it ---------- */
export default {
  mode: 'room', up: 'answer',
  draw(a, el) {
    A = a; try { if (!(history.state && history.state.n > 0)) { history.replaceState({ s: 'answer', n: 0 }, ''); history.pushState({ s: 'look', n: 1 }, ''); } } catch { } // the way back leads to the answer, also after a reload
    if (!first.has(S.room.id)) first.set(S.room.id, clone(S.room)); body = h('div', { cls: 'lo' }); add(el, body); if (box && !V) { box.remove(); box = null; } if (!V) { head(); panel(); if (!opening || !box) open().catch(e => { document.documentElement.classList.remove('is3d'); A.lost(e); }); } else { show(); panel(); head(); stepBtn(); }
    import('../film.js').then(m => { const was = film6; film6 = !!(m.tour && m.kind && m.kind()); if (film6 !== was && tab === 'picture' && S.screen === 'look') panel(); }).catch(() => { });
  },
  facts: () => ({ glow: null, places: [], hot: new Set(), pass: null, quiet: true }),
  again() { seat = seat && itemOf(seat) ? seat : null; stopPlay(); if (V) relight(); },
  leave() { stopPlay(); close(); },
  /* for the tests, and for a way in from elsewhere: which part to open */
  part(k) { if (TABS.some(q => q[0] === k)) { if (V && S.screen === 'look') goTab(k); else tab = k; } }, get view() { return V; }, get moment() { return { hour, month, lite, who, seat, tab, target }; }, set moment(v) { ({ hour = hour, month = month, lite = lite, who = who } = v); relight(); refresh(); }
};
