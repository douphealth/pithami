/* A scale drawing, with a fixed screen size for all type and dimension lines.
   The four illustrations are confined to the actual footprints. */
import { measure } from './quick-fit.js';

function box(c, x, y, w, h, r, color, edge, line = 1) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  c.fillStyle = color;
  c.fill();
  if (edge) { c.strokeStyle = edge; c.lineWidth = line; c.stroke(); }
}
function line(c, x, y, X, Y, color, weight = 1) {
  c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y);
  c.strokeStyle = color; c.lineWidth = weight; c.stroke();
}
function shade(c, y, h, ...colors) {
  const gradient = c.createLinearGradient(0, y, 0, y+h);
  colors.forEach((v,i) => gradient.addColorStop(i / (colors.length-1), v));
  return gradient;
}

function furniture(c, kind, w, h) {
  // Draw on a local coordinate system, independent of room zoom.
  c.save();
  c.scale(w / 220, h / 100);
  const pillow = (x,y,w,h,angle,light,dark) => {
    c.save(); c.translate(x,y); c.rotate(angle);
    box(c,-w/2,-h/2+2,w,h,6,'#162a2855');
    box(c,-w/2,-h/2,w,h,6,shade(c,-h/2,h,light,dark), '#ffffff99',.6);
    box(c,2-w/2,2-h/2,w-4,h-4,5,'transparent','#ffffff44',.6);
    c.restore();
  };
  if (kind === 'sofa') {
    box(c,0,0,220,100,10,'#214844');
    for (let i=0; i<3; i++) {
      const x = 19 + i*61;
      box(c,x,14,60,83,6,shade(c,14,83,'#29574f','#6b9684','#487767'),'#9cbeae',.65);
      box(c,x+2,16,56,78,5,'transparent','#ffffff38',.8);
      box(c,x,2,60,24,7,shade(c,2,24,'#9cc0ad','#6f9d8b','#3a665a'),'#a9cdb9',.7);
      line(c,x+5,23,x+55,23,'#264e4570',.7);
    }
    for (const x of [1,202]) {
      box(c,x,2,17,96,7,shade(c,2,96,'#86b19e','#4e8271','#325e51'),'#accdbd',.8);
      box(c,x+2,4,13,91,5,'transparent','#ffffff40',.7);
    }
    pillow(39,37,29,30,-.24,'#fff6de','#e0c397');
    pillow(60,40,25,26,.17,'#e7956f','#b95539');
    pillow(176,38,33,32,.26,'#fffae8','#d9c6a9');
    c.save(); c.translate(142,73); c.rotate(.06);
    box(c,-13,-22,27,45,2,shade(c,-22,45,'#c69c61','#f8dfac','#d1aa71'));
    for (let j=-15;j<22;j+=5) line(c,-13,j,14,j,'#fff2caaa',1);
    c.restore();
  } else if (kind === 'bed') {
    box(c,0,0,220,100,4,'#78523d');
    box(c,4,4,212,95,5,'#fff7e6');
    for(const x of [59,161]) pillow(x,17,90,20,0,'#fffcf3','#e5d7bd');
    box(c,4,29,212,68,5,shade(c,29,68,'#b2c7b4','#769a8d','#376b62'));
    box(c,4,29,212,10,2,shade(c,29,10,'#e5e9d8','#9bb9a8'));
    for(let i=12;i<213;i+=12) line(c,i,40,i,96,'#ffffff27',1);
    box(c,3,75,214,15,2,shade(c,75,15,'#edc28f','#c67d52'));
    for(let i=9;i<215;i+=6) line(c,i,76,i,88,'#fff3de70',1);
  } else if (kind === 'desk') {
    box(c,0,0,220,100,5,shade(c,0,100,'#cb9161','#af7048'),'#754929');
    for(let i=3;i<99;i+=4) line(c,2,i,218,i,'#7b482633',.5);
    box(c,77,13,66,33,4,'#393e3d');
    box(c,54,18,112,6,2,'#172525','#999d98');
    box(c,64,61,83,20,3,'#f9f6ec','#514d40');
    for(let i=67;i<143;i+=6) for(let j=64;j<80;j+=4) box(c,i,j,4,3,.6,'#c4c6bc');
    box(c,160,63,13,17,6,'#fffdf6','#817663');
    pillow(30,46,26,34,-.14,'#678e7e','#35665a');
    box(c,186,20,17,17,9,'#674230','#f4e3c2',3);
  } else {
    box(c,0,0,220,100,3,'#613c2c');
    for(let i=0;i<3;i++) {
      const x = i*72+2;
      box(c,x,2,71,95,1,shade(c,2,95,'#d7ad81','#b57c53','#976541'));
      for(let j=5;j<70;j+=4) line(c,x+j,4,x+j,89,'#7d512538',.8);
      line(c,x,89,x+71,89,'#573826',2);
      box(c,x+26,92,18,5,2,'#38423c');
    }
  }
  c.restore();
}

