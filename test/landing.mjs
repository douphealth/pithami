/* node test/landing.mjs [--check]  : the part of the first page that only tells (the picture of the room, and everything below the first check).
   One source for both languages; it is written between its marks into index.html, en/index.html and el/index.html.
   The part that works (#start) is drawn by site/js/screens/trial.js and stands in the pages by hand. After a change: node test/stamp.mjs.
   Every number here comes from the app's own sums: test/landing-facts.mjs asks site/js/path.js and quick-fit.js for them again. */
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../site'), check = process.argv.includes('--check');
const ico = { camera: 'M4 8h4l2-3h4l2 3h4v11H4zM12 16.500a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z', check: 'M5 12.500l4.500 4.500L19 7', close: 'M6 6l12 12M18 6L6 18', alert: 'M12 4l9 16H3zM12 10v4M12 17h.01', ruler: 'M3 8h18v8H3zM7 8v3M11 8v4M15 8v3M19 8v4', come: 'M14 4h6v16h-6M3 12h11M10 8l4 4-4 4', plus: 'M12 5v14M5 12h14', go: 'M5 12h14M13 6l6 6-6 6' };
const i = n => `<svg viewBox="0 0 24 24" aria-hidden="true" class="ico"><path d="${ico[n]}"/></svg>`, GUIDES = ['furniture-fit', 'door-clearance', 'room-planner', 'room-scan', 'photo-estimate', 'floor-plan', 'paint-flooring'];
const T = {
  el: {
    pic: 'Δωμάτιο 320 × 260 εκ. με καναπέ 228 εκ. και μια κίτρινη μετροταινία κατά μήκος του', cm: 'εκ.',
    playH: 'Σύρε το εκεί που το θέλεις', playP: 'Η κάτοψη είναι σε κλίμακα. Σύρε το έπιπλο, στρίψε το και δες πόσα εκατοστά μένουν σε κάθε πλευρά.',
    doorH: 'Στο δωμάτιο χωράει.<br>Από την πόρτα περνάει;', doorP: 'Ο ίδιος καναπές, 228 × 95 × 83 εκ., σε δύο πόρτες:', no: ['Πόρτα 80 εκ.', 'Δεν περνάει, ούτε στο πλάι'], yes: ['Πόρτα 90 εκ.', 'Περνάει στο πλάι, με 3,5 εκ. σε κάθε πλευρά'],
    doorS: 'Βάλε τη διαδρομή σου από τον δρόμο ως το δωμάτιο: πόρτες, διάδρομο, στροφές, ασανσέρ, σκάλα. Κάθε εμπόδιο ελέγχεται χωριστά. Το συνεχόμενο πέρασμα το επιβεβαιώνεις εσύ.', doorB: 'Έλεγξε τη διαδρομή', doorA: 'Ο ίδιος καναπές, γυρισμένος στο πλάι, περνάει από πόρτα 90 εκ.',
    stepsH: 'Από τον χώρο ως την απόφαση', steps: [
      ['Χώρος', 'Σκάναρε με το κινητό ή γράψε μήκος και πλάτος. Αν κάποιο μήκος δεν είναι αρκετά σίγουρο, ζητάει μόνο αυτό.'],
      ['Έπιπλο', 'Γράψε τις διαστάσεις ή επικόλλησε το κείμενο του προϊόντος από το κατάστημα. Σύγκρινε δύο ή τρία μοντέλα.'],
      ['Απόφαση', 'Καθαρή απάντηση, με όσα μένουν ανοιχτά. Και ένας φάκελος αγοράς (PDF) για το κατάστημα και τους μεταφορείς.']],
    label: ['Τριθέσιος καναπές', 'Πλάτος 228 · Βάθος 95 · Ύψος 83 εκ.'], say: ['Χωράει', 'Οριακά', 'Δεν χωράει', 'Λείπουν στοιχεία'],
    sureH: 'Όταν δεν ξέρει, στο λέει', sureP: 'Ένα «χωράει» αξίζει όσο οι μετρήσεις πίσω του. Γι’ αυτό κάθε μήκος γράφει από πού προέρχεται.', sure: [
      ['ok', 'check', 'Μετρημένο', 'Με μετροταινία, ή επιβεβαιωμένο από εσένα.'], ['said', 'check', 'Δηλωμένο', 'Το έγραψες ή το δίνει ο κατασκευαστής.'], ['est', 'ruler', 'Εκτίμηση', 'Από κάμερα ή αισθητήρα, με το πιθανό σφάλμα δίπλα.'], ['none', 'alert', 'Χωρίς μέτρηση', 'Δεν μετράει ως «χωράει». Σου ζητάει αυτό το ένα μήκος.']],
    phone: 'Η οθόνη της απάντησης: το έπιπλο στην κάτοψη, τα περιθώρια και τι έχει μετρηθεί',
    facts: [['Δωρεάν', 'Ο έλεγχος, η κάτοψη και το 3D.'], ['Χωρίς λογαριασμό', 'Ανοίγεις και μετράς.'], ['Στη συσκευή σου', 'Δωμάτια και φωτογραφίες δεν ανεβαίνουν πουθενά.'], ['Και χωρίς internet', 'Μετά το πρώτο άνοιγμα.']],
    guidesH: 'Οδηγοί μέτρησης', guides: ['Χωράει το έπιπλο;', 'Περνάει από την πόρτα;', 'Σχεδίασε δωμάτιο σε 2D και 3D', 'Σάρωση με το κινητό', 'Εκτίμηση από φωτογραφία', 'Από υπάρχουσα κάτοψη', 'Πόση μπογιά και πόσο δάπεδο;'],
    endH: 'Μέτρησε πριν πληρώσεις', scan: 'Σκάναρε τον χώρο μου', type: 'Βάλε διαστάσεις', put: 'Εγκατάσταση της εφαρμογής', name: '<b>Πιθαμή</b>, η: η απόσταση από τον αντίχειρα ως το μικρό δάχτυλο, με την παλάμη ανοιχτή. Το πρώτο μέτρο που έχει κανείς πάνω του.'
  },
  en: {
    pic: 'A 320 × 260 cm room with a 228 cm sofa and a yellow tape measure along its full width', cm: 'cm',
    playH: 'Drag it where you want it', playP: 'The plan is to scale. Drag the piece, turn it, and see how many centimetres are left on every side.',
    doorH: 'It fits the room.<br>Does it fit the door?', doorP: 'The same sofa, 228 × 95 × 83 cm, at two doors:', no: ['80 cm door', 'Does not pass, not even on its side'], yes: ['90 cm door', 'Passes on its side, 3.5 cm free on each side'],
    doorS: 'Add your way in from the street to the room: doors, hallway, turns, lift, stairs. Each obstacle is checked on its own. Whether it passes in one go is for you to confirm.', doorB: 'Check the way in', doorA: 'The same sofa, turned on its side, passing a 90 cm door',
    stepsH: 'From the space to the decision', steps: [
      ['Space', 'Scan with your phone or type length and width. If one length is not certain enough, it asks for that one only.'],
      ['Furniture', 'Type the sizes or paste the product text from the shop. Compare two or three models.'],
      ['Decision', 'A clear answer, with what is still open. And a purchase file (PDF) for the shop and the movers.']],
    label: ['Three-seat sofa', 'Width 228 · Depth 95 · Height 83 cm'], say: ['It fits', 'Tight', 'It does not fit', 'Not enough evidence'],
    sureH: 'When it does not know, it says so', sureP: 'A “fits” is worth as much as the measurements behind it. So every length says where it comes from.', sure: [
      ['ok', 'check', 'Measured', 'With a tape, or confirmed by you.'], ['said', 'check', 'Entered', 'You typed it, or the maker gives it.'], ['est', 'ruler', 'Estimate', 'From a camera or sensor, with the likely error beside it.'], ['none', 'alert', 'Not measured', 'Never counts as “fits”. It asks you for that one length.']],
    phone: 'The answer screen: the piece on the plan, the space left and what has been measured',
    facts: [['Free', 'The check, the plan and the 3D.'], ['No account', 'Open it and measure.'], ['On your device', 'Rooms and photos are not uploaded anywhere.'], ['Works offline', 'After the first visit.']],
    guidesH: 'Measuring guides', guides: ['Will the furniture fit?', 'Will it fit through the door?', 'Plan a room in 2D and 3D', 'Scan with your phone', 'Estimate from a photo', 'From an existing floor plan', 'How much paint and flooring?'],
    endH: 'Measure before you pay', scan: 'Scan my room', type: 'Enter measurements', put: 'Install the app', name: '<b>Pithamí</b> is the Greek hand span: thumb to little finger, palm open. The first ruler anyone carries.'
  }
};
const img = (name, alt, w, h, sizes, extra = '') => `<img src="/pic/${name}-s.webp" srcset="/pic/${name}-s.webp 760w, /pic/${name}.webp 1500w" sizes="${sizes}" width="${w}" height="${h}" alt="${alt}" decoding="async"${extra}>`;
const pic = L => `<figure id="pic">${img('sofa', T[L].pic, 1500, 1140, '(min-width: 900px) 62vw, 100vw', ' id="pic-img" fetchpriority="high"')}</figure>`;
function story(L) {
  const q = T[L], ticks = Array.from({ length: 33 }, (_, k) => `M${k * 10} 0V${k % 5 ? 9 : 16}`).join('');
  return `<section id="play"><h2>${q.playH}</h2><p>${q.playP}</p></section>
<section id="story" lang="${L}" data-pic="${q.pic}">
<div class="s-door"><div class="s-in"><div><h2>${q.doorH}</h2><p class="s-big">${q.doorP}</p>
<ul class="s-doors"><li data-fit="no">${i('close')}<span><b>${q.no[0]}</b> ${q.no[1]}</span></li><li data-fit="fits">${i('check')}<span><b>${q.yes[0]}</b> ${q.yes[1]}</span></li></ul>
<p>${q.doorS}</p><button type="button" class="b main" id="b-st-way">${i('come')}<span>${q.doorB}</span></button></div>
${img('door', q.doorA, 1500, 1140, '(min-width: 900px) 55vw, 100vw', ' loading="lazy"')}</div></div>
<div class="s-steps s-in"><h2>${q.stepsH}</h2><ol>
<li><div class="s-art"><svg viewBox="-6 -6 332 74" aria-hidden="true"><path class="tape" d="M0 0h320v44H0z"/><path class="tick" d="${ticks}"/><path class="end" d="M0 -5v54M320 -5v54"/><text x="160" y="38">320</text></svg></div><h3><span class="q-step"><b>1</b> ${q.steps[0][0]}</span></h3><p>${q.steps[0][1]}</p></li>
<li><div class="s-art"><p class="s-label"><b>${q.label[0]}</b><span>${q.label[1]}</span></p></div><h3><span class="q-step"><b>2</b> ${q.steps[1][0]}</span></h3><p>${q.steps[1][1]}</p></li>
<li><div class="s-art"><p class="s-say"><span data-fit="fits">${i('check')}${q.say[0]}</span> <span data-fit="tight">${i('alert')}${q.say[1]}</span> <span data-fit="no">${i('close')}${q.say[2]}</span> <span data-fit="unsure">${i('alert')}${q.say[3]}</span></p></div><h3><span class="q-step"><b>3</b> ${q.steps[2][0]}</span></h3><p>${q.steps[2][1]}</p></li></ol></div>
<div class="s-sure"><div class="s-in"><img class="s-phone" src="/pic/phone-${L}.webp" width="600" height="1299" alt="${q.phone}" loading="lazy" decoding="async">
<div><h2>${q.sureH}</h2><p class="s-big">${q.sureP}</p><dl>${q.sure.map(([g, ic, w, s]) => `<div><dt><span class="tb-b" data-grade="${g}">${i(ic)}<b>${w}</b></span></dt><dd>${s}</dd></div>`).join('')}</dl></div></div></div>
<ul class="s-facts s-in">${q.facts.map(([w, s]) => `<li><b>${w}</b> ${s}</li>`).join('')}</ul>
<div class="s-end"><div class="s-in"><h2>${q.endH}</h2><div class="s-go"><button type="button" class="b main" id="b-st-scan">${i('camera')}<span>${q.scan}</span></button><button type="button" class="b soft" id="b-st-type">${i('ruler')}<span>${q.type}</span></button></div>
${img('wardrobe', '', 1500, 1140, '(min-width: 900px) 50vw, 100vw', ' loading="lazy"')}</div></div>
<footer class="s-foot"><div class="s-in"><p>${q.name}</p><nav aria-label="${q.guidesH}"><h2>${q.guidesH}</h2><ul>${GUIDES.map((g, k) => `<li><a href="/${L}/${g}/">${q.guides[k]}</a></li>`).join('')}</ul></nav><button type="button" class="b text b-put" id="b-st-put">${i('plus')}<span>${q.put}</span></button></div></footer>
</section>`;
}
let bad = 0;
for (const [f, L] of [['index.html', 'en'], ['en/index.html', 'en'], ['el/index.html', 'el']]) {
  const file = path.join(SITE, f), was = fs.readFileSync(file, 'utf8'), put = (s, name, body) => { const a = `<!-- ${name} -->`, z = `<!-- /${name} -->`, m = s.indexOf(a), n = s.indexOf(z); if (m < 0 || n < m) throw new Error(f + ' has no mark ' + name); return s.slice(0, m + a.length) + '\n' + body + '\n' + s.slice(n); };
  const now = put(put(was, 'picture', pic(L)), 'story', story(L)); if (now === was) continue; if (check) { bad++; console.log(f + ': NOT up to date, run node test/landing.mjs'); } else { fs.writeFileSync(file, now); console.log('written', f); }
}
if (check) { if (bad) process.exit(1); console.log('landing up to date'); }
