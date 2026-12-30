/* École de Cirque de Roanne : petites fonctions de calcul, sans bibliothèque. */
(function () {
  "use strict";
  const E = (window.ECR = window.ECR || {});

  /* ---- vecteurs [x, y, z] ---- */
  const V = {
    plus: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    moins: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    fois: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    avance: (a, d, k) => [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k],
    mele: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    croix: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    long: (a) => Math.hypot(a[0], a[1], a[2]),
    unite: (a) => {
      const l = Math.hypot(a[0], a[1], a[2]) || 1e-9;
      return [a[0] / l, a[1] / l, a[2] / l];
    },
    /* a sans sa part le long de n (n unitaire) */
    aplat: (a, n) => {
      const d = a[0] * n[0] + a[1] * n[1] + a[2] * n[2];
      return [a[0] - n[0] * d, a[1] - n[1] * d, a[2] - n[2] * d];
    },
  };

  /* ---- matrices 3 x 3, rangées ligne par ligne ---- */
  const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const M = {
    I: I3,
    fois: (a, b) => {
      const r = new Array(9);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
      return r;
    },
    vec: (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]],
    t: (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]],
    /* rotation d'un angle a autour d'un axe */
    axe: (ax, a) => {
      const [x, y, z] = V.unite(ax), c = Math.cos(a), s = Math.sin(a), k = 1 - c;
      return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k];
    },
    /* penche (x), tourne (y), incline (z), en radians */
    euler: (x, y, z) => M.fois(M.axe([0, 1, 0], y || 0), M.fois(M.axe([1, 0, 0], x || 0), M.axe([0, 0, 1], z || 0))),
    /* la plus petite rotation qui amène a sur b */
    vers: (a, b) => {
      a = V.unite(a);
      b = V.unite(b);
      const c = V.dot(a, b);
      let x = V.croix(a, b);
      const s = V.long(x);
      if (s < 1e-6) return c > 0 ? I3.slice() : M.axe(Math.abs(a[0]) < 0.9 ? V.croix(a, [1, 0, 0]) : V.croix(a, [0, 1, 0]), Math.PI);
      return M.axe(x, Math.atan2(s, c));
    },
    /* repère (colonnes) : première direction f, seconde n */
    repere: (f, n) => {
      f = V.unite(f);
      n = V.unite(V.aplat(n, f));
      const b = V.croix(f, n);
      return [f[0], n[0], b[0], f[1], n[1], b[1], f[2], n[2], b[2]];
    },
    /* rotation qui amène le repère (f0, n0) sur (f, n) */
    cadre: (f0, n0, f, n) => M.fois(M.repere(f, n), M.t(M.repere(f0, n0))),
  };

  const borne = (x, a, b) => (x < a ? a : x > b ? b : x);
  const doux = (a, b, x) => {
    const t = borne((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const mele = (a, b, t) => a + (b - a) * t;
  /* courbe qui part de p0 à la vitesse v0 et arrive en p1 à la vitesse v1, en un temps d */
  const hermite = (p0, v0, p1, v1, d, t) => {
    const u = borne(t / d, 0, 1), u2 = u * u, u3 = u2 * u;
    const a = 2 * u3 - 3 * u2 + 1, b = (u3 - 2 * u2 + u) * d, c = 3 * u2 - 2 * u3, e = (u3 - u2) * d;
    return [0, 1, 2].map((i) => a * p0[i] + b * v0[i] + c * p1[i] + e * v1[i]);
  };
  /* hasard qui redonne toujours la même suite */
  const hasard = (g) => () => {
    g = (g + 0x6d2b79f5) | 0;
    let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  /* bruit lisse à une dimension, entre -1 et 1 */
  const onde = (x, g) => {
    const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
    const h = (k) => {
      const s = Math.sin((k + (g || 0) * 57.31) * 127.1) * 43758.5453;
      return (s - Math.floor(s)) * 2 - 1;
    };
    return mele(h(i), h(i + 1), u);
  };

  /* un fichier de données que l'on ne charge qu'au moment d'en avoir besoin */
  const script = (u) =>
    new Promise((ok, non) => {
      const s = document.createElement("script");
      s.src = u;
      s.onload = ok;
      s.onerror = () => non(new Error(u));
      document.head.append(s);
    });

  Object.assign(E, { V, M, borne, doux, mele, hermite, hasard, onde, script });
})();
