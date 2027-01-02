/* Every word the app says, in Greek and English. t('key', {cm: 12}) fills {cm}.
   Things have their own table below, because Greek needs their forms. */
let L = 'en';
export const lang = () => L;
export const setLang = l => { L = l === 'el' ? 'el' : 'en'; };

const W = {
  furnitureDownload: ['Λήψη 6,5 MB για αναγνώριση επίπλων στη συσκευή; Η ακύρωση επιτρέπει χειροκίνητη προσθήκη.', 'Download 6.5 MB for on-device furniture recognition? Cancel to place items manually.'],
  ceiling: ['Ύψος οροφής', 'Ceiling height'],
  tooTall: ['Ξεπερνά την οροφή κατά {n} εκ.', 'Too tall by {n} cm'],
  closeTop: ['Μένουν {n} εκ. ως την οροφή. Έλεγξε τη συναρμολόγηση.', '{n} cm to ceiling. Check assembly space.'],
  roofNone: ['δεν έχει μετρηθεί', 'not measured'],
  roofAsk: ['Μέτρησε το ύψος ως το ταβάνι. Αυτό έχει ύψος {n} εκ.', 'Measure the ceiling height. This is {n} cm tall.'],
  roofOpen: ['Το ύψος ως το ταβάνι δεν ελέγχθηκε.', 'The height to the ceiling was not checked.'],
  a_floor: ['Χωράει στο δάπεδο', 'Fits on the floor'], a_allFloor: ['Όλα χωράνε στο δάπεδο', 'All fit on the floor'],
  roofFloor: ['Χωράει στο δάπεδο. Το ταβάνι δεν έχει μετρηθεί.', 'It fits on the floor. The ceiling has not been measured.'],
  estimated: ['Εκτίμηση', 'Estimated'],
  calEstimate: ['Εκτίμηση με αναφορά', 'Estimated (calibrated)'],
  draftStatus: ['Πρόχειρο (χωρίς τοίχους)', 'Incomplete draft (no walls)'],
  illustrativeStatus: ['Ενδεικτικό παράδειγμα', 'Illustrative draft'],
  entered: ['Δηλωμένες διαστάσεις', 'Entered sizes'],
  measured: ['Μετρημένο', 'Measured'],
  verifiedDims: ['Μέτρησα και τις τρεις διαστάσεις', 'I measured all three dimensions'],
  w3_1: ['Χώρος', 'Space'], w3_2: ['Έπιπλο', 'Furniture'], w3_3: ['Απόφαση', 'Decision'], w3_n: ['Βήμα {n} από 3: {w}', 'Step {n} of 3: {w}'],
  confirmRoom: ['Μέτρησα μήκος, πλάτος και ύψος', 'I measured length, width and height'],
  openingOnly: ['Άνοιγμα {w} × {h} εκ. · {s} με περιθώριο 3 εκ. ανά πλευρά', 'Opening {w} × {h} cm · {s} with 3 cm per side'],
  openingFit: ['περνάει', 'passes'],
  openingTight: ['χωράει μόνο με μικρότερο περιθώριο', 'needs less clearance'],
  openingBlocked: ['Άνοιγμα {w} × {h} εκ. · δεν περνάει ούτε χωρίς περιθώριο', 'Opening {w} × {h} cm · blocked even at zero clearance'],
  openingAsk: ['Μέτρησε την πόρτα. Αν είναι {w} × {h} εκ., {s}.', 'Measure the door. If it is {w} × {h} cm, the piece {s}.'],
  openingAskPiece: ['Μέτρησε το έπιπλο. Με το συνηθισμένο μέγεθος {s} από την πόρτα {w} × {h} εκ.', 'Measure the piece. At its usual size it {s} at the {w} × {h} cm door.'],
  openingJust: ['περνάει οριακά', 'only just passes'],
  openingNot: ['δεν περνάει', 'does not pass'],
  openingNo: ['δεν περνάει ούτε χωρίς περιθώριο', 'blocked even at zero clearance'],
  limitations: ['Κάθε εμπόδιο ελέγχεται χωριστά. Η στροφή ή η αλλαγή θέσης ανάμεσά τους μπορεί να μη γίνεται.', 'Obstacles are tested separately. Turns and changes of orientation between them may be impossible.'],
  limit: ['Περιοριστικό σημείο', 'Limiting obstacle'],
  cartons: ['Κιβώτια αποστολής', 'Shipping cartons'],
  carton: ['Κιβώτιο', 'Carton'],
  addBox: ['Προσθήκη κιβωτίου', 'Add carton'],
  clearBoxes: ['Χρήση συναρμολογημένου επίπλου', 'Use assembled piece'],
  boxHint: ['Βάλε τις εξωτερικές διαστάσεις κάθε κιβωτίου σε εκ. από τον προμηθευτή. Ο έλεγχος δωματίου αφορά το συναρμολογημένο έπιπλο.', 'Use the supplier’s outside dimensions in cm for each carton. Room fit uses the assembled piece.'],
  boxError: ['Συμπλήρωσε όλες τις διαστάσεις με θετικούς αριθμούς έως 2.000 εκ.', 'Enter every dimension from 1 to 2,000 cm.'],
  marginError: ['Αβεβαιότητα ανά πλευρά (εκ.)', 'Uncertainty per side (cm)'],
  assembled: ['Συναρμολογημένο', 'Assembled'],
  roomFit: ['Στο δωμάτιο', 'Room fit'],
  delivery: ['Παράδοση', 'Delivery'],
  previewSize: ['Εκτίμηση από φωτογραφία. Έλεγξε κάθε διάσταση με μέτρο.', 'Photo estimate. Check each dimension with a tape.'],
  wallsUnknown: ['Οι τοίχοι δεν επιβεβαιώθηκαν','Walls unconfirmed'],
  unknownWall: ['Άγνωστα όρια τοίχων. Σύρε τις γωνίες στη θέση τους ή βάλε διαστάσεις με το χέρι.', 'Wall boundaries unknown. Drag the corners into place or enter dimensions manually.'],
  manualSize: ['Βάλε διαστάσεις', 'Enter dimensions'],
  photoGuide: ['Εκτίμηση από φωτογραφία','Estimate from a photo'],
  guideLink: ['Οδηγοί μέτρησης','Measurement guides'],
  moreTools: ['Άλλα εργαλεία', 'More tools'],
  assistants: ['Βοήθεια στη μέτρηση', 'Measurement options'],
  allowNets: ['Να κατέβουν περίπου 42 MB για αναγνώριση στη συσκευή; Η φωτογραφία μένει εδώ. Με ακύρωση συνεχίζεις χειροκίνητα.', 'Download about 42 MB for on-device recognition? Photos stay on this device. Cancel to continue manually.'],
  corner0: ['Πάνω αριστερά','Top left'], corner1: ['Πάνω δεξιά','Top right'],
  corner2: ['Κάτω δεξιά','Bottom right'], corner3: ['Κάτω αριστερά','Bottom left'],
  four: ['Επιβεβαίωσε τις τέσσερις γωνίες', 'Confirm all four corners'],
  photoBeta: ['Φωτογραφία · δοκιμαστική εκτίμηση', 'Photo · assisted estimate (beta)'],
  // key: [Greek, English]
  brand: ['Πιθαμή', 'Pithami'],
  title: ['Πιθαμή: τι χωράει στο δωμάτιό σου και πού', 'Pithami: what fits in your room, and where'],
  back: ['Πίσω', 'Back'], undo: ['Πίσω ένα βήμα', 'Undo'], redo: ['Μπροστά ένα βήμα', 'Redo'], more: ['Περισσότερα', 'More'], close: ['Κλείσε', 'Close'], next: ['Συνέχεια', 'Next'], done: ['Έτοιμο', 'Done'],
  otherLang: ['English', 'Ελληνικά'], otherShort: ['EN', 'ΕΛ'],
  m: ['μ.', 'm'], cm: ['εκ.', 'cm'], sqm: ['τ.μ.', 'm²'], about: ['περίπου', 'about'],

  // 1 size
  h_size: ['Πόσο είναι το δωμάτιο;', 'How big is the room?'],
  s_example: ['Παράδειγμα. Γράψε τα δικά σου.', 'An example. Type your own numbers.'],
  s_area: ['{n} τετραγωνικά', '{n} square metres'], s_areaGuest: ['{n} τ.μ. Τα έπιπλα είναι παράδειγμα.', '{n} m². The furniture is an example.'], s_area_about: ['Περίπου {n} τετραγωνικά', 'About {n} square metres'],
  length: ['Μήκος', 'Length'], width: ['Πλάτος', 'Width'], depth: ['Βάθος', 'Depth'], height: ['Ύψος', 'Height'],
  noTape: ['Δεν έχω μέτρο', 'I have no tape measure'], notRect: ['Δεν είναι ορθογώνιο', 'Not a rectangle'],
  minRoom: ['Το μικρότερο που γίνεται είναι 1 μέτρο.', 'The smallest I can draw is 1 metre.'], maxRoom: ['Το μεγαλύτερο που γίνεται είναι 15 μέτρα.', 'The largest I can draw is 15 metres.'],
  goOn: ['Συνέχισε: {name}', 'Continue: {name}'],
  wallN: ['Αυτός ο τοίχος', 'This wall'],

  // 2 door, window
  h_door: ['Πάτα εκεί που είναι η πόρτα', 'Tap where the door is'], s_door: ['Πάτα πάνω στον τοίχο.', 'Tap on the wall.'],
  h_window: ['Τώρα το παράθυρο', 'Now the window'], s_window: ['Πάτα την πόρτα ξανά για να ανοίγει αλλιώς.', 'Tap the door again to make it open the other way.'],
  h_window2: ['Έχει κι άλλο παράθυρο;', 'Another window?'], s_window2: ['Πάτα και άλλον τοίχο, αλλιώς συνέχισε.', 'Tap another wall, or go on.'],
  noWindow: ['Δεν έχει παράθυρο', 'No window'], aWindow: ['Παράθυρο', 'Window'], aBalcony: ['Μπαλκονόπορτα', 'Balcony door'], aDoor: ['Πόρτα', 'Door'], anOpening: ['Άνοιγμα χωρίς πόρτα', 'Open passage'],
  flip: ['Άνοιξέ την αλλιώς', 'Open the other way'], remove: ['Βγάλ’ το', 'Remove'], takeOut: ['Βγάλε', 'Remove'],
  addDoor: ['Κι άλλη πόρτα', 'Another door'],

  // 3 pick
  h_pick: ['Τι θέλεις να χωρέσει;', 'What should fit?'], s_pick: ['Πάτα ένα. Το μέγεθος το αλλάζεις μετά.', 'Tap one. You can change its size next.'],
  other: ['Άλλο', 'Other'], allThings: ['Όλα τα έπιπλα', 'All furniture'],
  g_living: ['Σαλόνι', 'Living room'], g_dining: ['Τραπεζαρία', 'Dining'], g_bedroom: ['Υπνοδωμάτιο', 'Bedroom'], g_work: ['Γραφείο', 'Work'], g_kitchen: ['Κουζίνα', 'Kitchen'], g_bath: ['Μπάνιο', 'Bathroom'], g_small: ['Μικρά', 'Small things'], g_hall: ['Είσοδος', 'Hall'],

  // 4 answer
  a_estimatedFit: ['Μάλλον χωράει', 'Likely fits'],
  a_fits: ['Χωράει', 'It fits'], a_tight: ['Στριμωχτά', 'It’s tight'], a_tightLong: ['Χωράει, αλλά στριμωχτά', 'It fits, but it is tight'], a_no: ['Δεν χωράει', 'It does not fit'], a_here: ['Εδώ όχι', 'Not here'], a_wait: ['Μετράω…', 'Measuring…'],
  a_all: ['Χωράνε όλα', 'It all fits'], a_allTight: ['Στριμωχτά', 'It’s tight'], a_allNo: ['Κάτι δεν χωράει', 'Something does not fit'], a_empty: ['Άδειο δωμάτιο', 'Empty room'],
  l_pass: ['Έχεις {cm} εκ. να περάσεις', 'You have {cm} cm to pass'], l_lack: ['Λείπουν {cm} εκ.', '{cm} cm too big'], l_lackW: ['Λείπουν {cm} εκ. στο πλάτος', '{cm} cm too wide'], l_lackD: ['Λείπουν {cm} εκ. στο βάθος', '{cm} cm too deep'],
  l_free: ['Χωράει, με όλα τα άλλα στη θέση τους', 'It fits, with everything else where it is'], l_noDoor: ['Χωράει στον χώρο', 'There is room for it'], l_addDoor: ['Βάλε την πόρτα, να δούμε και το πέρασμα', 'Add the door to check the way past'],
  l_elsewhere: ['Στο πράσινο χωράει', 'It fits on the green'], l_noplace: ['Δεν βρήκα ελεύθερη θέση όπως είναι τα άλλα.', 'No free place with the others where they are.'],
  green: ['Πράσινο: χωράει κι εδώ', 'Green: it also fits here'],
  largest: ['Το πιο φαρδύ που χωράει: {cm} εκ.', 'The widest that fits: {cm} cm'], makeIt: ['Κάν’ το {cm}', 'Make it {cm}'],
  moveThere: ['Βάλ’ το εκεί', 'Put it there'],
  addMore: ['Βάλε κι άλλο έπιπλο', 'Add another piece'], better: ['Βρες μου καλύτερη διάταξη', 'Find me a better layout'],
  betterShort: ['Καλύτερη διάταξη', 'Better layout'], seeReal: ['Δες το στο δωμάτιό σου', 'See it in your room'],
  turn: ['Γύρισε', 'Turn'], lock: ['Αυτό δεν το κουνάω', 'This stays here'], locked: ['Μένει εδώ', 'Stays here'], unlock: ['Μπορεί να κουνηθεί', 'It can move'],
  doorOk: ['Περνάει από την πόρτα: θέλει {need}, έχεις {have} εκ.', 'It goes through the door: needs {need}, you have {have} cm.'], doorNo: ['Δεν περνάει από την πόρτα: θέλει {need}, έχεις {have} εκ.', 'It will not go through the door: needs {need}, you have {have} cm.'], doorApart: ['Από την πόρτα περνάει μόνο λυμένο: θέλει {need}, έχεις {have} εκ.', 'It goes through the door only in pieces: needs {need}, you have {have} cm.'], doorNear: ['Από την πόρτα ίσως περάσει χωρίς πόδια: θέλει {need}, έχεις {have} εκ.', 'It may go through the door without its feet: needs {need}, you have {have} cm.'], usual: ['συνηθισμένο', 'usual'],
  doorGuess: ['Το άνοιγμα της πόρτας είναι υπόθεση. Μέτρησέ το.', 'The door width is a guess. Measure it.'],
  sizeGuess: ['Συνηθισμένο μέγεθος. Βάλε το δικό σου.', 'A usual size. Put in your own.'],
  measures: ['Μέτρα', 'Size'], seats: ['Θέσεις', 'Seats'], flipSide: ['Γωνία από την άλλη', 'Corner on the other side'], another: ['Ένα ίδιο ακόμη', 'One more like this'],
  gapHow: ['Πόσο μακριά;', 'How far?'],
  tips_drag: ['Σύρε το με το δάχτυλο', 'Drag it with your finger'],
  n_things: ['{n} έπιπλα', '{n} pieces'], one_thing: ['1 έπιπλο', '1 piece'],

  l_passWide: ['Περνάς άνετα', 'Plenty of room to pass'], l_passOnly: ['Μόνο {cm} εκ. να περάσεις', 'Only {cm} cm to pass'],
  least: ['Το μικρότερο είναι {cm} εκ.', 'The smallest is {cm} cm.'], most: ['Το μεγαλύτερο είναι {cm} εκ.', 'The largest is {cm} cm.'], view3dShort: ['3D', '3D'], fromCorner: ['Από τη γωνία', 'From the corner'],

  // warnings
  w_overlap: ['{A} πέφτει {cm} εκ. πάνω {sb}', '{A} overlaps {b} by {cm} cm'], w_overlapWall: ['{A} περισσεύει {cm} εκ.', '{A} sticks out by {cm} cm'], w_outside: ['{A} βγαίνει {cm} εκ. έξω', '{A} is {cm} cm outside the room'],
  w_door: ['Η πόρτα χτυπάει {sb}', 'The door hits {b}'], w_pass: ['Εδώ περνάς με μόνο {cm} εκ.', 'Only {cm} cm to pass here'], w_passNo: ['Δεν περνάς από εδώ', 'You cannot get through here'], w_passTo: ['Μόνο {cm} εκ. για να φτάσεις {sb}', 'Only {cm} cm to get to {b}'],
  w_front: ['{A} δεν ανοίγει καλά: {cm} εκ. μπροστά', '{A} will not open fully: {cm} cm in front'], w_frontSit: ['{A} έχει μόνο {cm} εκ. μπροστά', '{A} has only {cm} cm in front'], w_bedWall: ['Το κρεβάτι κολλάει στον τοίχο από τη μία', 'One side of the bed is against the wall'], w_bed: ['Μόνο {cm} εκ. δίπλα στο κρεβάτι', 'Only {cm} cm beside the bed'], w_window: ['{A} κρύβει το παράθυρο', '{A} covers the window'],
  fix: ['Διόρθωσέ το', 'Fix it'], show: ['Δείξε μου', 'Show me'], moreWarn: ['+{n} ακόμη', '+{n} more'], warnTitle: ['Τι να προσέξεις', 'What to watch'], fixed: ['Διορθώθηκε', 'Fixed'], noFix: ['Αυτό δεν διορθώνεται με μία κίνηση.', 'One move cannot fix this.'],

  // 5 better
  h_better: ['Καλύτερη διάταξη', 'A better layout'], b_failed: ['Η αναζήτηση δεν δούλεψε', 'The search did not work'], b_failedMore: ['Το δωμάτιό σου έμεινε όπως ήταν.', 'Your room is as you left it.'], b_looking: ['Δοκιμάζω διατάξεις…', 'Trying layouts…'], b_none: ['Η δική σου είναι ήδη η καλύτερη που βρήκα', 'Yours is already the best I found'], b_noneMore: ['Δοκίμασα τα έπιπλά σου και αλλιώς. Καμία άλλη θέση δεν δίνει 10 εκ. περισσότερα στο πιο στενό σημείο.', 'I tried your pieces in other places. None gives 10 cm more at the tightest point.'],
  goal_space: ['Περνάς πιο άνετα', 'More room to pass'], goal_light: ['Πιο πολύ φως', 'More light'], goal_seats: ['Κάθονται πιο πολλοί', 'More seats'],
  goalShort_space: ['Πέρασμα', 'Passage'], goalShort_light: ['Φως', 'Light'], goalShort_seats: ['Θέσεις', 'Seats'], filmShort: ['Βιντεάκι', 'Film'], onPlan: ['Στο σχέδιο', 'On the plan'], proposal: ['Πρόταση', 'Proposal'],
  q_real: ['Έτσι είναι σήμερα τα έπιπλα;', 'Is this how they stand today?'], q_why: ['Για να δεις τι κερδίζεις στ’ αλήθεια.', 'So that you see what you really gain.'], q_yes: ['Ναι, έτσι είναι', 'Yes, like this'], q_no: ['Όχι, τα έβαλες εσύ', 'No, you put them there'], q_move: ['Αλλιώς πήγαινε πίσω και σύρε τα εκεί που είναι.', 'Or go back and drag them to where they are.'],
  k_passAlone: ['πέρασμα {to} εκ.', '{to} cm to pass'],
  gain: ['Κερδίζεις', 'You gain'], lose: ['Χάνεις', 'You lose'], movesN: ['Μετακινείς {n} έπιπλα', 'You move {n} pieces'], moves1: ['Μετακινείς 1 έπιπλο', 'You move 1 piece'], nothing: ['Τίποτα', 'Nothing'],
  k_pass: ['πέρασμα {to} εκ. αντί για {from}', '{to} cm to pass instead of {from}'], k_passLess: ['πέρασμα {to} εκ. αντί για {from}', '{to} cm to pass instead of {from}'], k_warnings: ['{from} προβλήματα έγιναν {to}', '{from} problems became {to}'], k_light: ['πιο κοντά στο παράθυρο', 'closer to the window'], k_lightLess: ['λίγο φως', 'some light'], k_seats: ['{to} θέσεις αντί για {from}', '{to} seats instead of {from}'], k_seatsLess: ['{to} θέσεις αντί για {from}', '{to} seats instead of {from}'], k_free: ['πιο ελεύθερο πάτωμα', 'more free floor'], k_freeLess: ['λίγο ελεύθερο πάτωμα', 'some free floor'],
  ideasShort: ['Ιδέες', 'Ideas'], before: ['Πριν', 'Before'], after: ['Μετά', 'After'], keepIt: ['Κράτα αυτή', 'Keep this one'], keepMine: ['Μένω στη δική μου', 'Keep mine'], film: ['Φτιάξε βιντεάκι', 'Make a short film'], slider: ['Σύρε από πριν σε μετά', 'Slide from before to after'],

  // menu
  wa_way: ['Μπαίνει στο σπίτι;', 'Will it fit through?'], wa_shop: ['Κάρτα για το μαγαζί', 'Card for the shop'], wa_mat: ['Πόσα υλικά θέλω;', 'How much do I need?'], wa_seeWay: ['Δες πώς', 'See how'],
  myRooms: ['Τα δωμάτιά μου', 'My rooms'], lineDraw: ['Γραμμικό σχέδιο', 'Line drawing'], newPhoto: ['Από φωτογραφία', 'From a photo'], newRoom: ['Νέο δωμάτιο', 'New room'], sendPic: ['Στείλε εικόνα', 'Send picture'], sendRoom: ['Στείλε το δωμάτιο', 'Send the room'], print: ['Τύπωσέ το σε κλίμακα', 'Print to scale'], look: ['Χρώματα', 'Colours'], shape: ['Σχήμα δωματίου', 'Room shape'], size: ['Μέγεθος δωματίου', 'Room size'], doors: ['Πόρτα', 'Door'], windowsToo: ['Παράθυρα', 'Windows'], view3d: ['Δες το σε 3D', 'See it in 3D'], view2d: ['Σχέδιο', 'Plan'], inPhoto: ['Στη δική σου φωτογραφία', 'In your own photo'], language: ['Γλώσσα', 'Language'],
  roomName: ['Όνομα', 'Name'], rename: ['Άλλαξε όνομα', 'Rename'], deleteRoom: ['Σβήσε το δωμάτιο', 'Delete the room'], deleted: ['Το «{name}» σβήστηκε', '“{name}” was deleted'], bringBack: ['Φέρ’ το πίσω', 'Bring it back'], aRoom: ['Δωμάτιο {n}', 'Room {n}'], openNow: ['Ανοιχτό τώρα', 'Open now'],
  keptHere: ['Τα δωμάτιά σου μένουν μόνο σε αυτή τη συσκευή.', 'Your rooms stay on this device only.'], keptApple: ['Το iPhone τα σβήνει αν δεν ανοίξεις την Πιθαμή για 7 μέρες. Στείλε το δωμάτιο στον εαυτό σου, ή βάλε την Πιθαμή στην αρχική οθόνη.', 'The iPhone may erase them after 7 days without a visit. Send the room to yourself, or add Pithami to the home screen.'], notKept: ['Δεν αποθηκεύεται σε αυτόν τον browser. Κατέβασε αντίγραφο πριν τον κλείσεις.', 'Not saved: this browser keeps nothing. Download a copy before you close it.'], full: ['Δεν αποθηκεύτηκε: ο χώρος είναι γεμάτος. Κατέβασε αντίγραφο.', 'Not saved: storage is full. Download a copy.'], saveCopy: ['Κατέβασε αντίγραφο', 'Download a copy'], lostRoom: ['«{name}»: διαγράφηκε σε άλλη καρτέλα. Οι τελευταίες αλλαγές σου εδώ δεν αποθηκεύτηκαν.', '“{name}” was deleted in another tab. Your last changes here were not saved.'], lostKeep: ['Κράτα το ως νέο αντίγραφο', 'Keep it as a new copy'],
  gotRoom: ['Σου έστειλαν ένα δωμάτιο', 'Someone sent you a room'], badLink: ['Ο σύνδεσμος δεν ανοίγει. Ζήτα να σου τον ξαναστείλουν.', 'This link does not open. Ask for it again.'],

  // share
  saveFile: ['Σώσε το αρχείο', 'Save the file'], copied: ['Ο σύνδεσμος αντιγράφηκε', 'Link copied'], copyThis: ['Αντίγραψε τον σύνδεσμο', 'Copy the link'], copy: ['Αντιγραφή', 'Copy'], holdPic: ['Κράτα πατημένη την εικόνα για να τη σώσεις.', 'Press and hold the picture to save it.'], savePic: ['Σώσε την εικόνα', 'Save the picture'], noName: ['Χωρίς το όνομα «Πιθαμή»', 'Without the name Pithami'], saveFilm: ['Σώσε το βίντεο', 'Save the film'], linkWhy: ['Όποιος τον ανοίξει βλέπει το δωμάτιο με τα έπιπλα. Δεν περνάει από δικό μας υπολογιστή.', 'Whoever opens it sees the room with its furniture. It never passes through a computer of ours.'], shareText: ['Το δωμάτιό μου', 'My room'], share: ['Στείλε', 'Send'],

  // no tape
  h_tape: ['Χωρίς μέτρο', 'Without a tape'], tiles: ['Μέτρα τα πλακάκια', 'Count the floor tiles'], tileSize: ['Πόσο είναι το ένα πλακάκι;', 'How big is one tile?'], tileCount: ['Πόσα πλακάκια έχει αυτός ο τοίχος;', 'How many tiles along this wall?'], tileUse: ['Βάλε {a} επί {b}', 'Use {a} by {b}'], tileHint: ['Ένα χαρτί Α4 έχει μήκος 29,7 εκ., σχεδόν ένα πλακάκι των 30.', 'A sheet of A4 is 29.7 cm long, almost one 30 cm tile.'],
  iphone: ['Με το iPhone', 'With the iPhone'], iphone1: ['Άνοιξε την εφαρμογή «Μέτρο» της Apple. Είναι ήδη στο κινητό σου.', 'Open Apple’s “Measure” app. It is already on your phone.'], iphone2: ['Μέτρα τους δύο τοίχους από γωνία σε γωνία.', 'Measure the two walls from corner to corner.'], iphone3: ['Γύρνα εδώ και γράψε τα δύο νούμερα.', 'Come back and type the two numbers.'], iphoneWarn: ['Το κινητό πέφτει έξω μερικά εκατοστά. Μέτρα με μέτρο πριν αγοράσεις.', 'The phone can be a few centimetres off. Check with a tape before you buy.'],
  aboutSize: ['Περίπου {a}. Μέτρα με μέτρο πριν αγοράσεις.', 'About {a}. Check with a tape before you buy.'],

  // shape
  h_shape: ['Τι σχήμα έχει;', 'What shape is it?'], rect: ['Ορθογώνιο', 'Rectangle'], shapeL: ['Σε γωνία, Γ', 'L-shaped'], slant: ['Κομμένη γωνία', 'Cut corner'], notch: ['Με εσοχή', 'With a recess'], bump: ['Με κολόνα', 'With a pillar'], turnShape: ['Γύρισε το σχήμα', 'Turn the shape'], s_shape: ['Σύρε τους τοίχους ή πάτα έναν αριθμό.', 'Drag the walls or tap a number.'],

  // look
  walls: ['Τοίχοι', 'Walls'], floor: ['Πάτωμα', 'Floor'],
  st_shutter: ['Παντζούρι', 'Shutter'], st_pome: ['Ρόδι', 'Pomegranate'], st_olive: ['Ελιά', 'Olive'], st_lavender: ['Λεβάντα', 'Lavender'], st_night: ['Βράδυ', 'Evening'], st_chalk: ['Κιμωλία', 'Chalk'],
  fl_oak: ['Δρυς', 'Oak'], fl_walnut: ['Σκούρο ξύλο', 'Dark wood'], fl_herring: ['Ψαροκόκαλο', 'Herringbone'], fl_tile: ['Πλακάκι', 'Tiles'], fl_marble: ['Μάρμαρο', 'Marble'], fl_mosaic: ['Μωσαϊκό', 'Terrazzo'],

  // print
  p_scale: ['Κλίμακα 1:{n}', 'Scale 1:{n}'], p_check: ['Αυτή η γραμμή πρέπει να είναι 10 εκ. Αν δεν είναι, τύπωσε στο 100%.', 'This line must be 10 cm long. If it is not, print at 100%.'], p_cut: ['Κόψε τα έπιπλα και δοκίμασέ τα πάνω στο σχέδιο.', 'Cut out the furniture and try it on the plan.'], p_pdf: ['Σώσε το ως PDF', 'Save as PDF'], p_now: ['Τύπωσε', 'Print'], p_how: ['Χαρτί Α4, μέγεθος 100%, χωρίς «προσαρμογή στη σελίδα».', 'A4 paper, size 100%, no “fit to page”.'], making: ['Το ετοιμάζω…', 'Getting it ready…'],

  // trouble
  oops: ['Κάτι δεν δούλεψε. Το δωμάτιό σου είναι σωσμένο.', 'Something went wrong. Your room is saved.'], reload: ['Άνοιξέ το ξανά', 'Open it again'], tryAgain: ['Δοκίμασε ξανά', 'Try again'], noOpen: ['Αυτό δεν άνοιξε. Δες αν έχεις internet.', 'This did not open. Check your internet.'], newer: ['Υπάρχει νεότερη έκδοση', 'There is a newer version'], update: ['Άνοιξέ τη', 'Open it'],
  syncConflict: ['Το δωμάτιο άλλαξε και σε άλλη καρτέλα', 'This room also changed in another tab'], syncReview: ['Επιλογή', 'Review'], syncTitle: ['Δύο εκδοχές του δωματίου', 'Two versions of this room'], syncDesc: ['Και οι δύο καρτέλες άλλαξαν το «{name}» ταυτόχρονα ({fields}). Καμία εκδοχή δεν χάθηκε.', 'Both tabs edited “{name}” at the same time ({fields}). Neither version was lost.'], syncMine: ['Κράτα αυτή την καρτέλα', 'Keep this tab’s version'], syncTheirs: ['Χρησιμοποίησε της άλλης καρτέλας', 'Use the other tab’s version'], syncBoth: ['Κράτα και τα δύο ως χωριστά δωμάτια', 'Keep both as separate rooms'], syncKept: ['Ενημερώθηκε το δωμάτιο', 'Room updated'],
  p_html: ['Σώσε αναφορά HTML', 'Save HTML report'], p_saved: ['Η λήψη ξεκίνησε', 'Download started'], p_failed: ['Η δημιουργία PDF απέτυχε. Δοκίμασε ξανά.', 'Could not build the PDF. Try again.'],
  offlinePack: ['Αποθήκευση για offline', 'Save offline pack'], offlineReady: ['Έτοιμο και χωρίς internet ({n} αρχεία)', 'Ready offline ({n} files)'], offlineFail: ['Δεν κατέβηκαν όλα τα αρχεία. Η προηγούμενη έκδοση έμεινε άθικτη.', 'Could not cache all files. Your previous offline version is intact.'],
  doorHeightUnknown: ['Το ύψος της πόρτας δεν μετρήθηκε στην κάτοψη 2D — γράψε το πραγματικό ύψος πριν επιβεβαιώσεις.', 'Door height was not measured in the 2D plan — enter the real height before confirming.'],

  // for the screen reader
  r_plan: ['Σχέδιο του δωματίου, {w} επί {d}. {n}', 'Plan of the room, {w} by {d}. {n}'], r_planUnknown: ['Δεν βρέθηκαν τοίχοι — άγνωστες διαστάσεις δωματίου. Σκανάρισε ξανά ή βάλε διαστάσεις με το χέρι.', 'No walls detected — room dimensions unknown. Scan again or enter dimensions manually.'], r_keys: ['Τα βέλη μετακινούν το έπιπλο κατά 1 εκ., με Shift κατά 10. R το γυρίζει, Delete το βγάζει.', 'Arrow keys move the piece by 1 cm, with Shift by 10. R turns it, Delete removes it.'], r_minus: ['{what}: 1 εκ. λιγότερο', '{what}: 1 cm less'], r_plus: ['{what}: 1 εκ. περισσότερο', '{what}: 1 cm more'], r_whole: ['Δες όλο το δωμάτιο', 'See the whole room'], r_at: ['{name}, {n} εκ. από τον τοίχο', '{name}, {n} cm from the wall']
};
/* the sentences that name a length of their own, for whoever measures in inches */
const INCH = {
  cm: ['ίντσες', 'in'], r_minus: ['{what}: 1 ίντσα λιγότερο', '{what}: 1 inch less'], r_plus: ['{what}: 1 ίντσα περισσότερο', '{what}: 1 inch more'],
  boxHint: ['Βάλε τις εξωτερικές διαστάσεις κάθε κιβωτίου σε ίντσες από τον προμηθευτή. Ο έλεγχος δωματίου αφορά το συναρμολογημένο έπιπλο.', 'Use the supplier’s outside dimensions in inches for each carton. Room fit uses the assembled piece.'], boxError: ['Συμπλήρωσε όλες τις διαστάσεις με θετικούς αριθμούς έως 787 ίντσες.', 'Enter every dimension from 0.4 to 787 inches.'], cmp_bad: ['Συμπλήρωσε όνομα και τρεις διαστάσεις σε ίντσες.', 'Enter a name and three sizes in inches.'],
  pc_doorHow: ['Οι ανοιγόμενες θέλουν 30″ μπροστά, οι συρόμενες 24″.', 'Hinged doors need 30″ in front, sliding ones 24″.'], b_noneMore: ['Δοκίμασα τα έπιπλά σου και αλλιώς. Καμία άλλη θέση δεν δίνει 4″ περισσότερα στο πιο στενό σημείο.', 'I tried your pieces in other places. None gives 4″ more at the tightest point.'],
  wa_h_packHow: ['Μένει ½″ γύρω αντί για {n} εκ.', '½″ stays free all round instead of {n} cm.'], wa_h_leafHow: ['Βγαλμένο από τους μεντεσέδες, κερδίζεις περίπου 1½″.', 'Lifted off its hinges, that wins about 1½″.'], wa_limit2: ['Το έπιπλο λογαριάζεται σαν κουτί. Ένας μαλακός καναπές υποχωρεί περίπου 1″, κι όποιος έχει κεκλιμένη πλάτη περνά πιο εύκολα.', 'The piece is counted as a box. A soft sofa gives way about 1″, one with a sloping back passes more easily.'], wa_airHint: ['Τόσο μένει ελεύθερο σε κάθε πλευρά.', 'This much stays free on every side.'], wa_p_north: ['Οι αριθμοί στους τοίχους είναι πόδια και ίντσες, από γωνία σε γωνία.', 'The numbers on the walls are feet and inches, from corner to corner.']
}, MARGIN = /^(su_plusminus|su_boxOff|marginError|cmp_box)$/, MORE = /^(tooTall|roofAsk|wa_stuck|wa_need\w*|l_lack[WD]?|w_overlap|w_overlapWall|w_outside|least)$/, LESS = /^(largest|most|l_pass|l_passOnly|closeTop|wa_left|wa_least|wa_lots|w_pass|w_passTo|w_front|w_frontSit|w_bed|k_pass\w*)$/;
/* what stands before one of these is not a length in centimetres */
const OTHER = /\{(\w+)\}(?=%| ?(?:m²|τ\.μ\.|mm\b|χιλ|m\b|μ\.|fullness|σούρα|widths|φάρδη))/g;
export function t(key, v) {
  if (key === 'm' && unit() === 'ft') return ''; // the marks ′ and ″ already say it
  const ft = unit() === 'ft', e = ft && INCH[key] || W[key]; let s = e ? e[L === 'el' ? 0 : 1] : key;
  if (ft && MARGIN.test(key)) s = s.replace(/\((?:cm|εκ\.)\)/, '(' + t('cm') + ')');
  const feet = v && ft && /\} (cm\b|εκ\.)/.test(s), other = feet ? new Set([...s.matchAll(OTHER)].map(m => m[1])) : null;
  if (v) s = s.replace(/\{(\w+)\}/g, (m, k) => v[k] === undefined ? '' : feet && !other.has(k) && /^\d+(\.\d+)?$/.test(v[k]) ? short(+v[k], k === 'have' || k === 'm' || LESS.test(key) ? Math.floor : k === 'need' || MORE.test(key) ? Math.ceil : Math.round) : v[k]);
  if (v) s = s.replace(/(εκ|μ)\.\.(?!\.)/g, '$1.'); // a unit that ends with a full stop, at the end of a sentence
  if (feet) s = s.replace(/″ εκ\.$/, '″.').replace(/″ (cm\b|εκ\.)/g, '″');
  return s;
}
/* nothing that is there is called 0″ */
const short = (cm, way) => { const s = inches(cm, way); return s === '0″' && cm > 0 ? '<1″' : s; };
export const has = key => !!W[key];
/* other parts of the app add their own words: {key: [Greek, English]} or {key: {el, en}} */
export function addWords(o) { for (const k in o) if (!W[k]) W[k] = Array.isArray(o[k]) ? o[k] : [o[k].el, o[k].en]; }

