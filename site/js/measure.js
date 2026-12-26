/* Centimetres. Keep the optical origin separate from the hidden part of the room.
   World X runs across the plan, Y up, Z down the plan. */
import { dist, turn, outside, walls, bounds } from './geom.js';
import { parts, upOf } from './catalog.js';
import { project, rayFrom } from './three/base.js';

export function quality(rgba, width) {
  let n = 0, sum = 0, sq = 0, detail = 0, dark = 0, white = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const y = (rgba[i] + 2 * rgba[i+1] + rgba[i+2]) / 4;
    sum += y; sq += y * y; dark += y < 16; white += y > 246; n++;
    if (i >= width * 4) detail += Math.abs(y - (rgba[i-4*width] + 2*rgba[i-4*width+1] + rgba[i-4*width+2]) / 4);
    if (i % (4*width)) detail += Math.abs(y - (rgba[i-4] + 2*rgba[i-3] + rgba[i-2]) / 4);
  }
  if (!n || dark > .93*n || white > .95*n || sq/n - (sum/n)**2 < 16) return 'blank';
  return detail/n < 2 || dark > .65*n || white > .75*n ? 'weak' : '';
}

export function plausible(d) {
  if (!d || !Array.isArray(d.poly) || d.poly.length < 3 || d.poly.length > 24 ||
      !d.poly.every(p => p.length === 2 && p.every(Number.isFinite)) ||
      !(d.h >= 150 && d.h <= 900)) return false;
  const [a,b,x,y] = bounds(d.poly);
  return x-a >= 50 && x-a <= 3000 && y-b >= 50 && y-b <= 3000;
}

// A uniform change of scale must leave every projected pixel unchanged.
// Dimensions explicitly confirmed with a tape stay fixed.
export function rescaleRoom(room, k) {
  const scale = v => v * k;
  const items = room.items.map(i => {
    const q = { ...i, x: scale(i.x), y: scale(i.y) };
    if (i.guess) for (const key of ['w','d','h','up','inch','open']) {
      if (Number.isFinite(i[key])) q[key] = scale(i[key]);
    }
    return q;
  });
  const openings = room.openings.map(o => ({ ...o, at: scale(o.at), w: scale(o.w), h: scale(o.h), sill: scale(o.sill || 0) }));
  return { ...room, poly: room.poly.map(p => p.map(scale)), h: scale(room.h), openings, items };
}

export function rescaleCamera(cam, k) {
  if (!cam) return null;
  return { ...cam, eye: cam.eye.map(v => v * k), M: cam.M.map((v, j) => j < 12 ? v/k : v) };
}

export function fitsWalls(room, item, tolerance = .1) {
  const ws = walls(room.poly);
  return upOf(item) + item.h <= room.h + tolerance &&
    parts(item).every(q => outside(room.poly, ws, q) <= tolerance);
}

export function pixel(cam, x, y, z) {
  const [u,v,w] = project(cam.M,x,y,z);
  return w > 0 ? [(u+1)*cam.img[0]/2,(1-v)*cam.img[1]/2] : null;
}

function ray(cam, p) {
  return rayFrom(cam.M, 2*p[0]/cam.img[0]-1, 1-2*p[1]/cam.img[1]);
}

// Three adjacent floor contacts, starting along the front. Optional top directly above A.
// Reject grazing rays, severe foreshortening and mismatched faces rather than clamping them.
export function footprint(cam, pts) {
  if (!cam || ![3,4].includes(pts.length) || !pts.every(p => p.length === 2 &&
      p.every((v,k) => Number.isFinite(v) && v >= 0 && v <= cam.img[k]))) return { error:'points' };
  const S = Math.max(...cam.img);
  const F = pts.slice(0,3).map(p => {
    const {o,d} = ray(cam,p), t = -o[1]/d[1];
    return t>0 && d[1] < -.07*Math.hypot(...d) ? [o[0]+t*d[0],o[2]+t*d[2]] : null;
  });
  if (F.some(p => !p)) return { error:'floor' };
  const [a,b,c] = F, w = dist(a,b), side = dist(b,c);
  if (Math.min(w,side) < 4 || Math.min(dist(pts[0],pts[1]),dist(pts[1],pts[2])) < .014*S)
    return { error:'short' };
  const x = (b[0]-a[0])/w, y = (b[1]-a[1])/w;
  const dx = c[0]-b[0], dy = c[1]-b[1], d = y*dx-x*dy;
  if (Math.abs(dx*x+dy*y) > .3*side || w>1800 || side>1800) return { error:'square' };
  const q = { w, d:Math.abs(d), x:(a[0]+b[0]+d*y)/2, y:(a[1]+b[1]-d*x)/2,
              r:turn(Math.atan2(y,x)*180/Math.PI + (d<0?180:0)) };
  if (pts.length === 4) {
    const {o,d:v} = ray(cam,pts[3]);
    const t = ((a[0]-o[0])*v[0]+(a[1]-o[2])*v[2])/(v[0]**2+v[2]**2);
    const h = o[1]+v[1]*t, top = pixel(cam,a[0],h,a[1]);
    if (!(t>0 && h>=2 && h<=600) || !top || dist(top,pts[3]) > .016*S) return { error:'vertical' };
    q.h = h;
  }
  return { item:q };
}
