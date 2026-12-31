/* The camera whose photos know their true size. No page in here (screens/cam.js draws); the eyes themselves are those of js/scan.js.
     new Cam(root, way, say)   way: 'ar' (Chrome on Android: the phone knows its place in the room) or 'hold' (camera and motion sensor); say(): something changed
        .start()       CALL IT STRAIGHT IN THE TAP. Fails with 'denied' | 'noCamera' | 'failed'
        .tick(look)    set by the page, called with every picture of the camera; look as in scan.js, null while the phone has lost its place
        .shoot()       → Promise<true | false>: one photo more in .shots
        .ground        what is known of the floor now: { ok, table, cm: height of the lens, err }
        .turn          the short movement (Turn): after the first photo the camera takes the other pictures by itself, wherever somebody looks. Without a motion sensor (.blind) there is only the photo
        .photos()      → [P]   the photos for the rest of the app
        .room()        → Promise<{ draft, part, whole, views, round, why, later }>   one room out of all pictures that belong together; views: one for each photo, null for a photo that does not belong to it. later: Promise<[items] | null>, the furniture, some seconds after the walls; the camera ends itself then
        .end()
   P = { canvas (2,000 dots at most), w, h, full (a JPEG with all dots, when there are more), how: 'ar' | 'cam',
         f: focal length ÷ longer side, ferr: its doubt in parts, up: [right, up, ahead] of the photo that points up, uperr: degrees, eye: { cm, err } height of the lens over the floor,
         and from the real room: R, p (as in scan.js, cm), marks: [[u, v, cm above the floor]], ar: { depth: metres straight ahead (0: unknown), w, h } }
   Nothing is kept on the phone and nothing is sent. */
import { Eye, Work, EYE, about, yawOfR, elOfR, rollOfR, realR } from './scan.js';
import { Floor } from './ground.js';

export const MOST = 8;                      // photos
const SMALL = 480 * 640, FULL = 13e6;       // dots of a picture for the nets, and of a photo
const PATIENCE = 800;                       // ms at the end: from then on nobody waits for pictures that show nothing new
const RAD = Math.PI / 180, hyp = Math.hypot, clock = () => performance.now(), med = L => { const a = L.slice().sort((x, y) => x - y); return a[a.length >> 1]; }, wrap = a => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/* ---------- the floor ---------- */
/** whoever stands holds the phone this far above the floor (metres). A bed, a chest or a coffee table is nearer, and is not taken for the floor */
const STAND = 1.15, CELL = 0.4;
export class Ground {
  constructor() { this.low = new Floor(); this.cells = new Map(); this.box = null; this.hits = []; this.since = 0; }

  /** where the phone is: the way it was moved is what gives the phone its feeling for size */
  walk(x, y, z) { const b = this.box || (this.box = [x, x, y, y, z, z]); [x, y, z].forEach((v, i) => { b[2 * i] = Math.min(b[2 * i], v); b[2 * i + 1] = Math.max(b[2 * i + 1], v); }); }
  get moved() { const b = this.box; return b ? hyp(b[1] - b[0], b[3] - b[2], b[5] - b[4]) : 0; }

