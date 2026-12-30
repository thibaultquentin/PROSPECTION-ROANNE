/* L'accueil : une ombre jongle, une phrase tombe, l'ombre se cache… et recommence.
   Ici, le petit théâtre : qui fait quoi, et quand. Le dessin est dans table.js et ombre.js. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, onde } = E, A = E.attitudes;
  const R = 0.04, ZT = 0.2; // rayon d'une orange, bord arrière de la table
  const TOUR = 0.6;

  class Gamin {
    /* nb : nombre d'oranges ; x : où il se tient derrière la table */
    constructor({ x = 0.27, nb = 3, age = 7.5, sol = -0.56, z = 0.15 } = {}) {
      this.x0 = x;
      this.nb = nb;
      this.enf = new E.Enfant(age, { x, z, sol, tour: TOUR });
      this.fr = new E.Fruits(nb, R);
      this.phase("jongle", -0.55);
      this.arme();
      this.debout = 1; // 1 : debout, 0 : accroupi
      this.tour = TOUR;
      this.epi = [0, 0];
      this.epiV = [0, 0];
      this.tete = [0, 0];
      this.temps = 0;
      this.pointe = null; // le pointeur, en mètres sur le mur
      this.regard = 0;
      this.avance(0);
    }
    phase(n, t) {
      this.etat = n;
      this.t = t || 0;
    }
    arme() {
      const e = this.enf;
      e.x = this.x0;
      e.tour = TOUR;
      this.jg = new E.Jonglage(this.nb, e.versPiece([0, 0.875, 0.27]), e.e, TOUR);
    }
    get visible() {
      return this.etat === "jongle" || this.etat === "leve";
    }
    /* « Arrête ton cirque ! » */
    crie() {
      if (this.etat === "jongle") this.phase("pris");
      else if (this.etat === "leve" || this.etat === "guette" || this.etat === "vole") this.phase("plonge");
    }
    /* on descend dans la page : plus personne ne regarde, il se relève */
    seul() {
      if (this.etat === "cache" || this.etat === "guette") this.phase("vole", 0.2);
    }
    force() {
      if (this.etat !== "jongle") {
        for (const o of this.fr.o) o.vue = true;
        this.arme();
        this.phase("jongle", 1.2);
      }
    }
    avance(dt) {
      this.temps += dt;
      this.t += dt;
      const { enf, fr, jg } = this, t = this.t;
      let att, libre = null, cible = 1, haut = 0;
      switch (this.etat) {
        case "jongle": {
          const j = A.jongle(enf, jg, t, R);
          att = j.q;
          libre = j.libre;
          for (let i = 0; i < this.nb; i++) {
            const f = jg.fruit(i, t);
            const s = f.h || 1;
            fr.suit(i, f.p, dt, f.h ? [2.2, 0.8 * s, 0.4] : fr.o[i].tw || [(3.4 + i) * 1.1, 0.7 * (i - 1), 1.4 - i]);
          }
          this.tour = TOUR;
          break;
        }
        case "pris": {
          if (!this.lache) {
            this.lache = true;
            this.avant = A.jongle(enf, jg, t, R).q;
            for (let i = 0; i < this.nb; i++) {
              const o = fr.o[i];
              fr.lache(i);
              /* dans la main : elle s'échappe vers l'avant */
              if (Math.abs(o.v[1]) < 0.6 && o.p[1] < 0.4) o.v = [0.25 * (i - 1) - 0.1, 0.5, 0.35];
              o.v[0] = o.v[0] * 0.6 - 0.32 - 0.16 * i;
              o.v[2] = 0.42 + 0.13 * ((i * 7) % 3);
              o.w = [3 + i, 0.5, 2 - i];
            }
          }
          const k = doux(0, 0.11, t);
          this.tour = mele(TOUR, -0.42, k);
          att = A.melange(this.avant, A.PRIS, k);
          if (t > 0.3) {
            this.lache = false;
            this.phase("plonge");
          }
          break;
        }
        case "plonge": {
          cible = 0;
          att = A.PRIS;
          haut = -0.12;
          if (t > 1.15 && fr.calmes()) this.phase("guette");
          if (t > 3.2) this.phase("guette");
          break;
        }
        case "guette": {
          /* une mèche, puis le front ; il regarde à gauche, à droite */
          cible = 0;
          const m = doux(0, 0.5, t) * 0.115 + doux(0.95, 1.35, t) * 0.15;
          haut = -0.035 + m - 0.012 * doux(0.5, 0.6, t);
          this.regard = -0.75 * doux(1.35, 1.6, t) + 1.35 * doux(2.0, 2.3, t) - 0.6 * doux(2.7, 2.9, t);
          att = A.PRIS;
          const p = this.pointe, s = this.sommet;
          if (p && s && t > 0.4 && Math.hypot(p[0] - s[0], p[1] - s[1]) < 0.17) this.phase("plonge", 0.2);
          if (t > 3.1) {
            this.regard = 0;
            this.phase("vole");
          }
          break;
        }
        case "vole": {
          /* les oranges reviennent toutes seules vers lui, et passent derrière la table */
          cible = 0;
          haut = 0.075 - 0.1 * doux(0.25, 0.4, t);
          att = A.PRIS;
          let reste = 0;
          fr.o.forEach((o, i) => {
            const d = t - i * 0.26;
            if (o.p[1] < -0.35) {
              o.vue = false;
              return;
            }
            reste++;
            if (d < 0) return;
            o.libre = true;
            o.dort = false;
            if (o.p[2] > ZT - R * 0.4 && o.p[1] > -0.01) {
              /* elle roule vers le bord, tirée par une main que l'on ne voit pas */
              const c = [this.x0 - 0.02 + 0.07 * (i - 1), 0, ZT - 0.12], v = V.moins(c, o.p), l = Math.hypot(v[0], v[2]);
              const vit = Math.min(2.6, 0.5 + 5 * d), k = 1 - Math.exp(-dt * 14);
              o.v[0] = mele(o.v[0], (v[0] / l) * vit, k);
              o.v[2] = mele(o.v[2], (v[2] / l) * vit, k);
              o.w = [o.v[2] / R, 0, -o.v[0] / R];
            }
          });
          if (!reste || t > 2.6) {
            for (const o of fr.o) o.vue = false;
            this.arme();
            this.phase("leve");
          }
          break;
        }
        case "leve": {
          att = A.jongle(enf, jg, -0.33, R).q;
          libre = A.jongle(enf, jg, -0.33, R).libre;
          const k = this.debout;
          fr.o.forEach((o, i) => {
            const f = jg.fruit(i, -0.33);
            /* tant qu'il se relève, il les serre contre lui, derrière la table */
            const y = f.p[1] - (1 - k) * 0.62, m = doux(0.75, 0.98, k);
            fr.suit(i, [f.p[0], y, mele(0.13, f.p[2], m)], dt, [1, 0, 0]);
            o.vue = y > -0.2;
          });
          libre = { l: { ...libre.l, p: V.plus(libre.l.p, [0, -(1 - k) * 0.62, 0]) }, r: { ...libre.r, p: V.plus(libre.r.p, [0, -(1 - k) * 0.62, 0]) } };
          this.tour = mele(this.tour, TOUR, 1 - Math.exp(-dt * 14));
          if (t > 0.42) {
            for (const o of fr.o) o.vue = true;
            this.phase("jongle", -0.33);
          }
          break;
        }
      }
      /* se baisser va vite, se relever aussi, mais en douceur */
      const vite = cible ? 11 : 15;
      this.debout = mele(this.debout, cible, 1 - Math.exp(-dt * vite));
      if (Math.abs(this.debout - cible) < 0.002) this.debout = cible;
      this.haut = mele(this.haut === undefined ? haut : this.haut, haut, 1 - Math.exp(-dt * 13));
      enf.tour = this.tour;
      if (this.debout < 1) {
        const bas = A.accroupi(enf, this.haut, { tourne: this.regard, penche: 0.12 * this.regard, regarde: -0.1 });
        att = A.melange(bas, att, this.debout);
        if (libre && this.debout < 0.6) libre = null;
      }
      /* l'épi suit la tête avec un temps de retard */
      enf.prend({ ...att, epi: [this.epi[0], 0, this.epi[1]] }, libre);
      const s = enf.corps.point("sommet", "head");
      if (dt > 0) {
        if (this.av) {
          const v = V.fois(V.moins(s, this.av), 1 / dt), vv = this.avV || v, a = V.fois(V.moins(v, vv), 1 / dt);
          const pas = Math.min(dt, 1 / 60);
          const f = [borne(a[1], -30, 30) * 1.1, borne(a[0], -30, 30) * 1.2];
          for (let i = 0; i < 2; i++) {
            this.epiV[i] += (-260 * this.epi[i] - 9 * this.epiV[i] + f[i]) * pas;
            this.epi[i] = borne(this.epi[i] + this.epiV[i] * pas, -0.7, 0.7);
          }
          this.avV = v;
        }
        this.av = s;
      }
      /* le sommet de l'ombre, sur le mur */
      const L = E.SOLEIL;
      this.sommet = [s[0] - (L[0] / L[2]) * s[2], s[1] - (L[1] / L[2]) * s[2]];
      const c = enf.corps.point("centre", "head");
      this.crane = [c[0] - (L[0] / L[2]) * c[2], c[1] - (L[1] / L[2]) * c[2]];
      fr.pas(dt, { z0: 0, z1: 1.0, zt: ZT, x0: this.bornes ? this.bornes[0] : -0.8, x1: this.bornes ? this.bornes[1] : 0.8, bol: E.SALADIER });
      return this;
    }
    /* plus rien ne bouge ? */
    get immobile() {
      return false;
    }
  }

  Object.assign(E, { Gamin, RAYON: R });
})();

