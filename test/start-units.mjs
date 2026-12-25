/* node start-units.mjs : feet and inches, against sizes worked out by hand (1 foot = 30.48 cm, 1 inch = 2.54 cm). Also what must NOT be read as feet. */
import { feet, inches, readFeet, setUnit, guessUnit, squareFeet } from '../site/js/units.js'; import { readSize, metres, setLang } from '../site/js/words.js';
let bad = 0; const near = (a, b) => a === b || a !== null && b !== null && Math.abs(a - b) < 0.02 || Number.isNaN(a) && Number.isNaN(b), eq = (what, a, b) => { if (!near(a, b)) { bad++; console.log('WRONG', what, a, 'not', b); } };
/* written out: the same in both settings */
const NAMED = [["13'9\"", 419.1], ['13′ 9″', 419.1], ["13' 9", 419.1], ['13 ft 9 in', 419.1], ['13ft', 396.24], ["10'", 304.8], ['13 feet 9 inches', 419.1], ['84"', 213.36], ['84 in', 213.36], ["12'6.5\"", 382.27], ["13''", 33.02]];
/* typed on the number pad with feet chosen */
const PAD = [['13', 396.24], ['9', 274.32], ['13.9', 419.1], ['13,9', 419.1], ['13.10', 421.64], ['13.11', 424.18], ['13.75', 419.1], ['13.50', 411.48], ['13.05', 408.94], ['13.', 396.24], ['13.0', 396.24], ['13 9', 419.1], ['139', 419.1], ['1310', 421.64], ['1311', 424.18], ['910', 299.72], ['96', 289.56], ['110', 335.28], ['120', 365.76]];
/* metres stay metres, whatever is chosen */
const METRIC = ['420 cm', '4.2 m', '4m20', '420 εκ', '4,20 μ.'];
for (const u of ['m', 'ft']) { setUnit(u); for (const [s, v] of NAMED) if (u === 'ft' || /"|″|ft|feet|in|''/.test(s)) eq(u + ' ' + s, readFeet(s, true), v); for (const s of METRIC) eq(u + ' ' + s, readFeet(s, true), null); }
setUnit('ft'); for (const [s, v] of PAD) eq('pad ' + s, readFeet(s, true), v); eq('a piece stays in cm', readFeet('84', false), null); eq('nonsense', readFeet('abc', true), NaN); eq('empty', readFeet('', true), null);
setUnit('m'); for (const s of ['4', '4.2', "4'20", '420', '4 20']) eq('metres ' + s, readFeet(s, true), null); for (const [s, v] of [['4,20', 420], ["4'20", 420], ['13', 1300], ['13 ft 9 in', 419.1], ['84"', 213.36]]) eq('readSize ' + s, readSize(s, true), v);
/* there and back: every whole inch that is shown is read again as the same inch */
setUnit('ft'); for (let n = 40; n < 590; n++) { const s = feet(n * 2.54); eq('back ' + s, readFeet(s, true), n * 2.54); eq('through words.js ' + s, readSize(metres(n * 2.54), true), n * 2.54); } setUnit('m'); setLang('en'); if (metres(420) !== '4.20') { bad++; console.log('metres changed', metres(420)); }
for (const [l, u] of [['en-US', 'ft'], ['en-GB', 'm'], ['el-GR', 'm'], ['es-US', 'ft'], ['en', 'm'], ['', 'm'], [undefined, 'm']]) if (guessUnit(l) !== u) { bad++; console.log('guess', l); } if (squareFeet(92903.04) !== 100) { bad++; console.log('square feet'); }
/* short lengths: by hand 136 / 2.54 = 53.5, 118 / 2.54 = 46.5, 200 / 2.54 = 78.7 */
for (const [cm, way, s] of [[136, Math.floor, '4′ 5″'], [136, Math.round, '4′ 6″'], [118, Math.ceil, '3′ 11″'], [200, Math.floor, '6′ 6″'], [20, Math.round, '8″'], [0, Math.round, '0″'], [30.48, Math.floor, '1′ 0″'], [30.48, Math.ceil, '1′ 0″'], [1, Math.ceil, '1″'], [390, Math.round, '12′ 10″']]) if (inches(cm, way) !== s) { bad++; console.log('WRONG inches', cm, inches(cm, way), 'not', s); }
console.log(bad ? bad + ' wrong' : 'all right'); process.exitCode = bad ? 1 : 0;
