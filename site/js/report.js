/* The whole answer on paper: summary, plan to scale, every length with its limits and its source, every piece, the way in, warnings, what is left to measure, the comparison, the assumptions.
   Text is wrapped and carried on to the next page; nothing is shrunk to fit and nothing is left out.
     report(A, withComparison)   collect(withComparison) → data   draw(data, size) → canvases (test/report-browser.cjs reads every word that is drawn) */
import { S, nameOf } from './store.js';
import { t, thing, lang, exact } from './words.js';
import './words-more.js';
import { walls } from './geom.js';
import { flat } from './catalog.js';
import { check } from './engine.js';
import { spot, hardest, askFor, RANK, full } from './sure.js';
import { longWord, span, named, askText, told, leftText, tidy } from './words-sure.js';
import { lines, labelOf } from './screens/doubt.js';
import { warnText } from './screens/answer.js';
import { road, solve, verdict as wayVerdict, limitText, deliveryState, routeWord, options, optionText } from './screens/way.js';
import { doubts, breakdown, routeOverrides } from './delivery.js';
import { SIZES } from './path.js';
import { facts as card, mini } from './shop-card.js';
import { blank, plan, paperSheet, recordText, mmPx as MM } from './print.js';
import { roomLabel, ceilingNote } from './status.js';
import { say } from './dom.js';
import { fileName } from './screens/menu.js';
import { NUM } from './draw.js';

const INK = '#14302D', GREY = '#4C605B', RED = '#A52B11', COL = { fits: '#1D6B40', tight: '#8A5208', unsure: '#3B4380', no: RED, none: GREY }, date = v => new Date(v).toLocaleString(lang() === 'el' ? 'el-GR' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }), letter = i => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i % 26] + (i > 25 ? Math.floor(i / 26) : '');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export async function collect(compare) {
  const room = JSON.parse(JSON.stringify(S.room)), items = room.items.filter(i => !flat(i)), w = JSON.parse(JSON.stringify(road())), asks = new Set(), P = []; let C = null; for (let i = 0; i < 5 && !C; i++) C = await check(S.room);
  for (const it of items) { const f = await card(it), H = hardest(spot(room, it)), way = f.way || solve(it, w), W = wayVerdict(way), ask = H && askFor(H); if (ask) asks.add(askText(ask, named(ask, room))); if (way.each) asks.add(thing(it.kind) + ': ' + t('cmp_o_turn')); else if (W.ask) asks.add(W.ask.text); const roof = ceilingNote(room, it), room1 = roof && f.state !== 'unsure' && RANK[f.state] < 3 && spot(room, it).some(s => s.axis === 'up' && s.state === 'no') ? 'no' : f.state; P.push({ it, state: room1, hard: H, way, wayWord: W, parts: breakdown(way, room1, room), alt: optionText(options(it, w), it), roof, all: way.state !== 'none' && RANK[way.state] > RANK[room1] ? way.state : room1 }); }
  const R = compare ? await import('./screens/compare.js').then(async m => { const L = await m.results(); for (const r of L) for (const a of r.asks) asks.add(r.p.name + ': ' + a); return { list: m.order(L), advice: L.length ? m.advice(L) : null, source: m.source }; }) : null;
  return { room, items: P, rugs: room.items.filter(flat), way: w, warnings: C ? C.warnings.map(q => ({ red: q.red, text: warnText(q) })) : [], asks: [...asks], compare: R, made: Date.now(), name: nameOf(S.room) };
}

