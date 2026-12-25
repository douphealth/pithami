/* The rest of the choosing screen, loaded when it opens: the shelves of every room, the search, "your own size", left or right,
   what is special about one piece (open size, inches, height on the wall, doors), and the places that some pieces have of their own. */
import { S, mark, unmark } from '../store.js';
import { t, thing, lang, setLang } from '../words.js';
import { KINDS, GROUPS, make, role, openOf, upOf, bent, arms } from '../catalog.js';
import { walls, onWall, facing, toWorld, bounds, turn } from '../geom.js';
import { blocked, pushIn } from '../fit.js';
import { h, btn, tapeBox, sheet, shut, say } from '../dom.js';
import { pictogram } from '../draw.js';
import { tile, count, choose, add, used, view, SET } from './pick.js';
import { think } from './answer.js';

/* what stands on which shelf; every kind stands on at least one */
export const SHELF = {
  living: 'sofa3 sofa2 corner sofabed armchair recliner pouf coffee side tv walltv sideboard bookcase vitrine wallshelf console speaker fireplace stove radiator aircon',
  dining: 'dining round extend oval bar chair stool bench',
  bedroom: 'bed160 bednight bed140 bed180 bed120 bed90 bed80 bunk kidbed crib night wardrobe sliding dresser clothesrail vanity mirror',
  work: 'desk cornerdesk standing office filing shelf piano',
  kitchen: 'fridge usfridge sink hob oven dishwasher counter wallunit island',
  bath: 'wc basin doublebasin shower90 shower80 bath cornerbath washer dryer bidet towelrail',
  small: 'lamp pendant rug roundrug runner curtain plantM plantS plantL',
  play: 'changer highchair toybox bike treadmill mat',
  hall: 'shoes coat hallunit mirror console bench pram bicycle',
  out: 'bistro lounger parasol planter bbq rack'
};
for (const k in SHELF) SHELF[k] = SHELF[k].split(' ');

