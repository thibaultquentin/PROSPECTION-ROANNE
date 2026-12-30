/* L'ombre : un corps d'enfant (ou de grand) que l'on ne voit jamais, posé en direct, projeté sur un mur.
   Le corps vient de corps.js (MakeHuman, CC0). Mètres, y vers le haut, visage vers +z. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, borne } = E, C = window.CORPS;
  const NOS = C.os.length, IO = {};
  C.os.forEach((o, i) => (IO[o] = i));

  /* ---- lecture du fichier ---- */
  const brut = Uint8Array.from(atob(C.b64), (c) => c.charCodeAt(0));
  delete C.b64;
  let o = 0;
  const lit = (T, n) => {
    const t = new T(brut.buffer, o, n);
    o += t.byteLength + (t.byteLength % 2);
    return t;
  };
  const N = C.n;
  const POS = C.ages.map(() => lit(Int16Array, N * 3));
  const MAINS = lit(Uint16Array, C.mains);
  const CREUX = C.ages.map(() => lit(Int16Array, C.mains * 3));
  const INDOS = lit(Uint8Array, N * 4);
  const POIDS = lit(Uint8Array, N * 4);
  const TRI = lit(Uint16Array, C.tri * 3);

  /* ---- la forme à un âge donné : mélange des deux âges voisins ---- */
  function forme(age) {
    const A = C.ages;
    let i = 0;
    while (i < A.length - 2 && age > A[i + 1]) i++;
    const t = borne((age - A[i]) / (A[i + 1] - A[i]), 0, 1), e = C.ech;
    const p = new Float32Array(N * 3), d = new Float32Array(N * 3), a = POS[i], b = POS[i + 1];
    for (let k = 0; k < p.length; k++) p[k] = (a[k] + (b[k] - a[k]) * t) * e;
    const ca = CREUX[i], cb = CREUX[i + 1];
    for (let k = 0; k < MAINS.length; k++) for (let j = 0; j < 3; j++) d[MAINS[k] * 3 + j] = (ca[k * 3 + j] + (cb[k * 3 + j] - ca[k * 3 + j]) * t) * e;
    const J = [], ja = C.articulations[i], jb = C.articulations[i + 1];
    for (let k = 0; k < NOS; k++) J.push([0, 1, 2].map((j) => ja[k * 3 + j] + (jb[k * 3 + j] - ja[k * 3 + j]) * t));
    const bouts = {};
    for (const n in C.bouts[i]) bouts[n] = V.mele(C.bouts[i][n], C.bouts[i + 1][n], t);
    return { age, p, d, J, bouts, haut: C.tailles[i] + (C.tailles[i + 1] - C.tailles[i]) * t };
  }

  /* bras ou jambe : place du coude (ou du genou) pour atteindre un point */
  function plie(a, but, l1, l2, pole) {
    let d = V.moins(but, a), L = V.long(d);
    const max = (l1 + l2) * 0.998, min = Math.abs(l1 - l2) * 1.02 + 1e-4;
    const u = V.unite(d);
    if (L > max) L = max;
    if (L < min) L = min;
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    const n = V.unite(V.aplat(pole, u));
    return { coude: V.avance(V.avance(a, u, x), n, h), bout: V.avance(a, u, L) };
  }

  /* ---- une silhouette ---- */
  class Corps {
    constructor(age) {
      this.mat = new Float32Array(NOS * 12);
      this.vers = 0;
      this.age(age);
    }
    age(a) {
      if (this.f && Math.abs(this.f.age - a) < 1e-4) return;
      this.f = forme(a);
      this.vers++;
    }
    /* pose : { bassin:[x,y,z], assise:R, dos:[x,y,z], cou:[…], tete:[…], epaules:[g, d],
       mains:{ l:{ p, vers, paume, pole }, r:{…} }, pieds:{ l:{ p, vers, pole }, r:{…} }, queue:[x,y,z] } */
    pose(q) {
      const { J, bouts: B } = this.f, R = new Array(NOS), P = new Array(NOS);
      const met = (n, r, p) => {
        const i = IO[n];
        R[i] = r;
        P[i] = p;
      };
      const suit = (n, parent, r) => {
        const i = IO[n], k = IO[parent];
        const p = V.plus(P[k], M.vec(R[k], V.moins(J[i], J[k])));
        met(n, r ? M.fois(R[k], r) : R[k], p);
      };
      met("pelvis", q.assise || M.I, q.bassin);
      const dos = q.dos || [0, 0, 0], tiers = M.euler(dos[0] / 3, dos[1] / 3, dos[2] / 3);
      suit("spine_01", "pelvis", tiers);
      suit("spine_02", "spine_01", tiers);
      suit("spine_03", "spine_02", tiers);
      const cou = q.cou || [0, 0, 0], tete = q.tete || [0, 0, 0];
      suit("neck_01", "spine_03", M.euler(cou[0], cou[1], cou[2]));
      suit("head", "neck_01", M.euler(tete[0], tete[1], tete[2]));
      const qu = q.queue || [0, 0, 0], ei = q.epi || [0, 0, 0];
      suit("queue", "head", M.euler(qu[0], qu[1], qu[2]));
      suit("epi", "head", M.euler(ei[0], ei[1], ei[2]));
      for (const c of ["l", "r"]) {
        const s = c === "l" ? 1 : -1, ep = (q.epaules || [0, 0])[c === "l" ? 0 : 1];
        suit("clavicle_" + c, "spine_03", M.axe([0, 0, 1], s * ep));
        /* bras */
        const m = q.mains && q.mains[c], iu = IO["upperarm_" + c], il = IO["lowerarm_" + c], ih = IO["hand_" + c], ic = IO["clavicle_" + c];
        const a = V.plus(P[ic], M.vec(R[ic], V.moins(J[iu], J[ic])));
        const d0 = V.moins(J[il], J[iu]), d1 = V.moins(J[ih], J[il]), l1 = V.long(d0), l2 = V.long(d1);
        const but = (m && m.p) || V.avance(a, [s * 0.18, -1, 0.05], (l1 + l2) * 0.93);
        const pole = (m && m.pole) || [s * 0.6, -0.5, -0.7];
        const { coude, bout } = plie(a, but, l1, l2, pole);
        const dh = V.moins(bout, coude);
        met("upperarm_" + c, M.fois(M.vers(M.vec(R[ic], d0), V.moins(coude, a)), R[ic]), a);
        const f = (m && m.vers) || dh, n = (m && m.paume) || [-s, 0, 0.2];
        const Rm = M.cadre(B["vers_" + c], B["paume_" + c], f, n);
        /* l'avant-bras prend la moitié de la rotation du poignet */
        const Rs = M.fois(M.vers(M.vec(R[iu], d1), dh), R[iu]);
        const u = V.unite(dh), n1 = V.unite(V.aplat(M.vec(Rs, B["paume_" + c]), u)), n2 = V.unite(V.aplat(M.vec(Rm, B["paume_" + c]), u));
        let ang = Math.atan2(V.dot(V.croix(n1, n2), u), V.dot(n1, n2));
        met("lowerarm_" + c, M.fois(M.axe(u, ang * 0.55), Rs), coude);
        met("hand_" + c, Rm, bout);
      }
      for (const c of ["l", "r"]) {
        const s = c === "l" ? 1 : -1, m = q.pieds && q.pieds[c];
        const it = IO["thigh_" + c], ic = IO["calf_" + c], ip = IO["foot_" + c], ib = IO["ball_" + c], k = IO.pelvis;
        const a = V.plus(P[k], M.vec(R[k], V.moins(J[it], J[k])));
        const d0 = V.moins(J[ic], J[it]), d1 = V.moins(J[ip], J[ic]), l1 = V.long(d0), l2 = V.long(d1);
        const but = (m && m.p) || V.avance(a, [s * 0.05, -1, 0], (l1 + l2) * 0.997);
        const { coude, bout } = plie(a, but, l1, l2, (m && m.pole) || [s * 0.15, 0, 1]);
        const dh = V.moins(bout, coude);
        met("thigh_" + c, M.fois(M.vers(M.vec(R[k], d0), V.moins(coude, a)), R[k]), a);
        met("calf_" + c, M.fois(M.vers(M.vec(R[it], d1), dh), R[it]), coude);
        const v = (m && m.vers) || [s * 0.18, 0, 1], h = (m && m.haut) || [0, 1, 0];
        const Rp = M.cadre(B["pointe_" + c], [0, 1, 0], v, h);
        met("foot_" + c, Rp, bout);
        const orteils = (m && m.orteils) || 0;
        const pb = V.plus(bout, M.vec(Rp, V.moins(J[ib], J[ip])));
        met("ball_" + c, orteils ? M.fois(Rp, M.axe(V.croix([0, 1, 0], B["pointe_" + c]), -orteils)) : Rp, pb);
      }
      /* matrices : x' = R (x - J) + P */
      const m = this.mat;
      for (let i = 0; i < NOS; i++) {
        const r = R[i], t = V.moins(P[i], M.vec(r, J[i]));
        m.set([r[0], r[1], r[2], t[0], r[3], r[4], r[5], t[1], r[6], r[7], r[8], t[2]], i * 12);
      }
      this.R = R;
      this.P = P;
      return this;
    }
    /* un point du corps, une fois posé */
    point(nom, os) {
      const i = IO[os], p = this.f.bouts[nom] || this.f.J[IO[nom]];
      return V.plus(this.P[i], M.vec(this.R[i], V.moins(p, this.f.J[i])));
    }
  }

  /* ---- la carte graphique ---- */
  const SOMMETS = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 creux;
