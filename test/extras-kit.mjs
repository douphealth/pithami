/* Shared by the browser tests of the extras. CDP = path of the browser driver. The test server must run on 8887. */
import { pathToFileURL } from 'node:url';
const D = await import(pathToFileURL(process.env.CDP || 'C:/Users/Papal/AppData/Local/Temp/claude/s/185934820796/scratchpad/sm-tools/cdp.mjs').href);
export const wait = ms => new Promise(r => setTimeout(r, ms)), BASE = process.env.EXTRAS || 'http://127.0.0.1:8887/';
let fails = 0; export const ok = (c, s) => { console.log((c ? '  ok   ' : '  FAIL ') + s); if (!c) fails++; }; export const done = () => { console.log(fails ? fails + ' FAILED' : 'PASS'); process.exitCode = fails ? 1 : 0; };
export async function page(o, q) {
  const p = await D.open({ width: 390, height: 780, dpr: 2, ...(process.env.CHROME_PORT ? { port: +process.env.CHROME_PORT } : {}), ...o }); p.bad = () => p.errors.filter(e => !/favicon/.test(String(e)));
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: o.dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: o.reduced ? 'reduce' : 'no-preference' }] });
  await p.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); if (o.slow) await p.send('Emulation.setCPUThrottlingRate', { rate: o.slow });
  const T = (type, pts) => p.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id, radiusX: 8, radiusY: 8, force: 1 })) });
  p.touch = T; p.tap = async (x, y) => { await T('touchStart', [[x, y]]); await wait(30); await T('touchEnd', []); };
  p.drag = async (a, b, n = 12, ms = 12) => { await T('touchStart', [a]); for (let i = 1; i <= n; i++) { await T('touchMove', [[a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]]); await wait(ms); } await T('touchEnd', []); };
  p.pinch = async (a, b, c, d, n = 12) => { await T('touchStart', [a]); await T('touchStart', [a, b]); for (let i = 1; i <= n; i++) { const f = (u, v) => [u[0] + (v[0] - u[0]) * i / n, u[1] + (v[1] - u[1]) * i / n]; await T('touchMove', [f(a, c), f(b, d)]); await wait(12); } await T('touchEnd', []); };
  p.until = async (code, ms = 40000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await p.js(code); if (v) return v; await wait(60); } return v; };
  if (q !== undefined) { await p.goto(BASE + '?' + q, 500); await p.until('return !!window.T', 20000).catch(() => 0); } return p; // on a busy computer the test page needs longer
}
