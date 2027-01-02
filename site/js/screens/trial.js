import { $, h, add, icon, btn, sheet, shut } from '../dom.js';
import { t, lang, thing } from '../words.js';
import { S, touched, openRoom, meta } from '../store.js';
import { pack } from '../share-code.js';
import { choices, limits, units, understand, otherReading, readDims, preset, measure, place, adoptPose, asRoom } from '../quick-fit.js';
import { inchNo, unit } from '../units.js';
import { paintTrial } from '../quick-drawing.js';
import { roads, shot, kept, units as applyPlannerUnit } from '../start-kit.js';

const tr = (en, el) => lang() === 'el' ? el : en;
const room = () => tr('Room', 'Δωμάτιο');
const edit = () => tr('Measurements', 'Διαστάσεις');
const TITLE = { sofa: ['Will this sofa fit?', 'Χωράει αυτός ο καναπές;'], bed: ['Will this bed fit?', 'Χωράει αυτό το κρεβάτι;'], desk: ['Will this desk fit?', 'Χωράει αυτό το γραφείο;'], wardrobe: ['Will this wardrobe fit?', 'Χωράει αυτή η ντουλάπα;'] };
const title = () => tr(...(TITLE[trial.kind] || TITLE.sofa));
/* the same line in the static pages */
const lead = () => tr('See it to scale before you pay for it.', 'Δες το σε κλίμακα πριν το πληρώσεις.');
const unitName = u => u === 'cm' ? tr('cm','εκ.') : u === 'm' ? tr('m','μ.') : tr('in','ίντσες');
const num = (n, digits) => {
  const value = String(+n.toFixed(digits));
  return lang() === 'el' ? value.replace('.', ',') : value;
};
/* The trial is not a room, but a phone drops a page as soon as the person looks up the sofa in a shop: the numbers wait here. */
const KEY = 'pithami.trial';
function recall() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY)), p = d && d.p; if (!p || !choices.includes(p.kind) || !Object.hasOwn(units, d.u)) return null;
    for (const k in limits) { const v = p[k]; if (v == null && /h/i.test(k)) continue; if (!Number.isFinite(v) || v < limits[k][0] || v > limits[k][1]) return null; }
    if (![p.x, p.y, p.r].every(Number.isFinite)) return null;
    return { u: d.u, sent: d.sent && typeof d.sent.id === 'string' && typeof d.sent.face === 'string' ? d.sent : null, p: { W: p.W, D: p.D, H: p.H ?? null, kind: p.kind, w: p.w, d: p.d, h: p.h ?? null, x: p.x, y: p.y, r: p.r, entered: true, custom: !!p.custom, autoAngle: !!p.autoAngle } };
  } catch { return null; }
}
const remember = () => { if (!trial.entered) return; try { localStorage.setItem(KEY, JSON.stringify({ u, p: trial, ...(sent ? { sent } : {}) })); } catch { } };
const old = recall();
let trial = old ? old.p : preset(), u = old ? old.u : 'cm', dispose;
/* the room that the last check made, and the very numbers it was made from */
let sent = old ? old.sent : null;
const face = p => JSON.stringify(['W', 'D', 'H', 'kind', 'w', 'd', 'h', 'x', 'y', 'r', 'custom'].map(k => p[k] ?? null));
/* until the person has typed a size, the example speaks the unit of this phone; in inches its sizes are round ones too */
const half = v => Math.round(Math.round(v / 1.27) * 12.7) / 10;
function sample(kind, room) {
  const p = preset(kind, room); if (u !== 'in') return p;
  if (!p.entered) { p.W = half(p.W); p.D = half(p.D); }
  return { ...p, w: half(p.w), d: half(p.d), x: p.W / 2, y: p.D / 2 };
}
function speak() {
  const want = unit() === 'ft' ? 'in' : 'cm'; if (trial.entered || u === want) return;
  u = want; steps.length = 0; trial = sample(trial.kind);
}
const steps=[];
const shown = (v, u) => u === 'in' ? num(inchNo(v), 2) : num(v / units[u], u === 'cm' ? 1 : 3);
const dimensions = v => shown(v, u);
const size = (n, gap = false) => {
  const v = n / units[u];
  if (u !== 'in') return dimensions(n) + ' ' + unitName(u);
  if (!gap) return dimensions(n) + '″';
  return (v > 0 && v < .1 ? '<0.1' : num(Math.floor(v*10+1e-8)/10,1)) + '″';
};
const dims = (w,d,h) => [w,d,h].filter(v => v != null).map(dimensions).join(' × ') + ' ' + unitName(u);

