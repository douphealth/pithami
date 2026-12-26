/* The sums of the round, away from the page: a worker that keeps what the nets saw in every picture.
     add { f }, mend { id, f }, drop { id }
     think { all } → { op: 'plan', ok, poly, seen: [true…] per wall, H, cover, pts: [x, y, …] feet of the walls as seen so far, n } in cm, x right, y ahead. The outline is laid once half of the places are done: before that it would only guess
     room { o }    → { op: 'room', draft | null, why } : the finished room (scan-room.js) */
import { outline, edges } from './scan-geo.js';
const F = new Map(), E = new Map();
function think(all, arm, metric) {
  const L = [...F.values()], n = L.length; if (!n) return { ok: false, n, pts: [], cover: 0 }; let r = null; if (n >= Math.max(5, 0.55 * all)) try { r = outline(L,{arm,metric}); } catch (e) { console.warn(e); } const ok = !!(r && r.ok), z0 = L.reduce((s, f) => s + f.p[2], 0) / n, H = ok ? r.H : z0 * 1.75, tilt = ok ? r.M.tilt : 0, pts = [];
  for (const [id, f] of F) { const yaw=Math.atan2(f.R[2],f.R[5]), reach=ok?r.M.arm:arm; let e = E.get(id); if (!e) E.set(id, e = edges(f).filter(q => q.w > 0.3)); for (let i = 0; i < e.length; i += 2) { const q = e[i], a = Math.abs(q.el + tilt), d = (q.up ? H - f.p[2] : f.p[2]) / Math.tan(a); if (d > 20 && d < 900) pts.push(Math.round(f.p[0] + reach*Math.sin(yaw) + d * Math.sin(q.az)), Math.round(f.p[1] + reach*Math.cos(yaw) + d * Math.cos(q.az))); } }
  return { ok, n, pts, H, cover: ok ? r.cover : 0, poly: ok ? r.poly : null, seen: ok ? r.walls.map(w => w.span ? w.seen / w.span > 0.45 : true) : null };
}
const fresh = () => [...F.values()].map(f => { const { yaw, ...q } = f; void yaw; return q; });
onmessage = async e => {
  const m = e.data; if (m.op === 'add') { F.set(m.f.id, m.f); E.delete(m.f.id); } else if (m.op === 'drop') { F.delete(m.id); E.delete(m.id); } else if (m.op === 'mend') { const f = F.get(m.id); if (f) { delete f.yaw; if (f.dep && m.f.fx !== f.fx) { const k = (m.f.fx / f.fx) ** .9; for (let i = 0; i < f.dep.length; i++) f.dep[i] *= k; } Object.assign(f, m.f); E.delete(m.id); } }
  else if (m.op === 'think') { let o; try { o = think(m.all || 0, m.arm ?? 34, m.metric); } catch (x) { o = { ok: false, n: F.size, pts: [], cover: 0, why: String(x) }; } postMessage({ op: 'plan', ...o }); }
  else if (m.op === 'room') { let o; try { const { room } = await import('./scan-room.js'), r = room(fresh(), m.o || {}); o = { draft: r.ok ? r.draft : null, why: r.why || '' }; } catch (x) { console.warn(x); o = { draft: null, why: 'error ' + (x && x.message || x) }; } postMessage({ op: 'room', ...o }); }
};
