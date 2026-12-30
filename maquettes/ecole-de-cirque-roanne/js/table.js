/* La table : nappe rayée, saladier, oranges et mur, éclairés en direct (soleil de l'après-midi, ou lampe du soir).
   La lumière sur la nappe vient de Blender, la nappe étant blanche ; les raies, les oranges qui bougent et toutes
   leurs ombres sont calculées ici. Tout ce qui est mur est transparent : on n'y pose que de l'ombre, par-dessus le texte. */
(function () {
  "use strict";
  const E = window.ECR;
  const CAM = [0, 0.5, 4.2];
  const S = [0.62, -0.36, -1], ls = Math.hypot(...S);
  const SOLEIL = S.map((v) => v / ls);
  const LAMPE = [-0.98, 0.5, 1.28];
  /* le morceau de mur couvert par les images de la nappe et du saladier */
  const NAPPE = [-1.76, -0.64, 3.52, 0.652], ALPHA = 0.072;
  const BOLX = (-0.4 * 4.2) / (4.2 - 0.56), BOL = [BOLX - 0.185, -0.135, 0.37, 0.28];
  const SALADIER = { x: -0.4, z: 0.56, r: 0.139, h: 0.084 };

  const FS = (nuit) => `#version 300 es
precision highp float;
#define NUIT ${nuit ? 1 : 0}
in vec2 m; out vec4 sortie;
uniform vec3 cam; uniform vec4 lampe; uniform vec3 mur; uniform float px, volet, noir;
uniform sampler2D tS, tA, tU, tB, bol, ecorce;
uniform vec4 o[8]; uniform mat3 r[8]; uniform int no; uniform float bz; uniform vec4 zoneBol;
${E.LIRE_OMBRE}
const float RAIE=.058;
const vec3 CREME=vec3(1.,.893,.735), ROUGE=vec3(.60,.030,.018);
#if NUIT
const vec3 COUL=vec3(1.,.60,.27)*1.0, CIEL=vec3(.030,.045,.095);
#else
const vec3 COUL=vec3(1.,.945,.85), CIEL=vec3(.80,.90,1.);
#endif
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 gam(vec3 x){x=max(x,0.);x=x*(1.+x*.06)/(1.+x*.16);return pow(x,vec3(1./2.2));}
// vers la lumière : direction, distance
vec4 lum(vec3 p){
#if NUIT
  vec3 d=lampe.xyz-p;float l=length(d);return vec4(d/l,l);
#else
  return vec4(-lampe.xyz,9.);
#endif
}
// le soleil entre par une fenêtre dont le volet s'ouvre (à 2,4 m du mur) : part de soleil qui passe
float passe(vec3 p){
#if NUIT
  return volet;
#else
  float x=p.x-lampe.x/lampe.z*(p.z-2.4);
  return (1.-smoothstep(volet-.10,volet+.10,x));
#endif
}
float penombre(float t,float l){
#if NUIT
  return .0012+.030*t/max(l-t,.05);
#else
  return .0012+t*flou;
#endif
}
// ombre portée par les oranges qui bougent, sauf la i-ième
float portee(vec3 p,vec4 L,int i){
  float s=1.;
  for(int k=0;k<no;k++){ if(k==i) continue;
    vec3 d=o[k].xyz-p;float t=dot(d,L.xyz);
    if(t<=0.||t>L.w) continue;
    float w=penombre(t,L.w),q=length(d-L.xyz*t);
    s*=1.-(1.-smoothstep(o[k].w-w,o[k].w+w,q))*smoothstep(0.,o[k].w*.5,t);
  }
  return 1.-s;
}
// ce que les oranges cachent du ciel, tout près
float cache(vec3 p,vec3 n,int i){
  float a=1.;
  for(int k=0;k<no;k++){ if(k==i) continue;
    vec3 d=o[k].xyz-p;float l2=dot(d,d),r2=o[k].w*o[k].w;
    if(l2>r2*36.) continue;
    float l=sqrt(l2);a*=1.-clamp(dot(n,d)/l*.5+.5,0.,1.)*min(1.,r2/l2)*clamp(dot(n,d)/l+.35,0.,1.);
  }
  return a;
}
vec3 fruit(int i,vec3 p,vec3 v){
  vec3 n=(p-o[i].xyz)/o[i].w,q=n*r[i]; // repère de l'orange
  float la=acos(clamp(q.y,-1.,1.)),lo=atan(q.z,q.x);
  float nv=max(dot(n,-v),.05);
  float lod=max(0.,log2(px*.8/(o[i].w*mix(1.,nv,.6))*162.97));
  vec3 e=textureLod(ecorce,vec2(lo/6.2831853,la/3.1415927),lod).rgb;
  vec2 g=(e.xy-.5)*2.;
  vec3 est=vec3(-sin(lo),0.,cos(lo)),sud=vec3(cos(la)*cos(lo),-sin(la),cos(la)*sin(lo));
  vec3 nq=normalize(q-est*g.x-sud*g.y);
  vec3 N=normalize(r[i]*nq);
  vec4 L=lum(p);
  float f=1.;
#if NUIT
  f=1.55/max(L.w*L.w,.2);
#endif
  // la carte d'ombre de l'enfant sert aussi ici : ses doigts passent devant l'orange
  float s=portee(p,L,i);
  s=1.-(1.-s)*passe(p);
  { vec3 w=p-(-L.xyz)*(p.z/(-L.z));vec2 u=(w.xy-cadre.xy)/cadre.zw;
    if(L.z>0.&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 c=textureLod(ombre,u,1.6);if(c.r>.01) s=max(s,c.r*smoothstep(.006,.02,c.g/c.r*loin-p.z));}}
  float nl=dot(N,L.xyz),nl0=dot(n,L.xyz);
  vec3 dif=clamp((nl+vec3(.20,.07,.02))/vec3(1.20,1.07,1.02),0.,1.)*smoothstep(-.30,.12,nl0);
  // la lumière de la pièce : devant, au-dessus ; la nappe renvoie par-dessous, le mur par-derrière
  float bas=exp(-max(p.y,0.)/(o[i].w*3.5));
  vec3 rebond=mix(CREME,ROUGE,.45);
  vec3 amb=CIEL*(.50+.30*N.y+.22*N.z);
#if NUIT
  amb+=COUL*rebond*max(-N.y,0.)*.10*(.35+.65*bas)+COUL*.020;
#else
  amb*=.62; amb+=COUL*rebond*max(-N.y*.8+.2,0.)*.42*(.25+.75*bas)+mur*max(-N.z,0.)*.45;
#endif
  amb*=mix(1.,.30+.70*clamp(.5+.5*N.y+p.y/(o[i].w*2.)-.5,0.,1.),bas)*cache(p,n,i);
  vec3 A=mix(vec3(.80,.185,.008),vec3(.93,.335,.022),clamp((e.b-.30)*2.1,0.,1.));
  A=mix(vec3(.15,.13,.04),A,smoothstep(.06,.20,e.b));
  vec3 c=A*(COUL*f*dif*(1.-s)*1.18+amb);
  // le reflet cireux
  vec3 H=normalize(L.xyz-v);float nh=max(dot(N,H),0.),a1=.105,a2=.030;
  float d1=a1/(3.14159*pow(nh*nh*(a1-1.)+1.,2.)),d2=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));
  float fr=.035+.965*pow(clamp(1.-dot(H,-v),0.,1.),5.);
  c+=COUL*f*max(nl,0.)*(1.-s)*fr*(d1*.32+d2*.10);
  float fe=.028+.16*pow(clamp(1.-dot(n,-v),0.,1.),4.);
  vec3 R=reflect(v,N);
  c+=fe*(CIEL*(.55+.45*smoothstep(-.2,.8,R.y))*.75+
#if NUIT
    COUL*.03
#else
    mix(vec3(0.),mur*.8,(1.-smoothstep(-.6,0.,R.z)))
#endif
  );
  return c;
}
void main(){
  vec3 d=vec3(m,0.)-cam;
  vec4 c=vec4(0.);
  // ---- le mur, ou la nappe
  vec2 uv=vec2((m.x-(${NAPPE[0].toFixed(3)}))/${NAPPE[2].toFixed(3)},(.012-m.y)/${NAPPE[3].toFixed(3)}); // première ligne en haut
  float haut=.012-m.y; // sous le haut de l'image de la nappe
  float couv=haut<=0.?0.:haut>=${(ALPHA - 0.002).toFixed(3)}?1.:textureLod(tB,vec2(uv.x,haut/${ALPHA.toFixed(3)}),0.).r;
  if(couv<1.){
    vec3 p=vec3(m,0.);vec4 L=lum(p);
    float s=max(max(ombreMur(m),portee(p,L,-1)),noir);
    s=1.-(1.-s)*passe(p);
#if NUIT
    float f=pow(max(L.z,0.),1.)/max(L.w*L.w,.05);
    vec3 e=(COUL*f*1.55*(1.-s)+CIEL)/(COUL*.90+CIEL);
#else
    // le soleil entre par la fenêtre : il faiblit doucement vers les bords
    float loinc=smoothstep(.55,2.3,length((m-vec2(.10,.42))*vec2(.92,1.15)));
    float grain=(bruit(m*170.)-.5)*.030+(bruit(m*46.)-.5)*.022+(bruit(m*7.)-.5)*.03;
    vec3 e=(vec3(1.,.95,.90)*(.70*(1.-s)*(1.-.34*loinc))+vec3(.255,.30,.34)*(1.-.12*loinc))/vec3(.955,.965,.970);
    e*=1.+min(grain,.0)-.012;
#endif
    e=pow(clamp(e,0.,1.),vec3(1./2.2));
    float mi=min(e.r,min(e.g,e.b));
    vec3 g=pow(mur,vec3(1./2.2));
    c=vec4(g*(e-mi),1.-mi);
  }
  // ---- les oranges : la plus proche et la suivante
  int i1=-1,i2=-1;float t1=1e9,t2=1e9,c1=0.,c2=0.;
  float dd=dot(d,d);vec3 v=d/sqrt(dd);
  for(int k=0;k<no;k++){
    vec3 e=o[k].xyz-cam;float b=dot(e,v);vec3 pp=e-v*b;float q=length(pp),w=px*(b/length(d));
    float co=clamp((o[k].w-q)/w+.5,0.,1.);
    if(co<=0.) continue;
    float t=b-sqrt(max(o[k].w*o[k].w-q*q,0.));
    if(t<t1){t2=t1;i2=i1;c2=c1;t1=t;i1=k;c1=co;}else if(t<t2){t2=t;i2=k;c2=co;}
  }
  vec4 f1=vec4(0.),f2=vec4(0.);
  if(i1>=0) f1=vec4(gam(fruit(i1,cam+v*t1,v)),1.)*c1;
  if(i2>=0&&c1<1.) f2=vec4(gam(fruit(i2,cam+v*t2,v)),1.)*c2;
  // une orange qui passe derrière la table est cachée par elle
  if(i2>=0&&o[i2].z<.2){c=c*(1.-f2.a)+f2;f2=vec4(0.);}
  if(i1>=0&&o[i1].z<.2){c=c*(1.-f1.a)+f1;f1=vec4(0.);}
  if(couv>0.){
    float t=m.y>-.15625?cam.y/(cam.y-m.y):.76190476;
    vec3 p=cam+d*t,n=m.y>-.15625?vec3(0.,1.,0.):vec3(0.,0.,1.);
    float lo=max(0.,log2(px*1000.)),eS=textureLod(tS,uv,lo).r,eA=textureLod(tA,uv,lo).r;eS*=eS;eA*=eA;
    float u=p.x+(textureLod(tU,uv,0.).r-.50196)*.05;
    vec4 L=lum(p);
    float v=m.y>-.15625?p.z:1.-p.y;
    float w=px*t*(m.y>-.15625?length(vec2(1.,m.x/(cam.y-m.y))):1.); // un pixel, en travers d'une raie qui fuit de biais
    u+=(bruit(vec2(u*20.,v*900.))-.5)*.0004;
    float q=abs(fract(u/(2.*RAIE)+.25)-.5);
    float rg=clamp((q-.25)*2.*RAIE/w+.5,0.,1.);
    // le fil : nuances courtes dans les deux sens
    float fil=(bruit(vec2(u*1500.,v*60.))+bruit(vec2(u*60.,v*1500.))-1.)*.10*clamp(1.6-w*900.,0.25,1.)+(bruit(vec2(u,v)*38.)-.5)*.05;
    vec3 al=mix(CREME,ROUGE,rg)*(1.+fil);
    float s=1.-(1.-portee(p,L,-1))*passe(p);
    vec3 k;
#if NUIT
    k=al*(COUL*eS*1.42*(1.-s)+CIEL*eA*.8+COUL*eA*.035);
#else
    k=al*(COUL*eS*1.02*(1.-s)+CIEL*eA*(m.y>-.15625?.30:.235));
#endif
    k*=mix(1.,cache(p,n,-1),.75);
    c=mix(c,vec4(gam(k),1.),couv);
  }
  bool d1=i1>=0&&o[i1].z<bz,d2=i2>=0&&o[i2].z<bz; // derrière le saladier ?
  if(d2) c=c*(1.-f2.a)+f2;
  if(d1) c=c*(1.-f1.a)+f1;
  vec2 ub=(m-zoneBol.xy)/zoneBol.zw;
  if(ub.x>0.&&ub.x<1.&&ub.y>0.&&ub.y<1.){
    float lb=max(0.,log2(px*2200.));
    vec4 b=textureLod(bol,vec2(ub.x,1.-ub.y),lb);
    vec3 p=cam+d*((cam.z-(bz+.10))/cam.z);
    float s=1.-(1.-portee(p,lum(p),-1))*passe(p);
    b.rgb*=mix(vec3(1.),vec3(.52,.56,.62),s);
    c=c*(1.-b.a)+vec4(b.rgb*b.a,b.a);
  }
  if(!d2) c=c*(1.-f2.a)+f2;
  if(!d1) c=c*(1.-f1.a)+f1;
  sortie=c;
}`;

  /* les images, une fois pour toutes */
  async function images(gl, base) {
    const lit = (u) => E.fichier(base + u);
    const [b1, b2, b3] = await Promise.all([lit("img/nappe.webp"), lit("img/saladier.webp"), lit("img/ecorce.webp")]);
    const plein = await E.image(b1), W = plein.width, H = 652;
    /* une bande de l'image, par une toile 2D : Firefox envoie l'image entière si l'on recoupe un ImageBitmap */
    const coupe = (img, x, y, w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      c.getContext("2d").drawImage(img, x, y, w, h, 0, 0, w, h);
      return c;
    };
    const bande = (y, h) => coupe(plein, 0, y, W, h);
    /* (le retournement vertical n'agit pas sur ces images-là : le nuanceur compte depuis le haut) */
    const gris = (img) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, img);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    const r = {};
    const k = ["soleil", "ciel", "lampe", "decale"];
    for (let i = 0; i < 4; i++) r[k[i]] = gris(bande(i * H, H));
    r.bord = gris(bande(4 * H, 72));
    const bols = await E.image(b2), bw = bols.width / 2;
    r.bolJour = E.texture(gl, coupe(bols, 0, 0, bw, bols.height));
    r.bolSoir = E.texture(gl, coupe(bols, bw, 0, bw, bols.height));
    r.ecorce = E.texture(gl, await E.image(b3), {});
    gl.bindTexture(gl.TEXTURE_2D, r.ecorce);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    return r;
  }

  const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));

  class Table {
    constructor(gl, img, nuit, mur) {
      this.gl = gl;
      this.img = img;
      this.nuit = nuit;
      this.mur = lin(mur);
      this.p = E.programme(gl, E.PLEIN, FS(nuit));
      this.lampe = nuit ? [...LAMPE, 1] : [...SOLEIL, 0];
      this.o = new Float32Array(32);
      this.r = new Float32Array(72);
    }
    pret() {
      return this.p.pret();
    }
    /* zone : [x0, y0, x1, y1] du mur ; omb : Ombres déjà peinte, avec son cadre ; pres : de 0 à 1 quand on entre dans l'ombre,
       dont le bord s'adoucit alors (de tout près, il montrerait les facettes du corps) */
    dessine(zone, w, h, omb, cadre, loin, fruits, volet = 9, noir = 0, sans = false, pres = 0) {
      const gl = this.gl, p = this.p, I = this.img;
      gl.viewport(0, 0, w, h);
      gl.useProgram(p.id);
      const met = (i, t, n) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(p.u(n), i);
      };
      met(0, omb.tex, "ombre");
      met(1, this.nuit ? I.lampe : I.soleil, "tS");
      met(2, I.ciel, "tA");
      met(3, I.decale, "tU");
      met(4, I.bord, "tB");
      met(5, this.nuit ? I.bolSoir : I.bolJour, "bol");
      met(6, I.ecorce, "ecorce");
      gl.uniform4fv(p.u("cadre"), cadre);
      gl.uniform1f(p.u("loin"), loin);
      gl.uniform1f(p.u("flou"), 0.022 + 0.014 * pres);
      gl.uniform1f(p.u("mini"), 0.004 * pres);
      gl.uniform1f(p.u("coteOmbre"), omb.n);
      gl.uniform4fv(p.u("zone"), zone);
      gl.uniform3fv(p.u("cam"), CAM);
      gl.uniform4fv(p.u("lampe"), this.lampe);
      gl.uniform3fv(p.u("mur"), this.mur);
      gl.uniform1f(p.u("px"), (zone[2] - zone[0]) / w);
      gl.uniform1f(p.u("volet"), volet);
      gl.uniform1f(p.u("noir"), noir);
      gl.uniform1f(p.u("bz"), SALADIER.z);
      gl.uniform4fv(p.u("zoneBol"), BOL);
      let n = 0;
      for (const f of fruits.o) {
        if (sans || !f.vue || n >= 8) continue;
        this.o.set([f.p[0], f.p[1], f.p[2], fruits.r * f.taille], n * 4);
        this.r.set(f.R, n * 9);
        n++;
      }
      gl.uniform4fv(p.u("o[0]"), this.o);
      gl.uniformMatrix3fv(p.u("r[0]"), true, this.r);
      gl.uniform1i(p.u("no"), n);
      gl.disable(gl.BLEND);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0);
    }
  }

  Object.assign(E, { Table, imagesTable: images, CAM, SOLEIL, LAMPE, SALADIER });
})();
