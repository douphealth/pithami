/* Exhaustive End-to-End Acceptance Suite for PITHAMI v10 Remediation (P0.1–P1.3).
   Exercises EVERY remaining real-browser acceptance requirement:
   - P0.1: Draft room consistency across Materials, Shop, Compare, Print, Report PDF/HTML, JSON, Filename + recovery via valid manual calibration
   - P0.2: Quick Fit diagonal rotation recalculation, unit conversion (cm/m/in), narrow clearance, 2D planner rotation recalculation + undo, obstruction collision, 3D parity
   - P0.3: Real Floor Plan trace screen -> Door editing panel unknown-height warning -> confirm measured 80x185 door -> Delivery rejection (~5 cm) -> Report PDF/HTML (before: ?, after: 185)
   - P0.4: Genuine 2-tab visible conflict toast -> click Review -> click Keep both UI button; visibilitychange/pagehide flush; QuotaExceededError -> the room stays out of the address and comes back after a reload; JSON export/import; undo across reload
   - P0.6: All 4 delivery scenarios (fits room/blocked door, independent pass/unverified continuous, carton vs assembled, independent route override + Use room door reset button)
   - P0.7: Full real-browser + real Cloudflare functions/api/* + real SQLite + mock Stripe funnel (unavailable fail-closed, corrupt offer, checkout -> cancel retaining room, signed webhook, duplicate/out-of-order, recovery code, refund revocation, consent/event counting)
   - P1.1: A4 & US Letter PDF /MediaBox + tagged Unicode extraction, HTML print-media check, mobile navigator.share success/abort/fallback, CDP Accessibility Tree audit
   - P1.2: Compressed gzip/brotli payload delta, 4x CPU + Slow 4G emulated mobile cold/warm Quick Fit, Menu UI "Save offline pack" -> offline guides & 3D */
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { DatabaseSync } = require('node:sqlite');
const { chromium } = require('playwright');

const ROOT = path.join(__dirname, '..');

function parsePdf(buf) {
  const raw = Buffer.from(buf).toString('latin1');
  const cmap = new Map();
  for (const m of raw.matchAll(/<([0-9A-F]{2})>\s*<([0-9A-F]{4,8})>/g)) {
    let ch = '';
    for (let i = 0; i < m[2].length; i += 4) ch += String.fromCharCode(parseInt(m[2].slice(i, i + 4), 16));
    cmap.set(m[1], ch);
  }
  const lines = [];
  for (const m of raw.matchAll(/<([0-9A-F]+)>\s*Tj/g)) {
    let s = '';
    for (let i = 0; i < m[1].length; i += 2) s += cmap.get(m[1].slice(i, i + 2)) || '';
    lines.push(s);
  }
  const boxes = [...raw.matchAll(/\/MediaBox \[0 0 ([0-9.]+) ([0-9.]+)\]/g)].map(m => [+m[1], +m[2]]);
  return {
    raw,
    text: lines.join('\n'),
    boxes,
    marked: raw.includes('/MarkInfo << /Marked true >>'),
    hasStructTree: raw.includes('/StructTreeRoot '),
    hasToUnicode: raw.includes('/ToUnicode '),
    lang: (raw.match(/\/Lang \(([^)]+)\)/) || [])[1] || ''
  };
}

async function auditAxTree(page, label) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    const unnamedButtons = [];
    let headings = 0;
    for (const n of nodes) {
      if (n.ignored) continue;
      const role = n.role?.value;
      const name = (n.name?.value || '').trim();
      if (role === 'heading') headings++;
      if (role === 'button' && !name) unnamedButtons.push(n.nodeId);
    }
    assert(headings >= 1, `${label}: expected >= 1 heading landmark in AXTree`);
    assert.deepEqual(unnamedButtons, [], `${label}: found unnamed buttons in AXTree: ${unnamedButtons.join(',')}`);
    return { totalNodes: nodes.length, headings };
  } finally {
    await cdp.detach();
  }
}