/* ---------- a page that breaks by itself ---------- */
export function writer(sz) {
  const out = []; let p = null, y = 0; const L = 14, font = (mm, w) => `${w} ${mm * MM}px ${NUM}`, wide = () => p.w - 2 * L, page = () => { p = blank(sz); out.push(p.cv); y = 17; return p; }, room = mm => { if (!p || y + mm > p.h - 17) page(); };
  /* words that are longer than the line, such as an address, are cut into pieces that fit */
  const wrap = (s, mm, w, width) => { const c = p.c; s = tidy(s); c.font = font(mm, w); const W = width * MM, res = []; let line = ''; for (let q of String(s).split(/\s+/)) { while (c.measureText(q).width > W) { let n = q.length; while (n > 1 && c.measureText(q.slice(0, n)).width > W) n--; if (line) { res.push(line); line = ''; } res.push(q.slice(0, n)); q = q.slice(n); } const next = line ? line + ' ' + q : q; if (c.measureText(next).width > W) { res.push(line); line = q; } else line = next; } if (line) res.push(line); return res; };
  const put = (s, x, yy, mm, w, col, tag = 'P') => { p.c.font = font(mm, w); p.c.fillStyle = col; p.c.textAlign = 'left'; p.c.fillText(s, x * MM, yy * MM); recordText(p.cv, s, x, yy, mm, { tag, weight: w, widthMm: p.c.measureText(s).width / MM }); };
  const para = (s, o = {}) => { const mm = o.mm || 3.8, w = o.w || 500, x = L + (o.in || 0), tag = o.tag || 'P'; room(mm * 1.4); const ls = wrap(s, mm, w, p.w - L - x); for (const l of ls) { room(mm * 1.4); put(l, x, y + mm, mm, w, o.col || INK, tag); y += mm * 1.4; } y += o.gap === undefined ? 1.2 : o.gap; };
  const rule = () => { p.c.strokeStyle = '#C3CECB'; p.c.lineWidth = 0.2 * MM; p.c.beginPath(); p.c.moveTo(L * MM, y * MM); p.c.lineTo((p.w - L) * MM, y * MM); p.c.stroke(); };
  return { out, para, room, page: () => page(), head(s) { room(30); y += 3; para(s, { mm: 5.6, w: 700, gap: 1.5, tag: 'H2' }); }, title(s) { para(s, { mm: 8.4, w: 700, gap: 1, tag: 'H1' }); },
    /* cells: [text, share of the width, weight, colour] */
    row(cells) { const mm = 3.6; if (!p) page(); const all = cells.reduce((q, c) => q + c[1], 0), W = wide(), B = cells.map(c => wrap(c[0], mm, c[2] || 500, W * c[1] / all - 3)), n = Math.max(...B.map(b => b.length)), H = n * mm * 1.36 + 2.6; room(H); let x = L; B.forEach((b, i) => { b.forEach((l, k) => put(l, x, y + 1 + mm * 1.36 * k + mm, mm, cells[i][2] || 500, cells[i][3] || INK)); x += W * cells[i][1] / all; }); y += H; rule(); },
    picture(H, f) { room(H + 2); p.c.save(); f(p.c, [L * MM, y * MM, wide() * MM, H * MM]); p.c.restore(); y += H + 2; }, sheet(cv) { out.push(cv); p = null; }, gap(mm) { y += mm; } };
}

function breakdownLine(P) {
  const lbl = s => s === 'none' ? '–' : deliveryState(s);
  return `${t('wa_v_openings')}: ${lbl(P.openings)} · ${t('wa_v_turns')}: ${lbl(P.turns)} · ${t('wa_v_continuous')}: ${routeWord(P.continuousRoute)} · ${t('wa_v_basis')}: ${t(P.basis === 'cartons' ? 'cartons' : 'assembled')}`;
}

