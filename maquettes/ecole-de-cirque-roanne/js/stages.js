/* Les stages : « Je m'ennuie. », puis cinq jours, cinq taches de soleil sur le mur, et une roue qui s'apprend.
   Le lundi, elle tombe ; le vendredi, elle tourne, et les autres suivent. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, onde } = E, MO = E.moteur, A = E.attitudes;
  const PI = Math.PI, sin = Math.sin, Rz = (a) => M.axe([0, 0, 1], a), DEG = PI / 180;

  /* ---- la roue ----
     Dates en secondes, distances pour un enfant de 1,25 m. phi : de combien il a tourné ; c : son bassin.
     pa, pb : pieds (le premier parti, l'autre) ; ma, mb : mains ; kX : posé (1) ou libre (0). */
  const LEVE = [0.27, 1.43, 0.02], BAS = [0.18, 0.62, 0.05];
  function roue({ q = 1, fin = "debout" }) {
    /* q : la qualité ; jambes pliées et bassin bas au début de la semaine, corps tendu à la fin */
    const L = mele(0.82, 1, q); // longueur parcourue
    const X = { f1: 0.38 * L, ma: 1.02 * L, mb: 1.3 * L, f2: 1.92 * L, f3: 2.26 * L };
    const jl = (x, y, z) => [mele(0.2, x, q), mele(0.44, y, q), mele(0.12, z, q)];
    const ouvre = jl(0.46, 0.16, 0), bras = [mele(0.17, 0.23, q), mele(1.26, 1.44, q), 0.01];
    const pt = mele(0.2, 1, q); // pointes tendues
    const c = [
      { t: 0, phi: [0], c: [0, 0.632], ma: BAS, mb: BAS, da: [0.05, -1, 0.15], db: [0.05, -1, 0.15], ka: [0], kb: [0], fa: [1], fb: [1], xa: [0.09], xb: [-0.09], ja: [0.09, 0, 0], jb: [0.09, 0, 0], tete: [0, 0.25, 0], dos: [0, 0, 0], ep: [0], pt: [0] },
      { t: 0.5, phi: [-5], c: [-0.045, 0.638], ma: LEVE, mb: LEVE, da: [0.2, 1, 0.1], db: [0.2, 1, 0.1], ka: [0], kb: [0], fa: [1], fb: [1], xa: [0.09], xb: [-0.09], ja: [0.09, 0, 0], jb: [0.09, 0, 0], tete: [-0.15, 0.35, 0], dos: [-0.08, 0, 0], ep: [0.4], pt: [0] },
      { t: 0.78, phi: [2], c: [0.06, 0.62], ma: bras, mb: bras, da: [0.2, 1, 0.1], db: [0.2, 1, 0.1], ka: [0], kb: [0], fa: [0], fb: [1], xa: [X.f1], xb: [-0.09], ja: [0.36, 0.2, 0.02], jb: [0.09, 0, 0], tete: [-0.1, 0.3, 0], dos: [-0.05, 0, 0.05], ep: [0.4], pt: [0.3] },
      { t: 1.0, phi: [24], c: [0.27 * L, mele(0.5, 0.555, q)], ma: bras, mb: bras, da: [0.1, 1, 0.1], db: [0.1, 1, 0.1], ka: [0], kb: [0], fa: [1], fb: [1], xa: [X.f1], xb: [-0.09], ja: [0.3, 0.1, 0], jb: [0.3, 0.1, 0], tete: [0.05, 0.1, 0], dos: [0, 0, 0.12], ep: [0.4], pt: [0.2] },
      { t: 1.22, phi: [mele(70, 82, q)], c: [0.62 * L, mele(0.46, 0.535, q)], ma: bras, mb: bras, da: [0.0, 1, 0.1], db: [0, 1, 0.1], ka: [1], kb: [0], fa: [1], fb: [0], xa: [X.f1], xb: [0], ja: ouvre, jb: ouvre, tete: [0.1, 0, 0], dos: [0, 0, 0.16], ep: [0.4], pt: [pt] },
      { t: 1.37, phi: [mele(112, 128, q)], c: [0.9 * L, mele(0.5, 0.665, q)], ma: bras, mb: bras, da: [0, 1, 0.1], db: [0, 1, 0.1], ka: [1], kb: [1], fa: [0], fb: [0], xa: [X.f1], xb: [0], ja: ouvre, jb: ouvre, tete: [0.12, 0, 0], dos: [-0.04, 0, 0.06], ep: [0.45], pt: [pt] },
      { t: 1.52, phi: [180], c: [1.16 * L, mele(0.555, 0.752, q)], ma: bras, mb: bras, da: [0, 1, 0.1], db: [0, 1, 0.1], ka: [1], kb: [1], fa: [0], fb: [0], xa: [0], xb: [X.f2], ja: ouvre, jb: ouvre, tete: [0.15, 0, 0], dos: [-0.06, 0, 0], ep: [0.45], pt: [pt] },
      { t: 1.67, phi: [mele(248, 234, q)], c: [1.42 * L, mele(0.5, 0.665, q)], ma: bras, mb: bras, da: [0, 1, 0.1], db: [0, 1, 0.1], ka: [0], kb: [1], fa: [0], fb: [0], xa: [0], xb: [X.f2], ja: ouvre, jb: ouvre, tete: [0.12, 0, 0], dos: [-0.04, 0, -0.08], ep: [0.45], pt: [pt] },
      { t: 1.82, phi: [mele(290, 282, q)], c: [1.69 * L, mele(0.43, 0.53, q)], ma: bras, mb: bras, da: [0, 1, 0.1], db: [0, 1, 0.1], ka: [0], kb: [0], fa: [0], fb: [1], xa: [X.f3], xb: [X.f2], ja: ouvre, jb: [0.3, 0.1, 0], tete: [0.05, 0, 0], dos: [0, 0, -0.12], ep: [0.4], pt: [pt * 0.5] },
    ];
    const pieds = { xa: [X.f3], xb: [X.f2], ja: [0.12, 0, 0], jb: [0.12, 0, 0], ka: [0], kb: [0], fa: [1], fb: [1], pt: [0] };
    const x = 2.08 * L;
    if (fin === "debout") {
      const ta = { ma: LEVE, mb: LEVE, da: [0.35, 1, 0.1], db: [0.35, 1, 0.1], ep: [0.38], tete: [-0.12, 0.1, 0], dos: [-0.12, 0, 0] };
      c.push({ t: 2.05, phi: [336], c: [1.95 * L, 0.57], ...pieds, ...ta, ma: bras, mb: bras });
      c.push({ t: 2.32, phi: [360], c: [x, 0.625], ...pieds, ...ta });
      c.push({ t: 3.35, phi: [360], c: [x, 0.625], ...pieds, ...ta });
      c.push({ t: 3.75, phi: [360], c: [x, 0.63], ...pieds, ma: BAS, mb: BAS, da: [0.05, -1, 0.15], db: [0.05, -1, 0.15], ep: [0], tete: [0, 0.2, 0], dos: [0, 0, 0] });
      c.fin = 4.6;
    } else if (fin === "vacille") {
      /* il tient… un pied en l'air, les bras qui moulinent, puis c'est bon */
      const v = (t, a, h, b) => ({ t, phi: [360 + a], c: [x + a * 0.004, 0.6], ...pieds, fb: [h ? 0 : 1], jb: h ? [0.4, 0.26, 0] : [0.12, 0, 0], ma: [0.42, 0.95 + b, 0.1], mb: [0.42, 0.95 - b, 0.1], da: [1, 0.2 + b, 0.1], db: [1, 0.2 - b, 0.1], ep: [0.15], tete: [0, 0, 0.1 * b], dos: [0, 0, 0.3 * b] });
      c.push({ t: 2.05, phi: [336], c: [1.95 * L, 0.55], ...pieds, ma: bras, mb: bras, da: [0.6, 1, 0.1], db: [0.6, 1, 0.1], ep: [0.38], tete: [0, 0, 0], dos: [0, 0, 0] });
      c.push(v(2.32, 9, 1, 0.3), v(2.62, -7, 0, -0.32), v(2.9, 7, 1, 0.26), v(3.15, -2, 0, -0.1), v(3.4, 0, 0, 0));
      c.push({ t: 4.0, phi: [360], c: [x, 0.63], ...pieds, ma: BAS, mb: BAS, da: [0.05, -1, 0.15], db: [0.05, -1, 0.15], ep: [0], tete: [0, 0.2, 0], dos: [0, 0, 0] });
      c.fin = 4.6;
    } else {
      /* il atterrit sur les fesses */
      const as = { ma: [0.3, 0.55, -0.1], mb: [0.3, 0.55, -0.1], da: [0.6, -0.8, 0], db: [0.6, -0.8, 0], ep: [0.05], ...pieds, xa: [X.f3 + 0.12], xb: [X.f2 + 0.02] };
      c.push({ t: 2.0, phi: [330], c: [1.88 * L, 0.36], ...as, ma: bras, mb: bras, tete: [0.1, 0, 0], dos: [0.1, 0, 0] });
      c.push({ t: 2.2, phi: [356], c: [1.98 * L, 0.115], ...as, tete: [0.35, 0, 0], dos: [0.35, 0, 0] });
      c.push({ t: 2.32, phi: [360], c: [1.98 * L, 0.15], ...as, tete: [0, 0, 0], dos: [0.15, 0, 0] });
      c.push({ t: 2.5, phi: [360], c: [1.98 * L, 0.11], ...as, tete: [0.05, 0.3, 0.15], dos: [0.2, 0, 0] });
      c.push({ t: 2.95, phi: [360], c: [1.98 * L, 0.11], ...as, tete: [0, -0.35, -0.12], dos: [0.2, 0, 0] });
      c.push({ t: 3.4, phi: [360], c: [1.98 * L, 0.11], ...as, tete: [0.1, 0.2, 0], dos: [0.2, 0, 0] });
      c.push({ t: 3.95, phi: [360], c: [2.02 * L, 0.45], ...pieds, ma: [0.2, 0.5, 0.2], mb: [0.2, 0.5, 0.2], da: [0, -0.8, 0.6], db: [0, -0.8, 0.6], ep: [0], tete: [-0.1, 0.1, 0], dos: [0.4, 0, 0] });
      c.push({ t: 4.35, phi: [360], c: [x, 0.63], ...pieds, ma: BAS, mb: BAS, da: [0.05, -1, 0.15], db: [0.05, -1, 0.15], ep: [0], tete: [0, 0.2, 0], dos: [0, 0, 0] });
      c.fin = 4.9;
    }
    c.X = X;
    c.but = x;
    return c;
  }
  /* le lundi : les mains par terre, un petit saut, encore un, et par terre */
  function essai() {
    const p = { ka: [1], kb: [1], fa: [1], fb: [1], xa: [0.1], xb: [-0.09], ja: [0.1, 0, 0], jb: [0.1, 0, 0], ma: [0.2, 1.1, 0.02], mb: [0.2, 1.1, 0.02], da: [0, 1, 0.2], db: [0, 1, 0.2], ep: [0.2], pt: [0], dos: [0.25, 0, 0.3], tete: [-0.2, 0, 0] };
    const deb = { phi: [0], c: [0, 0.632], ...p, ma: BAS, mb: BAS, da: [0.05, -1, 0.15], db: [0.05, -1, 0.15], ka: [0], kb: [0], ep: [0], dos: [0, 0, 0], tete: [0, 0.25, 0] };
    const saut = (t, h, a) => [
      { t, phi: [46], c: [0.17, 0.36], ...p },
      { t: t + 0.16, phi: [a], c: [0.27, 0.36 + h], ...p, fa: [0], fb: [0], ja: [0.13, 0.4, 0.06], jb: [0.16, 0.34, 0.06] },
      { t: t + 0.36, phi: [48], c: [0.17, 0.33], ...p },
    ];
    const as = { ...p, ka: [0], kb: [0], ma: [0.3, 0.55, -0.12], mb: [0.3, 0.55, -0.12], da: [0.6, -0.8, 0], db: [0.6, -0.8, 0], ep: [0.05], xa: [0.42], xb: [0.12], dos: [0.2, 0, 0] };
    const c = [
      { t: 0, ...deb },
      { t: 0.45, ...deb, ma: LEVE, mb: LEVE, da: [0.2, 1, 0.1], db: [0.2, 1, 0.1], ep: [0.4], tete: [-0.15, 0.3, 0], dos: [-0.08, 0, 0] },
      { t: 0.95, phi: [40], c: [0.12, 0.4], ...p },
      ...saut(1.35, 0.1, 62),
      ...saut(1.95, 0.2, 82),
      { t: 2.55, phi: [30], c: [0.16, 0.24], ...as, ma: [0.35, 0.8, 0], mb: [0.35, 0.8, 0] },
      { t: 2.72, phi: [4], c: [0.27, 0.112], ...as, tete: [0.35, 0, 0], dos: [0.35, 0, 0] },
      { t: 2.84, phi: [0], c: [0.27, 0.14], ...as, tete: [0, 0, 0] },
      { t: 3.0, phi: [0], c: [0.27, 0.11], ...as, tete: [0.02, 0.3, 0.12] },
      { t: 3.5, phi: [0], c: [0.27, 0.11], ...as, tete: [0.02, -0.35, -0.12] },
      { t: 3.95, phi: [0], c: [0.27, 0.11], ...as, tete: [0.08, 0.2, 0] },
      { t: 4.5, phi: [0], c: [0.28, 0.45], ...as, fa: [1], ma: [0.2, 0.5, 0.2], mb: [0.2, 0.5, 0.2], da: [0, -0.8, 0.6], db: [0, -0.8, 0.6], dos: [0.4, 0, 0], tete: [-0.1, 0.1, 0] },
      { t: 4.9, ...deb, c: [0.27, 0.63], xa: [0.36], xb: [0.18] },
    ];
    c.X = { ma: 0.52, mb: 0.72, f1: 0.1, f2: 0.12, f3: 0.42 };
    c.but = 0.27;
    c.fin = 5.6;
    return c;
  }
  const JOURS = [essai(), roue({ q: 0.0, fin: "fesses" }), roue({ q: 0.35, fin: "fesses" }), roue({ q: 0.72, fin: "vacille" }), roue({ q: 1 })];

  /* pose l'enfant à la date t de sa roue ; x0 : son départ ; s : vers la droite (1) ou la gauche (-1) */
  function tourne(enf, cles, t, x0, s) {
    const k = A.joue(cles, borne(t, 0, cles[cles.length - 1].t)), e = enf.e, z = enf.z, hb = enf.corps.f.J[0][1];
    const C = [x0 + s * k.c[0] * e, k.c[1] * e, z], phi = -s * k.phi[0] * DEG;
    enf.tour = 0;
    enf.x = C[0];
    enf.sol = C[1] - hb;
    enf.bascule = { p: C, R: Rz(phi) };
    const S = { a: s > 0 ? "l" : "r", b: s > 0 ? "r" : "l" }, g = { a: s, b: -s }; // côté, et signe de x chez l'enfant
    const q = { dos: [k.dos[0], 0, -s * k.dos[2]], tete: [k.tete[0], s * k.tete[1], -s * k.tete[2]], epaules: [k.ep[0], k.ep[0]] }, libre = {};
    for (const i of ["a", "b"]) {
      const c = S[i], w = g[i];
      /* la main : libre dans le repère de l'enfant, ou posée par terre */
      const m = k["m" + i], d = k["d" + i], kp = k["k" + i][0];
      const pl = enf.versPiece([w * m[0], m[1], m[2]]), sol = [x0 + s * cles.X["m" + i] * e, 0.03, z + 0.02];
      const Rt = enf.bascule.R, vl = M.vec(Rt, [w * d[0], d[1], d[2]]), nl = M.vec(Rt, [-w * 0.3, 0, 1]);
      const p = V.mele(pl, sol, kp);
      p[1] = Math.max(p[1], 0.028);
      libre[c] = { p, vers: V.mele(vl, [w * 0.25, -0.25, 1], kp), paume: V.mele(nl, [0, -1, 0], kp) };
      q["c" + c] = [w * mele(0.6, 0.9, kp), -0.2, -0.5];
      /* le pied */
      const j = k["j" + i], fp = k["f" + i][0], xf = x0 + s * k["x" + i][0] * e;
      const lib = [w * j[0], j[1], j[2]], pos = enf.versMoi([xf, 0, z + 0.02]);
      const a = V.mele(lib, pos, fp), P = enf.versPiece(a);
      q["p" + c] = P[1] < 0 ? V.mele(a, enf.versMoi([P[0], 0, P[2]]), 1) : a;
      const haut = M.vec(M.t(Rt), [0, 1, 0]), av = M.vec(M.t(Rt), [w * 0.35, 0, 1]);
      const tend = [w * 0.62, -0.75, 0.25];
      q["o" + c] = V.mele(V.mele([w * 0.5, -0.1, 1], tend, k.pt[0]), av, fp);
      q["h" + c] = V.mele(V.mele([w * 0.1, 1, 0.1], [w * 0.5, 0.45, 0.6], k.pt[0]), haut, fp);
      q["g" + c] = [w * 0.55, 0.15, 1];
    }
    const mou = 0.5 * sin(t * 9);
    enf.prend({ ...q, epi: [0.25 * mou, 0, 0.3 * mou] }, libre);
    return { x: C[0], y: C[1] };
  }

  Object.assign(E, { ROUES: { JOURS, tourne, roue, essai } });

  /* ---- il s'ennuie : à plat ventre, le menton dans les mains, les pieds en l'air ; puis il s'étale ---- */
  function ennui(t) {
    const D = 11, u = t % D, tour = Math.floor(t / D);
    const plat = doux(6.3, 6.75, u) * (1 - doux(9.0, 9.7, u)), soupir = doux(5.2, 5.9, u) * (1 - doux(6.2, 6.5, u));
    const w = 2.5 + 0.4 * onde(t * 0.3, 2 + tour);
    const g = mele(0.02 + 0.52 * sin(t * w), 1.42, plat), d = mele(0.02 - 0.5 * sin(t * w + 0.5), 1.5, plat);
    const jambe = (a, x) => [x, 0.06 + 0.3 * Math.cos(a), -0.53 - 0.3 * sin(a)];
    const pointe = (a) => [0, Math.cos(a + 1), -sin(a + 1)], dessus = (a) => [0, -Math.cos(a), sin(a)];
    const appui = {
      dos: [-0.62 - 0.1 * soupir, 0, 0], cou: [-0.48, 0, 0], tete: [-0.24 + 0.05 * onde(t * 0.7, 4), 0, 0], epaules: [0.15 + 0.14 * soupir, 0.15 + 0.14 * soupir],
      ml: [0.035, 0.25 + 0.02 * soupir, 0.215], mr: [-0.035, 0.25 + 0.02 * soupir, 0.215], vl: [0, 0.95, 0.1], vr: [0, 0.95, 0.1], nl: [-0.5, 0.2, -0.6], nr: [0.5, 0.2, -0.6], cl: [0.3, -1, 0.1], cr: [-0.3, -1, 0.1],
    };
    const etale = {
      dos: [-0.12, 0, 0], cou: [0, 0, 0], tete: [0.1, 0, 0], epaules: [0.15, 0.15],
      ml: [0.36, 0.03, 0.34], mr: [-0.36, 0.03, 0.38], vl: [0.3, 0, 1], vr: [-0.3, 0, 1], nl: [0, -1, 0], nr: [0, -1, 0], cl: [1, 0.1, 0], cr: [-1, 0.1, 0],
    };
    const jam = { bassin: [0, -0.54, -0.25], assise: [1.5, 0, 0], pl: jambe(g, 0.08), pr: jambe(d, -0.08), gl: [0.1, -1, -0.7], gr: [-0.1, -1, -0.7], ol: pointe(g), or: pointe(d), hl: dessus(g), hr: dessus(d) };
    return { ...A.melange({ ...appui }, { ...etale }, plat), ...jam };
  }
  /* « Déjà fini ? » : il hausse les épaules, les mains ouvertes */
  const DEJA = (() => {
    const pen = { dos: [0.12, 0, 0], cou: [0.2, 0, 0], tete: [0.3, 0, 0], epaules: [-0.08, -0.08], bassin: [0, -0.01, 0] };
    const hausse = { bassin: [0, -0.015, 0], dos: [-0.03, 0, 0], cou: [0.1, 0, 0.05], tete: [-0.05, 0.1, 0.24], epaules: [0.34, 0.34], ml: [0.42, 0.84, 0.16], mr: [-0.42, 0.84, 0.16], vl: [1, 0.12, 0.35], vr: [-1, 0.12, 0.35], nl: [0.1, 1, 0.1], nr: [-0.1, 1, 0.1], cl: [0.2, -1, -0.3], cr: [-0.2, -1, -0.3] };
    const c = [
      { t: 0, ...pen }, { t: 0.9, ...pen }, { t: 1.35, ...hausse }, { t: 2.7, ...hausse, tete: [-0.05, -0.1, 0.18] }, { t: 3.2, ...pen },
      { t: 4.0, ...pen }, { t: 4.25, ...pen, pl: [0.13, 0.05, -0.14], ol: [0.15, -0.5, 1] }, { t: 4.5, ...pen, pl: [0.13, 0.07, 0.2], ol: [0.15, 0.15, 1] }, { t: 5.0, ...pen }, { t: 6.2, ...pen },
    ];
    c.fin = 6.2;
    return c;
  })();
  Object.assign(E.ROUES, { ennui, DEJA });

  /* ---- la scène ---- */
  const MOTS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
  const CADRE = [-1.72, -0.2, 3.3, 2.0625];
  class SceneStages {
    constructor(bloc) {
      this.nom = "stages";
      this.bloc = bloc;
      this.colle = bloc.querySelector(".colle");
      this.toile = bloc.querySelector("canvas");
      this.dits = [...bloc.querySelectorAll(".dit-jour")]; // ce qu'il dit, jour après jour
      this.suitDefilement = true;
      this.moi = new E.Enfant(7.5, { z: 0.26 });
      this.petite = new E.Enfant(5.2, { z: 0.36, coiffure: "queue" });
      this.grand = new E.Enfant(11, { z: 0.18, coiffure: "nu" });
      for (const e of [this.moi, this.petite, this.grand]) e.corps.creux = 0.1; // les mains ouvertes
      this.jour = 0; // 0 : dimanche, il s'ennuie ; 1 à 5 : la semaine ; 6 : samedi
      this.lum = 1;
      this.temps = 0;
      this.p = 0;
      this.entre();
    }
    async charge(gl) {
      [this.ecorce, this.mots] = await Promise.all([E.ecorce(gl), E.motsVitre(gl, MOTS)]);
      this.omb = new E.Ombres(gl, [1536, 960], E.accueil && E.accueil.omb);
      this.mur = new E.Mur(gl, "#8fc4a1", this.ecorce);
      this.programmes = [this.omb.prog, this.mur.p];
    }
    arrive() {
      this.bloc.classList.add("vivant");
      this.mesure();
    }
    mesure() {
      const L = this.toile.clientWidth, b = MO.barre(this), H = this.toile.clientHeight - b;
      if (!L || H <= 0) return;
      let s, x0, y0;
      if (L / H >= 1.05) {
        s = Math.min(H / 2.34, L / 3.45);
        x0 = 0.06 - (0.7 * L) / s;
        y0 = -0.29;
      } else {
        s = Math.min(L / 1.98, H / 2.75);
        x0 = (-0.5 * L) / s; // la vue suit le soleil
        y0 = -0.17 - 0.05 * (H / s);
      }
      this.etroit = L / H < 1.05;
      this.zone0 = [x0, y0 - b / s, x0 + L / s, y0 + H / s];
      const r = this.bloc.getBoundingClientRect(), n = r.height - this.colle.offsetHeight;
      this.p = n > 0 ? borne(-r.top / n, 0, 1) : 0;
      const p = this.p;
      this.but = p < 0.13 ? 0 : p >= 0.88 ? 6 : 1 + Math.min(4, Math.floor((p - 0.13) / 0.15));
      if (MO.calme && this.but !== this.jour) {
        this.jour = this.but;
        this.entre();
      }
    }
    /* un nouveau jour commence */
    entre() {
      const j = this.jour;
      this.t = 0;
      this.sens = 1;
      this.x0 = j === 1 ? -0.12 : -1.02;
      this.bloc.dataset.jour = j;
      this.dits.forEach((d, i) => d.classList.toggle("actif", i === j));
    }
    get bouge() {
      return true;
    }
    calme() {
      this.pose();
    }
    avance(dt, brut) {
      if (this.jour !== this.but) {
        this.lum -= brut / 0.17;
        if (this.lum <= 0) {
          this.lum = 0;
          this.jour = this.but;
          this.entre();
        }
      } else if (this.lum < 1) this.lum = MO.calme ? 1 : Math.min(1, this.lum + brut / 0.42);
      this.t += dt;
      this.temps += dt;
      this.pose();
    }
    pose() {
      const j = this.jour, m = this.moi, R = E.ROUES;
      this.corps = [m.corps];
      this.large = 0.86;
      if (j === 0) {
        m.bascule = null;
        m.tour = -PI / 2;
        m.x = -0.06;
        m.sol = 0;
        m.prend(R.ennui(MO.calme ? 0.4 : this.t));
        this.cx = 0.1;
        return;
      }
      if (j === 6) {
        const t = MO.calme ? 2 : (this.t + 0.3) % R.DEJA.fin, q = A.joue(R.DEJA, t);
        m.bascule = null;
        m.tour = -0.35;
        m.x = 0.02;
        m.sol = 0;
        m.prend(q);
        this.cx = 0.16;
        return;
      }
      const C = R.JOURS[j - 1], f = C.fin + 0.5, trio = j === 5;
      const T = trio ? f + 2.1 : f;
      if (this.t > T && !MO.calme) {
        this.t -= T;
        this.x0 += this.sens * C.but * m.e;
        this.sens = -this.sens;
      }
      const t = MO.calme ? 1.52 : this.t, s = this.sens, d = (k) => t - (s > 0 ? k : 1.95 - k);
      const a = R.tourne(m, C, d(0) - 0.15, this.x0, s);
      const u = borne((a.x + 1.02) / 2.08, 0, 1);
      this.cx = j === 1 ? 0.12 : mele(-0.12, 0.42, u);
      if (trio) {
        const g = s > 0 ? 0 : 1, F = C.but;
        /* elle finit au milieu, lui à gauche ; ils arrivent de l'ombre */
        R.tourne(this.petite, C, d(1.0) - 0.15, 0.42 - F * this.petite.e + g * F * this.petite.e, s);
        R.tourne(this.grand, C, d(1.95) - 0.15, -0.4 - F * this.grand.e + g * F * this.grand.e, s);
        this.corps = [m.corps, this.petite.corps, this.grand.corps];
        this.large = this.etroit ? 1.0 : 1.12;
        this.cx = this.etroit ? 0.3 : 0.34;
      }
    }
    peint(gl, w, h) {
      const j = this.jour, S = E.SOLEIL, soir = j === 6;
      const soleil = soir ? [0.7, -0.16, -1] : [mele(0.75, 0.35, borne(this.cx + 0.4, 0, 1)), S[1] / -S[2], -1];
      this.omb.peins(this.corps, { lampe: [...soleil, 0], cadre: CADRE, loin: 1 });
      const z = this.zone0, dx = this.etroit ? this.cx : 0;
      this.mur.dessine(gl, w, h, {
        zone: [z[0] + dx, z[1], z[2] + dx, z[3]],
        omb: this.omb,
        cadre: CADRE,
        soleil,
        jour: j === 0 ? 0.58 : 1,
        eclat: this.lum,
        teinte: soir ? [1.02, 0.84, 0.6] : [1, 0.95, 0.9],
        fenetre: [this.cx, 0.87 + (soir ? 0.05 : 0), this.large, 1.05],
        biais: mele(0.0, -0.13, borne(this.cx + 0.4, 0, 1)),
        mots: this.mots,
        mot: j,
      });
    }
  }
  E.SceneStages = SceneStages;
  void onde;
  void doux;
})();
