/* Numerical entry and photo verification share the same room coordinates.
   Proposed recognitions live only in this sheet until individually accepted. */
import { h, btn, sheet, shut, say } from './dom.js';
import { t, lang, thing } from './words.js';
import { KINDS, make, upOf } from './catalog.js';
import { bounds, corners, turn } from './geom.js';
import { blocked } from './fit.js';
import { pixel, footprint, fitsWalls } from './measure.js';
import { frame } from './see-place.js';
import { Board } from './trace.js';

const tr=(a,b)=>lang()==='el'?a:b;
const txt=(a,b)=>h('p',{cls:'hint'},tr(a,b));
const number=v=>String(Math.round(v*10)/10).replace('.',tr(',','.'));
const label=i=>[i.w,i.d,i.h].map(number).join(' × ')+' '+t('cm');
const style=()=>{ if (!document.querySelector('#survey-style')) document.head.append(h('link',{id:'survey-style',rel:'stylesheet',href:'survey.css'})); };
function picker(kind) {
  const select=h('select',{'aria-label':tr('Είδος αντικειμένου','Object type')},
    Object.keys(KINDS).filter(k=>k===kind || !KINDS[k].sky)
      .sort((a,b)=>thing(a).localeCompare(thing(b),lang())).map(k=>h('option',{value:k},thing(k))));
  select.value=kind; return select;
}
const family=kind=>{
  if (['corner','sofa','sofabed'].includes(kind)) return 'sofa';
  if (['chair','armchair','office','recliner'].includes(kind)) return 'chair';
  if (['bed','single','kidbed'].includes(kind)) return 'bed';
  return kind;
};
const duplicate=(b,c)=>{
  const [x,y,w,d]=b,[a,e,f,g]=c, k=Math.max(0,Math.min(x+w,a+f)-Math.max(x,a))*Math.max(0,Math.min(y+d,e+g)-Math.max(y,e));
  return k/Math.max(1,w*d+f*g-k)>.36 || k/Math.max(1,Math.min(w*d,f*g))>.76;
};
function crop(d,i,rect) {
  if (!d.cam || !d.photo) return null;
  const [x,y,w,h0]=rect || frame(d.cam,i), [W,H]=d.cam.img;
  if (!(w>0 && h0>0 && x<W && y<H && x+w>0 && y+h0>0 && w<3*W && h0<3*H)) return null;
  const c=h('canvas',{width:160,height:128,'aria-hidden':'true'}), g=c.getContext('2d');
  const sw=Math.min(W,Math.max(w,h0*1.25)*1.12), sh=Math.min(H,sw*.8);
  const sx=Math.max(0,Math.min(W-sw,x+w/2-sw/2)), sy=Math.max(0,Math.min(H-sh,y+h0/2-sh/2));
  const k=Math.min(160/sw,128/sh);
  g.drawImage(d.photo,sx,sy,sw,sh,(160-sw*k)/2,(128-sh*k)/2,sw*k,sh*k);
  return c;
}

