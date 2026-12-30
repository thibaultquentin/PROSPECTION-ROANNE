/* Les lettres : un trait de même épaisseur que la corde, qui suit un tracé. Chaque lettre est une plaque mince aux arêtes adoucies. */
(function () {
  'use strict';
  const arc = (cx, cy, rx, ry, a, b, n, e) => { const o = []; e = e || 1; for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); o.push([cx + rx * Math.sign(c) * Math.pow(Math.abs(c), e), cy + ry * Math.sign(s) * Math.pow(Math.abs(s), e)]); } return o; };
  const droite = (x0, y0, x1, y1, n) => { const o = []; n = n || 6; for (let i = 0; i <= n; i++) o.push([x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n]); return o; };

  const nu = (P, a, b) => { P.nu = [a, b]; return P; }; // bouts cachés dans un autre trait : on ne les ferme pas

  /* tracés ; l : largeur d'axe en axe, h : hauteur des petites lettres, t : épaisseur du trait. L'origine est au milieu du pied. */
  const T = {
    n(l, h, t) { const r = l / 2, y = h - t / 2 - r * .98; return [droite(-r, 0, -r, h), nu(arc(0, y, r, r * .98 + .012, 180, 0, 30, .94).concat(droite(r, y, r, 0).slice(1)), 1, 0)]; },
    u(l, h, t) { const r = l / 2, y = t / 2 + r * .98; return [droite(r, h, r, 0), nu(arc(0, y, r, r * .98 + .012, 360, 180, 30, .94).concat(droite(-r, y, -r, h).slice(1)), 1, 0)]; },
    o(l, h, t) { return [Object.assign(arc(0, h / 2, l / 2 * 1.03, (h - t) / 2 + .012, 0, 360, 64, .95), { ferme: true })]; },
    d(l, h, t, H) { return [Object.assign(arc(0, h / 2, l / 2, (h - t) / 2 + .012, 0, 360, 64, .95), { ferme: true }), droite(l / 2, 0, l / 2, H)]; },
    e(l, h, t) { const rx = l / 2 * 1.02; return [nu(droite(-l / 2, h / 2, l / 2, h / 2), 1, 1), [[rx, h / 2 - t / 2]].concat(arc(0, h / 2, rx, (h - t) / 2 + .012, 0, 318, 58, .95))]; }, // coupé net au bas de la barre
    accent(l, h, t) { return [droite(-l * .10, h + t * .62, l * .24, h + t * 1.72, 2)]; }
  };

  /* une plaque : x, y, z, normale, teinte. place = { x, y, z, e (échelle), pente (relevée à droite), roulis, teinte } */
  function plaque(S, q, traces, demi, ep, place) {
    const b = Math.min(.022, demi * .3, ep * .55), e = place.e === undefined ? 1 : place.e, cp = Math.cos(place.pente || 0), sp = Math.sin(place.pente || 0), cr = Math.cos(place.roulis || 0), sr = Math.sin(place.roulis || 0), pv = place.pivot || 0;
    if (e < .002) return q;
    const poser = (x, y, z, nx, ny, nz) => { // la teinte porte aussi, en + 2, « ce n'est pas le dessus »
      let X = (x * cr - y * sr) * e, Y = (x * sr + y * cr) * e, NX = nx * cr - ny * sr, NY = nx * sr + ny * cr;
      const u = X - pv, X2 = pv + u * cp - z * sp, Z = u * sp + z * cp;
      S[q++] = place.x + X2; S[q++] = place.y + Y; S[q++] = place.z + Z; S[q++] = NX * cp - nz * sp; S[q++] = NY; S[q++] = NX * sp + nz * cp; S[q++] = (place.teinte || 0) + (nz > .99 ? 0 : 2);
    };
    // coupe en travers du trait : côté, hauteur, normale (en travers, vers le haut)
    const r2 = Math.SQRT1_2, F = [[-1, 0, -1, ep - b, -1, 0], [-1, ep - b, -1, ep, -r2, r2], [-1, ep, 1, ep, 0, 1], [1, ep, 1, ep - b, r2, r2], [1, ep - b, 1, 0, 1, 0]];
    for (const P of traces) {
      const n = P.length, fermee = P.ferme, N = [];
      for (let i = 0; i < n; i++) { const a = P[fermee ? (i - 1 + n - 1) % (n - 1) : Math.max(0, i - 1)], c = P[fermee ? (i + 1) % (n - 1) : Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy) || 1; N.push([-dy / l, dx / l]); }
      const pt = (i, f, k) => { const c = f[k * 2], z = f[k * 2 + 1], haut = z === ep && (k === 0 || k === 1), s = c * (haut ? demi - b : demi); return [P[i][0] + N[i][0] * s, P[i][1] + N[i][1] * s, z]; };
      for (let i = 0; i < n - 1; i++) for (const f of F) {
        const A = pt(i, f, 0), B = pt(i, f, 1), C = pt(i + 1, f, 0), D = pt(i + 1, f, 1), a = N[i], c = N[i + 1], g = f[4], z = f[5];
        for (const [p, m] of [[A, a], [B, a], [C, c], [C, c], [B, a], [D, c]]) poser(p[0], p[1], p[2], m[0] * g, m[1] * g, z);
      }
      if (!fermee) for (const [i, s] of [[0, -1], [n - 1, 1]]) { if (P.nu && P.nu[i ? 1 : 0]) continue; // les deux bouts, coupés net
        const m = N[i], d = [m[1] * s, -m[0] * s], p = P[i], w = (c, z) => [p[0] + m[0] * c, p[1] + m[1] * c, z];
        const q0 = w(-demi, 0), q1 = w(demi, 0), q2 = w(-demi, ep - b), q3 = w(demi, ep - b), h0 = w(-demi + b, ep), h1 = w(demi - b, ep);
        for (const v of [q0, q1, q2, q2, q1, q3]) poser(v[0], v[1], v[2], d[0], d[1], 0);
        for (const v of [q2, q3, h0, h0, q3, h1]) poser(v[0], v[1], v[2], d[0] * r2, d[1] * r2, r2);
      }
    }
    return q;
  }
  window.Lettres = { T, plaque, arc, droite, nu };
})();
