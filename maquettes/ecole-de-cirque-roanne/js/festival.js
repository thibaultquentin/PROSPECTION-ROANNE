/* Le festival : l'ombre d'un enfant tire la nappe par deux points, et la nappe devient un chapiteau.
   Le tissu est calculé d'avance (fabrication/tente.py) ; ici on passe d'une pose à l'autre, on l'éclaire,
   on plante les fourchettes, la nuit tombe, et l'on joue à l'intérieur.
   Repère : sol à y = 0, milieu de la table à l'origine, visiteur du côté des z positifs ; en mètres. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, onde } = E, MO = E.moteur, A = E.attitudes;
  const COTE = 65, FIN = 52; // mailles de côté et dernière pose de tente-donnees.js
  let D = null; // 320 Ko, chargés quand la nappe approche
  const ZW = -1.15; // le mur du fond
  const CAM = [0, 1.62, 5.2];
  const LJ = [-1.35, 1.27, 3.4]; // la lumière du jour, basse : elle grandit l'ombre sur le mur
  const LN = [0, 0.34, -0.52]; // la lampe, dans le chapiteau
  const K = 0.33, ZA = 0.95, ZP = 0.2; // les artistes : échelle, plan où se lit leur ombre, place
  const XM = 0.46, HM = 1.38, RE = 0.7, R0 = 0.048;
  const G = 2 * COTE - 1; // mailles dessinées, deux fois plus fines que les poses

  /* ---- les poses ---- */
  let POSES = null;
  function poses() {
    if (POSES) return POSES;
    const n = D.n, b = Uint8Array.from(atob(D.b64), (c) => c.charCodeAt(0));
    let o = 0;
    const lit = () => {
      const q = new Int32Array(n * n);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          let v = b[o++];
          if (v === 128) {
            v = b[o] | (b[o + 1] << 8);
            o += 2;
            if (v > 32767) v -= 65536;
          } else if (v > 127) v -= 256;
          const a = i * n + j;
          q[a] = v + (i ? q[a - n] : 0) + (j ? q[a - 1] : 0) - (i && j ? q[a - n - 1] : 0);
        }
      return q;
    };
    POSES = D.poses.map(() => {
      const f = new Float32Array(n * n * 4);
      for (let x = 0; x < 4; x++) {
        const q = lit(), e = x < 3 ? D.pas : 1 / 200;
        for (let k = 0; k < q.length; k++) f[k * 4 + x] = q[k] * e;
      }
      return f;
    });
    D.b64 = null;
    const h = Uint8Array.from(atob(D.oranges), (c) => c.charCodeAt(0));
    POSES.oranges = new Int16Array(h.buffer);
    return POSES;
  }

  /* ---- la nappe ---- */
  class Nappe {
    constructor(gl) {
      this.gl = gl;
      const n = D.n;
      this.a = new Float32Array(n * n * 4);
      this.b = new Float32Array(n * G * 4);
      this.f = new Float32Array(G * G * 4);
      this.v = new Float32Array(G * G * 7);
      this.c = -1;
      this.vers = 0;
      /* place de chaque point quand la nappe est à plat : un carré replié en disque */
      const r0 = new Float32Array(n * n * 3), r1 = new Float32Array(n * G * 3), r = new Float32Array(G * G * 3);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const [x, y] = plat((j / (n - 1)) * 2 - 1, (i / (n - 1)) * 2 - 1);
          r0.set([x * D.rx, y * D.ry, Math.hypot(x, y)], (i * n + j) * 3);
        }
      /* affinée exactement comme les poses, pour que les raies restent droites */
      double(r0, r1, n, n, 3, 3 * n, 3, 3 * G, 3);
      double(r1, r, n, G, 3 * G, 3, 3 * G, 3, 3);
      const id = new Uint16Array((G - 1) * (G - 1) * 6);
      let k = 0;
      for (let i = 0; i < G - 1; i++)
        for (let j = 0; j < G - 1; j++) {
          const a = i * G + j;
          /* la diagonale suit les rayons du disque */
          if ((i < G >> 1) === (j < G >> 1)) id.set([a, a + G, a + G + 1, a, a + G + 1, a + 1], k);
          else id.set([a, a + G, a + 1, a + 1, a + G, a + G + 1], k);
          k += 6;
        }
      this.ni = k;
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.bv = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bv);
      gl.bufferData(gl.ARRAY_BUFFER, this.v.byteLength, gl.DYNAMIC_DRAW);
      for (const [l, t, d] of [[0, 3, 0], [1, 3, 12], [2, 1, 24]]) {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, t, gl.FLOAT, false, 28, d);
      }
      const br = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, br);
      gl.bufferData(gl.ARRAY_BUFFER, r, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);
      const bi = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bi);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, id, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }
    /* la nappe au cliché c (nombre à virgule) */
    pose(c) {
      if (Math.abs(c - this.c) < 1e-4) return false;
      this.c = c;
      const P = poses(), T = D.poses, n = D.n;
      let i = 0;
      while (i < T.length - 2 && c > T[i + 1]) i++;
      const h = T[i + 1] - T[i], t = borne((c - T[i]) / h, 0, 1), t2 = t * t, t3 = t2 * t;
      const w = [0, 2 * t3 - 3 * t2 + 1, 3 * t2 - 2 * t3, 0], h10 = (t3 - 2 * t2 + t) * h, h11 = (t3 - t2) * h;
      if (i > 0) {
        const g = T[i] - T[i - 1], al = h / (g * (g + h)), be = g / (h * (g + h));
        w[0] -= h10 * al;
        w[1] += h10 * (al - be);
        w[2] += h10 * be;
      }
      if (i < T.length - 2) {
        const g = T[i + 2] - T[i + 1], al = g / (h * (g + h)), be = h / (g * (g + h));
        w[1] -= h11 * al;
        w[2] += h11 * (al - be);
        w[3] += h11 * be;
      }
      const a = this.a, p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(T.length - 1, i + 2)];
      for (let k = 0; k < a.length; k++) a[k] = w[0] * p0[k] + w[1] * p1[k] + w[2] * p2[k] + w[3] * p3[k];
      /* deux fois plus fin, dans un sens puis dans l'autre */
      double(a, this.b, n, n, 4, 4 * n, 4, 4 * G, 4);
      double(this.b, this.f, n, G, 4 * G, 4, 4 * G, 4, 4);
      const f = this.f, v = this.v, L = G * 4;
      for (let i = 0; i < G; i++)
        for (let j = 0; j < G; j++) {
          const k = i * G + j, q = k * 4, o = k * 7;
          const g = j ? q - 4 : q, d = j < G - 1 ? q + 4 : q, h = i ? q - L : q, b = i < G - 1 ? q + L : q;
          const ax = f[d] - f[g], ay = f[d + 1] - f[g + 1], az = f[d + 2] - f[g + 2];
          const bx = f[b] - f[h], by = f[b + 1] - f[h + 1], bz = f[b + 2] - f[h + 2];
          let nx = by * az - bz * ay, ny = bz * ax - bx * az, nz = bx * ay - by * ax;
          const l = Math.hypot(nx, ny, nz) || 1;
          v[o] = f[q];
          v[o + 1] = f[q + 1];
          v[o + 2] = f[q + 2];
          v[o + 3] = nx / l;
          v[o + 4] = ny / l;
          v[o + 5] = nz / l;
          v[o + 6] = f[q + 3];
        }
      /* dans les quatre coins du carré, la maille est écrasée : on reprend la voisine */
      for (const [i, j, k, m] of [[0, 0, 1, 1], [0, G - 1, 1, G - 2], [G - 1, 0, G - 2, 1], [G - 1, G - 1, G - 2, G - 2]])
        for (let x = 3; x < 6; x++) v[(i * G + j) * 7 + x] = v[(k * G + m) * 7 + x];
      const gl = this.gl;
      gl.bindBuffer(gl.ARRAY_BUFFER, this.bv);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, v);
      this.vers++;
      return true;
    }
    /* un point de la nappe, donné par sa place à plat (rayon ro, angle th) */
    point(ro, th) {
      let [x, y] = carre(ro * Math.cos(th), ro * Math.sin(th));
      x = ((x + 1) / 2) * (G - 1);
      y = ((y + 1) / 2) * (G - 1);
      const j = Math.min(G - 2, Math.floor(x)), i = Math.min(G - 2, Math.floor(y)), u = x - j, w = y - i, f = this.f;
      return [0, 1, 2].map((k) => {
        const a = (i * G + j) * 4 + k, L = G * 4;
        return (f[a] * (1 - u) + f[a + 4] * u) * (1 - w) + (f[a + L] * (1 - u) + f[a + L + 4] * u) * w;
      });
    }
    dessine() {
      const gl = this.gl;
      gl.bindVertexArray(this.vao);
      gl.drawElements(gl.TRIANGLES, this.ni, gl.UNSIGNED_SHORT, 0);
      gl.bindVertexArray(null);
    }
  }
  function plat(x, y) {
    if (!x && !y) return [0, 0];
    if (Math.abs(x) > Math.abs(y)) {
      const a = ((Math.PI / 4) * y) / x;
      return [x * Math.cos(a), x * Math.sin(a)];
    }
    const a = Math.PI / 2 - ((Math.PI / 4) * x) / y;
    return [y * Math.cos(a), y * Math.sin(a)];
  }
  function carre(x, y) {
    const r = Math.hypot(x, y);
    if (r < 1e-9) return [0, 0];
    if (Math.abs(x) > Math.abs(y)) {
      const s = Math.sign(x), a = Math.atan(y / x);
      return [s * r, (s * r * a * 4) / Math.PI];
    }
    const s = Math.sign(y), a = Math.atan(x / y);
    return [(s * r * a * 4) / Math.PI, s * r];
  }
  /* glisse un point de courbe entre deux voisins ; n points par ligne, m lignes */
  function double(s, d, n, m, ps, ls, pd, ld, nc) {
    for (let y = 0; y < m; y++)
      for (let x = 0; x < n; x++) {
        const a = y * ls + x * ps, o = y * ld + x * 2 * pd;
        for (let c = 0; c < nc; c++) {
          const p1 = s[a + c];
          d[o + c] = p1;
          if (x === n - 1) continue;
          const p2 = s[a + ps + c], p0 = x ? s[a - ps + c] : 2 * p1 - p2, p3 = x < n - 2 ? s[a + 2 * ps + c] : 2 * p2 - p1;
          d[o + pd + c] = (9 * (p1 + p2) - p0 - p3) / 16;
        }
      }
  }

  /* ---- les pièces rapportées : volants, fourchettes, ficelles, cuillères, fanions, ampoules ---- */
  const BOIS = [0.5, 0.27, 0.11], ACIER = [0.62, 0.64, 0.66], FICELLE = [0.72, 0.6, 0.42], TOMATE = [0.6, 0.03, 0.018], CREME = [1, 0.893, 0.735], ORANGE = [0.86, 0.24, 0.012];
  class Pieces {
    constructor() {
      this.v = [];
    }
    /* place, normale, couleur, matière, naissance, écart de départ */
    s(p, n, c, m, t, e) {
      this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], m, t, e[0], e[1], e[2]);
    }
    quad(P, N, c, m, t, e) {
      for (const i of [0, 1, 2, 0, 2, 3]) this.s(P[i], N[i], c, m, t, typeof e === "function" ? e(P[i]) : e);
    }
    /* tube le long de points, rayon constant ou donné point par point */
    tube(pts, r, c, m, t, e, k = 6) {
      const rr = typeof r === "function" ? r : () => r;
      let x = null, avant = null;
      pts.forEach((p, i) => {
        const d = V.unite(V.moins(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
        x = V.unite(V.aplat(x || (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), d));
        const y = V.croix(d, x), an = [];
        for (let q = 0; q <= k; q++) {
          const a = (q / k) * 2 * Math.PI, n = V.plus(V.fois(x, Math.cos(a)), V.fois(y, Math.sin(a)));
          an.push([V.avance(p, n, rr(i / (pts.length - 1))), n]);
        }
        if (avant) for (let q = 0; q < k; q++) this.quad([avant[q][0], avant[q + 1][0], an[q + 1][0], an[q][0]], [avant[q][1], avant[q + 1][1], an[q + 1][1], an[q][1]], c, m, t, e);
        avant = an;
      });
    }
    boule(c, r, R, col, m, t, e, k = 10) {
      const P = (i, j) => {
        const a = (i / k) * Math.PI, b = (j / (k * 2)) * 2 * Math.PI, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
        const n2 = V.unite(M.vec(R, [n[0] / r[0], n[1] / r[1], n[2] / r[2]]));
        return [V.plus(c, M.vec(R, [n[0] * r[0], n[1] * r[1], n[2] * r[2]])), n2];
      };
      for (let i = 0; i < k; i++)
        for (let j = 0; j < 2 * k; j++) {
          const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)];
          this.quad(q.map((x) => x[0]), q.map((x) => x[1]), col, m, t, e);
        }
    }
    /* ruban bombé : lame de fourchette */
    lame(pts, l, R, o, c, m, t, e) {
      const P = (i, s) => {
        const [y, z] = pts[i], w = l(i / (pts.length - 1));
        return [V.plus(o, M.vec(R, [s * w, y, z])), V.unite(M.vec(R, [s * 0.75, 0, 1]))];
      };
      for (let i = 0; i < pts.length - 1; i++)
        for (const [a, b] of [[-1, 0], [0, 1]]) {
          const q = [P(i, a), P(i, b), P(i + 1, b), P(i + 1, a)];
          this.quad(q.map((x) => x[0]), q.map((x) => x[1]), c, m, t, e);
        }
    }
  }

  function monte(nappe) {
    const g = new Pieces(), h = E.hasard(11), pts = [];
    /* fourchettes plantées en rond, une ficelle de chacune jusqu'au bord du toit */
    const nf = 12, cols = [];
    for (let i = 0; i < nf; i++) {
      const th = ((i + 0.5) / nf) * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th);
      const haut = nappe.point(RE, th), dir = V.unite([haut[0] / 1.69, 0, haut[2] / 0.9]);
      const pied = [haut[0] + dir[0] * 0.36, 0, haut[2] + dir[2] * 0.36];
      const t = 0.02 + 0.3 * (((i * 5) % nf) / nf);
      /* penchée vers l'extérieur, un peu de travers, face au visiteur */
      const R = M.fois(M.axe(V.croix([0, 1, 0], dir), 0.26 + 0.1 * (h() - 0.5)), M.axe([0, 1, 0], (h() - 0.5) * 0.7 + (s < -0.2 ? 0 : c * 0.4)));
      const chute = [0, 1.7, 0], k = 1.28, o = V.plus(pied, [0, -0.014, 0]);
      const L = (pts, l) => g.lame(pts.map(([y, z]) => [y * k, z * k]), (u) => l(u) * k, R, o, ACIER, 1, t, chute);
      for (let d = 0; d < 4; d++) {
        const x = (d - 1.5) * 0.0068 * k, o2 = V.plus(o, M.vec(R, [x, 0, 0]));
        g.lame([[0, 0.004], [0.02, 0.001], [0.05, 0]].map(([y, z]) => [y * k, z * k]), (u) => (0.0011 + 0.0011 * u) * k, R, o2, ACIER, 1, t, chute);
      }
      L([[0.048, 0], [0.056, -0.001], [0.066, -0.003], [0.076, -0.004], [0.086, -0.004]], (u) => mele(0.0126, 0.0034, Math.pow(u, 1.5)));
      L([[0.084, -0.004], [0.11, 0], [0.15, 0.003], [0.18, 0.002], [0.192, 0], [0.197, 0]], (u) => (u < 0.7 ? mele(0.0032, 0.0082, u / 0.7) : 0.0084 * Math.sqrt(Math.max(0.05, 1 - Math.pow((u - 0.7) / 0.3, 3)))));
      /* la ficelle : attachée au col de la fourchette */
      const col = V.plus(o, M.vec(R, [0, 0.088 * k, 0])), fil = [];
      cols.push(col);
      for (let q = 0; q <= 5; q++) fil.push(V.avance(V.mele(col, haut, q / 5), [0, -1, 0], 0.012 * Math.sin((q / 5) * Math.PI)));
      g.tube(fil, 0.0026, FICELLE, 0, t + 0.24, (p) => V.moins(col, p), 5);
      g.tube([V.plus(col, [0, -0.006, 0]), V.plus(col, [0, 0.006, 0])], 0.0085, FICELLE, 0, t + 0.2, [0, 0, 0], 8);
    }
    /* deux cuillères en bois percent le toit ; un fanion à chacune */
    const tops = [];
    for (const s of [-1, 1]) {
      const x = s * XM, bas = [0, -0.34, 0], t = 0.4 + 0.05 * (s + 1);
      g.tube([[x, HM - 0.06, 0], [x, HM + 0.1, 0], [x, HM + 0.13, 0]], (u) => (u > 0.9 ? 0.009 : 0.0125), BOIS, 0, t, bas, 10);
      g.boule([x, HM + 0.185, 0], [0.036, 0.062, 0.016], M.axe([0, 1, 0], s * 0.3), BOIS, 0, t, bas, 9);
      tops.push([x, HM + 0.105, 0]);
      const F = (u, w) => [x + 0.012 + u * 0.23, HM + 0.112 - 0.034 * u - w * 0.095 * (1 - u), 0];
      for (let q = 0; q < 10; q++) {
        const a = q / 10, b = (q + 1) / 10;
        g.quad([F(a, 0), F(a, 1), F(b, 1), F(b, 0)], [0, 1, 2, 3].map(() => [0, 0, 1]), s < 0 ? ORANGE : TOMATE, 3 + s * 0.2, t + 0.12, (p) => [x + 0.012 - p[0], 0, 0]);
      }
    }
    /* la guirlande : d'une fourchette à l'autre en passant par les deux mâts */
    const amp = [];
    const chaine = (a, b, fl, n) => {
      const l = [];
      for (let q = 0; q <= 24; q++) l.push(V.avance(V.mele(a, b, q / 24), [0, -1, 0], fl * Math.sin((q / 24) * Math.PI)));
      g.tube(l, 0.0022, [0.05, 0.06, 0.09], 0, 0.52, (p) => V.moins(a, p), 4);
      for (let q = 0; q < n; q++) {
        const u = (q + 0.5) / n, p = V.avance(V.mele(a, b, u), [0, -1, 0], fl * Math.sin(u * Math.PI) + 0.016);
        amp.push(p);
      }
    };
    chaine(tops[0], tops[1], 0.13, 11);
    chaine(tops[0], cols[5], 0.1, 17);
    chaine(tops[1], cols[0], 0.1, 17);
    amp.forEach((p, i) => g.boule(p, [0.0115, 0.015, 0.0115], M.I, [1, 0.62, 0.24], 4, 0.6 + 0.3 * h(), [0, 0, 0], 5));
    void pts;
    return { v: new Float32Array(g.v), amp };
  }

  /* ---- les nuanceurs ---- */
  const COMMUN = `
uniform vec3 cam,LJ,LN; uniform float nuit,soir,feu; // soir : le soleil baisse ; feu : la lampe s'allume ; nuit : tout est noir dehors
uniform mat4 So; uniform highp sampler2DShadow carte;
uniform vec4 o[5]; uniform vec2 pied; // demi-axes du pied de la nappe
uniform float pose,temps,px;
const vec3 CREME=vec3(1.,.893,.735),ROUGE=vec3(.60,.030,.018);
vec3 ton(vec3 x){x=max(x,0.);return pow(x*(1.+x*.06)/(1.+x*.16),vec3(1./2.2));}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float bruit(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
const vec2 TACHE[8]=vec2[8](vec2(-.33,-.41),vec2(.84,-.07),vec2(-.70,.46),vec2(.20,.62),vec2(.47,-.48),vec2(-.19,-.89),vec2(.51,.76),vec2(-.92,-.05));
// ombre de la nappe : 0 à l'ombre, 1 au soleil
float nappeSoleil(vec3 p,float r){
  vec4 q=So*vec4(p,1.);
  if(q.w<=0.) return 1.;
  vec3 u=q.xyz/q.w*.5+.5;
  if(u.x<=0.||u.y<=0.||u.x>=1.||u.y>=1.||u.z>=1.) return 1.;
  u.z-=.0012;
  float s=0.;
  for(int i=0;i<4;i++) s+=textureLod(carte,vec3(u.xy+vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*r*.72,u.z),0.);
  if(s<.001||s>3.999) return s*.25;      // au bord seulement, on y regarde de plus près
  float a=h21(gl_FragCoord.xy)*6.2831853;
  s=0.;
  for(int i=0;i<18;i++){float k=float(i)*2.39996+a,q=sqrt((float(i)+.5)/18.)*r;s+=textureLod(carte,vec3(u.xy+vec2(cos(k),sin(k))*q,u.z),0.);}
  return s/18.;
}
// ombre des oranges
float orangesSoleil(vec3 p,int moi){
  vec3 d=LJ-p;float l=length(d);d/=l;float s=1.;
  for(int k=0;k<5;k++){ if(k==moi) continue;
    vec3 e=o[k].xyz-p;float t=dot(e,d);
    if(t<=0.||t>l) continue;
    float w=.0015+.03*t/max(l-t,.1),q=length(e-d*t);
    s*=1.-(1.-smoothstep(o[k].w-w,o[k].w+w,q))*smoothstep(0.,o[k].w*.6,t);
  }
  return s;
}
float contactOranges(vec3 p,vec3 n,int moi){
  float a=1.;
  for(int k=0;k<5;k++){ if(k==moi) continue;
    vec3 d=o[k].xyz-p;float l2=dot(d,d),r2=o[k].w*o[k].w;
    if(l2>r2*30.) continue;
    a*=1.-clamp(dot(n,d)/sqrt(l2)+.2,0.,1.)*min(1.,r2/l2)*.8;
  }
  return a;
}
vec3 SOLEIL(){return mix(vec3(1.,.95,.88),vec3(1.05,.50,.20),soir)*(1.-smoothstep(.45,1.,soir));}
vec3 CIEL(){return mix(mix(vec3(.80,.92,1.),vec3(.52,.44,.62),soir),vec3(.030,.048,.105),nuit);}
`;

  const FOND = `#version 300 es
precision highp float;
in vec2 m; out vec4 c;
uniform vec3 mur; uniform float etoiles;
${COMMUN}
${E.LIRE_OMBRE}
vec3 ciel(float y,float x){
  // du couchant à la nuit
  float a=smoothstep(.0,1.9,y);
  vec3 cou=mix(vec3(1.0,.36,.12),mix(vec3(.62,.20,.30),vec3(.13,.15,.42),smoothstep(.25,1.,a)),smoothstep(.0,.42,a));
  vec3 nu=mix(vec3(.022,.046,.125),vec3(.0045,.0115,.040),smoothstep(-.1,1.,a));
  return mix(cou*.80,nu,smoothstep(.12,.92,nuit));
}
void main(){
  vec3 d=vec3(m,0.)-cam;
  float t=(cam.z-(${ZW.toFixed(2)}))/cam.z;
  vec3 P=cam+d*t,N=vec3(0.,0.,1.);
  bool sol=P.y<0.;
  if(sol){t=cam.y/(cam.y-m.y);P=cam+d*t;N=vec3(0.,1.,0.);}
  vec3 L=LJ-P;float l=length(L);
  float joint=sol?exp(((${ZW.toFixed(2)})-P.z)*3.2):exp(-P.y*3.2);     // l'angle du mur et du sol est arrondi
  float s=min(nappeSoleil(P,sol?.0035:.0075),orangesSoleil(P,-1));
  if(!sol) s*=1.-ombreMur(P.xy);
  float loin=smoothstep(.6,3.4,length((m-vec2(-.1,.75))*vec2(.72,1.)));
  float dir=mix(sol?.86:1.,.93,joint);
  // le sol sous la nappe et tout autour : la lumière du ciel n'y arrive pas bien
  float ao=1.;
  if(sol){
    vec2 q=P.xz/pied;float e=(length(q)-1.)*min(pied.x,pied.y);
    ao=1.-.62*exp(-max(e,0.)*7.)*step(-.02,e)-.62*(1.-step(-.02,e));
    ao*=contactOranges(P,N,-1);
  }
  float g=(bruit(P.xy*46.+P.z*31.)-.5)*.018+(bruit(P.xy*7.+P.z*5.)-.5)*.025;
  vec3 e=(vec3(1.,.95,.90)*(.70*s*(1.-.30*loin))*dir*mix(vec3(1.),SOLEIL()/vec3(1.,.95,.88),1.)+vec3(.255,.30,.34)*mix(vec3(1.),CIEL()/vec3(.80,.92,1.),1.)*ao*(1.-.10*loin))/vec3(.955,.965,.970);
  vec3 x=mur*1.045*e*(1.+g);
  // le mur s'efface devant le ciel
  float k=smoothstep(.30,.95,soir);
  if(k>0.){
    vec3 cl=sol?ciel(.02,m.x)*mix(.62,.26,smoothstep(${ZW.toFixed(2)},2.2,P.z))*mix(1.,1.7,nuit)*(ao*.7+.3):ciel(P.y,m.x);
    x=mix(x,cl,k);
  }
  // la lueur du chapiteau sur le sol et dans l'air
  if(feu>0.){
    float q=feu*(.35+.65*nuit);
    if(sol){vec2 u=P.xz/pied;float e=max(0.,(length(u)-1.)*min(pied.x,pied.y));
      if(length(u)<1.){
        // dedans : la piste éclairée, son bord rouge
        float r=length(P.xz*vec2(.62,1.)),b=smoothstep(.50,.51,r)*(1.-smoothstep(.59,.60,r));
        x=mix(x,mix(vec3(1.,.60,.24),vec3(.75,.05,.02),b)*(.95/(dot(P.xz,P.xz)*.6+.42)),feu);
      }
      else x+=q*vec3(1.,.36,.11)*(.17*exp(-e*3.6)+.05*exp(-e*1.1));
      // devant l'entrée, un tapis de lumière
      float b=P.z-.98;if(b>-.1) x+=q*pose*vec3(1.,.58,.26)*.42*exp(-pow(abs(P.x)/(.13+.34*max(b,0.)),2.4))*exp(-max(b,0.)*2.3)*smoothstep(-.06,.05,b);
    }
    else x+=q*vec3(1.,.36,.13)*.030*exp(-pow(length((m-vec2(0.,.55))*vec2(.62,.95)),2.)*.8);
    if(!sol&&etoiles>0.){
      // quelques étoiles, plus nombreuses en haut
      vec2 u=m*7.5,i=floor(u);float r=h21(i+3.7);
      if(r>.80){vec2 f=fract(u)-.5-(vec2(h21(i+9.1),h21(i+5.3))-.5)*.7;
        float w=px*7.5,b=.35+.65*h21(i+1.9),ra=max(w*.8,.010+.012*b*b);
        x+=etoiles*vec3(.80,.88,1.)*b*b*(1.-smoothstep(ra-w*.4,ra+w,length(f)))*smoothstep(.55,1.5,m.y)*(.80+.20*sin(temps*(1.+2.*b)+r*90.));}
    }
  }
  // le grain casse les paliers dans les dégradés sombres
  c=vec4(ton(x)+(h21(gl_FragCoord.xy*.731)-.5)/255.,1.);
}`;

  const VS = `
uniform mat4 Vue;
`;
  const VS_NAPPE = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;layout(location=1) in vec3 nor;layout(location=2) in float ciel;layout(location=3) in vec3 plat;
