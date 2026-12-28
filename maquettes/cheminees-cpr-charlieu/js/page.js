/* La page : le menu, la couleur de l'en-tête, l'interrupteur, les dix bûches, le formulaire. */
(function () {
  'use strict';
  var R = document.documentElement, q = function (s, e) { return (e || document).querySelector(s); }, qs = function (s, e) { return [].slice.call((e || document).querySelectorAll(s)); };

  /* ---- menu */
  var bm = q('.menu'), nav = q('#menu');
  function menu(oui) { R.classList.toggle('menu-ouvert', oui); bm.setAttribute('aria-expanded', oui ? 'true' : 'false'); bm.textContent = oui ? 'Fermer' : 'Menu'; }
  bm.addEventListener('click', function () { menu(!R.classList.contains('menu-ouvert')); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) menu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && R.classList.contains('menu-ouvert')) { menu(false); bm.focus(); } });
  document.addEventListener('click', function (e) { if (R.classList.contains('menu-ouvert') && !e.target.closest('.tete')) menu(false); });

  /* ---- passé l'arrivée, l'en-tête se pose sur une bande de nuit ; la barre du téléphone prend la couleur de ce qui est en haut */
  var haut = q('#accueil'), cadre = q('.cadre'), barre = q('meta[name=theme-color]'), attente = 0;
  function ton() { attente = 0; var p = cadre.getBoundingClientRect().top < -6; R.classList.toggle('passe', p); barre.content = p ? '#180f0a' : R.classList.contains('dans-le-feu') ? '#2a1208' : R.classList.contains('au-feu') ? '#eda146' : '#8aa6dc'; }
  function plusTard() { if (!attente) attente = requestAnimationFrame(ton); }
  addEventListener('scroll', plusTard, { passive: true }); addEventListener('resize', plusTard); ton();

  /* ---- un téléphone que l'on tourne, une fenêtre que l'on élargit : on garde sous les yeux ce que l'on lisait (et l'été où l'on s'était arrêté) */
  var blocs = qs('.piece .case, .piece .dalle > *, .scene, .pied > *'), note = null, large = R.clientWidth, pose = -9, delai = 0;
  function repere() {
    if (R.clientWidth !== large || Math.abs(scrollY - pose) < 2) return; pose = -9;
    var y = innerHeight * .4, r = haut.getBoundingClientRect(), L = r.height - innerHeight, m = 1e9; note = null;
    if (r.bottom > innerHeight * .6) { note = L > 8 ? { p: Math.min(1, Math.max(0, -r.top / L)) } : { e: haut, k: (y - r.top) / r.height, d: 0 }; return; }
    blocs.forEach(function (e) { var b = e.getBoundingClientRect(), d = Math.max(b.top - y, y - b.bottom, 0); if (d < m) { m = d; note = { e: e, k: d ? 0 : (y - b.top) / b.height, d: d ? b.top - y : 0 }; } });
  }
  addEventListener('scroll', function () { clearTimeout(delai); delai = setTimeout(repere, 140); }, { passive: true });
  addEventListener('resize', function () {
    if (R.clientWidth === large) return; clearTimeout(delai);
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      large = R.clientWidth; var n = note, r; if (!n) return;
      if (n.p !== undefined) r = n.p * (haut.offsetHeight - innerHeight); else { r = n.e.getBoundingClientRect(); r = scrollY + r.top + n.k * r.height - n.d - innerHeight * .4; }
      window.scrollTo({ top: r, behavior: 'instant' }); pose = scrollY;
    }); });
  });

  /* ---- l'interrupteur : toute la page se lit au froid, ou au feu */
  var inter = q('.inter'), voulu = true;
  function montre(oui) { inter.setAttribute('aria-pressed', oui ? 'true' : 'false'); }
  R.addEventListener('feu', function (e) { plusTard(); voulu = e.detail.bas ? e.detail.partout : e.detail.oui; montre(voulu); R.classList.toggle('feu-bas', !!(e.detail.bas && e.detail.oui)); if (!e.detail.oui) R.classList.remove('repris'); });
  inter.addEventListener('click', function () { voulu = inter.getAttribute('aria-pressed') !== 'true'; montre(voulu); if (window.Mur) window.Mur.tout(voulu); if (window.Pieces) window.Pieces.tout(voulu); });
  montre(R.classList.contains('au-feu'));
  // une bûche remet le feu en bas ; si tout était éteint, elle rallume aussi le reste de la page
  var bu = q('[data-buche]'), repris = 0;
  if (bu) bu.addEventListener('click', function () {
    if (!window.Mur) return; clearTimeout(repris); R.classList.add('repris'); repris = setTimeout(function () { R.classList.remove('repris'); }, 7000);
    if (voulu) return window.Mur.feu(true); voulu = true; montre(true); window.Mur.tout(true); if (window.Pieces) window.Pieces.tout(true);
  });

  /* ---- dix bûches : une seule chauffe la maison, puis presque huit */
  var rang = q('.rang'), D = window.OBJETS && window.OBJETS.buches;
  if (rang && D) {
    var c = D.cadre, L = c[1] - c[0], im = function (n) { return (window.IMAGES && window.IMAGES['pieces/' + n]) || 'img/pieces/' + n + '.webp'; }, u = [];
    for (var i = 0; i < 10; i++) {
      var x = -.945 + .21 * i, a = Math.max(c[0], x - .105) - c[0], l = Math.min(c[1], x + .105) - c[0] - a, paire = ['froid', 'chaud'].map(function (t) { var e = document.createElement('i'); e.style.left = a / L * 100 + '%'; e.style.width = l / L * 100 + '%'; e.style.backgroundImage = 'url(' + im('buches-' + t) + ')'; e.style.backgroundPosition = a / (L - l) * 100 + '% 0'; e.style.backgroundSize = L / l * 100 + '% 100%'; rang.appendChild(e); return e; }); u.push(paire);
    }
    var compte = function (n) { u.forEach(function (p, i) { var v = Math.min(1, Math.max(0, n - i)); p[1].style.opacity = v; p[0].style.opacity = v >= 1 ? 0 : 1; p.forEach(function (e) { e.style.transitionDelay = (n > 2 ? Math.abs(i) * .07 : (9 - i) * .05) + 's'; }); }); };
    compte(1); q('.passage').addEventListener('lumiere', function (e) { compte(e.detail.allumes ? 8 : 1); });
  }

  /* ---- le formulaire ne part nulle part, et le dit */
  var f = q('.carte');
  if (f) f.addEventListener('submit', function (e) {
    e.preventDefault(); var r = q('.retour', f), vides = qs('[required]', f).filter(function (c) { var v = !c.value.trim(); c.classList.toggle('faux', v); c.setAttribute('aria-invalid', v ? 'true' : 'false'); return v; });
    if (vides.length) { r.textContent = vides.length > 1 ? 'Il manque votre nom et votre téléphone.' : vides[0].name === 'nom' ? 'Il manque votre nom.' : 'Il manque votre téléphone.'; vides[0].focus(); return; }
    r.textContent = 'Maquette : rien n’est parti. Le numéro, lui, marche.';
  });
})();
