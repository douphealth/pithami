import {roomLabel,ceilingText,sizeStatus} from './status.js';
/* The room on paper, for a mover or a painter: a plan to scale with the size of every wall, door and piece; a list; the furniture to cut out.
   A4 or US Letter, with a 10 cm line to check the printer. Produces tagged, selectable, searchable Unicode PDF 1.4 and accessible HTML exports. */
import { S, meta, save, nameOf } from './store.js';
import { bounds, walls, onWall, area, perimeter } from './geom.js';
import { gaps } from './fit.js';
import { openM, soft } from './sure.js';
import { flat } from './catalog.js';
import { scene, tape, piece, palette, outline, tuck, NUM, T } from './draw.js';
import { t, thing, metres, one, lang, bare } from './words.js';
import { mark } from './units.js';
import './words-way.js';
import { h, btn, sheet, shut } from './dom.js';
import { fileName } from './screens/menu.js';

const DPI = 220, MM = DPI / 25.4, PT = 72 / 25.4, INK = '#14302D', GREY = '#5E726E', PAPER = { a4: [210, 297], letter: [215.9, 279.4] }, { min, max, round, abs, hypot, atan2, PI } = Math;
/* Letter where it is the usual paper; what a person picks stays */
export const paperSize = () => { const m = meta().paper; return PAPER[m] ? m : lang() === 'en' && /-(US|CA|MX|PH|CL|CO)$/i.test(navigator.language || '') ? 'letter' : 'a4'; };
export function recordText(cv, s, x, y, mm, o = {}) {
  if (!cv) return;
  const str = String(s || '').trim();
  if (!str) return;
  (cv._pdfText ||= []).push({ text: str, x, y, mm, tag: o.tag || 'P', align: o.align || 'left', weight: o.weight || 500, widthMm: o.widthMm || 0 });
}
export function blank(size) { const [w, hh] = PAPER[size] || PAPER.a4, cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = round(w * MM); cv.height = round(hh * MM); cv._pdfText = []; cv._pdfPaper = { w, h: hh }; c.fillStyle = '#FFFFFF'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = INK; c.textBaseline = 'alphabetic'; return { cv, c, w, h: hh }; }
export const text = (c, s, x, y, mm, weight = 600, width = 190, col = INK, al = 'left', tag = 'P') => { c.font = `${weight} ${mm * MM}px ${NUM}`; c.fillStyle = col; c.textAlign = al; c.fillText(s, x * MM, y * MM, width * MM); const wMm = min(width, c.measureText(String(s)).width / MM); recordText(c.canvas, s, x, y, mm, { tag, align: al, weight, widthMm: wMm }); c.textAlign = 'left'; };
export const mmPx = MM;
function check(p) { const c = p.c, y = p.h - 18, x = 12; c.strokeStyle = INK; c.lineWidth = 0.35 * MM; c.beginPath(); c.moveTo(x * MM, y * MM); c.lineTo((x + 100) * MM, y * MM); for (let k = 0; k <= 10; k++) { c.moveTo((x + k * 10) * MM, y * MM); c.lineTo((x + k * 10) * MM, (y - (k % 10 ? 2.5 : 5)) * MM); } c.stroke(); text(c, t('p_check'), 12, y + 5.5, 3.6, 400); }
/* a thin size line between two points, off = how far beside them; the number is upright for the reader. turned = how the sheet is turned */
function size(c, a, b, off, s, turned, o = {}) {
  const L = hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) return; const u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [-u[1], u[0]], A = [a[0] + n[0] * off, a[1] + n[1] * off], B = [b[0] + n[0] * off, b[1] + n[1] * off], tk = 1.3 * MM; c.strokeStyle = o.col || INK; c.lineWidth = 0.2 * MM; c.beginPath(); c.moveTo(...A); c.lineTo(...B); for (const p of [A, B]) { c.moveTo(p[0] - (u[0] + n[0]) * tk * 0.6, p[1] - (u[1] + n[1]) * tk * 0.6); c.lineTo(p[0] + (u[0] + n[0]) * tk * 0.6, p[1] + (u[1] + n[1]) * tk * 0.6); } if (off && !o.bare) for (const [p, q] of [[a, A], [b, B]]) { const k = 1 * MM / abs(off); c.moveTo(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k); c.lineTo(...q); } c.stroke();
  const fs = (o.mm || 3.1) * MM; c.save(); c.font = `700 ${fs}px ${NUM}`; const w = c.measureText(s).width; c.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); let an = atan2(u[1], u[0]); const real = atan2(Math.sin(an + turned), Math.cos(an + turned)); if (real > PI / 2 - 0.01 || real < -PI / 2 - 0.01) an += PI; c.rotate(an); let y = -0.9 * MM, x = 0; if (w > L - 1.5 * MM) y = (o.lift ? -0.9 * MM - fs : -0.9 * MM); c.fillStyle = 'rgba(255,255,255,.9)'; c.fillRect(x - w / 2 - 0.5 * MM, y - fs * 0.8, w + MM, fs * 0.95); c.fillStyle = o.col || INK; c.textAlign = 'center'; c.fillText(s, x, y); c.restore();
}
const cm = v => bare(v), wall = v => mark(v), tag = (c, x, y, s, turned, r = 2.7) => { c.save(); c.translate(x, y); c.rotate(-turned); c.beginPath(); c.arc(0, 0, r * MM, 0, PI * 2); c.fillStyle = INK; c.fill(); c.fillStyle = '#FFFFFF'; c.font = `700 ${r * 1.28 * MM}px ${NUM}`; c.textAlign = 'center'; c.fillText(s, 0, r * 0.46 * MM); c.restore(); }, letter = i => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[i % 26] + (i > 25 ? floorOf(i) : ''), floorOf = i => String(Math.floor(i / 26));
const listed = r => r.items.slice().sort((a, b) => (flat(a) ? 1 : 0) - (flat(b) ? 1 : 0) || b.w * b.d - a.w * a.d);

