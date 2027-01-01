/* Small tools for the page: make elements, icons, the number box that is a piece of tape, messages, the sheet from below. */
import { t, readSize, metres, bare } from './words.js';
import { unit as unitNow } from './units.js';
export const buzz = ms => { try { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(ms); } catch { } };

export const $ = s => document.querySelector(s);
export function h(tag, at, ...kids) {
  if (tag === 'link' && at?.rel === 'stylesheet') at = {...at, href:new URL(at.href,location.origin+'/').href};
  const e = document.createElement(tag); for (const k in at || {}) { let v = at[k]; if (typeof v === 'boolean' && /^aria-(pressed|checked|selected|expanded)$/.test(k)) v = String(v); /* an empty value is heard as "not pressed" */ if (v === null || v === undefined || v === false) continue; if (k === 'on') for (const n in v) e.addEventListener(n, v[n]); else if (k === 'cls') e.className = v; else if (k in e && typeof v !== 'string' && k !== 'list') e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(c)); return e;
}
/* put things into el; what is null is left out */
export const add = (el, ...kids) => { for (const c of kids.flat(3)) if (c !== null && c !== undefined && c !== false) el.append(c); return el; };
const I = {
  come: 'M4 21V4h9v17M2 21h13M22 12h-9M16 9l-3 3 3 3', bag: 'M5 8h14l1 13H4zM8.500 11V7a3.500 3.500 0 017 0v4', bucket: 'M5 9h14l-2 12H7zM5 9a7 5.500 0 0114 0M6 13h12',
  back: 'M15 5l-7 7 7 7', undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-4', redo: 'M16 5l4 4-4 4M20 9H10a5 5 0 000 10h4', more: 'M5 12h.01M12 12h.01M19 12h.01', turn: 'M19 12a7 7 0 11-2.2-5.1M19 3v4.5h-4.5', lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3', unlock: 'M6 11h12v9H6zM8.5 11V7a3.5 3.5 0 016.6-1.6', bin: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  plan: 'M4 20V4h16v16h-7M4 20h4M8 20a5 5 0 015-5v5M12 4v6', picture: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01', link: 'M10 14a4 4 0 005.7 0l3-3A4 4 0 0013 5.300l-1 1M14 10a4 4 0 00-5.700 0l-3 3A4 4 0 0011 18.700l1-1', print: 'M7 9V4h10v5M7 17H4V9h16v8h-3M7 14h10v6H7z', look: 'M4 4h13v6H4zM17 7h3v5h-8v3M10.500 15h3v6h-3z', shape: 'M4 4h9v7h7v9H4z', rooms: 'M4 4h7v7H4zM13 4h7v11h-7zM4 13h7v7H4zM13 17h7v3h-7z', cube: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM12 12l8-4.500M12 12v9M12 12L4 7.500', film: 'M4 6h11v12H4zM15 10l5-3v10l-5-3', ruler: 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4', door: 'M6 21V4h10v17M3 21h18M13 12.500h.01', phone: 'M8 3h8v18H8zM11 18h2', check: 'M5 12.500l4.500 4.500L19 7', alert: 'M12 4l9 16H3zM12 10v4M12 17h.01', whole: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', move: 'M12 3v18M3 12h18M12 3l-2.500 2.500M12 3l2.500 2.500M12 21l-2.500-2.500M12 21l2.500-2.500M3 12l2.500-2.500M3 12l2.500 2.500M21 12l-2.500-2.500M21 12l-2.500 2.500', send: 'M4 12l16-8-6 16-3-7z', copy: 'M8 8h12v12H8zM16 8V4H4v12h4', window: 'M5 4h14v16H5zM12 4v16M5 12h14', walk: 'M12 5.500h.01M12 9v5l3 6M12 14l-3 6M8 12l4-3 4 3', camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16.500a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z'
};
export function icon(n) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ico' + (n === 'more' ? ' dots' : '')); p.setAttribute('d', I[n] || I.more); s.append(p); return s; }
/* kind: main, soft, line, text, ic */
export const btn = (label, click, kind = 'soft', ic) => h('button', { type: 'button', cls: 'b ' + kind, 'aria-label': kind.includes('ic') ? label : null, title: kind.includes('ic') ? label : null, on: { click } }, ic ? icon(ic) : null, kind.includes('ic') ? null : h('span', null, label));

