/* « Deux copains » : deux pistes de pas qui descendent la page avec le visiteur.
   Enfants, ils courent côte à côte ; chacun passe son diplôme ; en 2017 ils repartent ensemble, chaussés. */
(function () {
  "use strict";
  var VL = window.VL = window.VL || {}, doc = document;
  function lisser(P) {               // une courbe souple par tous les points
    var r = [], n = 14, i, k, t; P = [[2 * P[0][0] - P[1][0], 2 * P[0][1] - P[1][1]]].concat(P, [[2 * P[P.length - 1][0] - P[P.length - 2][0], 2 * P[P.length - 1][1] - P[P.length - 2][1]]]);
    function c(a, b, d, e, t) { return .5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t); }
    for (i = 1; i < P.length - 2; i++) for (k = 0; k < n; k++) { t = k / n; r.push([c(P[i - 1][0], P[i][0], P[i + 1][0], P[i + 2][0], t), c(P[i - 1][1], P[i][1], P[i + 1][1], P[i + 2][1], t)]); }
    r.push(P[P.length - 2]); return r;
  }
  function hasard(g) { return function () { g = (g * 16807) % 2147483647; return g / 2147483647; }; }

  function Pistes(section) {
    this.s = section; this.piste = section.querySelector(".piste"); this.l = []; this.vus = 0; this.calme = matchMedia("(prefers-reduced-motion: reduce)").matches; this.tracer();
  }
  var P = Pistes.prototype;
  P.tracer = function () {
    var T = this, s = T.s, W = s.clientWidth, base = s.getBoundingClientRect().top, bas = T.bas || 0; if (!W || W === T.W && s.clientHeight === T.H) return; T.W = W; T.H = s.clientHeight;
    function r(q) { var b = s.querySelector(q).getBoundingClientRect(); return { h: b.top - base, b: b.bottom - base, m: (b.top + b.bottom) / 2 - base, x: b.left + b.width / 2 }; }
    var large = W >= 860, f1 = r(".f1"), f2 = r(".f2"), f3 = r(".f3"), f4 = r(".f4"), d = [r(".deux > :nth-child(1)"), r(".deux > :nth-child(2)")];
    var k = large ? Math.min(1.25, Math.max(.8, W / 1440)) : Math.min(.86, Math.max(.6, W / 520)), pied = 84 * k, bottes = 138 * k, fin = d[0].h - bottes * .62;
    var C = large ? [
      [[.600 * W, -40], [.585 * W, f1.h], [.560 * W, f1.b + 120 * k], [.300 * W, (f1.b + f2.h) / 2 + 70 * k], [.150 * W, f2.m], [.155 * W, f2.b + 160 * k], [.330 * W, f4.m], [d[0].x, fin - 190 * k], [d[0].x, fin]],
      [[.700 * W, -90], [.715 * W, f1.h], [.690 * W, f1.b + 120 * k], [.790 * W, (f1.b + f2.h) / 2 + 40 * k], [.868 * W, f3.m], [.850 * W, f3.b + 160 * k], [.690 * W, f4.m + 20], [d[1].x, fin - 200 * k], [d[1].x, fin]]
    ] : [
      [[.30 * W, f1.b + 10], [.33 * W, f1.b + 130 * k], [.27 * W, f1.b + (f2.h - f1.b) * .62], [.118 * W, f2.h + 10], [.106 * W, f3.m], [.106 * W, f4.b], [.170 * W, f4.b + (fin - f4.b) * .42], [d[0].x, fin - 170 * k], [d[0].x, fin]],
      [[.62 * W, f1.b - 20], [.60 * W, f1.b + 130 * k], [.70 * W, f1.b + (f2.h - f1.b) * .62], [.882 * W, f2.h + 10], [.894 * W, f3.m], [.894 * W, f4.b], [.830 * W, f4.b + (fin - f4.b) * .42], [d[1].x, fin - 170 * k], [d[1].x, fin]]
    ];
    var L = [], mue = (f2.m + f3.m) / 2, debut = Math.min(C[0][0][1], 0);
    C.forEach(function (c, q) {
      var p = lisser(c), D = [0], a = hasard(41 + q * 7), i; for (i = 1; i < p.length; i++) D.push(D[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
      function ou(s) { var i = 1; while (i < D.length - 1 && D[i] < s) i++; var t = (s - D[i - 1]) / (D[i] - D[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t, Math.atan2(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])]; }
      var fini = D[D.length - 1], x = (q ? .3 : .75) * 60 * k, g = q === 1, n = 0;
      while (x < fini - 105 * k) {
        var o = ou(x), adulte = o[1] > mue, av = Math.min(1, Math.max(0, (o[1] - debut) / (mue - debut))), t = adulte ? bottes : pied * (.9 + .32 * av), e = adulte ? 25 * k : (12 + 5 * av) * k, c2 = g ? 1 : -1;
        L.push({ x: o[0] + c2 * e * Math.cos(o[2]), y: o[1] - c2 * e * Math.sin(o[2]), a: -o[2] + (a() - .5) * (adulte ? .10 : .22), t: t, b: adulte, g: g, v: n % 4 > 1 });
        x += (adulte ? 178 : 88 + 34 * av) * k * (adulte ? .97 + a() * .06 : .90 + a() * .2); g = !g; n++;
      }
      // arrivés : les deux pieds côte à côte
      L.push({ x: c[c.length - 1][0] + 29 * k, y: fin - 4, a: -.06, t: bottes, b: true, g: true, v: q }); L.push({ x: c[c.length - 1][0] - 29 * k, y: fin + 4, a: .08, t: bottes, b: true, g: false, v: !q });
    });
    L.sort(function (a, b) { return a.y - b.y; }); T.piste.textContent = "";
    var f = doc.createDocumentFragment(); L.forEach(function (o) {
      var i = doc.createElement("i"); i.style.cssText = "width:" + o.t.toFixed(1) + "px;height:" + o.t.toFixed(1) + "px;left:" + (o.x - o.t / 2).toFixed(1) + "px;top:" + (o.y - o.t / 2).toFixed(1) + "px;transform:rotate(" + o.a.toFixed(3) + "rad);background-position:" + ((o.v ? 2 : 0) + (o.g ? 0 : 1)) * 33.3334 + "% " + (o.b ? 100 : 0) + "%";
      o.e = i; f.appendChild(i);
    });
    T.piste.appendChild(f); T.l = L; T.vus = 0; T.avancer(bas);
  };
  /* y : jusqu'où ils ont marché, dans la section */
  P.avancer = function (y) { var T = this; T.bas = Math.max(y, T.bas || 0); if (T.calme) T.bas = 1e9; while (T.vus < T.l.length && T.l[T.vus].y < T.bas) T.l[T.vus++].e.className = "la"; };
  VL.Pistes = Pistes;
})();