  /** one level place that the phone found (its own metres, y up) */
  hit({ x, y, z, now }) {
    if (!this.since) this.since = now; this.low.add(y, now);
    const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL), c = this.cells.get(k) || { x: (Math.floor(x / CELL) + 0.5) * CELL, z: (Math.floor(z / CELL) + 0.5) * CELL, y: [] }; c.y.push(y); if (c.y.length > 60) c.y.splice(0, 20); this.cells.set(k, c);
    if (this.hits.length < 600) this.hits.push([x, y, z]); else this.hits[Math.random() * 600 | 0] = [x, y, z];
  }

  /** eye: height of the lens in the phone's metres → { ok, table, y, cm, err }. Every square of 40 cm of the floor has one vote, so that looking long at one spot says no more than looking briefly */
  look(eye, now) {
    const y0 = this.low.y; if (y0 === null) return { ok: false, table: false, y: null };
    const L = []; for (const c of this.cells.values()) { const near = c.y.filter(v => Math.abs(v - y0) < 0.05); if (near.length > 2) L.push([c.x, c.z, med(near)]); } if (!L.length) return { ok: false, table: false, y: null };
    const y = med(L.map(q => q[2])), sd = Math.sqrt(L.reduce((s, q) => s + (q[2] - y) ** 2, 0) / L.length), xs = L.map(q => q[0]), zs = L.map(q => q[1]), wide = hyp(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)), h = eye - y;
    /* too near for a floor. Only when it goes on for metres and nothing lower ever shows does somebody small, or somebody sitting, hold the phone */
    const near = h < STAND, really = h > 0.6 && wide > 2.4 && now - this.since > 8000, ok = (!near || really) && L.length >= 6 && wide >= 0.85 && this.moved >= 0.12;
    /* the doubt: 1 cm for what a floor is (rug, joints), the squares against each other, and the size of the phone's metre, which is surer the more the phone was moved */
    const metre = 0.015 + 0.025 * Math.exp(-this.moved / 0.3), err = hyp(1, 100 * sd / Math.sqrt(Math.max(1, L.length / 4)), 100 * h * metre);
    return { ok, table: near && !really, y, cm: h * 100, err, metre, cells: L.length, wide, moved: this.moved };
  }
}

/* ---------- pictures ---------- */
const sheet = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const scaled = (cv, k) => { const c = sheet(Math.round(cv.width * k), Math.round(cv.height * k)), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, c.width, c.height); return c; };
const jpeg = cv => new Promise(r => cv.toBlob(r, 'image/jpeg', 0.92));

/** The phone lay on its side but its screen did not turn along (it cannot over the live camera, and not with the lock on): the picture is stood upright, by quarter turns.
    turns: how many quarters against the clock the picture was turned */
export function upright(q) {
  const roll = rollOfR(q.R) / RAD, turns = roll > 45 && roll < 135 ? 1 : roll < -45 && roll > -135 ? 3 : Math.abs(roll) >= 135 ? 2 : 0; if (!turns) return { ...q, turns };
  const R = q.R, r = [R[0], R[3], R[6]], u = [R[1], R[4], R[7]], d = [R[2], R[5], R[8]], not = v => v.map(e => -e), [r2, u2] = turns === 1 ? [not(u), r] : turns === 3 ? [u, not(r)] : [not(r), not(u)];
  const side = turns !== 2, w = side ? q.h : q.w, h = side ? q.w : q.h, img = sheet(w, h), g = img.getContext('2d'); if (turns === 1) { g.translate(0, h); g.rotate(-Math.PI / 2); } else if (turns === 3) { g.translate(w, 0); g.rotate(Math.PI / 2); } else { g.translate(w, h); g.rotate(Math.PI); } g.drawImage(q.img, 0, 0); q.img.width = 0;
  return { ...q, img, w, h, turns, R: [r2[0], u2[0], d[0], r2[1], u2[1], d[1], r2[2], u2[2], d[2]], fx: side ? q.fy : q.fx, fy: side ? q.fx : q.fy };
}
/** a place in the upright picture → the same place in the picture as the camera gave it */
const unturn = (turns, u, v) => turns === 1 ? [1 - v, u] : turns === 3 ? [v, 1 - u] : turns === 2 ? [1 - u, 1 - v] : [u, v];

