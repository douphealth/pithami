/* Runs before anything else and in any browser, also very old ones (plain ES5).
   1. The page speaks the phone's language from the first picture.  2. A tap before the app is there is not lost.
   3. If the app cannot start, or breaks, the page says so and shows the saved room. Never a blank screen. */
(function () {
  var d = document, root = d.documentElement, KEY = 'pithami.2', saved = null, B = window.pithami = { ready: false, early: [], trouble: trouble };
  try { saved = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('pithami.1')); } catch (e) { }
  var q = /^\/(el|en)\//.exec(location.pathname) || /[?&]lang=(el|en)/.exec(location.search), nav = (navigator.languages && navigator.languages[0]) || navigator.language || '';
  var L = q ? q[1] : saved && saved.lang ? saved.lang : /^el/i.test(nav) ? 'el' : 'en'; root.lang = L; if (saved && saved.rooms && saved.rooms.length || /r=/.test(location.hash)) root.className += ' again';
  function say(el, en) { return root.lang === 'el' ? el : en; }
  function has(e, c) { return (' ' + (e.className.baseVal === undefined ? e.className : '') + ' ').indexOf(' ' + c + ' ') >= 0; }

  d.addEventListener('click', function (e) { if (B.ready) return; var t = e.target; while (t && t !== d && !(t.id && /^b-/.test(t.id))) t = t.parentNode; if (t && t.id) { B.early.push(t.id); if (!has(t, 'busy')) t.className += ' busy'; } }, true);

  d.addEventListener('focusin', function (e) { var i = e.target; if (B.ready || i.tagName !== 'INPUT') return; var all = function () { try { i.setSelectionRange(0, 99); } catch (x) { } }; all(); setTimeout(all, 0); });

  /* the browser's offer to install may come before the app is there: js/install.js uses it, nothing pops up by itself */
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); B.ask = e; if (B.onask) B.onask(); });
  window.addEventListener('appinstalled', function () { B.ask = null; });

  var shown = false;
  function ours(s) { return !s || String(s).indexOf(location.origin) >= 0 || String(s).charAt(0) === '/'; }
  window.addEventListener('error', function (e) { var t = e.target; if (t && t.tagName === 'SCRIPT') { if (ours(t.src)) lost('load ' + t.src); return; } if (t && t !== window) return; if (/ResizeObserver/.test(e.message || '')) return; if (e.filename && !ours(e.filename)) return; if (!e.filename && !e.error) return; trouble(e.message); }, true);
  window.addEventListener('unhandledrejection', function (e) { var r = e.reason; if (r && r.name === 'AbortError') return; if (r && r.stack && !ours(r.stack.split('\n').pop()) && String(r.stack).indexOf(location.origin) < 0) return; trouble(r && r.message || r); });
  /* One file that got lost on a weak line stops the whole start, and the browser does not ask for it again. So the page opens itself once more,
     as soon as the line answers, and keeps what was tapped. The second time within a minute it says so instead. */
  var NOTE = 'pithami.retry', before = null; try { before = JSON.parse(sessionStorage.getItem(NOTE)); if (before && Date.now() - before.t < 60000) { B.early = before.early || []; sessionStorage.setItem(NOTE, JSON.stringify({ t: before.t })); } else before = null; } catch (e) { before = null; }
  function lost(why) {
    if (B.ready || before || !window.fetch || navigator.onLine === false) return trouble(why); before = {}; var n = 0;
    (function ask() { fetch(location.pathname, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw r.status; sessionStorage.setItem(NOTE, JSON.stringify({ t: Date.now(), early: B.early })); location.reload(); })['catch'](function () { if (++n > 2) trouble(why); else setTimeout(ask, 800 * n); }); })();
  }
  if (!('noModule' in d.createElement('script'))) setTimeout(function () { trouble('old browser'); }, 50);
  setTimeout(function () { if (!B.ready) trouble('slow'); }, 20000);

  /* what: before the app is up the whole page changes to the saved room; afterwards one line on top is enough */
  function trouble(why) {
    if (window.console && console.warn) console.warn('pithami:', why); if (shown) return; if (!d.body) { setTimeout(function () { trouble(why); }, 60); return; } shown = true; B.why = String(why);
    var box = d.getElementById('trouble'); if (!box) return; while (box.firstChild) box.removeChild(box.firstChild); box.className = B.ready ? 'line' : 'page'; box.removeAttribute('hidden');
    var p = d.createElement('p'); p.appendChild(d.createTextNode(why === 'old browser' ? say('Αυτός ο browser είναι παλιός για την Πιθαμή. Άνοιξέ την με Chrome ή Safari.', 'This browser is too old for Pithami. Open it with Chrome or Safari.') : why === 'slow' ? say('Αργεί πολύ να ανοίξει. Δες αν έχεις internet.', 'It is taking very long to open. Check your internet.') : B.ready || rooms().length ? say('Κάτι δεν δούλεψε. Το δωμάτιό σου είναι σωσμένο.', 'Something went wrong. Your room is saved.') : say('Κάτι δεν δούλεψε. Άνοιξέ το ξανά.', 'Something went wrong. Open it again.'))); box.appendChild(p);
    var b = d.createElement('button'); b.type = 'button'; b.className = 'b main'; b.appendChild(d.createTextNode(say('Άνοιξέ το ξανά', 'Open it again'))); b.onclick = again; box.appendChild(b);
    if (B.ready) { var x = d.createElement('button'); x.type = 'button'; x.className = 'b text'; x.appendChild(d.createTextNode(say('Συνέχισε', 'Go on'))); x.onclick = function () { box.setAttribute('hidden', ''); shown = false; }; box.appendChild(x); } else { var r = rooms()[0]; if (r) box.appendChild(draw(r)); }
  }
  B.fine = function () { if (B.why === 'slow') { var b = d.getElementById('trouble'); b.setAttribute('hidden', ''); shown = false; B.why = ''; } }; // it was only slow
  /* throw away the stored files (never the rooms) and load fresh ones */
  function again() { var go = function () { location.reload(); }, t = setTimeout(go, 2500); try { var P = []; if (navigator.serviceWorker) P.push(navigator.serviceWorker.getRegistrations().then(function (a) { return Promise.all(a.map(function (r) { return r.unregister(); })); })); if (window.caches) P.push(caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf('pithami') === 0; }).map(function (n) { return caches.delete(n); })); })); Promise.all(P).then(function () { clearTimeout(t); go(); }, go); } catch (e) { go(); } }
  function rooms() { var s = null; try { s = JSON.parse(localStorage.getItem(KEY) || localStorage.getItem('pithami.1')); } catch (e) { } var a = s && s.rooms || []; if (s && s.now) a = a.slice().sort(function (x, y) { return (y.id === s.now) - (x.id === s.now); }); return a; }
  /* the saved room as a plain drawing with its numbers */
  function draw(r) {
    var N = 'http://www.w3.org/2000/svg', s = d.createElementNS(N, 'svg'), x = 1e9, y = 1e9, X = -1e9, Y = -1e9, i, el = function (n, a, t) { var e = d.createElementNS(N, n); for (var k in a) e.setAttribute(k, a[k]); if (t) e.appendChild(d.createTextNode(t)); s.appendChild(e); return e; };
    for (i = 0; i < r.poly.length; i++) { x = Math.min(x, r.poly[i][0]); X = Math.max(X, r.poly[i][0]); y = Math.min(y, r.poly[i][1]); Y = Math.max(Y, r.poly[i][1]); }
    s.setAttribute('viewBox', [x - 40, y - 60, X - x + 80, Y - y + 90].join(' ')); s.setAttribute('role', 'img'); s.setAttribute('aria-label', say('Το σωσμένο δωμάτιο', 'The saved room')); el('polygon', { points: r.poly.join(' '), fill: '#fff', stroke: '#17332F', 'stroke-width': 14, 'stroke-linejoin': 'miter' }); el('text', { x: (x + X) / 2, y: y - 22, 'text-anchor': 'middle', 'font-size': 26, fill: '#17332F' }, ((X - x) / 100).toFixed(2) + ' × ' + ((Y - y) / 100).toFixed(2) + ' m');
    for (i = 0; i < (r.items || []).length; i++) { var t = r.items[i]; el('rect', { x: -t.w / 2, y: -t.d / 2, width: t.w, height: t.d, rx: 6, fill: '#CFE3DD', stroke: '#17332F', 'stroke-width': 2, transform: 'translate(' + t.x + ' ' + t.y + ') rotate(' + t.r + ')' }); el('text', { x: t.x, y: t.y + 6, 'text-anchor': 'middle', 'font-size': 17, fill: '#17332F' }, Math.round(t.w) + '×' + Math.round(t.d)); } return s;
  }
})();
