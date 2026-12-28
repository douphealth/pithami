import { allowModels, modelsAllowed } from '../model-access.js';
/* The camera inside the app, a layer over the page. What it knows and measures is in js/cam.js; here is what one sees and taps.
     open({ done(P, extra), cancel({ why, pick }) })   CALL IT STRAIGHT IN THE TAP, and import this file (await ready) before that: the camera opens only right after a tap
        done(P, extra)   P: the first photo, as described in js/cam.js. extra = { photos: [P …], way: 'ar' | 'hold' }, and with several photos that belong together
                         { draft, part, whole, views, round, later } : one finished room out of all of them, later: Promise<[items] | null>, its furniture, (draft as from scan.js, for A.got), or why it did not work ('walls', 'net', 'old')
                         With one picture alone: only the photo, neither draft nor join. With one photo and hardly a turn: join() → Promise<{ draft, views … }> : the same room out of this photo and the few pictures the camera took by itself
     One tap and one short movement: from a corner of the room slowly to the other wall. The other pictures come by themselves. Whoever then holds still is done; so is whoever taps the button. Nobody is told to go left or right
        cancel(o)        closed without a photo. o.why: 'closed' | 'denied' | 'noCamera' | 'failed'; o.pick: somebody wants to choose a file; this comes straight out of a tap, so file.click() works
     The back button of the phone closes the layer and nothing else. */
import { t, addWords } from '../words.js';
import { $, h } from '../dom.js';
import { buzz } from '../plan.js';
import { css } from '../three/base.js';
import { able, yawOfR } from '../scan.js';
import { able as ways } from '../aim.js';
import { Cam, MOST, EASY, held } from '../cam.js';
import { words as aimWords } from '../words-aim.js';
import { words as scanWords } from '../words-scan.js';
import { words } from '../words-cam.js';

addWords(aimWords); addWords(scanWords); addWords(words);
const RAD = Math.PI / 180, clock = () => performance.now(), STILL = 8, REST = 1500, IDLE = 9000, FLOOR = 5000; // STILL: degrees a second, a hand that rests moves less; REST: ms of rest that end it once enough was seen; IDLE: the same when little was seen; FLOOR: ms at the end for a look at the floor
let can = null, live = null, stay = false; // stay: somebody has said "take it here" already; not asked again while the page is open

/* the look of the layer and what this phone can do have to be known before the tap */
const sheet = new Promise(r => { if ($('#cmcss')) { r(); return; } document.head.append(h('link', { rel: 'stylesheet', href: 'cam.css', id: 'cmcss', on: { load: r, error: r } })); });
export const ready = Promise.all([css(), sheet, able().then(async c => { can = c; if (!c.ar) try { can.chrome = (await ways()).chrome; } catch { /* then without the hint */ } })]);

/* ---------- the way back: one entry of the history belongs to the layer ---------- */
const enter = () => { try { history.pushState({ ...history.state, cam: 1 }, ''); return true; } catch { return false; } };
/** takes our entry away again; only then may the page behind add entries of its own */
const leave = () => new Promise(r => { if (!(history.state && history.state.cam)) { r(); return; } const end = () => { removeEventListener('popstate', stop, true); clearTimeout(late); r(); }, stop = e => { e.stopImmediatePropagation(); end(); }, late = setTimeout(end, 500); addEventListener('popstate', stop, true); history.back(); });

/** the address that opens Chrome from another browser on Android; comes back here if there is no Chrome */
const inChrome = () => `intent://${location.host}/#snap#Intent;scheme=${location.protocol.slice(0, -1)};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(location.origin + '/#snap')};end`;

