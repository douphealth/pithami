/* The app on phones, the way a person uses it: every screen opened on a fresh page in both languages (no word key, "null" or
   cut-off line may show), and the first check from typing to the door on small screens. */
const assert = require('node:assert/strict'), http = require('node:http'), { chromium } = require('playwright');

/* what must never reach the eyes of a person */
const leaks = () => {
  const bad = new Set(), rough = /\bundefined\b|\bNaN\b|\[object|\{\w+\}|(^|[\s(])[a-z]{1,4}_[a-zA-Z]\w*/, w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const s = n.textContent.trim(), e = n.parentElement; if (s && !/^(SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName) && e.getClientRects().length && (/^null$/.test(s) || rough.test(s))) bad.add(s.slice(0, 80)); }
  for (const e of document.querySelectorAll('[aria-label],[title],[placeholder]')) for (const a of ['aria-label', 'title', 'placeholder']) { const s = e.getAttribute(a) || ''; if (/\bnull\b/.test(s) || rough.test(s)) bad.add(a + ': ' + s.slice(0, 80)); }
  const s = document.querySelector('#sub'); if (s && s.getClientRects().length && s.scrollWidth > s.clientWidth + 1) bad.add('cut off: ' + s.textContent.slice(0, 80));
  if (document.documentElement.scrollWidth > innerWidth + 1) bad.add('the page is wider than the phone');
  return [...bad];
};
const SCREENS = ['home', 'answer', 'menu', 'ideas', 'plans', 'better', 'pick', 'door', 'window', 'size', 'capture', 'compare', 'way', 'materials', 'shop', 'kinds', 'trace', 'snap', 'aim', 'scan'];

(async () => {
  const { serve } = await import('./serve.mjs'), server = http.createServer(serve); await new Promise(r => server.listen(0, '127.0.0.1', r));
  const root = 'http://127.0.0.1:' + server.address().port, errors = [];
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', ...(process.env.NO_SANDBOX ? ['--no-sandbox'] : [])] });
  const phone = async (lang, width, height, storage) => {
    const c = await b.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', locale: lang === 'el' ? 'el-GR' : 'en-GB' });
    if (storage) await c.addInitScript(s => { if (!localStorage.length) for (const k in s) localStorage.setItem(k, s[k]); }, storage);
    if (process.env.FONT) await c.route('**/app.css', async r => { const q = await r.fetch(); await r.fulfill({ response: q, body: (await q.text()).replace(/--num: [^;]*;/, '--num: ' + process.env.FONT + ';').replace(/--txt: [^;]*;/, '--txt: ' + process.env.FONT + ';') }); }); // FONT=Verdana: a phone or computer whose letters are wide
    const p = await c.newPage(); p.setDefaultTimeout(30000); p.on('pageerror', e => errors.push(lang + ' ' + e.message));
    await p.goto(root + '/' + lang + '/'); await p.waitForFunction(() => window.pithami?.ready && document.querySelector('#app').dataset.screen !== undefined); return { c, p };
  };
  const at = (p, s) => p.waitForFunction(q => window.pithami.app.S.screen === q, s);
  const inView = (p, L) => p.evaluate(q => q.filter(s => { const r = document.querySelector(s)?.getBoundingClientRect(); return !r || !r.width || r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1; }), L);

  /* 1. the first check, from typing to the door */
  const flow = async (lang, width, height) => {
    const { c, p } = await phone(lang, width, height), where = lang + ' ' + width + 'x' + height; await p.locator('#q-plan').waitFor();
    assert.deepEqual(await inView(p, ['#b-fit', '#b-capture', '#q-result', '.q-presets', '#pic-img', '#word']), [], where + ': the room, the answer and both ways in are in view');
    await p.tap('#b-fit'); await p.fill('#q-W', '4,20'); await p.fill('#q-D', '3.4'); await p.fill('#q-H', '2,70'); await p.tap('#q-w');
    assert.deepEqual(await p.$$eval('.q-inputs input', L => L.slice(0, 3).map(i => i.value)), ['420', '340', '270'], where + ': metres typed in boxes of centimetres show as centimetres');
    await p.evaluate(() => { const d = new DataTransfer(); d.setData('text', '218 x 88 x 85 cm'); document.querySelector('#q-w').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
    assert.deepEqual(await p.$$eval('.q-inputs input', L => L.slice(3).map(i => i.value)), ['218', '88', '85'], where + ': the sizes of a shop fill all three boxes');
    await p.tap('.q-edit .main'); await p.locator('#b-door').waitFor();
    assert.deepEqual(await inView(p, ['#b-fit', '#b-door', '#q-result']), [], where + ': the answer and both next steps are in view');
    const said = await p.locator('#q-result').innerText(); await p.reload(); await p.waitForFunction(() => window.pithami?.ready); await p.locator('#b-door').waitFor(); await p.waitForFunction(() => document.querySelector('#q-result').innerText); // the page fades in
    assert.equal(await p.locator('#q-result').innerText(), said, where + ': the numbers are still there after the phone dropped the page');
    await p.tap('.q-dims button'); await p.fill('#q-h', ''); await p.tap('.q-edit .main'); assert.match(await p.locator('.q-limit').innerText(), lang === 'el' ? /άλλο ύψος/ : /other height/, where + ': one height alone is taken, and it is said what is missing');
    await p.tap('.q-dims button'); await p.fill('#q-h', '85'); await p.tap('.q-edit .main'); await p.tap('#b-door'); await at(p, 'way'); await p.locator('#wa-w').waitFor();
    const it = await p.evaluate(() => { const i = window.pithami.app.S.room.items[0]; return [i.w, i.d, i.h]; }); assert.deepEqual(it, [218, 88, 85], where + ': the exact sizes reach the check of the door');
    await p.fill('#wa-w', '90'); await p.fill('#wa-h', '205'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); assert.deepEqual(await p.evaluate(leaks), [], where + ': the way in');
    const storage = await p.evaluate(() => Object.fromEntries(Object.entries(localStorage))); await c.close(); console.log('PASS', where, 'typing, pasting, reload, one height, door'); return storage;
  };
  /* 2. every screen, on a page where nothing else has loaded its words */
  const screens = async (lang, storage) => {
    const todo = SCREENS.slice(), found = {};
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let s; (s = todo.shift());) {
        const { c, p } = await phone(lang, 360, 640, storage);
        if (s === 'menu') { await p.evaluate(() => window.pithami.app.go('answer')); await at(p, 'answer'); await p.waitForTimeout(400); await p.tap('#b-more'); } else await p.evaluate(q => window.pithami.app.go(q), s);
        await p.waitForTimeout(900); const L = await p.evaluate(leaks); if (L.length) found[s] = L; await c.close();
      }
    }));
    assert.deepEqual(found, {}, lang + ': no raw words'); console.log('PASS', lang, SCREENS.length, 'screens on fresh pages without raw words or cut-off lines');
  };
  /* 3. what comes next is fetched quietly, and never on a phone that saves data */
  const ahead = async () => {
    const { c, p } = await phone('en', 390, 844); await p.waitForFunction(() => document.querySelectorAll('link[data-next]').length > 5); await c.close();
    const q = await b.newContext({ serviceWorkers: 'block' }); await q.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true, effectiveType: '4g', addEventListener() { } } }));
    const o = await q.newPage(); await o.goto(root + '/en/'); await o.waitForFunction(() => window.pithami?.ready); await o.waitForTimeout(3000); assert.equal(await o.locator('link[data-next]').count(), 0, 'data saver'); await q.close(); console.log('PASS the next screens are fetched ahead, except with data saver');
  };
  try {
    const [el, en] = await Promise.all([flow('el', 320, 568), flow('en', 375, 553), flow('el', 360, 560), flow('en', 390, 844)]); await ahead();
    await screens('el', el); await screens('en', en); assert.deepEqual(errors, []);
  } finally { await b.close(); server.close(); }
})().catch(e => { console.error(e); if (process.env.GITHUB_ACTIONS) console.log('::error::' + String(e.message).replace(/%/g, '%25').replace(/\r?\n/g, '%0A').slice(0, 1500)); process.exitCode = 1; });