/* where a piece stands: the same words on paper and in the file */
const placeText = it => t('rep_at', { x: exact(it.x) + ' ' + t('cm'), y: exact(it.y) + ' ' + t('cm'), r: Math.round(it.r) });
const helpText = way => { const off = ['legs', 'pack', 'leaf'].filter(k => way.off[k] && (k === 'leaf' || !way.packed)); return off.length ? off.map(k => t('wa_h_' + k)).join(' · ') + ' · ' + t('wa_air') + ' ' + exact(way.air) + ' ' + t('cm') : ''; };
const loadText = (way, l, k) => (way.packed ? t('rep_box', { n: k + 1 }) : t('rep_piece')) + ' · ' + l.s.map(exact).join(' × ') + ' ' + t('cm') + ' · ' + deliveryState(l.state) + (l.at >= 0 ? ' (#' + (l.at + 1) + ')' : '');
const sizesText = (r, it) => lines({ ...r, items: [it] }).filter(z => z.what === 'item').map(z => labelOf(z, r).split(' · ')[1] + ': ' + told(z.m)).join('; ');
const roomText = q => t('cmp_room') + ': ' + longWord(q.state) + '. ' + (q.roof ? q.roof + (/[.!]$/.test(q.roof) ? '' : '.') + ' ' : '') + (q.hard && q.state !== 'no' && !q.hard.open ? leftText(q.hard) : '');