/* everyday words for each piece, Greek without accents, then English. The names themselves are added below. */
const SAY = {
  sofa: 'καναπεσ σαλονι τριθεσιοσ διθεσιοσ τριθεσιο διθεσιο couch settee loveseat', corner: 'γωνια γωνιακοσ γωνιακο καναπεσ πολυμορφικοσ corner sectional chaise couch', sofabed: 'κρεβατι καναπε πτυσσομενοσ ανοιγει clic futon sleeper pull out couch', armchair: 'πολυθρονα μπερζερα easy chair wing', recliner: 'ρελαξ ανακλινομενη μασαζ relax lazy boy lift', pouf: 'πουφ υποποδιο σκαμπο footstool ottoman hassock', coffee: 'τραπεζακι σαλονιου μεσαιο low table', side: 'τραπεζακι βοηθητικο διπλα end table', tv: 'τηλεοραση επιπλο τιβι stand unit media board', walltv: 'τηλεοραση τιβι οθονη ιντσεσ κρεμαστη television screen flat mounted',
  sideboard: 'μπουφεσ σερβαντα κονσολα buffet credenza low board', bookcase: 'βιβλιοθηκη ραφιερα ραφια βιβλια books shelves shelving', vitrine: 'βιτρινα σκρινιο τζαμι σερβιτσιο display cabinet china', wallshelf: 'ραφι ραφακι κρεμαστο floating shelves', console: 'κονσολα διαδρομου hall table', speaker: 'ηχειο ηχειο στερεοφωνικο μουσικη sound hifi stereo loudspeaker', fireplace: 'τζακι φωτια fire hearth', stove: 'σομπα ξυλοσομπα πελετ θερμανση wood burner pellet heater', radiator: 'καλοριφερ σωμα θερμανση πανελ heating heater', aircon: 'κλιματιστικο αιρκοντισιον ερκοντισιον ac split air condition',
  dining: 'τραπεζαρια τραπεζι κουζινασ φαγητου kitchen table', round: 'τραπεζαρια ροτοντα στρογγυλο', extend: 'τραπεζαρια επεκτεινομενο ανοιγει προεκταση extendable leaf', oval: 'τραπεζαρια οβαλ', bar: 'μπαρ ψηλο πασο counter height pub high', chair: 'καρεκλα τραπεζαριασ dining kitchen', stool: 'σκαμπω μπαρ ψηλη καρεκλα', bench: 'παγκοσ παγκακι seat',
  bed: 'κρεβατι διπλο υπερδιπλο ημιδιπλο στρωμα double queen king mattress', single: 'κρεβατι μονο στρωμα twin mattress', bunk: 'κουκετα διωροφο κρεβατι loft kids', kidbed: 'κρεβατι παιδικο εφηβικο toddler kids child', crib: 'κουνια βρεφικο κρεβατι μωρου λικνο cot baby', night: 'κομοδινο bedside table nightstand', wardrobe: 'ντουλαπα ρουχων ντουλαπι closet armoire cupboard', dresser: 'συρταριερα σιφονιερα κομο chest of drawers bureau', clothesrail: 'σταντ κρεμαστρα ρουχων rack garment hanger', vanity: 'τουαλετα μπουντουαρ μακιγιαζ καθρεφτησ makeup mirror', mirror: 'καθρεφτησ ολοσωμοσ full length',
  desk: 'γραφειο εργασιασ υπολογιστη computer workstation', cornerdesk: 'γραφειο γωνια γωνιακο gaming', standing: 'γραφειο ορθιο ρυθμιζομενο υψοσ sit stand height adjustable', office: 'καρεκλα γραφειου γκειμινγκ gaming swivel chair computer', filing: 'συρταριερα τροχηλατη αρχειο filing cabinet pedestal drawers', shelf: 'ραφι ραφακι χαμηλη ραφιερα low shelves cube kallax', piano: 'πιανο αρμονιο keyboard upright',
  fridge: 'ψυγειο ψυγειοκαταψυκτησ καταψυκτησ refrigerator freezer', usfridge: 'ψυγειο αμερικανικο ντουλαπα διπορτο side by side french door american refrigerator', sink: 'νεροχυτησ κουζινασ βρυση kitchen', hob: 'κουζινα εστιεσ φουρνοσ ματια cooker stove cooktop range', oven: 'φουρνοσ μικροκυματων κολωνα εντοιχισμενοσ microwave tower built in', dishwasher: 'πλυντηριο πιατων πιατα', counter: 'ντουλαπι παγκοσ κουζινασ βασεισ base unit worktop cabinet kitchen', wallunit: 'ντουλαπι κρεμαστο πανω απορροφητηρασ upper hanging cabinet hood', island: 'νησιδα νησι κουζινασ kitchen',
  wc: 'τουαλετα λεκανη καζανακι wc toilet loo', basin: 'νιπτηρασ μπανιου λαβομανο sink wash vanity', doublebasin: 'νιπτηρασ διπλοσ διπλο μπανιου double sink', shower: 'ντουζ ντουζιερα ντουσ καμπινα cabin tray', bath: 'μπανιερα μπανιο λουτρο bathtub tub', cornerbath: 'μπανιερα γωνια γωνιακη τζακουζι jacuzzi tub bathtub', washer: 'πλυντηριο ρουχων washing machine laundry', dryer: 'στεγνωτηριο ρουχων tumble laundry', bidet: 'μπιντε', towelrail: 'πετσετοκρεμαστρα πετσετεσ σωμα λουτρου κρεμαστρα radiator heated',
  lamp: 'φωτιστικο δαπεδου λαμπα λαμπατερ πορτατιφ φωσ floor light', pendant: 'φωτιστικο οροφησ λαμπα κρεμαστο πολυελαιοσ φωσ light chandelier hanging', rug: 'χαλι μοκετα καρπετα carpet', roundrug: 'χαλι στρογγυλο ροτοντα carpet circle', curtain: 'κουρτινα κουρτινεσ παραθυρο στορ curtains drapes blind window', plant: 'φυτο γλαστρα λουλουδι δεντρακι φικοσ pot flower tree',
  changer: 'αλλαξιερα μωρου αλλαγη πανα nappy diaper baby', highchair: 'καρεκλακι φαγητου μωρου παιδικο baby feeding', toybox: 'παιχνιδια κουτι μπαουλο toys chest storage kids', bike: 'ποδηλατο στατικο γυμναστικησ spinning stationary cycle fitness gym', treadmill: 'διαδρομοσ γυμναστικησ τρεξιμο running machine gym', mat: 'στρωμα γυμναστικησ γιογκα πιλατεσ yoga pilates gym',
  shoes: 'παπουτσοθηκη παπουτσια shoe rack storage', coat: 'κρεμαστρα καλογεροσ παλτο coats hooks stand', hallunit: 'εισοδοσ επιπλο χωλ πορτμαντο κρεμαστρα entrance hall coat', pram: 'καροτσι καροτσακι μωρου buggy stroller pushchair baby', bicycle: 'ποδηλατο bike cycle',
  bistro: 'μπαλκονι τραπεζακι βεραντα κηποσ garden table cafe', lounger: 'ξαπλωστρα σεζλονγκ μπαλκονι deck chair chaise', parasol: 'ομπρελα ηλιοσ μπαλκονι umbrella sunshade', planter: 'ζαρντινιερα γλαστρα λουλουδια flower box window pot', bbq: 'ψησταρια μπαρμπεκιου γκριλ καρβουνα grill bbq gas', rack: 'απλωστρα ρουχα απλωμα clothes horse airer laundry'
};
const MORE = { sofa2: 'μικροσ small 2', sofa3: 'μεγαλοσ 3', bed80: '80', bed90: '90', bed120: '120', bed140: '140', bed160: '160 queen', bed180: '180 king', bednight: '160 κομοδινα κομοδινο nightstands bedside', sliding: 'συρομενη συρομενεσ συρτη πορτεσ doors', shower80: '80', shower90: '90', runner: 'διαδρομοσ διαδρομου χαλι hall narrow long', plantS: 'μικρη small', plantM: '', plantL: 'μεγαλη δεντρο big tree' };

