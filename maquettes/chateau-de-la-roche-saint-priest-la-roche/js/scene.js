/* La scène : l'arrivée (la crue de 1790), l'entrée par la fenêtre au défilement, le cadenas qui ramène le jour. */
(function () {
  'use strict';
  var d = document.documentElement;
  var $ = function (s, e) { return (e || document).querySelector(s); };
  var decor = $('.decor'), toile = $('#crue'), accueil = $('.accueil'), plateau = $('.plateau'), titre = $('.accueil .titre'), annee_ = $('.annee');
  var legende = $('.legende'), grenier = $('.grenier'), lampe = $('.lampe img'), barreaux = [].slice.call(document.querySelectorAll('.grenier i'));
  var esprit = $('.esprit'), sortie = $('.sortie'), cadenas = $('.cadenas'), chiffres = [].slice.call(document.querySelectorAll('.molette span'));
  var calme = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var K_CRUE = 1 - Crue.CRUE / Crue.OEIL;                            // l'eau à la plaque de 1790
  var BARRES = [1545, 1567, 1589.5, 1611];
  var FENETRE = { x: 1944, y: 1578, g: 1929.6, d: 1958.4, h: 1515.4, b: 1640.6 };

  var borne = function (v, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v)); };
  var doux = function (a, b, v) { v = borne((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  var mele = function (a, b, t) { return a + (b - a) * t; };
  var defile = function () { return window.lenis ? window.lenis.animatedScroll : window.scrollY; };

  var crue = null, vue = null, W, S, H, dens = 1, moins = false, vide = false, arret = 0, nette = false, prete = false;
  var A = { t: calme ? 1e6 : -1, fini: false }, O = { ouvert: false, t: 0 }, horloge = 0, dernier = 0, vraiDernier = 0;

  /* ---- mesures ---- */
  function mesurer() {
    var w = d.clientWidth, s = window.innerHeight;
    if (W === w && Math.abs(s - S) < 130 && vue) return;             // la barre d'adresse du téléphone ne compte pas
    W = w; S = plateau.offsetHeight || s; H = toile.offsetHeight || s;
    vue = cadrer(W, S, S);
    var st = d.style;
    st.setProperty('--ph-x', -vue.x * vue.e + 'px'); st.setProperty('--ph-y', -vue.y * vue.e + 'px');
    st.setProperty('--ph-e', vue.e); st.setProperty('--eau', vue.eau + 'px');
    d.classList.toggle('haut', vue.haut);
    tailler(nette); placerMolettes();
  }
  function tailler(net) {
    var r = Math.min(window.devicePixelRatio || 1, 2);
    r = Math.min(net ? r : Math.max(r * dens, .7), Math.sqrt(3.4e6 / (W * H)));
    var l = Math.round(W * r), h = Math.round(H * r);
    if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; vide = true; }     // retaillée, la toile est noire : on la repeint dans la même image
  }

  /* ---- le nombre, debout dans l'eau ---- */
  // Bords de l'encre et chasse de chaque chiffre, en corps, lus dans le fichier de Bagnard : Safari ne mesure pas l'encre d'un signe, seulement sa chasse.
  var CASE = .66, HAUT = .82, encre = [[.035, .61, .645], [.02, .429, .454], [-.022, .488, .521], [.022, .524, .564], [.017, .565, .59],
    [.026, .496, .536], [.035, .531, .561], [0, .487, .456], [.042, .52, .557], [.03, .526, .561]].map(function (b) { return { g: b[0], d: b[1], l: b[2] }; });
  function planche() {                                               // les dix chiffres côte à côte, chacun au milieu de sa case
    var t = document.createElement('canvas'), x = t.getContext('2d'), c = Math.min(600, Math.floor(crue.gl.getParameter(crue.gl.MAX_TEXTURE_SIZE) / CASE / 10)), n;
    t.width = Math.round(c * CASE) * 10; t.height = Math.round(c * HAUT);
    x.fillStyle = '#000'; x.fillRect(0, 0, t.width, t.height); x.fillStyle = '#fff'; x.font = c + 'px Bagnard';
    for (n = 0; n < 10; n++) x.fillText('' + n, (n + .5) * t.width / 10 - (encre[n].g + encre[n].d) / 2 * c, t.height);
    crue.planche(t, c);
  }
  // x : milieu de l'encre de chaque chiffre, en pixels de la photo ; s : part sortie de l'eau
  function nombre(valeurs, x, corps, base, k, s, derriere, fond) {
    var g = [], d = [], i;
    for (i = 0; i < 4; i++) { var l = (encre[valeurs[i]].d - encre[valeurs[i]].g) / 2 * corps; g[i] = x[i] - l - .02 * corps; d[i] = x[i] + l + .02 * corps; }
    for (i = 0; i < 3; i++) if (d[i] > g[i + 1]) d[i] = g[i + 1] = (d[i] + g[i + 1]) / 2;
    var pied = derriere ? k / K_CRUE : mele(1, k / K_CRUE, .35);      // devant, il reste au-dessus du buisson dès la première année
    return { base: Crue.HORIZON + (base - Crue.HORIZON) * pied, corps: corps, opacite: 1, derriere: derriere, fond: fond, x: x, g: g, d: d, n: valeurs, s: s };
  }
  // Sur un écran large, il se dresse derrière le château et ses chiffres passent entre les tours.
  // Sur un téléphone ou une fenêtre étroite, il flotte devant, au-dessus du titre.
  function entreLesTours(v) {
    var marge = parseFloat(getComputedStyle(titre).left), g = Math.max(230, vue.x + marge / vue.e), r = Math.min(4954, vue.x + (W - marge) / vue.e);
    var c = Math.min(1961, (2015 - g) / .911, (1975 - vue.y - Math.max(64, .087 * S) / vue.e) / .75);
    var l = v.map(function (n) { return (encre[n].d - encre[n].g) * c; });
    return { x: [g + l[0] / 2, g + l[0] + .015 * c + l[1] / 2, 2707, Math.min((3798 + r) / 2, r - l[3] / 2)], c: c, repere: [g + .25 * c, 1620, 2707, (3798 + r) / 2] };
  }
  function poser(annee, k, s) {
    var v = annee.split('').map(Number), i, x = [];
    if (geant()) { var p = entreLesTours(v); return nombre(v, p.x, p.c, 1975, k, s, true, .42); }
    var c = parseFloat(getComputedStyle(annee_).fontSize), o = parseFloat(getComputedStyle(titre).left);
    var serre = Math.min(1, (W - 2 * o) / c / v.reduce(function (t, n) { return t + encre[n].l; }, 0));      // 2003 est plus large que 1790
    for (i = 0; i < 4; i++) { x[i] = vue.x + (o + (encre[v[i]].g + encre[v[i]].d) / 2 * c * serre) / vue.e; o += encre[v[i]].l * c * serre; }
    return nombre(v, x, c / vue.e, vue.y + titre.offsetTop / vue.e, k, s, false, .44);      // reflet court : le titre est juste dessous
  }
  var large = matchMedia('(min-aspect-ratio: 5/4)');
  function geant() { return large.matches; }

  /* ---- l'eau, la nuit, la lampe, selon l'instant ---- */
  function repos() { return { k: K_CRUE, nuit: 1, lampe: 1, agit: .75, flou: 1, vraie: 0, pres: 0, vitre: 1, an: '1790', sorti: [1, 1, 1, 1] }; }
  // Chaque plaque atteinte fait sortir son année ; l'eau la dépasse, elle se noie. 1790 reste.
  var ANNEES = [['2003', 1540, 2060], ['1984', 2160, 2650], ['1790', 2740, 1e9]];
  function etat(ms) {
    var e = repos(); if (ms >= 6000) return e;
    var u = Math.pow(borne((ms - 250) / 3300), 1.25), h = Crue.CRUE * (1 - Math.pow(1 - u, 2.4));
    e.k = 1 - h / Crue.OEIL; e.an = '';
    ANNEES.forEach(function (a) {
      if (ms < a[1] || ms > a[2] + 170) return;
      var dure = a[2] > 1e6 ? 620 : 300;
      e.an = a[0]; e.sorti = [0, 1, 2, 3].map(function (i) { return (1 - Math.pow(1 - borne((ms - a[1] - i * 35) / dure), 3)) * (1 - Math.pow(borne((ms - a[2] - i * 10) / 130), 2)); });
    });
    e.nuit = doux(1300, 3250, ms);
    e.lampe = ms < 3350 ? 0 : ms < 3420 ? (ms - 3350) / 70 * .8 : ms < 3500 ? .8 - (ms - 3420) / 80 * .6 : borne(.2 + (ms - 3500) / 160 * .8);
    e.agit = mele(mele(1.3, 1.9, doux(200, 1200, ms)), .75, doux(2000, 5500, ms));
    e.flou = mele(2.3, 1, doux(250, 1700, ms)); e.vraie = 1 - doux(180, 760, ms);
    return e;
  }
  function depart(ms) {                                              // le cadenas s'ouvre : l'eau redescend, le jour revient
    var e = repos(), u = borne((ms - 350) / 3000); u = u * u * u * (u * (u * 6 - 15) + 10);
    e.k = mele(K_CRUE, 1, u); e.nuit = 1 - doux(500, 2500, ms); e.lampe = 1 - doux(60, 260, ms);
    e.agit = mele(1.5, 1, doux(1500, 3600, ms)); e.flou = mele(1, 2.3, doux(1200, 3000, ms)); e.vraie = doux(2900, 3700, ms);
    e.sorti = [0, 1, 2, 3].map(function (i) { return 1 - Math.pow(borne((ms - 60 - i * 60) / 420), 2); });
    return e;
  }

  /* ---- entrer par la fenêtre ---- */
  function approche(p) {
    var e0 = vue.e, e1 = W * 1.1 / (FENETRE.d - FENETRE.g), e = e0 * Math.pow(e1 / e0, Math.pow(p, 1.3)), q = doux(0, .62, p);
    var sx = mele((FENETRE.x - vue.x) * e0, W / 2, q), sy = mele((FENETRE.y - vue.y) * e0, H / 2, q);
    return { x: FENETRE.x - sx / e, y: FENETRE.y - sy / e, e: e };
  }
  var etaitDedans = null;
  function chambre(p, c) {                                           // elle monte jusqu'en bas de l'écran même quand la barre du téléphone se replie
    var g = (FENETRE.g - c.x) * c.e, dr = (FENETRE.d - c.x) * c.e, h = (FENETRE.h - c.y) * c.e, b = (FENETRE.b - c.y) * c.e, l = dr - g;
    var vis = l > 20;
    if (vis !== etaitDedans) { etaitDedans = vis; grenier.style.visibility = vis ? 'visible' : 'hidden'; }
    if (!vis) return;
    var plein = p >= 1;
    grenier.style.opacity = doux(20, 96, l);
    grenier.style.clipPath = plein ? 'none' : 'inset(' + h.toFixed(1) + 'px ' + (W - dr).toFixed(1) + 'px ' + (H - b).toFixed(1) + 'px ' + g.toFixed(1) + 'px round ' + (8 * c.e).toFixed(1) + 'px ' + (8 * c.e).toFixed(1) + 'px 0 0)';
    var z = Math.min(1, Math.max(.46 + .54 * doux(0, 1, p), (b - h) / H * 1.02)), r = borne(l / W);
    var cx = (g + dr) / 2 - W / 2, cy = (h + b) / 2 - H / 2;
    lampe.style.transform = plein ? 'none' : 'translate(' + (cx + (vue.haut ? 0 : .095 * W) * (1 - r)) + 'px,' + cy + 'px) scale(' + z + ')';
    barreaux.forEach(function (i, n) { i.style.transform = 'translateY(' + ((BARRES[n] - c.y) * c.e - H / 2 - 50) + 'px) scaleY(' + 1.7 * c.e / 100 + ')'; i.style.visibility = plein ? 'hidden' : 'inherit'; i.style.opacity = 1 - doux(.88, .99, p); });      // trop près de l'œil, les barreaux se perdent
  }

  /* ---- dessiner ---- */
  function peindre(e, cadre, n) {
    crue.dessiner({ cadre: [cadre.x, cadre.y, W / cadre.e, H / cadre.e], k: e.k, nuit: e.nuit, lampe: e.lampe, t: horloge, agit: e.agit, flou: e.flou, vraie: e.vraie, pres: e.pres, vitre: e.vitre, nombre: n });
  }

  var pause = 0, allumee = true, ici = false;
  function image(maintenant) {
    requestAnimationFrame(image);
    var dt = dernier ? maintenant - dernier : 16; dernier = maintenant;
    if (!prete) return;
    mesurer(); if (moins) { moins = false; tailler(nette); }
    var y = defile(), p = borne(y / (1.25 * S)), hautSortie = sortie.offsetTop - y;
    var auDebut = y < accueil.offsetHeight - S, aLaFin = hautSortie < H && hautSortie > -sortie.offsetHeight, utile = auDebut && p < 1 || aLaFin;
    var pas = dt > 900 ? dt : Math.min(dt, 50);
    if (A.t >= 0 && A.t < 1e6 && !A.fige) { A.t += pas; jalons(A.t); if (A.t > 6000) A.t = 1e6; }
    if (O.ouvert && O.t < 1e6) { O.t += pas; if (O.t > 2300 && !O.dit) { O.dit = true; sortie.dispatchEvent(new Event('dehors')); } if (O.t > 5000) O.t = 1e6; }

    if (!aLaFin) chambrer(p);
    // au cadenas, le défilement fait paraître ou disparaître le texte et les chiffres : une machine lente, arrêtée sur son image fine, doit repartir pour cela
    var la = sortie.classList.contains('la'), passe = aLaFin && (la !== (hautSortie < S * .10) || !la && montee > 0);
    var bouge = A.t < 1e6 || (p > 0 && p < 1 && auDebut) || (O.ouvert && O.t < 1e6) || roulent() || passe;
    // derrière les pages pleines la toile s'éteint : leur fond laisse passer un rien de ce qu'il couvre (opacity .999, site.css)
    if (utile !== allumee) { allumee = utile; decor.style.visibility = utile ? '' : 'hidden'; if (utile) vide = true; }
    if (!utile) return;
    if (aLaFin !== ici) { ici = aLaFin; vide = true; }                         // d'un bout à l'autre de la page sans passer par le milieu
    // une machine vraiment lente : dès que tout s'arrête, une seule image, mais à pleine finesse
    arret = bouge ? 0 : arret + dt;
    if (nette !== (dens < .7 && arret > 350)) { nette = !nette; tailler(nette); }
    if (nette && !vide) return;
    pause += dt; if (!bouge && !vide && pause < 30) return;                   // au repos, trente images par seconde suffisent à l'eau
    horloge += Math.min(pause, 60) / 1000; pause = 0; vide = false;
    if (aLaFin) fin(hautSortie, Math.min(dt, 60)); else debut(p);
    surveiller(dt, bouge);
  }
  function chambrer(p) {
    var voile = doux(.02, .16, p);
    if (voile !== chambrer.v) { chambrer.v = voile; titre.style.opacity = 1 - voile; titre.style.visibility = voile === 1 ? 'hidden' : ''; legende.style.visibility = voile > .4 ? 'hidden' : ''; }
    var c = approche(p); chambre(p, c);
    var o = p >= 1 ? doux(0, .5 * S, defile() - 1.25 * S) : 0;
    if (o !== chambrer.o) { chambrer.o = o; grenier.style.setProperty('--ombre', o); }
  }
  function debut(p) {
    var e = A.t < 0 ? etat(0) : etat(A.t), c = approche(p), n = null;
    if (e.an && p < .3) n = poser(e.an, e.k, e.sorti.map(function (s, i) { return s * (1 - doux(.01 + i * .012, .20 + i * .012, p)); }));   // on s'approche, il replonge
    e.pres = doux(2.2, 4, c.e / vue.e); e.vitre = 1 - .82 * doux(20, 96, (FENETRE.d - FENETRE.g) * c.e);
    peindre(e, c, n);
  }

  /* ---- le cadenas ---- */
  var code = [2, 0, 2, 7], ancien = [2, 0, 2, 7], change = [1, 1, 1, 1], montee = 0, ou = null, vise = -1, eclat = [0, 0, 0, 0], molettes = [].slice.call(document.querySelectorAll('.molette'));
  function placerMolettes() {                                        // sur grand écran, chaque molette couvre son chiffre géant
    ou = null; d.classList.toggle('geant', geant() && prete);
    var p = geant() && prete ? entreLesTours(code) : null;
    molettes.forEach(function (m, i) {
      var t = m.style; if (!p) { t.left = t.top = t.width = t.height = ''; return; }
      var l = .52 * p.c * vue.e, h = .76 * p.c * vue.e;
      t.left = (p.repere[i] - vue.x) * vue.e - l / 2 + 'px'; t.width = l + 'px'; t.height = h + 'px'; t.top = (1975 - vue.y) * vue.e - h + 'px';
    });
  }
  function roulent() { return change.some(function (v) { return v < 1; }) || eclat.some(function (v, i) { return Math.abs(v - (i === vise ? 1 : 0)) > .02; }) || (sortie.classList.contains('la') && montee < 1); }
  function fin(haut, dt) {
    var la = haut < S * .10; if (la !== sortie.classList.contains('la')) sortie.classList.toggle('la', la);
    montee = borne(montee + (la ? dt / 520 : -dt / 220));
    var e = O.ouvert ? depart(O.t) : repos(), v = [], s = [], x = [], i;
    for (i = 0; i < 4; i++) {                                        // un chiffre s'enfonce, le suivant ressort à sa place
      change[i] = borne(change[i] + dt / 340);
      v[i] = change[i] < .4 ? ancien[i] : code[i];
      s[i] = (change[i] < .4 ? 1 - Math.pow(change[i] / .4, 2) : 1 - Math.pow(1 - (change[i] - .4) / .6, 3)) * (O.ouvert ? e.sorti[i] : 1 - Math.pow(1 - borne(montee * 1.3 - i * .1), 3));
    }
    eclat = eclat.map(function (a, i) { return a + ((i === vise && !O.ouvert ? 1 : 0) - a) * (1 - Math.exp(-dt / 90)); });
    if (geant()) {
      var p = entreLesTours(v), f = 1 - Math.exp(-dt / 70), n;
      ou = ou ? ou.map(function (a, i) { return change[i] < .5 ? p.x[i] : a + (p.x[i] - a) * f; }) : p.x;       // les voisins se poussent
      n = nombre(v, ou, p.c, 1975, e.k, s, true, .42); n.v = eclat;
      return peindre(e, vue, n);
    }
    var r = cadenas.getBoundingClientRect(), h = cadenas.parentNode.getBoundingClientRect(), c = parseFloat(getComputedStyle(cadenas).fontSize);
    for (i = 0; i < 4; i++) x[i] = vue.x + (r.left - h.left + (i + .5) * r.width / 4) / vue.e;
    n = nombre(v, x, c / vue.e, vue.y + (r.top - h.top + c * .75) / vue.e, e.k, s, false, .5); n.v = eclat;
    peindre(e, vue, n);
  }
  function tourner(i, de) {
    if (O.ouvert) return;
    ancien[i] = change[i] < .4 ? ancien[i] : code[i]; code[i] = (code[i] + de + 10) % 10; change[i] = calme ? 1 : change[i] < .4 ? change[i] : 0; chiffres[i].textContent = code[i];
    if (code.join('') === '1790') setTimeout(function () { if (code.join('') === '1790' && !O.ouvert) { O.ouvert = true; O.t = 0; sortie.dispatchEvent(new Event('ouvert')); if (!prete) sortie.dispatchEvent(new Event('dehors')); } }, calme ? 0 : 420);
  }
  window.Cadenas = { tourner: tourner, code: code, viser: function (i) { vise = i; }, ouvert: function () { return O.ouvert; } };

  /* ---- les textes de l'arrivée suivent la scène ---- */
  function jalons(ms) {
    if (ms >= 3080) titre.classList.add('t1');
    if (ms >= 3480) titre.classList.add('t2');
    if (ms >= 3850) plateau.classList.add('t3');
  }
  function toutMontrer() { titre.classList.add('t1', 't2'); plateau.classList.add('t3'); }

  /* ---- une machine lente : on baisse la finesse, jamais le mouvement ---- */
  var lents = 0, vues = 0;
  function surveiller(dt, bouge) {
    if (!bouge || dt > 400) return;
    vues++; if (dt > 36) lents++;
    if (vues >= 24) { if (lents > 12 && dens > .5) { dens *= .74; moins = true; } vues = lents = 0; }
  }

  /* ---- mise en route ---- */
  function fixe() {                                                  // la nuit en image ; la chambre passe derrière son texte
    decor.style.visibility = ''; allumee = true;
    d.classList.remove('scene'); d.classList.add('calme'); prete = false; if (vue) placerMolettes();
    toutMontrer(); chambrer(0); sortie.classList.add('la'); etaitDedans = null;
    esprit.insertBefore(grenier, esprit.firstChild); grenier.removeAttribute('style'); lampe.removeAttribute('style');
  }
  function charger(src) { return new Promise(function (ok, non) { var i = new Image(); i.onload = function () { (i.decode ? i.decode().catch(function () {}) : Promise.resolve()).then(function () { ok(i); }); }; i.onerror = non; i.src = src; }); }
  function chemin(n) { return (window.IMAGES && window.IMAGES[n]) || 'img/' + n + '.webp'; }

  function lancer() {
    crue = window.Crue && Crue(toile);
    if (!crue) return fixe();
    var h = matchMedia('(max-aspect-ratio: 9/10)').matches, sfx = h ? '-haut' : '';
    Promise.all([charger(chemin('jour' + sfx)), charger(chemin('plans' + sfx)), charger(chemin('fond')), charger(chemin('fenetre')), charger(chemin('contour')),
      document.fonts ? document.fonts.load('600px Bagnard', '0123456789') : 0]).then(function (r) {
      var im = { photo: r[0], plans: r[1], fond: r[2], pres: r[3], contour: r[4], zone: h ? [850, 0, 3600, 5288] : [0, 0, 5184, 3888] };
      (function attendre(n) {
        if (!crue.pret() && n < 1500) return setTimeout(attendre, 16, n + 1);
        if (!crue.monter(im)) return fixe();
        planche(); mesurer();
        var tard = performance.now() > 4200 || defile() > S * .4;
        if (A.t < 0) A.t = tard ? 1e6 : 0;
        if (tard) toutMontrer();
        prete = true; dernier = 0; placerMolettes(); debut(borne(defile() / (1.25 * S)));
        d.classList.add('scene');
      })(0);
    }).catch(fixe);
  }
  toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fixe(); });
  toile.addEventListener('webglcontextrestored', function () { d.classList.remove('calme'); plateau.appendChild(grenier); chambrer.v = chambrer.o = null; A.t = 1e6; lancer(); });
  addEventListener('resize', function () { if (prete) mesurer(); else poserPhoto(); });

  mesurer();
  setTimeout(function () { if (!prete) { toutMontrer(); } }, 4200);
  if (calme) fixe(); else { lancer(); requestAnimationFrame(image); }
  // un tirage fixe de la nuit, pour les images de secours (fabrication/images/nuit.cjs)
  function tirage(cadre, l, h, avec) {
    toile.width = l; toile.height = h; vide = true;
    var e = repos(); crue.dessiner({ cadre: cadre, k: e.k, nuit: 1, lampe: 1, t: 2, agit: e.agit, flou: 1, vraie: 0, pres: 0, vitre: 1, nombre: avec ? poser('1790', e.k, e.sorti) : null });
    return toile.toDataURL('image/png');
  }
  window.__scene = { A: A, O: O, tirage: tirage, etat: etat, prete: function () { return prete; }, aller: function (t, fige) { A.fige = fige; A.t = t; titre.classList.remove('t1', 't2'); plateau.classList.remove('t3'); jalons(t); } };
})();