const titleOf = D => t(D.compare ? 'rep_pass' : 'rep_title', { name: D.name });
export function draw(D, sz = 'a4') {
  const r = D.room, d = writer(sz), n1 = exact, size = L => L.map(n1).join(' × ') + ' ' + t('cm'), ws = walls(r.poly), worst = D.items.reduce((q, i) => RANK[i.all] > RANK[q] ? i.all : q, 'fits');
  const isDraft = !!r.guess?.draft;
  d.title(titleOf(D)); d.para(t('rep_made', { d: date(D.made) }) + ' · ' + roomLabel(r), { col: GREY, gap: 3 });
  d.head(t('rep_sum')); if (isDraft) d.para(t('draftStatus') + ' — ' + t('unknownWall'), { mm: 4.8, w: 700, col: RED }); if (D.compare && D.compare.advice) { d.para(t('rep_c') + ': ' + D.compare.advice.word, { mm: 5, w: 700, col: COL[D.compare.advice.state] }); for (const s of D.compare.advice.why) d.para(s); } if (D.items.length) { d.gap(1.5); const wState = isDraft ? 'unsure' : worst; d.para(t('rep_i') + ': ' + (wState === 'no' && D.items.length > 1 ? t('rep_notAll') : longWord(wState) + '.'), { mm: 5, w: 700, col: COL[wState] }); for (const [i, q] of D.items.entries()) { const qState = isDraft ? 'unsure' : q.all; d.para((i + 1) + '. ' + thing(q.it.kind) + ': ' + longWord(qState) + '.', { col: COL[qState], w: 600, gap: 0.4 }); } }
  d.head(t('rep_open')); if (D.asks.length) for (const a of D.asks) d.para('• ' + a, { w: 600 }); else if (isDraft) d.para('• ' + t('unknownWall'), { w: 600 }); else d.para(t('rep_openNo'));
  if (!isDraft) d.picture(96, (g, b) => mini(g, r, b, { paper: true, th: 4.4 * MM }));
  d.head(t('rep_m')); if (isDraft) { d.para(t('unknownWall'), { col: RED, w: 600 }); } else { d.para(t('rep_mS'), { col: GREY }); for (const q of lines(r)) { if (q.what === 'item') continue; const f = full(q.m), o = q.what === 'opening' ? r.openings.find(z => z.id === q.id) : null, name = q.what === 'wall' ? t('wa_p_wall') + ' ' + letter(q.i) + (r.poly.length === 4 ? ' + ' + letter(q.i + 2) : '') + ' · ' + (q.m.gone ? '?' : n1(ws[q.i].len) + ' ' + t('cm')) : labelOf(q, r) + ' · ' + (q.m.gone ? '?' : n1(q.m.v) + ' ' + t('cm')) + (o ? ' · ' + t('wa_p_wall') + ' ' + letter(o.wall) + ', ' + n1(o.at) + ' ' + t('cm') : ''); d.row([[name, 5, 700], [told(q.m, true), 7, 500, f.confidence === 'none' ? RED : INK], [q.m.t ? date(q.m.t) : '–', 3, 500, GREY]]); } }
  if (D.items.length || D.rugs.length) { d.head(t('rep_i')); [...D.items, ...D.rugs.map(it => ({ it, flat: true }))].forEach((q, i) => { const it = q.it; d.para((i + 1) + '. ' + thing(it.kind) + ' · ' + size([it.w, it.d, it.h]), { mm: 4.3, w: 700, gap: 0.6 }); d.para(placeText(it), { in: 5, col: GREY, gap: 0.4 }); d.para(sizesText(r, it), { in: 5, col: GREY, gap: 0.6 }); if (q.flat) return; d.para(roomText(q), { in: 5, w: 600, col: COL[q.state], gap: 0.4 }); if (q.way.at >= 0) { d.para(t('cmp_way') + ': ' + q.wayWord.word + '. ' + (q.wayWord.sub || '') + ' ' + limitText(q.way) + '.', { in: 5, w: 600, col: COL[q.way.state], gap: 0.4 }); const help = helpText(q.way); if (help) d.para(help, { in: 5, w: 600, gap: 0.3 }); for (const s of q.alt || []) d.para(s, { in: 5, w: 600, gap: 0.3 }); d.para(breakdownLine(q.parts || breakdown(q.way, q.state, r)), { in: 5, col: GREY, gap: 0.3 }); q.way.loads.forEach((l, k) => d.para(loadText(q.way, l, k), { in: 10, col: GREY, gap: 0.3 })); } d.gap(1.6); }); }
  if (D.way.list.length) { d.head(t('rep_w')); D.way.list.forEach((o, i) => { const Q = doubts(o, r), ov = routeOverrides(o, r), ovNote = ov.overrides.length ? ' · ' + t('wa_v_override', { k: ov.overrides.map(k => t('wa_k_' + k)).join(', '), w: Math.round(ov.door.w), h: Math.round(ov.door.h) }) : ''; d.row([['#' + (i + 1) + ' ' + t('wa_' + o.kind), 3, 700], [Object.keys(SIZES[o.kind]).map(k => t('wa_k_' + k) + ' ' + told(Q[k])).join('; ') + ovNote, 11, 500]]); }); d.gap(1.5); d.para(t('rep_air', { n: n1((D.way.air || 0) + (D.way.error || 0)) + ' ' + t('cm'), b: n1(Number.isFinite(D.way.boxOff) ? D.way.boxOff : 1) + ' ' + t('cm') })); const known = D.items.filter(q => q.way.at >= 0); d.para(t(known.length && known.every(q => q.way.continuous) ? 'rep_whole' : 'rep_wholeNo'), { w: 600 }); }
  d.head(t('rep_warn')); if (D.warnings.length) for (const q of D.warnings) d.para('• ' + q.text, { col: q.red ? RED : INK, w: q.red ? 650 : 500 }); else d.para(t('rep_noWarn'));
  if (D.compare && D.compare.list.length) { d.head(t('rep_c')); D.compare.list.forEach((q, i) => { const p = q.p; d.para((i + 1) + '. ' + p.name + (p.maker ? ' · ' + p.maker : '') + (p.no ? ' · ' + p.no : ''), { mm: 4.6, w: 700, gap: 0.8 }); if (q.placed) d.picture(62, (g, b) => mini(g, { ...r, items: [...q.rest, q.placed] }, b, { paper: true, sel: 'cmp', th: 3.8 * MM })); d.para(size(p.dims) + ' · ' + D.compare.source(p), { in: 5, col: GREY, gap: 0.4 }); if (p.url) d.para(p.url, { in: 5, mm: 3.3, col: GREY, gap: 0.4 }); d.para(t('cmp_room') + ': ' + longWord(q.room) + '. ' + (q.roof ? q.roof + ' ' : '') + (q.hard && !q.hard.open ? leftText(q.hard) + ' ' : '') + (q.walk !== null ? t('cmp_walk', { n: span(q.walk) }) + '.' : '') + (q.old ? ' ' + t('cmp_instead', { A: thing(q.old.kind) }) + '.' : ''), { in: 5, w: 600, col: COL[q.room], gap: 0.4 }); if (q.way.at >= 0) { d.para(t('cmp_way') + ': ' + q.wayWord.word + '. ' + limitText(q.way) + '.', { in: 5, w: 600, col: COL[q.way.state], gap: 0.4 }); d.para(breakdownLine(q.parts || breakdown(q.way, q.room, r)), { in: 5, col: GREY, gap: 0.3 }); for (const s of q.alt || []) d.para(s, { in: 5, w: 600, gap: 0.3 }); } d.para(q.boxed ? t('cmp_boxes', { l: p.cartons.map(b => b.map(exact).join('×')).join(', ') }) : t('cmp_noBox'), { in: 5, gap: 0.4 }); if (q.places.length > 1) d.para(t('cmp_other') + ': ' + q.places.filter((_, k) => k !== q.at).map(z => `${n1(z.x)} / ${n1(z.y)}, ${Math.round(z.r)}°`).join('; '), { in: 5, col: GREY, gap: 0.4 }); for (const a of q.asks) d.para(t('cmp_why_open', { what: a }), { in: 5, w: 600, gap: 0.4 }); d.gap(3); }); d.para(t('cmp_again') + ' ' + t('cmp_ads') + ' ' + t('cmp_picture'), { col: GREY }); }
  d.head(t('rep_a')); for (let i = 1; i <= 6; i++) d.para('• ' + t('rep_a' + i));
  let scale = 50;
  if (!isDraft) { const sheet = plan(r, sz); d.sheet(sheet.cv); scale = sheet.n; }
  d.out.forEach((cv, i) => {
    const c = cv.getContext('2d'), footY = cv.height / MM - 7, leftS = t('brand') + ' · ' + new Date(D.made).toLocaleDateString(lang() === 'el' ? 'el-GR' : 'en-GB'), rightS = t('rep_page', { i: i + 1, n: d.out.length });
    c.font = `600 ${3.3 * MM}px ${NUM}`; c.fillStyle = GREY;
    c.textAlign = 'right'; c.fillText(rightS, cv.width - 14 * MM, cv.height - 7 * MM);
    recordText(cv, rightS, cv.width / MM - 14, footY, 3.3, { align: 'right', weight: 600, widthMm: c.measureText(rightS).width / MM });
    c.textAlign = 'left'; c.fillText(leftS, 14 * MM, cv.height - 7 * MM);
    recordText(cv, leftS, 14, footY, 3.3, { align: 'left', weight: 600, widthMm: c.measureText(leftS).width / MM });
  });
  return { out: d.out, scale };
}

