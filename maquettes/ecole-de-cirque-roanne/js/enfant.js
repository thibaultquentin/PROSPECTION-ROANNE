/* L'enfant que l'on ne voit jamais : ses attitudes. Il est posé en direct, et seule son ombre arrive au mur.
   Une attitude est un petit tableau de nombres, dans le repère de l'enfant (x à sa gauche, y vers le haut, z devant lui),
   pour un enfant de 1,25 m ; on passe de l'une à l'autre en mélangeant les nombres. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, mele, onde, doux, borne } = E;

  /* debout, au repos */
  const DEBOUT = {
    bassin: [0, 0, 0], // écart par rapport à la station debout
    assise: [0, 0, 0], // penche, tourne, incline (radians)
    dos: [0, 0, 0],
    cou: [0, 0, 0],
    tete: [0, 0, 0],
    epaules: [0, 0],
    queue: [0, 0, 0],
    epi: [0, 0, 0],
    ml: [0.17, 0.6, 0.06], // paume gauche
    mr: [-0.17, 0.6, 0.06],
    vl: [0.05, -1, 0.15], // vers où pointent les doigts
    vr: [-0.05, -1, 0.15],
    nl: [-1, 0, 0], // vers où regarde la paume
    nr: [1, 0, 0],
    cl: [0.5, -0.3, -0.8], // vers où va le coude
    cr: [-0.5, -0.3, -0.8],
    pl: [0.1, 0, 0.02], // talon
    pr: [-0.1, 0, 0.02],
    ol: [0.15, 0, 1], // pointe du pied
    or: [-0.15, 0, 1],
    gl: [0.12, 0, 1], // genou
    gr: [-0.12, 0, 1],
  };
  /* une suite d'attitudes datées, reliées par une courbe douce : [{ t, … }, { t, … }] ; t revient au début quand on boucle */
  function joue(cles, t) {
    let i = 0;
    while (i < cles.length - 2 && t >= cles[i + 1].t) i++;
    const a = cles[Math.max(0, i - 1)], b = cles[i], c = cles[i + 1], d = cles[Math.min(cles.length - 1, i + 2)];
    const h = c.t - b.t, u = borne((t - b.t) / h, 0, 1), u2 = u * u, u3 = u2 * u, r = {};
    const noms = cles.noms || (cles.noms = [...new Set(cles.flatMap((k) => Object.keys(k)))].filter((n) => n !== "t"));
    for (const n of noms) {
      const v = (k) => (k[n] === undefined ? DEBOUT[n] || [0] : k[n]), A = v(a), B = v(b), C = v(c), D = v(d);
      r[n] = B.map((x, j) => {
        const y = C[j];
        /* pente aux deux bouts ; nulle là où la courbe fait demi-tour, pour ne jamais dépasser une attitude */
        const p = b === a ? 0 : (x - A[j]) / (b.t - a.t), q = (y - x) / h, s = d === c ? 0 : (D[j] - y) / (d.t - c.t);
        const m0 = p * q <= 0 ? 0 : (2 * p * q) / (p + q), m1 = q * s <= 0 ? 0 : (2 * q * s) / (q + s);
        return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * y + (u3 - u2) * h * m1;
      });
    }
    return r;
  }
  const melange = (a, b, k) => {
    if (k <= 0) return a;
    if (k >= 1) return b;
    const r = {};
    for (const n in DEBOUT) {
      const x = a[n] || DEBOUT[n], y = b[n] || DEBOUT[n];
      r[n] = x.map((v, i) => mele(v, y[i], k));
    }
    return r;
  };

  class Enfant {
    constructor(age, { x = 0, z = 0.15, sol = 0, tour = 0, coiffure = "epi" } = {}) {
      this.corps = new E.Corps(age);
      this.corps.coiffure = coiffure;
      this.x = x;
      this.z = z;
      this.sol = sol;
      this.tour = tour;
    }
    get e() {
      return this.corps.f.haut / 1.25;
    }
    age(a) {
      this.corps.age(a);
    }
    /* du repère de l'enfant à celui de la pièce */
    versPiece(p) {
      const e = this.e, r = M.axe([0, 1, 0], this.tour), q = V.plus([this.x, this.sol, this.z], M.vec(r, V.fois(p, e))), b = this.bascule;
      return b ? V.plus(b.p, M.vec(b.R, V.moins(q, b.p))) : q;
    }
    versEnfant(p) {
      const e = this.e, r = M.axe([0, 1, 0], -this.tour);
      return V.fois(M.vec(r, V.moins(p, [this.x, this.sol, this.z])), 1 / e);
    }
    /* le même chemin en sens inverse, même quand il est penché ou la tête en bas */
    versMoi(p) {
      const b = this.bascule;
      return this.versEnfant(b ? V.plus(b.p, M.vec(M.t(b.R), V.moins(p, b.p))) : p);
    }
    /* q : attitude ; libre : mains imposées dans le repère de la pièce { l:{p, vers, paume}, r:{…} } */
    prend(q, libre) {
      const c = this.corps, f = c.f, B = f.bouts, R0 = M.axe([0, 1, 0], this.tour), Rt = this.bascule ? M.fois(this.bascule.R, R0) : R0, haut = M.vec(Rt, [0, 1, 0]);
      const g = (n) => q[n] || DEBOUT[n], v = (n) => M.vec(Rt, g(n));
      const hb = f.J[0][1], b = g("bassin"), a = g("assise");
      const mains = {}, pieds = {};
      for (const s of ["l", "r"]) {
        const L = libre && libre[s];
        const vers = L ? L.vers : v("v" + s), paume = L ? L.paume : v("n" + s);
        const cible = L ? L.p : this.versPiece(g("m" + s));
        /* le poignet, pour que le creux de la paume tombe sur la cible */
        const Rm = M.cadre(B["vers_" + s], B["paume_" + s], vers, paume);
        const creux = V.moins(B["main_" + s], f.J[E.OS["hand_" + s]]);
        mains[s] = { p: V.moins(cible, M.vec(Rm, creux)), vers, paume, pole: v("c" + s) };
        const vp = v("o" + s), h0 = q["h" + s] ? v("h" + s) : haut;
        const p = V.avance(this.versPiece(g("p" + s)), V.unite(V.aplat(h0, V.unite(vp))), f.J[E.OS["foot_" + s]][1]);
        pieds[s] = { p, vers: vp, haut: h0, pole: v("g" + s) };
      }
      const p = V.avance(this.versPiece(b), haut, hb);
      c.pose({
        bassin: p,
        assise: M.fois(Rt, M.euler(a[0], a[1], a[2])),
        dos: g("dos"),
        cou: g("cou"),
        tete: g("tete"),
        epaules: g("epaules"),
        queue: g("queue"),
        epi: g("epi"),
        mains,
        pieds,
      });
      return this;
    }
  }

  /* ---- jongler ----
     jg : le jonglage ; t : son temps ; les mains tiennent le dessous des oranges */
  function jongle(enf, jg, t, rayon) {
    const h = (c) => jg.place(c, t);
    const pr = h(-1), pl = h(1), e = enf.e;
    const Rt = M.axe([0, 1, 0], enf.tour);
    /* la paume suit un peu le mouvement : elle s'ouvre vers l'extérieur en rattrapant */
    const main = (p, s) => {
      const q = V.fois(M.vec(M.t(Rt), V.moins(p, jg.c)), 1 / e), ext = borne(q[0] * s * 4, -0.6, 1);
      const n = V.unite([-s * 0.1 + s * ext * 0.12, 1, 0.1]);
      return { p: V.avance(p, M.vec(Rt, n), -(rayon + 0.012)), vers: M.vec(Rt, [s * (0.05 + 0.35 * ext), 0.05, 1]), paume: M.vec(Rt, n) };
    };
    const bat = Math.sin((Math.PI * t) / jg.tau); // le corps marque la cadence
    const q = {
      bassin: [0.012 * bat, -0.014 - 0.008 * Math.abs(bat), 0],
      assise: [0, 0, 0.012 * bat],
      dos: [-0.1, 0, -0.03 * bat],
      cou: [-0.12, 0, 0.015 * bat],
      tete: [-0.24 + 0.03 * onde(t * 1.3, 1), 0.1 * onde(t * 0.9, 2), 0.05 * onde(t * 0.8, 3)],
      epaules: [0.03 + 0.05 * bat, 0.03 - 0.05 * bat],
      cl: [0.75, -0.62, -0.3],
      cr: [-0.75, -0.62, -0.3],
    };
    return { q, libre: { l: main(pl, 1), r: main(pr, -1) } };
  }

  /* pris sur le fait : épaules hautes, mains en l'air, plus rien ne bouge */
  const PRIS = {
    ...DEBOUT,
    bassin: [0, -0.02, 0],
    dos: [0.02, 0, 0],
    cou: [0.12, 0, 0],
    tete: [0.05, -0.25, 0],
    epaules: [0.2, 0.2],
    ml: [0.27, 1.0, 0.24],
    mr: [-0.27, 1.0, 0.24],
    vl: [0.35, 0.95, 0.25],
    vr: [-0.35, 0.95, 0.25],
    nl: [-0.1, -0.1, 1],
    nr: [0.1, -0.1, 1],
    cl: [0.7, -0.75, -0.1],
    cr: [-0.7, -0.75, -0.1],
  };
  /* caché : accroupi, la tête rentrée ; haut : hauteur du sommet du crâne voulue, dans le repère de la pièce */
  function accroupi(enf, haut, { tourne = 0, penche = 0, regarde = 0 } = {}) {
    const e = enf.e, bas = (enf.sol + enf.corps.f.haut - haut) / e;
    return {
      ...DEBOUT,
      bassin: [0, -borne(bas - 0.05, 0, 0.9), -0.05], // il passe un peu à travers le plancher : personne ne le voit
      assise: [0.25, 0, 0],
      dos: [0.35, 0, 0],
      cou: [-0.2, tourne * 0.4, penche * 0.4],
      tete: [-0.3 + regarde, tourne * 0.6, penche * 0.6],
      epaules: [0.12, 0.12],
      ml: [0.12, 0.42, 0.26],
      mr: [-0.12, 0.42, 0.26],
      vl: [-0.3, 0.3, 0.8],
      vr: [0.3, 0.3, 0.8],
      gl: [0.4, 0.2, 1],
      gr: [-0.4, 0.2, 1],
    };
  }

  Object.assign(E, { Enfant, attitudes: { DEBOUT, PRIS, melange, joue, jongle, accroupi }, doux });
})();
