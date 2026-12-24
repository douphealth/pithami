/* What to do, in words: where each thing goes, what comes in or out, what is won and lost, what to buy and in which size. */
import { walls, front, onWall, clamp, bounds } from './geom.js';
import { KINDS, seatsOf } from './catalog.js';
import { steps } from './solve.js';
import { decorate, STYLES } from './decor.js';
import { _, kind, cms, metres, sqm, part, lang } from './text.js';
import { styleOf } from './store.js';

export const letter = i => (lang() === 'en' ? 'ABCDEFGHIJKLMNOPQRSTUVWX' : 'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩ')[i] || String(i + 1);
export function wallName(room, i) { const o = room.openings.filter(o => o.wall === i).sort((a, b) => ({ door: 0, balcony: 2, window: 2, opening: 1 }[b.kind]) - ({ door: 0, balcony: 2, window: 2, opening: 1 }[a.kind]))[0]; return _('τοίχος ', 'wall ') + letter(i) + (o ? _(' (με ', ' (with ') + { door: _('την πόρτα', 'the door'), window: _('το παράθυρο', 'the window'), balcony: _('την μπαλκονόπορτα', 'the balcony door'), opening: _('το άνοιγμα', 'the opening') }[o.kind] + ')' : ''); }
const acc = s => s.replace(/^τοίχος/, 'τοίχο');
/* the place of a thing, told from the walls so that a hand tape can find it */
export function where(room, it) {
  const ws = walls(room.poly), f = front(it.r), L = ws.map(w => { const s = (it.x - w.a[0]) * w.t[0] + (it.y - w.a[1]) * w.t[1], d = (it.x - w.a[0]) * w.n[0] + (it.y - w.a[1]) * w.n[1], c = f[0] * w.n[0] + f[1] * w.n[1], q = Math.abs(c), half = it.d / 2 * q + it.w / 2 * Math.sqrt(Math.max(0, 1 - q * q)), along = it.w / 2 * q + it.d / 2 * Math.sqrt(Math.max(0, 1 - q * q)); return { w, s, d, c, off: d - half, l: s - along, r: w.len - s - along }; }).filter(q => q.s > 0 && q.s < q.w.len && q.d > 0).sort((a, b) => a.off - b.off);
  if (!L.length) return ''; const back = KINDS[it.kind].back && L.find(q => q.c > 0.95 && q.off < 14), e = back || L[0], left = e.l <= e.r, k = Math.max(0, left ? e.l : e.r), corner = k < 6 ? _(`στη${left ? 'ν αριστερή' : ' δεξιά'} γωνία`, `in the ${left ? 'left' : 'right'} corner`) : _(`${cms(k)} από τη${left ? 'ν αριστερή' : ' δεξιά'} γωνία`, `${cms(k)} from the ${left ? 'left' : 'right'} corner`), W = acc(wallName(room, e.w.i));
  if (back) return _(`πλάτη στον ${W}, ${corner}`, `back against ${wallName(room, e.w.i)}, ${corner}`); if (e.off < 6) return _(`δίπλα στον ${W}, ${corner}`, `beside ${wallName(room, e.w.i)}, ${corner}`); return _(`${cms(Math.max(0, e.off))} από τον ${W}, ${corner}`, `${cms(Math.max(0, e.off))} from ${wallName(room, e.w.i)}, ${corner}`);
}
/* a round thing has no turn to make, a table looks the same after half a turn */
const spin = s => { const a = Math.abs(s.turn || 0), k = s.it.kind; return ['lamp', 'plant', 'round', 'pouf'].includes(k) ? 0 : ['dining', 'coffee', 'rug'].includes(k) ? Math.min(a % 180, 180 - a % 180) : a; };
export function howTo(room, before, after) {
  return steps(before, after).map(s => { const n = kind(s.it.kind), dist = s.d ? Math.hypot(...s.d) : 0, turn = spin(s); if (s.do === 'move' && dist <= 8 && turn <= 8 && !s.it.grown) return null; switch (s.do) {
    case 'out': return { do: 'out', n, t: _('Βγαίνει από το δωμάτιο', 'Leaves the room') }; case 'roll': return { do: 'roll', n, t: _('Τύλιξέ το και άφησέ το στην άκρη', 'Roll it up and put it aside') };
    case 'park': return { do: 'park', n, t: _('Τράβα το για λίγο στη μέση, να ανοίξει χώρος', 'Pull it to the middle for a moment, to make room') };
    case 'move': return { do: 'move', n, it: s.it, t: (s.it.grown ? _('Άλλαξέ το με μεγαλύτερο ή άνοιξέ το. ', 'Swap for a larger one or extend it. ') : '') + cap(where(room, s.it)) + (dist > 8 ? _(`. Μετακινείται ${metres(dist)}`, `. Moves ${metres(dist)}`) : '') + (turn > 8 ? _(`, γυρίζει ${Math.round(turn)}°`, `, turns ${Math.round(turn)}°`) : '') };
    case 'unroll': return { do: 'unroll', n, t: _('Στρώσε το πάλι, ', 'Lay it again, ') + where(room, s.it) }; default: return { do: 'in', n, it: s.it, t: _('Καινούριο, ', 'New, ') + `${Math.round(s.it.w)} × ${Math.round(s.it.d)} cm. ` + cap(where(room, s.it)) };
  } }).filter(Boolean);
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* honest list: what gets better and what gets worse */
/* a plan is shown only if it is better overall, or if it seats more people without a new obstacle */
export const worth = (now, rep) => rep.M.issues.length <= now.M.issues.length && (rep.total > now.total || rep.total > now.total - 8 && rep.M.seats > now.M.seats);
export function gains(a, b) {
  const L = [], put = (t, x, y, f, low) => { const d = y - x; if (Math.abs(d) >= low) L.push({ t, was: f(x), now: f(y), good: d > 0, k: Math.abs(d) / low }); }, card = (r, id) => r.cards.find(c => c.id === id), w = r => (card(r, 'walk') || { f: {} }).f.cm;
  if (w(a) !== undefined && w(b) !== undefined) put(_('Πιο στενό πέρασμα', 'Narrowest way'), w(a), w(b), cms, 5); put(_('Πάτωμα που το περπατάς άνετα', 'Floor you can walk easily'), a.M.open / 1e4, b.M.open / 1e4, sqm, 0.4);
  const la = card(a, 'light'), lb = card(b, 'light'); if (la && lb) put(_('Φως εκεί που κάθεστε', 'Daylight where you sit'), la.f.v * 100, lb.f.v * 100, v => Math.round(v) + '%', 3); put(_('Θέσεις', 'Seats'), a.M.seats, b.M.seats, v => String(v), 1); put(_('Αποθήκευση', 'Storage'), a.M.litres, b.M.litres, v => Math.round(v / 10) * 10 + _(' λίτρα', ' litres'), 60);
  const ia = a.M.issues.length, ib = b.M.issues.length; if (ia !== ib) L.push({ t: _('Σημεία που σκοντάφτεις ή δεν ανοίγουν', 'Things that block or bump'), was: String(ia), now: String(ib), good: ib < ia, k: 9 }); const ta = card(a, 'table'), tb = card(b, 'table'); if (ta && tb) put(_('Χώρος πίσω από τις καρέκλες', 'Room behind the chairs'), ta.f.cm, tb.f.cm, cms, 6); const ba = card(a, 'bed'), bb = card(b, 'bed'); if (ba && bb) put(_('Χώρος δίπλα στο κρεβάτι', 'Room beside the bed'), Math.min(ba.f.l, ba.f.r), Math.min(bb.f.l, bb.f.r), cms, 6);
  return L.sort((x, y) => (y.good ? 1 : 0) - (x.good ? 1 : 0) || y.k - x.k);
}
/* what to buy or find, with the size it must have in this room. level 0 nothing, 1 small things, 2 everything */
export function shopping(room, items, level = 2, change) {
  const D = decorate(room, items, styleOf(room)), L = [], put = (lv, n, size, why, q = 1, got = false) => { if (lv <= level) L.push({ lv, n, size, why, q, got }); };
  for (const it of items) if (it.fresh) put(2, kind(it.kind), `${Math.round(it.w)} × ${Math.round(it.d)} × ${Math.round(it.h)} cm`, _('έως τόσο χωράει στη θέση του', 'at most, to fit its place')); for (const it of items) if (it.grown) put(2, kind(it.kind), `${Math.round(it.w)} × ${Math.round(it.d)} cm`, _(`για ${it.seats} άτομα`, `for ${it.seats} people`));
  for (const c of D.curtains) { const w = Math.round(c.W); put(1, _('Κουρτίνα', 'Curtain') + ', ' + wallName(room, c.wall), _(`ύφασμα ${metres(c.fabric)} πλάτος × ${metres(c.len + 0)} μάκρος`, `cloth ${metres(c.fabric)} wide × ${metres(c.len)} long`), _(`διπλό πλάτος για πτυχές, ράγα ${cms(w)} στα ${cms(c.rail)} από το πάτωμα`, `twice the width for folds; rail ${cms(w)}, ${cms(c.rail)} above the floor`)); }
  const have = items.find(i => i.kind === 'rug'); if (D.rug && !(have && have.w * have.d >= D.rug.w * D.rug.d * 0.85)) put(1, kind('rug'), `${D.rug.w} × ${D.rug.d} cm`, _(`να πιάνει τα μπροστινά πόδια: ${kind(D.rug.host).toLowerCase()}`, `reaches the front legs: ${kind(D.rug.host).toLowerCase()}`));
  const A = new Map(); for (const a of D.art) { const k = `${a.w} × ${a.h} cm`; A.set(k, { q: (A.get(k) || { q: 0 }).q + 1, a }); } for (const [k, { q, a }] of A) put(1, _('Κάδρο', 'Picture'), k, _(`κέντρο στα ${cms(a.y)}, πάνω από: ${kind(a.over).toLowerCase()}`, `centre at ${cms(a.y)}, above: ${kind(a.over).toLowerCase()}`), q);
  const F = D.facts; for (const l of D.lights) if (l.kind === 'pendant') put(1, _('Κρεμαστό φωτιστικό', 'Hanging lamp'), _(`κάτω άκρη στα ${cms(F.light.pendant)} από το πάτωμα`, `lower edge ${cms(F.light.pendant)} above the floor`), _('72 cm πάνω από το τραπέζι', '72 cm above the table'));
  put(1, _('Λάμπες, 2700 K', 'Bulbs, 2700 K'), _(`περίπου ${F.light.lumens} lumen συνολικά`, `about ${F.light.lumens} lumens in all`), _('εκτίμηση για γενικό φως, όχι φωτομετρία', 'an estimate for general light'));
  const st = STYLES[styleOf(room)], litre = v => (Math.ceil(v * 2) / 2).toFixed(1).replace('.', _(',', '.')) + ' L'; if (D.accentWall >= 0) put(1, _('Χρώμα για έναν τοίχο', 'Paint for one wall') + ' ' + st.accent, litre(F.paint.accent), _(`${wallName(room, D.accentWall)}, δύο χέρια, 10 m² το λίτρο`, `${wallName(room, D.accentWall)}, two coats, 10 m² per litre`)); put(2, _('Χρώμα για τους άλλους τοίχους', 'Paint for the other walls') + ' ' + st.wall, litre(F.paint.main), _('δύο χέρια, χωρίς πόρτες και παράθυρα', 'two coats, without doors and windows')); return { L, D };
}
