/* All shaders, WebGL 1. One light model for the room, the own photo and the real room:
   sun through the real window, light from every window, light from above, contact shade.
   While things move: one quick pass. When they rest: many passes with moved lights are averaged, which gives true soft shadows. */
export const VS = `attribute vec3 p;attribute vec3 n;attribute float s;uniform mat4 M;uniform vec4 T,Q,C[32];varying vec3 W,N,L;varying vec4 K;
void main(){vec3 q=p*Q.z;W=vec3(T.x+Q.x*q.x-Q.y*q.z,T.y+q.y,T.z+Q.y*q.x+Q.x*q.z);N=vec3(Q.x*n.x-Q.y*n.z,n.y,Q.y*n.x+Q.x*n.z);L=p;K=C[int(s+.5)];gl_Position=M*vec4(W,1.);}`;

export const FS = `precision highp float;varying vec3 W,N,L;varying vec4 K;
uniform vec3 E,sunD,sunC,skyC,amb,dome,hi,sz,rugA,rugB;uniform vec4 Wc[3],Wn[3],Z1,Z2,aR,L2,fR;uniform sampler2D D,F,A,S1,S2;uniform mat4 P1,P2;uniform float H,seed,lin,clip,rugP,px,mode,gain;
float dep(vec4 c){return dot(c,vec4(1.,1./255.,1./65025.,1./16581375.));}
float sh(sampler2D S,mat4 P,vec4 Z,vec3 w,float r){vec4 q=P*vec4(w,1.);vec2 u=q.xy/q.w*.5+.5;if(q.w<=0.||u.x<.002||u.x>.998||u.y<.002||u.y>.998)return 1.;float z=dot(Z,vec4(w,1.)),a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+seed)*6.2832,s=0.;for(int i=0;i<8;i++){float g=float(i)*2.399963+a;s+=step(z,dep(texture2D(S,u+vec2(cos(g),sin(g))*sqrt((float(i)+.5)/8.)*r)));}return s/8.;}
vec3 tone(vec3 c){c=mix(c,.7+.3*(1.-exp(-(c-.7)/.3)),step(.7,c));return pow(max(c,0.),vec3(1./2.2));}
float line(float x,float a,float b){return smoothstep(a-px*.7,a+px*.7,x)-smoothstep(b-px*.7,b+px*.7,x);}
void main(){
 if(clip>.5&&W.y<0.)discard;
 float m=floor(K.a+.5);vec3 c=K.rgb,n=normalize(N),v=normalize(E-W),em=vec3(0.);vec3 b=abs(n);float gloss=.03,rough=.5,sheen=0.;
 vec2 au=(W.xz+n.xz*11.-aR.xy)/aR.zw;vec2 a=texture2D(A,au).ra;float oh=a.y/max(a.x,.02)*250.,occ=a.x*smoothstep(oh+6.,oh-26.,W.y+n.y*5.);
 if(mode>1.5){float k;if(L2.w>.5)k=.5*occ+.6*(1.-sh(S2,P2,Z2,W+vec3(0.,1.,0.),.012));else k=.62*occ+.22*(1.-sh(S1,P1,Z1,W+vec3(0.,1.,0.),.016));vec2 q=min(au,1.-au);gl_FragColor=vec4(0.,0.,0.,clamp(k*gain,0.,.85)*smoothstep(0.,.06,min(q.x,q.y)));return;}
 if(m>12.5){vec3 q=c*(n.y>.5?1.:.8);gl_FragColor=vec4(lin>.5?q:tone(q),1.);return;}
 vec2 uv=b.y>.6?L.xz:b.x>.6?L.zy:L.xy;if(m==3.)uv=b.y>.6?L.zx:uv.yx;
 vec2 du=m==1.?uv/15.:m==2.||m==3.?uv*vec2(.0067,.021):uv/80.;vec4 d=texture2D(D,du);
 if(m==0.){c*=.975+.05*d.b;gloss=0.;}
 else if(m==1.){c*=(.70+.5*d.g)*(.88+.24*texture2D(D,uv/74.).b);sheen=.35;gloss=0.;}
 else if(m==2.||m==3.){c*=.64+.72*d.r;gloss=.05;rough=.4;}
 else if(m==4.){vec2 f=fR.w>1.5?vec2(W.x+W.z,W.z-W.x)*.70711:fR.w>.5?W.zx:W.xz;vec4 q=texture2D(F,f*fR.xy);c*=q.rgb*2.;gloss=.075*q.a;rough=fR.z;}
 else if(m==5.){gloss=.45;rough=.2;}
 else if(m==6.){c*=.985+.03*d.b;gloss=.07;rough=.16;}
 else if(m==7.){gloss=.14;rough=.05;}
 else if(m==8.){c*=.72+.6*d.b;gloss=.04;}
 else if(m==9.){em=c*vec3(.34,.27,.16);}
 else if(m==10.){vec2 u=L.xz,h=sz.xz*.5-abs(u);float e=min(h.x,h.y);vec3 r=c;if(rugP<.5){r=mix(r,rugA,line(e,9.,12.));r=mix(r,rugA,line(e,14.,15.));}else if(rugP<1.5){vec2 q=abs(fract(vec2(u.x/42.+u.y/62.,u.x/42.-u.y/62.)+.5)-.5);r=mix(rugA,r,smoothstep(1.-px,1.4+px,min(q.x,q.y)*31.));}else{float t=fract(u.x/36.);r=mix(r,rugA,.85*line(abs(t-.5)*36.,-1.,8.));r=mix(r,rugB,.85*line(abs(t-.5)*36.,10.,12.));}c=r*(.74+.36*texture2D(D,uv/24.).g+.12*(texture2D(D,uv/90.).b-.5));gloss=0.;sheen=.2;}
 else if(m==12.){if(sz.x>0.){gl_FragColor=vec4(vec3(.16,.19,.2),.24);return;}vec3 q=mix(vec3(.96,.95,.90),vec3(.62,.80,.95),clamp((W.y-70.)/170.,0.,1.));gl_FragColor=vec4(lin>.5?q:tone(q),1.);return;}
 float ao=1.-.72*occ;if(b.y<.5){ao*=mix(.80,1.,smoothstep(0.,28.,W.y));if(H>0.)ao*=mix(.93,1.,smoothstep(0.,40.,H-W.y));}
 vec3 light=amb*(.86+.14*n.y)*ao;light+=dome*vec3(.66,.56,.46)*(1.-n.y)*.27*ao;
 if(L2.w<.5)light+=dome*(max(n.y,0.)*.75+(1.-b.y)*.25)*ao;
 else if(L2.w<1.5)light+=gain*dome*max(dot(n,L2.xyz),0.)*sh(S2,P2,Z2,W+n*1.6,.007);
 float vis=L2.w>1.5?sh(S2,P2,Z2,W+n*1.6,.010):ao,spec=0.;vec3 r=reflect(-v,n);float fr=pow(1.-max(dot(n,v),0.),5.);
 for(int i=0;i<3;i++){if(Wc[i].w<=0.)break;vec3 wn=vec3(Wn[i].x,0.,Wn[i].y),q=(L2.w>1.5&&Wn[i].w>0.?L2.xyz:Wc[i].xyz)-W;float d2=dot(q,q);vec3 l=q/sqrt(d2);float ar=4.*Wc[i].w*Wn[i].z;light+=Wn[i].w*ar*max(dot(wn,-l),0.)*max(dot(n,l)*.8+.2,0.)/(3.14*d2+ar)*skyC*vis;
  if(gloss>0.){float dn=dot(r,wn);if(dn<-.02){float t=dot(Wc[i].xyz-W,wn)/dn;if(t>0.){vec3 k=W+r*t-Wc[i].xyz;float w=4.+t*rough*.8;spec+=(1.-smoothstep(Wc[i].w-w,Wc[i].w+w,abs(dot(k.xz,vec2(-wn.z,wn.x)))))*(1.-smoothstep(Wn[i].z-w,Wn[i].z+w,abs(k.y)));}}}}
 float su=max(dot(n,sunD),0.);if(H>0.)su*=1.-smoothstep(H-8.,H-3.,W.y);if(su>0.&&sunC.r>0.)light+=sunC*su*sh(S1,P1,Z1,W+n*1.8,.0035);
 vec3 col=c*light+em+sheen*fr*light*c*.8+sheen*pow(1.-max(dot(n,v),0.),2.5)*c*light*.25;
 col+=(gloss+(1.-gloss)*fr*.5*step(.001,gloss))*(min(spec,1.3)*skyC*1.5+amb*.35)*ao;if(m==5.)col+=c*light*.5;
 col=mix(col,hi,step(.001,hi.r)*(.10+.55*pow(1.-max(dot(n,v),0.),2.)));
 gl_FragColor=vec4(lin>.5?min(col,vec3(6.)):tone(col),1.);}`;