${VS}
out vec3 P,N,U;out float C;
void main(){P=pos;N=nor;U=plat;C=ciel;gl_Position=Vue*vec4(pos,1.);}`;
  const VS_CARTE = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
uniform mat4 Vue;
void main(){gl_Position=Vue*vec4(pos,1.);}`;
  const FS_CARTE = `#version 300 es
precision mediump float;
void main(){}`;

  /* la toile du chapiteau, de jour comme de nuit ; sert aussi au volant qui borde le toit */
  const TOILE = `
uniform sampler2D jeu; uniform vec4 cadreJeu; // ombres des artistes
const float RAIE=.13;
float artistes(vec3 q){
  float dz=q.z-LN.z;
  if(dz<.3) return 0.;
  float t=(${ZA.toFixed(2)}-LN.z)/dz;
  vec2 u=((LN.xy+(q.xy-LN.xy)*t)/${K.toFixed(3)}-cadreJeu.xy)/cadreJeu.zw;
  if(u.x<.002||u.y<.002||u.x>.998||u.y>.998) return 0.;
  vec2 e=vec2(.0016,.0016*cadreJeu.z/cadreJeu.w);
  float s=textureLod(jeu,u,1.).r*2.;
  for(int i=0;i<8;i++) s+=textureLod(jeu,u+TACHE[i]*e,1.).r;
  return smoothstep(.05,.95,s/10.)*smoothstep(${(ZP - LN[2] + 0.02).toFixed(2)},${(ZP - LN[2] + 0.12).toFixed(2)},dz);
}
vec3 toile(vec3 P,vec3 n,vec3 v,vec3 al,float C,float epais,float s){
  bool dos=dot(n,v)>0.;
  vec3 N=dos?-n:n;
  vec3 L=LJ-P;float l=length(L);L/=l;
  float nl=dot(N,L);
  vec3 so=SOLEIL(),ci=CIEL();
  vec3 e=so*max(nl,0.)*1.08*s+so*al*max(-nl,0.)*.22*(dos?s:.5);
  float a=dos?C*.35:C;
  e+=ci*a*.60+so*vec3(.10,.17,.26)*a*(.35+.65*max(-N.y,0.))*(1.-soir);   // ciel, et bleu du sol renvoyé
  vec3 x=al*e;
  // la lampe à l'intérieur : la lumière traverse la toile
  float q=feu;
  if(q>0.){
    vec3 d=P-vec3(0.,.42,.05);d.x*=.62;float d2=dot(d,d);d=normalize(P-vec3(0.,.42,.05));
    float cs=abs(dot(n,d)),ar=artistes(P);
    float E=(.30+.70*cs)*(.62/(d2+.20));
    // la toile rougit en laissant passer la lumière, et brûle près de la lampe
    vec3 lu=vec3(1.,.50,.165)*(E*1.30+.055)*(1.-ar*.80);
    vec3 tr=pow(max(al,0.),vec3(1.25,1.2,1.1));
    x+=q*(dos?al*vec3(1.,.66,.32)*(1.0/(d2+.30)):tr*lu*1.45)*epais;
  }
  return x;
}`;
  const FS_NAPPE = `#version 300 es
precision highp float;
in vec3 P,N,U;in float C;out vec4 c;
${COMMUN}
${TOILE}
void main(){
  // l'entrée : deux pans écartés, au milieu du mur de devant
  float porte=pose*.155*(1.-pow(clamp(P.y/.37,0.,1.),2.2));
  if(P.z>.5&&P.y<.37&&abs(P.x)<porte) discard;
  vec3 v=normalize(P-cam),n=normalize(N);
  float w=length(vec2(dFdx(U.x),dFdy(U.x)));
  float q=abs(fract(U.x/(2.*RAIE)+.25)-.5);
  float rg=clamp((q-.25)*2.*RAIE/max(w,1e-5)+.5,0.,1.);
  vec3 al=mix(CREME,ROUGE,rg);
  al*=1.+(bruit(U.xy*vec2(420.,34.))+bruit(U.xy*vec2(34.,420.))-1.)*.05+(bruit(U.xy*9.)-.5)*.05;
  // l'ourlet, et la couture du bord du toit
  float ou=smoothstep(.982,.984,U.z);
  al*=1.-.10*ou*(1.-smoothstep(.986,.990,U.z));
  // les pans de l'entrée sont rabattus : un bord plus sombre
  if(P.z>.5&&P.y<.40){float b=abs(P.x)-porte;al*=1.-.35*pose*exp(-max(b,0.)*55.)*step(P.y,.37);}
  vec3 pn=P+n*(dot(n,v)>0.?-.012:.012);
  float s=nappeSoleil(pn,.0032)*orangesSoleil(P,-1);
  float co=contactOranges(P,n,-1);
  c=vec4(ton(toile(P,n,v,al,C*co,1.,s)),1.);
}`;

  const VS_VOLANT = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;layout(location=1) in vec3 nor;layout(location=2) in vec2 uv;