/** the depth map of the phone (where it has one), laid onto the picture. V: the view with the shift of the lens axis that Eye.ar has taken out of the picture */
function depthOf(f, v, V) {
  if (!f.getDepthInformation) return null; let d = null; try { d = f.getDepthInformation(v); } catch { return null; /* not granted */ } if (!d || !d.getDepthInMeters) return null;
  const long = 160, tall = V.h >= V.w, w = tall ? Math.round(long * V.w / V.h) : long, h = tall ? long : Math.round(long * V.h / V.w), depth = new Float32Array(w * h); let n = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = (x + 0.5) / w - (V.ox || 0), b = (y + 0.5) / h + (V.oy || 0); if (a < 0 || a > 1 || b < 0 || b > 1) continue; let m = 0; try { m = d.getDepthInMeters(a, b); } catch { /* at the rim */ } if (m > 0.1 && m < 12) { depth[y * w + x] = m; n++; } }
  return n > 0.05 * w * h ? { depth, w, h } : null;
}
const turnedDepth = (D, turns) => { if (!D || !turns) return D; const side = turns !== 2, w = side ? D.h : D.w, h = side ? D.w : D.h, depth = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [a, b] = unturn(turns, (x + 0.5) / w, (y + 0.5) / h); depth[y * w + x] = D.depth[Math.min(D.h - 1, b * D.h | 0) * D.w + Math.min(D.w - 1, a * D.w | 0)]; } return { depth, w, h }; };

/* ---------- the lens of a held camera ---------- */
/* One turn with js/scan.js finds the true lens of this phone; it is remembered (a number, no picture), and every later photo is better for it */
const LENS = 'pithami.lens';
export const keepLens = (f, ratio) => { try { if (f > 0.5 && f < 1.2) localStorage.setItem(LENS, JSON.stringify({ f: +f.toFixed(4), ratio: +ratio.toFixed(3) })); } catch { /* private window */ } };
const lensFor = ratio => { try { const q = JSON.parse(localStorage.getItem(LENS)); return q && q.f > 0.5 && q.f < 1.2 && Math.abs(q.ratio - ratio) < 0.03 ? q.f : 0; } catch { return 0; } };

/* ---------- one short movement ---------- */
/** From a corner of the room, from one wall to the other: that shows every wall, and it takes five seconds. A picture is taken by itself whenever the phone looks STEP further to the side or RISE higher or lower than in
    every picture before. Nothing has to be filled and nobody is sent back: whoever stops is done, whoever goes on gets the whole way round (lab/sweep.mjs, from two corners of each room: the walls 2 to 5 % off with
    8 pictures as with 6; the two full turns of before, 24 pictures: 5 %).
    EASY: degrees a second, quicker than that the pictures blur; LIMIT: never more pictures; FEWEST, SPAN: so many pictures and so much of the way round show a room from its corner */
export const STEP = 17 * RAD, RISE = 17 * RAD, EASY = 42, LIMIT = 22, FEWEST = 4, SPAN = 105 * RAD;
const TALL = 25 * RAD, LOOK = 37 * RAD, CELLS = 72;
export class Turn {
  constructor() { this.L = []; this.on = new Uint8Array(CELLS); }
  /** how far this is from the nearest picture: 1 is worth a new one */
  far(yaw, el) { let d = Infinity; for (const q of this.L) d = Math.min(d, hyp(wrap(yaw - q[0]) / STEP, (el - q[1]) / RISE)); return d; }
  /** tall: half of the angle of view up and down; a phone on its side sees too little of floor and ceiling */
  wants(yaw, el, tall, least = 1) { return tall > TALL && Math.abs(el) < LOOK && this.n < LIMIT && this.far(yaw, el) >= least; }
  /** wide: half of the angle of view to the sides */
  add(yaw, el, wide) { this.L.push([yaw, el]); const k = CELLS / (2 * Math.PI); for (let i = Math.round((yaw - wide) * k); i <= Math.round((yaw + wide) * k); i++) this.on[((i % CELLS) + CELLS) % CELLS] = 1; }
  get n() { return this.L.length; }
  /** how much of the way round was in a picture, 0 to 1 */
  get part() { return this.on.reduce((s, v) => s + v, 0) / CELLS; }
  /** enough for a room: whoever stops now gets one */
  get enough() { return this.n >= FEWEST && this.part * 2 * Math.PI >= SPAN; }
  /** nothing new to see any more */
  get done() { return this.part > 0.97 || this.n >= LIMIT; }
  /** why no picture comes: 'sc_flat' the phone lies on its side, 'sc_up' it looks at the feet, 'sc_down' at the ceiling, or '' */
  off(q, V) { return tallOf(V, q.roll) <= TALL ? 'sc_flat' : q.el <= -LOOK ? 'sc_up' : q.el >= LOOK ? 'sc_down' : ''; }
}
/** half of the angle of view up and down, as the phone is held now */
const tallOf = (V, roll) => Math.atan(0.5 / (Math.abs(Math.sin(roll)) > 0.7 ? V.fx : V.fy));

