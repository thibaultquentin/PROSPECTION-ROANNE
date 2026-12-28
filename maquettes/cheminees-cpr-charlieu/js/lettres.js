/* Les lettres du mur. Des capitales de peintre en lettres, dessinées par le code : la graisse ne change jamais, seuls les
   blancs s'étirent, donc un mot remplit exactement la largeur qu'on lui donne, à toutes les tailles d'écran.
   Chaque lettre rend un tracé SVG dans une case de l x h ; s : épaisseur des montants, t : épaisseur des traverses. */
(function (monde) {
  'use strict';
  var n = function (v) { return Math.round(v * 100) / 100; };
  function M(x, y) { return 'M' + n(x) + ' ' + n(y); }
  function L(x, y) { return 'L' + n(x) + ' ' + n(y); }
  function A(rx, ry, sens, x, y) { return 'A' + n(rx) + ' ' + n(ry) + ' 0 0 ' + sens + ' ' + n(x) + ' ' + n(y); }
  function C(a, b, c, d, x, y) { return 'C' + [a, b, c, d, x, y].map(n).join(' '); }
  function poly(p) { return p.map(function (q, i) { return (i ? L : M)(q[0], q[1]); }).join('') + 'Z'; }
  function bloc(x, y, l, h) { return poly([[x, y], [x + l, y], [x + l, y + h], [x, y + h]]); }
  // rectangle à coins ronds (haut gauche, haut droit, bas droit, bas gauche), dans un sens ou dans l'autre pour percer
  function rond(x, y, l, h, r, trou) {
    var a = r[0], b = r[1], c = r[2], d = r[3], X = x + l, Y = y + h, p;
    if (!trou) {
      p = M(x + a[0], y) + L(X - b[0], y) + A(b[0], b[1], 1, X, y + b[1]) + L(X, Y - c[1]) + A(c[0], c[1], 1, X - c[0], Y) + L(x + d[0], Y) + A(d[0], d[1], 1, x, Y - d[1]) + L(x, y + a[1]) + A(a[0], a[1], 1, x + a[0], y);
    } else {
      p = M(x + a[0], y) + A(a[0], a[1], 0, x, y + a[1]) + L(x, Y - d[1]) + A(d[0], d[1], 0, x + d[0], Y) + L(X - c[0], Y) + A(c[0], c[1], 0, X, Y - c[1]) + L(X, y + b[1]) + A(b[0], b[1], 0, X - b[0], y) + L(x + a[0], y);
    }
    return p + 'Z';
  }
  var O0 = [.01, .01];

  // rayons : dehors et dedans, l'épaisseur reste juste dans la courbe
  function rayons(l, h, s, t, k) {
    var R = Math.min(l / 2, h / 2) * (k || .92), Ry = Math.min(R * 1.12, h * .30), r = Math.max(R - s, s * .16), ry = Math.max(Ry - t, t * .20);
    return { R: [R, Ry], r: [r, ry] };
  }
  var D = {
    I: function (l, h, s) { return bloc((l - s) / 2, 0, s, h); },
    L: function (l, h, s, t) { return poly([[0, 0], [s, 0], [s, h - t], [l, h - t], [l, h], [0, h]]); },
    H: function (l, h, s, t) { var y = h * .5 - t * .5; return bloc(0, 0, s, h) + bloc(l - s, 0, s, h) + bloc(s - 1, y, l - 2 * s + 2, t); },
    T: function (l, h, s, t) { return bloc(0, 0, l, t) + bloc((l - s) / 2, t - 1, s, h - t + 1); },
    E: function (l, h, s, t) { var y = h * .485 - t * .5; return poly([[0, 0], [l, 0], [l, t], [s, t], [s, y], [l * .93, y], [l * .93, y + t], [s, y + t], [s, h - t], [l, h - t], [l, h], [0, h]]); },
    F: function (l, h, s, t) { var y = h * .50 - t * .5; return poly([[0, 0], [l, 0], [l, t], [s, t], [s, y], [l * .92, y], [l * .92, y + t], [s, y + t], [s, h], [0, h]]); },
    D: function (l, h, s, t) { var q = rayons(l, h, s, t); return rond(0, 0, l, h, [O0, q.R, q.R, O0]) + rond(s, t, l - 2 * s, h - 2 * t, [O0, q.r, q.r, O0], 1); },
    O: function (l, h, s, t) { var q = rayons(l, h, s, t); return rond(0, 0, l, h, [q.R, q.R, q.R, q.R]) + rond(s, t, l - 2 * s, h - 2 * t, [q.r, q.r, q.r, q.r], 1); },
    U: function (l, h, s, t) {
      var q = rayons(l, h, s, t), R = q.R, r = q.r;
      return M(0, 0) + L(s, 0) + L(s, h - t - r[1]) + A(r[0], r[1], 0, s + r[0], h - t) + L(l - s - r[0], h - t) + A(r[0], r[1], 0, l - s, h - t - r[1]) + L(l - s, 0) + L(l, 0) + L(l, h - R[1]) + A(R[0], R[1], 1, l - R[0], h) + L(R[0], h) + A(R[0], R[1], 1, 0, h - R[1]) + 'Z';
    },
    J: function (l, h, s, t) {
      var q = rayons(l, h, s, t), R = q.R, r = q.r, y = Math.min(h * .665, h - R[1] - .02 * h);
      return M(0, y) + L(s, y) + L(s, h - t - r[1]) + A(r[0], r[1], 0, s + r[0], h - t) + L(l - s - r[0], h - t) + A(r[0], r[1], 0, l - s, h - t - r[1]) + L(l - s, 0) + L(l, 0) + L(l, h - R[1]) + A(R[0], R[1], 1, l - R[0], h) + L(R[0], h) + A(R[0], R[1], 1, 0, h - R[1]) + 'Z';
    },
    C: function (l, h, s, t, g) {
      var q = rayons(l, h, s, t), R = q.R, r = q.r, y = Math.max(h * .335, R[1] + .02 * h), z = h - (g ? 0 : y);
      return M(l, y) + L(l - s, y) + L(l - s, t + r[1]) + A(r[0], r[1], 0, l - s - r[0], t) + L(s + r[0], t) + A(r[0], r[1], 0, s, t + r[1]) + L(s, h - t - r[1]) + A(r[0], r[1], 0, s + r[0], h - t) + L(l - s - r[0], h - t) + A(r[0], r[1], 0, l - s, h - t - r[1]) +
        (g ? L(l - s, h * .5 + t) + L(l * .52, h * .5 + t) + L(l * .52, h * .5) + L(l, h * .5) : L(l - s, z) + L(l, z)) +
        L(l, h - R[1]) + A(R[0], R[1], 1, l - R[0], h) + L(R[0], h) + A(R[0], R[1], 1, 0, h - R[1]) + L(0, R[1]) + A(R[0], R[1], 1, R[0], 0) + L(l - R[0], 0) + A(R[0], R[1], 1, l, R[1]) + 'Z';
    },
    G: function (l, h, s, t) { return D.C(l, h, s, t, 1); },
    S: function (l, h, s, t) {
      var q = rayons(l, h, s, t), R = q.R, r = q.r, e = t * 1.22, v = Math.min(h * .25, (l - s) * 1.0), b = h / 2 - e / 2 - v / 2, c = h / 2 - e / 2 + v / 2, k = v * .62, a = Math.min(Math.max(h * .315, R[1] + .015 * h), c - .13 * h);
      b = Math.max(b, t + r[1]);
      return M(l, a) + L(l - s, a) + L(l - s, t + r[1]) + A(r[0], r[1], 0, l - s - r[0], t) + L(s + r[0], t) + A(r[0], r[1], 0, s, t + r[1]) + L(s, b) + C(s, b + k, l, c - k, l, c) + L(l, h - R[1]) + A(R[0], R[1], 1, l - R[0], h) + L(R[0], h) + A(R[0], R[1], 1, 0, h - R[1]) +
        L(0, h - a) + L(s, h - a) + L(s, h - t - r[1]) + A(r[0], r[1], 0, s + r[0], h - t) + L(l - s - r[0], h - t) + A(r[0], r[1], 0, l - s, h - t - r[1]) + L(l - s, h - b) + C(l - s, h - b - k, 0, h - c + k, 0, h - c) + L(0, R[1]) + A(R[0], R[1], 1, R[0], 0) + L(l - R[0], 0) + A(R[0], R[1], 1, l, R[1]) + 'Z';
    },
    P: function (l, h, s, t, R0) {
      var H = h * (R0 || .575), q = rayons(l, H, s, t, .92);
      return bloc(0, 0, s, h) + rond(0, 0, l, H, [O0, q.R, q.R, O0]) + rond(s, t, l - 2 * s, H - 2 * t, [O0, q.r, q.r, O0], 1);
    },
    R: function (l, h, s, t) {
      var H = h * .555, x = l * .36, u = s * 1.04;
      return D.P(l * .985, h, s, t, .555) + poly([[x, H - t * .9], [x + u, H - t * .9], [l * 1.02, h], [l * 1.02 - u, h]]);
    },
    B: function (l, h, s, t) {
      var m = h * .485, q = rayons(l, m, s, t, .86), w = l * .955;
      return rond(0, 0, w, m + t * .5, [O0, q.R, q.R, O0]) + rond(s, t, w - 2 * s, m - t * 1.5, [O0, q.r, q.r, O0], 1) + rond(0, m - t * .5, l, h - m + t * .5, [O0, q.R, q.R, O0]) + rond(s, m + t * .5, l - 2 * s, h - m - t * 1.5, [O0, q.r, q.r, O0], 1);
    },
    A: function (l, h, s, t) {
      var u = s * .98, a = s * 1.22, X = function (y) { return (1 - y / h) * (l - a) / 2; }, ya = h * (2 * u - a) / (l - a), y1 = h * .665, y2 = y1 + t * .92;
      return poly([[0, h], [X(0), 0], [l - X(0), 0], [l, h], [l - u, h], [l - X(y2) - u, y2], [X(y2) + u, y2], [u, h]]) + (ya < y1 - 2 ? poly([[l / 2, ya], [X(y1) + u, y1], [l - X(y1) - u, y1]]) : '');
    },
    V: function (l, h, s) {
      var u = s * .98, a = s * 1.22, x = (l - a) / 2, ya = h - h * (2 * u - a) / (l - a);
      return poly([[0, 0], [u, 0], [l / 2, ya], [l - u, 0], [l, 0], [l - x, h], [x, h]]);
    },
    N: function (l, h, s) { var u = s * .93, d = s * 1.16; return bloc(0, 0, u, h) + bloc(l - u, 0, u, h) + poly([[0, 0], [d, 0], [l, h], [l - d, h]]); },
    M: function (l, h, s) { var u = s * .92, d = s * 1.0, y = h * .78; return bloc(0, 0, u, h) + bloc(l - u, 0, u, h) + poly([[0, 0], [d, 0], [l / 2, y - d * h / l * .9], [l - d, 0], [l, 0], [l / 2 + d * .42, y], [l / 2 - d * .42, y]]); },
    Y: function (l, h, s) { var u = s * 1.02, m = h * .56; return poly([[0, 0], [u, 0], [l / 2, m - (h * .56) * (2 * u - s) / (l - s) * .98], [l - u, 0], [l, 0], [(l + s) / 2, m], [(l + s) / 2, h], [(l - s) / 2, h], [(l - s) / 2, m]]); },
    Z: function (l, h, s, t) { var d = s * 1.12; return bloc(0, 0, l, t) + bloc(0, h - t, l, t) + poly([[l - d, t - 1], [l, t - 1], [d, h - t + 1], [0, h - t + 1]]); },
    '1': function (l, h, s, t) { var x = (l - s) * .62; return bloc(x, 0, s, h) + poly([[x + 1, 0], [x + 1, h * .20 + t * .2], [0, h * .245 + t * .2], [0, h * .245 - t * .75], [x * .62, h * .10]]); },
    '7': function (l, h, s, t) { return bloc(0, 0, l, t) + poly([[l - s * 1.08, t - 1], [l, t - 1], [l * .30 + s, h], [l * .30, h]]); },
    '4': function (l, h, s, t) { var y = h * .66, x = l * .60; return bloc(x - s * .0, h * .36, s, h * .64) + bloc(0, y, l, t) + poly([[x - s * .12, 0], [x + s * .92, 0], [s * 1.0, y + 1], [0, y + 1]]); },
    '2': function (l, h, s, t) {
      var q = rayons(l, h, s, t), R = q.R, r = q.r, a = Math.max(h * .30, R[1] + .01 * h), y = h * .36, d = s * 1.1;
      return M(0, a) + L(s, a) + L(s, t + r[1]) + A(r[0], r[1], 1, s + r[0], t) + L(l - s - r[0], t) + A(r[0], r[1], 1, l - s, t + r[1]) + L(l - s, y) + C(l - s, y + h * .12, 0, h - t - h * .20, 0, h - t) + L(0, h) + L(l, h) + L(l, h - t) + L(d, h - t) + C(d, h - t - h * .14, l, y + h * .20, l, y) + L(l, R[1]) + A(R[0], R[1], 0, l - R[0], 0) + L(R[0], 0) + A(R[0], R[1], 0, 0, R[1]) + 'Z';
    },
    '3': function (l, h, s, t) {
      var m = h * .485, q = rayons(l, m, s, t, .86), R = q.R, r = q.r, a = h * .285, w = l * .97, z = l * .30;
      return M(0, a) + L(s, a) + L(s, t + r[1]) + A(r[0], r[1], 1, s + r[0], t) + L(w - s - r[0], t) + A(r[0], r[1], 1, w - s, t + r[1]) + L(w - s, m - t * .5 - r[1]) + A(r[0], r[1], 1, w - s - r[0], m - t * .5) + L(z, m - t * .5) + L(z, m + t * .5) + L(l - s - r[0], m + t * .5) + A(r[0], r[1], 1, l - s, m + t * .5 + r[1]) + L(l - s, h - t - r[1]) + A(r[0], r[1], 1, l - s - r[0], h - t) + L(s + r[0], h - t) + A(r[0], r[1], 1, s, h - t - r[1]) + L(s, h - a) + L(0, h - a) + L(0, h - R[1]) + A(R[0], R[1], 0, R[0], h) + L(l - R[0], h) + A(R[0], R[1], 0, l, h - R[1]) + L(l, m + R[1] * .62) + C(l, m + R[1] * .25, l - R[0] * .2, m + t * .06, l - R[0] * .42, m) + C(w - R[0] * .16, m - t * .10, w, m - R[1] * .28, w, m - R[1] * .62) + L(w, R[1]) + A(R[0], R[1], 0, w - R[0], 0) + L(R[0], 0) + A(R[0], R[1], 0, 0, R[1]) + 'Z';
    },
    '5': function (l, h, s, t) {
      var y = h * .375, q = rayons(l, h - y, s, t, .92), R = q.R, r = q.r;
      return poly([[0, 0], [l * .95, 0], [l * .95, t], [s, t], [s, y + t * .6], [0, y + t * .6 + h * .06]]) + M(0, y + t * .55) + L(s * .9, y) + L(l - R[0], y) + A(R[0], R[1], 1, l, y + R[1]) + L(l, h - R[1]) + A(R[0], R[1], 1, l - R[0], h) + L(R[0], h) + A(R[0], R[1], 1, 0, h - R[1]) + L(0, h * .70) + L(s, h * .70) + L(s, h - t - r[1]) + A(r[0], r[1], 0, s + r[0], h - t) + L(l - s - r[0], h - t) + A(r[0], r[1], 0, l - s, h - t - r[1]) + L(l - s, y + t + r[1]) + A(r[0], r[1], 0, l - s - r[0], y + t) + L(0, y + t) + 'Z';
    },
    '6': function (l, h, s, t) {
      var y = h * .40, Q = rayons(l, h, s, t), q = rayons(l, h - y, s, t, .92), a = Math.max(h * .29, Q.R[1] + .01 * h);
      return rond(0, y, l, h - y, [q.R, q.R, q.R, q.R]) + rond(s, y + t, l - 2 * s, h - y - 2 * t, [q.r, q.r, q.r, q.r], 1) + M(l, a) + L(l - s, a) + L(l - s, t + Q.r[1]) + A(Q.r[0], Q.r[1], 0, l - s - Q.r[0], t) + L(s + Q.r[0], t) + A(Q.r[0], Q.r[1], 0, s, t + Q.r[1]) + L(s, h * .72) + L(0, h * .72) + L(0, Q.R[1]) + A(Q.R[0], Q.R[1], 1, Q.R[0], 0) + L(l - Q.R[0], 0) + A(Q.R[0], Q.R[1], 1, l, Q.R[1]) + 'Z';
    },
    '8': function (l, h, s, t) {
      var m = h * .48, q = rayons(l, m, s, t, .88), p = l * .03;
      return rond(p, 0, l - 2 * p, m + t * .5, [q.R, q.R, q.R, q.R]) + rond(p + s, t, l - 2 * p - 2 * s, m - t * 1.5, [q.r, q.r, q.r, q.r], 1) + rond(0, m - t * .5, l, h - m + t * .5, [q.R, q.R, q.R, q.R]) + rond(s, m + t * .5, l - 2 * s, h - m - t * 1.5, [q.r, q.r, q.r, q.r], 1);
    }
  };
  D['0'] = D.O;
  // le 9 est un 6 retourné : on le dessine puis on le tourne d'un demi-tour
  D['9'] = null;

  // chasses : la largeur d'une lettre par rapport aux autres
  var CHASSE = { A: 1.08, B: 1, C: .98, D: 1, E: .84, F: .80, G: 1.02, H: 1.02, I: 0, J: .86, L: .80, M: 1.34, N: 1.06, O: 1.02, P: .96, R: 1.02, S: .97, T: .90, U: 1, V: 1.06, Y: 1.04, Z: .92, '1': .62, '7': .92 };
  var NUE = { 'É': 'E', 'È': 'E', 'Ê': 'E', 'Û': 'U', 'Ô': 'O', 'À': 'A' };
  function accent(c, l, h, s, t) {
    var m = l / 2, y1 = -t * .42, y0 = y1 - t * .92, d = s * .62;
    if (c === 'É') return poly([[m - s * .10, y0], [m + s * .98, y0], [m + s * .16, y1], [m - s * .62, y1]]);
    if (c === 'È' || c === 'À') return poly([[m - s * .98, y0], [m + s * .10, y0], [m + s * .62, y1], [m - s * .16, y1]]);
    if (c === 'Û' || c === 'Ô' || c === 'Ê') return poly([[m - s * .46, y0], [m + s * .46, y0], [m + s * 1.22, y1], [m + s * .42, y1], [m, y1 - t * .42], [m - s * .42, y1], [m - s * 1.22, y1]]);
    return '';
  }
  function lettre(c, l, h, s, t) {
    var b = NUE[c] || c;
    if (!D[b]) return '';
    return D[b](l, h, s, t) + (NUE[c] ? accent(c, l, h, s, t) : '');
  }
  /* Un mot posé sur une largeur : { l, h, s, t, g } -> [{ c, x, l, d }] ; « larg » impose les chasses, « _ » laisse un vide de « vide » pixels */
  function mot(texte, o) {
    var T = Array.from(texte), s = o.s, t = o.t || s * .88, g = o.g, som = 0, fixe = 0, k;
    var w = T.map(function (c, i) {
      if (c === '_') { fixe += o.vide; return -1; }
      var b = NUE[c] || c, q = o.larg ? o.larg[i] : (CHASSE[b] === undefined ? 1 : CHASSE[b]);
      if (b === 'I' && !o.larg) { fixe += s; return 0; }
      som += q; return q;
    });
    k = (o.l - fixe - g * (T.length - 1)) / som;
    var x = 0;
    return T.map(function (c, i) {
      var L = w[i] < 0 ? o.vide : w[i] === 0 ? s : w[i] * k, r = { c: c, x: x, l: L, d: c === '_' ? '' : lettre(c, L, o.h, s, t) };
      x += L + g; return r;
    });
  }
  monde.Lettres = { mot: mot, lettre: lettre, CHASSE: CHASSE };
})(typeof window !== 'undefined' ? window : module.exports);