/* A number on yellow tape. Type it, pull the tape sideways, or use - and +. Values are centimetres.
   o: id, label, value, metres (walls), min, max, step buttons, on(cm, 'type'|'pull'|'step'), start(), end(), next() */
export function tapeBox(o) {
  const inch = unitNow() === 'ft', show = v => o.metres ? metres(v) : bare(v), near = v => inch && !o.metres ? Math.round(v * 10) / 10 : Math.round(v), by = (v, d) => inch ? (Math.round(v / 2.54) + d) * 2.54 : v + d; let val = o.value, typing = false, raw = '';
  const inp = o.input || h('input', { id: o.id, type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: o.next ? 'next' : 'done', maxlength: '9' }), unit = o.unitEl || h('span', { cls: 'u', 'aria-hidden': 'true' }, t(o.metres ? 'm' : 'cm')), mid = o.band || h('span', { cls: 'mid' }, inp, unit), wide = () => { inp.size = Math.max(2, inp.value.length); };
  inp.setAttribute('aria-label', o.label + ', ' + t(o.metres ? 'm' : 'cm')); if (!o.keep) inp.value = show(val); wide();
  const put = (v, how) => { v = Math.max(o.min, Math.min(o.max, near(v))); if (v === val) return false; val = v; shift(); o.on(v, how); return true; }, shift = () => mid.style.setProperty('--at', (val % 100) * 4 + 'px');
  const read = () => { const v = readSize(inp.value, o.metres); return isFinite(v) ? v : null; };
  const startTyping = () => { if (typing) return; typing = true; raw = inp.value; if (o.start) o.start(); };
  const all = () => { if (!typing) try { inp.setSelectionRange(0, 99); } catch { } }; inp.addEventListener('focus', () => { all(); setTimeout(all, 0); if (o.focus) o.focus(true); });
  inp.addEventListener('input', () => { startTyping(); wide(); const v = read(); if (v !== null && v >= o.min && v <= o.max) { val = near(v); shift(); o.on(val, 'type'); } if (o.next && v !== null && v > 150 && v <= o.max && (/^\d{3,4}$/.test(inp.value.trim()) || /^\d{1,2}[.,]\d{2}$/.test(inp.value.trim()))) { settle(); o.next(); } });
  const settle = () => { const v = read(); if (typing && v !== null && (v < o.min || v > o.max) && o.wrong) o.wrong(v < o.min); if (typing && v !== null) put(v, 'type'); typing = false; inp.value = show(val); wide(); if (o.end) o.end(); };
  inp.addEventListener('blur', () => { if (typing || inp.value !== show(val)) settle(); if (o.focus) o.focus(false); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); settle(); if (o.next) o.next(true); else inp.blur(); } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); startTyping(); put(by(val, (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1)), 'step'); inp.value = show(val); wide(); } });
  let g = null; mid.addEventListener('pointerdown', e => { if (e.button) return; g = { x: e.clientX, v: val, on: false, id: e.pointerId }; }); mid.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x; if (!g.on && Math.abs(dx) > 8) { g.on = true; try { mid.setPointerCapture(e.pointerId); } catch { } if (document.activeElement === inp) inp.blur(); if (o.start) o.start(); } if (g.on && put(inch ? by(g.v + Math.sign(dx) * Math.max(0, Math.abs(dx) - 8) / (o.metres ? 2 : 3), 0) : g.v + Math.sign(dx) * Math.max(0, Math.abs(dx) - 8) / (o.metres ? 2 : 3), 'pull')) { inp.value = show(val); wide(); if (val % 10 === 0) buzz(4); } });
  const end = () => { if (g && g.on && o.end) o.end(); if (g && g.on) { const no = e => { e.preventDefault(); e.stopPropagation(); }; mid.addEventListener('click', no, { once: true, capture: true }); setTimeout(() => mid.removeEventListener('click', no, true), 80); } g = null; }; // after a pull by touch no click follows, and the next tap is a real one mid.addEventListener('pointerup', end); mid.addEventListener('pointercancel', end); mid.addEventListener('click', () => { if (!g) inp.focus(); });
  const step = d => { const b = h('button', { type: 'button', cls: 'stp', 'aria-label': t(d < 0 ? 'r_minus' : 'r_plus', { what: o.label }) }, icon(d < 0 ? 'minus' : 'plus')); let tm = 0, n = 0; const go = () => { const v = val + d * (n > 14 ? 5 : 1); if (put(inch ? by(val, d * (n > 14 ? 5 : 1)) : n > 14 ? Math.round(v / 5) * 5 : v, 'step')) { inp.value = show(val); wide(); buzz(3); } n++; tm = setTimeout(go, n === 1 ? 420 : n > 14 ? 90 : 75); }, off = () => { if (tm) { clearTimeout(tm); tm = 0; if (o.end) o.end(); } };
    b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); if (document.activeElement === inp) inp.blur(); n = 0; if (o.start) o.start(); go(); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, off); b.addEventListener('click', e => { if (e.detail === 0) { if (o.start) o.start(); if (put(by(val, d), 'step')) inp.value = show(val); if (o.end) o.end(); } }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
  shift(); const el = o.band ? null : h('div', { cls: 'tb' + (o.steps ? ' st' : '') }, h('label', { for: o.id }, o.label), h('div', { cls: 'band' }, o.steps ? step(-1) : null, mid, o.steps ? step(1) : null));
  return { el, inp, set(v) { if (typing && document.activeElement === inp) return; val = near(v); inp.value = show(val); wide(); shift(); }, get value() { return val; }, settle, limits(a, b) { o.min = a; o.max = b; } };
}