/* plain Greek / Greek with article as subject / Greek with article as object / "to the" / English */
const K = {
  sofa: ['Καναπές', 'ο καναπές', 'τον καναπέ', 'στον καναπέ', 'Sofa'], sofa2: ['Διθέσιος καναπές', 'ο διθέσιος', 'τον διθέσιο', 'στον διθέσιο', 'Two-seat sofa'], corner: ['Γωνιακός καναπές', 'ο γωνιακός καναπές', 'τον γωνιακό καναπέ', 'στον γωνιακό καναπέ', 'Corner sofa'],
  armchair: ['Πολυθρόνα', 'η πολυθρόνα', 'την πολυθρόνα', 'στην πολυθρόνα', 'Armchair'], chair: ['Καρέκλα', 'η καρέκλα', 'την καρέκλα', 'στην καρέκλα', 'Chair'], pouf: ['Πουφ', 'το πουφ', 'το πουφ', 'στο πουφ', 'Pouf'], coffee: ['Τραπεζάκι', 'το τραπεζάκι', 'το τραπεζάκι', 'στο τραπεζάκι', 'Coffee table'],
  tv: ['Τηλεόραση', 'η τηλεόραση', 'την τηλεόραση', 'στην τηλεόραση', 'TV'], bookcase: ['Βιβλιοθήκη', 'η βιβλιοθήκη', 'τη βιβλιοθήκη', 'στη βιβλιοθήκη', 'Bookcase'], sideboard: ['Μπουφές', 'ο μπουφές', 'τον μπουφέ', 'στον μπουφέ', 'Sideboard'], console: ['Κονσόλα', 'η κονσόλα', 'την κονσόλα', 'στην κονσόλα', 'Console'],
  dining: ['Τραπέζι', 'το τραπέζι', 'το τραπέζι', 'στο τραπέζι', 'Table'], round: ['Στρογγυλό τραπέζι', 'το στρογγυλό τραπέζι', 'το στρογγυλό τραπέζι', 'στο στρογγυλό τραπέζι', 'Round table'], bench: ['Πάγκος', 'ο πάγκος', 'τον πάγκο', 'στον πάγκο', 'Bench'],
  bed: ['Κρεβάτι', 'το κρεβάτι', 'το κρεβάτι', 'στο κρεβάτι', 'Bed'], single: ['Μονό κρεβάτι', 'το μονό κρεβάτι', 'το μονό κρεβάτι', 'στο μονό κρεβάτι', 'Single bed'], crib: ['Κούνια', 'η κούνια', 'την κούνια', 'στην κούνια', 'Crib'], night: ['Κομοδίνο', 'το κομοδίνο', 'το κομοδίνο', 'στο κομοδίνο', 'Bedside table'],
  wardrobe: ['Ντουλάπα', 'η ντουλάπα', 'την ντουλάπα', 'στην ντουλάπα', 'Wardrobe'], dresser: ['Συρταριέρα', 'η συρταριέρα', 'τη συρταριέρα', 'στη συρταριέρα', 'Chest of drawers'], chest: ['Συρταριέρα', 'η συρταριέρα', 'τη συρταριέρα', 'στη συρταριέρα', 'Chest of drawers'], mirror: ['Καθρέφτης', 'ο καθρέφτης', 'τον καθρέφτη', 'στον καθρέφτη', 'Mirror'],
  desk: ['Γραφείο', 'το γραφείο', 'το γραφείο', 'στο γραφείο', 'Desk'], shelf: ['Ράφια', 'τα ράφια', 'τα ράφια', 'στα ράφια', 'Shelves'], piano: ['Πιάνο', 'το πιάνο', 'το πιάνο', 'στο πιάνο', 'Piano'],
  sink: ['Νεροχύτης', 'ο νεροχύτης', 'τον νεροχύτη', 'στον νεροχύτη', 'Sink'], hob: ['Κουζίνα', 'η κουζίνα', 'την κουζίνα', 'στην κουζίνα', 'Cooker'], counter: ['Πάγκος κουζίνας', 'ο πάγκος', 'τον πάγκο', 'στον πάγκο', 'Worktop'], fridge: ['Ψυγείο', 'το ψυγείο', 'το ψυγείο', 'στο ψυγείο', 'Fridge'], island: ['Νησίδα', 'η νησίδα', 'τη νησίδα', 'στη νησίδα', 'Island'], washer: ['Πλυντήριο', 'το πλυντήριο', 'το πλυντήριο', 'στο πλυντήριο', 'Washing machine'],
  lamp: ['Φωτιστικό', 'το φωτιστικό', 'το φωτιστικό', 'στο φωτιστικό', 'Floor lamp'], plant: ['Φυτό', 'το φυτό', 'το φυτό', 'στο φυτό', 'Plant'], rug: ['Χαλί', 'το χαλί', 'το χαλί', 'στο χαλί', 'Rug'], shoes: ['Παπουτσοθήκη', 'η παπουτσοθήκη', 'την παπουτσοθήκη', 'στην παπουτσοθήκη', 'Shoe cabinet'], coat: ['Κρεμάστρα', 'η κρεμάστρα', 'την κρεμάστρα', 'στην κρεμάστρα', 'Coat rack'],
  wc: ['Λεκάνη', 'η λεκάνη', 'τη λεκάνη', 'στη λεκάνη', 'Toilet'], basin: ['Νιπτήρας', 'ο νιπτήρας', 'τον νιπτήρα', 'στον νιπτήρα', 'Basin'], bath: ['Μπανιέρα', 'η μπανιέρα', 'την μπανιέρα', 'στην μπανιέρα', 'Bathtub'], shower: ['Ντουζιέρα', 'η ντουζιέρα', 'την ντουζιέρα', 'στην ντουζιέρα', 'Shower'],
  box: ['Δικό σου έπιπλο', 'το έπιπλό σου', 'το έπιπλό σου', 'στο έπιπλό σου', 'Your own piece'], other: ['Δικό σου έπιπλο', 'το έπιπλό σου', 'το έπιπλό σου', 'στο έπιπλό σου', 'Your own piece'],
  xmas: ['Χριστουγεννιάτικο δέντρο', 'το δέντρο', 'το δέντρο', 'στο δέντρο', 'Christmas tree'], thing: ['Αντικείμενο', 'το αντικείμενο', 'το αντικείμενο', 'στο αντικείμενο', 'Object'],
  door: ['Πόρτα', 'η πόρτα', 'την πόρτα', 'στην πόρτα', 'Door'], window: ['Παράθυρο', 'το παράθυρο', 'το παράθυρο', 'στο παράθυρο', 'Window'], balcony: ['Μπαλκονόπορτα', 'η μπαλκονόπορτα', 'την μπαλκονόπορτα', 'στην μπαλκονόπορτα', 'Balcony door'], opening: ['Άνοιγμα', 'το άνοιγμα', 'το άνοιγμα', 'στο άνοιγμα', 'Opening'], wall: ['Τοίχος', 'ο τοίχος', 'τον τοίχο', 'στον τοίχο', 'Wall']
};
/* other parts add their things: {kind: [the five forms above]} */
export const addThings = o => { Object.assign(K, o); };
const up = s => s.charAt(0).toUpperCase() + s.slice(1), low = s => s === 'TV' ? s : s.charAt(0).toLowerCase() + s.slice(1);
/* form: '' name, 'a' subject inside a sentence, 'A' the same at its start, 'b' object, 's' "to the" */
export function thing(kind, form = '') {
  const k = K[kind] || [kind, kind, kind, kind, kind];
  if (L === 'en') return form === '' ? k[4] : (form === 'A' ? 'The ' : 'the ') + low(k[4]);
  return form === '' ? k[0] : form === 'A' ? up(k[1]) : form === 'a' ? k[1] : form === 'b' ? k[2] : k[3];
}

