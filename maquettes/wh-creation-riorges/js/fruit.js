/* Un fruit que l'on taille, en direct.

   Le fruit est un volume plein : sa couleur ne dépend que d'une chose, la profondeur sous la peau.
   Rien n'est peint et rien n'est posé dessus. On creuse, et les pétales, qui étaient déjà là, apparaissent.

   Repère d'un objet : la fleur regarde vers +z, y monte ; le rayon d'une pastèque vaut 1 (12 cm environ). */
(function () {
'use strict';
var PI = Math.PI, TAU = PI * 2, RAD = PI / 180;

/* ------------------------------------------------------------------ outils */
function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
function lisse(a, b, x) { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
function mele(a, b, k) { return a + (b - a) * k; }
function hasard(g) { var s = g * 7919 + 17 | 0; return function () { s = Math.imul(s ^ s >>> 15, 2246822519) + 0x9e3779b9 | 0; var x = Math.imul(s ^ s >>> 13, 3266489917); return ((x ^ x >>> 16) >>> 0) / 4294967296; }; }
function lin(h) { return [1, 3, 5].map(function (i) { var c = parseInt(h.substr(i, 2), 16) / 255; return c > .04045 ? Math.pow((c + .055) / 1.055, 2.4) : c / 12.92; }); }
function norme(v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
function croix(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function point(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
/* matrices 4 x 4, rangées par colonnes */
function m4(a, b) { var r = new Float32Array(16), i, j; for (j = 0; j < 4; j++) for (i = 0; i < 4; i++) r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return r; }
function pose(rx, ry, rz, t, e) {                         /* tourne autour de z, puis de x, puis de y ; grossit ; déplace */
  var a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), f = Math.cos(rz), g = Math.sin(rz); e = e || 1; t = t || [0, 0, 0];
  return new Float32Array([e * (c * f + d * b * g), e * a * g, e * (-d * f + c * b * g), 0, e * (-c * g + d * b * f), e * a * f, e * (d * g + c * b * f), 0, e * d * a, e * -b, e * c * a, 0, t[0], t[1], t[2], 1]);
}

/* ------------------------------------------------------------------ les formes */
function rayon(F, x, y, z) {                               /* du centre à la peau, dans cette direction */
  var f = F.forme, n = f.n || 2, r = Math.pow(Math.pow(Math.abs(x / f.a), n) + Math.pow(Math.abs(y / (y > 0 && f.h ? f.h : f.b)), n) + Math.pow(Math.abs(z / f.c), n), -1 / n);
  if (f.bout) r *= 1 + f.bout * Math.exp(-(1 + y) / f.fin);
  if (f.cotes) { var q = Math.hypot(x, z), t = Math.atan2(x, z) * f.cotes; r *= 1 - f.creux * lisse(.05, .5, q) * Math.pow(.5 - .5 * Math.cos(t + PI), 3) - f.nombril * Math.pow(Math.abs(y), 14); }
  if (f.lobes) r *= 1 + f.lobes * Math.cos(3 * Math.atan2(x, z) + 1) * (1 - y * y);
  return r;
}
function normalePeau(F, x, y, z) {
  var e = .004, r = rayon(F, x, y, z), u = Math.abs(y) < .9 ? norme(croix([0, 1, 0], [x, y, z])) : norme(croix([1, 0, 0], [x, y, z])), v = croix([x, y, z], u);
  function p(a, b) { var d = norme([x + u[0] * a + v[0] * b, y + u[1] * a + v[1] * b, z + u[2] * a + v[2] * b]), q = rayon(F, d[0], d[1], d[2]); return [d[0] * q, d[1] * q, d[2] * q]; }
  var a = p(e, 0), b = p(-e, 0), c = p(0, e), d = p(0, -e);
  return norme(croix([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]));
}

/* ------------------------------------------------------------------ la coupe : à chaque endroit, jusqu'où l'on creuse et quand
   a : écart avec l'axe de la fleur, b : tour autour de cet axe */
function plans(F) {                                       /* les tranches de peau : chacune est un plan, donc un rond de couleurs */
  var L = [], p = F.pelure; if (!p) return L;
  L.push({ n: [0, 0, 1], h: p.h0, t: 0 });
  [[p.a, p.n, p.h1, p.b]].concat(p.suite || []).forEach(function (r) { for (var i = 0; i < r[1]; i++) { var b = (i + .5) / r[1] * TAU + r[3], a = r[0]; L.push({ n: [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], h: r[2], t: L.length }); } });
  return L;
}
function enveloppe(F) {                                   /* le bout des pétales affleure la chair épluchée */
  var L = plans(F), E = [], i, j, a, b;
  for (i = 0; i <= 90; i++) { a = i * RAD; var m = 0; for (j = 0; j < 48; j++) { b = j / 48 * TAU; var d = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], r = rayon(F, d[0], d[1], d[2]);
    L.forEach(function (p) { var c = point(d, p.n); if (c > .05) m = Math.max(m, 1 - p.h / (c * r)); }); } E[i] = m; }
  for (j = 0; j < 3; j++) E = E.map(function (x, i) { return i ? (E[i - 1] + x * 2 + (E[i + 1] == null ? x : E[i + 1])) / 4 : (x + E[1]) / 2; });
  return function (a) { a = borne(a / RAD, 0, 89.99); var i = Math.floor(a); return mele(E[i], E[i + 1], a - i) + (F.affleure || .006); };
}
function coupe(F) {
  var CL = F.cl || 1024, CH = CL / 2, D = new Float32Array(CL * CH * 2), E = F.E, R = F.anneaux, K = R.length, i, j, k, am = F.am, fe = F.feuilles, dern = R[K - 1].t;
  for (j = 0; j < CH; j++) {
    var a = (j + .5) / CH * am;
    for (k = 0; k < K && a > R[k].t; k++);
    for (i = 0; i < CL; i++) {
      var b = (i + .5) / CL * TAU, o = (j * CL + i) * 2;
      if (k < K) { var n = R[k].n; D[o] = E(a) + (k === K - 1 ? mele(R[k].fond * 1.1, .030, lisse(R[k - 1].t, R[k].t, a)) : R[k].fond); D[o + 1] = k + Math.floor(((b - R[k].b0) / TAU * n % n + n) % n) / n; }
      else if (fe) { D[o] = couronne(fe, a, b); D[o + 1] = K + Math.floor((b / TAU * fe.n + 100) % fe.n) / fe.n + .5 / fe.n; }
    }
  }
  return D;
}
/* autour de la fleur, la peau est creusée jusqu'au blanc ; seules les feuilles restent. Le bord est taillé en biseau, puis un filet en fait le tour */
function couronne(fe, a, b) {
  var bord = fe.bord + fe.vague * Math.cos(fe.n * (b - fe.b0) + PI), d = fe.fond * lisse(bord, bord - 5.5 * RAD, a);
  return Math.max(d, .014 * (1 - lisse(.25 * RAD, .75 * RAD, Math.abs(a - bord - 2.3 * RAD))));
}

/* ------------------------------------------------------------------ les pétales : des lames minces, déjà dans le fruit */
var NU = 25, NV = 12, DENTS = 7, FU = 9, FV = DENTS * 4 + 1;
function lames(F) {
  var R = F.anneaux, L = [], h = hasard(F.graine || 3), fe = F.feuilles, j, q;
  R.forEach(function (r, k) { for (j = 0; j < r.n; j++) L.push({ r: r, k: k, nu: F.fins ? F.fins[0] : k < 2 ? 65 : k < 4 ? 41 : NU, nv: F.fins ? F.fins[1] : k < 2 ? 22 : k < 4 ? 16 : NV, b: r.b0 + (j + .5 + (h() - .5) * r.jeu) / r.n * TAU, t: r.t * (1 + (h() - .5) * .04), d: (h() - .5) * .004, v: (h() - .5) * .35, o: (h() - .5) * 2 }); });
  if (fe) for (q = 1; q >= 0; q--) for (j = 0; j < fe.n; j++) L.push({ f: true, k: 50 + q, nu: FU, nv: FV, b: fe.b0 + (j + (q ? .5 : 0)) / fe.n * TAU, a0: fe.a0, t: (q ? fe.t1 : fe.t0) * (1 + (h() - .5) * .02), d: q ? .006 : .0016, v: (h() - .5) * .10, w: q ? .80 : 1, o: (h() - .5) * 1.4 * RAD });
  return L;
}
function coupelle(F, l, u, w) {                           /* un pétale est une coupe creusée au couteau : tout son bord affleure */
  var r = l.r, bord = 1 - r.rond * (1 - Math.sqrt(Math.max(0, 1 - u * u))) + r.pointe * Math.exp(-u * u / .03) + .012 * Math.sin(u * 7 + l.o * 9), s = w * bord,
    large = mele(.56, 1, lisse(0, .55, s)), a = r.b + (l.t - r.b) * s, b = l.b + (u * large + l.v * s * s * .5) * PI / r.n * r.large,
    d = F.E(l.t * bord) + l.d + r.prof * (1 - Math.pow(w, r.pente || 1.7)) + r.creux * (1 - u * u) * Math.sin(PI * w) * w + r.tors * lisse(.30, 1, u) * lisse(.15, .7, w) + r.roule * Math.pow(lisse(.74, 1, w), 1.6);
  return [a, b, Math.max(.0012, d)];
}
function petales(F) {
  var L = lames(F), k, j, i, q, f;
  var nv = 0, nt = 0; L.forEach(function (l) { nv += l.nu * l.nv * 2; nt += (l.nu - 1) * (l.nv - 1) * 12; });
  var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv * 4), I = new Uint32Array(nt), v = 0, ni = 0;
  function petale(l, i, q) { var u = Math.sin((i / (l.nu - 1) - .5) * PI), w = Math.pow(q / (l.nv - 1), .8), c = coupelle(F, l, u, w); return [c[0], c[1], c[2], w, u, l.r.ep * (1 - Math.pow(Math.abs(u), 5)) * (1 - Math.pow(w, 6))]; }
  function feuille(l, i, q) {                             /* une feuille garde sa peau ; ses dents penchent vers la pointe */
    var u = i / (FU - 1) * 2 - 1, c = q === FV - 1 ? DENTS : Math.floor(q / 4), e = q === FV - 1 ? 0 : [0, .4, .8, .985][q % 4], s = (c + e) / DENTS, lg = l.t - l.a0,
      W = .335 * l.w * Math.pow(Math.max(0, Math.sin(PI * Math.pow(s, .82))), .82) * (1 + .20 * (e - .45) * lisse(0, .25, s)), x = u * W, a = l.a0 + lg * (s - Math.abs(x) * .10), b = l.b + (x + l.v * s * s) * lg / Math.sin(a);
    return [a, b, l.d + .0016 * (1 - Math.abs(u)) + .128 * (1 - lisse(46.2 * RAD + l.o, 50.2 * RAD + l.o, a)), s, x, .034 * (1 - Math.pow(Math.abs(u), 8)) * (1 - Math.pow(s, 14))];
  }
  function met(o, a, b, d) { var x = Math.sin(a) * Math.cos(b), y = Math.sin(a) * Math.sin(b), z = Math.cos(a), r = rayon(F, x, y, z) * (1 - d); P[o] = x * r; P[o + 1] = y * r; P[o + 2] = z * r; }
  L.forEach(function (l) {
    var v0 = v, n = l.nu * l.nv;
    for (f = 0; f < 2; f++) for (q = 0; q < l.nv; q++) for (i = 0; i < l.nu; i++, v++) {
      var p = l.f ? feuille(l, i, q) : petale(l, i, q), e = f ? p[5] : 0;
      met(v * 3, p[0] + (l.f ? 0 : e * .7), p[1], p[2] + e * (l.f ? 1 : .7));
      A[v * 4] = p[2] + e; A[v * 4 + 1] = p[3]; A[v * 4 + 2] = l.k + (f ? .5 : 0); A[v * 4 + 3] = p[4];
    }
    for (f = 0; f < 2; f++) for (q = 0; q < l.nv - 1; q++) for (i = 0; i < l.nu - 1; i++) {
      var c = v0 + f * n + q * l.nu + i, t = f ? [c, c + 1, c + l.nu + 1, c, c + l.nu + 1, c + l.nu] : [c, c + l.nu + 1, c + 1, c, c + l.nu, c + l.nu + 1]; for (var z = 0; z < 6; z++) I[ni++] = t[z];
    }
  });
  normales(P, N, I, ni, nv);
  return { P: P, N: N, A: A, I: I, n: ni, nv: nv, petales: L.length };
}
function normales(P, N, I, ni, nv) {                      /* chaque face à part, pour que le bord reste une arête */
  for (var i = 0; i < ni; i += 3) {
    var a = I[i] * 3, b = I[i + 1] * 3, g = I[i + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[g] - P[a], y2 = P[g + 1] - P[a + 1], z2 = P[g + 2] - P[a + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2;
    for (var k = 0; k < 3; k++) { var o = k ? k > 1 ? g : b : a; N[o] += nx; N[o + 1] += ny; N[o + 2] += nz; }
  }
  for (i = 0; i < nv; i++) { var l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
}

/* ------------------------------------------------------------------ ce que le couteau enlève : des tranches de peau, puis un copeau par pétale
   Chaque morceau est décrit là où il était dans le fruit ; il a donc les bonnes couleurs, et il part de sa vraie place. */
function lentille(F, nu, nv, ou) {                        /* deux faces qui se rejoignent au bord ; ou(u, v, face) rend un point */
  var n = (nu + 1) * (nv + 1), P = new Float32Array(n * 6), N = new Float32Array(n * 6), A = new Float32Array(n * 8), I = [], f, i, j, v = 0;
  for (f = 0; f < 2; f++) for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++, v++) { var p = ou(i / nu, j / nv, f), l = Math.hypot(p[0], p[1], p[2]); P.set(p, v * 3); A[v * 4] = Math.max(0, 1 - l / rayon(F, p[0] / l, p[1] / l, p[2] / l)); A[v * 4 + 1] = 1; A[v * 4 + 2] = 20; }
  for (f = 0; f < 2; f++) for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var c = f * n + j * (nu + 1) + i, t = f ? [c, c + nu + 2, c + 1, c, c + nu + 1, c + nu + 2] : [c, c + 1, c + nu + 2, c, c + nu + 2, c + nu + 1]; I = I.concat(t); }
  normales(P, N, I, I.length, n * 2);
  for (i = 0; i < n * 2; i++) { var o = i * 3, d = P[o] * N[o] + P[o + 1] * N[o + 1] + P[o + 2] * N[o + 2]; if (d < 0 !== i >= n) { N[o] = -N[o]; N[o + 1] = -N[o + 1]; N[o + 2] = -N[o + 2]; } }   /* la première face regarde dehors, l'autre dedans */
  return { P: P, N: N, A: A, I: I, nv: n * 2 };
}
function direction(a, b) { return [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]; }
function morceaux(F) {
  var L = plans(F), M = [], h = hasard(77), K = F.anneaux.length, fe = F.feuilles;
  L.forEach(function (p, q) {
    var n = p.n, x = norme(croix([0, 1, 0], n)), y = croix(n, x), bords = [], NF = 44;
    function dir(t, f) { var s = Math.sin(t), c = Math.cos(t), k = Math.cos(f) * s, m = Math.sin(f) * s; return [n[0] * c + x[0] * k + y[0] * m, n[1] * c + x[1] * k + y[1] * m, n[2] * c + x[2] * k + y[2] * m]; }
    function dehors(d) { var r = rayon(F, d[0], d[1], d[2]); for (var k = 0; k < q; k++) { var c = point(d, L[k].n); if (c > .05) r = Math.min(r, L[k].h / c); } return r; }
    for (var i = 0; i <= NF; i++) { var a = 0, b = 1.1, f = i / NF * TAU; for (var k = 0; k < 22; k++) { var m = (a + b) / 2, d = dir(m, f); if (dehors(d) > p.h / point(d, n)) a = m; else b = m; } bords.push(a); }
    var g = lentille(F, NF, 9, function (u, v, face) { var i = Math.round(u * NF), d = dir(bords[i] * Math.pow(v, .8), u * TAU), r = face ? Math.min(dehors(d), p.h / point(d, n)) : dehors(d); return [d[0] * r, d[1] * r, d[2] * r]; });
    g.genre = 0; g.rang = q; g.dir = n; M.push(g);
  });
  lames(F).forEach(function (l, j) {
    if (l.f || l.k < 1 || (l.k > 3 && j % 2)) return;
    var g = lentille(F, 10, 6, function (u, v, face) { u = Math.sin((u - .5) * PI) * .92; var c = coupelle(F, l, u, .28 + .72 * v), e = F.E(c[0]) + .003, d = face ? Math.min(Math.max(c[2] - .004, e), e + .085) : e, q = direction(c[0], c[1]), r = rayon(F, q[0], q[1], q[2]) * (1 - d); return [q[0] * r, q[1] * r, q[2] * r]; });
    g.genre = 1; g.rang = l.k + ((l.b - l.r.b0) / TAU % 1 + 1) % 1; g.dir = direction(l.t * .85, l.b); M.push(g);
  });
  if (fe) for (var j = 0; j < fe.n; j++) (function (j) {
    var b0 = fe.b0 + (j + .25 + (j % 2 ? .5 : 0)) / fe.n * TAU, a0 = 62 * RAD, da = 6.5 * RAD, db = 5.5 * RAD / Math.sin(a0);
    var g = lentille(F, 12, 5, function (u, v, face) { var f = u * TAU, q = direction(a0 + da * v * Math.cos(f), b0 + db * v * Math.sin(f) * (1 + .35 * Math.cos(f))), d = face ? .058 * (1 - Math.pow(v, 2.4)) : 0, r = rayon(F, q[0], q[1], q[2]) * (1 - d); return [q[0] * r, q[1] * r, q[2] * r]; });
    g.genre = 2; g.rang = K + (((b0 / TAU) % 1) + 1) % 1; g.dir = direction(a0, b0); M.push(g);
  })(j);
  M.forEach(function (g) { var c = [0, 0, 0], i; for (i = 0; i < g.nv; i++) { c[0] += g.P[i * 3] / g.nv; c[1] += g.P[i * 3 + 1] / g.nv; c[2] += g.P[i * 3 + 2] / g.nv; } g.c = c; });
  return M;
}

/* le corps : une grille ronde autour de la fleur, serrée devant, lâche derrière */
function corps(F) {
  var na = F.fin || 150, nb = Math.round(na * 32 / 15), av = Math.round(na * .787), i, j, P = new Float32Array((na + 1) * (nb + 1) * 3), N = new Float32Array((na + 1) * (nb + 1) * 3), T = new Float32Array((na + 1) * (nb + 1) * 2), I = new Uint32Array(na * nb * 6), v = 0, n = 0;
  for (j = 0; j <= na; j++) {
    var a = j <= av ? j / av * F.am : F.am + (PI - F.am) * (j - av) / (na - av);
    for (i = 0; i <= nb; i++, v++) {
      var b = i / nb * TAU, x = Math.sin(a) * Math.cos(b), y = Math.sin(a) * Math.sin(b), z = Math.cos(a), r = rayon(F, x, y, z), m = normalePeau(F, x, y, z);
      P[v * 3] = x * r; P[v * 3 + 1] = y * r; P[v * 3 + 2] = z * r; N[v * 3] = m[0]; N[v * 3 + 1] = m[1]; N[v * 3 + 2] = m[2]; T[v * 2] = i / nb; T[v * 2 + 1] = a / F.am;
    }
  }
  for (j = 0; j < na; j++) for (i = 0; i < nb; i++) { var c = j * (nb + 1) + i, t = [c, c + nb + 1, c + nb + 2, c, c + nb + 2, c + 1]; for (var k = 0; k < 6; k++) I[n++] = t[k]; }
  return { P: P, N: N, T: T, I: I, n: n };
}

/* la queue : un bout de tige sèche, coupée, qui se tord */
function queue(F) {
  var y = norme(F.tige), x = norme(croix([0, 0, 1], y)), z = croix(x, y), r0 = rayon(F, y[0], y[1], y[2]) - .012, na = 14, nl = 12, i, j, P = [], N = [], A = [], I = [], lg = F.queue || .17;
  for (j = 0; j <= nl; j++) { var t = Math.min(1, j / (nl - 1)), h = t * lg, r = .021 + .030 * Math.pow(1 - t, 5) + .008 * Math.pow(t, 6), dx = .055 * t * t, dz = .030 * t * t; if (j === nl) r = .001;
    for (i = 0; i <= na; i++) { var a = i / na * TAU, q = r * (1 + .13 * Math.cos(5 * a + t * 3)), u = Math.cos(a) * q + dx, v = Math.sin(a) * q + dz, k = 1 - .10 * t;
      P.push(x[0] * u + y[0] * (r0 + h * k) + z[0] * v, x[1] * u + y[1] * (r0 + h * k) + z[1] * v, x[2] * u + y[2] * (r0 + h * k) + z[2] * v);
      var n = j === nl ? y : norme([x[0] * Math.cos(a) + z[0] * Math.sin(a) + y[0] * .25 * (1 - t), x[1] * Math.cos(a) + z[1] * Math.sin(a) + y[1] * .25 * (1 - t), x[2] * Math.cos(a) + z[2] * Math.sin(a) + y[2] * .25 * (1 - t)]); N.push(n[0], n[1], n[2]);
      A.push(j === nl ? 1 : t, i / na, 90, 0); if (j < nl && i < na) { var c = j * (na + 1) + i; I.push(c, c + na + 1, c + 1, c + 1, c + na + 1, c + na + 2); } } }
  return { P: new Float32Array(P), N: new Float32Array(N), A: new Float32Array(A), I: new Uint32Array(I), n: I.length };
}

/* la racine d'un légume : elle s'amincit et ondule */
function racine(F) {
  var q = F.racine, y0 = rayon(F, 0, -1, 0), na = 12, nl = 40, i, j, P = [], N = [], A = [], I = [], h = hasard(F.graine + 40), a1 = h() * 6, a2 = h() * 6;
  for (j = 0; j <= nl; j++) { var t = j / nl, r = q.r * (Math.pow(1 - t, 1.35) * .9 + .10) * (1 - .92 * lisse(.96, 1, t)) * (1 + .05 * Math.sin(t * 60)), d = lisse(0, 1, t), cx = q.plie * d * t + .035 * Math.sin(t * 9 + a1) * t, cz = -.06 * d + .025 * Math.sin(t * 7 + a2) * t, cy = -y0 + .07 - t * q.l;
    for (i = 0; i <= na; i++) { var a = i / na * TAU; P.push(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); A.push(t, i / na, 91, 0); if (j < nl && i < na) { var c = j * (na + 1) + i; I.push(c, c + 1, c + na + 1, c + 1, c + na + 2, c + na + 1); } } }
  return { P: new Float32Array(P), N: new Float32Array(N), A: new Float32Array(A), I: new Uint32Array(I), n: I.length };
}

/* ------------------------------------------------------------------ les espèces */
var ESPECES = {};
ESPECES.pasteque = {
  forme: { a: 1, b: .965, c: 1, n: 2.06 }, am: 84 * RAD,
  pelure: { h0: .872, h1: .962, a: 39 * RAD, n: 9, b: .2 },
  /* t, b : où finit et où commence un pétale ; prof : de combien il s'enfonce ; fond : ce que l'on creuse derrière lui */
  anneaux: [[4.4, .3, 3, .17], [8.2, 2.5, 5, .17], [12.8, 5.6, 7, .165], [18.0, 9.3, 9, .155], [23.8, 13.8, 11, .15], [30.0, 19, 13, .145], [36.6, 24.6, 15, .14], [43.2, 30.6, 17, .13], [48.4, 37.5, 19, .085]].map(function (x, i) {
    return { t: x[0] * RAD, b: x[1] * RAD, n: x[2], prof: x[3], fond: x[3] * .9, b0: i * 1.27, jeu: .10, large: 1.24, rond: .46, pointe: .035, creux: .020, tors: .11, roule: .010, ep: .020 };
  }),
  feuilles: { n: 10, a0: 41 * RAD, t0: 66.5 * RAD, t1: 70 * RAD, b0: .31, bord: 71.5 * RAD, vague: 2.0 * RAD, fond: .062 },
  /* couleur, puis de quelle profondeur à quelle profondeur elle prend la place de la précédente */
  chair: [['#c4dc8f', .0035, .009], ['#f3f6da', .012, .026], ['#ffb3ab', .046, .080], ['#f2444d', .078, .120], ['#d3132c', .130, .200]],
  peau: 'pasteque', tige: [-.13, .985, .10], graine: 5
};
/* celle que le visiteur taille : épluchée jusqu'au blanc, sans fleur */
ESPECES.vierge = Object.assign({}, ESPECES.pasteque, { pelure: { h0: .950, h1: .953, a: 27 * RAD, n: 7, b: .2, suite: [[50 * RAD, 13, .955, .1]] }, sansFleur: true, fin: 240 });
ESPECES.lanterne = Object.assign({}, ESPECES.pasteque, { fin: 60, cl: 512, fins: [9, 7] });
function espece(nom) {
  var F = ESPECES[nom]; if (F.pret) return F;
  F.E = enveloppe(F); F.pret = true; return F;
}

/* ------------------------------------------------------------------ les programmes */
var T = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n';
var FIN = 'vec3 affiche(vec3 c){c*=uExpo;c=mix(c,.64+.36*(1.-exp(-(c-.64)/.36)),step(.64,c));c=clamp(c,0.,1.);' +
  'c=mix(12.92*c,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.05;vec3 s=c*c*(3.-2.*c);return clamp(c+.18*(s-c),0.,1.);}\n';
/* la lame est passée ? profondeur ici, maintenant */
var LAME = 'uniform sampler2D tC;uniform vec2 uDoux;uniform vec4 uT;uniform float uAm;uniform vec4 uPl[24],uFace;uniform int uNp;' +   /* uT : temps de la pelure, temps des pétales */
  'float creux(vec2 t){if(t.y>1.)return 0.;vec2 s=vec2(textureSize(tC,0));float k=texelFetch(tC,ivec2(mod(floor(t*s),s)),0).y;return textureLod(tC,t,0.).x*clamp((uT.y-k)*uT.z,0.,1.);}' +
  /* quand la carte change sous le doigt, sa seconde moitié donne le même creux, adouci : la forme et la couleur le suivent ensemble, sans quoi les bords raides font des dents */
  'float doux(vec2 t){return uDoux.x>0.&&t.y<=1.?textureLod(tC,t,0.).y:creux(t);}' +
  'float grave(vec3 p){vec2 w=p.xy*uFace.xy+.5;if(p.z<0.||w.x<0.||w.x>1.||w.y<0.||w.y>1.)return 0.;return textureLod(tC,vec2(w.x,1.-w.y),0.).x*uFace.z;}' +
  'float peler(vec3 q,float r,out vec3 n){float m=0.;n=q;for(int i=0;i<uNp;i++){if(uT.x<float(i))break;float c=dot(q,uPl[i].xyz);if(c>.05){float d=1.-uPl[i].w/(c*r);if(d>m){m=d;n=uPl[i].xyz;}}}return m;}\n';
var OMBRE = 'uniform mat4 uS;uniform sampler2DShadow tO;uniform float uPas;float ombre(vec3 p,vec3 n){vec3 q=(uS*vec4(p+n*.013,1.)).xyz;q.z-=.0014;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;' +
  'float e=uPas*2.4,s=texture(tO,q)*1.6;for(int i=0;i<4;i++){float a=float(i)*1.5708+.4;vec2 d=vec2(cos(a),sin(a))*e;s+=texture(tO,q+vec3(d,0.))+texture(tO,q+vec3(d.x-d.y,d.x+d.y,0.)*1.15)*.7;}return s/8.4;}\n';
var CHAIR = 'uniform sampler2D tP,tB;uniform vec4 uCh[5];uniform vec2 uCd[5];uniform mat3 uTi;uniform float uPeau,uBosse;uniform vec3 uPeauC;uniform vec2 uGr;uniform float uFort;' +
  'vec3 peau(vec3 d){vec3 q=uTi*d;if(uPeau<=0.)return uPeauC;vec2 u=vec2(atan(q.x,q.z)*.1591549+.5,acos(clamp(q.y,-1.,1.))*.3183099),a=dFdx(u),b=dFdy(u);a.x-=floor(a.x+.5);b.x-=floor(b.x+.5);return textureGrad(tP,u,a,b).rgb;}' +
  'vec3 lin(vec3 c){return mix(c/12.92,pow((max(c,0.)+.055)/1.055,vec3(2.4)),step(.04045,c));}' +
  'vec3 chair(float d,vec3 p,float fort,out float grain){vec3 q=normalize(p);vec3 a=abs(q);vec2 w=a.z>max(a.x,a.y)?p.xy:a.x>a.y?p.yz:p.xz;' +
  'float g=texture(tB,w*2.3).r,h=texture(tB,w*7.1).g,k=texture(tB,w*19.).b;grain=k*.6+h*.4;float e=d*(1.+fort*((g-.5)*.34+(h-.5)*.16));' +
  'vec3 c=lin(peau(q));for(int i=0;i<5;i++)c=mix(c,uCh[i].rgb,smoothstep(uCd[i].x,uCd[i].y,i==0?d:e));' +
  'float dedans=smoothstep(.03,.10,d);c*=1.+dedans*((h-.5)*uGr.x+(k-.5)*uGr.y);return c;}\n';
/* la lumière : un soleil, le ciel, la couleur de la table qui remonte ; la chair laisse passer un peu de rouge */
var JOUR = 'uniform vec3 uL,uSol,uCiel,uTab,uOeil,uSang,uTravers;uniform float uExpo,uLueur,uOr;' +
  'vec3 lueur(float d,float g){float k=smoothstep(.0,.21,d);return uLueur*(vec3(.060,.004,.002)*smoothstep(.0,.03,d)+vec3(1.15,.115,.035)*pow(k,1.6)+vec3(1.5,.62,.13)*pow(k,5.))*(.75+.5*g);}' +
  'vec3 studio(vec3 r,float a){float z=smoothstep(-.30-a,.35+a,r.y);vec3 c=mix(uTab*.9,uCiel*1.15,z);vec3 f=normalize(uL+vec3(-.12,.10,.10));float k=mix(26.,3.,min(1.,a*1.6));c+=uSol*exp(k*(dot(r,f)-1.))*mix(1.5,.42,min(1.,a*1.8));return c;}' +
  'vec3 eclaire(vec3 p,vec3 n,vec3 c,float dedans,float ru,float ao,float om,float dos){vec3 v=normalize(uOeil-p);float nl=dot(n,uL),nn=max(nl,0.);' +
  'vec3 o=mix(vec3(om),vec3(pow(om+.0001,.55),om,om),dedans),a=pow(vec3(ao),mix(vec3(1.),vec3(.62,1.,1.),dedans));' +
  'vec3 ss=dedans*uSang*smoothstep(-.75,.55,nl)*a;' +
  'vec3 ci=mix(uTab,uCiel,smoothstep(-1.,1.,n.y+.25*n.z));vec3 e=uSol*(nn*o*(1.-.16*dedans)+ss)+ci*a+uSol*dos*uTravers*.55;vec3 q=c*e;' +
  'vec3 h=normalize(uL+v);float nh=max(dot(n,h),0.),nv=clamp(dot(n,v),.001,1.),r2=ru*ru,b=nh*nh*(r2*r2-1.)+1.,D=r2*r2/(3.14159*b*b),fr=.035+.965*pow(1.-clamp(dot(h,v),0.,1.),5.),k=(ru+1.)*(ru+1.)*.125;' +
  'q+=uSol*3.14159*om*nn*D*fr*.17/((nn*(1.-k)+k)*(nv*(1.-k)+k));float fe=.035+(max(1.-ru,.035)-.035)*pow(1.-nv,5.);q+=studio(reflect(-v,n),ru)*fe*a*mix(1.,om,.35);return q;}\n';

var V_CORPS = T + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec2 aT;uniform mat4 uV,uM;uniform float uPlat;out vec3 vP,vQ,vN;out float vA,vD;' + LAME +
  'void main(){vec3 k;float d=max(uFace.z>0.?grave(aP):doux(aT),peler(normalize(aP),length(aP),k));vD=d;vec3 p=aP*(1.-d);p.y=max(p.y,uPlat);vQ=p;vN=aN;vA=length(aP);vec4 w=uM*vec4(p,1.);vP=w.xyz;gl_Position=uV*w;}';
var F_CORPS = T + 'in vec3 vP,vQ,vN;in float vA,vD;out vec4 o;uniform mat4 uM;uniform vec2 uRu;uniform float uRide;' + LAME + OMBRE + CHAIR + JOUR + FIN +
  'uniform float uSous;void main(){if(vP.y<uSous)discard;vec3 q=normalize(vQ);float a=acos(clamp(q.z,-1.,1.)),b=atan(q.y,q.x);vec2 t=vec2(b*.1591549,a/uAm);float d=uFace.z>0.?grave(q*vA):doux(t);vec3 np;float pe=peler(q,vA,np);' +
  'vec2 e=1./vec2(textureSize(tC,0));float da=(doux(t+vec2(0.,e.y))-doux(t-vec2(0.,e.y)))/(2.*e.y*uAm),db=(doux(t+vec2(e.x,0.))-doux(t-vec2(e.x,0.)))/(2.*e.x*6.2831853);' +
  'float s=max(sin(a),.02);vec3 ea=vec3(cos(a)*cos(b),cos(a)*sin(b),-sin(a)),eb=vec3(-sin(b),cos(b),0.),n0=normalize(vN);if(uFace.z>0.){float h=.0028;da=(grave((q+ea*h)*vA)-grave((q-ea*h)*vA))/(2.*h);db=(grave((q+eb*h)*vA)-grave((q-eb*h)*vA))/(2.*h)*s;}' +
  'float plat=step(d,pe);d=uDoux.x>0.?max(vD,pe):max(d,pe);float g;vec3 c=chair(d,vQ,uFort,g);float dd=smoothstep(.004,.03,d);' +
  'vec3 n=mix(normalize((1.-d)*n0+vA*(da*ea+db/s*eb)),np,plat*step(.0001,pe));n+=(texture(tB,vQ.xy*3.1+vQ.z).rgb-.5)*mix(.020,uRide,dd);if(uBosse>0.){vec3 h=q;float w=.006,l0=dot(peau(h),vec3(.33));n+=uBosse*(1.-dd)*(ea*(l0-dot(peau(normalize(h+ea*w)),vec3(.33)))+eb*(l0-dot(peau(normalize(h+eb*w)),vec3(.33))));}n=normalize(mat3(uM)*n);' +
  'float om=ombre(vP,normalize(mat3(uM)*n0));float ao=mix(1.,.62,smoothstep(.02,.14,d));' +
  'o=vec4(affiche(eclaire(vP,n,c,dd,mix(uRu.x,uRu.y,dd),ao,om,0.)+lueur(d,g)),1.);}';
var V_PETALE = T + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aA;uniform mat4 uV,uM;out vec3 vP,vQ,vN;out vec4 vA;void main(){vQ=aP;vN=mat3(uM)*aN;vA=aA;vec4 w=uM*vec4(aP,1.);vP=w.xyz;gl_Position=uV*w;}';
var F_PETALE = T + 'in vec3 vP,vQ,vN;in vec4 vA;out vec4 o;' + OMBRE + CHAIR + JOUR + FIN +
  'uniform float uGrave,uRu2,uLong;uniform vec3 uTg[2];uniform float uSous;void main(){if((vA.z>80.&&vA.x>uLong)||vP.y<uSous)discard;vec3 n=normalize(vN);float d=vA.x,ao=mix(.26,1.,smoothstep(.22,.95,vA.y)),f=step(49.,vA.z),t=0.;' +
  'if(f>0.&&vA.z<80.){float x=abs(vA.w),s=vA.y,w=fwidth(x),k=(s-x*1.15)*8.5,l=abs(fract(k)-.5),z=fwidth(k);' +
  't=1.-smoothstep(-w,w,x-.014*(1.12-s));t=max(t,(1.-smoothstep(-z,z,l-.062))*smoothstep(.010,.022,x)*step(.6,k)*(1.-smoothstep(.70,.93,s))*.92);t*=smoothstep(0.,.08,uGrave*1.1-s)*step(fract(vA.z+.125),.375);ao=mix(.78,1.,smoothstep(.26,.44,s));}' +
  'float g;vec3 c;if(vA.z>80.){c=mix(uTg[0],uTg[1],vA.x)*(.72+.5*texture(tB,vec2(vA.y*1.6,vA.x*.35)).b);d=0.;ao=mix(.5,1.,smoothstep(0.,.25,vA.x));}else c=chair(d,vQ,uFort*mix(.45,1.,f),g);' +
  'if(vA.z>29.&&vA.z<31.)for(int i=0;i<2;i++){float k=float(i),w=vA.w*13.+k*.5,j=floor(w),h=fract(sin(j*12.9898+k*78.2)*43758.5);vec2 q=vec2((fract(w)-.5+(h-.5)*.30)*(1.-d)*.242,d-(k>0.?.44:.30)-(h-.5)*.05);float e=length(q/vec2(.026*(1.-q.y*6.),.050));' +
  'c=mix(c,vec3(.022,.009,.007),1.-smoothstep(.94,1.06,e));c+=(1.-smoothstep(0.,.45,length((q-vec2(-.008,-.014))/vec2(.010,.022))))*vec3(.16,.14,.13);c*=1.-.35*(1.-smoothstep(1.02,1.5,e))*step(1.02,e);}' +
  'if(f>=0.){c=mix(c,uCh[1].rgb*.93,t);}n=normalize(n+(texture(tB,vQ.xy*3.1+vQ.z).rgb-.5)*.07);float nl=dot(n,uL),om=ombre(vP,n*sign(nl)*1.5);' +
  'vec3 e=eclaire(vP,n,c,smoothstep(.0,.05,d),uRu2,ao,nl>0.?om:0.,max(-nl,0.)*om)+(vA.z>80.?vec3(0.):lueur(d,g)*(1.-.35*vA.y));' +
  'if(vA.z<uOr){vec3 v=normalize(uOeil-vP),w=normalize(n+(texture(tB,vQ.xy*6.+vQ.z).rgb-.5)*.34),h=normalize(uL+v);float x=smoothstep(.30,.36,texture(tB,vQ.xy*4.3+vQ.z).g*.6+texture(tB,vQ.xy*1.7).r*.4+vA.y*.12);' +
  'vec3 m=vec3(1.,.66,.20)*(studio(reflect(-v,w),.30)*1.15*mix(.4,1.,ao)+uSol*om*pow(max(dot(w,h),0.),46.)*2.2+uSol*om*max(dot(w,uL),0.)*.35);e=mix(e,m,x);}' +
  'o=vec4(affiche(e),1.);}';
/* tiges, feuilles, ficelle : la couleur est dans la forme ; aU : où l'on est sur la feuille (le long, en travers), et sa sorte */
var V_HERBE = T + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aC;layout(location=3)in vec3 aU;uniform mat4 uV,uM;out vec3 vP,vN,vU;out vec4 vC;void main(){vN=mat3(uM)*aN;vC=aC;vU=aU;vec4 w=uM*vec4(aP,1.);vP=w.xyz;gl_Position=uV*w;}';
var F_HERBE = T + 'in vec3 vP,vN,vU;in vec4 vC;out vec4 o;uniform sampler2D tB;uniform vec3 uNerf[3];' + OMBRE + JOUR + FIN +
  'void main(){vec3 n=normalize(vN),v=normalize(uOeil-vP);if(dot(n,v)<0.)n=-n;vec3 c=vC.rgb;float mince=0.,ru=.42;' +
  'if(vU.z>1.5){float a=vU.x*vU.y;c*=.78+.34*texture(tB,vec2(a*.5,vU.x*.13)).b+.12*sin(a*42.);ru=.8;}' +
  'else if(vU.z>.5){mince=1.;float x=abs(vU.y),w=fwidth(x)+.004,k=(vU.x-x*.34)*11.,l=abs(fract(k)-.5),z=fwidth(k)+.02,q=1.-smoothstep(-w,w,x-.075*(1.15-vU.x));' +
  'float r=(1.-smoothstep(-z,z,l-.07))*(1.-smoothstep(.55,.95,x))*step(x,.97);c=mix(c,uNerf[int((vU.z-.95)*10.)],max(q,r*.42));c*=.80+.42*texture(tB,vec2(vU.y*.9+vC.a,vU.x*2.2)).g;n=normalize(n+(texture(tB,vec2(vU.y*.7+vC.a,vU.x*1.6)).rgb-.5)*.34);ru=.50;}' +
  'float nl=dot(n,uL),om=ombre(vP,n*sign(nl)*1.4);o=vec4(affiche(eclaire(vP,n,c,0.,ru,mince>0.?.92:vC.a,nl>0.?om:0.,mince*max(-nl,0.)*om)),1.);}';
/* l'eau, la nuit : elle ne montre que ce qu'elle reflète, étiré par les rides */
var V_EAU = T + 'layout(location=0)in vec2 aP;uniform mat4 uV;uniform float uTable;uniform vec4 uEt;out vec3 vP;void main(){vP=vec3(mix(uEt.x,uEt.y,aP.x),uTable,mix(uEt.z,uEt.w,aP.y*aP.y));gl_Position=uV*vec4(vP,1.);}';
var F_EAU = T + 'in vec3 vP;out vec4 o;uniform sampler2D tR,tB;uniform vec3 uOeil,uPage;uniform vec2 uTaille;uniform vec4 uOnde;uniform float uT;' +
  'vec2 pente(vec2 p){vec2 a=texture(tB,p*vec2(.050,.115)+vec2(uT*.0060,uT*.011)).rg-.5,b=texture(tB,p*vec2(.021,.047)+vec2(-uT*.0050,uT*.006)).gr-.5,c=texture(tB,p*vec2(.13,.30)+vec2(uT*.013,-uT*.017)).rb-.5;' +
  'float r=length((p-uOnde.xy)*vec2(1.,1.)),w=exp(-r*.38)*sin(r*8.5-uT*1.9)*smoothstep(uOnde.z*.9,uOnde.z*1.25,r);return a*.60+b*.55+c*.30+normalize(p-uOnde.xy+1e-4)*w*uOnde.w;}' +
  'void main(){vec3 v=uOeil-vP;float D=length(v);v/=D;vec2 g=pente(vP.xz);vec2 u=gl_FragCoord.xy/uTaille;float h=clamp(v.y,.03,1.);vec2 e=vec2(g.x*.085,g.y*.23)*clamp(7./D,.10,1.);' +
  'vec3 c=vec3(0.);float s=0.;for(int i=-4;i<=4;i++){float k=float(i)*.25,w=1.-k*k*.7;c+=texture(tR,u+e+vec2(0.,k*.030*clamp(9./D,.2,1.))).rgb*w;s+=w;}c/=s;' +
  'float f=.10+.90*pow(1.-clamp(dot(v,normalize(vec3(-g.x*.16,1.,-g.y*.16))),0.,1.),3.);float pres=smoothstep(1.1,4.6,D),loin=(1.-smoothstep(9.,40.,D))*pres;' +
  'vec3 q=uPage*(1.-.32*f*loin*(.6+1.6*g.y))+c*f*.95*pres;q+=(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.004;o=vec4(max(q,0.),1.);}';
/* tous les morceaux d'un coup : chacun a sa place et son orientation */
var NM = 80;
var V_MORCEAU = T + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aA;layout(location=3)in float aK;uniform mat4 uV;uniform vec4 uQ[' + NM * 2 + '];out vec3 vP,vQ,vN;out vec4 vA;' +
  'vec3 tourne(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){int k=int(aK+.5)*2;vec4 t=uQ[k],q=uQ[k+1];vQ=aP;vA=aA;vN=tourne(q,aN);vP=tourne(q,aP)*t.w+t.xyz;gl_Position=uV*vec4(vP,1.);}';
var F_NOIR = T + 'in vec3 vP;uniform float uTable;out vec4 o;void main(){o=vec4(1.,clamp((vP.y-uTable)/3.,0.,1.),0.,1.);}';
/* la table : la même couleur que la page, à l'ombre près */
var V_TABLE = T + 'layout(location=0)in vec2 aP;uniform mat4 uV;uniform float uTable;uniform vec4 uEt;out vec3 vP;void main(){vP=vec3(mix(uEt.x,uEt.y,aP.x),uTable,mix(uEt.z,uEt.w,aP.y));gl_Position=uV*vec4(vP,1.);}';
var F_TABLE = T + 'in vec3 vP;out vec4 o;uniform sampler2D tM;uniform mat4 uS;uniform vec3 uPage,uCielP,uSolP;uniform vec4 uPose[12];uniform int uNb;uniform vec2 uFlou;' +
  'const vec2 Q[12]=vec2[12](vec2(-.326,-.406),vec2(-.840,-.074),vec2(-.696,.457),vec2(-.203,.621),vec2(.962,-.195),vec2(.473,-.480),vec2(.519,.767),vec2(.185,-.893),vec2(.507,.064),vec2(.896,.412),vec2(-.322,-.933),vec2(-.792,-.598));' +
  'vec3 S(vec3 c){return mix(12.92*c,1.055*pow(max(c,1e-6),vec3(1./2.4))-.055,step(.0031308,c));}' +
  'void main(){vec2 q=(uS*vec4(vP,1.)).xy;float s=0.;if(q.x>-.2&&q.x<1.2&&q.y>-.2&&q.y<1.2){vec2 g=vec2(.09,0.);for(int i=0;i<12;i+=2)g+=textureLod(tM,q+Q[i]*.06,4.).rg;float h=g.y/g.x*3.;float w=max(h*uFlou.x,.006)*uFlou.y;float lod=max(0.,log2(w*1024.*.55));' +
  'for(int i=0;i<12;i++)s+=textureLod(tM,q+Q[i]*w,lod).r;s/=12.;}' +
  'float f=0.;for(int i=0;i<uNb;i++){vec3 c=uPose[i].xyz-vP;float D=length(c);f=1.-(1.-f)*(1.-clamp(uPose[i].w*uPose[i].w*max(c.y,0.)/(D*D*D),0.,1.));}' +
  'f=max(0.,f-.010)*1.01;vec3 l=(uCielP*(1.-.90*f)+uSolP*(1.-s)+uSolP*vec3(.05,.02,.02)*f*s)/(uCielP+uSolP);vec3 r=clamp(l,0.,1.);' +
  'r=max(r-(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)*.006*step(r,vec3(.9999)),0.);vec3 p=pow((uPage+.055)/1.055,vec3(2.4));p=mix(uPage/12.92,p,step(.04045,uPage));vec3 c=S(p*r),k=c/max(uPage,1e-3);float al=clamp(1.-min(k.x,min(k.y,k.z)),0.,1.);' +
  'o=vec4(max(c-uPage*(1.-al),0.),al);}';

/* ------------------------------------------------------------------ la toile */
var toile = document.createElement('canvas'), gl = null, G = {}, img = {}, pret = false, larg = 0, haut = 0, dpr = 1;
toile.className = 'toile'; toile.setAttribute('aria-hidden', 'true');
toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); FRUIT.perdu = true; toile.style.visibility = 'hidden'; document.dispatchEvent(new Event('toile-perdue')); });
toile.addEventListener('webglcontextrestored', function () { Object.keys(ESPECES).forEach(function (n) { ESPECES[n].g = ESPECES[n].gm = null; }); installe(); pretes(PROG.concat(PROG2)).then(function () { FRUIT.perdu = false; toile.style.visibility = ''; document.dispatchEvent(new Event('toile-revenue')); }); });
function programme(v, f) {
  var p = gl.createProgram(), o = { p: p, u: {}, s: [] };
  [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s); o.s.push(s); });
  gl.linkProgram(p); return o;
}
function loc(o, n) { return n in o.u ? o.u[n] : (o.u[n] = gl.getUniformLocation(o.p, n)); }
function dit(o, n, v) {
  var l = loc(o, n); if (!l) return;
  if (typeof v === 'number') gl.uniform1f(l, v); else if (v.length === 16) gl.uniformMatrix4fv(l, false, v); else if (v.length === 9) gl.uniformMatrix3fv(l, false, v); else gl['uniform' + v.length + 'fv'](l, v);
}
function lie(o, n, k, x) { var l = loc(o, n); gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, x); if (l) gl.uniform1i(l, k); }
function reglages(min, mag, s, t) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, s); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, t || s); }
function texture(im, tuile) {
  var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D); reglages(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT, tuile ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  var x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameteri(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); return t;
}
function grain() {                                        /* un hasard doux qui se répète, plus fin d'une couche à l'autre */
  var n = 256, a = new Uint8Array(n * n * 4), h = hasard(11), c, i, x, y;
  [[16, .6], [40, .7], [96, 1]].forEach(function (r, c) {
    var m = r[0], g = []; for (i = 0; i < m * m; i++) g[i] = h();
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var u = x / n * m, v = y / n * m, i0 = Math.floor(u), j0 = Math.floor(v), s = u - i0, t = v - j0; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t);
      function b(i, j) { return g[(j % m) * m + i % m]; }
      a[(y * n + x) * 4 + c] = 255 * mele(mele(b(i0, j0), b(i0 + 1, j0), s), mele(b(i0, j0 + 1), b(i0 + 1, j0 + 1), s), t);
    }
  });
  var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, a); gl.generateMipmap(gl.TEXTURE_2D); reglages(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.REPEAT); return t;
}
function tampon(k, d, c, n) { var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, c, gl.FLOAT, false, 0, 0); return b; }
function indices(I) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); }
function carteCoupe(D, CL) { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, CL, CL / 2, 0, gl.RG, gl.FLOAT, D); reglages(gl.LINEAR, gl.LINEAR, gl.REPEAT, gl.CLAMP_TO_EDGE); return t; }
/* une carte que l'on change en route : les lettres d'une mimolette, la pastèque du visiteur */
function carteLibre(o, D, w, h) { if (!o.t || o.gl !== G.corps) { o.t = gl.createTexture(); o.gl = G.corps; gl.bindTexture(gl.TEXTURE_2D, o.t); reglages(gl.LINEAR, gl.LINEAR, o.tour ? gl.REPEAT : gl.CLAMP_TO_EDGE, gl.CLAMP_TO_EDGE); }
  gl.bindTexture(gl.TEXTURE_2D, o.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, w, h, 0, gl.RG, gl.FLOAT, D); return o.t; }