export function inventory(d,commit) {
  style();
  let items=d.items.map(i=>({...i})), pending=[], dead=false, checking=false, checked=false;
  const host=h('div',{cls:'sv-list'}), suggestions=h('div',{cls:'sv-list'}), note=h('p',{cls:'hint',role:'status'});
  const root=sheet(tr('Έλεγχος αντικειμένων','Review objects'),[host,note,suggestions],{cls:'sv-sheet',close:()=>{ dead=true; }});
  function save() { commit(items.map(i=>({...i}))); render(); }
  function row(i,index,box) {
    const proposed=!!box, bad=!fitsWalls(d,i,1);
    const open=()=>editItem({...d,items},i, q=>{
      if (proposed) { items.push(q); pending.splice(index,1); }
      else items[index]=q;
      save();
    }, {back:render, host:root.body, fresh:proposed});
    const info=h('span',{cls:'sv-desc'},h('b',null,thing(i.kind)),
      h('span',null,label(i)),
      h('small',{cls:bad?'sv-warn':''},bad?tr('Εκτός ορίων','Outside room'):proposed?tr('Πρόταση · έλεγξε','Suggestion · check'):i.guess===false?tr('Μετρημένο','Measured'):tr('Εκτίμηση','Estimate')));
    const go=h('button',{type:'button',cls:'sv-row',on:{click:open}},crop(d,i,box),info);
    const bin=btn(tr('Αφαίρεση','Remove')+' '+thing(i.kind),()=>{
      if (proposed) {pending.splice(index,1);render();} else {items.splice(index,1);save();}
    },'ic','bin');
    return h('div',{cls:'sv-line'},go,bin);
  }
  async function check() {
    if (checking) return;
    checking=true; note.textContent=tr('Δεύτερος έλεγχος στη συσκευή…','Checking again on this device…'); render();
    try {
      const m=await import('./see.js');
      if (dead) return;
      const detections=await m.find(d.photo);
      if (dead) return;
      if (m.find.why) throw Error(m.find.why);
      const {place}=await import('./see-place.js');
      if (dead) return;
      pending=place(detections.filter(q=>q.score>=.42),{...d,items:[]}).filter(({item,from})=>{
        if (!from?.box || !fitsWalls(d,item,1)) return false;
        return !items.some(i=>family(i.kind)===family(item.kind) && duplicate(frame(d.cam,i),from.box));
      });
      checked=true;
      note.textContent=pending.length?tr('Πιθανές προσθήκες. Έλεγξέ τες πριν τις προσθέσεις.','Possible additions. Check each before adding it.'):tr('Δεν βρέθηκε επιπλέον πρόταση.','No further suggestions.');
    } catch { note.textContent=tr('Ο έλεγχος δεν ολοκληρώθηκε. Δοκίμασε ξανά με σύνδεση.','Check incomplete. Retry with a connection.'); }
    finally { checking=false; if (!dead && !root.body.querySelector('.sv-form')) render(); }
  }
  function render() {
    if (dead) return;
    const add=btn(tr('Προσθήκη','Add object'),()=>{
      const sel=picker('sofa');
      const go=btn(t('next'),()=>{
        const [x,y,w,h0]=bounds(d.poly);
        const i=make(sel.value,{x:(x+w)/2,y:(y+h0)/2,guess:true});
        if (['table','desk'].includes(KINDS[i.kind].role)) i.seats=0;
        editItem({...d,items},i,q=>{items.push(q);save();},{host:root.body,back:render,fresh:true});
      },'main');
      root.body.replaceChildren(h('div',{cls:'sv-form'},sel,h('div',{cls:'row'},btn(t('back'),render),go)));
    },'soft','plus');
    const more=d.photo && d.cam && !checked ? btn(tr('Δεύτερος έλεγχος · 6,5 MB','Second check · 6.5 MB'),check,'soft') : null;
    if (more) more.disabled=checking;
    const done=btn(t('done'),()=>shut(),'main');
    host.replaceChildren(...items.map((i,n)=>row(i,n)));
    suggestions.replaceChildren(...pending.map(({item,from},n)=>row(item,n,from.box)));
    root.body.replaceChildren(txt('Πάτα ένα αντικείμενο για να ελέγξεις θέση, διαστάσεις και γωνία.','Select an object to check its position, dimensions and angle.'),
      h('div',{cls:'row'},add,done),host,note,suggestions,h('div',{cls:'row'},more));
    root.body.scrollTop=0;
  }
  render();
}