/* one spelling for all: no accents, and one letter for one sound, so that "ψιγιο", "psigio" and "ψυγείο" are the same word */
export const bare = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ς/g, 'σ').replace(/[^a-z0-9α-ω]+/g, ' ').trim();
const LET = { α: 'a', β: 'v', γ: 'g', δ: 'd', ε: 'e', ζ: 'z', η: 'i', θ: 'th', ι: 'i', κ: 'k', λ: 'l', μ: 'm', ν: 'n', ξ: 'ks', ο: 'o', π: 'p', ρ: 'r', σ: 's', τ: 't', υ: 'i', φ: 'f', χ: 'h', ψ: 'ps', ω: 'o' };
export const sound = s => bare(s).replace(/ου/g, 'u').replace(/αι/g, 'e').replace(/ει|οι|υι/g, 'i').replace(/αυ/g, 'av').replace(/ευ/g, 'ev').replace(/μπ/g, 'b').replace(/ντ/g, 'd').replace(/γκ|γγ/g, 'g').replace(/[α-ω]/g, c => LET[c] || c).replace(/ou/g, 'u').replace(/ei|oi/g, 'i').replace(/ai/g, 'e').replace(/mp/g, 'b').replace(/nt/g, 'd').replace(/gk|gg/g, 'g').replace(/au/g, 'av').replace(/eu/g, 'ev').replace(/ch/g, 'h').replace(/ph/g, 'f').replace(/[yj]/g, 'i').replace(/w/g, 'o').replace(/x/g, 'ks').replace(/c|q/g, 'k').replace(/(.)\1+/g, '$1');
/* at most one letter wrong, missing or too many */
const near1 = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; if (a.length === b.length) { let k = 0; while (k < a.length && a[k] === b[k]) k++; if (a[k] === b[k + 1] && a[k + 1] === b[k] && a.slice(k + 2) === b.slice(k + 2)) return true; } let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };
let INDEX = null;
const index = () => {
  if (INDEX) return INDEX; const seen = new Set(), L = []; for (const g of GROUPS) for (const k of SHELF[g]) if (!seen.has(k)) seen.add(k), L.push([k, g]);
  return INDEX = L.map(([k, g]) => { const kind = SET[k] ? SET[k][0] : k, own = words2(k).concat(SET[k] ? words2(kind) : []).map(n => bare(n).split(' ')), first = new Set(own.map(n => n[0])), a = [...new Set(own.flat())].filter(w => w.length > 1), b = [...new Set(bare((SAY[kind] || '') + ' ' + (MORE[k] || '')).split(' '))].filter(Boolean); return { k, g, kind, a, b, A: a.map(sound), B: b.map(sound), W: a.map(w => first.has(w) ? 1 : 0.88) }; });
};
/* the name in both languages, whichever the screen shows */
const words2 = k => { if (k === 'other') return []; const now = lang(), L = ['el', 'en'].map(l => { setLang(l); return SET[k] ? t(k) : thing(k); }); setLang(now); return L; };