/* ---- la scène d'accueil dans la page ---- */
(function () {
  "use strict";
  const E = window.ECR, { doux, mele, borne } = E, MO = E.moteur;
  const BLEU = "#4a93cf";

  class SceneAccueil {
    constructor(bloc) {
      this.nom = "accueil";
      this.bloc = bloc;
      this.toile = bloc.querySelector("canvas");
      this.titre = bloc.querySelector("h1");
      this.texte = bloc.querySelector(".accueil-texte");
      this.dedans = bloc.querySelector(".dedans");
      this.liens = bloc.querySelector(".accueil-liens");
      this.suitDefilement = true;
      this.gamin = new E.Gamin();
      this.volet = -3;
      this.temps = 0;
      this.p = 0;
    }
    async charge(gl) {
      const [img] = await Promise.all([E.imagesTable(gl, MO.base), document.fonts ? document.fonts.load("20px Basteleur", "Aê!") : 0]);
      this.omb = new E.Ombres(gl, 1024);
      this.table = new E.Table(gl, img, false, BLEU);
      E.images = img; // la dernière scène s'en resservira
      this.programmes = [this.omb.prog, this.table.p];
    }
    arrive() {
      this.temps = 0;
      this.enScene = true;
      if (MO.calme) {
        /* animations coupées : il jongle, une fois pour toutes */
        this.volet = 9;
        this.temps = 5;
        this.gamin.avance(1.42);
        this.dit();
      } else if (document.documentElement.classList.contains("dit")) {
        /* la phrase est déjà là : la lumière s'ouvre, il est déjà caché */
        this.gamin.lache = false;
        this.gamin.phase("plonge");
        this.gamin.debout = 0;
        for (const o of this.gamin.fr.o) this.gamin.fr.lache(this.gamin.fr.o.indexOf(o));
      }
      this.bloc.classList.add("vivant");
    }
    dit() {
      document.documentElement.classList.add("dit");
    }
    crie() {
      if (MO.calme) return;
      this.titre.classList.remove("crie");
      void this.titre.offsetWidth;
      this.titre.classList.add("crie");
      this.gamin.crie();
      this.sale = true;
      MO.reveille();
    }
    /* le cadre : d'après la place que prend le texte */
    mesure() {
      const L = this.toile.clientWidth, b = MO.barre(this), H = this.toile.clientHeight - b;
      if (!L || H <= 0) return;
      const large = L / H >= 1.25;
      let s, x0, y0; // points par mètre, coin bas gauche en mètres
      if (large) {
        s = H / 1.15;
        s = Math.max(s, L / 3.3);
        x0 = 0.43 - (0.73 * L) / s;
        y0 = -0.27;
        if (H / s < 1.12) y0 = -0.16 - 0.1 * (H / s);
      } else {
        const bas = this.texte.offsetTop + this.texte.offsetHeight + 14, bande = borne(H * 0.13, 84, 190);
        s = Math.min(L / 0.98, (H - bas - bande) / 0.86);
        s = Math.max(s, L / 2.2);
        x0 = 0.43 - (0.52 * L) / s;
        if (x0 < -0.3) x0 = L / s < 1.6 ? -0.3 : Math.min(x0, -0.66); // le saladier : tout entier, ou pas du tout
        y0 = -0.025 - bande / s;
      }
      this.s = s;
      this.zone0 = [x0, y0 - b / s, x0 + L / s, y0 + H / s];
      const k = 1.27;
      this.gamin.bornes = [Math.max(-0.95, (x0 + 0.055) / k), Math.min(0.95, (x0 + L / s - 0.055) / k)];
      this.p = MO.avancee(this.bloc);
      if (!this.pret) {
        /* la scène tarde et l'on descend déjà : les textes n'attendent pas */
        if (this.p > 0.02) this.dit();
        this.mots(this.p);
      }
    }
    mots(p) {
      const passe = (e, o, cache) => {
        e.style.opacity = o === 1 ? "" : o.toFixed(3);
        e.style.visibility = cache ? "hidden" : "";
      };
      passe(this.texte, 1 - doux(0.16, 0.34, p), p > 0.34);
      passe(this.liens, 1 - doux(0.02, 0.12, p), p > 0.12);
      this.dedans.style.opacity = doux(0.6, 0.74, p).toFixed(3);
      this.dedans.style.visibility = p < 0.6 ? "hidden" : "visible";
    }
    range() {
      for (const e of [this.texte, this.liens, this.dedans]) e.removeAttribute("style");
    }
    get bouge() {
      return this.p < 0.995;
    }
    avance(dt, brut) {
      const g = this.gamin;
      if (this.p > 0.02) {
        if (!document.documentElement.classList.contains("dit")) this.dit();
        g.seul();
        if (this.p > 0.4) g.force();
      }
      if (!dt) return;
      this.temps += dt;
      const t = this.temps;
      this.volet = t < 1.5 ? mele(-2.9, 0.9, doux(0.12, 1.15, t) * 0.55 + 0.45 * borne((t - 0.12) / 1.03, 0, 1)) : 9;
      if (t >= 2.35 && !document.documentElement.classList.contains("dit")) {
        this.dit();
        this.crie();
      }
      g.avance(dt);
    }
    peint(gl, w, h) {
      const g = this.gamin, z = this.zone0, p = this.p, omb = this.omb;
      let zone = z, noir = 0;
      if (p > 0) {
        /* on entre dans l'ombre de sa tête ; s'il est encore caché quand on arrive tout près, on vise le mur, jamais la nappe */
        const c = [g.crane[0], Math.max(g.crane[1], mele(-1, 0.4, doux(0.15, 0.5, p)))], L = z[2] - z[0], H = z[3] - z[1];
        const u = borne(p / 0.72, 0, 1), k = Math.exp(Math.log(26) * Math.pow(u, 1.45)), m = doux(0, 0.75, u);
        const ex = mele((c[0] - z[0]) / L, 0.5, m), ey = mele((c[1] - z[1]) / H, 0.5, m);
        const cx = c[0], cy = c[1] + 0.012 * m; // (rien au tout premier pas : la vue ne saute pas)
        zone = [cx - (ex * L) / k, cy - (ey * H) / k, 0, 0];
        zone[2] = zone[0] + L / k;
        zone[3] = zone[1] + H / k;
        noir = doux(0.62, 0.72, p);
        /* le titre est peint sur le mur : il grandit avec lui */
        const f = this.H / H;
        const tx = (z[0] - zone[0]) * k * f, ty = (zone[3] - z[3]) * k * f;
        this.texte.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${k.toFixed(4)})`;
      } else if (this.texte.style.transform) this.texte.style.transform = "";
      this.mots(p);
      this.zone = zone;
      /* la carte d'ombre suit le cadre : l'ombre reste nette quand on s'approche */
      const x = g.enf.x, a = [x - 0.55, -0.14, 1.36, 1.36];
      let cadre = a;
      if (p > 0.05) {
        const mx = 0.06 * (zone[2] - zone[0]), my = 0.06 * (zone[3] - zone[1]);
        const X0 = Math.max(a[0], zone[0] - mx), Y0 = Math.max(a[1], zone[1] - my), X1 = Math.min(a[0] + a[2], zone[2] + mx), Y1 = Math.min(a[1] + a[3], zone[3] + my);
        if (X1 > X0 && Y1 > Y0) {
          const n = Math.max(X1 - X0, Y1 - Y0);
          cadre = [X0, Y0, n, n];
        }
      }
      omb.peins([g.enf.corps], { lampe: this.table.lampe, cadre, loin: 1 });
      this.table.dessine(zone, w, h, omb, cadre, 1, g.fr, this.volet, noir, p > 0.6, doux(0.12, 0.5, p));
    }
    /* du doigt à la page : où est-on sur le mur ? */
    pointe(x, y) {
      const r = this.toile.getBoundingClientRect(), z = this.zone || this.zone0;
      if (!z) return;
      this.gamin.pointe = [z[0] + ((x - r.left) / r.width) * (z[2] - z[0]), z[3] - ((y - r.top) / r.height) * (z[3] - z[1])];
    }
  }
  E.SceneAccueil = SceneAccueil;
})();
