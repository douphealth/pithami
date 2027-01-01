import {roomLabel, ceilingText} from '../status.js';
import {limitText} from './way.js';
import {RANK} from '../sure.js';
/* The card for the shop: one piece at a time, its largest size in numbers that can be read at arm's length; boxes to tick; what it all costs. Works without internet, nothing leaves the phone. */
import { S, meta, save, saveSoon } from '../store.js';
import { t, thing, lang, bare } from '../words.js';
import { palette, pictogram, FLOORS } from '../draw.js';
import { h, add, icon, btn, sheet, shut, say } from '../dom.js';
import { ready, Board, num, fixed, readNum } from '../way-parts.js';
import { facts, freeWalls, narrowest, mini, picture, pocket, wanted, doorText } from '../shop-card.js';
import { verdict, atName } from './way.js';
import { settings as matSettings, result } from './materials.js';
import { paperSheet } from '../print.js';
import { send, fileName } from './menu.js';
export { ready };

const { round, max, min } = Math;
export function bag() { const m = meta(), s = m.shop = m.shop && typeof m.shop === 'object' ? m.shop : {}; s.done = s.done || {}; s.price = s.price || {}; s.mat = s.mat || {}; s.more = Array.isArray(s.more) ? s.more : []; if (typeof s.cur !== 'string') { const o = Object.values(S.meta).find(q => q && q.shop && q.shop.cur); s.cur = o ? o.shop.cur : '€'; } return s; }
let board = null, F = null, turn = 0;
const list = () => wanted(), chosen = () => { const L = list(), s = bag(); return L.find(i => i.id === S.sel) || L.find(i => !s.done[i.id]) || L[0] || null; };
const big = (label, value, unit) => h('div', { cls: 'wa-big' }, h('span', null, label), h('b', null, String(value)), unit ? h('i', null, unit) : null);
const left = () => { const s = bag(), n = list().filter(i => !s.done[i.id]).length; return n === 0 ? t('wa_doneAll') : t(n === 1 ? 'wa_leftOne' : 'wa_leftN', { n }); };
function tick(A, it) { const s = bag(); if (s.done[it.id]) delete s.done[it.id]; else s.done[it.id] = 1; save(); }

function numbers(A, it) { // everything that depends on the engine
  const f = F && F.it.id === it.id ? F : null, e = document.getElementById('wa-nums'); if (!e) return; const s = bag(), done = s.done[it.id], W = f && f.max ? f.max : null, R = f && f.way, v = R && verdict(R), bad = R && R.state === 'no', d = narrowest(), free = freeWalls(S.room, it.id, it.h > 100, 60).slice(0, 3);
  const height = ceilingText(S.room,it);
  A.head({word:thing(it.kind),big:true,detail:[roomLabel(S.room),R && R.at>=0 && limitText(R)].filter(Boolean).join('. '),state:!f ? 'none' : f.state === 'no' || bad ? 'no' : R && R.state !== 'none' && RANK[R.state] > RANK[f.state] ? R.state : f.state,
    sub: !f ? t('wa_searching') : height || (f.state === 'no' ? t('a_no') : bad ? t('delivery') + ' · ' + v.word : done ? left() : t(f.stands && W <= it.w + 1 ? 'wa_stands' : 'wa_maxFits'))}); const D = f ? f.dims : [it.w, it.d, it.h].map(round), why = !bad ? '' : f.cut && W ? t('wa_cut', { what: t(f.cut.i === 1 ? 'wa_sideD' : 'wa_sideH'), n: bare(f.cut.was), at: atName(f.cut.at), m: bare(D[f.cut.i], Math.floor) }) : W && f.wayMax !== null && f.room > f.wayMax ? t('wa_inRoom', { n: bare(f.room, Math.floor), m: bare(f.wayMax, Math.floor) }) : t('wa_wayBad', { why: v.sub.charAt(0).toLowerCase() + v.sub.slice(1) });
  e.replaceChildren(h('p',{cls:'accuracy'},roomLabel(S.room)),
    R && R.at >= 0 ? h('p',{cls:'accuracy'},limitText(R)) : h('span'),
    h('p',{cls:'hint'},t('limitations')),big(t('wa_upW'), W ? bare(W, Math.floor) : f ? '–' : '…', t('cm')), h('div', { cls: 'wa-two' }, big(t('wa_upD'), bare(D[1], Math.floor)), big(t('wa_upH'), bare(D[2], Math.floor))), h('div', { cls: 'wa-facts' },
    R && R.list.length ? h('div', null, icon(bad ? 'alert' : 'door'), h('span', { cls: 'tx' }, bad ? why : R.state === 'tight' ? t('wa_wayTight') : R.state === 'unsure' && !R.each ? v.sub : t('wa_wayOk')), btn(t('wa_seeWay'), () => { meta().way.piece = it.id; S.sel = it.id; A.go('way'); }, 'soft')) : null,
    d ? h('div', null, h('span', { cls: 'tx' }, t('wa_doorMin')), h('span', { cls: 'plate' }, doorText())) : null, d && !d.sure ? h('p', { cls: 'hint' }, t('wa_doorGuess')) : null, it.guess ? h('p', { cls: 'hint' }, t('wa_pieceGuess')) : null,
    h('div', { cls: 'wa-acts' }, btn(t('wa_budgetShort'), () => cost(A), 'text'), btn(t('wa_asPic'), () => sendIt(A), 'text'), btn(t('wa_asPage'), () => paperIt(A), 'text')),
    h('div', null, h('span', { cls: 'tx' }, t('wa_colours')), h('span', { cls: 'wa-sw' }, swatches())), free.length ? h('div', null, h('span', { cls: 'tx' }, t('wa_free')), free.map(q => h('span', { cls: 'plate' }, bare(q.len)))) : null));
}
function swatches() { const p = palette(S.room.style, false), f = FLOORS[S.room.floor] || FLOORS.oak; return [p.paint, p.f, p.a, p.b, p.w, f[1]].map(c => { const i = h('i', { 'aria-hidden': 'true' }); i.style.background = c; return i; }); }
async function work(A, it) { const n = ++turn; try { const f = await facts(it); if (n !== turn || S.screen !== 'shop') return; F = f; numbers(A, it); if (board) board.ask(); } catch (e) { console.warn(e); if (n === turn) say(t('oops')); } }

