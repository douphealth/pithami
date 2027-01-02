/* What shops write, in two languages: the numbers land where they belong, and what is not there stays empty. The texts are made up after the way shops write. */
import assert from 'node:assert/strict';
import { readProduct as R } from '../site/js/product-read.js';
const d = (s, u) => R(s, u).dims;
assert.deepEqual(d('3-seat sofa\nWidth: 228 cm\nDepth: 95 cm\nHeight: 83 cm\nSeat height: 45 cm\nSeat depth: 60 cm'), [228, 95, 83]);
assert.deepEqual(d('Seat height: 45 cm, Height 83 cm, width 228 cm, depth 95 cm'), [228, 95, 83]);
assert.deepEqual(d('Καναπές τριθέσιος\nΠλάτος: 228 εκ.\nΒάθος: 95,5 εκ.\nΎψος: 83 εκ.\nΎψος καθίσματος: 45 εκ.'), [228, 95.5, 83]);
assert.deepEqual(d('ΚΑΝΑΠΕΣ ΓΩΝΙΑΚΟΣ Υ83 x Π228 x Β95 εκ.'), [228, 95, 83]);
assert.deepEqual(d('Sofa W228 x D95 x H83 cm'), [228, 95, 83]);
assert.deepEqual(d('Wardrobe 117 (W) x 50 (D) x 190 (H) cm'), [117, 50, 190]);
assert.deepEqual(d('Ντουλάπα Πλάτος (cm): 117 Βάθος (cm): 50 Ύψος (cm): 190'), [117, 50, 190]);
assert.deepEqual(d('Wardrobe 1170 x 500 x 1900 mm'), [117, 50, 190]); assert.deepEqual(d('Width 2.28 m Depth 0.95 m Height 0.83 m'), [228, 95, 83]);
assert.deepEqual(d('Width 90" Depth 38" Height 33"'), [228.6, 96.5, 83.8]); assert.deepEqual(d('Sofa 90 x 38 x 33', 'in'), [228.6, 96.5, 83.8]);
{ const q = R('BILLY βιβλιοθήκη, 80x28x202 εκ.'); assert.deepEqual([q.dims, q.order, q.kind, q.name], [[80, 28, 202], true, 'bookcase', 'BILLY βιβλιοθήκη']); }
/* a length beside a width */
assert.deepEqual(d('Καναπές Μήκος: 228 εκ. Πλάτος: 95 εκ. Ύψος: 83 εκ.'), [228, 95, 83]); assert.deepEqual(d('Κρεβάτι Πλάτος: 168 εκ. Μήκος: 212 εκ. Ύψος: 100 εκ.'), [168, 212, 100]);
/* boxes */
{ const q = R('KIVIK 3-seat sofa\nWidth: 228 cm\nDepth: 95 cm\nHeight: 83 cm\nPackaging\nWidth: 90 cm\nHeight: 50 cm\nLength: 184 cm\nWeight: 60.30 kg\nPackage(s): 1\nWidth: 90 cm\nHeight: 28 cm\nLength: 96 cm\nPackage(s): 1'); assert.deepEqual(q.dims, [228, 95, 83]); assert.deepEqual(q.cartons, [[90, 50, 184], [90, 28, 96]]); assert.equal(q.kind, 'sofa'); assert.equal(q.name, 'KIVIK 3-seat sofa'); }
assert.deepEqual(R('Καναπές Π228 Β95 Υ83\nΣυσκευασία: 90x50x184 εκ., 90x28x96 εκ.').cartons, [[90, 50, 184], [90, 28, 96]]);
/* an address alone gives a name and a kind, and no numbers are made up */
{ const q = R('https://shop.example.com/el/p/corner-sofa-malmo-grey-s29509012/?utm=x'); assert.deepEqual([q.name, q.kind, q.dims, q.cartons], ['corner sofa malmo grey', 'corner', [null, null, null], []]); assert(q.url.startsWith('https://shop.example.com/')); }
assert.equal(R('http://shop.example.com/sofa'), null); assert.equal(R('javascript:alert(1)').url, ''); assert.equal(R(''), null); assert.equal(R('   '), null);
assert.deepEqual(d('Price 499 €, delivery in 5 days, code 29509012'), [null, null, null]); assert.deepEqual(d('Στρώμα 160x200'), [null, null, null]); assert.equal(R('Width 99999 cm'), null);
{ const t0 = Date.now(); R('1 x '.repeat(9000) + 'width '.repeat(3000)); R('a'.repeat(30000)); assert(Date.now() - t0 < 1500, 'a long text does not hang'); }
console.log('PASS what shops write: named and unnamed sizes, two languages, four units, boxes; nothing invented');
