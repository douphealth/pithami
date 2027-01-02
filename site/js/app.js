/* Puts the parts together: one drawing that stays, one screen of controls under it, the way back, undo, saving. */
import { S, load, save, saveSoon, flush, mark, unmark, undo, redo, meta, touched, nameOf, onSync, resolveConflict, keepLost } from './store.js';
import { t, lang, setLang, metres } from './words.js';
import { $, h, icon, btn, say, hush, sheet, shut, sheetOpen, fitWord } from './dom.js';
import { bounds, simple, area } from './geom.js';
import { reshape } from './fit.js';
import home from './screens/home.js';
import { units } from './start-kit.js';
import { SITE } from './site.js';
import { NEXT, LATE } from './next.js';

const boot = window.pithami, SC = { look: { draw: a => { a.head({ word: t('look') }); import('./screens/look.js').then(m => { SC.look = m.default; if (S.screen === 'look') { a.sc = SC.look; a.draw(); } }).catch(e => { a.go('answer', 'same'); a.lost(e); }); } }, home, quick: home }, LATER = { size: 'size', door: 'openings', window: 'openings', pick: 'pick', answer: 'answer', better: 'better', ready: 'ready', kinds: 'ready', way: 'way', shop: 'shop', trace: 'trace', materials: 'materials', snap: 'snap', aim: 'aim', scan: 'scan', got: 'got', ideas: 'ideas', plans: 'plans', capture: 'capture', compare: 'compare' }, BARE = new Set(['home', 'quick', 'snap', 'aim', 'scan', 'got', 'capture']), ORDER = ['home', 'size', 'door', 'window', 'pick', 'answer', 'better'], wide = matchMedia('(min-width: 560px) and (orientation: landscape), (min-width: 900px)'), darkQ = matchMedia('(prefers-color-scheme: dark)'), calmQ = matchMedia('(prefers-reduced-motion: reduce)');
let bootSize = ['4.20', '3.40'], sizeAdopted = false, warmed = false, planReady = null, slow = 0;
/* a line at the top as soon as a tap takes longer than a moment */
const waiting = on => { clearTimeout(slow); if (on) slow = setTimeout(() => document.documentElement.classList.add('loading'), 160); else document.documentElement.classList.remove('loading'); };
const stubPlan = { set() { }, ask() { }, fit() { }, walk() { }, whole() { }, z: { k: 1 }, t: {}, w: null };
const ensurePlan = () => planReady || (planReady = import('./plan.js').then(m => { A.plan = new m.Plan($('#plan'), on); return A.plan; }).catch(e => { planReady = null; throw e; })); // a failed load is tried again at the next tap
const on = {}; for (const k of ['grab', 'live', 'drop', 'pick', 'open', 'place', 'gap', 'wall', 'pull', 'slide', 'spot', 'locked', 'zoom']) on[k] = (...a) => { const f = SC[S.screen].on && SC[S.screen].on[k] || common[k]; if (f) return f(A, ...a); }; on.trouble = e => { console.warn(e); boot.trouble(e && e.message || e); };

