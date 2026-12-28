/* Le mur. Deux mots peints l'un sur l'autre, en deux encres : l'orange se perd dans la lumière du feu, la bleue dans celle de la
   rue. Le poêle, le foyer, le sol et la lumière du mur sont de vrais calculs, une image par lampe (atelier/scene) ; la page allume
   les lampes et fait brûler un feu simulé (atelier/feu). Au défilement on passe par la vitre jusqu'à la bûche, qui brûle cerne
   par cerne. La même toile sert en haut et en bas de la page. Sans WebGL 2, la même composition en SVG et en images. */
(function () {
  'use strict';
  var R = document.documentElement, sect = document.getElementById('accueil');
  if (!sect) return;
  var toile = sect.querySelector('canvas'), cadreEl = sect.querySelector('.cadre'), texteEl = sect.querySelector('.texte'), finEl = document.querySelector('#fin .scene');
  var lieux = { haut: { boite: cadreEl, bas: false }, bas: { boite: finEl, bas: true } }, lieu = lieux.haut;
  var calme = matchMedia('(prefers-reduced-motion: reduce)'), aPlat = false;
  var IPS = 24, PRISE = .75, FIN = 3.6;                       // images de feu par seconde ; l'allumette ; fin de l'arrivée (data-arrivee)
  var gl = null, P = {}, tex = {}, J = null, c = {}, prete = false, perdue = false;
  var boucle = 0, dernier = 0, dprMax = 2, lent = 0, lourd = false, visible = true;
  var T = 0;                                                  // l'horloge du mur, en secondes
  var feu = { oui: false, t0: 0, w0: 0, n0: 1, b0: 0 };       // allumé ou non, depuis quand, d'où partaient les lumières
  var niv = { w: 0, n: 1, b: 0, f: 0 }, lum = [0, 0], image = -1; // chaud, froid (nuit), braises, flammes ; lumière lissée du feu
  var fig = { p: -1, e: 0, b: 0, m: 0, r: 0, g: 0 }, etincelles = [], ok = { porte: false, gros: false };

  /* ---- nuanceurs : plusieurs petits programmes plutôt qu'un gros */
  var TETE = '#version 300 es\nprecision highp float;precision highp int;';
  var TON = 'const vec3 FROID=vec3(.426,.70,1.82),CHAUD=vec3(2.55,.50,.045),BRAISE=vec3(2.3,.20,.014);vec3 ton(vec3 x){return pow(1.-exp(-max(x,vec3(0.))),vec3(1./2.2));}';
  var VS = TETE + 'in vec2 a;out vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  // range quatre cases grises (ou la teinte et le contour) d'une planche dans les quatre canaux d'une texture
  var FS_RANGE = TETE + 'in vec2 v;out vec4 o;uniform sampler2D s;uniform vec4 c0,c1,c2,c3;uniform int mode;float g(vec4 c){return textureLod(s,c.xy+vec2(v.x,1.-v.y)*c.zw,0.).g;}' +
    'void main(){if(mode==1)o=vec4(textureLod(s,c0.xy+vec2(v.x,1.-v.y)*c0.zw,0.).rgb,g(c1));else if(mode==2)o=vec4(g(c0),g(c1),0.,1.);else o=vec4(g(c0),g(c1),g(c2),g(c3));}';

  // le mur : lumière calculée, relief de l'enduit, deux encres, ombres de flocons
  var FS_MUR = TETE + TON + [
    'in vec2 v;out vec4 o;uniform vec2 taille,pp;uniform vec4 cam,fM,lampes,repos,front;uniform vec3 dela;uniform sampler2D tMur,tPl,tMots,tGrain;',
    'vec3 alea(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yzz)*q.zyx);}',
    // l'ombre des flocons qui passent devant le lampadaire : trois nappes, plus ou moins nettes
    'float neige(vec2 p,float t){float s=0.;for(int i=0;i<3;i++){float k=1.35+float(i)*.75,h=float(i);vec2 q=p*vec2(1.5,1.15)*k;q.y+=t*(.30+.07*h)*k;q.x+=sin(t*.37+h*2.1+q.y*.6)*.16+t*.035*h;vec2 n=floor(q),f=fract(q);vec3 r=alea(n+h*31.7);',
    ' vec2 e=f-vec2(.28+.44*r.x+.10*sin(t*.9+r.z*6.3),.28+.44*r.y);e/=vec2(1.,.80);float l=.085+.075*r.z;s+=(1.-smoothstep(l*.15,l*1.55,length(e)))*(.55+.45*r.x);}return s;}',
    // la fenêtre d'en face, projetée par le lampadaire : deux battants de trois carreaux, bords très doux
    'float baie(vec2 p){p.x-=(p.y-1.)*.10;float a=smoothstep(-2.55,-2.15,p.x)*(1.-smoothstep(1.22,1.62,p.x))*smoothstep(-.35,.05,p.y)*(1.-smoothstep(2.5,3.0,p.y));float x=p.x+.46,b=1.-smoothstep(.05,.15,abs(x))*1.;float c=0.;c=max(c,1.-smoothstep(.015,.085,abs(p.y-.86)));c=max(c,1.-smoothstep(.015,.085,abs(p.y-1.70)));b=max(b,c*.72);return a*(1.-.46*b);}',
    // de près, le mur devient flou derrière le poêle : douze points sur un disque, sinon la petite image fait des marches
    'vec2 mot(vec2 u){float l=dela.z;if(l<.35)return textureLod(tMots,u,l).rg;vec2 k=exp2(l)*.85/vec2(textureSize(tMots,0)),m=textureLod(tMots,u,l-.6).rg;for(int i=0;i<12;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.7)/12.)*1.25;m+=textureLod(tMots,u+k*r*vec2(cos(a),sin(a)),max(l-.6,0.)).rg;}return m/13.;}',
    'void main(){vec2 px=v*taille,d=vec2(px.x-pp.x,pp.y-px.y)/cam.w,p=vec2(cam.x,cam.z)+d*(.55-cam.y);',
    ' vec4 I=texture(tMur,vec2((p.x+5.)*.1,(4.2-p.y)/4.2));I*=I;I*=fM;vec3 pl=texture(tPl,p*1.15).rgb,p2=texture(tPl,p.yx*.43+.3).rgb;vec2 g=(pl.rg-.5)+(p2.gr-.5)*.55;',
    // la lumière froide vient de la gauche, la chaude part du poêle et rase le mur
    ' float ba=baie(p);float cf=pow(max(I.r/.60,0.),.72)*(1.+dot(g,vec2(-.34,.20)))*(.50+.34*ba)*(1.-.24*dela.y*ba*min(neige(p,dela.x),1.));',
    ' vec2 r=p-vec2(0.,.56);float l=length(r*vec2(1.,1.12));vec2 dir=r/max(l,.05);float w=max(I.g*lampes.y+I.b*lampes.z+I.a*lampes.w,0.)/.155;',
    ' w=pow(w,.74);w*=1.30/(1.+.30*w);w*=(1.+dot(g,-dir)*mix(.62,.34,smoothstep(.4,2.6,l)));w*=(1.-smoothstep(front.x-front.y*.4,front.x+front.y,l));',
    ' vec2 um=(vec2(repos.x+p.x*repos.z,repos.y+(.62-p.y)*repos.z)+80.)/(front.zw+160.);vec2 b=step(vec2(0.),um)*step(um,vec2(1.));vec2 m=mot(um)*b.x*b.y;',
    // la peinture n'est jamais tout à fait pleine : elle boit un peu dans le grain du mur
    ' float use=smoothstep(.70,.98,p2.b*.55+pl.b*.52);m*=.985-.13*use+.05*(pl.b-.5);',
    ' float rc=mix(1.,.040,m.r)*mix(1.,.950,m.g),rw=mix(1.,.965,m.r)*mix(1.,.030,m.g);vec3 x=FROID*cf*lampes.x*rc+CHAUD*w*rw;',
    ' float n=textureLod(tGrain,px/256.,0.).r+textureLod(tGrain,px.yx/256.+.37,0.).r-1.;o=vec4(ton(x)+n*(2.4/255.),1.);}'
  ].join('\n');

  // tout ce qui est une image calculée posée dans la pièce : sol, tuyau, poêle. Le poêle est rond : il se courbe quand on approche
  var VS_CARTE = TETE + 'in vec2 a;uniform vec4 cadre,cam;uniform vec2 pp,taille;uniform float fond,pied;out vec2 z;void main(){z=mix(cadre.xz,cadre.yw,a);z.y-=pied*(1.-a.y);float y=fond<0.?-sqrt(max(.262*.262-z.x*z.x,0.)):fond;float t=(y+4.2)/4.2,D=y-cam.y;' +
    'vec2 q=vec2(z.x*t-cam.x,-(.62+(z.y-.62)*t-cam.z))*cam.w*2./taille;gl_Position=vec4((pp.x/taille.x*2.-1.)*D+q.x,(1.-pp.y/taille.y*2.)*D-q.y,0.,D);}';
  var FS_CARTE = TETE + TON + [
    'in vec2 z;out vec4 o;uniform sampler2D tL,tT,tL2,tT2;uniform vec4 cadre,cadre2,f,f2,lampes;uniform vec4 gain;uniform float mur,voit;',
    // le bas de l'image du tuyau contient le haut du bouton de chrome : on s'arrête au-dessus et l'on prolonge
    'void main(){vec2 u=vec2((z.x-cadre.x)/(cadre.y-cadre.x),(cadre.w-z.y)/(cadre.w-cadre.z));if(mur<-1.5)u.y=min(u.y,(cadre.w-1.012)/(cadre.w-cadre.z));vec4 L=texture(tL,u),T=texture(tT,u);L*=L*f;',
    // de près, l'image fine de la porte prend la place
    ' if(gain.w>0.){vec2 q=vec2((z.x-cadre2.x)/(cadre2.y-cadre2.x),(cadre2.w-z.y)/(cadre2.w-cadre2.z)),b=smoothstep(vec2(0.),vec2(.04),q)*smoothstep(vec2(0.),vec2(.04),1.-q);float k=b.x*b.y*gain.w;if(k>0.){vec4 M=texture(tL2,q),N=texture(tT2,q);M*=M*f2;L=mix(L,M,k);T=mix(T,N,k);}}',
    ' float A=clamp(T.a*1.01-.005,0.,1.);L/=max(A,.05);A*=voit;vec3 t=T.rgb*T.rgb*2.2;float cf=L.r,w=max(L.g*lampes.y+L.b*lampes.z+L.a*lampes.w,0.);',
    // l'image du poêle emporte un bout de tuyau, qui grossirait avec lui quand on avance : on ne garde que le bouton de chrome, le vrai tuyau passe derrière (la galerie, sur les côtés, reste)
    ' if(mur<0.&&mur>-1.5){float d=z.y>.977?length(z-vec2(0.,.977))-.0158:abs(z.x)-mix(.0062,.0158,smoothstep(.950,.977,z.y));A*=1.-smoothstep(-.001,.002,z.y-.942+1.3*z.x*z.x)*smoothstep(-.0005,.0015,d)*step(abs(z.x),.0625);}',
    // plinthe et parquet : la même loi que le mur, pour qu'ils se rejoignent
    ' if(mur>0.){float k=smoothstep(.066,.074,z.y);float a=pow(cf/.60,.72)*.78,b=pow(w/.155,.74);b*=1.30/(1.+.30*b);float devant=1.-.42*smoothstep(.02,.18,-z.y);cf=mix(cf*.72*devant,a,k);w=mix(w*3.1*devant,b,k);}vec3 x=(FROID*cf*lampes.x*gain.x+CHAUD*w*gain.y)*mix(vec3(1.),t,gain.z);o=vec4(ton(x)*A,A);}'
  ].join('\n');

  // l'intérieur : briques, braises, petites bûches, la bûche ronde et ses étés, les flammes
  var FS_FOYER = TETE + TON + [
    'in vec2 v;out vec4 o;uniform vec2 taille,pp,feuT;uniform vec4 cam,fF,lampes,feuC,bois,vie,lire;uniform sampler2D tF,tFeu,tCer,tGrain,tPl;',
    'float al(vec2 p){return textureLod(tGrain,(floor(p)+.5)/256.,0.).r;}',
    'float br(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(al(i),al(i+vec2(1.,0.)),f.x),mix(al(i+vec2(0.,1.)),al(i+vec2(1.)),f.x),f.y);}',
    'float fbm(vec2 p){return br(p)*.5+br(p*2.03+17.3)*.27+br(p*4.1+5.1)*.15+br(p*8.3+9.7)*.08;}',
    // fissures du charbon : distance au bord de la cellule la plus proche
    'vec2 cel(vec2 p){vec2 n=floor(p),f=p-n;float a=9.,b=9.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(float(i),float(j));vec2 h=vec2(al(n+g),al(n+g+vec2(37.,91.)));vec2 r=g+.12+.76*h-f;float d=dot(r,r);if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(sqrt(b)-sqrt(a),a);}',
    // une petite image de simulation agrandie en lissage cubique : pas de losanges
    'vec2 flamme(vec2 p){vec2 q=clamp(p,vec2(1.),feuT-1.);q-=.5;vec2 i=floor(q),f=q-i;vec2 g=f*f,h=g*f,a=(1.-3.*f+3.*g-h)/6.,b=(4.-6.*g+3.*h)/6.,d=h/6.,e=1.-a-b-d;vec2 s0=a+b,s1=e+d,o0=i-.5+b/s0,o1=i+1.5+d/s1,k=1./vec2(textureSize(tFeu,0)),z=feuC.xy;',
    ' vec2 r=(textureLod(tFeu,(z+vec2(o0.x,o0.y))*k,0.).rg*s0.x+textureLod(tFeu,(z+vec2(o1.x,o0.y))*k,0.).rg*s1.x)*s0.y+(textureLod(tFeu,(z+vec2(o0.x,o1.y))*k,0.).rg*s0.x+textureLod(tFeu,(z+vec2(o1.x,o1.y))*k,0.).rg*s1.x)*s1.y;return r*r;}',
    'vec2 feu(vec2 p){vec2 u=vec2((p.x+.20)/.40,(.80-p.y)/.45);u.y=1.-(1.-u.y)/max(feuC.w,.05);if(u.x<=0.||u.x>=1.||u.y<=0.||u.y>=1.)return vec2(0.);return flamme(u*feuT)*feuC.z*smoothstep(0.,.06,u.x)*(1.-smoothstep(.94,1.,u.x))*smoothstep(0.,.10,u.y);}',
    'vec2 plan0(vec3 p){float t=4.2/(p.y+4.2);return vec2(p.x*t,.62+(p.z-.62)*t);}',
    // au-delà des briques calculées, l'image se replie sur elle-même : le foyer se referme autour de nous, plus sombre
    'vec4 four(vec2 q,float lod){float a=abs(q.x),k=smoothstep(.126,.20,a);q.x+=(q.x<0.?-.007:.007)*(1.-smoothstep(0.,.014,a))*smoothstep(.392,.408,q.y);if(a>.129)q.x=sign(q.x)*max(.258-a,-.129);vec4 F=textureLod(tF,vec2((q.x+.23)/.46,(.775-q.y)/.46),lod);return F*F*fF*(1.-.74*k)*(1.-.62*smoothstep(.19,.31,a));}',
    // la bûche rétrécit : les flammes restent collées à elle
    'vec2 colle(vec2 p){vec2 h=p-vec2(0.,.462);float l=length(h),m=.048*clamp(bois.x+.02,.30,1.),x=max(l-m,0.);return vec2(0.,.462)+h/max(l,1e-4)*(l+(.048-m)*exp(-x/.040));}',
    // quand il n'en reste presque rien, le feu se referme : on prend les flammes du dessus, là où il n'y avait pas de bûche
    'vec2 feux(vec2 p){float n=1.-smoothstep(.06,.40,bois.x);vec2 a=vec2(0.);if(n<1.)a=feu(colle(p));if(n>0.)a=mix(a,feu(vec2(p.x*.86+.012,p.y*.90+.150))*1.25,n);return a;}',
    // de près, la petite image de feu gagne des filets qui montent
    'vec2 filets(vec2 I,vec2 p){float k=vie.z*smoothstep(.385,.460,p.y);if(k<=0.)return I;float n=br(vec2(p.x*150.+3.*sin(p.y*40.-vie.x*3.),p.y*34.-vie.x*7.5))*.6+br(vec2(p.x*330.,p.y*80.-vie.x*13.)+9.)*.4;return I*mix(1.,.30+1.42*smoothstep(.18,.86,n),k);}',
    // une flamme mince tire au rouge, une flamme épaisse au jaune
    'vec3 lueur(float i){float k=smoothstep(0.,.42,i);return vec3(3.1,.98*mix(.52,1.,k),.13*mix(.20,1.,k))*i;}',
    'void main(){vec2 px=v*taille,d=vec2(px.x-pp.x,pp.y-px.y)/cam.w;vec2 e=cam.xz;',
    // le fond du foyer : un demi-cylindre de briques ; plus bas, le lit de braises
    ' float A=1.+d.x*d.x,B=e.x*d.x+cam.y,C=e.x*e.x+cam.y*cam.y-.0424,D=B*B-A*C;float s=(-B+sqrt(max(D,0.)))/A;float s2=d.y<-.0001?(.372-e.y)/d.y:99.;s=min(s,max(s2,.0));vec3 p=vec3(e.x+d.x*s,cam.y+s,e.y+d.y*s);',
        // de près, les côtés du foyer se perdent dans le noir
    ' vec4 F=four(plan0(p),vie.w)*mix(1.,.10+.90*smoothstep(.02,.62,D/A/.0424),vie.z);',
    // les deux petites bûches du bas, dans leur propre plan
    ' {float k=-.133-cam.y;vec2 q=e+d*k;float a=length(q-vec2(-.082,.396))-.0305,b=length(q-vec2(.078,.393))-.0285;float m=(1.-smoothstep(-.0012,.0012,min(a,b)))*step(0.,k);if(m>0.)F=mix(F,four(plan0(vec3(q.x,-.133,q.y)),max(vie.w-2.4,0.)),m);}',
    ' float w=F.g*lampes.y+F.b*lampes.z;vec3 x=FROID*F.r*lampes.x*.62+CHAUD*vec3(1.,.78,.55)*w*.11*(.45+.9*(1.-smoothstep(.40,.62,p.z)))*(1.-.58*vie.z)+BRAISE*F.a*lampes.w*.30*(1.-.35*vie.z);',
    // ---- la bûche ronde
    ' float kb=-.115-cam.y;vec2 q=(e+d*kb-vec2(0.,.462))/.048;float r=length(q),an=atan(q.x,q.y);vec2 tour=q/max(r,.001);float px1=cam.w*.048/max(kb,.02);float pd=px1/max(abs(dFdx(px.x)),.1);float pres=smoothstep(12.,34.,pd);float R=1.+.012*sin(an*2.+1.)+.008*sin(an*5.+2.6)+.030*(br(tour*3.1+20.)-.5)+.022*(br(tour*13.+40.)-.5)*pres;float mb=clamp((R-r)*px1+.5,0.,1.)*bois.w;',
    ' vec2 I=filets(feux(e+d*(-.02-cam.y)),e+d*(-.02-cam.y)),K=feux(e+d*(-.15-cam.y));float av=K.g,ar=I.r;',
    ' if(mb>0.){r/=R;vec2 h=q/R-vec2(.075,-.055)*(1.-r);float u=length(h);float gros=br(q*7.+3.)-.5,fin=clamp(px1/260.,0.,1.);float ro=(u+gros*.016)/.935;float ec=smoothstep(.985,1.004,ro+.02*(br(tour*9.+vec2(r*6.))-.5))*mix(.6,1.,pres);',
    '  vec4 t=textureLod(tCer,vec2(clamp(ro,0.,1.)*.998+.001,.5),0.);',
    // bois de printemps clair et piqué de pores, bois d'été sombre, rayons, traits de scie
    '  float ph=t.r,ete=smoothstep(.30,.96,ph)*(1.-smoothstep(.975,1.,ph)*.55);float po=al(vec2(floor(an*42.*max(ro,.12)*6.),floor(ro*300.)))*step(ph,.36);float ra=br(vec2(an*70.,ro*2.5))-.5;float fb=fbm(q*2.6);',
    '  float bo=.64-.33*ete*fin-.20*fin*smoothstep(.70,.98,po)+.09*ra*fin+.16*(fb-.5);bo*=mix(.66,1.,smoothstep(.34,.60,ro+.10*gros));float sc=sin((q.x*.90+q.y*.43+.05*sin(q.y*3.+1.))*61.+gros*3.);bo*=1.+(.055*sc+.05*(br(vec2(q.x*.9+q.y*.43,q.y*.9-q.x*.43)*vec2(38.,3.))-.5))*fin;',
    // les fentes de séchage : une grande, ouverte jusqu'à l'écorce, et quelques petites parties du cœur ; de loin, un trait garde un pixel de large et pâlit
    '  float fe=0.;for(int i=0;i<6;i++){float n=float(i),c0=n*1.047+.62+.42*sin(n*4.7);float g0=i==0?1.:0.;float da=(abs(mod(an-c0+.055*sin(ro*7.+n*2.)+.02*sin(ro*31.+n)+3.1416,6.2832)-3.1416))*ro;float l=g0>.5?.006+.020*ro:.0085*(1.-smoothstep(.10,.34+.09*sin(n*7.),ro))+.002*(1.-smoothstep(.2,.62+.1*sin(n*3.),ro));float w0=max(l,1.1/pd);fe=max(fe,(1.-smoothstep(w0*.30,w0,da))*step(.0006,l)*l/w0);}fe*=smoothstep(.0,.05,ro);',
    '  float co=mix(.5,br(tour*17.+vec2(r*15.))*.55+br(tour*43.+vec2(r*40.))*.45,pres);bo=mix(bo*(1.-.93*fe),.05+.26*co*co*co+.10*smoothstep(.96,1.,r),ec);',
    // ---- le feu entre par l'écorce et avance cerne par cerne
    '  float rf=bois.x+(.050*(fbm(q*3.6+7.)-.5)+.012*(al(floor(tour*40.+50.))-.5))*smoothstep(-.1,.2,bois.x);float de=ro-rf;float brun=exp(min(de,0.)*19.);bo*=1.-.90*brun;',
    '  vec2 ce=cel(q*vec2(9.,9.)+gros*1.1),c2=cel(q*24.+3.);float va=br(q*3.1+vec2(4.,vie.x*.35)),vb=mix(.5,br(q*9.+vec2(0.,vie.x*.8)),pres);float fis=(1.-smoothstep(.0,.11,ce.x))*(.25+1.1*va)+(1.-smoothstep(.0,.10,c2.x))*.45*vb;float ch=smoothstep(-.004,.004,de);float cendre=smoothstep(.46,.78,fbm(q*6.+11.)+de*.9-.4*fis)*smoothstep(.06,.20,de);',
    '  float f0=de<0.?210.:42.,f1=min(f0,max(1.1*pd,18.));float em=exp(-abs(de)*f1)*pow(f1/f0,.6)*(.35+1.35*vb*va*2.)+ch*exp(-de*8.5)*1.5*fis*(.4+va)+ch*exp(-de*3.0)*.30*fis*vb;em*=bois.y;',
    '  float gris=(.012+.045*ce.y*(1.-fis)+.045*br(q*64.)*br(q*17.+5.))*(1.+cendre*9.);bo=mix(bo,gris,ch);',
    // ce qui a fini de brûler s'effrite et laisse voir le feu derrière
    '  float ef=1.-smoothstep(.17,.30,de+.26*(fbm(q*4.3+2.)-.5)+.07*(.5-ce.y));',
    '  float lu=(lampes.y*(.60-.46*q.x)+lampes.z*(.60+.46*q.x))*(.40-.24*q.y+.26*r*r)+lampes.w*.10*(1.-q.y);lu*=.86+.22*fb;vec3 y=FROID*bo*lampes.x*.25+CHAUD*vec3(1.,.98,.86)*bo*lu*1.12;',
    // la braise éclaire le bois tout proche
    '  y+=CHAUD*bo*bois.y*(1.-ch)*exp(de*11.)*.55*step(rf,1.02);y+=vec3(3.0,.50,.035)*em+vec3(.9,.62,.12)*em*em*.30;y+=CHAUD*(1.-ch)*smoothstep(.955,1.,r)*(ar*.55+av*.3)*.35;mb*=ef;x=mix(x,y,mb);}',
    // les flammes : derrière la bûche, puis devant
    // derrière le texte, elles restent minces, donc rouges, et pas plus claires que la brique : on lit à tout instant de la boucle
    ' float cache=(1.-smoothstep(lire.z,lire.z+lire.w,dot(px,lire.xy)))*(1.-mb)*vie.z;ar*=mix(1.,inversesqrt(1.+ar*ar*180.),cache);av*=mix(1.,inversesqrt(1.+av*av*180.),cache);',
    ' x+=lueur(ar)*(1.-mb)+lueur(av)*(1.-.62*vie.z);float lq=dot(x,vec3(.2126,.7152,.0722))/.13;x*=mix(1.,inversesqrt(1.+lq*lq),cache);',
    ' float n=textureLod(tGrain,px/256.,0.).r+textureLod(tGrain,px.yx/256.+.37,0.).r-1.;o=vec4(ton(x)+n*(2./255.),1.);}'
  ].join('\n');

  // le halo dans l'air, par-dessus tout
  var FS_HALO = TETE + 'in vec2 v;out vec4 o;uniform vec2 taille;uniform vec4 halo;uniform sampler2D tGrain;void main(){vec2 p=(v*taille-halo.xy)/halo.z*vec2(1.,.86);float r=dot(p,p);float n=textureLod(tGrain,v*taille/256.,0.).r-.5;float k=halo.w*(.50*exp(-r*5.)+.30*exp(-r*1.1)+.20*exp(-sqrt(r)*1.5));o=vec4((vec3(1.,.50,.14)*k+n*.006*step(.004,k)),0.);}';
  var VS_PT = TETE + 'in vec4 a;in vec2 b;out vec2 k;uniform vec2 taille;uniform float dpr;void main(){k=b;gl_Position=vec4(a.x/taille.x*2.-1.,1.-a.y/taille.y*2.,0.,1.);gl_PointSize=a.z*dpr;}';
  var FS_PT = TETE + 'in vec2 k;out vec4 o;void main(){vec2 p=gl_PointCoord-.5;float r=dot(p,p)*4.;if(r>1.)discard;float i=exp(-r*8.)+.22*exp(-r*2.2)*(1.-r);o=vec4(mix(vec3(1.,.22,.03),vec3(1.,.74,.34),k.y)*i*k.x,0.);}';

  function ombrier(genre, s) { var x = gl.createShader(genre); gl.shaderSource(x, s); gl.compileShader(x); return x; }
  function programme(vs, fs, att) {
    var p = gl.createProgram(); gl.attachShader(p, ombrier(gl.VERTEX_SHADER, vs)); gl.attachShader(p, ombrier(gl.FRAGMENT_SHADER, fs));
    att.forEach(function (n, i) { gl.bindAttribLocation(p, i, n); }); gl.linkProgram(p); return { p: p, u: null };
  }
  function pretProg(o) {
    if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) throw new Error((gl.getProgramInfoLog(o.p) || '') + (gl.getAttachedShaders(o.p) || []).map(function (x) { return gl.getShaderInfoLog(x); }).join('\n'));
    o.u = {}; for (var i = 0, n = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS); i < n; i++) { var a = gl.getActiveUniform(o.p, i); o.u[a.name] = gl.getUniformLocation(o.p, a.name); }
  }
  var PROGS = ['range', 'mur', 'carte', 'foyer', 'halo', 'points'], NX = 72;
  function ouvre() {
    gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!window.__garder });
    if (!gl) return false;
    P.range = programme(VS, FS_RANGE, ['a']); P.mur = programme(VS, FS_MUR, ['a']); P.carte = programme(VS_CARTE, FS_CARTE, ['a']); P.foyer = programme(VS, FS_FOYER, ['a']); P.halo = programme(VS, FS_HALO, ['a']); P.points = programme(VS_PT, FS_PT, ['a', 'b']);
    P.tri = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, P.tri); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var g = []; for (var i = 0; i <= NX; i++) g.push(i / NX, 0, i / NX, 1);
    P.grille = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, P.grille); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW);
    P.pts = gl.createBuffer(); P.fb = gl.createFramebuffer(); return true;
  }
  function attendProgrammes() {
    var ext = gl.getExtension('KHR_parallel_shader_compile'), n = 0;
    return new Promise(function (oui) { (function voir() { if (ext && n++ < 900 && PROGS.some(function (k) { return !gl.getProgramParameter(P[k].p, ext.COMPLETION_STATUS_KHR); })) return setTimeout(voir, 16); oui(); })(); });
  }

  /* ---- images */
  function charge(nom) {
    var src = (window.IMAGES && window.IMAGES[nom]) || 'img/mur/' + nom + '.webp', o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
    // glissée dans la page (version en un seul fichier), l'image se décode ici : certains cadres refusent fetch
    if (window.createImageBitmap && src.slice(0, 5) === 'data:') { var s = atob(src.slice(src.indexOf(',') + 1)), n = s.length, b = new Uint8Array(n); while (n--) b[n] = s.charCodeAt(n); return createImageBitmap(new Blob([b], { type: 'image/webp' }), o); }
    if (window.createImageBitmap && location.protocol.indexOf('http') === 0) return fetch(src).then(function (r) { if (!r.ok) throw new Error(src); return r.blob(); }).then(function (b) { return createImageBitmap(b, o); });
    return new Promise(function (oui, non) { var i = new Image(); i.onload = function () { oui(i); }; i.onerror = non; i.src = src; });
  }
  function filtre(f, mip, rep) {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  }
  function envoie(img, garde) {
    var x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img); filtre(gl.NEAREST); if (garde) { gl.generateMipmap(gl.TEXTURE_2D); filtre(gl.LINEAR, true, true); } return x;
  }
  function neuve(l, h, mip) { var x = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, mip ? Math.floor(Math.log2(Math.max(l, h))) + 1 : 1, gl.RGBA8, l, h); filtre(gl.LINEAR, mip); return x; }
  function tri() { gl.bindBuffer(gl.ARRAY_BUFFER, P.tri); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
  function range(src, W, H, cible, l, h, cases, mode) {
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);       // une image arrive parfois entre deux dessins : la découpe de l'écran la rognerait
    gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, cible, 0); gl.viewport(0, 0, l, h); gl.useProgram(P.range.p); tri();
    gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, src); gl.uniform1i(P.range.u.s, 9); gl.uniform1i(P.range.u.mode, mode || 0);
    cases.forEach(function (q, i) { gl.uniform4f(P.range.u['c' + i], q[0] / W, q[1] / H, q[2] / W, q[3] / H); }); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, cible); gl.generateMipmap(gl.TEXTURE_2D);
  }
  function libere(k) { if (tex[k]) { gl.deleteTexture(tex[k]); tex[k] = null; } }
  function monte(nom, img) {                                  // quatre lampes, puis la teinte et le contour
    var S = J[nom], l = S.case[0], h = S.case[1], s = envoie(img), q = function (i) { return [(i % S.col) * l, Math.floor(i / S.col) * h, l, h]; };
    libere(nom); tex[nom] = neuve(l, h, true); range(s, img.width, img.height, tex[nom], l, h, [q(0), q(1), q(2), q(3)]);
    if (nom !== 'mur' && nom !== 'foyer') { libere(nom + 'T'); tex[nom + 'T'] = neuve(l, h, true); range(s, img.width, img.height, tex[nom + 'T'], l, h, [q(5), q(4)], 1); }
    gl.deleteTexture(s);
  }
  function monteFeu(i) {                                      // deux gris (derrière, devant la bûche), une case par instant
    var F = J.feu, l = F.case[0], h = F.case[1], col = Math.floor(2048 / l), lig = Math.ceil(F.images / col), s = envoie(i); libere('feu'); tex.feu = neuve(col * l, lig * h); F.colonnes = col;
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindFramebuffer(gl.FRAMEBUFFER, P.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.feu, 0); gl.useProgram(P.range.p); tri(); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, s); gl.uniform1i(P.range.u.s, 9); gl.uniform1i(P.range.u.mode, 2);
    for (var k = 0; k < F.images; k++) {
      var a = 2 * k, b = a + 1; gl.viewport((k % col) * l, Math.floor(k / col) * h, l, h);
      gl.uniform4f(P.range.u.c0, (a % F.col) * l / i.width, Math.floor(a / F.col) * h / i.height, l / i.width, h / i.height); gl.uniform4f(P.range.u.c1, (b % F.col) * l / i.width, Math.floor(b / F.col) * h / i.height, l / i.width, h / i.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(s);
  }
  function grain() {
    var n = 256, a = new Uint8Array(n * n), s = 7; for (var i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s % 256; }
    tex.grain = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, tex.grain); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, a); filtre(gl.LINEAR, false, true);
  }

  /* ---- les étés de la bûche : la largeur d'un cerne suit la pluie de mai à août (etes.js) */
  var ETES = window.ETES || { de: 1983, t: [], pluie: [] }, NB = ETES.t.length, bords = [0];
  (function () { var s = 0, l = ETES.pluie.map(function (p, i) { return (110 + p) * (1 + .5 * Math.exp(-i / 5)); }); l.forEach(function (x) { s += x; }); l.forEach(function (x) { bords.push(bords[bords.length - 1] + x / s); }); })();
  function cernes() {
    var n = 2048, a = new Uint8Array(n * 4), k = 0; for (var i = 0; i < n; i++) { var r = (i + .5) / n; while (k < NB - 1 && r > bords[k + 1]) k++; a[4 * i] = Math.round(255 * (r - bords[k]) / (bords[k + 1] - bords[k])); a[4 * i + 1] = k; a[4 * i + 3] = 255; }
    tex.cernes = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, tex.cernes); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); filtre(gl.NEAREST);
  }

  /* ---- la place des choses : le poêle est la cinquième lettre, son tuyau passe entre la quatrième et la cinquième au-dessus */
  function plan(L) {
    var W = L.boite.clientWidth, Hc = L.boite.clientHeight, H = L.bas || !texteEl ? Hc : texteEl.clientHeight, haut = W / H < .86, o = { W: W, H: H, Hc: Hc, haut: haut, bas: L.bas, mots: [] }, m, Wc, x0, x1, g, h, s;
    var pose = function (t, canal, x, y, l) { o.mots.push({ t: t, canal: canal, x: x, y: y, l: l, h: h, s: s, g: g }); };
    if (!haut) {
      o.ppm = Math.min(.46 * H, W * .34); o.hy = H - (H < 520 ? .27 : .15) * o.ppm; o.ys = o.hy - .62 * o.ppm; o.sw = o.ppm * 4.2 / 4.75; o.yPl = o.ys + (.62 - .097) * o.sw;
      m = Math.max(20, Math.min(84, W * .042)); Wc = Math.min(W - 2 * m, 2.15 * H); x0 = (W - Wc) / 2; x1 = x0 + Wc;
      var bas2 = o.yPl - Math.max(8, .026 * H), t0 = Math.max(58, .112 * H), gl_ = .040 * H; h = L.bas ? Math.min(bas2 - .30 * H, .47 * H) : (bas2 - t0 - gl_) / 2; g = .046 * h;
      var fente = .60 * o.ppm, lib = Wc - fente - 2 * g, wl = lib * 4.12 / 6.0, wr = lib - wl; o.ix = x0 + wl + g + fente / 2; var gp = .0575 * o.ppm + .017 * o.ppm; s = Math.min(.198 * h, wl / 4 * .30);
      if (L.bas) { pose('BONS', 0, x0, bas2 - h, wl); pose('BONJ', 1, x0, bas2 - h, wl); var u = (wr - g) / 2; o.mots.push({ t: 'IR', canal: 0, x: x1 - wr, y: bas2 - h, l: s + g + u, h: h, s: s, g: g }); pose('UR', 1, x1 - wr, bas2 - h, wr); }
      else { pose('DEHO', 0, x0, t0, o.ix - gp - x0); pose('DEDA', 1, x0, t0, o.ix - gp - x0); pose('RS', 0, o.ix + gp, t0, x1 - o.ix - gp); pose('NS', 1, o.ix + gp, t0, x1 - o.ix - gp);
        pose('JANV', 0, x0, bas2 - h, wl); pose('JUIL', 1, x0, bas2 - h, wl); pose('ER', 0, x1 - wr, bas2 - h, wr); pose('ET', 1, x1 - wr, bas2 - h, wr); }
      o.t0 = t0; o.b2 = bas2;
    } else {
      // debout : le tuyau fait la cinquième lettre, le poêle est dessous, la phrase à sa gauche
      m = Math.max(18, W * .05); Wc = Math.min(W - 2 * m, 640); x0 = (W - Wc) / 2; x1 = x0 + Wc; t0 = Math.max(70, .098 * H); g = Math.max(3.5, Wc * .0125);
      o.ppm = Math.min(.42 * H, W * .92); o.hy = H - .15 * o.ppm; o.ys = o.hy - .62 * o.ppm; o.sw = o.ppm * 4.2 / 4.75; o.yPl = o.ys + (.62 - .097) * o.sw;
      gp = .0575 * o.ppm + Math.max(4, g * .95); lib = Wc - 2 * gp; wl = lib * (L.bas ? .555 : 4.12 / 6.0); wr = lib - wl; o.ix = x0 + wl + gp; bas2 = o.hy - 1.02 * o.ppm - Math.max(8, .012 * H); gl_ = .020 * H;
      h = L.bas ? Math.min(bas2 - t0, 3.3 * wl / 4) : (bas2 - t0 - gl_) / 2; s = Math.min(.198 * h, (wl / 4 - g) * .36);
      if (L.bas) { pose('BONS', 0, x0, bas2 - h, wl); pose('BONJ', 1, x0, bas2 - h, wl); pose('OIR', 0, o.ix + gp, bas2 - h, wr); pose('OUR', 1, o.ix + gp, bas2 - h, wr); }
      else { pose('DEHO', 0, x0, t0, wl); pose('DEDA', 1, x0, t0, wl); pose('RS', 0, x1 - wr, t0, wr); pose('NS', 1, x1 - wr, t0, wr); pose('JANV', 0, x0, bas2 - h, wl); pose('JUIL', 1, x0, bas2 - h, wl); pose('ER', 0, x1 - wr, bas2 - h, wr); pose('ET', 1, x1 - wr, bas2 - h, wr); }
      o.t0 = t0; o.b2 = bas2;
    }
    o.x0 = x0; o.x1 = x1; o.h = h;
    // au bout de la descente : la bûche, à droite du texte, ou sous lui au téléphone
    var sousTexte = b1 && haut ? b1.offsetTop + b1.offsetHeight : 0; o.Rb = haut ? Math.min(.47 * W, .27 * H, (H - sousTexte - 8) / 2.12) : Math.min(.43 * H, .25 * W); o.lx = haut ? W * .5 : Math.max(W - x0 - o.Rb * 1.02, W * .64); o.ly = haut ? H - o.Rb * 1.16 : H * .51;
    return o;
  }
  function traces(q) { return window.Lettres.mot(q.t, { l: q.l, h: q.h, s: q.s, t: q.s * .86, g: q.g, vide: 0 }); }
  var mots = document.createElement('canvas');
  function peint(dpr) {
    mots.width = Math.round((c.W + 160) * dpr); mots.height = Math.round((c.Hc + 160) * dpr); var x = mots.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, mots.width, mots.height); x.globalCompositeOperation = 'lighter';
    c.mots.forEach(function (q) { x.fillStyle = q.canal ? '#0f0' : '#f00'; traces(q).forEach(function (e) { x.setTransform(dpr, 0, 0, dpr, (80 + q.x + e.x) * dpr, (80 + q.y) * dpr); x.fill(new Path2D(e.d)); }); });
    libere('mots'); tex.mots = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 9); gl.bindTexture(gl.TEXTURE_2D, tex.mots); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, mots); gl.generateMipmap(gl.TEXTURE_2D); filtre(gl.LINEAR, true);
  }
  // où finit le texte posé sur le feu : à sa droite, ou sous lui au téléphone
  var lire = [1, 0, -1e4, 1];
  function finTexte() {
    if (!b1 || c.bas) return [1, 0, -1e4, 1]; if (c.haut) { var y = b1.offsetTop + b1.offsetHeight; return [0, 1, y, Math.max(90, c.ly - c.Rb - y)]; }
    var g = b1.getBoundingClientRect().left, x = 0; [].forEach.call(b1.querySelectorAll('p,.t'), function (e) { x = Math.max(x, e.getBoundingClientRect().right - g); }); x += b1.offsetLeft; return [1, 0, x, Math.max(c.W * .12, c.lx - c.Rb - x)];
  }
  function regle() {
    c = plan(lieu); var dpr = Math.min(window.devicePixelRatio || 1, dprMax), l = Math.round(c.W * dpr), h = Math.round(c.Hc * dpr); c.dpr = dpr; c.ecran = window.devicePixelRatio || 1;
    if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; } peint(dpr); place(c); lire = finTexte(); image = -1;
  }
  // les textes suivent le même plan que la toile
  function place(o) { var s = lieu.boite.style; s.setProperty('--px0', o.x0 + 'px'); s.setProperty('--px1', o.W - o.x1 + 'px'); s.setProperty('--pl', o.yPl + 'px'); s.setProperty('--b2', o.b2 + 'px'); s.setProperty('--ix', o.ix + 'px'); s.setProperty('--ppm', o.ppm + 'px'); s.setProperty('--lx', o.lx + 'px'); s.setProperty('--ly', o.ly + 'px'); s.setProperty('--rb', o.Rb + 'px'); s.setProperty('--h', o.h + 'px'); }

  /* ---- le temps */
  var borne = function (x) { return Math.min(1, Math.max(0, x)); }, doux = function (a, b, x) { x = borne((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  var ample = function (x) { return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }, mel = function (a, b, x) { return a + (b - a) * x; };
  function allume(oui) { if (feu.oui === oui) return; feu = { oui: oui, t0: T, w0: niv.w, n0: niv.n, b0: niv.b, f0: niv.f }; }
  function lumieres() {
    var t = T - feu.t0;
    if (feu.oui) { niv.w = mel(feu.w0, 1, doux(.10, 2.3, t)); niv.n = mel(feu.n0, .006, doux(.55, 2.6, t)); niv.b = mel(feu.b0, 1, doux(0, 1.6, t)); niv.f = Math.max(feu.f0 > .5 ? feu.f0 * (1 - doux(0, .2, t)) : 0, doux(0, .12, t)); }
    else { niv.w = mel(feu.w0, .0, doux(0, 1.5, t)); niv.n = mel(feu.n0, 1, doux(.25, 1.9, t)); niv.b = mel(feu.b0, .16, doux(0, 3.2, t)); niv.f = (feu.f0 || 0) * (1 - doux(.05, .95, t)); }
  }
  function nImage() {                                         // l'image de feu à montrer
    var F = J.feu, n = Math.floor((T - (feu.oui ? feu.t0 : feu.t0 - 2)) * IPS); if (!feu.oui) n = Math.floor(T * IPS) + F.allume;
    return n < 0 ? 0 : n < F.allume ? n : F.boucle[0] + (n - F.boucle[0]) % F.boucle[1];
  }
  function defile() { if (lieu !== lieux.haut) return 0; var r = sect.getBoundingClientRect(), course = r.height - cadreEl.offsetHeight; return course > 10 ? borne(-r.top / course) : 0; }

  /* ---- l'œil : du fond de la pièce jusqu'au bout de la bûche */
  function oeil(e) {
    var D0 = 4.085, f = c.ppm * 4.2, s0 = f / D0, s1 = c.Rb / .048, s = s0 * Math.pow(s1 / s0, e), D = f / s, z = mel(.62, .466, doux(0, .8, e)), y = -.115 - D;
    var lx0 = c.ix, ly0 = c.ys + (.62 - .462) * s0, k = doux(.0, .92, e), lx = mel(lx0, c.lx, k), ly = mel(ly0, c.ly, k);
    return { x: 0, y: y, z: z, f: f, cx: lx, cy: ly + (.462 - z) * s, s: s };
  }

  function commun(p, O) { var u = p.u; gl.useProgram(p.p); gl.uniform2f(u.taille, c.W, c.Hc); if (u.pp) gl.uniform2f(u.pp, O.cx, O.cy); if (u.cam) gl.uniform4f(u.cam, O.x, O.y, O.z, O.f); return u; }
  function met(u, i, nom, t) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t || tex.grain); gl.uniform1i(u[nom], i); }
  function forces(k) { var f = J[k].forces; return [f.froid, f.gauche, f.droite, f.quatre]; }
  function carte(nom, O, fond, L, gc, gw, teinte, mur, fin, voit) {
    var u = commun(P.carte, O), k = J[nom].cadre; met(u, 0, 'tL', tex[nom]); met(u, 1, 'tT', tex[nom + 'T']); met(u, 2, 'tL2', fin ? tex.porte : null); met(u, 3, 'tT2', fin ? tex.porteT : null);
    gl.uniform4fv(u.cadre, k); gl.uniform4fv(u.f, forces(nom)); gl.uniform4fv(u.lampes, L); gl.uniform4f(u.gain, gc, gw, teinte, fin || 0); gl.uniform1f(u.fond, fond); gl.uniform1f(u.mur, nom === 'poele' ? -1 : nom === 'tuyau' ? -2 : mur || 0); gl.uniform1f(u.pied, mur ? 1 : nom === 'tuyau' ? .10 : 0); gl.uniform1f(u.voit, voit === undefined ? 1 : voit); if (fin) { gl.uniform4fv(u.cadre2, J.porte.cadre); gl.uniform4fv(u.f2, forces('porte')); }
    gl.bindBuffer(gl.ARRAY_BUFFER, P.grille); gl.enableVertexAttribArray(0); gl.disableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 2 * (NX + 1));
  }

  function dessine() {
    if (!prete || perdue) return;
    lumieres(); var F = J.feu, i = nImage(), Lx = F.lumiere[i], t = T - feu.t0, dpr = c.dpr, e = fig.e, O = oeil(e);
    if (i !== image) { var a = i < F.allume ? .5 : .24; lum[0] += ((Lx[0] + .5 * Lx[1]) / 1.5 - lum[0]) * a; lum[1] += ((Lx[2] + .5 * Lx[1]) / 1.5 - lum[1]) * a; image = i; }
    // la lumière suit les flammes, sans clignoter ; les braises respirent
    var vie = 1 - fig.m, chaud = niv.w * vie, g = Math.pow(Math.max(lum[0], 0), .62) * chaud, d = Math.pow(Math.max(lum[1], 0), .62) * chaud, resp = .90 + .07 * Math.sin(T * 1.7) + .04 * Math.sin(T * 4.1 + 1), b = niv.b * resp * (1 - fig.r), r = (g + d) * .5;
    var L = [Math.max(niv.n, fig.g), g, d, r], u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, toile.width, toile.height); gl.disable(gl.BLEND); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, toile.width, toile.height);
    var zP = O.f / (-.24 - O.y), dehors = O.y < -.30;         // la porte est à 24 cm devant l'axe
    var dw = .240 * O.f / Math.sqrt(Math.max(O.y * O.y - .0605, .002)), bx0 = O.cx - dw, bx1 = O.cx + dw, by0 = O.cy - (.79 - O.z) * zP, by1 = O.cy - (.30 - O.z) * zP, plein = !dehors || (bx0 < 0 && bx1 > c.W && by0 < 0 && by1 > c.Hc);
    if (dehors) {
      u = commun(P.mur, O); met(u, 0, 'tMur', tex.mur); met(u, 1, 'tPl', tex.platre); met(u, 2, 'tMots', tex.mots); met(u, 3, 'tGrain', tex.grain);
      gl.uniform4fv(u.fM, forces('mur')); gl.uniform4fv(u.lampes, L); gl.uniform4f(u.repos, c.ix, c.ys, c.sw, 0); var av = feu.oui ? .25 + 5.2 * doux(.05, 2.5, t) : 6; gl.uniform4f(u.front, av, .75, c.W, c.Hc); gl.uniform3f(u.dela, T, doux(.2, .7, niv.n), 4.2 * doux(.02, .45, e)); tri(); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      var sol = tex['sol-haut'] && (c.haut || !tex.sol) ? 'sol-haut' : 'sol'; carte(sol, O, 0, L, 1, 1, .85, 1); carte('tuyau', O, .365, [L[0], g, d, r], 2.1, .95, .9);
    }
    // l'intérieur, seulement là où la porte le laisse voir
    if (!plein) { var sx = Math.max(0, Math.floor(bx0 * dpr)), sy = Math.max(0, Math.floor((c.Hc - by1) * dpr)); gl.scissor(sx, sy, Math.max(1, Math.min(toile.width - sx, Math.ceil((bx1 - bx0) * dpr))), Math.max(1, Math.min(toile.height - sy, Math.ceil((by1 - by0) * dpr)))); }
    gl.disable(gl.BLEND); u = commun(P.foyer, O); met(u, 0, 'tF', tex.foyer); met(u, 1, 'tFeu', tex.feu); met(u, 2, 'tCer', tex.cernes); met(u, 3, 'tGrain', tex.grain);
    gl.uniform4fv(u.fF, forces('foyer')); gl.uniform4f(u.lampes, L[0], g, d, b); var ff = F.force * 58 * niv.f * vie; gl.uniform4f(u.feuC, (i % F.colonnes) * F.case[0], Math.floor(i / F.colonnes) * F.case[1], ff, .35 + .65 * niv.f * vie); gl.uniform2f(u.feuT, F.case[0], F.case[1]);
    gl.uniform4f(u.bois, fig.rf === undefined ? 1.12 : fig.rf, niv.b * (1 - fig.r), 0, 1); gl.uniform4f(u.vie, T, 0, doux(.55, 1, e), 3.4 * doux(.35, 1, e)); gl.uniform4fv(u.lire, lire); tri(); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.scissor(0, 0, toile.width, toile.height); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    var voit = 1 - doux(.80, .95, e); if (O.y < -.27 && voit > 0) carte('poele', O, -1, [L[0], g, d, r], 2.1, .95, .9, 0, ok.porte ? doux(.06, .16, e) : 0, voit);
    // l'air devant la vitre prend un peu de lumière
    gl.blendFunc(gl.ONE, gl.ONE); u = commun(P.halo, O); met(u, 0, 'tGrain', tex.grain); gl.uniform4f(u.halo, O.cx, O.cy - (.545 - O.z) * O.f / (-.24 - Math.min(O.y, -.6)), c.ppm * .62 * Math.min(O.s / c.ppm, 3), .20 * r * (.75 + .25 * resp) * (1 - .75 * doux(.3, .9, e))); tri(); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (etincelles.length) points(O); gl.disable(gl.BLEND);
  }
  function points(O) {
    var a = new Float32Array(etincelles.length * 6);
    etincelles.forEach(function (q, i) { var D = q.y - O.y, k = O.f / Math.max(D, .03), v = q.v / q.d; a.set([O.cx + (q.x - O.x) * k, O.cy - (q.z - O.z) * k, Math.min(q.r * k * .0052 + 1.4, 26), 0, D < .04 ? 0 : Math.min(1, v * 7) * Math.pow(1 - v, 1.3) * 1.5 * (dedansPorte(q, O) ? 1 : 0), 1 - v], i * 6); });
    gl.useProgram(P.points.p); gl.bindBuffer(gl.ARRAY_BUFFER, P.pts); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
    gl.uniform2f(P.points.u.taille, c.W, c.Hc); gl.uniform1f(P.points.u.dpr, c.dpr); gl.drawArrays(gl.POINTS, 0, etincelles.length);
  }
  // une étincelle ne se voit qu'à travers une vitre
  var PANS = [[-60, 25.5], [-30, 26.5], [0, 27.5], [30, 26.5], [60, 25.5]];
  function dedansPorte(q, O) {
    if (O.y > -.30) return true; var k = (-.24 - O.y) / (q.y - O.y), x = O.x + (q.x - O.x) * k, z = O.z + (q.z - O.z) * k; if (Math.abs(x) > .235 || z < .392 || z > .70) return false;
    var th = Math.asin(x / .24) * 180 / Math.PI; return PANS.some(function (p) { var w = p[1] / 2 * .92, u = Math.abs(th - p[0]) / w; return u < 1 && z < .70 - .055 * (1 - Math.sqrt(1 - u * u)); });
  }
  function crache(n, x, z, v) { for (var i = 0; i < n && etincelles.length < 90; i++) etincelles.push({ x: x + (Math.random() - .5) * .14, y: -.13 + Math.random() * .1, z: z + Math.random() * .05, vx: (Math.random() - .5) * .16, vz: v * (.5 + Math.random() * .8), v: 0, d: .4 + Math.random() * .9, r: .4 + Math.random() * .8, f: Math.random() * 6 }); }

  /* ---- la boucle */
  function pas(ms) {
    boucle = 0; var ecart = dernier ? ms - dernier : 0, dt = Math.min(ecart / 1000, lourd || lent > 3 ? .25 : .05); dernier = ms;
    // une image en retard s'oublie, une série non : la toile perd alors en finesse, par paliers, et l'image est refaite aussitôt
    if (ecart > 45) lent++; else if (lent > 0) lent = Math.max(0, lent - .05);
    var mini = c.ecran > 1.5 ? 1 : .8; if (lent >= 9 && c.dpr > mini) { dprMax = Math.max(mini, c.dpr * .7); lent = 0; lourd = true; regle(); }
    avance(dt); suit(); dessine();
    if (visible && !document.hidden) boucle = requestAnimationFrame(pas); else dernier = 0;
  }
  function avance(dt) {
    var av = T; T += dt; scenario(av);
    etincelles = etincelles.filter(function (q) { q.v += dt; q.f += dt * 7; q.vz += (.42 - q.vz) * dt * 1.2; q.x += (q.vx + Math.sin(q.f) * .05) * dt; q.z += q.vz * dt; return q.v < q.d; });
    if (feu.oui && T - feu.t0 > 1.4 && Math.random() < dt * 2.2) crache(1, 0, .42, .5);
  }
  // l'arrivée en haut ; en bas, le feu qui baisse
  var arrive = false, prises = { haut: true };
  function scenario(av) {
    if (lieu === lieux.haut) { if (!arrive && T >= PRISE) { arrive = true; prend(true); } }
    else if (feu.oui && T - feu.t0 > dureeBas) { dureeBas = 1e9; allume(false); dit(false); }
  }
  var dureeBas = 1e9;
  function prend(oui) { allume(oui); if (oui) { lum = [0, 0]; image = -1; crache(16, 0, .40, .55); } dit(oui); }
  function dit(oui) { R.classList.toggle('au-feu', oui); R.dispatchEvent(new CustomEvent('feu', { detail: { oui: oui, bas: lieu === lieux.bas, partout: general } })); }
  function lance() { if (!boucle && prete && !perdue && !fige) { dernier = 0; boucle = requestAnimationFrame(pas); } }

  /* ---- ce qui dépend du défilement */
  var elA = document.getElementById('annee'), elL = document.getElementById('annee-lue'), elD = document.getElementById('degres'), texteBuche = sect.querySelector('.buche'), b1 = sect.querySelector('.b1'), b2 = sect.querySelector('.b2'), texteDit = sect.querySelector('.dit'), annee = 0;
  function suit() { var p = aPlat ? 0 : defile(); if (p !== fig.p) pose(p); }
  function voit(e, o) { if (e) { e.style.opacity = o.toFixed(3); e.style.visibility = o < .01 ? 'hidden' : 'visible'; } }
  function pose(p) {
    fig.p = p; fig.e = ample(borne((p - .012) / .262)); var b = borne((p - .31) / .56);
    // à la fin le feu meurt, les braises s'éteignent, et la lumière de la rue revient
    fig.m = doux(.895, .97, p); fig.r = doux(.90, .995, p); fig.g = .62 * doux(.93, 1, p);
    // les étés brûlent à vitesse égale, qu'ils aient été secs ou pluvieux
    var x = NB * (1 - b), k = Math.min(NB - 1, Math.max(0, Math.ceil(x) - 1)); fig.b = b; fig.rf = b <= 0 ? mel(1.12, 1, doux(.21, .31, p)) : bords[k] + (bords[k + 1] - bords[k]) * borne(x - k); if (b >= 1) fig.rf = -.5 * doux(.87, .95, p);
    var n = ETES.de + k; if (n !== annee) { if (annee && boucle && Math.abs(n - annee) < 6) crache(3, 0, .43 + .04 * (fig.rf || 0), .5); annee = n; if (elA) chiffres(n); if (elL) elL.textContent = n; if (elD) elD.textContent = ETES.t[k].toFixed(1).replace('.', ','); }
    if (!aPlat) { voit(texteDit, 1 - doux(.0, .06, p)); voit(texteBuche, doux(.20, .29, p)); voit(b1, 1 - doux(.865, .89, p)); voit(b2, doux(.895, .925, p)); }
    sect.style.setProperty('--b', b); R.classList.toggle('loin', p > .02);
    var O = oeil(fig.e), d = p > .05 && (O.y > -.30 || O.cx - .236 * O.f / Math.sqrt(O.y * O.y - .0686) < c.x0 - 6);   // le premier montant de la vitre a passé le nom, en haut à gauche
    R.classList.toggle('approche', p > .035 && !d);
    if (d !== R.classList.contains('dans-le-feu')) { R.classList.toggle('dans-le-feu', d); dispatchEvent(new Event('scroll')); }
  }
  // l'année, dans les mêmes lettres que le mur ; le 9 est un 6 tourné d'un demi-tour
  function chiffres(n) {
    var h = 100, l = 56, g = 8, s = 16, t = 14, d = String(n).split('');
    elA.setAttribute('viewBox', '0 0 ' + (d.length * (l + g) - g) + ' ' + h);
    elA.innerHTML = d.map(function (c, i) { var w = c === '1' ? l * .60 : l, x = i * (l + g) + (l - w) / 2; return '<path transform="translate(' + x + ' 0)' + (c === '9' ? ' rotate(180 ' + w / 2 + ' ' + h / 2 + ')' : '') + '" d="' + window.Lettres.lettre(c === '9' ? '6' : c, w, h, s, t) + '"/>'; }).join('');
  }

  /* ---- la toile change de place quand on arrive en bas, et revient quand on remonte */
  function va(q) {
    if (lieu === q || !prete || perdue || !q.boite) return; lieu = q; q.boite.insertBefore(toile, q.boite.querySelector('.texte,.adieu')); R.classList.toggle('toile-bas', q === lieux.bas); etincelles = []; regle(); fig.p = -1;
    if (q === lieux.bas) { arrive = true; pose0(); feu = { oui: true, t0: T - 9, w0: 1, n0: .05, b0: 1, f0: 1 }; lum = [1, 1]; dureeBas = calme.matches ? 1e9 : 9 + 3.2; if (!general) eteint(); dit(general); } else { suit(); if (general) { feu = { oui: true, t0: T - 9, w0: 1, n0: .05, b0: 1, f0: 1 }; lum = [1, 1]; } else eteint(); dit(general); }
    dessine(); if (!calme.matches) lance();
  }
  // éteint depuis longtemps : la lumière de la rue, quelques braises
  var general = true;
  function eteint() { feu = { oui: false, t0: T - 9, w0: 0, n0: 1, b0: .16, f0: 0 }; lum = [0, 0]; dureeBas = 1e9; }
  function pose0() { fig = { p: 0, e: 0, b: 0, m: 0, r: 0, g: 0, rf: 1.04 }; }
  function pose1() { if (aPlat) return; aPlat = true; R.classList.add('a-plat'); var t = sect.querySelector('.buche'); if (t) { t.removeAttribute('style'); [].forEach.call(t.children, function (x) { x.removeAttribute('style'); }); sect.appendChild(t); } if (elA && !annee) { annee = ETES.de + NB - 1; chiffres(annee); } }
  function secours(e) { pose1(); if (e && window.console) console.warn('mur :', e); R.classList.add('sans-toile'); R.classList.remove('toile-prete'); dessinSecours(lieux.haut); dessinSecours(lieux.bas); setTimeout(function () { dit(general); }, calme.matches ? 0 : 700); }

  /* ---- la même composition en SVG et en images, visible avant la toile, et à sa place si elle manque */
  function dessinSecours(L) {
    var b = L && L.boite, s = b && b.querySelector('.lettres'); if (!s) return; var garde = lieu; lieu = L; var o = plan(L); place(o); lieu = garde;
    s.setAttribute('viewBox', '0 0 ' + o.W + ' ' + o.Hc); s.innerHTML = [0, 1].map(function (k) { return '<g class="encre' + k + '">' + o.mots.filter(function (q) { return q.canal === k; }).map(function (q) { return traces(q).map(function (e) { return '<path transform="translate(' + (q.x + e.x).toFixed(1) + ' ' + q.y.toFixed(1) + ')" d="' + e.d + '"/>'; }).join(''); }).join('') + '</g>'; }).join('');
    // les images de secours, à la place exacte de la toile ; en attendant la toile, le poêle froid seulement
    var c = b.querySelector('.secours'), seules = R.classList.contains('sans-toile'); if (!c || !(seules || (!prete && L === lieux.haut))) return;
    var im = function (n, x0, x1, z0, z1, k) { return '<img class="' + k + '" alt="" src="' + ((window.IMAGES && window.IMAGES['pieces/' + n]) || 'img/pieces/' + n + '.webp') + '" style="left:' + (o.ix + x0 * o.ppm).toFixed(1) + 'px;top:' + (o.hy - z1 * o.ppm).toFixed(1) + 'px;width:' + ((x1 - x0) * o.ppm).toFixed(1) + 'px;height:' + ((z1 - z0) * o.ppm).toFixed(1) + 'px">'; };
    c.innerHTML = (seules ? ['froid', 'chaud'] : ['froid']).map(function (t, k) { var q = k ? 'c' : 'f'; return '<i class="bas ' + q + '" style="top:' + (o.hy - .16 * o.ppm).toFixed(1) + 'px;height:' + (.32 * o.ppm).toFixed(1) + 'px;background-image:url(' + ((window.IMAGES && window.IMAGES['pieces/bas-' + t]) || 'img/pieces/bas-' + t + '.webp') + ')"></i>' + im('tuyau-' + t, -.12, .12, .89, 3.29, q + ' suite') + im('tuyau-' + t, -.12, .12, .98, 3.38, q) + im('rond-' + t, -.36, .36, -.06, 1.06, q); }).join('');
  }

  // un écran debout ne montre que le sol au pied du poêle : une image plus fine, plus étroite
  function solVoulu() { return texteEl && texteEl.clientWidth / texteEl.clientHeight < .86 ? 'sol-haut' : 'sol'; }
  var solMis = 'sol';
  function installe(r) { ['mur', 'poele', 'foyer', solMis, 'tuyau'].forEach(function (k, i) { monte(k, r[i]); }); monteFeu(r[5]); tex.platre = envoie(r[6], true); }
  function premieres() { solMis = solVoulu(); return Promise.all(['mur', 'poele', 'foyer', solMis, 'tuyau', 'feu', 'platre'].map(charge)); }
  function autreSol() { var k = solVoulu(); if (tex[k] || autreSol[k]) return; autreSol[k] = true; charge(k).then(function (i) { if (perdue) return; monte(k, i); if (!boucle) dessine(); }).catch(function () {}); }
  function suite() { return charge('porte').then(function (i) { if (perdue) return; monte('porte', i); ok.porte = true; if (!boucle) dessine(); }); }
  function demarre() {
    if (calme.matches) pose1();
    J = window.SCENE; dessinSecours(lieux.haut); dessinSecours(lieux.bas);
    if (new URLSearchParams(location.search).has('sansgl')) return secours();
    try { if (!ouvre()) return secours(); } catch (e) { return secours(e); }
    Promise.all([premieres(), attendProgrammes()]).then(function (r) {
      PROGS.forEach(function (k) { pretProg(P[k]); }); grain(); cernes(); installe(r[0]); regle(); prete = true; fig.p = -1; suit();
      // on dessine d'abord chaque moment une fois, derrière l'image d'attente
      T = 4; feu = { oui: true, t0: 1, w0: 0, n0: 1, b0: 0, f0: 0 }; dessine(); T = 0; feu = { oui: false, t0: -9, w0: 0, n0: 1, b0: 0, f0: 0 }; lum = [0, 0]; image = -1;
      if (calme.matches || scrollY > innerHeight * .5) { arrive = true; T = 9; feu = { oui: true, t0: 0, w0: 0, n0: 1, b0: 0, f0: 0 }; lum = [1, 1]; dit(true); }
      dessine(); R.classList.add('toile-prete'); if (!calme.matches) lance(); regarde();
      if (window.__quandPrete) window.__quandPrete();
      setTimeout(function () { suite().catch(function () {}); }, calme.matches ? 0 : 1500);
    }).catch(secours);
  }

  var reveil = 0;
  addEventListener('resize', function () {
    cancelAnimationFrame(reveil); reveil = requestAnimationFrame(function () {
      dessinSecours(lieux.haut); dessinSecours(lieux.bas); if (!prete || perdue) return;
      if (lieu.boite.clientWidth === c.W && lieu.boite.clientHeight === c.Hc && (lieu.bas || !texteEl || texteEl.clientHeight === c.H) && (window.devicePixelRatio || 1) === c.ecran) return;      // la barre du téléphone qui se replie ne change rien
      regle(); if (lieu === lieux.haut) { fig.p = -1; suit(); } dessine(); autreSol();
    });
  });
  addEventListener('scroll', function () { if (prete && !boucle && visible && !calme.matches) lance(); }, { passive: true });
  var vuHaut = true, presBas = false, fige = false;
  function regarde() { if (fige) return; if (presBas && !vuHaut) va(lieux.bas); else if (vuHaut) va(lieux.haut); visible = lieu === lieux.bas ? presBas : vuHaut; if (visible && !calme.matches) lance(); }
  // « root: document » : sans lui, un cadre fermé ignore la marge
  function guette(el, f, marge) { var g = function (e) { f(e[e.length - 1].isIntersecting); }, o; try { o = new IntersectionObserver(g, { root: document, rootMargin: marge }); } catch (e) { o = new IntersectionObserver(g, { rootMargin: marge }); } o.observe(el); }
  guette(cadreEl, function (vu) { vuHaut = vu; regarde(); }, '40px'); if (finEl) guette(finEl, function (vu) { presBas = vu; regarde(); }, '160px 0px');
  document.addEventListener('visibilitychange', function () { if (!document.hidden && visible && !calme.matches) lance(); });
  toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); perdue = true; cancelAnimationFrame(boucle); boucle = 0; secours(); });
  toile.addEventListener('webglcontextrestored', function () {
    tex = {}; P = {}; ok.porte = false; if (!ouvre()) return;
    Promise.all([premieres(), attendProgrammes()]).then(function (r) { PROGS.forEach(function (k) { pretProg(P[k]); }); perdue = false; grain(); cernes(); installe(r[0]); regle(); fig.p = -1; suit(); dessine(); R.classList.remove('sans-toile'); R.classList.add('toile-prete'); if (!calme.matches) lance(); return suite(); }).catch(secours);
  });

  /* ---- ce que la page peut demander au feu ; et de quoi le photographier à un instant choisi */
  window.Mur = {
    feu: function (oui) { if (oui === undefined) return feu.oui; if (lieu === lieux.haut) arrive = true; if (oui === feu.oui) return; dureeBas = oui && lieu === lieux.bas ? 14 : 1e9; prend(oui); if (calme.matches) { T += 9; dessine(); } else lance(); },
    // l'interrupteur de l'en-tête : vaut pour toute la page, même quand la toile est ailleurs
    tout: function (oui) { general = oui; if (prete && visible) window.Mur.feu(oui); else { arrive = true; if (oui) feu = { oui: true, t0: T - 9, w0: 1, n0: .05, b0: 1, f0: 1 }; else eteint(); R.classList.toggle('au-feu', oui); } if (!prete) R.classList.toggle('au-feu', oui); },
    prete: function () { return prete; }, c: function () { return c; }, lignes: function () { return c.mots; }, etat: function () { return { T: T, niv: niv, fig: fig, feu: feu, ok: ok, dpr: c.dpr, boucle: !!boucle }; },
    fige: function (oui) { fige = oui; cancelAnimationFrame(boucle); boucle = 0; if (!oui) lance(); },
    // avance l'horloge à la main (film, essais) : dt en secondes, n fois
    avance: function (dt, n) { for (var i = 0; i < (n || 1); i++) avance(dt); suit(); dessine(); },
    // montre l'instant t de l'arrivée, à la hauteur p du défilement
    montre: function (t, p) { fige = true; cancelAnimationFrame(boucle); boucle = 0; T = 0; arrive = false; etincelles = []; feu = { oui: false, t0: -9, w0: 0, n0: 1, b0: 0, f0: 0 }; lum = [0, 0]; image = -1; for (var i = 0; i < Math.round(t * 30); i++) { avance(1 / 30); lumieres(); var j = nImage(), X = J.feu.lumiere[j]; if (j !== image) { lum[0] += ((X[0] + .5 * X[1]) / 1.5 - lum[0]) * .3; lum[1] += ((X[2] + .5 * X[1]) / 1.5 - lum[1]) * .3; image = j; } } if (p !== undefined) pose(p); dessine(); },
    bas: function (t) { fige = true; va(lieux.bas); cancelAnimationFrame(boucle); boucle = 0; for (var i = 0; i < Math.round((t || 0) * 30); i++) { avance(1 / 30); lumieres(); } dessine(); },
    dpr: function (d) { dprMax = d; regle(); dessine(); }
  };
  demarre();
})();
