/* What my three screens share: their look (one css file, fetched once), the drawing that lies over the plan, a number box for things that are not centimetres, a row of choices. */
import { t, lang } from './words.js';
import './words-way.js';
import { h, btn, icon } from './dom.js';

export const ready = new Promise(r => { if (document.getElementById('wcss')) { r(); return; } const l = h('link', { rel: 'stylesheet', href: 'way.css', id: 'wcss' }); l.onload = l.onerror = () => r(); document.head.append(l); });
/* numbers with the comma or the point of the language; dec = digits after it, none when they are zero */
export const num = (v, dec = 1) => { let s = (Math.round(v * 10 ** dec) / 10 ** dec).toFixed(dec); if (dec) s = s.replace(/\.?0+$/, ''); return lang() === 'el' ? s.replace('.', ',') : s; };
export const fixed = (v, dec = 2) => { const s = v.toFixed(dec); return lang() === 'el' ? s.replace('.', ',') : s; };
export const metre = cm => fixed(cm / 100) + ' ' + t('wa_m');
/* thousands: 1.250 is a price of over a thousand; a box that ends before that means one and a quarter */
export const readNum = (s, thousands = true) => { s = String(s || '').replace(/\s/g, '').replace(/[^\d.,]/g, ''); if (!s) return NaN; const c = s.lastIndexOf(','), p = s.lastIndexOf('.'), at = Math.max(c, p); if (at < 0) return +s; const tail = s.length - at - 1, both = c >= 0 && p >= 0; if (thousands && !both && tail === 3 && at > 0 && at <= 3 && s[0] !== '0') return +s.replace(/[.,]/g, ''); return +(s.slice(0, at).replace(/[.,]/g, '') + '.' + s.slice(at + 1)); };

/* a canvas over the plan. paint(g, W, H, dpr, p) draws in pixels of the screen (dpr already applied); p goes from 0 to 1 once when run() is called */
export class Board {
  constructor(paint, label) { this.paint = paint; const st = document.getElementById('stage'); let cv = document.getElementById('wa'); if (cv) cv.remove(); cv = this.cv = h('canvas', { id: 'wa', role: 'img', cls: 'still' }); if (label) cv.setAttribute('aria-label', label); st.append(cv); document.getElementById('app').classList.add('wa-on'); this.g = cv.getContext('2d'); this.p = 1; this.ro = new ResizeObserver(() => this.ask()); this.ro.observe(cv); this.tick = this.tick.bind(this); }
  run(ms = 1700) { this.p = ms ? 0 : 1; this.ms = ms; this.t = 0; this.ask(); }
  ask() { if (!this.raf) this.raf = requestAnimationFrame(this.tick); }
  tick(now) { this.raf = 0; const cv = this.cv; if (!cv.isConnected) return; const dpr = Math.min(2.5, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (W < 40 || H < 40) return; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); } if (this.p < 1) { this.p = Math.min(1, this.p + (this.t ? Math.min(50, now - this.t) : 16) / this.ms); this.t = now; } const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr, 0, 0, dpr, 0, 0); this.paint(g, W, H, dpr, 1 - (1 - this.p) ** 2); if (this.p < 1) this.ask(); }
  end() { if (this.raf) cancelAnimationFrame(this.raf); this.ro.disconnect(); this.cv.remove(); document.getElementById('app').classList.remove('wa-on'); }
}

/* a number on tape that is not a length. o: id, label, value, min, max, step, dec, unit, usual, on(v), end() */
export function numBox(o) {
  const show = v => num(v, o.dec || 0), inp = h('input', { id: o.id, type: 'text', inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', maxlength: '9' }), size = () => { inp.size = Math.max(1, inp.value.length); }; const read = s => readNum(s, o.max >= 1000); let val = o.value; inp.value = show(val); size(); inp.setAttribute('aria-label', o.label + (o.unit ? ', ' + o.unit : ''));
  const put = v => { v = Math.max(o.min, Math.min(o.max, Math.round(v / o.step) * o.step)); v = +v.toFixed(4); if (v === val) return; val = v; o.on(v); }, done = () => { const v = read(inp.value); if (isFinite(v) && inp.value.trim()) { const w = Math.max(o.min, Math.min(o.max, v)); if (w !== val) { val = w; o.on(w); } } inp.value = show(val); size(); if (o.end) o.end(); };
  inp.addEventListener('input', () => { size(); const v = read(inp.value); if (isFinite(v) && v >= o.min && v <= o.max) { val = v; o.on(v); } }); inp.addEventListener('blur', done); inp.addEventListener('focus', () => { const was = inp.value, all = () => { if (inp.value === was) try { inp.setSelectionRange(0, 99); } catch { } }; all(); setTimeout(all, 0); }); inp.addEventListener('keydown', e => { if (e.key === 'Enter') inp.blur(); });
  const step = d => { const b = h('button', { type: 'button', cls: 'stp', 'aria-label': o.label + (d < 0 ? ' −' : ' +') }, icon(d < 0 ? 'minus' : 'plus')); let tm = 0; const go = first => { put(val + d * o.step); inp.value = show(val); size(); tm = setTimeout(go, first === true ? 420 : 90); }, off = () => { if (tm) { clearTimeout(tm); tm = 0; if (o.end) o.end(); } }; b.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); go(true); }); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(k, off); b.addEventListener('click', e => { if (!e.detail) { put(val + d * o.step); inp.value = show(val); if (o.end) o.end(); } }); b.addEventListener('contextmenu', e => e.preventDefault()); return b; };
  return h('div', { cls: 'tb st nu' }, h('label', { for: o.id }, o.label, o.usual ? h('small', null, ' ' + t('wa_usual')) : null), h('div', { cls: 'band' }, step(-1), h('span', { cls: 'mid', on: { click: () => inp.focus() } }, inp, o.unit ? h('span', { cls: 'u', 'aria-hidden': 'true' }, o.unit) : null), step(1)));
}
/* one of a few: list = [[value, words]], now, on(value) */
export const choice = (label, list, now, on) => h('div', { cls: 'row wa-pick', role: 'group', 'aria-label': label }, list.map(([v, w]) => { const b = btn(w, () => on(v), 'soft' + (v === now ? ' on' : '')); b.setAttribute('aria-pressed', v === now); return b; }));