/* numbers */
const dec = s => L === 'el' ? s.replace('.', ',') : s;
import { unit, feet, inches, inchNo, readFeet } from './units.js';
export const metres = cm => unit() === 'ft' ? feet(cm) : dec((Math.round(cm) / 100).toFixed(2));
export const metresUnit = cm => metres(cm) + ' ' + t('m');
/* a height, the way the person measures: whole centimetres, or feet and inches */
export const tallText = cm => unit() === 'ft' ? feet(cm) : Math.round(cm) + ' ' + t('cm');
export const one = v => dec(v.toFixed(1));
export const cmText = cm => unit() === 'ft' ? inches(cm) : Math.round(cm) + ' ' + t('cm');
/* a number whose unit stands beside it, t('cm'): whole centimetres (bare) or with their millimetres (exact), inches for who measures in inches */
export const bare = (cm, way) => unit() === 'ft' ? dec(String(inchNo(cm, way))) : String((way || Math.round)(cm));
export const exact = cm => dec(String(unit() === 'ft' ? inchNo(cm) : Math.round(cm * 10) / 10));
export const sizeText = it => bare(it.w) + ' × ' + bare(it.d);

/* What a person means by "4,20", "4.2", "420", "4", "4 20", "4m20", "4,20 μ.", "228 εκ".
   room = true: a wall, so a bare 4 or 13 is metres. Returns centimetres or NaN. */
