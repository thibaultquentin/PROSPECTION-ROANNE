/* page.js : l'arrivée, le défilement, et les gestes de la page. */
(function () {
  'use strict';
  var A = window.ALIMEO, $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var html = document.documentElement, tete = $('#tete'), entree = $('#entree'), scene = $('#scene'), placardDiv = $('#placard'), mots = $('#mots'), toile = $('#toile');
  var cuisineDiv = $('#cuisine'), piste = $('#piste'), titres = $('.titres'), fin = $('#fin'), sortie = $('#sortie');
  var calme = matchMedia('(prefers-reduced-motion: reduce)');
  var menu = $('#menu'), W = 0, H = 0, cadre = null, placard = null, facade = null, lenis = null;

  function borne(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function doux(x) { x = borne(x); return x * x * (3 - 2 * x); }
  function tres(x) { x = borne(x); return x * x * x * (x * (6 * x - 15) + 10); }

  /* ------------------------------------------------------------ l'arrivée, en secondes */
  var DUREE = 4.3;
  function portesA(x) {                               /* un déclic, la porte bâille, puis tout s'ouvre et s'amortit */
    if (x < .55) return 0;
    if (x < 1.15) return .034 * (1 - Math.pow(1 - (x - .55) / .6, 3));
    var u = borne((x - 1.15) / 2.15);
    return .034 + .966 * (1 - Math.pow(1 - Math.pow(u, 1.75), 2.5));
  }
  function poseA(x) { return POSE + (x < .55 ? 2.6 : 2.6 * (1 - tres((x - 1.55) / 2.35))); }
  var POSE = .86, horloge = 0, avant = 0, arrivee = false, finie = false, lent = 0;
  var deja = 0;                                        /* des mots déjà à l'écran ne s'effacent pas quand la scène arrive après eux */

  /* ------------------------------------------------------------ mesures */
  var attendu = null;                                  /* le format d'images qu'on est allé chercher */
  function mesurer() {
    W = html.clientWidth; H = mots.clientHeight || innerHeight;
    A.bande = mots.clientHeight - $('h1').offsetTop;
    cadre = A.cadre(W, H);
    $('#ici').style.left = cadre.fmt === 'haut' ? '0' : '';      /* sous le placard d'où l'on sort */
    /* le rectangle de jour, dessiné avant que la scène soit prête : au même endroit qu'elle */
    var c = cadre, j = $$('.jours i'), e = Math.max(1, .003 / A_S(c.fmt).recul * c.s), un = c.fmt === 'haut';
    function r(i, x, y, l, h) { j[i].style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + l + 'px;height:' + h + 'px'; }
    r(0, un ? c.x1 - e : c.cx - e / 2, c.y0, e, c.y1 - c.y0);
    r(1, c.x0, c.y0 - 1, c.x1 - c.x0, 1.5); r(2, c.x0, c.y1 - .5, c.x1 - c.x0, 1.5);
    r(3, c.x0 - 1, c.y0, 1.5, c.y1 - c.y0); r(4, c.x1 - .5, c.y0, un ? 0 : 1.5, c.y1 - c.y0);
    /* l'image fixe, au même endroit aussi */
    var f = A_S(c.fmt).dedans;
    $$('.fixe img').forEach(function (i) {
      i.style.cssText = 'left:' + (c.cx - f.demi * c.s) + 'px;top:' + (c.cy - f.haut * c.s) + 'px;width:' + 2 * f.demi * c.s + 'px;height:' + (f.haut - f.bas) * c.s + 'px;object-fit:fill';
      if (2 * f.demi * c.s < W) i.style.webkitMaskImage = i.style.maskImage = 'linear-gradient(90deg,transparent,#000 14%,#000 86%,transparent)';      /* fenêtre très large : ses bords s'éteignent, comme ceux de la scène */
    });
    if (placard) {
      placard.taille(W, finPose ? fin.clientHeight : placardDiv.clientHeight, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (W * H))));
      if (placard.fmt && placard.fmt !== c.fmt) {      /* téléphone tourné : le noir du placard, le temps de charger l'autre format */
        placardDiv.classList.add('contexte-perdu'); fin.classList.add('contexte-perdu');
        if (attendu !== c.fmt) placard.charger(attendu = c.fmt).then(function () {
          attendu = null;
          if (!placard || cadre.fmt !== c.fmt || !placard.poser(c.fmt)) return;
          placard.vt = -1; peindre(); placardDiv.classList.remove('contexte-perdu'); fin.classList.remove('contexte-perdu');
        }).catch(function () {});
      } else if (placard.pret) { placardDiv.classList.remove('contexte-perdu'); fin.classList.remove('contexte-perdu'); }
    }
    demander();
  }
  function A_S(f) { return window.ALIMEO_SCENE[f]; }

  /* ------------------------------------------------------------ le défilement de l'entrée */
  /* la position exacte : scrollY est arrondi au point, le recul avancerait par à-coups */
  function ou() { var y = lenis ? lenis.animatedScroll : scrollY; return Math.abs(y - scrollY) < 2 ? y : scrollY; }
  function avancement() {
    if (calme.matches) return 0;
    var l = entree.offsetHeight - H;
    return l > 0 ? borne((ou() - entree.offsetTop) / l) : 0;
  }
  var FERME = [.0, .20], PASSE = [.185, .265], RECUL = [.25, .46], OUVRE = [.53, .77], TITRE = [.40, .46];

  function peindre() {
    var p = avancement(), t, pose, ps = borne((p - FERME[0]) / (FERME[1] - FERME[0]));
    var tA = arrivee ? portesA(horloge) : finie ? 1 : 0, pA = arrivee ? poseA(horloge) : finie ? POSE : poseA(0);
    var tS = 1 - tres(ps * .5 + ps * ps * .5);
    t = Math.min(tA, tS);
    pose = Math.max(pA, POSE + 2.6 * Math.pow(borne((.30 - tS) / .30), 1.6));
    var voile = borne((p - PASSE[0]) / (PASSE[1] - PASSE[0]));
    if (placard && placard.pret && !finPose && voile < 1) {
      if (t !== placard.vt || pose !== placard.vp || placard.sale) { placard.dessiner(t, pose); placard.vt = t; placard.vp = pose; }
    }
    placardDiv.style.opacity = 1 - voile;
    placardDiv.style.visibility = voile >= 1 ? 'hidden' : '';
    if (!placard) { if (!calme.matches) $('.fixe').style.opacity = 1 - doux(ps); if (imageFin) imageFin.style.opacity = calme.matches ? .3 : 1 - .94 * doux(((innerHeight - fin.getBoundingClientRect().top) / fin.clientHeight - .3) / .66); }
    /* on défile avant que la scène soit prête : la page prend les mots en main, sinon ils resteraient posés sur la façade */
    if (p > .012 && !mots.classList.contains('main')) { deja = 1; mots.classList.add('main'); }
    if (mots.classList.contains('main')) {
      var m = Math.min(arrivee ? Math.max(deja, doux((horloge - 2.55) / .85)) : finie || deja ? 1 : 0, 1 - borne((p - .012) / .05));
      mots.style.opacity = m; mots.style.transform = 'translateY(' + ((1 - Math.min(1, m)) * (p > .012 ? -12 : 10)).toFixed(2) + 'px)';
      mots.style.visibility = m <= 0 ? 'hidden' : '';
    }
    /* dehors : on était dans ce placard-là ; on recule jusqu'à voir la cuisine */
    if (facade && !calme.matches) {
      var z = tres((p - RECUL[0]) / (RECUL[1] - RECUL[0])), large = innerWidth > 760, M = metre(), g = place;
      var ech0 = cadre.s / A_S(cadre.fmt).recul / M, xc = cadre.fmt === 'large' ? 1.2 : -1.5, zc = cadre.fmt === 'large' ? 1.67 : 1.92;
      var ech = Math.exp(Math.log(ech0) * (1 - z)), cxm = (xc + 1.8) * M, cym = (2.42 - zc) * M;
      var cible = { x: cadre.cx, y: cadre.cy - ((zc - A_S(cadre.fmt).oeil) / A_S(cadre.fmt).recul) * cadre.s };
      var repos = { x: g.x + cxm - piste.scrollLeft, y: g.y + cym };
      /* le point sous la porte glisse à la vitesse de l'échelle : un vrai recul, sans virage */
      var f = ech0 === 1 ? z : (ech - ech0) / (1 - ech0), px = cible.x + (repos.x - cible.x) * f, py = cible.y + (repos.y - cible.y) * f;
      cuisineDiv.style.transform = z >= 1 ? 'none' : 'translate(' + (px - ech * cxm - g.x + piste.scrollLeft).toFixed(2) + 'px,' + (py - ech * cym - g.y).toFixed(2) + 'px) scale(' + ech.toFixed(5) + ')';
      piste.style.overflow = z >= 1 ? '' : 'visible';
      facade.vise = tres((p - OUVRE[0]) / (OUVRE[1] - OUVRE[0]));
      facade.fixer(facade.vise);
      var a = borne((p - TITRE[0]) / (TITRE[1] - TITRE[0])), b = borne((facade.vise - .30) / .3);
      titres.style.opacity = a; titres.style.visibility = a <= 0 ? 'hidden' : '';
      $('.t-ferme').style.opacity = 1 - borne(b * 2); $('.t-ouvert').style.opacity = borne(b * 2 - 1);
      $('.foyers').style.opacity = b; $('.foyers').style.visibility = b <= 0 ? 'hidden' : '';
      $('.legende').style.opacity = b;
    }
    var y = scrollY, sombre = calme.matches ? y < 12 : voile < .5 && y < entree.offsetTop + entree.offsetHeight - 40, bas = sortie.getBoundingClientRect().top < 40;
    tete.classList.toggle('jour', !sombre && !bas);
    tete.classList.toggle('plein', !sombre && !bas && (calme.matches || p >= 1 || y + placardDiv.offsetHeight > entree.offsetTop + entree.offsetHeight));      /* dès que la scène se décolle : avec une barre d'adresse, c'est un peu avant la fin */
    if (!calme.matches) { var e = 1 - borne((p - .19) / .04) * (1 - borne((p - .40) / .05)); tete.style.opacity = e; tete.style.visibility = e <= 0 && !menu.classList.contains('ouvert') ? 'hidden' : ''; }
    if (finPose) peindreFin();
  }
  var place = { x: 0, y: 0 }, cacheM = 0;
  function metre() { return cacheM || (cacheM = cuisineDiv.offsetWidth / 3.6); }
  function placer() {
    cacheM = 0;
    place = { x: cuisineDiv.offsetLeft + piste.offsetLeft, y: cuisineDiv.offsetTop + piste.offsetTop };
  }

  /* ------------------------------------------------------------ la sortie : la même toile, les mêmes portes, qui se referment */
  var finPose = false, finVue = false, imageFin = null;
  function sortieVisible(v) {
    finVue = v;                                        /* retenu : si la scène n'est pas prête, elle viendra plus tard */
    if (!placard || !placard.pret || v === finPose) return;
    finPose = v;
    (v ? fin : placardDiv).appendChild(toile);
    placard.vt = -1;
    placard.taille(W, v ? fin.clientHeight : placardDiv.clientHeight, Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.4e6 / (W * H))));
    demander();
  }
  function peindreFin() {
    var r = fin.getBoundingClientRect(), p = borne((innerHeight - r.top) / (r.height + Math.min(120, r.height * .1)));
    var t = calme.matches ? 0 : 1 - tres((p - .30) / .66), pose = POSE + 1.9 * Math.pow(borne((.30 - t) / .30), 1.6);
    if (t !== placard.vt || placard.sale) { placard.dessiner(t, pose, .42); placard.vt = t; }
  }

  /* ------------------------------------------------------------ la boucle : on ne dessine que si quelque chose a bougé */
  var demandee = false;
  function demander() { if (!demandee) { demandee = true; requestAnimationFrame(tour); } }
  function tour(m) {
    demandee = false;
    if (A.pas) return;                                 /* la page est filmée image par image */
    var d = avant ? (m - avant) / 1000 : 0;
    avant = m;
    if (arrivee) {
      if (d > .25) lent += d;
      horloge += d > .9 ? d : Math.min(d, .05);        /* un accroc ne fait pas sauter une porte, un long arrêt se rattrape */
      if (placard) placard.finesse = lent > .5 ? .5 : lent > .25 ? .7 : 1;
      if (horloge >= DUREE) terminer();
    }
    if (facade && facade.anime) { facade.anime(m); }
    peindre();
    if (arrivee || (facade && facade.anime)) demander(); else { avant = 0; auRepos(); }
  }
  var repos = 0;
  function auRepos() {                                 /* à l'arrêt, une image nette, même sur un appareil lent */
    clearTimeout(repos);
    if (placard && placard.finesse < 1) repos = setTimeout(function () { var f = placard.finesse; placard.finesse = 1; placard.sale = true; peindre(); placard.finesse = f; }, 160);
  }
  function terminer() { arrivee = false; finie = true; horloge = DUREE; mots.classList.add('main'); demander(); }

  function commencer() {
    toile.classList.add('la');
    if (!mots.classList.contains('main')) { deja = +getComputedStyle(mots).opacity || 0; mots.classList.add('main'); }
    if (calme.matches || avancement() > .02 || scrollY > 40) return terminer();
    horloge = 0; avant = 0; arrivee = true; finie = false; demander();
  }

  /* ------------------------------------------------------------ mise en route */
  mesurer();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (Math.abs(A.bande - (mots.clientHeight - $('h1').offsetTop)) > 3) mesurer(); });
  try {
    placard = new A.Placard(toile);
    placard.surPerte = function () { placardDiv.classList.add('sans-toile'); fin.classList.add('contexte-perdu'); };
    placard.surRetour = function () { placardDiv.classList.remove('sans-toile'); fin.classList.remove('contexte-perdu'); placard.vt = -1; sortieVisible(finVue); demander(); };
    (function preparer() {
      var fmt = cadre.fmt;
      return placard.charger(fmt).then(function () {
        if (!placard) return;                          /* trop tard, l'image fixe a pris la place */
        if (cadre.fmt !== fmt) return preparer();      /* le téléphone a tourné pendant l'attente */
        placard.poser(fmt); mesurer(); placard.dessiner(0, poseA(0)); commencer(); sortieVisible(finVue);
      });
    })().catch(sansToile);
    var attente = 0, patience = setInterval(function () {                                /* quinze secondes devant du noir suffisent : l'image fixe prend la place */
      if (!placard || placard.pret || placard.perdu) return clearInterval(patience);
      if (!document.hidden && ++attente >= 15) { clearInterval(patience); sansToile(new Error('la scène tarde trop')); }
    }, 1000);
  } catch (e) { sansToile(e); }
  function sansToile(e) {
    if (window.console && e) console.info('Image fixe à la place de la scène :', e.message || e);
    placard = null; placardDiv.classList.add('sans-toile'); finie = true; mots.classList.add('main');
    if (!imageFin) { imageFin = $('.fixe').cloneNode(true); $('img', imageFin).alt = ''; imageFin.classList.add('en-bas'); fin.appendChild(imageFin); }
    mesurer();
  }

  facade = new A.Facade(cuisineDiv);
  placer();
  facade.charger(1).then(function () { return facade.charger(2); }).then(function () { return facade.charger(3); });

  /* Changer de foyer : tout se referme, on range autrement, tout se rouvre. */
  var onglets = $$('.foyers button'), voulu = 1;
  function choisir(k, sec) {
    if (k === voulu) return;
    voulu = k;
    onglets.forEach(function (b) { var o = +b.dataset.foyer === k; b.setAttribute('aria-selected', o); b.tabIndex = o ? 0 : -1; if (o) cuisineDiv.setAttribute('aria-labelledby', b.id); });
    if (sec || calme.matches) { facade.poser(k); facade.o = -1; facade.fixer(calme.matches ? 1 : facade.vise); return; }
    var debut = 0, depart = facade.passe, phase = 'ferme';
    facade.anime = function (m) {
      if (!debut) debut = m;
      var u = (m - debut) / 1000;
      if (phase === 'ferme') {
        facade.passe = depart * (1 - tres(u / .62));
        if (u >= .62) {
          phase = 'attend'; facade.passe = 0; facade.fixer(facade.vise);
          facade.charger(voulu).then(function () { facade.poser(voulu); facade.o = -1; phase = 'ouvre'; debut = 0; });
        }
      } else if (phase === 'ouvre') {
        facade.passe = tres(u / 1.05);
        if (u >= 1.05) { facade.passe = 1; facade.anime = null; }
      }
    };
    demander();
  }
  onglets.forEach(function (b, i) {
    b.addEventListener('click', function () { choisir(+b.dataset.foyer); });
    b.addEventListener('keydown', function (e) {
      var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!d) return;
      e.preventDefault(); var n = onglets[(i + d + 3) % 3]; n.focus(); choisir(+n.dataset.foyer);
    });
  });
  piste.addEventListener('scroll', demander, { passive: true });

  if (window.Lenis && !calme.matches) {
    lenis = new window.Lenis({ autoRaf: true, lerp: .115, anchors: false });
    A.lenis = lenis; lenis.on('scroll', demander);
  }
  function allerA(y, d) { if (lenis) lenis.scrollTo(y, { duration: d || 1.3, lock: false }); else window.scrollTo(0, y); }
  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href').slice(1), c = document.getElementById(id);
      if (!c) return;
      e.preventDefault(); fermerMenu();
      if (id === 'haut') return a.id === 'rouvrir' ? rouvrir() : allerA(0);
      var y = c.getBoundingClientRect().top + scrollY - 56;
      if (id === 'cuisines' && !calme.matches) y = entree.offsetTop + (entree.offsetHeight - H) * .86;
      allerA(y, id === 'cuisines' ? 3.2 : 1.5);
      history.replaceState(null, '', '#' + id);
      if (!c.hasAttribute('tabindex')) c.setAttribute('tabindex', '-1');
      c.style.outline = 'none'; c.focus({ preventScroll: true });
    });
  });
  /* Le bas de la page finit comme elle commence, dans le noir : on peut repartir du début sans couture. */
  function rouvrir() {
    if (!placard || calme.matches) return allerA(0);
    if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); else window.scrollTo(0, 0);
    sortieVisible(false); deja = 0; commencer(); mots.style.opacity = 0;
  }

  addEventListener('scroll', demander, { passive: true });
  document.addEventListener('visibilitychange', function () { avant = 0; if (!document.hidden) demander(); });     /* l'arrivée reprend où elle en était */

  /* Le téléphone tourne, la fenêtre change de largeur : on garde sous les yeux ce qu'on regardait. */
  var large = html.clientWidth, repere = null, minuterie = 0, gele = 0;
  function noter() {
    var l = innerHeight * .4, e = document.elementFromPoint(innerWidth / 2, l);
    e = e && ((!calme.matches && e.closest('.entree')) || e.closest('.placard,.titres,.piste,.sortie,li,h2,p,dl,address,figure,blockquote,.armoire,form>*,section'));
    if (!e) return;
    var b = e.getBoundingClientRect();
    repere = { e: e, r: e === entree ? avancement() : (l - b.top) / b.height };
  }
  function revenir() {
    if (!repere) return;
    var e = repere.e, b = e.getBoundingClientRect(), y;
    while (!b.height) { e = e.parentElement; b = e.getBoundingClientRect(); }            /* un bloc que l'autre format cache */
    y = e === entree ? entree.offsetTop + repere.r * (entree.offsetHeight - H) : scrollY + b.top + repere.r * b.height - innerHeight * .4;
    if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else window.scrollTo(0, y);
  }
  addEventListener('scroll', function () { if (Date.now() > gele) { clearTimeout(minuterie); minuterie = setTimeout(noter, 140); } }, { passive: true });
  addEventListener('resize', function () {
    placer(); mesurer();
    /* la barre d'adresse d'un téléphone change la hauteur seule : dans ce cas, on ne déplace rien */
    if (html.clientWidth !== large || Date.now() < gele) { clearTimeout(minuterie); gele = Date.now() + 500; large = html.clientWidth; revenir(); }
  });
  /* animations coupées : la page se pose à plat, tout ouvert, et les mêmes gestes agissent sans mouvement */
  function regler() {
    html.classList.toggle('vif', !calme.matches);
    [placardDiv, mots, titres, tete, piste, cuisineDiv, $('.t-ferme'), $('.t-ouvert'), $('.foyers'), $('.legende'), $('.fixe')].forEach(function (e) { e.removeAttribute('style'); });
    if (calme.matches) { facade.anime = null; facade.passe = 1; facade.vise = 1; facade.fixer(1); if (lenis) { lenis.destroy(); lenis = null; } if (arrivee) terminer(); }
    placer(); mesurer();
  }
  if (calme.addEventListener) calme.addEventListener('change', regler);
  if (calme.matches) regler();

  /* ------------------------------------------------------------ le menu */
  var bouton = $('.ouvre-menu');
  function fermerMenu() { menu.classList.remove('ouvert'); tete.classList.remove('menu-ouvert'); bouton.setAttribute('aria-expanded', 'false'); bouton.textContent = 'Menu'; }
  bouton.addEventListener('click', function () {
    var o = !menu.classList.contains('ouvert');
    if (!o) return fermerMenu();
    menu.classList.add('ouvert'); tete.classList.add('menu-ouvert'); bouton.setAttribute('aria-expanded', 'true'); bouton.textContent = 'Fermer';
  });
  addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('ouvert')) { fermerMenu(); bouton.focus(); } });
  document.addEventListener('click', function (e) { if (menu.classList.contains('ouvert') && !tete.contains(e.target)) fermerMenu(); });

  /* ------------------------------------------------------------ ce qui s'ouvre en passant, et la sortie */
  /* dans le cadre d'une page privée, une marge est ignorée si la racine n'est pas donnée */
  function guette(f, o) { try { return new IntersectionObserver(f, Object.assign({ root: document }, o)); } catch (e) { return new IntersectionObserver(f, o); } }
  if ('IntersectionObserver' in window) {
    var o = guette(function (l) { l.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('ouvert'); o.unobserve(e.target); } }); }, { threshold: .25 });
    $$('.caisse').forEach(function (e) { o.observe(e); });
    guette(function (l) { l.forEach(function (e) { sortieVisible(e.isIntersecting); }); }, { rootMargin: '30% 0px' }).observe(fin);
  } else $$('.caisse').forEach(function (e) { e.classList.add('ouvert'); });
  /* au premier défilement, les images du bas partent toutes : là aussi, « lazy » attendrait qu'on les voie */
  addEventListener('scroll', function () { $$('img[loading=lazy]').forEach(function (i) { i.loading = 'eager'; }); }, { passive: true, once: true });

  /* ------------------------------------------------------------ et la vôtre ? six questions, six portes */
  var QUESTIONS = [
    ['Lave-vaisselle ouvert, vos tiroirs s’ouvrent encore ?', 'La vaisselle se range à un pas du lave-vaisselle, dans un tiroir que sa porte ne bloque pas.', 'le lave-vaisselle ouvert bloque les tiroirs'],
    ['Vous savez où poser un plat qui sort du four ?', 'Il faut un bout de plan libre juste à côté. À essayer « avec votre plus grand plat, à froid ».', 'pas de place où poser un plat à côté du four'],
    ['Les verres et les boissons sont au même endroit ?', 'Rangés ensemble, ils évitent que les invités traversent la cuisine pendant que vous cuisinez.', 'les verres et les boissons sont loin les uns des autres'],
    ['On peut reculer une chaise sans gêner personne ?', '« Un îlot central ne doit jamais gêner les déplacements. » La table non plus.', 'une chaise reculée bloque le passage'],
    ['Le soir, vous coupez sans votre ombre sur la planche ?', 'Un plafonnier seul éclaire votre dos. La lumière doit tomber devant vous, sur le plan de travail.', 'le soir, on travaille dans son ombre'],
    ['Vous attrapez une casserole sans déplacer les autres ?', 'Les casseroles vivent dans un tiroir large, près de la plaque. En hauteur, on garde le léger et le rare.', 'il faut tout sortir pour une casserole']
  ];
  var liste = $('#questions'), bilan = $('#bilan span'), apporter = $('#apporter'), etats = QUESTIONS.map(function () { return 0; });
  QUESTIONS.forEach(function (q, i) {
    var li = document.createElement('li'), t = q.map(function (x) { return x.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0'); });
    li.innerHTML = '<div class="caisson"><div class="fond"><p id="c' + i + '"></p></div><div class="panneau"><div class="face"><span id="q' + i + '"></span></div><div class="revers"></div></div></div>' +
      '<div class="reponses" role="group" aria-labelledby="q' + i + '"><button type="button" aria-pressed="false">Oui</button><button type="button" aria-pressed="false">Non</button></div>';
    [$('#q' + i, li), $('#c' + i, li)].forEach(function (e, j) { e.innerHTML = t[j].replace(/lave-vaisselle/g, '<span class="uni">$&</span>'); });
    var b = $$('button', li), c = $('.fond', li);
    c.setAttribute('aria-hidden', 'true');
    b.forEach(function (x, j) {
      x.addEventListener('click', function () {
        var v = j ? -1 : 1;
        etats[i] = etats[i] === v ? 0 : v;
        b[0].setAttribute('aria-pressed', etats[i] === 1); b[1].setAttribute('aria-pressed', etats[i] === -1);
        li.classList.toggle('non', etats[i] === -1); c.setAttribute('aria-hidden', etats[i] !== -1);
        compter();
      });
    });
    $('.caisson', li).addEventListener('click', function () { if (!String(getSelection())) b[1].click(); });     /* pousser la porte vaut un non */
    liste.appendChild(li);
  });
  var NOMBRES = ['', 'Une porte reste ouverte.', 'Deux portes restent ouvertes.', 'Trois portes restent ouvertes.', 'Quatre portes restent ouvertes.', 'Cinq portes restent ouvertes.', 'Les six portes restent ouvertes.'];
  var message = $('textarea[name=message]'), pose = '';
  function compter() {
    var n = etats.filter(function (e) { return e < 0; }).length, r = etats.filter(Boolean).length;
    bilan.textContent = n ? NOMBRES[n] : r === 6 ? 'Tout est fermé\u00a0: gardez votre cuisine, elle vous va bien.' : r ? 'Pour l’instant, tout ferme.' : '';
    apporter.hidden = !n; apporter.textContent = n > 1 ? 'Les apporter à Vincent' : 'L’apporter à Vincent';
    var l = QUESTIONS.filter(function (q, i) { return etats[i] < 0; }).map(function (q) { return q[2]; }), s = l.length ? l.join('\u00a0; ') + '.' : '';
    s = s.charAt(0).toUpperCase() + s.slice(1);
    if (message.value === pose) { message.value = s; pose = s; }     /* on ne touche pas à ce que la personne a écrit */
  }
  compter();

  /* ------------------------------------------------------------ le dressing : une porte à pousser */
  var armoire = $('#armoire'), battant = $('#battant'), glisse = 0, but = 0, prise = null, vit = 0, course = 0, dernier = 0, anim = false;
  function poserBattant() {
    course = armoire.clientWidth - battant.offsetWidth;
    battant.style.transform = 'translateX(' + (glisse * course).toFixed(1) + 'px)';
    battant.setAttribute('aria-valuenow', Math.round(glisse * 100));
    battant.setAttribute('aria-valuetext', glisse < .2 ? 'La penderie est cachée' : glisse > .8 ? 'La partie de droite est cachée' : 'Le milieu est caché');
  }
  function rouler(m) {
    var d = dernier ? Math.min(.05, (m - dernier) / 1000) : .016; dernier = m;
    if (prise === null) {
      if (but !== null) { glisse += (but - glisse) * (1 - Math.exp(-d * 7)); if (Math.abs(but - glisse) < .0005) { glisse = but; but = null; vit = 0; } }
      else { glisse += vit * d; vit *= Math.exp(-d * 3.2); if (glisse < 0) { glisse = 0; vit = -vit * .22; } if (glisse > 1) { glisse = 1; vit = -vit * .22; } if (Math.abs(vit) < .01) vit = 0; }
    }
    poserBattant();
    if (prise !== null || but !== null || vit) requestAnimationFrame(rouler); else { anim = false; dernier = 0; }
  }
  function lancer() {
    if (calme.matches && prise === null) { if (but !== null) glisse = but; but = null; vit = 0; return poserBattant(); }
    if (!anim) { anim = true; dernier = 0; requestAnimationFrame(rouler); }
  }
  battant.addEventListener('pointerdown', function (e) { prise = { x: e.clientX, g: glisse, px: e.clientX, pt: e.timeStamp }; but = null; vit = 0; battant.setPointerCapture(e.pointerId); lancer(); });
  battant.addEventListener('pointermove', function (e) {
    if (!prise) return;
    glisse = borne(prise.g + (e.clientX - prise.x) / (course || 1));
    var dt = (e.timeStamp - prise.pt) / 1000;
    if (dt > .008) { vit = .6 * vit + .4 * (e.clientX - prise.px) / (course || 1) / dt; prise.px = e.clientX; prise.pt = e.timeStamp; }
  });
  function lacher(e) { if (!prise) return; if (Math.abs(e.clientX - prise.x) < 5) { but = glisse > .5 ? 0 : 1; vit = 0; } else { but = null; vit = Math.max(-3, Math.min(3, vit)); } prise = null; lancer(); }
  battant.addEventListener('pointerup', lacher); battant.addEventListener('pointercancel', lacher);
  battant.addEventListener('dragstart', function (e) { e.preventDefault(); });
  battant.addEventListener('keydown', function (e) {
    var d = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5 }[e.key], v = e.key === 'Home' ? 0 : e.key === 'End' ? 1 : d ? borne(Math.round((glisse + d) * 2) / 2) : null;
    if (v === null) return;
    e.preventDefault(); but = v; lancer();
  });
  poserBattant(); addEventListener('resize', poserBattant);

  /* ------------------------------------------------------------ les horaires, à l'heure de Charlieu */
  function minutes(h) { return Math.floor(h / 60) + ' h' + (h % 60 ? ' ' + ('0' + h % 60).slice(-2) : ''); }
  function ferie(d) {                                  /* d : un jour, à minuit, en temps universel */
    var a = d.getUTCFullYear(), g = a % 19, c = Math.floor(a / 100), h = (c - Math.floor(c / 4) - Math.floor((8 * c + 13) / 25) + 19 * g + 15) % 30;
    var i = h - Math.floor(h / 28) * (1 - Math.floor(29 / (h + 1)) * Math.floor((21 - g) / 11)), j = (a + Math.floor(a / 4) + i + 2 - c + Math.floor(c / 4)) % 7, l = i - j;
    var mois = 3 + Math.floor((l + 40) / 44), paques = Date.UTC(a, mois - 1, l + 28 - 31 * Math.floor(mois / 4));
    var ecart = Math.round((d - paques) / 864e5);
    return ecart === 1 || ecart === 39 || ecart === 50 || ['1-1', '1-5', '8-5', '14-7', '15-8', '1-11', '11-11', '25-12'].indexOf(d.getUTCDate() + '-' + (d.getUTCMonth() + 1)) >= 0;
  }
  var JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  function plages(d) { var j = d.getUTCDay(); return j === 0 || j === 6 || ferie(d) ? [] : [[540, 750], [900, j === 5 ? 1080 : 1140]]; }
  A.etat = function (quand) {
    var p = {}, i;
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(quand).forEach(function (x) { p[x.type] = +x.value; });
    var jour = new Date(Date.UTC(p.year, p.month - 1, p.day)), m = (p.hour % 24) * 60 + p.minute, l = plages(jour);
    if (ferie(jour)) return { ouvert: false, texte: 'Jour férié : appelez avant de passer.' };
    if (jour.getUTCDay() === 6) return { ouvert: false, texte: 'Le samedi, sur rendez-vous.' };
    for (i = 0; i < l.length; i++) {
      if (m >= l[i][0] && m < l[i][1]) return { ouvert: true, texte: 'Ouvert en ce moment, jusqu’à ' + minutes(l[i][1]) + '.' };
      if (m < l[i][0]) return { ouvert: false, texte: 'Fermé en ce moment, ouvre à ' + minutes(l[i][0]) + '.' };
    }
    for (i = 1; i < 9; i++) { var d = new Date(+jour + i * 864e5); if (plages(d).length) return { ouvert: false, texte: 'Fermé en ce moment, ouvre ' + (i === 1 ? 'demain' : JOURS[d.getUTCDay()]) + ' à 9 h.' }; }
  };
  var etat = $('#etat');
  function direEtat() {
    var x = A.etat(new Date()), t = x.texte.replace(/(\d) h/g, '$1\u00a0h').replace(/h (\d)/g, 'h\u00a0$1').replace(/ :/g, '\u00a0:').replace(/ à /g, ' à\u00a0');
    if (etat.textContent !== t) etat.textContent = t;
    etat.classList.toggle('ouvert', x.ouvert);
  }
  try { direEtat(); setInterval(direEtat, 30000); } catch (e) { etat.remove(); }      /* la page reste ouverte, l'heure tourne */

  /* ------------------------------------------------------------ le formulaire n'envoie rien, et le dit */
  var form = $('#formulaire'), reponse = $('#reponse');
  function joignable(v) { return /[^\s@]+@[^\s@]+\.[^\s@.]{2,}/.test(v) || v.replace(/\D/g, '').length >= 10; }
  function montrer(champ) {                            /* le champ à reprendre se voit en entier, son nom compris (Safari le laisse sous l'en-tête) */
    champ.focus({ preventScroll: true });
    var r = champ.parentNode.getBoundingClientRect(), haut = 90, bas = innerHeight - 24;
    if (r.top < haut) allerA(scrollY + r.top - haut, .5); else if (r.bottom > bas) allerA(scrollY + r.bottom - bas, .5);
  }
  function envoyer(e) {
    e.preventDefault();
    var vide = $$('input[required]', form).filter(function (i) { var v = !i.value.trim(); i.setAttribute('aria-invalid', v); return v; });
    if (vide.length) { reponse.textContent = vide.length > 1 ? 'Il manque votre nom et un moyen de vous joindre.' : vide[0].name === 'nom' ? 'Il manque votre nom.' : 'Il manque un téléphone ou une adresse e-mail.'; montrer(vide[0]); return; }
    var champ = $('input[name=joindre]', form);
    if (!joignable(champ.value.trim())) { champ.setAttribute('aria-invalid', true); reponse.textContent = 'Vérifiez votre téléphone ou votre adresse e-mail.'; montrer(champ); return; }
    reponse.textContent = 'Ceci est une maquette\u00a0: rien n’est parti. Pour un vrai rendez-vous, appelez le 06 19 26 46 18.'.replace(/(\d) (?=\d)/g, '$1\u00a0');
  }
  form.addEventListener('submit', envoyer);
  form.addEventListener('input', function (e) { if (e.target.value.trim()) e.target.removeAttribute('aria-invalid'); });      /* le rouge part dès que l'on écrit */
  $('button[type=submit]', form).addEventListener('click', envoyer);

  /* pour le film : la page avance d'un pas à la fois */
  A.facade = facade;
  A.battant = function (g) { glisse = g; poserBattant(); };
  A.film = function (h) { A.pas = true; if (placard) placard.finesse = 1; if (h !== undefined) { arrivee = h < DUREE; finie = !arrivee; horloge = h; mots.classList.add('main'); } peindre(); };
})();
