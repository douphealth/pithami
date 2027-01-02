/* node test/live-smoke.cjs [address]   : after every release. Reads the live site as a signed-out visitor and changes nothing there.
   Every file is the one of this commit, payments are off, the large model is whole, and one piece of furniture is really checked in both languages. */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto');
const ROOT = (process.argv[2] || 'https://pithami.pages.dev').replace(/\/$/, ''), SITE = path.join(__dirname, '../site'), sw = fs.readFileSync(path.join(SITE, 'sw.js'), 'utf8');
const V = sw.match(/const V = '([^']+)'/)[1], FILES = [...sw.matchAll(/^\s+'([^']+)': '(sha256-[^']+)'/gm)].map(m => [m[1], m[2]]);
const wait = ms => new Promise(r => setTimeout(r, ms)), head = { 'user-agent': 'release-check/1.0' };
/* a network that stumbles once is no fault of the release; a wrong answer is */
async function get(p, o = {}) { for (let i = 0; ; i++) { try { const r = await fetch(ROOT + p, { ...o, headers: { ...head, ...o.headers }, signal: AbortSignal.timeout(60000) }); if (r.status < 500 || i > 2) return r; } catch (e) { if (i > 2) throw e; } await wait(1500 * (i + 1)); } }
async function each(list, n, f) { const L = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (L.length) await f(L.shift()); })); }

(async () => {
  const live = await (await get('/sw.js')).text(); assert(live.includes(`'${V}'`), 'the live version is not ' + V); assert(FILES.length > 100, 'the list of files was not read');
  const bad = []; await each(FILES, 12, async ([f, want]) => {
    const r = await get('/' + f.replace(/(^|\/)index\.html$/, '$1')), got = 'sha256-' + createHash('sha256').update(Buffer.from(await r.arrayBuffer())).digest('base64'); if (r.status !== 200 || got !== want) bad.push(f + ' ' + r.status); });
  assert.deepEqual(bad, [], 'files that are not those of this commit'); console.log('files', FILES.length, 'as in', V);

  const o = await get('/api/offer'); assert.equal(o.status, 200); assert.match(o.headers.get('content-type') || '', /json/); const offer = await o.json(); assert.equal(offer.enabled, false, 'payments must stay off'); console.log('offer', JSON.stringify(offer));

  const { PARTS, BYTES } = await import('../site/js/big-files.js'); let sum = 0; await each(PARTS, 8, async ([f, bytes]) => {
    const r = await get('/' + f, { headers: { range: 'bytes=0-15', 'accept-encoding': 'identity' } }), part = r.headers.get('content-range'), n = part ? +part.split('/')[1] : +r.headers.get('content-length'); await r.body?.cancel(); if (![200, 206].includes(r.status) || /html/.test(r.headers.get('content-type') || '') || n !== bytes) bad.push(`${f} ${r.status} ${n}/${bytes}`); else sum += n; });
  assert.deepEqual(bad, [], 'parts of the large model'); assert.equal(sum, BYTES); console.log('large model', PARTS.length, 'parts,', sum, 'bytes');

  const { chromium } = require('playwright'), b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: process.env.NO_SANDBOX ? ['--no-sandbox'] : [] });
  try { await Promise.all([['el', 390, 780], ['en', 1280, 800]].map(async ([lang, width, height]) => {
    const c = await b.newContext({ viewport: { width, height }, locale: lang === 'el' ? 'el-GR' : 'en-GB' }), p = await c.newPage(), errors = []; p.on('pageerror', e => errors.push(e.message));
    await p.goto(`${ROOT}/${lang}/`); await p.waitForFunction(() => window.pithami?.ready); assert.equal(await p.getAttribute('html', 'lang'), lang);
    await p.locator('#b-fit').click(); await p.fill('#q-W', '420'); await p.fill('#q-D', '340'); await p.locator('.q-edit .main').click(); await p.locator('#q-result').waitFor(); assert.match(await p.locator('#q-result').innerText(), lang === 'el' ? /χωρ|Χωρ/ : /fit/i, 'an answer is given');
    await p.locator('#b-door').click(); await p.waitForFunction(() => pithami.app.S.screen === 'way'); const kept = () => p.evaluate(() => pithami.app.S.rooms.map(r => [r.poly[2], r.items.length]));
    const want = [[[420, 340], 1]]; assert.deepEqual(await kept(), want); await p.reload(); await p.waitForFunction(() => window.pithami?.ready); assert.deepEqual(await kept(), want, 'the room is there after a reload');
    for (let i = 0; !await p.evaluate(async () => (await import('/js/install.js')).offline()); i++) { assert(i < 60, 'not ready without internet'); await wait(1000); } await c.setOffline(true); await p.reload(); await p.waitForFunction(() => window.pithami?.ready); assert.deepEqual(await kept(), want, 'the room is there without internet');
    assert.deepEqual(errors, [], lang); await c.close(); console.log(lang, width + ' px: opens, checks a sofa, keeps the room, works without internet'); })); } finally { await b.close(); }
  console.log('LIVE SMOKE OK', V);
})().catch(e => { console.error(e); process.exit(1); });
