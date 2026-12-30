/* La scène de l'accueil : « n[corde]ud » se serre, puis se défait au défilement et devient « dénoué ».
   Tout l'état se déduit du temps d'arrivée, du défilement et de la main qui tire : une image se redessine seulement si quelque chose a bougé. */
(function () {
  'use strict';
  const H = document.documentElement, Q = new URLSearchParams(location.search), PAS_A_PAS = Q.has('pas-a-pas'), CAPTURE = Q.has('capture');
  const id = (n) => document.getElementById(n);
  const section = id('noeud'), scene = id('scene'), toile = id('toile'), jauge = id('jauge'), jauge2 = id('jauge2');
  const sansScene = (e) => { // l'image fixe est moins haute que la scène : ce qu'on lisait plus bas ne bouge pas
    const y = scrollY, h = section ? section.offsetHeight : 0; H.classList.add('sans-scene'); H.classList.remove('avec-scene', 'arrivee');
    if (h && y >= h - 2) scrollTo({ top: y + section.offsetHeight - h, behavior: 'instant' }); if (e) console.info('Scène en image : ' + (e.message || e));
  };
  if (!section || H.classList.contains('calme') || Q.has('sans-gl')) return sansScene();

  const A = .15, T = .27, L = .72, LARG = L + T, ECART = .12, EP = .055, SERRE = 44, PENTE = .47; // corde, trait, lettres
  const borne = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, x) => a + (b - a) * x;
  const doux = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, doux5 = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
  const cloche = (x, c, l) => Math.exp(-((x - c) / l) * ((x - c) / l));

  let gl, C, N, F, pas, boites, X, prete = false, perdue = false;
  const DUREE = 2.4;
  const E = { t: H.classList.contains('arrivee') ? 0 : DUREE, p: 0, but: 0, tire: 0, tireV: 0, tireBut: 0, pince: 0, pinceT: 9, pinceX: 0 };
  let vue = { l: 0, h: 0, k: 1 }, G = null, sale = true, ech = 1, net = true, dessins = 0; // ech : finesse pendant le mouvement ; net : image nette, à l'arrêt

  /* ---------- la corde lâche sert aussi de chemin : le bout le refait à l'envers ---------- */
  const lire = (im, i, c) => X[(im * N + i) * 4 + c] / (c === 3 ? 2000 : 3000);
  const chemin = (q, o) => { // point du chemin au nœud q (Catmull-Rom), prolongé tout droit à droite
    if (q > N - 2) { const d = (q - (N - 2)) * pas; for (let c = 0; c < 4; c++) o[c] = lire(0, N - 2, c); o[0] += d; return o; }
    const i = Math.max(1, Math.floor(q)), f = q - i;
    for (let c = 0; c < 4; c++) { const a = lire(0, i - 1, c), b = lire(0, i, c), d = lire(0, i + 1, c), e = lire(0, Math.min(N - 1, i + 2), c); o[c] = b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }
    return o;
  };

  /* ---------- les deux lettres que le bout de la corde écrit en repassant : un « œ » d'un seul trait ---------- */
  let encreO, encreE;
  function preparerEncre() {
    const x = [80.4, 96.1, 119.1, 141.1, 146.4, 168.1, 191.4, 207.3], o = [0, 0, 0, 0];
    const suite = (a, b, n, sans) => { const s = []; for (let i = sans ? 1 : 0; i <= n; i++) { const q = a + (b - a) * i / n; chemin(q, o); s.push([o[0], o[1], q]); } return s; };
    const mil = (x[3] + x[4]) / 2;
    encreO = suite(mil, x[4], 5).concat(suite(x[4], x[5], 27, 1), suite(x[5], x[6], 27, 1), suite(x[3], mil, 5, 1));
    encreE = { barre: suite(x[6], x[7], 6), arc: suite(x[2] + 1.75, x[1], 27).concat(suite(x[4], x[3], 11, 1), suite(x[3], x[2] + 6.8, 20, 1)) };
  }
  const angles = (paliers) => { const s = []; paliers.forEach(([a, b, n], i) => { for (let k = i ? 1 : 0; k <= n; k++) s.push((a + (b - a) * k / n) * Math.PI / 180); }); return s; };
  const AO = angles([[0, 32, 5], [32, 180, 27], [180, 328, 27], [328, 360, 5]]), AE = angles([[0, 148, 26], [148, 212, 11], [212, 318, 20]]);
  const rond = (a, l, h) => { const c = Math.cos(a), s = Math.sin(a), g = (v) => Math.sign(v) * Math.pow(Math.abs(v), .95); return [l / 2 * 1.03 * g(c), h / 2 + ((h - T) / 2 + .012) * g(s)]; };
  /* m = 0 : là où était la corde ; m = 1 : la lettre finie. q : jusqu'où le bout est passé */
  function tracerO(m, h, q, cx) { const o = []; for (let i = 0; i < encreO.length; i++) { const a = encreO[i], b = rond(AO[i], L, h); if (m < .001 && a[2] > q) { if (o.length > 1) break; o.length = 0; continue; } o.push([mix(a[0] - cx, b[0], m), mix(a[1], b[1] + .5 - h / 2, m)]); } if (o.length === encreO.length) o.ferme = true; return o; }
  function tracerE(m, h, q, cx) {
    const b = [], a = []; let s = []; b.nu = [1, 1];
    encreE.barre.forEach((p, i, t) => { if (m > .001 || p[2] < q) b.push([mix(p[0] - cx, -L / 2 + L * i / (t.length - 1), m), mix(p[1], .5, m)]); });
    encreE.arc.forEach((p, i) => { const r = i ? rond(AE[i - 1], L, h) : [L / 2 * 1.02, h / 2 - T / 2]; if (m > .001 || p[2] < q) s.push([mix(p[0] - cx, r[0], m), mix(p[1], r[1] + .5 - h / 2, m)]); else if (s.length) { a.push(s); s = []; } });
    if (s.length) a.push(s); return [b].concat(a).filter((x) => x.length > 1);
  }

  /* ---------- la mise en page, lue sur la page : deux jauges disent où vont les deux mots ---------- */
  function mesurer() {
    const r = scene.getBoundingClientRect(), j = jauge.getBoundingClientRect(), g = jauge2.getBoundingClientRect(), cs = getComputedStyle(section);
    const h = parseFloat(cs.getPropertyValue('--haut-lettre')) || 1, h2 = parseFloat(cs.getPropertyValue('--haut-lettre2')) || 1, lignes = parseInt(cs.getPropertyValue('--lignes')) || 1;
    const k = PAS_A_PAS ? Math.min(devicePixelRatio || 1, 2) : Math.min(devicePixelRatio || 1, r.width * r.height > 2.4e6 ? 1.5 : 2) * (net ? 1 : ech);
    G = { l: r.width, h: r.height, j: { x: j.left - r.left, y: j.top - r.top, l: j.width, h: j.height }, g: { x: g.left - r.left, y: g.top - r.top, l: g.width, h: g.height }, haut: h, haut2: h2, lignes };
    const w = Math.round(r.width * k), v = Math.round(r.height * k);
    if (toile.width !== w || toile.height !== v || !vue.l) { toile.width = w; toile.height = v; C.taille(w, v); }
    vue = { l: w, h: v, k }; sale = true;
  }

  /* ---------- une image ---------- */
  const axe = [], S = new Float32Array(420000), tmp = [0, 0, 0, 0], ACCENT = 50 * Math.PI / 180;
  let fil = null, soleil, dernier = {};
  const boite = (k, j) => { const i = Math.min(F - 2, Math.floor(k)), f = k - i; return mix(boites[i * 4 + j], boites[i * 4 + 4 + j], f); };

  function etat() {
    const t = E.t, p = E.p, h = G.haut, h2 = G.haut2;
    // la tension : lâche, un temps, puis d'un coup
    const tendu = .16 * doux(.20, .84, t) + .84 * Math.pow(doux(.80, 1.10, t), 1.6), choc = t - 1.09, vit = choc > 0 && t < DUREE ? Math.exp(-choc * 5.2) * Math.sin(choc * 52) : 0;
    const defait = doux(.015, .315, p), k = borne(mix(SERRE * tendu, 0, defait) + E.tire * 4 * (1 - defait), 0, F - 1.001);
    const q0 = 58, q1 = 207.3 + 9, rep = borne((p - .325) / (.655 - .325), 0, 1), refait = rep * .86 + .14 * rep * rep * (3 - 2 * rep), qt = p > .324 ? mix(q0, q1, refait) : -1; // place du bout sur le chemin
    const range = doux5(.645, .745, p), b0 = boite(k, 0), b1 = boite(k, 1);
    // le mot « nœud »
    const pn = [b0 - ECART - LARG / 2, b1 + ECART + LARG / 2, b1 + 2 * ECART + LARG * 1.5], y0 = .5 - h / 2;
    const lache = [boite(0, 0) - ECART - LARG, boite(0, 1) + 2 * ECART + 2 * LARG], serre = [boite(SERRE, 0) - ECART - LARG, boite(SERRE, 1) + 2 * ECART + 2 * LARG];
    // le mot « dénoué », sur une ligne ou deux
    const cases = G.lignes > 1 ? [[0, 0], [1, 0], [0, 1], [1, 1], [2, 1], [3, 1]] : [0, 1, 2, 3, 4, 5].map((i) => [i, 0]), nb = G.lignes > 1 ? 4 : 6, ec2 = .13, larg2 = nb * LARG + (nb - 1) * ec2;
    const u2 = G.g.l / larg2, ligne = h2 + (G.lignes > 1 ? .5 + .62 : 0), hautMot = (G.lignes > 1 ? ligne : 0) + h2;
    const place = (i) => [cases[i][0] * (LARG + ec2) + LARG / 2 - larg2 / 2, (G.lignes > 1 ? (1 - cases[i][1]) * ligne : 0)];

    /* la caméra : trois plans, du mot au nœud, du nœud au mot */
    const vu = (l, cx, cy, x, y, u) => ({ d: G.l / u / 2, x: cx + (G.l / 2 - x) / u, y: cy - (G.h / 2 - y) / u }); // le point (cx, cy) tombe en (x, y) à l'écran
    const recul = t < DUREE ? doux5(1.02, 2.1, t) : 1, gA = mix(lache[0], serre[0], recul), dA = mix(lache[1], serre[1], recul), uA = G.j.l / (dA - gA);
    const a = vu(0, (gA + dA) / 2, .5, G.j.x + G.j.l / 2, G.j.y + G.j.h / 2, uA), portrait = G.h > G.l * 1.1;
    const b = { d: portrait ? 1.62 : Math.max(2.15, 1.18 * G.l / G.h), x: portrait ? 0 : mix(-.1, .25, rep), y: portrait ? .32 : .40 };
    const c = vu(0, 0, hautMot / 2, G.g.x + G.g.l / 2, G.g.y + G.g.h / 2, u2);
    const z1 = doux5(.01, .30, p), z2 = doux5(.62, .775, p), larg = Math.exp(mix(mix(Math.log(a.d), Math.log(b.d), z1), Math.log(c.d), z2));
    const cam = { d: larg, x: mix(mix(a.x, b.x, z1), c.x, z2), y: mix(mix(a.y, b.y, z1), c.y, z2), inc: 40 * Math.PI / 180 * z1 * (1 - z2), az: mix(-.30, .34, doux(.2, .66, p)) * z1 * (1 - z2) };
    cam.x += vit * .012; cam.y += vit * .006;

    /* les lettres */
    let n = 0; const m = (r) => doux5(.775 + .008 * r, .895 + .008 * r, p), ici = (x) => (qt < 0 ? 1 : 1 - doux(x - .5, x + .1, tete[0]));
    const tete = qt >= 0 ? chemin(qt, tmp).slice() : [-99, 0, 0, 0], e5 = Math.min(1, larg2 / (5 * LARG + 4 * ec2)), y5 = hautMot / 2 - h2 * e5 / 2 - (G.lignes > 1 ? .1 : 0);
    const poser = (tr, ep, o) => { n = Lettres.plaque(S, n, tr, T / 2, ep, o); };
    /* de sa place sur la corde, chaque lettre se range d'abord (n o e u d), puis change de rang (d é n o u é) ; rang : avant, après, ordre de départ */
    const aller = (x, y, avant, apres, r, pente, pivot, roulis) => {
      const g = m(r), x5 = (avant - 2) * (LARG + ec2) * e5, d = place(apres), arc = Math.sin(Math.PI * g), sens = d[0] > x5 ? 1 : -1, loin = Math.min(1, Math.abs(d[0] - x5) / 3 + .35);
      return { x: mix(mix(x, x5, range), d[0], g), y: mix(mix(y, y5, range), d[1], g), z: arc * (.35 + .16 * r) * loin, pente: pente * (1 - range) + arc * .16 * sens, pivot, roulis: (roulis || 0) * (1 - range) - arc * .12 * sens, e: mix(mix(1, e5, range), 1, g) };
    };
    const jolt = vit * .05, pousse = E.tire * .02, pe = PENTE + jolt, hm = mix(h, h2, range);
    const pose = [ici(pn[0]), ici(pn[1]), ici(pn[2])];                               // la plaque retombe quand la corde s'en va
    poser(Lettres.T.n(L, hm, T), EP, aller(pn[0] + pousse, y0, 0, 2, 1, -pe * pose[0], LARG / 2, vit * .02));
    poser(Lettres.T.u(L, hm, T), EP, aller(pn[1] - pousse, y0, 3, 4, 0, pe * pose[1], -LARG / 2, -vit * .02));
    poser(Lettres.T.d(L, hm, T, mix(h + .5 * Math.min(1.4, h), h2 + .5, range)), EP, aller(pn[2] - pousse * 2, y0, 4, 0, 4, pe * pose[2], -LARG / 2, vit * .025));
    if (qt > 90) { // « o » et « e », écrits par le bout de la corde
      const f = doux(.645, .745, p), co = -.62, ce = .62, ep = mix(.012, EP, f), bas = mix(0, .5 - h2 / 2, f), baisser = (v) => { const w = v.map((q) => [q[0], q[1] - bas]); w.ferme = v.ferme; w.nu = v.nu; return w; };
      const to = tracerO(f, h2, qt, co); if (to.length > 1) poser([baisser(to)], ep, aller(co, 0, 1, 3, 2, 0, 0));
      const te = tracerE(f, h2, qt, ce).map(baisser); if (te.length) poser(te, ep, aller(ce, 0, 2, 1, 3, 0, 0));
      const ac = doux5(.865, .935, p); if (ac > 0) { const d = place(1); poser(Lettres.T.accent(L, h2, T), EP, { x: d[0], y: d[1] + (1 - ac) * .5, z: (1 - ac) * 1.6, e: 1 }); }
    }
    const der = place(5), vient = doux5(.80, .915, p);
    if (vient > 0) poser(Lettres.T.e(L, h2, T), EP, { x: der[0] + (1 - vient) * (G.l - G.g.x - G.g.l + LARG * u2) / u2 * 1.3, y: der[1], z: Math.sin(Math.PI * vient) * .2, e: 1, roulis: (1 - vient) * -.5 });

    /* la corde */
    let i0 = 0, bout = -1, sBase = 0; const bx = larg * 1.35 + .6;
    const bossesDe = (x, z) => { // au-dessus du pied qui touche la page, en dessous de celui qui est relevé
      const [xn, xu, xd] = pn, f = 1 - range;
      if (x < b0 - .02) { z += (A - z) * cloche(x, xn - L / 2 + .15, .27) * pose[0] * f; z = Math.max(z, A + .215 * cloche(x, xn + L / 2 - .065, .2) * pose[0] * f); }
      if (x > b1 + .02) { for (const [c, w] of [[xu, pose[1]], [xd, pose[2]]]) { z += (A - z) * cloche(x, c + L / 2 - .13, .26) * w * f; z = Math.max(z, A + .215 * cloche(x, c - L / 2 + .065, .2) * w * f); } }
      return z;
    };
    if (qt < 0) {
      const i = Math.min(F - 2, Math.floor(k)), f = k - i, a = i * N * 4, b = a + N * 4;
      for (let j = 0; j < N; j++) { const q = j * 4; let x = mix(X[a + q], X[b + q], f) / 3000, y = mix(X[a + q + 1], X[b + q + 1], f) / 3000, z = mix(X[a + q + 2], X[b + q + 2], f) / 3000;
        z = bossesDe(x, z);
        if (x < b0 || x > b1) { const e = x < b0 ? b0 - x : x - b1, o = Math.sin(Math.min(e, 7) * 2.1) * doux(0, .5, e); y += o * (vit * .055 + E.pince * Math.exp(-E.pinceT * 3.2) * Math.sin(E.pinceT * 60) * .045 * (Math.sign(x) === Math.sign(E.pinceX) ? 1 : .25) + E.tire * E.tire * .012 * Math.sin(E.trem || 0)); }
        fil[q] = x; fil[q + 1] = y; fil[q + 2] = z; fil[q + 3] = mix(X[a + q + 3], X[b + q + 3], f) / 2000; }
    } else {
      const ax = der[0] - .085, ay = der[1] + h2 + T * .72, b = doux5(.640, .80, p), leve = 1 - doux5(.845, .925, p); bout = 0; sBase = q0 * pas;
      if (b > 0) couche(ax, ay, c, larg);
      for (let j = 0; j < N; j++) { const q = j * 4; chemin(qt + j, tmp); let z = bossesDe(tmp[0], tmp[2]);
        if (b > 0) { const w = Math.min(fini.length / 4 - 1, j) * 4; const l = leve * Math.exp(-j / 9); tmp[0] = mix(tmp[0], fini[w] + l * .42, b); tmp[1] = mix(tmp[1], fini[w + 1] + l * .26, b); z = mix(z, A, b) + Math.sin(Math.PI * Math.min(1, b * 1.15)) * .75 * Math.exp(-j / 40) + l * .22 * b; }
        fil[q] = tmp[0]; fil[q + 1] = tmp[1]; fil[q + 2] = z; fil[q + 3] = tmp[3]; }
    }
    let v0 = bout >= 0 ? 0 : 0, v1 = N - 1; if (bout < 0) while (v0 < N - 3 && fil[(v0 + 2) * 4] < cam.x - bx) v0++;
    while (v1 > v0 + 8 && (fil[(v1 - 2) * 4] > cam.x + bx || fil[(v1 - 2) * 4 + 1] > cam.y + larg * G.h / G.l * 1.35 + .8)) v1--;

    /* la rougeur : un disque net, parti du nœud, qui va jusqu'au coin le plus loin */
    const plein = Math.hypot(Math.abs(cam.x) + larg, Math.abs(cam.y - .5) + larg * G.h / G.l) + .4, pousseR = t < DUREE ? Math.pow(doux(.98, 1.54, t), 1.25) : 1;
    const rouge = mix(plein * pousseR, 0, 0) * (1 - doux(.01, .16, p)) + doux(.01, .16, p) * mix(1.5, 0, doux5(.16, .36, p)) * (pousseR > .5 ? 1 : 0);
    return { n, cam, larg, v0, v1, bout, sBase, rouge, chaud: borne(E.tire, 0, 1), k };
  }

  /* la pose finale : le bout rouge sert d'accent au dernier « é », la corde s'en va par le coin */
  let fini = new Float32Array(0), finiDe = '';
  function couche(ax, ay, c, larg) {
    const cle = [ax, ay, c.d, G.h, G.l].map((v) => v.toFixed(3)).join(); if (cle === finiDe) return; finiDe = cle;
    const ht = c.d * G.h / G.l, dx = Math.cos(ACCENT), dy = Math.sin(ACCENT), haut = c.y + ht - ay, dte = c.x + c.d - ax;
    const debut = [[ax, ay], [ax + dx * .3, ay + dy * .3], [ax + dx * .62, ay + dy * .62]], P = debut.concat(G.h > G.l
      ? [[ax + .60, ay + Math.min(1.02, haut * .52)], [ax + Math.min(.50, dte * .6), ay + Math.min(1.9, haut * .80)], [ax + Math.min(.95, dte * .9), ay + haut + .5], [ax + 2.2, ay + haut + 2.4], [ax + 4, ay + haut + 6], [ax + 6, ay + haut + 14]]
      : [[ax + .70, ay + .80], [ax + 1.20, ay + .95], [ax + 1.9, ay + .84], [ax + 3, ay + .9], [ax + 6, ay + 1.2], [ax + 14, ay + 1.2]]);
    const R = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], d = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; for (let k = 0; k < 40; k++) { const f = k / 40; R.push([0, 1].map((c) => b[c] + .5 * f * (d[c] - a[c] + f * (2 * a[c] - 5 * b[c] + 4 * d[c] - e[c] + f * (3 * (b[c] - d[c]) + e[c] - a[c]))))); } }
    fini = new Float32Array(N * 4); let s = 0, j = 0; for (let i = 0; i < N; i++) { const but = i * pas; while (j < R.length - 2 && s + Math.hypot(R[j + 1][0] - R[j][0], R[j + 1][1] - R[j][1]) < but) { s += Math.hypot(R[j + 1][0] - R[j][0], R[j + 1][1] - R[j][1]); j++; } const g = Math.hypot(R[j + 1][0] - R[j][0], R[j + 1][1] - R[j][1]), f = (but - s) / g; fini[i * 4] = mix(R[j][0], R[j + 1][0], f); fini[i * 4 + 1] = mix(R[j][1], R[j + 1][1], f); }
  }

  const CH = GL.lumiere('#f0553a'), CF = GL.lumiere('#d8351d');
  function dessiner() {
    if (!prete || perdue) return; const e = etat(), U = C.U, r = G.l / G.h, dh = e.larg / r, dist = dh / Math.tan(12 * Math.PI / 180), c = e.cam;
    C.axe(fil); C.lettres(S.subarray(0, e.n), e.n / 7);
    U.uAx = [N, e.v0, e.v1, pas]; U.uCorde = [A, e.sBase, 0, 0]; U.uBouts = [e.sBase, 0, e.bout >= 0 ? 1 : 0, 0]; U.uPage = [0, .5, e.rouge, e.larg / G.l * 1.1 / Math.min(2, vue.k) + .0005]; U.uChaud = CH.map((v, i) => mix(v, CF[i], e.chaud));
    U.uFin = borne(.62 - .05 * e.larg, .16, .5) * Math.min(1, vue.k / 1.5 + .2);
    const oeil = [c.x + dist * Math.sin(c.inc) * Math.sin(c.az), c.y - dist * Math.sin(c.inc) * Math.cos(c.az), dist * Math.cos(c.inc)], m = 1.12 + .42 * Math.sin(c.inc);
    C.lumieres([c.x - e.larg * m - .3, c.y - dh * m - .3 , 2 * e.larg * m + .6, 2 * dh * (m + .5 * Math.sin(c.inc)) + .6], soleil, 1.3);
    C.montrer(GL.mul(GL.perspective(dh, r, dist, dist * .35, dist * 3), GL.regard(oeil, [c.x, c.y, 0], [0, 1, 0])), oeil); dernier = e; sale = false; dessins++;
  }
  const affiner = () => prete && !perdue && C.affiner();

  /* ---------- le temps ---------- */
  const defile = () => { const r = section.getBoundingClientRect(); return borne(-r.top / Math.max(1, r.height - innerHeight), 0, 1); };
  function avancer(dt, muet) {
    const p0 = E.p; E.but = defile();
    if (E.t < DUREE) { E.t = Math.min(DUREE, E.t + dt * (E.but > .02 ? 3 : 1)); sale = true; }
    const d = E.but - E.p; E.p = Math.abs(d) < .00005 ? E.but : E.p + d * (1 - Math.exp(-dt * 10)); if (E.p !== p0) sale = true;
    // la main : un ressort
    if (E.tireBut || Math.abs(E.tire) > .001 || Math.abs(E.tireV) > .001) { const raide = E.tireBut ? 260 : 420; E.tireV += (raide * (E.tireBut - E.tire) - 20 * E.tireV) * Math.min(dt, .02); E.tire += E.tireV * Math.min(dt, .02); E.trem = (E.trem || 0) + dt * 95; sale = true; } else E.tire = E.tireV = 0;
    if (E.pinceT < 1.6) { E.pinceT += dt; sale = true; }
    if (!dit && E.t >= 1.35) { dit = true; H.classList.add('dite'); }
    if (sale) { const e = E.p; section.dataset.temps = e < .045 ? 0 : e < .30 ? 1 : e < .68 ? 2 : e < .86 ? 0.5 : 3; if (!muet) dessiner(); }
  }

  /* ---------- la main qui tire ---------- */
  let doigt = null;
  scene.addEventListener('pointerdown', (e) => { if (e.button || E.p > .02 || E.t < DUREE - .6 || e.target.closest('a,button')) return; doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, pris: e.pointerType === 'mouse' }; if (doigt.pris) { scene.setPointerCapture(e.pointerId); H.classList.add('tire'); } });
  scene.addEventListener('pointermove', (e) => {
    if (doigt && e.pointerId === doigt.id) { const dx = e.clientX - doigt.x, dy = e.clientY - doigt.y; if (!doigt.pris && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) { doigt.pris = true; H.classList.add('tire'); } if (doigt.pris) { const l = Math.min(420, innerWidth * .6); E.tireBut = 1 - Math.exp(-Math.abs(dx) / l * 2.2); if (E.tireBut > .35) H.classList.add('vu-la'); } return; }
    if (e.pointerType !== 'mouse' || !G || E.p > .02 || E.t < DUREE) return; // la souris frôle la corde : elle vibre
    const y = e.clientY - scene.getBoundingClientRect().top - G.j.y - G.j.h / 2, c = Math.sign(y); if (E.cote && c && c !== E.cote) { E.pince = borne(Math.abs(e.movementY || 0) / 24, .25, 1); E.pinceT = 0; E.pinceX = e.clientX - G.l / 2; } E.cote = c || E.cote;
  });
  const lacher = (e) => { if (doigt && e.pointerId === doigt.id) { doigt = null; E.tireBut = 0; H.classList.remove('tire'); setTimeout(() => H.classList.remove('vu-la'), 900); } };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => scene.addEventListener(n, lacher));

  /* ---------- la boucle : rien ne tourne quand rien ne bouge ou que la scène est hors de l'écran ---------- */
  let dit = false, avantT = 0, enVue = true, lents = 0, repos = 0, peint = false;
  function boucle(t) {
    requestAnimationFrame(boucle); const brut = t - avantT, dt = Math.min(.05, brut / 1000 || .016); avantT = t; if (!prete || perdue || !enVue || document.hidden) { peint = false; return; }
    // appareil lent : moins de points tant que ça bouge, et l'image redevient nette dès que ça s'arrête
    if (peint) { if (brut > 34 && brut < 500) { if (++lents > 7 && ech > .5) { ech *= .75; lents = 0; net = false; mesurer(); } } else lents = Math.max(0, lents - .34); }
    const n = dessins; avancer(dt); peint = dessins !== n;
    if (peint) { repos = 0; if (net && ech < 1) { net = false; mesurer(); dessiner(); } } else if ((repos += dt) > (net ? .08 : .4)) { if (!net) { net = true; mesurer(); dessiner(); } else if (C.tours < C.TOURS) { if (brut > 90 && C.tours > 2) C.tours = C.TOURS; else affiner(); } }
  }

  async function demarrer() {
    const [b] = await Promise.all([fetch('data/noeud.bin').then((r) => { if (!r.ok) throw new Error('fil introuvable'); return r.arrayBuffer(); })]);
    return lancer(b);
  }
  async function lancer(b) {
    [N, F] = new Int32Array(b, 0, 2); pas = new Float32Array(b, 8, 1)[0]; boites = new Float32Array(b, 12, F * 4); X = new Int16Array(b, 12 + F * 16); fil = new Float32Array(N * 4); preparerEncre();
    gl = toile.getContext('webgl2', { antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: CAPTURE }); if (!gl) throw new Error('pas de WebGL2');
    const petit = Math.min(screen.width, screen.height) < 820; soleil = GL.unit([-.42, .53, .76]);
    C = Corde(gl, petit ? { noeuds: N, ombre: 1536, anneaux: 560, tours: 36, nb: 6, no: 10, poils: 4200 } : { noeuds: N }); await C.prets(); if (H.classList.contains('sans-scene')) throw new Error('trop long'); C.matiere();
    Object.assign(C.U, { uCoton: GL.lumiere('#efe6d6'), uRouge: GL.lumiere('#e8432a'), uEncre: GL.lumiere('#20121c'), uFond: GL.lumiere('#a9cbef') });
    mesurer(); prete = true; E.p = E.but = defile(); if (E.p > .02) E.t = DUREE;
    if (E.t >= DUREE) { dit = true; H.classList.add('dite'); }
    dessiner(); gl.flush(); H.classList.add('avec-scene');
    window.__scene = { avancer, dessiner, affiner, E, gl, C, get G() { return G; }, get etat() { return dernier; }, get tours() { return C.tours; }, mesurer, DUREE };
    if (!PAS_A_PAS) requestAnimationFrame((t) => { avantT = t; boucle(t); });
  }
  toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); perdue = true; sansScene('contexte perdu'); });
  let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (prete) { mesurer(); if (PAS_A_PAS) dessiner(); } }, 60); });
  guetter(section, '10% 0px', (la) => { enVue = la; if (la) sale = true; });
  (window.__noeud ? Promise.resolve(lancer(window.__noeud)) : demarrer()).catch((e) => { sansScene(e); window.__scene = window.__scene || null; });
})();
