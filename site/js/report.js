/* The whole answer on paper: summary, plan to scale, every length with its limits and its source, every piece, the way in, warnings, what is left to measure, the comparison, the assumptions.
   Text is wrapped and carried on to the next page; nothing is shrunk to fit and nothing is left out.
     report(A, withComparison)   collect(withComparison) → data   draw(data, size) → canvases (test/report-browser.cjs reads every word that is drawn) */
import { S, nameOf } from './store.js';
import { t, thing, lang } from './words.js';
import './words-more.js';
import { walls } from './geom.js';
import { flat } from './catalog.js';
import { check } from './engine.js';
import { spot, hardest, askFor, RANK, full } from './sure.js';
import { longWord, span, named, askText, told, leftText, tidy } from './words-sure.js';
import { lines, labelOf } from './screens/doubt.js';
import { warnText } from './screens/answer.js';
import { road, solve, verdict as wayVerdict, limitText, deliveryState } from './screens/way.js';
import { doubts } from './delivery.js';
import { SIZES } from './path.js';
import { facts as card, mini } from './shop-card.js';
import { blank, plan, paperSheet, mmPx as MM } from './print.js';
import { roomLabel, ceilingText } from './status.js';
import { say } from './dom.js';
import { fileName } from './screens/menu.js';
import { NUM } from './draw.js';

const INK = '#14302D', GREY = '#4C605B', RED = '#A52B11', COL = { fits: '#1D6B40', tight: '#8A5208', unsure: '#3B4380', no: RED, none: GREY }, date = v => new Date(v).toLocaleString(lang() === 'el' ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), letter = i => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i % 26] + (i > 25 ? Math.floor(i / 26) : '');

export async function collect(compare) {
  const room = JSON.parse(JSON.stringify(S.room)), items = room.items.filter(i => !flat(i)), w = JSON.parse(JSON.stringify(road())), asks = new Set(), P = []; let C = null; for (let i = 0; i < 5 && !C; i++) C = await check(S.room);
  for (const it of items) { const f = await card(it), H = hardest(spot(room, it)), way = f.way || solve(it, w), W = wayVerdict(way), ask = H && askFor(H); if (ask) asks.add(askText(ask, named(ask, room))); if (way.each) asks.add(thing(it.kind) + ': ' + t('cmp_o_turn')); else if (W.ask) asks.add(W.ask.text); const roof = ceilingText(room, it), room1 = roof && f.state !== 'unsure' && RANK[f.state] < 3 && spot(room, it).some(s => s.axis === 'up' && s.state === 'no') ? 'no' : f.state; P.push({ it, state: room1, hard: H, way, wayWord: W, roof, all: way.state !== 'none' && RANK[way.state] > RANK[room1] ? way.state : room1 }); }
  const R = compare ? await import('./screens/compare.js').then(async m => { const L = await m.results(); for (const r of L) for (const a of r.asks) asks.add(r.p.name + ': ' + a); return { list: m.order(L), advice: L.length ? m.advice(L) : null, source: m.source }; }) : null;
  return { room, items: P, rugs: room.items.filter(flat), way: w, warnings: C ? C.warnings.map(q => ({ red: q.red, text: warnText(q) })) : [], asks: [...asks], compare: R, made: Date.now(), name: nameOf(S.room) };
}

/* ---------- a page that breaks by itself ---------- */
export function writer(sz) {
  const out = []; let p = null, y = 0; const L = 14, font = (mm, w) => `${w} ${mm * MM}px ${NUM}`, wide = () => p.w - 2 * L, page = () => { p = blank(sz); out.push(p.cv); y = 17; return p; }, room = mm => { if (!p || y + mm > p.h - 17) page(); };
  /* words that are longer than the line, such as an address, are cut into pieces that fit */
  const wrap = (s, mm, w, width) => { const c = p.c; s = tidy(s); c.font = font(mm, w); const W = width * MM, res = []; let line = ''; for (let q of String(s).split(/\s+/)) { while (c.measureText(q).width > W) { let n = q.length; while (n > 1 && c.measureText(q.slice(0, n)).width > W) n--; if (line) { res.push(line); line = ''; } res.push(q.slice(0, n)); q = q.slice(n); } const next = line ? line + ' ' + q : q; if (c.measureText(next).width > W) { res.push(line); line = q; } else line = next; } if (line) res.push(line); return res; };
  const put = (s, x, yy, mm, w, col) => { p.c.font = font(mm, w); p.c.fillStyle = col; p.c.textAlign = 'left'; p.c.fillText(s, x * MM, yy * MM); };
  const para = (s, o = {}) => { const mm = o.mm || 3.8, w = o.w || 500, x = L + (o.in || 0); room(mm * 1.4); const ls = wrap(s, mm, w, p.w - L - x); for (const l of ls) { room(mm * 1.4); put(l, x, y + mm, mm, w, o.col || INK); y += mm * 1.4; } y += o.gap === undefined ? 1.2 : o.gap; };
  const rule = () => { p.c.strokeStyle = '#C3CECB'; p.c.lineWidth = 0.2 * MM; p.c.beginPath(); p.c.moveTo(L * MM, y * MM); p.c.lineTo((p.w - L) * MM, y * MM); p.c.stroke(); };
  return { out, para, room, page: () => page(), head(s) { room(30); y += 3; para(s, { mm: 5.6, w: 700, gap: 1.5 }); }, title(s) { para(s, { mm: 8.4, w: 700, gap: 1 }); },
    /* cells: [text, share of the width, weight, colour] */
    row(cells) { const mm = 3.6; if (!p) page(); const all = cells.reduce((q, c) => q + c[1], 0), W = wide(), B = cells.map(c => wrap(c[0], mm, c[2] || 500, W * c[1] / all - 3)), n = Math.max(...B.map(b => b.length)), H = n * mm * 1.36 + 2.6; room(H); let x = L; B.forEach((b, i) => { b.forEach((l, k) => put(l, x, y + 1 + mm * 1.36 * k + mm, mm, cells[i][2] || 500, cells[i][3] || INK)); x += W * cells[i][1] / all; }); y += H; rule(); },
    picture(H, f) { room(H + 2); p.c.save(); f(p.c, [L * MM, y * MM, wide() * MM, H * MM]); p.c.restore(); y += H + 2; }, sheet(cv) { out.push(cv); p = null; }, gap(mm) { y += mm; } };
}

