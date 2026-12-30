/* Les légumes du bouquet, leurs tiges, leurs feuilles et la ficelle qui les tient.
   Sculptés, c'est un bouquet ; entiers, c'est une botte. Ce sont les mêmes tiges et les mêmes feuilles dans les deux cas. */
(function () {
'use strict';
var F = window.FRUIT, E = F.especes, RAD = Math.PI / 180, TAU = Math.PI * 2, norme = F.norme, croix = F.croix, lisse = F.lisse;
function anneaux(L, o) { return L.map(function (x, i) { var a = { t: x[0] * RAD, b: x[1] * RAD, n: x[2], prof: x[3], fond: x[3] * .92, b0: i * 1.27, jeu: .12 }; for (var k in o) a[k] = o[k]; return a; }); }
var ROSE = [[6, .4, 3, .21], [12.5, 3, 4, .24], [20.5, 7.5, 5, .26], [30, 14, 6, .27], [41, 22.5, 7, .265], [53.5, 33, 8, .24], [66, 45, 9, .19], [76.5, 58, 10, .11]],
  ROND = { large: 1.30, rond: .42, pointe: .07, creux: .055, tors: .17, roule: .040, ep: .020, pente: 1.2 };
/* betterave rouge, jaune et de Chioggia : la même rose, trois couleurs */
E.betterave = {
  forme: { a: 1, b: 1, c: 1, n: 2.05, h: .86, bout: .30, fin: .10 }, am: 84 * RAD, graine: 21, cl: 512, fin: 84, fins: [31, 13], affleure: .016, anneaux: anneaux(ROSE, ROND),
  chair: [['#8f1244', .004, .012], ['#a3164f', .03, .05], ['#7c0c3a', .065, .085], ['#981348', .10, .12], ['#5f0829', .15, .20]],
  sang: [.20, .02, .07], travers: [1, .16, .34], grain: [.10, .10], fort: .5, ride: .06, bosse: 2.2, ru: [.46, .27], peau: ['legumes', 0, 5], tige: [0, 1, 0], racine: { l: 1.25, r: .105, plie: .42 }, tigeC: [.10, .022, .035, .16, .06, .045]
};
E.jaune = {
  forme: { a: .98, b: 1.02, c: .98, n: 2.05, h: .88, bout: .34, fin: .11 }, am: 84 * RAD, graine: 33, cl: 512, fin: 84, fins: [31, 13], affleure: .016, anneaux: anneaux(ROSE, ROND),
  chair: [['#f7a91c', .004, .012], ['#fbc23a', .03, .05], ['#f09a12', .065, .085], ['#fab52c', .10, .12], ['#e58607', .15, .20]],
  sang: [.26, .13, .01], travers: [1, .62, .10], grain: [.08, .10], fort: .5, ride: .06, bosse: 1.6, ru: [.46, .30], peau: ['legumes', 2, 5], tige: [0, 1, 0], racine: { l: 1.15, r: .10, plie: -.36 }, tigeC: [.52, .24, .05, .42, .20, .08]
};
E.chioggia = {
  forme: { a: 1.03, b: .94, c: 1.03, n: 2.05, h: .80, bout: .30, fin: .09 }, am: 84 * RAD, graine: 47, cl: 512, fin: 84, fins: [31, 13], affleure: .012, anneaux: anneaux(ROSE, ROND),
  chair: [['#ee6d8c', .004, .010], ['#fbeceb', .030, .038], ['#e8527a', .062, .070], ['#fbeeed', .098, .106], ['#e2406c', .142, .152]],
  sang: [.24, .08, .09], travers: [1, .50, .54], grain: [.06, .08], fort: .4, ride: .06, bosse: 1.6, ru: [.44, .30], peau: ['legumes', 3, 5], tige: [0, 1, 0], racine: { l: 1.2, r: .10, plie: .30 }, tigeC: [.34, .06, .10, .30, .12, .11]
};
/* navet : un chrysanthème blanc dont chaque pétale garde un filet de peau violette */
E.navet = {
  forme: { a: 1.06, b: .92, c: 1.06, n: 2.1, h: .80, bout: .22, fin: .08 }, am: 84 * RAD, graine: 8, cl: 512, fin: 84, fins: [17, 13], affleure: .0040,
  anneaux: anneaux([[5, .4, 5, .15], [10.5, 2.6, 8, .16], [17.5, 6.5, 11, .165], [26, 12, 14, .165], [36, 19, 17, .16], [47, 28.5, 20, .15], [59, 39, 23, .13], [71, 50, 26, .10]], { large: 1.10, rond: .62, pointe: .02, creux: .050, tors: .03, roule: -.004, ep: .018, pente: 1.35 }),
  chair: [['#eddbe6', .0050, .0085], ['#faf7ee', .009, .018], ['#f7f3e6', .05, .09], ['#f3eedd', .10, .14], ['#ece6cf', .15, .20]],
  sang: [.15, .14, .12], travers: [.95, .92, .80], grain: [.03, .05], fort: .3, ride: .05, bosse: .5, ru: [.30, .30], peau: ['legumes', 1, 5], tige: [0, 1, 0], racine: { l: 1.05, r: .085, plie: -.34 }, tigeC: [.62, .56, .42, .50, .42, .28]
};
E.radis = {
  forme: { a: .96, b: 1.08, c: .96, n: 2.05, h: .94, bout: .34, fin: .13 }, am: 84 * RAD, graine: 60, cl: 512, fin: 60, fins: [21, 11], affleure: .0040,
  anneaux: anneaux([[13, .6, 4, .22], [29, 8, 6, .23], [50, 21, 7, .20], [74, 40, 9, .13]], { large: 1.12, rond: .52, pointe: .03, creux: .045, tors: .05, roule: -.004, ep: .026, pente: 1.4 }),
  chair: [['#f7c4cc', .0060, .0100], ['#fffaf4', .011, .024], ['#fdf6ee', .06, .10], ['#fbf2e8', .12, .15], ['#f8ecdf', .18, .22]],
  sang: [.17, .13, .12], travers: [1, .86, .80], grain: [.03, .05], fort: .3, ride: .04, ru: [.22, .28], peau: ['legumes', 4, 5], tige: [0, 1, 0], racine: { l: 1.5, r: .07, plie: .40 }, tigeC: [.70, .40, .36, .62, .50, .40]
};

/* ------------------------------------------------------------------ tiges, feuilles et ficelle, en une seule fois, dans le repère de la scène */
function maille() { return { p: [], n: [], c: [], u: [], i: [] }; }
function finit(m, o) { var r = { P: new Float32Array(m.p), N: new Float32Array(m.p.length), C: new Float32Array(m.c), U: new Float32Array(m.u), I: new Uint32Array(m.i) }; F.normales(r.P, r.N, r.I, r.I.length, r.P.length / 3); for (var k in o) r[k] = o[k]; return r; }
function courbe(A, B, C, D, t) { var u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t; return [a * A[0] + b * B[0] + c * C[0] + d * D[0], a * A[1] + b * B[1] + c * C[1] + d * D[1], a * A[2] + b * B[2] + c * C[2] + d * D[2]]; }
function va(a, b, k) { return [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k]; }
function dif(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
/* un tuyau le long d'une ligne ; r(t) : son rayon, plat : écrasement, col(t) : sa couleur */
function tuyau(m, L, r, plat, col, torsade) {
  var n = L.length, na = 9, i, j, v0 = m.p.length / 3, h = [0, 1, 0], long = 0;
  for (j = 0; j < n; j++) {
    var t = j / (n - 1), d = norme(dif(L[Math.min(n - 1, j + 1)], L[Math.max(0, j - 1)])), x = norme(croix(h, d)), y = croix(d, x), R = r(t), c = col(t); h = y; if (j) long += Math.hypot.apply(0, dif(L[j], L[j - 1]));
    for (i = 0; i <= na; i++) { var a = i / na * TAU, p = va(va(L[j], x, Math.cos(a) * R), y, Math.sin(a) * R * plat); m.p.push(p[0], p[1], p[2]); m.c.push(c[0], c[1], c[2], c[3] == null ? 1 : c[3]); m.u.push(torsade ? (long * torsade + a) / 42 : t, 1, torsade ? 2 : 0); if (j < n - 1 && i < na) { var q = v0 + j * (na + 1) + i; m.i.push(q, q + 1, q + na + 1, q + 1, q + na + 2, q + na + 1); } }
  }
}
/* une feuille : elle suit une ligne, se plie sur sa nervure et ondule au bord */
function feuille(m, L, W, col, h, forme, sorte) {
  var nl = L.length, nw = 17, i, j, v0 = m.p.length / 3, ph = h() * 6, ph2 = h() * 6, g = h();
  for (j = 0; j < nl; j++) {
    var s = j / (nl - 1), d = norme(dif(L[Math.min(nl - 1, j + 1)], L[Math.max(0, j - 1)])), x = norme(croix([0, 1, 0], d)), y = croix(d, x), w = W * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(.999, s + .012), forme.a)), forme.b);
    for (i = 0; i <= nw; i++) {
      var u = i / nw * 2 - 1, k = Math.abs(u), ond = (Math.sin(s * forme.o + ph + (u > 0 ? 1.7 : 0)) * .10 + Math.sin(s * forme.o * 2.3 + ph2) * .05) * k * k * W * 1.5 * lisse(0, .12, s), dent = 1 + forme.d * Math.sin(s * 46 + ph) * lisse(.7, 1, k),
        p = va(va(L[j], x, u * w * dent), y, (k * .20 - k * k * .16) * w + ond); p[1] = Math.max(p[1], .012 + .008 * k); m.p.push(p[0], p[1], p[2]);
      var c = col, o = .86 + .22 * Math.sin(s * 5 + ph + u * 2) * .5; m.c.push(c[0] * o, c[1] * o, c[2] * o, g); m.u.push(s, u, 1 + sorte * .1);
      if (j < nl - 1 && i < nw) { var q = v0 + j * (nw + 1) + i; m.i.push(q, q + nw + 1, q + 1, q + 1, q + nw + 1, q + nw + 2); }
    }
  }
}
var SORTES = {
  rouge: { tige: ['#b01c50', '#8a1440'], feuille: ['#2c5423', '#3f6b2c', '#355f2a'], nerf: '#a01c4c', W: .40, l: 1.9, a: .62, b: .72, o: 16, d: .02, r: .050, n: 5 },
  jaune: { tige: ['#eda62a', '#dcb24a'], feuille: ['#4f8a30', '#5f9a3a'], nerf: '#e6c45a', W: .37, l: 1.75, a: .62, b: .72, o: 15, d: .02, r: .046, n: 5 },
  vert: { tige: ['#d9e3b4', '#a9c776'], feuille: ['#5e9638', '#74aa48', '#4f8733'], nerf: '#cfe0a0', W: .30, l: 1.65, a: .78, b: .62, o: 22, d: .13, r: .036, n: 5 }
};
/* L : les légumes [{ e, p : place, r : taille, y : vers la ficelle, sorte }], lien : le centre de la ficelle */
function botte(L, lien) {
  var h = F.hasard(12), T0 = maille(), M = maille(), K = Object.keys(SORTES), FE = [], i;
  L.forEach(function (o) {
    var S = SORTES[o.sorte], j, petit = o.r < .4, haut = F.rayon(E[o.e], 0, 1, 0) * o.r, nb = petit ? 3 : S.n, x = norme(croix(o.y, [0, 1, 0])), z = croix(x, o.y);
    for (j = 0; j < nb; j++) {
      var a = j / nb * TAU + h(), q = o.r * .13, A = va(va(va(o.p, o.y, haut * .955), x, Math.cos(a) * q), z, Math.sin(a) * q), b = h() * TAU, R = Math.sqrt(h()) * .19, T = [lien[0] + Math.cos(b) * R * 1.35, Math.max(.05, lien[1] + Math.sin(b) * R), lien[2] + (h() - .5) * .1],
        D = Math.hypot.apply(0, dif(T, A)), fan = (T[0] - lien[0]) * 1.2 + (h() - .5) * .5 + o.p[0] * -.10, dir = norme([fan, 0, 1]), B = va(va(A, o.y, D * .42), [Math.cos(a) * .5, 0, 0], q), C = va(T, norme([fan * .35, -.05, 1]), -D * .36), r = S.r * (petit ? .55 : 1) * (.85 + h() * .3), P = [], c;
      for (i = 0; i <= 22; i++) { c = courbe(A, B, C, T, i / 22); c[1] = Math.max(c[1], r * .8); P.push(c); }
      for (i = 1; i <= 7; i++) { c = va(T, dir, i / 7 * .75); c[1] = T[1] * (1 - i / 7 * .35); P.push(c); }
      var c0 = F.lin(S.tige[0]), c1 = F.lin(S.tige[1]); (function (r, c0, c1) { tuyau(T0, P, function (t) { return r * (1.25 - .45 * t); }, .72, function (t) { return [0, 1, 2].map(function (i) { return c0[i] + (c1[i] - c0[i]) * t; }).concat(.55 + .45 * lisse(0, .12, t)); }); })(r, c0, c1);
      if (j < (petit || o.e === 'navet' ? 1 : 2)) FE.push({ S: S, sorte: K.indexOf(o.sorte), petit: petit });
    }
  });
  /* les feuilles s'ouvrent en éventail sous la ficelle, celles du bord dessous, celles du milieu dessus */
  FE.forEach(function (f, i) { f.x = h(); }); FE.sort(function (a, b) { return a.x - b.x; });
  FE.map(function (f, i) { f.a = ((i + .5) / FE.length - .5) * 1.9 + (h() - .5) * .14; return f; }).sort(function (a, b) { return Math.abs(b.a) - Math.abs(a.a); }).forEach(function (f, k) {
    var S = f.S, u = [Math.sin(f.a * .62), 0, Math.cos(f.a * .62)], v = [Math.sin(f.a), 0, Math.cos(f.a)], y = .08 + k * .030, l = S.l * (f.petit ? .70 : 1) * (.88 + h() * .28), A = [lien[0] + Math.sin(f.a) * .24, y + .10, lien[2] + .30 + (1 - Math.cos(f.a)) * -.1], Q = [], vrille = (h() - .5) * .5;
    var B = va(A, u, l * .3), C = va(va(A, u, l * .5), v, l * .2), D = va(va(A, u, l * .45), norme([v[0] + vrille * v[2], 0, v[2] - vrille * v[0]]), l * .55); B[1] = y + .24 + h() * .08; C[1] = y + .20 + h() * .10; D[1] = y * .5 + .03;
    for (i = 0; i <= 34; i++) Q.push(courbe(A, B, C, D, i / 34));
    feuille(M, Q, S.W * (f.petit ? .74 : 1.06) * (.88 + h() * .28), F.lin(S.feuille[Math.floor(h() * S.feuille.length)]), h, S, f.sorte);
  });
  /* la ficelle : quatre tours et un noeud */
  var f = maille(), C = F.lin('#e6d6ae'), t, i, l1 = [], tour = 4.15, col = function () { return C; };
  for (i = 0; i <= 150; i++) { t = i / 150; var a = t * tour * TAU + 1.2; l1.push([lien[0] + Math.cos(a) * .315, Math.max(.02, lien[1] + Math.sin(a) * .235), lien[2] - .085 + t * .17 + Math.sin(a * 3) * .006]); }
  tuyau(f, l1, function () { return .023; }, 1, col, 60);
  var N = [lien[0] + .02, lien[1] + .255, lien[2]];
  [[[-.42, .16, -.34], [-.62, .06, .12]], [[.40, .18, -.30], [.60, .05, .20]]].forEach(function (b) { var l = []; for (i = 0; i <= 40; i++) l.push(courbe(N, va(N, b[0], 1), va(N, b[1], 1), N, i / 40)); tuyau(f, l, function () { return .021; }, 1, col, 60); });
  [[[-.16, .08, .16], [-.30, -.06, .40], [-.20, -.14, .62]], [[.18, .06, .14], [.26, -.10, .34], [.46, -.16, .50]]].forEach(function (b) { var l = []; for (i = 0; i <= 30; i++) l.push(courbe(N, va(N, b[0], 1), va(N, b[1], 1), va(N, b[2], 1), i / 30)); tuyau(f, l, function () { return .021; }, 1, col, 60); });
  var noeud = []; for (i = 0; i <= 24; i++) { t = i / 24 * TAU; noeud.push([N[0] + Math.cos(t) * .034, N[1] + .012 + Math.sin(t * 2) * .012, N[2] + Math.sin(t) * .040]); } tuyau(f, noeud, function () { return .026; }, 1, col, 60);
  var ner = []; K.forEach(function (k) { ner = ner.concat(F.lin(SORTES[k].nerf)); });
  return [finit(M, { couches: true, nerf: new Float32Array(ner), travers: [.50, .78, .20] }), finit(T0, {}), finit(f, {})];
}
/* la composition : qui est où dans la botte. La fleur regarde vers nous, la tête vers la ficelle. */
var LIEN = [0, .27, 1.62], PLACES = [
  ['navet', -.60, .30, .57, 'vert'], ['betterave', .50, .22, .66, 'rouge'], ['jaune', -1.36, -.62, .60, 'jaune'], ['chioggia', -.10, -.72, .67, 'rouge', .16], ['navet', 1.28, -.66, .58, 'vert'],
  ['betterave', -.80, -1.72, .62, 'rouge'], ['jaune', .62, -1.78, .59, 'jaune'], ['radis', -1.42, .34, .27, 'vert'], ['radis', 1.36, .30, .29, 'vert'], ['radis', 1.72, -1.52, .27, 'vert'], ['radis', -1.86, -1.44, .26, 'vert']];
function compose() {
  var L = PLACES.map(function (q) {
    var p = [q[1], q[3] * .97 + (q[5] || 0), q[2]], y = norme([LIEN[0] - p[0], -.05, LIEN[2] + .3 - p[2]]), dehors = norme([p[0], 0, p[2] + .75]), k = Math.min(1, Math.hypot(p[0], p[2] + .75) / 1.6) * .42;
    return { e: q[0], p: p, r: q[3], y: y, z: [dehors[0] * k, 1, dehors[2] * k + .22], sorte: q[4], m: F.repere(y, [dehors[0] * k, 1, dehors[2] * k + .22], p, q[3]) };
  });
  return { L: L, mailles: botte(L, LIEN) };
}
window.JARDIN = { compose: compose, tuyau: tuyau, maille: maille, finit: finit, courbe: courbe, anneaux: anneaux };
})();