/* distance from the light, packed into one dot of colour */
export const SVS = `attribute vec3 p;uniform mat4 M;uniform vec4 T,Q,Z;varying float z;void main(){vec3 q=p*Q.z;vec4 w=vec4(T.x+Q.x*q.x-Q.y*q.z,T.y+q.y,T.z+Q.y*q.x+Q.x*q.z,1.);z=dot(Z,w);gl_Position=M*w;}`;
export const SFS = `precision highp float;varying float z;void main(){vec4 e=fract(clamp(z,0.,.9999)*vec4(1.,255.,65025.,16581375.));e-=e.yzww*vec4(1./255.,1./255.,1./255.,0.);gl_FragColor=e;}`;

/* flat things: tapes (k 0), a soft shadow under the room (k 1), the averaged picture (k 2), a copy (k 3) */
export const QVS = `attribute vec3 p;attribute vec2 t;uniform mat4 M;varying vec2 u;void main(){u=t;gl_Position=M*vec4(p,1.);}`;
export const QFS = `precision highp float;varying vec2 u;uniform sampler2D X;uniform float k,a,lin;uniform vec4 g;
vec3 tone(vec3 c){c=mix(c,.7+.3*(1.-exp(-(c-.7)/.3)),step(.7,c));return pow(max(c,0.),vec3(1./2.2));}
vec3 back(vec3 c){c=pow(c,vec3(2.2));return mix(c,.7-.3*log(max(1.-(c-.7)/.3,.03)),step(.7,c));}
void main(){if(k<.5){vec4 c=texture2D(X,u);vec3 q=c.a>0.?c.rgb/c.a:c.rgb;gl_FragColor=vec4(lin>.5?back(q):q,1.)*c.a*a;}
 else if(k<1.5){vec2 q=abs(u-.5)*g.xy-g.xy*.5+g.z;float d=length(max(q,0.))+min(max(q.x,q.y),0.),s=1.-smoothstep(-g.z*.55,g.z,d);gl_FragColor=vec4(0.,0.,0.,s*s*a);}
 else if(k<2.5){vec4 c=texture2D(X,u)*a;float e=clamp(c.a,0.,1.);gl_FragColor=e>.003?vec4((tone(c.rgb/c.a)+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.)*e,e):vec4(0.);}
 else gl_FragColor=texture2D(X,u)*a;}`;