/* ================= the camera ================= */
let tail = null; // a camera that is closed and still looks for furniture: it stops as soon as a new one is opened
export class Cam {
  constructor(root, way, say = () => { }) {
    if (tail) { tail.end(); tail = null; }
    this.root = root; this.way = way; this.say = say; this.shots = []; this.quiet = []; this.group = 0; this.floors = [new Ground()]; this.turns = [new Turn()]; this.ground = { ok: false, table: false }; this.lately = 0; this.busy = false; this.work = new Work(way, say); this.work.later = this.work.hush = true; /* no looking for furniture before the walls stand */ this.beat = 0; this.work.next = w => this.next(w);
  }
  /** the nets begin with what lies furthest from everything they have seen: so the whole movement is known early, and what is left at the end shows nothing new */
  next(wait) { const by = new Map([...this.shots, ...this.quiet].map(s => [s.id, s])), seen = this.work.F.filter(f => f.lab || f.busy).map(f => by.get(f.id)).filter(Boolean); let b = 0, bd = -1; wait.forEach(([f], i) => { const s = by.get(f.id); if (!s) return; const d = seen.reduce((m, q) => q.group === s.group ? Math.min(m, hyp(wrap(q.yaw - s.yaw), elOfR(q.R) - elOfR(s.R))) : m, 9); if (d > bd + 0.01) { bd = d; b = i; } }); return b; }
  get floor() { return this.floors[this.group]; }
  get turn() { return this.turns[this.group]; }
  /** no motion sensor: the camera does not know where it looks, so there is one photo and no movement */
  get blind() { return this.way !== 'ar' && !!(this.eye && this.eye.blind); }
  /** everything that was taken from one place that the phone can count from */
  of(g = this.group) { return [...this.shots, ...this.quiet].filter(s => s.group === g); }
  /** the phone counts from somewhere else now: what follows is a new group */
  anew() { this.settle(); this.group++; this.floors[this.group] = new Ground(); this.turns[this.group] = new Turn(); this.ground = { ok: false, table: false }; }

  /** again after an interruption: the photos stay; the phone now counts from somewhere else, so what follows is a new group */
  start() {
    if (this.eye) { this.anew(); this.eye.end(); } this.on = false;
    const ar = this.way === 'ar', eye = this.eye = new Eye[this.way](this.root, ar ? { depth: true } : { width: 4096, height: 3072, blind: true });
    if (ar) {
      eye.felt = q => this.floor.hit(q); eye.each = (f, v, m, now) => { this.breathe(now); this.floor.walk(m[12], m[13], m[14]); if (now - this.lately > 120) { this.lately = now; this.ground = this.floor.look(m[13], now); this.follow(f); } };
      eye.taken = (o, f, v) => { if (this.asked) o.near = depthOf(f, v, eye.view); else if (!this.marking) return; if (f.createAnchor) try { o.hold = f.createAnchor(v.transform, eye.ref).then(a => { o.anchor = a; }, () => { }); } catch { /* works without */ } o.keep = o; };
      eye.jumped = () => { this.anew(); if (this.jumped) this.jumped(); };
    }
    eye.tick = q => { if (q && this.on) this.between(q); if (!q) this.rest(1200); if (this.tick) this.tick(q); }; eye.gone = w => { this.on = false; this.settle(); if (this.gone) this.gone(w); };
    return eye.start().then(() => { this.on = true; });
  }