export default {
  mode: 'room', up: 'answer',
  draw(A, el) {
    if (S.room.guess?.draft) {
      if (board) { board.end(); board = null; }
      A.head({ word: t('draftStatus'), sub: t('unknownWall'), state: 'unsure' });
      add(el, h('div', { cls: 'foot' }, btn(t('manualSize'), () => A.go('size'), 'main', 'ruler')));
      return;
    }
    const it = chosen(), s = bag(), ask = matSettings().ask; if (!it) { A.head({ word: t('wa_card'), sub: t('wa_cardEmpty'), big: true }); if (board) { board.end(); board = null; } add(el, h('div', { cls: 'row foot' }, btn(t('wa_budgetShort'), () => cost(A), 'soft'), btn(t('wa_pick'), () => A.go('pick'), 'main'))); } else {
      S.sel = it.id; if (!board) board = new Board((g, W, H) => { const q = chosen(); if (q) mini(g, S.room, [0, 0, W, H], { sel: q.id, dark: A.dark, free: freeWalls(S.room, q.id, q.h > 100, 60).slice(0, 4), th: 16 }); }, t('wa_card')); board.cv.setAttribute('aria-label', t('wa_card') + ': ' + thing(it.kind)); board.ask();
      add(el, h('div', { cls: 'strip wa-list' }, list().map(q => { const cv = h('canvas', { 'aria-hidden': 'true' }); cv.style.width = '62px'; cv.style.height = '38px'; pictogram(cv, q, 62, 38, A.dark, S.room.style); const on = q.id === it.id, b = h('button', { type: 'button', cls: 'tile' + (on ? ' on' : '') + (s.done[q.id] ? ' done' : ''), 'aria-pressed': on, on: { click: () => { S.sel = q.id; save(); A.draw(); } } }, cv, h('span', null, thing(q.kind)), s.done[q.id] ? h('span', { cls: 'wa-mark fits' }, icon('check')) : null); return b; })), h('div', { id: 'wa-nums' }),
        h('div', { cls: 'row foot' }, btn(t('wa_full'), () => full(A), 'soft'), btn(t(s.done[it.id] ? 'wa_again' : 'wa_found'), () => { const was = s.done[it.id]; tick(A, it); if (!was) { const n = list().find(q => !bag().done[q.id]); if (n) S.sel = n.id; } A.draw(); }, 'main', s.done[it.id] ? null : 'check'))); if (!F || F.it.id !== it.id) F = null; numbers(A, it); work(A, it); const on = el.querySelector('.wa-list .on'), st = el.querySelector('.wa-list'); if (on) st.scrollLeft = max(0, on.offsetLeft - st.clientWidth / 2 + on.offsetWidth / 2);
    } if (ask) { delete matSettings().ask; const m = bag().mat; if (m[ask] === undefined) m[ask] = 0; save(); setTimeout(() => cost(A, ask), 60); }
  },
  leave() { turn++; if (board) { board.end(); board = null; } closeFull(); },
  facts: () => ({ quiet: true, glow: null, places: [], hot: new Set(), pass: null })
};