/* patterns, painted once by the graphics chip: k 9 = grain, weave, noise; else a floor that repeats without a seam */
export const BFS = `precision highp float;uniform float k,z;
float h(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.y*7.13+p.x*3.7);}
float vn(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(mod(i,r)),h(mod(i+vec2(1,0),r)),f.x),mix(h(mod(i+vec2(0,1),r)),h(mod(i+vec2(1,1),r)),f.x),f.y);}
float fb(vec2 u,float s){return vn(u*s,vec2(s))*.5+vn(u*s*2.+.5,vec2(s*2.))*.3+vn(u*s*4.,vec2(s*4.))*.2;}
float grain(vec2 u,vec2 s){return vn(u*s,s)*.42+vn(u*s*vec2(2.,3.),s*vec2(2.,3.))*.33+vn(u*s*vec2(3.,7.),s*vec2(3.,7.))*.25;}
vec3 tint(float i){return mix(vec3(1.03,1.,.95),vec3(.97,1.,1.04),i);}
void main(){vec2 u=gl_FragCoord.xy/z;vec3 r=vec3(1.);float g=1.;
 if(k>8.5){float w=grain(u,vec2(4.,38.)),q=vn(u*vec2(2.,7.),vec2(2.,7.)),t=sin((u.y*11.+q*2.4)*6.2832);vec2 p=u*32.;float o=mod(floor(p.x)+floor(p.y),2.),y=o<.5?sin(3.1416*fract(p.x)):sin(3.1416*fract(p.y));gl_FragColor=vec4(clamp(.5+(w-.5)*.95+.09*t,0.,1.),clamp(.3+.6*y+.35*(vn(u*96.,vec2(96.))-.5),0.,1.),fb(u,4.),vn(u*180.,vec2(180.)));return;}
 if(k<.5){vec2 p=u*vec2(320.,224.);float y=floor(p.y/14.),x=mod(p.x+floor(h(vec2(y,3.))*20.)*16.,320.),i=h(vec2(y,floor(x/160.)+5.)),e=min(min(mod(p.y,14.),14.-mod(p.y,14.)),min(mod(x,160.),160.-mod(x,160.)));float q=grain(u+vec2(floor(i*9.)/10.,0.),vec2(10.,64.));r=tint(h(vec2(i*91.,2.)))*(.80+.34*i)*(.74+.52*q);r*=mix(.5,1.,smoothstep(.1,.55,e));g=.6+.4*i;}
 else if(k<1.5){vec2 q=u*24.,i=floor(q),f=fract(q),b;float m=mod(i.x-i.y,12.),d;if(m<6.){b=vec2(m+f.x,f.y);d=h(mod(vec2(i.x-m,i.y),24.)+1.);}else{float w=mod(i.y-i.x,12.);b=vec2(w-1.+f.y,f.x);d=h(mod(vec2(i.x,i.y-w+1.),24.)+31.);}vec2 p=b*9.;float e=min(min(p.y,9.-p.y),min(p.x,54.-p.x));float w=vn(vec2(p.x*.05+d*40.,p.y*1.1+d*70.),vec2(512.))*.6+vn(vec2(p.x*.12+d*20.,p.y*3.+d*30.),vec2(512.))*.4;r=tint(h(vec2(d*77.,4.)))*(.78+.38*d)*(.78+.44*w);r*=mix(.5,1.,smoothstep(.08,.45,e));g=.6+.4*d;}
 else if(k<3.5){float s=k<2.5?4.:3.,t=240./s;vec2 q=u*s,i=floor(q),f=fract(q)*t;float d=h(i+7.),e=min(min(f.x,t-f.x),min(f.y,t-f.y));r=vec3(.94+.09*d)*(.95+.1*fb(u,8.));if(k>2.5){float a=abs(fb(u+vec2(floor(d*3.)/3.,0.)+.06*vec2(fb(u,6.),fb(u+.5,6.)),3.)-.5);r*=mix(.74,1.,smoothstep(0.,.05,a));}r*=mix(.68,1.,smoothstep(.12,.4,e));g=1.7;}
 else if(k<4.5){vec2 q=u*34.,i=floor(q);float b=9.,d=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(float(x),float(y)),w=mod(c,34.);float l=length((q-c-vec2(h(w),h(w+9.))*.9)*vec2(1.,.8+.5*h(w+3.)))/(.35+.6*h(w+5.));if(l<b){b=l;d=h(w+1.);}}vec3 c=d<.3?vec3(1.16):d<.55?vec3(.52):d<.8?vec3(.86,.6,.45):vec3(1.05,.95,.72);r=mix(vec3(.97),c,(1.-smoothstep(.6,.72,b))*.9);g=1.6;}
 else{r=vec3(.72+.36*vn(u*120.,vec2(120.))+.2*fb(u,6.));g=0.;}
 gl_FragColor=vec4(r*.5,g*.55);}`;
