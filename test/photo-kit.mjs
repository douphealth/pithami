/* The photo page under a finger, with real photos and what the real nets saw in them (pi6/data), but without running the nets: from the file to the result in a few seconds.
     const K = await kit(); const p = await K.open({ w, h, dark, lang }); await K.shot(p, 'hotel_room_0'); …; await p.end(); K.end()
   Own small server (port 8851 + SH), Chrome of phone.mjs. The camera and the coordinator's two words in app.js are put in on the way: the site itself is not changed. */
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import { fileURLToPath } from 'node:url'; import { note } from './snap-kit.mjs';
export const HERE = path.dirname(fileURLToPath(import.meta.url)), SITE = path.join(path.dirname(HERE), 'site'), DATA = process.env.PITHAMI_PHOTO_DATA || path.join(HERE, 'fixtures', 'photo') + path.sep, wait = ms => new Promise(r => setTimeout(r, ms));
const TYPE = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webmanifest: 'application/manifest+json', json: 'application/json' };
const readJson = p => fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : [];
const SHOTS = readJson(path.join(DATA, 'out/shots/items.json')), NYU = readJson(path.join(DATA, 'out/nyu/items.json'));
/* Minimal valid 1x1 JPEG bytes for portable permission-cleared synthetic fixtures (no developer-local temp paths). */
const MIN_JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
/* everything about one photo: { jpg, lab, dep, dw, dh, k, f35 } */
export function photo(id) {
  if (id === 'blank' || id === 'dark' || id === 'obstructed' || id === 'low_confidence') {
    const jpgPath = path.join(HERE, 'blank.jpg');
    const jpg = fs.existsSync(jpgPath) ? fs.readFileSync(jpgPath) : MIN_JPG;
    const labelVal = id === 'obstructed' ? 12 : 2;
    const depthVal = id === 'dark' ? 0.5 : id === 'low_confidence' ? 50 : 20;
    return { jpg, lab: Buffer.alloc(512 * 512, labelVal), dep: Buffer.from(new Float32Array(280 * 364).fill(depthVal).buffer), dw: 280, dh: 364, k: 1, f35: 26, synthetic: true };
  }
  const seen = f => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; /* what the finder of things saw */
  const s = SHOTS.find(t => t.id === id); if (s) return { box: seen(path.join(DATA, 'out/shots', id + '.dfs')), jpg: fs.readFileSync(path.join(DATA, 'out/shots', id + '.jpg')), lab: fs.readFileSync(path.join(DATA, 'out/shots', id + '.lab')), dep: fs.readFileSync(path.join(DATA, 'out/shots', id + '.dep')), dw: s.dw, dh: s.dh, k: 1, f35: 26, w: s.w, h: s.h };
  const n = NYU.find(t => t.id === id); if (n) return { box: seen(path.join(DATA, 'out/nyu', id + '.dfs')), jpg: fs.readFileSync(path.join(DATA, 'photos/nyu', id + '.jpg')), lab: fs.readFileSync(path.join(DATA, 'out/nyu', id + '.lab')), dep: fs.readFileSync(path.join(DATA, 'out/nyu', id + '.dav2')), dw: n.dav2[0], dh: n.dav2[1], k: 0.776, f35: 30 };
  throw new Error('no photo ' + id + ' (set PITHAMI_PHOTO_DATA for optional external datasets)');
}
/* MIX=1: the files that the other helpers have changed so far, over mine, to see that the parts fit together. Only read, never written. Whoever comes later in the list wins */
function mixed() {
  const PI = path.resolve(HERE, '../../..'), M = {}, main = path.join(PI, 'main/app/site'), same = (a, b) => fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b)), walk = (d, r, f) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(path.join(d, e.name), r + '/' + e.name, f) : f(path.join(d, e.name), r + '/' + e.name); };
  for (const who of (process.env.WHO || 'sheet,cam,things,real,walls').split(',')) { const d = path.join(PI, who, 'app/site'); if (fs.existsSync(d)) walk(d, '', (f, u) => { if (/\/(app|sw)\.js$|\.html$/.test(u) || same(f, path.join(main, u)) || same(f, path.join(SITE, u))) return; if (/^\/(js\/(view|photo-[a-z]+|words-got|words-snap|screens\/(got|snap))\.js|got\.css|snap\.css)$/.test(u)) { console.log('mine stays, ' + who + ' has another', u); return; } if (u === '/js/scale.js' && !/export (function|const) rescale/.test(fs.readFileSync(f, 'utf8'))) { console.log('scale.js of', who, 'has no rescale() yet: my stand-in stays'); return; } if (M[u]) console.log('two helpers changed', u, '→', who); M[u] = f; }); }
  delete M['/js/brain.js']; return M;
}
export async function kit(o = {}) {
  const MIX = process.env.MIX ? mixed() : {}; if (process.env.MIX) console.log('mixed in:', Object.keys(MIX).length, 'files');
  const port = 8851 + +(process.env.SH || 0), HEAD = {}; for (const l of fs.readFileSync(path.join(SITE, '_headers'), 'utf8').split(/\r?\n/)) if (/^\s/.test(l) && l.includes(':')) { const i = l.indexOf(':'); HEAD[l.slice(0, i).trim()] = l.slice(i + 1).trim(); } HEAD['Cache-Control'] = 'no-store';
  let now = null; const swap = {
    '/js/brain.js': () => fs.readFileSync(path.join(HERE, 'photo-brain.js')), '/js/screens/cam.js': () => MIX['/js/screens/cam.js'] || process.env.CAM ? null : "export const ready = Promise.resolve(); export function open(o) { window.camAsk = o; return {}; }" /* a camera that only remembers who asked: the test answers in its place */,
    '/js/app.js': () => { const s = fs.readFileSync(path.join(SITE, 'js/app.js'), 'utf8'); return /cam: 'cam'/.test(s) ? s : s.replace("got: 'got',", "got: 'got', cam: 'cam',").replace("'scan', 'got'])", "'scan', 'got', 'cam'])"); }, ...(o.swap || {}) };
  /* the line that the coordinator puts into snap-worker.js: the things of js/things.js instead of those of the names alone */
  if (MIX['/js/snap-worker.js'] && MIX['/js/things.js']) swap['/js/snap-worker.js'] = () => { const s = fs.readFileSync(MIX['/js/snap-worker.js'], 'utf8'); if (/things\.js/.test(s)) return s; const a = "if (!r.ok) return { ok: false, why: r.why };"; if (s.split(a).length !== 2) { console.log('snap-worker.js: no place for the things'); return s; } return "import { things as findThings } from './things.js';\n" + s.replace(a, a + " if (w.boxes) try { r.draft.items = findThings(w, r, w.boxes); } catch (e) { console.warn('things', e); }"); };
  const s = http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), send = (b, t) => r.writeHead(200, { ...HEAD, 'Content-Type': TYPE[t] || 'application/octet-stream' }).end(b); if (u === '/sw.js') { r.writeHead(404, HEAD).end(); return; } // no service worker: every visit is fresh
    if (u.startsWith('/data/now.') && now) { const e = u.split('.').pop(); send(e === 'json' ? JSON.stringify({ dw: now.dw, dh: now.dh, k: now.k, box: now.box }) : e === 'jpg' ? now.pic : now[e], e); return; } const w = swap[u] && swap[u](); if (w) { send(w, 'js'); return; }
    const f = MIX[u] || path.join(SITE, u.endsWith('/') ? u + 'index.html' : u); if (!MIX[u] && !f.startsWith(SITE)) { r.writeHead(404).end(); return; } fs.readFile(f, (e, b) => e ? r.writeHead(404, HEAD).end('no') : send(b, f.split('.').pop()));
  }); await new Promise(ok => s.listen(port, '127.0.0.1', ok)); process.env.PITHAMI = `http://127.0.0.1:${port}/`; const { phone } = await import('./phone.mjs');
  const K = {
    mixed: !!process.env.MIX, end() { s.close(); s.closeAllConnections(); }, use(id) { now = photo(id); now.pic = note(now.jpg, { f35: now.f35, w: 0, h: 0 }); return now; },
    async open(q = {}) { const p = await phone(q); await p.visit(process.env.PITHAMI + '?lang=' + (q.lang || 'el')); if (q.to !== false) { await p.js("window.pithami.app.go('snap')"); await p.until(() => p.js("return document.querySelector('#app').dataset.screen==='snap'&&!!document.querySelector('#sn-file')"), 8000); } return p; },
    /* chooses the photo as a person does and waits for the result page; → ms from the choice to the result */
    async shot(p, id, go = true) { K.use(id); const t = Date.now(); await p.js("const b=await (await fetch('/data/now.jpg')).blob(),f=new File([b],'room.jpg',{type:'image/jpeg'}),d=new DataTransfer();d.items.add(f);const i=document.querySelector('#sn-file');i.files=d.files;i.dispatchEvent(new Event('change'))"); if (!go) return 0; const ok = await p.until(async () => await p.screen() === 'got', 60000); if (!ok) throw new Error('no result for ' + id + ' at ' + await p.word()); const ms = Date.now() - t; /* the furniture comes a little after the room */ await p.until(() => K.peek(p, '()=>!D||!D.coming'), 25000); await wait(350); return ms; },
    peek: (p, f) => p.js(`const m=await import('./js/screens/got.js'),{D,R}=m.peek(),A=window.pithami.app;return (${f})()`)
  }; return K;
}
