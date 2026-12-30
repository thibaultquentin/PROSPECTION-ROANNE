/* Les cinq bêtises de la maison : cinq petites scènes jouées par une ombre, dans cinq pièces.
   Repère d'une pièce : x = 0 au milieu, y = 0 au plancher, z = 0 au mur du fond ; en mètres. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, onde } = E, A = E.attitudes;
  const PI = Math.PI, sin = Math.sin, cos = Math.cos, Rz = (a) => M.axe([0, 0, 1], a);
  /* 0 → 1 → 0 entre a et d */
  const cloche = (a, b, c, d, t) => doux(a, b, t) * (1 - doux(c, d, t));

  /* des pieds qui restent plantés, et font un pas quand le corps s'éloigne */
  class Pas {
    constructor(x, ecart) {
      this.e = ecart;
      this.f = [1, -1].map((s) => ({ s, x: x + s * ecart, de: 0, a: 0, t: 1, y: 0 }));
    }
    avance(dt, c, d = 0.19, seuil = 0.1) {
      const [a, b] = this.f;
      for (const [f, g] of [[a, b], [b, a]]) {
        const but = c + f.s * this.e;
        if (f.t >= 1 && g.t >= 0.75 && Math.abs(but - f.x) > seuil && Math.abs(but - f.x) >= Math.abs(c + g.s * this.e - g.x)) {
          f.de = f.x;
          f.a = but + (but - f.x) * 0.25;
          f.t = 0;
        }
        if (f.t < 1) {
          f.t = Math.min(1, f.t + dt / d);
          f.x = mele(f.de, f.a, doux(0, 1, f.t));
          f.y = 0.07 * sin(PI * f.t);
        }
      }
    }
  }

  /* 0. L'assiette de mamie tourne sur une cuillère en bois */
  class Assiette {
    constructor() {
      this.enf = new E.Enfant(7.5, { x: 0.2, z: 0.3, sol: 0.012, tour: 0.3 });
      this.enf.corps.creux = 1.5;
      this.pas = new Pas(0.2, 0.1);
      this.t = 1.2;
      this.tour = 0;
      this.cadre = [-0.8, -0.35, 2.5];
      this.avance(0);
    }
    avance(dt) {
      this.t += dt;
      const T = 9.4, t = this.t, u = t % T, e = this.enf;
      const peur = cloche(3.4, 4.6, 6.5, 7.0, u), coup = cloche(6.55, 6.75, 6.8, 7.1, u);
      const va = (u) => 0.03 * sin(u * 1.9) + peur * 0.25 * sin(((u - 3.6) * 2 * PI) / 1.3);
      const X = 0.62 + va(t % T), Y = 1.6 - 0.05 * peur * Math.abs(sin(((u - 3.6) * 2 * PI) / 1.3)) + 0.05 * coup;
      const Xm = 0.6 + va((t % T) - 0.13), Ym = Y - 0.55;
      this.tour += dt * (mele(1.9, 0.75, peur) + 2.4 * coup) * 12;
      this.haut = [X, Y, 0.36];
      this.main = [Xm, Ym, 0.36];
      this.penche = peur * 0.2 * sin(((u - 3.75) * 2 * PI) / 1.3) + 0.02 * sin(t * 3.1);
      const xc = 0.2 + 0.85 * va((t % T) - 0.2);
      this.pas.avance(dt, xc);
      const [pg, pd] = this.pas.f;
      e.x = xc;
      const pied = (f) => {
        const p = e.versEnfant([f.x, e.sol + f.y, e.z + 0.02 * f.s]);
        return p;
      };
      const bal = (X - xc - 0.42) * 0.9;
      const q = {
        bassin: [-0.05 * bal, -0.02 - 0.075 * peur - 0.03 * peur * Math.abs(sin(t * 4.8)), 0],
        assise: [0.03, 0, -0.35 * bal],
        dos: [-0.12, 0, 0.5 * bal + 0.05],
        cou: [-0.1, 0.35, -0.05],
        tete: [-0.24, 0.7, 0.1 * bal],
        epaules: [0.12, 0.05],
        mr: [-0.36 - 0.12 * peur, 0.68 + 0.26 * peur + 0.1 * peur * sin(t * 9), 0.06],
        vr: [-0.8, -0.35 + 0.5 * peur, 0.3],
        nr: [0, -1, 0.2],
        cr: [-0.6, 0.1 - 0.4 * peur, -0.6],
        cl: [0.55, -0.8, -0.2],
        pl: pied(pg),
        pr: pied(pd),
        gl: [0.3, 0, 1],
        gr: [-0.3, 0, 1],
      };
      const axe = V.unite(V.moins(this.haut, this.main));
      this.axe = axe;
      e.prend(q, { l: { p: V.avance(this.main, axe, 0.02), vers: [0.25, 0.1, 0.95], paume: [-0.95, 0.05, 0.3] } });
    }
    formes(F) {
      const bas = V.avance(this.main, this.axe, -0.2);
      F.baton(bas, this.haut, 0.0125, 0.009);
      F.tourne([[0, -0.03], [0.026, -0.012], [0.03, 0.02], [0.012, 0.06]], M.vers([0, 1, 0], this.axe), bas, 12);
      const f = (this.tour / 12) * 2 * PI, n = V.unite([-sin(f) * 0.23 - this.penche, 1, cos(f) * 0.23]);
      F.tourne([[0, -0.01], [0.09, -0.01], [0.16, 0.022], [0.165, 0.026], [0.09, 0.0], [0, 0.0]], M.vers([0, 1, 0], n), V.avance(this.haut, n, -0.004), 22);
    }
    objets(S) {
      /* la cuillère, puis l'assiette : douze images pour un tour de la pente */
      const a = Math.atan2(-(this.haut[0] - this.main[0]), this.haut[1] - this.main[1]);
      S.pose("cuillere", [0.62, 1.6, 0.42], this.haut, a);
      const n = ((Math.floor(this.tour) % 12) + 12) % 12;
      S.pose("assiette" + n, [0.62, 1.6, 0.42], V.plus(this.haut, [0, -0.02, 0]), -this.penche);
    }
  }

  /* 1. Il se balance sur sa chaise, trop loin, et se rattrape */
  const CHAISE = -0.56; // milieu de la chaise
  class Chaise {
    constructor() {
      this.enf = new E.Enfant(7.5, { x: CHAISE - 0.045, z: 0.36, sol: 0.012, tour: PI / 2 });
      this.t = 0.4;
      this.cadre = [-1.75, -0.4, 2.5];
      this.avance(0);
    }
    avance(dt) {
      this.t += dt;
      const T = 9.2, u = this.t % T;
      const cles = [[0, 0.05], [0.8, 0.2], [1.6, 0.07], [2.4, 0.23], [3.2, 0.09], [4.1, 0.29], [4.75, 0.47], [5.3, 0.4], [5.75, 0.485], [6.3, 0.4], [6.62, 0.1], [6.72, 0], [6.8, 0.028], [6.9, 0], [7.9, 0.0], [8.6, 0.0], [9.2, 0.05]];
      if (!this.courbe) this.courbe = cles.map(([t, a]) => ({ t, a: [a] }));
      const a = A.joue(this.courbe, u).a[0];
      this.angle = a;
      const peur = cloche(4.25, 4.55, 6.2, 6.7, u), ouf = cloche(6.72, 6.95, 7.7, 8.3, u);
      const e = this.enf;
      this.pied = [CHAISE - 0.19, 0.014, 0.36];
      e.bascule = { p: this.pied, R: Rz(a) };
      const j = sin(this.t * 3.9) * (1 - peur); // jambes qui pendent
      const calme = {
        bassin: [0, -0.095, 0],
        assise: [-0.16, 0, 0],
        dos: [-0.05, 0, 0],
        cou: [0.12, 0, 0],
        tete: [-0.02 + 0.05 * sin(this.t * 1.9), 0, 0],
        epaules: [0.1, 0.1],
        ml: [0.1, 1.16, -0.07],
        mr: [-0.1, 1.16, -0.07],
        vl: [-0.8, 0.3, -0.3],
        vr: [0.8, 0.3, -0.3],
        nl: [0, 0, 1],
        nr: [0, 0, 1],
        cl: [0.55, 0.15, 0.7],
        cr: [-0.55, 0.15, 0.7],
        pl: [0.08, 0.2 + 0.03 * j, 0.33 + 0.1 * j],
        pr: [-0.08, 0.2 - 0.03 * j, 0.33 - 0.1 * j],
        ol: [0.1, -0.35, 1],
        or: [-0.1, -0.35, 1],
        gl: [0.1, 1, 0.5],
        gr: [-0.1, 1, 0.5],
      };
      const m = this.t * 17, k = this.t * 13;
      const panique = {
        ...calme,
        assise: [0.0, 0, 0],
        dos: [0.42, 0, 0],
        cou: [0.18, 0, 0],
        tete: [0.12, 0, 0],
        ml: [0.16, 0.98 + 0.2 * sin(m), 0.34 + 0.2 * cos(m)],
        mr: [-0.16, 0.98 + 0.2 * sin(m + 2.4), 0.34 + 0.2 * cos(m + 2.4)],
        vl: [0, 0.3 + 0.5 * sin(m), 1],
        vr: [0, 0.3 + 0.5 * sin(m + 2.4), 1],
        nl: [0, -1, 0],
        nr: [0, -1, 0],
        cl: [0.5, -0.6, -0.3],
        cr: [-0.5, -0.6, -0.3],
        pl: [0.09, 0.56 + 0.06 * sin(k), 0.5],
        pr: [-0.09, 0.52 + 0.06 * sin(k + 2.2), 0.52],
        ol: [0.1, 0.7, 0.8],
        or: [-0.1, 0.7, 0.8],
      };
      const soulage = {
        ...calme,
        assise: [0, 0, 0],
        dos: [0.3, 0, 0],
        cou: [0.2, 0, 0],
        tete: [0.2, 0, 0],
        ml: [0.15, 0.63, 0.2],
        mr: [-0.15, 0.63, 0.2],
        vl: [0, -0.4, 1],
        vr: [0, -0.4, 1],
        nl: [0, -1, 0],
        nr: [0, -1, 0],
        cl: [0.6, -0.2, -0.5],
        cr: [-0.6, -0.2, -0.5],
      };
      e.prend(A.melange(A.melange(calme, panique, peur), soulage, ouf));
    }
    formes(F) {
      const R = Rz(this.angle), p = this.pied, P = (x, y, z) => V.plus(p, M.vec(R, [x + 0.19, y, z]));
      for (const z of [-0.17, 0.17]) {
        F.baton(P(-0.19, 0, z), P(-0.175, 0.44, z), 0.018);
        F.baton(P(-0.175, 0.42, z), P(-0.245, 0.89, z), 0.02, 0.017);
        F.baton(P(0.185, 0, z), P(0.165, 0.42, z), 0.018);
        F.baton(P(-0.182, 0.19, z), P(0.176, 0.19, z), 0.011);
      }
      F.pave([0.205, 0.019, 0.2], R, P(0, 0.425, 0));
      for (const h of [0.6, 0.72, 0.84]) F.pave([0.011, 0.03, 0.17], R, P(-0.175 - (0.07 * (h - 0.43)) / 0.47, h, 0));
    }
    objets(S) {
      S.pose("chaise", [this.pied[0], 0, 0.36], [this.pied[0], 0, 0.36], this.angle);
    }
  }

  /* 2. Le canapé est un trampoline */
  const ASSISE = 0.5, TV = 0.66, TC = 0.25, G = 9.81;
  class Canape {
    constructor() {
      this.enf = new E.Enfant(5.2, { x: -0.56, z: 0.42, sol: ASSISE, tour: 0 });
      this.t = 0.3;
      this.n = 0;
      this.cadre = [-1.62, 0.1, 2.5];
      this.cous = [
        { x: 0.1, y: 0.775, z: 0.42, x0: -0.71, r: [0.2, 0.2], h: 0, v: 0, a: 0, w: 0, c: 1 },
        { x: 0.55, y: 0.747, z: 0.43, x0: 0.45, r: [0.21, 0.18], h: 0, v: 0, a: 0, w: 0, c: -1 },
      ];
      this.avance(0);
    }
    avance(dt) {
      const T = TV + TC, av = Math.floor(this.t / T);
      this.t += dt;
      const n = Math.floor(this.t / T), u = this.t - n * T, e = this.enf, v0 = (G * TV) / 2;
      const sol = u >= TV; // il touche le canapé
      const k = borne(u / TV, 0, 1), c = sol ? (u - TV) / TC : 0;
      if (sol && this.touche !== n) {
        this.touche = n;
        this.cous.forEach((q, i) => {
          if (q.h < 0.02) {
            q.v = 1.9 + 0.7 * ((n * (i + 2)) % 3) * 0.5;
            q.w = q.c * (2 + ((n + i) % 3));
          }
        });
      }
      void av;
      const y = sol ? 0 : v0 * u - (G * u * u) / 2, creuse = sol ? 0.24 * sin(PI * c) : 0;
      this.enfonce = sol ? 0.085 * sin(PI * c) : -0.012 * sin(u * 30) * Math.exp(-u * 9);
      const f = ((n % 4) + 4) % 4;
      e.sol = ASSISE - Math.max(0, this.enfonce) + y;
      const haut = doux(0.12, 0.42, k) * (1 - doux(0.62, 0.94, k)); // la figure, au milieu du vol
      const base = {
        bassin: [0, 0, 0],
        dos: [0.04, 0, 0],
        tete: [-0.1, 0, 0],
        epaules: [0.12, 0.12],
        ml: [0.32, 0.92, 0.05],
        mr: [-0.32, 0.92, 0.05],
        vl: [0.8, 0.5, 0.1],
        vr: [-0.8, 0.5, 0.1],
        nl: [0, -0.4, 1],
        nr: [0, -0.4, 1],
        pl: [0.12, 0.02, 0],
        pr: [-0.12, 0.02, 0],
        ol: [0.3, -0.6, 0.8],
        or: [-0.3, -0.6, 0.8],
      };
      const bas = {
        bassin: [0, -(creuse + 0.02), -0.05],
        assise: [0.3, 0, 0],
        dos: [0.25, 0, 0],
        cou: [-0.2, 0, 0],
        tete: [-0.25, 0, 0],
        ml: [0.36, 0.5, -0.1],
        mr: [-0.36, 0.5, -0.1],
        vl: [0.6, -0.5, -0.4],
        vr: [-0.6, -0.5, -0.4],
        nl: [-0.4, -0.6, 0.4],
        nr: [0.4, -0.6, 0.4],
        pl: [0.12, 0, 0],
        pr: [-0.12, 0, 0],
        gl: [0.45, 0, 1],
        gr: [-0.45, 0, 1],
      };
      const etoile = { ...base, ml: [0.42, 1.14, 0], mr: [-0.42, 1.14, 0], vl: [0.7, 0.7, 0], vr: [-0.7, 0.7, 0], pl: [0.44, 0.16, 0], pr: [-0.44, 0.16, 0], ol: [0.8, -0.5, 0.3], or: [-0.8, -0.5, 0.3], gl: [0.4, 0, 1], gr: [-0.4, 0, 1] };
      const boule = { ...base, bassin: [0, 0.03, -0.04], dos: [0.4, 0, 0], tete: [0.05, 0, 0], ml: [0.2, 0.5, 0.26], mr: [-0.2, 0.5, 0.26], vl: [-0.6, -0.2, 0.5], vr: [0.6, -0.2, 0.5], pl: [0.13, 0.37, 0.04], pr: [-0.13, 0.37, 0.04], gl: [0.4, 0.5, 1], gr: [-0.4, 0.5, 1] };
      const ecart = { ...base, ml: [0.3, 0.98, 0.16], mr: [-0.3, 0.98, 0.16], pl: [0.52, 0.42, 0.18], pr: [-0.52, 0.42, 0.18], ol: [0.9, 0.1, 0.3], or: [-0.9, 0.1, 0.3], gl: [0.3, 0.6, 1], gr: [-0.3, 0.6, 1], dos: [0.12, 0, 0] };
      const vrille = { ...base, ml: [0.07, 1.28, 0.02], mr: [-0.07, 1.28, 0.02], vl: [0, 1, 0], vr: [0, 1, 0], pl: [0.04, 0.04, 0], pr: [-0.04, 0.04, 0] };
      const fig = [etoile, boule, ecart, vrille][f];
      const elan = 1 - doux(0, 0.16, k), recoit = doux(0.86, 1, k);
      let q = sol ? bas : A.melange(A.melange(base, fig, haut), bas, Math.max(elan, recoit) * 0.75);
      if (sol) q = A.melange(A.melange(bas, base, 0.25), bas, sin(PI * c));
      e.tour = f === 3 && !sol ? 2 * PI * doux(0.05, 0.95, k) : 0.12 * sin(this.t * 0.9);
      e.x = -0.56 + 0.07 * sin((n + doux(0, 1, k)) * 2.1);
      const mou = 0.5 * sin(this.t * 7 - 1);
      e.prend({ ...q, epi: [0.3 * mou, 0, 0.2 * mou] });
      for (const o of this.cous) {
        if (o.h > 0 || o.v > 0) {
          o.v -= G * dt;
          o.h += o.v * dt;
          o.a += o.w * dt;
          if (o.h <= 0) {
            o.h = 0;
            o.v = 0;
          }
        }
        if (o.h === 0) o.a *= Math.exp(-dt * 10);
      }
    }
    formes(F) {
      for (const o of this.cous) {
        const R = Rz(o.a + 0.2 * o.c), p = [o.x, o.y + o.h, o.z], P = (x, y) => V.plus(p, M.vec(R, [x * o.r[0], y * o.r[1], 0]));
        F.quad(P(-1, -1), P(1, -1), P(1, 1), P(-1, 1));
      }
    }
    objets(S) {
      this.cous.forEach((o, i) => {
        S.pose("coussin" + i, [o.x0, o.y, o.z], [o.x, o.y + o.h - Math.max(0, this.enfonce) * 0.7, o.z], o.a);
      });
    }
  }

  /* 3. Pendu au rideau, comme à un tissu aérien */
  const TRINGLE = [0.09, 2.02, 0.13];
  class Rideau {
    constructor() {
      this.enf = new E.Enfant(5.4, { x: 0, z: 0.5, sol: 0, tour: 0.9 });
      this.enf.corps.creux = 1.5;
      this.t = 0;
      this.bas = 0;
      this.basV = 0;
      this.cadre = [-1.1, -0.3, 2.6];
      this.avance(0);
    }
    avance(dt) {
      this.t += dt;
      const T = 11, t = this.t, u = t % T, e = this.enf, w = (2 * PI) / 1.75;
      const inv = cloche(4.4, 5.5, 8.3, 9.3, u); // la tête en bas
      const amp = mele(0.34, 0.15, inv) * doux(0, 0.8, t);
      const phi = amp * sin(t * w), vit = amp * cos(t * w);
      const y = mele(1.62, 1.3, inv) + 0.02 * sin(t * w * 2);
      const L = TRINGLE[1] - y;
      const m = [TRINGLE[0] + (L + 0.55) * sin(phi) * 0.55, TRINGLE[1] - L * cos(phi), 0.46];
      this.main = m;
      /* le corps, en dessous, a un peu de retard */
      const phc = amp * 1.15 * sin(t * w - 0.35);
      this.dernier = phc;
      const tour = mele(0.95, 0.05, doux(0.2, 0.9, inv));
      e.tour = tour;
      e.x = m[0];
      e.z = 0.5;
      const psi = PI * doux(0, 1, inv);
      /* debout : les mains au-dessus de la tête ; à l'envers : elles sont devant les hanches */
      const hm = mele(1.34, 0.66, doux(0.0, 0.6, inv)) * e.e;
      e.sol = m[1] - hm;
      e.bascule = { p: m, R: Rz(phc + psi) };
      const j = sin(t * w + 0.9), g = cos(t * w * 1);
      void vit;
      const pendu = {
        bassin: [0, 0.03, -0.05],
        assise: [0.05 + 0.12 * j, 0, 0],
        dos: [-0.14, 0, 0],
        cou: [-0.05, 0, 0],
        tete: [-0.25, 0.1 * g, 0],
        epaules: [0.42, 0.42],
        pl: [0.1, 0.1 + 0.13 * Math.max(0, j), 0.02 + 0.36 * j],
        pr: [-0.1, 0.1 + 0.13 * Math.max(0, -j), 0.02 - 0.36 * j],
        ol: [0.1, -0.8, 0.6 + 0.4 * j],
        or: [-0.1, -0.8, 0.6 - 0.4 * j],
        gl: [0.15, 0.1, 1],
        gr: [-0.15, 0.1, 1],
      };
      const groupe = {
        ...pendu,
        assise: [-0.2, 0, 0],
        dos: [0.3, 0, 0],
        tete: [0.1, 0, 0],
        pl: [0.12, 0.6, 0.3],
        pr: [-0.12, 0.6, 0.3],
        ol: [0.1, 0.1, 1],
        or: [-0.1, 0.1, 1],
        gl: [0.2, 1, 0.4],
        gr: [-0.2, 1, 0.4],
      };
      const env = {
        ...pendu,
        bassin: [0, 0, 0],
        assise: [0, 0, 0],
        dos: [-0.1, 0, 0],
        cou: [-0.1, 0, 0],
        tete: [-0.3, 0, 0.1 * j],
        epaules: [0, 0],
        pl: [0.52, 0.27 + 0.04 * j, 0.06],
        pr: [-0.52, 0.27 - 0.04 * j, 0.06],
        ol: [0.85, -0.5, 0.1],
        or: [-0.85, -0.5, 0.1],
        gl: [0.3, 0.3, 1],
        gr: [-0.3, 0.3, 1],
      };
      const q = inv < 0.5 ? A.melange(pendu, groupe, doux(0, 0.45, inv)) : A.melange(groupe, env, doux(0.55, 1, inv));
      const d = M.vec(Rz(phi), [0, 1, 0]);
      const cote = (s) => ({ p: V.avance(m, d, s * 0.045 + 0.02), vers: M.vec(M.axe([0, 1, 0], tour), [s * -0.25, 0.75, 0.6]), paume: M.vec(M.axe([0, 1, 0], tour), [-s * 0.9, 0.1, 0.35]) });
      e.prend(q, { l: cote(1), r: cote(-1) });
      /* le bas du rideau traîne derrière */
      const but = m[0] + 0.25 * sin(phc), pas = Math.min(dt, 1 / 30);
      this.basV += (-38 * (this.bas - but) - 3.6 * this.basV) * pas;
      this.bas += this.basV * pas;
      if (!dt) this.bas = but;
    }
    /* la ligne du milieu du rideau : hauteur -> [x, z, largeur] */
    ligne(y) {
      const [xr, yr, zr] = TRINGLE, m = this.main, yb = 0.1;
      if (y >= m[1]) {
        const k = (yr - y) / (yr - m[1]);
        return [mele(xr, m[0], k), mele(zr, m[2], k * k), mele(1, 0.34, doux(0, 1, k))];
      }
      const k = (m[1] - y) / (m[1] - yb), x1 = this.bas;
      /* part dans la direction du corps, finit à la verticale */
      const x = mele(m[0], x1, doux(-0.2, 1, k)) + 0.05 * sin(this.dernier) * sin(PI * k);
      return [x, mele(m[2], zr, k), mele(0.34, 0.82, doux(0, 0.75, k))];
    }
    formes(F) {
      let a = null;
      for (let i = 0; i <= 18; i++) {
        const y = mele(TRINGLE[1], 0.1, i / 18), [x, z, l] = this.ligne(y), g = [x - 0.18 * l, y, z], d = [x + 0.18 * l, y, z];
        if (a) F.quad(a[0], a[1], d, g);
        a = [g, d];
      }
    }
    objets(S) {
      S.ruban("rideau", 26, (x, y) => {
        const [cx, z, l] = this.ligne(y);
        return [cx + (x - TRINGLE[0]) * l, y, z];
      }, TRINGLE[2]);
    }
  }

  /* 4. Le clown du grenier : il entre, il glisse, il salue */
  const CLOWN = (() => {
    const marche = (t, x, i) => {
      /* un grand pas exagéré : i pair, la jambe gauche passe devant */
      const s = i % 2 ? -1 : 1, av = [0.12, 0.0, 0.3], ar = [0.1, 0.09, -0.26];
      const f = (c) => (c === s ? av : ar), g = f(1), d = f(-1);
      return {
        t, x: [x], bassin: [0, -0.06, 0], assise: [-0.06, 0.2 * s, 0], dos: [-0.1, -0.3 * s, 0], tete: [0.02, 0, 0], cou: [0.1, 0, 0],
        pl: g, pr: [-d[0], d[1], d[2]], ol: [0.35, s > 0 ? 0.45 : -0.75, 1], or: [-0.35, s > 0 ? -0.75 : 0.45, 1],
        ml: [0.24, 0.62 + (s < 0 ? 0.2 : 0.05), s < 0 ? 0.34 : -0.26], mr: [-0.24, 0.62 + (s > 0 ? 0.2 : 0.05), s > 0 ? 0.34 : -0.26],
        vl: [0.2, 0.2, s < 0 ? 1 : -1], vr: [-0.2, 0.2, s > 0 ? 1 : -1], nl: [-0.2, -1, 0], nr: [0.2, -1, 0],
      };
    };
    const passe = (t, x, i) => {
      const s = i % 2 ? -1 : 1, leve = [0.1, 0.34, 0.14], pose = [0.09, 0, 0.0], g = s > 0 ? pose : leve, d = s > 0 ? leve : pose;
      return {
        t, x: [x], bassin: [0, 0.015, 0], assise: [-0.1, 0, 0], dos: [-0.12, 0, 0], tete: [-0.02, 0, 0], cou: [0.1, 0, 0],
        pl: g, pr: [-d[0], d[1], d[2]], ol: [0.3, s > 0 ? 0 : -0.5, 1], or: [-0.3, s > 0 ? -0.5 : 0, 1],
        ml: [0.26, 0.6, 0.06], mr: [-0.26, 0.6, 0.06], vl: [0.5, -0.6, 0.3], vr: [-0.5, -0.6, 0.3], nl: [-0.2, -1, 0], nr: [0.2, -1, 0],
      };
    };
    const c = [];
    let x = 1.55, t = 0;
    for (let i = 0; i < 6; i++) {
      c.push(marche(t, x, i));
      c.push(passe(t + 0.24, x - 0.15, i));
      t += 0.48;
      x -= 0.3;
    }
    /* le pied part tout seul */
    c.push(marche(t, x, 0));
    const f = c.length;
    c.push({ t: t + 0.16, x: [x - 0.16], bassin: [0, 0.0, -0.06], roulis: [0.35], dos: [0.1, 0, 0], tete: [0.25, 0, 0], pl: [0.1, 0.34, 0.5], pr: [-0.1, 0.16, 0.42], ol: [0.2, 0.8, 0.7], or: [-0.2, 0.6, 0.8], ml: [0.36, 1.1, 0.2], mr: [-0.36, 1.1, 0.2], vl: [0.5, 0.8, 0.2], vr: [-0.5, 0.8, 0.2], nl: [0, 0, 1], nr: [0, 0, 1] });
    c.push({ t: t + 0.36, x: [x - 0.2], bassin: [0, -0.16, -0.1], roulis: [0.8], dos: [0.35, 0, 0], tete: [0.3, 0, 0], pl: [0.12, 0.62, 0.52], pr: [-0.12, 0.5, 0.56], ol: [0.2, 1, 0.3], or: [-0.2, 1, 0.3], ml: [0.42, 1.05, 0.1], mr: [-0.42, 1.05, 0.1], vl: [0.8, 0.5, 0], vr: [-0.8, 0.5, 0], nl: [0, 0, 1], nr: [0, 0, 1] });
    /* assis par terre */
    const assis = { x: [x - 0.24], bassin: [0, -0.53, -0.1], roulis: [0], assise: [-0.2, 0, 0], dos: [0.35, 0, 0], cou: [0.2, 0, 0], tete: [0.15, 0, 0], pl: [0.17, 0.02, 0.44], pr: [-0.17, 0.02, 0.4], ol: [0.5, 1, 0.25], or: [-0.5, 1, 0.25], gl: [0.3, 1, 0.3], gr: [-0.3, 1, 0.3], ml: [0.25, 0.06, -0.12], mr: [-0.25, 0.06, -0.12], vl: [0.4, -0.3, -0.7], vr: [-0.4, -0.3, -0.7], nl: [0, -1, 0], nr: [0, -1, 0] };
    c.push({ t: t + 0.62, ...assis, bassin: [0, -0.56, -0.1], tete: [0.5, 0, 0] });
    c.push({ t: t + 0.76, ...assis, bassin: [0, -0.5, -0.1], pl: [0.17, 0.12, 0.44], pr: [-0.17, 0.09, 0.4] });
    c.push({ t: t + 0.92, ...assis, tete: [0.1, 0, 0] });
    c.push({ t: t + 1.25, ...assis, tete: [0, 0.35, 0.15] });
    c.push({ t: t + 1.55, ...assis, tete: [0, -0.35, -0.15] });
    c.push({ t: t + 1.85, ...assis, tete: [0, 0.3, 0.1] });
    c.push({ t: t + 2.15, ...assis, tete: [0.05, 0, 0] });
    /* il se relève */
    c.push({ t: t + 2.6, x: [x - 0.14], bassin: [0, -0.3, -0.02], assise: [0.5, 0, 0], dos: [0.4, 0, 0], tete: [-0.3, 0, 0], pl: [0.13, 0, 0.06], pr: [-0.13, 0, 0.02], ml: [0.2, 0.32, 0.26], mr: [-0.2, 0.32, 0.26], vl: [0, -0.7, 0.7], vr: [0, -0.7, 0.7] });
    c.push({ t: t + 2.95, x: [x - 0.12], bassin: [0, 0, 0], dos: [-0.12, 0, 0], tete: [-0.1, 0, 0], ml: [0.3, 0.85, 0.18], mr: [-0.3, 0.85, 0.18], vl: [0.7, 0.6, 0.3], vr: [-0.7, 0.6, 0.3], nl: [0, -0.2, 1], nr: [0, -0.2, 1] });
    /* il salue, le chapeau à la main */
    const main = { ml: [0.1, 1.24, 0.1], vl: [-0.6, 0.5, 0.3], nl: [-0.3, -1, 0], cl: [0.8, 0.1, 0.2] };
    c.push({ t: t + 3.4, x: [x - 0.12], dos: [-0.05, 0, 0], ...main, mr: [-0.3, 0.72, 0.1], vr: [-0.6, 0.2, 0.4], nr: [0, -0.6, 0.6] });
    c.push({ t: t + 3.75, x: [x - 0.12], dos: [-0.1, 0, 0], tete: [-0.15, 0, 0], ml: [0.4, 1.2, 0.2], vl: [0.4, 0.8, 0.2], nl: [-0.8, 0.3, 0.3], cl: [0.8, -0.3, 0], mr: [-0.3, 0.72, 0.1], vr: [-0.6, 0.2, 0.4], nr: [0, -0.6, 0.6] });
    const salut = { x: [x - 0.12], bassin: [0, -0.05, -0.12], assise: [0.55, 0, 0], dos: [0.75, 0, 0], cou: [0.2, 0, 0], tete: [0.1, 0, 0], ml: [0.46, 0.5, 0.34], vl: [0.7, -0.3, 0.6], nl: [0, 0.4, 1], cl: [0.6, 0.2, -0.4], mr: [-0.12, 0.62, 0.22], vr: [0.8, 0, 0.3], nr: [0, 0.3, -1], cr: [-0.7, 0.2, 0], pl: [0.1, 0, 0.12], pr: [-0.1, 0, -0.1], ol: [0.3, 0.35, 1] };
    c.push({ t: t + 4.2, ...salut });
    c.push({ t: t + 4.75, ...salut, dos: [0.68, 0, 0] });
    c.push({ t: t + 5.25, x: [x - 0.12], dos: [-0.05, 0, 0], ...main });
    c.push({ t: t + 5.6, x: [x - 0.12], dos: [-0.04, 0, 0], ml: [0.22, 0.7, 0.12] });
    c.chute = t;
    c.fin = t + 5.6;
    c.xf = x - 0.12;
    void f;
    return c;
  })();
  class Clown {
    constructor() {
      this.enf = new E.Enfant(7.5, { x: 1.4, z: 0.3, sol: 0.012, tour: -PI / 2 });
      this.t = 0.3;
      this.cadre = [-1.55, -0.35, 3.1];
      this.chap = { a: 1 };
      this.avance(0);
    }
    avance(dt) {
      this.t += dt;
      const C = CLOWN, D = C.fin, e = this.enf;
      let u = this.t % (2 * D), sens = 1;
      if (u >= D) {
        /* au retour, le même numéro, dans l'autre sens */
        u -= D;
        sens = -1;
      }
      const q = A.joue(C, u);
      const milieu = (1.55 + C.xf) / 2;
      const X = sens > 0 ? q.x[0] : 2 * milieu - q.x[0];
      const face = doux(C.chute + 2.5, C.chute + 3.0, u); // il se tourne vers nous pour saluer
      const reprend = doux(C.fin - 0.35, C.fin, u);
      const prof = (-PI / 2) * sens;
      e.tour = mele(mele(prof, -0.25 * sens, face), (PI / 2) * sens, reprend);
      e.x = X;
      const ro = (q.roulis || [0])[0];
      e.bascule = ro ? { p: [X, 0.25, e.z], R: Rz(-ro * sens * -1 * -1) } : null;
      if (e.bascule) e.bascule.R = Rz(-sens * ro);
      e.prend(q);
      /* le chapeau : sur la tête, dans les airs, dans la main */
      const R = e.corps.R[E.OS.head], s = V.plus(e.corps.point("sommet", "head"), M.vec(R, [0, -0.045, 0]));
      const f = u - C.chute;
      let p = s, Rc = M.fois(R, M.euler(-0.08, 0, 0));
      if (f > 0.1 && f < 1.02) {
        const k = (f - 0.1) / 0.92;
        const de = this.depart || (this.depart = s);
        p = [mele(de[0], s[0], k), mele(de[1], s[1], k) + 4 * 0.75 * k * (1 - k), s[2]];
        Rc = Rz(sens * 2 * PI * k);
      } else if (f <= 0.1) this.depart = s;
      const prise = cloche(3.45, 3.6, 5.1, 5.25, f);
      if (f > 3.4 && f < 5.3) {
        const h = e.corps.point("main_l", "hand_l"), Rh = e.corps.R[E.OS.hand_l];
        const t2 = M.vec(Rh, e.corps.f.bouts.vers_l);
        const pm = V.avance(h, t2, 0.03);
        p = V.mele(s, V.plus(pm, [0, -0.06, 0]), prise);
        Rc = prise > 0.5 ? M.fois(Rz(-0.9 * prise * doux(3.7, 4.2, f)), M.axe([1, 0, 0], 0.9 * doux(3.7, 4.2, f) * (1 - doux(4.75, 5.1, f)))) : Rc;
      }
      this.chapeau = { p, R: Rc };
      this.nez = e.corps.point("nez", "head");
    }
    formes(F) {
      const { p, R } = this.chapeau;
      F.tourne([[0, 0.165], [0.05, 0.16], [0.088, 0.13], [0.1, 0.075], [0.1, 0.004], [0.165, 0.016], [0.172, 0.006], [0.1, -0.012]], R, p, 20);
      /* de grandes chaussures */
      const c = this.enf.corps;
      for (const s of ["l", "r"]) {
        const i = E.OS["foot_" + s], Rf = c.R[i], ta = c.f.bouts.talon_l, t = V.moins([s === "l" ? ta[0] : -ta[0], ta[1], ta[2]], c.f.J[i]);
        const pt = V.plus(c.P[i], M.vec(Rf, V.plus(t, [0, 0.045, 0.02]))), bout = V.plus(c.P[i], M.vec(Rf, V.plus(t, [0, 0.05, 0.3])));
        F.baton(pt, bout, 0.042, 0.056);
      }
      F.disque(V.avance(this.nez, [0, 0, 0], 0), [0, 0, 1], 0.034, 16);
    }
    objets(S) {
      S.nez(this.nez, 0.036);
    }
  }

  E.ACTES = [Assiette, Chaise, Canape, Rideau, Clown];
})();
