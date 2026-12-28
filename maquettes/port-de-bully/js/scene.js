/* La maquette : un carton, le vrai relief du port en feuilles empilées, le lac, les bateaux.
   WebGL 2 sans bibliothèque. Unités : le mètre vrai. x vers l'est, y vers le nord, z = altitude. */
(function () {
  "use strict";
  var FONDZ = 298;
  var TETE = "#version 300 es\nprecision highp float;precision highp int;precision highp sampler2DShadow;\n";
  var LUM = [
    "uniform vec3 uSol,uCSol,uCCiel,uCReb;uniform float uOuv,uNiv,uT,uNuit,uBord;uniform vec4 uBoite;uniform highp sampler2DShadow uOmbre;uniform mat4 uMO;uniform vec4 uLampe[4];uniform vec3 uOeil;",
    "float ombre(vec3 p){vec4 q=uMO*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<.002||s.x>.998||s.y<.002||s.y>.998||s.z>1.)return 1.;",
    "float a=6.2832*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));vec2 r=vec2(cos(a),sin(a))*.00062,t=vec2(-r.y,r.x);float o=0.;",
    "o+=texture(uOmbre,vec3(s.xy+r,s.z));o+=texture(uOmbre,vec3(s.xy-r,s.z));o+=texture(uOmbre,vec3(s.xy+t,s.z));o+=texture(uOmbre,vec3(s.xy-t,s.z));o+=texture(uOmbre,vec3(s.xy+(r+t)*.42,s.z));o+=texture(uOmbre,vec3(s.xy-(r+t)*.42,s.z));return o/6.;}",
    "float jour(vec3 p){float h=max(uBord-p.z,0.);h*=h;vec4 d=max(vec4(p.x-uBoite.x,uBoite.z-p.x,p.y-uBoite.y,uBoite.w-p.y),.5);d*=d;vec4 v=d/(d+h);return dot(v,vec4(.25));}",
    "vec3 lampes(vec3 p,vec3 n){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec3 d=uLampe[i].xyz-p;float r=dot(d,d);float k=max(dot(n,d)/sqrt(r+.01),0.)*.75+.25;c+=k*uLampe[i].w/(1.+r*.06);}return c*vec3(1.,.55,.20);}",
    "vec3 eclaire(vec3 alb,vec3 n,float ao,vec3 p){float l=max(dot(n,uSol),0.);float s=l>0.?ombre(p+n*.5):0.;float j=jour(p);",
    "vec3 a=uCCiel*(n.z*.5+.5)*mix(.30,1.,j)*uOuv+uCReb*(1.-n.z*.45)*(.35+.65*uOuv);return alb*(uCSol*l*s+a*ao+(uNuit>0.?lampes(p,n)*uNuit*ao:vec3(0.)));}",
    "vec3 dehors(vec3 alb,vec3 n,float ao,vec3 p){float l=max(dot(n,uSol),0.);float s=l>0.?ombre(p+n*.5):0.;return alb*(uCSol*l*s+(uCCiel*(n.z*.35+.65)+uCReb*(1.-n.z*.45))*ao+(uNuit>0.?lampes(p,n)*uNuit*ao:vec3(0.)));}",
    "vec3 sortie(vec3 c){c=max(c,0.);c=c*(1.+c*.12)/(1.+c*.32);return pow(c,vec3(.4545));}"
  ].join("\n");
  var CARTON = [
    "uniform sampler2D uKraft;",
    "vec3 kraft(vec2 p){float a=texture(uKraft,p*.0137).r-.5,b=texture(uKraft,p.yx*.0031+.37).r-.5,d=texture(uKraft,p*.041+.13).r-.5;float g=texture(uKraft,p*.00071+.6).r-.5;return vec3(.590,.372,.194)*(1.+.55*a+.20*b+.24*d+.35*g)*vec3(1.,1.-.03*a,1.-.10*a);}"
  ].join("\n");
  var SOUSEAU = [
    "vec3 sousEau(vec3 c,vec3 p){float d=uNiv-p.z;if(d<=0.)return c;vec3 v=normalize(uOeil-p);float L=d/max(abs(v.z),.16)+d*.9;",
    "vec3 T=exp(-vec3(.250,.078,.098)*L);float l=.25*uOuv+.75*dot(uCSol,vec3(.33))*.42;return c*T+vec3(.006,.072,.080)*l*(1.-T);}"
  ].join("\n");
  var S = {};
  S.feuilleV = TETE + "layout(location=0)in vec3 aP;layout(location=1)in vec4 aS;layout(location=2)in vec2 aN;uniform mat4 uMVP;uniform float uNiv,uT;out vec3 vP;out vec4 vS;out vec2 vN;\n" +
    "void main(){vec3 p=aP;vP=p;vS=aS;vN=aN;float d=uNiv-p.z;if(d>0.){d=min(d,9.);p.xy+=vec2(sin(uT*1.1+p.y*.21+p.x*.07),cos(uT*.9+p.x*.19))*.055*d;p.z=uNiv-d*.75-(uNiv-aP.z-d);}gl_Position=uMVP*vec4(p,1.);}";
  S.feuilleF = TETE + LUM + CARTON + SOUSEAU + "in vec3 vP;in vec4 vS;in vec2 vN;uniform sampler2D uSolTex;uniform float uMir;out vec4 o;\n" +
    "void main(){if(vP.x<uBoite.x||vP.x>uBoite.z||vP.y<uBoite.y||vP.y>uBoite.w)discard;if(uMir>.5&&vP.z<uNiv-.05)discard;vec3 n;vec3 c=kraft(vP.xy);float ao;vec2 q=vec2(vP.x/560.,-vP.y/520.);\n" +
    "if(vS.w<.5){n=vec3(0.,0.,1.);vec4 t=texture(uSolTex,q);ao=t.r;c*=1.+.05*sin(vP.z*7.);c=mix(c,vec3(.86,.83,.76),smoothstep(.25,.75,t.g)*.86);c=mix(c,c*vec3(.80,.90,.74),t.b*.40);}\n" +
    "else{n=vec3(vN,0.);ao=texture(uSolTex,q+vec2(vN.x/560.,-vN.y/520.)*.9).r*(.62+.30*vS.y);c*=.94;if(vS.z>1.5){float per=vS.x/(vS.z*1.9);float w=fwidth(per);float y=vS.y;float e=.5+.36*sin(per*6.2832);float dd=abs(y-e)/(1.+1.2*abs(cos(per*6.2832)));float li=(1.-smoothstep(.07,.13,dd));li=max(li,step(y,.13)+step(.87,y));float moy=.66;li=mix(li,moy,smoothstep(.18,.5,w));c*=mix(.27,1.05,li);}else c*=vec3(.86,.84,.82);}\n" +
    "float mou=(1.-smoothstep(315.2,315.75,vP.z))*step(uNiv-.02,vP.z);c*=mix(vec3(1.),vec3(.60,.57,.55),mou*(vS.w<.5?1.:.9));\n" +
    "vec3 k=eclaire(c,n,ao,vP);if(vP.z<uNiv){float d=uNiv-vP.z;vec2 u=vP.xy*.33;float w1=sin(u.x*1.7+uT*1.3+sin(u.y*1.3-uT*.7)*1.4),w2=sin(u.y*2.1-uT*1.1+sin(u.x*1.1+uT*.9)*1.5);float ca=pow(1.-abs(w1*w2),6.);k*=1.+ca*.9*exp(-d*.22)*uOuv*(1.-uNuit);}\n" +
    "o=vec4(sortie(sousEau(k,vP)),1.);}";
  S.objetV = TETE + "layout(location=0)in vec3 aP;layout(location=1)in vec2 aAM;layout(location=2)in vec3 aN;layout(location=3)in vec3 aC;layout(location=4)in vec4 iP;layout(location=5)in vec4 iA;layout(location=6)in vec4 iT1;layout(location=7)in vec3 iT2;\n" +
    "uniform mat4 uMVP;uniform vec4 uQ;uniform float uNiv,uT;uniform vec4 uA,uB;out vec3 vP,vN,vC;out vec2 vAM;out vec2 vG;\n" +
    "void main(){vec3 p=aP*uQ.w+uQ.xyz;vec3 n=aN;int m=int(aAM.y*255.+.5);vC=aC;if((m&16)!=0)vC*=iT1.rgb;if((m&32)!=0)vC*=iT2;vAM=vec2(aAM.x,float(m&15));vG=p.xy;\n" +
    "if(uA.w>.5){vec3 a=uA.xyz,b=uB.xyz;b.z=max(b.z+uNiv,uB.w);vec3 d=b-a;vec2 e=normalize(d.xy);p=a+d*p.x+vec3(-e.y,e.x,0.)*p.y+vec3(0.,0.,p.z);n=vec3(e*n.x+vec2(-e.y,e.x)*n.y,n.z);}\n" +
    "else{float e=iP.w;p*=e;if(iA.z>1.5){float r=.028*sin(uT*.9+iP.x*3.1+iP.y),t=.012*sin(uT*.7+iP.y*2.3);p.z+=p.y*r+p.x*t+.05*sin(uT*.8+iP.x);p.y-=p.z*r;p.x-=p.z*t;}if(iA.w!=0.){p.z+=p.x*iA.w;p.x-=p.z*iA.w*.5;}p=vec3(p.x*iA.x-p.y*iA.y,p.x*iA.y+p.y*iA.x,p.z)+iP.xyz;n=vec3(n.x*iA.x-n.y*iA.y,n.x*iA.y+n.y*iA.x,n.z);if(iA.z>.5)p.z+=max(uNiv,iT1.w);}\n" +
    "vP=p;vN=n;gl_Position=uMVP*vec4(p,1.);}";
  S.objetF = TETE + LUM + SOUSEAU + "in vec3 vP,vN,vC;in vec2 vAM;in vec2 vG;uniform float uMir;out vec4 o;\n" +
    "void main(){if(vP.x<uBoite.x||vP.x>uBoite.z||vP.y<uBoite.y||vP.y>uBoite.w)discard;if(uMir>.5&&vP.z<uNiv-.02)discard;vec3 n=normalize(vN);vec3 v=normalize(uOeil-vP);int m=int(vAM.y+.5);if(dot(n,v)<0.&&m!=4)n=-n;vec3 c=pow(vC,vec3(2.2));float ao=.30+.70*vAM.x;\n" +
    "vec3 k;if(m==4){float g=vAM.x*(.35+.65*vC.g);k=eclaire(c*1.25,normalize(n+vec3(0.,0.,.35)),.35+.75*vAM.x,vP);k+=c*uCSol*.16*max(dot(-v,uSol),0.);}else k=eclaire(c,n,ao,vP);\n" +
    "if(m==1||m==2){vec3 h=normalize(v+uSol);float f=.04+.96*pow(clamp(1.-dot(n,v),0.,1.),5.);float s=pow(max(dot(n,h),0.),m==2?380.:160.)*(m==2?5.:2.2);vec3 r=reflect(-v,n);k+=f*mix(uCReb*.7,uCCiel*1.1,smoothstep(-.1,.5,r.z))*ao+uCSol*s*f*6.*step(.01,dot(n,uSol))*ombre(vP+n*.4);}\n" +
    "if(m==2&&uNuit>0.)k+=vec3(1.,.55,.18)*uNuit*1.4;if(m==5)k+=c*uCSol*.10*max(-dot(n,uSol),0.);\n" +
    "o=vec4(sortie(sousEau(k,vP)),1.);}";
  /* plans de carton : parois, rabats, table. uK : 0 paroi, 1 rabat (dehors), 2 rabat (dedans), 3 table, 4 tranche */
  S.planV = TETE + "layout(location=0)in vec2 aQ;uniform vec3 uO,uU,uV;uniform mat4 uMVP;out vec3 vP;out vec2 vQ;void main(){vQ=aQ;vP=uO+uU*aQ.x+uV*aQ.y;gl_Position=uMVP*vec4(vP,1.);}";
  S.planF = TETE + LUM + CARTON + [
    "in vec3 vP;in vec2 vQ;uniform vec3 uU,uV,uNo;uniform int uK;uniform sampler2D uEncre;uniform vec4 uEn,uRub;uniform float uMir;uniform vec3 uQo[8],uQu[8],uQv[8];uniform vec3 uTable;out vec4 o;",
    "float caus(vec2 u){float w1=sin(u.x*1.6+uT*1.2+sin(u.y*1.2-uT*.6)*1.5),w2=sin(u.y*1.9-uT*1.+sin(u.x*1.2+uT*.8)*1.6),w3=sin((u.x+u.y)*1.1+uT*.7);return pow(1.-abs(w1*w2*.7+w3*.3),7.);}",
    "float voile(vec3 p,vec3 d,int i,float fl,float fi){vec3 u=uQu[i],v=uQv[i],n=cross(u,v),r=uQo[i]-p;float q=dot(d,n);if(abs(q)<1e-3)return 0.;float t=dot(r,n)/q;if(t<0.)return 0.;vec3 h=d*t-r;float a=dot(h,u)/dot(u,u),b=dot(h,v)/dot(v,v);float w=max(fi+t*fl,1e-3);float wu=w/length(u),wv=w/length(v);return smoothstep(-wu,wu,a)*(1.-smoothstep(1.-wu,1.+wu,a))*smoothstep(-wv,wv,b)*(1.-smoothstep(1.-wv,1.+wv,b));}",
    "void main(){if(uMir>.5&&vP.z<uNiv-.02)discard;vec3 n=uNo;vec3 v=normalize(uOeil-vP);float lu=length(uU),lv=length(uV);vec2 q=vec2(vQ.x*lu,vQ.y*lv);",
    /* la table : couleur de la page, ombres exactes des rabats et de la caisse (additionnées : là où deux panneaux se touchent, deux demi-ombres font une ombre, sans filet clair) */
    "if(uK==3){float s=0.,c=0.;for(int i=0;i<8;i++){s=min(1.,s+voile(vP,uSol,i,.13,2.));if(i<4)c=max(c,voile(vP,vec3(0.,0.,1.),i,.55,2.));}vec2 e=max(max(uBoite.xy-vP.xy,vP.xy-uBoite.zw),0.);float pied=exp(-length(e)*.045);vec3 k=uTable*(1.-s*vec3(.235,.250,.262))*(1.-c*.13)*(1.-pied*.22);float g=texture(uKraft,vP.xy*.021).r-.5;k*=1.+.03*g;o=vec4(k,1.);return;}",
    "vec3 c=uK==0?kraft(q+uNo.xy*91.):kraft(q+uNo.yz*37.);float od=q.x;c*=1.+.020*sin(od*.92)+.010*sin(od*.46+1.);float ao=1.;",
    "if(uK==0){float pr=uBord-vP.z;float co=min(q.x,lu-q.x);ao=mix(.62,1.,1.-exp(-co*.05));ao*=mix(1.,.74,smoothstep(0.,80.,pr));}",
    "if(uK==2){float pli=q.y;ao=1.-.26*exp(-pli*.55);c*=1.-.10*exp(-abs(pli-2.2)*1.6);}",
    "float gl=0.;float w=0.;if(uK==1){vec2 e=uEn.xy+vQ*uEn.zw;vec4 en=texture(uEncre,e);float gr=texture(uKraft,q*.045).r;c=mix(c,vec3(.020,.017,.016),en.r*(.93+.07*smoothstep(.35,.6,gr)));",
    /* ruban adhésif imprimé, posé sur la fente ; la lame passe de gauche à droite */
    "float b=lv-q.y;if(uRub.x>0.){float X=uEn.z>0.?vQ.x:1.-vQ.x;float br=X>uRub.z?-1.:uRub.x+.35*(texture(uKraft,vec2(q.x*.02,.3)).r-.5);if(b<br){float r1=texture(uKraft,vec2(q.x*.0022,q.y*.010)).r-.5,r2=texture(uKraft,vec2(q.x*.011,q.y*.045)+.4).r-.5;vec3 tp=mix(vec3(.010,.100,.112),vec3(.80,.86,.84),en.g);c=tp*(1.+.5*r1+.35*r2);w=r1*.22+r2*.10;gl=1.;c*=mix(.80,1.,smoothstep(0.,.9,br-b));",
    "float co=smoothstep(0.,.004,uRub.y-X);float fil=1.-smoothstep(.20,.72,b);c=mix(c,vec3(.012,.008,.006),fil*co);gl*=1.-fil*co;c+=co*vec3(.07,.12,.12)*smoothstep(.65,1.,b)*(1.-smoothstep(1.,2.6,b));",
    "if(uRub.y>.002&&uRub.y<1.01){float dv=(X-uRub.y)*130.;c+=vec3(.60,.64,.60)*exp(-dv*dv)*exp(-b*.9);}}",
    "else if(X<=uRub.z)c*=1.-.30*exp(-(b-br)*1.1);if(X>uRub.z)c=mix(c,vec3(.02),1.-smoothstep(.10,.40,b));}else{c=mix(c,vec3(.02),1.-smoothstep(.10,.40,b));}}",
    "if(uK==4){float per=q.x/6.6;float e=.5+.34*sin(per*6.2832);float li=(1.-smoothstep(.08,.15,abs(vQ.y-e)/(1.+1.1*abs(cos(per*6.2832)))));li=max(li,step(vQ.y,.14)+step(.86,vQ.y));c*=mix(.24,1.05,li);}",
    "if(uK==5){c*=.80+.16*vQ.y;}",
    "vec3 k=uK==0?eclaire(c,n,ao,vP):dehors(c,n,ao,vP);",
    "if(uK==0&&vP.z>uNiv){float h=vP.z-uNiv;float ca=caus(vec2(q.x*.115,h*.085+uT*.05));k+=c*uCSol*ca*.20*exp(-h*.10)*uOuv*(1.-uNuit)*smoothstep(0.,2.,h);k*=1.-.30*exp(-h*1.2);}",
    "if(gl>0.){vec3 m=normalize(n+vec3(w,w*1.6,0.));vec3 h=normalize(v+uSol);float f=.04+.96*pow(clamp(1.-dot(m,v),0.,1.),5.);k+=gl*(uCSol*(pow(max(dot(m,h),0.),26.)*.26+pow(max(dot(m,h),0.),220.)*.5)+uCCiel*f*.8);}",
    "if(uK==0&&vP.z<uNiv){float L=(uNiv-vP.z)*2.;vec3 T=exp(-vec3(.25,.078,.098)*L);k=k*T+vec3(.006,.072,.080)*.5*(1.-T);}o=vec4(sortie(k),1.);}"
  ].join("\n");
  S.eauV = TETE + "layout(location=0)in vec2 aQ;uniform vec4 uBoite;uniform float uNiv;uniform mat4 uMVP;out vec3 vP;void main(){vP=vec3(mix(uBoite.xy,uBoite.zw,aQ),uNiv);gl_Position=uMVP*vec4(vP,1.);}";
  S.eauF = TETE + LUM + [
    "in vec3 vP;uniform sampler2D uOnde,uReflet,uRide;uniform vec4 uRF,uRI,uBat;uniform vec2 uPx;uniform float uAgit;uniform vec3 uFond;out vec4 o;",
    "void main(){vec2 p=vP.xy;vec3 v=normalize(uOeil-vP);float dist=length(uOeil-vP);",
    "vec2 a=texture(uOnde,p*.021+vec2(uT*.010,uT*.006)).xy-.5,b=texture(uOnde,p.yx*.047-vec2(uT*.013,-uT*.017)).xy-.5,d=texture(uOnde,p*.13+vec2(-uT*.03,uT*.024)).xy-.5,e=texture(uOnde,p.yx*.43+vec2(uT*.06,uT*.05)).xy-.5;",
    "float pr=clamp(1.-dist/170.,0.,1.);vec2 g=(a*.30+b*.26+d*.16+e*.20*pr)*uAgit;float ec=0.;",
    "if(uRI.x>0.){vec2 q=(p-uBoite.xy)/(uBoite.zw-uBoite.xy);vec4 r=texture(uRide,q);float l=texture(uRide,q-vec2(uRI.x,0.)).r,m=texture(uRide,q+vec2(uRI.x,0.)).r,k=texture(uRide,q-vec2(0.,uRI.y)).r,h=texture(uRide,q+vec2(0.,uRI.y)).r;g+=vec2(m-l,h-k)*uRI.z;float gr=texture(uOnde,p*.21+uT*.02).x*.6+texture(uOnde,p.yx*.57).y*.4;ec=smoothstep(.30,.75,r.b*1.5+(gr-.5)*.9*step(.02,r.b));}",
    "vec3 n=normalize(vec3(-g,1.));float nv=clamp(dot(n,v),0.,1.);float F=.02+.98*pow(1.-nv,5.);vec3 R=reflect(-v,n);R.z=abs(R.z);",
    "vec3 ciel=mix(uCReb*1.6+uCCiel*.25,uCCiel*1.25,smoothstep(.05,.75,R.z));vec3 refl=ciel;",
    "if(uRF.x>.5){vec2 s=gl_FragCoord.xy*uPx;s+=n.xy*vec2(.55,.75)*clamp(26./dist,.02,.30);vec3 t=texture(uReflet,s).rgb;t*=t;refl=mix(ciel,t,uRF.x);}",
    "float so=ombre(vP+vec3(0.,0.,.3));if(uBat.w>0.){vec2 z=p-uBat.xy;float ca=cos(uBat.z),sa=sin(uBat.z);z=vec2(z.x*ca+z.y*sa,-z.x*sa+z.y*ca)+vec2(uSol.x*ca+uSol.y*sa,-uSol.x*sa+uSol.y*ca)*1.6;z/=vec2(3.9,1.5)*uBat.w;so*=smoothstep(.55,1.25,length(z));}",
    "vec3 h=normalize(v+uSol);float dh=max(dot(n,h),0.);float sp=pow(dh,420.)*6.+pow(dh,60.)*.09;",
    "vec2 gs=(texture(uOnde,p*.31+vec2(uT*.05,-uT*.03)).xy-.5)+(texture(uOnde,p.yx*.37-vec2(uT*.04,uT*.06)).xy-.5);vec3 ns=normalize(vec3(-gs*1.35-g,1.));float et=pow(max(dot(ns,h),0.),900.)*9.*(1.-pr)*uAgit;",
    "float rel=(dot(n,uSol)-uSol.z);vec3 add=vec3(.08,.32,.34)*rel*.60*uOuv*dot(uCSol,vec3(.33));",
    "vec3 c=refl*F+uCSol*(sp+et)*so*(1.-uNuit*.6)+max(add,vec3(0.));",
    "if(uNuit>0.){for(int i=0;i<4;i++){vec3 l=normalize(uLampe[i].xyz-vP);vec3 hl=normalize(v+l);float dl=length(uLampe[i].xyz-vP);c+=vec3(1.,.55,.20)*uNuit*uLampe[i].w*pow(max(dot(n,hl),0.),220.)*26./(1.+dl*.12);}}",
    "vec3 em=(uCSol*max(dot(n,uSol),0.)*so+uCCiel*uOuv)*.80;float al=clamp(F+(1.-so)*.18*uOuv+max(-rel,0.)*.6,0.,1.);c=mix(c,em,ec);al=mix(al,.94,ec);",
    "o=vec4(pow(max(c,0.),vec3(.4545))*step(.0001,dot(c,vec3(1.))),al);}"
  ].join("\n");
  /* rides : une vague qui se propage case par case ; r hauteur, g hauteur d'avant, b écume */
  S.rideV = TETE + "layout(location=0)in vec2 aQ;out vec2 vQ;void main(){vQ=aQ;gl_Position=vec4(aQ*2.-1.,0.,1.);}";
  S.rideF = TETE + [
    "in vec2 vQ;uniform sampler2D uRide;uniform vec2 uPas;uniform vec4 uRB[3];uniform vec4 uRC[3];uniform vec2 uTaille;out vec4 o;",
    "void main(){vec4 c=texture(uRide,vQ);float l=texture(uRide,vQ-vec2(uPas.x,0.)).r,r=texture(uRide,vQ+vec2(uPas.x,0.)).r,b=texture(uRide,vQ-vec2(0.,uPas.y)).r,t=texture(uRide,vQ+vec2(0.,uPas.y)).r;",
    "float lap=l+r+b+t-4.*c.r;float h=c.r+(c.r-c.g)*.992+lap*.026;h*=.9965;float f=c.b*.9875;vec2 p=vQ*uTaille;",
    "for(int i=0;i<3;i++){vec4 B=uRB[i],C=uRC[i];if(C.x<=0.)continue;vec2 d=p-B.xy;vec2 q=vec2(d.x*B.z+d.y*B.w,-d.x*B.w+d.y*B.z);float g=exp(-(q.x*q.x)/(C.y*C.y)-(q.y*q.y)/(C.z*C.z));h-=g*C.x*.055;vec2 z=q+vec2(C.y*1.15,0.);float k=exp(-(z.x*z.x)/(C.y*C.y*.35)-(z.y*z.y)/(C.z*C.z*.55));f=max(f,k*C.w);h+=k*C.x*.03;}",
    "vec2 bo=min(vQ,1.-vQ);h*=smoothstep(0.,.02,min(bo.x,bo.y));o=vec4(h,c.r,f,1.);}"
  ].join("\n");
  S.lueurV = TETE + "layout(location=0)in vec4 aP;uniform mat4 uMVP;uniform float uNiv,uPt,uT;uniform vec4 uBoite;out float vF;void main(){vec3 p=aP.xyz;if(aP.w>.5)p.z+=uNiv;gl_Position=uMVP*vec4(p,1.);if(p.x<uBoite.x||p.x>uBoite.z||p.y<uBoite.y||p.y>uBoite.w)gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=clamp(uPt/gl_Position.w,4.,110.);vF=.86+.14*sin(uT*2.3+aP.x*7.);}";
  S.lueurF = TETE + "in float vF;uniform float uNuit;out vec4 o;void main(){vec2 d=gl_PointCoord*2.-1.;float r=length(d);float g=max(0.,1.-r);float c=(1.-smoothstep(.07,.20,r));vec3 l=vec3(1.,.62,.26)*(g*g*g*.55)+vec3(1.,.93,.78)*c;o=vec4(l*uNuit*vF,0.);}";
  S.ombreF = TETE + "void main(){}";

  function matMul(a, b) { var o = new Float32Array(16), i, j, k; for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) { var s = 0; for (k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
  function nor(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function croix(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function ps(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vue(oeil, d, u, h) { return new Float32Array([d[0], h[0], -u[0], 0, d[1], h[1], -u[1], 0, d[2], h[2], -u[2], 0, -ps(d, oeil), -ps(h, oeil), ps(u, oeil), 1]); }

  function Scene(toile, f) {
    var gl = toile.getContext("webgl2", { antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: !!f.garder });
    if (!gl) throw new Error("pas de WebGL 2");
    this.gl = gl; this.toile = toile; this.f = f; this.p = {}; this.pret = false; this.ombreAjour = "";
    this.lampes = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    var par = gl.getExtension("KHR_parallel_shader_compile"); this.par = par;
    var s = this; [["feuille", "feuilleV", "feuilleF"], ["objet", "objetV", "objetF"], ["plan", "planV", "planF"], ["eau", "eauV", "eauF"], ["ride", "rideV", "rideF"], ["lueur", "lueurV", "lueurF"], ["oFeuille", "feuilleV", "ombreF"], ["oObjet", "objetV", "ombreF"], ["oPlan", "planV", "ombreF"]].forEach(function (d) { s.p[d[0]] = s.programme(S[d[1]], S[d[2]]); });
  }
    Scene.prototype.programme = function (v, f) {
    var gl = this.gl, p = gl.createProgram();[[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (d) { var s = gl.createShader(d[0]); gl.shaderSource(s, d[1]); gl.compileShader(s); gl.attachShader(p, s); p["s" + d[0]] = s; });
    gl.linkProgram(p); return { p: p, u: {} };
  };
  Scene.prototype.verifie = function () {
    var gl = this.gl, s = this; Object.keys(this.p).forEach(function (k) {
      var q = s.p[k]; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(k + " : " + gl.getProgramInfoLog(q.p) + (gl.getShaderInfoLog(q.p["s" + gl.VERTEX_SHADER]) || "") + (gl.getShaderInfoLog(q.p["s" + gl.FRAGMENT_SHADER]) || ""));
      var n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(q.p, i), nom = a.name.replace(/\[0\]$/, ""); q.u[nom] = gl.getUniformLocation(q.p, a.name); }
    });
  };
  Scene.prototype.texture = function (src, o) {
    var gl = this.gl, t = gl.createTexture(); o = o || {}; gl.bindTexture(gl.TEXTURE_2D, t);
    if (src && src.w) gl.texImage2D(gl.TEXTURE_2D, 0, src.i || gl.RGBA8, src.w, src.h, 0, src.f || gl.RGBA, src.t || gl.UNSIGNED_BYTE, src.d || null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    var b = o.repete ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, b); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, b);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.pres || gl.LINEAR); if (o.mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); var e = gl.getExtension("EXT_texture_filter_anisotropic"); if (e) gl.texParameterf(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.pres || gl.LINEAR);
    return t;
  };
  /* le carton (fibres) et les ondes, fabriqués ici : rien à télécharger */
  Scene.prototype.matieres = function () {
    var n = 512, gl = this.gl, g = 7, al = function () { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; }, a = new Float32Array(n * n), i, j, k;
    for (k = 0; k < 5200; k++) { var x = al() * n, y = al() * n, t = al() * 6.283, l = 4 + al() * 22, c = (al() - .47) * .34, w = (al() - .5) * .10; for (i = 0; i < l; i++) { var u = (x | 0) & 511, v = (y | 0) & 511; a[v * n + u] += c; x += Math.cos(t); y += Math.sin(t); t += w; } }
    for (i = 0; i < n * n; i++) a[i] += (al() - .5) * .34; for (k = 0; k < 420; k++) a[(al() * n * n) | 0] -= 1.1;
    var d = new Uint8Array(n * n * 4); for (i = 0; i < n; i++) for (j = 0; j < n; j++) { var m = (a[i * n + j] * 2 + a[i * n + ((j + 1) & 511)] + a[((i + 1) & 511) * n + j]) / 4, q = Math.max(0, Math.min(255, 128 + m * 105)); k = (i * n + j) * 4; d[k] = d[k + 1] = d[k + 2] = q; d[k + 3] = 255; }
    this.tKraft = this.texture({ w: n, h: n, d: d }, { repete: 1, mip: 1 });
    n = 256; var h = new Float32Array(n * n), on = []; for (k = 0; k < 46; k++) { var fx = Math.round((al() - .5) * 26), fy = Math.round((al() - .5) * 26), r = Math.hypot(fx, fy); if (r < 2) { k--; continue; } on.push([fx, fy, al() * 6.283, 1 / Math.pow(r, 1.25)]); }
    for (i = 0; i < n; i++) for (j = 0; j < n; j++) { var z = 0; for (k = 0; k < 46; k++) { var e = on[k]; z += e[3] * Math.sin(6.283185 * (e[0] * j + e[1] * i) / n + e[2]); } h[i * n + j] = z; }
    d = new Uint8Array(n * n * 4); for (i = 0; i < n; i++) for (j = 0; j < n; j++) { var gx = h[i * n + ((j + 1) & 255)] - h[i * n + ((j - 1) & 255)], gy = h[((i + 1) & 255) * n + j] - h[((i - 1) & 255) * n + j]; k = (i * n + j) * 4; d[k] = Math.max(0, Math.min(255, 127.5 + gx * 190)); d[k + 1] = Math.max(0, Math.min(255, 127.5 + gy * 190)); d[k + 2] = 0; d[k + 3] = 255; }
    this.tOnde = this.texture({ w: n, h: n, d: d }, { repete: 1, mip: 1 }); this.tVide = this.texture({ w: 1, h: 1, d: new Uint8Array(4) }); this.tRide = this.tVide;
  };
  Scene.prototype.charge = function () {      // données déjà lues : f.reliefJ, f.reliefB, f.objetsJ, f.objetsB, f.sol
    var gl = this.gl, f = this.f, s = this, J = f.reliefJ, B = f.reliefB, P = new Int16Array(B, 0, J.points * 2), T = new Uint16Array(B, J.points * 4), ip = 0, it = 0, V = [], I = [], nv = 0;
    J.feuilles.slice().forEach(function (e) {
      var h = e[0], ep = e[1], o = nv, n = 0, a, i; e[2].forEach(function (k) { n += k; }); for (i = 0; i < n; i++) V.push(P[(ip + i) * 2] * .02 + 280, P[(ip + i) * 2 + 1] * .02 - 260, h, 0, 1, ep, 0, 0, 0); nv += n;
      for (i = 0; i < e[3]; i++) I.push(o + T[it + i]); it += e[3]; a = ip;
      e[2].forEach(function (k) { var l = 0; for (i = 0; i < k; i++) { var u = a + i, w = a + (i + 1) % k, x0 = P[u * 2] * .02 + 280, y0 = P[u * 2 + 1] * .02 - 260, x1 = P[w * 2] * .02 + 280, y1 = P[w * 2 + 1] * .02 - 260, d = Math.hypot(x1 - x0, y1 - y0), nx = (y1 - y0) / d, ny = -(x1 - x0) / d; V.push(x0, y0, h, l, 1, ep, 1, nx, ny, x1, y1, h, l + d, 1, ep, 1, nx, ny, x1, y1, h - ep, l + d, 0, ep, 1, nx, ny, x0, y0, h - ep, l, 0, ep, 1, nx, ny); I.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3); nv += 4; l += d; } a += k; }); ip += n;
    });
    V.push(0, 0, FONDZ, 0, 1, 1, 0, 0, 0, 560, 0, FONDZ, 0, 1, 1, 0, 0, 0, 560, -520, FONDZ, 0, 1, 1, 0, 0, 0, 0, -520, FONDZ, 0, 1, 1, 0, 0, 0); I.push(nv, nv + 1, nv + 2, nv, nv + 2, nv + 3); nv += 4;
    var va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW);[[0, 3, 0], [1, 4, 12], [2, 2, 28]].forEach(function (d) { gl.enableVertexAttribArray(d[0]); gl.vertexAttribPointer(d[0], d[1], gl.FLOAT, false, 36, d[2]); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); I.reverse(); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW); this.vFeuille = va; this.nFeuille = I.length;
    /* objets */
    var O = f.objetsJ, ob = f.objetsB, vb = gl.createBuffer(), eb = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(ob, 0, O.nv * 16), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(ob, O.nv * 16), gl.STATIC_DRAW);
    this.lots = []; var par = {}; O.poses.forEach(function (p) { (par[p[0]] = par[p[0]] || []).push(p); }); this.poses = par; this.O = O;
    this.vb = vb; this.eb = eb; this.caisse(f.boite || [20, -385, 510, -79]);
    this.bateau = this.lot("rouge", [["rouge", 0, 0, 0, 0, 1, 1, 255, 255, 255, 255, 255, 255]], vb, eb, true);
    /* guirlande de la pergola, lampes des pontons */
    var A = [], gl1 = function (a, b, z, n, f) { for (var i = 0; i <= n; i++) A.push(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, z + (f ? 0 : -.35 * Math.sin(Math.PI * i / n)), f ? 1 : 0); }, pc = Math.cos(.56), ps2 = Math.sin(.56), pg = function (u, v) { return [213 + u * pc - v * ps2, -319 + u * ps2 + v * pc]; };
    gl1(pg(0, 1.8), pg(16, 1.8), 321.3, 9); gl1(pg(0, -1.8), pg(16, -1.8), 321.3, 9); gl1(pg(16.6, 2), [239, -305.5], 321.6, 7); gl1([109.8, -262], [97, -303], 1.5, 5, 1); gl1([148.6, -268], [131, -307], 1.5, 5, 1); gl1([232, -264.6], [290, -270.6], 1.5, 6, 1); gl1([218, -289], [221.4, -298.6], 1.4, 1, 1);
    va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(A), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); this.vLueur = va; this.nLueur = A.length / 4;
    /* carré */
    va = gl.createVertexArray(); gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); this.vCarre = va; gl.bindVertexArray(null);
    this.tSol = this.texture(f.sol, { mip: 1 }); this.tEncre = this.tVide; this.nO = 2048;
    var t = this.tOmbre = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.nO, this.nO); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);[gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); });[gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(function (k) { gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); });
    this.fOmbre = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fOmbre); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.pret = true;
  };
  /* on ne garde que ce qui tient dans la caisse : moitié moins à dessiner */
  Scene.prototype.caisse = function (b) {
    var s = this, gl = this.gl; (this.lots || []).forEach(function (l) { gl.deleteVertexArray(l.va); gl.deleteBuffer(l.ib); }); this.lots = []; this.ombreAjour = "";
    Object.keys(this.O.modeles).forEach(function (n) { var L = s.poses[n]; if (n === "passerelle") L = [[n, 0, 0, 0, 0, 1, 0, 255, 255, 255, 255, 255, 255]]; if (!L) return; if (n !== "pontons" && n !== "quai" && n !== "pont" && n !== "passerelle") L = L.filter(function (p) { return p[1] > b[0] - 6 && p[1] < b[2] + 6 && p[2] > b[1] - 6 && p[2] < b[3] + 6; }); if (L.length) s.lots.push(s.lot(n, L, s.vb, s.eb)); });
  };
  Scene.prototype.lot = function (n, L, vb, eb, mobile) {
    var gl = this.gl, m = this.O.modeles[n], va = gl.createVertexArray(), o = m.v0 * 16, d = new Float32Array(L.length * 15), i, j; gl.bindVertexArray(va); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 16, o); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_BYTE, true, 16, o + 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 16, o + 8); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.UNSIGNED_BYTE, true, 16, o + 12);
    for (i = 0; i < L.length; i++) { var p = L[i]; d.set([p[1], p[2], p[3], p[5], Math.cos(p[4]), Math.sin(p[4]), p[6] ? (n === "pontons" || n === "quai" ? 1 : 2) : 0, 0], i * 15); for (j = 0; j < 6; j++) d[i * 15 + 8 + j + (j > 2 ? 1 : 0)] = p[7 + j] / 255; d[i * 15 + 11] = p[13] == null ? -999 : p[13]; }
    var ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, d, mobile ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);[[4, 4, 0], [5, 4, 16], [6, 4, 32], [7, 3, 48]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, 60, a[2]); gl.vertexAttribDivisor(a[0], 1); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, eb); gl.bindVertexArray(null); return { n: n, m: m, va: va, k: L.length, ib: ib, d: d };
  };
  Scene.prototype.encre = function (c) { var gl = this.gl; if (this.tEncre !== this.tVide) gl.deleteTexture(this.tEncre); this.tEncre = this.texture(c, { mip: 1 }); };
  /* e : état de la scène
     cam {x,y,z,lacet,tangage,f,dx,dy} ; boite [x0,y0,x1,y1] ; rab [haut,bas,gauche,droite] 0 fermé, PI ouvert ; prof [..] longueurs ;
     niv ; sol [dir], cSol, cCiel, cReb ; ouv ; nuit ; t ; reflet 0..1 ; ruban ; agit */
  Scene.prototype.matCam = function (c, A) {
    var cl = Math.cos(c.lacet), sl = Math.sin(c.lacet), ct = Math.cos(c.tangage), st = Math.sin(c.tangage), av = [sl * ct, cl * ct, st], dr = [cl, -sl, 0], ha = croix(dr, av), n = c.pres || 1.2, l = 1500, V = vue([c.x, c.y, c.z], dr, av, ha);
    var P = new Float32Array(16); P[0] = c.f / A; P[5] = c.f; P[8] = -(c.dx || 0); P[9] = -(c.dy || 0); P[10] = -(l + n) / (l - n); P[11] = -1; P[14] = -2 * l * n / (l - n); return matMul(P, V);
  };
  Scene.prototype.rabats = function (e) {      // quatre plans articulés sur le bord
    var b = e.boite, pr = e.prof, z = e.bord, R = [], ax = [[[b[0], b[3]], [b[2] - b[0], 0], [0, -1]], [[b[2], b[1]], [b[0] - b[2], 0], [0, 1]], [[b[0], b[1]], [0, b[3] - b[1]], [1, 0]], [[b[2], b[3]], [0, b[1] - b[3]], [-1, 0]]];
    for (var i = 0; i < 4; i++) { var a = ax[i], c = Math.cos(e.rab[i]), s = Math.sin(e.rab[i]), zz = z + (i < 2 ? 1.6 : 0) * Math.max(0, c); R.push({ o: [a[0][0], a[0][1], zz], u: [a[1][0], a[1][1], 0], v: [a[2][0] * pr[i] * c, a[2][1] * pr[i] * c, pr[i] * s], n: [-a[2][0] * s, -a[2][1] * s, c], i: i }); } return R;
  };
  Scene.prototype.plan = function (P, o, u, v, n, k) { var gl = this.gl; gl.uniform3fv(P.u.uO, o); gl.uniform3fv(P.u.uU, u); gl.uniform3fv(P.u.uV, v); if (P.u.uNo) gl.uniform3fv(P.u.uNo, n); if (P.u.uK) gl.uniform1i(P.u.uK, k); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  Scene.prototype.parois = function (P, e) { var b = e.boite, z0 = 294, h = e.bord - z0, w = b[2] - b[0], d = b[3] - b[1]; this.plan(P, [b[0], b[3], z0], [w, 0, 0], [0, 0, h], [0, -1, 0], 0); this.plan(P, [b[2], b[1], z0], [-w, 0, 0], [0, 0, h], [0, 1, 0], 0); this.plan(P, [b[0], b[1], z0], [0, d, 0], [0, 0, h], [1, 0, 0], 0); this.plan(P, [b[2], b[3], z0], [0, -d, 0], [0, 0, h], [-1, 0, 0], 0); };
  Scene.prototype.commun = function (P, e, M, oeil, mir) {
    var gl = this.gl, u = P.u, l = this.lampes; gl.useProgram(P.p); if (u.uMVP) gl.uniformMatrix4fv(u.uMVP, false, M);
    if (u.uSol) gl.uniform3fv(u.uSol, e.sol); if (u.uCSol) gl.uniform3fv(u.uCSol, e.cSol); if (u.uCCiel) gl.uniform3fv(u.uCCiel, e.cCiel); if (u.uCReb) gl.uniform3fv(u.uCReb, e.cReb); if (u.uOuv) gl.uniform1f(u.uOuv, e.ouv); if (u.uNiv) gl.uniform1f(u.uNiv, e.niv); if (u.uBord) gl.uniform1f(u.uBord, e.bord); if (u.uT) gl.uniform1f(u.uT, e.t); if (u.uNuit) gl.uniform1f(u.uNuit, e.nuit || 0);
    if (u.uBoite) gl.uniform4fv(u.uBoite, e.boite); if (u.uOeil) gl.uniform3fv(u.uOeil, oeil); if (u.uMO) gl.uniformMatrix4fv(u.uMO, false, this.MO); if (u.uMir) gl.uniform1f(u.uMir, mir ? 1 : 0); if (u.uFond) gl.uniform3fv(u.uFond, e.fond); if (u.uLampe) gl.uniform4fv(u.uLampe, [].concat(l[0], l[1], l[2], l[3]));
    var i = 0, t = [["uOmbre", this.tOmbre], ["uKraft", this.tKraft], ["uSolTex", this.tSol], ["uEncre", this.tEncre], ["uOnde", this.tOnde], ["uReflet", mir ? this.tVide : (this.tReflet || this.tVide)], ["uRide", this.tRide]]; t.forEach(function (d) { if (u[d[0]]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, d[1]); gl.uniform1i(u[d[0]], i); i++; } });
  };
  Scene.prototype.barre = function (x, y, a, assiette, ech) { var d = this.bateau.d, gl = this.gl; d[0] = x; d[1] = y; d[2] = 0; d[3] = ech || 1; d[4] = Math.cos(a); d[5] = Math.sin(a); d[6] = 2; d[7] = assiette || 0; gl.bindBuffer(gl.ARRAY_BUFFER, this.bateau.ib); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); };
  Scene.prototype.objets = function (P, mobile) {
    var gl = this.gl, s = this; gl.uniform4f(P.u.uA, 0, 0, 0, 0); (mobile ? this.lots.concat(this.bateau) : this.lots).forEach(function (l) {
      gl.bindVertexArray(l.va); gl.uniform4f(P.u.uQ, l.m.o[0], l.m.o[1], l.m.o[2], l.m.e);
      if (l.n === "passerelle") { s.O.passerelles.forEach(function (p) { gl.uniform4f(P.u.uA, p[0], p[1], p[2], 1); gl.uniform4f(P.u.uB, p[3], p[4], .45, p[5]); gl.drawElementsInstanced(gl.TRIANGLES, l.m.ni, gl.UNSIGNED_SHORT, l.m.i0 * 2, 1); }); gl.uniform4f(P.u.uA, 0, 0, 0, 0); }
      else gl.drawElementsInstanced(gl.TRIANGLES, l.m.ni, gl.UNSIGNED_SHORT, l.m.i0 * 2, l.k);
    });
  };
  Scene.prototype.carteOmbre = function (e) {
    var b = e.boite, cle = [b.join(), e.sol.map(function (x) { return x.toFixed(4); }).join(), e.niv.toFixed(2), e.rab.map(function (x) { return x.toFixed(3); }).join(), e.vivant ? e.t.toFixed(2) : ""].join("|"); if (cle === this.ombreAjour) return; this.ombreAjour = cle;
    var gl = this.gl, d = e.sol, dr = nor(croix([0, 1, 0], d)), ha = croix(d, dr), c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 345], m = [0, 0], i, x, y, z;
    for (i = 0; i < 8; i++) { x = (i & 1 ? b[2] : b[0]) - c[0]; y = (i & 2 ? b[3] : b[1]) - c[1]; z = (i & 4 ? e.bord + 12 : FONDZ) - c[2]; m[0] = Math.max(m[0], Math.abs(ps([x, y, z], dr))); m[1] = Math.max(m[1], Math.abs(ps([x, y, z], ha))); }
    var V = vue(c, dr, [-d[0], -d[1], -d[2]], ha), P = new Float32Array(16); P[0] = 1 / m[0]; P[5] = 1 / m[1]; P[10] = -1 / 460; P[15] = 1; this.MO = matMul(P, V);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fOmbre); gl.viewport(0, 0, this.nO, this.nO); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.6, 3); gl.colorMask(false, false, false, false);
    var O = this.p.oFeuille, s = this; this.commun(O, e, this.MO, [0, 0, 0]); gl.bindVertexArray(this.vFeuille); gl.drawElements(gl.TRIANGLES, this.nFeuille, gl.UNSIGNED_INT, 0);
    this.commun(this.p.oObjet, e, this.MO, [0, 0, 0]); this.objets(this.p.oObjet); gl.bindVertexArray(this.vCarre); this.commun(this.p.oPlan, e, this.MO, [0, 0, 0]); this.parois(this.p.oPlan, e); this.rabats(e).forEach(function (r) { if (e.rab[r.i] < 3.0) s.plan(s.p.oPlan, r.o, r.u, r.v, r.n, 1); });
    gl.colorMask(true, true, true, true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  };
  Scene.prototype.passe = function (e, M, oeil, mir) {
    var gl = this.gl, s = this, P = this.p.plan;
    this.commun(P, e, M, oeil, mir); gl.bindVertexArray(this.vCarre); gl.uniform4f(P.u.uRub, 0, 0, 0, 0); this.parois(P, e);
    this.commun(this.p.feuille, e, M, oeil, mir); gl.bindVertexArray(this.vFeuille); gl.drawElements(gl.TRIANGLES, this.nFeuille, gl.UNSIGNED_INT, 0);
    this.commun(this.p.objet, e, M, oeil, mir); this.objets(this.p.objet, e.bateau);
  };
  Scene.prototype.rides = function (b, sources) {     // un pas de simulation ; sources [[x,y,cos,sin,force,long,large,écume]]
    var gl = this.gl, s = this; if (this.sansRides) return; if (!this.fR) {
      if (!gl.getExtension("EXT_color_buffer_float") && !gl.getExtension("EXT_color_buffer_half_float")) { this.sansRides = true; return; }
      var w = this.wRi = 416, h = this.hRi = Math.round(416 * (b[3] - b[1]) / (b[2] - b[0])); this.fR = [0, 1].map(function () { var t = s.texture({ w: w, h: h, i: gl.RGBA16F, t: gl.HALF_FLOAT }), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) s.sansRides = true; else { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); } return { t: t, f: f }; }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.iR = 0; if (this.sansRides) return;
    }
    var P = this.p.ride, S = [], C = [], i; for (i = 0; i < 3; i++) { var q = sources[i]; S.push.apply(S, q ? [q[0] - b[0], q[1] - b[1], q[2], q[3]] : [0, 0, 1, 0]); C.push.apply(C, q ? [q[4], q[5], q[6], q[7]] : [0, 1, 1, 0]); }
    gl.useProgram(P.p); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fR[this.iR].t); gl.uniform1i(P.u.uRide, 0); gl.uniform2f(P.u.uPas, 1 / this.wRi, 1 / this.hRi); gl.uniform4fv(P.u.uRB, S); gl.uniform4fv(P.u.uRC, C); gl.uniform2f(P.u.uTaille, b[2] - b[0], b[3] - b[1]);
    this.iR = 1 - this.iR; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fR[this.iR].f); gl.viewport(0, 0, this.wRi, this.hRi); gl.bindVertexArray(this.vCarre); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.tRide = this.fR[this.iR].t;
  };
  Scene.prototype.dessine = function (e) {
    if (!this.pret) return; var gl = this.gl, s = this, W = this.toile.width, H = this.toile.height, A = W / H, c = e.cam, oeil = [c.x, c.y, c.z], M = this.matCam(c, A);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); this.carteOmbre(e);
    var refl = (e.reflet || 0) > .01; if (refl) {
      var w = Math.max(2, W >> 1), h = Math.max(2, H >> 1); if (!this.fReflet || this.wR !== w || this.hR !== h) { if (this.fReflet) { gl.deleteTexture(this.tReflet); gl.deleteRenderbuffer(this.rReflet); gl.deleteFramebuffer(this.fReflet); } this.wR = w; this.hR = h; this.tReflet = this.texture({ w: w, h: h }); this.rReflet = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.rReflet); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); this.fReflet = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fReflet); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tReflet, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rReflet); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fReflet); gl.viewport(0, 0, w, h); var k = e.fond; gl.clearColor(k[0] * .97, k[1] * .99, k[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      var mir = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 2 * e.niv, 1]); this.passe(e, matMul(M, mir), [oeil[0], oeil[1], 2 * e.niv - oeil[2]], true); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, W, H); gl.clearColor(e.fond[0], e.fond[1], e.fond[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (e.ouv > .0005) { this.passe(e, M, oeil, false);
      var Q = this.p.eau; this.commun(Q, e, M, oeil, false); gl.uniform4f(Q.u.uRF, refl ? e.reflet : 0, 0, 0, 0); gl.uniform2f(Q.u.uPx, 1 / W, 1 / H); gl.uniform1f(Q.u.uAgit, e.agit == null ? 1 : e.agit); gl.uniform4f(Q.u.uRI, this.fR && !this.sansRides ? 1 / this.wRi : 0, 1 / (this.hRi || 1), 2.6, 0); var bt = e.bateau; gl.uniform4f(Q.u.uBat, bt ? bt[0] : 0, bt ? bt[1] : 0, bt ? bt[2] : 0, bt ? bt[3] || 1 : 0); gl.bindVertexArray(this.vCarre); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (e.nuit > .01 && e.ouv > .0005) { var Y = this.p.lueur; this.commun(Y, e, M, oeil, false); gl.uniform1f(Y.u.uPt, H * c.f * 5.); gl.bindVertexArray(this.vLueur); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.drawArrays(gl.POINTS, 0, this.nLueur); gl.depthMask(true); gl.disable(gl.BLEND); }
    if (e.dehors !== false) {
      var P = this.p.plan, R = this.rabats(e), b = e.boite, pr = e.prof, z0 = 286, h = b[3] - b[1], zb = e.bord - z0; this.commun(P, e, M, oeil, false); gl.bindVertexArray(this.vCarre);
      var qs = R.map(function (r) { return [r.o, r.u, r.v]; }).concat([[[b[0], b[3], z0], [b[2] - b[0], 0, 0], [0, 0, zb]], [[b[0], b[1], z0], [b[2] - b[0], 0, 0], [0, 0, zb]], [[b[0], b[1], z0], [0, h, 0], [0, 0, zb]], [[b[2], b[1], z0], [0, h, 0], [0, 0, zb]]]); ["uQo", "uQu", "uQv"].forEach(function (n, i) { gl.uniform3fv(P.u[n], [].concat.apply([], qs.map(function (q) { return q[i]; }))); }); gl.uniform3fv(P.u.uTable, e.table || e.fond);
      this.plan(P, [-1500, -1500, z0], [3000, 0, 0], [0, 3000, 0], [0, 0, 1], 3);
      R.forEach(function (r) {
        var ep = 2.8, n = r.n, dedans = ps(n, [oeil[0] - r.o[0], oeil[1] - r.o[1], oeil[2] - r.o[2]]) < 0, en = r.i === 0 ? [0, 0, 1, pr[0] / h] : r.i === 1 ? [1, 1, -1, -pr[1] / h] : [2, 2, 0, 0]; gl.uniform4fv(P.u.uEn, en);
        gl.uniform4f(P.u.uRub, r.i < 2 ? (e.ruban || 0) : 0, e.coupe || 0, e.pose == null ? 1 : e.pose, 0); var o2 = [r.o[0] - n[0] * ep, r.o[1] - n[1] * ep, r.o[2] - n[2] * ep], m = [-n[0], -n[1], -n[2]];
        if (!dedans) s.plan(P, r.o, r.u, r.v, n, 1); else s.plan(P, o2, r.u, r.v, m, 2);
        var N = [n[0] * ep, n[1] * ep, n[2] * ep], vn = nor(r.v), un = nor(r.u); s.plan(P, [o2[0] + r.v[0], o2[1] + r.v[1], o2[2] + r.v[2]], r.u, N, vn, 4); s.plan(P, o2, r.v, N, [-un[0], -un[1], -un[2]], 4); s.plan(P, [o2[0] + r.u[0], o2[1] + r.u[1], o2[2] + r.u[2]], r.v, N, un, 4); s.plan(P, r.o, r.u, [o2[0] - r.o[0], o2[1] - r.o[1], o2[2] - r.o[2]], [-vn[0], -vn[1], -vn[2]], 5);
      });
    }
    gl.bindVertexArray(null);
  };
  window.Scene = Scene;
})();
