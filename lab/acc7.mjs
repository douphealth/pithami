// the 42 measured photos through version 7, three parts at a time, then the table beside version 6
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const SP = 'C:/Users/Papal/AppData/Local/Temp/claude/s/185934820796/scratchpad/', LAB = SP + 'pi6/main/lab/', SITE = SP + 'pi7/main/app/site', left = [...Array(12).keys()], one = async () => { while (left.length) { const i = left.shift(); await new Promise(r => { const c = spawn(process.execPath, [LAB + 'accept.mjs', SITE, 'v7full', i + '/12', '48'], { stdio: 'ignore' }), k = setTimeout(() => c.kill(), 130000); c.on('close', () => { clearTimeout(k); r(); }); }); console.log('part', i, 'done'); } };
await Promise.all([one(), one(), one()]);
const s = fs.readFileSync(LAB + 'acc-sum.mjs', 'utf8').replaceAll('v6full', 'v7full').replaceAll('v5full', 'v6full'); fs.writeFileSync(LAB + 'acc-sum7.mjs', s); const c = spawn(process.execPath, [LAB + 'acc-sum7.mjs'], { stdio: 'inherit' }); c.on('close', () => process.exit());