  /** The nets work while somebody turns, and the phone needs the same processor to know where it is. When it loses its place, or the live picture begins to stutter, the nets wait */
  rest(ms) { const W = this.work; if (!W || this.shut) return; W.held = true; clearTimeout(this.later); if (ms) this.later = setTimeout(() => { if (this.over || this.shut) return; W.held = false; W.run(); }, ms); }
  breathe(now) { const d = now - (this.last || now); this.last = now; if (d > 0 && d < 1000) this.beat = this.beat ? 0.96 * this.beat + 0.04 * d : d; const W = this.work; if (!W || !W.count) { this.calm = this.beat; return; } if (!W.held && this.beat > 90 && this.beat > 2 * this.calm) this.rest(0); }

  /** the phone learns the room better while one walks: a place once marked moves along, and the pictures taken near it with it */
  follow(f) { for (const s of this.of()) if (s.group === this.group && s.keep && s.keep.anchor) { try { const q = f.getPose(s.keep.anchor.anchorSpace, this.eye.ref); if (q) { const m = q.transform.matrix; s.now = { yaw: yawOfR(realR(m)), p: [m[12] * 100, -m[14] * 100, m[13] * 100] }; } } catch { /* the mark is gone */ } } }

  /** one photo. Also before the floor is known: its height is filled in as soon as it is */
  async shoot() {
    if (this.busy || !this.on || this.shots.length >= MOST) return false; this.busy = this.asked = true; let q = null; try { q = await this.eye.take({ dots: FULL }); } catch (e) { console.warn(e); } this.asked = false; if (this.over || !q) { this.busy = false; return false; }
    const yaw = yawOfR(q.R), s = { ...upright(q), group: this.group, yaw, dark: q.light < 16 }; s.near = turnedDepth(s.near, s.turns); this.shots.push(s); if (!s.blind) { this.turn.add(yaw, elOfR(q.R), Math.atan(0.5 / s.fx)); this.feed(s, scaled(s.img, Math.min(1, Math.sqrt(SMALL / (s.w * s.h))))); }
    const long = Math.max(s.w, s.h); if (long > 2000) { const all = s.img; s.img = scaled(all, 2000 / long); s.full = await jpeg(all).catch(() => null); all.width = 0; }
    this.busy = false; this.say(); return true;
  }

  /** Pictures that the camera takes by itself, one wherever the phone looks somewhere new. They stay small; the walls, the furniture and the room "as it is" are made out of them. A calm moment gives a sharp picture, so
      a quick hand has to go a little further before one is taken all the same.
      The finder of things takes half of the time of the three nets, so it leaves out what lies high, where hardly any furniture is seen. It needs every other picture: with half of them a quarter to nearly half of the things are missing (lab/boxes.mjs) */
  async between(q) {
    if (!this.shots.length || this.blind || this.busy || this.asking || this.still || q.speed > EASY || !this.eye.take || clock() < (this.blink || 0)) return; const T = this.turn, V = this.eye.view, g = this.group; if (!this.shots.some(s => s.group === g) && this.shots.length < MOST) { this.shoot(); return; }
    /* where somebody comes to rest is mostly the last wall: one more picture there, even close to the one before */ if (q.speed > 8) this.calmed = 0; else if (!this.calmed) this.calmed = clock(); const rests = this.calmed && clock() - this.calmed > 250 && T.n > 1;
    if (!T.wants(q.yaw, q.el, tallOf(V, q.roll), rests ? 0.4 : 1) || q.speed > 0.6 * EASY && T.n && T.far(q.yaw, q.el) < 1.2) return;
    this.asking = true; this.marking = T.n % 4 === 3; try { const p = await this.eye.take(); if (p && !this.over && g === this.group) { this.dark = p.light < 20; if (this.dark) { p.img.width = 0; this.blink = clock() + 600; } else { const yaw = yawOfR(p.R), el = elOfR(p.R), s = { ...upright(p), group: g, yaw, find: el < 10 * RAD }; this.quiet.push(s); T.add(yaw, el, Math.atan(0.5 / s.fx)); this.feed(s, s.img); this.say(); } } } catch (e) { console.warn(e); } this.asking = this.marking = false;
  }
  /** one picture for the nets. They begin with the first one, so that little is left to wait for at the end */
  feed(s, img) { const { grey, keep, near, full, ...f } = s; void grey; void keep; void near; void full; s.id = this.work.add({ ...f, img }); if (img === s.img) s.img = null; }

