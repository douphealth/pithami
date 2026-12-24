/* The room on screen: 3D, drawn plan, or walking through it. One place for looking, picking, dragging and turning. */
import { walls, facing, onWall, front, toWorld, clamp, RAD, inside, dist, bounds, centroid } from './geom.js';
import { KINDS, parts } from './catalog.js';
import { report, gap, context } from './score.js';
import { Stage } from './gl.js';
import { decorate, slots } from './decor.js';
import { planSVG } from './plan.js';
import { S, mark, changed, styleOf } from './store.js';
import { $, h } from './ui.js';
import { _, kind, metres, part } from './text.js';

export const V = { stage: null, plan: null, items: null, room: null, live: false, gauges: [] };
let cv, box;
export const itemName = it => kind(it.kind);
export const label = () => S.view !== 'work' || !V.room ? '' : V.room.items.length ? '' : '';
export function start(canvas, planBox) {
  cv = canvas; box = planBox; try { V.stage = new Stage(cv, { still: S.calm, label: (i, len) => metres(len), restored: () => { V.stage = null; start(cv, box); if (V.room) show(V.room, V.items, 0, true); } }); } catch (e) { V.none = true; document.body.classList.add('no3d'); }
  if (!V.bound) { V.bound = true; pointers(); new ResizeObserver(() => refit()).observe(cv.parentNode); document.addEventListener('visibilitychange', () => { if (!V.stage) return; if (document.hidden) V.stage.stop(); else V.stage.start(); }); }
}
export function refit(k = 1, now) { const s = V.stage; if (!s || !V.room) return; if (s.mode === 'orbit') { s.frame(k); if (now || S.calm) s.snap(); } else { s.dirty = true; s.kick(); } }
export function pad(p) { const s = V.stage; if (s) s.pad = p; }
/* show a room with these things in it; move = seconds */
export function show(room, items, move = 0, now) {
  V.room = room; V.items = items; if (S.calm) move = 0; const st = styleOf(room), key = room.id + JSON.stringify(room.poly); if (V.stage) { V.decor = decorate(room, items, st); V.stage.setRoom(room, V.decor); V.stage.setColors(slots(st, room.floor), now || V.key !== key); V.stage.setItems(items, V.key === key ? move : 0, order(items)); if (V.key !== key) { V.stage.to.yaw = -0.55; V.stage.to.pitch = 0.74; refit(1, true); } } V.key = key; draw();
}
const order = L => L.slice().sort((a, b) => (KINDS[a.kind].flat ? -1 : 0) - (KINDS[b.kind].flat ? -1 : 0) || a.w * a.d - b.w * b.d).map(i => i.id);
export function recolour() { if (V.room) show(V.room, V.items, 0); }
export function gauges(L) { V.gauges = L || []; if (V.stage) V.stage.setTapes(V.gauges); if (S.mode === 'plan') draw(); }
export function draw() { // the drawn plan
  if (S.mode !== 'plan' || !V.room) { return; } const b = bounds(V.room.poly), W = box.clientWidth, H = box.clientHeight, u = clamp((b[2] - b[0] + 124) / Math.max(200, Math.min(W, H * (b[2] - b[0] + 124) / (b[3] - b[1] + 124))) * 1.0, 0.7, 1.9); box.innerHTML = planSVG(V.room, V.items, { name: itemName, names: true, num: metres, live: V.live, sel: S.sel, gauge: V.gauges, ghost: V.ghost, u, label: _('Κάτοψη του δωματίου', 'Floor plan of the room') });
}
export function mode(m) {
  S.mode = m; const s = V.stage; document.body.dataset.mode = m; if (s) { if (m === 'walk') { s.mode = 'walk'; stand(); } else s.mode = 'orbit'; s.gauges = m === 'walk' ? [] : V.gauges; if (m === 'plan') s.stop(); else { s.start(); refit(1, true); } } if (m === 'plan') draw(); else box.replaceChildren();
}
function stand() { // begin in the widest free spot, looking at the far corner
  const R = report(V.room, V.items), c = R.M.circle, w = V.stage.walk; w.x = c.x; w.y = c.y; let far = 0; for (const p of V.room.poly) { const d = dist(p, [c.x, c.y]); if (d > far) { far = d; w.yaw = Math.atan2(p[0] - c.x, -(p[1] - c.y)); } } w.pitch = -0.12; V.goal = null; V.stage.tick = stroll; V.stage.dirty = true; V.stage.kick();
}
const free = (x, y) => { if (!inside(V.room.poly, x, y)) return false; for (const w of walls(V.room.poly)) { const s = (x - w.a[0]) * w.t[0] + (y - w.a[1]) * w.t[1], d = (x - w.a[0]) * w.n[0] + (y - w.a[1]) * w.n[1]; if (s > -14 && s < w.len + 14 && Math.abs(d) < 14) return false; } for (const it of V.items) if (!KINDS[it.kind].flat) for (const q of parts(it)) { const c = Math.cos(q.r * RAD), s = Math.sin(q.r * RAD), dx = x - q.x, dy = y - q.y; if (Math.abs(dx * c + dy * s) < q.w / 2 + 12 && Math.abs(-dx * s + dy * c) < q.d / 2 + 12) return false; } return true; };
const keys = new Set(); export const press = (k, on) => { on ? keys.add(k) : keys.delete(k); if (V.stage) V.stage.kick(); };
function stroll(dt) { // walking: held keys, or gliding to a tapped spot
  const s = V.stage; if (s.mode !== 'walk') return false; const w = s.walk; let f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), t = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), go = !!(f || t); w.yaw += t * dt * 1.7; let vx = Math.sin(w.yaw) * f, vy = -Math.cos(w.yaw) * f; if (V.goal && !f) { const dx = V.goal[0] - w.x, dy = V.goal[1] - w.y, d = Math.hypot(dx, dy); if (d < 4) V.goal = null; else { const k = Math.min(1, d / 50); vx = dx / d * k; vy = dy / d * k; go = true; } } else if (f) V.goal = null; const sp = 135 * dt, ok = free(w.x, w.y); const x = w.x + vx * sp, y = w.y + vy * sp; if (!ok || free(x, y)) { w.x = x; w.y = y; } else if (free(x, w.y) && vx) w.x = x; else if (free(w.x, y) && vy) w.y = y; else V.goal = null; if (go) s.dirty = true; return go;
}
export const walkTo = (x, y) => { V.goal = [x, y]; V.stage.kick(); };

