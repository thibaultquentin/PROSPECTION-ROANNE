/* « Mets tes chaussures. » L'école est sous les gradins : par la porte, on voit passer une ombre.
   Elle marche sur les mains. Elle a mis ses chaussures. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, onde } = E, MO = E.moteur, A = E.attitudes, PI = Math.PI, sin = Math.sin;
  const CADRE = [-1.6, -0.2, 3.2, 2.2], POINTS = [1120, 770], JAUNE = "#ffbd45";
  const LAMPE = V.unite([0.42, -0.07, -1]); // sous les gradins, ce n'est plus le soleil : une lampe basse, loin derrière nous
  const PAS = 0.17, TEMPS = 0.36; // un pas de main : longueur, durée
  /* une chaussure d'enfant, de profil : le long du pied, au-dessus de la semelle */
  const SEMELLE = [[-0.058, 0], [-0.066, 0.014], [-0.064, 0.05], [-0.054, 0.088], [-0.042, 0.094], [-0.03, 0.082], [0.012, 0.078], [0.03, 0.104], [0.05, 0.1], [0.062, 0.074], [0.096, 0.056], [0.132, 0.048], [0.152, 0.032], [0.156, 0.012], [0.148, 0]];

  class Marcheur {
    constructor() {
      this.enf = new E.Enfant(7.5, { x: 0, z: 0.3, sol: 0, tour: PI / 2, coiffure: "queue" });
      this.enf.corps.creux = 0.2;
      this.t = 0;
      this.sens = -1;
      this.large = 1.3;
      this.epi = 0;
    }
    /* le chemin : il arrive, s'essuie les mains (enfin, les pieds), et repart */
    get duree() {
      return this.nb * TEMPS * 2 + 2.5 + 1.1;
    }
    get nb() {
      return Math.ceil((this.large + 0.75) / PAS); // pas jusqu'au milieu
    }
    avance(dt) {
      this.t += dt;
      if (this.t > this.duree) {
        this.t -= this.duree;
        this.sens *= -1;
      }
      this.pose();
    }
    pose() {
      const { enf: e, sens: s, nb } = this, T1 = nb * TEMPS, T2 = T1 + 2.5, t = this.t;
      /* n : combien de pas de main ont été faits, avec leur fraction */
      const n = t < T1 ? t / TEMPS : t < T2 ? nb : nb + (t - T2) / TEMPS;
      const k = Math.floor(n), u = n - k, bouge = t < T1 || t > T2;
      /* la main paire et la main impaire ; chacune avance d'un double pas quand vient son tour */
      const place = (c) => {
        const mien = (k + c) % 2 === 0, faits = Math.floor((k + 1 - c) / 2) * 2 + c - 1; // où elle était posée
        const a = faits, b = faits + 2, v = mien && bouge ? doux(0.05, 0.95, u) : 0;
        return { x: mele(a, b, v), y: mien && bouge ? 0.075 * sin(PI * v) : 0, in: mien && bouge ? sin(PI * v) * (0.5 - v) : 0 };
      };
      const x0 = -nb * PAS, m = [place(0), place(1)];
      /* devant la porte, il frotte une semelle, puis l'autre */
      const w = t - T1;
      if (w > 0 && w < 2.5)
        [[0.35, 0], [1.4, 1]].forEach(([d, c]) => {
          const q = (w - d) / 0.85;
          if (q > 0 && q < 1) {
            m[c].x += 0.42 * sin(q * 4 * PI) * sin(q * PI);
            m[c].y += 0.012 * Math.abs(sin(q * 4 * PI + 0.6));
          }
        });
      const X = (p) => s * (x0 + p * PAS);
      const cx = X((m[0].x + m[1].x) / 2 + 0.25), bat = sin(n * PI), appui = w > 0 && w < 2.5 ? (w < 1.35 ? doux(0.1, 0.35, w) : 1 - 2 * doux(1.2, 1.45, w) + doux(2.2, 2.45, w)) : 0;
      const haut = 1.415 * e.e, C = [cx + s * 0.02 * onde(n * 0.5, 2), haut - 0.63 * e.e + 0.008 * Math.abs(bat), 0.3];
      e.tour = (s * PI) / 2;
      e.x = C[0];
      e.z = C[2];
      e.sol = C[1] - 0.63 * e.e;
      const pen = -s * (0.05 + 0.03 * bat) + 0.04 * sin(this.t * 2.1);
      e.bascule = { p: C, R: M.axe([0, 0, 1], PI + pen) };
      const libre = {}, pied = {};
      ["l", "r"].forEach((c, i) => {
        const z = C[2] + (c === "l" ? -1 : 1) * s * 0.12 * -1, p = [X(m[i].x), m[i].y + 0.035, z];
        const d = V.unite([s, m[i].in * 1.1, 0]);
        pied[c] = { p: [X(m[i].x), m[i].y, z], d };
        libre[c] = { p, vers: V.unite([s * 0.55, -0.8, 0]), paume: V.unite([-s * 0.8, -0.55, 0]) };
      });
      this.chaussures = pied;
      const ba = 0.5 + 0.5 * sin(n * PI * 0.5), q = {
        assise: [-0.16, 0, 0.05 * bat], dos: [-0.2, 0, -0.05 * bat + 0.05 * appui], cou: [-0.35, 0, 0], tete: [-0.35, 0.12 * sin(this.t * 1.3), 0.1 * appui], epaules: [0.32, 0.32],
        pl: [0.1, 0.4 + 0.06 * ba, -0.33 + 0.05 * bat], pr: [-0.1, 0.2 - 0.05 * ba, 0.02 - 0.08 * bat], gl: [0.25, -0.3, 1], gr: [-0.25, -0.3, 1],
        ol: [0.05, 0.1, -1], or: [-0.05, -0.75, -0.6], hl: [0, -1, -0.1], hr: [0, -0.6, 0.75], cl: [1, 0.2, 0.5], cr: [-1, 0.2, 0.5],
        queue: [-2.3 + 0.15 * bat, 0, 0.1 * bat], // la tête en bas, la queue de cheval pend vers le sol
      };
      e.prend(q, libre);
    }
    formes(F) {
      for (const c of ["l", "r"]) {
        const { p, d } = this.chaussures[c], h = V.croix([0, 0, 1], d), up = h[1] < 0 ? V.fois(h, -1) : h, l = 0.034;
        const pt = ([a, b], z) => [p[0] + (d[0] * a + up[0] * b) * 1.16, p[1] + (d[1] * a + up[1] * b) * 1.16, p[2] + z];
        const o = pt([0.02, 0.04], 0);
        for (let i = 0; i < SEMELLE.length; i++) {
          const a = SEMELLE[i], b = SEMELLE[(i + 1) % SEMELLE.length];
          for (const z of [-l, l]) F.tri([o[0], o[1], o[2] + z], pt(a, z), pt(b, z));
          F.quad(pt(a, -l), pt(b, -l), pt(b, l), pt(a, l));
        }
        /* les lacets, pas faits */
        const n = pt([0.056, 0.088], l);
        const g = (a, b, y) => F.baton(n, V.plus(n, [d[0] * a, b, y]), 0.0032);
        g(0.035, 0.03 + 0.01 * sin(this.t * 9), 0.01);
        g(-0.02, 0.036, 0.015);
        F.baton(V.plus(n, [d[0] * 0.035, 0.03 + 0.01 * sin(this.t * 9), 0.01]), V.plus(n, [d[0] * 0.05, -0.02, 0.012]), 0.0032);
      }
    }
  }

  class SceneGradins {
    constructor(bloc) {
      this.nom = "gradins";
      this.bloc = bloc;
      this.toile = bloc.querySelector("canvas");
      this.m = new Marcheur();
      this.m.t = 2.2;
      this.m.pose();
    }
    async charge(gl) {
      const ecorce = await E.ecorce(gl);
      this.mur = new E.Mur(gl, JAUNE, ecorce);
      this.omb = new E.Ombres(gl, POINTS, E.accueil && E.accueil.omb);
      this.F = new E.Formes(gl);
      this.programmes = [this.mur.p, this.omb.prog, this.F.prog];
    }
    arrive() {
      this.bloc.classList.add("vivant");
      this.mesure();
      if (MO.calme) this.calme(true);
    }
    mesure() {
      const L = this.toile.clientWidth, H = this.toile.clientHeight;
      if (!L || !H) return;
      const s = Math.max(H / 1.63, L / 3), l = L / s;
      this.zone = [-l / 2, -0.17, l / 2, -0.17 + H / s];
      this.m.large = l / 2;
    }
    get bouge() {
      return true;
    }
    calme(oui) {
      if (oui) {
        this.m.t = this.m.nb * TEMPS + 0.12;
        this.m.pose();
      }
    }
    avance(dt) {
      if (dt) this.m.avance(dt);
    }
    peint(gl, w, h) {
      const F = this.F.vide(), m = this.m;
      m.formes(F);
      this.omb.peins([m.enf.corps], { lampe: [...LAMPE, 0], cadre: CADRE, loin: 1, plus: (g, o) => F.peins(g, o) });
      this.mur.dessine(gl, w, h, { zone: this.zone, omb: this.omb, cadre: CADRE, loin: 1, soleil: LAMPE, teinte: [1.05, 0.92, 0.74] });
    }
  }
  E.SceneGradins = SceneGradins;
})();