/* what a person means: [{ k: kind or ready size, src: sizes that were typed, g: score }] best first */
export function find(text) {
  const Q = bare(String(text || '').replace(/(\d)\s*[xχ×*]\s*(?=\d)/gi, '$1 ')).split(' ').filter(Boolean), nums = Q.filter(w => /^\d+$/.test(w)).map(Number), W = Q.filter(w => !/^\d+$/.test(w) && !['εκ', 'cm', 'ek', 'με', 'και', 'το', 'για', 'the', 'and', 'with', 'for', 'of', 'a', 'ιντσεσ', 'ιντσων', 'inch', 'inches'].includes(w)), u = used(); if (!W.length && !nums.length) return [];
  const one = (q, s, e) => { let g = 0; const go = (w, ws, k) => { if (w === q) g = Math.max(g, 100 * k); else if (w.startsWith(q)) g = Math.max(g, (74 + 18 * q.length / w.length) * k); else if (q.length > 2 && ws === s) g = Math.max(g, (/[α-ω]/.test(q) === /[α-ω]/.test(w) ? 84 : 92) * k); else if (s.length > 1 && ws.startsWith(s)) g = Math.max(g, (66 + 18 * s.length / ws.length) * k); else if (q.length > 3 && w.includes(q)) g = Math.max(g, 42 * k); else if (s.length > 4 && ws.length > 4 && (near1(s, ws) || near1(s, ws.slice(0, s.length)) || near1(q, w))) g = Math.max(g, 38 * k); }; e.a.forEach((w, i) => go(w, e.A[i], e.W[i])); e.b.forEach((w, i) => go(w, e.B[i], 0.86)); return g; };
  const S2 = W.map(sound), all = index().map((e, i) => { let g = 0, hit = 0; W.forEach((q, j) => { const v = one(q, S2[j], e); if (v) hit++; g += v; }); return { e, g, hit, i }; }).filter(r => W.length ? r.hit : nums.some(n => r.e.b.includes(String(n)))); if (!all.length) return []; const most = Math.max(...all.map(r => r.hit)); let R = all.filter(r => r.hit === most && (most === W.length || most * 2 >= W.length));
  const top = Math.max(0, ...R.map(r => r.g)); R = R.filter(r => r.g >= top * 0.4); for (const r of R) { const K = KINDS[r.e.kind], s = {}; r.g += Math.max(0, 6 - r.i * 0.05) + (u.includes(r.e.k) ? 5 - u.indexOf(r.e.k) * 0.4 : 0); if (nums.length) { if (r.e.b.includes(String(nums[0]))) r.g += 60; else if (asks(r.e.kind) === 'inch' && nums[0] >= 19 && nums[0] <= 120) { s.inch = nums[0]; if (r.e.kind === 'walltv') Object.assign(s, screenOf(nums[0])); r.g += 20; } else if (SET[r.e.k] && !/^(sofa|sliding|runner)/.test(r.e.k)) r.g = 0; else { if (nums[0] >= K.w[0] && nums[0] <= K.w[1]) s.w = nums[0]; if (nums[1] >= K.d[0] && nums[1] <= K.d[1]) s.d = nums[1]; if (nums[2] >= K.h[0] && nums[2] <= K.h[1]) s.h = nums[2]; if (s.w) r.g += 10; } } r.src = Object.keys(s).length ? s : null; }
  /* two ready sizes that a typed width makes the same: one is enough */
  const out = []; for (const r of R.sort((a, b) => b.g - a.g || a.i - b.i)) if (r.g > 0 && !(r.src && r.src.w && out.some(o => o.src && o.src.w === r.src.w && KINDS[SET[o.k] ? SET[o.k][0] : o.k] === KINDS[r.e.kind] && !SET[r.e.k]?.[1].slide))) out.push({ k: r.e.k, src: r.src, g: r.g }); return out.slice(0, 16);
}
/* a 16:9 screen from its inches, with its thin edge */
export const screenOf = i => ({ w: Math.round(i * 2.54 * 0.8716) + 1, h: Math.round(i * 2.54 * 0.4903) + 2 });

