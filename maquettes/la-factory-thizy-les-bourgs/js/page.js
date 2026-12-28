/* La Factory : l'arrivée, les interrupteurs, le plan qui s'allume, les portes, la demande de date. */
(function () {
  'use strict';
  /* rootMargin est ignoré dans le cadre d'une page privée si la racine n'est pas donnée */
  function guette(f, o) { try { return new IntersectionObserver(f, Object.assign({ root: document }, o)); } catch (e) { return new IntersectionObserver(f, o); } }

  var doc = document.documentElement;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var calme = window.matchMedia('(prefers-reduced-motion: reduce)');
  var borne = function (x, a, b) { return Math.min(b, Math.max(a, x)); };
  var doux = function (x) { x = borne(x, 0, 1); return x * x * (3 - 2 * x); };
  var maintenant = function () { return performance.now(); };
  var essai = window.essai = {};                     // poignées pour les contrôles

  /* ============================================================ Accueil : la salle s'allume */
  (function accueil() {
    var sec = $('#accueil'), toile = $('[data-toile]'), tableau = $('[data-tableau]');
    var salle = window.Salle ? new window.Salle(toile, 'img/') : {};
    if (!salle.gl) { sec.classList.add('sans-gl', 'annonce'); return; }

    // force de chaque circuit une fois la soirée installée : les lampes baissent quand l'enseigne prend le relais
    var LAMPES = ['r6', 'r5', 'r4', 'r3', 'r2', 'r1'];
    var SOIR = { r1: .04, r2: .11, r3: .20, r4: .24, r5: .30, r6: .34, enseigne: .72, guirlandes: 1.5, bougies: 2.0 };
    var CREPUSCULE = [.036, .083, .188], JOUR = [14, 12.4, 10.3];
    var HAUTEUR = { large: .60, haut: 1 };           // part rognée en haut plutôt qu'en bas ; la même que dans le CSS

    var etat = { jour: 0, lampes: 1, enseigne: 1, guirlandes: 1, bougies: 1 };
    var feu = {}, niveau = {}, ciel = 0, expo = 2.4;    // feu : le filament, de 0 (froid) à 1 ; niveau : le variateur
    Object.keys(SOIR).forEach(function (k) { feu[k] = 0; niveau[k] = SOIR[k]; });

    var pas = [];                                       // mouvements en cours : { lit, ecrit, de, a, t0, d }
    function vers(objet, cle, a, duree, attente) {
      pas = pas.filter(function (p) { return !(p.o === objet && p.k === cle); });
      pas.push({ o: objet, k: cle, a: a, d: Math.max(duree, 1), t0: maintenant() + (attente || 0), de: null });
      reveille();
    }

    function filament(u, n) { return [n * Math.pow(u, 1.5), n * Math.pow(u, 2.1), n * Math.pow(u, 3.1)]; }

    function poids(t) {
      var p = {};
      Object.keys(SOIR).forEach(function (k) { p[k] = filament(feu[k], niveau[k]); });
      if (feu.bougies > 0 && !calme.matches) {          // la seule chose qui bouge encore après l'arrivée : la flamme des bougies
        var f = 1 + .07 * Math.sin(t * .0051) * Math.sin(t * .0083 + 1) + .05 * Math.sin(t * .0137 + 2);
        p.bougies = p.bougies.map(function (x) { return x * f; });
      }
      var e = SOIR.enseigne;                            // l'enseigne tire un peu plus sur l'ambre
      p.enseigne = [p.enseigne[0], p.enseigne[1] * .97, p.enseigne[2] * .92];
      p.ciel = CREPUSCULE.map(function (c, i) { return Math.exp(Math.log(c) + (Math.log(JOUR[i]) - Math.log(c)) * ciel); });
      return p;
    }

    // l'œil s'habitue : peu de lumière, on voit mieux dans le noir ; beaucoup, l'image se calme
    function clarte(p) {
      var m = salle.infos.m, b = 0;
      Object.keys(p).forEach(function (k) { b += m[k] * (.2126 * p[k][0] + .7152 * p[k][1] + .0722 * p[k][2]); });
      return Math.max(b, 1e-5);
    }
    function soir() {
      var p = { ciel: CREPUSCULE };
      Object.keys(SOIR).forEach(function (k) { p[k] = [SOIR[k], SOIR[k], SOIR[k]]; });
      return clarte(p);
    }
    function exposition(p) { return borne(1.22 * Math.pow(soir() / clarte(p), .42), .62, 2.4); }

    var boucle = 0, dernier = 0, visible = true, pret = false, lents = 0, mesures = 0, lent = false;
    function tour(t) {
      boucle = 0;
      if (!pret) return;
      var ecart = t - dernier;
      dernier = t;
      var actif = pas.length > 0;
      pas = pas.filter(function (p) {
        if (t < p.t0) return true;
        if (p.de === null) p.de = p.o === 'ciel' ? ciel : p.o[p.k];
        var x = doux((t - p.t0) / p.d), v = p.de + (p.a - p.de) * x;
        if (p.o === 'ciel') ciel = v; else p.o[p.k] = v;
        return t < p.t0 + p.d;
      });
      var p = poids(t), e = exposition(p);
      expo += (e - expo) * (1 - Math.exp(-Math.min(ecart, 120) / 260));
      if (Math.abs(e - expo) > .004) actif = true; else expo = e;
      // appareil lent : on travaille plus petit pendant que ça bouge, et on redessine net à l'arrêt
      if (actif && mesures < 14 && ecart < 900) { mesures++; if (ecart > 42) lents++; if (mesures === 14 && lents > 7) { lent = true; salle.finesse = .55; cadre(); } }
      if (!actif && salle.finesse < 1) { salle.finesse = 1; cadre(); }
      salle.dessine(p, expo);
      if (!sec.classList.contains('prete')) sec.classList.add('prete');
      if (!visible) return;
      if (actif || pas.length) boucle = requestAnimationFrame(tour);
      else if (etat.bougies && !calme.matches && !lent) setTimeout(function () { if (!boucle && visible) boucle = requestAnimationFrame(tour); }, 45);
    }
    function reveille() { if (!boucle && pret) { dernier = Math.max(dernier, maintenant() - 16); boucle = requestAnimationFrame(tour); } }

    function lequel() { return window.matchMedia('(max-aspect-ratio: 18/25)').matches ? 'haut' : 'large'; }
    function cadre() {
      var r = toile.parentNode.getBoundingClientRect();
      salle.cadre(r.width, r.height, Math.min(window.devicePixelRatio || 1, 2.5), HAUTEUR[salle.nom]);
    }

    /* ---- les interrupteurs */
    function allume(c, oui, tout_de_suite) {
      etat[c] = oui ? 1 : 0;
      var b = $('[data-circuit="' + c + '"]', tableau);
      if (b) b.setAttribute('aria-checked', oui ? 'true' : 'false');
      if (c === 'jour') sec.classList.toggle('clair', oui);  // le ciel devient blanc : l'en-tête garde son contraste
      if (!pret) return;
      if (lent) { salle.finesse = .55; cadre(); }
      var vite = tout_de_suite || calme.matches;
      if (c === 'jour') vers('ciel', 's', oui ? 1 : 0, vite ? 1 : 1500);
      else if (c === 'lampes') LAMPES.forEach(function (r, i) { vers(feu, r, oui ? 1 : 0, vite ? 1 : (oui ? 240 : 320), vite ? 0 : i * 70); });
      else if (c === 'bougies') vers(feu, 'bougies', oui ? 1 : 0, vite ? 1 : (oui ? 900 : 350));
      else vers(feu, c, oui ? 1 : 0, vite ? 1 : (oui ? 300 : 380));
    }
    $$('button', tableau).forEach(function (b) {
      b.addEventListener('click', function () { arrivee_finie(); allume(b.dataset.circuit, b.getAttribute('aria-checked') !== 'true'); });
    });

    /* ---- l'arrivée : du fond de la salle jusqu'à vous, une rangée après l'autre, puis l'enseigne */
    var finie = false;
    function arrivee_finie() {
      if (finie) return;
      finie = true;
      sec.classList.add('annonce');
      LAMPES.forEach(function (r) { vers(niveau, r, SOIR[r], 400); if (etat.lampes) vers(feu, r, 1, 200); });
      ['enseigne', 'guirlandes', 'bougies'].forEach(function (c) { if (etat[c]) vers(feu, c, 1, 300); });
    }
    function arrivee() {
      if (calme.matches) {
        Object.keys(feu).forEach(function (k) { feu[k] = 1; });
        finie = true;
        sec.classList.add('annonce');
        expo = exposition(poids(0));
        reveille();
        return;
      }
      var T = [300, 680, 1010, 1290, 1520, 1700];
      LAMPES.forEach(function (r, i) {
        niveau[r] = [1, .95, .85, .72, .55, .40][i];
        vers(feu, r, 1, 230, T[i]);
        pas.push({ o: niveau, k: r, a: SOIR[r], d: 1050, t0: maintenant() + 2050, de: null });
      });
      vers(feu, 'enseigne', 1, 340, 2050);
      vers(feu, 'guirlandes', 1, 650, 2350);
      vers(feu, 'bougies', 1, 900, 2500);
      setTimeout(function () { sec.classList.add('annonce'); }, 2150);
      setTimeout(function () { finie = true; }, 3400);
    }

    var secours = setTimeout(function () { if (!pret) sec.classList.add('annonce'); }, 3000);
    function charge(premier) {
      var nom = lequel();
      return salle.charge(nom).then(function () {
        clearTimeout(secours);
        pret = true;
        cadre();
        dernier = maintenant();
        if (premier) { expo = 2.4; salle.dessine(poids(0), expo); sec.classList.add('prete'); arrivee(); }
        reveille();
      });
    }
    charge(true).catch(function (e) { console.warn(e); sec.classList.add('sans-gl', 'annonce'); });

    var attente = 0, en_cours = false;
    window.addEventListener('resize', function () {
      if (!pret) return;
      clearTimeout(attente);
      cadre();
      salle.dessine(poids(maintenant()), expo);
      attente = setTimeout(function () {
        if (lequel() !== salle.nom && !en_cours) { en_cours = true; charge(false).catch(function () {}).then(function () { en_cours = false; }); }
        reveille();
      }, 180);
    });
    guette(function (l) { visible = l[0].isIntersecting; if (visible) reveille(); }, { rootMargin: '-2px' }).observe(sec);
    toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); sec.classList.add('sans-gl'); sec.classList.remove('prete'); pret = false; });
    // le téléphone rend la main : on reprend là où on en était, dans le même éclairage
    toile.addEventListener('webglcontextrestored', function () {
      if (!salle.prepare()) return;
      charge(false).then(function () { sec.classList.remove('sans-gl'); }).catch(function () {});
    });

    essai.accueil = {
      etat: function () { return { pret: pret, finie: finie, pas: pas.length, expo: expo, feu: feu, niveau: niveau, ciel: ciel, toile: [toile.width, toile.height], finesse: salle.finesse }; },
      fige: function (f, n, c, e) {                      // pose un état exact pour une capture
        pas = []; finie = true; sec.classList.add('annonce', 'prete');
        Object.keys(f || {}).forEach(function (k) { feu[k] = f[k]; });
        Object.keys(n || {}).forEach(function (k) { niveau[k] = n[k]; });
        if (c !== undefined && c !== null) ciel = c;
        var p = poids(0); expo = e || exposition(p); salle.dessine(p, expo);
      },
      allume: allume,
      redessine: function () { salle.dessine(poids(maintenant()), expo); }
    };
  })();

  /* ============================================================ Le plan : chaque table allume sa lampe */
  (function plan() {
    var sec = $('[data-plan]'), toile = $('[data-plan-toile]'), cadre = $('[data-plan-salle]'), curseur = $('[data-invites]');
    var sorties = { n: $('[data-n]'), t8: $('[data-t8]'), t12: $('[data-t12]'), t6: $('[data-t6]'), ch: $('[data-ch]') };
    var manuel = false, n = 120, infos = null;

    function tables(k) {
      // d'abord les tables de 8 (23 dans la maison), puis les tables de 12 (6), puis les rectangulaires (15)
      var t8 = Math.min(Math.ceil(k / 8), 23), reste = Math.max(0, k - 23 * 8);
      var t12 = Math.min(Math.ceil(reste / 12), 6);
      reste = Math.max(0, reste - 72);
      return { t8: t8, t12: t12, t6: Math.ceil(reste / 6), ch: k };
    }
    function ecrit(k) {
      n = k;
      var t = tables(k);
      sorties.n.textContent = k;
      ['t8', 't12', 't6', 'ch'].forEach(function (c) { sorties[c].textContent = t[c]; sorties[c].parentNode.classList.toggle('rien', !t[c]); });
      curseur.value = k;
      curseur.style.setProperty('--part', ((k - curseur.min) / (curseur.max - curseur.min) * 100).toFixed(1) + '%');
      curseur.setAttribute('aria-valuetext', k + ' invités, ' + (t.t8 + t.t12 + t.t6) + (t.t8 + t.t12 + t.t6 > 1 ? ' tables' : ' table'));
      if (lampes) lampes.vise(t);
    }

    var lampes = null;
    curseur.addEventListener('input', function () {
      manuel = true;
      ecrit(+curseur.value);
      var f = $('#f-nombre');
      if (f) f.value = curseur.value;
    });

    /* la salle se remplit pendant qu'on descend ; dès qu'on touche au curseur, c'est lui qui décide */
    var defile = !calme.matches && window.innerHeight >= 560;
    if (defile) sec.classList.add('defile');
    function suit() {
      if (manuel || !defile) return;
      var r = sec.getBoundingClientRect(), h = window.innerHeight, x = borne(-r.top / Math.max(r.height - h, 1), 0, 1);
      var k = Math.round(8 + (300 - 8) * doux(borne((x - .04) / .80, 0, 1)));
      if (k !== n) ecrit(k);
    }
    window.addEventListener('scroll', suit, { passive: true });
    essai.plan = { ecrit: ecrit, manuel: function (v) { manuel = v; }, n: function () { return n; } };

    function debute() {
      if (!window.PlanLumiere) return;
      window.PlanLumiere(toile, cadre, 'img/').then(function (l) {
        lampes = l;
        essai.plan.lampes = l;
        cadre.classList.add('vive');
        ecrit(n);
      }).catch(function (e) { console.warn(e); });
    }
    toile.addEventListener('webglcontextrestored', debute);
    ecrit(defile ? 8 : 120);
    suit();
    guette(function (l, o) { if (l[0].isIntersecting) { o.disconnect(); debute(); } }, { rootMargin: '120% 0px' }).observe(sec);
  })();

  /* ============================================================ Les portes : une lampe au-dessus de chacune */
  (function portes() {
    var L = $$('[data-porte]');
    if (!L.length) return;
    L.forEach(function (li, i) {
      new IntersectionObserver(function (l, o) {
        if (!l[0].isIntersecting) return;
        o.disconnect();
        var rang = window.innerWidth > 980 ? i : i % 2;
        setTimeout(function () { li.classList.add('allume'); }, calme.matches ? 0 : 260 + rang * 330);
      }, { threshold: .35 }).observe(li);
    });
  })();

  /* ============================================================ Apparitions, en-tête, menu */
  (function apparitions() {
    var o = guette(function (l) {
      l.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('la'); o.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -12% 0px', threshold: .01 });
    $$('[data-vient]').forEach(function (e) { o.observe(e); });
  })();

  (function tete() {
    var t = $('[data-tete]'), ouvre = $('[data-ouvre]'), menu = $('#menu'), avant = 0;
    var clairs = ['usine', 'salles', 'entreprises', 'date'].map(function (i) { return document.getElementById(i); });
    function regarde() {
      var y = window.scrollY, bas = y > avant + 4, haut = y < avant - 4;
      var clair = clairs.some(function (s) { var r = s.getBoundingClientRect(); return r.top <= 36 && r.bottom > 36; });
      t.classList.toggle('sur-clair', clair);
      t.classList.toggle('posee', y > window.innerHeight * .6);
      if (y < window.innerHeight * .6 || haut) t.classList.remove('cachee');
      else if (bas && !t.classList.contains('ouverte')) t.classList.add('cachee');
      if (bas || haut) avant = y;
    }
    window.addEventListener('scroll', regarde, { passive: true });
    window.addEventListener('resize', regarde);
    regarde();
    function ferme() {
      t.classList.remove('ouverte');
      ouvre.setAttribute('aria-expanded', 'false');
      ouvre.textContent = 'Menu';
      doc.style.overflow = '';
    }
    ouvre.addEventListener('click', function () {
      if (t.classList.contains('ouverte')) { ferme(); return; }
      t.classList.add('ouverte');
      ouvre.setAttribute('aria-expanded', 'true');
      ouvre.textContent = 'Fermer';
      doc.style.overflow = 'hidden';
      var a = $('a', menu);
      if (a) a.focus({ preventScroll: true });
    });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) ferme(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && t.classList.contains('ouverte')) { ferme(); ouvre.focus(); } });
    window.matchMedia('(min-width: 1181px)').addEventListener('change', ferme);
  })();

  /* ============================================================ Demande de date (rien n'est envoyé dans la maquette) */
  (function formulaire() {
    var f = $('[data-formulaire]'), r = $('[data-retour]');
    if (!f) return;
    // un mail entier, ou un numéro d'au moins dix chiffres
    function joignable(v) { return /[^\s@]+@[^\s@]+\.[^\s@]{2,}/.test(v) || v.replace(/\D/g, '').length > 9; }
    var jour = new Date();                              // le calendrier commence aujourd'hui
    f.elements.date.min = jour.getFullYear() + '-' + ('0' + (jour.getMonth() + 1)).slice(-2) + '-' + ('0' + jour.getDate()).slice(-2);
    var defaut = {                                      // ce qui ne va pas dans un champ, ou rien
      date: function (c) { return c.validity.badInput ? 'Cette date est incomplète.' : c.validity.rangeUnderflow ? 'Cette date est déjà passée.' : ''; },
      nom: function (c) { return c.value.trim() ? '' : 'Il manque votre nom.'; },
      contact: function (c) { return !c.value.trim() ? 'Il manque un téléphone ou un mail pour vous répondre.' : joignable(c.value) ? '' : 'Ce numéro ou ce mail semble incomplet.'; }
    };
    // la réponse se met là où l'on regarde : sous le champ à reprendre au téléphone, sur tablette et sur un écran bas (le bas du formulaire est caché), sinon sous le bouton
    var dedans = window.matchMedia('(max-width: 620px), (max-height: 700px), (pointer: coarse)'), doigt = window.matchMedia('(pointer: coarse)'), fautif = null;
    function repond(texte, champ) {
      var ou = champ && dedans.matches ? champ.parentNode : f, vue = window.visualViewport || { offsetTop: 0, height: window.innerHeight };
      if (fautif) fautif.removeAttribute('aria-describedby');
      fautif = champ || null;
      ou.appendChild(r);
      f.classList.toggle('dedans', ou !== f);
      r.textContent = texte;
      // on défile soi-même : laissé faire, Safari s'arrête avec le champ à moitié caché sous l'en-tête
      if (champ) { champ.setAttribute('aria-describedby', r.id); champ.focus({ preventScroll: true }); }
      if (!texte) return;
      // du champ à reprendre jusqu'à la réponse, tout vient à l'écran, sous l'en-tête ; au doigt, le champ monte d'un coup tout en haut : le clavier va couvrir le bas
      var monte = champ && doigt.matches;
      var haut = (champ ? champ.parentNode : r).getBoundingClientRect().top - vue.offsetTop - 84, bas = r.getBoundingClientRect().bottom + 24 - vue.offsetTop - vue.height;
      window.scrollBy({ top: monte || haut < 0 ? haut : Math.min(Math.max(bas, 0), haut), behavior: monte ? 'instant' : 'auto' });
    }
    function envoie(e) {
      if (e) e.preventDefault();
      var manque = null, dit = '';
      ['date', 'nom', 'contact'].forEach(function (n) {
        var c = f.elements[n], d = defaut[n](c);
        c.setAttribute('aria-invalid', d ? 'true' : 'false');
        if (d && !manque) { manque = c; dit = d; }
      });
      if (manque) { repond(dit, manque); return; }
      var a = document.activeElement;
      if (a && a.form === f && a.type !== 'submit') a.blur();   // range le clavier du téléphone
      repond('Merci. Ceci est une maquette\u00a0: votre demande n’a pas été envoyée.');
    }
    f.addEventListener('submit', envoie);
    $('[data-envoi]', f).addEventListener('click', envoie);
    f.addEventListener('input', function (e) {
      if (e.target.getAttribute('aria-invalid') !== 'true' || !e.target.value.trim()) return;
      e.target.setAttribute('aria-invalid', 'false');
      if (e.target === fautif) repond('');
    });
  })();
})();
