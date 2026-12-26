// Direct Upload for the existing Pithami project. No production mode.
// No credentials are read by this script. Wrangler manages its own login.
import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readdirSync,readFileSync,statSync } from 'node:fs';
import { expected,intact } from '../site/js/model-integrity.js';
const root=fileURLToPath(new URL('../',import.meta.url));
process.chdir(root);
function fail(reason) { console.error(reason); process.exit(1); }
const check=process.argv[2]==='--check';
if (process.argv.length>2 && (!check || process.argv.length>3)) fail('Usage: node tools/preview.mjs [--check]');
const version=readFileSync('site/index.html','utf8').match(/name="version" content="pithami2-([0-9a-f]{10})"/)?.[1];
if (!version) fail('Missing site release stamp.');
const stamp=spawnSync(process.execPath,['test/stamp.mjs','--check'],{stdio:'inherit'});
if (stamp.status!==0) fail('The site and its offline version disagree. Check the extracted files.');
const files=readdirSync('site',{recursive:true,withFileTypes:true});
for (const f of files) {
  const path=(f.parentPath || f.path)+'/'+f.name;
  if (f.isSymbolicLink() || f.name.startsWith('.') || /^(?:_worker\.js|node_modules)$/i.test(f.name)) fail('Unexpected entry '+path);
  if (f.isFile() && statSync(path).size>25*1024*1024) fail('File exceeds the Pages size limit '+path);
}
for (const name of Object.keys(expected)) {
  if (!await intact(name,readFileSync('site/'+name))) fail('Damaged model file '+name);
}
console.log('Verified the application and all on-device models.');
if (check) process.exit(0);
const cli=(args,capture=false)=>{
  const exe=['--yes','wrangler@4.177.0',...args],win=process.platform==='win32';
  // All arguments are constants or hex. Use the Windows command processor for npx.cmd only.
  const r=spawnSync(win?'cmd.exe':'npx',win?['/d','/c','npx',...exe]:exe,{
    stdio:['inherit',capture?'pipe':'inherit','inherit'],encoding:'utf8',
    env:{...process.env,WRANGLER_SEND_METRICS:'false'}
  });
  if (r.status!==0) fail('Wrangler stopped. Sign in with npx wrangler@4.177.0 login and check Pages access.');
  return r.stdout;
};
const result=cli(['pages','project','list','--json'],true);
let projects;
try { projects=JSON.parse(result); } catch { fail('Unable to verify the existing Pages project. Nothing was uploaded.'); }
if (!Array.isArray(projects) || !projects.some(p=>p['Project Name']==='pithami' &&
    p['Git Provider']==='No' && String(p['Project Domains']).split(/,\s*/).includes('pithami.pages.dev'))) {
  fail('This account does not list the pithami.pages.dev Direct Upload project. Nothing was uploaded.');
}
const branch='measure-'+version+'-'+randomBytes(6).toString('hex');
console.log('Starting a new preview for pithami on '+branch);
cli(['pages','deploy','site','--project-name=pithami','--branch='+branch]);
