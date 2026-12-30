/* Un mur nu, au soleil : l'ombre des enfants, des oranges qui volent, et parfois la lumière d'une fenêtre,
   avec un mot peint sur la vitre. Mur à z = 0, sol à y = 0 ; en mètres. */
(function () {
  "use strict";
  const E = window.ECR;
  const CAM = [0, 1.0, 6];
  const NO = 6;

  const FS = `#version 300 es
precision highp float;
in vec2 m; out vec4 c;
uniform vec3 cam,mur,teinte; uniform vec4 lampe,fen; uniform float px,jour,biais,mot,eclat; uniform sampler2D mots;
uniform vec4 o[${NO}]; uniform mat3 r[${NO}]; uniform int no; uniform sampler2D ecorce;
${E.LIRE_OMBRE}
const vec3 SOL=vec3(1.,.945,.85),CIEL=vec3(.80,.90,1.);
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 ton(vec3 x){x=max(x,0.);return pow(x*(1.+x*.06)/(1.+x*.16),vec3(1./2.2));}
// la fenêtre, telle que le soleil la pose sur le mur : quatre carreaux, et une imposte où un mot est peint
float fenetre(vec2 p){
  if(fen.z<=0.) return 1.;
  vec2 q=p-fen.xy;q.y-=biais*q.x;
  float flouv=mix(.16,.011,smoothstep(0.,.78,jour)),b=flouv+.008*max(0.,q.y+fen.w);
  vec2 e=(1.-smoothstep(fen.zw-b,fen.zw+b,abs(q)));
  float ht=(q.y+fen.w)/(2.*fen.w);                        // 0 en bas, 1 en haut
  const float T=.735;                                     // l'imposte commence là
  float w=.019,tr=abs(ht-T)*2.*fen.w,mi=abs(ht-T*.5)*2.*fen.w;
  float v=smoothstep(w*1.5-b,w*1.5+b,tr);
  if(ht<T) v*=smoothstep(w-b,w+b,abs(q.x))*smoothstep(w*.8-b,w*.8+b,mi);
  else if(mot>=0.){
    float hy=(1.-T)*2.*fen.w;                             // hauteur de l'imposte
    vec2 u=vec2(q.x/(hy*8.)+.5,1.-(ht-T)/(1.-T));
    if(u.x>.0&&u.x<1.) v*=1.-.93*textureLod(mots,vec2(u.x,(mot+clamp(u.y,.02,.98))/8.),max(0.,log2(b*128./hy)+.4)).r;
  }
  return e.x*e.y*mix(1.,v,mix(.35,1.,jour));
}
float portee(vec3 p,int moi){
  float s=1.;vec3 L=-lampe.xyz;
  for(int k=0;k<no;k++){ if(k==moi) continue;
    vec3 d=o[k].xyz-p;float t=dot(d,L);
    if(t<=0.) continue;
    float w=.0015+t*.022,q=length(d-L*t);
    s*=1.-(1.-smoothstep(o[k].w-w,o[k].w+w,q))*smoothstep(0.,o[k].w*.5,t);
  }
  return 1.-s;
}
vec3 fruit(int i,vec3 p,vec3 v){
  vec3 n=(p-o[i].xyz)/o[i].w,q=n*r[i];
  float la=acos(clamp(q.y,-1.,1.)),lo=atan(q.z,q.x),nv=max(dot(n,-v),.05);
  vec3 e=textureLod(ecorce,vec2(lo/6.2831853,la/3.1415927),max(0.,log2(px*.8/(o[i].w*mix(1.,nv,.6))*162.97))).rgb;
  vec2 g=(e.xy-.5)*2.;
  vec3 est=vec3(-sin(lo),0.,cos(lo)),sud=vec3(cos(la)*cos(lo),-sin(la),cos(la)*sin(lo));
  vec3 N=normalize(r[i]*normalize(q-est*g.x-sud*g.y)),L=-lampe.xyz;
  vec2 w=p.xy-lampe.xy*(p.z/lampe.z);
  // les mains passent devant l'orange
  float s=1.-(1.-portee(p,i))*fenetre(w)*mix(.30,1.,jour)*eclat;
  { vec2 u=(w-cadre.xy)/cadre.zw;
    if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){vec4 k=textureLod(ombre,u,1.6);if(k.r>.01) s=max(s,k.r*smoothstep(.02,.05,k.g/k.r*loin-p.z));}}
  float nl=dot(N,L);
  vec3 dif=clamp((nl+vec3(.20,.07,.02))/vec3(1.20,1.07,1.02),0.,1.)*smoothstep(-.30,.12,dot(n,L));
  vec3 amb=CIEL*(.50+.30*N.y+.22*N.z)*.62+mur*(max(-N.z,0.)*.45+max(-N.y,0.)*.30);
  vec3 A=mix(vec3(.80,.185,.008),vec3(.93,.335,.022),clamp((e.b-.30)*2.1,0.,1.));
  A=mix(vec3(.15,.13,.04),A,smoothstep(.06,.20,e.b));
  vec3 x=A*(SOL*dif*(1.-s)*1.18+amb);
  vec3 H=normalize(L-v);float nh=max(dot(N,H),0.);
  float d1=.105/(3.14159*pow(nh*nh*(.105-1.)+1.,2.)),d2=.030/(3.14159*pow(nh*nh*(.030-1.)+1.,2.));
  x+=SOL*max(nl,0.)*(1.-s)*(.035+.965*pow(clamp(1.-dot(H,-v),0.,1.),5.))*(d1*.32+d2*.10);
  x+=(.028+.16*pow(clamp(1.-dot(n,-v),0.,1.),4.))*CIEL*.6;
  return x;
}
void main(){
  vec3 d=vec3(m,0.)-cam;
  vec3 P=vec3(m,0.);float joint=exp(-max(m.y,0.)*4.2),ligne=1.;
  vec2 p=m;
  if(m.y<0.){
    float t=cam.y/(cam.y-m.y);P=cam+d*t;
    p=P.xy-lampe.xy*(P.z/lampe.z);           // le point du mur que cachait la même ombre
    joint=exp(-P.z*4.2);
    ligne=mix(1.045,.985,joint);             // le sol, un rien plus clair, que rejoint le mur
  }
  float s=max(ombreMur(p),portee(P,-1)),f=fenetre(p);
  float so=f*(1.-s)*mix(.24,1.,jour)*eclat;
  float loinc=smoothstep(.8,4.2,length((m-vec2(cam.x,1.))*vec2(.62,1.)));
  float grain=(bruit(m*150.)-.5)*.030+(bruit(m*41.)-.5)*.022+(bruit(m*6.)-.5)*.03;
  vec3 e=(teinte*.70*so*(1.-.16*loinc)+vec3(.255,.30,.34)*mix(1.12,1.,jour)*(1.-.10*loinc)*mix(1.,.93,joint))/vec3(.955,.965,.970);
  e*=ligne*(1.+min(grain,0.)-.012);
  vec3 x=pow(clamp(mur*e,0.,1.),vec3(1./2.2));
  c=vec4(x,1.);
  vec3 v=normalize(d);float ld=length(d);
  int i1=-1,i2=-1;float t1=1e9,t2=1e9,c1=0.,c2=0.;
  for(int k=0;k<no;k++){
    vec3 a=o[k].xyz-cam;float b=dot(a,v),q=length(a-v*b),w=px*(b/ld),co=clamp((o[k].w-q)/w+.5,0.,1.);
    if(co<=0.) continue;
    float t=b-sqrt(max(o[k].w*o[k].w-q*q,0.));
    if(t<t1){t2=t1;i2=i1;c2=c1;t1=t;i1=k;c1=co;}else if(t<t2){t2=t;i2=k;c2=co;}
  }
  if(i2>=0&&c1<1.) c.rgb=mix(c.rgb,ton(fruit(i2,cam+v*t2,v)),c2);
  if(i1>=0) c.rgb=mix(c.rgb,ton(fruit(i1,cam+v*t1,v)),c1);
}`;

  const lin = (h) => [1, 3, 5].map((i) => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
  let commun = null; // un seul nuanceur pour tous les murs
  class Mur {
    constructor(gl, couleur, ecorce) {
      if (!commun || commun.gl !== gl || commun.vers !== E.moteur.vers) commun = { gl, vers: E.moteur.vers, p: E.programme(gl, E.PLEIN, FS) };
      this.p = commun.p;
      this.mur = lin(couleur);
      this.ecorce = ecorce;
      this.o = new Float32Array(NO * 4);
      this.r = new Float32Array(NO * 9);
    }
    dessine(gl, w, h, { zone, omb, cadre, loin = 1, flou = 0.022, cam = CAM, jour = 1, fenetre = [0, 0, 0, 0], biais = 0, fruits = [], soleil = E.SOLEIL, teinte = [1, 0.95, 0.9], mots = null, mot = -1, eclat = 1 }) {
      const p = this.p, S = soleil;
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.useProgram(p.id);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, omb.tex);
      gl.uniform1i(p.u("ombre"), 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.ecorce);
      gl.uniform1i(p.u("ecorce"), 1);
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, mots || this.ecorce);
      gl.uniform1i(p.u("mots"), 2);
      gl.uniform1f(p.u("mot"), mots ? mot : -1);
      gl.uniform3fv(p.u("teinte"), teinte);
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform4fv(p.u("zone"), zone);
      gl.uniform3fv(p.u("cam"), cam);
      gl.uniform3fv(p.u("mur"), this.mur);
      gl.uniform4f(p.u("lampe"), S[0], S[1], S[2], 0);
      gl.uniform4fv(p.u("fen"), fenetre);
      gl.uniform1f(p.u("biais"), biais);
      gl.uniform1f(p.u("jour"), jour);
      gl.uniform1f(p.u("eclat"), eclat);
      gl.uniform1f(p.u("px"), (zone[2] - zone[0]) / w);
      gl.uniform4fv(p.u("cadre"), cadre);
      gl.uniform1f(p.u("loin"), loin);
      gl.uniform1f(p.u("flou"), flou);
      gl.uniform1f(p.u("coteOmbre"), omb.n);
      const n = Math.min(NO, fruits.length);
      for (let i = 0; i < n; i++) {
        const f = fruits[i];
        this.o.set([f.p[0], f.p[1], f.p[2], f.r], i * 4);
        this.r.set(f.R, i * 9);
      }
      gl.uniform4fv(p.u("o[0]"), this.o);
      gl.uniformMatrix3fv(p.u("r[0]"), true, this.r);
      gl.uniform1i(p.u("no"), n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  /* des mots peints sur une vitre : huit lignes de 128 points de haut, dans une seule image */
  E.motsVitre = async function (gl, liste) {
    if (document.fonts) await document.fonts.load("90px Basteleur", liste.join("")).catch(() => 0);
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const g = c.getContext("2d");
    g.fillStyle = "#000";
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "alphabetic";
    g.font = "69px Basteleur, Georgia, serif";
    liste.forEach((t, i) => g.fillText(t, 512, i * 128 + 82));
    const t = E.texture(gl, c, {});
    return t;
  };
  /* l'écorce d'orange, partagée avec la table */
  E.ecorce = async function (gl) {
    if (E.images && E.images.ecorce) return E.images.ecorce;
    const t = E.texture(gl, await E.charge(E.moteur.base + "img/ecorce.webp"), {});
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    return t;
  };
  E.Mur = Mur;
})();