${VS}
out vec3 P,N;out vec2 U;
void main(){P=pos;N=nor;U=uv;gl_Position=Vue*vec4(pos,1.);}`;
  const FS_VOLANT = `#version 300 es
precision highp float;
in vec3 P,N;in vec2 U;out vec4 c;
${COMMUN}
${TOILE}
void main(){
  float f=fract(U.x)*2.-1.,b=.52+.44*sqrt(max(0.,1.-f*f*.96));
  if(U.y>b) discard;
  vec3 v=normalize(P-cam),n=normalize(N);
  float pair=mod(floor(U.x),2.);
  vec3 al=mix(ROUGE,CREME,pair);
  float w=fwidth(U.y);
  al=mix(al,mix(CREME,ROUGE,pair),smoothstep(b-.15-w,b-.15+w,U.y));       // un galon
  al*=mix(.78,1.,smoothstep(0.,.16,U.y));
  float s=nappeSoleil(P+n*.014,.0032);
  c=vec4(ton(toile(P,n,v,al,.62,.42,s)),1.);
}`;

  const VS_PIECES = `#version 300 es
precision highp float;
layout(location=0) in vec3 pos;layout(location=1) in vec3 nor;layout(location=2) in vec3 col;layout(location=3) in vec2 mt;layout(location=4) in vec3 ecart;
${VS}
uniform float pose,temps;
out vec3 P,N,Co;out float Ma,Ne;
void main(){
  float k=clamp((pose-mt.y)/.13,0.,1.);
  float r=ecart.y>1.?1.-k*k:pow(1.-k,3.);      // ce qui tombe accélère, le reste se pose en douceur
  vec3 q=pos+ecart*r;
  N=nor;
  if(mt.x>2.5&&mt.x<3.5){ // fanion
    float u=clamp(-ecart.x/.23,0.,1.);
    float f=temps*5.2+mt.x*9.;
    q.z+=u*.030*sin(u*7.-f);q.y+=u*.010*sin(u*5.-f*.8+1.);
    N=normalize(vec3(-.9*cos(u*7.-f)*u,0.,1.));
  }
  P=q;Co=col;Ma=mt.x;Ne=k;
  gl_Position=k<=0.?vec4(2.,2.,2.,1.):Vue*vec4(q,1.);
}`;
  const FS_PIECES = `#version 300 es