function carteLignes(o, D, w, y0, y1) { gl.bindTexture(gl.TEXTURE_2D, o.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, w, y1 - y0, gl.RG, gl.FLOAT, D.subarray(y0 * w * 2, y1 * w * 2)); }
function monte(nom) {                                     /* une espèce : son corps, ses pétales, sa carte de coupe */
  var F = espece(nom); if (F.g) return F;
  var c = corps(F), p = F.sansFleur ? { P: new Float32Array(3), N: new Float32Array(3), A: new Float32Array(4), I: new Uint32Array(3), n: 0 } : petales(F), g = F.g = { nc: c.n, np: p.n };
  g.vc = gl.createVertexArray(); gl.bindVertexArray(g.vc); tampon(0, c.P, 3); tampon(1, c.N, 3); tampon(2, c.T, 2); indices(c.I);
  g.vp = gl.createVertexArray(); gl.bindVertexArray(g.vp); tampon(0, p.P, 3); tampon(1, p.N, 3); tampon(2, p.A, 4); indices(p.I); gl.bindVertexArray(null);
  var L = plans(F); g.pl = new Float32Array(96); g.np2 = L.length; L.forEach(function (p, i) { g.pl.set([p.n[0], p.n[1], p.n[2], p.h], i * 4); });
  g.tC = F.anneaux.length && !F.sansFleur ? carteCoupe(coupe(F), F.cl || 1024) : carteCoupe(new Float32Array(16), 4);
  if (F.queue !== 0) { var t = F.racine ? racine(F) : queue(F); g.nt = t.n; g.vt = gl.createVertexArray(); gl.bindVertexArray(g.vt); tampon(0, t.P, 3); tampon(1, t.N, 3); tampon(2, t.A, 4); indices(t.I); gl.bindVertexArray(null); }
  if (F.peau) g.tP = peauDe(F);
  g.ch = new Float32Array(20); g.cd = new Float32Array(10);
  F.chair.forEach(function (x, i) { var l = lin(x[0]); g.ch.set(l, i * 4); g.cd[i * 2] = x[1]; g.cd[i * 2 + 1] = x[2]; });
  var y = norme(F.tige), z = norme([0 - y[0] * y[2], 0 - y[1] * y[2], 1 - y[2] * y[2]]), x = croix(y, z); g.ti = new Float32Array([x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]);
  g.peauC = lin(F.peauC || '#ffffff').map(function (c) { return c > .0031308 ? 1.055 * Math.pow(c, 1 / 2.4) - .055 : c * 12.92; });
  return F;
}
var ES = 2048, EM = 1024;
function monteMorceaux(F) {
  if (F.gm) return F.gm; var M = morceaux(F), nv = 0, ni = 0; M.forEach(function (g) { nv += g.nv; ni += g.I.length; });
  var P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv * 4), K = new Float32Array(nv), I = new Uint32Array(ni), v = 0, i = 0;
  M.forEach(function (g, k) { P.set(g.P, v * 3); N.set(g.N, v * 3); A.set(g.A, v * 4); K.fill(k, v, v + g.nv); for (var j = 0; j < g.I.length; j++) I[i++] = g.I[j] + v; v += g.nv; });
  var o = F.gm = { M: M, n: ni, v: gl.createVertexArray(), q: new Float32Array(NM * 8) }; gl.bindVertexArray(o.v); tampon(0, P, 3); tampon(1, N, 3); tampon(2, A, 4); tampon(3, K, 1); indices(I); gl.bindVertexArray(null); return o;
}
/* où en est chaque morceau à l'instant T de la taille */
var chute = null;
function lisChute() {
  if (chute) return chute; var C = window.CHUTE, b = atob(C.q), n = b.length, a = new Uint8Array(n), i; for (i = 0; i < n; i++) a[i] = b.charCodeAt(i);
  var q = new Int16Array(a.buffer), o = 0; chute = { cal: C.cal, q: q, L: C.deb.map(function (d, i) { var x = { d: d, f: C.fins[i], o: o }; o += (x.f - d + 1) * 7; return x; }) }; return chute;
}
function poseTaille(T) { var c = lisChute().cal, k = borne(T / c.dv, 0, 1); return [c.leve, mele(c.vire0, c.vire1, k * k * (3 - 2 * k))]; }
function poseMorceaux(F, T, loin) {
  var C = lisChute(), c = C.cal, g = monteMorceaux(F), U = g.q, k, j, q = C.q;
  for (k = 0; k < g.M.length; k++) {
    var m = g.M[k], t0 = m.genre ? c.taille + m.rang * c.tour : c.peau + m.rang * c.pas, l = C.L[k], x = borne(T * c.ips, l.d, l.f), i = Math.min(Math.floor(x), l.f - 1), u = x - i, v = [], a = l.o + (i - l.d) * 7;
    for (j = 0; j < 7; j++) v[j] = mele(q[a + j], q[a + 7 + j], u) / 32767;
    var e = 1 / (Math.hypot(v[3], v[4], v[5], v[6]) || 1), qx = v[3] * e, qy = v[4] * e, qz = v[5] * e, qw = v[6] * e, p = m.c, tx = 2 * (qy * p[2] - qz * p[1]), ty = 2 * (qz * p[0] - qx * p[2]), tz = 2 * (qx * p[1] - qy * p[0]);
    U[k * 8] = v[0] * 8 - (p[0] + qw * tx + qy * tz - qz * ty); U[k * 8 + 1] = v[1] * 8 - (p[1] + qw * ty + qz * tx - qx * tz); U[k * 8 + 2] = v[2] * 8 - (p[2] + qw * tz + qx * ty - qy * tx);
    U[k * 8 + 3] = T >= t0 && !(q[l.o + (l.f - l.d) * 7 + 2] / 32767 * 8 > loin) ? 1 : 0; U[k * 8 + 4] = qx; U[k * 8 + 5] = qy; U[k * 8 + 6] = qz; U[k * 8 + 7] = qw;
  }
  return g;
}
function installe() {
  G.corps = programme(V_CORPS, F_CORPS); G.petale = programme(V_PETALE, F_PETALE); G.noirC = programme(V_CORPS, F_NOIR); G.noirP = programme(V_PETALE, F_NOIR); G.table = programme(V_TABLE, F_TABLE); G.morceau = programme(V_MORCEAU, F_PETALE); G.noirM = programme(V_MORCEAU, F_NOIR); G.herbe = programme(V_HERBE, F_HERBE); G.noirH = programme(V_HERBE, F_NOIR); G.eau = programme(V_EAU, F_EAU); G.fR = null;
  G.vq = gl.createVertexArray(); gl.bindVertexArray(G.vq); tampon(0, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2); gl.bindVertexArray(null);
  G.tO = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.tO); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, ES, ES, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); reglages(gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
  G.fO = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, G.fO); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, G.tO, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  G.tM = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.tM); gl.texStorage2D(gl.TEXTURE_2D, 11, gl.RGBA8, EM, EM); reglages(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  G.fM = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, G.fM); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.tM, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  G.tB = grain(); MAILLES.forEach(function (m) { m.v = null; });
}
var PROG = ['corps', 'petale', 'noirC', 'noirP', 'table', 'morceau', 'noirM'], PROG2 = ['herbe', 'noirH', 'eau'];
function charge(u) {
  return new Promise(function (ok, non) { var i = new Image(); i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(function () { ok(i); }, function () { ok(i); }); }; i.onerror = function () { non(new Error('image ' + u)); }; i.src = u; });
}
function pretes(L) {
  var x = gl.getExtension('KHR_parallel_shader_compile'), t0 = performance.now();
  return new Promise(function (ok, non) { (function voir() {
    if (x && performance.now() - t0 < 12000 && !L.every(function (n) { return gl.getProgramParameter(G[n].p, x.COMPLETION_STATUS_KHR); })) return setTimeout(voir, 16);
    L.every(function (n) { if (gl.getProgramParameter(G[n].p, gl.LINK_STATUS)) return true; console.warn('programme ' + n, gl.getProgramInfoLog(G[n].p), G[n].s.map(function (s) { return gl.getShaderInfoLog(s); }).join('\n')); return false; }) ? ok() : non(new Error('programme'));
  })(); });
}
function ouvre() {
  gl = toile.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, powerPreference: 'high-performance' });
  if (!gl) return Promise.reject(new Error('webgl2'));
  return charge(FRUIT.chemin('images/peau-pasteque.webp')).then(function (i) { img.pasteque = i; installe(); return pretes(PROG); }).then(function () { pret = true; });
}
/* ce qu'une partie plus bas demande d'avance : les images de ses peaux et ses programmes, puis ses formes, une par image pour ne rien bloquer */
function prepare(noms, fait) {
  var L = {}; noms.forEach(function (n) { var p = ESPECES[n].peau; if (p) L[[].concat(p)[0]] = 1; });
  return Promise.all(Object.keys(L).map(function (n) { return img[n] ? null : charge(FRUIT.chemin('images/' + (n === 'legumes' ? 'peaux-' : 'peau-') + n + '.webp')).then(function (i) { img[n] = i; }); })).then(function () { return pretes(PROG2); })
    .then(function () { return new Promise(function (ok) { var i = 0; (function un() { if (i === noms.length) return ok(); if (!FRUIT.perdu) monte(noms[i++]); requestAnimationFrame(un); })(); }); });
}
function peauDe(F) {                                      /* une image entière, ou une bande d'une image commune : [image, rang, nombre] */
  var p = [].concat(F.peau), i = img[p[0]]; if (p.length < 2) return texture(i);
  var c = document.createElement('canvas'), h = i.naturalHeight / p[2]; c.width = i.naturalWidth; c.height = h; c.getContext('2d').drawImage(i, 0, -p[1] * h); return texture(c);
}

