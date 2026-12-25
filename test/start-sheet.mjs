/* node start-sheet.mjs out.jpg [types, comma] [WxD]  : one big picture with every version that starter.js finds, for looking at */
import { phone, HOME } from './phone.mjs'; import { writeFileSync } from 'node:fs';
const out = process.argv[2], types = (process.argv[3] || 'living,bedroom').split(','), size = process.argv[4] ? process.argv[4].split('x').map(Number) : null, p = await phone({ w: 1200, h: 900, dpr: 1, touch: false, lang: 'en' });
try {
  await p.send('Page.navigate', { url: HOME + 'icon.svg' }); await new Promise(r => setTimeout(r, 300)); await p.visit();
  const h = await p.js(`const [S,D]=await Promise.all([import('./js/starter.js'),import('./js/draw.js')]),L=[];for(const t of ${JSON.stringify(types)})for(const z of ${size ? JSON.stringify([size]) : 'S.TYPE[t].usual'}){const r=S.blank(t,...z),a=performance.now(),o=S.furnishNow(r),ms=Math.round(performance.now()-a);L.push([t+' '+z.join('x')+' '+ms+' ms',r,o.plans.length?o.plans:[{key:'small '+JSON.stringify(o.small.lack),items:o.small.items,cm:0,facts:[]}]])}
  const W=1200,H=330,c=document.createElement('canvas');c.id='sheet1';c.width=W;c.height=H*L.length;const x=c.getContext('2d');x.fillStyle='#A8E6B8';x.fillRect(0,0,c.width,c.height);L.forEach(([n,r,P],j)=>P.forEach((q,i)=>{const B=r.poly[2],s=Math.min(360/(B[0]+40),270/(B[1]+40));D.scene(x,{...r,items:q.items},{s,x:20+i*395+14*s,y:20+j*H+14*s},{dark:false,dpr:1,plain:true});x.fillStyle='#14302b';x.font='bold 15px sans-serif';x.fillText(n+' '+q.key+' '+q.cm+(q.tight?' TIGHT':''),20+i*395,j*H+H-12)}));window.__u=c.toDataURL('image/jpeg',.85);return c.height`);
  const u = await p.js('return window.__u'); writeFileSync(out, Buffer.from(u.split(',')[1], 'base64')); console.log(h, p.errors.join('|'));
} finally { await p.end(); }
