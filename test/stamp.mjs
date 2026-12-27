/* node stamp.mjs [--check]  : before every release. Writes the list of files with their fingerprints and the version into sw.js,
   and the list of modules that the first screens need into index.html. --check only says whether both are up to date. */
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site'), check = process.argv.includes('--check'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (d = '') => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + e.name + '/') : [d + e.name]).sort();
/* everything app.js needs at once: these are asked for together, not one after the other */
const seen = new Set(), follow = f => { if (seen.has(f)) return; seen.add(f); for (const m of read(f).matchAll(/^\s*(?:import|export)\s[^;]*?from\s*'(\.[^']+)'|^import\s*'(\.[^']+)'/gm)) follow(path.posix.join(path.posix.dirname(f), m[1] || m[2])); }; follow('js/app.js');
import {generate} from './site-pages.mjs';
import {modelFiles} from '../site/js/model-integrity.js';
const digest = (v,enc='hex') => crypto.createHash('sha256').update(v).digest(enc);
for (const [f,hash] of Object.entries(modelFiles))
  if (digest(fs.readFileSync(path.join(ROOT,f))) !== hash) throw Error('Missing or changed model: '+f);
const mods = [...seen].filter(f=>f!=='js/app.js').map(f=>'<link rel="modulepreload" href="/'+f+'">').join('\n');
const pages = generate(read('../test/shell.html').replace('<!-- modules -->',mods));
const keys = walk().filter(f=> !/^(?:_headers|sw\.js|share\.jpg|robots\.txt|sitemap\.xml|see\/)|\.(?:html|json)$/.test(f));
const sri = v => 'sha256-'+digest(v,'base64');
const entries = keys.map(f=>[f,sri(fs.readFileSync(path.join(ROOT,f)))]);
const worker = read('sw.js').replace(/const V = '[^']*'/,"const V = 'VERSION'").replace(/FILES = \{[\s\S]*?\n\}/,'FILES = TABLE');
const V = 'pithami2-'+digest(JSON.stringify([worker,pages,entries])).slice(0,10);
for (const f of Object.keys(pages)) if (f.endsWith('.html')) {
  pages[f] = pages[f].replace('</head>','<meta name="version" content="'+V+'">\n</head>');
  entries.push([f,sri(pages[f])]);
}
pages['sw.js']=worker.replace("'VERSION'","'"+V+"'").replace('FILES = TABLE','FILES = {\n'+entries.map(([key,h])=>"  '"+key+"': '"+h+"'").join(',\n')+'\n}');
for (const [name,text] of Object.entries(pages)) {
  const file=path.join(ROOT,name);
  if (fs.existsSync(file) && read(name)===text) continue;
  if (check) throw Error('Stale '+name);
  fs.mkdirSync(path.dirname(file),{recursive:true}); fs.writeFileSync(file,text);
}
console.log(V,entries.length,'offline assets,',seen.size,'initial modules,',Object.keys(modelFiles).length,'on-demand files');