/* the plan as a picture inside the file, with the same facts in words beside every piece */
function planPicture(r, D) {
  try { const cv = document.createElement('canvas'); cv.width = 1200; cv.height = 840; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1200, 840); mini(g, r, [20, 20, 1160, 800], { paper: true, th: 24 }); const alt = [t('rep_plan'), ...[...D.items.map(q => q.it), ...D.rugs].map((it, i) => (i + 1) + '. ' + thing(it.kind) + ': ' + placeText(it))].join('. '); return `<img class="plan" src="${cv.toDataURL('image/png')}" width="1200" height="840" alt="${esc(alt)}">`; } catch { return ''; }
}
/* Structured, selectable, accessible semantic HTML report with @page A4/Letter print rules */
export function reportHtml(D, sz = 'a4') {
  const r = D.room, isDraft = !!r.guess?.draft, n1 = exact, size = L => L.map(n1).join(' × ') + ' ' + t('cm'), ws = walls(r.poly), worst = D.items.reduce((q, i) => RANK[i.all] > RANK[q] ? i.all : q, 'fits');
  const sec = (heading, body) => `<section><h2>${esc(heading)}</h2>${body}</section>`;
  const mRows = isDraft ? `<p class="bad">${esc(t('unknownWall'))}</p>` :
    `<table><thead><tr><th>${esc(t('wa_p_wall'))}</th><th>${esc(t('su_how'))}</th><th>${esc(t('rep_date'))}</th></tr></thead><tbody>` +
    lines(r).filter(q => q.what !== 'item').map(q => {
      const o = q.what === 'opening' ? r.openings.find(z => z.id === q.id) : null;
      const name = q.what === 'wall' ? t('wa_p_wall') + ' ' + letter(q.i) + (r.poly.length === 4 ? ' + ' + letter(q.i + 2) : '') + ' · ' + (q.m.gone ? '?' : n1(ws[q.i].len) + ' ' + t('cm')) : labelOf(q, r) + ' · ' + (q.m.gone ? '?' : n1(q.m.v) + ' ' + t('cm')) + (o ? ' · ' + t('wa_p_wall') + ' ' + letter(o.wall) + ', ' + n1(o.at) + ' ' + t('cm') : '');
      return `<tr><td>${esc(name)}</td><td>${esc(told(q.m, true))}</td><td>${esc(q.m.t ? date(q.m.t) : '–')}</td></tr>`;
    }).join('') + '</tbody></table>';
  const iRows = D.items.length || D.rugs.length ? '<ol>' + D.items.map(q => {
    const P = q.parts || breakdown(q.way, q.state, r);
    return `<li><strong>${esc(thing(q.it.kind))} · ${esc(size([q.it.w, q.it.d, q.it.h]))}</strong><br>${isDraft ? '' : esc(placeText(q.it)) + '<br>'}${esc(sizesText(r, q.it))}<br>${esc(isDraft ? t('cmp_room') + ': ' + longWord('unsure') : roomText(q))}${q.way.at >= 0 ? `<br>${esc(t('cmp_way'))}: ${esc(q.wayWord.word)} · ${esc(q.wayWord.sub || '')} ${esc(limitText(q.way))}${helpText(q.way) ? '<br>' + esc(helpText(q.way)) : ''}${(q.alt || []).map(s => '<br>' + esc(s)).join('')}<br>${esc(breakdownLine(P))}${q.way.loads.map((l, k) => '<br>' + esc(loadText(q.way, l, k))).join('')}` : ''}</li>`;
  }).join('') + D.rugs.map(it => `<li><strong>${esc(thing(it.kind))} · ${esc(size([it.w, it.d, it.h]))}</strong>${isDraft ? '' : '<br>' + esc(placeText(it))}</li>`).join('') + '</ol>' : '';
  const wRows = D.way.list.length ? '<ul>' + D.way.list.map((o, i) => {
    const Q = doubts(o, r), ov = routeOverrides(o, r);
    const ovS = ov.overrides.length ? ' · ' + t('wa_v_override', { k: ov.overrides.map(k => t('wa_k_' + k)).join(', '), w: Math.round(ov.door.w), h: Math.round(ov.door.h) }) : '';
    return `<li><strong>#${i + 1} ${esc(t('wa_' + o.kind))}</strong>: ${esc(Object.keys(SIZES[o.kind]).map(k => t('wa_k_' + k) + ' ' + told(Q[k])).join('; ') + ovS)}</li>`;
  }).join('') + '</ul>' : '';
  const cRows = D.compare && D.compare.list.length ? '<ol>' + D.compare.list.map(q => {
    const p = q.p, P = q.parts || breakdown(q.way, q.room, r);
    return `<li><strong>${esc(p.name)}</strong> (${esc(size(p.dims))})${p.url ? ` — <a href="${esc(p.url)}" rel="noopener noreferrer">${esc(p.url)}</a>` : ''}<br>${esc(t('cmp_room'))}: ${esc(longWord(q.room))}${q.roof ? '. ' + esc(q.roof) : ''}${q.way.at >= 0 ? `<br>${esc(t('cmp_way'))}: ${esc(q.wayWord.word)} · ${esc(breakdownLine(P))}${(q.alt || []).map(s => '<br>' + esc(s)).join('')}` : ''}</li>`;
  }).join('') + '</ol>' : '';
  const aRows = '<ul>' + [1, 2, 3, 4, 5, 6].map(i => `<li>${esc(t('rep_a' + i))}</li>`).join('') + '</ul>';
  return `<!doctype html><html lang="${esc(lang())}"><head><meta charset="utf-8"><title>${esc(titleOf(D))}</title><style>@page{size:${sz === 'letter' ? 'letter' : 'A4'};margin:14mm}body{font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#14302D;line-height:1.45;max-width:860px;margin:24px auto;padding:0 16px}h1{font-size:1.6rem;margin:0 0 4px}h2{font-size:1.15rem;border-bottom:1px solid #C3CECB;padding-bottom:4px;margin-top:22px}table{width:100%;border-collapse:collapse;font-size:.92rem}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #DCE4E2}.meta{color:#4C605B;font-size:.92rem}.bad{color:#A52B11;font-weight:600}.plan{display:block;width:100%;height:auto}li{margin-bottom:10px}</style></head><body><main><h1>${esc(titleOf(D))}</h1><p class="meta">${esc(t('rep_made', { d: date(D.made) }) + ' · ' + roomLabel(r))}</p>${sec(t('rep_sum'), (isDraft ? `<p class="bad">${esc(t('draftStatus') + ' — ' + t('unknownWall'))}</p>` : '') + (D.compare?.advice ? `<p><strong>${esc(t('rep_c') + ': ' + D.compare.advice.word)}</strong></p>${D.compare.advice.why.map(s => `<p>${esc(s)}</p>`).join('')}` : '') + (D.items.length ? `<p><strong>${esc(t('rep_i'))}:</strong> ${esc(longWord(isDraft ? 'unsure' : worst))}</p>` : ''))}${sec(t('rep_open'), D.asks.length ? '<ul>' + D.asks.map(a => `<li>${esc(a)}</li>`).join('') + '</ul>' : `<p>${esc(isDraft ? t('unknownWall') : t('rep_openNo'))}</p>`)}${isDraft ? '' : sec(t('rep_plan'), planPicture(r, D))}${sec(t('rep_m'), mRows)}${iRows ? sec(t('rep_i'), iRows) : ''}${wRows ? sec(t('rep_w'), wRows) : ''}${sec(t('rep_warn'), D.warnings.length ? '<ul>' + D.warnings.map(q => `<li${q.red ? ' class="bad"' : ''}>${esc(q.text)}</li>`).join('') + '</ul>' : `<p>${esc(t('rep_noWarn'))}</p>`)}${cRows ? sec(t('rep_c'), cRows) : ''}${sec(t('rep_a'), aRows)}</main></body></html>`;
}

export async function report(A, compare = false) {
  if (compare) { const { gate } = await import('./pay.js'); if (!await gate(A)) return; } say(t('making'), null, 20000); const D = await collect(compare); say(t('making'), null, 1);
  /* Separate rendered, download_requested, and observable share_completed stages; never infer delivery receipt from opening preview. */
  const onExport = ev => { if (compare) import('./pay.js').then(m => m.recordDelivery(ev.stage, ev.kind)).catch(() => { }); };
  paperSheet(A, 'rep_h', sz => { const q = draw(D, sz); return { out: q.out, hint: t('wa_p_pages', { n: q.out.length }) + '.', html: () => reportHtml(D, sz) }; }, fileName('pdf').replace('pithami-', 'pithami-report-'), null, { onExport });
}
