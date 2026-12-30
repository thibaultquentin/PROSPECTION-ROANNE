/* Les parties de la page, l'une après l'autre : le bouquet, le savon, la mimolette, la pastèque du visiteur, la lanterne, la dernière tranche.
   Chacune se conjugue : « C'est », puis « C'était ». */
(function () {
'use strict';
var F = window.FRUIT, S = window.SCENE, T = S.trois, lisse = S.lisse, borne = S.borne, doigt = matchMedia('(hover: none)').matches;
function hexa(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); }
function fait(sec, o) { sec.classList.toggle('fait', !!o); }

/* ce qui est commun : la place de l'objet (un cadre invisible de la feuille de style), la lumière sous la souris, la couleur de la page */
function partie(id, fond, o) {
  var sec = document.querySelector(id), hote = sec.querySelector('.scene'), cadre = sec.querySelector('.pose'), E = { sec: sec }, lin = F.lin(fond), pg = hexa(fond), but = null, der = null;
  E.sol = o.sol.slice();
  var s = {
    el: sec, hote: hote, charge: function () { return F.prepare(o.especes).then(function () { if (o.pret) o.pret(E); }); },
    mesure: function (l, h) { E.W = l; E.HT = h; E.D = cadre.offsetWidth; E.x = cadre.offsetLeft - hote.offsetLeft + E.D / 2; E.y = cadre.offsetTop - hote.offsetTop + cadre.offsetHeight / 2; E.s = E.D / 2 / o.rayon; E.debout = l < h; },
    dessine: function () { o.dessine(E, { page: pg, table: lin.map(function (x) { return x * .44; }), sol: [1.62, 1.54, 1.40], ciel: [.50, .53, .60], expo: .62, dir: E.sol }); },
    image: function (dt, temps) { var a = lumiere(dt, temps), r = hote.getBoundingClientRect(); return (o.image && o.image(E, dt, temps, (r.top + E.y) / window.innerHeight)) || a; }
  };
  function lumiere(dt, temps) {
    var b = o.sol, k = 1 - Math.exp(-dt * 3.6);
    if (but) b = o.vise ? o.vise(E, but) : (function () { var x = (but[0] - E.x) / E.D * 2, y = -(but[1] - E.y) / E.D * 2, r = Math.hypot(x, y), l = Math.min(r, 2.2) / (r || 1); return [x * l * .55, .55 + borne(y * l, -.5, 2.2) * .42, .72]; })();
    else if (o.promene) b = o.promene(E, temps, hote.getBoundingClientRect());
    var e = 0; E.sol = E.sol.map(function (x, i) { var n = x + (b[i] - x) * k; e += Math.abs(n - x); return n; }); return e > .0004;
  }
  S.vise(sec, hote, function (x, y) { return Math.hypot(x - E.x, y - E.y) < E.D * .55; }, function (p) { but = p; });
  s.E = E; s.sec = sec; return s;
}
/* la souris est-elle sur l'objet ? k : sa taille, en part du cadre */
function sur(s, e, k) { var r = s.hote.getBoundingClientRect(); return Math.hypot(e.clientX - r.left - s.E.x, e.clientY - r.top - s.E.y) < s.E.D / 2 * k; }
function main(s, k) { s.hote.addEventListener('pointermove', function (e) { var c = sur(s, e, k) ? 'pointer' : ''; if (s.hote.style.cursor !== c) s.hote.style.cursor = c; }, { passive: true }); }
/* une horloge qui part quand on a bien l'objet sous les yeux, et se remet à zéro quand la partie n'est plus à l'écran */
function horloge(sec, suit) { var h = { t: 0 }; S.ajoute({ el: sec, sort: function () { h.t = 0; if (suit) suit(0); }, image: function (dt, temps, place, r) { var c = (r.top + r.height * .5) / window.innerHeight; if (h.t > 0 || (r.top < window.innerHeight * .35 && r.bottom > window.innerHeight * .5) || (c > .3 && c < .7)) h.t += dt; if (suit) suit(h.t); } }); return h; }

/* ------------------------------------------------------------------ le bouquet, qui est une botte de légumes */
(function () {
  var sec = document.querySelector('#fetes'), B = null, k = 1, vers = 1, h = horloge(sec, function (t) { if (t === 0) { vers = 1; if (S.calme) return; k = 1; fait(sec, false); } }), change = false;
  var K = ['betterave', 'jaune', 'chioggia', 'navet', 'radis'];
  var s = partie('#fetes', '#f4f6e2', {
    especes: K, rayon: 3.3, sol: [-.62, .80, .10], pret: function () { B = window.JARDIN.compose(); },
    vise: function (E, p) { var x = (p[0] - E.x) / E.D * 2, y = (p[1] - E.y) / E.D * 2; return [borne(x, -1.6, 1.6) * .62, .85, borne(y, -1.6, 1.6) * .62]; },
    image: function (E, dt) {
      if (!S.calme && !change && h.t > 2.2 && vers === 1) { vers = 0; change = true; } if (h.t === 0) change = false;
      var a = k, p = dt / (vers ? 1.7 : 2.4); k = vers ? Math.min(1, k + p) : Math.max(0, k - p); fait(sec, k < .55); return a !== k;
    },
    dessine: function (E, lum) {
      lum.page = lum.page; F.dessine({
        cam: { cx: E.x, cy: E.y, s: E.s, d: 12, haut: 1.22, tour: E.debout ? 0 : -.30, vise: [0, .3, .45], pres: 5 }, lum: lum, table: 0, tapis: [-11, 11, -9, 10], etendue: 4.3, centre: [0, .3, .7], mailles: B.mailles,
        objets: B.L.map(function (l, i) { var t = k * 1.75 - (B.L.length - i) * .062, n = F.especes[l.e].anneaux.length; return { e: l.e, m: l.m, taille: lisse(.05, 1, t) * (n + .5), queue: 1.02 - 1.1 * lisse(-.04, .10, t) }; })
      });
    }
  });
  s.hote.addEventListener('click', function (e) { if (!sur(s, e, 1.02)) return; vers = vers ? 0 : 1; change = true; }); main(s, 1.02);
  pretes(s);
})();

/* ------------------------------------------------------------------ le savon : une lumière rasante, qui passe d'un côté à l'autre quand on descend */
pretes(partie('#savons', '#ff9fa6', {
  especes: ['savon'], rayon: 1.36, sol: [-.92, .42, .30],
  vise: function (E, p) { var x = (p[0] - E.x) / E.D * 2, y = -(p[1] - E.y) / E.D * 2; return [borne(x, -1.4, 1.4) * .75, .40 + borne(y, -.4, 1.2) * .30, .30]; },
  promene: function (E, temps, r) { var p = borne((window.innerHeight - r.top) / (window.innerHeight + r.height), 0, 1), a = -.92 + 1.84 * lisse(.38, .78, p); return [a, .42 + .22 * (1 - a * a), .30]; },
  dessine: function (E, lum) {
    lum.sol = [1.9, 1.76, 1.52]; lum.ciel = [.36, .36, .40];
    F.dessine({ cam: { cx: E.x, cy: E.y, s: E.s, d: 8, haut: .24, tour: 0 }, lum: lum, table: -.92, etendue: 2.7, centre: [0, -.3, .3],
      objets: [{ e: 'savon', m: F.pose(0, .28, 0) }, { e: 'savon', m: F.pose(-Math.PI / 2 + .02, .5, 0, [1.05, -.92 + .62 * .256, 1.02], .256) }] });
  }
}));

/* ------------------------------------------------------------------ la mimolette : on y taille le nom que l'on écrit */
(function () {
  var sec = document.querySelector('#fromages'), champ = sec.querySelector('input'), C = {}, mot = '', k = 0, dit = 0, D = null, sale = true, h = horloge(sec), attend = 0;
  function lit() { return champ.value.trim() || 'Votre nom'; }
  function taille() { var m = lit(); if (m === mot && D) return; mot = m; D = window.TABLE.texte(m, 'Piazzolla'); sale = true; }
  champ.addEventListener('input', function () { clearTimeout(attend); attend = setTimeout(function () { if (lit() === mot) return; taille(); k = Math.min(k, .12); }, 140); });
  champ.addEventListener('keydown', function (e) { if (e.key === 'Enter') champ.blur(); });
  /* au téléphone, le clavier prend la moitié de l'écran : le champ se pose juste au-dessus de lui, et la mimolette reste sous les yeux */
  var vue = window.visualViewport, ouvert = 0, cale = 0;
  function place() { clearTimeout(cale); if (performance.now() - ouvert > 2500) return; cale = setTimeout(function () { if (document.activeElement !== champ) return; var d = champ.getBoundingClientRect().bottom + 16 - vue.offsetTop - vue.height; if (Math.abs(d) > 20) window.scrollBy({ top: d, behavior: S.calme ? 'auto' : 'smooth' }); }, 160); }
  if (vue && window.matchMedia('(hover: none)').matches) { champ.addEventListener('focus', function () { ouvert = performance.now(); setTimeout(place, 260); }); vue.addEventListener('resize', place); }
  var s = partie('#fromages', '#123f27', {
    especes: ['mimolette'], rayon: 1.03, sol: [-.62, .80, .52], pret: function () { taille(); if (S.calme) { k = 1; fait(sec, true); } },
    image: function (E, dt) { var a = k; if (S.calme) k = 1; else if (h.t > 1.1) k = Math.min(1, k + dt / .9); else if (h.t === 0) k = dit = 0; if (k > .45) dit = 1; fait(sec, dit); return a !== k || sale; },
    dessine: function (E, lum) {
      if (sale || C.gl !== F.corps0) { F.carteLibre(C, D, window.TABLE.W, window.TABLE.H); sale = false; } lum.table = lum.table.map(function (x) { return x * 1.6 + .012; });
      F.dessine({ cam: { cx: E.x, cy: E.y, s: E.s, d: 8, haut: .16, tour: 0 }, lum: lum, table: -.93, objets: [{ e: 'mimolette', m: F.pose(-.10, 0, 0), coupe: C.t, face: [window.TABLE.face[0], window.TABLE.face[1], Math.max(.0001, k * k * (3 - 2 * k)), 0] }] });
    }
  });
  pretes(s);
})();

/* ------------------------------------------------------------------ votre tour : on touche, et le couteau fait le tour */
(function () {
  var sec = document.querySelector('#cours'), hote = sec.querySelector('.scene'), CL = 1024, CH = 512, D = null, C = { tour: true }, neuf = true, file = [], T0 = 0, y0 = 9e9, y1 = -1, vire = .12, roule = 0, R = -.10, P = null, coups = 0, h = F.hasard(8), Fr, m = null, pel = 99, montre = false, hor = horloge(sec);
  function vide() { D = new Float32Array(CL * CH * 2); neuf = true; file = []; coups = 0; if (P) P.vide(); }
  /* un coup de gouge : pointu vers le coeur, rond dehors, plus profond au bout */
  function gouge(a, b, la, lb, prof) {
    var am = Fr.am, j0 = Math.max(0, Math.floor((a - la) / am * CH)), j1 = Math.min(CH - 1, Math.ceil((a + la) / am * CH)), i, j;
    for (j = j0; j <= j1; j++) {
      var q = (j + .5) / CH * am, v = (q - a) / la, sq = Math.max(.02, Math.sin(q)), t = (v + 1) / 2, w = lb * Math.pow(Math.max(0, t), .62) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - .62) / .38), 2))), n = Math.min(CL / 2, Math.ceil(w / sq / (Math.PI * 2) * CL)); if (w <= 0) continue;
      var c = b / (Math.PI * 2) * CL, c0 = Math.round(c), f = lisse(0, .70, t) * (1 - lisse(.80, 1, t)), e = Fr.E(q);
      for (i = -n; i <= n; i++) { var u = Math.abs((c0 + i - c) / CL * Math.PI * 2 * sq / w); if (u >= 1) continue; var d = e + prof * f * (1 - u * u), o = (j * CL + ((c0 + i) % CL + CL) % CL) * 2; if (d > D[o]) D[o] = d; }
    }
    y0 = Math.min(y0, j0); y1 = Math.max(y1, j1 + 1);
  }
  /* la forme suit une version adoucie du creux ; la couleur et la lumière, elles, suivent le vrai */
  var RB = 3, RA = 3, bande = null;
  function adoucit(a, b) {
    a = Math.max(0, a - 2 * RA); b = Math.min(CH, b + 2 * RA); var n = b - a, i, j, q; if (!bande) bande = new Float32Array(CL * CH);
    for (j = 0; j < n; j++) { q = 0; var l = (a + j) * CL; for (i = -RB; i <= RB; i++) q += D[(l + (i + CL) % CL) * 2]; for (i = 0; i < CL; i++) { bande[j * CL + i] = q / (2 * RB + 1); q += D[(l + (i + RB + 1) % CL) * 2] - D[(l + (i - RB + CL) % CL) * 2]; } }
    for (i = 0; i < CL; i++) { q = 0; for (j = -RA; j <= RA; j++) q += bande[Math.min(n - 1, Math.max(0, j)) * CL + i]; for (j = 0; j < n; j++) { D[((a + j) * CL + i) * 2 + 1] = q / (2 * RA + 1); q += bande[Math.min(n - 1, j + RA + 1) * CL + i] - bande[Math.max(0, j - RA) * CL + i]; } }
    y0 = a; y1 = b;
  }
  function tour(x, y) {                                   /* où l'on a touché, ramené sur la pastèque */
    var z = Math.sqrt(Math.max(0, 1 - x * x - y * y)), inv = m, d = [inv[0] * x + inv[1] * y + inv[2] * z, inv[4] * x + inv[5] * y + inv[6] * z, inv[8] * x + inv[9] * y + inv[10] * z], a = Math.acos(borne(d[2], -1, 1)), b = Math.atan2(d[1], d[0]);
    if (a > 1.28) return; var coeur = a < .15; if (coeur) a = .13; var n = coeur ? 6 : borne(Math.round(Math.PI * 2 * Math.sin(a) / .27), 6, 24), la = coeur ? .13 : .155, lb = Math.min(.17, Math.PI * Math.sin(a) / n * .90), prof = .115 + .05 * h(), i, d0 = T0 + (file.length ? Math.max(0, file[file.length - 1].t - T0) : 0);
    for (i = 0; i < n; i++) file.push({ t: d0 + .62 * (i + 1) / n, a: a, b: b + i / n * Math.PI * 2, la: la, lb: lb, prof: prof });
    coups++; fait(sec, true);
  }
  function saute(g, E) {                                     /* le copeau de chaque coup tombe sur la table */
    var x = Math.sin(g.a) * Math.cos(g.b), y = Math.sin(g.a) * Math.sin(g.b), z = Math.cos(g.a), A = [m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z];
    P.lance({ t0: T0, d: .42 + .16 * (A[1] + 1), A: A, B: [borne(A[0] * 1.2 + (h() - .5) * .8, E.debout ? -1.05 : -1.5, E.debout ? 1.05 : 1.15), -.938, .46 + h() * .46], h: .10 + h() * .12, rot: (h() - .5) * 9, cap: h() * 6, e: .62 + h() * .40 });
  }
  var s = partie('#cours', '#a9cf72', {
    especes: ['vierge'], rayon: 1, sol: [-.62, .80, .62],
    pret: function () { Fr = F.especes.vierge; vide(); var c = ['#f6d9cf', '#e8323f', '#f7b7ae', '#d3132c'].map(F.lin); P = window.TRANCHE.jets(window.TRANCHE.copeau(), 110, [[c[1], c[0]], [c[3], c[2]], [c[1], c[2]]]); },
    image: function (E, dt) {
      T0 += dt; var bouge = file.length > 0 || neuf || roule > 0;
      var coupe = false; while (file.length && file[0].t <= T0) { var g = file.shift(); gouge(g.a, g.b, g.la, g.lb, g.prof); saute(g, E); coupe = true; } if (coupe) adoucit(y0, y1);
      if (roule > 0) { roule = Math.max(0, roule - dt / 1.25); if (roule < .5 && roule + dt / 1.25 >= .5) vide(); if (roule === 0) pel = 0; }
      if (pel < 22) { pel += dt * 15; bouge = true; }
      if (!S.calme && hor.t > 1.5 && !coups && !montre && m && !roule) { montre = true; tour(0, 0); fait(sec, false); }          /* le premier tour, pour montrer */
      return P.avance(T0) || bouge;
    },
    dessine: function (E, lum) {
      if (neuf || C.gl !== F.corps0) { F.carteLibre(C, D, CL, CH); neuf = false; y0 = 9e9; y1 = -1; } else if (y1 > y0) { F.carteLignes(C, D, CL, y0, y1); y0 = 9e9; y1 = -1; }
      /* une autre pastèque : celle-ci roule vers la gauche, la suivante en revient, entière, et s'épluche */
      var u = 1 - roule, g = roule > 0 ? (u < .5 ? -Math.pow(u * 2, 2) : -Math.pow((1 - u) * 2, 2)) : 0, dx = g * (E.x / E.s + 1.9), rot = -dx / .965; m = F.m4(new Float32Array([Math.cos(rot), Math.sin(rot), 0, 0, -Math.sin(rot), Math.cos(rot), 0, 0, 0, 0, 1, 0, dx, 0, 0, 1]), F.pose(R, vire, 0));
      F.dessine({ cam: { cx: E.x, cy: E.y, s: E.s, d: 8, haut: .19, tour: 0 }, lum: lum, table: -.965, tapis: [-9, 9, -5, 5], mailles: P.L.length ? [P] : null, centre: [.25 + dx, -.35, .55], objets: [{ e: 'vierge', m: m, coupe: C.t, doux: [1, 0], pelure: roule > 0 && u >= .5 ? -1 : pel, taille: 99 }] });
    }
  });
  hote.addEventListener('click', function (e) {
    if (!m || roule > 0) return; var r = hote.getBoundingClientRect(), x = (e.clientX - r.left - s.E.x) / s.E.s, y = -(e.clientY - r.top - s.E.y) / s.E.s, l = Math.hypot(x, y); if (l > .99) return;
    var ca = Math.cos(.19), sa = Math.sin(.19), z = Math.sqrt(1 - l * l); tour(x, y * ca + z * sa); T.reveille && T.reveille();
  });
  sec.querySelector('.neuve').addEventListener('click', function () { if (!m || roule > 0) return; roule = 1; pel = 99; fait(sec, false); });
  main(s, .99); s.touche = tour; pretes(s); window.COURS = { tour: tour, s: s };
})();

