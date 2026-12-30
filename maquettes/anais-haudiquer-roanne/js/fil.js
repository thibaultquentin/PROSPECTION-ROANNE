/* « On remonte le fil » : une corde le long de la liste ; chaque ligne cochée y fait un vrai nœud.
   La liste est faite de cases à cocher ordinaires : sans WebGL, elle marche pareil, avec un nœud dessiné. */
(function () {
  'use strict';
  const H = document.documentElement, boite = document.getElementById('filListe'), toile = document.getElementById('filToile'); if (!boite || !toile) return;
  const lignes = [...boite.querySelectorAll('.ligne')], cases = lignes.map((l) => l.querySelector('input')), Q = new URLSearchParams(location.search), PAS_A_PAS = Q.has('pas-a-pas');
  const calme = H.classList.contains('calme'), A = .15, PAR_LIGNE = 1.22, PAS = .0758, LARGE = 760, DEBUT = 11; // une ligne vaut 1,22 hauteur de lettre
  const borne = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, x) => a + (b - a) * x, doux = (x) => { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  let gl, C, X, n, F, morceaux, G = null, etat = lignes.map((l, i) => ({ g: cases[i].checked ? 1 : 0, s: 0, h: 0 })), pret = false, sale = true, vue = {}, enCours = false;
  const fil = new Float32Array(LARGE * 4);

  /* chaque image du nœud : ce qui va du bord de la ligne au bord suivant, les deux brins ramenés dans l'axe */
  function preparer() {
    const demi = PAR_LIGNE / 2 - .02; morceaux = [];
    for (let f = 0; f < F; f++) {
      const P = []; let a = 0, b = n - 1; const x = (i) => X[(f * n + i) * 3] / 3000;
      while (x(a + 1) < -demi) a++; while (x(b - 1) > demi) b--;
      for (let i = a; i <= b; i++) { const q = (f * n + i) * 3; P.push([X[q] / 3000, X[q + 1] / 3000, X[q + 2] / 3000]); }
      const k = P.length, my = P.reduce((s, p) => s + p[1], 0) / k; // le nœud est centré sur la corde, ses brins la rejoignent
      for (let i = 0; i < k; i++) { const w = doux(Math.min(i, k - 1 - i) / Math.max(4, k * .16)); P[i] = [borne(P[i][0], -demi - 1, demi + 1), (P[i][1] - my * .55) * w, mix(A, P[i][2], w)]; }
      P[0][0] = -demi; P[k - 1][0] = demi; const L = [0]; for (let i = 1; i < k; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
      const R = [], m = 64; for (let i = 0, j = 0; i < m; i++) { const s = L[k - 1] * i / (m - 1); while (j < k - 2 && L[j + 1] < s) j++; const t = (s - L[j]) / (L[j + 1] - L[j]); R.push([0, 1, 2].map((c) => mix(P[j][c], P[j + 1][c], t))); }
      morceaux.push(R);
    }
  }
  function mesurer() {
    const b = boite.getBoundingClientRect(), r = toile.getBoundingClientRect(), R = lignes.map((l) => l.getBoundingClientRect()), u = R[0].height / PAR_LIGNE, k = Math.min(PAS_A_PAS ? 2 : 2.5, devicePixelRatio || 1);
    G = { u, l: r.width / u, h: r.height / u, y: R.map((q) => (r.top - q.top - q.height / 2) / u), pas: 0 }; // y : milieu de chaque ligne, 0 en haut de la toile
    const w = Math.round(r.width * k), h = Math.round(r.height * k); if (w === vue.l && h === vue.h) return; vue = { l: w, h }; toile.width = w; toile.height = h; C.taille(w, h);
  }

  /* la corde entière, du bout du haut au bout du bas */
  function tracer() {
    const P = [], onde = (y) => .035 * Math.sin(y * .83 + 1.3) + .025 * Math.sin(y * 1.9), pose = (x, y, z) => P.push([x + onde(y), y, z]), demi = PAR_LIGNE / 2;
    const haut = G.y[0] + demi + .62, bas = G.y[G.y.length - 1] - demi - .62;
    for (let y = haut; y > G.y[0] + demi; y -= .08) pose(0, y, A);
    lignes.forEach((l, i) => {
      const e = etat[i], y = G.y[i], g = borne(e.g, 0, 1);
      if (g < .004) { for (let k = 0; k < 18; k++) { const t = k / 18; pose(e.h * .17 * Math.sin(Math.PI * t) ** 2, y + demi - 2 * demi * t, A); } return; }
      const m = doux(g / .3), f = mix(DEBUT, F - 1.001, Math.pow(borne((g - .16) / .84, 0, 1), .8)), a = morceaux[Math.floor(f)], b = morceaux[Math.min(F - 1, Math.floor(f) + 1)], w = f - Math.floor(f), miroir = i % 2 ? -1 : 1, envers = i % 4 > 1;
      for (let k = 0; k < 63; k++) { const t = k / 63, j = envers ? 63 - k : k, px = mix(a[j][0], b[j][0], w) * (envers ? -1 : 1), py = mix(a[j][1], b[j][1], w), pz = mix(a[j][2], b[j][2], w); pose(mix(0, -py * miroir, m), y - mix(-demi + 2 * demi * t, px, m), mix(A, pz, m)); }
    });
    for (let y = G.y[G.y.length - 1] - demi; y > bas; y -= .08) pose(0, y, A); pose(0, bas, A);
    // même pas partout
    let L = 0; const S = [0]; for (let i = 1; i < P.length; i++) S.push(L += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]));
    const N = Math.min(LARGE - 2, Math.ceil(L / PAS)), pas = L / (N - 1);
    for (let i = 0, j = 0; i < N; i++) { const s = pas * i; while (j < P.length - 2 && S[j + 1] < s) j++; const t = borne((s - S[j]) / (S[j + 1] - S[j] || 1), 0, 1); for (let c = 0; c < 3; c++) fil[i * 4 + c] = mix(P[j][c], P[j + 1][c], t); }
    // angle de la matière : elle suit la corde sans se tordre
    let d = null, th = 0, T0 = null;
    for (let i = 0; i < N; i++) {
      const a = Math.max(0, i - 1) * 4, b = Math.min(N - 1, i + 1) * 4, T = GL.unit([fil[b] - fil[a], fil[b + 1] - fil[a + 1], fil[b + 2] - fil[a + 2]]), nn = GL.unit([-T[2] * T[0], -T[2] * T[1], 1 - T[2] * T[2]]), bb = GL.vec(T, nn);
      if (d) { const v = GL.vec(T0, T), c = T0[0] * T[0] + T0[1] * T[1] + T0[2] * T[2], k = (v[0] * d[0] + v[1] * d[1] + v[2] * d[2]) / (1 + c), w = GL.vec(v, d); d = GL.unit([d[0] * c + w[0] + v[0] * k, d[1] * c + w[1] + v[1] * k, d[2] * c + w[2] + v[2] * k]); const x = Math.atan2(d[0] * bb[0] + d[1] * bb[1] + d[2] * bb[2], d[0] * nn[0] + d[1] * nn[1] + d[2] * nn[2]); th += Math.atan2(Math.sin(x - th), Math.cos(x - th)); } else d = nn;
      T0 = T; fil[i * 4 + 3] = th;
    }
    for (let i = N; i < LARGE; i++) for (let c = 0; c < 4; c++) fil[i * 4 + c] = fil[(N - 1) * 4 + c];
    return { N, pas, L };
  }
  function dessiner() {
    if (!pret) return; const t = tracer(), U = C.U; C.axe(fil);
    U.uAx = [LARGE, 0, t.N - 1, t.pas]; U.uCorde = [A, 0, 0, 0]; U.uBouts = [0, t.L, 1, 1]; U.uPage = [0, 1e4, 0, .01]; U.uFin = .22;
    const cx = 0, cy = -G.h / 2, dist = 60, oeil = [cx, cy, dist], vp = GL.mul(GL.perspective(G.h / 2, G.l / G.h, dist, 40, 70), GL.regard(oeil, [cx, cy, 0], [0, 1, 0]));
    C.lumieres([-G.l / 2 - .3, -G.h - .3, G.l + .6, G.h + .6], GL.unit([-.42, .53, .76]), .9);
    C.montrer(vp, oeil); sale = false;
  }
  /* un nœud se serre en une demi-seconde, avec un léger retour ; il se défait plus vite */
  function avancer(dt) {
    let bouge = sale;
    etat.forEach((e, i) => {
      const but = cases[i].checked ? 1 : 0; if (e.g !== but) { e.g = calme ? but : but ? Math.min(1, e.g + dt / .5) : Math.max(0, e.g - dt / .32); bouge = true; }
      const hb = e.sur && !but ? 1 : 0; if (Math.abs(e.h - hb) > .002 || Math.abs(e.s) > .01) { e.s += ((hb - e.h) * 320 - e.s * 17) * Math.min(dt, .02); e.h += e.s * Math.min(dt, .02); bouge = true; } else e.h = hb;
    });
    if (bouge) dessiner(); return bouge;
  }
  let avant = 0; const boucle = (t) => { const brut = t - avant, dt = Math.min(.05, brut / 1000 || .016); avant = t; if (pret && (avancer(dt) || (brut < 90 || C.tours < 3) && C.affiner())) requestAnimationFrame(boucle); else enCours = false; }; // rien ne bouge plus : l'image s'affine, puis tout s'arrête
  const reveiller = () => { if (pret && !enCours && !PAS_A_PAS) { enCours = true; avant = performance.now(); requestAnimationFrame(boucle); } };
  cases.forEach((c, i) => c.addEventListener('change', reveiller));
  lignes.forEach((l, i) => { l.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { etat[i].sur = true; reveiller(); } }); l.addEventListener('pointerleave', () => { etat[i].sur = false; reveiller(); }); });

  async function demarrer() {
    if (Q.has('sans-gl')) return; const b = window.__simple || await fetch('data/simple.bin').then((r) => { if (!r.ok) throw new Error('fil introuvable'); return r.arrayBuffer(); });
    [n, F] = new Int32Array(b, 0, 2); X = new Int16Array(b, 12); preparer();
    gl = toile.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: PAS_A_PAS }); if (!gl) return;
    C = Corde(gl, { noeuds: LARGE, ombre: 2048, anneaux: 1400, tours: 30, nb: 6, no: 12, poils: 9000, haut: [128, 1024] }); await C.prets(); C.matiere();
    Object.assign(C.U, { uCoton: GL.lumiere('#efe6d6'), uRouge: GL.lumiere('#e8432a'), uEncre: GL.lumiere('#20121c'), uFond: GL.lumiere('#a9cbef'), uChaud: GL.lumiere('#f0553a') });
    mesurer(); pret = true; dessiner(); boite.classList.add('en-corde'); reveiller(); // une case a pu être cochée pendant la préparation
    let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { mesurer(); dessiner(); reveiller(); }, 60); }).observe(boite);
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pret = false; boite.classList.remove('en-corde'); });
    window.__fil = { avancer, dessiner, etat, gl, C };
  }
  guetter(boite, '120% 0px', (la, o) => { if (la) { o.disconnect(); demarrer().catch((e) => console.info('Corde en dessin : ' + e.message)); } });
})();
