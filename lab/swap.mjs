// node swap.mjs file.json : exact replacements in my own files. [{ file, a, b, all }] ; says what was not found
import fs from 'node:fs'; const HERE = new URL('.', import.meta.url).pathname.slice(1), L = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')); let bad = 0;
for (const { file, a, b, all } of L) { const f = HERE + '../app/' + file, s = fs.readFileSync(f, 'utf8'), n = s.split(a).length - 1; if (!n || n > 1 && !all) { bad++; console.log('NOT DONE', file, n + ' times:', a.slice(0, 80)); continue; } fs.writeFileSync(f, s.split(a).join(b)); }
console.log(L.length - bad + ' of ' + L.length + ' done');
