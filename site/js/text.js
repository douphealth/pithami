/* Words. The product's name lives here and only here (plus index.html and app.webmanifest, see README). */
export const BRAND = { el: 'Πιθαμή', en: 'Pithami' };
let L = 'el'; export const lang = () => L; export const setLang = l => { L = l === 'en' ? 'en' : 'el'; };
export const _ = (el, en) => L === 'en' ? en : el;
const N = v => v.toFixed(2).replace('.', L === 'en' ? '.' : ',');
export const metres = cm => N(cm / 100) + ' m';
export const cms = cm => Math.round(cm) + ' cm';
export const sqm = m2 => m2.toFixed(1).replace('.', L === 'en' ? '.' : ',') + ' m²';
export const one = v => v.toFixed(1).replace('.', L === 'en' ? '.' : ',');

const K = { sofa: ['Καναπές', 'Sofa'], corner: ['Γωνιακός καναπές', 'Corner sofa'], armchair: ['Πολυθρόνα', 'Armchair'], pouf: ['Πουφ', 'Pouf'], coffee: ['Τραπεζάκι', 'Coffee table'], tv: ['Τηλεόραση', 'TV'], bookcase: ['Βιβλιοθήκη', 'Bookcase'], sideboard: ['Μπουφές', 'Sideboard'], console: ['Κονσόλα', 'Console'], dining: ['Τραπέζι', 'Dining table'], round: ['Στρογγυλό τραπέζι', 'Round table'], bench: ['Πάγκος', 'Bench'], bed: ['Διπλό κρεβάτι', 'Double bed'], single: ['Μονό κρεβάτι', 'Single bed'], crib: ['Κούνια', 'Crib'], night: ['Κομοδίνο', 'Nightstand'], wardrobe: ['Ντουλάπα', 'Wardrobe'], dresser: ['Συρταριέρα', 'Dresser'], mirror: ['Καθρέφτης', 'Mirror'], desk: ['Γραφείο', 'Desk'], shelf: ['Ράφια', 'Shelves'], piano: ['Πιάνο', 'Piano'], sink: ['Νεροχύτης', 'Kitchen sink'], hob: ['Κουζίνα', 'Cooker'], counter: ['Πάγκος κουζίνας', 'Worktop'], fridge: ['Ψυγείο', 'Fridge'], island: ['Νησίδα', 'Island'], washer: ['Πλυντήριο', 'Washing machine'], lamp: ['Φωτιστικό δαπέδου', 'Floor lamp'], plant: ['Φυτό', 'Plant'], rug: ['Χαλί', 'Rug'], shoes: ['Παπουτσοθήκη', 'Shoe cabinet'], coat: ['Κρεμάστρα', 'Coat rack'], wc: ['Λεκάνη', 'Toilet'], basin: ['Νιπτήρας', 'Basin'], bath: ['Μπανιέρα', 'Bathtub'], shower: ['Ντουζιέρα', 'Shower'] };
export const kind = k => (K[k] || [k, k])[L === 'en' ? 1 : 0];
const G = { living: ['Σαλόνι', 'Living'], dining: ['Τραπεζαρία', 'Dining'], bedroom: ['Υπνοδωμάτιο', 'Bedroom'], work: ['Γραφείο', 'Work'], kitchen: ['Κουζίνα', 'Kitchen'], bath: ['Μπάνιο', 'Bathroom'], small: ['Μικρά', 'Small things'] };
export const group = k => G[k][L === 'en' ? 1 : 0];
const T = { living: ['Σαλόνι', 'Living room'], bedroom: ['Υπνοδωμάτιο', 'Bedroom'], kitchen: ['Κουζίνα', 'Kitchen'], dining: ['Τραπεζαρία', 'Dining room'], office: ['Γραφείο', 'Office'], kids: ['Παιδικό', "Child's room"], studio: ['Γκαρσονιέρα', 'Studio'], hall: ['Είσοδος', 'Hallway'], bath: ['Μπάνιο', 'Bathroom'] };
export const roomType = k => T[k][L === 'en' ? 1 : 0];
const O = { space: ['Περισσότερος χώρος', 'More space'], light: ['Καλύτερο φως', 'Better light'], people: ['Για περισσότερο κόσμο', 'For more people'], store: ['Περισσότερη αποθήκευση', 'More storage'] };
export const goal = k => O[k][L === 'en' ? 1 : 0];
const OS = { space: ['Χώρος', 'Space'], light: ['Φως', 'Light'], people: ['Κόσμος', 'People'], store: ['Ράφια', 'Storage'] };
export const goalShort = k => k ? OS[k][L === 'en' ? 1 : 0] : L === 'en' ? 'Now' : 'Τώρα';
const P = { door: ['Πόρτα', 'Door'], window: ['Παράθυρο', 'Window'], balcony: ['Μπαλκονόπορτα', 'Balcony door'], opening: ['Άνοιγμα χωρίς πόρτα', 'Open passage'], radiator: ['Σώμα καλοριφέρ', 'Radiator'], socket: ['Πρίζα', 'Socket'], tvsocket: ['Πρίζα τηλεόρασης', 'TV socket'] };
export const part = k => P[k][L === 'en' ? 1 : 0];
const F = { oak: ['Δρυς', 'Oak boards'], walnut: ['Σκούρο ξύλο', 'Dark boards'], herring: ['Ψαροκόκαλο', 'Herringbone'], tile: ['Πλακάκι', 'Tiles'], marble: ['Μάρμαρο', 'Marble'], mosaic: ['Μωσαϊκό', 'Terrazzo'] };
export const floorName = k => F[k][L === 'en' ? 1 : 0];
const Y = { shutter: ['Παντζούρι', 'Shutter'], pome: ['Ρόδι', 'Pomegranate'], olive: ['Ελιά', 'Olive'], lavender: ['Λεβάντα', 'Lavender'], night: ['Βράδυ', 'Evening'], chalk: ['Κιμωλία', 'Chalk'] };
export const styleName = k => Y[k][L === 'en' ? 1 : 0];
const D = { n: ['βόρεια', 'north'], ne: ['βορειοανατολικά', 'north-east'], e: ['ανατολικά', 'east'], se: ['νοτιοανατολικά', 'south-east'], s: ['νότια', 'south'], sw: ['νοτιοδυτικά', 'south-west'], w: ['δυτικά', 'west'], nw: ['βορειοδυτικά', 'north-west'] };
export const windName = k => D[k][L === 'en' ? 1 : 0];