export function tools(A) {
  const more = h('details', {cls:'q-lab'}, h('summary',null,tr('Experimental estimates','Πειραματικές εκτιμήσεις')),
    h('p',null,tr('Camera results can be wrong. Check every dimension with a tape before buying.',
      'Η κάμερα μπορεί να κάνει λάθος. Επιβεβαίωσε κάθε διάσταση με μετροταινία πριν αγοράσεις.')),
    shot(A,true), roads(A,['way','furnish','materials','trace']));
  const guides = h('details',{cls:'q-lab'},h('summary',null,t('guideLink')),
    h('nav',{'aria-label':t('guideLink')},[
      ['furniture-fit','st_fit'],['door-clearance','st_way'],['room-planner','st_furnish'],
      ['paint-flooring','st_materials'],['floor-plan','st_trace'],['photo-estimate','photoGuide'],['room-scan','st_scan']
    ].map(([slug,label])=>h('a',{href:'/'+lang()+'/'+slug+'/'},t(label)))));
  const away = h('div'); import('../install.js').then(m => away.append(m.offlineLine())).catch(() => {});
  sheet(t('moreTools'), [h('div',{cls:'q-stack'},
    btn(tr('Scan my room','Σκανάρισε το δωμάτιό μου'), () => A.go('capture'), 'soft q-full','camera'),
    btn(tr('Detailed room plan','Αναλυτική κάτοψη'), () => A.go('size'), 'soft q-full','plan'),
    btn(tr('Compare products','Σύγκρινε προϊόντα'), () => A.go('compare'), 'soft q-full','bag')),
    roads(A,['scan']), guides, more, btn(tr('Install the app','Εγκατάσταση της εφαρμογής'), () => A.install(), 'text b-put', 'plus'), away
  ]);
}

function describe(m) {
  const free = [];
  if (m.across < 0) free.push(size(-m.across)+tr(' too wide',' επιπλέον σε πλάτος'));
  if (m.depth < 0) free.push(size(-m.depth)+tr(' too deep',' επιπλέον σε βάθος'));
  if (m.height != null && m.height < 0) free.push(size(-m.height)+tr(' too tall',' επιπλέον σε ύψος'));
  if (free.length) return [
    m.rotate ? tr('Rotate 90° to fit','Γύρισέ το 90° για να χωρέσει') :
    m.diagonal ? tr('Only fits diagonally','Χωράει μόνο διαγώνια') :
    tr('Doesn’t fit','Δεν χωράει'), free.join(' · ')];
  const label = m.onlyDiagonal ? (m.state === 'tight' ? tr('Only fits diagonally (tight)','Χωράει μόνο διαγώνια (οριακά)') : tr('Only fits diagonally','Χωράει μόνο διαγώνια')) :
    m.state === 'tight' ? tr('Tight fit','Οριακά') :
    !trial.entered ? tr('Fits in the example','Χωράει στο παράδειγμα') : !trial.custom ? tr('Fits, if yours is this size','Χωράει, αν το δικό σου είναι τόσο') :
    m.height == null ? tr('Fits on the floor','Χωράει στο δάπεδο') : tr('Fits these dimensions','Χωράει σε αυτές τις διαστάσεις');
  const anglePrefix = m.onlyDiagonal ? tr('At ','Στις ') + num(trial.r, 1) + '° · ' : '';
  return [label, anglePrefix + tr('Space left','Περισσεύουν')+' '+size(m.across)+tr(' across',' σε πλάτος')+
    ' · '+size(m.depth)+tr(' in depth',' σε βάθος')+(m.height == null ? '' : ' · '+size(m.height)+tr(' above',' σε ύψος'))];
}