  /* ---------- what is known about the photos in the end ---------- */
  /** the floor of a group is known: every picture of it gets its height. Marks that moved a little put the pictures right */
  settle() {
    const G = this.floors[this.group], S = this.of(); if (this.way !== 'ar') { const a = this.a4; for (const s of S) { s.R1 = s.R; s.marks = []; s.p1 = a ? [s.p[0], s.p[1], a.cm] : s.p; s.eye = a; s.metre = a ? Math.max(0.02, a.err / a.cm) : 0.09; } return; } if (!S.length) return; const g = this.ground, y = g.ok ? g.y * 100 : null;
    const moves = S.filter(s => s.now).map(s => { const by = wrap(s.now.yaw - s.yaw), far = hyp(s.now.p[0] - s.raw[0], s.now.p[1] - s.raw[1], s.now.p[2] - s.raw[2]); return Math.abs(by) < 10 * RAD && far < 40 ? { t: s.t, by, from: s.raw, to: s.now.p } : null; }).filter(Boolean);
    for (const s of S) {
      const m = moves.reduce((b, q) => !b || Math.abs(q.t - s.t) < Math.abs(b.t - s.t) ? q : b, null), c = m ? Math.cos(m.by) : 1, n = m ? Math.sin(m.by) : 0, a = m ? [s.raw[0] - m.from[0], s.raw[1] - m.from[1], s.raw[2] - m.from[2]] : null, p = m ? [m.to[0] + a[0] * c + a[1] * n, m.to[1] + a[1] * c - a[0] * n, m.to[2] + a[2]] : s.raw;
      s.R1 = m ? about(s.R, m.by) : s.R; s.p1 = [p[0], p[1], y === null ? EYE : p[2] - y]; s.eye = y === null ? null : { cm: s.p1[2], err: g.err }; s.metre = y === null ? 0.07 : hyp(g.metre, g.err / g.cm / 2);
      s.marks = y === null ? [] : marksOf(G.hits, s, p, y);
    }
  }
  photos() {
    this.settle(); return this.shots.map(s => {
      const long = Math.max(s.w, s.h), ar = this.way === 'ar', ratio = Math.min(s.w, s.h) / long, mine = ar ? 0 : lensFor(ratio), w = s.img.width, h = s.img.height, R = s.R1 || s.R;
      const P = { canvas: s.img, w, h, f: mine || s.fx * s.w / long, ferr: ar ? 0.01 : mine ? 0.02 : 0.06, how: ar ? 'ar' : 'cam' }; if (s.full) P.full = s.full;
      if (!s.blind) { P.up = [R[6], R[7], R[8]]; P.uperr = ar ? 0.4 : 1.2; } if (s.eye) P.eye = { cm: Math.round(s.eye.cm * 10) / 10, err: Math.round(s.eye.err * 10) / 10 }; if (ar) Object.assign(P, { R, p: s.p1, group: s.group, marks: s.marks || [], ...(s.near ? { ar: s.near } : {}) }); if (s.dark) P.dark = true; return P;
    });
  }
  /** the pictures that belong together: the group that saw most of the way round → { group, n: how many pictures } */
  get together() { const v = this.turns.map((T, g) => T.part + 0.03 * this.shots.filter(s => s.group === g).length), g = v.indexOf(Math.max(...v)); return { group: g, n: this.of(g).length }; }