/* ---------- picture and paper: every piece needs its numbers first ---------- */
async function all() { const out = []; for (const it of list()) out.push(await facts(it)); return out; }
async function sendIt(A) { say(t('making'), null, 9000); try { const cv = picture(await all(), bag().done), b = await new Promise(r => cv.toBlob(r, 'image/png')); say(t('making'), null, 1); send(b, fileName('png'), 'wa_card'); } catch (e) { A.lost(e); } }
async function paperIt(A) { say(t('making'), null, 9000); try { const L = await all(); say(t('making'), null, 1); paperSheet(A, 'wa_card', sz => ({ out: pocket(L, bag().done, sz), hint: t('wa_foldHint') }), fileName('pdf').replace('pithami', 'pithami-shop')); } catch (e) { A.lost(e); } }

/* ---------- large letters over the whole screen ---------- */
let awake = null, keys = null, from = null;
export function closeFull() { const e = document.getElementById('wa-full'); if (!e) return; e.remove(); document.removeEventListener('keydown', keys, true); document.getElementById('app').inert = false; if (document.fullscreenElement) document.exitFullscreen().catch(() => { }); if (awake) { awake.release().catch(() => { }); awake = null; } if (from && from.isConnected) from.focus({ preventScroll: true }); }
function full(A) {
  from = document.activeElement; const root = h('div', { id: 'wa-full', role: 'dialog', 'aria-modal': 'true' }); document.body.append(root); document.getElementById('app').inert = true; keys = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }; document.addEventListener('keydown', keys, true);
  const go = d => { const L = list(), i = L.findIndex(q => q.id === S.sel); S.sel = L[(i + d + L.length) % L.length].id; draw(); }, close = () => { closeFull(); if (S.screen === 'shop') A.draw(); }; let n = 0;
  const draw = async () => { const it = chosen(), L = list(), i = L.indexOf(it), k = ++n, row = (l, v) => h('div', null, h('span', null, l), h('b', null, String(v), h('small', null, t('cm')))), s = bag(), show = f => { const d = narrowest(); root.replaceChildren(h('header', null, h('h2', { tabindex: '-1' }, thing(it.kind)), h('span', null, L.length > 1 ? t('wa_of', { i: i + 1, n: L.length }) : ''), btn(t('close'), close, 'ic', 'close')), h('div', { cls: 'n' }, row(t('wa_upW'), f && f.max ? bare(f.max, Math.floor) : f ? '–' : '…'), row(t('wa_upD'), f ? bare(f.dims[1], Math.floor) : '…'), row(t('wa_upH'), f ? bare(f.dims[2], Math.floor) : '…'), d ? row(t('wa_door'), bare(d.w)) : null), h('div', { cls: 'row' }, L.length > 1 ? btn(t('wa_prev'), () => go(-1), 'ic', 'back') : null, btn(t(s.done[it.id] ? 'wa_again' : 'wa_found'), () => { tick(A, it); draw(); }, s.done[it.id] ? 'soft' : 'main', s.done[it.id] ? null : 'check'), L.length > 1 ? btn(t('wa_next'), () => go(1), 'ic wa-flip', 'back') : null)); root.setAttribute('aria-label', thing(it.kind)); }; show(null); const h2 = root.querySelector('h2'); if (h2 && n === 1) h2.focus({ preventScroll: true }); const f = await facts(it); if (k === n && root.isConnected) show(f); };
  draw(); let x0 = null; root.addEventListener('pointerdown', e => { x0 = e.clientX; }); root.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 70) go(e.clientX < x0 ? 1 : -1); x0 = null; }); if (root.requestFullscreen) root.requestFullscreen().catch(() => { }); if (navigator.wakeLock) navigator.wakeLock.request('screen').then(w => { if (root.isConnected) awake = w; else w.release(); }).catch(() => { });
}