/* ------------------------------------------------------------------ dessiner
   c : { cx, cy, s : où tombe le centre de la scène sur la toile et combien de points vaut 1, d : distance de l'appareil, haut : son angle, tour }
   o : liste d'objets { e: espèce, m: pose, pelure, taille }   l : lumière { dir, sol, ciel, page } */
function camera(c) {
  var W = larg, H = haut, f = c.s * c.d, p = c.haut, t = c.tour || 0, vi = c.vise || [0, 0, 0], z = [Math.sin(t) * Math.cos(p), Math.sin(p), Math.cos(t) * Math.cos(p)], x = norme(croix([0, 1, 0], z)), y = croix(z, x), o = [vi[0] + z[0] * c.d, vi[1] + z[1] * c.d, vi[2] + z[2] * c.d],
    V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -point(x, o), -point(y, o), -point(z, o), 1], n = Math.max(.02, c.d - (c.pres || 4)), l = c.d + (c.loin || 12);
  return { oeil: o, V: m4([2 * f / W, 0, 0, 0, 0, 2 * f / H, 0, 0, -(2 * c.cx / W - 1), -(1 - 2 * c.cy / H), -(l + n) / (l - n), -1, 0, 0, -2 * l * n / (l - n), 0], V) };
}
function soleil(dir, r, centre) {                         /* ce que voit le soleil, ramené entre 0 et 1 */
  var z = dir, x = norme(croix([0, 1, 0], z)), y = croix(z, x), c = centre || [0, 0, 0];
  return new Float32Array([.5 * x[0] / r, .5 * y[0] / r, -.5 * z[0] / (r * 2), 0, .5 * x[1] / r, .5 * y[1] / r, -.5 * z[1] / (r * 2), 0, .5 * x[2] / r, .5 * y[2] / r, -.5 * z[2] / (r * 2), 0, .5 - .5 * point(x, c) / r, .5 - .5 * point(y, c) / r, .5 + .5 * point(z, c) / (r * 2), 1]);
}
var UN = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), MAILLES = [];
/* une forme libre : { P, N, C : couleur et ombre propre, U, I } */
function tamponMaille(m) { if (m.v) { if (m.sale) { m.sale = false; [m.P, m.N].forEach(function (d, i) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b[i]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); }); } return m.v; } if (MAILLES.indexOf(m) < 0) MAILLES.push(m); m.v = gl.createVertexArray(); gl.bindVertexArray(m.v); m.b = [tampon(0, m.P, 3), tampon(1, m.N, 3), tampon(2, m.C, 4), tampon(3, m.U, 3)]; indices(m.I); m.sale = false; return m.v; }
function tamponTranche(m) {
  if (!m.v) { if (MAILLES.indexOf(m) < 0) MAILLES.push(m); m.v = gl.createVertexArray(); gl.bindVertexArray(m.v); m.b = [tampon(0, m.P, 3), tampon(1, m.N, 3), tampon(2, m.A, 4)]; indices(m.I); m.sale = false; }
  else if (m.sale) { m.sale = false; [m.P, m.N, m.A].forEach(function (d, i) { gl.bindBuffer(gl.ARRAY_BUFFER, m.b[i]); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_DRAW); }); }
  return m.v;
}
/* un repère : le haut de l'objet va vers y, sa fleur regarde vers z */
function repere(y, z, p, e) { z = norme(z); var x = norme(croix(y, z)); y = croix(z, x); return new Float32Array([x[0] * e, x[1] * e, x[2] * e, 0, y[0] * e, y[1] * e, y[2] * e, 0, z[0] * e, z[1] * e, z[2] * e, 0, p[0], p[1], p[2], 1]); }
var ECRAN = [2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, -1, -1, -1, 1];
function pousse(P, o, V, petale) {
  gl.useProgram(P.p); dit(P, 'uV', V); dit(P, 'uM', o.m);
  if (!petale) { lie(P, 'tC', 0, o.coupe || o.F.g.tC); dit(P, 'uT', [o.pelure, o.taille, 9, 0]); dit(P, 'uAm', o.F.am); gl.uniform4fv(loc(P, 'uPl'), o.F.g.pl); gl.uniform1i(loc(P, 'uNp'), o.F.g.np2); dit(P, 'uPlat', o.plat == null ? -9 : o.plat); dit(P, 'uFace', o.face || [0, 0, 0, 0]); dit(P, 'uDoux', o.doux || [0, 0]); gl.bindVertexArray(o.F.g.vc); gl.drawElements(gl.TRIANGLES, o.F.g.nc, gl.UNSIGNED_INT, 0); }
  else { dit(P, 'uGrave', o.grave == null ? 1 : o.grave); dit(P, 'uLong', o.queue == null ? 9 : o.queue); gl.bindVertexArray(o.F.g.vp); if (o.taille > 0 && o.petales !== false) gl.drawElements(gl.TRIANGLES, o.F.g.np, gl.UNSIGNED_INT, 0); if (o.F.g.nt) { gl.bindVertexArray(o.F.g.vt); gl.drawElements(gl.TRIANGLES, o.F.g.nt, gl.UNSIGNED_INT, 0); } }
}
function dessine(sc) {
  var c = camera(sc.cam), l = sc.lum, L = norme(l.dir), S = soleil(L, sc.etendue || 2.45, sc.centre || [.25, -.35, .55]), SV = m4(ECRAN, S), O = sc.objets;
  O.forEach(function (o) { o.F = monte(o.e); if (o.pelure == null) o.pelure = 99; if (o.taille == null) o.taille = 99; });
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  var MO = sc.copeaux != null ? monte('pasteque') && poseMorceaux(ESPECES.pasteque, sc.copeaux, sc.loin || 9) : null;
  function lesMorceaux(P, V) { gl.useProgram(P.p); dit(P, 'uV', V); dit(P, 'uTable', sc.table); gl.uniform4fv(loc(P, 'uQ'), MO.q); gl.bindVertexArray(MO.v); gl.drawElements(gl.TRIANGLES, MO.n, gl.UNSIGNED_INT, 0); }
  function laMaille(P, m, V) { gl.useProgram(P.p); dit(P, 'uV', V); dit(P, 'uM', m.m || UN); dit(P, 'uTable', sc.table == null ? -9 : sc.table); gl.bindVertexArray(tamponMaille(m)); gl.drawElements(gl.TRIANGLES, m.I.length, gl.UNSIGNED_INT, 0); }
  function noirs(P) { if (MO) lesMorceaux(G.noirM, SV); if (sc.tranches) lesTranches(G.noirP, SV); if (sc.mailles) sc.mailles.forEach(function (m) { laMaille(G.noirH, m, SV); }); O.forEach(function (o) { dit2(G.noirC, sc.table); pousse(G.noirC, o, SV); dit2(G.noirP, sc.table); pousse(G.noirP, o, SV, true); }); }
  function lesTranches(P, V) { gl.useProgram(P.p); dit(P, 'uV', V); dit(P, 'uTable', sc.table); dit(P, 'uLong', 9); dit(P, 'uGrave', 0); sc.tranches.forEach(function (m) { dit(P, 'uM', m.m); gl.bindVertexArray(tamponTranche(m)); gl.drawElements(gl.TRIANGLES, m.I.length, gl.UNSIGNED_INT, 0); }); }
  function dit2(P, t) { gl.useProgram(P.p); dit(P, 'uTable', t == null ? -9 : t); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fO); gl.viewport(0, 0, ES, ES); gl.clear(gl.DEPTH_BUFFER_BIT); noirs();
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fM); gl.viewport(0, 0, EM, EM); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); noirs();
  gl.disable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.tM); gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, toile.width, toile.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (sc.table != null) {
    var P = G.table; gl.useProgram(P.p); dit(P, 'uV', c.V); dit(P, 'uTable', sc.table); dit(P, 'uEt', sc.tapis || [-7, 7, -5, 5]); dit(P, 'uS', S); dit(P, 'uPage', l.page); dit(P, 'uCielP', l.cielP || [.62, .62, .66]); dit(P, 'uSolP', l.solP || [.78, .76, .70]); dit(P, 'uFlou', [.085 * 2.45 / (sc.etendue || 2.45), 1]);
    lie(P, 'tM', 0, G.tM); var po = new Float32Array(48); O.forEach(function (o, i) { if (i < 12) { po[i * 4] = o.m[12]; po[i * 4 + 1] = o.m[13]; po[i * 4 + 2] = o.m[14]; po[i * 4 + 3] = Math.hypot(o.m[0], o.m[1], o.m[2]) * .97; } }); gl.uniform4fv(loc(P, 'uPose'), po); gl.uniform1i(loc(P, 'uNb'), Math.min(12, O.length));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(G.vq); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
  }
  gl.enable(gl.DEPTH_TEST); var ici = c.V;
  if (sc.eau) {                                            /* d'abord le monde à l'envers, à demi-finesse, puis l'eau qui le reflète */
    var y = sc.eau.y, w2 = Math.max(2, toile.width >> 1), h2 = Math.max(2, toile.height >> 1); if (!G.fR || G.wR !== w2 || G.hR !== h2) reflet(w2, h2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fR); gl.viewport(0, 0, w2, h2); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); lesCorps(m4(c.V, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * y, 0, 1]), y);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, toile.width, toile.height); var W = G.eau; gl.useProgram(W.p); dit(W, 'uV', c.V); dit(W, 'uTable', y); dit(W, 'uEt', [-34, 34, 8.7, -34]); dit(W, 'uOeil', c.oeil); dit(W, 'uPage', l.page); dit(W, 'uTaille', [toile.width, toile.height]); dit(W, 'uT', sc.eau.t); dit(W, 'uOnde', sc.eau.onde || [0, 0, .9, .10]);
    lie(W, 'tR', 0, G.tR); lie(W, 'tB', 3, G.tB); gl.bindVertexArray(G.vq); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  lesCorps(c.V, -99);
  function lesCorps(vue, sous) {
  if (sc.mailles) { var H = G.herbe; commun(H); dit(H, 'uSang', [0, 0, 0]); dit(H, 'uLueur', 0); lie(H, 'tB', 3, G.tB); sc.mailles.forEach(function (m) { dit(H, 'uTravers', m.travers || [.55, .95, .25]); gl.uniform3fv(loc(H, 'uNerf'), m.nerf || [.5, .1, .2, .5, .5, .2, .5, .6, .3]); gl.depthFunc(m.couches ? gl.ALWAYS : gl.LESS); laMaille(H, m, vue); }); gl.depthFunc(gl.LESS); }
  function commun(P) { gl.useProgram(P.p); dit(P, 'uS', S); dit(P, 'uPas', 1 / ES); dit(P, 'uL', L); dit(P, 'uSol', l.sol); dit(P, 'uCiel', l.ciel); dit(P, 'uTab', l.table); dit(P, 'uOeil', c.oeil); dit(P, 'uExpo', l.expo || 1); lie(P, 'tO', 1, G.tO); }
  [['corps', false], ['petale', true], ['morceau', 2]].forEach(function (x) {
    var P = G[x[0]]; if (x[1] === 2 && !MO) return; commun(P); lie(P, 'tB', 3, G.tB); dit(P, 'uSous', sous);
    function matiere(F) { var g = F.g; gl.uniform4fv(loc(P, 'uCh'), g.ch); gl.uniform2fv(loc(P, 'uCd'), g.cd); gl.uniformMatrix3fv(loc(P, 'uTi'), false, g.ti); dit(P, 'uPeau', F.peau ? 1 : 0); dit(P, 'uPeauC', g.peauC); if (g.tP) lie(P, 'tP', 2, g.tP);
      dit(P, 'uLueur', sc.lueur || 0); dit(P, 'uOr', F.or || 0); dit(P, 'uSang', F.sang || [.30, .075, .055]); dit(P, 'uTravers', F.travers || [1, .42, .36]); dit(P, 'uGr', F.grain || [.20, .22]); dit(P, 'uFort', F.fort == null ? 1 : F.fort); dit(P, 'uRide', F.ride == null ? .10 : F.ride); dit(P, 'uBosse', F.bosse || 0); dit(P, 'uRu', F.ru || [.34, .38]); dit(P, 'uRu2', F.ru ? F.ru[1] : .36);
      gl.uniform3fv(loc(P, 'uTg'), F.tigeC || [.30, .27, .10, .42, .30, .15]); }
    if (x[1] === 2) { matiere(ESPECES.pasteque); lesMorceaux(P, vue); return; }
    if (x[1] === true && sc.tranches) { monte('pasteque'); matiere(ESPECES.pasteque); lesTranches(P, vue); }
    O.forEach(function (o) { gl.useProgram(P.p); matiere(o.F); pousse(P, o, vue, x[1]); });
  });
  }
  gl.bindVertexArray(null);
}
function reflet(w, h) {
  G.wR = w; G.hR = h; G.tR = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G.tR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); reglages(gl.LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
  var d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
  G.fR = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, G.fR); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.tR, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
}
var FRUIT = window.FRUIT = {
  toile: toile, chemin: function (u) { return u; }, ouvre: ouvre, dessine: dessine, pose: pose, m4: m4, especes: ESPECES, espece: espece, petales: petales, morceaux: morceaux, corps: corps, coupe: coupe, plans: plans, rayon: rayon, lin: lin, lisse: lisse, poseTaille: poseTaille, chute: lisChute, prepare: prepare, carteLibre: carteLibre, carteLignes: carteLignes, get corps0() { return G.corps; }, repere: repere, norme: norme, croix: croix, point: point, hasard: hasard, normales: normales,
  taille: function (w, h, d) { d = Math.min(d, Math.sqrt(6.5e6 / (w * h || 1))); dpr = d; larg = w; haut = h; var a = Math.round(w * d), b = Math.round(h * d); if (toile.width !== a || toile.height !== b) { toile.width = a; toile.height = b; } toile.style.width = w + 'px'; toile.style.height = h + 'px'; },
  perdu: false, attend: function () { gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }, estPret: function () { return pret; }
};
})();