export function readSize(text, room) {
  const ft = readFeet(text, room); if (ft !== null) return ft;
  if (!room && unit() === 'ft' && /^\s*\d*[.,]?\d+\s*$/.test(text)) return parseFloat(String(text).replace(',', '.')) * 2.54; // a piece or a door: inches
  let s = String(text || '').trim().toLowerCase().replace(/\s+/g, ' ').replace(/[’'′]/g, '.'); if (!s) return NaN;
  const unitCm = /(εκ|cm|ek)/.test(s), unitM = !unitCm && /(μ|m)/.test(s);
  s = s.replace(/(εκ|cm|ek)\.?/g, ' ').replace(/([μm])\.?/g, ' ').trim().replace(/,/g, '.');
  let m = s.match(/^(\d+)[ .](\d{1,3})$/), v;
  if (m && !(unitCm)) { const whole = +m[1], frac = m[2], spaced = /\s/.test(s); if (whole < 30) v = whole * 100 + (spaced && frac.length === 1 ? +frac * 10 : Math.round(+('0.' + frac) * 1000) / 10); else v = parseFloat(m[1] + '.' + frac); return v; }
  m = s.match(/^\d*\.?\d+\.?$|^\d+\.$/); if (!m) { s = s.replace(/[^\d.]/g, ''); if (!s) return NaN; }
  v = parseFloat(s); if (!isFinite(v)) return NaN;
  if (unitCm) return v; if (unitM) return v < 40 ? v * 100 : v;
  if (/\.$/.test(s) && v < 40) return v * 100;
  if (room) { if (v < 15) return v * 100; if (v < 100) return v * 10; return v; }
  return v < 5 ? v * 100 : v;
}
