/* « Ne pas forcer » : une corde en travers du rouge, et un nœud que l'on défait en passant la main dessus.
   Doucement, il vient ; trop vite, il se resserre. Le nœud est celui de la liste (data/simple.bin) : c'est un vrai,
   donc son bout doit refaire le chemin à l'envers avant que la corde se rallonge. */
(function () {
  'use strict';
  const H = document.documentElement, id = (n) => document.getElementById(n), section = id('seance'), boite = id('defaire'), toile = id('defaireToile'), jauge = id('defaireJauge'), mot = id('defaireMot'), bouton = id('defaireBouton');
  const Q = new URLSearchParams(location.search), PAS_A_PAS = Q.has('pas-a-pas'); if (!boite) return;
  const sans = (e) => { boite.hidden = true; if (e) console.info('Nœud à défaire absent : ' + (e.message || e)); };
  if (H.classList.contains('calme') || Q.has('sans-gl')) return sans();

  const A = .15, NOEUDS = 224, REPOS = 22, LACHE = 3, LIBRE = .5, DOUX = 4.2, FORT = 8.5, ASSEZ = 9; // vitesses en hauteurs de lettre par seconde ; ASSEZ : le chemin à faire avec la main
  const borne = (x, a, b) => Math.min(b, Math.max(a, x)), mix = (a, b, x) => a + (b - a) * x, doux = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, doux5 = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
  const lancer = (x) => { x = borne(x, 0, 1); return x * (.3 + x * (2.4 - 1.7 * x)); }; // déjà en route au départ, arrêtée à l'arrivée
  const MOTS = { debut: mot.innerHTML, fort: 'Trop fort&nbsp;: <span class="lie">il se resserre.</span>', doux: 'Voilà, <span class="lie">il vient.</span>', fini: 'Défait. <span class="lie">Et vous n’avez</span> <span class="lie">pas forcé.</span>' };

  let gl, C, X, n, F, pas, G = null, vue = {}, pret = false, enVue = false, enCours = false, sale = true, coupe = 0;
  /* d : 0 serré, .5 lâche, 1 défait ; but : où la main l'a mené ; choc : temps depuis le dernier geste trop vif */
  const E = { d: 0, v: 0, but: 0, choc: 9, sens: 0, temps: 0, dit: 'debut' };
  const fil = new Float32Array(NOEUDS * 4), phi = new Float32Array(NOEUDS), lg = new Float32Array(NOEUDS);

  /* ---------- la corde : le nœud 0 est le bout rouge, à droite ; on remonte vers la gauche ---------- */
  const lire = (f, j, c) => X[(f * n + j) * 3 + c] / 3000;
  const image = (f, j, o) => { // pose f (entière), point j du fil ; avant le début, la corde continue tout droit
    if (j <= 1) { o[0] = lire(f, 1, 0) + (j - 1) * pas; o[1] = 0; o[2] = A; return o; }
    const i = Math.min(n - 3, Math.floor(j)), t = j - i;
    for (let c = 0; c < 3; c++) { const a = lire(f, i - 1, c), b = lire(f, i, c), d = lire(f, i + 1, c), e = lire(f, i + 2, c); o[c] = b + .5 * t * (d - a + t * (2 * a - 5 * b + 4 * d - e + t * (3 * (b - d) + e - a))); }
    return o;
  };
  /* d'une pose à la suivante, la corde bouge plus ou moins : la main la fait toujours avancer du même pas */
  const route = []; const mesurerRoute = () => { let s = 0; route.length = 0; route.push(0); for (let f = REPOS; f > LACHE; f--) { let m = 0; for (let j = 0; j < n; j++) m = Math.max(m, Math.hypot(lire(f, j, 0) - lire(f - 1, j, 0), lire(f, j, 1) - lire(f - 1, j, 1), lire(f, j, 2) - lire(f - 1, j, 2))); route.push(s += m); } };
  const pose = (x) => { const but = x * route[route.length - 1]; let i = 0; while (i < route.length - 2 && route[i + 1] < but) i++; return REPOS - i - borne((but - route[i]) / (route[i + 1] - route[i]), 0, 1); };
  const oa = [0, 0, 0], ob = [0, 0, 0];
  function tracer() {
    const d = E.d, N = NOEUDS;
    if (d <= LIBRE) { // il se desserre, d'une pose simulée à la suivante
      const p = d < 0 ? mix(REPOS, F - 1, borne(-d / .1, 0, 1)) : pose(d / LIBRE), f = Math.min(F - 2, Math.floor(p)), w = p - f;
      for (let k = 0; k < N; k++) { image(f, coupe - k, oa); image(f + 1, coupe - k, ob); for (let c = 0; c < 3; c++) fil[k * 4 + c] = mix(oa[c], ob[c], w); }
    } else { // le bout repasse dans la boucle, puis la corde se déroule
      const t = (d - LIBRE) / (1 - LIBRE), fin = Math.min(82, 20 + (G.bout - lire(LACHE, 20, 0)) / pas), S = (coupe - fin) * lancer(t / .64), u = doux5(.40, 1, t), je = coupe - S, plat = doux(100.7 - 1.5, 100.7 - 9, je);
      for (let k = 0; k < N; k++) { const j = je - k; image(LACHE, j, oa); fil[k * 4] = oa[0]; fil[k * 4 + 1] = oa[1]; fil[k * 4 + 2] = mix(oa[2], A, plat * doux(38, 42, j) * doux(60, 56, j)); }
      if (u > 0) { // chaque morceau perd peu à peu son virage, en partant de la gauche, qui ne bouge pas
        const K = Math.min(N - 2, Math.ceil(je - 20)); let a = 0; phi[K] = 0;
        for (let k = K - 1; k >= 0; k--) { const dx = fil[k * 4] - fil[k * 4 + 4], dy = fil[k * 4 + 1] - fil[k * 4 + 5], b = Math.atan2(dy, dx); a += Math.atan2(Math.sin(b - a), Math.cos(b - a)); phi[k] = a; lg[k] = Math.hypot(dx, dy); }
        let x = fil[K * 4], y = fil[K * 4 + 1]; const reste = Math.max(0, G.bout - lire(LACHE, 20, 0) - (fin - 20) * pas) * u; // grand écran : la corde avance encore un peu
        for (let k = K - 1; k >= 0; k--) { const b = phi[k] * (1 - u), l = mix(lg[k], pas, doux(0, .4, u)); x += Math.cos(b) * l; y += Math.sin(b) * l; const leve = Math.sin(Math.PI * borne(u, 0, 1)) * Math.exp(-k / 26) * .5; fil[k * 4] = x; fil[k * 4 + 1] = y; fil[k * 4 + 2] = mix(fil[k * 4 + 2], A, doux(0, .5, u)) + leve; }
        if (reste) for (let k = 0; k < N; k++) fil[k * 4] += reste;
      }
    }
    // une corde posée n'est jamais tout à fait droite ; pincée, elle vibre
    const calme = doux(.55, 1, d), vibre = E.choc < 1.4 ? Math.exp(-E.choc * 4.2) * Math.sin(E.choc * 62) * .075 : 0;
    for (let k = 0; k < N; k++) { const x = fil[k * 4], loin = Math.max(calme, doux(.9, 2, Math.abs(x))), bord = doux(0, .5, Math.abs(x) - .5); fil[k * 4 + 1] += loin * (.034 * Math.sin(x * .9 + .6) + .02 * Math.sin(x * 2.1)) + bord * vibre * Math.sin(Math.min(7, Math.abs(x)) * 2.1); }
    // angle de la matière : la gauche ne tourne pas, le bout est libre
    let e = null, th = 0, T0 = null;
    for (let k = N - 1; k >= 0; k--) {
      const a = Math.max(0, k - 1) * 4, b = Math.min(N - 1, k + 1) * 4, T = GL.unit([fil[b] - fil[a], fil[b + 1] - fil[a + 1], fil[b + 2] - fil[a + 2]]), nn = GL.unit([-T[2] * T[0], -T[2] * T[1], 1 - T[2] * T[2]]), bb = GL.vec(T, nn);
      if (e) { const v = GL.vec(T0, T), c = T0[0] * T[0] + T0[1] * T[1] + T0[2] * T[2], q = (v[0] * e[0] + v[1] * e[1] + v[2] * e[2]) / (1 + c), w = GL.vec(v, e); e = GL.unit([e[0] * c + w[0] + v[0] * q, e[1] * c + w[1] + v[1] * q, e[2] * c + w[2] + v[2] * q]); const x = Math.atan2(e[0] * bb[0] + e[1] * bb[1] + e[2] * bb[2], e[0] * nn[0] + e[1] * nn[1] + e[2] * nn[2]); th += Math.atan2(Math.sin(x - th), Math.cos(x - th)); } else e = nn;
      T0 = T; fil[k * 4 + 3] = th;
    }
    let v = 8; while (v < N - 2 && fil[v * 4] > G.gauche - .6) v++; return v;
  }

  /* ---------- la place : une jauge va du milieu du nœud au bout de la corde, haute d'une unité ---------- */
  function mesurer() {
    const r = toile.getBoundingClientRect(), j = jauge.getBoundingClientRect(), u = j.height, k = Math.min(PAS_A_PAS ? 2 : r.width > 1500 ? 1.5 : 2, devicePixelRatio || 1);
    G = { u, l: r.width / u, h: r.height / u, x: (j.left - r.left) / u, y: (j.top - r.top) / u, bout: 0, gauche: -(j.left - r.left) / u };
    G.dist = Math.max(G.l / 2, G.h * .8) * 2.95; const x = G.l / 2 - G.x; G.bout = x + (j.width / u - x) * (1 - 1.5 * A / G.dist); // la corde est un peu au-dessus de la page, donc un peu plus près de l'œil
    coupe = n - 1; while (coupe > 1 && lire(REPOS, coupe - 1, 0) > G.bout) coupe--; const a = lire(REPOS, coupe - 1, 0), b = lire(REPOS, coupe, 0); coupe = coupe - 1 + borne((G.bout - a) / (b - a), 0, 1);
    const w = Math.round(r.width * k), h = Math.round(r.height * k); if (w !== vue.l || h !== vue.h) { vue = { l: w, h, k }; toile.width = w; toile.height = h; C.taille(w, h); } sale = true;
  }
  function dessiner() {
    if (!pret) return; const v = tracer(), U = C.U, l = G.l / 2, h = G.h / 2, x = l - G.x, y = G.y - h, dist = G.dist; C.axe(fil);
    U.uAx = [NOEUDS, 0, v, pas]; U.uCorde = [A, 0, 0, 0]; U.uBouts = [0, 0, 1, 0]; U.uPage = [0, 0, 1e4, .01]; U.uFin = .34 * Math.min(1, vue.k / 1.5 + .2);
    C.lumieres([x - l - .3, y - h - .3, 2 * l + .6, 2 * h + .6], GL.unit([-.42, .53, .76]), 1);
    C.montrer(GL.mul(GL.perspective(h, l / h, dist, dist * .5, dist * 1.4), GL.regard([x, y, dist], [x, y, 0], [0, 1, 0])), [x, y, dist]); sale = false;
  }

  /* ---------- la main ---------- */
  const dire = (q) => { if (q === E.dit) return; E.dit = q; mot.innerHTML = MOTS[q]; bouton.textContent = q === 'fini' ? 'Refaire le nœud' : 'Défaire le nœud'; boite.classList.toggle('defait', q === 'fini'); };
  const presDe = (x, y) => { let m = 1e9; for (let k = 0; k < NOEUDS; k += 2) m = Math.min(m, Math.hypot(fil[k * 4] - x, fil[k * 4 + 1] - y)); return m; };
  let main = null, vit = 0, dernierFort = 0, lent = 0; // lent : depuis combien de temps la main va doucement
  function passer(px, py, t, large) {
    const r = toile.getBoundingClientRect(), x = (px - r.left) / G.u - G.x, y = G.y - (py - r.top) / G.u, pres = presDe(x, y) < large; boite.classList.toggle('dessus', pres);
    if (!main || t - main.t > 120) { main = { x, y, t }; vit = 0; return; } if (t - main.t < 4) return;
    const l = Math.hypot(x - main.x, y - main.y), dt = t - main.t, v = l * 1000 / dt; vit += (v - vit) * Math.min(1, dt / 45); main = { x, y, t };
    if (!pres || E.sens || E.d > LIBRE) return;
    if (vit > FORT) { lent = 0; if (t - dernierFort > 380) { dernierFort = t; E.but = Math.max(-.1, E.but - .2); E.choc = 0; E.temps = 0; dire('fort'); } }
    else if (t - dernierFort > 260) { lent += dt; E.but = Math.min(LIBRE + .001, Math.max(0, E.but) + LIBRE * l / ASSEZ * doux(FORT, DOUX, vit)); if (E.dit !== 'doux' && lent > 320 && (E.temps > .9 || E.dit === 'debut') && E.but > .03) { E.temps = 0; dire('doux'); } }
    reveiller();
  }
  let doigt = null; // un doigt qui fait défiler la page ne touche pas à la corde : il faut glisser en travers
  section.addEventListener('pointermove', (e) => {
    if (!pret) return; if (e.pointerType === 'mouse') return passer(e.clientX, e.clientY, e.timeStamp, .62);
    if (!doigt || doigt.id !== e.pointerId) doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, pris: false }; const x = Math.abs(e.clientX - doigt.x), y = Math.abs(e.clientY - doigt.y);
    if (doigt.pris = doigt.pris || (x > 12 && x > y)) passer(e.clientX, e.clientY, e.timeStamp, .95);
  });
  ['pointerleave', 'pointercancel', 'pointerup'].forEach((k) => section.addEventListener(k, () => { main = doigt = null; }));
  bouton.addEventListener('click', () => { if (!pret) return; E.sens = E.d > .75 ? -1 : 1; if (E.sens < 0) dire('debut'); reveiller(); });

  /* ---------- le temps ---------- */
  function avancer(dt, muet) {
    let bouge = sale; E.temps += dt; const d0 = E.d;
    if (E.sens < 0) { E.d = Math.max(0, E.d - dt / (E.d > LIBRE ? 2.6 : 1.5)); E.but = E.d; if (E.d === 0) { E.sens = 0; E.choc = .02; } } // on le refait : le bout repasse, on tire
    else if (E.d > LIBRE || E.sens > 0) { E.d = Math.min(1, E.d + dt / (E.d > LIBRE ? 4.4 : 3.2)); E.but = E.d; if (E.d > .9) dire('fini'); if (E.d === 1) E.sens = 0; } // lâche : il se défait tout seul
    else { if (E.but < 0 && E.choc > .35) E.but = 0; const v = E.but < E.d ? 14 : 7; E.d += (E.but - E.d) * (1 - Math.exp(-dt * v)); if (Math.abs(E.but - E.d) < .0004) E.d = E.but; }
    if (E.choc < 1.4) { E.choc += dt; bouge = true; } if (E.d !== d0) bouge = true; if (bouge) { sale = true; if (!muet) dessiner(); } return bouge;
  }
  let avant = 0; const boucle = (t) => { const brut = t - avant, dt = Math.min(.05, brut / 1000 || .016); avant = t; if (pret && enVue && (avancer(dt) || (brut < 90 || C.tours < 3) && C.affiner())) requestAnimationFrame(boucle); else enCours = false; };
  const reveiller = () => { if (pret && enVue && !enCours && !PAS_A_PAS) { enCours = true; avant = performance.now(); requestAnimationFrame(boucle); } };

  async function demarrer() {
    const b = window.__simple || await fetch('data/simple.bin').then((r) => { if (!r.ok) throw new Error('fil introuvable'); return r.arrayBuffer(); });
    [n, F] = new Int32Array(b, 0, 2); pas = new Float32Array(b, 8, 1)[0]; X = new Int16Array(b, 12); mesurerRoute();
    gl = toile.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: Q.has('capture') }); if (!gl) throw new Error('pas de WebGL2');
    const petit = Math.min(screen.width, screen.height) < 820; C = Corde(gl, petit ? { noeuds: NOEUDS, ombre: 1536, anneaux: 560, tours: 36, nb: 6, no: 10, poils: 3600 } : { noeuds: NOEUDS, poils: 5200 }); await C.prets(); C.matiere();
    Object.assign(C.U, { uCoton: GL.lumiere('#efe6d6'), uRouge: GL.lumiere('#a9cbef'), uFond: GL.lumiere('#f0553a'), uChaud: GL.lumiere('#f0553a') }); // page rouge : ici, c'est le fil qui serre le bout qui est bleu
    mesurer(); pret = true; dessiner(); boite.classList.add('en-corde');
    let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { if (!pret) return; mesurer(); dessiner(); reveiller(); }, 60); }).observe(toile);
    toile.addEventListener('webglcontextlost', (e) => { e.preventDefault(); pret = false; sans('contexte perdu'); });
    guetter(toile, '0px', (la) => { enVue = la; reveiller(); });
    window.__defaire = { avancer, dessiner, affiner: () => C.affiner(), fil: () => (tracer(), fil), passer, mesurer, E, gl, C, get G() { return G; } };
  }
  guetter(boite, '120% 0px', (la, o) => { if (la) { o.disconnect(); demarrer().catch(sans); } });
})();