precision highp float;
in vec3 P,N,Co;in float Ma,Ne;out vec4 c;
${COMMUN}
void main(){
  vec3 v=normalize(P-cam),n=normalize(N);
  if(dot(n,v)>0.) n=-n;
  vec3 L=normalize(LJ-P);
  float s=nappeSoleil(P+n*.012,.003);
  vec3 so=SOLEIL(),ci=CIEL();
  vec3 x;
  float lueur=feu;
  // la lumière du chapiteau, la nuit
  vec3 d=vec3(0.,.35,0.)-P;d.xz/=vec2(1.25,.9);float l=length(d);
  vec3 ch=vec3(1.,.42,.15)*lueur*(.20+.80*max(dot(n,normalize(d)),0.))*.55/(l*l+.25);
  if(P.y>1.){ // là-haut, ce sont les ampoules qui éclairent
    ch=vec3(1.,.50,.18)*lueur*(.10+.30*max(n.z*.6-n.y*.6,0.));
  }
  if(Ma>3.5){ x=mix(vec3(.55,.42,.28)*(so*max(dot(n,L),0.)*s+ci*.7),vec3(1.9,1.25,.62),feu*Ne); }
  else if(Ma>.5&&Ma<1.5){
    vec3 r=reflect(v,n);
    float h=smoothstep(-.25,.55,r.y);
    vec3 env=mix(vec3(.10,.17,.26)*(1.-nuit*.9),ci*.95,h)+so*1.6*pow(max(dot(r,L),0.),14.)*s;
    x=Co*(env+so*.20*max(dot(n,L),0.)*s)+Co*ch*2.4;
  }
  else x=Co*(so*max(dot(n,L),0.)*s*1.05+ci*(.42+.2*n.y)+ch+(Ma>2.5?so*max(-dot(n,L),0.)*.3:vec3(0.)));
  c=vec4(ton(x),1.);
}`;

  const VS_ORANGE = `#version 300 es
