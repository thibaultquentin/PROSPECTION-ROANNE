/* La plage : une vraie vague calculée en direct (équations de Saint-Venant, comme pour une crue),
   posée sur des images 3D du château et du sable.

   Le titre de la page est du texte normal, derrière cette toile : les tours passent devant lui.
   Chaque couche a son petit programme, pour être prête vite, même sous Windows. */
(function () {
  "use strict";

  // Le bassin de calcul, en mètres. La mer est vers +y, le visiteur vers -y.
  var B = { x0: -2.6, x1: 2.6, y0: -1.7, y1: 5.5, nx: 260, ny: 360 };
  var DX = (B.x1 - B.x0) / B.nx, PAS = 1 / 480, TIC = 1 / 60, CYCLE = 84;
  var RIVE = 1.30, PENTE = 0.040;            // rivage au repos, pente du fond

  // « lisse » remplace smoothstep : ses bornes peuvent être à l'envers, sans dépendre du pilote ; « ca » : au carré
  var TETE = "#version 300 es\nprecision highp float;precision highp sampler2D;\nfloat lisse(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}\nvec2 lisse(vec2 a,vec2 b,vec2 x){vec2 t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}\nfloat ca(float x){return x*x;}\n";
  var PLEIN = TETE + "out vec2 v;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));v=p;gl_Position=vec4(p*2.-1.,0.,1.);}";

  /* ---- la vague : un pas de calcul ---- */
  var F_PAS = TETE + [
    "uniform sampler2D uE;uniform vec4 uM;uniform vec4 uV;uniform vec4 uV2;in vec2 v;out vec4 o;",   // uM : dx, dt, temps, -
    "const float g=9.81;",
    "vec2 vit(vec4 q){float h=q.x;return q.yz*2.*h/(h*h+max(h*h,1.6e-5));}",
    "vec3 flux(float hl,vec2 ul,float hr,vec2 ur){",
    " float cl=sqrt(g*hl),cr=sqrt(g*hr);",
    " float a=min(min(ul.x-cl,ur.x-cr),0.),b=max(max(ul.x+cl,ur.x+cr),0.);",
    " vec3 L=vec3(hl,hl*ul.x,hl*ul.y),R=vec3(hr,hr*ur.x,hr*ur.y);",
    " vec3 A=vec3(L.y,L.y*ul.x+.5*g*hl*hl,L.y*ul.y),C=vec3(R.y,R.y*ur.x+.5*g*hr*hr,R.y*ur.y);",
    " return (b*A-a*C+a*b*(R-L))/max(b-a,1e-5);}",
    // flux à travers une face, n = sens de la face ; rend masse, quantité de mouvement (normale, tangente)
    "vec3 face(vec4 c,vec2 uc,vec4 d,bool X,float s){",
    " vec2 ud=vit(d);float bm=max(c.w,d.w);float hc=max(0.,c.x+c.w-bm),hd=max(0.,d.x+d.w-bm);",
    " vec2 a=X?uc:uc.yx,b=X?ud:ud.yx;",
    " vec3 f=s>0.?flux(hc,a,hd,b):flux(hd,b,hc,a);",
    " f.y+=.5*g*(c.x*c.x-hc*hc);return f;}",
    "void main(){vec2 e=1./vec2(textureSize(uE,0));vec4 c=textureLod(uE,v,0.);vec2 u=vit(c);",
    " vec4 r=textureLod(uE,v+vec2(e.x,0.),0.),l=textureLod(uE,v-vec2(e.x,0.),0.),t=textureLod(uE,v+vec2(0.,e.y),0.),b=textureLod(uE,v-vec2(0.,e.y),0.);",
    " vec3 fr=face(c,u,r,true,1.),fl=face(c,u,l,true,-1.),ft=face(c,u,t,false,1.),fb=face(c,u,b,false,-1.);",
    " float k=uM.y/uM.x;",
    " float h=c.x-k*(fr.x-fl.x+ft.x-fb.x);",
    " vec2 q=c.yz-k*vec2(fr.y-fl.y+ft.z-fb.z,fr.z-fl.z+ft.y-fb.y);",
    // le frottement du sable
    " h=max(h-uM.y*uM.w*step(.001,c.w)*step(-.012,c.w-max((RIVE-(Y0+v.y*DY))*PENTE,0.)),0.);",
    " vec2 w=q*2.*h/(h*h+max(h*h,1.6e-5));float s=length(w);",
    " q=h>2e-4?h*w/(1.+uM.y*(.0085*s/max(h,.004)+.02)):vec2(0.);",
    // le large : la houle entre par le haut du bassin
    " float z=lisse(.93,1.,v.y);",
    " if(z>0.){float x=v.x*6.2831;float p=max(-c.w,.01);",
    "  float n=uV.x*(.5+.5*sin(uV.y+.35*sin(x+uV.z)))+uV2.x*(.5+.5*sin(uV2.y+.5*sin(x*1.7+uV2.z)));",
    "  float hh=p+n;float vv=-2.*(sqrt(g*hh)-sqrt(g*p));",
    "  h=mix(h,hh,z*.10);q=mix(q,vec2(0.,hh*vv),z*.10);}",
    " o=vec4(h,q,c.w);}"].join("\n").replace("RIVE", RIVE.toFixed(4)).replace("PENTE", PENTE.toFixed(4)).replace("Y0", "(" + B.y0.toFixed(4) + ")").replace("DY", (B.y1 - B.y0).toFixed(4));

  /* ---- ce que l'eau laisse derrière elle ----
     T : écume, secondes depuis le passage de l'eau, traces effacées, vitesse
     D : d'où vient cette goutte (deux jeux, remis à zéro tour à tour pour que l'écume ne s'étire pas sans fin) */
  var F_TRACE = TETE + [
    "uniform sampler2D uE,uT,uD;uniform vec4 uM;uniform vec2 uZ;in vec2 v;layout(location=0) out vec4 o;layout(location=1) out vec4 d;",
    "vec2 vit(vec4 q){float h=q.x;return q.yz*2.*h/(h*h+max(h*h,1.6e-5));}",
    "void main(){vec2 e=1./vec2(textureSize(uE,0));vec4 c=textureLod(uE,v,0.);vec2 u=vit(c);",
    " vec2 un=u*uM.y/uM.x*e;vec4 a=textureLod(uT,v-un,0.),l=textureLod(uT,v,0.);vec4 D=textureLod(uD,v-un,0.);",
    " vec4 r=textureLod(uE,v+vec2(e.x,0.),0.),g=textureLod(uE,v-vec2(e.x,0.),0.),t=textureLod(uE,v+vec2(0.,e.y),0.),b=textureLod(uE,v-vec2(0.,e.y),0.);",
    " float dv=(vit(r).x-vit(g).x+vit(t).y-vit(b).y)/(2.*uM.x);",
    " float pe=length(vec2(r.x+r.w-g.x-g.w,t.x+t.w-b.x-b.w))/(2.*uM.x);",
    " float eau=lisse(.0008,.004,c.x);float s=length(u);",
    " float nait=lisse(1.2,7.,-dv)*lisse(.25,.9,s)*eau+lisse(.22,.55,pe)*lisse(.3,1.,s)*eau*.35;",
    " float f=a.x*exp(-uM.y*(.30+.55*a.x))+nait*uM.y*9.;f=min(f,1.15)*mix(.96,1.,eau);",
    " if(eau<.01)f=l.x*exp(-uM.y*.50);",
    " float ta=eau>.5?0.:l.y+uM.y;",
    " float pa=max(l.z,lisse(.002,.006,c.x));",
    // sous les murs : comme le sable d'à côté (sinon le pied du château garde un bord en dents de scie)
    " if(c.w-max((RIVE-(Y0+v.y*DY))*PENTE,0.)>.030){vec4 q0=textureLod(uT,v+vec2(e.x,0.)*1.5,0.),q1=textureLod(uT,v-vec2(e.x,0.)*1.5,0.),q2=textureLod(uT,v+vec2(0.,e.y)*1.5,0.),q3=textureLod(uT,v-vec2(0.,e.y)*1.5,0.);",
    "  pa=max(pa,max(max(q0.z,q1.z),max(q2.z,q3.z)));ta=min(ta,min(min(q0.y,q1.y),min(q2.y,q3.y))+uM.y);}",
    " o=vec4(f,min(ta,200.),pa,s);",
    " D-=u.xyxy*uM.y;if(eau<.01)D=textureLod(uD,v,0.);",
    " d=D*uZ.xxyy;}"].join("\n").replace("RIVE", RIVE.toFixed(4)).replace("PENTE", PENTE.toFixed(4)).replace("Y0", "(" + B.y0.toFixed(4) + ")").replace("DY", (B.y1 - B.y0).toFixed(4));

  /* ---- la surface prête à dessiner : épaisseur lissée, pente, hauteur du fond dans l'image ---- */
  var F_SURF = TETE + [
    "uniform sampler2D uE;uniform vec4 uM;in vec2 v;out vec4 o;",
    "float e(vec4 q){return q.x+q.w;}",
    "float re(vec4 q,float y){return q.w-max((RIVE-y)*PENTE,0.);}",
    "void main(){vec2 p=1./vec2(textureSize(uE,0));vec4 c=textureLod(uE,v,0.);float y=uM.y+v.y*uM.z,d=uM.x;",
    // dans le mur du château : le niveau de l'eau d'à côté
    " if(re(c,y)>.030){vec3 m=vec3(0.);",
    "  for(int i=0;i<8;i++){float a=float(i)*.7854;vec2 k=vec2(cos(a),sin(a));",
    "   for(int j=1;j<3;j++){vec2 w=k*float(j)*1.45;vec4 q=textureLod(uE,v+floor(w+.5)*p,0.);float yy=y+floor(w.y+.5)*d;",
    "    if(re(q,yy)<.030){float g=1./float(j*j);m+=vec3(q.x,re(q,yy),1.)*g;}}}",
    "  o=m.z>0.?vec4(m.x/m.z,0.,0.,m.y/m.z):vec4(0.);return;}",
    " vec4 r=textureLod(uE,v+vec2(p.x,0.),0.),l=textureLod(uE,v-vec2(p.x,0.),0.),t=textureLod(uE,v+vec2(0.,p.y),0.),b=textureLod(uE,v-vec2(0.,p.y),0.);",
    " float k=.0006;",
    // une case sèche, ou le mur, ne tire pas la surface vers elle
    " float nr=r.w<c.w+.1?1.:0.,nl=l.w<c.w+.1?1.:0.,nt=t.w<c.w+.1?1.:0.,nb=b.w<c.w+.1?1.:0.;",
    " float h=(c.x*4.+r.x*nr+l.x*nl+t.x*nt+b.x*nb)/(4.+nr+nl+nt+nb);",
    " float er=nr*r.x>k?e(r):e(c),el=nl*l.x>k?e(l):e(c),et=nt*t.x>k?e(t):e(c),eb=nb*b.x>k?e(b):e(c);",
    // la plage de l'image est plate : on retire la pente ajoutée pour le calcul
    " o=vec4(h,(er-el)/(2.*d),(et-eb)/(2.*d),re(c,y));}"].join("\n").replace("RIVE", RIVE.toFixed(4)).replace("PENTE", PENTE.toFixed(4));

  /* ---- morceaux communs au dessin ---- */
  var COMMUN = [
    "uniform vec4 uC,uC0;uniform vec4 uA;uniform vec4 uK;uniform vec3 uP[8];",      // cadre visible, cadre de départ ; ox, oy, h, F*a ; cx, hz, F, - ; teintes
    "const vec4 BAS=vec4(" + [B.x0, B.y0, 1 / (B.x1 - B.x0), 1 / (B.y1 - B.y0)].map(f4).join(",") + ");",
    "uniform vec3 SOLEIL;",
    "vec2 bas(vec2 p){vec2 q=(p-BAS.xy)*BAS.zw;return q;}",
    "vec2 sol(vec2 X){float p=uA.w*uA.z/max(X.y-uK.y,1e-4);return vec2(uA.x+(X.x-uK.x)*p/uK.z,uA.y+p);}"
  ].join("\n");
  function f4(x) { var s = x.toFixed(6); return s; }

  /* ---- le sable et le château ---- */
  var F_SOL = TETE + COMMUN + [
    "uniform sampler2D uAvant,uApres,uT,uS,uCarte,uEcume,uMi,uPlanM,uPlan,uSable,uBeton,uTitre;uniform vec4 uB;uniform vec4 uL;uniform vec3 uEncre;",  // uB : front béton, front humide, séchage, reflets
    "in vec2 v;out vec4 o;",
    "vec3 li(vec3 c){return c*c;}",
    "vec4 miroir(vec2 X,float k){X=clamp(X,.002,.998);vec2 a=textureLod(uPlanM,X,0.).gb;",
    " vec3 A=li(textureLod(uMi,vec2(X.x*.5,X.y),0.).rgb),B=li(textureLod(uMi,vec2(X.x*.5+.5,X.y),0.).rgb);",
    " return mix(vec4(A*a.x,a.x),vec4(B*a.y,a.y),k);}",
    "void main(){vec2 X=vec2(uC.x+v.x*uC.z,uC.y+(1.-v.y)*uC.w);",
    " vec3 pl=textureLod(uPlan,X,0.).rgb;float z=pl.r*.9-.06;",
    " vec3 n4=textureLod(uEcume,X*vec2(2.6,1.7),0.).rgb;float bruit=(n4.r+n4.g)*.5;",
    " float k=lisse(-.010,.010,uB.x-z+.045*(bruit-.4));",
    " float w=lisse(-.016,.016,uB.y-z+.060*(n4.g-.4));",
    " vec4 a=vec4(li(textureLod(uSable,X,0.).rgb),pl.g),b=vec4(li(textureLod(uBeton,X,0.).rgb),pl.b);",
    " float objet=lisse(.74,.80,z);a.rgb*=mix(vec3(1.),vec3(.50,.45,.40),w*(1.-objet));",   // la pelle et le drapeau, rangés tout en haut, ne boivent pas
    // béton frais : sombre derrière le front, puis il sèche
    " float frais=1.-lisse(.0,.42,uB.x-z)*uB.z;frais=max(frais*(1.-uB.z*.999),0.)*(1.-objet);",
    " b.rgb*=mix(vec3(1.),vec3(.47,.49,.52),frais);",
    " float pied=lisse(.055,.0,z+.02*(bruit-.4))*w;b.rgb*=mix(1.,.62,pied);",
    " vec4 ch=mix(vec4(a.rgb*a.a,a.a),vec4(b.rgb*b.a,b.a),k);",
    " vec4 so=vec4(0.);",
    " if(X.y>uL.y){",
    "  vec2 g=sol(X),q=bas(g);vec4 T=textureLod(uT,clamp(q,0.,1.),0.);",
    "  float dedans=step(0.,q.x)*step(q.x,1.);",
    "  float loin=lisse(.98,1.,q.y);float pa=max(T.z,loin),ta=T.y*(1.-loin),m=max(exp(-ta*.035),.62*pa),film=exp(-ta*.42);",
    "  vec3 c=mix(li(textureLod(uAvant,X,0.).rgb),li(textureLod(uApres,X,0.).rgb),pa);",
    "  vec3 mo=pow(c,vec3(1.10,1.13,1.16))*vec3(.60,.56,.52);c=mix(c,mo,m);",
    // l'ombre de la lèvre de la vague
    "  vec2 lo=SOLEIL.xy/SOLEIL.z;float om=0.;",
    "  om=max(om,lisse(.0,.008,textureLod(uS,bas(g+lo*.008),0.).x-.008));",
    "  om=max(om,lisse(.0,.010,textureLod(uS,bas(g+lo*.020),0.).x-.020));",
    "  float lum=textureLod(uCarte,q,0.).g;c*=1.-.45*om*lum;",
    // le miroir du sable mouillé
    "  float tache=textureLod(uEcume,g*.55+.3,2.).r*.6+textureLod(uEcume,g*.17,3.).r*.8;",
    "  float br=film*.75+m*.45*lisse(.25,.62,tache);",
    "  if(br>.01){vec2 rd=(textureLod(uEcume,g*2.3,1.).bg-.45)*.004*(1.6-film);",
    "   vec2 Xr=vec2(X.x+rd.x,2.*uK.y-X.y+rd.y);",
    "   vec3 ciel=li(textureLod(uAvant,vec2(Xr.x,max(Xr.y,.002)),2.).rgb);",
    "   float ti=textureLod(uTitre,vec2((Xr.x-uC0.x)/uC0.z,(Xr.y-uC0.y)/uC0.w),1.).a;ciel=mix(ciel,uEncre,ti*uL.x);",
    "   vec2 Xm=vec2(Xr.x,X.y+rd.y);",
    "   float zm=(X.y-uK.y)*2.02/uA.w-uA.z;float km=lisse(-.012,.012,uB.x-zm+.05*(bruit-.4));",
    "   vec4 mi=miroir(Xm,km);",
    "   vec3 re=ciel*(1.-mi.a)+mi.rgb;",
    "   float co=uA.z/length(vec3(g-uA.xy,uA.z));float fr=.03+.97*pow(max(1.-co,0.),5.);",
    "   c=c*(1.-fr*br*.8)+re*min(fr*br*uB.w,1.);}",
    "  so=vec4(c,1.);",
    " }",
    " vec4 r=so*(1.-ch.a)+ch;",
    " o=vec4(sqrt(max(r.rgb/max(r.a,1e-4),0.))*r.a,r.a);}"].join("\n");

  /* ---- la mer au large ----
     Le motif est repris à chaque doublement de distance : les vagues restent fines jusqu'à l'horizon, sans fourmiller. */
  var LARGE = [
    "vec3 vague(vec2 g,float i,float t){float a=exp2(-i),b=a*a;return textureLod(uRides,vec2(g.x*.085*a+i*.37,g.y*.21*b+t*.34*b+i*.61),1.).rgb;}",
    "vec3 large(vec2 g,float t){float p=max(g.y-uA.y,1.);",
    " float n=max(log2(p/5.),0.),i=floor(n),f=n-i;f=f*f*(3.-2.*f);",
    " vec3 w=mix(vague(g,i,t),vague(g,i+1.,t),f)-.5;",
    " vec3 w2=mix(vague(g.xy*vec2(2.7,2.9)+7.,i,t*1.3),vague(g.xy*vec2(2.7,2.9)+7.,i+1.,t*1.3),f)-.5;",
    " float am=1./(1.+p*.035);",
    // la houle qui vient casser : une crête tous les six mètres et demi
    " float on=w.z*.9+.30*sin(g.x*.23+1.)+.12*sin(g.x*.71);float ph=(g.y+t*1.15)/6.5+on*.16;float k=floor(ph),d=(ph-k)*6.5;",
    " float cr=exp(-ca((d-.55)*1.5));float dedans=lisse(6.4,8.5,g.y);",
    " float pn=w.y*1.05+w2.y*.75;",
    " float el=clamp(.16+.42*pn*am+.20*(cr-.25)*dedans*am*2.,.02,.75);",
    " vec3 ciel=li(textureLod(uAvant,vec2(clamp(uK.x+uK.z*(g.x-uA.x)/p,.02,.98),uK.y*(1.-el*.92)-.004),3.).rgb);",
    " vec3 corps=mix(uP[0],uP[1],lisse(5.,60.,p));",
    " float fr=clamp(.50-.62*pn*am-.16*cr*dedans*am*2.,.10,.80);",
    " vec3 c=mix(corps*(1.+.5*w2.x),ciel*.92,fr);",
    // la face de la vague, plus verte, juste devant l'écume
    " c=mix(c,corps+uP[2],.40*exp(-ca((d-6.35)*2.4))*dedans*am*1.5);",
    " return c;}"
  ].join("\n");
  var F_LOIN = TETE + COMMUN + [
    "uniform sampler2D uRides,uEcume,uAvant;uniform float uH;uniform float uFar;in vec2 v;out vec4 o;",
    "vec3 li(vec3 c){return c*c;}",
    LARGE,
    "void main(){vec2 X=vec2(uC.x+v.x*uC.z,uC.y+(1.-v.y)*uC.w);if(X.y<uK.y||X.y>uFar)discard;",
    " vec2 g=sol(X);float p=g.y-uA.y;vec3 c=large(g,uH);",
    // trois rouleaux qui s'écroulent en approchant, avec leur vraie hauteur (15 cm)
    " float to=uH*1.05/7.,ba=floor(to);",
    " for(int j=5;j>0;j--){float K=ba+float(j)+1.;float y=7.*(K-to)-2.;if(y<4.)continue;",
    "  float gx=uA.x+(X.x-uK.x)*(y-uA.y)/uK.z;y+=.9*sin(gx*.21+K*2.1)+.35*sin(gx*.83+K*1.3);float q=y-uA.y;gx=uA.x+(X.x-uK.x)*q/uK.z;",
    "  float en=textureLod(uEcume,vec2(gx*.017+K*.37,K*.613),4.).r*1.7;float e=lisse(.50,.78,en);",
    "  float vie=lisse(7.4,10.5,q)*lisse(44.,20.,q);if(vie<.01)continue;",
    "  float gr=textureLod(uEcume,vec2(gx*.34+K*.7,uH*.05+K*.2),1.5).r;float H=.17*vie*(.25+.75*e)*(.72+.5*gr);",
    "  float yb=uK.y+uA.w*uA.z/q,dy=max(uA.w*H/q,1e-5),s=(yb-X.y)/dy,px=fwidth(X.y)/dy;",
    "  if(s<-1.6||s>1.2)continue;",
    "  float corps=lisse(-px,px,s)*lisse(1.+px,1.-px,s);",
    "  vec3 face=mix(uP[0]+uP[2]*.9,uP[1],s*.7);c=mix(c,face,corps*vie*.85*(1.-e*.3));",
    "  float tx=textureLod(uEcume,vec2(gx*1.1+K*.3,s*.22+uH*.22),clamp(log2(q*.18),0.,4.)).r;",
    "  float bas=e*lisse(1.+px,1.-px*1.5,s+.25*(tx-.4))*lisse(-.55-1.*tx,-.05,s+.3*(gr-.4));",
    "  c=mix(c,uP[3]*(.66+.34*lisse(.1,.9,s)+.22*(tx-.4)),clamp(bas*vie*1.15,0.,.97));}",
    // brume au ras de l'horizon
    " c=mix(c,li(textureLod(uAvant,vec2(X.x,uK.y-.006),2.).rgb),.38*lisse(30.,700.,p));",
    " float a=lisse(0.,.0012,X.y-uK.y);",
    " o=vec4(sqrt(c)*a,a);}"].join("\n");

  /* ---- l'eau de la vague : une nappe posée sur le calcul ---- */
  var V_EAU = TETE + COMMUN + [
    "in vec2 a;uniform sampler2D uS;uniform vec2 uR;out vec3 P;out vec2 S;",
    "void main(){float Y=mix(uR.x,uR.y,a.y);float Xm=uC.x+(a.x*1.04-.02)*uC.z;",
    " float p=uA.w*uA.z/(Y-uK.y);vec2 g=vec2(uA.x+(Xm-uK.x)*p/uK.z,uA.y+p);",
    " vec2 q=bas(g);q.x=1.-abs(1.-mod(q.x,2.));vec4 s=textureLod(uS,q,0.);",
    " float z=max(s.x,0.)+min(s.w,.05);z=clamp(z,-.06,.30);",
    " P=vec3(g,z);S=q;",
    " float Y2=uK.y+uA.w*(uA.z-z)/p;vec2 r=(vec2(Xm,Y2)-uC.xy)/uC.zw;",
    " gl_Position=vec4(r.x*2.-1.,1.-r.y*2.,0.,1.);}"].join("\n");
  var F_EAU = TETE + COMMUN + [
    "uniform sampler2D uS,uT,uD,uCarte,uEcume,uRides,uApres,uAvant,uPlan,uMi,uPlanM,uTitre;uniform float uH,uJ;uniform vec4 uB;uniform vec4 uL;uniform vec3 uEncre;",
    "in vec3 P;in vec2 S;out vec4 o;",
    "vec3 li(vec3 c){return c*c;}",
    LARGE,
    "vec4 miroir(vec2 X,float k){X=clamp(X,.002,.998);vec2 a=textureLod(uPlanM,X,0.).gb;",
    " vec3 A=li(textureLod(uMi,vec2(X.x*.5,X.y),0.).rgb),B=li(textureLod(uMi,vec2(X.x*.5+.5,X.y),0.).rgb);",
    " return mix(vec4(A*a.x,a.x),vec4(B*a.y,a.y),k);}",
    "void main(){vec4 s=textureLod(uS,S,0.);vec4 T=textureLod(uT,S,0.);vec4 D=textureLod(uD,S,0.);",
    " vec2 m=P.xy+D.xy,m2=P.xy+D.zw+vec2(.31,.17);",
    " float tt=1.55*float(textureSize(uEcume,0).x);",
    " float l1=clamp(.5*log2(length(dFdx(m))*length(dFdy(m))*tt*tt)-.4,0.,6.),l2=clamp(.5*log2(length(dFdx(m2))*length(dFdy(m2))*tt*tt)-.4,0.,6.);",
    // le jeu le moins étiré l'emporte
    " float j=uJ*exp2(-l2*.9);j=j/max(j+(1.-uJ)*exp2(-l1*.9),1e-4);",
    " vec3 ea=textureLod(uEcume,m*1.55,l1).rgb,eb=textureLod(uEcume,m2*1.55,l2).rgb;",
    " vec3 e1=mix(ea,eb,j),e2=textureLod(uEcume,mix(m,m2,j).yx*.62+.37,mix(l1,l2,j)).rgb;",
    " float h=s.x;float bord=h-.0022-.0030*(e1.r-.3);",
    " float a=lisse(0.,.0016,bord);if(a<.004)discard;",
    // cette goutte est-elle derrière le château ?
    " float p=P.y-uA.y;vec2 X=vec2(uK.x+uK.z*(P.x-uA.x)/p,uK.y+uA.w*(uA.z-P.z)/p);",
    " vec3 pl=textureLod(uPlan,X,0.).rgb;float zc=pl.r*.9-.06;float pc=uA.w*(uA.z-zc)/max(X.y-uK.y,.004);",
    " float cache=mix(pl.g,pl.b,lisse(-.012,.012,uB.x-zc))*(X.y<uK.y+.03?1.:lisse(-.012,.012,p-pc));a*=1.-cache;if(a<.004)discard;",
    // pente : celle du calcul, plus de petites rides
    " float vi=T.w;vec2 r1=textureLod(uRides,P.xy*1.9+vec2(.05,.09)*uH,0.).xy-.5,r2=textureLod(uRides,P.xy*.83+vec2(-.06,.11)*uH,0.).xy-.5;",
    " vec2 e=1.1/vec2(textureSize(uS,0));vec2 pe=.25*(textureLod(uS,S+vec2(e.x,0.),0.).yz+textureLod(uS,S-vec2(e.x,0.),0.).yz+textureLod(uS,S+vec2(0.,e.y),0.).yz+textureLod(uS,S-vec2(0.,e.y),0.).yz);float pl2=lisse(.0,.02,h);vec2 n2=pe*.95+(r1*.34+r2*.36)*mix(.22,1.,pl2)*(.35+.9*min(vi,1.2));",
    " vec3 N=normalize(vec3(-n2,1.));vec3 V=normalize(vec3(uA.x,uA.y,uA.z)-P);",
    " float raide=lisse(.14,.42,length(pe));",   // sur une pente raide, on voit à travers l'eau : son reflet serait un trou noir ou un aplat bleu
    " float nv=max(dot(N,V),.02);float fr=.02+.98*pow(max(1.-nv,0.),5.);",
    // ce qu'on voit à travers
    " float lum=textureLod(uCarte,clamp(bas(P.xy),0.,1.),0.).g;",
    " vec2 Xg=vec2(X.x+n2.x*h*.35,uK.y+uA.w*uA.z/p+n2.y*h*.25);",
    " Xg=1.-abs(1.-Xg);vec3 fo=li(textureLod(uApres,Xg,0.).rgb)*vec3(.58,.55,.52);",
    " float ch=h/max(V.z,.18);vec3 T2=exp(-ch*vec3(9.5,3.6,4.2));",
    " vec3 vert=mix(uP[5],uP[6],lisse(.10,.0,h));",
    " vec3 corps=fo*T2+vert*(.35+.65*lum)*(1.-T2.r);",
    // le reflet : ciel, titre, château
    " vec3 R=reflect(-V,N);R.z=abs(R.z);",
    " vec2 Xr=vec2(uK.x+uK.z*(P.x-uA.x)/p+R.x*0.-n2.x*.16,2.*uK.y-X.y+n2.y*.20);",
    " Xr.y=min(Xr.y,uK.y-.004);",
    " vec3 ciel=li(textureLod(uAvant,vec2(clamp(Xr.x,.01,.99),max(Xr.y,.002)),2.).rgb);",
    " float ti=textureLod(uTitre,vec2((Xr.x-uC0.x)/uC0.z,(Xr.y-uC0.y)/uC0.w),1.).a;ciel=mix(ciel,uEncre,ti*uL.x);",
    " vec2 Xm=vec2(X.x-n2.x*mix(.025,.09,lisse(.01,.05,h)),X.y+P.z*.35+n2.y*.12);",
    " float km=lisse(-.012,.012,uB.x-((X.y-uK.y)*2.02/uA.w-uA.z));",
    " vec4 mi=miroir(Xm,km)*step(P.y,.5)*(1.-raide);",
    " vec3 re=ciel*(1.-mi.a)+mi.rgb;",
    " vec3 c=mix(corps,re,min(fr,mix(.92,.28,raide)));",
    // soleil sur les facettes
    " float sp=pow(max(dot(normalize(reflect(-V,normalize(vec3(-n2*2.4,1.)))),SOLEIL),0.),90.);c+=uP[7]*sp*.9*lum;",
    // vers le large, la même mer que l'horizon
    " float la=lisse(2.6,5.2,P.y);if(la>0.)c=mix(c,large(P.xy,uH),la);",
    // l'écume
    " float f=T.x;float se=.56-.60*clamp(f,0.,1.);float d1=e1.r*.72+e2.r*.28;",
    " float ec=lisse(se,se+.055,d1)*lisse(.015,.10,f);",
    " ec*=mix(.62+.38*lisse(.20,.42,e1.g),1.,lisse(.45,.9,f));",
    " vec2 pb=mix(ea,eb,j).bg-mix(textureLod(uEcume,(m+vec2(-.004,-.001))*1.55,l1).bg,textureLod(uEcume,(m2+vec2(-.004,-.001))*1.55,l2).bg,j);",
    " float ps=pe.x/(1.+abs(pe.x)*1.6);",
    " float rel=clamp(.84+.9*pb.x+.24*(e1.b-.5)-ps*.55-max(-pe.y,0.)*.05+min(pe.y,.0)*.10,.45,1.04);",
    " vec3 bl=mix(uP[4],uP[3],lum)*rel;",
    " c=mix(c,bl,ec*.96);a=max(a,ec*(1.-cache)*step(.0,bord));",
    " o=vec4(sqrt(max(c,0.))*a,a);}"].join("\n");

  /* ================================================================== */
  var JOUR = [.020, .135, .185, .008, .058, .125, .02, .10, .09, .97, .955, .925, .36, .46, .60, .070, .215, .225, .190, .250, .205, 1., .95, .86];

  function Plage(toile, opt) {
    var gl = toile.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true, depth: false, stencil: false, powerPreference: "high-performance", preserveDrawingBuffer: !!opt.garder });
    if (!gl) throw new Error("pas de WebGL2");
    var flottant = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float");
    if (!flottant) throw new Error("pas de textures à virgule");
    this.gl = gl; this.toile = toile; this.opt = opt;
    this.t = 0; this.tics = 0; this.prog = {}; this.tex = {};
    this.b = { beton: -0.2, humide: -0.2, sec: 0, reflets: 1.25, titre: 1 };
    this.houle = opt.houle || [[0, 5.2, 0], [0, 3.1, 1.7]];
    this.boit = .0022; this.teintes = new Float32Array(opt.teintes || JOUR); this.titreForce = 1; this.encre = [1, 1, 1];
    this.soleil = opt.soleil || [-.8775, -.1547, .4540];
    this._programmes();
    this._bassin();
  }
  var P = Plage.prototype;

  P._programmes = function () {
    var gl = this.gl, L = { pas: [PLEIN, F_PAS], trace: [PLEIN, F_TRACE], surf: [PLEIN, F_SURF], sol: [PLEIN, F_SOL], loin: [PLEIN, F_LOIN], eau: [V_EAU, F_EAU] };
    this.attente = []; this.para = gl.getExtension("KHR_parallel_shader_compile");
    for (var n in L) this.ajouter(n, L[n][0], L[n][1]);
  };
  P.ajouter = function (n, vs, fs) {
    var gl = this.gl, p = gl.createProgram();
    [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach(function (ty, i) {
      var s = gl.createShader(ty); gl.shaderSource(s, i ? fs : vs); gl.compileShader(s); gl.attachShader(p, s); p["s" + i] = s;
    });
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    this.prog[n] = { p: p, u: null }; this.attente.push(n);
  };
  P.pret = function () {
    var gl = this.gl, k = this.para, self = this;
    return this.attente.every(function (n) { return !k || gl.getProgramParameter(self.prog[n].p, k.COMPLETION_STATUS_KHR); });
  };
  P._u = function (n) {
    var gl = this.gl, g = this.prog[n];
    if (!g.u) {
      if (!gl.getProgramParameter(g.p, gl.LINK_STATUS)) throw new Error(n + " : " + gl.getProgramInfoLog(g.p) + (gl.getShaderInfoLog(g.p.s0) || "") + (gl.getShaderInfoLog(g.p.s1) || ""));
      g.u = {}; var c = gl.getProgramParameter(g.p, gl.ACTIVE_UNIFORMS);
      for (var i = 0; i < c; i++) { var a = gl.getActiveUniform(g.p, i); g.u[a.name.replace("[0]", "0")] = gl.getUniformLocation(g.p, a.name); }
      gl.useProgram(g.p); g.t = {}; var k = 0;
      for (i = 0; i < c; i++) { a = gl.getActiveUniform(g.p, i); if (a.type === gl.SAMPLER_2D) { gl.uniform1i(g.u[a.name], k); g.t[a.name] = k++; } }
    }
    gl.useProgram(g.p); return g.u;
  };
  P._lie = function (n, o) {
    var gl = this.gl, t = this.prog[n].t;
    for (var k in o) if (t[k] !== undefined) { gl.activeTexture(gl.TEXTURE0 + t[k]); gl.bindTexture(gl.TEXTURE_2D, o[k]); }
  };
  P._cible = function (w, h, n, fin) {
    var gl = this.gl, f = gl.createFramebuffer(), t = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (var i = 0; i < n; i++) {
      var x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
      if (fin) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      [[gl.TEXTURE_MIN_FILTER, fin ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, fin ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (q) { gl.texParameteri(gl.TEXTURE_2D, q[0], q[1]); });
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0); t.push(x);
    }
    if (n > 1) gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("cible refusée");
    return { f: f, t: t, w: w, h: h };
  };
  P._bassin = function () {
    var gl = this.gl; this.vao = gl.createVertexArray(); gl.bindVertexArray(this.vao);
    // l'eau se calcule en pleine précision : sous Windows, les nombres courts sont tronqués à chaque pas, et la vague s'arrêtait avant la fin des prénoms
    try { this.E = [this._cible(B.nx, B.ny, 1, true), this._cible(B.nx, B.ny, 1, true)]; } catch (e) { this.E = [this._cible(B.nx, B.ny, 1), this._cible(B.nx, B.ny, 1)]; }
    this.T = [this._cible(B.nx, B.ny, 2), this._cible(B.nx, B.ny, 2)];
    this.S = this._cible(B.nx, B.ny, 1);
    // la nappe : une grille calée sur l'écran, dessinée du loin vers le près
    var nx = 220, ny = 280, v = new Float32Array((nx + 1) * (ny + 1) * 2), k = 0, i, j;
    for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) { v[k++] = i / nx; v[k++] = j / ny; }
    var id = new Uint32Array(nx * ny * 6); k = 0;
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) { var a = j * (nx + 1) + i, b = a + nx + 1; id[k++] = a; id[k++] = b; id[k++] = a + 1; id[k++] = a + 1; id[k++] = b; id[k++] = b + 1; }
    this.nappe = gl.createVertexArray(); gl.bindVertexArray(this.nappe);
    var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW);
    this.nappeN = id.length; gl.bindVertexArray(this.vao);
  };

  /* une image (ImageBitmap, <img> ou <canvas>) devient une texture */
  P.image = function (nom, src, o) {
    var gl = this.gl, t = this.tex[nom] || gl.createTexture(); o = o || {};
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
    var r = o.miroir ? gl.MIRRORED_REPEAT : o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    this.tex[nom] = t; return t;
  };

  /* le fond du bassin, d'après la carte vue de dessus, et l'eau de départ */
  P.remplir = function (carte, vague) {
    var gl = this.gl, c = document.createElement("canvas"); c.width = B.nx; c.height = B.ny;
    var x = c.getContext("2d", { willReadFrequently: true }); x.imageSmoothingQuality = "high"; x.drawImage(carte, 0, 0, B.nx, B.ny);
    var d = x.getImageData(0, 0, B.nx, B.ny).data, o = new Float32Array(B.nx * B.ny * 4), r = new Float32Array(B.nx * B.ny * 4);
    this.vague = vague = vague || {};
    var A = vague.haut || 0, y0 = vague.y || 2, L = vague.long || 1.6, U = vague.elan || 1;
    for (var j = 0; j < B.ny; j++) for (var i = 0; i < B.nx; i++) {
      var k = (j * B.nx + i) * 4, X = B.x0 + (i + .5) * DX, Y = B.y0 + (j + .5) * DX;
      var b = (RIVE - Y) * PENTE; b += (d[k] / 255) * .12 - .06; if (d[k + 2] > 110) b += .35;
      var h = Math.max(0, -b), v = 0;
      if (A) {
        var f = Y - y0 - .16 * Math.sin(X * 1.3 + .4) - .07 * Math.sin(X * 3.4 + 2) - .03 * Math.sin(X * 8.3);
        if (f > 0) { var s = Math.min(f / .14, 1); s = s * s * (3 - 2 * s); var n = A * s * Math.exp(-f / L); var p = h; h += n; v = -U * 2 * (Math.sqrt(9.81 * h) - Math.sqrt(9.81 * p) * .8) * Math.exp(-f / (L * 1.4)); }
      }
      o[k] = h; o[k + 1] = 0; o[k + 2] = h * v; o[k + 3] = b;
      r[k] = A && f > 0 ? Math.min(1, .95 * Math.exp(-f / .55)) : 0; r[k + 1] = Y > RIVE - .1 ? 0 : 60 + 90 * Math.min(1, (RIVE - .1 - Y) / .5); r[k + 2] = Y > RIVE - .1 ? 1 : 0; r[k + 3] = 0;
    }
    gl.bindTexture(gl.TEXTURE_2D, this.E[0].t[0]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, B.nx, B.ny, gl.RGBA, gl.FLOAT, o);
    gl.bindTexture(gl.TEXTURE_2D, this.T[0].t[0]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, B.nx, B.ny, gl.RGBA, gl.FLOAT, r);
    gl.bindTexture(gl.TEXTURE_2D, this.T[0].t[1]); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, B.nx, B.ny, gl.RGBA, gl.FLOAT, new Float32Array(B.nx * B.ny * 4));
    this.t = 0; this.tics = 0; this._surface();
  };

  P._passe = function (n, cible, tex, regle) {
    var gl = this.gl, u = this._u(n); gl.bindFramebuffer(gl.FRAMEBUFFER, cible.f); gl.viewport(0, 0, cible.w, cible.h);
    this._lie(n, tex); if (regle) regle(u); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  P._surface = function () {
    var gl = this.gl, self = this; gl.disable(gl.BLEND); gl.bindVertexArray(this.vao);
    this._passe("surf", this.S, { uE: this.E[0].t[0] }, function (u) { gl.uniform4f(u.uM, DX, B.y0, B.y1 - B.y0, 0); });
  };
  /* ce que coûte une image ici, en millisecondes : la meilleure de n, attendue jusqu'au dernier pixel */
  P.cout = function (n) {
    var gl = this.gl, m = 1e9, x = new Uint8Array(4), t; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, x);
    while (n-- > 0) { t = performance.now(); this.tic(); this.dessiner(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, x); m = Math.min(m, performance.now() - t); }
    return m;
  };
  /* avance d'un soixantième de seconde */
  P.tic = function () {
    var gl = this.gl, self = this, n = Math.round(TIC / PAS); gl.disable(gl.BLEND); gl.bindVertexArray(this.vao);
    for (var i = 0; i < n; i++) {
      var t = this.t + i * PAS, H = this.houle;
      this._passe("pas", this.E[1], { uE: this.E[0].t[0] }, function (u) {
        gl.uniform4f(u.uM, DX, PAS, t, self.boit);
        gl.uniform4f(u.uV, H[0][0], t * 6.2831853 / H[0][1] + H[0][2], t * .13, 0);
        gl.uniform4f(u.uV2, H[1][0], t * 6.2831853 / H[1][1] + H[1][2], 2.1 - t * .21, 0);
      });
      this.E.reverse();
    }
    this._passe("trace", this.T[1], { uE: this.E[0].t[0], uT: this.T[0].t[0], uD: this.T[0].t[1] }, function (u) {
      gl.uniform4f(u.uM, DX, TIC, 0, 0);
      var k = self.tics % CYCLE; gl.uniform2f(u.uZ, k === 0 ? 0 : 1, k === CYCLE / 2 ? 0 : 1);
    });
    this.T.reverse(); this.t += TIC; this.tics++;
  };

  P.cadrer = function (c, fen, fen0) { this.c = c; this.fen = fen; this.fen0 = fen0 || fen; };
  P.dessiner = function () {
    var gl = this.gl, c = this.c, f = this.fen, f0 = this.fen0, self = this, a = c.l / c.H, X = this.tex;
    this._surface();
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.toile.width, this.toile.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    function commun(u) {
      gl.uniform4f(u.uC, f[0], f[1], f[2], f[3]); if (u.uC0) gl.uniform4f(u.uC0, f0[0], f0[1], f0[2], f0[3]); gl.uniform4f(u.uA, c.ox, c.oy, c.h, c.F * a); gl.uniform4f(u.uK, c.cx, c.hz, c.F, 0);
      if (u.uP0) gl.uniform3fv(u.uP0, self.teintes);
      if (u.SOLEIL) gl.uniform3f(u.SOLEIL, self.soleil[0], self.soleil[1], self.soleil[2]);
      if (u.uB) gl.uniform4f(u.uB, self.b.beton, self.b.humide, self.b.sec, self.b.reflets);
      if (u.uL) gl.uniform4f(u.uL, self.titreForce * self.b.titre, far, 0, 0);
      if (u.uEncre) gl.uniform3f(u.uEncre, self.encre[0], self.encre[1], self.encre[2]);
      if (u.uH) gl.uniform1f(u.uH, self.t + (self.opt.depart || 20));
      // le jeu qui vient d'être remis à zéro ne compte pas encore
      if (u.uJ) { var k = ((self.tics - 1) % CYCLE + CYCLE) % CYCLE / CYCLE; var j = .5 + .5 * Math.cos(k * 6.2831853); j = Math.min(1, Math.max(0, (j - .3) / .4)); gl.uniform1f(u.uJ, j * j * (3 - 2 * j)); }
    }
    var L = { uAvant: X.avant, uApres: X.apres, uT: this.T[0].t[0], uD: this.T[0].t[1], uS: this.S.t[0], uCarte: X.carte, uEcume: X.ecume, uRides: X.rides, uMi: X.miroirs, uPlanM: X.planm, uPlan: X.plan, uSable: X.sable, uBeton: X.beton, uTitre: X.titre };
    var far = c.hz + c.F * a * c.h / (B.y1 - .12 - c.oy);
    var u = this._u("sol"); this._lie("sol", L); commun(u); gl.drawArrays(gl.TRIANGLES, 0, 3);
    // la mer se glisse derrière ce qui est déjà peint
    gl.blendFunc(gl.ONE_MINUS_DST_ALPHA, gl.ONE);
    u = this._u("loin"); this._lie("loin", L); commun(u); gl.uniform1f(u.uFar, far + .004); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(this.nappe); u = this._u("eau"); this._lie("eau", L); commun(u);
    gl.uniform2f(u.uR, far, f[1] + f[3] + .12); gl.drawElements(gl.TRIANGLES, this.nappeN, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(this.vao);
  };
  /* va à la seconde demandée (essais et film) */
  P.va = function (t) { var n = Math.round(t / TIC); while (this.tics < n) this.tic(); this.dessiner(); };

  Plage.PLEIN = PLEIN; Plage.TETE = TETE; Plage.TIC = TIC; Plage.SOIR = [.075, .105, .165, .018, .036, .085, .085, .060, .060, .84, .66, .57, .25, .25, .38, .075, .095, .135, .17, .13, .13, .62, .36, .19]; window.Plage = Plage;
})();