function measurements(onApply, first) {
  const draft = { ...trial };
  let unit = u;
  const fields = {}, meant = {}, errors = h('p',{cls:'q-error',role:'alert',id:'q-error'}), ask = h('div',{cls:'row',id:'q-ask'});
  const factor = () => units[unit];
  const format = n => n == null ? '' : shown(n, unit);
  const keys = ['W','D','H','w','d','h'];
  const col = key => t(({w:'width',d:'depth',h:'height'})[key.toLowerCase()]);
  const name = key => (key === key.toUpperCase() ? room() : thing(trial.kind)) + ' · ' + col(key);
  function input(key) {
    const field = fields[key] = h('input', {id:'q-'+key, type:'text', inputmode:'decimal', autocomplete:'off',
      maxlength:'10', value:format(draft[key]), enterkeyhint:key === 'h'?'done':'next',
      'aria-label':name(key)+' ('+unitName(unit)+')', 'aria-describedby':'q-error',
      placeholder:key.toLowerCase()==='h'?tr('Optional','Προαιρετικό'):null});
    field.addEventListener('focus',()=>field.select());
    field.addEventListener('input',()=>{ field.removeAttribute('aria-invalid'); errors.textContent=''; ask.replaceChildren(); });
    // 4,20 in a box of centimetres turns into 420 before the eyes of the person, never silently
    field.addEventListener('change',()=>{ const v=understand(field.value,key,unit), typed=Number(field.value.trim().replace(',','.'))*factor();
      if(v!=null && !Number.isNaN(v) && !(Math.abs(typed-v)<.06)) field.value=format(v); });
    field.addEventListener('paste',e=>{
      const v=readDims(e.clipboardData?.getData('text') || '',unit); if(!v) return;
      e.preventDefault(); const at=key===key.toUpperCase()?0:3;
      v.forEach((n,i)=>{ const f=fields[keys[at+i]]; f.value=format(n); f.removeAttribute('aria-invalid'); }); errors.textContent='';
    });
    field.addEventListener('keydown',e=>{
      if (e.key !== 'Enter') return;
      e.preventDefault();
      const f=fields[keys[keys.indexOf(key)+1]];
      if (f) f.focus(); else apply();
    });
    return h('label',null,col(key),field);
  }
  function read() {
    for (const k of keys) {
      const field=fields[k];
      if (field.value === format(draft[k])) continue; // no drift when changing display units
      const value=understand(field.value,k,unit);
      if (Number.isNaN(value)) {
        const [lo,hi]=limits[k].map(format);
        errors.textContent=name(k)+' · '+lo+'–'+hi+' '+unitName(unit);
        field.setAttribute('aria-invalid','true'); field.focus(); return false;
      }
      // possible in the chosen unit, yet hardly meant: the person says which, nothing is turned around in silence
      const other=meant[k] === field.value ? null : otherReading(field.value,k,unit);
      if (other !== null) {
        const typed=field.value, take=v=>()=>{ meant[k]=typed; field.value=format(v); if (v===value) meant[k]=field.value; ask.replaceChildren(); errors.textContent=''; apply(); };
        errors.textContent=name(k)+': '+tr('which one do you mean?','ποιο εννοείς;');
        ask.replaceChildren(...[value,other].map(v=>btn(format(v)+' '+unitName(unit),take(v),'soft')));
        field.setAttribute('aria-invalid','true'); ask.firstChild.focus(); return false;
      }
      draft[k]=value;
    }
    errors.textContent=''; ask.replaceChildren();
    return true;
  }
  function apply() {
    if (!read()) return;
    u=unit;
    const resized = draft.W !== trial.W || draft.D !== trial.D;
    const base = draft.autoAngle ? { ...draft, r: 0, autoAngle: false } : { ...draft };
    const target = { ...base, entered:true, custom:true };
    const m0 = measure(target);
    trial = !m0.floor && m0.diagonal && m0.pose ? adoptPose(target) : resized ? place(target) : place(target,draft.x,draft.y,false);
    shut(true); onApply();
  }
  const opts = h('div',{cls:'q-units',role:'group','aria-label':tr('Units','Μονάδες')},
    Object.keys(units).map(k=>h('button',{type:'button','aria-pressed':String(k===unit),on:{click:e=>{
      if(k===unit || !read()) return;
      unit=k;
      for(const key of keys) {
        fields[key].value=format(draft[key]);
        fields[key].setAttribute('aria-label',name(key)+' ('+unitName(unit)+')');
      }
      for(const b of opts.children) b.setAttribute('aria-pressed',String(b===e.currentTarget));
    }}},unitName(k))));
  const group = (title, names) => h('fieldset', null, h('legend',null,title),h('div',{cls:'q-inputs'},names.map(input)));
  const body = h('div',{cls:'q-edit'},opts,
    h('p',null,tr('Replace the examples with the clear room size and the widest points of your furniture.',
      'Βάλε τις καθαρές διαστάσεις του δωματίου και τις μέγιστες διαστάσεις του επίπλου.')),
    group(room(),keys.slice(0,3)),group(thing(trial.kind),keys.slice(3)),errors,ask,
    btn(tr('Check these sizes','Έλεγχος διαστάσεων'), apply,'main q-full','check'));
  sheet(edit(),body);
  if (first) fields[first].focus();
}