/* a room that is wider than deep is printed turned to the left: its east is at the top of the sheet */
const sideways = poly => { const b = bounds(poly); return b[2] - b[0] > b[3] - b[1]; };
/* free centimetres around a piece the way the sheet shows them: left, right, up, down */
export const around = (room, id) => { const G = gaps(room, id) || {}; return (sideways(room.poly) ? ['n', 's', 'e', 'w'] : ['w', 'e', 'n', 's']).map(q => G[q] && G[q].cm < 400 ? cm(G[q].cm) : null); };
/* page 1: the plan */
export function plan(room, sz) {
  const r = { ...room, floor: 'oak', style: room.style || 'shutter' }, p = blank(sz), c = p.c;
  if (r.guess?.draft) {
    text(c, nameOf(room), 12, 17, 8, 700, p.w - 24, INK, 'left', 'H1');
    text(c, t('draftStatus') + ' — ' + t('unknownWall'), 12, 27, 4.4, 600, p.w - 24, '#A52B11');
    return { cv: p.cv, n: 50 };
  }
  const b = bounds(r.poly), ws = walls(r.poly), w = b[2] - b[0] + 2 * T, d = b[3] - b[1] + 2 * T, side = sideways(r.poly), a = side ? d : w, l = side ? w : d, aw = p.w - 54, al = p.h - 88, n = [20, 25, 30, 40, 50, 75, 100, 150, 200].find(k => a * 10 / k <= aw && l * 10 / k <= al) || 200, s = 10 / n * MM, tn = side ? -PI / 2 : 0;
  text(c, nameOf(room), 12, 17, 8, 700, p.w - 24, INK, 'left', 'H1'); text(c, t('p_scale', { n }) + ' · ' + (r.guess && r.guess.size ? '~' : '') + t('wa_p_area', { a: one(area(r.poly) / 1e4), p: metres(perimeter(r.poly)) }), 12, 24.5, 4.6, 600, p.w - 24);
  c.save(); c.translate(p.cv.width / 2 + 2 * MM, (31 + (p.h - 31 - 26) / 2) * MM); if (side) c.rotate(tn); const x0 = -(b[0] + b[2]) / 2 * s, y0 = -(b[1] + b[3]) / 2 * s, P = q => [q[0] * s + x0, q[1] * s + y0], light = { ...r, items: [] }; scene(c, light, { s, x: x0, y: y0 }, { plain: true, soft: false });
  /* the pieces in light colours, each with its number and its two sizes */
  const L = listed(r), pal = palette(r.style, false); for (const i of [...L].reverse()) { const g = c; g.save(); g.translate(i.x * s + x0, i.y * s + y0); g.rotate(i.r * PI / 180); g.scale(s, s); g.globalAlpha = 0.45; piece(g, tuck(r, i), s, pal); g.globalAlpha = 1; outline(g, i, 0); g.lineWidth = 0.3 * MM / s; g.strokeStyle = INK; g.stroke(); g.restore(); }
  L.forEach((i, k) => { const co = Math.cos(i.r * PI / 180), si = Math.sin(i.r * PI / 180), at = (x, y) => P([i.x + x * co - y * si, i.y + x * si + y * co]), hw = i.w / 2, hd = i.d / 2, q = 2.9 * MM / s; if (i.w * s > 9 * MM && i.d * s > 6 * MM) size(c, at(-hw, hd - q * 0.42), at(hw, hd - q * 0.42), 0, cm(i.w), tn + i.r * 0, { bare: 1, mm: 2.8 }); if (i.d * s > 9 * MM && i.w * s > 11 * MM) size(c, at(-hw + q * 1.25, -hd), at(-hw + q * 1.25, hd), 0, cm(i.d), tn, { bare: 1, mm: 2.8 }); const m = at(0, 0); tag(c, m[0], m[1] - (i.d * s < 12 * MM ? 0 : 0), String(k + 1), tn, min(2.7, i.d * 10 / n * 0.42, i.w * 10 / n * 0.42) < 1.5 ? 1.6 : 2.5); });
  /* every wall: its letter, its length on the tape, and the way along it: corner, door, window, corner */
  ws.forEach((q, i) => { const O = r.openings.filter(o => o.wall === i).sort((x, y) => x.at - y.at), off = (T * s + 3.4 * MM), out = x => P(onWall(q, x, 0)); if (O.length) { let at = 0; const cut = []; for (const o of O) { if (o.at - at > 0.5) cut.push([at, o.at]); cut.push([o.at, o.at + o.w, o]); at = o.at + o.w; } if (q.len - at > 0.5) cut.push([at, q.len]); for (const [u, v] of cut) size(c, out(u), out(v), -off, cm(v - u), tn, { mm: 2.9, lift: 1 }); }
    const o2 = off + (O.length ? 6.2 : 1.6) * MM, bent = k => { const u = ws[(k + ws.length - 1) % ws.length].t, v = ws[k % ws.length].t; return u[0] * v[1] - u[1] * v[0] < -0.02; }, less = min((o2 + 4 * MM) / s, q.len * 0.36), A = P(onWall(q, bent(i) ? less : 0, 0)), B = P(onWall(q, q.len - (bent(i + 1) ? less : 0), 0)), m = [-q.n[0] * o2, -q.n[1] * o2]; if (q.len * s > 7 * MM) tape(c, [A[0] + m[0], A[1] + m[1]], [B[0] + m[0], B[1] + m[1]], letter(i) + '  ' + wall(q.len), { turn: tn, thick: 4.6 * MM, size: 3.7 * MM, px: s, soft: false, stop: true }); else size(c, A, B, -off, letter(i) + ' ' + wall(q.len), tn, { mm: 2.7, lift: 1 }); }); c.restore(); text(c, t('wa_p_north'), 12, p.h - 26, 3.6, 400, p.w - 24, GREY); check(p); return { cv: p.cv, n };
}
/* page 2 and on: the list, for the van, the shop and the painter */
function lists(room, sz) {
  const out = []; let p, y; const pal = palette(room.style || 'shutter', false), L = listed(room), ws = walls(room.poly), page = title => { p = blank(sz); out.push(p.cv); text(p.c, title, 12, 17, 6.4, 700, p.w - 24, INK, 'left', 'H2'); y = 27; }, line = () => { p.c.strokeStyle = '#B9C6C3'; p.c.lineWidth = 0.2 * MM; p.c.beginPath(); p.c.moveTo(12 * MM, y * MM); p.c.lineTo((p.w - 12) * MM, y * MM); p.c.stroke(); }, headings = l => { for (const [x, s] of l) text(p.c, s, x, y, 3.3, 600, 60, GREY); y += 2.6; line(); };
  if (L.length) { const heads = () => headings([[12, t('wa_p_no')], [44, t('wa_p_list')], [98, t('wa_p_size') + ', ' + t('cm')], [158, t('wa_p_from')]]); page(nameOf(room)); heads(); L.forEach((i, k) => { if (y > p.h - 34) { page(nameOf(room)); heads(); } const c = p.c, ex = i.kind === 'dining' || i.kind === 'round' ? 48 : i.kind === 'desk' ? 26 : 0, sc = min(20 / (i.w + (ex > 30 ? 10 : 0)), 11 / (i.d + ex), 0.16) * MM; tag(c, 15 * MM, (y + 6.6) * MM, String(k + 1), 0, 2.7); c.save(); c.translate(31 * MM, (y + 6.6) * MM - (i.kind === 'desk' ? 13 * sc : 0)); c.scale(sc, sc); piece(c, i, sc, pal); c.restore(); text(c, thing(i.kind), 44, y + 7.9, 4.3, 700, 52); text(c, `${cm(i.w)} × ${cm(i.d)} × ${cm(i.h)}`, 98, y + 7.9, 5, 700, 56); text(c,sizeStatus(room,i),98,y+11.7,3.1,700,54,i.guess?'#A52B11':GREY);
    const warning = ceilingText(room,i); if (warning) text(c,warning,44,y+11.7,3,750,51,'#A52B11'); const near = around(room, i.id), g = v => v === null ? '–' : cm(v); text(c, '← ' + g(near[0]) + '  → ' + g(near[1]) + '  ↑ ' + g(near[2]) + '  ↓ ' + g(near[3]), 158, y + 7.9, 3.6, 600, p.w - 170); y += 13.4; line(); }); y += 11; }
  if (!p) page(nameOf(room)); const O = room.guess?.draft ? [] : room.openings.slice().sort((a, b) => a.wall - b.wall || a.at - b.at); if (O.length) { if (y > p.h - 52) page(nameOf(room)); text(p.c, t('wa_p_openings'), 12, y, 5, 700, 190, INK, 'left', 'H2'); y += 8; headings([[12, t('wa_p_wall')], [98, t('width') + ' × ' + t('height') + ', ' + t('cm')], [158, t('wa_p_corners')]]); for (const o of O) { if (y > p.h - 30) page(nameOf(room)); const c = p.c; text(c, letter(o.wall), 13, y + 7, 4.6, 700); text(c, thing(o.kind) + ' · ' + t(o.confirmed ? 'measured' : soft(openM(room, o, 'w')) ? 'estimated' : 'entered'), 44, y + 7, 4.2, 700, 52); text(c, cm(o.w) + ' × ' + (o.sure?.h?.gone ? '?' : (!o.confirmed && soft(openM(room, o, 'h')) ? '~' : '') + cm(o.h)), 98, y + 7, 4.8, 700, 56); const w = ws[o.wall]; text(c, `← ${cm(o.at)}  → ${cm(w ? w.len - o.at - o.w : 0)}` + (o.kind === 'window' ? '  ' + t('wa_p_sill', { n: cm(o.sill || 0) }) : ''), 158, y + 7, 3.6, 600, p.w - 170); y += 10.4; line(); } y += 9; }
  if (!room.guess?.draft) text(p.c, (room.guess && room.guess.size ? '~' : '') + t('wa_p_area', { a: one(area(room.poly) / 1e4), p: metres(perimeter(room.poly)) }) + ' · ' + t('wa_height') + ' ' + metres(room.h) + ' ' + t('m'), 12, min(y, p.h - 12), 4.2, 600, p.w - 24); return out;
}
/* the furniture to cut out, in the scale of the plan */
function cuts(room, sz, n) {
  const L = room.items.filter(i => !flat(i)).sort((p, q) => q.d - p.d), out = [], s = 10 / n * MM; if (!L.length) return out; let p = blank(sz), x = 12, y = 40, row = 0; const head = () => { out.push(p.cv); text(p.c, t('p_cut'), 12, 17, 5.6, 700, p.w - 24, INK, 'left', 'H2'); text(p.c, t('p_scale', { n }), 12, 24.5, 4.6); check(p); }; head(); const pal = palette(room.style || 'shutter', false), wide = p.w - 24;
  for (const i of L) { let iw = i.w * 10 / n, id = i.d * 10 / n, rot = false; if (iw > wide) { [iw, id] = [id, iw]; rot = true; } if (x + iw > p.w - 12) { x = 12; y += row + 13; row = 0; } if (y + id > p.h - 31) { p = blank(sz); head(); x = 12; y = 40; row = 0; }
    const g = p.c; g.save(); g.translate((x + iw / 2) * MM, (y + id / 2) * MM); if (rot) g.rotate(PI / 2); g.scale(s, s); g.save(); g.beginPath(); outline(g, i, 0.4); g.clip(); piece(g, i, s, pal); g.restore(); outline(g, i, 0); g.setLineDash([3 * MM / s / 2, 2 * MM / s / 2]); g.lineWidth = 0.3 * MM / s; g.strokeStyle = INK; g.stroke(); g.restore(); text(g, thing(i.kind) + ' ' + cm(i.w) + ' × ' + cm(i.d), x, y + id + 4.6, 3.4, 600, max(iw, 30)); x += max(iw, 30) + 8; row = max(row, id); } return out;
}
/* the pages as canvases, and the scale that fits */
export function pages(room, sz = 'a4') { const a = plan(room, sz), out = [a.cv, ...lists(room, sz), ...cuts(room, sz, a.n)]; out.forEach((cv, i) => { const c = cv.getContext('2d'); text(c, roomLabel(room),12,cv.height/MM-7,3.7,750,132,INK); text(c, t('wa_p_page', { i: i + 1, n: out.length }), cv.width / MM - 12, cv.height / MM - 7, 3.2, 400, 60, GREY, 'right'); }); return { out, n: a.n }; }

