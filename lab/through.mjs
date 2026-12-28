// does the ray at (u, v) go through a door or an opening of the finished plan? The same rule for the old and the new way.
import { walls, onWall } from '../app/site/js/geom.js';
export function through(r, v) {
  const m = r.size.k, P = r.plan.P.map(p => p.map(c => c * m)), n = P.length, d = r.draft, D = walls(d.poly), C = v.p, R = v.R;
  // the holes as pieces of the draft's own plan, seen from the lens: bearing from … to, height from … to. The draft may be turned, so both plans are laid on each other by their walls
  const H = d.openings.filter(o => o.kind === 'door' || o.kind === 'opening').map(o => ({ o, w: o.wall, a: onWall(D[o.wall], o.at), b: onWall(D[o.wall], o.at + o.w) })); if (!H.length) return () => false;
  const same = Math.hypot(d.poly[0][0] - P[0][0], d.poly[0][1] - P[0][1]) < 60 || d.poly.length === n; if (!same) return () => false;
  return (u, w) => {
    const a = (u - 0.5) / v.fx, b = (0.5 - w) / v.fy, q = [R[0] * a + R[1] * b + R[2], R[3] * a + R[4] * b + R[5], R[6] * a + R[7] * b + R[8]];
    for (const h of H) { const ex = h.b[0] - h.a[0], ey = h.b[1] - h.a[1], det = q[0] * ey - q[1] * ex; if (Math.abs(det) < 1e-9) continue; const s = ((h.a[0] - C[0]) * ey - (h.a[1] - C[1]) * ex) / det, t = ((h.a[0] - C[0]) * q[1] - (h.a[1] - C[1]) * q[0]) / det, z = C[2] + s * q[2]; if (s > 0 && t >= 0 && t <= 1 && z >= h.o.sill && z <= h.o.sill + h.o.h) return true; }
    return false;
  };
}