layout(location=2) in vec4 os;
layout(location=3) in vec4 poids;
uniform vec4 B[${NOS * 3}];
uniform vec4 lampe;   // direction du soleil (w=0) ou place de la lampe (w=1)
uniform vec4 cadre;   // x0, y0, largeur, hauteur du mur couvert
uniform vec4 plan;    // plan qui reçoit : normale, distance (le mur : 0,0,1,0)
uniform float main_;
uniform float loin;
out float vz;
void main(){
  vec4 p=vec4(pos+creux*main_,1.);
  vec3 q=vec3(0.);
  for(int k=0;k<4;k++){int i=int(os[k]+.5)*3;q+=poids[k]*vec3(dot(B[i],p),dot(B[i+1],p),dot(B[i+2],p));}
  float h=q.z;
  // on garde l'écriture homogène : la lampe peut être proche
  vec4 s;
  if(lampe.w<.5){ s=vec4(q-lampe.xyz*(q.z/lampe.z),1.); }
  else { float l=lampe.z; s=vec4((q.xy*l-lampe.xy*q.z),0.,l-q.z); }
  vec2 c=(s.xy-cadre.xy*s.w)/cadre.zw*2.-s.w;
  gl_Position=vec4(c,0.,s.w);
  vz=clamp(h/loin,0.,1.);
}`;
  const PIXELS = `#version 300 es