/* ---- dragging things ---- */
export function snapTo(room, it) { // backs find the wall, edges find corners
  const k = KINDS[it.kind], ws = walls(room.poly); let near = null, nd = 1e9; for (const w of ws) { const s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1]; if (s > 0 && s < w.len && d > -40 && d < nd) { nd = d; near = w; } } const half = (w) => { const c = Math.abs(front(it.r)[0] * w.n[0] + front(it.r)[1] * w.n[1]), s = Math.sqrt(Math.max(0, 1 - c * c)); return it.d / 2 * c + it.w / 2 * s; };
  if (near && k.back && nd < it.d / 2 + 45) it.r = facing(near.n); for (let pass = 0; pass < 2; pass++) for (const w of ws) { const s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1], hh = half(w); if (s < -5 || s > w.len + 5 || d < -80) continue; if (d - hh < 9) { it.x += w.n[0] * (hh - d + 0.3); it.y += w.n[1] * (hh - d + 0.3); } } return it;
}
export function around(room, items, it) { // free distance to every side, as tapes
  if (KINDS[it.kind].flat) return []; const ctx = context(room, 20), L = []; for (const [side, r, half] of [['f', 0, it.d / 2], ['r', -90, it.w / 2], ['b', 180, it.d / 2], ['l', 90, it.w / 2]]) { const v = gap(ctx, items, it, side); if (v < 6 || v > 395) continue; const q = { x: it.x, y: it.y, r: it.r + r }; L.push({ a: toWorld(q, 0, half), b: toWorld(q, 0, half + v), cm: v, bad: v < 60 && v > 8 && side === 'f' }); } return L;
}
function spot(e) { // plan coordinates under the pointer
  if (S.mode === 'plan') { const s = box.querySelector('svg'); if (!s) return null; const m = s.getScreenCTM(); if (!m) return null; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; } const r = cv.getBoundingClientRect(); return V.stage.floorAt(e.clientX - r.left, e.clientY - r.top);
}
export let moved = null; export const onDrop = f => { moved = f; };
function pointers() {
  const P = new Map(); let grab = null, pinch = 0, sx = 0, sy = 0, far = false, t0 = 0;
  const hitOf = e => { if (S.mode === 'plan') { const g = e.target.closest && e.target.closest('[data-it],[data-op],[data-fx],[data-wall]'); return g ? { it: V.items.find(i => i.id === g.dataset.it), id: g.dataset.it || g.dataset.op || g.dataset.fx || (g.dataset.wall !== undefined ? 'w' + g.dataset.wall : null) } : null; } if (!V.stage || S.mode !== '3d') return null; const r = cv.getBoundingClientRect(), it = V.stage.pick(e.clientX - r.left, e.clientY - r.top); return it ? { it, id: it.id } : null; };
  const down = e => {
    if (e.button > 0) return; P.set(e.pointerId, [e.clientX, e.clientY]); sx = e.clientX; sy = e.clientY; far = false; t0 = Date.now(); e.currentTarget.setPointerCapture(e.pointerId); if (P.size === 2) { grab = null; const a = [...P.values()]; pinch = dist(a[0], a[1]); return; }
    const q = V.live && S.show === null ? hitOf(e) : null; grab = null; if (q && q.it && !q.it.lock && (S.sel === q.it.id || S.mode === 'plan')) { const p = spot(e); if (p) grab = { it: q.it, dx: q.it.x - p[0], dy: q.it.y - p[1] }; } else if (q && S.mode === 'plan' && q.id && !q.it) grab = { op: q.id };
  };
  const move = e => {
    if (!P.has(e.pointerId)) { if (V.live && S.mode === '3d' && V.stage && e.pointerType === 'mouse' && S.show === null) { const q = hitOf(e), id = q ? q.id : null; cv.style.cursor = id ? (id === S.sel ? 'move' : 'pointer') : ''; } return; } const o = P.get(e.pointerId), dx = e.clientX - o[0], dy = e.clientY - o[1]; P.set(e.pointerId, [e.clientX, e.clientY]); if (Math.hypot(e.clientX - sx, e.clientY - sy) > 6) far = true;
    if (P.size === 2) { const a = [...P.values()], d = dist(a[0], a[1]); if (V.stage && S.mode === '3d' && pinch) zoom(pinch / d); pinch = d; return; } if (!far) return;
    if (grab && grab.it) { if (!grab.on) { grab.on = true; mark(); S.sel = grab.it.id; if (V.stage) V.stage.hot = S.sel; } const p = spot(e); if (!p) return; const it = grab.it, r0 = it.r; it.x = p[0] + grab.dx; it.y = p[1] + grab.dy; snapTo(V.room, it); if (it.r !== r0 && Math.abs(it.r - r0) > 1) { grab.dx = grab.dy = 0; } paint(it); return; }
    if (grab && grab.op) { const q = V.room.openings.concat(V.room.fixed).find(x => x.id === grab.op); if (q) { if (!grab.on) { grab.on = true; mark(); S.sel = q.id; } const p = spot(e), ws = walls(V.room.poly); if (!p) return; let b = null, bd = 1e9; for (const w of ws) { const s = (p[0] - w.a[0]) * w.t[0] + (p[1] - w.a[1]) * w.t[1], d = Math.abs((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]) + Math.max(0, -s, s - w.len) - (w.i === q.wall ? 25 : 0); if (d < bd && w.len >= q.w) { bd = d; b = { w, s }; } } if (b) { q.wall = b.w.i; q.at = Math.round(clamp(b.s - q.w / 2, 0, b.w.len - q.w)); draw(); } } return; }
    const s = V.stage; if (!s) return; if (S.mode === '3d') { s.to.yaw -= dx * 0.007; s.to.pitch = clamp(s.to.pitch + dy * 0.005, 0.16, 1.5); refit(V.zoom || 1); } else if (S.mode === 'walk') { s.walk.yaw -= dx * 0.0045; s.walk.pitch = clamp(s.walk.pitch + dy * 0.0035, -0.9, 0.6); s.dirty = true; s.kick(); }
  };
  const up = e => {
    if (!P.has(e.pointerId)) return; P.delete(e.pointerId); pinch = 0; if (grab && grab.on) { const it = grab.it; grab = null; if (it) { it.x = Math.round(it.x * 10) / 10; it.y = Math.round(it.y * 10) / 10; } changed(it ? 'items' : 'room'); if (moved) moved(); return; } grab = null; if (far || e.type === 'pointercancel') return;
    if (S.mode === 'walk' && V.stage) { const r = cv.getBoundingClientRect(), p = V.stage.floorAt(e.clientX - r.left, e.clientY - r.top); if (p && inside(V.room.poly, p[0], p[1])) walkTo(p[0], p[1]); return; } if (!V.live || S.show !== null) { if (V.tap) V.tap(); return; } const q = hitOf(e); pickOne(q ? q.id : null);
  };
  for (const n of [cv, box]) { n.addEventListener('pointerdown', down); n.addEventListener('pointermove', move); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up); n.addEventListener('wheel', e => { if (S.mode !== '3d' || !V.stage || S.view !== 'work') return; e.preventDefault(); zoom(e.deltaY > 0 ? 1.08 : 0.93); }, { passive: false }); }
}
/* the room as it stands on the screen, for the printed page */
export function photo() { const s = V.stage; if (!s || S.mode !== '3d') return ''; const g = V.gauges; s.gauges = []; s.draw(); const t = cv.toDataURL('image/png'); s.gauges = g; s.dirty = true; s.kick(); return t; }
function zoom(k) { V.zoom = clamp((V.zoom || 1) * k, 0.35, 1.6); refit(V.zoom); }
export function paint(it) { if (V.stage) { V.stage.setItems(V.items, 0); } gauges(around(V.room, V.items, it)); }
export function pickOne(id) { S.sel = id; const it = V.items.find(i => i.id === id); if (V.stage) { V.stage.hot = it ? id : null; V.stage.dirty = true; V.stage.kick(); } gauges(it ? around(V.room, V.items, it) : []); if (S.mode === 'plan') draw(); changed('sel'); }
/* arrow keys and turning for the chosen thing */
export function nudge(dx, dy) { const it = V.items.find(i => i.id === S.sel); if (!it || it.lock) return false; if (!nudge.t) mark(); clearTimeout(nudge.t); it.x += dx; it.y += dy; snapEdge(it); paint(it); nudge.t = setTimeout(() => { nudge.t = 0; changed('items'); }, 350); return true; }
function snapEdge(it) { const b = bounds(V.room.poly); it.x = clamp(it.x, b[0] + 5, b[2] - 5); it.y = clamp(it.y, b[1] + 5, b[3] - 5); }
export function turn(a = 90) { const it = V.items.find(i => i.id === S.sel); if (!it) return; mark(); it.r = (it.r + a + 360) % 360; const back = KINDS[it.kind].back; if (!back) snapTo(V.room, it); if (V.stage) V.stage.setItems(V.items, S.calm ? 0 : 0.3); gauges(around(V.room, V.items, it)); changed('items'); }
