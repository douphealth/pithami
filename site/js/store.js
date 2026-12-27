/* The person's rooms. Kept on this phone only, after every change; undo survives closing the page too.
   If the browser refuses to keep anything, the room lives in the page's address, so a reload still brings it back. */
import { firstRoom, make } from './fit.js';
import { clean, pack, unpack } from './share-code.js';
import { setLang, lang, t, thing } from './words.js';

const KEY = 'pithami.2', PAST = 'pithami.2.back', OLD = 'pithami.1';
export const S = { rooms: [], meta: {}, room: null, sel: null, screen: 'size', back: [], fwd: [], kept: true, full: false, first: true, gone: [] };
const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const canKeep = () => { try { localStorage.setItem('pithami.t', '1'); localStorage.removeItem('pithami.t'); return true; } catch { return false; } };
export const meta = (id = S.room.id) => S.meta[id] || (S.meta[id] = {});

export function load() {
  S.kept = canKeep(); const d = read(KEY), q = new URLSearchParams(location.search), want = /^\/(el|en)\//.exec(location.pathname)?.[1] || q.get('lang'), nav = (navigator.languages && navigator.languages[0]) || navigator.language || ''; const old = d ? null : read(OLD);
  setLang(want === 'el' || want === 'en' ? want : d && d.lang || old && old.lang || (/^el\b/i.test(nav) ? 'el' : 'en'));
  S.rooms = (d && Array.isArray(d.rooms) ? d.rooms : old && Array.isArray(old.rooms) ? old.rooms : []).map(clean).filter(Boolean); S.meta = d && d.meta && typeof d.meta === 'object' ? d.meta : {};
  const hash = location.hash, code = /[#&]r=/.test(hash) ? unpack(hash) : null; let got = null, bad = false;
  if (/[#&]r=/.test(hash)) { if (!code) bad = true; else if (S.kept) { const same = S.rooms.find(r => pack(r) === pack(code)); if (same) got = same; else { code.id = freshId(); S.rooms.push(code); S.meta[code.id] = { real: true, got: 1, t: Date.now() }; got = code; } } else { S.rooms = [code]; got = code; } }
  if (S.kept && (want || /[#&]r=/.test(hash))) { q.delete('lang'); const s = q.toString(); history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '')); }
  S.first = !S.rooms.length; S.room = got || S.rooms.find(r => d && r.id === d.now) || S.rooms.slice().sort((a, b) => (meta(b.id).t || 0) - (meta(a.id).t || 0))[0] || null; if (!S.room) { S.room = firstRoom(); S.rooms.push(S.room); }
  S.screen = got ? 'answer' : d && d.screen || (S.first ? 'size' : 'answer'); S.sel = d && !got && d.sel && S.room.items.some(i => i.id === d.sel) ? d.sel : null; const p = read(PAST); if (p && p.id === S.room.id && Array.isArray(p.back)) { S.back = p.back; S.fwd = p.fwd || []; for (const [L, K] of [[S.back, p.kb], [S.fwd, p.kf]]) if (Array.isArray(K)) L.forEach((s, i) => { if (typeof K[i] === 'string') told.set(s, K[i]); }); }
  let again = false; try { again = sessionStorage.getItem('pithami.on') === '1'; sessionStorage.setItem('pithami.on', '1'); } catch { again = !S.kept; } return { got: got && S.kept ? got : null, mine: !!(history.state && history.state.mine), bad, again, old: !!old && !!S.rooms.length };
}
const freshId = () => 'm' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);

const inAddress = r => { try { const c = pack(r); if (c && c.length < 6000) history.replaceState({ ...history.state, mine: 1 }, '', location.pathname + location.search + '#r=' + c); } catch { } };
/* write now. Rooms that another open page added are kept. */
export function save() {
  const r = S.room; if (!r) return; meta().t = Date.now();
  if (!S.kept) { inAddress(r); return; }
  try { const d = read(KEY), mine = new Set(S.rooms.map(q => q.id)); if (d && Array.isArray(d.rooms)) for (const q of d.rooms) if (q && !mine.has(q.id) && !S.gone.includes(q.id)) { const k = clean(q); if (k) { S.rooms.push(k); if (d.meta && d.meta[q.id]) S.meta[q.id] = d.meta[q.id]; } }
    const all = JSON.stringify({ v: 2, lang: lang(), now: r.id, screen: S.screen, sel: S.sel, meta: S.meta, rooms: S.rooms }); try { localStorage.setItem(KEY, all); } catch { localStorage.removeItem(PAST); localStorage.setItem(KEY, all); } S.full = false; } catch { S.full = true; inAddress(r); } // no space: first the undo steps go, then the address carries the room
}
let tick = 0, past = 0;
/* while a finger moves: at most five times a second, and always once at the end */
export function saveSoon() { if (tick) return; tick = setTimeout(() => { tick = 0; save(); }, 200); }
const savePast = () => { clearTimeout(past); past = 0; for (const k of told.keys()) if (!S.back.includes(k) && !S.fwd.includes(k)) told.delete(k); const b = S.back.slice(-30), f = S.fwd.slice(-30), k = L => L.map(s => told.get(s) || 0); if (S.kept) try { localStorage.setItem(PAST, JSON.stringify({ id: S.room.id, back: b, fwd: f, kb: k(b), kf: k(f) })); } catch { } };
export const flush = () => { clearTimeout(tick); tick = 0; save(); savePast(); };
addEventListener('pagehide', flush); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

/* undo and redo: whole rooms, 60 steps */
const snap = () => JSON.stringify(S.room);
/* with each step goes what is said about it: which places the app chose (auto) and whether it stands so in truth (real). A yes of the person stays */
const told = new Map(), tell = s => { const m = meta(); told.set(s, JSON.stringify([m.auto || 0, m.real === undefined ? 0 : m.real])); return s; };
function recall(s) { let k; try { k = JSON.parse(told.get(s)); } catch { return; } const m = meta(), [a, r] = k; if (Array.isArray(a)) m.auto = a; else delete m.auto; if (r !== 0) m.real = r; else if (m.real !== true) delete m.real; }
let marked = '';
export function mark() { marked = tell(snap()); if (S.back[S.back.length - 1] !== marked) S.back.push(marked); if (S.back.length > 60) S.back.shift(); S.fwd = []; if (!past) past = setTimeout(savePast, 300); }
/* after a change that came to nothing: forget the step */
export function unmark() { if (S.back[S.back.length - 1] === snap()) S.back.pop(); }
function swap(from, to) { let x; do { x = from.pop(); } while (x && x === snap()); if (!x) return false; const r = clean(JSON.parse(x)); if (!r) return false; to.push(tell(snap())); recall(x); put(r); savePast(); return true; }
export const undo = () => swap(S.back, S.fwd), redo = () => swap(S.fwd, S.back);
/* the room as it is from now on */
export function put(r) { const i = S.rooms.findIndex(q => q.id === r.id); if (i >= 0) S.rooms[i] = r; else S.rooms.push(r); S.room = r; if (S.sel && !r.items.some(q => q.id === S.sel)) S.sel = null; save(); }

export function newRoom() { const r = firstRoom(); r.id = freshId(); S.rooms.push(r); openRoom(r.id); return r; }
export function openRoom(id) { const r = S.rooms.find(q => q.id === id); if (!r) return; S.room = r; S.sel = null; S.back = []; S.fwd = []; save(); savePast(); }
export function removeRoom(id) { const i = S.rooms.findIndex(q => q.id === id); if (i < 0) return null; const [r] = S.rooms.splice(i, 1); S.gone.push(id); if (S.room.id === id) { if (S.rooms.length) openRoom(S.rooms.slice().sort((a, b) => (meta(b.id).t || 0) - (meta(a.id).t || 0))[0].id); else newRoom(); } save(); return () => { S.gone = S.gone.filter(q => q !== id); S.rooms.splice(i, 0, r); openRoom(id); }; }
/* did the person do anything with it? An untouched example is no room of theirs. */
export const touched = r => r.items.length > 0 || !r.guess.size || !r.guess.door || !!r.name || !!(S.meta[r.id] && S.meta[r.id].mine);
/* pictures without the name of the app: chosen once, kept with the rooms */
export const plain = () => !!(S.meta.start && S.meta.start.plain);
export function setPlain(on) { (S.meta.start || (S.meta.start = {})).plain = on ? 1 : 0; save(); }
export function nameOf(r) { if (r.name) return r.name; const k = r.items.map(i => i.kind), has = (...a) => a.some(q => k.includes(q)), n = has('sink', 'hob', 'fridge') ? 'g_kitchen' : has('bed', 'single', 'crib') ? 'g_bedroom' : has('sofa', 'corner', 'tv') ? 'g_living' : has('dining', 'round') ? 'g_dining' : has('desk') ? 'g_work' : has('wc', 'bath', 'shower') ? 'g_bath' : { bedroom: 'g_bedroom', kitchen: 'g_kitchen', dining: 'g_dining', office: 'g_work', bath: 'g_bath', hall: 'g_hall' }[r.type]; return n ? t(n) : t('aRoom', { n: Math.max(1, S.rooms.indexOf(r) + 1) }); }
export { make, thing };