/* the question that only this kind has */
const asks = k => k === 'wardrobe' ? 'doors' : KINDS[k].role === 'tv' ? 'inch' : '';

/* ---------- the shelves ---------- */
let eye = null;
/* pictures are drawn when they come near the screen */
const later = (cv, draw) => { if (!eye) { cv.draw = null; draw(); return; } cv.draw = draw; eye.observe(cv); };
const watch = () => { if (eye) eye.disconnect(); eye = window.IntersectionObserver ? new IntersectionObserver(L => { for (const e of L) if (e.isIntersecting && e.target.draw) { e.target.draw(); e.target.draw = null; eye.unobserve(e.target); } }, { root: null, rootMargin: '160px 240px' }) : null; };
const one = (A, k, src, name) => tile(A, k, b => choose(A, k, b, src), k === 'other' ? 0 : count(k), 62, 44, name, src, later);
export function show(A, box) {
  watch(); const q = view.q.trim(); if (q) {
    const R = find(q), n = R.length, tail = one(A, 'other'); box.replaceChildren(h('p', { cls: 'hint pc-say', role: 'status' }, n ? t('pc_found', { n }).replace(/^1 έπιπλα/, '1 έπιπλο').replace(/^1 pieces/, '1 piece') : t('pc_none')), h('div', { cls: 'tiles pc-shelf' }, R.map(r => one(A, r.k, r.src, r.src && (SET[r.k] ? t(r.k) : thing(r.k)) + ' ' + (r.src.inch ? r.src.inch + '″' : [r.src.w, r.src.d, r.src.h].filter(Boolean).join(' × ')))), tail)); return;
  }
  if (view.room) { box.replaceChildren(h('div', { cls: 'tiles pc-shelf' }, SHELF[view.room].map(k => one(A, k)), one(A, 'other'))); return; }
  /* under the eight: one shelf for each room */
  box.querySelectorAll('.pc-all').forEach(e => e.remove()); box.append(h('div', { cls: 'pc-all' }, GROUPS.map(g => h('section', { 'aria-label': t(g === 'small' ? 'pc_small' : 'g_' + g) }, h('h3', null, t(g === 'small' ? 'pc_small' : 'g_' + g)), h('div', { cls: 'strip pc-shelf' }, SHELF[g].map(k => one(A, k)))))));
}

