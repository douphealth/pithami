/* The made-up photos with their true box on one sheet, to look at: node snap-sheet.mjs <set> <from> <how many> */
import path from 'node:path'; import { list, read, truth, draw, sheet, SHOTS } from './snap-lib.mjs';
const [set = 'a', from = 0, n = 30] = process.argv.slice(2), L = list(set).slice(+from, +from + +n).map(s => draw(read(s.file), truth(s).q, [255, 40, 200], 2)); sheet(path.join(SHOTS, 'sheet-' + set + '.jpg'), L, 6, 320, 320);