export function open(o) {
  if (live) return live;
  const b = (word, click, cls = '') => h('button', { type: 'button', cls: 'x-btn ' + cls, on: { click } }, t(word));
  const say = h('p', { cls: 'cam-say', role: 'status', 'aria-live': 'polite' }, t('sc_open')), tip = h('p', { cls: 'cam-tip' }), out = b('cm_out', () => close({ why: 'closed' }), 'cam-out'), line = h('i', { cls: 'cam-line', 'aria-hidden': 'true' }), shut = h('button', { type: 'button', cls: 'cam-shut', 'aria-label': t('cm_shoot'), on: { click: shoot } });
  const map = h('canvas', { cls: 'cam-map', role: 'img', 'aria-label': t('cm_map') }), count = h('p', { cls: 'cam-n' }), seen = h('div', { cls: 'cam-seen' }, map, count), ready = h('button', { type: 'button', cls: 'x-btn cam-done main', on: { click: enough } }, h('i', { 'aria-hidden': 'true' }), h('span', null, t('cm_stop'))), plain = b('cm_plain', () => { const c = cam; cam = null; c.end(); begin('hold'); }, 'cam-plain'), card = h('div', { cls: 'cam-card' });
  const root = h('div', { cls: 'x-root cam', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('cm_title'), 'data-step': 'open' }, line, h('i', { cls: 'cam-mark near-l', 'aria-hidden': 'true' }), h('i', { cls: 'cam-mark near-r', 'aria-hidden': 'true' }), h('div', { cls: 'cam-flash', 'aria-hidden': 'true' }), h('div', { cls: 'cam-top' }, say, tip), out, plain, h('div', { cls: 'cam-bar' }, seen, shut, ready), card);
  tip.hidden = seen.hidden = ready.hidden = plain.hidden = card.hidden = true;
  let cam = null, over = false, word = { k: 'sc_open', at: 0, min: 0 }, lostAt = 0, askew = '', askewAt = 0, warned = {}, green = false, greenAt = 0, drawn = 0, paint = null, at = 0, news = 0, fast = 0, tilted = 0, full = 0, rest = 0, floorAt = 0, begun = 0;

  /* ----- one sentence at a time. It stays long enough to be read ----- */
  const tell = (k, must) => { const now = clock(); if (word.k === k || !must && now - word.at < word.min) return; word = { k, at: now, min: /^cm_(after|all|again|turn|more)$/.test(k) ? 1500 : 700 }; say.textContent = t(k); };
  const step = s => { root.dataset.step = s; card.hidden = s !== 'card' && s !== 'work'; };
  /** a sentence and buttons instead of the camera */
  const show = (s, head, sub, ...buttons) => { card.replaceChildren(h('h2', null, head), sub ? h('p', { role: 'status' }, sub) : null, ...buttons.filter(Boolean)); for (const e of [...card.childNodes]) if (e.nodeType === 3) e.remove(); step(s); const m = card.querySelector('.main') || card.querySelector('button'); if (m) m.focus({ preventScroll: true }); };

  const grey = () => { green = false; shut.classList.remove('go'); };

  /* ----- opening. Straight in the tap: nothing is awaited before cam.start() ----- */
  function begin(way) {
    root.dataset.way = way; step('open'); word = { k: '', at: 0, min: 0 }; tell('sc_open', true); lostAt = 0; grey(); plain.hidden = true; paint = null;
    const c = cam || (cam = new Cam(root, way, changed)), asked = c.start(); c.tick = q => { if (cam === c) tick(q); }; c.gone = why => { if (cam === c) gone(why); }; c.jumped = () => { grey(); full = rest = 0; if (cam !== c) return; if (c.turns.some(T => T.enough)) { finish(); return; } /* what was seen before is a room already */ tell('cm_again', true); state(); };
    asked.then(() => { if (over || cam !== c) { if (cam !== c) c.end(); return; } step('on'); news = clock(); tip.textContent = t('cm_a4'); tip.hidden = way === 'ar' || !!c.shots.length; fetchNets(c); shut.focus({ preventScroll: true }); word = { k: '', at: 0, min: 0 }; tell('cm_first', true); state(); })
      .catch(e => { if (over || cam !== c) return; const why = /^(denied|noCamera|failed)$/.test(e && e.message) ? e.message : (console.warn(e), 'failed'); if (way === 'ar' && !c.shots.length && can && can.hold) { c.end(); cam = null; begin('hold'); return; } /* no pictures out of the real room: camera and sensor do it too */ if (c.shots.length) { cut(); return; } no(why); });
  }
  /* the nets begin with the first picture. They come down while somebody looks round; on a connection that is counted only at the end, unless this phone has them already */
  function fetchNets(c) { const dear = !modelsAllowed(); import('../brain.js').then(async m => { const b = m.brain || m.default; if (dear && !(b && b.size && await b.size() === 0)) return; if (!over && cam === c && c.work) c.work.open(); }).catch(() => { }); }
  function no(why) { if (cam) cam.end(); cam = null; show('card', t('cm_h_no'), t(why === 'denied' ? 'cm_s_deny' : 'cm_s_no'), b('cm_pick', () => close({ why, pick: true }), 'main'), b('cm_retry', () => begin(can && can.ar ? 'ar' : 'hold')), b('cm_out', () => close({ why: 'closed' }))); }
  /* a call came in, or the phone closed the live picture: nothing is lost */
  function gone(why) { if (over) return; if (cam && cam.shots.length || why === 'closed') cut(); else no(why); }
  function cut() { const n = cam ? cam.shots.length : 0; show('card', t('cm_h_cut'), n ? t(n === 1 ? 'cm_s_cut1' : 'cm_s_cut', { n }) : t('cm_s_cut0'), n ? b('cm_stop', finish, 'main') : null, n < MOST ? b('cm_goon', () => begin(cam.way), n ? '' : 'main') : null, b('cm_out', () => close({ why: 'closed' }))); }

  /* ----- with every picture of the camera ----- */
  function tick(q) {
    if (over || root.dataset.step !== 'on') return; const now = clock(), c = cam, ar = c.way === 'ar', n = c.shots.length, g = c.ground;
    if (q) { const off = q.roll - Math.PI / 2 * Math.round(q.roll / (Math.PI / 2)); line.style.transform = `translateX(-50%) rotate(${off.toFixed(4)}rad)`; line.classList.toggle('on', Math.abs(off) < 1.5 * RAD); at = yawOfR(q.R); } line.hidden = !q || n > 0;
    if (n && now - drawn > 50) { drawn = now; sketch(); }
    if (ar && !q) { rest = 0; if (!lostAt) lostAt = now; if (now - lostAt > 900) { tell('sc_lost'); shut.disabled = true; } if (now - lostAt > 7000) { if (n) enough(); else plain.hidden = false; } return; } if (lostAt) { lostAt = 0; plain.hidden = true; } shut.disabled = c.busy || n >= MOST;
    if (ar && !green && g.ok) { green = true; greenAt = now; shut.classList.add('go'); }
    /* before the tap: one sentence, and how to hold it only when it is held so that the room is lost */
    if (!n) { if (ar && g.table && now - news > 2500) { tell('cm_table'); return; } if (ar && !g.ok && now - news > 14000) plain.hidden = false; const v = c.eye.view, k = q ? held(q, Math.atan(0.5 / (Math.abs(Math.sin(q.roll)) > 0.7 ? v.fx : v.fy))) : ''; if (k !== askew) { askew = k; askewAt = now; } if (k && now - askewAt > 700 && now - askewAt < 4200 && now - news > 2200 && (warned[k] || 0) < 3) { if (word.k !== 'cm_' + k) { warned[k] = (warned[k] || 0) + 1; tell('cm_' + k); } return; } tell('cm_first'); return; }
    if (c.blind || !q) return; if (floorAt) { if (g.ok || now - floorAt > FLOOR) finish(); return; }
    /* the movement. Whoever rests is done */
    const T = c.turn; if (T.done) { whole(c, now); return; } if (q.speed > STILL || c.busy) rest = 0; else if (!rest) rest = now; const k = rest ? now - rest : 0, end = T.enough ? REST : IDLE; root.style.setProperty('--still', T.enough ? Math.min(1, Math.max(0, (k - 400) / (REST - 400))).toFixed(3) : '0'); if (k > end && now - begun > 2500 && !c.asking) { buzz(30); enough(); return; }
    const w = T.enough && k > 400 ? 'cm_end' : lead(c, q, now); tell(w, w === 'sc_fast');
  }
  /* one thing at a time, and only what keeps the next picture from coming. Never where to go */
  function lead(c, q, now) {
    if (q.speed > EASY) { if (!fast) fast = now; } else fast = 0; if (fast && now - fast > 350) return 'sc_fast'; if (c.dark) return 'sc_dark';
    const off = c.turn.off(q, c.eye.view); if (!off) tilted = 0; else if (!tilted) tilted = now; if (tilted && now - tilted > 600) return off; return c.turn.enough ? 'cm_more' : 'cm_turn';
  }
  /* the whole way round was seen: a moment to see that, then on by itself */
  function whole(c, now) { if (!full) { full = now; buzz(30); tell('cm_all', true); state(); } else if (now - full > 900 && !c.busy) enough(); }
  /* done, by rest, by the button or because all was seen. When the phone does not know the floor yet it asks for one look at it, once and for five seconds at most: that is where the true size comes from */
  function enough() { const c = cam; if (!c || !c.shots.length || over) return; if (c.way === 'ar' && !c.ground.ok && !floorAt && c.turn.n > 1) { floorAt = clock(); tell('cm_after', true); return; } finish(); }

  /* ----- the first photo, by the tap. From then on the button ends it ----- */
  async function shoot() {
    const c = cam; if (!c || c.busy || shut.disabled) return; shut.disabled = true; const yes = await c.shoot(); if (over || cam !== c) return; shut.disabled = false; if (!yes) return; buzz(20); root.classList.remove('took'); void root.offsetWidth; root.classList.add('took'); tip.hidden = true; begun = clock(); rest = 0;
    if (c.blind) { finish(); return; } const s = c.shots[c.shots.length - 1]; tell(s.dark ? 'sc_dark' : 'cm_turn', true); state(); ready.focus({ preventScroll: true });
  }
  function state() {
    const n = cam ? cam.shots.length : 0, on = !!n && !cam.blind; seen.hidden = ready.hidden = !on; shut.hidden = on; plain.hidden = plain.hidden || on; if (!on) return; const T = cam.turn, e = T.enough || cam.turns.some(q => q.enough), p = t(T.n === 1 ? 'cm_n1' : 'cm_n', { n: T.n }), k = t(e ? 'cm_show' : 'cm_stop'), w = ready.querySelector('span'); if (count.textContent !== p) count.textContent = p; if (w.textContent !== k) w.textContent = k; ready.classList.toggle('yes', e); sketch();
  }
  /* The small plan, seen from above, with the direction of the phone always up: the bearings that are in a picture already (the ring), and inside it the room as it comes out: every dot is a piece of the foot of a wall. */
  function sketch() {
    const W = map.clientWidth; if (!W || !cam) return; const k = Math.min(3, devicePixelRatio || 1), px = Math.round(W * k); if (map.width !== px) map.width = map.height = px; const c = map.getContext('2d'), m = W / 2, st = paint || (paint = getComputedStyle(root)), ink = st.getPropertyValue('--x-ink').trim() || '#16130A', paper = st.getPropertyValue('--x-sheet').trim() || '#fff', T = cam.turn, R = m - 2, r = R - 7, half = Math.atan(0.5 / cam.eye.view.fx), up = -Math.PI / 2;
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, W); c.beginPath(); c.arc(m, m, m - 1, 0, 7); c.fillStyle = paper; c.fill(); const step = 2 * Math.PI / T.on.length, tone = T.enough ? '#1FA765' : '#F2B705'; c.lineWidth = 6; c.strokeStyle = tone; T.on.forEach((v, i) => { if (!v) return; const a = i * step - at + up; c.beginPath(); c.arc(m, m, R - 4, a - step / 2 - 0.01, a + step / 2 + 0.01); c.stroke(); });
    c.beginPath(); c.moveTo(m, m); c.arc(m, m, r, up - half, up + half); c.closePath(); c.fillStyle = 'rgba(255,206,31,.38)'; c.fill();
    const L = cam.work && cam.work.plan && cam.work.plan.pts || []; if (L.length) { const D = []; for (let i = 0; i < L.length; i += 2) D.push(Math.hypot(L[i], L[i + 1])); D.sort((a, b) => a - b); const s = (r - 3) / Math.max(220, D[D.length * 0.9 | 0]), C = Math.cos(at), N = Math.sin(at); c.fillStyle = ink; for (let i = 0; i < L.length; i += 2) { const x = (L[i] * C - L[i + 1] * N) * s, y = (L[i] * N + L[i + 1] * C) * s; if (Math.hypot(x, y) < r - 1) c.fillRect(m + x - 1, m - y - 1, 2, 2); } }
    c.beginPath(); c.arc(m, m, 4, 0, 7); c.fillStyle = ink; c.fill();
  }

  /* ----- on to the room ----- */
  function changed() { if (root.dataset.step === 'work') working(); else if (root.dataset.step === 'on') state(); }
  async function finish() {
    const c = cam; if (!c || !c.shots.length || over) return; const photos = c.photos(), extra = { photos, way: c.way }, alone = c.blind || c.together.n < 2; step('work'); if (c.eye) { c.on = false; c.tick = null; c.gone = null; c.eye.end(); }
    if (alone) { /* a single picture is better read as a photo */ close(null, photos[0], extra); return; }
    card.replaceChildren(h('h2', null, t('sc_w')), h('p', { role: 'status' }), h('div', { cls: 'cam-part', role: 'progressbar', 'aria-label': t('sc_w'), 'aria-valuemin': '0', 'aria-valuemax': '100' }, h('i')), b('cm_only', () => { if (!over) close(null, photos[0], { ...extra, why: 'stopped' }); })); working(); card.querySelector('button').focus({ preventScroll: true });
    /* the first photo is the one that is shown. Only when the phone lost its place after it, and the room was made without it, the first one that belongs to the room */ let k = 0;
    if (!modelsAllowed()) {
      const mb = await import('../brain.js').then(m=>m.brain.size()).catch(()=>Infinity);
      if (over) return;
      if (mb > 0) {
        if (!confirm(t('allowNets'))) { close(null,photos[0],{...extra,why:'stopped'}); return; }
        allowModels();
      }
    }
    try { const r = await c.room(); if (over) return; if (r.draft) { k = Math.max(0, r.views.findIndex(Boolean)); r.draft.photo = photos[k].canvas; r.draft.view = r.views[k] || null; Object.assign(extra, { draft: r.draft, part: r.part, whole: r.whole, views: r.views, round: r.round, later: r.later }); } else extra.why = 'walls'; } catch (e) { if (over) return; console.warn(e); extra.why = e && e.why || 'walls'; }
    close(null, photos[k], extra, !!extra.later);
  }
  function working() {
    const w = cam && cam.work, p = card.querySelector('p'), bar = card.querySelector('.cam-part'); if (!w || !p || !bar) return; const L = w.load; if (L.why && !L.on && w.trouble) { w.trouble(L.why); return; } const all = w.F.length, n = Math.max(0, all - w.todo), mb = L.mb || 0;
    const s = !L.ready && mb >= 0.5 && L.part < 0.99 ? t('sc_load', { a: Math.round(mb * L.part), b: Math.round(mb) }) : n >= all ? t('sc_wr') : w.pace && L.ready ? t('cm_wait', { n, all, s: Math.max(5, Math.ceil((all - n) * w.pace / 5000) * 5) }) : t('sc_ws', { n, all }), v = (L.ready ? 0.3 : 0.3 * L.part) + 0.7 * n / Math.max(1, all); if (p.textContent !== s) p.textContent = s; bar.style.setProperty('--p', v.toFixed(3)); bar.setAttribute('aria-valuenow', String(Math.round(v * 100)));
  }

  /* ----- closing: first everything off, then our entry of the history, then the page goes on ----- */
  async function close(no, P, extra, keep) {
    if (over) return; over = true; live = null; if (cam && !keep) cam.end(); removeEventListener('popstate', back, true); document.removeEventListener('visibilitychange', wake); removeEventListener('resize', turned); root.remove(); if (app) app.inert = false; await leave();
    if (P) o.done(P, extra || {}); else if (o.cancel) o.cancel(no || { why: 'closed' });
  }
  const back = e => { e.stopImmediatePropagation(); close({ why: 'closed' }); };
  const wake = () => { if (over || !cam || cam.way === 'ar' || root.dataset.step !== 'on' || document.visibilityState !== 'visible') return; cam.eye.again(); };
  const turned = () => { paint = null; };
  root.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); close({ why: 'closed' }); } else if (e.key === 'Tab') { const L = [...root.querySelectorAll('button, a[href]')].filter(q => q.getClientRects().length && !q.disabled), i = L.indexOf(document.activeElement); if (L.length && (e.shiftKey ? i <= 0 : i === L.length - 1)) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus(); } } });

  const app = $('#app'); document.body.append(root); if (app) app.inert = true; live = { root, close, get cam() { return cam; }, get word() { return word.k; } };
  const first = () => {
    if (over) return; if (can.chrome && !stay) { show('card', t('am_h8'), t('am_s8'), h('a', { cls: 'x-btn main', href: inChrome() }, t('am_chrome')), b('cm_stay', () => { stay = true; begin('hold'); }), b('cm_out', () => close({ why: 'closed' }))); return; }
    if (!can.ar && !can.cam) { no('noCamera'); return; } begin(can.ar ? 'ar' : 'hold');
  };
  if (can) first(); else { const wait = able().then(c => { can = can || c; first(); }); void wait; }
  enter(); addEventListener('popstate', back, true); document.addEventListener('visibilitychange', wake); addEventListener('resize', turned);
  return live;
}
export const looking = () => live; // for the tests
