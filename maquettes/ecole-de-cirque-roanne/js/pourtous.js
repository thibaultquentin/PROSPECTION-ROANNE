/* « Ce n'est pas pour toi. » « Si. » : une orange passe de main en main, d'une petite de quatre ans à un homme
   en fauteuil roulant, et revient. Chacun la passe à sa façon. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, onde } = E, MO = E.moteur, A = E.attitudes;
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, G = 9.81;
  const R = 0.06, Z = 0.2; // une grosse orange ; distance des gens au mur

  /* chacun : son âge, sa place, sa façon. Points dans son repère, pour un corps de 1,25 m ; x vers sa gauche (à droite de l'écran).
     va : le chemin de l'orange quand elle vient de la gauche ; quand elle revient, on le parcourt à l'envers. */
  const GENS = [
    {
      nom: "petite", age: 4.2, x: -2.45, coiffure: "queue", tour: 0.45,
      repos: { ml: [0.05, 0.6, -0.1], mr: [-0.05, 0.6, -0.1], vl: [-0.6, -0.6, -0.2], vr: [0.6, -0.6, -0.2], cl: [0.9, -0.2, -0.7], cr: [-0.9, -0.2, -0.7], epaules: [-0.04, -0.04] },
      va: [[0.34, 0.86, 0.2], [0.06, 0.66, 0.24], [0.02, 0.62, 0.25], [0.1, 0.74, 0.25], [0.32, 0.98, 0.22]], temps: 1.15, mains: () => [1, 1],
    },
    {
      nom: "homme", age: 25, x: -1.52, coiffure: "nu", tour: 0.12,
      repos: { mr: [-0.165, 0.7, 0.05], vr: [0.75, -0.35, 0.45], nr: [0.4, 0, -1], cr: [-1, 0.05, -0.5], pl: [0.12, 0, 0.03], pr: [-0.1, 0, 0] },
      va: [[-0.36, 0.9, 0.14], [-0.33, 1.14, 0.12], [0, 1.45, 0.06], [0.31, 1.18, 0.12], [0.34, 1.06, 0.14]], temps: 0.95, mains: (u) => [u > 0.5 ? 1 : 0, u < 0.5 ? 1 : 0],
    },
    {
      nom: "ado", age: 14, x: -0.48, coiffure: "epi", tour: 0,
      repos: { bassin: [0.045, -0.018, 0], assise: [0, 0, -0.07], dos: [0.05, 0, 0.13], pl: [0.09, 0, 0], pr: [-0.17, 0, 0.05], ml: [0.15, 0.6, 0.08], mr: [-0.17, 0.6, 0.08], vl: [-0.1, -1, 0.1], vr: [0.1, -1, 0.1] },
      va: [[-0.49, 1.07, 0.02], [-0.33, 1.07, 0], [-0.14, 1.085, -0.03], [0, 1.1, -0.06], [0.14, 1.085, -0.03], [0.33, 1.07, 0], [0.5, 1.09, 0.02]], temps: 1.3, bras: true, mains: () => [0, 0],
    },
    {
      nom: "ancienne", age: 25, x: 0.5, coiffure: "queue", tour: -0.35, canne: true,
      va: [[-0.33, 0.82, 0.2], [-0.27, 0.72, 0.22], [-0.16, 0.9, 0.24], [-0.02, 1.12, 0.24]], temps: 0.95, mains: () => [0, 1],
    },
    {
      nom: "garcon", age: 7.5, x: 1.36, impatient: true, coiffure: "epi", tour: 0,
      va: [[-0.33, 0.95, 0.12], [-0.28, 0.6, 0.18], [0.05, 0.37, 0.12], [0.29, 0.55, 0.18], [0.33, 1.0, 0.13]], temps: 1.05, genou: true, mains: (u) => [u > 0.5 ? 1 : 0, u < 0.5 ? 1 : 0],
    },
    {
      nom: "fauteuil", age: 25, x: 2.36, coiffure: "nu", tour: -PI / 2, assis: true,
      va: [[0, 0.9, 0.36], [0, 0.82, 0.3], [0, 1.0, 0.2], [0, 1.075, 0.045], [0, 1.075, 0.045], [0, 1.0, 0.2], [0, 0.82, 0.3], [0, 0.98, 0.36]], temps: 2.6, mains: (u) => (u < 0.4 || u > 0.62 ? [1, 1] : [0, 0]),
    },
  ];

  class Ronde {
    constructor() {
      this.gens = GENS.map((g) => ({ ...g, enf: new E.Enfant(g.age, { x: g.x, z: Z, coiffure: g.coiffure, tour: g.tour }) }));
      for (const g of this.gens) g.enf.corps.creux = 0.35;
      this.corps = this.gens.map((g) => g.enf.corps);
      this.fruit = { p: [0, 1, Z], R: M.euler(0.4, 1, 0.2), r: R };
      this.temps = 0;
      /* l'horaire : qui la reçoit, quand, d'où elle vient */
      const n = this.gens.length, H = [];
      let t = 0.9;
      const met = (i, s) => {
        const g = this.gens[i], pts = g.va.map((p) => g.enf.versPiece(p));
        if (s < 0) pts.reverse();
        H.push({ i, s, a: t, d: t + g.temps, pts });
        t += g.temps;
      };
      const ordre = [];
      for (let i = 0; i < n; i++) ordre.push([i, 1]);
      for (let i = n - 2; i > 0; i--) ordre.push([i, -1]);
      ordre.forEach(([i, s], k) => {
        met(i, s);
        t += k === ordre.length - 1 ? 0.72 : 0.7;
      });
      this.H = H;
      this.D = t - 0.9; // durée d'un aller et retour
      /* vitesses de vol */
      H.forEach((h, k) => {
        const s = H[(k + 1) % H.length], T = (s.a > h.d ? s.a : s.a + this.D) - h.d, a = h.pts[h.pts.length - 1], b = s.pts[0];
        h.T = T;
        h.v = [(b[0] - a[0]) / T, (b[1] - a[1]) / T + (G * T) / 2, (b[2] - a[2]) / T];
        s.w = [h.v[0], h.v[1] - G * T, h.v[2]];
      });
      this.avance(0);
    }
    /* où est l'orange au temps t ? */
    ou(t) {
      const D = this.D, u = ((((t - 0.9) % D) + D) % D) + 0.9, H = this.H;
      let k = H.length - 1;
      while (k > 0 && H[k].a > u) k--;
      const h = H[k];
      if (u < h.d) {
        /* tenue : elle amortit, suit son chemin, repart */
        const P = h.pts, m = P.length - 1, d = h.d - h.a, x = ((u - h.a) / d) * m, i = Math.min(m - 1, Math.floor(x)), dt = d / m;
        const pente = (j) => (j === 0 ? V.fois(h.w, 0.4) : j === m ? V.fois(h.v, 0.85) : V.fois(V.moins(P[j + 1], P[j - 1]), 0.5 / dt));
        return { p: E.hermite(P[i], pente(i), P[i + 1], pente(i + 1), dt, u - h.a - i * dt), k, u: (u - h.a) / d, tenue: true };
      }
      const s = u - h.d, a = h.pts[h.pts.length - 1];
      return { p: [a[0] + h.v[0] * s, a[1] + h.v[1] * s - (G * s * s) / 2, a[2] + h.v[2] * s], k, u: s / h.T, tenue: false };
    }
    avance(dt) {
      this.temps += dt;
      const t = this.temps, o = this.ou(t), D = this.D, c = ((((t - 0.9) % D) + D) % D) + 0.9, H = this.H;
      const f = this.fruit;
      if (dt > 0) {
        const v = V.moins(o.p, f.p), roule = o.tenue && GENS[H[o.k].i].bras;
        const w = roule ? [0, 0, -v[0] / R / dt] : o.tenue ? [0.6, 0.3, -0.4] : [2.6, 1.1, -3.2 * Math.sign(v[0] || 1)];
        const an = V.long(w) * dt;
        if (an > 1e-5) f.R = M.fois(M.axe(w, an), f.R);
      }
      f.p = o.p;
      this.gens.forEach((g, i) => {
        const e = g.enf;
        /* à quel moment de son tour en est-il ? */
        let h = null, best = 1e9;
        for (const x of H) {
          if (x.i !== i) continue;
          for (const s of [-D, 0, D]) {
            const a = x.a + s - c, d = x.d + s - c, l = a > 0 ? a : d < 0 ? -d : 0;
            if (l < best) {
              best = l;
              h = { a: -a, d: -d, x }; // temps depuis l'arrivée, depuis le départ
            }
          }
        }
        const pret = doux(-0.62, -0.05, h.a) * (1 - doux(0.12, 0.62, h.d));
        const u = borne(h.a / (h.a - h.d || 1), 0, 1);
        const [ml, mr] = g.mains(h.x.s > 0 ? u : 1 - u);
        /* où aller : le point où elle arrive, elle-même, ou là où on l'a lâchée */
        const P = h.x.pts, cible = h.a < 0 ? P[0] : h.d > 0 ? V.avance(P[P.length - 1], h.x.v, Math.min(0.09, h.d * 0.5) * (1 - doux(0.1, 0.4, h.d))) : f.p;
        const recu = doux(-0.02, 0.1, h.a) * (1 - doux(0.12, 0.34, h.a)), lance = doux(-0.2, 0, h.d) * (1 - doux(0.05, 0.3, h.d));
        const dep = V.moins(f.p, [e.x, 0, Z]), vers = borne(Math.atan2(dep[0], 0.75) - e.tour, -1.15, 1.15), souffle = sin(t * 1.5 + i * 1.7);
        const teteY = e.corps.f.haut * (g.assis ? 0.76 : 0.88), leve = borne((f.p[1] - teteY) * 0.55, -0.35, 0.4);
        const q = {
          bassin: [0.012 * onde(t * 0.5, i), -0.012 - 0.035 * recu + 0.012 * lance, 0],
          dos: [-0.02 + 0.012 * souffle, 0.12 * vers * pret, 0], cou: [0, 0.35 * vers, 0], tete: [-0.05 - leve, 0.5 * vers, 0.04 * onde(t * 0.6, i + 9)],
          epaules: [0.02 + 0.015 * souffle, 0.02 + 0.015 * souffle],
          ml: [0.21, 0.6 + 0.01 * souffle, 0.05], mr: [-0.21, 0.6 + 0.01 * souffle, 0.05], vl: [0.1, -1, 0.12], vr: [-0.1, -1, 0.12],
          cl: [0.7, -0.5, -0.4], cr: [-0.7, -0.5, -0.4],
        };
        if (g.repos) for (const n in g.repos) q[n] = V.mele(...[g.repos[n], q[n] || A.DEBOUT[n]].map((a) => (a.length === 2 ? [...a, 0] : a)), n[0] === "m" || n[0] === "v" ? 0 : pret).slice(0, g.repos[n].length);
        if (g.impatient) {
          /* il trépigne en la voyant venir */
          const k = doux(-2.6, -1.9, h.a) * (1 - doux(-0.8, -0.4, h.a)), b = Math.abs(sin(t * 9.5));
          q.bassin = [q.bassin[0], q.bassin[1] - 0.03 * k + 0.05 * k * b, 0];
          const pt = 0.05 * k * b;
          Object.assign(q, { pl: [0.1, pt, 0.02], pr: [-0.1, pt, 0.02], ol: [0.15, -pt * 8, 1], or: [-0.15, -pt * 8, 1], epaules: [0.02 + 0.2 * k * b, 0.02 + 0.2 * k * b] });
        }
        if (g.canne) Object.assign(q, { dos: [0.42 + 0.012 * souffle, 0.1 * vers, 0.03], cou: [0.12, 0.3 * vers, 0], tete: [-0.42 - leve, 0.45 * vers, 0], bassin: [q.bassin[0], q.bassin[1] - 0.03, -0.05], pl: [0.11, 0, 0], pr: [-0.1, 0, 0.05], epaules: [0.12, 0.05] });
        if (g.assis) {
          const joie = doux(0.36, 0.44, u) * (1 - doux(0.58, 0.66, u)) * (h.d < 0 && h.a > 0 ? 1 : 0);
          Object.assign(q, {
            bassin: [0, -0.225, -0.04], assise: [-0.06, 0, 0], dos: [0.03 - 0.05 * joie, 0, 0], cou: [0.06, 0, 0], tete: [joie ? 0.02 : 0.04 - leve, 0, 0],
            pl: [0.08, 0.1, 0.3], pr: [-0.08, 0.1, 0.27], gl: [0.1, 1, 0.5], gr: [-0.1, 1, 0.5],
            ml: [0.22 + 0.05 * joie, mele(0.55, 0.92, joie), mele(0.16, 0.36, joie)], mr: [-0.22 - 0.05 * joie, mele(0.55, 1.0, joie), mele(0.12, -0.3, joie)],
            vl: V.mele([0.05, -0.3, 1], [0.3, 0.5, 1], joie), vr: V.mele([-0.05, -0.3, 1], [-0.3, 0.6, -1], joie), nl: V.mele([0, -1, 0], [0, 1, 0], joie), nr: V.mele([0, -1, 0], [0, 1, 0], joie),
          });
        }
        if (g.genou) {
          const k = doux(0.1, 0.36, u) * (1 - doux(0.62, 0.86, u)) * (h.d < 0 && h.a > 0 ? 1 : 0);
          q.pl = [mele(0.1, 0.13, k), 0.31 * k, 0.02 + 0.12 * k];
          q.gl = [0.2, 0.6 * k, 1];
          q.ol = [0.15, -0.35 * k, 1];
          q.bassin = [q.bassin[0] - 0.035 * k, q.bassin[1], 0];
          q.dos = [0.16 * k, 0, 0];
        }
        const libre = {};
        const Rt = M.axe([0, 1, 0], e.tour);
        if (g.bras) {
          /* les bras en balancier : l'orange roule d'une main à l'autre, derrière la nuque */
          const s = h.x.s, pen = pret * (h.a < 0 ? 0.1 : h.d > 0 ? -0.1 : mele(0.13, -0.13, doux(0.1, 0.9, u))) * s;
          q.dos = [0.02, 0, pen * -0.6];
          q.cou = [0.22 * pret, 0.25 * vers * (1 - pret), 0];
          q.tete = [0.1 * pret, 0.4 * vers, 0];
          const bras = (c, w) => {
            const l = e.versPiece([w * 0.55, 1.035 - w * pen * 0.45, 0.01]), r = e.versPiece(q[c === "l" ? "ml" : "mr"]);
            return { p: V.mele(r, l, pret), vers: V.mele(q[c === "l" ? "vl" : "vr"], [w, 0.05, 0.1], pret), paume: V.mele([-w, 0, 0], [0, 1, 0.1], pret) };
          };
          libre.l = bras("l", 1);
          libre.r = bras("r", -1);
        } else {
          for (const [c, w, m] of [["l", 1, ml], ["r", -1, mr]]) {
            const k = "poids" + c;
            const but = m * pret;
            g[k] = dt ? mele(g[k] || 0, but, 1 - Math.exp(-dt * 13)) : g[k] === undefined ? but : g[k];
            const p = g[k];
            if (p < 0.01) continue;
            const deux = ml && mr, ecart = deux ? w * 0.045 : 0;
            const sous = V.plus(cible, M.vec(Rt, deux ? [ecart, -0.034, 0] : [w * -0.012, -R - 0.004, 0]));
            const repos = e.versPiece(q["m" + c]);
            const ext = borne((sous[0] - e.x) * w * 1.6, -0.4, 1);
            const vl = M.vec(Rt, deux ? [-w * 0.1, 0.2, 1] : [w * (0.15 + 0.75 * ext), 0.15, 0.7]), nl = M.vec(Rt, deux ? [-w * 0.75, 0.65, 0] : [0, 1, 0.1]);
            libre[c] = { p: V.mele(repos, sous, p), vers: V.mele(M.vec(Rt, q["v" + c]), vl, p), paume: V.mele(M.vec(Rt, q["n" + c] || [-w, 0, 0]), nl, p) };
          }
        }
        e.prend(q, libre);
      });
    }
    /* la canne et le fauteuil */
    formes(F) {
      for (const g of this.gens) {
        const e = g.enf, k = e.e;
        if (g.canne) {
          const m = e.corps.point("main_l", "hand_l"), b = [m[0] + 0.05, 0.005, m[2] + 0.03];
          const u = V.unite(V.moins(m, b)), h = V.avance(m, u, 0.03);
          F.baton(b, h, 0.0115);
          let av = h;
          for (let i = 1; i <= 7; i++) {
            const a = (i / 7) * PI, p = [h[0] - 0.034 * (1 - cos(a)), h[1] + 0.034 * sin(a), h[2]];
            F.baton(av, p, 0.0115);
            av = p;
          }
        }
        if (g.assis) {
          const x = e.x, z = Z, r = 0.3, c = [x + 0.075, r, z + 0.02], P = (dx, y, dz = 0) => [x + dx, y, z + dz];
          for (const [cz, ep] of [[0.26, 0.017], [-0.13, 0.017]]) {
            const n = 44, o = [c[0], c[1], z + cz], rond = (rr, i) => [o[0] + rr * cos((i / n) * 2 * PI), o[1] + rr * sin((i / n) * 2 * PI), o[2]];
            for (let i = 0; i < n; i++) F.quad(rond(r, i), rond(r, i + 1), rond(r - ep, i + 1), rond(r - ep, i));
            for (let i = 0; i < n; i++) F.quad(rond(r - 0.045, i), rond(r - 0.045, i + 1), rond(r - 0.053, i + 1), rond(r - 0.053, i));
            for (let i = 0; i < 9; i++) {
              const a = (i / 9) * 2 * PI + 0.2;
              F.baton(o, [o[0] + (r - 0.01) * cos(a), o[1] + (r - 0.01) * sin(a), o[2]], 0.0028);
            }
            F.disque(o, [0, 0, 1], 0.028, 14);
            F.disque([x - 0.4, 0.075, z + cz * 0.8], [0, 0, 1], 0.075, 22);
          }
          F.baton(P(0.2, 0.47), P(-0.36, 0.47), 0.022);
          F.baton(P(0.2, 0.45), P(0.245, 0.94), 0.016);
          F.baton(P(0.245, 0.93), P(0.36, 0.95), 0.017);
          F.baton(P(0.21, 0.68), P(-0.12, 0.68), 0.014);
          F.baton(P(-0.12, 0.68), P(-0.12, 0.47), 0.012);
          F.baton(P(-0.36, 0.47), P(-0.43, 0.16), 0.013);
          F.baton(P(-0.36, 0.105), P(-0.6, 0.125), 0.014);
          F.baton(P(-0.4, 0.075), P(-0.38, 0.3), 0.012);
        }
        void k;
      }
    }
  }

  const CADRE = [-3.35, -0.25, 6.9, 2.5875];
  class ScenePourTous {
    constructor(bloc) {
      this.nom = "pour tous";
      this.bloc = bloc;
      this.toile = bloc.querySelector("canvas");
      this.haut = bloc.querySelector(".pourtous-haut");
      this.ronde = new Ronde();
      this.vueX = null;
    }
    async charge(gl) {
      this.ecorce = await E.ecorce(gl);
      this.omb = new E.Ombres(gl, [2048, 768], E.accueil && E.accueil.omb);
      this.mur = new E.Mur(gl, "#c6a6d8", this.ecorce);
      this.F = new E.Formes(gl);
      this.programmes = [this.omb.prog, this.mur.p, this.F.prog];
    }
    arrive() {
      if (this.vue && this.bloc.getBoundingClientRect().top < innerHeight * 0.6) this.si = true; // on a déjà lu « Si. »
      this.bloc.classList.toggle("si", !!this.si);
      this.bloc.classList.add("vivant");
      this.mesure();
    }
    mesure() {
      const L = this.toile.clientWidth, H = this.toile.clientHeight;
      if (!L || !H) return;
      const large = L / H >= 1.05, libre = H - (this.haut.offsetTop + this.haut.offsetHeight);
      const s = large ? Math.min(L / 6.1, H / 2.62) : Math.min(L / 1.75, (libre - 10) / 2.12);
      this.ech = s;
      this.demi = L / s / 2;
      this.y0 = large ? -0.44 : -0.34;
      this.y1 = this.y0 + H / s;
    }
    get bouge() {
      return true;
    }
    voit(oui) {
      if (oui && !this.vu) {
        this.vu = true;
        this.ronde.temps = 0.55;
      }
    }
    avance(dt) {
      if (dt) this.ronde.avance(dt);
      /* « Si. » : quand l'orange arrive au bout */
      if (!this.si && (MO.calme || this.ronde.temps > this.ronde.H[0].d + 0.1)) {
        this.si = true;
        this.bloc.classList.add("si");
      }
      const f = this.ronde.fruit.p[0], m = Math.max(0, 2.98 - this.demi), but = 0.13 + borne(f, -m, m);
      this.vueX = this.vueX === null || !dt ? but : mele(this.vueX, but, 1 - Math.exp(-dt * 2.6));
    }
    peint(gl, w, h) {
      const S = E.SOLEIL, x = this.vueX, F = this.F.vide();
      this.ronde.formes(F);
      this.omb.peins(this.ronde.corps, { lampe: [...S, 0], cadre: CADRE, loin: 1, plus: (g, o) => F.peins(g, o) });
      this.mur.dessine(gl, w, h, { zone: [x - this.demi, this.y0, x + this.demi, this.y1], omb: this.omb, cadre: CADRE, cam: [x, 1, 6], fruits: [this.ronde.fruit] });
    }
  }
  E.Ronde = Ronde;
  E.ScenePourTous = ScenePourTous;
})();