/* ---------- Tagged, selectable, searchable Unicode PDF 1.4 writer ---------- */
const hex2 = b => b.toString(16).toUpperCase().padStart(2, '0');
const hex4 = u => u.toString(16).toUpperCase().padStart(4, '0');
function pdfUtf16(s) {
  let out = '<FEFF';
  for (let i = 0; i < s.length; i++) out += hex4(s.charCodeAt(i));
  return out + '>';
}
function codepointUtf16Hex(ch) {
  let out = '';
  for (let i = 0; i < ch.length; i++) out += hex4(ch.charCodeAt(i));
  return out;
}
function buildUnicodeBanks(pagesRuns, measureCtx) {
  const charMap = new Map(); // ch -> { bank, code, width }
  const banks = []; // [{ chars: [{ ch, code, width }] }]
  for (const runs of pagesRuns) {
    for (const r of runs) {
      for (const ch of r.text) {
        if (charMap.has(ch)) continue;
        let bank = banks[banks.length - 1];
        if (!bank || bank.chars.length >= 255) { bank = { chars: [] }; banks.push(bank); }
        const code = bank.chars.length + 1;
        let w = 550;
        if (measureCtx) {
          const m = measureCtx.measureText(ch).width;
          if (Number.isFinite(m) && m > 0) w = max(180, min(1200, round(m * 10)));
        }
        const entry = { bank: banks.length - 1, code, ch, width: w };
        bank.chars.push(entry);
        charMap.set(ch, entry);
      }
    }
  }
  return { banks, charMap };
}
function toUnicodeCMap(chars) {
  const lines = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<01> <FF>',
    'endcodespacerange'
  ];
  for (let i = 0; i < chars.length; i += 100) {
    const slice = chars.slice(i, i + 100);
    lines.push(`${slice.length} beginbfchar`);
    for (const c of slice) lines.push(`<${hex2(c.code)}> <${codepointUtf16Hex(c.ch)}>`);
    lines.push('endbfchar');
  }
  lines.push('endcmap', 'CMapName currentdict /CMap defineresource pop', 'end', 'end');
  return lines.join('\n');
}

