/* node stamp.mjs [--check]  : before every release. Writes the complete SRI manifest (FILES),
   the small atomic core shell (CORE), and the version into sw.js, plus the startup modulepreload
   list into index.html / el/index.html / en/index.html. --check verifies both are up to date. */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site'), check = process.argv.includes('--check'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (d = '') => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]).sort();
const graph = entries => {
  const s = new Set();
  const follow = f => {
    if (s.has(f) || !fs.existsSync(path.join(ROOT, f))) return;
    s.add(f);
    for (const m of read(f).matchAll(/^\s*(?:import|export)\s[^;]*?from\s*'(\.[^']+)'|^import\s*'(\.[^']+)'/gm))
      follow(path.posix.join(path.posix.dirname(f), m[1] || m[2]));
  };
  for (const e of entries) follow(e);
  return s;
};
/* Startup preloads: ONLY what app.js statically imports for Quick Fit / boot. Low priority: on a slow line the styles come first, so the first picture does not wait for the scripts. */
const seen = graph(['js/app.js']);
/* What is fetched quietly after the first screen is there: the plan, the way in, the menu, the scan page, the comparison. The photo screen is not among them: most people never open it. */
const next = [...graph(['js/plan.js', 'js/screens/answer.js', 'js/engine.js', 'js/screens/way.js', 'js/screens/menu.js', 'js/screens/size.js', 'js/screens/capture.js', 'js/screens/pick.js', 'js/screens/compare.js'])].filter(f => !seen.has(f)), late = [...graph(['js/screens/snap.js'])].filter(f => !seen.has(f) && !next.includes(f)), NEXT = 'js/next.js';
const nextText = "/* Written by test/stamp.mjs: what the screens after the first one need, in the order in which people reach them. */\nexport const NEXT = [\n" + next.map(f => "  '" + f + "'").join(',\n') + "\n];\n/* What the photo screen needs besides: fetched when somebody opens the scan page, one step before it. */\nexport const LATE = [\n" + late.map(f => "  '" + f + "'").join(',\n') + "\n];\n";
if (check && read(NEXT) !== nextText) { console.log('NOT up to date: run stamp.mjs'); process.exit(1); }
if (!check) fs.writeFileSync(path.join(ROOT, NEXT), nextText);
const LINKS = /(?:<link rel="modulepreload"(?: fetchpriority="low")? href="[^"]*">\r?\n?)+/, PAGES = ['index.html', 'el/index.html', 'en/index.html'].filter(f => fs.existsSync(path.join(ROOT, f)) && LINKS.test(read(f))), html = {}; if (!PAGES.includes('index.html')) throw new Error('index.html has no list of modules');
for (const f of PAGES) html[f] = read(f).replace(LINKS, () => [...seen].filter(q => q !== 'js/app.js').map(q => '<link rel="modulepreload" fetchpriority="low" href="/' + q + '">').join('\n') + '\n').replace(/<meta name="version" content="[^"]*">\r?\n/, '');
const hash = b => 'sha256-' + crypto.createHash('sha256').update(b).digest('base64'), files = walk().filter(f => !PAGES.includes(f) && !/^(_headers|_redirects|sw\.js|404\.html|404\.css|share\.jpg|robots\.txt|sitemap\.xml)$|\.json$|^see\/|^shots\/|^js\/vendor\/ort\/ort-gpu/.test(f)), list = files.map(f => [f, hash(fs.readFileSync(path.join(ROOT, f)))]);
const V = 'pithami2-' + crypto.createHash('sha256').update(JSON.stringify(html) + JSON.stringify(list)).digest('hex').slice(0, 10); for (const f of PAGES) { html[f] = html[f].replace('<link rel="manifest"', () => '<meta name="version" content="' + V + '">\n<link rel="manifest"'); list.push([f, hash(html[f])]); } list.sort((a, b) => a[0] < b[0] ? -1 : 1);
if (!files.length || !fs.existsSync(path.join(ROOT, '404.html'))) throw new Error('404.html is missing: without it the host answers every wrong address with the first page');
const allSet = new Set(list.map(([f]) => f));
/* Atomic core shell: entry shells + Quick Fit + core planner/delivery/compare/capture/report.
   Guides, 3D/WebGL, AI/ONNX/photo/trace/scan-heavy files lazy-cache with SRI or install via offline packs. */
const coreJs = graph([
  'js/boot.js', 'js/app.js', 'js/engine.js', 'js/engine-worker.js',
  'js/screens/size.js', 'js/screens/openings.js', 'js/screens/pick.js', 'js/screens/answer.js',
  'js/screens/way.js', 'js/screens/compare.js', 'js/screens/capture.js', 'js/screens/menu.js',
  'js/screens/rooms.js', 'js/screens/doubt.js', 'js/report.js', 'js/print.js', 'js/pay.js', 'js/home-board.js'
]);
const coreStatic = [
  ...PAGES, 'app.css', 'quick-fit.css', 'land.css', 'pic/sofa-s.webp', 'pic/bed-s.webp', 'pic/desk-s.webp', 'pic/wardrobe-s.webp', 'start.css', 'more.css', 'way.css', 'letter.css',
  'app.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-mask.png'
];
const coreList = [...new Set([...coreStatic, ...coreJs])].filter(f => allSet.has(f)).sort();
const sw = read('sw.js')
  .replace(/const V = '[^']*'/, "const V = '" + V + "'")
  .replace(/FILES = \{[\s\S]*?\n\}/, () => 'FILES = {\n' + list.map(([f, h]) => "  '" + f + "': '" + h + "'").join(',\n') + '\n}')
  .replace(/const CORE = \[[\s\S]*?\];/, () => 'const CORE = [\n' + coreList.map(f => "  '" + f + "'").join(',\n') + '\n];');
const same = PAGES.every(f => html[f] === read(f)) && sw === read('sw.js');
if (check) { console.log(same ? 'up to date ' + V : 'NOT up to date: run stamp.mjs'); process.exit(same ? 0 : 1); }
for (const f of PAGES) fs.writeFileSync(path.join(ROOT, f), html[f]); fs.writeFileSync(path.join(ROOT, 'sw.js'), sw);
const bytes = L => L.reduce((s, f) => s + fs.statSync(path.join(ROOT, f)).size, 0);
console.log(V, list.length, 'manifest files,', coreList.length, 'core shell (' + Math.round(bytes(coreList) / 1024) + ' KB),', seen.size, 'startup preloads (' + Math.round(bytes([...seen]) / 1024) + ' KB),', PAGES.join(' '));
