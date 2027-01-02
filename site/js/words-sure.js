/* The words of the four answers, of where a length came from, and of what is still worth measuring. [Greek, English] */
import { t, thing, addWords, one, metres, exact } from './words.js';
import { unit } from './units.js';
import { soft } from './sure.js';

addWords({
  su_fits: ['Χωράει', 'It fits'], su_tight: ['Οριακά', 'Tight'], su_no: ['Δεν χωράει', 'It does not fit'], su_unsure: ['Λείπουν στοιχεία', 'Not enough evidence'], su_wait: ['Υπολογίζω…', 'Working it out…'],
  su_L_fits: ['Χωράει με τις μετρήσεις και τα περιθώρια που έχεις', 'Fits within the measurements and allowances you have'], su_L_tight: ['Οριακά: χρειάζεται ακόμη μία μέτρηση', 'Tight: one more measurement is needed'], su_L_no: ['Δεν χωράει', 'Does not fit'], su_L_unsure: ['Δεν αρκούν τα στοιχεία για απάντηση', 'Insufficient evidence for an answer'],
  su_s_guess: ['συνηθισμένο μέγεθος', 'usual size'], su_s_photo: ['φωτογραφία χωρίς γνωστό μήκος', 'photo without a known length'], su_s_cal: ['φωτογραφία με γνωστό μήκος', 'photo with a known length'], su_s_track: ['φωτογραφίες με εντοπισμό κίνησης', 'tracked photos'], su_s_depth: ['κάμερα με βάθος', 'depth camera'], su_s_lidar: ['LiDAR', 'LiDAR'], su_s_typed: ['το έγραψες', 'typed in'], su_s_tape: ['μετροταινία', 'tape measure'], su_s_shop: ['σελίδα κατασκευαστή', 'maker’s page'],
  su_c_none: ['δεν αρκεί για απάντηση', 'not enough for an answer'], su_c_low: ['χαμηλή βεβαιότητα', 'low confidence'], su_c_medium: ['μέτρια βεβαιότητα', 'medium confidence'], su_c_high: ['υψηλή βεβαιότητα', 'high confidence'], su_gone: ['δεν φάνηκε ολόκληρο', 'not fully seen'], su_ok: ['επιβεβαιωμένο', 'confirmed'],
  su_wall: ['τον τοίχο {n}', 'wall {n}'], su_len: ['το μήκος του δωματίου', 'the length of the room'], su_wid: ['το πλάτος του δωματίου', 'the width of the room'], su_height: ['το ύψος ως το ταβάνι', 'the ceiling height'], su_i_w: ['το πλάτος ({what})', 'the width ({what})'], su_i_d: ['το βάθος ({what})', 'the depth ({what})'], su_i_h: ['το ύψος ({what})', 'the height ({what})'], su_o: ['το {key} ({what})', 'the {key} ({what})'], su_o_a: ['το πλάτος του διαδρόμου ({what})', 'the corridor width ({what})'], su_o_b: ['το πλάτος μετά τη γωνία ({what})', 'the width after the corner ({what})'],
  su_left: ['Περισσεύουν από {a} έως {b}.', 'Left over: {a} to {b}.'], su_ask: ['Μέτρησε με μετροταινία {what}.', 'Measure {what} with a tape.'], su_askGuess: ['Μέτρησε {what}. Τώρα είναι υπόθεση.', 'Measure {what}. For now it is a guess.'], su_byGuess: ['Με τις υποθέσεις χωράει, αλλά δεν αρκούν.', 'On the assumptions it fits, but they are not enough.'], su_byGuessNo: ['Με τις υποθέσεις δεν χωράει, αλλά δεν είναι σίγουρο.', 'On the assumptions it does not fit, but that is not certain.'],
  su_measureIt: ['Το μετράω τώρα', 'Measure it now'], su_how: ['Πόσο σίγουρα είναι;', 'How sure are these?'], su_howS: ['Κάθε μήκος με τα όριά του, από πού βγήκε και αν το επιβεβαίωσες.', 'Every length with its limits, where it came from, and whether you confirmed it.'], su_range: ['{a} ως {b}', '{a} to {b}'],
  su_whole: ['Περπάτησα όλο τον δρόμο. Δεν λείπει εμπόδιο, και ανάμεσα στα σημεία υπάρχει χώρος να γυρίσει.', 'I walked the whole way. Nothing is missing, and there is room to turn it between the points.'], su_each: ['Περνάει από κάθε σημείο', 'Passes each point'], su_eachS: ['Αυτό δεν αποδεικνύει όλη τη διαδρομή. Έλεγξε τις στροφές ανάμεσα.', 'That does not prove the whole route. Check the turns in between.'], su_turn: ['Για να γυρίσει όρθιο θέλει ελεύθερο κύκλο {n}.', 'To turn upright it needs a free circle of {n}.'], su_in: ['Μπαίνει', 'It fits through'], su_inS: ['Περνάει από κάθε σημείο, και επιβεβαίωσες τον δρόμο ανάμεσα.', 'It passes each point, and you confirmed the way between them.'],
  su_plusminus: ['Μπορεί να πέφτει έξω (εκ.)', 'May be off by (cm)'], su_boxOff: ['Τα κουτιά μπορεί να διαφέρουν ± (εκ.)', 'Boxes may differ by ± (cm)'],
  su_dev: ['η συσκευή αναγνώρισε το σημείο με {c} σιγουριά', 'the device recognised this part with {c} confidence'], su_d_high: ['μεγάλη', 'high'], su_d_medium: ['μέτρια', 'medium'], su_d_low: ['μικρή', 'low'],
  tb_room: ['Δωμάτιο', 'Room'], tb_piece: ['Έπιπλο', 'Piece'], tb_door: ['Πόρτα', 'Door'], tb_roof: ['Ταβάνι', 'Ceiling'], tb_est: ['εκτίμηση ±', 'estimate ±'], tb_ok: ['μετρημένο', 'measured'], tb_said: ['δηλωμένο', 'entered'], tb_none: ['χωρίς μέτρηση', 'not measured'],
  pt_hTall: ['Μέτρησε το ύψος', 'Measure the height'], pt_hWall: ['Μέτρησε: {what}', 'Measure: {what}'], pt_tall: ['Από το πάτωμα ως το χαμηλότερο σημείο πάνω από το έπιπλο: δοκάρι, γυψοσανίδα ή φωτιστικό.', 'From the floor to the lowest point above the piece: a beam, a lowered ceiling or a lamp.'], pt_wall: ['Από τοίχο σε τοίχο, χαμηλά, εκεί που θα σταθεί το έπιπλο.', 'From wall to wall, low down, where the piece will stand.'],
  pt_now: ['Τώρα: {v}', 'For now: {v}'], pt_noneYet: ['Δεν έχει μετρηθεί ακόμη.', 'Not measured yet.'], pt_keep: ['Κράτα τη μέτρηση', 'Keep this measurement'], pt_bad: ['Γράψε έναν αριθμό από {a} ως {b} μέτρα.', 'Enter a number from {a} to {b} metres.'], pt_done: ['Μετρήθηκε: {what}', 'Measured: {what}'],
  su_noRoad: ['Όρθιο, όπως στέκεται, δεν βρήκα δρόμο από την πόρτα ως εδώ. Δες αν περνά γυρισμένο ή πριν μπουν τα άλλα.', 'Standing as it is, I found no way from the door to this spot. See whether it goes turned on its side, or before the other pieces.'],
  su_file: ['Αρχείο δωματίου', 'Room file'], su_ex_fits: ['Χωράει στο παράδειγμα', 'Fits in the example'], su_if_fits: ['Χωράει, αν το δικό σου έχει αυτές τις διαστάσεις', 'Fits, if yours has these sizes']
});
/* in inches a tenth stays, or a doubt of half a centimetre would read "from 7′ 6″ to 7′ 6″" */
export const span = v => unit() === 'ft' ? (v < 0 ? '−' : '') + (Math.abs(v) < 305 ? exact(Math.abs(v)) + '″' : metres(Math.abs(v))) : (v < 0 ? '−' : '') + one(Math.abs(v)).replace(/[.,]0$/, '') + ' ' + t('cm');
const low = s => s.charAt(0).toLowerCase() + s.slice(1);
/* the name of one length inside a sentence */
export function named(p, room, where) {
  if (p.what === 'height') return t('su_height'); if (p.what === 'wall') return room && room.poly.length === 4 ? t(p.i % 2 ? 'su_wid' : 'su_len') : t('su_wall', { n: p.i + 1 });
  if (p.what === 'item') return t('su_i_' + p.key, { what: low(p.kind ? thing(p.kind) : t('carton')) }); return t(p.key === 'a' || p.key === 'b' ? 'su_o_' + p.key : 'su_o', { key: low(where.key), what: low(where.what) });
}
export const word = s => t({ fits: 'su_fits', tight: 'su_tight', no: 'su_no', unsure: 'su_unsure' }[s] || 'su_wait');
export const longWord = s => t('su_L_' + s);
/* what is known about one length, in one line: 80 cm (77 to 83) · photo with a known length · medium confidence */
export const told = (m, bare) => [bare ? '' : span(m.v), t('su_range', { a: span(Math.max(0, m.v - m.e)), b: span(m.v + m.e) }), t('su_s_' + m.s), m.gone ? t('su_gone') : '', m.ok ? t('su_ok') : t('su_c_' + (soft(m) ? 'none' : m.e <= 1 ? 'high' : m.e <= Math.max(3, 0.02 * m.v) ? 'medium' : 'low'))].filter(Boolean).join(' · ');
export const askText = (p, name) => t(soft(p.m) && p.m.s === 'guess' ? 'su_askGuess' : 'su_ask', { what: name });
/* a Greek unit ends in a full stop of its own; two in a row are one */
export const tidy = s => String(s).replace(/\.\.(?=\s|$)/g, '.');
export const leftText = c => tidy(t('su_left', { a: span(c.low), b: span(c.high) }));