function floor(c,x,y,w,d,s) {
  c.save();
  c.shadowColor='#172e2635'; c.shadowOffsetY=8; c.shadowBlur=18;
  box(c,x-7,y-7,w+14,d+14,3,'#293d39');
  c.restore();
  c.save(); c.beginPath(); c.rect(x,y,w,d); c.clip();
  const woods=['#e5cbaa','#ebd4b8','#e9d1b3','#e8cfaf','#e3c8a9'];
  const plank = Math.max(8,16*s), long = plank*6.8;
  for(let i=0; i*plank<d; i++) {
    for(let j=-1; j*long<w; j++) {
      const a=x+(j+(i*0.39)%1)*long, b=y+i*plank;
      box(c,a,b,long,plank,0,woods[(i*23+(j+3)*17)%5],'#aa845d60',.6);
      for(let k=1;k<=4;k++) {
        const start = a+long*((k*13+i*7+j+5)%10)*.055;
        line(c,start,b+plank*k/5,start+long*.38,b+plank*k/5+.4,'#98673414',.8);
      }
    }
  }
  const light=c.createLinearGradient(x,y,x+w*.55,y+d);
  light.addColorStop(0,'#fff9e086'); light.addColorStop(1,'#fffaee0a');
  box(c,x,y,w,d,0,light);
  const glow=c.createLinearGradient(x,y,x,y+Math.min(28,d/3));
  glow.addColorStop(0,'#69503237'); glow.addColorStop(1,'#67533300');
  box(c,x,y,w,d,0,glow);
  c.restore();
}

export function paintTrial(cv, p, fmt, dark) {
  const { width: W, height: H } = cv.getBoundingClientRect();
  if (W < 100 || H < 80) return null;
  const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(3200000/(W*H)));
  const ww = Math.round(W*ratio), hh = Math.round(H*ratio);
  if (cv.width !== ww || cv.height !== hh) { cv.width=ww; cv.height=hh; }
  const c = cv.getContext('2d');
  c.setTransform(ratio,0,0,ratio,0,0); c.clearRect(0,0,W,H);
  const m=measure(p), span=Math.max(p.W,m.w), deep=Math.max(p.D,m.d);
  const large=W>600 && H>380, margin=large ? 96 : 42;
  const s=Math.max(.001,Math.min((W-margin-8)/span,(H-margin-8)/deep,2.4));
  const w=p.W*s, d=p.D*s, cx=W/2+margin*.21, cy=H/2+margin*.21;
  const x=cx-w/2, y=cy-d/2, X=x+p.x*s, Y=y+p.y*s;
  floor(c,x,y,w,d,s);
  const ink=dark?'#e4eee6':'#405751', label=large?15:12;
  const dimension=(a,b,length,rot,str) => {
    c.save(); c.translate(a,b); c.rotate(rot);
    c.font='600 '+label+'px system-ui'; c.textAlign='center'; c.textBaseline='middle';
    const gap=c.measureText(str).width/2+8;
    if(length>gap*2+10) {
      for(const sign of [-1,1]) {
        line(c,sign*gap,0,sign*length/2,0,ink);
        line(c,sign*length/2,-4,sign*length/2,4,ink);
      }
    }
    c.fillStyle=ink; c.fillText(str,0,0); c.restore();
  };
  const out=large?36:19;
  dimension(cx,cy-deep*s/2-out,w,0,fmt(p.W));
  dimension(cx-span*s/2-out,cy,d,-Math.PI/2,fmt(p.D));
  c.save(); c.translate(X,Y); c.rotate(p.r*Math.PI/180);
  c.shadowColor='#402c2075'; c.shadowOffsetY=Math.min(8,4*s); c.shadowBlur=Math.min(16,10*s);
  box(c,-p.w*s/2,-p.d*s/2,p.w*s,p.d*s,4,'#704e33');
  c.shadowColor='transparent';
  c.translate(-p.w*s/2,-p.d*s/2);
  furniture(c,p.kind,p.w*s,p.d*s); c.restore();
  if(m.state==='no') {
    c.save(); c.translate(X,Y); c.rotate(p.r*Math.PI/180);
    c.strokeStyle='#ae3525'; c.lineWidth=3;
    c.strokeRect(-p.w*s/2,-p.d*s/2,p.w*s,p.d*s);
    c.restore();
  }
  // Distances are from a real edge of the piece to the wall, never a corridor width.
  function gap(a,b,length,rot) {
    if(length<=0) return;
    const px=length*s, str=fmt(length,true);
    c.save(); c.translate(a,b); c.rotate(rot);
    c.font='bold '+(large?14:11)+'px system-ui';
    const bw=c.measureText(str).width+14;
    if(px>=bw+6) {
      line(c,0,0,px,0,'#574935',1);
      box(c,(px-bw)/2,-11,bw,22,6,'#fff6da','#b09568',.65);
      c.fillStyle='#392d1e'; c.textBaseline='middle'; c.textAlign='center';
      c.fillText(str,px/2,0);
    }
    c.restore();
  }
  if(m.across>=0 && m.depth>=0) {
    if(Y-y>14 && y+d-Y>14) {
      gap(x,Y,p.x-m.w/2,0);
      gap(X+m.w*s/2,Y,p.W-p.x-m.w/2,0);
    }
    if(X-x>14 && x+w-X>14) {
      gap(X,Y-m.d*s/2,p.y-m.d/2,-Math.PI/2);
      gap(X,y+d,p.D-p.y-m.d/2,-Math.PI/2);
    }
  }
  return {x,y,s,w,d,X,Y,halfW:m.w*s/2,halfD:m.d*s/2};
}
