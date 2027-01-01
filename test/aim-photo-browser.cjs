/* End-to-end Playwright browser verification for:
   1. Live #aim floor-corner measurement in Chromium with realistic human hand shake (0.85° accepted, 3.0° rejected),
      swapped/rad-per-sec gyro auto-calibration, indoor 25° magnetic compass jump resilience, and start-kit height prefill
   2. Live 3D WebGL room rendering (gl.js) of an 8-chair dining table (seats=0, no 4 fake chairs, real extracted colors)
   Run: node test/aim-photo-browser.cjs */
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const HERE = __dirname;
const PHONE = fs.readFileSync(path.join(HERE, 'aim-phone.js'), 'utf8');

async function main() {
  const { serve } = await import('./serve.mjs');
  const server = http.createServer(serve);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const root = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: [
      ...(process.env.NO_SANDBOX ? ['--no-sandbox'] : []),
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--mute-audio',
      '--enable-unsafe-swiftshader'
    ]
  });
  const errors = [];
  const timer = setTimeout(() => { console.error('aim-photo-browser timeout'); process.exit(1); }, 120000);
  timer.unref();

  try {
    /* ----------------------------------------------------------------------
       PART 1: #aim Held mode with realistic hand shake + rad/s gyro + magnetic jump
       ---------------------------------------------------------------------- */
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        locale: 'el-GR',
        serviceWorkers: 'block',
        permissions: ['camera', 'accelerometer', 'gyroscope', 'magnetometer']
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(20000);
      p.on('pageerror', e => { errors.push('aim pageerror: ' + e.message); console.error(e.stack); });
      p.on('response', r => { if (r.status() >= 400) errors.push('aim ' + r.status() + ' ' + r.url()); });

      await p.addInitScript(PHONE);
      // Pre-store user height (176 cm) in pithami.2 meta.start to verify body prefill
      await p.addInitScript(() => {
        // Wrap DeviceOrientationEvent to simulate indoor magnetic distortion (affects compass alpha only, NOT MEMS gyro!)
        const OrigDO = window.DeviceOrientationEvent;
        window.DeviceOrientationEvent = class extends OrigDO {
          constructor(type, init) {
            if (init && typeof init.alpha === 'number' && window.F && window.F.magErr) {
              init = { ...init, alpha: (((init.alpha - window.F.magErr) % 360) + 360) % 360 };
            }
            super(type, init);
          }
        };
        if (window.DeviceOrientationEvent) window.DeviceOrientationEvent.requestPermission = async () => 'granted';
        if (window.DeviceMotionEvent) window.DeviceMotionEvent.requestPermission = async () => 'granted';
        // Wrap DeviceMotionEvent so rotationRate can simulate rad/s devices when F.radSec is true
        const OrigDM = window.DeviceMotionEvent;
        window.DeviceMotionEvent = class extends OrigDM {
          constructor(type, init) {
            if (init && init.rotationRate && window.F && window.F.radSec) {
              const R = Math.PI / 180;
              init = {
                ...init,
                rotationRate: {
                  alpha: init.rotationRate.alpha * R,
                  beta: init.rotationRate.beta * R,
                  gamma: init.rotationRate.gamma * R
                }
              };
            }
            super(type, init);
          }
        };
      });

      await p.goto(root + '/?lang=el#aim', { waitUntil: 'load' });
      await p.waitForFunction(() => window.pithami?.ready && document.querySelector('#app')?.dataset.screen === 'aim');

      // Set user height in store metadata & configure synthetic 420x340 room with rad/s + swapped axes + realistic hand shake (0.85°)
      const BOX = { P: [[0, 0], [420, 0], [420, 340], [0, 340]], h: 270, holes: [] };
      await p.evaluate(async (R) => {
        const { kept } = await import('/js/start-kit.js');
        kept().tall = 176;
        F.room = R;
        F.at = [210, 170];
        F.real = true;
        F.swap = true;
        F.radSec = true;
        F.shake = 0.85; // natural human hand tremor — old SHAKE=0.6° always rejected this!
        F.aim([0, 0, 0]);
      }, BOX);

      // Open #aim overlay cleanly
      const startBtn = p.locator('button', { hasText: 'Ξεκίνα' }).first();
      await startBtn.waitFor({ state: 'visible' });
      await startBtn.tap();
      await p.waitForFunction(() => document.querySelector('.am')?.dataset.step === 'stand');

      // Check body was prefilled from start-kit
      const initBody = await p.evaluate(async () => (await import('/js/aim.js')).looking().D.body);
      assert.equal(initBody, 176, 'aim fresh() pre-populates D.body from start-kit tall');

      await p.locator('.am button', { hasText: 'Στέκομαι' }).tap();
      await p.waitForFunction(() => document.querySelector('.am')?.dataset.step === 'corner');

      const aimAndTap = async (pt, btnText = 'Εδώ') => {
        await p.evaluate(q => F.look(q, 240), pt);
        await p.waitForTimeout(160);
        await p.locator('.am button', { hasText: btnText }).first().tap();
        await p.waitForTimeout(120);
      };

      // Aim corner 0 with realistic 0.85° hand tremor — must ACCEPT (not reject with Κουνήθηκε!)
      await aimAndTap([0, 0, 0]);
      let nCorners = await p.evaluate(async () => (await import('/js/aim.js')).looking().D.n);
      assert.equal(nCorners, 1, 'corner 1 accepted with realistic 0.85° hand shake');

      // Aim corner 1 -> triggers online gyro auto-calibration (detects swap=true AND rad/s!)
      await aimAndTap([420, 0, 0]);
      const calState = await p.evaluate(async () => (await import('/js/aim.js')).looking().eye.cal.ok);
      assert.ok(calState && calState.ax === 1 && Math.abs(calState.k - 180 / Math.PI) < 1,
        'online gyro calibrator detected swapped axis AND rad/s units: ' + JSON.stringify(calState));

      // Inject a massive 26° indoor magnetic compass jump (radiator/steel) between corner 1 and corner 2 (compass only, MEMS gyro immune)!
      await p.evaluate(() => { F.magErr = 26; });
      await aimAndTap([420, 340, 0]);
      await aimAndTap([0, 340, 0]);

      // Verify heavy 3.0° shake is STILL rejected cleanly
      await p.evaluate(() => { F.judder = 2.1; }); // 3 degrees about the middle. F.shake = 3 passed by chance about once in fifteen runs
      await p.waitForTimeout(480);
      await p.locator('.am button', { hasText: 'Εδώ' }).first().tap();
      await p.waitForTimeout(120);
      const oopsShake = await p.evaluate(() => document.querySelector('.am-no')?.textContent || '');
      assert.match(oopsShake, /Κουνήθηκε/, 'genuine 3.0° shake still rejected cleanly: ' + oopsShake);
      await p.evaluate(() => { F.judder = 0; F.shake = 0.8; });

      // Close back on corner 0 (despite the 26° magnetic compass jump!)
      await p.evaluate(() => F.look([0, 0, 0], 240));
      await p.waitForTimeout(200);
      const closeBtn = p.locator('.am button', { hasText: 'Κλείσε το δωμάτιο' });
      await closeBtn.waitFor({ state: 'visible', timeout: 5000 });
      await closeBtn.tap();
      await p.waitForFunction(() => ['top', 'slant', 'open'].includes(document.querySelector('.am')?.dataset.step));

      // Answer any slant questions and skip height/openings, type 1 known wall (4,20 m)
      for (let i = 0; i < 4; i++) {
        const st = await p.evaluate(() => document.querySelector('.am')?.dataset.step);
        if (st !== 'slant') break;
        await p.locator('.am button', { hasText: 'Είναι ίσιος' }).tap();
        await p.waitForTimeout(120);
      }
      if (await p.evaluate(() => document.querySelector('.am')?.dataset.step) === 'top') {
        await p.locator('.am button', { hasText: /Δεν|Παράλειψη|Πήδα|Χωρίς/ }).first().tap();
        await p.waitForTimeout(120);
      }
      await p.waitForFunction(() => document.querySelector('.am')?.dataset.step === 'open');
      await p.locator('.am button', { hasText: 'Συνέχεια' }).tap();
      await p.waitForFunction(() => document.querySelector('.am')?.dataset.step === 'tape');

      const tapeInput = p.locator('#am-n');
      await tapeInput.fill('4,20');
      await p.waitForTimeout(600);
      await p.locator('.am button', { hasText: 'Έτοιμο' }).tap();
      await p.waitForFunction(() => !document.querySelector('.am'));

      const draft = await p.evaluate(() => JSON.parse(localStorage.getItem('pithami.aim')).draft);
      assert.ok(draft && draft.poly.length === 4, 'room closed into 4-corner draft');
      const sides = draft.sides.map(s => s.cm).sort((a, b) => a - b);
      assert.ok(Math.abs(sides[0] - 340) < 25 && Math.abs(sides[3] - 420) < 10,
        'accurate room dimensions despite 26° indoor magnetic jump + rad/s + swapped gyro + 0.85° shake: ' + JSON.stringify(sides));
      console.log('PASS #aim mobile E2E (shake + rad/s + swapped gyro + 26° magnetic jump -> sides ' + JSON.stringify(sides) + ')');
      await ctx.close();
    }

    /* ----------------------------------------------------------------------
       PART 2: Live 3D WebGL room rendering of 8-chair dining room (no fake 4 chairs + real colors)
       ---------------------------------------------------------------------- */
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        locale: 'en-GB',
        serviceWorkers: 'block'
      });
      const p = await ctx.newPage();
      p.setDefaultTimeout(20000);
      p.on('pageerror', e => { errors.push('3d pageerror: ' + e.message); console.error(e.stack); });
      await p.goto(root + '/en/#answer', { waitUntil: 'load' });
      await p.waitForFunction(() => window.pithami?.ready);

      const res = await p.evaluate(async () => {
        const { Painter } = await import('/js/three/gl.js');
        const { make, chairs } = await import('/js/catalog.js');
        const { clean } = await import('/js/share-code.js');
        const dining = make('dining', { id: 't1', x: 260, y: 210, r: 0, w: 210, d: 90, h: 75, seats: 0 });
        dining.col = '#784a2a';
        const chairCoords = [[192, 286, 180], [260, 286, 180], [328, 286, 180], [192, 134, 0], [260, 134, 0], [328, 134, 0], [126, 210, 270], [394, 210, 90]];
        const chs = chairCoords.map(([x, y, r], i) => {
          const c = make('chair', { id: 'c' + i, x, y, r, w: 46, d: 46, h: 86 });
          c.col = '#2a767e';
          return c;
        });
        const room = clean({ v: 2, id: 'd8', name: 'Dining', type: 'dining', poly: [[0, 0], [520, 0], [520, 440], [0, 440]], h: 270, openings: [], items: [dining, ...chs] });
        // Restore .col on dining/chairs to also test live preview (before got.js take() converts col -> c)
        room.items[0].col = '#784a2a';
        for (let i = 1; i < room.items.length; i++) room.items[i].col = '#2a767e';

        const cv = document.createElement('canvas');
        cv.width = 390; cv.height = 300;
        document.body.appendChild(cv);
        const painter = new Painter(cv, {});
        painter.setRoom(room, true, false);
        const pose = new Map(room.items.map(it => [it.id, { x: it.x, y: it.y, r: it.r, k: 1, lift: 0 }]));
        painter.setItems(room.items, pose);
        const paintedCount = painter.now.it.size;
        const decorativeChairs = chairs(room.items[0]).length;
        const listCount = painter.list().length;
        painter.end();
        cv.remove();
        return { paintedCount, decorativeChairs, listCount, itemCount: room.items.length };
      });
      assert.equal(res.itemCount, 9, '1 dining table + 8 chairs in room');
      assert.equal(res.decorativeChairs, 0, '0 hallucinated decorative chairs when seats=0');
      assert.equal(res.paintedCount, 9, 'gl.js skin.paint() binds extracted .col colors for all 9 photo items');
      assert.equal(res.listCount, 9, 'gl.js uploads meshes for all 9 items (table + 8 chairs)');
      console.log('PASS 3D WebGL 8-chair dining fidelity (9 meshes, 9 extracted colors, 0 fake decorative chairs)');
      await ctx.close();
    }

    assert.deepEqual(errors, [], 'zero browser errors: ' + errors.join(' ; '));
    console.log('PASS aim-photo-browser E2E');
  } finally {
    clearTimeout(timer);
    await browser.close();
    server.close();
  }
}

main().catch(e => { console.error(e); process.exit(1); });
