/* Le chien de l'accueil. Une seule vraie photo, détourée, posée sur un filet que l'on déforme ;
   par-dessus, une mèche en direct : des bandes de poils prises dans la même photo et redressées.
   Repère P : les points de la photo à 1842 de large (x vers la droite, y vers le bas). */
(function(){
'use strict';
const CADRE=[-24,-176,1890,1650];                 // place de l'image détourée dans P : x, y, largeur, hauteur
const OEIL=[640,560,260,200];                     // place de l'œil agrandi dans P
const CHUTES=560;                                   // mèches qui tombent en même temps, au plus
const CC=192;                                     // colonnes de la carte de coupe : jusqu'où descend chaque poil
const PIVOT=[960,930];                            // où tourne la tête
const DROIT=.2723;                                // 15,6 degrés : la photo est penchée, voilà la tête droite
const M=[951,614], AX=[.9652,-.2584], AY=[-.2584,-.9652]; // milieu des yeux, axe des yeux, axe du crâne
const NOEUDS=12, COUCHES=4, NG=9;                // points par guide, nappes de poils, guides par nappe
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t;
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function hasard(g){let a=g>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const prof=(x,y)=>Math.exp(-((x-1035)**2+(y-900)**2)/(2*300*300))*.85+.15;

const VS_CHIEN=`#version 300 es
precision highp float;
layout(location=0) in vec2 a_p; layout(location=1) in vec4 a_m; // tenue, souplesse, profondeur, sourcil
uniform vec3 u_ang; uniform vec2 u_look; uniform vec4 u_cam; uniform vec2 u_res; uniform float u_t; uniform vec4 u_cadre; uniform float u_sourcil; uniform float u_souffle;
out vec2 v_p; out vec2 v_uv;
void main(){
  float l=a_m.y; float a=l<.5?mix(u_ang.x,u_ang.y,l*2.):mix(u_ang.y,u_ang.z,l*2.-1.); a*=a_m.x;
  vec2 c=vec2(${PIVOT[0]}.,${PIVOT[1]}.); vec2 q=a_p-c; float s=sin(a),k=cos(a); q=c+vec2(q.x*k-q.y*s,q.x*s+q.y*k);
  q+=u_look*a_m.z;
  q.x+=l*l*(sin(u_t*1.3+a_p.y*.006+a_p.x*.002)*3.2+sin(u_t*2.1+a_p.x*.011)*1.4)*a_m.x;
  q.y-=u_sourcil*a_m.w; q.y-=u_souffle*(1.-.5*a_m.x);
  v_p=a_p; v_uv=(a_p-u_cadre.xy)/u_cadre.zw;
  vec2 e=(q-u_cam.xy)*u_cam.z; gl_Position=vec4(e.x/u_res.x*2.,-e.y/u_res.y*2.,0.,1.);
}`;
const FS_CHIEN=`#version 300 es
precision highp float;
in vec2 v_p; in vec2 v_uv; out vec4 o;
uniform sampler2D u_chien,u_oeil; uniform vec4 u_cadre,u_oc; uniform vec4 u_yeux; // paupière gauche, droite, regard x, y
uniform float u_pres; uniform float u_clair; uniform float u_eclat;
vec4 lire(vec2 p){
  vec4 c=texture(u_chien,(p-u_cadre.xy)/u_cadre.zw);
  if(u_pres>0.){ vec2 q=(p-u_oc.xy)/u_oc.zw; vec2 b=smoothstep(vec2(0.),vec2(.10),q)*smoothstep(vec2(0.),vec2(.10),1.-q); float m=b.x*b.y*u_pres*smoothstep(.93,.998,c.a); if(m>0.) c=mix(c,vec4(texture(u_oeil,q).rgb,1.),m); }
  return c;
}
// un œil : centre c, demi-largeur r.x, paupière haute r.y, basse r.z ; rend le point à lire et l'ombre du cil
vec3 oeil(vec2 p,vec2 c,vec3 r,float ferme,vec2 regard){
  vec2 ax=vec2(.9652,-.2584); vec2 d=p-c; vec2 q=vec2(dot(d,ax),dot(d,vec2(-ax.y,ax.x)));
  float X=clamp(q.x/r.x,-1.,1.); float arc=sqrt(max(1.-X*X,0.)); float haut=-r.y*arc, bas=r.z*arc*.94; float omb=0.;
  float dedans=1.-smoothstep(.55,1.25,length(q/vec2(r.x*1.02,(r.y+r.z)*.5)-vec2(0.,(r.z-r.y)/(r.y+r.z))));
  q-=regard*dedans*(1.-ferme*.7);
  if(ferme>.001){
    float lid=mix(haut,bas-1.5,ferme); float D=lid-haut; float y=q.y;
    if(y<haut) y=y-.6*D*exp((y-haut)/42.); else if(y<lid) y=haut-(lid-y)*.6;
    float bord=1.-smoothstep(.0,5.5,abs(q.y-lid+1.)); omb=bord*.62*smoothstep(0.,.25,ferme)*smoothstep(0.,.45,arc);
    omb=max(omb,.20*smoothstep(0.,.3,ferme)*smoothstep(haut+2.,haut+30.,q.y)*step(q.y,lid)*arc);
    q.y=y;
  }
  vec2 s=c+ax*q.x+vec2(-ax.y,ax.x)*q.y; return vec3(s,omb);
}
void main(){
  vec2 p=v_p; float omb=0.;
  if(abs(p.x-770.)<120.&&abs(p.y-662.)<140.){ vec3 e=oeil(p,vec2(772.,668.),vec3(48.,36.,40.),u_yeux.x,u_yeux.zw); p=e.xy; omb=e.z; }
  else if(abs(p.x-1131.)<110.&&abs(p.y-560.)<140.){ vec3 e=oeil(p,vec2(1131.,568.),vec3(42.,37.,39.),u_yeux.y,u_yeux.zw*.9); p=e.xy; omb=e.z; }
  vec4 c=lire(p);
  vec2 g1=(v_p-u_yeux.zw*vec2(1.,1.)-vec2(771.,668.))/vec2(40.,34.), g2=(v_p-u_yeux.zw-vec2(1131.,566.))/vec2(36.,34.);
  float ir=max(1.-smoothstep(.55,1.,length(g1)),1.-smoothstep(.55,1.,length(g2)))*u_eclat; c.rgb*=1.+ir*.42*(1.-.5*c.rgb);
  c.rgb*=1.-omb; c.rgb*=u_clair; o=c;
}`;
const OUTILS_MECHE=`
uniform sampler2D u_g; uniform vec4 u_cam; uniform vec2 u_res;
vec2 noeud(int i,int c){ return texelFetch(u_g,ivec2(clamp(i,0,${NOEUDS-1}),c),0).xy; }
vec2 courbe(float t,int c,out vec2 d){ float f=clamp(t,0.,1.)*${NOEUDS-1}.; int i=int(min(floor(f),${NOEUDS-2}.)); f-=float(i);
  vec2 a=noeud(i-1,c),b=noeud(i,c),e=noeud(i+1,c),g=noeud(i+2,c); if(i==0)a=b*2.-e; if(i==${NOEUDS-2})g=e*2.-b;
  vec2 k0=.5*(e-a),k1=.5*(g-b); float f2=f*f,f3=f2*f;
  d=(6.*f2-6.*f)*(b-e)+(3.*f2-4.*f+1.)*k0+(3.*f2-2.*f)*k1;
  return (2.*f3-3.*f2+1.)*b+(f3-2.*f2+f)*k0+(-2.*f3+3.*f2)*e+(f3-f2)*k1; }
vec4 ecran(vec2 q){ vec2 e=(q-u_cam.xy)*u_cam.z; return vec4(e.x/u_res.x*2.,-e.y/u_res.y*2.,0.,1.); }`;
const NAPPE=`
uniform float u_couche; uniform float u_phase;
vec2 surface(float x,float t,float c,out vec2 d){ // x : de gauche à droite dans la nappe, t : de la racine au bout
  float f=x*${NG-1}.; int i=int(clamp(floor(f),0.,${NG-2}.)); f-=float(i); int b=int(c+.5)*${NG};
  vec2 da,db,dc,dd; int ia=max(i-1,0), id=min(i+2,${NG-1});
  vec2 A=courbe(t,b+ia,da),B=courbe(t,b+i,db),C=courbe(t,b+i+1,dc),D=courbe(t,b+id,dd);
  d=mix(db,dc,clamp(f,0.,1.)); vec2 k0=.5*(C-A),k1=.5*(D-B); if(i==0)k0=C-B; if(i==${NG-2})k1=C-B; float f2=f*f,f3=f2*f;
  if(f<0.) return B+k0*f; if(f>1.) return C+k1*(f-1.);
  return (2.*f3-3.*f2+1.)*B+(f3-2.*f2+f)*k0+(-2.*f3+3.*f2)*C+(f3-f2)*k1; }
// les touffes, larges ou minces : où l'on est dans la touffe (son milieu tombe sur un nombre entier), et le hasard de chacune
float touffe(float x,float c,out float pente){ float f=6.2+c*1.25; pente=f+2.31*cos(x*11.+c*4.1)+1.38*cos(x*23.+c*2.3); return x*f+.21*sin(x*11.+c*4.1)+.06*sin(x*23.+c*2.3)+c*.37+u_phase; }
vec4 tirage(float i,float c){ return fract(sin((i*1.7+c*17.3+3.1)*vec4(12.9898,78.233,37.719,93.989))*43758.5453); }
vec4 sorte(float s,float c){ float i=floor(s); return mix(tirage(i,c),tirage(i+1.,c),smoothstep(.36,.64,s-i)); }
// chaque poil se serre vers le milieu de sa touffe, et la touffe ondule à sa façon
float serrer(float x,float t,float c,float am,out float ph,out vec4 h){ float d; float s=touffe(x,c,d); ph=s*6.2832; h=sorte(s,c); float k=smoothstep(.16,.9,t);
  return x-am*k*sin(ph)/(6.2832*d)+k*(.030*sin(6.2832*(t*(.55+.60*h.x)+h.y))+.050*t*(h.z-.5)); }`;
const COUPE=`
uniform sampler2D u_coupe;
float coupe(float x,float c){ float f=clamp(x,0.,1.)*${CC-1}.; int i=int(f), l=int(c+.5); return mix(texelFetch(u_coupe,ivec2(i,l),0).r,texelFetch(u_coupe,ivec2(min(i+1,${CC-1}),l),0).r,f-float(i)); }`;
const TEINTE=`
vec3 teinte(float x,float t,float c,out float n){ n=.5+.5*sin(x*23.+c*2.6)*cos(x*9.+c*5.); return mix(vec3(.785,.85,.90),mix(vec3(.70,.70,.715),vec3(.665,.63,.61),n),smoothstep(.16,1.,t)); }`;
const VS_NAPPE=`#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 a_c; ${OUTILS_MECHE} ${NAPPE} ${TEINTE}
uniform float u_ombre; uniform sampler2D u_chien; uniform vec4 u_cadre; uniform vec4 u_tex;
out vec2 v_c; out vec2 v_uv; out vec3 v_t; out vec4 v_k; out vec4 v_h;
void main(){
  float x=a_c.x,t=a_c.y,ph; float k=smoothstep(.16,.9,t); vec4 h; float xs=serrer(x,t,u_couche,.80,ph,h); v_h=h; vec2 d; vec2 p=surface(xs,t,u_couche,d);
  float serre=cos(ph); if(u_ombre>.5) p+=vec2(6.,13.)*smoothstep(0.,.35,t);
  v_c=a_c; v_uv=vec2(x*u_tex.x+u_tex.y,mix(.012,.985,t*u_tex.z));
  vec2 dr; vec2 pr=surface(x,.06,u_couche,dr);
  float n; v_t=teinte(x,t,u_couche,n); v_k=vec4(serre,k,ph,n); gl_Position=ecran(p);
}`;
const FS_NAPPE=`#version 300 es
precision highp float;
in vec2 v_c; in vec2 v_uv; in vec3 v_t; in vec4 v_k; in vec4 v_h; out vec4 o;
uniform sampler2D u_poils,u_haut; uniform float u_ombre; uniform float u_a; uniform float u_couche; uniform float u_flou; ${COUPE}
void main(){
  float x=v_c.x,t=v_c.y,k=v_k.y;
  float bout=.70+.24*v_h.w+.09*v_k.x;                             // chaque touffe a sa longueur, son milieu descend plus bas
  float bords=smoothstep(-.005,.085,x)*smoothstep(-.005,.085,1.-x);
  float creux=1.-.98*k*(1.-smoothstep(-.90,.05,v_k.x));                // entre deux touffes le poil est plus rare
  float cp=coupe(x,u_couche);
  if(u_ombre>.5){ float a=(1.-smoothstep(cp-.07,cp+.05,t))*smoothstep(0.,.14,x)*smoothstep(0.,.14,1.-x)*smoothstep(.04,.34,t)*(1.-smoothstep(bout-.30,bout+.02,t))*(u_couche<.5?.40:.22)*u_a; o=vec4(mix(vec3(1.),vec3(.55,.53,.55),a),1.); return; }
  float couv=bords*creux*(1.-smoothstep(bout-.34,bout+.08,t))*smoothstep(-.03,.27,t);
  float loin=1.-smoothstep(.12,.62,t); vec2 gx=dFdx(v_uv)*u_flou, gy=dFdy(v_uv)*u_flou; // pas plus net que la photo : le front y est flou, les yeux non
  float pu=length(vec2(gx.x*2048.,gy.x*2048.)); gx*=max(1.,mix(1.,15.,loin)/max(pu,.01)); gy*=max(1.,mix(1.,15.,loin)/max(pu,.01));
  vec3 det=textureGrad(u_poils,v_uv,gx,gy).rgb/.62; float h=textureGrad(u_haut,vec2(v_uv.x,v_uv.y*.9+.05),gx,gy).r;
  float a=smoothstep(0.,.34,h*.90+.34-(1.-couv)*1.24);
  float net=mix(.25,.92,smoothstep(.02,.42,t));                   // près de la raie, le poil de la photo est flou : la mèche aussi
  vec3 c=v_t*mix(vec3(1.),det,net); c*=1.+k*(.085*v_k.x+.17*(v_h.x-.5))-.030*(3.-u_couche); c*=mix(1.,mix(.965,1.02,h),net);
  vec3 ample=textureLod(u_poils,vec2(v_uv.x*.62+.31,v_uv.y*.45+.2*u_couche),4.6).rgb/.62; c*=mix(vec3(1.),ample,.85);
  c*=mix(vec3(1.),mix(vec3(.985,1.,1.02),vec3(1.05,.985,.93),smoothstep(.45,.95,v_h.y)),k*smoothstep(.1,.9,t));
  a*=1.-smoothstep(cp-.007,cp+.007,t+(h-.5)*.045);                // coupé aux ciseaux : un bord franc, à un poil près
  a*=u_a; o=vec4(clamp(c,0.,1.)*a,a);
}`;
// une mèche coupée qui tombe
const VS_CHUTE=`#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 a_c; layout(location=1) in vec4 i_p; layout(location=2) in vec4 i_d; layout(location=3) in vec4 i_m; layout(location=4) in vec4 i_e; // place et angle ; largeur, longueur, courbure, couverture ; colonnes et hauteurs ; couche, texture
uniform vec4 u_cam; uniform vec2 u_res; ${TEINTE} out vec2 v_c; out vec2 v_uv; out vec3 v_t; out vec4 v_k;
void main(){
  float y=a_c.y-.5, vrille=mix(1.,abs(cos(i_d.w+a_c.y*1.9)),.55);  // la mèche tourne un peu sur elle-même
  vec2 l=vec2(a_c.x*i_d.x*.5*vrille*(1.-.30*a_c.y*a_c.y)+i_d.z*i_d.y*(y*y-.08)+i_d.x*.16*sin(a_c.y*4.+i_d.w),y*i_d.y); vec2 p=i_p.xy+vec2(l.x*i_p.z-l.y*i_p.w,l.x*i_p.w+l.y*i_p.z);
  float x=mix(i_m.x,i_m.y,a_c.x*.5+.5), t=mix(i_m.z,i_m.w,a_c.y); v_c=a_c; v_uv=vec2(x*1.22+i_e.y,mix(.012,.985,t*i_e.z)); float n; v_t=teinte(x,t,i_e.x,n); v_k=vec4(i_d.w,clamp(i_d.x/4.6,7.,30.),i_e.w,i_d.y);
  vec2 e=(p-u_cam.xy)*u_cam.z; gl_Position=vec4(e.x/u_res.x*2.,-e.y/u_res.y*2.,0.,1.);
}`;
const FS_CHUTE=`#version 300 es
precision highp float; in vec2 v_c; in vec2 v_uv; in vec3 v_t; in vec4 v_k; out vec4 o; uniform sampler2D u_poils,u_haut;
// des poils un à un : chacun commence et finit où il veut, ceux du milieu descendent le plus bas
vec2 brins(float n,float g){ float y=v_c.y, s=(v_c.x*.5+.5)*n+.55*sin(y*3.1+g)*(1.-y), i=floor(s), f=abs(fract(s)-.5), m=abs((i+.5)/n*2.-1.); vec3 q=fract(sin((i+g*7.1)*vec3(12.9898,78.233,37.719))*43758.5453);
  float deb=.006+.10*q.x*q.x+.13*m*q.z, fin=1.-.42*q.y*q.y-.34*m*m, l=.5*mix(.98,.26,smoothstep(fin*.35,fin,y))*mix(1.,.72,q.z), px=max(fwidth(s),.02);
  float a=(1.-smoothstep(l-px*.6,l+px*.6,f))*smoothstep(deb-.008,deb+.008,y)*(1.-smoothstep(fin-.05,fin,y))*step(m,1.)*step(.2,fract(q.x*7.31+q.y)); return vec2(a*mix(.6,1.,q.x),q.z); }
void main(){ vec3 det=texture(u_poils,v_uv).rgb/.62; float h=texture(u_haut,vec2(v_uv.x,v_uv.y*.9+.05)).r;
  vec2 a=brins(v_k.y,v_k.x), b=brins(v_k.y*.62,v_k.x+3.7); float al=1.-(1.-a.x)*(1.-b.x*.8); float ton=mix(.95,1.11,a.x>b.x?a.y:b.y);
  vec3 c=v_t*mix(vec3(1.),det,.8)*ton*mix(.95,1.02,h)*v_k.z; o=vec4(clamp(c,0.,1.)*al,al); }`;
const VS_POIL=`#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 a_c; layout(location=1) in vec4 i_a; // place, couche, graine, longueur
layout(location=2) in vec4 i_c;                                 // couleur, épaisseur
uniform float u_px; uniform float u_t; ${OUTILS_MECHE} ${NAPPE} ${COUPE}
out float v_a; out vec3 v_t; out float v_e;
void main(){
  float t=a_c.y*i_a.w,ph; vec4 h; float xs=serrer(i_a.x,t,i_a.y,.55,ph,h); vec2 d; vec2 p=surface(xs,t,i_a.y,d); vec2 n=normalize(vec2(-d.y,d.x)+vec2(1e-5,0.));
  float g=i_a.z*6.283; p+=n*(sin(t*4.+g)*13.*t+sin(t*10.+g*3.)*3.*t+(i_a.z-.5)*46.*t*t+sin(u_t*1.6+g)*3.*t*t);
  float w=max(i_c.w*mix(1.,.35,a_c.y),.5*u_px); v_a=min(1.,i_c.w*mix(1.,.35,a_c.y)/(.5*u_px));
  p+=n*a_c.x*w; v_e=a_c.x; v_t=i_c.rgb*mix(vec3(1.13,1.20,1.26),vec3(1.),smoothstep(.15,.65,t)); v_a*=smoothstep(.05,.45,a_c.y)*(1.-smoothstep(.8,1.,a_c.y))*(1.-smoothstep(-.01,.02,t-coupe(i_a.x,i_a.y)-(i_a.z-.6)*.05)); gl_Position=ecran(p);
}`;
const FS_POIL=`#version 300 es
precision highp float; in float v_a; in vec3 v_t; in float v_e; out vec4 o; uniform float u_a;
void main(){ float a=v_a*(1.-.7*v_e*v_e)*u_a; o=vec4(v_t*a,a); }`;

function Chien(canvas,opts){
  const o=Object.assign({base:'assets/img/',leger:false},opts||{});
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:!!o.garder});
  if(!gl) return null;
  let prog={},tex={},vao={},pret=false,perdu=false; const NB=COUCHES*NG, NP=o.leger?300:700;
  const etat={T:0,ang:DROIT,vang:0,a1:DROIT,v1:0,a2:DROIT,v2:0,vise:DROIT,peek:0,balaye:0,ferme:[1,1],regard:[0,0],look:[0,0],sourcil:0,souffle:0,vent:0,leve:0,meche:1,clair:1,pres:0,
    cam:{x:930,y:650,z:1},ptr:null};
  let W=1,H=1,dpr=1;

  /* ---- la mèche : quatre nappes, neuf guides chacune, partant de la raie ---- */
  const r=hasard(42), cartes=[];
  for(let c=0;c<COUCHES;c++)for(let g=0;g<NG;g++){
    const q=g/(NG-1), j=()=>r()-.5, e=mix(-356,356,q)*(1-.03*c)+j()*30+(c-1.5)*9;
    const e0=e*.36+j()*18-26, h0=366-.00026*e*e+c*13+j()*30;                       // la racine, près de la raie
    const ht=-292-.0008*e*e+c*22+j()*78, L=h0-ht, on=j()*46, on2=j()*64;
    const A=[[e0,h0],[mix(e0,e,.88),h0-L*.10-.00058*e*e],[e*1.12+on,h0-L*.60],[e*1.06+on2,ht]];
    const B=[[e0,h0],[mix(e0,e,.62)-mix(22,84,q),h0-mix(74,4,q)],[mix(-420,60,q)+on*.8+(c-1.5)*13,mix(-96,62,q)+j()*24],[mix(-448,-92,q)+on2*.9+(c-1.5)*15,mix(-392,-226,q)+c*10+j()*78]];
    const C=[[e0,h0],[mix(e0,e,.4)-mix(76,146,q),h0-mix(46,-10,q)],[mix(-490,-206,q)+on*.6,mix(-50,142,q)+j()*20],[mix(-576,-436,q)+on2*.7,mix(-300,-52,q)+j()*56]];
    cartes.push({c,e,h0,q,A,B,C,onde:[mix(3,9,r()),mix(1.1,1.9,r()),r()*6.28],retard:clamp(1-q+j()*.22,0,1),g:r(),x:new Float32Array(NOEUDS*2),v:new Float32Array(NOEUDS*2),but:new Float32Array(NOEUDS*2),seg:0});
  }
  const bez=(P,t)=>{const u=1-t,a=u*u*u,b=3*u*u*t,c=3*u*t*t,d=t*t*t;return[P[0][0]*a+P[1][0]*b+P[2][0]*c+P[3][0]*d,P[0][1]*a+P[1][1]*b+P[2][1]*c+P[3][1]*d];};
  function echant(P){ // points à distances égales
    const n=48,pts=[],cum=[0]; for(let i=0;i<=n;i++){pts.push(bez(P,i/n)); if(i) cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));}
    const out=[],tot=cum[n]; let k=0; for(let j=0;j<NOEUDS;j++){const s=tot*j/(NOEUDS-1); while(k<n-1&&cum[k+1]<s)k++; const f=(s-cum[k])/Math.max(1e-6,cum[k+1]-cum[k]); out.push([mix(pts[k][0],pts[k+1][0],f),mix(pts[k][1],pts[k+1][1],f)]);} out.tot=tot; return out; }
  for(const k of cartes){ k.fA=echant(k.A);k.fB=echant(k.B);k.fC=echant(k.C); k.seg=k.fA.tot/(NOEUDS-1); }

  function tete(e,h){ // repère du crâne -> P, avec la tête telle qu'elle est penchée
    const x=M[0]+e*AX[0]+h*AY[0], y=M[1]+e*AX[1]+h*AY[1], a=etat.ang, s=Math.sin(a), c=Math.cos(a), qx=x-PIVOT[0], qy=y-PIVOT[1], d=prof(x,y);
    return [PIVOT[0]+qx*c-qy*s+etat.look[0]*d, PIVOT[1]+qx*s+qy*c+etat.look[1]*d-etat.souffle*.5]; }
  const guides=new Float32Array(NB*NOEUDS*4);
  function buts(){
    const p=etat.peek,b=etat.balaye,t=etat.T,l=etat.leve;
    for(const k of cartes){
      const [oa,of,op]=k.onde; const f=ss(0,1,clamp(p*1.55-k.retard*.55,0,1)), g=ss(0,1,clamp(b*1.6-(1-k.retard)*.6,0,1));
      for(let i=0;i<NOEUDS;i++){
        let x=mix(k.fA[i][0],k.fB[i][0],f), y=mix(k.fA[i][1],k.fB[i][1],f); x=mix(x,k.fC[i][0],g); y=mix(y,k.fC[i][1],g);
        const u=i/(NOEUDS-1), w=u*u; x+=oa*Math.min(1,u*3)*Math.sin(u*of*6.28+op); x+=w*(Math.sin(t*1.25+k.g*9+u*2)*3.4+Math.sin(t*2.3+k.g*21)*1.6+etat.vent*(18+k.g*16)*Math.sin(t*3.1+k.g*4+u*1.5));
        if(l>0){ const m=l*(.86+.28*k.g); y=k.h0+(y-k.h0)*(1-.56*m*(.72+.28*u)); x+=m*u*((x-k.A[0][0])*.24+8*Math.sin(t*41+k.g*30+u*3)); }   // soulevée par un souffle, vers vous : on la voit plus courte
        const q=tete(x,y); k.but[2*i]=q[0]; k.but[2*i+1]=q[1];
      }
    }
  }
  function pose(){ buts(); for(const k of cartes){k.x.set(k.but);k.v.fill(0);} }
  function pas(dt){ // un pas de calcul (dt court)
    const s=etat, g=(x,v,but,w,z)=>{const a=(but-x)*w*w-2*z*w*v; v+=a*dt; return [x+v*dt,v];};
    [s.ang,s.vang]=g(s.ang,s.vang,s.vise,8.2,.52); [s.a1,s.v1]=g(s.a1,s.v1,s.ang,7.4,.34); [s.a2,s.v2]=g(s.a2,s.v2,s.a1,6.2,.30);
    if(chutes.length) pasChutes(dt); buts(); const P=s.ptr, raide=1+1.5*s.leve, mou=1+1.1*s.leve;
    for(const k of cartes){
      const x=k.x,v=k.v,b=k.but; x[0]=b[0];x[1]=b[1];
      for(let i=1;i<NOEUDS;i++){
        const u=i/(NOEUDS-1), w=mix(21,8.2,Math.sqrt(u))*(1+.16*(k.g-.5))*raide, z=mix(.8,.36,u)*mou; let ax=(b[2*i]-x[2*i])*w*w-2*z*w*v[2*i], ay=(b[2*i+1]-x[2*i+1])*w*w-2*z*w*v[2*i+1];
        if(P){ const dx=x[2*i]-P.x,dy=x[2*i+1]-P.y,d2=dx*dx+dy*dy; if(d2<P.r*P.r){const d=Math.sqrt(d2)+1e-3,f=(1-d/P.r); ax+=dx/d*f*P.f*u+P.vx*f*26*u; ay+=dy/d*f*P.f*.35*u+P.vy*f*13*u;} }
        v[2*i]+=ax*dt; v[2*i+1]+=ay*dt; x[2*i]+=v[2*i]*dt; x[2*i+1]+=v[2*i+1]*dt;
      }
      for(let i=1;i<NOEUDS;i++){ // le poil ne s'étire pas
        const dx=x[2*i]-x[2*i-2],dy=x[2*i+1]-x[2*i-1],d=Math.hypot(dx,dy)+1e-4,m=k.seg*1.02; if(d>m){const f=(m-d)/d*.9; x[2*i]+=dx*f; x[2*i+1]+=dy*f;}
      }
    }
  }

  /* ---- la coupe : pour chaque colonne de poils de chaque nappe, jusqu'où elle descend (0 : la racine, 1 : le bout, 9 : jamais coupée) ---- */
  const coupe=new Float32Array(CC*COUCHES).fill(9), neuf=new Float32Array(CC*COUCHES), TEXU=[.05,.47,.80,.28], TEXV=[.94,1,.9,.97], chutes=[]; let coupeVue=0;
  const colonne=(c,i,j)=>{const f=i/(CC-1)*(NG-1),g=Math.min(NG-2,f|0),k=f-g,A=cartes[c*NG+g].x,B=cartes[c*NG+g+1].x;return[A[2*j]*(1-k)+B[2*j]*k,A[2*j+1]*(1-k)+B[2*j+1]*k];};
  const lieu=(c,i,t)=>{const f=clamp(t,0,1)*(NOEUDS-1),j=Math.min(NOEUDS-2,f|0),k=f-j,a=colonne(c,i,j),b=colonne(c,i,j+1);return[a[0]*(1-k)+b[0]*k,a[1]*(1-k)+b[1]*k];};
  const rc=hasard(77);
  function tombe(c,i0,i1,t0,t1,vx){ // une mèche se détache
    const m=(i0+i1)/2|0, A=lieu(c,m,t0), B=lieu(c,m,t1), L=Math.hypot(B[0]-A[0],B[1]-A[1]); if(L<16) return; const g=lieu(c,i0,t0),d=lieu(c,i1,t0);
    if(chutes.length>=CHUTES) chutes.shift();
    chutes.push({c,x0:i0/(CC-1)-.004,x1:i1/(CC-1)+.004,t0,t1,x:(A[0]+B[0])/2,y:(A[1]+B[1])/2,a:Math.atan2(-(B[0]-A[0]),B[1]-A[1]),vx:(vx||0)*.10+(rc()-.5)*70,vy:30+rc()*60,va:(rc()-.5)*1.5,w:Math.hypot(d[0]-g[0],d[1]-g[1])*1.55+17,l:L*(.9+rc()*.2),cb:(rc()-.5)*1.1,fr:1.7+rc()*1.7,ph:rc()*6.28,f:1.6+rc()*1.6,age:0,ec:1.02-.03*(3-c)});
  }
  // un coup de ciseaux, de (x0,y0) à (x1,y1), en P ; rend le nombre de colonnes coupées
  function couper(x0,y0,x1,y1,vx){
    const dx=x1-x0,dy=y1-y0,L2=dx*dx+dy*dy; if(L2<1) return 0; const e=7/Math.sqrt(L2); let nb=0;
    for(let c=0;c<COUCHES;c++)for(let i=0;i<CC;i++){ const q=c*CC+i, lim=Math.min(1,coupe[q]); let a=colonne(c,i,0), da=dx*(a[1]-y0)-dy*(a[0]-x0);
      for(let j=0;j<NOEUDS-1;j++){ const b=colonne(c,i,j+1), db=dx*(b[1]-y0)-dy*(b[0]-x0); if(da*db<=0&&da!==db){ const k=da/(da-db), X=a[0]+(b[0]-a[0])*k, Y=a[1]+(b[1]-a[1])*k, u=((X-x0)*dx+(Y-y0)*dy)/L2; if(u>=-e&&u<=1+e){ const t=(j+k)/(NOEUDS-1); if(t<lim-.012&&t>.03){ if(!neuf[q]) neuf[q]=coupe[q]>1?1:coupe[q]; coupe[q]=t; nb++; } break; } } a=b; da=db; } }
    if(nb){ coupeVue++; detache(.62,vx); } return nb; }
  const paquets=[]; { const r=hasard(19); for(let c=0;c<COUCHES;c++)for(let g=0;g<CC;){ const n=Math.min(CC-g,3+(r()*r()*10|0)); paquets.push([c,g,n]); g+=n; } }
  function detache(part,vx){ // les colonnes coupées se rassemblent par mèches, puis tombent
    for(const [c,g,n] of paquets){ let k=0,a=0,b=0; for(let i=g;i<g+n;i++){const q=c*CC+i;if(neuf[q]){k++;a+=coupe[q];b+=neuf[q];}} if(k&&k>=n*part){ tombe(c,g,g+n-1,a/k,Math.min(1,b/k),vx); for(let i=g;i<g+n;i++) neuf[c*CC+i]=0; } } }
  function repousse(k){ let reste=false; for(let q=0;q<coupe.length;q++) if(coupe[q]<9){ coupe[q]+=k*(.55+.45*(((q*37)%19)/19)); if(coupe[q]>=1.12) coupe[q]=9; else reste=true; } coupeVue++; return reste; } // la frange redescend
  function couvre(x,y){ let n=0; for(let c=0;c<COUCHES;c++){ let best=1e9,ti=0,ci=0; for(let i=0;i<CC;i+=2)for(let j=0;j<NOEUDS-1;j++){ const a=colonne(c,i,j),b=colonne(c,i,j+1); if((a[1]-y)*(b[1]-y)<=0){ const k=(y-a[1])/((b[1]-a[1])||1e-6), d=Math.abs(a[0]+(b[0]-a[0])*k-x); if(d<best){best=d;ti=(j+k)/(NOEUDS-1);ci=i;} } } if(best<26){ let l=0,m=0; for(let i=Math.max(0,ci-7);i<=Math.min(CC-1,ci+7);i++){l+=Math.min(1.05,coupe[c*CC+i]);m++;} if(l/m>ti+.012) n++; } } return n; } // combien de nappes cachent ce point
  function bilan(){ // la ligne de coupe des nappes de devant : part coupée, hauteur moyenne, pente (radians), irrégularité
    let n=0,sx=0,sy=0,sxx=0,sxy=0,h=0,N=0; const P=[]; for(let c=1;c<COUCHES;c++)for(let i=8;i<CC-8;i+=3){ N++; const t=coupe[c*CC+i]; if(t<1){const p=lieu(c,i,t);P.push(p);n++;h+=t;sx+=p[0];sy+=p[1];sxx+=p[0]*p[0];sxy+=p[0]*p[1];} }
    if(n<6) return {part:n/N,haut:1,pente:0,ecart:0}; const m=(n*sxy-sx*sy)/((n*sxx-sx*sx)||1), b=(sy-m*sx)/n; let e=0; for(const p of P){const d=p[1]-m*p[0]-b;e+=d*d;} return {part:n/N,haut:h/n,pente:Math.atan(m),ecart:Math.sqrt(e/n)}; }
  function pasChutes(dt){ for(let i=chutes.length-1;i>=0;i--){ const p=chutes[i]; p.age+=dt; p.vy+=(1500-p.vy*p.fr)*dt; p.vx+=(Math.sin(p.age*p.f*2.6+p.ph)*260-p.vx*1.6)*dt; p.va+=(Math.sin(p.age*p.f*2.6+p.ph+1)*5-p.va*1.1)*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.a+=p.va*dt; if(p.y>2400||p.age>5) chutes.splice(i,1); } }

  /* ---- WebGL ---- */
  let lances=null; const lancer=()=>window.Scene.programmes(gl,Object.assign({chien:[VS_CHIEN,FS_CHIEN],nappe:[VS_NAPPE,FS_NAPPE],poil:[VS_POIL,FS_POIL]},o.coupe?{chute:[VS_CHUTE,FS_CHUTE]}:{}));
  const image=(nom,pre)=>window.Scene.image((o.images&&o.images[nom])||o.base+nom,pre);
  function texture(img,mip,pre,rep){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!!pre&&!(window.ImageBitmap&&img instanceof ImageBitmap));gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,rep?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);if(mip){gl.generateMipmap(gl.TEXTURE_2D);const x=gl.getExtension('EXT_texture_filter_anisotropic');if(x)gl.texParameterf(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,4);}
    return t;}
  const buf=(d,c)=>{const b=gl.createBuffer();gl.bindBuffer(c||gl.ARRAY_BUFFER,b);gl.bufferData(c||gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b;};
  let nTri=0,nNappe=0,coupeFaite=0; const tomb=new Float32Array(CHUTES*16); const RG=o.leger?18:26;
  let imgs={};
  function montage(){
    prog=window.Scene.relie(gl,lances||lancer()); lances=null;
    tex.chien=texture(imgs.chien,true,true); tex.poils=texture(imgs.poils,true,false,true); tex.haut=texture(imgs.haut,true,false,true);
    if(imgs.oeil) tex.oeil=texture(imgs.oeil,true,false); else {tex.oeil=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex.oeil);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([90,60,40,255]));}
    tex.coupe=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex.coupe);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.R32F,CC,COUCHES,0,gl.RED,gl.FLOAT,coupe);for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);coupeFaite=coupeVue;
    tex.g=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex.g);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,NOEUDS,NB,0,gl.RGBA,gl.FLOAT,guides);
    for(const k of[gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    // filet de la photo
    const nx=o.leger?40:56,ny=o.leger?36:50,v=[],ix=[];
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const x=CADRE[0]+CADRE[2]*i/nx,y=CADRE[1]+CADRE[3]*j/ny, cote=ss(330,640,Math.abs(x-960));
      const tenue=1-ss(880,1452,y), souple=clamp(cote*ss(430,1180,y)+.7*ss(1080,1380,y)*(1-cote),0,1)*(1-ss(1390,1474,y)), sour=Math.exp(-((x-1072)**2/(2*46*46)+(y-486)**2/(2*34*34)))+.6*Math.exp(-((x-822)**2/(2*46*46)+(y-556)**2/(2*34*34)));
      v.push(x,y,tenue,souple,prof(x,y)*(1-ss(1300,1474,y)),sour);}
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;ix.push(a,c,b,b,c,d);} nTri=ix.length;
    vao.chien=gl.createVertexArray();gl.bindVertexArray(vao.chien);buf(new Float32Array(v));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,24,8);buf(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);
    // une grille pour les nappes, un ruban pour les poils seuls
    const cx=o.leger?72:104, cy=o.leger?18:26, gv=[],gi=[];for(let y=0;y<=cy;y++)for(let x=0;x<=cx;x++)gv.push(x/cx,y/cy);
    for(let y=0;y<cy;y++)for(let x=0;x<cx;x++){const a=y*(cx+1)+x,b=a+1,c=a+cx+1,d=c+1;gi.push(a,c,b,b,c,d);} nNappe=gi.length;
    vao.nappe=gl.createVertexArray();gl.bindVertexArray(vao.nappe);buf(new Float32Array(gv));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buf(new Uint16Array(gi),gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);
    const rr=hasard(7),rub=[];for(let i=0;i<=RG;i++)rub.push(-1,i/RG,1,i/RG); const rb=buf(new Float32Array(rub));
    const pd=[];for(let i=0;i<NP;i++){const s=rr(),b=s<.03?[.50,.45,.43]:s<.55?[.70,.70,.715]:[.82,.86,.90];pd.push(mix(-.055,1.055,rr()),Math.floor(rr()*COUCHES),rr(),mix(.66,1,rr()),b[0],b[1],b[2],mix(.32,.72,rr()));}
    const pb=buf(new Float32Array(pd));vao.poil=gl.createVertexArray();gl.bindVertexArray(vao.poil);gl.bindBuffer(gl.ARRAY_BUFFER,rb);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,pb);
    gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,32,0);gl.vertexAttribDivisor(1,1);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,32,16);gl.vertexAttribDivisor(2,1);gl.bindVertexArray(null);
    if(o.coupe){ const cb=[];for(let i=0;i<=8;i++)cb.push(-1,i/8,1,i/8); vao.chute=gl.createVertexArray();gl.bindVertexArray(vao.chute);buf(new Float32Array(cb));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      vao.tomb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vao.tomb);gl.bufferData(gl.ARRAY_BUFFER,tomb.byteLength,gl.DYNAMIC_DRAW);for(let k=0;k<4;k++){gl.enableVertexAttribArray(1+k);gl.vertexAttribPointer(1+k,4,gl.FLOAT,false,64,k*16);gl.vertexAttribDivisor(1+k,1);}gl.bindVertexArray(null); }
    pret=true;
  }
  function taille(w,h,d){W=w;H=h;dpr=d;const a=Math.max(1,Math.round(w*d)),b=Math.max(1,Math.round(h*d));if(canvas.width!==a||canvas.height!==b){canvas.width=a;canvas.height=b;}}
  function dessiner(){
    if(!pret||perdu)return; const s=etat;
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
    const cam=[s.cam.x,s.cam.y,s.cam.z,0]; const U=(p)=>{gl.useProgram(p.p);gl.uniform4fv(p.u.u_cam,cam);gl.uniform2f(p.u.u_res,W,H);return p.u;};
    const at=(n,t,l)=>{gl.activeTexture(gl.TEXTURE0+n);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(l,n);};
    let u=U(prog.chien);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);at(0,tex.chien,u.u_chien);at(1,tex.oeil,u.u_oeil);
    gl.uniform3f(u.u_ang,s.ang,s.a1,s.a2);gl.uniform2fv(u.u_look,s.look);gl.uniform1f(u.u_t,s.T);gl.uniform4fv(u.u_cadre,CADRE);gl.uniform4fv(u.u_oc,o.gros?o.gros.cadre:OEIL);gl.uniform4f(u.u_yeux,s.ferme[0],s.ferme[1],s.regard[0],s.regard[1]);
    gl.uniform1f(u.u_sourcil,s.sourcil);gl.uniform1f(u.u_souffle,s.souffle);gl.uniform1f(u.u_pres,imgs.oeil?s.pres:0);gl.uniform1f(u.u_clair,s.clair);gl.uniform1f(u.u_eclat,1-ss(1.2,3,s.cam.z));
    gl.bindVertexArray(vao.chien);gl.drawElements(gl.TRIANGLES,nTri,gl.UNSIGNED_SHORT,0);
    if(s.meche>0){
      for(let i=0;i<NB;i++){const x=cartes[i].x;for(let j=0;j<NOEUDS;j++){const q=(i*NOEUDS+j)*4;guides[q]=x[2*j];guides[q+1]=x[2*j+1];}}
      gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex.g);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,NOEUDS,NB,gl.RGBA,gl.FLOAT,guides);
      gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,tex.coupe);if(coupeFaite!==coupeVue){coupeFaite=coupeVue;gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,CC,COUCHES,gl.RED,gl.FLOAT,coupe);}
      u=U(prog.nappe);gl.uniform1i(u.u_coupe,4);at(0,tex.poils,u.u_poils);at(1,tex.haut,u.u_haut);gl.uniform1i(u.u_g,3);gl.uniform1f(u.u_a,s.meche);gl.uniform1f(u.u_phase,0);gl.uniform1f(u.u_flou,clamp(1.15*dpr,1,2.6));gl.bindVertexArray(vao.nappe);
      for(let c=0;c<COUCHES;c++){ gl.uniform1f(u.u_couche,c);{const l=mix(1.12,.74,s.peek);gl.uniform4f(u.u_tex,l,TEXU[c]+(1.12-l)*.5,TEXV[c],0);}
        gl.uniform1f(u.u_ombre,1);gl.blendFuncSeparate(gl.ZERO,gl.SRC_COLOR,gl.ZERO,gl.ONE);gl.drawElements(gl.TRIANGLES,nNappe,gl.UNSIGNED_SHORT,0);
        gl.uniform1f(u.u_ombre,0);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawElements(gl.TRIANGLES,nNappe,gl.UNSIGNED_SHORT,0); }
      u=U(prog.poil);gl.uniform1i(u.u_g,3);gl.uniform1i(u.u_coupe,4);gl.uniform1f(u.u_px,1/(s.cam.z*dpr));gl.uniform1f(u.u_phase,0);gl.uniform1f(u.u_t,s.T);gl.uniform1f(u.u_a,s.meche*mix(.24,.66,ss(.6,1.8,s.cam.z)));gl.bindVertexArray(vao.poil);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,(RG+1)*2,NP);
      if(o.coupe&&chutes.length){ let n=0; for(const p of chutes){ tomb.set([p.x,p.y,Math.cos(p.a),Math.sin(p.a),p.w,p.l,p.cb*(1+.35*Math.sin(p.age*5+p.ph)),p.ph+p.age*1.4,p.x0,p.x1,p.t0,p.t1,p.c,TEXU[p.c],TEXV[p.c],p.ec],n*16); n++; }
        gl.bindBuffer(gl.ARRAY_BUFFER,vao.tomb);gl.bufferSubData(gl.ARRAY_BUFFER,0,tomb,0,n*16);u=U(prog.chute);at(0,tex.poils,u.u_poils);at(1,tex.haut,u.u_haut);gl.bindVertexArray(vao.chute);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,18,n); }
    }
    gl.bindVertexArray(null);
  }
  async function charger(){
    const L=o.leger; lances=lancer(); const [c,p,h]=await Promise.all([image(L?'chien-1280.webp':'chien-2048.webp',true),image(L?'poils-1280.webp':'poils-2048.webp'),image('poils-haut.webp'),window.Scene.prets(gl,lances)]);
    imgs={chien:c,poils:p,haut:h}; montage(); pose();
  }
  async function chargerOeil(){ const i=await image(o.gros?o.gros.nom[o.leger?1:0]:o.leger?'oeil-960.webp':'oeil-1664.webp',true); if(i.decode)await i.decode().catch(()=>{}); imgs.oeil=i; if(pret&&!perdu) tex.oeil=texture(i,true,false); }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();perdu=true;pret=false;});
  canvas.addEventListener('webglcontextrestored',()=>{perdu=false;prog={};tex={};vao={};montage();if(api.surRetour)api.surRetour();});
  const api={gl,etat,charger,chargerOeil,taille,pas,pose,dessiner,tete,couper,detache,repousse,couvre,bilan,coupe,chutes,DROIT,PIVOT,M,get pret(){return pret&&!perdu;},get cartes(){return cartes;}};
  return api;
}
window.Chien=Chien;
})();
