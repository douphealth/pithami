import {sizeStatus, roomLabel, ceilingText, ceilingNote} from './status.js';
import {isEntered,worse} from './delivery.js';
import {limitText,deliveryState} from './screens/way.js';
/* The card for the shop: what may be bought, worked out once and then drawn on the screen, as a picture and on paper that folds to pocket size. No prices of our own, nothing is sent. */
import { S, nameOf } from './store.js';
import { walls, onWall, bounds, corners, area } from './geom.js';
import { parts, flat, KINDS } from './catalog.js';
import { fit } from './engine.js';
import { spot, hardest, RANK } from './sure.js';
import { blocked } from './fit.js';
import { palette, scene, piece, tape, outline, placed, order, tuck, roundPath, FLOORS, NUM, T } from './draw.js';
import { t, thing, metres, one, bare, exact } from './words.js';
import { mark } from './units.js';
import { SIZES, largest } from './path.js';
import { road, solve } from './screens/way.js';
import { blank, mmPx as MM } from './print.js';

const { min, max, round, floor } = Math;
/* free stretches of the walls: no door, no other piece within reach. tall = windows count as taken as well */
export function freeWalls(room, skip, tall, least = 40) {
  const out = []; walls(room.poly).forEach((w, i) => { const no = room.openings.filter(o => o.wall === i && (o.kind !== 'window' || tall)).map(o => [o.at, o.at + o.w]); for (const it of room.items) if (it.id !== skip && !flat(it)) for (const q of parts(it)) { const C = corners(q).map(p => [(p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1], (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]]), near = min(...C.map(c => c[1])); if (near < 45) no.push([min(...C.map(c => c[0])), max(...C.map(c => c[0]))]); } no.sort((a, b) => a[0] - b[0]); let at = 0; for (const [a, b] of no.concat([[w.len, w.len]])) { if (a - at >= least) out.push({ wall: i, at, len: min(a, w.len) - at }); at = max(at, b); } }); return out.sort((a, b) => b.len - a.len);
}
/* the narrowest door that the person has told us about: on the way or in the room */
export function narrowest() { const w = road(), D = []; for (const o of w.list) { if (o.kind === 'door' || o.kind === 'side') D.push({ w: o.w, h: o.h, sure: isEntered(o,S.room) }); if (o.kind === 'lift') D.push({ w: o.dw, h: o.dh, sure: !!o.set.dw && !!o.set.dh }); } for (const o of S.room.openings) if (o.kind === 'door') D.push({ w: o.w, h: o.h, sure: !!o.confirmed }); return D.sort((a, b) => a.w - b.w || a.h - b.h)[0] || null; }
export const wanted = () => S.room.items;
const memo = new Map();
/* a long piece that sticks at a door is rarely too long: look for a smaller depth or height that lets most of the width through. by = the width that comes in with the sizes as they are; null when nothing is better than that */
export function smaller(list, s, air, by, top = 420) {
  let best = null, score = min(1, by / s[0]) + 0.02; for (const i of [1, 2]) for (let k = 0.95; k > 0.54; k -= 0.08) { const z = s.slice(); z[i] = floor(s[i] * k); const w = largest(list, z, 0, air, top), q = min(1, w / s[0]) * k; if (q > score) { score = q; best = { i, v: z[i], by: w }; } if (w >= s[0]) break; }
  if (!best) return null; const z = s.slice(); z[0] = min(best.by, s[0]); best.v = max(best.v, floor(largest(list, z, best.i, air, s[best.i]))); z[0] = s[0]; z[best.i] = best.v; best.by = floor(largest(list, z, 0, air, top)); return best;
}
/* one piece: the largest width that fits in the room at this depth, and the largest that comes in from the street */
export async function facts(it) {
  const room = S.room, w = road(), key = JSON.stringify([room.poly, room.h, room.guess, room.sure, room.openings, room.items, it.id, w]); if (memo.has(key)) return memo.get(key); let F = null; for (let i = 0; i < 4 && !F; i++) F = await fit(room, it); const R = flat(it) ? null : solve(it, w), top = 420, S0 = [it.w, it.d, it.h], dims = S0.map(v => round(v)); const at = R && R.at >= 0 ? R.all[R.at] : null, least = at && at.exact === 'tight' ? max(0, at.air - 0.05) : R ? R.air : 0; let by = R && !R.packed && R.list.length ? largest(R.hard, R.s, 0, least, top) : top, cut = null; /* also while a length on the way is only assumed: the size to look for is the one that passes the way as it stands */ if (R && !R.packed && at && (at.exact || at.state) === 'no') { const c = smaller(R.hard, R.s, R.air, by); if (c) { cut = { i: c.i, was: dims[c.i], at: R.list[R.at] }; dims[c.i] = floor(c.v + S0[c.i] - R.s[c.i]); by = c.by; } }
  const L = F && F.largest && F.largest.w ? floor(F.largest.w) : 0, stands = !blocked(room, it).length;
  /* the room's own answer with the doubt of its sizes */ const doubt = hardest(spot(room, it)), said = F ? F.state : 'none', state = doubt && said !== 'no' && said !== 'none' && doubt.state !== 'no' && RANK[doubt.state] > RANK[said] ? doubt.state : said;
  const r = { it, room: max(L, stands ? floor(it.w) : 0), stands, state, way: R, wayMax: by >= top ? null : floor(by), place: F && F.place, max: 0, dims, cut }; r.max = R && R.packed && R.state === 'no' ? 0 : r.wayMax === null ? r.room : min(r.room, r.wayMax); /* boxes that do not pass: no width would help */ r.capped = r.room >= KINDS[it.kind].w[1] - 1; if (memo.size > 60) memo.clear(); memo.set(key, r); return r;
}

