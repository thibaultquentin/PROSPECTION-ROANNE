/* La tranche de la fin : une demi-rondelle posée sur sa croûte, que l'on mange par bouchées.
   Et ce qui saute sur la table : des pépins, des copeaux. */
(function () {
'use strict';
var F = window.FRUIT, TAU = Math.PI * 2, H = .19, NT = 150, NR = 9, NZ = 6;
/* les bouchées : des ronds, du milieu vers la croûte [distance au centre, angle, taille] */
var BOUCHES = [[.05, 1.55, .30], [.36, .55, .27], [.36, 2.62, .28], [.40, 1.28, .27], [.41, 1.98, .26], [.62, .10, .25], [.60, 3.02, .25], [.64, .62, .235], [.64, 2.56, .24], [.655, 1.08, .225], [.655, 2.12, .225], [.66, 1.62, .235]];
function creux(n) {                                       /* ce qui reste, à chaque angle : la bouchée la plus profonde */
  var R = new Float32Array(NT + 1), i, k;
  for (i = 0; i <= NT; i++) { var a = i / NT * Math.PI, m = 0; for (k = 0; k < Math.min(n, BOUCHES.length); k++) { var b = BOUCHES[k], d = a - b[1], s = b[0] * Math.sin(d), t = b[2] * (1 + .022 * Math.cos(d * 38 + k)); if ((Math.cos(d) > 0 || b[0] < b[2]) && Math.abs(s) < t) m = Math.max(m, b[0] * Math.cos(d) + Math.sqrt(t * t - s * s)); } R[i] = m; }
  return R;
}
function tranche() {
  var nf = (NT + 1) * (NR + 1), nz = (NT + 1) * (NZ + 1), nv = nf * 2 + nz * 2 + (NZ + 1) * (NR + 1) * 2, m = { P: new Float32Array(nv * 3), N: new Float32Array(nv * 3), A: new Float32Array(nv * 4), I: null, n: -1 }, I = [], v = 0;
  function grille(a, b, envers) { for (var i = 0; i < a; i++) for (var j = 0; j < b; j++) { var c = v + i * (b + 1) + j, q = envers ? [c, c + 1, c + b + 1, c + 1, c + b + 2, c + b + 1] : [c, c + b + 1, c + 1, c + 1, c + b + 1, c + b + 2]; I = I.concat(q); } v += (a + 1) * (b + 1); }
  grille(NT, NR, true); grille(NT, NR, false); grille(NT, NZ, false); grille(NT, NZ, true); grille(NZ, NR, true); grille(NZ, NR, false); m.I = new Uint32Array(I); return m;
}
function mange(m, n) {                                    /* n bouchées déjà prises */
  if (m.n === n) return; m.n = n; m.sale = true; var R = creux(n), P = m.P, A = m.A, v = 0, i, j, f, e = F.especes.pasteque;
  function met(a, r, z, k) {                              /* un point : angle, distance au centre, épaisseur */
    var x = -Math.cos(a) * r, y = -Math.sin(a) * r, l = Math.hypot(x, y, z) || 1e-6, q = F.rayon(e, x / l, y / l, z / l), d = Math.max(0, 1 - l / q);
    P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; A[v * 4] = d; A[v * 4 + 1] = 1; A[v * 4 + 2] = k; A[v * 4 + 3] = a / Math.PI; v++;
  }
  function bord(z, i) { var a = i / NT * Math.PI, r = .97, k; for (k = 0; k < 4; k++) { var l = Math.hypot(r, z), q = F.rayon(e, -Math.cos(a) * r / l, -Math.sin(a) * r / l, z / l); r = Math.sqrt(q * q - z * z); } return r; }
  function dedans(i, z) { return R[i] > .01 ? Math.max(0, R[i] - .055 * (1 - z * z / (H * H))) : 0; }
  var B = []; for (i = 0; i <= NT; i++) B[i] = bord(H, i);
  for (f = 0; f < 2; f++) for (i = 0; i <= NT; i++) for (j = 0; j <= NR; j++) met(i / NT * Math.PI, R[i] + (B[i] - R[i]) * Math.pow(j / NR, .75), f ? -H : H, 30);
  for (i = 0; i <= NT; i++) for (j = 0; j <= NZ; j++) { var z = (j / NZ * 2 - 1) * H; met(i / NT * Math.PI, bord(z, i), z, 20); }
  for (i = 0; i <= NT; i++) for (j = 0; j <= NZ; j++) { z = (j / NZ * 2 - 1) * H; met(i / NT * Math.PI, dedans(i, z), z, 20); }
  for (f = 0; f < 2; f++) for (j = 0; j <= NZ; j++) for (i = 0; i <= NR; i++) { z = (j / NZ * 2 - 1) * H; var r0 = dedans(f ? NT : 0, z); met(f ? Math.PI : 0, r0 + (bord(z, f ? NT : 0) - r0) * i / NR, z, 20); }
  m.N.fill(0); F.normales(P, m.N, m.I, m.I.length, v);
}
/* des petites choses qui sautent : chacune part de A, retombe en B et y reste. forme : { P, I } d'un exemplaire */
function pepin() { return boule(function (x, y, z) { var k = 1 - y * .38; return [x * .021 * k, y * .040, z * .011 * k]; }); }
/* un copeau de gouge : une petite barque, pointue d'un côté, ronde de l'autre, qui se relève aux deux bouts ; dessus la peau blanche, dessous la chair */
function copeau() { return boule(function (x, y, z) { var l = Math.pow(Math.max(0, (1 - y) / 2), .55) * 1.22, k = Math.max(0, 1 - y * y); return [x * .052 * l, y * .088, (z < 0 ? z * .034 * (.35 + .65 * k) : z * .006) + y * y * .034 + x * x * .010]; }); }
function boule(f) { var P = [], I = [], haut = [], i, j; for (j = 0; j <= 7; j++) for (i = 0; i <= 10; i++) { var a = j / 7 * Math.PI, b = i / 10 * TAU, p = f(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); P.push(p[0], p[1], p[2]); haut.push(Math.sin(a) * Math.sin(b) > .02); if (j < 7 && i < 10) { var c = j * 11 + i; I.push(c, c + 1, c + 11, c + 1, c + 12, c + 11); } } return { P: P, I: I, haut: haut }; }
function jets(forme, max, couleurs) {
  var n = forme.P.length / 3, m = { P: new Float32Array(max * n * 3).fill(-99), N: new Float32Array(max * n * 3), C: new Float32Array(max * n * 4), U: new Float32Array(max * n * 3), I: new Uint32Array(max * forme.I.length), travers: [0, 0, 0], L: [] }, i, k;
  for (k = 0; k < max; k++) { for (i = 0; i < forme.I.length; i++) m.I[k * forme.I.length + i] = forme.I[i] + k * n; var c = couleurs[k % couleurs.length]; for (i = 0; i < n; i++) { var t = c.length > 1 ? forme.haut[i] ? c[1] : c[0] : c[0]; m.C.set([t[0], t[1], t[2], 1], (k * n + i) * 4); m.U.set([0, 1, 0], (k * n + i) * 3); } }
  m.lance = function (o) { if (m.L.length < max) m.L.push(o); };
  m.vide = function () { m.L = []; m.P.fill(-99); m.sale = true; };
  m.avance = function (T) {                               /* rend vrai tant que quelque chose bouge */
    var bouge = false; m.L.forEach(function (o, k) {
      if (o.fini) return; var u = (T - o.t0) / o.d; if (u < 0) { bouge = true; return; } if (u >= 1.32) { o.fini = true; u = 1.32; } bouge = true;
      var q = u < 1 ? u : 1, w = u < 1 ? 0 : (u - 1) / .32, p = [o.A[0] + (o.B[0] - o.A[0]) * q, o.A[1] + (o.B[1] - o.A[1]) * q + 4 * o.h * q * (1 - q) + .055 * 4 * w * (1 - w), o.A[2] + (o.B[2] - o.A[2]) * q], reste = Math.max(0, 1 - (q + w * .0)), a = o.rot * reste * reste * 3 + o.rot * reste, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(o.cap), sb = Math.sin(o.cap), i, b = k * n * 3;
      for (i = 0; i < n; i++) { var x = forme.P[i * 3] * o.e, y = forme.P[i * 3 + 1] * o.e, z = forme.P[i * 3 + 2] * o.e, y1 = y * ca - z * sa, z1 = y * sa + z * ca; m.P[b + i * 3] = p[0] + x * cb - y1 * sb; m.P[b + i * 3 + 1] = p[1] + z1; m.P[b + i * 3 + 2] = p[2] - (x * sb + y1 * cb); }
      m.sale = true;
    });
    if (m.sale) { m.N.fill(0); F.normales(m.P, m.N, m.I, m.L.length * forme.I.length, m.L.length * n); } return bouge;
  };
  return m;
}
window.TRANCHE = { tranche: tranche, mange: mange, bouches: BOUCHES, jets: jets, pepin: pepin, copeau: copeau, H: H };
})();
