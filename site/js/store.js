/* The person's rooms: kept on this device only, with undo, and as a file they can send. */
import { walls, clockwise, simple, area, clamp } from './geom.js';
import { KINDS, TYPES, FIXED, newId } from './catalog.js';
import { STYLES, FLOORS } from './decor.js';
import { roomType, setLang, lang } from './text.js';
const KEY = 'pithami.1';
export const S = { view: 'home', tab: 'room', mode: '3d', rooms: [], room: null, sel: null, plans: null, show: null, hour: 15.5, back: [], calm: false };
const subs = []; export const onChange = f => subs.push(f);
/* what: 'items' | 'room' | 'look' | 'plans' | 'sel' | 'view' */
export const changed = (what, x) => { if (what === 'items' || what === 'room' || what === 'look') keep(); subs.forEach(f => f(what, x)); };
export function load() { let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch { } /* language: the link (?lang=en), then the person's own choice, then the browser */ const nav = typeof navigator === 'undefined' ? '' : (navigator.languages || [navigator.language])[0] || '', q = typeof location === 'undefined' ? null : new URLSearchParams(location.search), want = q && q.get('lang'); setLang(['el', 'en'].includes(want) ? want : d && d.lang || (/^el\b/i.test(nav) ? 'el' : 'en')); if (want) { q.delete('lang'); history.replaceState(history.state, '', location.pathname + (q.size ? '?' + q : '') + location.hash); } S.rooms = d && Array.isArray(d.rooms) ? d.rooms.map(clean).filter(Boolean) : []; return d; }
let timer = 0; export function keep() { clearTimeout(timer); timer = setTimeout(flush, 250); }
export function flush() { clearTimeout(timer); try { localStorage.setItem(KEY, JSON.stringify({ v: 1, lang: lang(), rooms: S.rooms })); S.full = false; } catch { S.full = true; subs.forEach(f => f('full')); } }
if (typeof addEventListener === 'function') addEventListener('pagehide', flush);
/* remember the room as it was, before a change */
export function mark() { S.back.push(JSON.stringify(S.room)); if (S.back.length > 60) S.back.shift(); }
export function undo() { const t = S.back.pop(); if (!t) return false; const r = JSON.parse(t), i = S.rooms.findIndex(x => x.id === r.id); if (i >= 0) S.rooms[i] = r; S.room = r; S.sel = null; S.plans = null; S.show = null; changed('room'); return true; }
export function addRoom(r) { r.id = 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36); S.rooms.push(r); keep(); return r; }
export function removeRoom(r) { const i = S.rooms.indexOf(r); if (i >= 0) S.rooms.splice(i, 1); keep(); return i; }
export const nameOf = r => r.name || roomType(r.type);
export const styleOf = r => STYLES[r.style] ? r.style : 'shutter';

