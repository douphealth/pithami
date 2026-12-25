/* Names and words of the newer pieces and of the choosing screen. Loaded with that screen (js/screens/pick.js), which is part of the start. */
import { addWords, addThings } from './words.js';

/* kind: gender m f n, name, the same after "τον / την / το" (when it differs), English */
const T = {
  sofabed: 'm|Καναπές-κρεβάτι|καναπέ-κρεβάτι|Sofa bed', recliner: 'f|Πολυθρόνα ρελάξ||Recliner', side: 'n|Βοηθητικό τραπεζάκι||Side table', vitrine: 'f|Βιτρίνα||Glass cabinet', wallshelf: 'n|Ράφι τοίχου||Wall shelf', walltv: 'f|Τηλεόραση τοίχου||Wall TV', fireplace: 'n|Τζάκι||Fireplace', stove: 'f|Ξυλόσομπα||Stove', radiator: 'n|Καλοριφέρ||Radiator', aircon: 'n|Κλιματιστικό||Air conditioner', speaker: 'n|Ηχείο||Speaker',
  oval: 'n|Οβάλ τραπέζι||Oval table', extend: 'n|Ανοιγόμενο τραπέζι||Extending table', bar: 'n|Ψηλό τραπέζι με σκαμπό||Bar table', stool: 'n|Σκαμπό μπαρ||Bar stool', bunk: 'f|Κουκέτα||Bunk bed', kidbed: 'n|Παιδικό κρεβάτι||Child’s bed', vanity: 'n|Μπουντουάρ||Dressing table', clothesrail: 'n|Σταντ ρούχων||Clothes rail',
  standing: 'n|Όρθιο γραφείο||Standing desk', cornerdesk: 'n|Γωνιακό γραφείο||Corner desk', office: 'f|Καρέκλα γραφείου||Office chair', filing: 'f|Συρταριέρα γραφείου||Desk drawers', oven: 'm|Εντοιχισμένος φούρνος|εντοιχισμένο φούρνο|Oven tower', dishwasher: 'n|Πλυντήριο πιάτων||Dishwasher', usfridge: 'n|Ψυγείο ντουλάπα||Large American fridge', wallunit: 'n|Ντουλάπι τοίχου||Wall cupboard', dryer: 'n|Στεγνωτήριο||Tumble dryer',
  pendant: 'n|Φωτιστικό οροφής||Ceiling lamp', curtain: 'f|Κουρτίνα||Curtain', roundrug: 'n|Στρογγυλό χαλί||Round rug', changer: 'f|Αλλαξιέρα||Changing table', highchair: 'n|Καρεκλάκι φαγητού||High chair', toybox: 'n|Κουτί παιχνιδιών||Toy box', mat: 'n|Στρώμα γυμναστικής||Exercise mat', bike: 'n|Ποδήλατο γυμναστικής||Exercise bike', treadmill: 'm|Διάδρομος γυμναστικής|διάδρομο γυμναστικής|Treadmill',
  hallunit: 'n|Έπιπλο εισόδου||Hall stand', pram: 'n|Καρότσι μωρού||Pram', bicycle: 'n|Ποδήλατο||Bicycle', bistro: 'n|Τραπεζάκι μπαλκονιού||Balcony table', lounger: 'f|Ξαπλώστρα||Sun lounger', parasol: 'f|Ομπρέλα ήλιου||Parasol', planter: 'f|Ζαρντινιέρα||Planter', bbq: 'f|Ψησταριά||Barbecue', rack: 'f|Απλώστρα||Drying rack',
  doublebasin: 'm|Διπλός νιπτήρας|διπλό νιπτήρα|Double basin', bidet: 'm|Μπιντές|μπιντέ|Bidet', towelrail: 'f|Πετσετοκρεμάστρα||Towel rail', cornerbath: 'f|Γωνιακή μπανιέρα||Corner bath'
};
const low = s => s.charAt(0).toLowerCase() + s.slice(1), hard = s => /^([αεηιουωάέήίόύώκπτξψ]|μπ|ντ|γκ)/.test(s), O = {};
for (const k in T) { const [g, name, obj, en] = T[k].split('|'), a = low(name), b = obj || a; O[k] = [name, { m: 'ο ', f: 'η ', n: 'το ' }[g] + a, (g === 'n' ? 'το ' : g === 'm' || hard(b) ? (g === 'm' ? 'τον ' : 'την ') : 'τη ') + b, 'σ' + (g === 'n' ? 'το ' : g === 'm' ? 'τον ' : hard(b) ? 'την ' : 'τη ') + b, en]; }
addThings(O);