/* Builds a PDF 1.4 with:
   - /Catalog (obj 1) and /Pages (obj 2) at the front of the file (fast header inspection & /Count check)
   - /Lang, /Info (/Title, /Creator), /MarkInfo << /Marked true >>, /StructTreeRoot + /ParentTree (tagged PDF)
   - Invisible selectable/searchable Unicode Type 3 text layer (3 Tr) with canvas-measured /Widths & /ToUnicode CMap
     over the crisp 220-DPI JPEG page image so both English and Greek copy/search/extract cleanly. */
export async function pdf(list, sz = 'a4', opts = {}) {
  const enc = new TextEncoder();
  const n = list.length;
  const [A, B] = (PAPER[sz] || PAPER.a4).map(v => +(v / 25.4 * 72).toFixed(4));
  const docLang = (opts.lang || lang() || 'en').slice(0, 2);
  const docTitle = opts.title || t('brand');

  const pagesRuns = list.map(cv => Array.isArray(cv._pdfText) ? cv._pdfText.filter(r => r && r.text) : []);
  let measureCtx = null;
  try {
    if (typeof document !== 'undefined') {
      const mc = document.createElement('canvas');
      measureCtx = mc.getContext('2d');
      if (measureCtx) measureCtx.font = `500 100px ${NUM}`;
    }
  } catch { measureCtx = null; }
  const { banks, charMap } = buildUnicodeBanks(pagesRuns, measureCtx);

  // Allocate object IDs up front while keeping obj 1 = Catalog and obj 2 = Pages first in file order.
  let nextId = 3;
  const alloc = () => nextId++;
  const idInfo = alloc();
  const idStructRoot = alloc();
  const idDocStruct = alloc();
  const idParentTree = alloc();

  const pageIds = list.map(() => alloc());
  const contentIds = list.map(() => alloc());
  const imgIds = list.map(() => alloc());
  const sectIds = list.map(() => alloc());

  const bankIds = banks.map(bank => ({
    fontId: alloc(),
    toUnicodeId: alloc(),
    charProcIds: bank.chars.map(() => alloc())
  }));

  const structElemIds = pagesRuns.map(runs => runs.map(() => alloc()));

  // Encode JPEG page images asynchronously first
  const jpegs = await Promise.all(list.map(async cv => {
    if (cv._jpegBytes) return { w: cv.width, h: cv.height, jpg: cv._jpegBytes };
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
    return { w: cv.width, h: cv.height, jpg: new Uint8Array(await blob.arrayBuffer()) };
  }));

  const parts = [], at = new Array(nextId).fill(0);
  let all = 0;
  const add = p => { const q = typeof p === 'string' ? enc.encode(p) : p; parts.push(q); all += q.length; };
  const obj = (id, head, data) => {
    at[id] = all;
    add(`${id} 0 obj\n${head}\n`);
    if (data) { add('stream\n'); add(data); add('\nendstream\n'); }
    add('endobj\n');
  };

  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Obj 1: Catalog & Obj 2: Pages (emitted immediately so header inspection finds /Count N in first 1 KB)
  obj(1, `<< /Type /Catalog /Pages 2 0 R /Lang (${docLang}) /MarkInfo << /Marked true >> /StructTreeRoot ${idStructRoot} 0 R /ViewerPreferences << /PrintScaling /None /DisplayDocTitle true >> >>`);
  obj(2, `<< /Type /Pages /Count ${n} /Kids [${pageIds.map(id => `${id} 0 R`).join(' ')}] >>`);

  // Obj 3: Info dictionary
  obj(idInfo, `<< /Title ${pdfUtf16(docTitle)} /Creator (Pithami) /Producer (Pithami Tagged PDF 1.4) >>`);

  // Structure tree root, Document, ParentTree
  obj(idStructRoot, `<< /Type /StructTreeRoot /K [${idDocStruct} 0 R] /ParentTree ${idParentTree} 0 R >>`);
  obj(idDocStruct, `<< /Type /StructElem /S /Document /P ${idStructRoot} 0 R /K [${sectIds.map(id => `${id} 0 R`).join(' ')}] >>`);
  const parentNums = structElemIds.map((ids, i) => `${i} [${ids.map(id => `${id} 0 R`).join(' ')}]`).join(' ');
  obj(idParentTree, `<< /Nums [${parentNums}] >>`);

  // Type 3 Unicode fonts (one per 255-char bank)
  const fontResEntries = [];
  banks.forEach((bank, bi) => {
    const ids = bankIds[bi];
    fontResEntries.push(`/F${bi + 1} ${ids.fontId} 0 R`);
    const cmapBytes = enc.encode(toUnicodeCMap(bank.chars));
    obj(ids.toUnicodeId, `<< /Length ${cmapBytes.length} >>`, cmapBytes);
    const charProcPairs = [];
    const diffs = ['1'];
    const widths = [];
    bank.chars.forEach((c, ci) => {
      const pid = ids.charProcIds[ci];
      const proc = enc.encode(`${c.width} 0 d0`);
      obj(pid, `<< /Length ${proc.length} >>`, proc);
      charProcPairs.push(`/g${c.code} ${pid} 0 R`);
      diffs.push(`/g${c.code}`);
      widths.push(c.width);
    });
    obj(ids.fontId, `<< /Type /Font /Subtype /Type3 /FontBBox [0 -200 1000 1000] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << ${charProcPairs.join(' ')} >> /Encoding << /Type /Encoding /Differences [${diffs.join(' ')}] >> /FirstChar 1 /LastChar ${bank.chars.length} /Widths [${widths.join(' ')}] /ToUnicode ${ids.toUnicodeId} 0 R >>`);
  });
  const fontDict = fontResEntries.length ? ` /Font << ${fontResEntries.join(' ')} >>` : '';

  // Pages, content streams (JPEG + tagged invisible Unicode text), Image XObjects, and StructElems
  for (let i = 0; i < n; i++) {
    const runs = pagesRuns[i], elemIds = structElemIds[i];
    const streamParts = [`q ${A} 0 0 ${B} 0 0 cm /I Do Q`];
    runs.forEach((r, mcid) => {
      const tagName = /^H[1-6]$|^P$/.test(r.tag) ? r.tag : 'P';
      const fsPt = +(max(4, r.mm * PT)).toFixed(2);
      const wMm = r.widthMm || 0;
      const xMm = r.align === 'right' ? r.x - wMm : r.align === 'center' ? r.x - wMm / 2 : r.x;
      const xPt = +(max(0, xMm) * PT).toFixed(2);
      const yPt = +(max(2, B - r.y * PT)).toFixed(2);
      // Group consecutive chars by bank
      const segs = [];
      let sumW = 0;
      for (const ch of r.text) {
        const e = charMap.get(ch);
        if (!e) continue;
        sumW += e.width;
        const last = segs[segs.length - 1];
        if (last && last.bank === e.bank) last.hex += hex2(e.code);
        else segs.push({ bank: e.bank, hex: hex2(e.code) });
      }
      if (!segs.length) return;
      const naturalPt = (sumW / 1000) * fsPt;
      const tz = wMm > 0 && naturalPt > 0 ? max(55, min(145, round((wMm * PT) / naturalPt * 100))) : 100;
      const ops = segs.map(sg => `/F${sg.bank + 1} ${fsPt} Tf <${sg.hex}> Tj`).join(' ');
      streamParts.push(`/${tagName} << /MCID ${mcid} >> BDC\nBT 3 Tr ${tz} Tz 1 0 0 1 ${xPt} ${yPt} Tm ${ops} ET\nEMC`);
    });
    const contentBytes = enc.encode(streamParts.join('\n'));
    obj(pageIds[i], `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A} ${B}] /Tabs /S /StructParents ${i} /Resources << /XObject << /I ${imgIds[i]} 0 R >>${fontDict} >> /Contents ${contentIds[i]} 0 R >>`);
    obj(contentIds[i], `<< /Length ${contentBytes.length} >>`, contentBytes);
    obj(imgIds[i], `<< /Type /XObject /Subtype /Image /Width ${jpegs[i].w} /Height ${jpegs[i].h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegs[i].jpg.length} >>`, jpegs[i].jpg);
    obj(sectIds[i], `<< /Type /StructElem /S /Sect /P ${idDocStruct} 0 R /K [${elemIds.map(id => `${id} 0 R`).join(' ')}] >>`);
    runs.forEach((r, mcid) => {
      const tagName = /^H[1-6]$|^P$/.test(r.tag) ? r.tag : 'P';
      obj(elemIds[mcid], `<< /Type /StructElem /S /${tagName} /P ${sectIds[i]} 0 R /Pg ${pageIds[i]} 0 R /K ${mcid} >>`);
    });
  }

  const x = all;
  add(`xref\n0 ${nextId}\n0000000000 65535 f \n` + at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${nextId} /Root 1 0 R /Info ${idInfo} 0 R >>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}

const inApp = () => /FBAN|FBAV|Instagram|Viber|Line\/|; wv\)/.test(navigator.userAgent);
/* the page rules for Letter are a file of their own, switched on only then */
function rules(letterOn) { let l = document.getElementById('pcss'); if (letterOn && !l) return new Promise(r => { l = h('link', { rel: 'stylesheet', href: 'letter.css', id: 'pcss' }); l.onload = l.onerror = () => r(); document.head.append(l); }); if (l) l.disabled = !letterOn; }