/* ---------- what it all costs: only numbers that the person types ---------- */
const UNIT = { paint: 'wa_forAll', floor: 'wa_perPk', tiles: 'wa_perSq', skirt: 'wa_perBar', paper: 'wa_perRoll', curtain: 'wa_perM' };
export const money = (v, cur) => { const s = v.toLocaleString(lang() === 'el' ? 'el-GR' : 'en-GB', { minimumFractionDigits: Math.abs(v % 1) > 0.004 ? 2 : 0, maximumFractionDigits: 2 }); return /^[€]$|[^\W\d]|[Α-ωά-ώ]/.test(cur) ? s + ' ' + cur : cur + s; };
export function total() { const s = bag(); let v = 0; for (const i of S.room.items) v += +s.price[i.id] || 0; for (const k in s.mat) { const R = UNIT[k] && result(k); if (R) v += (+s.mat[k] || 0) * R.qty; } for (const q of s.more) v += +q.p || 0; return round(v * 100) / 100; }
function cost(A, first) {
  const s = bag(); s.more = s.more.filter(q => q.n || q.p); for (const k in s.mat) if (!s.mat[k] && k !== first) delete s.mat[k]; /* an emptied line is gone the next time */
  const sum = h('div', { cls: 'wa-total', 'aria-live': 'polite' }), show = () => { const v = total(), L = +s.limit || 0, bar = h('i'); bar.style.width = L ? min(100, v / L * 100) + '%' : '0%'; sum.replaceChildren(h('div', { cls: 'wa-big' }, h('span', null, t('wa_sum')), h('b', null, money(v, s.cur))), ...(L ? [h('div', { cls: 'wa-bar' + (v > L ? ' over' : '') }, bar), h('p', { cls: 'hint' }, t(v > L ? 'wa_overMoney' : 'wa_leftMoney', { n: money(Math.abs(L - v), s.cur) }))] : [])); };
  const price = (id, name, val, on) => { const i = h('input', { id, type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', maxlength: '10', 'aria-label': t('wa_priceOf', { what: name }) }); i.value = val ? val % 1 ? fixed(+val) : num(val) : ''; i.addEventListener('input', () => { const v = i.value.trim() ? readNum(i.value) : 0; if (isFinite(v)) { on(v); saveSoon(); show(); } }); i.addEventListener('blur', () => save()); i.addEventListener('keydown', e => { if (e.key === 'Enter') i.blur(); }); return h('span', { cls: 'wa-price' }, i, h('span', { cls: 'wa-c', 'aria-hidden': 'true' }, s.cur)); };
  const rows = h('div', { cls: 'wa-cost' }), draw = () => { rows.replaceChildren(...S.room.items.map((it, i) => h('label', null, h('span', { cls: 'nm' }, h('b', null, thing(it.kind)), h('small', null, [it.w, it.d, it.h].map(v => bare(v)).join(' × '))), price('wa-p' + i, thing(it.kind), s.price[it.id], v => { if (v) s.price[it.id] = v; else delete s.price[it.id]; }))), ...Object.keys(UNIT).filter(k => s.mat[k] !== undefined).map(k => { const R = result(k); return h('label', null, h('span', { cls: 'nm' }, h('b', null, t('wa_m_' + k) + ', ' + R.big), h('small', null, t(UNIT[k]) + (k === 'tiles' ? ', ' + num(R.qty) + ' ' + t('wa_sq') : ''))), price('wa-m' + k, t('wa_m_' + k), s.mat[k], v => { s.mat[k] = v; })); }), ...s.more.map((q, i) => { const n = h('input', { cls: 'field', type: 'text', maxlength: '40', value: q.n || '', placeholder: t('wa_lineName'), 'aria-label': t('wa_lineName') }); n.addEventListener('input', () => { q.n = n.value; saveSoon(); }); return h('div', null, n, price('wa-x' + i, q.n || t('wa_addLine'), q.p, v => { q.p = v; })); })); };
  draw(); show(); const cur = h('input', { cls: 'field wa-cur', type: 'text', maxlength: '4', value: ['€', '$', '£'].includes(s.cur) ? '' : s.cur, placeholder: t('wa_other'), 'aria-label': t('wa_currency') }), set = c => { s.cur = c; save(); document.querySelectorAll('.wa-c').forEach(e => { e.textContent = c; }); kinds.querySelectorAll('.b').forEach(b => { const on = b.textContent === c; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); show(); }; cur.addEventListener('input', () => { const v = cur.value.trim(); set(v || '€'); }); const kinds = h('div', { cls: 'row wa-pick', role: 'group', 'aria-label': t('wa_currency') }, ['€', '$', '£'].map(c => { const b = btn(c, () => { cur.value = ''; set(c); }, 'soft' + (c === s.cur ? ' on' : '')); b.setAttribute('aria-pressed', c === s.cur); return b; }), cur);
  const lim = price('wa-lim', t('wa_limit'), s.limit, v => { s.limit = v; }); sheet(t('wa_budget'), [sum, h('p', { cls: 'hint' }, t('wa_noPrices') + ' ' + t('wa_onPhone')), rows, h('div', { cls: 'wa-acts' }, btn(t('wa_addLine'), () => { s.more.push({ n: '', p: 0 }); save(); draw(); const f = rows.querySelectorAll('.field'); if (f.length) f[f.length - 1].focus(); }, 'text', 'plus'), btn(t('wa_mat'), () => { shut(true); A.go('materials'); }, 'text')), h('div', { cls: 'wa-cost' }, h('label', null, h('span', { cls: 'nm' }, h('b', null, t('wa_limit'))), lim)), kinds]); if (first) { const i = document.getElementById('wa-m' + first); if (i) { i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); } }
}