/* ---------- one short message, always in front of everything ---------- */
let tt = 0;
export function say(text, act, ms = 5200) { const b = $('#toast'); clearTimeout(tt); b.replaceChildren(h('span', null, text), ...(act ? [btn(act[0], () => { hush(); act[1](); }, 'text')] : [])); const r = $('#stage').getBoundingClientRect(); b.style.top = open || r.height < 120 ? '' : Math.round(r.bottom - b.offsetHeight - 10) + 'px'; b.classList.add('on'); tt = setTimeout(hush, ms); }
export function hush() { clearTimeout(tt); const b = $('#toast'); b.classList.remove('on'); b.replaceChildren(); }

/* ---------- the sheet that comes up from below ---------- */
let open = null;
export const sheetOpen = () => !!open;
export function sheet(title, kids, o = {}) {
  if (open) shut(true); hush(); const from = document.activeElement, root = $('#sheet'), body = h('div', { cls: 'sb' }, kids), box = h('section', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'st', cls: o.cls || '' }, h('header', null, h('h2', { id: 'st', tabindex: '-1' }, title), btn(t('close'), () => shut(), 'ic', 'close')), body);
  root.replaceChildren(h('div', { cls: 'veil', on: { click: () => shut() } }), box); root.classList.add('on'); $('#app').inert = true; open = { from, close: o.close }; requestAnimationFrame(() => { root.classList.add('in'); const f = box.querySelector('h2'); if (f && !box.contains(document.activeElement)) f.focus({ preventScroll: true }); });
  let g = null; const head = box.querySelector('header'); head.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; g = e.clientY; try { head.setPointerCapture(e.pointerId); } catch { } }); head.addEventListener('pointermove', e => { if (g !== null) box.style.transform = `translateY(${Math.max(0, e.clientY - g)}px)`; }); const end = e => { if (g === null) return; const d = e.clientY - g; g = null; box.style.transform = ''; if (d > 70) shut(); }; head.addEventListener('pointerup', end); head.addEventListener('pointercancel', () => { g = null; box.style.transform = ''; });
  return { body, box, shut };
}
export function shut(quick) { if (!open) return; const o = open, root = $('#sheet'); open = null; $('#app').inert = false; root.classList.remove('in'); if (quick) { root.classList.remove('on'); root.replaceChildren(); } else setTimeout(() => { if (!open) { root.classList.remove('on'); root.replaceChildren(); } }, 230); if (o.close) o.close(); if (o.from && o.from.isConnected && o.from !== document.body) try { o.from.focus({ preventScroll: true }); } catch { } }

/* the largest letters that fit on one line; the line keeps its height, so that the drawing below never jumps */
export function fitWord(el, cap, floor = 22) { el.style.fontSize = cap + 'px'; el.style.lineHeight = Math.round(cap * 0.98) + 'px'; const q = getComputedStyle(el.parentElement), w = el.parentElement.clientWidth - parseFloat(q.paddingLeft) - parseFloat(q.paddingRight), n = el.scrollWidth; if (n > w) el.style.fontSize = Math.max(floor, Math.floor(cap * w / n * 0.985)) + 'px'; }
