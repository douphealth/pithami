const site = 'https://pithami.pages.dev';
const guides = [
  ['furniture-fit','size',
    ['Will the furniture fit?', 'Measure width, depth and height at the widest points, including feet and handles. Use the clear floor area and the lowest point of the ceiling.', 'A 240 cm wardrobe exceeds a 220 cm ceiling by 20 cm. A narrow table can sometimes fit diagonally. Allow room to open drawers and check assembly instructions before buying.', 'Check room fit'],
    ['Χωράει το έπιπλο;', 'Μέτρησε πλάτος, βάθος και ύψος στα πιο εξωτερικά σημεία, μαζί με πόδια και λαβές. Χρησιμοποίησε το ελεύθερο δάπεδο και το χαμηλότερο σημείο της οροφής.', 'Μια ντουλάπα 240 εκ. ξεπερνά την οροφή των 220 εκ. κατά 20 εκ. Ένα στενό τραπέζι μπορεί να χωράει διαγώνια. Άφησε χώρο για τα συρτάρια και έλεγξε τις οδηγίες συναρμολόγησης.', 'Έλεγξε το δωμάτιο']],
  ['door-clearance','way',
    ['Will it fit through the door?', 'Measure the clear opening with the door open, including any loss from handles and hinges. Measure from the threshold to the lowest part of the frame.', 'A clear width of 80 cm leaves 74 cm after reserving 3 cm on each side. Check every carton against each door, turn, staircase and lift. Separate passes cannot establish that you can turn the box between obstacles.', 'Check a delivery'],
    ['Περνάει από την πόρτα;', 'Μέτρησε το καθαρό άνοιγμα με ανοιχτή πόρτα, αφαιρώντας τον χώρο που πιάνουν οι λαβές και οι μεντεσέδες. Μέτρησε από το κατώφλι ως το χαμηλότερο σημείο της κάσας.', 'Από τα 80 εκ. μένουν 74 αν αφήσεις 3 εκ. σε κάθε πλευρά. Έλεγξε κάθε κιβώτιο σε πόρτες, στροφές, σκάλες και ασανσέρ. Ίσως να μη γίνεται η αλλαγή θέσης ανάμεσα στα εμπόδια.', 'Έλεγξε την παράδοση']],
  ['room-planner','kinds',
    ['Plan a room in 2D and 3D', 'Choose the room type, then mark the doors and windows. Place fixed objects first and check the door swing before adding furniture.', 'Trace a clear walk from the entrance to each seat. Try another arrangement if a chair blocks a drawer or a doorway, then compare the views and save a scaled plan.', 'Try a layout'],
    ['Σχεδίασε δωμάτιο σε 2D και 3D', 'Διάλεξε τύπο δωματίου και σημείωσε πόρτες και παράθυρα. Τοποθέτησε πρώτα τα σταθερά αντικείμενα και έλεγξε το άνοιγμα της πόρτας.', 'Ακολούθησε τη διαδρομή από την είσοδο μέχρι κάθε κάθισμα. Αν μια καρέκλα εμποδίζει συρτάρι ή πέρασμα, άλλαξε τη διάταξη και αποθήκευσε κάτοψη σε κλίμακα.', 'Δοκίμασε διάταξη']],
  ['paint-flooring','materials',
    ['How much paint and flooring?', 'Multiply the perimeter by ceiling height, subtract unpainted openings and multiply by the number of coats. Divide by the coverage on the paint tin.', 'A 4 × 3 m room has 12 m² of floor. With 10% extra for cuts, buy enough full packs to cover 13.2 m². Adjust waste to the pattern and product.', 'Calculate materials'],
    ['Πόση μπογιά και πόσο δάπεδο;', 'Πολλαπλασίασε την περίμετρο με το ύψος, αφαίρεσε τα ανοίγματα και πολλαπλασίασε με τα χέρια βαφής. Διαίρεσε με την απόδοση που γράφει το δοχείο.', 'Δωμάτιο 4 × 3 μ. έχει δάπεδο 12 τ.μ. Με 10% επιπλέον για κοπές, χρειάζεσαι ολόκληρα πακέτα για 13,2 τ.μ. Προσάρμοσε τη φύρα στο σχέδιο και στο υλικό.', 'Υπολόγισε υλικά']],
  ['floor-plan','trace',
    ['Use an existing floor plan', 'Open a clear, straight image of the plan. Pick the longest reliable dimension and mark its endpoints to set scale.', 'Check a second known wall after tracing. If the two disagree, correct the scale or use a flat scan instead of a tilted photo. Verify each opening before exporting.', 'Trace a plan'],
    ['Χρησιμοποίησε υπάρχουσα κάτοψη', 'Άνοιξε καθαρή, ίσια εικόνα της κάτοψης. Διάλεξε τη μεγαλύτερη γνωστή διάσταση και σημείωσε τα άκρα της για την κλίμακα.', 'Έλεγξε δεύτερο γνωστό τοίχο. Αν οι διαστάσεις διαφέρουν, διόρθωσε την κλίμακα ή χρησιμοποίησε επίπεδη σάρωση. Επιβεβαίωσε κάθε άνοιγμα πριν την εξαγωγή.', 'Άνοιξε κάτοψη']],
  ['photo-estimate','snap',
    ['Estimate a room from a photo (beta)', 'Include floor, ceiling and four visible corners of a wall. Check each corner, then use a known length for scale. Hidden walls and objects remain uncertain.', 'Photos are processed locally. Recognition is optional and may download about 42 MB. If the outline is wrong, correct it by hand or enter dimensions. Verify sizes with a tape.', 'Review a photo'],
    ['Εκτίμηση από φωτογραφία (δοκιμαστική)', 'Βάλε στο κάδρο δάπεδο, οροφή και τέσσερις ορατές γωνίες τοίχου. Επιβεβαίωσε κάθε γωνία και χρησιμοποίησε ένα γνωστό μήκος για την κλίμακα.', 'Η επεξεργασία γίνεται στη συσκευή. Η προαιρετική αναγνώριση κατεβάζει περίπου 42 MB. Αν το περίγραμμα είναι λάθος, διόρθωσέ το ή βάλε διαστάσεις. Έλεγξέ τες με μέτρο.', 'Έλεγξε φωτογραφία']],
  ['room-scan','scan',
    ['Scan a room with your phone', 'Stand where you can see wall junctions and the floor. Turn slowly and keep adjacent views overlapping. Camera and sensor availability depends on the device.', 'Review the estimated outline before placing furniture. Mirrors, hidden corners and low light can distort it. Use manual dimensions if the camera cannot recover the walls.', 'Try the scanner'],
    ['Σάρωση δωματίου με το κινητό', 'Στάσου σε σημείο με ορατές γωνίες και δάπεδο. Στρέψου αργά με επικάλυψη ανάμεσα στις λήψεις. Η κάμερα και οι αισθητήρες εξαρτώνται από τη συσκευή.', 'Έλεγξε το περίγραμμα πριν βάλεις έπιπλα. Καθρέφτες, κρυμμένες γωνίες και χαμηλός φωτισμός επηρεάζουν την εκτίμηση. Βάλε διαστάσεις με το χέρι αν δεν εντοπίζονται τοίχοι.', 'Δοκίμασε σάρωση']]
];
function tags(L, slug, title, description) {
  const link = lang => site+'/'+lang+'/'+(slug ? slug+'/' : '');
  const alternates = ['en','el','x-default'].map(k=>'<link rel="alternate" hreflang="'+k+'" href="'+(k==='x-default' ? slug ? link('en') : site+'/' : link(k))+'">');
  return ['<title>'+title+'</title>','<meta name="description" content="'+description+'">',
    '<link rel="canonical" href="'+link(L)+'">',...alternates,
    ...Object.entries({type:'website',title,description,url:link(L),locale:L==='el'?'el_GR':'en_US','locale:alternate':L==='el'?'en_US':'el_GR',image:site+'/share.jpg','image:width':1200,'image:height':630}).map(([k,v])=>'<meta property="og:'+k+'" content="'+v+'">')].join('\n');
}
export function generate(shell) {
  const out = {}, urls = [];
  for (const L of ['en','el']) {
    const greek = L==='el', i = greek ? 3 : 2, other = greek?'en':'el', brand = greek?'Πιθαμή':'Pithami';
    const title = greek ? 'Πιθαμή | Τι χωράει στο δωμάτιό σου;' : 'Pithami | What fits in your room?';
    const desc = greek ? 'Έλεγξε διαστάσεις επίπλων, ύψος οροφής και πόρτες. Σχεδίασε το δωμάτιό σου σε 2D και 3D.' : 'Check furniture dimensions, ceiling height and door clearance. Plan your room in 2D and 3D.';
    const nav = g => '<a href="/'+L+'/'+g[0]+'/">'+g[i][0]+'</a>';
    let page = shell.replace('@@LANG@@',L).replace('@@META@@',tags(L,'',title,desc));
    if(greek) for (const [en,el] of Object.entries({'Pithami':brand,'Ελληνικά':'English','What fits in your room?':'Τι χωράει στο δωμάτιό σου?','Enter dimensions or explore a room below.':'Βάλε διαστάσεις ή διάλεξε δωμάτιο.',Length:'Μήκος',Width:'Πλάτος',Next:'Συνέχεια','I have no tape measure':'Δεν έχω μέτρο','Not a rectangle':'Δεν είναι ορθογώνιο'})) page=page.replace('>'+en+'<','>'+el.replace('?',';')+'<');
    page=page.replace('@@NAV@@',guides.slice(0,2).map(nav).join('')+'<details><summary>'+(greek?'Άλλα εργαλεία':'More tools')+'</summary><nav>'+guides.slice(2).map(nav).join(' · ')+'</nav></details>')
      .replace('@@NOJS@@',greek?'Οι οδηγοί ανοίγουν χωρίς JavaScript. Για υπολογισμούς ενεργοποίησε JavaScript.':'Read the guides below. Enable JavaScript for calculations.');
    out[L+'/index.html']=page; urls.push('/'+L+'/');
    if (!greek) out['index.html']=page;
    for(const g of guides) {
      const [slug,goal]=g, [h1,lead,example,action]=g[i], url='/'+L+'/'+slug+'/';
      urls.push(url);
      out[url.slice(1)+'index.html']='<!doctype html><html lang="'+L+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">\n'+tags(L,slug,h1+' | '+brand,lead)+
        '\n<link rel="stylesheet" href="/guide.css"><link rel="icon" href="/icon.svg"></head><body><main><header><a href="/'+L+'/">'+brand+'</a><a lang="'+other+'" href="/'+other+'/'+slug+'/">'+(greek?'English':'Ελληνικά')+'</a></header><article><h1>'+h1+'</h1><p>'+lead+'</p><a class="open" href="/'+L+'/#'+goal+'">'+action+' ↗</a><p>'+example+'</p></article><nav>'+guides.filter(k=>k!==g).map(nav).join('')+'</nav></main></body></html>\n';
    }
  }
  out['sitemap.xml']='<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(u=>'  <url><loc>'+site+u+'</loc></url>').join('\n')+'\n</urlset>\n';
  return out;
}
