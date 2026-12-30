/* La jonglerie, calculée comme une vraie : les oranges suivent la pesanteur, les mains vont les chercher.
   Repère de la table : dessus de la nappe à y = 0, mur à z = 0. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, hermite, onde, borne } = E;
  const G = 9.81;

  /* durée entre deux lancers et temps passé dans la main, selon le nombre d'oranges */
  const ALLURE = { 1: [0.36, 0.42], 2: [0.36, 0.42], 3: [0.31, 0.37], 4: [0.24, 0.3], 5: [0.205, 0.265], 6: [0.17, 0.22], 7: [0.15, 0.195], 8: [0.135, 0.175] };

  class Jonglage {
    /* c : centre des mains [x, y, z] ; e : échelle du corps ; tour : vers où regarde l'enfant */
    constructor(n, c, e, tour) {
      this.n = n;
      this.c = c;
      this.e = e || 1;
      this.co = Math.cos(tour || 0);
      this.si = Math.sin(tour || 0);
      [this.tau, this.d] = ALLURE[Math.min(8, Math.max(1, n))];
      this.elan = 0.34; // temps d'armer le premier lancer
      this.vol = Math.max(0.2, n * this.tau - this.d);
      if (n === 1) this.vol = 0.5;
      this.memo = new Map();
    }
    /* du repère des mains (x : de droite à gauche de l'enfant, z : devant lui) à celui de la pièce */
    ici(x, y, z) {
      const { c, co, si } = this;
      return [c[0] + x * co + z * si, c[1] + y, c[2] - x * si + z * co];
    }
    main(k) {
      return k % 2 ? 1 : -1; // -1 : main droite (à gauche de l'image), 1 : main gauche
    }
    lancer(k) {
      const h = this.main(k), e = this.e;
      return this.ici(h * 0.085 * e + onde(k * 0.73, 1) * 0.012, onde(k * 0.91, 2) * 0.008, onde(k * 1.3, 3) * 0.01);
    }
    rattrape(k) {
      const h = this.main(k), e = this.e;
      return this.ici(h * 0.2 * e + onde(k * 0.77, 4) * 0.02, 0.012 + onde(k * 0.67, 5) * 0.014, onde(k * 1.1, 6) * 0.018);
    }
    /* vitesse de départ du lancer k, et vitesse à l'arrivée */
    jet(k) {
      const m = this.memo.get(k);
      if (m) return m;
      const a = this.lancer(k), b = this.rattrape(k + this.n), t = this.vol;
      const v = [(b[0] - a[0]) / t, (b[1] - a[1]) / t + (G * t) / 2, (b[2] - a[2]) / t];
      const r = { a, b, v, w: [v[0], v[1] - G * t, v[2]] };
      if (this.memo.size > 400) this.memo.clear();
      this.memo.set(k, r);
      return r;
    }
    repos(h) {
      return this.ici(h * 0.15 * this.e, -0.012, 0.01);
    }
    /* où est la main h (-1 ou 1) au temps t */
    place(h, t) {
      const pre = h < 0 ? 0 : 1, tau = this.tau;
      const T1 = pre * tau;
      if (t <= T1) return hermite(this.repos(h), [0, 0, 0], this.lancer(pre), V.fois(this.jet(pre).v, 0.8), this.elan + T1, t + this.elan);
      const k = pre + 2 * Math.floor((t - T1) / (2 * tau)), Tk = k * tau, T2 = Tk + 2 * tau;
      const vk = V.fois(this.jet(k).v, 0.55), v2 = V.fois(this.jet(k + 2).v, 0.8);
      if (k + 2 < this.n) {
        const mi = this.repos(h), tm = tau * 0.95;
        return t < Tk + tm ? hermite(this.lancer(k), vk, mi, [0, 0, 0], tm, t - Tk) : hermite(mi, [0, 0, 0], this.lancer(k + 2), v2, 2 * tau - tm, t - Tk - tm);
      }
      const Ta = T2 - this.d, b = this.rattrape(k + 2), w = V.fois(this.jet(k + 2 - this.n).w, 0.42);
      if (t < Ta) return hermite(this.lancer(k), vk, b, w, Ta - Tk, t - Tk);
      return hermite(b, w, this.lancer(k + 2), v2, T2 - Ta, t - Ta);
    }
    /* où est l'orange i ; main : -1, 1 ou 0 si elle est en l'air */
    fruit(i, t) {
      const { n, tau } = this;
      const T0 = i * tau;
      if (t < T0) {
        const h = this.main(i), avant = Math.max(0, Math.floor(i / 2) - Math.max(0, Math.floor((t / tau - (h < 0 ? 0 : 1)) / 2 + 1)));
        const p = this.place(h, t);
        return { p: V.plus(p, PILE[Math.min(avant, PILE.length - 1)].map((x, q) => (q === 0 ? x * -h : x))), h };
      }
      const k = i + n * Math.floor((t - T0) / (n * tau)), s = t - k * tau;
      if (s < this.vol) {
        const { a, v } = this.jet(k);
        return { p: [a[0] + v[0] * s, a[1] + v[1] * s - (G * s * s) / 2, a[2] + v[2] * s], h: 0, k };
      }
      const h = this.main(k + n);
      return { p: this.place(h, t), h, k };
    }
  }
  /* place des oranges tenues dans une même main, l'une sur l'autre */
  const PILE = [[0, 0, 0], [0.052, 0.052, 0.004], [-0.05, 0.05, -0.01], [0.004, 0.098, 0], [0.09, 0.09, 0.01]];

  /* ---- les oranges : leur place, leur vitesse, leur orientation ---- */
  class Fruits {
    constructor(n, r) {
      this.r = r || 0.04;
      this.o = [];
      const h = E.hasard(5);
      for (let i = 0; i < n; i++)
        this.o.push({ p: [0, this.r, 0], v: [0, 0, 0], R: M.euler(h() * 6, h() * 6, h() * 6), w: [0, 0, 0], libre: true, vue: true, dort: false, taille: 0.955 + 0.09 * h() });
    }
    /* suit une place imposée : on en déduit la vitesse */
    suit(i, p, dt, tourne) {
      const o = this.o[i];
      if (dt > 0) o.v = V.fois(V.moins(p, o.p), 1 / Math.max(dt, 1e-3));
      o.p = p;
      o.libre = false;
      o.dort = false;
      if (tourne) o.w = tourne;
      const a = V.long(o.w) * dt;
      if (a > 1e-5) o.R = M.fois(M.axe(o.w, a), o.R);
    }
    lache(i) {
      const o = this.o[i];
      o.libre = true;
      o.dort = false;
    }
    /* chute, rebonds sur la nappe, chocs, roulement : par petits pas */
    pas(dt, { z0, z1, zt = -9, bol, x0, x1 }) {
      const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
      for (let q = 0; q < n; q++) {
        for (const o of this.o) {
          if (!o.libre || o.dort || !o.vue) continue;
          const r = this.r * o.taille;
          o.v[1] -= G * h;
          o.p = V.avance(o.p, o.v, h);
          if (o.p[1] < -1.1) {
            o.vue = false; // tombée par terre
            break;
          }
          const surTable = o.p[2] < z1 + r * 0.2 && o.p[2] > zt - r * 0.2 && o.p[1] > -r * 0.6;
          if (surTable && o.p[1] < r) {
            o.p[1] = r;
            if (o.v[1] < 0) {
              const choc = -o.v[1];
              o.v[1] = choc > 0.22 ? choc * 0.36 : 0;
              /* frottement : la nappe donne et prend de la rotation */
              const gl = [o.v[0] + o.w[2] * r, o.v[2] - o.w[0] * r], f = Math.min(1, choc > 0.22 ? 0.55 : 1);
              o.v[0] -= gl[0] * (2 / 7) * f;
              o.v[2] -= gl[1] * (2 / 7) * f;
              o.w[2] -= ((gl[0] * (5 / 7)) / r) * f;
              o.w[0] += ((gl[1] * (5 / 7)) / r) * f;
              o.w[1] *= 0.9;
            }
            /* la nappe est molle : elle freine en douceur */
            const vh = Math.hypot(o.v[0], o.v[2]), fr = Math.max(0, 1 - (h * (0.55 + 0.9 * vh)) / Math.max(vh, 1e-4));
            o.v[0] *= fr;
            o.v[2] *= fr;
            o.w[0] = o.v[2] / r;
            o.w[2] = -o.v[0] / r;
            if (vh < 0.006 && Math.abs(o.v[1]) < 0.05) {
              o.v = [0, 0, 0];
              o.w = [0, 0, 0];
              o.dort = true;
            }
          }
          if (o.p[2] < z0 + r) {
            o.p[2] = z0 + r;
            o.v[2] = Math.abs(o.v[2]) * 0.4;
          }
          if (x0 !== undefined && o.p[0] < x0) {
            o.p[0] = x0;
            o.v[0] = Math.abs(o.v[0]) * 0.4;
          }
          if (x1 !== undefined && o.p[0] > x1) {
            o.p[0] = x1;
            o.v[0] = -Math.abs(o.v[0]) * 0.4;
          }
          if (o.bord && surTable && o.p[2] > z1 - r * 1.2) {
            o.p[2] = z1 - r * 1.2;
            o.v[2] = -Math.abs(o.v[2]) * 0.3;
          }
          if (bol && o.p[1] < bol.h + r) {
            const dx = o.p[0] - bol.x, dz = o.p[2] - bol.z, d = Math.hypot(dx, dz), m = bol.r + r;
            if (d < m && d > 1e-4) {
              const nx = dx / d, nz = dz / d, vn = o.v[0] * nx + o.v[2] * nz;
              o.p[0] = bol.x + nx * m;
              o.p[2] = bol.z + nz * m;
              if (vn < 0) {
                o.v[0] -= 1.4 * vn * nx;
                o.v[2] -= 1.4 * vn * nz;
              }
            }
          }
          const a = V.long(o.w) * h;
          if (a > 1e-6) o.R = M.fois(M.axe(o.w, a), o.R);
        }
        /* chocs entre oranges */
        for (let i = 0; i < this.o.length; i++)
          for (let j = i + 1; j < this.o.length; j++) {
            const a = this.o[i], b = this.o[j];
            if (!a.libre || !b.libre || !a.vue || !b.vue || (a.dort && b.dort)) continue;
            const d = V.moins(b.p, a.p), l = V.long(d), m = this.r * (a.taille + b.taille);
            if (l < m && l > 1e-5) {
              const u = V.fois(d, 1 / l), c = (m - l) / 2;
              a.p = V.avance(a.p, u, -c);
              b.p = V.avance(b.p, u, c);
              const vn = V.dot(V.moins(b.v, a.v), u);
              if (vn < 0) {
                a.v = V.avance(a.v, u, 0.72 * vn);
                b.v = V.avance(b.v, u, -0.72 * vn);
              }
              if (Math.abs(vn) > 0.03 || m - l > 0.001) a.dort = b.dort = false;
            }
          }
      }
    }
    calmes() {
      return this.o.every((o) => !o.vue || !o.libre || o.dort);
    }
  }

  Object.assign(E, { Jonglage, Fruits, PILE, G, borneTemps: borne });
})();