/* ---------- questions in a sheet ---------- */
const canvas = (A, it, w, hh) => { const cv = h('canvas', { 'aria-hidden': 'true', cls: 'pc-pic' }); cv.style.width = w + 'px'; cv.style.height = hh + 'px'; const draw = () => pictogram(cv, it, w, hh, A.dark, S.room.style || 'shutter', 2); draw(); cv.redraw = draw; return cv; };
/* a corner sofa, a corner desk, a corner bath: which side? */
export function side(A, kind, src) {
  sheet(t('pc_side'), [h('div', { cls: 'pc-two' }, [true, false].map(flip => { const b = h('button', { type: 'button', cls: 'b soft pc-big', 'data-flip': String(flip), on: { click: () => add(A, kind, b, { ...src, flip }) } }, canvas(A, make(kind, { ...src, flip }), 128, 92), h('span', null, t(flip ? 'pc_left' : 'pc_right'))); return b; })), h('p', { cls: 'hint' }, t('pc_sideHow'))]);
}
/* anything else, with its own numbers */
export function own(A) {
  const it = make('other', { w: 100, d: 50, h: 80 }), pic = canvas(A, it, 240, 110), K = KINDS.other, paint = () => { if (it.round) it.d = it.w; pic.redraw(); }, box = (k, label) => tapeBox({ id: 'pc-' + k, label, value: it[k], min: K[k][0], max: K[k][1], steps: true, on(v) { it[k] = v; paint(); }, wrong(small) { say(t(small ? 'least' : 'most', { cm: K[k][small ? 0 : 1] })); } }), B = { w: box('w', t('width')), d: box('d', t('depth')), h: box('h', t('height')) };
  const shape = [false, true].map(r => { const b = btn(t(r ? 'pc_round' : 'pc_square'), () => { it.round = r || undefined; if (r) it.d = it.w; else it.d = B.d.value; B.d.el.hidden = r; B.w.el.querySelector('label').textContent = t(r ? 'pc_across' : 'width'); shape.forEach((q, i) => { q.classList.toggle('on', !!i === r); q.setAttribute('aria-pressed', !!i === r); }); paint(); }, 'soft' + (r ? '' : ' on')); b.setAttribute('aria-pressed', !r); return b; });
  sheet(t('pc_own'), [h('div', { cls: 'pc-stage' }, pic), h('div', { cls: 'row pc-shape', role: 'group' }, shape), h('div', { cls: 'pair' }, B.w.el, B.d.el, B.h.el), h('div', { cls: 'foot' }, btn(t('pc_put'), () => { for (const k in B) B[k].settle(); add(A, 'other', null, { ...it, guess: false }); }, 'main'))]);
}
/* what only some pieces have. The answer behind the sheet changes with every step. */
export function more(A, id) {
  const it = () => S.room.items.find(i => i.id === id), q = it(); if (!q) return; const K = KINDS[q.kind], set = f => { const i = it(); if (!i) return; f(i); A.plan.kB = ''; A.changed(); think(A, { still: true }); }, redraw = () => { shut(true); A.draw(); more(A, id); }, tap = f => { mark(); set(f); redraw(); }, L = [];
  const box = (k, label, value, min, max, f) => tapeBox({ id: 'pc-' + k, label, value, min, max, steps: true, start() { mark(); }, end() { unmark(); A.draw(); }, on: v => set(i => f(i, v)) }).el;
  if (asks(q.kind) === 'doors') L.push(h('div', { cls: 'pc-two' }, [false, true].map(s => { const b = h('button', { type: 'button', cls: 'b soft pc-big' + (!!q.slide === s ? ' on' : ''), 'aria-pressed': String(!!q.slide === s), on: { click: () => tap(i => { if (s) i.slide = true; else delete i.slide; }) } }, canvas(A, { ...make('wardrobe', { w: 180, d: 64 }), slide: s || undefined }, 128, 62), h('span', null, t(s ? 'pc_sliding' : 'pc_hinged'))); return b; })), h('p', { cls: 'hint' }, t('pc_doorHow')));
  if (asks(q.kind) === 'inch') { const now = q.inch || (q.kind === 'walltv' ? Math.round((q.w - 1) / 2.54 / 0.8716) : 0); L.push(h('div', { cls: 'pc-inch', role: 'group', 'aria-label': t('pc_inch') }, [32, 43, 50, 55, 65, 75, 85].map(n => { const b = btn(n + '″', () => tap(i => { i.inch = n; if (i.kind === 'walltv') { Object.assign(i, screenOf(n)); delete i.guess; pushIn(S.room, i); } }), 'soft' + (Math.abs(now - n) < 1.5 ? ' on' : '')); b.setAttribute('aria-pressed', Math.abs(now - n) < 1.5); return b; }))); }
  if (K.open) { const d = K.grow === 'd', v = openOf(q), pic = canvas(A, { ...q, show: true, gone: undefined }, 240, 130); L.push(h('div', { cls: 'pc-stage' }, pic), box('open', t('pc_long'), v, Math.max(K.open[0], Math.ceil(d ? q.d : q.w)), K.open[1], (i, x) => { i.open = x; }), h('p', { cls: 'hint' }, t('pc_openHow'))); }
  if (K.up) L.push(box('up', t('pc_up'), upOf(q), 0, Math.max(0, Math.round(S.room.h - q.h)), (i, x) => { i.up = x; }), h('p', { cls: 'hint' }, t('pc_upHow')));
  sheet(asks(q.kind) && !K.up ? t('pc_' + asks(q.kind)) : thing(q.kind), L);
}