/* ---------- drawings ---------- */
/* the plan with one piece in colour, the others pale, and the free stretches of the walls on tape. Everything in pixels of g */
export function mini(g, room, B, o = {}) {
  const [X, Y, W, H] = B, b = bounds(room.poly), th = o.th || 14, m = T + 4, s = max(0.04, min((W - 2 * th - 14) / (b[2] - b[0] + 2 * m), (H - 2 * th - 14) / (b[3] - b[1] + 2 * m))), x = X + W / 2 - (b[0] + b[2]) / 2 * s, y = Y + H / 2 - (b[1] + b[3]) / 2 * s, pal = palette(room.style, o.dark), P = p => [p[0] * s + x, p[1] * s + y], ws = walls(room.poly); scene(g, { ...room, items: [] }, { s, x, y }, { dark: o.dark, dpr: 1, soft: !o.paper, plain: o.paper }); g.save(); g.translate(x, y); g.scale(s, s);
  for (const it of order(room.items)) { const on = !o.sel || it.id === o.sel; g.globalAlpha = on ? 1 : 0.3; placed(g, it, () => piece(g, tuck(room, it), s, pal)); if (on && o.sel) { g.globalAlpha = 1; placed(g, it, () => { outline(g, it, 3); g.lineWidth = 2.6 / s; g.strokeStyle = pal.ink; g.stroke(); }); } } g.globalAlpha = 1; g.restore();
  if (o.free) for (const q of o.free) { const w = ws[q.wall], a = P(onWall(w, q.at, 0)), c = P(onWall(w, q.at + q.len, 0)), off = T * s + th / 2 + 4; if (q.len * s < th * 2.3) continue; tape(g, [a[0] - w.n[0] * off, a[1] - w.n[1] * off], [c[0] - w.n[0] * off, c[1] - w.n[1] * off], mark(q.len), { thick: th, size: th * 0.92, px: s, stop: true, soft: false }); } return { s, P };
}
const say = (g, s, x, y, size, col, weight = 700, width, al = 'left') => { g.font = `${weight} ${size}px ${NUM}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; let f = size; if (width) while (g.measureText(s).width > width && f > size * 0.5) { f -= size * 0.04; g.font = `${weight} ${f}px ${NUM}`; } g.fillText(s, x, y); g.textAlign = 'left'; return g.measureText(s).width; };
/* a number on a piece of tape, as wide as it needs to be */
function plate(g, s, x, y, size) { g.font = `700 ${size}px ${NUM}`; const w = g.measureText(s).width + size * 0.6, h = size * 1.28; g.fillStyle = '#FFCE1F'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x, y, w, h * 0.3); g.fillStyle = '#8A9391'; g.fillRect(x, y, max(2, size * 0.07), h); g.strokeStyle = '#1B1A12'; g.lineWidth = max(0.8, size * 0.025); g.beginPath(); for (let k = 1, q = size * 0.17; k * q < w - 2; k++) { g.moveTo(x + k * q, y + h); g.lineTo(x + k * q, y + h - (k % 5 ? size * 0.09 : size * 0.17)); } g.stroke(); g.fillStyle = '#1B1A12'; g.fillText(s, x + size * 0.32, y + size * 0.93); return w; }
const box = (g, x, y, s, on, col) => { g.strokeStyle = col; g.lineWidth = s * 0.09; g.strokeRect(x, y, s, s); if (on) { g.beginPath(); g.moveTo(x + s * 0.2, y + s * 0.52); g.lineTo(x + s * 0.42, y + s * 0.76); g.lineTo(x + s * 0.84, y + s * 0.24); g.lineWidth = s * 0.13; g.stroke(); } };
/* one piece as a line of the card: box to tick, picture, name, the three sizes. u = size of the letters; returns the height */
function line(g, x, y, w, u, f, pal, done) {
  const it = f.it, ink = pal.ink, tw = u * 0.95, px = x + tw + u * 0.55, pw = u * 3.6, tx = px + pw + u * 0.5; box(g, x, y + u * 1.05, tw, done, ink); const ex = it.kind === 'dining' || it.kind === 'round' ? 48 : 0, s = min(pw / (it.w + 6), u * 2.3 / (it.d + ex), u * 0.045); g.save(); g.translate(px + pw / 2, y + u * 1.55); g.scale(s, s); piece(g, it, s, pal); g.restore();
  say(g, thing(it.kind) + ' · ' + sizeStatus(S.room,it) + (f.state === 'no' ? ' · ' + t('a_no') : ''), tx, y + u * 1.02, u * 0.98, ink, 700, x + w - tx); const W = f.max ? t('wa_upTo') + ' ' + bare(f.max, Math.floor) : '–', q = plate(g, W, tx, y + u * 1.3, u * 1.42); say(g, '× ' + bare(f.dims[1], Math.floor) + ' × ' + bare(f.dims[2], Math.floor), tx + q + u * 0.35, y + u * 2.62, u * 1.02, ink, 600, x + w - tx - q - u * 0.35); return u * 3.75;
}
/* sun, wall, fabric, floor: the colours that were chosen */
function colours(g, x, y, u, room, ink) { const p = palette(room.style, false), F = FLOORS[room.floor] || FLOORS.oak, L = [p.paint, p.f, p.a, p.b, p.w, F[1]]; L.forEach((c, i) => { g.fillStyle = c; g.beginPath(); roundPath(g, x + i * u * 1.7, y, u * 1.5, u * 1.5, u * 0.22); g.fill(); g.strokeStyle = ink; g.lineWidth = u * 0.05; g.stroke(); }); return L.length * u * 1.7; }
export const doorText = () => { const d = narrowest(); return d ? bare(d.w) + ' × ' + bare(d.h) : null; };

/* the whole card as one picture for sending: 1080 wide, as tall as it needs to be */
export function picture(list, done = {}) {
  const room = S.room, W = 1080, m = 56, u = list.length > 6 ? 40 : 46, H0 = 120, HP = 560, extra = reportRows(list), H = H0 + HP + list.length * u * 3.9 + 395 + extra.length * 38, cv = document.createElement('canvas'), g = cv.getContext('2d'), pal = palette(room.style, false), ink = '#14302D'; cv.width = W; cv.height = round(H); g.fillStyle = '#EDF5F2'; g.fillRect(0, 0, W, H); say(g, nameOf(room), m, 86, 64, ink, 700, W * 0.62); const b = bounds(room.poly); say(g, metres(b[2] - b[0]) + ' × ' + metres(b[3] - b[1]) + ' ' + t('m'), W - m, 82, 40, ink, 600, 0, 'right');
  mini(g, room, [m - 10, H0, W - 2 * m + 20, HP], { free: freeWalls(room, null, false, 60).slice(0, 4), th: 30 }); let y = H0 + HP + 24; for (const f of list) { line(g, m, y, W - 2 * m, u, f, pal, done[f.it.id]); y += u * 3.9; g.strokeStyle = 'rgba(20,48,45,.2)'; g.lineWidth = 2; g.beginPath(); g.moveTo(m, y - u * 0.16); g.lineTo(W - m, y - u * 0.16); g.stroke(); } y += 34; const d = doorText(); if (d) { say(g, t('wa_doorMin'), m, y + 50, 36, ink, 600, W - 2 * m - 330); g.font = `700 48px ${NUM}`; const w = g.measureText(d).width + 29; plate(g, d, W - m - w, y + 6, 48); y += 96; } say(g, t('wa_colours'), m, y + 50, 36, ink, 600); colours(g, W - m - 6 * 1.7 * 44, y + 6, 44, room, ink); y += 110;
  for (const [label,hot] of extra) { say(g,label,m,y,27,hot?'#A52B11':ink,hot?750:500,W-2*m); y += 38; }
  say(g,roomLabel(room),m,H-34,28,ink,700,W-2*m); return cv;
}
/* Foldable sheets for the shop. Number the limiting check even when it
   occurs after the first page. Keep all carton and obstacle dimensions. */
export function reportRows(list) {
  const room = S.room, route = road(), rows = [];
  let limit = null;
  for (const f of list) {
    const r = f.way;
    if (r?.at >= 0 && worse(r.all[r.at],limit?.way.all[limit.way.at])) limit = f;
  }
  if (limit) rows.push([thing(limit.it.kind) + ' · ' + limitText(limit.way),true]);
  rows.push([t('limitations')]);
  for (const [i,o] of route.list.entries()) {
    const sizes = Object.keys(SIZES[o.kind]).map(k => t('wa_k_'+k) + ' ' + exact(o[k])).join(' · ');
    rows.push(['#' + (i+1) + ' ' + t('wa_'+o.kind) + ' · ' + t(isEntered(o,room)?'entered':'estimated') + ' · ' + sizes, i === limit?.way.at]);
  }
  for (const [i,f] of list.entries()) {
    const r = f.way, it = f.it;
    const state = f.state === 'no' ? 'a_no' : f.state === 'tight' ? 'a_tight' : f.state === 'fits' ? ceilingNote(room,it) ? 'a_floor' : 'a_fits' : f.state === 'unsure' ? 'su_unsure' : 'a_wait';
    rows.push([(i+1) + '. ' + thing(it.kind) + ' · ' + [it.w,it.d,it.h].map(exact).join(' × ') + ' · ' + sizeStatus(room,it) + ' · ' + t('roomFit') + ' · ' + (ceilingText(room,it) || [t(state), ceilingNote(room,it)].filter(Boolean).join('. ')), f.state === 'no']);
    if (!r) continue;
    rows.push([limitText(r) + ' · ' + t(r.estimate?'estimated':'entered') + ' · ' + t('wa_air') + ' ' + exact(r.air), r.at >= 0]);
    if (r.packed) r.loads.forEach((load,j) => rows.push([t('carton') + ' ' + (j+1) + ' · ' + load.s.map(exact).join(' × ') + ' · ' + deliveryState(load.state) + (load.at>=0 ? ' (#'+(load.at+1)+')' : ''), j === r.all[r.at]?.box]));
  }
  return rows;
}
function parted(g, s, size, weight, width) {
  g.font = `${weight} ${size}px ${NUM}`; if (g.measureText(s).width * 0.66 <= width) return [s];
  const out = ['']; for (const w of s.split(' ')) { const next = out[out.length-1] ? out[out.length-1] + ' ' + w : w; if (g.measureText(next).width * 0.66 > width && out[out.length-1]) out.push(w); else out[out.length-1] = next; } return out;
}
export function pocket(list, done, sz) {
  const out = [], route = road().list;
  for (let i=0; i<Math.max(1,Math.ceil(list.length/8),Math.ceil(route.length/6)); i++)
    out.push(fold(list.slice(i*8,(i+1)*8), done, sz, route.slice(i*6,(i+1)*6),i*6));
  const rows = reportRows(list);
  let page, y;
  for (const [label,hot] of rows) {
    if (!page || y > page.h-24) {
      page = blank(sz); out.push(page.cv); y = 18;
      say(page.c,t('delivery')+' · '+t('cm'),12*MM,y*MM,6*MM,'#14302D',750,(page.w-24)*MM); y += 13;
    }
    for (const part of parted(page.c,label,4.1*MM,hot?750:520,(page.w-24)*MM)) {
      say(page.c,part,12*MM,y*MM,4.1*MM,hot?'#A52B11':'#14302D',hot?750:520,(page.w-24)*MM);
      y += 8.5;
    }
  }
  out.forEach((cv,i) => say(cv.getContext('2d'), roomLabel(S.room)+' · '+(i+1)+' / '+out.length,8*MM,cv.height-3*MM,3.5*MM,'#14302D',700,cv.width-16*MM));
  return out;
}
function fold(list, done, sz, route, offset) {
  const room = S.room, p = blank(sz), g = p.c, W = p.cv.width / 2, H = p.cv.height / 2, m = 8 * MM, ink = '#14302D', pal = palette(room.style, false), per = 4, u = 5.6 * MM; g.strokeStyle = '#9FB2AE'; g.lineWidth = 0.25 * MM; g.setLineDash([2 * MM, 2 * MM]); g.beginPath(); g.moveTo(W, 0); g.lineTo(W, 2 * H); g.moveTo(0, H); g.lineTo(2 * W, H); g.stroke(); g.setLineDash([]);
  const at = (i, f) => { g.save(); g.translate(i % 2 * W + m, floor(i / 2) * H + m); f(W - 2 * m, H - 2 * m); g.restore(); }, rows = (L, w, y, k) => { for (const f of L) { line(g, 0, y, w, k, f, pal, done[f.it.id]); y += k * 3.95; } return y; }, b = bounds(room.poly), one1 = list.slice(0, per), rest = list.slice(per);
  at(0, w => { say(g, nameOf(room), 0, 7.5 * MM, 8 * MM, ink, 700, w); say(g, t('wa_p_size') + ', ' + t('cm'), 0, 13.5 * MM, 4 * MM, '#5E726E', 600, w); rows(one1, w, 18 * MM, u); });
  at(1, (w, h) => { say(g, metres(b[2] - b[0]) + ' × ' + metres(b[3] - b[1]) + ' ' + t('m') + ', ' + one(area(room.poly) / 1e4) + ' ' + t('wa_sq'), 0, 6 * MM, 5 * MM, ink, 700, w); mini(g, room, [-3 * MM, 10 * MM, w + 6 * MM, h - 14 * MM], { paper: true, free: freeWalls(room, null, false, 60).slice(0, 5), th: 4.6 * MM }); });
  at(2, (w, h) => { let y = 0; if (rest.length) y = rows(rest, w, 0, u * 0.94) + 4 * MM; else { say(g, t('wa_notes'), 0, 6 * MM, 5 * MM, ink, 700, w); y = 14 * MM; } g.strokeStyle = '#B9C6C3'; g.lineWidth = 0.25 * MM; g.beginPath(); for (let q = y + 6 * MM; q < h; q += 9 * MM) { g.moveTo(0, q); g.lineTo(w, q); } g.stroke(); });
  at(3, (w, h) => { let y = 6 * MM; const d = narrowest(); if (d) { say(g, t('wa_doorMin'), 0, y, 4.6 * MM, ink, 700, w); plate(g, bare(d.w) + ' × ' + bare(d.h), 0, y + 2.5 * MM, 9 * MM); y += 21 * MM; if (!d.sure) { say(g, t('wa_doorGuess'), 0, y - 1.5 * MM, 3.3 * MM, '#B3260F', 600, w); y += 5 * MM; } } const R = route; if (R.length) { y += 2 * MM; say(g, t('wa_all'), 0, y, 4.6 * MM, ink, 700, w); y += 6 * MM; for (const [j,o] of R.entries()) { say(g, '#' + (offset+j+1) + ' ' + t('wa_' + o.kind), 0, y, 3.9 * MM, ink, 600, w * 0.6); say(g, Object.keys(SIZES[o.kind]).map(k => bare(o[k])).join(' × '), w, y, 4.2 * MM, ink, 700, w * 0.38, 'right'); y += 5.8 * MM; } } y += 4 * MM; say(g, t('wa_colours'), 0, y, 4.6 * MM, ink, 700, w); colours(g, 0, y + 3 * MM, 6.4 * MM, room, ink); y += 20 * MM; say(g, t('st_' + (room.style || 'shutter')) + ', ' + t('fl_' + (room.floor || 'oak')), 0, y - 2.4 * MM, 3.6 * MM, '#5E726E', 600, w); say(g, t('wa_foldHint'), 0, h, 3.4 * MM, '#5E726E', 400, w); });
  return p.cv;
}