/* ------------------------------------------------------------------ la lanterne sur l'eau */
(function () {
  var t = 0, L = [[0, 0, 1, .15, 0]].concat([[-4.3, -15, .95, .45, 1.4], [4.9, -19, 1, -.35, 3], [-2.6, -27, 1, .2, 5], [-14.5, -30, 1, .7, 2]]);
  pretes(partie('#histoire', '#08160f', {
    especes: ['pasteque', 'lanterne'], rayon: 1, sol: [.55, .75, -.35], vise: function () { return [.55, .75, -.35]; },
    image: function (E, dt) { if (S.calme) return false; t += dt; return true; },
    dessine: function (E, lum) {
      var texte = E.sec.querySelector('.texte'), libre = E.debout || texte.offsetTop > E.y + .06 * E.s;             /* fenêtre basse : pas de lanterne derrière le texte */
      lum.sol = [.10, .13, .20]; lum.ciel = [.030, .042, .060]; lum.table = [.05, .02, .012];
      F.dessine({ lueur: 1 + .05 * Math.sin(t * 7.3) * Math.sin(t * 2.1) + .03 * Math.sin(t * 13), cam: { cx: E.x, cy: E.y, s: E.s, d: 9, haut: .058, tour: 0, pres: 8.9, loin: 40 }, lum: lum, eau: { y: -.42, t: t + 3, onde: [0, 0, .9, .10] },
        objets: L.filter(function (l, i) { return libre || i !== 4; }).map(function (l, i) { var a = t * .9 + l[4]; return { e: i ? 'lanterne' : 'pasteque', m: F.pose(-.27 + .014 * Math.sin(a * 1.1), l[3] + .05 * Math.sin(t * .17 + l[4]), .018 * Math.sin(a), [l[0] + .06 * Math.sin(t * .23 + l[4]), .016 * Math.sin(a * 1.3), l[1]], l[2]) }; }) });
    }
  }));
})();