precision highp float;
in float vz;
out vec4 c;
void main(){c=vec4(1.,vz,0.,1.);}`;

  /* objets simples (assiette, chaise, livre…) projetés comme les corps : des triangles donnés à chaque image */
  const SOMMETS_F = `#version 300 es
precision highp float;
layout(location=0) in vec3 q;
uniform vec4 lampe,cadre;
uniform float loin;
out float vz;
void main(){
  vec4 s;
  if(lampe.w<.5) s=vec4(q-lampe.xyz*(q.z/lampe.z),1.);
  else { float l=lampe.z; s=vec4((q.xy*l-lampe.xy*q.z),0.,l-q.z); }
  gl_Position=vec4((s.xy-cadre.xy*s.w)/cadre.zw*2.-s.w,0.,s.w);
  vz=clamp(q.z/loin,0.,1.);
}`;
  class Formes {
    constructor(gl) {
      this.gl = gl;
      this.prog = E.programme(gl, SOMMETS_F, PIXELS);
      this.v = new Float32Array(3 * 9000);
      this.n = 0;
      this.vao = gl.createVertexArray();
      this.b = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      gl.bufferData(gl.ARRAY_BUFFER, this.v.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    }
    vide() {
      this.n = 0;
      return this;
    }
    tri(a, b, c) {
      const v = this.v;
      if (this.n + 9 > v.length) return;
      for (const p of [a, b, c]) {
        v[this.n++] = p[0];
        v[this.n++] = p[1];
        v[this.n++] = Math.max(0, p[2]);
      }
    }
    quad(a, b, c, d) {
      this.tri(a, b, c);
      this.tri(a, c, d);
    }
    /* bâton de a à b, vu de la lampe : un ruban à bouts ronds suffit */
    baton(a, b, r, r2 = r) {
      const u = V.unite(V.moins(b, a)), w = V.unite(V.croix(u, [0, 0, 1])), x = V.long(V.croix(u, [0, 0, 1])) < 0.05 ? [1, 0, 0] : w;
      this.quad(V.avance(a, x, r), V.avance(a, x, -r), V.avance(b, x, -r2), V.avance(b, x, r2));
      this.disque(a, [0, 0, 1], r, 10);
      this.disque(b, [0, 0, 1], r2, 10);
    }
    disque(c, n, r, k = 28) {
      const z = V.unite(n), x = V.unite(V.croix(Math.abs(z[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], z)), y = V.croix(z, x);
      let p = V.avance(c, x, r);
      for (let i = 1; i <= k; i++) {
        const a = (i / k) * Math.PI * 2, q = V.avance(V.avance(c, x, r * Math.cos(a)), y, r * Math.sin(a));
        this.tri(c, p, q);
        p = q;
      }
    }
    /* objet tourné autour de son axe y : profil [[rayon, hauteur]…], posé en p et orienté par R */
    tourne(profil, R, p, k = 18) {
      const P = (r, h, i) => V.plus(p, M.vec(R, [r * Math.cos((i / k) * 6.28318), h, r * Math.sin((i / k) * 6.28318)]));
      for (let j = 0; j < profil.length - 1; j++)
        for (let i = 0; i < k; i++) this.quad(P(...profil[j], i), P(...profil[j], i + 1), P(...profil[j + 1], i + 1), P(...profil[j + 1], i));
    }
    /* pavé posé en p, demi-côtés d, orienté par R */
    pave(d, R, p) {
      const P = (x, y, z) => V.plus(p, M.vec(R, [x * d[0], y * d[1], z * d[2]]));
      for (const [i, j, k] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]])
        for (const s of [-1, 1]) {
          const c = (a, b) => {
            const v = [0, 0, 0];
            v[i] = a;
            v[j] = b;
            v[k] = s;
            return P(...v);
          };
          this.quad(c(-1, -1), c(1, -1), c(1, 1), c(-1, 1));
        }
    }
    peins(gl, { lampe, cadre, loin }) {
      if (!this.n) return;
      gl.useProgram(this.prog.id);
      gl.uniform4fv(this.prog.u("lampe"), lampe);
      gl.uniform4fv(this.prog.u("cadre"), cadre);
      gl.uniform1f(this.prog.u("loin"), loin);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.v.subarray(0, this.n));
      gl.bindVertexArray(this.vao);
      gl.drawArrays(gl.TRIANGLES, 0, this.n / 3);
      gl.bindVertexArray(null);
    }
  }

  class Ombres {
    /* taille : côté du carré, ou [largeur, hauteur] ; aine : une autre ombre de même taille, dont on reprend la mémoire de travail */
    constructor(gl, taille, aine) {
      this.gl = gl;
      [this.n, this.m] = Array.isArray(taille) ? taille : [taille || 768, taille || 768];
      const pareil = aine && aine.n === this.n && aine.m === this.m;
      this.prog = aine ? aine.prog : E.programme(gl, SOMMETS, PIXELS);
      this.cache = aine ? aine.cache : new Map();
      const n = this.n, m = this.m;
      this.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      this.niv = Math.floor(Math.log2(Math.max(n, m))) + 1;
      gl.texStorage2D(gl.TEXTURE_2D, this.niv, gl.RGBA8, n, m);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.fb = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
      if (aine) for (const k of ["ind", "bos", "bpo"]) this[k] = aine[k];
      if (pareil) {
        this.rb = aine.rb;
        this.fbm = aine.fbm;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return;
      }
      this.rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.rb);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), gl.RGBA8, n, m);
      this.fbm = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbm);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rb);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (aine) return;
      this.ind = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ind);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, TRI, gl.STATIC_DRAW);
      this.bos = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bos);
      gl.bufferData(gl.ARRAY_BUFFER, INDOS, gl.STATIC_DRAW);
      this.bpo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bpo);
      gl.bufferData(gl.ARRAY_BUFFER, POIDS, gl.STATIC_DRAW);
    }
    tampon(corps) {
      const gl = this.gl;
      let t = this.cache.get(corps);
      if (!t) {
        t = { vao: gl.createVertexArray(), p: gl.createBuffer(), d: gl.createBuffer(), vers: -1 };
        gl.bindVertexArray(t.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, t.p);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, t.d);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bos);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.bpo);
        gl.enableVertexAttribArray(3);
        gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ind);
        this.cache.set(corps, t);
      }
      gl.bindVertexArray(t.vao);
      if (t.vers !== corps.vers) {
        gl.bindBuffer(gl.ARRAY_BUFFER, t.p);
        gl.bufferData(gl.ARRAY_BUFFER, corps.f.p, gl.DYNAMIC_DRAW);
        gl.bindBuffer(gl.ARRAY_BUFFER, t.d);
        gl.bufferData(gl.ARRAY_BUFFER, corps.f.d, gl.DYNAMIC_DRAW);
        t.vers = corps.vers;
      }
    }
    /* dessine les corps (et ce que « plus » ajoute) dans la carte d'ombre d'un mur */
    peins(corps, { lampe, cadre, loin = 1.2, plus }) {
      const gl = this.gl, p = this.prog;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbm);
      gl.viewport(0, 0, this.n, this.m);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.MAX);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(p.id);
      gl.uniform4fv(p.u("lampe"), lampe);
      gl.uniform4fv(p.u("cadre"), cadre);
      gl.uniform1f(p.u("loin"), loin);
      for (const c of corps) {
        this.tampon(c);
        gl.uniform4fv(p.u("B[0]"), c.mat);
        gl.uniform1f(p.u("main_"), c.creux === undefined ? 1 : c.creux);
        const b = C.bornes, coupe = c.coiffure || "epi";
        gl.drawElements(gl.TRIANGLES, b[coupe === "nu" ? 0 : 1] * 3, gl.UNSIGNED_SHORT, 0);
        if (coupe === "queue") gl.drawElements(gl.TRIANGLES, (b[2] - b[1]) * 3, gl.UNSIGNED_SHORT, b[1] * 6);
      }
      gl.bindVertexArray(null);
      if (plus) plus(gl, { lampe, cadre, loin });
      gl.blendEquation(gl.FUNC_ADD);
      gl.disable(gl.BLEND);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fbm);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fb);
      gl.blitFramebuffer(0, 0, this.n, this.m, 0, 0, this.n, this.m, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, this.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
  }

  /* à recopier dans les nuanceurs qui lisent l'ombre : 0 = plein soleil, 1 = ombre */
  const LIRE = `