const paths = {
  sofa:'M4 13V9Q4 6 7 6H21Q24 6 24 9V13M6 17V13H22V17M6 13Q6 10 2 11V19H26V11Q22 10 22 13M5 19V21M23 19V21M14 6V13',
  bed:'M3 19V5H25V19M3 19H25M2 21V12H26V21M6 12V8H12V12M16 12V8H22V12',
  desk:'M2 10H26V13H2ZM4 13V21M24 13V21M16 13V21H24M16 17H24M8 3H18V8H8ZM13 8V10',
  wardrobe:'M5 21V3H23V21ZM14 3V21M11 10V14M17 10V14M7 21V23M21 21V23'
};
function glyph(kind) {
  const s = icon('whole'); s.setAttribute('viewBox','0 0 28 26');
  s.firstChild.setAttribute('d',paths[kind]); return s;
}

/* The first visit: the room as a picture with the piece in it, and what the app does below it. As soon as the sizes are the person's own, all of that makes way for the drawing. */
const SHOWN = { sofa: ['A 320 × 260 cm room with a 228 cm sofa and a yellow tape measure along its full width', 'Δωμάτιο 320 × 260 εκ. με καναπέ 228 εκ. και μια κίτρινη μετροταινία κατά μήκος του'], bed: ['The same room with a 170 cm wide bed', 'Το ίδιο δωμάτιο με κρεβάτι πλάτους 170 εκ.'], desk: ['The same room with a 120 cm desk', 'Το ίδιο δωμάτιο με γραφείο 120 εκ.'], wardrobe: ['The same room with a 120 cm wide, 220 cm tall wardrobe', 'Το ίδιο δωμάτιο με ντουλάπα πλάτους 120 και ύψους 220 εκ.'] };
async function tell() {
  const s = $('#story'), l = lang(); if (!s || s.lang === l) return;
  try {
    const d = new DOMParser().parseFromString(await (await fetch('/' + l + '/')).text(), 'text/html'), q = d.querySelector('#story'), play = d.querySelector('#play'); if (!q || !play || lang() !== l) return;
    s.replaceChildren(...[...q.childNodes].map(n => document.importNode(n, true))); $('#play').replaceChildren(...[...play.childNodes].map(n => document.importNode(n, true))); s.lang = l;
  } catch { /* without a line it stays in the language it came in; what is needed for the check is drawn here */ }
}
function picture(kind) {
  const i = $('#pic-img'); if (!i) return; const small = '/pic/' + kind + '-s.webp'; i.alt = tr(...SHOWN[kind]); if (i.dataset.kind === kind || !i.dataset.kind && kind === 'sofa') return;
  const set = small + ' 760w, /pic/' + kind + '.webp 1500w', next = new Image(), show = () => { if (i.dataset.kind !== kind) return; i.srcset = set; i.src = small; i.classList.remove('off'); };
  i.dataset.kind = kind; i.classList.add('off'); next.onload = next.onerror = show; next.sizes = i.sizes; next.srcset = set; // the old one stays until the new one is there
}
/* the buttons below the first check do the same as the ones in it */
function lower(A) {
  const s = $('#story'); if (!s || s.onclick) return; const does = { 'b-st-way': () => A.go('way'), 'b-st-scan': () => A.go('capture'), 'b-st-type': () => { $('#app').scrollTop = 0; $('#b-fit')?.click(); }, 'b-st-put': () => A.install() };
  s.onclick = e => { const b = e.target.closest('button'); if (b && does[b.id]) does[b.id](); };
  const i = $('#pic-img'); if (i) i.onerror = () => { i.onerror = null; i.removeAttribute('srcset'); i.src = i.getAttribute('src').replace(/(-s)?\.webp$/, '-s.webp'); }; // the large one is not kept for offline
}

