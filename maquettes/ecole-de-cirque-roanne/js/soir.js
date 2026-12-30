/* Le soir, la même table sous la lampe. « Au lit ! » dit l'un, « Encore ! » dit l'autre : à chaque fois, une orange de plus.
   À la huitième, tout tombe, il salue, on éteint… et on le retrouve en train de jongler. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, hermite } = E, MO = E.moteur, A = E.attitudes;
  const MUR = "#5f8f98", R = 0.04, TOUR = 0.5, DEPART = -0.33;
  const DITS = ["Encore\u00a0!", "Encore\u00a0!", "Encore une\u00a0!", "La dernière\u00a0!", "Promis, la dernière\u00a0!"];
  const REVERENCE = {
    ...A.DEBOUT, bassin: [0, 0, -0.06], assise: [0.34, 0, 0], dos: [0.32, 0, 0], cou: [0.2, 0, 0], tete: [0.35, 0, 0], epaules: [0.04, 0.04],
    ml: [0.4, 1.0, -0.36], mr: [-0.02, 0.72, 0.24], vl: [0.55, 0.5, -0.7], vr: [0.95, 0.15, 0.1], nl: [0.3, -0.85, -0.4], nr: [0, 0.1, -1], cl: [0.6, 0.4, -0.6], cr: [-0.9, -0.3, 0.2],
  };

  class SceneSoir {
    constructor(bloc) {
      this.nom = "soir";
      this.bloc = bloc;
      this.toile = bloc.querySelector("canvas");
      this.bouton = bloc.querySelector(".encore");
      this.enf = new E.Enfant(7.5, { x: 0.2, z: 0.15, sol: -0.56, tour: TOUR });
      this.fr = new E.Fruits(8, R);
      this.lampe = 0;
      this.repart(3);
      this.bouton.addEventListener("click", () => this.encore());
      this.pose(0);
    }
    jeu(n) {
      return new E.Jonglage(n, this.enf.versPiece([0, 0.875, 0.27]), this.enf.e, TOUR);
    }
    repart(n) {
      this.n = n;
      this.enf.tour = TOUR;
      this.jg = this.jeu(n);
      this.etat = "jongle";
      this.t = DEPART;
      this.fr.o.forEach((o, i) => {
        o.vue = i < n;
        o.libre = false;
      });
      this.dit();
    }
    dit() {
      this.bouton.textContent = DITS[borne(this.n - 3, 0, 4)];
    }
    encore() {
      if (this.etat !== "jongle") return;
      if (MO.calme) {
        /* tout est arrêté : on montre simplement une orange de plus, puis on recommence à trois */
        this.repart(this.n < 7 ? this.n + 1 : 3);
        this.t = this.jg.tau * 2 * this.n + 0.1;
        this.pose(0);
      } else {
        const j = A.jongle(this.enf, this.jg, this.t, R);
        this.avant = { q: j.q, libre: j.libre };
        this.de = this.fr.o.map((o, i) => (i < this.n ? { p: o.p.slice(), v: this.vite(i) } : null));
        const o = this.fr.o[this.n];
        o.vue = true;
        o.p = [-0.4, 0.085, 0.55];
        this.etat = this.n < 7 ? "plus" : "trop";
        this.jg2 = this.n < 7 ? this.jeu(this.n + 1) : null;
        this.t0 = this.t;
        this.t = 0;
        if (this.n < 7) {
          this.n++;
          this.dit();
        }
      }
      this.sale = true;
      MO.reveille();
    }
    vite(i) {
      const h = 0.004, a = this.jg.fruit(i, this.t - h).p, b = this.jg.fruit(i, this.t + h).p;
      return V.fois(V.moins(b, a), 0.5 / h);
    }
    async charge(gl) {
      if (!E.images) E.images = await E.imagesTable(gl, MO.base);
      this.table = new E.Table(gl, E.images, true, MUR);
      this.omb = new E.Ombres(gl, 1024, E.accueil && E.accueil.omb);
      this.programmes = [this.omb.prog, this.table.p];
    }
    arrive() {
      this.bloc.classList.add("vivant");
      this.mesure();
      if (MO.calme) this.calme(true);
    }
    mesure() {
      const L = this.toile.clientWidth, H = this.toile.clientHeight;
      if (!L || !H) return;
      let s, x0, y0;
      if (L / H >= 1.05) {
        s = Math.min(H / 1.72, L / 2.5);
        x0 = 1.42 - L / s;
        y0 = -0.19;
      } else {
        s = Math.min(L / 1.26, H / 1.98);
        x0 = 1.09 - Math.min(L / s, 1.26 + 0.6 * (L / s - 1.26));
        y0 = -0.24;
      }
      this.zone = [x0, y0, x0 + L / s, y0 + H / s];
    }
    voit(oui) {
      if (oui) this.vu = this.vu || 0;
    }
    get bouge() {
      return true;
    }
    calme(oui) {
      if (oui) {
        this.lampe = 1;
        this.bloc.classList.remove("nuit");
        if (this.etat !== "jongle") this.repart(3);
        this.t = this.jg.tau * 2 * this.n + 0.1;
        this.pose(0);
      }
    }
    avance(dt) {
      if (!dt) return;
      this.pose(dt);
    }
    pose(dt) {
      this.t += dt;
      const { enf, fr } = this;
      let q, libre = null, lum = 1;
      const jongle = (jg, t) => {
        const j = A.jongle(enf, jg, t, R), k = this.n - 3;
        j.q.tete[0] -= 0.055 * k;
        j.q.cou[0] -= 0.035 * k;
        return j;
      };
      const t = this.t;
      if (this.etat === "jongle") {
        const j = jongle(this.jg, t);
        q = j.q;
        libre = j.libre;
        for (let i = 0; i < this.n; i++) {
          const f = this.jg.fruit(i, t), s = f.h || 1;
          fr.suit(i, f.p, dt, f.h ? [2.2, 0.8 * s, 0.4] : [(3.4 + (i % 4)) * 1.1, 0.7 * ((i % 3) - 1), 1.4 - (i % 5) * 0.5]);
        }
      } else if (this.etat === "plus") {
        /* il rassemble tout, attrape celle qui arrive du saladier, et repart */
        const T = 0.62, k = doux(0, T, t), j = jongle(this.jg2, DEPART);
        q = A.melange(this.avant.q, j.q, k);
        libre = {};
        for (const c of ["l", "r"]) {
          const a = this.avant.libre[c], b = j.libre[c];
          libre[c] = { p: V.mele(a.p, b.p, k), vers: V.mele(a.vers, b.vers, k), paume: V.mele(a.paume, b.paume, k) };
        }
        for (let i = 0; i < this.n; i++) {
          const b = this.jg2.fruit(i, DEPART).p, d = this.de[i];
          let p;
          if (d) p = hermite(d.p, d.v, b, [0, 0, 0], T, Math.min(t, T));
          else p = this.arc(b, T, Math.min(t, T));
          fr.suit(i, p, dt, d ? [2, 0.5, 1] : [7, 1, -4]);
        }
        if (t >= T) {
          this.jg = this.jg2;
          this.etat = "jongle";
          this.t = DEPART + (t - T);
        }
      } else if (this.etat === "trop") {
        const T = 0.55;
        if (t < T) {
          const s = this.t0 + t, j = jongle(this.jg, s), b = this.jg.lancer(1);
          q = j.q;
          libre = j.libre;
          for (let i = 0; i < 7; i++) fr.suit(i, this.jg.fruit(i, s).p, dt, [4, 0.5, 1]);
          fr.suit(7, this.arc(b, T, t), dt, [7, 1, -4]);
          this.avant = j;
        } else {
          if (!this.lache) {
            this.lache = true;
            for (let i = 0; i < 8; i++) {
              const o = fr.o[i];
              fr.lache(i);
              o.v = [o.v[0] * 0.5 + 0.35 * Math.sin(i * 2.4) - 0.1, Math.min(1.6, o.v[1]), 0.3 + 0.2 * ((i * 3) % 4)];
              o.w = [3 + i, 0.5, 2 - i];
            }
          }
          const s = t - T;
          q = A.melange(this.avant.q, A.PRIS, doux(0, 0.12, s));
          const r = doux(1.35, 1.85, s) * (1 - doux(2.75, 3.15, s));
          enf.tour = mele(TOUR, 1.2, doux(1.1, 1.6, s)); // de profil, le long du mur : l'ombre garde sa taille
          q = A.melange(q, REVERENCE, r);
          q = A.melange(q, { ...A.DEBOUT, tete: [-0.1, 0, 0] }, doux(2.75, 3.15, s));
          if (s > 3.35) {
            this.lache = false;
            this.etat = "nuit";
            this.t = 0;
            this.bloc.classList.add("nuit");
          }
        }
      }
      if (this.etat === "nuit") {
        q = A.DEBOUT;
        lum = 0;
        if (this.t > 2.6) {
          this.bloc.classList.remove("nuit");
          this.repart(3);
          this.t = 1.1;
          return this.pose(0);
        }
      }
      /* la lampe : on l'allume quand la scène arrive à l'écran */
      if (this.vue && this.attente === undefined) this.attente = 0.45;
      if (this.attente > 0) this.attente -= dt;
      if (!(this.attente <= 0)) lum = 0;
      this.lampe = MO.calme ? 1 : dt ? mele(this.lampe, lum, 1 - Math.exp(-dt * (lum ? 26 : 34))) : this.lampe;
      if (dt) fr.pas(dt, { z0: 0, z1: 1.0, zt: 0.2, x0: -0.9, x1: 1.0, bol: E.SALADIER });
      enf.prend(q, libre);
    }
    /* du saladier jusqu'à la main, en cloche */
    arc(b, T, t) {
      const a = [-0.4, 0.085, 0.55], u = t / T;
      return [mele(a[0], b[0], u), a[1] + ((b[1] - a[1]) / T + (E.G * T) / 2) * t - (E.G * t * t) / 2, mele(a[2], b[2], u)];
    }
    peint(gl, w, h) {
      const cadre = [-0.1, -0.24, 1.5, 1.5];
      this.omb.peins([this.enf.corps], { lampe: this.table.lampe, cadre, loin: 1 });
      this.table.dessine(this.zone, w, h, this.omb, cadre, 1, this.fr, this.lampe);
    }
  }
  E.SceneSoir = SceneSoir;
})();