function triggerDownload(blob, downloadName) {
  const url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: downloadName, hidden: true });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/* One explicit export action with inline progress/error/retry (no redundant double-click download modal),
   plus optional semantic HTML export and Print. make(size) returns { out, hint, html? }. */
export function paperSheet(A, title, make, name, more, hooks = {}) {
  const sz = paperSize(), built = make(sz), { out, hint, html } = built, wide = innerWidth > 700, view = h('div', { cls: 'strip wa-pages' }, out.map((cv, i) => { const im = h('img', { cls: 'pic', alt: t(title) + ', ' + t('wa_p_page', { i: i + 1, n: out.length }) }); cv.toBlob(b => { im.src = URL.createObjectURL(b); im.onload = () => URL.revokeObjectURL(im.src); }, 'image/jpeg', 0.85); return im; }));
  if (out.length > 1) for (const im of view.children) { im.style.maxWidth = wide ? '88%' : '78%'; im.style.margin = '0'; im.style.flex = '0 0 auto'; } view.style.margin = '0 0 10px'; view.style.padding = '2px 0 12px'; view.style.display = 'flex'; view.style.gap = '12px'; view.style.overflowX = 'auto'; if (out.length === 1) view.style.justifyContent = 'center';
  const status = h('p', { cls: 'hint', id: 'p-status', role: 'status', 'aria-live': 'polite' });
  const now = async () => {
    hooks.onExport?.({ kind: 'print', stage: 'print_requested' });
    let p = document.getElementById('paper'); if (p) p.remove(); p = h('div', { id: 'paper' }); document.body.append(p);
    const I = await Promise.all(out.map(cv => new Promise(r => cv.toBlob(b => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(i); i.src = URL.createObjectURL(b); }, 'image/png'))));
    p.append(...I); await rules(sz === 'letter'); window.print();
  };
  let busyPdf = false;
  const pdfBtn = btn(t('p_pdf'), async () => {
    if (busyPdf) return;
    busyPdf = true; pdfBtn.disabled = true; status.className = 'hint'; status.setAttribute('role', 'status'); status.textContent = t('making');
    try {
      const pdfName = name || fileName('pdf');
      const blob = await pdf(out, sz, { title: t(title), lang: lang() });
      const file = typeof File === 'function' ? new File([blob], pdfName, { type: 'application/pdf' }) : null;
      const mobileTouch = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && /iPhone|iPad|Android/i.test(navigator.userAgent || '');
      const canShare = !!(mobileTouch && file && navigator.canShare && navigator.canShare({ files: [file] }));
      if (canShare) {
        try {
          await navigator.share({ files: [file], title: t(title) });
          hooks.onExport?.({ kind: 'pdf', stage: 'share_completed' });
          status.textContent = t('p_saved');
        } catch (e) {
          if (e && e.name === 'AbortError') { status.textContent = ''; }
          else { triggerDownload(blob, pdfName); hooks.onExport?.({ kind: 'pdf', stage: 'download_requested' }); status.textContent = t('p_saved'); }
        }
      } else {
        triggerDownload(blob, pdfName);
        hooks.onExport?.({ kind: 'pdf', stage: 'download_requested' });
        status.textContent = t('p_saved');
      }
      pdfBtn.querySelector('span').textContent = t('p_pdf');
    } catch (e) {
      console.warn('pdf', e);
      status.className = 'q-error'; status.setAttribute('role', 'alert'); status.textContent = t('p_failed');
      pdfBtn.querySelector('span').textContent = t('tryAgain');
    } finally {
      busyPdf = false; pdfBtn.disabled = false;
    }
  }, typeof window.print === 'function' && !inApp() ? 'soft' : 'main');
  pdfBtn.id = 'p-save-pdf';

  const htmlBtn = html ? btn(t('p_html'), () => {
    try {
      const doc = typeof html === 'function' ? html() : html;
      const htmlName = (name || fileName('pdf')).replace(/\.pdf$/i, '') + '.html';
      triggerDownload(new Blob([doc], { type: 'text/html;charset=utf-8' }), htmlName);
      hooks.onExport?.({ kind: 'html', stage: 'download_requested' });
      status.className = 'hint'; status.setAttribute('role', 'status'); status.textContent = t('p_saved');
    } catch (e) { console.warn('html', e); status.className = 'q-error'; status.setAttribute('role', 'alert'); status.textContent = t('p_failed'); }
  }, 'soft') : null;
  if (htmlBtn) htmlBtn.id = 'p-save-html';

  const pick = v => { const b = btn(t('wa_p_' + v), () => { meta().paper = v; save(); shut(true); paperSheet(A, title, make, name, more, hooks); }, 'soft' + (v === sz ? ' on' : '')); b.setAttribute('aria-pressed', v === sz); return b; }, paper = typeof window.print === 'function' && !inApp();
  sheet(t(title), [h('p', null, (hint ? hint + ' ' : '') + t('wa_p_how')), view, h('div', { cls: 'row', role: 'group' }, pick('a4'), pick('letter')), status, more ? more() : null, h('div', { cls: 'row foot' }, pdfBtn, htmlBtn, paper ? btn(t('p_now'), now, 'main', 'print') : null)]);
  hooks.onExport?.({ kind: 'preview', stage: 'rendered' });
}
export function print(A) { paperSheet(A, 'print', sz => { const { out, n } = pages(S.room, sz); return { out, hint: t('p_scale', { n }) + '. ' + (out.length > 1 ? t('wa_p_pages', { n: out.length }) + '.' : '') }; }); }