const timeless = q => JSON.parse(JSON.stringify(q, (k, v) => k === 't' ? undefined : v));
/* next: 'answer', the plan; 'way', whether it comes through the door */
function plan(A, next = 'answer') {
  /* the code of a room also carries when it was measured: two looks at the same numbers are a minute apart and still the same room */
  const code = q => pack(timeless(q));
  const r = asRoom(trial), had = S.rooms.find(q => sent && q.id === sent.id && sent.face === face(trial) && q.items.some(i => i.kind === trial.kind)) ||
    S.rooms.find(q => q.items.length && code(q) === code(r));
  // A new planner follows the trial units. Leave an existing planner preference alone.
  if (!kept().unit && !S.rooms.some(touched)) {
    kept().unit = u === 'in' ? 'ft' : 'm';
    applyPlannerUnit();
  }
  // The same check once more: the room it made before, with whatever was changed there since.
  if (had) { sent = { id: had.id, face: face(trial) }; remember(); openRoom(had.id); S.sel = (had.items.find(i => i.kind === trial.kind) || had.items[0]).id; A.go(next); return; }
  // Reuse only the untouched shell. Never replace a measured room, even by accident.
  if (!touched(S.room)) r.id = S.room.id;
  A.use(r); openRoom(r.id); S.sel = r.items[0].id;
  meta().mine = 1; meta().real = true;
  sent = { id: S.room.id, face: face(trial) }; remember();
  A.go(next);
}

export function endTrial() {
  dispose?.(); dispose = null;
  $('#app').classList.remove('fit-start', 'land'); $('#app').scrollTop = 0;
  $('#trial')?.remove();
  $('#b-tools')?.remove();
}