export const A = {
  S, sc: null, base: null, openId: null, birth: null,
  get dark() { return darkQ.matches; }, get calm() { return calmQ.matches; }, get wide() { return wide.matches; },
  /* to another screen. how: 'push' (a step for the back button), 'same' (no step), 'pop' (came from the back button) */
  go(name, how = 'push', loaded = false) {
    if (name === 'quick' && !S.rooms.some(touched)) name = 'home';
    const turn = loaded ? A.turn : (A.turn = (A.turn || 0) + 1);
    const needPlan = name !== 'home' && name !== 'quick' && A.plan === stubPlan;
    if (needPlan || (!SC[name] && LATER[name])) {
      if (!loaded) hush(); waiting(true);
      Promise.all([needPlan ? ensurePlan() : null, !SC[name] && LATER[name] ? import(`./screens/${LATER[name]}.js`).then(m => Promise.resolve(m.ready).then(() => { const mod = name === 'window' ? m.windows : m[name] || m.default; SC[name] = mod; if (name === 'size' && !sizeAdopted && mod.adopt) { sizeAdopted = true; mod.adopt(A, bootSize[0], bootSize[1]); } })) : null])
        .then(() => { if (turn === A.turn) { waiting(false); A.go(name, how, true); } })
        .catch(e => { if (turn !== A.turn) return; waiting(false); if (how === 'pop' || S.screen === 'home') A.go('home', 'same'); A.lost(e); }); // in this order: a new screen takes the message away
      return;
    } // screens and 2D plan canvas are fetched when somebody leaves Quick Fit
    waiting(false); if (name !== 'home' && name !== 'quick') A.warm();
    if (!SC[name]) name = 'size'; const was = SC[S.screen]; if (A.sc && was && was.leave && S.screen !== name) was.leave(A); if (!loaded) hush(); if (sheetOpen()) shut(true); S.screen = name; A.openId = null; A.sc = SC[name];
    const n = (history.state && history.state.n) || 0; try { if (how === 'push') history.pushState({ s: name, n: n + 1 }, ''); else history.replaceState({ ...history.state, s: name, n }, ''); } catch { } if (SITE.count && STEP[name]) import('./track.js').then(m => m.track(STEP[name])).catch(() => { }); save(); A.draw(); const p = $('#panel'); p.scrollTop = 0; A.tell();
  },
  /* the reckoning starts while the person still types */
  warm() { if (warmed) return; warmed = true; import('./engine.js').then(m => m.warm()).catch(() => { warmed = false; }); },
  back() { if (history.state && history.state.n > 0) { history.back(); return; } A.go(S.screen === 'home' ? 'home' : SC[S.screen].up || ORDER[Math.max(0, ORDER.indexOf(S.screen) - 1)], 'same'); },
  /* draw the current screen from the facts */
  draw() {
    const sc = A.sc, scr = $('#scr'), isSize = S.screen === 'size'; $('#app').dataset.screen = S.screen; $('#size').hidden = !isSize; scr.hidden = isSize; if (!isSize) scr.replaceChildren(); $('#over').replaceChildren(); if (A.see3d && S.screen !== 'answer' && !sc.in3d) A.end3d(); sc.draw(A, scr); A.top();
    A.plan.set({ room: S.room, mode: sc.mode || 'room', sel: S.sel, dark: A.dark, calm: A.calm, dim: isSize || !S.room.guess?.draft, lost: !isSize && !!S.room.guess?.draft, ...(sc.facts ? sc.facts(A) : { glow: null, places: [], hot: new Set(), pass: null, quiet: true }), birth: A.birth, guest: isSize && !S.room.items.length && !!S.room.guess.door }); A.birth = null; A.label(); if (A.plan.z.k > 1.02) common.zoom(A, true); if (A.mark3d) A.mark3d();
  },
  /* the room changed: keep it, show it. glide = false while a finger is on it */
  changed(quick) { if (quick) saveSoon(); else save(); A.plan.set({ room: S.room, sel: S.sel }); A.undoButtons(); if (A.see3d) A.see3d(S.room); if (!quick) A.label(); if (!quick) A.tell(); },
  /* this phone does not keep the room: said once, as soon as there is something to lose */
  tell() { if (A.told || S.screen !== 'answer' || !S.room.items.length || S.kept && !S.full) return; A.told = true; A.unsaved(); },
  /* not saved: it stays in this tab, the address stays as it is, and a file of it is one tap away */
  unsaved() { say(t(S.kept ? 'full' : 'notKept'), [t('saveCopy'), () => import('./screens/doubt.js').then(m => m.file(A)).catch(A.lost)], 20000); },
  use(r) { const i = S.rooms.findIndex(q => q.id === r.id); if (i >= 0) S.rooms[i] = r; else S.rooms.push(r); S.room = r; },
  /* the words above the drawing. state colours the whole screen */
  head({ word, sub = '', big = false, state = 'none', detail = '' }) {
    const w = $('#word'), s = $('#sub'); document.documentElement.dataset.state = state; $('#app').classList.toggle('big', big); if (w.textContent !== word || w.firstElementChild) w.textContent = word; s.replaceChildren(...[].concat(sub).filter(Boolean)); const note = [w.textContent, s.textContent, detail].filter(Boolean).join('. ').replace(/([?!;])\./g, '$1');
    if ($('#live').textContent !== note) $('#live').textContent = note;
    A.big = big; A.fitHead(); const m = document.querySelectorAll('meta[name=theme-color]'), c = getComputedStyle(document.documentElement).getPropertyValue('--g').trim(); m.forEach(q => { if (q.content !== c) q.content = c; });
  },
  fitHead() { const w = $('#word'); w.style.lineHeight = ''; if (A.big) { const H = innerHeight; fitWord(w, A.wide ? Math.min(84, H * 0.16) : Math.min(88, Math.max(40, H * (H < 700 ? 0.096 : 0.108)))); const s = $('#sub'); s.classList.remove('two'); s.style.fontSize = ''; const W = s.clientWidth; for (let f = 16; f > 13 && s.scrollWidth > W + 1; f -= 0.5) s.style.fontSize = f / 16 + 'rem'; s.classList.toggle('two', s.scrollWidth > W + 1); } else { const H = innerHeight; $('#sub').style.fontSize = ''; if (H > 740 && !A.wide) { w.style.fontSize = Math.round(Math.min(46, innerWidth * 0.113, H * 0.054)) + 'px'; } else w.style.fontSize = ''; } },
  /* where in the three stages this screen stands: space, furniture, decision */
  stage() { const g = $('#top .grow'), n = ({ size: 1, door: 1, window: 1, capture: 1, got: 1, trace: 1, pick: 2, answer: S.room.items.length ? 3 : 2, way: 3, compare: 3 })[S.screen] || 0; if (g.dataset.n === n + lang()) return; g.dataset.n = n + lang(); g.replaceChildren(...(n ? [h('span', { cls: 'way3', role: 'img', 'aria-label': t('w3_n', { n, w: t('w3_' + n) }) }, [1, 2, 3].map(i => h('i', { cls: i < n ? 'done' : i === n ? 'now' : '' })), h('b', null, t('w3_' + n)))] : [])); },
  top() { A.stage(); const first = S.screen === 'home' && !A.sc.past; $('#brand').hidden = !first; $('#b-back').hidden = first; $('#b-more').hidden = BARE.has(S.screen) && !first || (first || S.screen === 'size') && !touched(S.room); $('#b-lang').hidden = !(first || S.screen === 'size' || S.screen === 'quick'); $('#b-undo').hidden = $('#b-redo').hidden = first || S.screen === 'quick'; A.undoButtons(); const b = $('#b-3d'); if (b) b.hidden = S.screen !== 'answer' && !(A.sc && A.sc.in3d); },
  undoButtons() { const u = $('#b-undo'), r = $('#b-redo'), q = A.sc && A.sc.past ? A.sc.past() : S; u.disabled = !q.back.length; r.disabled = !q.fwd.length; }, // a screen may keep its own steps: past() and step(redo)
  label() { if (S.room.guess?.draft) { $('#plan').setAttribute('aria-label', t('r_planUnknown')); return; } const b = bounds(S.room.poly); $('#plan').setAttribute('aria-label', (S.room.guess?.illustrative ? t('illustrativeStatus') + '. ' : '') + t('r_plan', { w: metres(b[2] - b[0]), d: metres(b[3] - b[1]), n: S.room.items.length === 1 ? t('one_thing') : t('n_things', { n: S.room.items.length }) }) + (S.screen === 'answer' ? ' ' + t('r_keys') : '')); },
  step(f) { if (A.sc.step) { A.sc.step(f === redo); return; } hush(); if (!f()) { A.undoButtons(); return; } const s = SC[S.screen]; if (s.again) s.again(A); A.draw(); },
  language(l) { setLang(l);
    const q = new URLSearchParams(location.search); q.delete('lang');
    try { history.replaceState(history.state,'','/'+l+'/'+(q.size?'?'+q:'')+location.hash); } catch { } units(); if (SC.size && SC.size.measure) SC.size.measure(); document.documentElement.lang = lang(); document.title = t('title'); chrome(); save(); A.draw(); if (waitingWorker && $('#toast.on')) showUpdate(waitingWorker); },
  menu() { import('./screens/menu.js').then(m => m.menu(A)).catch(A.lost); },
  install() { import('./install.js').then(m => m.install()).catch(A.lost); },
  share(what) { import('./screens/menu.js').then(m => m.share(A, what)).catch(A.lost); },
  /* a room from a photo or from the phone in the hand: the common next step (screens/got.js) */
  got(draft) { import('./screens/got.js').then(m => { m.give(draft); A.go('got'); }).catch(A.lost); },
  photoSoon() { quietly(LATE); }, // the photo screen is one step away
  /* a picture that was chosen, dropped on the window or pasted */
  photoIn(file) { if (!file || !/^image\//.test(file.type || 'image/')) return; A.file = file; A.go('snap', S.screen === 'snap' ? 'same' : 'push'); },
  /* a part that is missing may belong to a version that is no longer on the server: then the newer one, if it is there, is what helps */
  lost(e) { console.warn(e); say(t('noOpen'), [t('tryAgain'), async () => { let w = null; try { w = (await navigator.serviceWorker.getRegistration()).waiting; } catch { } if (!w) { location.reload(); return; } waitingWorker = null; flush(); w.postMessage('go'); setTimeout(() => location.reload(), 4000); }], 9000); }
};
/* the few steps that may be counted, after a yes (track.js) */
const STEP = { scan: 'scan_start', snap: 'scan_start', aim: 'scan_start', got: 'scan_done', answer: 'fit_check', compare: 'compare_view' };
const common = {
  grab() { mark(); A.base = JSON.parse(JSON.stringify(S.room)); A.undoButtons(); },
  pull(_, poly) { const b = bounds(poly), r = reshape(A.base, poly); if (b[2] - b[0] < 100 || b[3] - b[1] < 100 || b[2] - b[0] > 1500 || b[3] - b[1] > 1500 || !simple(poly) || area(poly) < 10000 || poly.some((p, i) => { const q = poly[(i + 1) % poly.length], a = A.base.poly[i], c = A.base.poly[(i + 1) % poly.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.min(15, 0.9 * Math.hypot(c[0] - a[0], c[1] - a[1])) || (q[0] - p[0]) * (c[0] - a[0]) + (q[1] - p[1]) * (c[1] - a[1]) <= 0; })) return; r.guess.size = false; A.use(r); A.changed(true); if (A.sc.live) A.sc.live(A); },
  slide(_, r) { A.use(r); r.guess = { ...r.guess }; A.changed(true); },
  drop() { unmark(); A.changed(); },
  zoom(_, z) { const o = $('#over'); let b = $('#b-whole'); if (z && !b) { b = btn(t('r_whole'), () => A.plan.whole(), 'ic', 'whole'); b.id = 'b-whole'; o.prepend(b); } else if (!z && b) b.remove(); }
};

/* the fixed buttons on top, and the words that stand in the page itself */
function chrome() {
  for (const [id, ic, w] of [['b-back', 'back', 'back'], ['b-undo', 'undo', 'undo'], ['b-redo', 'redo', 'redo'], ['b-more', 'more', 'more']]) { const b = $('#' + id); b.replaceChildren(icon(ic)); b.setAttribute('aria-label', t(w)); b.title = t(w); }
  const el = lang() === 'el', canonical = 'https://pithami.pages.dev/' + lang() + '/';
  const desc = el ? 'Δες αν χωράει το έπιπλο στις διαστάσεις του δωματίου σου. Δοκίμασε την κάτοψη σε κλίμακα και δες την σε 3D.' : 'Check furniture against your room dimensions. Try a scaled layout in 2D and preview it in 3D.';
  $('link[rel=canonical]').href = canonical;
  for (const [prop,val] of [['url',canonical],['title',document.title],['description',desc],['locale',el?'el_GR':'en_US'],['locale:alternate',el?'en_US':'el_GR']]) $('meta[property="og:'+prop+'"]').content = val;
  $('meta[name=description]').content=desc;
  $('#brand span').textContent = t('brand');
  for (const [id,label] of [['len','length'],['wid','width']]) $('label[for='+id+']').textContent = t(label);
  $('#b-next').textContent = t('next'); $('#b-notape').textContent = t('noTape'); $('#b-notrect').textContent = t('notRect');
  $('#b-lang').replaceChildren(h('span', { lang: lang() === 'el' ? 'en' : 'el' }, t('otherLang')));
}
function measure() { const v = window.visualViewport, H = Math.round(v && v.scale < 1.02 ? v.height : innerHeight), a = $('#app'); a.style.setProperty('--h', H + 'px'); document.documentElement.classList.toggle('low', H < 470 && innerWidth < 560); $('#sheet').style.setProperty('--hs', Math.round(H * 0.9) + 'px'); a.style.top = v && v.scale < 1.02 ? Math.round(v.offsetTop) + 'px' : '0px'; if (window.scrollY && v && v.scale < 1.02 && !v.offsetTop) window.scrollTo(0, 0); if (A.plan) { A.plan.fit(); A.fitHead(); } }

function start() {
  const ROAD = /^#(aim|scan|snap|photo|way|materials|size|trace|kinds|quick|capture|compare|install)$/, called = ROAD.exec(location.hash), got = load(), early = boot.early.slice(), len = $('#len').value, wid = $('#wid').value; bootSize = [len, wid]; document.documentElement.lang = lang(); document.title = t('title'); chrome(); $('#app').classList.remove('fit-start', 'land'); measure(); $('#start')?.remove(); $('#b-tools')?.remove(); A.plan = stubPlan;
  $('#b-back').onclick = () => A.back(); $('#b-undo').onclick = () => A.step(undo); $('#b-redo').onclick = () => A.step(redo); $('#b-more').onclick = () => A.menu(); $('#b-lang').onclick = () => A.language(lang() === 'el' ? 'en' : 'el');
  units(); /* a room that was just measured and not kept yet comes back, also when it is the first thing this person ever did here */ const asleep = S.screen === 'got' && S.meta.start && S.meta.start.got, to = called ? 'home' : asleep ? 'got' : history.state && /^(trace|snap)$/.test(history.state.s) && !got.got && !got.bad ? history.state.s : S.first || !(got.got || got.bad || got.again) || !got.got && /^(snap|scan|got)$/.test(S.screen) ? 'home' : S.screen; A.go(LATER[to] ? 'home' : to, 'same'); if (LATER[to]) A.go(to, 'same'); const follow = q => { if (!q) return; if (location.hash) try { history.replaceState(history.state, '', location.pathname + location.search); } catch { } if (q[1] === 'install') { A.install(); return; } A.go(q[1] === 'photo' ? 'snap' : q[1]); }; follow(called); /* a product page that was shared to the installed app: out of the address at once, and into the form */ { const q = new URLSearchParams(location.search), s = ['title', 'text', 'url'].map(k => q.get('shared-' + k)).filter(Boolean).join('\n'); if (s) { for (const k of ['title', 'text', 'url']) q.delete('shared-' + k); try { history.replaceState(history.state, '', location.pathname + (q.size ? '?' + q : '') + location.hash); } catch { } import('./screens/compare.js').then(m => { m.take(s); A.go('compare'); }).catch(A.lost); } } addEventListener('hashchange', () => { if (/[#&]r=/.test(location.hash)) { location.reload(); return; } follow(ROAD.exec(location.hash)); }); // a room that was sent, opened in a tab where the app already runs
  addEventListener('popstate', e => { const s = e.state && e.state.s; if (sheetOpen()) { shut(); try { history.pushState({ s: S.screen, n: (e.state && e.state.n || 0) + 1 }, ''); } catch { } return; } if (A.sc && A.sc.pop && s !== S.screen && A.sc.pop()) { try { history.pushState({ s: S.screen, n: (e.state && e.state.n || 0) + 1 }, ''); } catch { } return; } A.go(s && (SC[s] || LATER[s]) ? s : 'home', 'pop'); });
  const v = window.visualViewport; if (v) { v.addEventListener('resize', measure); v.addEventListener('scroll', measure); } addEventListener('resize', measure); addEventListener('orientationchange', () => setTimeout(measure, 250));
  for (const q of [darkQ, calmQ, wide]) { const f = () => { A.draw(); A.fitHead(); }; if (q.addEventListener) q.addEventListener('change', f); else q.addListener(f); }
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (sheetOpen()) shut(); return; } const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement && document.activeElement.tagName); const key = /^[a-z]$/i.test(e.key) ? e.key : (e.code || '').slice(3); if ((e.ctrlKey || e.metaKey) && !typing && !sheetOpen() && !['home','quick'].includes(S.screen) && !document.documentElement.classList.contains('is3d') && /^[zy]$/i.test(key)) { e.preventDefault(); A.step(/y/i.test(key) || e.shiftKey ? redo : undo); } else if (!typing && !document.documentElement.classList.contains('is3d') && A.sc.key && document.activeElement === $('#plan')) A.sc.key(A, e); });
  addEventListener('pageshow', e => { if (e.persisted) { measure(); A.plan.ask(); } });
  document.fonts && document.fonts.ready && document.fonts.ready.then(() => { A.fitHead(); A.plan.kA = ''; A.plan.ask(); });
  document.documentElement.classList.add('live'); boot.ready = true; boot.app = A; if (SITE.count) import('./track.js').then(m => m.arrive()).catch(() => { }); if (SITE.pay && /[?&]pay=/.test(location.search)) import('./pay.js').then(m => m.settle(A)).catch(() => { }); if (boot.fine) boot.fine(); for (const id of early) { const b = document.getElementById(id); if (b) { b.classList.remove('busy'); if (id === 'b-next' && S.screen !== 'size') continue; b.click(); } }
  if (got.bad) say(t('badLink'), null, 9000); else if (got.got && !got.mine) say(t('gotRoom')); else if (S.conflicts.length) showConflictToast(S.conflicts[0]); if (navigator.storage && navigator.storage.persist && !S.first && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => { });
  onSync(ev => {
    if (ev.type === 'conflict') { showConflictToast(ev.conflict); return; }
    if (ev.type === 'full') { if (S.screen !== 'home' && S.rooms.some(touched)) { A.told = true; A.unsaved(); } return; }
    if (ev.type === 'lost') { if (A.sc) { if (A.sc.again) A.sc.again(A); A.draw(); } say(t('lostRoom', { name: ev.name }), [t('lostKeep'), () => { if (keepLost(ev.id)) { A.go('answer', 'same'); } }], 20000); return; }
    if (ev.type === 'sync' && ev.activeChanged && A.sc) { if (A.sc.again) A.sc.again(A); A.draw(); }
  });
  const idle = window.requestIdleCallback || (f => setTimeout(f, 300)); idle(() => { ahead(); setTimeout(keepFiles, 2500); setTimeout(sweep, 4000); if (matchMedia('(any-pointer: fine)').matches) import('./drop.js').then(m => m.start(A)).catch(() => { }); });
}
/* The files of the next screens come while the person looks at the first one, so that a tap answers at once. Not on a connection that saves data. */
function ahead() { if (!(navigator.serviceWorker && navigator.serviceWorker.controller)) quietly(NEXT); }
function quietly(files) {
  const c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ''))) return;
  const L = files.filter(f => !document.querySelector('link[href="/' + f + '"]')), one = () => { const f = L.shift(); if (!f) return; const l = document.createElement('link'); l.rel = 'modulepreload'; l.dataset.next = ''; l.href = '/' + f; l.onload = l.onerror = one; document.head.append(l); }; for (let i = 0; i < 6; i++) one();
}
/* photos of rooms that are no longer there. '0': nothing is left over. Without a mark it looks once, because versions before this one left photos behind */
function sweep() { try { if (S.first || localStorage.getItem('pithami.sweep') === '0') return; } catch { return; } import('./real-room.js').then(async m => { let all = true; for (const id of await m.list()) if (!S.rooms.some(r => r.id === id)) all = await m.drop(id) && all; if (all) localStorage.setItem('pithami.sweep', '0'); }).catch(() => { }); }
/* cross-tab conflict prompt: neither version is lost */
function showConflictToast(c) { if (!c) return; say(t('syncConflict'), [t('syncReview'), () => reviewConflict(c)], 14000); }
function reviewConflict(c) {
  const cur = S.rooms.find(q => q.id === c.id) || S.room, pick = choice => { shut(true); resolveConflict(c.id, choice); if (A.sc && A.sc.again) A.sc.again(A); A.draw(); say(t('syncKept'), null, 3500); };
  sheet(t('syncTitle'), [h('p', null, t('syncDesc', { name: nameOf(cur), fields: (c.fields || []).join(', ') })), h('div', { cls: 'menu' }, btn(t('syncBoth'), () => pick('both'), 'main', 'copy'), btn(t('syncMine'), () => pick('mine'), 'soft', 'check'), btn(t('syncTheirs'), () => pick('theirs'), 'soft', 'undo'))]);
}
/* the files stay on the phone, always one complete set (see sw.js) */
let waitingWorker = null;
function showUpdate(w) { waitingWorker = w; say(t('newer'), [t('update'), () => { waitingWorker = null; flush(); w.postMessage('go'); }], 12000); }
function keepFiles() {
  if (!navigator.serviceWorker || !/^https?:$/.test(location.protocol)) return; navigator.serviceWorker.register('/sw.js?2').then(r => { const tell = w => { if (navigator.serviceWorker.controller) showUpdate(w); }; const watch = w => { if (w) w.addEventListener('statechange', () => { if (w.state === 'installed') tell(w); }); }; if (r.waiting) tell(r.waiting); watch(r.installing); r.addEventListener('updatefound', () => watch(r.installing)); }).catch(() => { });
  let had = !!navigator.serviceWorker.controller; navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) { flush(); location.reload(); } had = true; });
}
if (!boot) { // the page of the first Pithami with the script of the second: clean up and come back
  Promise.all([navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(a => Promise.all(a.map(r => r.unregister()))) : 0, window.caches ? caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('pithami')).map(n => caches.delete(n)))) : 0]).finally(() => location.reload());
} else if (!boot.halt) start();