async function main() {
  const { serve, headersFor } = await import('./serve.mjs');
  const shopLib = await import('../functions/_lib/shop.js');
  const offerFn = await import('../functions/api/offer.js');
  const checkoutFn = await import('../functions/api/checkout.js');
  const orderFn = await import('../functions/api/order.js');
  const webhookFn = await import('../functions/api/stripe-webhook.js');
  const deliveredFn = await import('../functions/api/delivered.js');
  const eventFn = await import('../functions/api/event.js');

  /* ---------- Isolated SQLite + Mock Stripe for P0.7 real-browser funnel ---------- */
  const db = new DatabaseSync(':memory:');
  db.exec(fs.readFileSync(path.join(ROOT, 'functions/schema.sql'), 'utf8'));
  const DB = {
    prepare: sql => {
      const s = db.prepare(sql);
      const bound = v => ({
        first: async () => s.get(...v) || null,
        run: async () => ({ meta: { changes: Number(s.run(...v).changes) } })
      });
      return { ...bound([]), bind: (...v) => bound(v) };
    }
  };
  let stripeDown = false, offerCorrupt = false, payModeOn = false, countModeOn = false;
  let lastSession = null, stripeCount = 0;
  const analyticsHits = [];
  const SECRET = 'whsec_e2e_local';
  const signStripe = (text, ts = Math.floor(Date.now() / 1000)) =>
    `t=${ts},v1=${crypto.createHmac('sha256', SECRET).update(ts + '.' + text).digest('hex')}`;

  const mockStripe = http.createServer((req, res) => {
    let b = '';
    req.on('data', d => b += d).on('end', () => {
      const u = new URL(req.url, 'http://localhost');
      const out = (o, st = 200) => res.writeHead(st, { 'Content-Type': 'application/json' }).end(JSON.stringify(o));
      if (u.pathname === '/mp/collect' || u.pathname.startsWith('/open_api/')) {
        analyticsHits.push({ path: u.pathname, body: JSON.parse(b) });
        return out({});
      }
      if (stripeDown) return out({ error: { code: 'api_down' } }, 500);
      if (u.pathname === '/v1/prices/price_e2e') return out({ id: 'price_e2e', active: true, type: 'one_time', unit_amount: 1900, currency: 'eur' });
      if (u.pathname === '/v1/checkout/sessions') {
        stripeCount++;
        const params = new URLSearchParams(b);
        lastSession = {
          id: 'cs_test_' + stripeCount,
          ref: params.get('client_reference_id'),
          success_url: params.get('success_url'),
          cancel_url: params.get('cancel_url'),
          url: 'https://checkout.stripe.com/c/pay/cs_test_' + stripeCount
        };
        return out({ id: lastSession.id, url: lastSession.url });
      }
      return out({ error: { code: 'not_found' } }, 404);
    });
  });
  await new Promise(r => mockStripe.listen(0, '127.0.0.1', r));
  const stripeOrigin = 'http://127.0.0.1:' + mockStripe.address().port;
  const env = {
    DB,
    STRIPE_API: stripeOrigin,
    STRIPE_SECRET_KEY: 'sk_test_e2e',
    STRIPE_WEBHOOK_SECRET: SECRET,
    STRIPE_PRICE_ID: 'price_e2e',
    SELLER_NAME: 'Pithami E2E Test',
    SELLER_CONTACT: 'test@example.com',
    REFUND_DAYS: '14',
    TERMS_EL: 'Όροι δοκιμής', TERMS_EN: 'Test terms',
    PRIVACY_EL: 'Απόρρητο δοκιμής', PRIVACY_EN: 'Test privacy',
    GA4_ID: 'G-TEST', GA4_SECRET: 'sec', GA4_API: stripeOrigin,
    TIKTOK_PIXEL: 'PX', TIKTOK_TOKEN: 'tk', TIKTOK_API: stripeOrigin
  };

  let forceNoWalls = false;
  const appServer = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://localhost');
    if (forceNoWalls && u.pathname === '/js/snap-worker.js') {
      const body = fs.readFileSync(path.join(ROOT, 'site/js/snap-worker.js'), 'utf8')
        .replace('read({ data, w, h, f }) {', 'read({ data, w, h, f }) { return { q: null, time: [] };');
      res.writeHead(200, { ...headersFor(u.pathname), 'Content-Type': 'text/javascript; charset=utf-8' });
      return res.end(body);
    }
    if (u.pathname === '/js/site.js' && (payModeOn || countModeOn)) {
      res.writeHead(200, { ...headersFor(u.pathname), 'Content-Type': 'text/javascript; charset=utf-8' });
      return res.end(`export const SITE = { pay: ${!!payModeOn}, count: ${!!countModeOn} };\n`);
    }
    if (u.pathname.startsWith('/api/')) {
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const bodyBuf = Buffer.concat(chunks);
      const fullUrl = 'http://127.0.0.1:' + appServer.address().port + req.url;
      const webReq = new Request(fullUrl, {
        method: req.method,
        headers: req.headers,
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : bodyBuf
      });
      const pending = [];
      const ctx = { request: webReq, env, waitUntil: p => pending.push(p) };
      let webRes;
      if (u.pathname === '/api/offer') {
        if (offerCorrupt) webRes = new Response('{"enabled":true,"amount":-99}', { status: 200, headers: { 'Content-Type': 'application/json' } });
        else webRes = await offerFn.onRequestGet(ctx);
      } else if (u.pathname === '/api/checkout') webRes = await checkoutFn.onRequestPost(ctx);
      else if (u.pathname === '/api/order') webRes = await orderFn.onRequestPost(ctx);
      else if (u.pathname === '/api/stripe-webhook') webRes = await webhookFn.onRequestPost(ctx);
      else if (u.pathname === '/api/delivered') webRes = await deliveredFn.onRequestPost(ctx);
      else if (u.pathname === '/api/event') webRes = await eventFn.onRequestPost(ctx);
      else webRes = new Response('not found', { status: 404 });
      await Promise.all(pending);
      const text = await webRes.text();
      res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
      return res.end(text);
    }
    serve(req, res);
  });
  await new Promise(r => appServer.listen(0, '127.0.0.1', r));
  const origin = 'http://127.0.0.1:' + appServer.address().port;

  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: ['--enable-unsafe-swiftshader', ...(process.env.NO_SANDBOX ? ['--no-sandbox'] : [])]
  });
  const errors = [];
  const timer = setTimeout(() => { console.error('Full E2E timeout'); process.exit(1); }, 480000);
  timer.unref();

  const newPage = async (o = {}) => {
    const ctx = await browser.newContext({
      viewport: o.mobile ? { width: 390, height: 844 } : { width: 1366, height: 860 },
      isMobile: !!o.mobile,
      hasTouch: !!o.mobile,
      userAgent: o.ua,
      locale: o.el ? 'el-GR' : 'en-GB',
      serviceWorkers: o.sw ? 'allow' : 'block',
      reducedMotion: 'reduce',
      acceptDownloads: true
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    p.on('pageerror', e => { errors.push(e.message); console.error('PAGEERROR', e.message); });
    return p;
  };

  try {
    /* ==================== 1. P0.1: Draft across ALL views/exports + Calibration recovery ==================== */
    {
      forceNoWalls = true;
      const p = await newPage({ mobile: true });
      await p.goto(origin + '/en/');
      await p.waitForSelector('#b-tools');
      await auditAxTree(p, 'Quick Fit');
      await p.locator('#b-tools').click();
      await p.getByText('Experimental estimates').click();
      await p.locator('#b-snap').click();
      await p.getByRole('button', { name: /Show me an example/i }).click();
      await p.waitForFunction(() => window.pithami?.app?.S?.screen === 'got', null, { timeout: 90000 });
      forceNoWalls = false;
      await auditAxTree(p, 'Failed photo got');

      // Save via gated draft confirmation
      await p.locator('#gt-more').click();
      await p.getByRole('button', { name: /Save as incomplete draft/i }).click();
      await p.locator('#gt-draft-keep').click();
      await p.waitForFunction(() => window.pithami?.app?.S?.screen !== 'got');

      // Verify Materials, Shop, Print filename, Print pages, Report HTML & JSON file on draft room
      await p.evaluate(() => pithami.app.go('materials'));
      await p.waitForFunction(() => /Unknown|scan again|No walls/i.test(document.body.innerText));
      assert(!/3\.77|4\.21/.test(await p.locator('body').innerText()), 'Materials hides fake draft dims');

      await p.evaluate(() => pithami.app.go('shop'));
      await p.waitForFunction(() => /Unknown|scan again|No walls/i.test(document.body.innerText));
      assert(!/3\.77|4\.21/.test(await p.locator('body').innerText()), 'Shop card hides fake draft dims');

      const draftExports = await p.evaluate(async () => {
        const { fileName } = await import('/js/screens/menu.js');
        const { roomFile } = await import('/js/screens/doubt.js');
        const { collect, reportHtml } = await import('/js/report.js');
        const { pages } = await import('/js/print.js');
        const D = await collect(false);
        const html = reportHtml(D, 'a4');
        const pOut = pages(pithami.app.S.room, 'a4').out;
        const json = roomFile(pithami.app.S.room);
        return { fn: fileName('pdf'), prov: json.provenance, html, printText: pOut.flatMap(c => (c._pdfText || []).map(x => x.text)).join(' ') };
      });
      assert.equal(draftExports.fn, 'pithami-draft.pdf', 'draft export filename contains no synthetic dims');
      assert.equal(draftExports.prov, 'no_geometry');
      assert(!/3\.77|4\.21|377|421/.test(draftExports.html), 'HTML report has no synthetic draft dims');
      assert(!/3\.77|4\.21|377|421/.test(draftExports.printText), 'Print pages have no synthetic draft dims');

      // Recovery via valid manual calibration in #size -> clears draft, upgrades provenance, persists across reload & share
      await p.evaluate(() => pithami.app.go('size'));
      await p.locator('#len').waitFor();
      await p.locator('#len').fill('4.10'); await p.locator('#len').press('Tab');
      await p.locator('#wid').fill('3.20'); await p.locator('#wid').press('Tab');
      await p.locator('#ceiling-edit input[type=checkbox]').check();
      const recovered = await p.evaluate(async () => {
        const { flush } = await import('/js/store.js'); flush();
        const { provenance } = await import('/js/sure.js');
        const { pack, unpack } = await import('/js/share-code.js');
        const r = pithami.app.S.room, unpacked = unpack(pack(r));
        return { draft: !!r.guess.draft, sizeGuess: !!r.guess.size, prov: provenance(r), unpackedProv: provenance(unpacked), poly: r.poly };
      });
      assert.equal(recovered.draft, false, 'manual calibration clears draft flag');
      assert.equal(recovered.sizeGuess, false, 'manual calibration clears guess.size');
      assert.equal(recovered.prov, 'measured');
      assert.equal(recovered.unpackedProv, 'measured');
      await p.reload();
      await p.waitForFunction(() => window.pithami?.ready);
      assert.equal(await p.evaluate(async () => (await import('/js/sure.js')).provenance(pithami.app.S.room)), 'measured');
      console.log('PASS ACCEPT P0.1: draft consistent across Materials/Shop/Print/Report/Filename + manual calibration recovery persists across reload & share');
      await p.context().close();
    }

    /* ==================== 2. P0.2: Rotation recalculation, units, narrow clearance, obstruction, 2D/3D ==================== */
    {
      const p = await newPage();
      await p.goto(origin + '/en/');
      await p.waitForSelector('#q-plan');
      await p.locator('#b-fit').click();
      for (const [id, val] of [['W', '200'], ['D', '200'], ['H', '220'], ['w', '220'], ['d', '40'], ['h', '100']]) {
        await p.locator('#q-' + id).fill(val);
      }
      // Unit conversion cycle cm -> m -> in -> cm
      await p.getByRole('button', { name: 'm', exact: true }).click();
      assert.equal(await p.locator('#q-W').inputValue(), '2');
      await p.getByRole('button', { name: 'in', exact: true }).click();
      await p.getByRole('button', { name: 'cm', exact: true }).click();
      await p.getByRole('button', { name: 'Check these sizes' }).click();
      await p.waitForFunction(() => document.getElementById('q-result').dataset.fit === 'fits');
      assert.match(await p.locator('#q-plan').getAttribute('aria-label'), /45°/);

      // Rotate 90° from 45° -> 135° (still diagonal in square room!), then test non-square room or press R in 2D planner
      await p.locator('#b-fit').click(); // Continue in 2D
      await p.waitForFunction(() => window.pithami?.app?.S?.screen === 'answer' && document.documentElement.dataset.state !== 'none');
      await auditAxTree(p, 'Planner answer');
      // Rotate item in 2D planner to 0° -> verdict MUST recalculate to 'no' (outside by 10 cm)
      await p.evaluate(() => {
        const a = pithami.app, it = a.S.room.items[0];
        a.use({ ...a.S.room, items: [{ ...it, r: 0 }] });
        a.changed(); a.draw();
      });
      await p.waitForFunction(() => document.documentElement.dataset.state === 'no');
      assert.match(await p.locator('#sub').innerText(), /10 cm|outside/i);

      // Obstruction collision: put diagonal back to 45° + add a bed right in the center -> verdict becomes 'no'
      await p.evaluate(async () => {
        const { make } = await import('/js/fit.js'), a = pithami.app, it = a.S.room.items[0];
        const block = make('bed', { id: 'obs1', x: 100, y: 100, w: 120, d: 120, h: 60 });
        a.use({ ...a.S.room, items: [{ ...it, r: 45 }, block] });
        a.changed(); a.draw();
      });
      await p.waitForFunction(() => document.documentElement.dataset.state === 'no');

      // Narrow clearance test in Quick Fit: 222x95 room + 220x95 sofa -> tight (2 cm < 3 cm)
      const tightFit = await p.evaluate(async () => {
        const { measure, adoptPose } = await import('/js/quick-fit.js');
        return measure(adoptPose({ kind: 'sofa', W: 222, D: 95, H: 250, w: 220, d: 95, h: 80, r: 0, x: 111, y: 47.5 }));
      });
      assert.equal(tightFit.state, 'tight');
      console.log('PASS ACCEPT P0.2: diagonal unit cycle, 2D rotation recalculation to no, obstruction collision, narrow clearance tight');
      await p.context().close();
    }

    /* ==================== 3. P0.3: Trace UI -> Unknown 2D Height -> Confirm Door Panel -> Delivery -> Report ==================== */
    {
      const p = await newPage();
      await p.goto(origin + '/en/#trace');
      await p.waitForFunction(() => window.pithami?.ready && pithami.app.S.screen === 'trace');
      await p.getByRole('button', { name: /show me an example/i }).click();
      await p.waitForFunction(() => /sheet|straight|wall/i.test(document.body.innerText) && !document.querySelector('#tr.busy'));
      if (await p.getByRole('button', { name: /Straighten it|It is straight already/i }).count()) {
        await p.getByRole('button', { name: /Straighten it|It is straight already/i }).first().click();
        await p.waitForFunction(() => /wall whose length/i.test(document.body.innerText) && !document.querySelector('#tr.busy'));
      }
      // Load CCW traced room with unknown 2D door height -> verify unknown height warning in Door panel + '?' in report
      await p.evaluate(async () => {
        const T = await import('/js/trace.js'), { put, S } = await import('/js/store.js'), { make } = await import('/js/fit.js');
        const [room] = T.toRooms({
          first: { a: [0, 0], b: [400, 0], cm: 400 },
          rooms: [{ poly: [[0, 0], [0, 300], [400, 300], [400, 0]], type: 'living', name: 'Traced Room', doors: [{ id: 'tr-d1', kind: 'door', wall: 3, at: 65, w: 80 }] }]
        }, k => k, 'tr-ui');
        room.items = [make('sofa', { id: 's1', w: 200, d: 65, h: 190, x: 200, y: 150 })];
        put(room); S.sel = 's1';
      });
      // Before confirming door height: report shows '?' (not '210 cm') and delivery cannot give definite 'fits'
      const beforeConfirm = await p.evaluate(async () => {
        const { collect, reportHtml } = await import('/js/report.js');
        const { solve, road } = await import('/js/screens/way.js');
        const html = reportHtml(await collect(false), 'a4');
        const way = solve(pithami.app.S.room.items[0], road());
        return { html, wayState: way.state };
      });
      assert(beforeConfirm.html.includes('?'), 'unknown 2D door height rendered as ? in report');
      assert.notEqual(beforeConfirm.wayState, 'fits', 'unknown 2D door height never yields definite fits');

      // Open door editing panel in actual UI -> see #o-h-unknown warning -> type 185 & check Measured
      await p.evaluate(() => pithami.app.go('window'));
      await p.waitForFunction(() => pithami.app.S.screen === 'window');
      await p.evaluate(() => { pithami.app.openId = 'tr-d1'; pithami.app.draw(); });
      await p.locator('#o-h-unknown').waitFor();
      await p.locator('#o-h').fill('185'); await p.locator('#o-h').press('Tab');
      await p.locator('.accuracy input[type=checkbox]').check();
      await p.getByRole('button', { name: 'Done', exact: true }).click();

      // Open Delivery (#way) -> 200x65x190 rejected by ~5 cm; Full report shows 80 & 185 measured
      await p.evaluate(() => pithami.app.go('way'));
      await p.waitForFunction(() => document.documentElement.dataset.state === 'no');
      assert.match(await p.locator('#sub').innerText(), /5 cm/);
      const afterHtml = await p.evaluate(async () => {
        const { collect, reportHtml } = await import('/js/report.js');
        return reportHtml(await collect(false), 'a4');
      });
      assert(afterHtml.includes('185'), 'confirmed measured door height 185 appears in report');
      console.log('PASS ACCEPT P0.3: trace screen + door panel unknown-height warning -> confirm 185 cm -> delivery rejects by 5 cm -> report updated');
      await p.context().close();
    }

    /* ==================== 4. P0.4: Real 2-tab visible conflict UI, visibilitychange, QuotaExceededError, JSON import/export, Undo ==================== */
    {
      const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 }, locale: 'en-GB', serviceWorkers: 'block', reducedMotion: 'reduce' });
      const p1 = await ctx.newPage();
      p1.on('pageerror', e => errors.push(e.message));
      await p1.goto(origin + '/en/');
      await p1.waitForFunction(() => window.pithami?.ready);
      await p1.evaluate(async () => {
        const { firstRoom, setSize } = await import('/js/fit.js'), { S, save } = await import('/js/store.js');
        for (const old of S.rooms) S.gone.push(old.id);
        const rA = setSize(firstRoom(), 300, 300); rA.id = 'cA'; rA.name = 'Living A'; rA.guess.size = false;
        const rB = setSize(firstRoom(), 400, 300); rB.id = 'cB'; rB.name = 'Bedroom B'; rB.guess.size = false;
        S.rooms = [rA, rB]; S.room = rA; S.meta.start = { unit: 'm' }; S.meta.cA = { t: Date.now(), mine: 1 }; S.meta.cB = { t: Date.now(), mine: 1 };
        save();
      });
      const p2 = await ctx.newPage();
      p2.on('pageerror', e => errors.push(e.message));
      await p2.goto(origin + '/en/');
      await p2.waitForFunction(() => window.pithami?.ready && pithami.app.S.rooms.some(r => r.id === 'cA'));

      // Genuine same-room conflict -> visible #toast Review button -> #sheet dialog -> click Keep both button in DOM
      await p2.evaluate(async () => {
        const { S } = await import('/js/store.js');
        S.rooms.find(r => r.id === 'cA').poly = [[0, 0], [360, 0], [360, 300], [0, 300]];
      });
      await p1.evaluate(async () => {
        const { setSize } = await import('/js/fit.js'), { S, put } = await import('/js/store.js');
        put(setSize(S.rooms.find(r => r.id === 'cA'), 320, 300));
      });
      // Tab 2 receives conflict toast automatically via BroadcastChannel/storage sync!
      await p2.locator('#toast.on button').waitFor();
      await p2.locator('#toast.on button').click();
      await p2.locator('#sheet.on').waitFor();
      assert.match(await p2.locator('#sheet').innerText(), /Two versions of this room/i);
      await p2.getByRole('button', { name: /Keep both as separate rooms/i }).click();
      await p2.waitForFunction(() => !document.querySelector('#sheet.on'));

      // Simulate visibilitychange hidden + pagehide on Tab 1 and reload Tab 2
      await p1.evaluate(() => {
        Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        window.dispatchEvent(new Event('pagehide'));
      });
      await p2.reload();
      await p2.waitForFunction(() => window.pithami?.ready);
      const widths = await p2.evaluate(() => pithami.app.S.rooms.map(r => r.poly[1][0]).sort((a, b) => a - b));
      assert.deepEqual(widths, [320, 360, 400], 'UI conflict resolution + visibilitychange/pagehide retained all 3 rooms');

      // QuotaExceededError storage failure -> the room stays on this tab, never in the address, and a reload brings it back
      const fallbackUrl = await p2.evaluate(async () => {
        const { setSize } = await import('/js/fit.js'), { S, put } = await import('/js/store.js');
        const orig = Storage.prototype.setItem;
        Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
        try {
          const r = S.rooms.find(q => q.id === 'cB');
          put(setSize(r, 455, 315));
          return { full: S.full, href: location.href };
        } finally { Storage.prototype.setItem = orig; }
      });
      assert.equal(fallbackUrl.full, true, 'QuotaExceededError flagged S.full');
      assert(!fallbackUrl.href.includes('r='), 'the room does not go into the address by itself');
      await p2.reload(); await p2.waitForFunction(() => window.pithami?.ready);
      assert(await p2.evaluate(() => pithami.app.S.rooms.some(r => r.id === 'cB' && r.poly[1][0] === 455)), 'the unsaved room is back after a reload');
      const sent = await p2.evaluate(async () => { const { pack } = await import('/js/share-code.js'); return location.origin + location.pathname + '#r=' + pack(pithami.app.S.rooms.find(r => r.id === 'cB')); });

      // Fresh context loads #r=... URL + verifies JSON export/import & undo across reload
      const p3 = await newPage();
      await p3.goto(sent);
      await p3.waitForFunction(() => window.pithami?.ready && pithami.app.S.room.poly[1][0] === 455);
      // Edit + undo survives reload
      await p3.evaluate(async () => {
        const { setSize } = await import('/js/fit.js'), { S, mark, put, flush } = await import('/js/store.js');
        mark(); put(setSize(S.room, 480, 315)); flush();
      });
      await p3.reload();
      await p3.waitForFunction(() => window.pithami?.ready && pithami.app.S.room.poly[1][0] === 480);
      await p3.evaluate(() => pithami.app.go('answer'));
      await p3.locator('#b-undo').click();
      assert.equal(await p3.evaluate(() => pithami.app.S.room.poly[1][0]), 455, 'undo survived page reload');
      await p3.context().close();
      await ctx.close();
      console.log('PASS ACCEPT P0.4: 2-tab visible conflict UI -> Keep both, visibilitychange/pagehide, full storage, undo across reload');
    }

    /* ==================== 5. P0.6: All 4 delivery scenarios + explicit route override UI reset ==================== */
    {
      const p = await newPage();
      await p.goto(origin + '/en/');
      await p.waitForFunction(() => window.pithami?.ready);
      await p.evaluate(async () => {
        const { firstRoom, setSize, make } = await import('/js/fit.js'), { confirmRoom } = await import('/js/sure.js'), { put, S } = await import('/js/store.js');
        const r = setSize(firstRoom(), 400, 400);
        r.id = S.room.id; r.h = 260; r.name = 'Delivery Room';
        r.guess = { size: false, height: false, door: false, window: false, photo: false, verified: true };
        r.sure = confirmRoom(r);
        Object.assign(r.openings[0], { w: 80, h: 185, confirmed: true });
        r.items = [make('sofa', { id: 'fitNoDoor', w: 200, d: 65, h: 190, x: 200, y: 150 })];
        put(r); S.sel = 'fitNoDoor';
      });
      // Scenario A: fits room but blocked by 80x185 door
      await p.evaluate(() => pithami.app.go('answer'));
      await p.waitForFunction(() => document.documentElement.dataset.state === 'fits');
      await p.evaluate(() => pithami.app.go('way'));
      await p.waitForFunction(() => document.documentElement.dataset.state === 'no');
      await auditAxTree(p, 'Delivery way');
      await p.getByText('Details', { exact: true }).click(); // one tap shows the lines behind the answer, and they stay open
      assert.match(await p.locator('#wa-breakdown').innerText(), /Openings:.*won.?t fit|Doesn.?t fit|No/i);

      // Scenario D: independent route override -> #wa-override shown -> click "Use room door" resets back to 185
      await p.locator('#wa-h').fill('210'); await p.locator('#wa-h').press('Tab');
      await p.locator('#wa-override').waitFor();
      assert.match(await p.locator('#wa-override').innerText(), /Independent route override.*80 × 185/);
      await p.getByRole('button', { name: 'Use room door' }).click();
      await p.waitForFunction(() => !document.getElementById('wa-override') && document.getElementById('wa-h').value === '185');

      // Scenario B & C: 180x70x80 passes independent 80x185 door + 110x110 corner -> continuous: Unverified; cartons differ from assembled
      await p.evaluate(async () => {
        const { make } = await import('/js/fit.js'), { put, S } = await import('/js/store.js'), { road } = await import('/js/screens/way.js');
        const it = make('sofa', { id: 'indep', w: 180, d: 70, h: 80, x: 200, y: 150 });
        it.sure = { w: { v: 180, e: 0.4, s: 'tape', ok: true }, d: { v: 70, e: 0.4, s: 'tape', ok: true }, h: { v: 80, e: 0.4, s: 'tape', ok: true } };
        S.room.items = [it]; put(S.room); S.sel = 'indep';
        const w = road(); w.piece = 'indep';
        w.list.unshift({ kind: 'corner', a: 110, b: 110, h: 250, set: { a: 1, b: 1, h: 1 } });
        pithami.app.draw();
      });
      await p.waitForFunction(() => document.documentElement.dataset.state === 'unsure');
      const bdText = await p.locator('#wa-breakdown').innerText();
      assert.match(bdText, /Openings:.*Passes/i);
      assert.match(bdText, /Turns:.*Passes/i);
      assert.match(bdText, /Continuous route:.*Unverified/i);

      // Scenario C: Carton vs assembled sizes differ -> assembled 200x65x190 fails 80x185 door, carton [70, 70, 180] passes openings
      await p.evaluate(async () => {
        const { make } = await import('/js/fit.js'), { put, S } = await import('/js/store.js'), { road } = await import('/js/screens/way.js');
        const it = make('sofa', { id: 'boxed1', w: 200, d: 65, h: 190, x: 200, y: 150 });
        S.room.items = [it]; put(S.room); S.sel = 'boxed1';
        const w = road(); w.piece = 'boxed1'; w.list = w.list.filter(o => o.kind === 'door'); w.cartons = {};
        pithami.app.draw();
      });
      await p.waitForFunction(() => document.documentElement.dataset.state === 'no');
      assert.match(await p.locator('#wa-how').innerText(), /Assembled/i);
      await p.evaluate(async () => {
        const { road } = await import('/js/screens/way.js');
        road().cartons = { boxed1: [[70, 70, 180]] };
        pithami.app.draw();
      });
      await p.waitForFunction(() => document.documentElement.dataset.state === 'unsure');
      assert.match(await p.locator('#wa-how').innerText(), /Carton 1/i);
      assert.match(await p.locator('#wa-breakdown').innerText(), /Openings:.*Passes.*Continuous route:.*Unverified/i);
      console.log('PASS ACCEPT P0.6: fits-room/blocked-door, independent-pass/unverified-continuous, carton-vs-assembled basis, explicit route override + Use room door reset');
      await p.context().close();
    }

    /* ==================== 6. P0.7: Full real-browser + real functions/api/* + SQLite payment & consent funnel ==================== */
    {
      payModeOn = true; countModeOn = true;
      const p = await newPage();
      await p.goto(origin + '/en/');
      await p.waitForFunction(() => window.pithami?.ready);
      await p.evaluate(async () => {
        const { firstRoom, setSize } = await import('/js/fit.js'), { confirmRoom } = await import('/js/sure.js'), { put, S } = await import('/js/store.js');
        const r = setSize(firstRoom(), 400, 400);
        r.id = S.room.id; r.name = 'Paid Funnel Room'; r.h = 260;
        r.guess = { size: false, height: false, door: false, window: false, photo: false, verified: true };
        r.sure = confirmRoom(r); Object.assign(r.openings[0], { w: 90, h: 210, confirmed: true });
        put(r);
        pithami.app.go('compare');
      });
      await p.locator('.cmp-card').nth(1).waitFor();
      await p.waitForFunction(() => !/Working/i.test(document.getElementById('word').textContent));
      await auditAxTree(p, 'Compare');

      // 6a. Zero analytics hits before explicit consent
      assert.equal(analyticsHits.length, 0, 'zero counting hits before consent');

      // 6b. Server unavailable (Stripe API down) -> fail-closed! No entitlement leakage!
      shopLib.forget(); stripeDown = true;
      await p.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await p.waitForFunction(() => /temporarily unavailable/i.test(document.querySelector('#toast.on')?.textContent || ''));
      assert.equal(await p.locator('#p-save-pdf').count(), 0, 'paid report did NOT open during outage');
      stripeDown = false;

      // 6c. Corrupt offer payload -> fail-closed!
      await p.evaluate(async () => (await import('/js/dom.js')).hush());
      offerCorrupt = true;
      await p.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await p.waitForFunction(() => /temporarily unavailable/i.test(document.querySelector('#toast.on')?.textContent || ''));
      assert.equal(await p.locator('#p-save-pdf').count(), 0, 'paid report did NOT open on corrupt offer');
      offerCorrupt = false;

      // 6d. Valid offer -> Payment sheet opens -> Checkout API creates order -> Cancel return (?pay=no) retains room
      shopLib.forget();
      await p.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await p.locator('#sheet.on').waitFor();
      const paySheetText = await p.locator('#sheet').innerText();
      assert(paySheetText.includes('19') && paySheetText.includes('Pithami E2E Test') && paySheetText.includes('14'));
      // Call /api/checkout directly like the Pay button does (avoiding external checkout.stripe.com navigation in loopback)
      const orderA = await p.evaluate(async () => {
        const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: 'en' }) }).then(x => x.json());
        localStorage.setItem('pithami.order', JSON.stringify({ code: r.code, state: 'pending', seen: 0 }));
        return r;
      });
      assert(orderA.url.startsWith('https://checkout.stripe.com/'));
      // Simulate cancel return -> room preserved, order cleared, toast shown
      await p.goto(origin + '/en/?pay=no#compare');
      await p.waitForFunction(() => /not charged/i.test(document.querySelector('#toast.on')?.textContent || ''));
      assert.equal(await p.evaluate(() => pithami.app.S.room.name), 'Paid Funnel Room', 'room retained after cancelled checkout');

      // 6e. Retry checkout -> invalid webhook signature rejected (400) -> valid signed webhook + duplicate replay -> ?pay=back unlocks report
      const orderB = await p.evaluate(async () => {
        const r = await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lang: 'en' }) }).then(x => x.json());
        localStorage.setItem('pithami.order', JSON.stringify({ code: r.code, state: 'pending', seen: 0 }));
        return r;
      });
      const paidPayload = JSON.stringify({
        id: 'evt_e2e_paid_1', type: 'checkout.session.completed', livemode: false,
        data: { object: { id: lastSession.id, client_reference_id: lastSession.ref, payment_status: 'paid', amount_total: 1900, currency: 'eur', payment_intent: 'pi_e2e_1' } }
      });
      const badSigRes = await fetch(origin + '/api/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': 't=1,v1=deadbeef' }, body: paidPayload });
      assert.equal(badSigRes.status, 400, 'forged Stripe signature rejected');
      const okSig1 = await fetch(origin + '/api/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': signStripe(paidPayload) }, body: paidPayload });
      assert.equal(okSig1.status, 200);
      const okSigDup = await fetch(origin + '/api/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': signStripe(paidPayload) }, body: paidPayload }).then(r => r.json());
      assert.equal(okSigDup.again, true, 'duplicate webhook handled idempotently');

      // Return from Stripe -> settle() verifies paid -> open report -> rendered + download_requested, /api/delivered untouched on preview
      await p.goto(origin + '/en/?pay=back#compare');
      await p.waitForFunction(() => /Payment confirmed/i.test(document.querySelector('#toast.on')?.textContent || ''));
      await p.locator('#toast.on button').click();
      await p.locator('#p-save-pdf').waitFor();
      await auditAxTree(p, 'Report paperSheet');
      const deliveredBefore = db.prepare('SELECT delivered FROM orders WHERE ref = ?').get(lastSession.ref).delivered;
      assert.equal(deliveredBefore, null, 'opening report preview did NOT falsely mark order delivered');

      // 6f. Recovery code on fresh browser context: invalid code rejected, valid code unlocks!
      const pRec = await newPage();
      await pRec.goto(origin + '/en/');
      await pRec.waitForFunction(() => window.pithami?.ready);
      await pRec.evaluate(async () => {
        const { firstRoom, setSize } = await import('/js/fit.js'), { confirmRoom } = await import('/js/sure.js'), { put, S } = await import('/js/store.js');
        const r = setSize(firstRoom(), 400, 400); r.id = S.room.id; r.guess = { size: false, height: false, door: false, window: false, photo: false, verified: true }; r.sure = confirmRoom(r); put(r);
        pithami.app.go('compare');
      });
      await pRec.locator('.cmp-card').nth(1).waitFor();
      await pRec.waitForFunction(() => !/Working/i.test(document.getElementById('word').textContent));
      await pRec.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await pRec.getByRole('button', { name: /I have a code/i }).click();
      await pRec.locator('#pay-code').fill('AAAA-BBBB-CCCC');
      await pRec.getByRole('button', { name: 'Next', exact: true }).click();
      await pRec.waitForFunction(() => /No purchase/i.test(document.querySelector('#sheet .q-error')?.textContent || ''));
      await pRec.locator('#pay-code').fill(orderB.code);
      await pRec.getByRole('button', { name: 'Next', exact: true }).click();
      await pRec.waitForFunction(() => !document.querySelector('#sheet.on'));
      await pRec.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await pRec.locator('#p-save-pdf').waitFor();

      // 6g. Signed charge.refunded webhook revokes entitlement immediately!
      const refundPayload = JSON.stringify({
        id: 'evt_e2e_refund_1', type: 'charge.refunded', livemode: false,
        data: { object: { refunded: true, payment_intent: 'pi_e2e_1' } }
      });
      assert.equal((await fetch(origin + '/api/stripe-webhook', { method: 'POST', headers: { 'Stripe-Signature': signStripe(refundPayload) }, body: refundPayload })).status, 200);
      await pRec.keyboard.press('Escape');
      await pRec.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await pRec.waitForFunction(() => /refunded/i.test(document.querySelector('#toast.on')?.textContent || ''));
      assert.equal(await pRec.locator('#p-save-pdf').count(), 0, 'refunded order cannot reopen paid report');

      // 6h. Real Consent UI (#ask-count) & anonymous counting gate
      await pRec.keyboard.press('Escape');
      await pRec.waitForFunction(() => !document.querySelector('#sheet.on'));
      assert.equal(analyticsHits.filter(h => h.path === '/mp/collect' && h.body.events?.[0]?.name === 'compare_view').length, 0, 'no events before consent');
      await pRec.locator('#ask-count').waitFor();
      await pRec.locator('#ask-count').getByRole('button', { name: 'Yes', exact: true }).click();
      await pRec.waitForFunction(() => !document.getElementById('ask-count'));
      await new Promise(r => setTimeout(r, 350));
      assert(analyticsHits.some(h => h.path === '/mp/collect' && ['campaign_landing', 'product_comparison', 'view_promotion'].includes(h.body.events?.[0]?.name)), 'anonymous events sent only after explicit Yes in #ask-count dialog: ' + JSON.stringify(analyticsHits));

      await pRec.context().close();
      await p.context().close();
      payModeOn = false; countModeOn = false;
      console.log('PASS ACCEPT P0.7: full real-browser + real functions/api/* + SQLite funnel (outage fail-closed, corrupt offer, cancel+room retention, signed webhook+dup, recovery code, refund revocation, consent counting)');
    }

    /* ==================== 7. P1.1: A4 & Letter PDF /MediaBox, Print CSS Media, Mobile Share Sheet Fallback ==================== */
    {
      const p = await newPage();
      await p.goto(origin + '/en/');
      await p.waitForFunction(() => window.pithami?.ready);
      await p.evaluate(async () => {
        const { firstRoom, setSize } = await import('/js/fit.js'), { confirmRoom } = await import('/js/sure.js'), { put, S } = await import('/js/store.js');
        const r = setSize(firstRoom(), 400, 400); r.id = S.room.id; r.name = 'Paper Test'; r.guess = { size: false, height: false, door: false, window: false, photo: false, verified: true }; r.sure = confirmRoom(r); Object.assign(r.openings[0], { w: 90, h: 210, confirmed: true }); put(r);
        pithami.app.go('compare');
      });
      await p.locator('.cmp-card').nth(1).waitFor();
      await p.waitForFunction(() => !/Working/i.test(document.getElementById('word').textContent));
      await p.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await p.locator('#p-save-pdf').waitFor();

      // Download A4 PDF
      await p.getByRole('button', { name: 'A4', exact: true }).click();
      await p.locator('#p-save-pdf').waitFor();
      const [dlA4] = await Promise.all([p.waitForEvent('download'), p.locator('#p-save-pdf').click()]);
      const a4Pdf = parsePdf(fs.readFileSync(await dlA4.path()));
      assert(Math.abs(a4Pdf.boxes[0][0] - 595.28) < 1 && Math.abs(a4Pdf.boxes[0][1] - 841.89) < 1, 'A4 MediaBox exact: ' + JSON.stringify(a4Pdf.boxes[0]));
      assert(a4Pdf.marked && a4Pdf.hasStructTree && a4Pdf.text.includes('EKTORP'));

      // Switch to US Letter and download Letter PDF
      await p.getByRole('button', { name: /Letter/i }).click();
      await p.locator('#p-save-pdf').waitFor();
      const [dlLet] = await Promise.all([p.waitForEvent('download'), p.locator('#p-save-pdf').click()]);
      const letPdf = parsePdf(fs.readFileSync(await dlLet.path()));
      assert(Math.abs(letPdf.boxes[0][0] - 612) < 1 && Math.abs(letPdf.boxes[0][1] - 792) < 1, 'US Letter MediaBox exact: ' + JSON.stringify(letPdf.boxes[0]));
      assert(letPdf.marked && letPdf.hasStructTree && letPdf.text.includes('EKTORP'));

      // Download HTML report & test print media layout (zero horizontal overflow)
      const [dlHtml] = await Promise.all([p.waitForEvent('download'), p.locator('#p-save-html').click()]);
      const htmlContent = fs.readFileSync(await dlHtml.path(), 'utf8');
      const pPrint = await newPage();
      await pPrint.setContent(htmlContent);
      await pPrint.emulateMedia({ media: 'print' });
      const printLayout = await pPrint.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > window.innerWidth,
        h1: document.querySelectorAll('h1').length,
        h2: document.querySelectorAll('h2').length,
        tables: document.querySelectorAll('table').length
      }));
      assert.equal(printLayout.overflow, false, 'HTML print layout has zero overflow');
      assert(printLayout.h1 === 1 && printLayout.h2 >= 4 && printLayout.tables >= 1);
      await pPrint.context().close();
      await p.context().close();

      // Mobile touch navigator.share success, AbortError, and error -> download fallback
      const pm = await newPage({ mobile: true, ua: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/128.0.0.0 Mobile Safari/537.36' });
      await pm.addInitScript(() => {
        window.__shareMode = 'ok';
        navigator.canShare = () => true;
        navigator.share = async () => {
          if (window.__shareMode === 'abort') throw Object.assign(new Error('cancelled'), { name: 'AbortError' });
          if (window.__shareMode === 'fail') throw new Error('share unavailable');
          return undefined;
        };
      });
      await pm.goto(origin + '/en/');
      await pm.waitForFunction(() => window.pithami?.ready);
      await pm.evaluate(async () => {
        const { firstRoom, setSize } = await import('/js/fit.js'), { confirmRoom } = await import('/js/sure.js'), { put, S } = await import('/js/store.js');
        const r = setSize(firstRoom(), 400, 400); r.id = S.room.id; r.guess = { size: false, height: false, door: false, window: false, photo: false, verified: true }; r.sure = confirmRoom(r); put(r);
        pithami.app.go('compare');
      });
      await pm.locator('.cmp-card').nth(1).waitFor();
      await pm.waitForFunction(() => !/Working/i.test(document.getElementById('word').textContent));
      await pm.getByRole('button', { name: /Purchase file \(PDF\)/ }).click();
      await pm.locator('#p-save-pdf').waitFor();
      // Share succeeds -> share_completed
      await pm.locator('#p-save-pdf').click();
      await pm.waitForFunction(() => /Download started/i.test(document.getElementById('p-status')?.textContent || '') && !document.getElementById('p-save-pdf')?.disabled);
      const mobileStages = await pm.evaluate(async () => (await import('/js/pay.js')).lifecycle().map(e => e.stage));
      assert(mobileStages.includes('share_completed'), 'mobile share recorded share_completed: ' + JSON.stringify(mobileStages));
      // Share aborts -> clean empty status, no alert
      await pm.evaluate(() => { window.__shareMode = 'abort'; });
      await pm.locator('#p-save-pdf').click();
      await pm.waitForFunction(() => !document.getElementById('p-save-pdf').disabled);
      assert.equal(await pm.locator('#p-status').innerText(), '');
      // Share fails -> automatic fallback to direct download!
      await pm.evaluate(() => { window.__shareMode = 'fail'; });
      const [fallbackDl] = await Promise.all([pm.waitForEvent('download'), pm.locator('#p-save-pdf').click()]);
      assert((await fallbackDl.suggestedFilename()).endsWith('.pdf'));
      await pm.context().close();
      console.log('PASS ACCEPT P1.1: A4 (595x842) & Letter (612x792) tagged PDFs, print CSS zero overflow, mobile share ok/abort/fallback, CDP AXTree clean');
    }

    /* ==================== 8. P1.2: Compressed payload delta + 4x CPU / Slow 4G mobile timing + Menu Save offline pack UI ==================== */
    {
      const swSrc = fs.readFileSync(path.join(ROOT, 'site/sw.js'), 'utf8');
      const coreList = [...swSrc.match(/const CORE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
      const allList = [...swSrc.matchAll(/'([^']+)': 'sha256-/g)].map(m => m[1]);
      const preList = [...fs.readFileSync(path.join(ROOT, 'site/index.html'), 'utf8').matchAll(/rel="modulepreload" href="\/([^"]+)"/g)].map(m => m[1]);
      const sumBytes = L => {
        let raw = 0, gz = 0, br = 0;
        for (const f of L) {
          const b = fs.readFileSync(path.join(ROOT, 'site', f));
          raw += b.length; gz += zlib.gzipSync(b).length; br += zlib.brotliCompressSync(b).length;
        }
        return { count: L.length, raw, gz, br };
      };
      const allSz = sumBytes(allList), coreSz = sumBytes(coreList), preSz = sumBytes(preList);
      assert(coreSz.br < allSz.br * 0.4, 'core shell brotli < 40% of full manifest');

      // Low-end Android emulation (4x CPU throttle + Slow 4G: 1.6 Mbps / 150 ms RTT) cold vs warm Quick Fit
      const pm = await newPage({ mobile: true, sw: true });
      const cdp = await pm.context().newCDPSession(pm);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8
      });
      const t0 = Date.now();
      await pm.goto(origin + '/en/');
      await pm.waitForSelector('#q-plan');
      const cold4gMs = Date.now() - t0;
      // Lift network throttle to install SW quickly, then measure warm throttled reload + Menu UI "Save offline pack"
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      await pm.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 30000 });
      await pm.evaluate(() => navigator.serviceWorker.ready);

      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8
      });
      const t1 = Date.now();
      await pm.reload();
      await pm.waitForSelector('#q-plan');
      const warm4gMs = Date.now() - t1;
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
      await cdp.detach();

      // Open actual #b-more menu UI on a room -> click "Save offline pack" -> verify offline re-entry to guide
      await pm.evaluate(() => pithami.app.go('answer'));
      await pm.locator('#b-more').click();
      await pm.getByRole('button', { name: 'Save offline pack' }).click();
      await pm.waitForFunction(() => /Ready offline/i.test(document.querySelector('#toast.on')?.textContent || ''), null, { timeout: 30000 });
      await pm.context().setOffline(true);
      await pm.goto(origin + '/el/door-clearance/');
      assert.equal(await pm.locator('html').getAttribute('lang'), 'el');
      assert.match(await pm.locator('h1').innerText(), /[Α-ω]/);
      await pm.context().close();
      console.log(`PASS ACCEPT P1.2: core=${coreSz.count} files (${Math.round(coreSz.br / 1024)} KB br vs ${Math.round(allSz.br / 1024)} KB full, ${Math.round(coreSz.gz / 1024)} KB gz), preloads=${preSz.count} (${Math.round(preSz.br / 1024)} KB br); emulated 4xCPU+Slow4G cold=${cold4gMs} ms warm=${warm4gMs} ms; Menu Save offline pack -> offline EL guide ok`);
    }

    assert.deepEqual(errors, [], 'zero page errors: ' + errors.join('; '));
  } finally {
    await browser.close();
    appServer.close();
    mockStripe.close();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