export function startTrial(A, el) {
  endTrial(); speak();
  $('#app').classList.add('fit-start'); lower(A); tell();
  const toolsButton=btn(tr('Tools','Εργαλεία'),()=>tools(A),'text','more');
  toolsButton.id='b-tools'; $('#top').append(toolsButton);
  const cv=h('canvas',{id:'q-plan',tabindex:'0',role:'application','aria-describedby':'q-help'});
  const badge=h('span',{id:'q-note'}), undo=btn(tr('Undo move','Αναίρεση κίνησης'),()=>{ if (steps.length) {trial=steps.pop();render();} },'ic','undo');
  const keep = state => { if(steps.length>=30) steps.shift(); steps.push(state); };
  const rotate=()=>{ keep(trial);trial=place({...trial,r:(trial.r+90)%360,autoAngle:false},trial.x,trial.y,false);render(); };
  const turn=btn(tr('Rotate 90°','Στροφή 90°'),rotate,'soft','turn');
  turn.id='q-rotate'; turn.setAttribute('aria-label',tr('Rotate 90°','Στροφή 90°')); turn.lastChild.replaceChildren(tr('Rotate','Στροφή'),h('span',{cls:'q-deg'},' 90°'));
  const center=btn(tr('Center','Κέντρο'),()=>{keep(trial);trial=adoptPose(trial);render();},'soft','whole');
  /* the same numbers in space: only once they are the person's own, because this makes a room of them */
  const cube=btn('3D',()=>{plan(A);import('../views.js').then(v=>v.show(A,'3d')).catch(A.lost);},'soft','cube'); cube.id='q-3d'; cube.setAttribute('aria-label',tr('See it in 3D','Δες το σε 3D'));
  const actions=h('div',{cls:'q-actions'},undo,turn,center,cube);
  const help=h('span',{cls:'vh',id:'q-help'});
  const stage=h('div',{id:'trial'},badge,cv,actions,
    help);
  $('#stage').append(stage);
  const presets=h('div',{cls:'q-presets',role:'group','aria-label':tr('Furniture','Έπιπλα')},
    choices.map(kind => h('button',{type:'button',id:'b-piece-'+kind,'data-piece':kind,on:{click:()=>{
      if(trial.kind===kind) return;
      keep(trial); trial=adoptPose(sample(kind,trial)); render();
    }}},glyph(kind),h('span',null,thing(kind)))));
  const change=first=>{A.warm();const before=trial;measurements(()=>{keep(before);render();},first);};
  const row=key=>h('button',{type:'button',id:key==='W'?'b-size-room':'b-size-piece',on:{click:()=>change(key)}},h('span'),h('b'),icon('back'));
  const space=row('W'), item=row('w');
  const check=h('div',{id:'q-result',role:'status','aria-live':'polite','aria-atomic':'true'});
  const limit=h('p',{cls:'q-limit'});
  const main=btn('',()=>trial.custom ? plan(A) : change(),'soft','ruler');
  main.id='b-fit';
  const scan=btn(tr('Scan my room','Σκάναρε τον χώρο μου'),()=>A.go('capture'),'main','camera'); scan.id='b-capture';
  const door=btn(tr('Will it go through the door?','Περνάει από την πόρτα;'),()=>plan(A,'way'),'soft','come'); door.id='b-door';
  const put=btn(tr('Install the app','Εγκατάσταση της εφαρμογής'),()=>A.install(),'text','plus'); put.id='b-put';
  add(el,presets,h('div',{cls:'q-dims'},space,item), check, scan, main, door, limit, put);

  let v, gesture, frame=0, asked='', landed;
  const draw=()=>{ frame=0; v=paintTrial(cv,trial,size,A.dark); };
  function render() {
    const p=trial, m=measure(p), land=!p.custom && S.screen==='home', app=$('#app');
    if(app.classList.toggle('land',land)!==landed) { landed=land; app.scrollTop=0; } if(land) picture(p.kind);
    if(asked!==p.kind) { asked=p.kind; A.head({ word:title(), sub:lead() }); }
    help.textContent=u==='in' ? tr('Arrow keys move 1 inch. Shift moves 5 inches. R rotates.','Μετακίνηση με βέλη ανά 1 ίντσα, με Shift ανά 5. Στροφή με R.') :
      tr('Arrow keys move 1 cm. Shift moves 5 cm. R rotates.','Μετακίνηση με βέλη ανά 1 εκ., με Shift ανά 5 εκ. Στροφή με R.');
    for(const b of presets.children) b.setAttribute('aria-pressed',String(b.dataset.piece===p.kind));
    badge.textContent=!p.entered ? tr('Example. Drag it into place.','Παράδειγμα. Σύρε το στη θέση του.') :
      p.custom ? tr('Your dimensions','Οι διαστάσεις σου') : tr('Sample furniture','Ενδεικτικό έπιπλο');
    space.firstChild.textContent=room(); space.children[1].textContent=dims(p.W,p.D,p.H);
    item.firstChild.textContent=thing(p.kind); item.children[1].textContent=dims(p.w,p.d,p.h);
    const [label,detail]=describe(m);
    check.dataset.fit=m.state;
    check.replaceChildren(icon(m.state==='fits'?'check':'alert'),h('div',null,h('strong',null,label),h('p',null,detail)));
    limit.textContent=m.height==null && (p.H!=null)!==(p.h!=null) ? tr('Floor only. Add the other height too, and it will be checked.','Μόνο δάπεδο. Βάλε και το άλλο ύψος για να ελεγχθεί.') :
      m.height==null ? tr('Floor only. Height, doors and access are unchecked.','Μόνο δάπεδο. Δεν ελέγχθηκαν ύψος, πόρτες και πρόσβαση.') :
      tr('Doors, assembly and walking space are unchecked.','Δεν ελέγχθηκαν πόρτες, συναρμολόγηση και χώρος κίνησης.');
    main.replaceChildren(icon(p.custom?'plan':'ruler'),h('span',null,p.custom ?
      tr('Continue in 2D','Συνέχεια σε κάτοψη') : tr('Enter measurements','Βάλε διαστάσεις')));
    main.className='b '+(p.custom?'main':'soft'); cube.hidden=!p.custom;
    // with the person's own sizes the next question is the door, not another way to measure
    door.hidden=!p.custom||m.state==='no'; scan.hidden=p.custom;
    remember();
    undo.disabled=!steps.length;
    cv.setAttribute('aria-label',[badge.textContent,space.children[1].textContent,thing(p.kind),
      item.children[1].textContent,num(p.r,1)+'°',tr('Left','Αριστερά')+' '+size(p.x-m.w/2),
      tr('Top','Πάνω')+' '+size(p.y-m.d/2)].join(', '));
    if(!frame) frame=requestAnimationFrame(draw);
  }
  cv.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey) return;
    if(e.code==='KeyR'){e.preventDefault(); rotate();return;}
    const dir=({ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]})[e.key];
    if(!dir) return;
    e.preventDefault(); if(!e.repeat) keep(trial);
    const step=(e.shiftKey?5:1)*(u==='in'?2.54:1);
    trial=place(trial,trial.x+step*dir[0],trial.y+step*dir[1],false);render();
  });
  const at=e=>{const b=cv.getBoundingClientRect();return [e.clientX-b.left,e.clientY-b.top];};
  cv.addEventListener('pointerdown',e=>{
    if(!v || e.button || !e.isPrimary || gesture) return;
    const [x,y]=at(e), hit=Math.abs(x-v.X)<=Math.max(v.halfW,22) && Math.abs(y-v.Y)<=Math.max(v.halfD,22);
    if(!hit && (x<v.x || x>v.x+v.w || y<v.y || y>v.y+v.d)) return;
    cv.setPointerCapture(e.pointerId);
    gesture={id:e.pointerId,x,y,hit,ox:hit?x-v.X:0,oy:hit?y-v.Y:0,prev:trial};
  });
  function move(e,up) {
    const g=gesture;
    if(!g || g.id!==e.pointerId) return;
    const [x,y]=at(e);
    if(!g.moved && Math.hypot(x-g.x,y-g.y)<5 && (!up || g.hit)) return;
    g.moved=true;
    trial=place(trial,(x-v.x-g.ox)/v.s,(y-v.y-g.oy)/v.s);
    if(!frame) frame=requestAnimationFrame(draw);
  }
  cv.addEventListener('pointermove',e=>move(e,false));
  cv.addEventListener('pointerup',e=>{
    if(gesture?.id!==e.pointerId) return;
    move(e,true);
    if(gesture.moved) keep(gesture.prev);
    gesture=null; render();
  });
  const cancel=e=>{if(gesture?.id===e.pointerId){trial=gesture.prev;gesture=null;render();}};
  cv.addEventListener('pointercancel',cancel);cv.addEventListener('lostpointercapture',cancel);
  const observer=typeof ResizeObserver==='function' ? new ResizeObserver(()=>{if(!frame) frame=requestAnimationFrame(draw);}) : null;
  observer?.observe(cv); if(!observer) window.addEventListener('resize',draw);
  dispose=()=>{observer?.disconnect();window.removeEventListener('resize',draw);cancelAnimationFrame(frame);};
  render();
}
