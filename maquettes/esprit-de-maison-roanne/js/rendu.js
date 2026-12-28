/* Le dessin du drap (WebGL 2, sans bibliothèque), sur une toile transparente posée au-dessus de la page.
   Les positions viennent du moteur (drap.c). Tout le reste, plis, fils, œillets, lumière, ombres, se calcule ici.
   Unités : mètres. x à droite, y en haut, z vers le visiteur. Le mur est en z = 0. */
(function () {
  'use strict';
  const NU = 96, NV = 92, PAS = .0275, LU = (NU - 1) * PAS, LV = (NV - 1) * PAS;
  const ND = 13, TUILE = 256, COLS = 4;
  const nor = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sca = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
  /* un point de la toile, lissé (surface cubique), et sa normale */
  const POINT = `uniform sampler2D uP; const ivec2 DIM=ivec2(${NU},${NV});
vec3 lit(ivec2 c){ return texelFetch(uP,clamp(c,ivec2(0),DIM-1),0).xyz; }
void surface(vec2 g,out vec3 p,out vec3 n){
  ivec2 c=ivec2(floor(g)); vec2 f=g-vec2(c),f2=f*f,f3=f2*f,i=1.-f;
  vec2 w0=i*i*i/6.,w1=(3.*f3-6.*f2+4.)/6.,w2=(-3.*f3+3.*f2+3.*f+1.)/6.,w3=f3/6.;
  vec2 d0=-i*i*.5,d1=(9.*f2-12.*f)/6.,d2=(-9.*f2+6.*f+3.)/6.,d3=f2*.5;
  p=vec3(0.); vec3 a=vec3(0.),b=vec3(0.);
  for(int j=0;j<4;j++){ float wy=j==0?w0.y:j==1?w1.y:j==2?w2.y:w3.y,dy=j==0?d0.y:j==1?d1.y:j==2?d2.y:d3.y;
    vec3 q0=lit(c+ivec2(-1,j-1)),q1=lit(c+ivec2(0,j-1)),q2=lit(c+ivec2(1,j-1)),q3=lit(c+ivec2(2,j-1));
    vec3 s=q0*w0.x+q1*w1.x+q2*w2.x+q3*w3.x; p+=s*wy; b+=s*dy; a+=(q0*d0.x+q1*d1.x+q2*d2.x+q3*d3.x)*wy; }
  n=normalize(cross(a,b)+1e-12); }
`;
  const VS_OMBRE = TETE + `uniform sampler2D uP; uniform mat4 uM; layout(location=0) in vec2 aG; void main(){ gl_Position=uM*vec4(texelFetch(uP,ivec2(aG),0).xyz,1.); }`;
  const FS_RIEN = `#version 300 es
precision mediump float; void main(){}`;
  const FS_COUCHE = `#version 300 es
precision mediump float; out vec4 o; void main(){ o=vec4(${(1 / 24).toFixed(6)}); }`;
  const VS_PLEIN = `#version 300 es
out vec2 uv; void main(){ uv=vec2(gl_VertexID==1?2.:0.,gl_VertexID==2?2.:0.); gl_Position=vec4(uv*2.-1.,0.,1.); }`;
  /* les treize petites ombres : 0 à 7 la pièce, 8 à 12 la grande fenêtre */
  const OMBRES = `uniform sampler2DShadow uO; uniform sampler2D uOz; uniform float uRay; uniform mat4 uD[${ND}]; uniform vec4 uDir[${ND}]; uniform vec3 uRad[${ND}];
const vec2 PAV=vec2(${(1 / COLS).toFixed(6)}); const float LAISSE=.16; /* ce qu'une épaisseur laisse passer */
float vu(int d,vec3 p){ vec3 c=(uD[d]*vec4(p,1.)).xyz*.5+.5; vec2 b=clamp(c.xy,.006,.994); float v=textureLod(uO,vec3((b+vec2(d%${COLS},d/${COLS}))*PAV,min(c.z,1.)),0.); return b!=c.xy||c.z<0.?1.:v; }
/* la même, qui s'adoucit et s'efface à mesure que l'obstacle s'éloigne (p : point du mur ou du sol) */
float vuloin(int d,vec3 p){ vec3 c=(uD[d]*vec4(p,1.)).xyz*.5+.5; vec2 b=clamp(c.xy,.006,.994); if(b!=c.xy||c.z<0.) return 1.; vec2 o=vec2(d%${COLS},d/${COLS}); float z=min(c.z,1.),v=textureLod(uO,vec3((b+o)*PAV,z),0.); if(v>.999) return 1.; float e=max(c.z-textureLod(uOz,(b+o)*PAV,0.).r,0.)*2.*uRay; return mix(v,1.,e*e/(e*e+.16)); }
/* direction et force d'une source vue d'un point (w > 0 : la source est un morceau de fenêtre, à une vraie place) */
vec4 source(int d,vec3 p){ vec4 q=uDir[d]; if(q.w<=0.) return vec4(q.xyz,1.); vec3 v=q.xyz-p; float r2=dot(v,v); return vec4(v/sqrt(r2),q.w/(r2+.25)); }
`;
  const FS_LUM = TETE + `uniform sampler2D uP; const ivec2 DIM=ivec2(${NU},${NV}); vec3 lit(ivec2 c){ return texelFetch(uP,clamp(c,ivec2(0),DIM-1),0).xyz; }
` + OMBRES + `uniform vec4 uLampe; uniform vec3 uLampeC; /* une ampoule dans le drap */
layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
void main(){ ivec2 c=ivec2(gl_FragCoord.xy); vec3 p=lit(c),a=lit(c+ivec2(1,0))-lit(c-ivec2(1,0)),b=lit(c+ivec2(0,1))-lit(c-ivec2(0,1)),n=normalize(cross(a,b)+1e-12);
  vec3 t1=normalize(cross(n,abs(n.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)))*.012,t2=cross(n,t1),f=vec3(0.),d=vec3(0.); float ao=0.,aot=0.;
  for(int k=0;k<${ND};k++){ vec4 s=source(k,p); float co=dot(n,s.xyz); vec3 q=p+n*(co>0.?.017:-.017)+s.xyz*.008; float v=(vu(k,q+t1)+vu(k,q-t1)+vu(k,q+t2)+vu(k,q-t2))*.25;
    if(k<8){ ao+=v*abs(co); aot+=abs(co); } vec3 e=uRad[k]*(abs(co)*s.w*mix(LAISSE,1.,v)); if(co>0.) f+=e; else d+=e; }
  if(uLampe.w>0.){ vec3 v=uLampe.xyz-p; float r2=dot(v,v),co=dot(n,v)/sqrt(r2); vec3 e=uLampeC*(uLampe.w*(abs(co)*.8+.2)/(r2+.012)); if(co>0.) f+=e; else d+=e; }
  oA=vec4(f*.25,ao/max(aot,1e-4)); oB=vec4(d*.25,1.); }`;
  /* la lumière de chaque point, un rien lissée avec ses voisines : sans cela le bord d'une ombre fait des dents le long d'un pli en biais */
  const FS_LISSE = TETE + `uniform sampler2D uLa,uLb; layout(location=0) out vec4 oA; layout(location=1) out vec4 oB;
vec4 l(sampler2D s,int x,int y){ return texelFetch(s,clamp(ivec2(gl_FragCoord.xy)+ivec2(x,y),ivec2(0),ivec2(${NU - 1},${NV - 1})),0); }
vec4 m(sampler2D s){ return l(s,0,0)*.34+(l(s,1,0)+l(s,-1,0)+l(s,0,1)+l(s,0,-1))*.12+(l(s,1,1)+l(s,-1,1)+l(s,1,-1)+l(s,-1,-1))*.045; }
void main(){ oA=m(uLa); oB=m(uLb); }`;
  const VS_DRAP = TETE + POINT + `layout(location=0) in vec2 aG; uniform mat4 uVP; uniform sampler2D uLa,uLb; out vec3 vP,vN; out vec2 vU; out vec4 vLa,vLb;
vec4 mi(sampler2D s,vec2 g){ vec2 q=clamp(g,vec2(0.),vec2(DIM)-1.); ivec2 c=ivec2(q); vec2 f=q-vec2(c); ivec2 e=min(c+1,DIM-1); return mix(mix(texelFetch(s,c,0),texelFetch(s,ivec2(e.x,c.y),0),f.x),mix(texelFetch(s,ivec2(c.x,e.y),0),texelFetch(s,e,0),f.x),f.y); }
void main(){ vec3 p,n; surface(aG,p,n); vP=p; vN=n; vU=aG*${PAS}; vLa=mi(uLa,aG); vLb=mi(uLb,aG); gl_Position=uVP*vec4(p,1.); }`;
  const BRUIT = `float h1(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); }
float br(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
vec2 pente(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.); float a=h1(i),b=h1(i+vec2(1,0)),c=h1(i+vec2(0,1)),d=h1(i+vec2(1,1)); return du*(vec2(b-a,c-a)+(a-b-c+d)*u.yx); }
`;
  /* le soleil par la fenêtre : plan de la fenêtre (origine, deux bords), carreaux, douceur */
  const SOLEIL = `uniform vec3 uSol3; uniform vec3 uSolC; uniform vec3 uFO,uFU,uFV; uniform vec4 uFT; /* demi-largeur, demi-hauteur, carreaux en x, en y */
float carreaux(vec3 p){ vec3 n=cross(uFU,uFV); float k=dot(uSol3,n); if(abs(k)<1e-4) return 0.; float t=dot(uFO-p,n)/k; if(t<0.) return 0.; vec3 q=p+uSol3*t-uFO; vec2 c=vec2(dot(q,uFU),dot(q,uFV)); float d=.006+t*.0075;
  vec2 b=smoothstep(vec2(-d),vec2(d),uFT.xy-abs(c)); vec2 g=(c/uFT.xy*.5+.5)*uFT.zw,l=abs(fract(g)-.5),lb=(.5-l)*2.*uFT.xy/uFT.zw; vec2 m=smoothstep(vec2(.020-d),vec2(.020+d),lb); if(uFT.z>1.5) m.x=min(m.x,smoothstep(.045-d,.045+d,abs(c.x))); return b.x*b.y*m.x*m.y; }
uniform sampler2DShadow uOS; uniform sampler2D uCS; uniform mat4 uMS;
/* part de soleil qui arrive : franche si rien n'est devant, tamisée sinon */
float passe(vec3 p,float r){ vec3 c=(uMS*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(c.xy,vec2(.002)))||any(greaterThan(c.xy,vec2(.998)))||c.z<0.) return 1.; c.z=min(c.z,1.);
  float v=0.,g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832; for(int i=0;i<8;i++){ float a=float(i)*2.39996+g,q=sqrt((float(i)+.5)/8.)*r; v+=textureLod(uOS,vec3(c.xy+vec2(cos(a),sin(a))*q,c.z),0.); } v*=.125;
  float n=textureLod(uCS,c.xy,0.).r*24.; return mix(pow(.24,max(n,1.)),1.,v); }
`;
  const SORTIE = `vec3 ecran(vec3 c){ c=c*(1.+c*.02)/(1.+c*.17); return mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c)); }
`;
  const FS_DRAP = TETE + BRUIT + SOLEIL + SORTIE + `in vec3 vP,vN; in vec2 vU; in vec4 vLa,vLb; out vec4 o;
uniform vec3 uOeil; uniform vec3 uLin,uLaisse; uniform vec4 uYeux[4]; /* place sur la toile (u, v), taille, ouverture */ uniform float uAlpha; uniform float uPxM; /* pixels par mètre, à peu près */
uniform sampler2D uMotif; uniform vec4 uMotifP; /* part du motif, répétition en mètres, front de passage, - */
uniform float uTete; /* œillets de la tête du rideau */
const vec2 T=vec2(${LU.toFixed(4)},${LV.toFixed(4)});
/* un fil trop fin pour l'écran s'efface au lieu de scintiller */
float fils(vec2 q,float l,float e){ float v=smoothstep(.9,2.4,l/e); if(v<=0.) return 0.; return ((br(vec2(q.x/l,q.y/(l*34.)))-.5)+(br(vec2(q.x/(l*34.)+17.,q.y/l+5.))-.5))*v; }
/* un œillet : anneau de laiton (relief en y), trou */
vec3 anneau(float r,float r1,float r2,float w){ float m=(r1+r2)*.5,l=(r2-r1)*.5,x=clamp((r-m)/l,-1.,1.); float d=smoothstep(r1-w,r1+w,r); return vec3((1.-smoothstep(r2-w,r2+w,r))*d,x,1.-d); }
void main(){ vec3 v=normalize(uOeil-vP),n=normalize(vN),dpx=dFdx(vP),dpy=dFdy(vP),ng=cross(dpx,dpy); ng/=max(length(ng),1e-12); if(dot(ng,v)<0.) ng=-ng; bool face=dot(n,ng)>=0.; if(!face) n=-n; float bord=dot(n,v); if(bord<.05) n=normalize(n+v*(.05-bord));
  vec3 Ef=(face?vLa.rgb:vLb.rgb)*4.,Eb=(face?vLb.rgb:vLa.rgb)*4.;
  vec2 tx=dFdx(vU),ty=dFdy(vU); float px=max(length(tx),length(ty));
  /* petits plis de la matière */
  float cr=1.-smoothstep(.0015,.006,px); vec3 q1=cross(dpy,n),q2=cross(n,dpx); float dt=dot(dpx,q1); vec2 h=(pente(vU*31.)*.0045+pente(vU*83.+7.)*.0016)*cr;
  vec3 g=n; if(cr>0.&&abs(dt)>1e-12){ g=normalize(abs(dt)*n-sign(dt)*(dot(h,tx)*q1+dot(h,ty)*q2)); if(dot(g,v)<.03) g=n; }
  float nv=clamp(dot(g,v),0.,1.); float grain=fils(vU,.0011,px)*.55+fils(vU,.0024,px)*.75+fils(vU,.0052,px)*.40;
  /* ourlets : la toile y est double */
  vec2 bo=min(vU,T-vU); float w=fwidth(vU.x)+fwidth(vU.y)+1e-5,dbl=max(1.-smoothstep(.014-w,.014+w,bo.x),max(1.-smoothstep(.10-w,.10+w,vU.y),1.-smoothstep(.07-w,.07+w,T.y-vU.y))); float piq=max(1.-smoothstep(0.,w+.0008,abs(bo.x-.0135)),max(1.-smoothstep(0.,w+.0008,abs(vU.y-.098)),1.-smoothstep(0.,w+.0008,abs(T.y-vU.y-.068))));
  float ombre=vLa.a; vec3 lin=uLin; float mo=0.;
  if(uMotifP.x>0.){ float fr=smoothstep(uMotifP.z-.05,uMotifP.z+.05,vU.y+.10*sin(vU.x*5.)); mo=uMotifP.x*fr; vec3 m=textureGrad(uMotif,vU/uMotifP.y,tx/uMotifP.y,ty/uMotifP.y).rgb; m*=m; lin=mix(lin,m,mo); }
  vec3 tr=uLaisse*mix(vec3(1.),sqrt(max(lin/uLin,0.)),mo)*exp(-.42*(1./max(nv,.16)-1.))*mix(1.,.42,dbl);
  /* le soleil, avec l'ombre des carreaux */
  float cs=dot(g,uSol3),so=0.; if(uSolC.r>0.){ so=carreaux(vP); if(so>0.) so*=passe(vP+uSol3*.03+n*(cs>0.?.012:-.012),.0035); }
  vec3 s=uSolC*so; vec3 c=lin*(1.+grain*.22)*(Ef+s*max(cs,0.))+tr*(1.+grain*.62)*(Eb+s*max(-cs,0.)*1.0);
  /* duvet : le lin accroche la lumière rasante */
  c+=lin*(Ef*.35+Eb*.15)*pow(1.-nv,3.)*.22; c*=1.-.16*piq;
  float a=mix(uAlpha,1.,max(dbl,pow(1.-nv,2.)));
  /* œillets : ceux de la tête, et les deux yeux */
  vec3 an=vec3(0.),dd=vec3(0.); float eo=1.;
  if(uTete>0.){ float pas=(T.x-.16)/13.,k=clamp(floor((vU.x-.08)/pas+.5),0.,13.); vec2 d=vU-vec2(.08+k*pas,.052); float r=length(d); an=anneau(r,.0165,.0262,px*.7); dd=vec3(d/max(r,1e-4),1.); an*=uTete; }
  for(int i=0;i<4;i++){ vec4 y=uYeux[i]; if(y.z<=0.) continue; vec2 d=uTour*(vU-y.xy); float ou=max(y.w,.07); vec2 e=vec2(d.x,d.y/ou); float r=length(e)/y.z; if(r>1.6) continue; float ww=px*.7/y.z/mix(ou,1.,.35); vec3 q=anneau(r,.62,1.,ww); if(q.x+q.z>an.x+an.z){ an=q; dd=vec3(normalize(vec2(e.x,e.y/ou)+1e-6),1.); eo=ou; } }
  if(an.x+an.z>0.){ vec2 rel=dd.xy*an.y*1.15; vec3 nb=normalize(abs(dt)*n+sign(dt)*(dot(rel,tx)*q1+dot(rel,ty)*q2)/max(px,1e-6)*px); vec3 rf=reflect(-v,nb); vec3 L=normalize(uDirCle);
    float ciel=smoothstep(-.25,.95,rf.y),fen=smoothstep(.80,.96,dot(rf,L)); vec3 lait=vec3(.93,.66,.30); float lum=dot(Ef,vec3(.33))*.9+.12; vec3 cb=lait*(mix(vec3(.10,.07,.05),vec3(.75,.70,.62),ciel)*lum+fen*uCleC*1.5)*(1.-.35*an.y*an.y);
    vec3 noir=vec3(.020,.013,.010)*(1.+2.*lum)+uTrou; c=mix(c,noir,an.z); c=mix(c,cb,an.x); a=max(a,max(an.x,an.z)); }
  float hl=max(c.r,max(c.g,c.b)); if(hl>.80) c*=(.80+.75*(1.-exp(-(hl-.80)/.75)))/hl; c=ecran(c); o=vec4(c*a,a); }`.replace('uniform float uTete;', 'uniform float uTete; uniform vec3 uDirCle,uCleC,uTrou; uniform mat2 uTour;');
  /* le mur et le sol : ce que le drap leur enlève de lumière, et le soleil qui y tombe */
  const VS_SOL = TETE + `layout(location=0) in vec2 aC; uniform mat4 uVP; uniform vec3 uAO,uAU,uAV; out vec3 vP; out vec2 vC; void main(){ vC=aC; vP=uAO+uAU*aC.x+uAV*aC.y; gl_Position=uVP*vec4(vP,1.); }`;
  const FS_SOL = TETE + OMBRES + `in vec3 vP; in vec2 vC; out vec4 o; uniform vec3 uAN;
void main(){ float s=0.,t=1e-4; vec3 q=vP+uAN*.012; for(int k=0;k<${ND};k++){ vec4 e=source(k,q); float co=max(dot(uAN,e.xyz),0.)*e.w*(k<8?1.:.8)*dot(uRad[k],vec3(.33)); if(co<=0.) continue; t+=co; s+=co*vuloin(k,q); }
  o=vec4(1.-s/t,0.,0.,1.); }`;
  const FS_FLOU = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D uS; uniform vec2 uPas; void main(){ vec4 a=vec4(0.); float t=0.; for(int i=-6;i<=6;i++){ float w=exp(-float(i*i)*.075); a+=textureLod(uS,uv+uPas*float(i),0.)*w; t+=w; } o=a/t; }`;
  /* pose sur la page : l'ombre assombrit ; le soleil éclaircit, ou bien il est déjà dans l'image du décor et l'ombre du drap l'éteint */
  const FS_POSE = TETE + SOLEIL + SORTIE + `in vec3 vP; in vec2 vC; out vec4 o; uniform sampler2D uSf; uniform vec2 uTaille; uniform vec3 uAN,uTeinte,uMurC; uniform float uForce,uAmb,uDeja,uDoux,uPart; uniform vec4 uFondu;
void main(){ float a=clamp(textureLod(uSf,gl_FragCoord.xy/uTaille,0.).r*uForce,0.,.92); vec2 b=smoothstep(vec2(0.),uFondu.xy+1e-4,min(vC,1.-vC)); a*=b.x*b.y; float so=0.,ps=1.; if(uSolC.r>0.){ so=carreaux(vP)*max(dot(uAN,uSol3),0.); if(so>.0005) ps=passe(vP+uAN*.012,uDoux); }
  if(uDeja>.5){ vec3 k=vec3(uAmb)/(uAmb+uSolC*so*uPart); a=1.-(1.-a)*mix(dot(k,vec3(.3333)),1.,ps); o=vec4(uTeinte*a,a); return; }
  vec3 c0=uMurC*uAmb,c1=uMurC*(uAmb+uSolC*so*ps*uPart); vec3 ad=(ecran(c1)-ecran(c0))*step(.0005,so); o=vec4(uTeinte*a+ad*(1.-a*.6),a); }`;

  /* petits objets pleins : tringle, corde, pinces, ampoule. Chaque point : place, normale, couleur, matière (0 mat, 1 laiton, 2 lumineux) */
  const VS_OBJET = TETE + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; uniform mat4 uVP; out vec3 vP,vN; out vec4 vC; void main(){ vP=aP; vN=aN; vC=aC; gl_Position=uVP*vec4(aP,1.); }`;
  const FS_OBJET = TETE + SOLEIL + SORTIE + `in vec3 vP,vN; in vec4 vC; out vec4 o; uniform vec3 uOeil,uDirCle,uCleC; uniform vec4 uDir[${ND}]; uniform vec3 uRad[${ND}];
void main(){ vec3 n=normalize(vN),v=normalize(uOeil-vP),e=vec3(0.); for(int k=0;k<${ND};k++){ vec4 q=uDir[k]; vec3 l=q.xyz; float w=1.; if(q.w>0.){ l=q.xyz-vP; float r2=dot(l,l); l/=sqrt(r2); w=q.w/(r2+.25); } e+=uRad[k]*w*max(dot(n,l),0.); }
  float so=0.; if(uSolC.r>0.){ so=carreaux(vP); if(so>0.) so*=passe(vP+uSol3*.03,.003); } vec3 s=uSolC*so; vec3 c=vC.rgb*(e+s*max(dot(n,uSol3),0.));
  if(vC.a>1.5) c=vC.rgb; else if(vC.a>.5){ vec3 r=reflect(-v,n); float ciel=smoothstep(-.25,.95,r.y),fen=smoothstep(.78,.97,dot(r,normalize(uDirCle))),lum=dot(e,vec3(.33))*.8+.05; c=vC.rgb*(mix(vec3(.10,.07,.05),vec3(.80,.74,.66),ciel)*lum+fen*uCleC*1.6+s*(.25+3.*pow(max(dot(r,uSol3),0.),18.)))+vec3(.03)*lum*pow(1.-clamp(dot(n,v),0.,1.),3.); }
  o=vec4(ecran(c),1.); }`;

  /* un tube le long de points [x, y, z, rayon] ; rend 10 nombres par sommet. tors : brins d'une cordelière (pas en mètres), franges : fils d'un gland */
  const tube = (sortie, pts, coul, mat, cotes = 14, tors, franges) => { const n = pts.length, an = []; let u = null, lg = 0;
    for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], t = nor([b[0] - a[0], b[1] - a[1], b[2] - a[2]]); if (!u) u = nor(croix(Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0], t)); const k = sca(u, t); u = nor([u[0] - t[0] * k, u[1] - t[1] * k, u[2] - t[2] * k]); const w = croix(t, u), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; if (i) lg += Math.hypot(pts[i][0] - a[0], pts[i][1] - a[1], pts[i][2] - a[2]); an.push([t, u, w, (b[3] - a[3]) / l, lg]); }
    const som = (i, k) => { const p = pts[i], [t, u, w, pe, s] = an[i], a = k / cotes * 6.283185, c = Math.cos(a), q = Math.sin(a), d = [u[0] * c + w[0] * q, u[1] * c + w[1] * q, u[2] * c + w[2] * q], m = nor([d[0] - t[0] * pe, d[1] - t[1] * pe, d[2] - t[2] * pe]); let r = p[3], f = 1; if (tors) { const v = Math.cos(a * 2 + s / tors * 6.283185); r *= 1 + .13 * v; f = .74 + .30 * v; } else if (franges && i > 1) { f = .80 + .24 * Math.cos(a * franges); } sortie.push(p[0] + d[0] * r, p[1] + d[1] * r, p[2] + d[2] * r, m[0], m[1], m[2], coul[0] * f, coul[1] * f, coul[2] * f, mat); };
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < cotes; k++) { som(i, k); som(i + 1, k); som(i, k + 1); som(i, k + 1); som(i + 1, k); som(i + 1, k + 1); } };

  window.Rendu = function (toile, opt) {
    opt = opt || {};
    const gl = toile.getContext('webgl2', { alpha: true, antialias: opt.lisse !== false, premultipliedAlpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opt.garde });
    if (!gl) return null;
    const flottant = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float');
    const par = gl.getExtension('KHR_parallel_shader_compile'), prog = {}, R = { NU, NV, LU, LV, PAS };
    const ouvre = (nom, vs, fs) => { const p = gl.createProgram(), so = [vs, fs].map((t, i) => { const q = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(q, t); gl.compileShader(q); gl.attachShader(p, q); return q; }); gl.linkProgram(p); prog[nom] = { p, so, u: {} }; };
    ouvre('ombre', VS_OMBRE, FS_RIEN); ouvre('couche', VS_OMBRE, FS_COUCHE); ouvre('lum', VS_PLEIN, FS_LUM); ouvre('lisse', VS_PLEIN, FS_LISSE); ouvre('drap', VS_DRAP, FS_DRAP); ouvre('sol', VS_SOL, FS_SOL); ouvre('flou', VS_PLEIN, FS_FLOU); ouvre('pose', VS_SOL, FS_POSE); ouvre('objet', VS_OBJET, FS_OBJET);
    const U = (nom, u) => { const g = prog[nom]; if (!(u in g.u)) g.u[u] = gl.getUniformLocation(g.p, u); return g.u[u]; };
    let ok = false;
    R.pret = () => { if (ok) return true; if (par) for (const k in prog) if (!gl.getProgramParameter(prog[k].p, par.COMPLETION_STATUS_KHR)) return false;
      for (const k in prog) if (!gl.getProgramParameter(prog[k].p, gl.LINK_STATUS)) { const g = prog[k]; throw new Error(k + ' : ' + (gl.getProgramInfoLog(g.p) || '') + g.so.map(q => gl.getShaderInfoLog(q) || '').join('\n')); } return ok = true; };
    /* textures et tampons */
    const tex = (w, h, i, f, t, fi) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fi); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fi); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return x; };
    const cadre = (cs, d) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cs.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, c, 0)); if (d) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers(cs.length ? cs.map((c, i) => gl.COLOR_ATTACHMENT0 + i) : [gl.NONE]); return f; };
    const tP = tex(NU, NV, gl.RGBA32F, gl.RGBA, gl.FLOAT, gl.NEAREST);
    const [fi, ft] = flottant ? [gl.RGBA16F, gl.HALF_FLOAT] : [gl.RGBA8, gl.UNSIGNED_BYTE], tLa = tex(NU, NV, fi, gl.RGBA, ft, gl.NEAREST), tLb = tex(NU, NV, fi, gl.RGBA, ft, gl.NEAREST), fL = cadre([tLa, tLb]), tLc = tex(NU, NV, fi, gl.RGBA, ft, gl.NEAREST), tLd = tex(NU, NV, fi, gl.RGBA, ft, gl.NEAREST), fL2 = cadre([tLc, tLd]);
    const compare = x => { gl.bindTexture(gl.TEXTURE_2D, x); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); return x; };
    const tO = compare(tex(TUILE * COLS, TUILE * COLS, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR)), fO = cadre([], tO);
    const brut = gl.createSampler(); gl.samplerParameteri(brut, gl.TEXTURE_COMPARE_MODE, gl.NONE); [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(k => gl.samplerParameteri(brut, k, gl.NEAREST)); [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(k => gl.samplerParameteri(brut, k, gl.CLAMP_TO_EDGE));
    const TS = 1024, tOS = compare(tex(TS, TS, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, gl.LINEAR)), fOS = cadre([], tOS), tCS = tex(512, 512, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR), fCS = cadre([tCS]);
    let tM = tex(1, 1, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR);
    const tampon = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
    const grille = (k, coupe) => { const nu = (NU - 1) * k + 1, nv = (NV - 1) * k + 1, g = new Float32Array(nu * nv * 2), t = new Uint32Array((nu - 1) * (nv - 1) * 6); let q = 0; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { g[q++] = i / k; g[q++] = j / k; } q = 0;
      for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; if ((i + j) & 1) { t[q++] = a; t[q++] = a + nu; t[q++] = a + 1; t[q++] = a + 1; t[q++] = a + nu; t[q++] = a + nu + 1; } else { t[q++] = a; t[q++] = a + nu; t[q++] = a + nu + 1; t[q++] = a; t[q++] = a + nu + 1; t[q++] = a + 1; } }
      const v = gl.createVertexArray(); gl.bindVertexArray(v); tampon(g); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); tampon(t, gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null); return { v, n: t.length }; };
    const gros = grille(1), fin = grille(opt.finesse || 2);
    const vVide = gl.createVertexArray(), vCarre = gl.createVertexArray(); gl.bindVertexArray(vCarre); tampon(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    const bObj = gl.createBuffer(), vObj = gl.createVertexArray(); let nObj = 0; gl.bindVertexArray(vObj); gl.bindBuffer(gl.ARRAY_BUFFER, bObj); [[3, 0], [3, 12], [4, 24]].forEach(([n, d], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, d); }); gl.bindVertexArray(null);
    /* objets : liste de { pts, couleur, mat, cotes } */
    R.objets = l => { const s = []; for (const o of l || []) tube(s, o.pts, o.couleur, o.mat || 0, o.cotes, o.tors, o.franges); nObj = s.length / 10; if (nObj) { gl.bindBuffer(gl.ARRAY_BUFFER, bObj); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s), gl.DYNAMIC_DRAW); } };
    /* toile */
    let Wc = 0, Hc = 0, dpr = 1, sW = 0, sH = 0, tS = null, tS2 = null, fS, fS2, tS3, fS3;
    R.taille = (w, h, d) => { dpr = d; Wc = w; Hc = h; toile.width = Math.round(w * d); toile.height = Math.round(h * d); sW = Math.max(64, Math.round(w / 3)); sH = Math.max(64, Math.round(h / 3)); [tS, tS2, tS3].forEach(t => t && gl.deleteTexture(t)); [fS, fS2, fS3].forEach(f => f && gl.deleteFramebuffer(f)); tS = tex(sW, sH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); tS2 = tex(sW, sH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); tS3 = tex(sW, sH, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, gl.LINEAR); fS = cadre([tS]); fS2 = cadre([tS2]); fS3 = cadre([tS3]); };
    let boite = null;
    R.positions = p => { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tP); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NU, NV, gl.RGBA, gl.FLOAT, p);
      let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < p.length; i += 4) for (let k = 0; k < 3; k++) { const v = p[i + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } boite = { a, b, c: [0, 1, 2].map(k => (a[k] + b[k]) / 2), r: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2 + .03 }; R.boite = boite; };
    R.motif = (img, k) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); tM = t; };
    /* une vue droite qui embrasse le drap, regardé depuis une direction */
    const vue = (d) => { const { c, r } = boite, z = nor(d), x = nor(croix(Math.abs(z[1]) < .95 ? [0, 1, 0] : [1, 0, 0], z)), y = croix(z, x); return new Float32Array([x[0] / r, y[0] / r, -z[0] / r, 0, x[1] / r, y[1] / r, -z[1] / r, 0, x[2] / r, y[2] / r, -z[2] / r, 0, -sca(x, c) / r, -sca(y, c) / r, sca(z, c) / r, 1]); };
    const matrice = c => { const n = .2, f = 30, a = (f + n) / (f - n), b = -2 * f * n / (f - n), e = c.oeil, S = c.S * e[2], kx = 2 * c.cx / Wc - 1, ky = 1 - 2 * c.cy / Hc, sx = 2 * S / Wc, sy = 2 * S / Hc;
      /* w = ez - z */ return new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, -kx, -ky, -a, -1, kx * e[2] - sx * e[0], ky * e[2] - sy * e[1], a * e[2] + b, e[2]]); };
    const lie = (p, nom, t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(U(p, nom), i); };
    const soleil = (p, L) => { gl.uniform3fv(U(p, 'uSol3'), L.sol); gl.uniform3fv(U(p, 'uSolC'), L.solC); const F = L.fen; gl.uniform3fv(U(p, 'uFO'), F.o); gl.uniform3fv(U(p, 'uFU'), F.u); gl.uniform3fv(U(p, 'uFV'), F.v); gl.uniform4fv(U(p, 'uFT'), F.t); lie(p, 'uOS', tOS, 4); lie(p, 'uCS', tCS, 5); gl.uniformMatrix4fv(U(p, 'uMS'), false, MS); };
    let MS = new Float32Array(16); const D = new Float32Array(16 * ND), dirs = new Float32Array(4 * ND), rads = new Float32Array(3 * ND);
    const sources = p => { gl.uniformMatrix4fv(U(p, 'uD'), false, D); gl.uniform4fv(U(p, 'uDir'), dirs); gl.uniform3fv(U(p, 'uRad'), rads); lie(p, 'uO', tO, 3); lie(p, 'uOz', tO, 7); gl.bindSampler(7, brut); gl.uniform1f(U(p, 'uRay'), boite.r); };

    const yeux4 = y => { const r = new Float32Array(16); if (y) r.set(y); return r; };
    /* s : camera, lumiere, faces (murs et sols), yeux, lin, laisse, alpha, tete, motif */
    R.dessine = s => {
      const L = s.lumiere; gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.colorMask(true, true, true, true);
      const VP = matrice(s.camera), cache = s.cache;
      L.sources.forEach((q, i) => { dirs.set(q.p, 4 * i); rads.set(q.c, 3 * i); const d = q.p[3] > 0 ? [q.p[0] - boite.c[0], q.p[1] - boite.c[1], q.p[2] - boite.c[2]] : q.p; D.set(vue(d), 16 * i); });
      /* ombres */
      gl.bindFramebuffer(gl.FRAMEBUFFER, fO); gl.viewport(0, 0, TUILE * COLS, TUILE * COLS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(prog.ombre.p); lie('ombre', 'uP', tP, 0); gl.bindVertexArray(gros.v); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
      if (!cache) for (let i = 0; i < ND; i++) { gl.viewport((i % COLS) * TUILE, (i / COLS | 0) * TUILE, TUILE, TUILE); gl.uniformMatrix4fv(U('ombre', 'uM'), false, D.subarray(16 * i, 16 * i + 16)); gl.drawElements(gl.TRIANGLES, gros.n, gl.UNSIGNED_INT, 0); }
      MS = vue(L.sol); if (L.solC[0] > 0) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, fOS); gl.viewport(0, 0, TS, TS); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(U('ombre', 'uM'), false, MS); if (!cache) gl.drawElements(gl.TRIANGLES, gros.n, gl.UNSIGNED_INT, 0);
        gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, fCS); gl.viewport(0, 0, 512, 512); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(prog.couche.p); lie('couche', 'uP', tP, 0); gl.uniformMatrix4fv(U('couche', 'uM'), false, MS); if (!cache) gl.drawElements(gl.TRIANGLES, gros.n, gl.UNSIGNED_INT, 0); gl.disable(gl.BLEND); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.DEPTH_TEST);
      /* lumière de chaque point */
      gl.bindFramebuffer(gl.FRAMEBUFFER, fL); gl.viewport(0, 0, NU, NV); gl.useProgram(prog.lum.p); gl.bindVertexArray(vVide); lie('lum', 'uP', tP, 0); sources('lum'); gl.uniform4fv(U('lum', 'uLampe'), L.lampe || [0, 0, 0, 0]); gl.uniform3fv(U('lum', 'uLampeC'), L.lampeC || [0, 0, 0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fL2); gl.useProgram(prog.lisse.p); lie('lisse', 'uLa', tLa, 0); lie('lisse', 'uLb', tLb, 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
      /* murs et sols */
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, toile.width, toile.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      for (const f of s.faces || []) {
        const place = p => { gl.uniformMatrix4fv(U(p, 'uVP'), false, VP); gl.uniform3fv(U(p, 'uAN'), nor(f.n)); gl.uniform3fv(U(p, 'uAO'), f.o); gl.uniform3fv(U(p, 'uAU'), f.u); gl.uniform3fv(U(p, 'uAV'), f.v); };
        gl.bindFramebuffer(gl.FRAMEBUFFER, fS); gl.viewport(0, 0, sW, sH); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(prog.sol.p); gl.bindVertexArray(vCarre); place('sol'); sources('sol'); if (!cache) gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.useProgram(prog.flou.p); gl.bindVertexArray(vVide); const fl = f.flou || 2; gl.bindFramebuffer(gl.FRAMEBUFFER, fS2); lie('flou', 'uS', tS, 0); gl.uniform2f(U('flou', 'uPas'), fl / sW, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fS3); lie('flou', 'uS', tS2, 0); gl.uniform2f(U('flou', 'uPas'), 0, fl / sH); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, toile.width, toile.height); gl.useProgram(prog.pose.p); gl.bindVertexArray(vCarre); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); if (s.cadre) { const q = s.cadre; gl.enable(gl.SCISSOR_TEST); gl.scissor(Math.round(q[0] * dpr), Math.round((Hc - q[1] - q[3]) * dpr), Math.max(0, Math.round(q[2] * dpr)), Math.max(0, Math.round(q[3] * dpr))); } place('pose'); soleil('pose', L); lie('pose', 'uSf', tS3, 1); gl.uniform2f(U('pose', 'uTaille'), toile.width, toile.height); gl.uniform3fv(U('pose', 'uTeinte'), f.teinte || [0, 0, 0]); gl.uniform3fv(U('pose', 'uMurC'), f.couleur || [1, 1, 1]); gl.uniform1f(U('pose', 'uForce'), f.force == null ? 1 : f.force); gl.uniform1f(U('pose', 'uAmb'), f.amb || 1); gl.uniform1f(U('pose', 'uDeja'), f.deja ? 1 : 0); gl.uniform1f(U('pose', 'uDoux'), f.doux || .004); gl.uniform1f(U('pose', 'uPart'), f.part == null ? 1 : f.part); gl.uniform4fv(U('pose', 'uFondu'), f.fondu || [0, 0, 0, 0]); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      }
      if (nObj && !s.sansObjets) { gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.useProgram(prog.objet.p); gl.bindVertexArray(vObj); gl.uniformMatrix4fv(U('objet', 'uVP'), false, VP); soleil('objet', L); gl.uniform4fv(U('objet', 'uDir'), dirs); gl.uniform3fv(U('objet', 'uRad'), rads); gl.uniform3fv(U('objet', 'uOeil'), s.camera.oeil); gl.uniform3fv(U('objet', 'uDirCle'), L.cle || [.5, .6, .6]); gl.uniform3fv(U('objet', 'uCleC'), L.cleC || [1, 1, 1]); gl.drawArrays(gl.TRIANGLES, 0, nObj); }
      if (cache) return;
      /* le drap */
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(prog.drap.p); gl.bindVertexArray(fin.v); gl.uniformMatrix4fv(U('drap', 'uVP'), false, VP); lie('drap', 'uP', tP, 0); lie('drap', 'uLa', tLc, 1); lie('drap', 'uLb', tLd, 2); lie('drap', 'uMotif', tM, 6); soleil('drap', L);
      gl.uniform3fv(U('drap', 'uOeil'), s.camera.oeil); gl.uniform3fv(U('drap', 'uLin'), s.lin || [.84, .80, .72]); gl.uniform3fv(U('drap', 'uLaisse'), s.laisse || [.44, .37, .26]); gl.uniform4fv(U('drap', 'uYeux'), yeux4(s.yeux)); gl.uniform1f(U('drap', 'uAlpha'), s.alpha == null ? .95 : s.alpha); gl.uniform1f(U('drap', 'uTete'), s.tete == null ? 1 : s.tete); gl.uniform4fv(U('drap', 'uMotifP'), s.motif || [0, 1, 0, 0]); gl.uniform3fv(U('drap', 'uTrou'), L.trou || [0, 0, 0]); { const a = s.ang || 0, c = Math.cos(a), q = Math.sin(a); gl.uniformMatrix2fv(U('drap', 'uTour'), false, [c, -q, q, c]); } gl.uniform3fv(U('drap', 'uDirCle'), L.cle || [.5, .6, .6]); gl.uniform3fv(U('drap', 'uCleC'), L.cleC || [1, 1, 1]);
      /* d'abord la profondeur : on ne voit pas les plis de derrière à travers ceux de devant */
      gl.colorMask(false, false, false, false); gl.drawElements(gl.TRIANGLES, fin.n, gl.UNSIGNED_INT, 0); gl.colorMask(true, true, true, true); gl.depthMask(false); gl.drawElements(gl.TRIANGLES, fin.n, gl.UNSIGNED_INT, 0); gl.depthMask(true); gl.disable(gl.BLEND);
    };
    R.gl = gl; return R;
  };
})();
