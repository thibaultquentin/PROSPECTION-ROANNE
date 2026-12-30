/* 1997 : la boutique de jouets. Un diabolo est rangé sur l'étagère ; l'ombre d'un enfant le fait tomber, joue, et le remet à sa place. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, onde } = E, MO = E.moteur, A = E.attitudes;
  const PI = Math.PI, sin = Math.sin, G = 9.81;
  const CADRE = [-1.25, -0.25, 2.2, 2.33], CAM = [-0.1, 1.0, 6], LARGE = 1408, TOUT = 1472; // comme dans rayon.py et images.py
  const H = 1.42, PLACE = [0.36, H + 0.053, 0.12]; // dessus de la planche, place du diabolo
  const TOUR = -1.15, CORDE = 0.86, BATON = 0.3;

  const FS = `#version 300 es
precision highp float;
in vec2 m; out vec4 c;
uniform sampler2D img,obj; uniform vec4 lampe,dia; uniform vec3 cam; uniform float face;
${E.LIRE_OMBRE}
const vec4 CI=vec4(${CADRE.map((v) => v.toFixed(3)).join(",")});
const float K=${(LARGE / TOUT).toFixed(6)};
vec3 lis(sampler2D t,vec2 u){vec3 x=texture(t,u).rgb;return x*x*1.6;}
vec3 lis0(sampler2D t,vec2 u){vec3 x=textureLod(t,u,0.).rgb;return x*x*1.6;}
vec3 ton(vec3 x){x=max(x,0.);return pow(x*(1.+x*.06)/(1.+x*.16),vec3(1./2.2));}
float bande(float i){return (${LARGE}.+16.*i+8.)/${TOUT}.;}
void main(){
  vec2 u=(m-CI.xy)/CI.zw;
  float v=clamp(1.-u.y,.002,.998)*.5;
  vec2 q=vec2(clamp(u.x,.003,.997)*K,v);
  vec3 T=lis(img,q),C=lis(img,q+vec2(0.,.5));
  vec3 P=vec3(m,0.);
  // au-delà de l'image, le mur, la plinthe et le carrelage continuent
  float dedans=smoothstep(0.,.05,u.x)*(1.-smoothstep(.95,1.,u.x))*smoothstep(0.,.02,u.y);
  if(m.y<0.){float t=cam.y/(cam.y-m.y);P=cam+(vec3(m,0.)-cam)*t;}
  if(dedans<1.){
    vec3 a,b;
    if(m.y<-.001){
      vec2 f=vec2(P.x+11.05,11.-P.z)/.22,w=fwidth(f)*.7;
      vec2 d=abs(fract(f)-.5);
      float da=mod(floor(f.x)+floor(f.y),2.);
      vec3 a0=lis0(img,vec2(bande(2.),v)),a1=lis0(img,vec2(bande(3.),v)),b0=lis0(img,vec2(bande(2.),v+.5)),b1=lis0(img,vec2(bande(3.),v+.5));
      float j=max(smoothstep(.491-w.x,.491+w.x,d.x),smoothstep(.491-w.y,.491+w.y,d.y));
      a=mix(mix(a0,a1,da),a0*vec3(.42,.36,.28),j);b=mix(mix(b0,b1,da),b0*vec3(.42,.36,.28),j);
    }else{
      float k=step(.5,u.x);
      a=lis0(img,vec2(bande(k),v));b=lis0(img,vec2(bande(k),v+.5));
    }
    T=mix(a,T,dedans);C=mix(b,C,dedans);
  }
  // à quelle profondeur est ce que l'on voit : sol, bord ou dessous de la planche, mur
  if(m.x>-1.0159&&m.x<.6910){
    if(m.y>1.408&&m.y<1.4371) P=cam+(vec3(m,0.)-cam)*(5.765/6.);
    else if(m.y>1.392&&m.y<=1.408) P=cam+(vec3(m,0.)-cam)*(.392/(m.y-1.));
  }
  float s=ombreMur(P.xy-lampe.xy*(P.z/lampe.z));
  vec3 x=C+(T-C)*(1.-s);
  // le diabolo, devant ; posé, le bord de la planche en cache le pied
  float f=cam.z/(cam.z-dia.z);
  vec2 o=cam.xy+(dia.xy-cam.xy)*f,d=(m-o)/f;
  float a=-dia.w;
  d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
  vec2 w=(d+vec2(.08,.066))/vec2(.16,.132);
  if(w.x>0.&&w.y>0.&&w.x<1.&&w.y<1.&&!(dia.z<.235&&m.y<1.4371&&dia.y>1.42)){
    float l=max(0.,log2(length(dFdx(d))*1500.)),e=exp2(ceil(l))/float(textureSize(obj,0).y); // e : ni fil ni liseré au bord de l'image
    vec2 g=vec2((clamp(w.x,.004,.996)+face)/8.,clamp(1.-w.y,e,1.-e)*.5);
    float al=textureLod(obj,g+vec2(0.,.5),l).r;
    vec3 k=textureLod(obj,g,l).rgb;
    x=mix(x,k*k*1.6,al);
  }
  c=vec4(ton(x),1.);
}`;

  /* le numéro, daté : écart des baguettes (l), hauteur (y), distance (z), genoux (g), pointe des pieds (p) */
  const NUM = [
    { t: 0, l: [0.2], y: [0.8], z: [0.6], g: [0], p: [0] },
    { t: 3.0, l: [0.22], y: [0.9], z: [0.6], g: [0], p: [0] },
    { t: 3.45, l: [0.3], y: [0.92], z: [0.62], g: [0.02], p: [0] },
    { t: 3.62, l: [0.27], y: [0.9], z: [0.62], g: [0.02], p: [0] },
    { t: 3.95, l: [0.17], y: [0.85], z: [0.62], g: [0.055], p: [0] },
    { t: 4.4, l: [0.19], y: [0.88], z: [0.62], g: [0.02], p: [0] },
    { t: 6.95, l: [0.19], y: [0.88], z: [0.62], g: [0.02], p: [0] },
    { t: 7.2, l: [0.13], y: [0.77], z: [0.62], g: [0.09], p: [0] },
    { t: 7.45, l: [0.4], y: [1.05], z: [0.6], g: [0], p: [0.05] },
    { t: 7.7, l: [0.41], y: [1.1], z: [0.58], g: [0], p: [0.03] },
    { t: 8.4, l: [0.41], y: [1.14], z: [0.58], g: [0.01], p: [0.02] },
    { t: 8.75, l: [0.18], y: [0.88], z: [0.62], g: [0.06], p: [0] },
    { t: 9.1, l: [0.19], y: [0.88], z: [0.62], g: [0.02], p: [0] },
    { t: 9.95, l: [0.19], y: [0.88], z: [0.62], g: [0.02], p: [0] },
    { t: 10.2, l: [0.12], y: [0.75], z: [0.62], g: [0.1], p: [0] },
    { t: 10.45, l: [0.4], y: [1.06], z: [0.6], g: [0], p: [0.06] },
    { t: 10.8, l: [0.38], y: [1.12], z: [0.52], g: [0.0], p: [0.06] },
    { t: 11.52, l: [0.41], y: [1.14], z: [0.58], g: [0.01], p: [0.01] },
    { t: 11.9, l: [0.17], y: [0.86], z: [0.62], g: [0.07], p: [0] },
    { t: 12.3, l: [0.19], y: [0.88], z: [0.62], g: [0.02], p: [0] },
    { t: 12.75, l: [0.19], y: [0.88], z: [0.62], g: [0.02], p: [0] },
    { t: 13.0, l: [0.13], y: [0.77], z: [0.62], g: [0.09], p: [0] },
    { t: 13.25, l: [0.4], y: [1.06], z: [0.6], g: [0], p: [0.05] },
    { t: 13.6, l: [0.32], y: [1.02], z: [0.55], g: [0], p: [0.03] },
    { t: 14.2, l: [0.2], y: [0.8], z: [0.5], g: [0], p: [0] },
    { t: 17, l: [0.2], y: [0.8], z: [0.6], g: [0], p: [0] },
  ];
  const DUREE = 17;
  const CHUTE = 3.05, RECU = 3.62, VOLS = [[7.45, 8.4], [10.45, 11.52], [13.25, 14.07]]; // tombe de l'étagère ; lancé, rattrapé ; le dernier vol finit sur la planche

  class Vendeur {
    constructor() {
      this.enf = new E.Enfant(8, { x: 0.84, z: 0.26, sol: 0, tour: TOUR });
      this.enf.corps.creux = 1.9;
      this.t = 0.2;
      this.d = { p: PLACE.slice(), psi: 0, rot: 0 };
      this.regard = [0, 0];
      /* départs et arrivées des vols */
      this.vols = VOLS.map(([a, b], i) => {
        const p0 = this.fil(a).d, p1 = i === 2 ? PLACE : this.fil(b).d, T = b - a;
        return { a, b, p0, v: [(p1[0] - p0[0]) / T, (p1[1] - p0[1]) / T + (G * T) / 2, (p1[2] - p0[2]) / T] };
      });
      this.avance(0);
    }
    /* un point du repère de l'enfant, sans la pirouette */
    ici(p) {
      const e = this.enf, r = M.axe([0, 1, 0], TOUR);
      return V.plus([e.x, e.sol, e.z], M.vec(r, V.fois(p, e.e)));
    }
    /* bouts des baguettes, et creux de la corde quand le diabolo y pèse */
    fil(t) {
      const k = A.joue(NUM, t), joue = doux(3.9, 4.5, t) * (1 - doux(6.7, 7.05, t)) + doux(8.8, 9.2, t) * (1 - doux(9.7, 10.05, t)) + doux(11.95, 12.3, t) * (1 - doux(12.5, 12.85, t));
      const h = 0.105 * sin((t - 4.2) * 2 * PI * 1.12) * joue;
      const l = [k.l[0], k.y[0] + h, k.z[0]], r = [-k.l[0], k.y[0] - h, k.z[0]];
      const a = this.ici(l), b = this.ici(r), dx = b[0] - a[0], dz = b[2] - a[2], d = Math.hypot(dx, dz), si = Math.min(0.985, d / CORDE), co = Math.sqrt(1 - si * si);
      const l1 = borne((CORDE + (a[1] - b[1]) / co) / 2, 0.02, CORDE - 0.02);
      return { l, r, a, b, k, h, d: [a[0] + (dx / d) * l1 * si, a[1] - l1 * co, a[2] + (dz / d) * l1 * si], ecart: d };
    }
    avance(dt) {
      this.t += dt;
      if (this.t > DUREE) this.t -= DUREE;
      const t = this.t, e = this.enf, f = this.fil(t), D = this.d;
      /* ---- le diabolo ---- */
      let ou = "corde";
      const vol = this.vols.find((v) => t >= v.a && t < v.b);
      if (t < CHUTE - 0.32 || t >= this.vols[2].b) {
        ou = "planche";
        const s = t - this.vols[2].b, r = s >= 0 ? s : 9;
        /* deux petits rebonds, puis plus rien */
        const saut = r < 0.17 ? 4.9 * r * (0.17 - r) * 1.0 : r < 0.27 ? 4.9 * (r - 0.17) * (0.27 - r) : 0;
        D.p = [PLACE[0], PLACE[1] + saut, PLACE[2]];
        D.psi = 0;
        D.rot = 0.09 * Math.exp(-r * 5) * sin(r * 24);
      } else if (t < CHUTE) {
        /* il roule vers le bord */
        const s = t - (CHUTE - 0.32), k = s / 0.32;
        D.p = [PLACE[0], PLACE[1] - 0.012 * k * k * k, mele(PLACE[2], 0.27, k * k)];
        D.psi = 4 * k * k;
        D.rot = 0;
      } else if (t < RECU) {
        const T = RECU - CHUTE, s = t - CHUTE, a = [PLACE[0], PLACE[1] - 0.012, 0.27], b = this.fil(RECU).d, vy = (b[1] - a[1]) / T + (G * T) / 2;
        D.p = [mele(a[0], b[0], s / T), a[1] + vy * s - (G * s * s) / 2, mele(a[2], b[2], s / T)];
        D.psi = mele(4, 26, s / T);
        D.rot = 0.16 * sin((s / T) * PI);
        ou = "air";
      } else if (vol) {
        const s = t - vol.a, T = vol.b - vol.a, k = s / T, fin = vol === this.vols[2];
        D.p = [vol.p0[0] + vol.v[0] * s, vol.p0[1] + vol.v[1] * s - (G * s * s) / 2, vol.p0[2] + vol.v[2] * s];
        D.psi = fin ? mele(24, 0, doux(0.2, 0.95, k)) + 16 * sin(k * PI) : 24 + 26 * sin(k * PI);
        D.rot = (fin ? 0.3 : -0.42) * sin(k * PI) * (1 - 0.3 * k);
        ou = "air";
      } else {
        D.p = f.d;
        D.psi = 24 + 5 * sin(t * 3.1);
        D.rot = -f.h * 0.9 + 0.035 * sin(t * 5);
      }
      this.ou = ou;
      /* ---- l'enfant ---- */
      const pir = doux(10.42, 11.3, t) * 2 * PI; // une pirouette pendant le deuxième vol
      e.tour = TOUR - pir;
      const k = f.k, sage = 1 - doux(2.0, 2.9, t) * (1 - doux(14.2, 14.75, t)), pousse = doux(1.75, 2.55, t) * (1 - doux(CHUTE - 0.02, CHUTE + 0.3, t));
      const S = { l: V.unite([0.16, 0.22, 1]), r: V.unite([-0.16, 0.22, 1]) }, L = BATON / e.e;
      const derr = { l: { h: [0.055, 0.6, -0.13], s: [-0.35, -0.75, -0.55] }, r: { h: [-0.055, 0.6, -0.13], s: [0.3, -0.8, -0.5] } };
      const libre = {}, bouts = {}, tenues = {};
      const Rt = M.axe([0, 1, 0], e.tour);
      /* le bout de la baguette droite va toucher le diabolo rangé */
      const touche = [PLACE[0] + 0.012, PLACE[1] + 0.035 - 0.03 * doux(CHUTE - 0.42, CHUTE - 0.3, t), mele(0.16, 0.24, doux(CHUTE - 0.32, CHUTE, t))];
      const cible = V.avance(touche, V.unite([0.5, 0.35, 0.2]), 0.055 * (1 - doux(CHUTE - 0.5, CHUTE - 0.34, t)) + 0.012 * sin(t * 7) * (1 - doux(2.4, 2.6, t)));
      for (const c of ["l", "r"]) {
        const j = f[c], h0 = V.avance(j, S[c], -L), w = c === "l" ? 1 : -1;
        let h = e.versPiece(V.mele(h0, derr[c].h, sage)), s = V.unite(M.vec(Rt, V.mele(S[c], V.unite(derr[c].s), sage)));
        /* de derrière à devant, les mains contournent les hanches */
        const cont = 4 * sage * (1 - sage);
        h = V.plus(h, M.vec(Rt, [w * 0.13 * cont, 0.02 * cont, 0]));
        if (c === "r" && pousse > 0) {
          const ep = e.versPiece([-0.13, 1.0, 0.02]), dir = V.unite(V.moins(cible, ep)), hp = V.avance(cible, dir, -BATON);
          h = V.mele(h, hp, pousse);
          s = V.unite(V.mele(s, dir, pousse));
        }
        bouts[c] = V.avance(h, s, BATON);
        /* la main ferme sur la baguette : doigts en travers */
        const ext = V.unite(V.croix(s, [0, 1, 0.01])), haut = V.croix(ext, s);
        const paume = V.fois(ext, w * (V.dot(ext, M.vec(Rt, [1, 0, 0])) > 0 ? -1 : 1));
        /* (la main est réglée pour une orange de quatre centimètres : la baguette, plus fine, est plus près de la paume) */
        libre[c] = { p: V.avance(h, paume, 0.03 * e.e), vers: V.plus(V.fois(s, 0.75), V.fois(haut, 0.35)), paume };
        tenues[c] = h;
      }
      this.baguettes = bouts;
      this.mains = tenues;
      /* il suit le diabolo des yeux ; pris en faute, il regarde ailleurs */
      const te = e.versPiece([0, 1.12, 0.04]), v = M.vec(M.t(Rt), V.moins(D.p, te));
      let ly = borne(Math.atan2(v[0], Math.max(0.12, v[2])), -0.9, 0.9), lp = Math.atan2(v[1], Math.hypot(v[0], v[2]));
      const ail = doux(14.55, 14.95, t) + (1 - doux(0.7, 1.15, t));
      const flane = t > 14 ? mele(0.75, -0.7, doux(15.7, 16.1, t)) : mele(-0.7, -0.2, doux(0.35, 0.75, t));
      ly = mele(ly, flane, borne(ail, 0, 1));
      lp = mele(lp, 0.3, borne(ail, 0, 1));
      const vite = dt ? 1 - Math.exp(-dt * 16) : 1;
      this.regard = [mele(this.regard[0], ly, vite), mele(this.regard[1], lp, vite)];
      const [ry, rp] = this.regard, pt = k.p[0] + 0.045 * pousse + 0.022 * (1 + sin(t * 4.6)) * sage * doux(14.9, 15.2, t) * (1 - doux(16.3, 16.6, t));
      const q = {
        bassin: [0.02 * f.h * 5, -0.012 - k.g[0] + pt * 0.75, 0], assise: [k.g[0] * 1.5, 0, 0],
        dos: [-0.05 + k.g[0] * 1.2 - 0.1 * Math.max(0, rp - 0.4) - 0.06 * sage, 0.12 * ry, 0.35 * f.h - 0.08 * pousse],
        cou: [-rp * 0.4, ry * 0.4, 0], tete: [-rp * 0.45, ry * 0.5, 0.05 * onde(t * 0.8, 3)],
        epaules: [0.04 + 0.12 * doux(0.95, 1.2, k.y[0]), 0.04 + 0.12 * doux(0.95, 1.2, k.y[0]) + 0.28 * pousse],
        cl: [0.8, -0.65, -0.35], cr: [-0.8, -0.65, -0.35],
        pl: [0.12, pt, 0.05], pr: [-0.12, pt, -0.03], ol: [0.25, -pt * 11, 1], or: [-0.25, -pt * 11, 1], hl: [0, 1, pt * 9], hr: [0, 1, pt * 9], gl: [0.25, 0, 1], gr: [-0.25, 0, 1],
      };
      const mou = 0.4 * sin(t * 7.1) * Math.abs(k.g[0]) * 8;
      e.prend({ ...q, epi: [0.3 * mou, 0, 0.2 * mou] }, libre);
      /* ---- la corde ---- */
      const a = bouts.l, b = bouts.r, pts = [a];
      if (ou === "corde") pts.push(V.avance(D.p, [0, 1, 0], -0.006), b);
      else {
        const d = V.long(V.moins(a, b)), fl = d >= CORDE ? 0 : Math.sqrt(Math.max(0, 0.375 * d * (CORDE - d))) * (1 + 0.6 * (1 - d / CORDE)), n = 12;
        for (let i = 1; i <= n; i++) {
          const u = i / n, p = V.mele(a, b, u);
          p[1] = Math.max(0.01, p[1] - 4 * fl * u * (1 - u));
          pts.push(p);
        }
      }
      this.corde = pts;
    }
    formes(F) {
      const D = this.d;
      for (const c of ["l", "r"]) {
        const h = this.mains[c], b = this.baguettes[c];
        F.baton(V.mele(b, h, 1.12), b, 0.0085, 0.006);
        F.baton(V.mele(b, h, 1.1), V.mele(b, h, 0.9), 0.024); // les doigts, serrés autour
      }
      for (let i = 1; i < this.corde.length; i++) F.baton(this.corde[i - 1], this.corde[i], 0.0034);
      const a = (D.psi * PI) / 180, ax = M.vec(M.axe([0, 0, 1], D.rot), [Math.cos(a), 0, -sin(a)]);
      F.tourne([[0, -0.0625], [0.0535, -0.0625], [0.05, -0.045], [0.043, -0.031], [0.032, -0.019], [0.02, -0.011], [0.0075, -0.007], [0.0075, 0.007], [0.02, 0.011], [0.032, 0.019], [0.043, 0.031], [0.05, 0.045], [0.0535, 0.0625], [0, 0.0625]], M.vers([0, 1, 0], ax), D.p, 26);
    }
  }

  const OMBRE = [-0.3, -0.25, 1.95, 2.7], POINTS = [1040, 1440];
  class SceneHistoire {
    constructor(bloc) {
      this.nom = "histoire";
      this.bloc = bloc;
      this.toile = bloc.querySelector("canvas");
      this.texte = bloc.querySelector(".histoire-texte");
      this.suitDefilement = true;
      this.v = new Vendeur();
    }
    async charge(gl) {
      const [a, b] = await Promise.all(["rayon.webp", "diabolo.webp"].map((n) => E.charge(MO.base + "img/" + n)));
      this.tImg = E.texture(gl, a, { mip: true });
      this.tObj = E.texture(gl, b, { mip: true });
      this.prog = E.programme(gl, E.PLEIN, FS);
      this.omb = new E.Ombres(gl, POINTS, E.accueil && E.accueil.omb);
      this.F = new E.Formes(gl);
      this.programmes = [this.prog, this.omb.prog, this.F.prog];
    }
    arrive() {
      this.bloc.classList.add("vivant");
      this.mesure();
    }
    mesure() {
      const L = this.toile.clientWidth, h = this.toile.clientHeight;
      if (!L || !h) return;
      const large = L / innerHeight >= 1.05;
      let s, x0, y0;
      if (large) {
        s = Math.min(h / 2.5, L / 3.72);
        x0 = 1.5 - L / s;
        y0 = -0.33;
      } else {
        /* la toile passe sous le texte : le diabolo peut voler haut */
        const bas = h - this.texte.offsetTop - this.texte.offsetHeight;
        s = bas / 2.27;
        y0 = -0.25;
        /* la page descend, le regard glisse de la chouette à l'enfant */
        const r = this.toile.getBoundingClientRect(), k = doux(0.86, 0.36, (r.bottom - bas / 2) / innerHeight), l = L / s;
        const c0 = -1.12 + l / 2, c1 = 1.36 - l / 2;
        x0 = (c0 < c1 ? mele(c0, c1, k) : 0.12) - l / 2;
      }
      this.zone = [x0, y0, x0 + L / s, y0 + h / s];
    }
    get bouge() {
      return true;
    }
    calme(oui) {
      if (oui) {
        this.v.t = 5.05;
        this.v.avance(0);
      }
    }
    avance(dt) {
      if (dt) this.v.avance(dt);
    }
    peint(gl, w, h) {
      const S = E.SOLEIL, F = this.F.vide(), v = this.v, p = this.prog, lampe = [S[0], S[1], S[2], 0];
      v.formes(F);
      this.omb.peins([v.enf.corps], { lampe, cadre: OMBRE, loin: 1.2, plus: (g, o) => F.peins(g, o) });
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.useProgram(p.id);
      const tex = (i, t, n) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(p.u(n), i);
      };
      tex(0, this.tImg, "img");
      tex(1, this.tObj, "obj");
      tex(2, this.omb.tex, "ombre");
      gl.activeTexture(gl.TEXTURE0);
      gl.uniform4fv(p.u("zone"), this.zone);
      gl.uniform4fv(p.u("lampe"), lampe);
      gl.uniform4f(p.u("dia"), v.d.p[0], v.d.p[1], v.d.p[2], v.d.rot);
      gl.uniform1f(p.u("face"), borne(Math.round(v.d.psi / 8), 0, 7));
      gl.uniform3fv(p.u("cam"), CAM);
      gl.uniform4fv(p.u("cadre"), OMBRE);
      gl.uniform1f(p.u("loin"), 1.2);
      gl.uniform1f(p.u("flou"), 0.022);
      gl.uniform1f(p.u("coteOmbre"), this.omb.n);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  E.SceneHistoire = SceneHistoire;
})();