precision highp float;
uniform vec4 o1; uniform vec3 cam;
${VS}
out vec3 P;
void main(){
  // un carré face au visiteur, un peu plus grand que l'orange
  vec2 q=vec2((gl_VertexID&1)==0?-1.:1.,gl_VertexID<2?-1.:1.);
  vec3 z=normalize(cam-o1.xyz),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);
  P=o1.xyz+(x*q.x+y*q.y)*o1.w*1.06+z*o1.w;
  gl_Position=Vue*vec4(P,1.);
}`;
  const FS_ORANGE = `#version 300 es
precision highp float;
in vec3 P;out vec4 c;
uniform mat4 Vue; uniform vec4 o1; uniform mat3 rot; uniform int moi;
${COMMUN}
void main(){
  vec3 v=normalize(P-cam),e=o1.xyz-cam;
  float b=dot(e,v),q=dot(e,e)-b*b,r2=o1.w*o1.w;
  float bord=length(e-v*b),w=px*1.2;
  float al=clamp((o1.w-bord)/w+.5,0.,1.);
  if(al<=0.) discard;
  float t=b-sqrt(max(r2-q,0.));
  vec3 p=cam+v*t,n=normalize(p-o1.xyz),m=n*rot;
  vec4 g=Vue*vec4(p,1.);gl_FragDepth=g.z/g.w*.5+.5;
  // la peau : des pores, le pédoncule
  float po=bruit(m.xy*70.+m.z*40.)+bruit(m.yz*70.+m.x*40.);
  vec3 N=normalize(n+rot*vec3(po-1.,bruit(m.zx*70.)-.5,bruit(m.xz*66.)-.5)*.10);
  vec3 A=mix(vec3(.80,.185,.008),vec3(.93,.335,.022),clamp(po*.7,0.,1.));
  A=mix(vec3(.13,.13,.03),A,smoothstep(.10,.16,length(m-vec3(0.,1.,0.))));
  vec3 L=normalize(LJ-p),so=SOLEIL(),ci=CIEL();
  float s=nappeSoleil(p+n*.02,.004)*orangesSoleil(p,moi);
  float nl=dot(N,L);
  vec3 x=A*(so*clamp((nl+.10)/1.10,0.,1.)*s*1.1+ci*(.36+.20*N.y)*contactOranges(p,n,moi)*mix(.45,1.,clamp(p.y/.09,0.,1.))+so*vec3(.12,.20,.30)*max(-N.y,0.)*.5*(1.-soir));
  vec3 H=normalize(L-v);
  x+=so*s*max(nl,0.)*pow(max(dot(N,H),0.),60.)*.35+ci*.05*pow(clamp(1.-dot(n,-v),0.,1.),3.);
  // la nuit, le chapiteau l'éclaire
  vec3 d=vec3(0.,.35,.1)-p;d.xz/=vec2(1.25,.9);float l2=dot(d,d);
  x+=A*vec3(1.,.42,.15)*feu*(.12+max(dot(n,normalize(d)),0.))*1.7/(l2+.25)+A*vec3(.30,.17,.12)*feu;
  c=vec4(ton(x),al);
}`;

  const VS_HALO = `#version 300 es