/* key: [Greek, English] */
const W = {
  w_open: ['{A} δεν ανοίγει: θέλει {need} εκ., έχει {cm}', '{A} cannot open: it needs {need} cm, there is {cm}'], w_side: ['{A} θέλει {need} εκ. ελεύθερα δίπλα, έχει {cm}', '{A} needs {need} cm free beside it, there is {cm}'],
  pc_find: ['Ψάξε έπιπλο', 'Search furniture'], pc_clear: ['Σβήσε το κείμενο', 'Clear the text'], pc_often: ['Συχνά', 'Common'], pc_none: ['Δεν το βρήκα. Βάλ’ το με δικά σου μέτρα:', 'I did not find it. Add it with your own size:'], pc_found: ['{n} έπιπλα', '{n} pieces'], pc_own: ['Δικά σου μέτρα', 'Your own size'], pc_put: ['Βάλ’ το στο δωμάτιο', 'Put it in the room'],
  g_small: ['Φως και ύφασμα', 'Light and textiles'], pc_small: ['Φως και ύφασμα', 'Light and textiles'], g_play: ['Παιδί και γυμναστική', 'Children and sport'], g_out: ['Μπαλκόνι', 'Balcony'],
  pc_side: ['Από ποια πλευρά;', 'Which side?'], pc_sideHow: ['Όπως το βλέπεις από μπροστά.', 'As you see it from the front.'], pc_left: ['Αριστερά', 'Left'], pc_right: ['Δεξιά', 'Right'], pc_square: ['Ορθογώνιο', 'Rectangular'], pc_round: ['Στρογγυλό', 'Round'], pc_across: ['Διάμετρος', 'Across'],
  pc_open: ['Όταν ανοίγει', 'When it is open'], pc_up: ['Ύψος από το πάτωμα', 'Height above the floor'], pc_doors: ['Πόρτες', 'Doors'], pc_inch: ['Ίντσες', 'Inches'], pc_upHow: ['Από το πάτωμα ως το κάτω μέρος', 'From the floor to its lower edge'], pc_long: ['Μήκος ανοιχτό', 'Length when open'], pc_hinged: ['Ανοιγόμενες', 'Hinged'], pc_sliding: ['Συρόμενες', 'Sliding'], pc_doorHow: ['Οι ανοιγόμενες θέλουν 75 εκ. μπροστά, οι συρόμενες 60.', 'Hinged doors need 75 cm in front, sliding ones 60.'], pc_openHow: ['Ελέγχω αν χωράει και ανοιχτό.', 'I also check that it fits when open.'],
  /* the ready sizes */
  sofa2: ['Διθέσιος καναπές', '2-seat sofa'], sofa3: ['Τριθέσιος καναπές', '3-seat sofa'], bed80: ['Μονό 80', 'Bed 80'], bed90: ['Μονό 90', 'Single 90'], bed120: ['Ημίδιπλο 120', 'Bed 120'], bed140: ['Διπλό 140', 'Double 140'], bed160: ['Διπλό 160', 'Double 160'], bed180: ['Διπλό 180', 'Double 180'], bednight: ['Κρεβάτι με κομοδίνα', 'Bed with side tables'], sliding: ['Συρόμενη ντουλάπα', 'Sliding wardrobe'], shower80: ['Ντους 80', 'Shower 80'], shower90: ['Ντους 90', 'Shower 90'], runner: ['Στενό χαλί', 'Runner rug'], plantS: ['Μικρό φυτό', 'Small plant'], plantL: ['Μεγάλο φυτό', 'Large plant'], plantM: ['Φυτό', 'Plant']
};
addWords(W);
export default { el: Object.fromEntries(Object.entries(W).map(([k, v]) => [k, v[0]])), en: Object.fromEntries(Object.entries(W).map(([k, v]) => [k, v[1]])) };