  /** An A4 sheet on the floor of the first photo gives a held camera its true height */
  async sheet() {
    const s = this.shots[0], f = this.way !== 'ar' && !s.blind && this.work.F.find(q => q.id === s.id); if (!f || !f.lab) return null; try { const P = this.photos()[0], m = await import('./sheet.js'), r = await Promise.race([m.find(P, { lab: f.lab, dep: f.dep, dw: f.dw, dh: f.dh }), new Promise(q => setTimeout(q, 6000, null))]); return r && r.on === 'floor' && r.eye && r.eye.cm > 60 && r.eye.cm < 230 ? r.eye : null; } catch (e) { if (!e || e.why !== 'stop') console.warn('sheet', e); return null; }
  }
  /** Do the pictures that the nets have seen show the whole movement without a gap? Then nobody has to wait for the rest: every second picture gives the same walls to a part in a hundred (lab/sweep.mjs) */
  covered(g) {
    const W = this.work, by = new Map([...this.shots, ...this.quiet].map(s => [s.id, s])), L = W.F.filter(f => f.lab && by.get(f.id) && by.get(f.id).group === g).map(f => by.get(f.id)), T = this.turns[g]; if (L.length < Math.min(FEWEST, T.n)) return false;
    const on = new Turn(); for (const s of L) on.add(s.yaw, elOfR(s.R), Math.atan(0.5 / s.fx)); return on.part > T.part - 0.03 && T.L.every(q => on.far(q[0], q[1]) < 1.6);
  }
  /** did the finder of things look at the pictures? */
  sees() { const F = this.work.F.filter(f => f.lab); return F.filter(f => f.box).length > 0.4 * F.length; }
  async room() {
    const W = this.work, g = this.together.group, aside = []; if (!W || !W.F.length) return { draft: null, why: 'few' }; this.settle(); this.shut = W.hush = W.done = true; clearTimeout(this.later);
    const by = new Map([...this.shots, ...this.quiet].map(s => [s.id, s])); for (const f of [...W.F]) { const s = by.get(f.id); if (!s || s.group !== g) W.drop(f.id); } W.held = false; if (!W.load.ready && !W.load.on && !W.opening) W.open();
    await new Promise((yes, no) => { W.trouble = why => no(Object.assign(new Error(why), { why })); if (W.load.why && !W.load.on) { W.trouble(W.load.why); return; } W.all().then(yes); const t0 = clock(), cut = () => { if (clock() - t0 > PATIENCE && W.wait.length && W.load.ready && this.covered(g)) for (const q of W.wait.splice(0)) { aside.push(q); W.F = W.F.filter(f => f !== q[0]); } }, look = () => { if (this.over || !W.trouble) return; cut(); if (W.rest) W.rest(); if (W.busy !== true) W.run(); setTimeout(look, 250); }; W.ready = cut; look(); }); W.ready = null; W.trouble = null; if (this.over) return { draft: null, why: 'closed' }; if (!W.F.length) return { draft: null, why: 'few' };
    if (this.way !== 'ar') { this.a4 = await this.sheet(); if (this.over) return { draft: null, why: 'closed' }; this.settle(); } W.mend(f => { const s = by.get(f.id); f.R = s.R1; f.p = s.p1; f.marks = s.marks; }); const S = this.shots.filter(s => s.group === g), err = Math.max(...this.of(g).map(s => s.metre)), metric = this.way === 'ar' ? (this.ground.ok ? err : false) : (this.a4 ? err : false);
    let body = 0; try { const k = JSON.parse(localStorage.getItem('pithami.2') || 'null'), tl = k && k.meta && k.meta.start && k.meta.start.tall; if (tl > 120 && tl < 220) body = tl; } catch { }
    const ask = () => W.room({ tracked: true, err, metric, ...(body ? { body } : {}), show: S.map(s => s.id) }), r = await ask(), V = r.views || []; /* one for every photo; the page draws on the photo itself, so the view speaks of its dots */ r.views = this.shots.map(s => { const v = S.includes(s) && V[S.indexOf(s)] || null; if (v && s.img) { v.w = s.img.width; v.h = s.img.height; } return v; }); if (r.draft && this.way !== 'ar') r.draft.scale = this.a4 ? 'sheet' : 'guess'; if (r.draft) r.round = await W.round(r.turn, id => { const s = by.get(id); return s && this.shots.includes(s) ? s.img : null; });
    /* the walls are there. The furniture follows: the finder looks at every picture, also at those that nobody waited for → Promise<[items] | null>, in the same room */
    W.hush = false; const guessed = r.draft ? r.draft.items : []; if (r.draft) { tail = this; r.draft.items = []; } if (r.draft) r.later = (async () => {
      const v = V.find(Boolean); for (const q of aside) { W.F.push(q[0]); W.wait.push(q); } await Promise.race([W.things(), new Promise(y => setTimeout(y, 60000))]); if (this.over) return null; if (!this.sees()) return guessed; if (aside.length) W.mend(f => { const s = by.get(f.id); f.R = s.R1; f.p = s.p1; f.marks = s.marks; });
      const z = await ask(); return this.over ? null : !z.draft ? guessed : laid(z.draft, (z.views || []).find(Boolean), r.draft, v);
    })().catch(e => { console.warn('things', e); return null; }).finally(() => this.end()); return r;
  }
  end() { this.over = true; clearTimeout(this.later); if (this.eye) this.eye.end(); if (this.work) this.work.end(); }
}