// The form does not mutate the room during input. An invalid edit stays visible for correction.
export function editItem(room,i,apply,{host,back,fresh=false}={}) {
  style();
  let board=null, dead=false, points=[], tracing=false;
  const stop=()=>{dead=true; board?.stop(); board=null;};
  const form=h('div',{cls:'sv-form'}), close=()=>{stop(); if (back) back(); else shut();};
  if (!host) host=sheet(thing(i.kind),form,{cls:'sv-sheet',close:stop}).body;
  else host.replaceChildren(form);
  host.scrollTop=0;
  const [left,top]=bounds(room.poly);
  const fields={}, grid=h('div',{cls:'sv-grid'}), error=h('p',{cls:'sv-warn',role:'alert'});
  const known=h('input',{type:'checkbox',checked:i.guess===false});
  const keys=[['w',tr('Πλάτος','Width')],['d',tr('Βάθος','Depth')],['h',tr('Ύψος','Height')],
    ['x',tr('Κέντρο X','Centre X')],['y',tr('Κέντρο Y','Centre Y')],['r',tr('Στροφή °','Turn °')]];
  if (KINDS[i.kind].up !== undefined) keys.push(['up',tr('Βάση','Base')]);
  const original=(key)=>key==='x'?i.x-left:key==='y'?i.y-top:key==='up'?upOf(i):i[key]||0;
  for (const [k,name] of keys) {
    const field=fields[k]=h('input',{id:'sv-'+k,type:'text',inputmode:'decimal',autocomplete:'off',maxlength:'8',value:number(original(k))});
    grid.append(h('label',null,name,field));
  }
  function read() {
    const q={...i,guess:!known.checked};
    for (const [k] of keys) {
      const f=fields[k], v=f.value.trim().replace(',','.');
      const n=v===number(original(k)).replace(',','.') ? original(k) : +v;
      const valid=/^-?\d+(?:\.\d{1,2})?$/.test(v) && n>=(k==='r'?-360:k==='up'||k==='x'||k==='y'?0:1) &&
        n<=(k==='r'?360:k==='h'?600:k==='up'?590:k==='w'||k==='d'?2000:9000);
      f.setAttribute('aria-invalid',!valid); if(!valid) return null;
      q[k]=k==='r'?turn(n):k==='x'?n+left:k==='y'?n+top:n;
    }
    return q;
  }
  function update() {
    const q=read();
    error.textContent=!q?tr('Έλεγξε τις τιμές.','Check the values.'):
      !fitsWalls(room,q)?tr('Το αντικείμενο περνά έξω από το δωμάτιο.','The object extends outside the room.'):
      blocked(room,q).some(b=>b.with!=='wall')?tr('Προσοχή, υπάρχει επικάλυψη με πόρτα ή αντικείμενο.','Check overlap with a door or another object.'):'';
    board?.ask();
    return q;
  }
  const done=btn(fresh?tr('Προσθήκη','Add object'):tr('Εφαρμογή','Apply'),()=>{
    const q=update();
    if (!q || !fitsWalls(room,q)) { error.scrollIntoView({block:'nearest'}); return; }
    stop(); if (!back) shut(); apply(q);
  },'main','check');
  done.id='sv-apply';
  const actions=h('div',{cls:'row'},btn(t('back'),close,'soft'),done);
  grid.addEventListener('input',e=>{
    if (['sv-w','sv-d','sv-h'].includes(e.target.id)) known.checked=false;
    update();
  });
  const description=txt('Όλες οι αποστάσεις σε εκ. Το X μετρά από αριστερά και το Y από πάνω ως το κέντρο στην κάτοψη.', 'All distances in cm. Measure to the centre from the left (X) and top (Y) of the plan.');
  if (back) {
    const kind=picker(i.kind);
    kind.id='sv-kind';
    kind.addEventListener('change',()=>{
      const q=read();
      if (!q || tracing) { kind.value=i.kind; update(); return; }
      const {id,x,y,w,d,h,r,c,guess}=q;
      const next=make(kind.value,{id,x,y,w,d,h,r,c,guess});
      if (['table','desk'].includes(KINDS[next.kind].role)) next.seats=0;
      stop(); editItem(room,next,apply,{host,back,fresh});
    });
    form.append(kind);
  } else form.append(h('strong',null,thing(i.kind)));
  form.append(description);
  if (room.photo && room.cam) {
    const cam=room.cam, [W,H]=cam.img, cv=h('canvas',{'aria-label':tr('Φωτογραφία με προβολή αντικειμένου','Room photo and projected object')});
    const hint=h('p',{cls:'hint',role:'status'}), tools=h('div',{cls:'row'}), view=h('div',{cls:'sv-view'},cv);
    let bare=false;
    const change=btn(tr('Μόνο φωτογραφία','Photo only'),()=>{
      bare=!bare; change.textContent=bare?tr('Περίγραμμα','Outline'):tr('Μόνο φωτογραφία','Photo only'); board.ask();
    });
    const trace=btn(tr('Μέτρα πάνω στη φωτογραφία','Measure in photo'),()=>{tracing=true;points=[];bare=false;refresh();},'soft','ruler');
    trace.id='sv-trace';
    const msgs=[tr('1 · Πάτα την πρώτη μπροστινή γωνία στη βάση.','1 · Tap the first front corner on the floor.'),
      tr('2 · Πάτα την άλλη μπροστινή γωνία στη βάση.','2 · Tap the other front corner on the floor.'),
      tr('3 · Ακολούθησε την πλαϊνή πλευρά ως την πίσω γωνία στο πάτωμα.','3 · Follow the side to its rear corner on the floor.'),
      tr('4 · Προαιρετικά πάτα την κορυφή ακριβώς πάνω από το 1.','4 · Optionally tap the top directly above point 1.'),
      tr('Έλεγξε το περίγραμμα.','Check the outline.')];
    const warning={
      square:tr('Οι πλευρές πρέπει να σχηματίζουν ορθή γωνία.','The two sides should meet at a right angle.'),
      short:tr('Τα σημεία είναι πολύ κοντά.','The points are too close.'),
      floor:tr('Δείξε την επαφή με το δάπεδο.','Use visible floor contacts.'),
      vertical:tr('Το 4 πρέπει να είναι κατακόρυφα πάνω από το 1.','Point 4 must be directly above point 1.')
    };
    function refresh() {
      const r=points.length>=3 ? footprint(cam,points) : null;
      done.disabled=tracing;
      const picker=form.querySelector('#sv-kind'); if (picker) picker.disabled=tracing;
      if (!tracing) {
        tools.replaceChildren(change);
        if (!upOf(i) && !KINDS[i.kind].disc && !KINDS[i.kind].hand) tools.append(trace);
        hint.textContent=tr('Προβολή εκτίμησης. Έλεγξε την κλίμακα του χώρου πριν μετρήσεις.', 'Projected estimate. Check room scale before measuring.');
      } else {
        const use=btn(tr('Χρήση','Use points'),()=>{
          if (!r?.item) return;
          for (const [k,v] of Object.entries(r.item)) fields[k].value=number(k==='x'?v-left:k==='y'?v-top:v);
          known.checked=false; tracing=false; refresh(); update();
        },'main');
        use.id='sv-points'; use.disabled=!r?.item;
        const undo=btn(t('undo'),()=>{points.pop();refresh();},'soft');
        undo.disabled=!points.length;
        tools.replaceChildren(btn(t('back'),()=>{tracing=false;refresh();}),undo,use);
        hint.textContent=r?.error ? warning[r.error] || msgs[0] :
          (r?.item ? label({...i,...r.item})+' · ' : '') + msgs[points.length];
      }
      board?.ask();
    }
    function draw(g,V,big) {
      if (dead || (bare&&!tracing)) return;
      const q=tracing ? footprint(cam,points).item : read();
      const path=(p,closed=false)=>{
        if (!p.length||p.some(m=>!m)) return;
        g.beginPath();p.forEach((v,n)=>g[n?'lineTo':'moveTo'](...V.px(v))); if(closed) g.closePath();
        g.strokeStyle='#132620';g.lineWidth=4;g.stroke();g.strokeStyle='#ffce1f';g.lineWidth=2;g.stroke();
      };
      if (q) {
        const m={...i,...q}, layer=z=>corners(m).map(([x,y])=>pixel(cam,x,z,y));
        const a=layer(upOf(m)), b=layer(upOf(m)+m.h);
        path(a,true); path(b,true); a.forEach((p,k)=>path([p,b[k]]));
      }
      if (!tracing) return;
      path(points.slice(0,3)); if (points.length===4) path([points[0],points[3]]);
      if(big>1) return;
      points.forEach((p,k)=>{
        const [x,y]=V.px(p);
        g.beginPath();g.arc(x,y,10,0,Math.PI*2);g.fillStyle='#ffce1f';g.fill();g.strokeStyle='#10231d';g.lineWidth=2;g.stroke();
        g.fillStyle='#10231d';g.font='bold 13px system-ui';g.textAlign='center';g.fillText(String(k+1),x,y+4);
      });
    }
    form.append(view,tools,hint);
    const valid=(x,y)=>x>=0 && y>=0 && x<=W && y<=H;
    board=new Board(cv,{
      paint:draw,zoom(){},
      hit(x,y,r){
        if(!tracing)return null;
        const a=points.map(([u,v],k)=>({k,x:u,y:v,d:Math.hypot(u-x,v-y)})).sort((a,b)=>a.d-b.d)[0];
        return a && a.d < Math.min(r,17/board.s) ? a : null;
      },
      tap(x,y,q){if(!tracing||q||points.length>=4||!valid(x,y))return;points.push([x,y]);refresh();},
      drag(q,x,y){if(valid(x,y)){ q.x=x;q.y=y;points[q.k]=[x,y]; }},
      drop(){refresh();}
    });
    board.pad=[4,4,4,4]; board.show(room.photo,W,H);refresh();
    const observer=new MutationObserver(()=>{if(!form.isConnected){observer.disconnect();stop();}});
    observer.observe(document.querySelector('#sheet'),{childList:true,subtree:true});
  }
  form.append(grid,h('label',{cls:'sv-known'},known,tr('Έχω επιβεβαιώσει τις διαστάσεις με μέτρο','I verified the dimensions with a tape measure')),error,actions);
  update();
}
