/* Map the colour of real, visible surfaces to the corresponding plan objects.
   Match only class-compatible pixels, in 3D. A hidden object gets no borrowed colour.
   No thumbnails or pixel masks are written into the saved room. */
import { toLocal } from './geom.js';
import { upOf } from './catalog.js';
const groups = {
  bed:'bed single bunk kidbed sofabed', seat:'sofa armchair chair corner office pouf stool bench recliner',
  table:'coffee desk dining round side console bistro island vanity', store:'night sideboard dresser bookcase shelf wardrobe wallunit counter tv wallshelf',
  dish:'dishwasher', fire:'fireplace', tv:'walltv', rug:'rug roundrug mat', sink:'sink basin doublebasin'
};
const group = Object.fromEntries(Object.entries(groups).flatMap(([g,s]) => s.split(' ').map(k => [k,g])));
export function sample(img) {
  const c = document.createElement('canvas');
  c.width=c.height=144;
  const g=c.getContext('2d',{willReadFrequently:true});
  g.drawImage(img,0,0,144,144);
  return g.getImageData(0,0,144,144).data;
}

export function paintObserved(items, cams, net, scale, names) {
  const bins = new Map(), byItem = new Map();
  for (const it of items) {
    const groupId = group[it.kind] || it.kind;
    if (!bins.has(groupId)) bins.set(groupId,[]);
    bins.get(groupId).push(it);
    byItem.set(it,[]);
  }
  for (const C of cams) {
    const f=C.f, rgb=f.rgb, correction=net[C.k];
    if (!rgb || !correction || !f.dep) continue;
    const N=Math.sqrt(rgb.length/4), R=C.R;
    for (let y=1;y<N-1;y++) for (let x=1;x<N-1;x++) {
      const u=(x+.5)/N,v=(y+.5)/N, j=Math.floor(v*C.H)*C.W+Math.floor(u*C.W), l=C.lab[j];
      const label = l===28?'rug':l===18?'curtain':names[l], candidates=bins.get(label);
      if (!candidates || C.lab[j-1]!==l || C.lab[j+1]!==l || C.lab[j+C.W]!==l || C.lab[j-C.W]!==l) continue;
      const z=100*f.dep[Math.floor(v*f.dh)*f.dw+Math.floor(u*f.dw)]*correction.k+correction.b;
      if (!(z>10 && z<2000)) continue;
      const a=(u-.5)/C.fx,b=(.5-v)/C.fy;
      const X=scale*(C.p[0]+z*(R[0]*a+R[1]*b+R[2]));
      const Y=scale*(C.p[1]+z*(R[3]*a+R[4]*b+R[5]));
      const H=scale*(C.p[2]+z*(R[6]*a+R[7]*b+R[8]));
      let best, miss=1.6;
      for (const i of candidates) {
        const [s,t]=toLocal(i,X,Y);
        const err=Math.max(Math.abs(s)/(i.w/2+5),Math.abs(t)/(i.d/2+10),Math.abs(H-upOf(i)-i.h/2)/(i.h/2+9));
        if (err<miss) { best=i; miss=err; }
      }
      if (!best) continue;
      const p=4*(y*N+x), color=[rgb[p],rgb[p+1],rgb[p+2]];
      if (Math.max(...color)<8 || Math.min(...color)>248) continue;
      byItem.get(best).push(color);
    }
  }
  for (const [it,L] of byItem) {
    if (L.length<15 || it.c) continue;
    const median = k => L.map(q=>q[k]).sort((a,b)=>a-b)[L.length>>1];
    it.c='#'+[0,1,2].map(k=>median(k).toString(16).padStart(2,'0')).join('').toUpperCase();
  }
  return items;
}