/* what each mark means, in the person's words, and where the number comes from */
export const SRC = {
  walk: { u: 'https://www.access-board.gov/ada/', t: () => _('Καθαρό πέρασμα 91,5 cm: ADA Standards 2010, §403.5.1. Κάτω από 60 cm περνάς στο πλάι.', 'Clear way 91.5 cm: ADA Standards 2010, §403.5.1. Below 60 cm you walk sideways.') },
  door: { u: 'https://www.access-board.gov/ada/', t: () => _('Η πόρτα μετριέται ανοιχτή στις 90 μοίρες: ADA Standards 2010, §404.2.3.', 'A door is measured open at 90 degrees: ADA Standards 2010, §404.2.3.') },
  tv: { u: 'https://en.wikipedia.org/wiki/Optimum_HDTV_viewing_distance', t: () => _('Οθόνη που γεμίζει 30 μοίρες, δηλαδή 1,63 φορές η διαγώνιος. Οδηγία SMPTE EG 18 για αίθουσες, αποσυρμένη, που χρησιμοποιείται ακόμη ως κανόνας για το σπίτι.', 'Screen filling 30 degrees, 1.63 times its diagonal. From SMPTE EG 18 for cinemas, withdrawn, still the usual rule at home.') },
  talk: { u: 'https://houseplanshelper.com/conversation-area.html', t: () => _('Άνετη κουβέντα στα 2,1 με 2,8 m από κεφάλι σε κεφάλι. Οδηγός σχεδιασμού, όχι πρότυπο.', 'Easy talk at 2.1 to 2.8 m from head to head. A design guide, not a standard.') },
  coffee: { u: 'https://www.homesandgardens.com/interior-design/living-rooms/a-guide-to-living-room-clearances-measurements-and-spacing', t: () => _('Τραπεζάκι 40 με 46 cm από τον καναπέ. Οδηγός διακόσμησης, όχι πρότυπο.', 'Coffee table 40 to 46 cm from the sofa. A decorating guide, not a standard.') },
  table: { u: 'https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf', t: () => _('Πίσω από την άκρη του τραπεζιού: 81 cm για να κάτσεις, 91 cm για να περάσει κάποιος στο πλάι, 112 cm για να περάσει κανονικά. NKBA Kitchen Planning Guidelines.', 'Behind the table edge: 81 cm to sit, 91 cm to edge past, 112 cm to walk past. NKBA Kitchen Planning Guidelines.') },
  bed: { u: 'https://www.gov.uk/government/publications/access-to-and-use-of-buildings-approved-document-m', t: () => _('75 cm ελεύθερα δίπλα και στα πόδια του κρεβατιού: Approved Document M, τόμος 1, κατηγορία M4(2).', '75 cm clear beside and at the foot of the bed: Approved Document M, volume 1, category M4(2).') },
  desk: { u: 'https://www.osha.gov/etools/computer-workstations/workstation-environment', t: () => _('Οθόνη κάθετα στο παράθυρο για να μη θαμπώνει: OSHA. Το φως το υπολογίζουμε από τη θέση και το μέγεθος του παραθύρου.', 'Screen at a right angle to the window against glare: OSHA. Light is worked out from the window’s place and size.') },
  light: { u: '', t: () => _('Δικός μας υπολογισμός: πόσο παράθυρο «βλέπει» κάθε θέση και τι μπαίνει στη μέση. Δεν είναι μέτρηση με φωτόμετρο.', 'Our own sum: how much window each seat can see and what stands between. It is not a light-meter reading.') },
  front: { u: 'https://www.access-board.gov/ada/', t: () => _('Χώρος για να σταθείς και να ανοίξεις: 76 × 122 cm, ADA Standards 2010, §305.3.', 'Room to stand and open: 76 × 122 cm, ADA Standards 2010, §305.3.') },
  aisle: { u: 'https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf', t: () => _('Διάδρομος εργασίας 107 cm για έναν μάγειρα: NKBA Kitchen Planning Guidelines.', 'Work aisle 107 cm for one cook: NKBA Kitchen Planning Guidelines.') },
  tri: { u: 'https://kb.nkba.org/uploads/2022/05/Kitchen-Planning-Guidelines.pdf', t: () => _('Νεροχύτης, εστίες, ψυγείο: κάθε πλευρά 1,2 με 2,7 m, σύνολο έως 7,9 m. NKBA Kitchen Planning Guidelines.', 'Sink, hob, fridge: each side 1.2 to 2.7 m, 7.9 m in all at most. NKBA Kitchen Planning Guidelines.') },
  free: { u: 'https://www.access-board.gov/ada/', t: () => _('Κύκλος 152 cm για να στρίψει αμαξίδιο: ADA Standards 2010, §304.3.', 'A 152 cm circle lets a wheelchair turn: ADA Standards 2010, §304.3.') },
  tech: { u: '', t: () => _('Πρακτικός κανόνας: τίποτα μπροστά στο σώμα, πρίζα ως 60 cm από τηλεόραση και γραφείο.', 'Rule of thumb: nothing in front of the radiator, a socket within 60 cm of TV and desk.') }
};
const C = { walk: ['Περνάς άνετα;', 'Can you walk through?'], door: ['Ανοίγουν οι πόρτες;', 'Do the doors open?'], tv: ['Βλέπεις καλά τηλεόραση;', 'Good view of the TV?'], talk: ['Κουβεντιάζετε εύκολα;', 'Easy to talk?'], coffee: ['Φτάνεις το τραπεζάκι;', 'Coffee table in reach?'], table: ['Κάθεστε άνετα στο τραπέζι;', 'Room around the table?'], bed: ['Σηκώνεσαι εύκολα;', 'Easy to get out of bed?'], desk: ['Δουλεύεις καλά στο γραφείο;', 'Good place to work?'], light: ['Φτάνει το φως;', 'Does daylight reach you?'], front: ['Ανοίγουν ντουλάπια και συρτάρια;', 'Can you open the cupboards?'], tri: ['Μαγειρεύεις με λίγα βήματα;', 'Few steps when you cook?'], free: ['Έχει ελεύθερο πάτωμα;', 'Is there free floor?'], tech: ['Σώμα και πρίζες;', 'Radiator and sockets?'] };
export const ask = k => C[k][L === 'en' ? 1 : 0];
export function fact(c, who) {
  const f = c.f; switch (c.id) {
    case 'walk': return f.cm < 25 ? _(`Δεν φτάνεις: ${who(f)}`, `No way to: ${who(f)}`) : _(`Πιο στενό σημείο ${cms(f.cm)}, προς: ${who(f)}`, `Narrowest point ${cms(f.cm)}, on the way to: ${who(f)}`);
    case 'door': return f.n ? _(`Κάτι εμποδίζει: ${who(f)}`, `In the way: ${who(f)}`) : _('Ανοίγουν ολόκληρες', 'They open all the way');
    case 'tv': return _(`Κάθεσαι στα ${metres(f.cm)}, ιδανικά ${metres(f.ideal)}`, `You sit at ${metres(f.cm)}, ideally ${metres(f.ideal)}`) + (f.off > 25 ? _(`, στρίβεις ${Math.round(f.off)}°`, `, turning ${Math.round(f.off)}°`) : '') + (f.glare > 0.5 ? _(', το παράθυρο θαμπώνει', ', window glare') : '');
    case 'talk': return _(`${metres(f.cm)} ανάμεσα στις θέσεις`, `${metres(f.cm)} between seats`);
    case 'coffee': return _(`${cms(Math.max(0, f.cm))} από τον καναπέ`, `${cms(Math.max(0, f.cm))} from the sofa`);
    case 'table': return _(`${cms(f.cm)} πίσω από τις καρέκλες, από την άκρη του τραπεζιού`, `${cms(f.cm)} from the table edge to what is behind`);
    case 'bed': return f.single ? _(`${cms(Math.max(f.l, f.r))} στο πλάι`, `${cms(Math.max(f.l, f.r))} at the side`) : _(`${cms(f.l)} και ${cms(f.r)} στα πλάγια`, `${cms(f.l)} and ${cms(f.r)} at the sides`) + (f.win ? _(', κάτω από παράθυρο', ', under a window') : '');
    case 'desk': return (f.near ? _(`${metres(f.near)} από το παράθυρο`, `${metres(f.near)} from the window`) : _('Χωρίς παράθυρο', 'No window')) + _(`, ${cms(f.cm)} πίσω σου`, `, ${cms(f.cm)} behind you`);
    case 'light': return _(`Οι θέσεις παίρνουν το ${Math.round(f.v * 100)}% του φωτός που έχει δίπλα στο παράθυρο`, `Seats get ${Math.round(f.v * 100)}% of the light there is by the window`) + (f.cover > 0.2 ? _(', ένα παράθυρο κρύβεται', ', a window is covered') : '');
    case 'front': return _(`${cms(f.cm)} μπροστά: ${who(f)}`, `${cms(f.cm)} in front: ${who(f)}`);
    case 'tri': return _(`${metres(f.cm)} ο γύρος νεροχύτης, εστίες, ψυγείο`, `${metres(f.cm)} round sink, hob and fridge`);
    case 'free': return _(`Χωράει κύκλος ${metres(f.cm)}, ελεύθερα ${sqm(f.m2)}`, `Fits a circle of ${metres(f.cm)}, ${sqm(f.m2)} free`);
    case 'tech': return (f.heat ? _('Κάτι κρύβει το σώμα', 'The radiator is covered') : _('Το σώμα είναι ελεύθερο', 'The radiator is free')) + (f.plug !== null && f.plug > 60 ? _(`, πρίζα στα ${cms(f.plug)}`, `, socket ${cms(f.plug)} away`) : '');
  } return '';
}