/** The things of a second reading (z) laid into the room of the first (d). Both saw the same photo (a, b: its camera in either), so it is known by how many quarters the second plan lies turned; the walls then fit onto each other */
export function laid(z, a, d, b) {
  const box = P => [0, 1].map(k => { const L = P.map(p => p[k]), lo = Math.min(...L), hi = Math.max(...L); return [(lo + hi) / 2, hi - lo]; }), q = a && b ? ((Math.round((Math.atan2(b.R[5], b.R[2]) - Math.atan2(a.R[5], a.R[2])) / (Math.PI / 2)) % 4) + 4) % 4 : 0, c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q], on = (x, y) => [x * c - y * s, x * s + y * c], A = box(z.poly.map(p => on(p[0], p[1]))), B = box(d.poly), k = [0, 1].map(i => A[i][1] > 1 ? Math.min(1.1, Math.max(0.9, B[i][1] / A[i][1])) : 1);
  return (z.items || []).map(i => { const p = on(i.x, i.y); return { ...i, x: Math.round(B[0][0] + (p[0] - A[0][0]) * k[0]), y: Math.round(B[1][0] + (p[1] - A[1][0]) * k[1]), r: ((i.r || 0) + 90 * q) % 360 }; });
}

/** level places that the phone found, in this picture: [u, v, cm above the floor], thirty at most */
function marksOf(H, s, p, y) {
  const L = [], R = s.R1; for (const [x0, y0, z0] of H) { const a = x0 * 100 - p[0], b = -z0 * 100 - p[1], c = y0 * 100 - p[2], k = R[2] * a + R[5] * b + R[8] * c; if (k < 30) continue; const u = 0.5 + s.fx * (R[0] * a + R[3] * b + R[6] * c) / k, v = 0.5 - s.fy * (R[1] * a + R[4] * b + R[7] * c) / k; if (u > 0.01 && u < 0.99 && v > 0.01 && v < 0.99) L.push([+u.toFixed(4), +v.toFixed(4), Math.round(y0 * 1000 - y * 10) / 10]); }
  const st = Math.max(1, Math.ceil(L.length / 30)); return L.filter((_, i) => i % st === 0);
}

/** what the page says about how the phone is held. half: half of the angle of view up and down. A wall 3 m away has its foot 27° below the eyes and its upper edge 20° above */
export function held(q, half) { if (!q) return ''; const roll = q.roll / RAD, off = roll - 90 * Math.round(roll / 90), el = q.el / RAD, h = half / RAD; return el - h > -23 && el > 0 ? 'high' : el + h < 14 && el < 0 ? 'deep' : Math.abs(off) > 7 ? 'slant' : ''; }
export { elOfR };