/* a file from someone else is only data: every value is checked and cut to size */
const num = (v, a, b, d) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d, str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').slice(0, n) : '';
export function clean(r) {
  try {
    if (!r || !Array.isArray(r.poly) || r.poly.length < 3 || r.poly.length > 24) return null; let poly = r.poly.map(p => [num(p[0], -5000, 5000, NaN), num(p[1], -5000, 5000, NaN)]); if (poly.some(p => isNaN(p[0]) || isNaN(p[1]))) return null; const ccw = clockwise(poly); poly = ccw; if (!simple(poly) || area(poly) < 5000) return null; const ws = walls(poly), wall = v => Math.floor(num(v, 0, ws.length - 1, 0)), ids = new Set(), id = (v, p) => { let q = str(v, 24).replace(/[^\w-]/g, '') || newId(p); while (ids.has(q)) q = newId(p); ids.add(q); return q; };
    const o = { id: id(r.id, 'm'), name: str(r.name, 40), type: TYPES[r.type] ? r.type : 'living', h: num(r.h, 180, 600, 270), eh: num(r.eh, 0, 80, 2), north: num(r.north, 0, 360, 0), compass: !!r.compass, needs: r.needs === 'easy' ? 'easy' : 'std', floor: FLOORS[r.floor] ? r.floor : 'oak', style: STYLES[r.style] ? r.style : 'shutter', poly, openings: [], fixed: [], items: [] };
    if (Array.isArray(r.conf)) o.conf = ws.map((_, i) => { const c = r.conf[i] || {}; return { e: num(c.e, 0, 200, 2), src: ['hand', 'ar', 'turn', 'photo', 'you', 'guess'].includes(c.src) ? c.src : 'hand' }; }); if (r.demo) o.demo = 1; if (r.at && typeof r.at === 'object') o.at = { x: num(r.at.x, -9999, 9999, 0), y: num(r.at.y, -9999, 9999, 0), r: [0, 90, 180, 270].includes(r.at.r) ? r.at.r : 0 };
    for (const q of (r.openings || []).slice(0, 30)) { if (!['door', 'window', 'balcony', 'opening'].includes(q.kind)) continue; const i = wall(q.wall), L = ws[i].len, w = num(q.w, 20, Math.max(20, Math.min(600, L)), 80); if (w > L) continue; o.openings.push({ id: id(q.id, 'o'), kind: q.kind, wall: i, at: num(q.at, 0, L - w, 0), w, h: num(q.h, 20, o.h, 200), sill: num(q.sill, 0, o.h - 20, 0), hinge: q.hinge === 'b' ? 'b' : 'a', swing: ['in', 'out', 'slide'].includes(q.swing) ? q.swing : 'in', ...(q.main ? { main: 1 } : {}) }); }
    for (const q of (r.fixed || []).slice(0, 60)) { if (!FIXED[q.kind]) continue; const i = wall(q.wall), F = FIXED[q.kind], w = num(q.w, F.w[0], Math.min(F.w[1], ws[i].len), F.w[2]); o.fixed.push({ id: id(q.id, 'f'), kind: q.kind, wall: i, at: num(q.at, 0, ws[i].len - w, 0), w, h: num(q.h, F.h[0], F.h[1], F.h[2]) }); }
    for (const q of (r.items || []).slice(0, 120)) { const K = KINDS[q.kind]; if (!K) continue; const it = { id: id(q.id, 'i'), kind: q.kind, w: num(q.w, K.w[0], K.w[1], K.w[2]), d: num(q.d, K.d[0], K.d[1], K.d[2]), h: num(q.h, K.h[0], K.h[1], K.h[2]), x: num(q.x, -5000, 5000, 0), y: num(q.y, -5000, 5000, 0), r: num(q.r, 0, 360, 0) % 360 }; for (const k of ['lock', 'flip', 'round', 'fresh']) if (q[k]) it[k] = q[k] === 1 ? 1 : true; if (q.seats !== undefined) it.seats = Math.round(num(q.seats, 0, 14, 4)); if (q.inch !== undefined) it.inch = num(q.inch, 19, 110, 50); o.items.push(it); } return o;
  } catch { return null; }
}
export const pack = rooms => JSON.stringify({ app: 'pithami', v: 1, rooms }, null, 1);
export function unpack(t) { let d; try { d = JSON.parse(t); } catch { return []; } return (Array.isArray(d.rooms) ? d.rooms : []).slice(0, 40).map(clean).filter(Boolean); }
/* keep doors, windows and things inside the room after a wall has changed */
export function refit(r) { const ws = walls(r.poly); for (const L of [r.openings, r.fixed]) for (const q of L) { const w = ws[q.wall]; q.w = Math.min(q.w, w.len); q.at = clamp(q.at, 0, w.len - q.w); } for (const o of r.openings) { o.h = Math.min(o.h, r.h - 2); o.sill = Math.min(o.sill || 0, Math.max(0, r.h - 2 - o.h)); } }