export function draw(D, sz = 'a4') {
  const r = D.room, d = writer(sz), n1 = v => String(Math.round(v * 10) / 10).replace('.', lang() === 'el' ? ',' : '.'), size = L => L.map(n1).join(' × ') + ' ' + t('cm'), ws = walls(r.poly), worst = D.items.reduce((q, i) => RANK[i.all] > RANK[q] ? i.all : q, 'fits');
  d.title(t('rep_title', { name: D.name })); d.para(t('rep_made', { d: date(D.made) }) + ' · ' + roomLabel(r), { col: GREY, gap: 3 });
  d.head(t('rep_sum')); if (D.compare && D.compare.advice) { d.para(t('rep_c') + ': ' + D.compare.advice.word, { mm: 5, w: 700, col: COL[D.compare.advice.state] }); for (const s of D.compare.advice.why) d.para(s); } if (D.items.length) { d.gap(1.5); d.para(t('rep_i') + ': ' + (worst === 'no' && D.items.length > 1 ? t('rep_notAll') : longWord(worst) + '.'), { mm: 5, w: 700, col: COL[worst] }); for (const [i, q] of D.items.entries()) d.para((i + 1) + '. ' + thing(q.it.kind) + ': ' + longWord(q.all) + '.', { col: COL[q.all], w: 600, gap: 0.4 }); }
  d.head(t('rep_open')); if (D.asks.length) for (const a of D.asks) d.para('• ' + a, { w: 600 }); else d.para(t('rep_openNo'));
  d.picture(96, (g, b) => mini(g, r, b, { paper: true, th: 4.4 * MM }));
  d.head(t('rep_m')); d.para(t('rep_mS'), { col: GREY }); for (const q of lines(r)) { if (q.what === 'item') continue; const f = full(q.m), o = q.what === 'opening' ? r.openings.find(z => z.id === q.id) : null, name = q.what === 'wall' ? t('wa_p_wall') + ' ' + letter(q.i) + (r.poly.length === 4 ? ' + ' + letter(q.i + 2) : '') + ' · ' + n1(ws[q.i].len) + ' ' + t('cm') : labelOf(q, r) + ' · ' + n1(q.m.v) + ' ' + t('cm') + (o ? ' · ' + t('wa_p_wall') + ' ' + letter(o.wall) + ', ' + n1(o.at) + ' ' + t('cm') : ''); d.row([[name, 5, 700], [told(q.m, true), 7, 500, f.confidence === 'none' ? RED : INK], [q.m.t ? date(q.m.t) : '–', 3, 500, GREY]]); }
  if (D.items.length || D.rugs.length) { d.head(t('rep_i')); [...D.items, ...D.rugs.map(it => ({ it, flat: true }))].forEach((q, i) => { const it = q.it, S3 = lines({ ...r, items: [it] }).filter(z => z.what === 'item'); d.para((i + 1) + '. ' + thing(it.kind) + ' · ' + size([it.w, it.d, it.h]), { mm: 4.3, w: 700, gap: 0.6 }); d.para(t('rep_at', { x: n1(it.x) + ' ' + t('cm'), y: n1(it.y) + ' ' + t('cm'), r: Math.round(it.r) }), { in: 5, col: GREY, gap: 0.4 }); d.para(S3.map(z => labelOf(z, r).split(' · ')[1] + ': ' + told(z.m)).join('; '), { in: 5, col: GREY, gap: 0.6 }); if (q.flat) return; d.para(t('cmp_room') + ': ' + longWord(q.state) + '. ' + (q.roof ? q.roof + (/[.!]$/.test(q.roof) ? '' : '.') + ' ' : '') + (q.hard && q.state !== 'no' ? leftText(q.hard) : ''), { in: 5, w: 600, col: COL[q.state], gap: 0.4 }); if (q.way.at >= 0) { d.para(t('cmp_way') + ': ' + q.wayWord.word + '. ' + (q.wayWord.sub || '') + ' ' + limitText(q.way) + '.', { in: 5, w: 600, col: COL[q.way.state], gap: 0.4 }); q.way.loads.forEach((l, k) => d.para((q.way.packed ? t('rep_box', { n: k + 1 }) : t('rep_piece')) + ' · ' + size(l.s) + ' · ' + deliveryState(l.state) + (l.at >= 0 ? ' (#' + (l.at + 1) + ')' : ''), { in: 10, col: GREY, gap: 0.3 })); } d.gap(1.6); }); }
  if (D.way.list.length) { d.head(t('rep_w')); D.way.list.forEach((o, i) => { const Q = doubts(o, r); d.row([['#' + (i + 1) + ' ' + t('wa_' + o.kind), 3, 700], [Object.keys(SIZES[o.kind]).map(k => t('wa_k_' + k) + ' ' + told(Q[k])).join('; '), 11, 500]]); }); d.gap(1.5); d.para(t('rep_air', { n: n1((D.way.air || 0) + (D.way.error || 0)) + ' ' + t('cm'), b: n1(Number.isFinite(D.way.boxOff) ? D.way.boxOff : 1) + ' ' + t('cm') })); const known = D.items.filter(q => q.way.at >= 0); d.para(t(known.length && known.every(q => q.way.continuous) ? 'rep_whole' : 'rep_wholeNo'), { w: 600 }); }
  d.head(t('rep_warn')); if (D.warnings.length) for (const q of D.warnings) d.para('• ' + q.text, { col: q.red ? RED : INK, w: q.red ? 650 : 500 }); else d.para(t('rep_noWarn'));
  if (D.compare && D.compare.list.length) { d.head(t('rep_c')); D.compare.list.forEach((q, i) => { const p = q.p; d.para((i + 1) + '. ' + p.name + (p.maker ? ' · ' + p.maker : '') + (p.no ? ' · ' + p.no : ''), { mm: 4.6, w: 700, gap: 0.8 }); if (q.placed) d.picture(62, (g, b) => mini(g, { ...r, items: [...r.items, q.placed] }, b, { paper: true, sel: 'cmp', th: 3.8 * MM })); d.para(size(p.dims) + ' · ' + D.compare.source(p), { in: 5, col: GREY, gap: 0.4 }); if (p.url) d.para(p.url, { in: 5, mm: 3.3, col: GREY, gap: 0.4 }); d.para(t('cmp_room') + ': ' + longWord(q.room) + '. ' + (q.hard ? leftText(q.hard) + ' ' : '') + (q.walk !== null ? t('cmp_walk', { n: span(q.walk) }) + '.' : ''), { in: 5, w: 600, col: COL[q.room], gap: 0.4 }); if (q.way.at >= 0) d.para(t('cmp_way') + ': ' + q.wayWord.word + '. ' + limitText(q.way) + '.', { in: 5, w: 600, col: COL[q.way.state], gap: 0.4 }); d.para(q.boxed ? t('cmp_boxes', { l: p.cartons.map(b => b.join('×')).join(', ') }) : t('cmp_noBox'), { in: 5, gap: 0.4 }); if (q.places.length > 1) d.para(t('cmp_other') + ': ' + q.places.filter((_, k) => k !== q.at).map(z => `${n1(z.x)} / ${n1(z.y)}, ${Math.round(z.r)}°`).join('; '), { in: 5, col: GREY, gap: 0.4 }); for (const a of q.asks) d.para(t('cmp_why_open', { what: a }), { in: 5, w: 600, gap: 0.4 }); d.gap(3); }); d.para(t('cmp_again') + ' ' + t('cmp_ads') + ' ' + t('cmp_picture'), { col: GREY }); }
  d.head(t('rep_a')); for (let i = 1; i <= 6; i++) d.para('• ' + t('rep_a' + i)); const sheet = plan(r, sz); d.sheet(sheet.cv);
  d.out.forEach((cv, i) => { const c = cv.getContext('2d'); c.font = `600 ${3.3 * MM}px ${NUM}`; c.fillStyle = GREY; c.textAlign = 'right'; c.fillText(t('rep_page', { i: i + 1, n: d.out.length }), cv.width - 14 * MM, cv.height - 7 * MM); c.textAlign = 'left'; c.fillText(t('brand') + ' · ' + new Date(D.made).toLocaleDateString(lang() === 'el' ? 'el-GR' : 'en-GB'), 14 * MM, cv.height - 7 * MM); }); return { out: d.out, scale: sheet.n };
}
export async function report(A, compare = false) {
  if (compare) { const { gate } = await import('./pay.js'); if (!await gate(A)) return; } say(t('making'), null, 20000); const D = await collect(compare); say(t('making'), null, 1);
  paperSheet(A, 'rep_h', sz => { const q = draw(D, sz); return { out: q.out, hint: t('wa_p_pages', { n: q.out.length }) + '.' }; }, fileName('pdf').replace('pithami-', 'pithami-report-')); if (compare) import('./pay.js').then(m => m.delivered()).catch(() => { });
}