/* ---------- places of their own ---------- */
/* where this piece belongs because of another one, or null. May also change its size (a curtain is as wide as its window). of = a desk that loses its drawn chair */
export function near(room, it) {
  const ws = walls(room.poly), of = (...r) => room.items.filter(i => r.includes(i.kind) || r.includes(role(i))), free = p => !blocked({ ...room, items: room.items.filter(i => i.id !== it.id) }, { ...it, ...p }).length, first = L => L.find(p => p && free(p)) || null, at = (b, x, y, r = 0) => { const p = toWorld(b, x, y); return { x: p[0], y: p[1], r: turn(b.r + r) }; }, taken = (x, y, k) => room.items.some(i => i.kind === k && Math.hypot(i.x - x, i.y - y) < 40), b = bounds(room.poly);
  const wall = (o, w, more) => { const q = ws[o.wall]; if (!q) return null; const W = Math.min(w, q.len), a = Math.max(W / 2, Math.min(q.len - W / 2, o.at + o.w / 2)), c = onWall(q, a, it.d / 2); return { x: c[0], y: c[1], r: facing(q.n), w: W, ...more }; };
  switch (it.kind) {
    case 'pendant': { const up = Math.max(0, room.h - it.h), T = of('table', 'coffee', 'bed').sort((a, b) => ['table', 'coffee', 'bed'].indexOf(role(a)) - ['table', 'coffee', 'bed'].indexOf(role(b))).find(i => !taken(i.x, i.y, 'pendant')); return first([T && { x: T.x, y: T.y, r: T.r, up }, { x: (b[0] + b[2]) / 2, y: (b[1] + b[3]) / 2, r: 0, up }]) || null; }
    case 'curtain': { const h = Math.max(50, Math.min(it.h, room.h - 8)); for (const o of room.openings.filter(o => o.kind === 'window' || o.kind === 'balcony')) { const p = wall(o, o.w + 40, { h }); if (p && !taken(p.x, p.y, 'curtain')) return p; } return null; }
    case 'radiator': return first(room.openings.filter(o => o.kind === 'window' && o.sill >= it.h + 5).map(o => { const p = wall(o, Math.max(40, Math.min(it.w, o.w)), {}); return p && !taken(p.x, p.y, 'radiator') ? p : null; }));
    case 'aircon': { const up = Math.max(0, Math.min(it.up === undefined ? 215 : it.up, room.h - it.h - 10)); return first(ws.filter(w => w.len > it.w + 20).sort((a, c) => (room.openings.some(o => o.wall === a.i && o.kind !== 'door') ? 1 : 0) - (room.openings.some(o => o.wall === c.i && o.kind !== 'door') ? 1 : 0) || c.len - a.len).map(w => { const c = onWall(w, w.len / 2, it.d / 2); return { x: c[0], y: c[1], r: facing(w.n), up }; })); }
    case 'walltv': return first(of('tv', 'sideboard', 'fireplace').filter(i => i.kind !== 'walltv').map(i => ({ ...at(i, 0, -i.d / 2 + it.d / 2), up: Math.min(Math.max(95, Math.round(i.h) + 10), Math.max(0, room.h - it.h)) })));
    case 'wallunit': return first(of('sink', 'hob', 'counter').map(i => ({ ...at(i, 0, -i.d / 2 + it.d / 2), w: Math.max(30, Math.min(400, i.w)) })).filter(p => !taken(p.x, p.y, 'wallunit')));
    case 'speaker': return first(of('tv').flatMap(i => [1, -1].map(s => at(i, s * (i.w / 2 + it.w / 2 + 10), i.kind === 'walltv' ? it.d / 2 - i.d / 2 : -i.d / 2 + it.d / 2 + 2))));
    case 'stool': return first(of('island').flatMap(i => [-0.3, 0, 0.3, 0.45].map(k => at(i, k * i.w, -i.d / 2 - it.d / 2 - 2, 0))).filter(p => !taken(p.x, p.y, 'stool')));
    /* its two closed sides belong to a corner of the room: the one with free floor before it that is farthest from the doors */
    case 'cornerdesk': case 'cornerbath': { const s = it.flip ? -1 : 1, D = room.openings.filter(o => o.kind === 'door' || o.kind === 'balcony').map(o => ws[o.wall] && onWall(ws[o.wall], o.at + o.w / 2, 0)).filter(Boolean), L = [];
      for (const v of room.poly) for (const r of [0, 90, 180, 270]) { const c = toWorld({ x: 0, y: 0, r }, s * it.w / 2, -it.d / 2), p = { x: v[0] - c[0], y: v[1] - c[1], r }; if (!free(p)) continue; const f = toWorld({ ...it, ...p }, 0, 30); L.push([(blocked(room, { ...make('other'), id: it.id, w: it.w, d: it.d + 60, x: f[0], y: f[1], r }).length ? 0 : 1e4) + Math.min(1e3, ...D.map(q => Math.hypot(q[0] - p.x, q[1] - p.y))), p]); }
      return L.length ? L.sort((a, c) => c[0] - a[0])[0][1] : null; }
    case 'office': for (const i of of('desk').filter(i => i.seats !== 0)) { const a = arms(i), p = bent(i) ? at(i, a.s * (i.w / 2 - a.c - 24), -i.d / 2 + a.m + 26, a.s * 45 + 180) : at(i, 0, i.d / 2 + it.d * 0.24, 180); if (free(p)) return { ...p, of: i.id }; } return null;
  } return null;
}
/* the two bedside tables of a bed, each only where it fits */
export function beside(room, items, bed) { const out = items.slice(); for (const s of [-1, 1]) { const n = make('night'), p = toWorld(bed, s * (bed.w / 2 + n.w / 2 + 1), -bed.d / 2 + n.d / 2); Object.assign(n, { x: p[0], y: p[1], r: bed.r, guess: true }); if (!blocked({ ...room, items: out }, n).length) out.push(n); } return out; }