/* ------------------------------------------------------------------ la fin : la dernière tranche, bouchée par bouchée */
(function () {
  var sec = document.querySelector('#contact'), Q = window.TRANCHE, TR = null, P = null, n = 0, N = Q.bouches.length, psi = 0, w = 0, fini = false, h = horloge(sec, function (t) { if (t === 0 && n && !S.calme) { n = 0; psi = w = 0; fini = false; if (P) P.vide(); fait(sec, false); } }), g = F.hasard(19), DEB = 1.0, PAS = .19;
  pretes(partie('#contact', '#ff9fa6', {
    especes: ['pasteque'], rayon: 1, sol: [-.62, .80, .62], pret: function () { TR = Q.tranche(); P = Q.jets(Q.pepin(), 40, [[F.lin('#1c1210')]]); if (S.calme) { n = N; fini = true; fait(sec, true); } Q.mange(TR, n); },
    image: function (E, dt) {
      var v = S.calme ? N : borne(Math.floor((h.t - DEB) / PAS) + 1, 0, N), bouge = false;
      while (n < v) { var b = Q.bouches[n++], x = -Math.cos(b[1]) * b[0], y = -Math.sin(b[1]) * b[0], i; w += -x * 1.5 + (g() - .5) * .35; for (i = 0; i < (n % 2 ? 2 : 1); i++) P.lance({ t0: h.t, d: .34 + g() * .16, A: [x, y, .2], B: [Math.max(E.debout ? -1 : -.95, x * 1.3 + (g() - .5) * 1.9), -.950, .50 + g() * (E.debout ? .55 : 1.25)], h: .16 + g() * .2, rot: (g() - .5) * 16, cap: g() * 6, e: 1 }); bouge = true; }
      Q.mange(TR, n); if (n === N && (S.calme || h.t > DEB + N * PAS + .15) && !fini) { fini = true; fait(sec, true); }
      /* elle se balance sur sa croûte, sans glisser */
      w += (-psi * 26 - w * 1.9) * dt; psi += w * dt; if (Math.abs(psi) + Math.abs(w) > .0015) bouge = true; else psi = w = 0;
      return P.avance(h.t) || bouge;
    },
    dessine: function (E, lum) {
      TR.m = F.m4(new Float32Array([Math.cos(psi), Math.sin(psi), 0, 0, -Math.sin(psi), Math.cos(psi), 0, 0, 0, 0, 1, 0, -psi * .965, 0, 0, 1]), F.pose(-.04, .20, 0));
      F.dessine({ cam: { cx: E.x, cy: E.y, s: E.s, d: 8, haut: .19, tour: 0 }, lum: lum, table: -.965, tapis: [-9, 9, -5, 5], centre: [.25, -.4, .45], objets: [], tranches: [TR], mailles: P.L.length ? [P] : null });
    }
  }));
})();

function pretes(s) { (window.PARTIES = window.PARTIES || []).push(s); if (T.pret) T.ajoute(s); else document.addEventListener('toile-prete', function () { T.ajoute(s); }, { once: true }); }
})();