precision highp float;
layout(location=0) in vec4 a; // place, naissance
uniform vec3 cam; uniform float pose,feu,temps;
${VS}
out vec2 q;out float f;
void main(){
  q=vec2((gl_VertexID&1)==0?-1.:1.,(gl_VertexID%4)<2?-1.:1.);
  float k=smoothstep(a.w,a.w+.13,pose)*feu;
  f=k*(.93+.07*sin(temps*2.3+a.x*31.));
  vec3 z=normalize(cam-a.xyz),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);
  gl_Position=k<=0.?vec4(2.,2.,2.,1.):Vue*vec4(a.xyz+(x*q.x+y*q.y)*.115+z*.03,1.);
}`;
  const FS_HALO = `#version 300 es
precision highp float;
in vec2 q;in float f;out vec4 c;
void main(){float r=length(q);float g=max(0.,1.-r);c=vec4(vec3(1.,.50,.17)*f*(g*g*g*.42+pow(g,9.)*.8),0.);}`;

  const FS_COPIE = `#version 300 es
precision highp float;
uniform sampler2D t;uniform vec2 taille;out vec4 c;
void main(){c=vec4(texelFetch(t,ivec2(gl_FragCoord.xy),0).rgb,1.);}`;

  /* le défilement ne suit pas la montre : on ralentit là où la nappe va vite */
  const ALLURE = [{ t: 0, x: [0] }, { t: 0.15, x: [8] }, { t: 0.31, x: [18] }, { t: 0.62, x: [26.5] }, { t: 0.83, x: [38] }, { t: 1, x: [FIN] }];

  const produit = (a, b) => {
    const r = new Float32Array(16);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) r[i * 4 + j] += b[i * 4 + k] * a[k * 4 + j];
    return r;
  };
  /* la vue d'une lampe (colonnes, comme le veut la carte graphique) */
  function regarde(o, c, demi, n, f) {
    const z = V.unite(V.moins(o, c)), x = V.unite(V.croix([0, 1, 0], z)), y = V.croix(z, x), k = 1 / Math.tan(demi);
    const v = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -V.dot(x, o), -V.dot(y, o), -V.dot(z, o), 1];
    const p = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
    return produit(p, v);
  }

  const CHAPEAU = [[0, 0], [0.142, 0.004], [0.144, 0.014], [0.092, 0.02], [0.086, 0.085], [0.1, 0.172], [0, 0.178]]; // rayon, hauteur

  class SceneFestival {
    constructor(bloc) {
      this.nom = "festival";
      this.bloc = bloc;
      this.colle = bloc.querySelector(".colle");
      this.toile = bloc.querySelector("canvas");
      this.titre = bloc.querySelector("h2");
      this.texte = bloc.querySelector(".festival-texte");
      this.finesse = 1.75;
      this.suitDefilement = true;
      this.p = 0;
      this.a = 1;
      this.s = 0;
      this.temps = 0;
      this.enf = new E.Enfant(9.2, { x: 0, z: -0.24 - ZW, sol: -0.7, tour: 0 });
    }
    async charge(gl) {
      if (!window.TENTE) await E.script(MO.base + "js/tente-donnees.js");
      D = window.TENTE;
      this.nappe = new Nappe(gl);
      this.nappe.pose(D.fin);
      const q = monte(this.nappe);
      const tampon = (v, l) => {
        const o = { vao: gl.createVertexArray(), b: gl.createBuffer() };
        const pas = l.reduce((a, [, n]) => a + n, 0) * 4;
        gl.bindVertexArray(o.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, o.b);
        gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
        let d = 0;
        for (const [i, n] of l) {
          gl.enableVertexAttribArray(i);
          gl.vertexAttribPointer(i, n, gl.FLOAT, false, pas, d);
          d += n * 4;
        }
        gl.bindVertexArray(null);
        o.n = v.byteLength / pas;
        return o;
      };
      this.pieces = tampon(q.v, [[0, 3], [1, 3], [2, 3], [3, 2], [4, 3]]);
      this.volant = tampon(this.lambrequin(), [[0, 3], [1, 3], [2, 2]]);
      /* halos : quatre sommets par ampoule, dessinés deux triangles par deux */
      const h = E.hasard(3), ha = new Float32Array(q.amp.length * 16), hi = new Uint16Array(q.amp.length * 6);
      q.amp.forEach((p, i) => {
        const t = 0.55 + 0.3 * h();
        for (let k = 0; k < 4; k++) ha.set([p[0], p[1], p[2], t], i * 16 + k * 4);
        hi.set([0, 1, 2, 2, 1, 3].map((x) => x + i * 4), i * 6);
      });
      this.halos = tampon(ha, [[0, 4]]);
      gl.bindVertexArray(this.halos.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, hi, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
      this.halos.n = hi.length;
      this.tourneOranges();
      const P = (v, f) => E.programme(gl, v, f);
      this.pr = { fond: P(E.PLEIN, FOND), nappe: P(VS_NAPPE, FS_NAPPE), carte: P(VS_CARTE, FS_CARTE), volant: P(VS_VOLANT, FS_VOLANT), pieces: P(VS_PIECES, FS_PIECES), orange: P(VS_ORANGE, FS_ORANGE), halo: P(VS_HALO, FS_HALO), copie: P(E.PLEIN, FS_COPIE) };
      this.omb = new E.Ombres(gl, 1024, E.accueil && E.accueil.omb);
      this.F = new E.Formes(gl);
      this.programmes = [...Object.values(this.pr), this.omb.prog, this.F.prog];
      /* carte d'ombre du soleil */
      const n = (this.nc = 1024);
      this.tc = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.tc);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, n, n);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.fc = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fc);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tc, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      this.cc = -1;
      this.w0 = this.h0 = 0;
      this.fm = null;
      this.artistes();
    }
    /* bandes festonnées sous le bord du toit : elles suivent la nappe à sa dernière pose */
    lambrequin() {
      const n = 320, nb = 40, H = 0.088, v = [], L = [], N = this.nappe;
      /* de combien les plis du mur dépassent, tout autour */
      const sort = [];
      for (let i = 0; i < n; i++) {
        const th = (i / n) * 2 * Math.PI, p = N.point(RE - 0.006, th), d = V.unite([p[0] / 1.69, 0, p[2] / 0.9]);
        let m = 0;
        for (const r of [0.02, 0.04, 0.06, 0.08, 0.1, 0.12]) m = Math.max(m, V.dot(V.moins(N.point(RE + r, th), p), d));
        sort.push(m);
      }
      const large = (i) => {
        let m = 0;
        for (let k = -5; k <= 5; k++) m = Math.max(m, sort[(((i + k) % n) + n) % n] * (1 - Math.abs(k) * 0.05));
        return m;
      };
      for (let i = 0; i <= n; i++) {
        const th = (i / n) * 2 * Math.PI, p = N.point(RE - 0.006, th), d = V.unite([p[0] / 1.69, 0, p[2] / 0.9]), ev = large(i) + 0.012;
        L.push([0, 0.35, 0.7, 1].map((u) => ({ p: [p[0] + d[0] * (0.006 + ev * Math.sqrt(u) + 0.006 * Math.sin(th * nb) * u), p[1] + 0.006 - H * u, p[2] + d[2] * (0.006 + ev * Math.sqrt(u) + 0.006 * Math.sin(th * nb) * u)], n: V.unite([d[0], 0.24, d[2]]), u: [(i / n) * nb, u] })));
      }
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 3; k++)
          for (const [a, b] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
            const q = L[i + a][k + b];
            v.push(...q.p, ...q.n, ...q.u);
          }
      return new Float32Array(v);
    }
    /* les oranges tournent autant qu'elles avancent */
    tourneOranges() {
      const q = POSES.oranges, h = E.hasard(8);
      this.rot = [];
      for (let k = 0; k < 5; k++) {
        const l = [{ R: M.euler(h() * 6, h() * 6, h() * 6), w: [0, 0, 0] }];
        for (let f = 1; f <= D.fin; f++) {
          const a = (f - 1) * 15 + k * 3, b = f * 15 + k * 3, d = [(q[b] - q[a]) / 1000, 0, (q[b + 2] - q[a + 2]) / 1000];
          const w = [d[2] / R0, 0, -d[0] / R0];
          l[f - 1].w = w;
          l.push({ R: V.long(w) > 1e-6 ? M.fois(M.axe(w, V.long(w)), l[f - 1].R) : l[f - 1].R, w: [0, 0, 0] });
        }
        this.rot.push(l);
      }
    }
    orange(k, c) {
      const q = POSES.oranges, f = Math.min(D.fin - 1, Math.floor(c)), t = c - f;
      const p = (g) => {
        g = borne(g, 0, D.fin);
        return [0, 1, 2].map((x) => q[g * 15 + k * 3 + x] / 1000);
      };
      const a = p(f - 1), b = p(f), d = p(f + 1), e = p(f + 2);
      const r = [0, 1, 2].map((x) => b[x] + 0.5 * t * (d[x] - a[x] + t * (2 * a[x] - 5 * b[x] + 4 * d[x] - e[x] + t * (3 * (b[x] - d[x]) + e[x] - a[x]))));
      r[1] = Math.max(r[1], R0);
      const l = this.rot[k][f], g = V.long(l.w);
      return { p: r, R: g > 1e-6 ? M.fois(M.axe(l.w, g * t), l.R) : l.R };
    }
    /* la nuit, dans le chapiteau : un jongleur d'un côté de l'entrée, un clown de l'autre */
    artistes() {
      const z = (ZA - ZP) / K;
      const j = (this.jong = { enf: new E.Enfant(8, { x: -1.02, z, sol: 0, tour: 0.25 }), t: 3 });
      j.jg = new E.Jonglage(4, j.enf.versPiece([0, 0.875, 0.27]), j.enf.e, 0.25);
      this.actes = [{ a: new E.ACTES[4](), x: 1.05 }];
    }
    mesure() {
      const B = this.bloc.getBoundingClientRect(), L = this.toile.clientWidth, b = MO.barre(this), H = this.toile.clientHeight - b;
      if (!L || H <= 0) return;
      const n = this.bloc.offsetHeight - this.colle.offsetHeight;
      this.p = n > 0 ? borne(-B.top / n, 0, 1) : 0;
      this.a = borne(B.top / innerHeight, 0, 1); // 1 : la section arrive par le bas, 0 : elle est en place
      const large = L / H >= 1.12;
      this.large = large;
      let s, cx, bas;
      if (large) {
        s = Math.min(L / 5.0, H / 2.4);
        cx = L * 0.672;
        bas = H * 0.235;
      } else {
        s = Math.min(L / 2.96, H / 3.0);
        cx = L * 0.5;
        bas = H * 0.27;
      }
      this.cadrage = { s, cx, bas: bas + b, L, H: H + b };
      const k = this.p;
      this.bloc.classList.toggle("nuit", k > 0.71);
      this.bloc.classList.toggle("tendu", k > 0.57);
      this.bouge = this.vue;
    }
    avance(dt) {
      this.temps += dt;
      const p = this.p, but = { s: borne((p - 0.05) / 0.5, 0, 1), i: borne((p - 0.5) / 0.26, 0, 1), n: borne((p - 0.56) / 0.26, 0, 1), a: this.a };
      const c = this.c || (this.c = { ...but });
      const k = dt ? 1 - Math.exp(-dt * 7) : 1;
      for (const x in but) c[x] = Math.abs(but[x] - c[x]) < 1e-4 ? but[x] : mele(c[x], but[x], k);
      this.cl = A.joue(ALLURE, c.s).x[0];
      if (dt || MO.calme || !this.pose) {
        this.pose = true; // la toute première image se dessine avant que l'horloge ne parte
        if (c.n > 0.05) this.joue(dt);
        else this.tire();
      }
    }
    /* de jour : il surgit derrière la table, attrape la nappe et se lève */
    tire() {
      const N = this.nappe, e = this.enf, c = this.c, t = this.temps;
      N.pose(this.cl);
      const g = N.point(XM / D.rx, Math.PI), d = N.point(XM / D.rx, 0); // les deux pincées
      const venu = 1 - doux(0.12, 0.62, c.a), prend = 1 - doux(0.0, 0.2, c.a);
      const haut = (g[1] + d[1]) / 2, m = borne((haut - 0.8) / (HM - 0.8), 0, 1);
      const r = MO.calme ? 0 : 1;
      e.sol = mele(-1.05, mele(-0.25, 0.03, doux(0, 0.75, m)), venu) + 0.006 * Math.sin(t * 1.9) * r;
      const but = (q, s) => {
        const P = [q[0], q[1] + 0.02, q[2] - ZW - 0.02], l = [s * 0.3, 0.86, -0.05 - ZW];
        return V.mele(l, P, prend);
      };
      const reg = 0.35 * onde(t * 0.45, 2) * r * (1 - m * 0.6);
      e.prend(
        {
          bassin: [0, 0, 0.02],
          assise: [mele(0.12, -0.02, m), 0, 0],
          dos: [mele(0.12, -0.16, m), 0, 0.02 * Math.sin(t * 1.3) * r],
          cou: [mele(-0.06, 0.04, m), reg * 0.4, 0],
          tete: [mele(-0.04, 0.05, m), reg * 0.6, 0.06 * onde(t * 0.6, 5) * r],
          epaules: [0.1 + 0.3 * m, 0.1 + 0.3 * m],
          cl: [0.8, mele(-0.5, -0.2, m), -0.4],
          cr: [-0.8, mele(-0.5, -0.2, m), -0.4],
        },
        { l: { p: but(d, 1), vers: [0.15, mele(-0.5, 0.75, m), 0.75], paume: [-0.45, -0.7, 0.2] }, r: { p: but(g, -1), vers: [-0.15, mele(-0.5, 0.75, m), 0.75], paume: [0.45, -0.7, 0.2] } }
      );
    }
    joue(dt) {
      this.nappe.pose(this.cl);
      const j = this.jong, t = (j.t += dt), q = A.jongle(j.enf, j.jg, t, 0.04);
      j.enf.prend(q.q, q.libre);
      for (const { a } of this.actes) a.avance(dt);
    }
    /* un haut-de-forme : de si loin, une tête nue n'est qu'une boule, et c'est bien Monsieur Loyal qui monte le chapiteau */
    chapeau(F) {
      const c = this.enf.corps, i = E.OS.head, R = c.R[i], J = c.f.J[i];
      F.tourne(CHAPEAU, M.fois(R, M.euler(-0.1, 0, -0.13)), V.plus(c.P[i], M.vec(R, V.moins([0.006, 1.322, 0.018], J))), 26);
      return F;
    }
    ombres() {
      const F = this.F.vide(), o = this.omb;
      if (this.c.n <= 0.05) {
        const cadre = [-0.8, 0.25, 2.55, 2.55], lampe = [LJ[0], LJ[1], LJ[2] - ZW, 1];
        this.chapeau(F);
        o.peins([this.enf.corps], { lampe, cadre, loin: 1.6, plus: (g, q) => F.peins(g, q) });
        return cadre;
      }
      const cadre = [-1.55 / K, -0.1 / K, 3.1 / K, 1.6 / K], lampe = [LN[0] / K, LN[1] / K, (ZA - LN[2]) / K, 1], z = (ZA - ZP) / K;
      const corps = [this.jong.enf.corps];
      for (let i = 0; i < 4; i++) F.disque(this.jong.jg.fruit(i, this.jong.t).p, [0, 0, 1], 0.042, 16);
      for (const { a, x } of this.actes) {
        const n = F.n, dz = z - a.enf.z;
        a.formes(F);
        for (let i = n; i < F.n; i += 3) {
          F.v[i] += x;
          F.v[i + 2] += dz;
        }
        const m = a.enf.corps.mat;
        for (let i = 0; i < m.length; i += 12) {
          m[i + 3] += x;
          m[i + 11] += dz;
        }
        corps.push(a.enf.corps);
      }
      o.peins(corps, { lampe, cadre, loin: 5, plus: (g, q) => F.peins(g, q) });
      return cadre;
    }
    cible(gl, w, h) {
      if (this.w0 === w && this.h0 === h) return;
      this.w0 = w;
      this.h0 = h;
      if (this.fm) {
        gl.deleteFramebuffer(this.fm);
        gl.deleteFramebuffer(this.fs);
        gl.deleteRenderbuffer(this.rc);
        gl.deleteRenderbuffer(this.rp);
        gl.deleteTexture(this.ts);
      }
      const ms = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      this.rc = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.rc);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.RGBA8, w, h);
      this.rp = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.rp);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER, ms, gl.DEPTH_COMPONENT24, w, h);
      this.fm = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fm);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, this.rc);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.rp);
      this.ts = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.ts);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      this.fs = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fs);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ts, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    peint(gl, w, h) {
      if (!this.c) this.avance(0);
      const c = this.c, P = this.pr, N = this.nappe, q = this.cadrage;
      if (N.c < 0 || Math.abs(N.c - this.cl) > 1e-4) N.pose(this.cl);
      const soir = doux(0, 0.6, c.n), nuit = doux(0.3, 1, c.n), feu = doux(0.16, 0.62, c.n), jour = soir < 0.98;
      /* 1. l'ombre de la nappe, vue du soleil */
      const So = this.So || (this.So = regarde(LJ, [0.08, 0.62, 0], 0.435, 1.6, 6));
      gl.disable(gl.BLEND);
      if (jour && this.cc !== N.vers) {
        this.cc = N.vers;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.fc);
        gl.viewport(0, 0, this.nc, this.nc);
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
        gl.clearDepth(1);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.useProgram(P.carte.id);
        gl.uniformMatrix4fv(P.carte.u("Vue"), false, So);
        gl.enable(gl.POLYGON_OFFSET_FILL);
        gl.polygonOffset(1.5, 3);
        N.dessine();
        gl.disable(gl.POLYGON_OFFSET_FILL);
        gl.disable(gl.DEPTH_TEST);
      }
      /* 2. l'enfant sur le mur, ou les artistes sur la toile */
      const cadre = this.ombres(), aNuit = c.n > 0.05;
      /* 3. l'image */
      this.cible(gl, w, h);
      const s = q.s * (w / q.L), larg = w / s, haut = h / s, x0 = -q.cx / q.s, y0 = -q.bas / q.s;
      const zone = [x0, y0, x0 + larg, y0 + haut], px = 1 / s;
      const cam = CAM, n = 2.4, f = 7.5, cz = cam[2];
      /* place vue dans le plan z = 0, puis ramenée à l'écran */
      const ax = 2 / (zone[2] - zone[0]), ay = 2 / (zone[3] - zone[1]), bx = -(zone[0] + zone[2]) / (zone[2] - zone[0]), by = -(zone[1] + zone[3]) / (zone[3] - zone[1]);
      const pa = (f + n) / (f - n), pb = (-2 * f * n) / (f - n);
      const Vue = new Float32Array([ax * cz, 0, 0, 0, 0, ay * cz, 0, 0, -ax * cam[0] - bx, -ay * cam[1] - by, -pa, -1, bx * cz, by * cz, pa * cz + pb, cz]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fm);
      gl.viewport(0, 0, w, h);
      const or = new Float32Array(20), ors = [0, 1, 2, 3, 4].map((k) => this.orange(k, this.cl));
      ors.forEach((o, k) => or.set([...o.p, R0], k * 4));
      const pied = this.pied();
      const met = (p) => {
        gl.useProgram(p.id);
        gl.uniform3fv(p.u("cam"), cam);
        gl.uniform3fv(p.u("LJ"), LJ);
        gl.uniform3fv(p.u("LN"), LN);
        gl.uniform1f(p.u("nuit"), nuit);
        gl.uniform1f(p.u("soir"), soir);
        gl.uniform1f(p.u("feu"), feu);
        gl.uniform1f(p.u("pose"), c.i);
        gl.uniform1f(p.u("temps"), this.temps);
        gl.uniform1f(p.u("px"), px);
        gl.uniform2fv(p.u("pied"), pied);
        gl.uniform4fv(p.u("o[0]"), or);
        gl.uniformMatrix4fv(p.u("So"), false, So);
        gl.uniformMatrix4fv(p.u("Vue"), false, Vue);
        gl.uniform1i(p.u("carte"), 1);
        return p;
      };
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.tc);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.omb.tex);
      let p = met(P.fond);
      gl.uniform4fv(p.u("zone"), zone);
      gl.uniform3fv(p.u("mur"), MUR);
      gl.uniform1f(p.u("etoiles"), doux(0.55, 1, c.n));
      gl.uniform1i(p.u("ombre"), 0);
      gl.uniform4fv(p.u("cadre"), aNuit ? [50, 50, 1, 1] : cadre);
      gl.uniform1f(p.u("loin"), 1.6);
      gl.uniform1f(p.u("flou"), 0.024);
      gl.uniform1f(p.u("coteOmbre"), 1024);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      p = met(P.nappe);
      gl.uniform1i(p.u("jeu"), 0);
      gl.uniform4fv(p.u("cadreJeu"), aNuit ? cadre : [50, 50, 1, 1]);
      N.dessine();
      if (this.cl > 47) {
        p = met(P.volant);
        gl.uniform1i(p.u("jeu"), 0);
        gl.uniform4fv(p.u("cadreJeu"), aNuit ? cadre : [50, 50, 1, 1]);
        gl.bindVertexArray(this.volant.vao);
        gl.drawArrays(gl.TRIANGLES, 0, this.volant.n);
      }
      if (c.i > 0) {
        met(P.pieces);
        gl.bindVertexArray(this.pieces.vao);
        gl.drawArrays(gl.TRIANGLES, 0, this.pieces.n);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      p = met(P.orange);
      ors.forEach((o, k) => {
        gl.uniform4f(p.u("o1"), o.p[0], o.p[1], o.p[2], R0);
        gl.uniformMatrix3fv(p.u("rot"), true, o.R);
        gl.uniform1i(p.u("moi"), k);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      });
      if (feu > 0 && c.i > 0.5) {
        p = met(P.halo);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.depthMask(false);
        gl.bindVertexArray(this.halos.vao);
        gl.drawElements(gl.TRIANGLES, this.halos.n, gl.UNSIGNED_SHORT, 0);
        gl.depthMask(true);
      }
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.fm);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.fs);
      gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(P.copie.id);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.ts);
      gl.uniform1i(P.copie.u("t"), 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    /* demi-axes du pied de la nappe */
    pied() {
      if (this.vp === this.nappe.vers) return this.pd;
      this.vp = this.nappe.vers;
      const N = this.nappe;
      let x = 0, z = 0;
      for (const [th, k] of [[0, 0], [0.08, 0], [-0.08, 0], [Math.PI, 0], [Math.PI / 2, 2], [Math.PI / 2 + 0.1, 2], [Math.PI / 2 - 0.1, 2]]) {
        const p = N.point(1, th);
        if (k) z += Math.abs(p[2]) / 3;
        else x += Math.abs(p[0]) / 4;
      }
      return (this.pd = [x, z]);
    }
  }
  const MUR = [1, 3, 5].map((i) => Math.pow(parseInt("#4a93cf".slice(i, i + 2), 16) / 255, 2.2));
  E.SceneFestival = SceneFestival;
})();