uniform sampler2D ombre; uniform vec4 cadre; uniform float loin, flou, coteOmbre, mini; // mini : pénombre au moins aussi large
const vec2 DISQUE[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));
float ombreMur(vec2 m){
  vec2 u=(m-cadre.xy)/cadre.zw;
  if(u.x<.002||u.y<.002||u.x>.998||u.y>.998) return 0.;
  vec4 g=textureLod(ombre,u,max(4.5,log2(flou*.45*coteOmbre/cadre.z)+.7)); // assez large pour voir venir toute la pénombre
  if(g.r<.002) return 0.;
  float z=g.g/g.r*loin, r=max(z*flou,max(.0015,mini)); // rayon de pénombre, en mètres
  vec2 e=r/cadre.zw;
  float l=max(0.,log2(r/cadre.z*coteOmbre*.55));
  float s=textureLod(ombre,u,l).r*2.;
  for(int i=0;i<12;i++) s+=textureLod(ombre,u+DISQUE[i]*e,l).r;
  return smoothstep(.02,.98,s/14.)*smoothstep(.002,.016,g.r);
}`;

  Object.assign(E, { Corps, Ombres, Formes, LIRE_OMBRE: LIRE, OS: IO, TAILLES: C.tailles, AGES: C.ages, brut: { poids: POIDS, os: INDOS, tri: TRI } });
})();
