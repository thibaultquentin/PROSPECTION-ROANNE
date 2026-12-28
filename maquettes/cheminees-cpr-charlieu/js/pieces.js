/* Les autres pièces de la maison. Chaque pan de mur existe deux fois : au froid (le mot en encre orange se lit, l'autre se devine)
   et au feu (l'inverse). Le pan chaud est découpé par la lumière des foyers, qui s'étend quand on les allume.
   Les places viennent de la page (lettres et objets sont des cases vides) ; ici on ne fait que peindre. */
(function () {
  'use strict';
  var R = document.documentElement, O = window.OBJETS || {}, calme = matchMedia('(prefers-reduced-motion: reduce)');
  var MONTE = 1.7, TOMBE = 1.25, IPS = 12, NF = 70, FL = 112, FH = 126, FC = 10;   // durées de la lumière ; planche de flammes
  var LUM = [.63, .69, .62, .69, 1.13, 1.33, 1.45, 1.33, 1.02, .96, .99, .99, 1, .92, .79, .9, 1.05, 1.04, .84, .7, .76, .97, 1.08, 1, .96, 1.03, 1.21, 1.39, 1.41, 1.11, .8, .7, .64, .65, .63, .69, .87, 1.24, 1.45, 1.42, 1.22, .98, .92, 1.05, 1.08, .96, .9, .8, .96, 1.14, .99, .73, .71, .91, 1.11, 1.26, 1.02, .98, 1.11, 1.25, 1.56, 1.56, 1.13, .9, 1.12, 1.35, 1.13, .8, .64, .66];
  function src(n) { return (window.IMAGES && window.IMAGES['pieces/' + n]) || 'img/pieces/' + n + '.webp'; }
  function neuf(b, c) { var e = document.createElement(b); if (c) e.className = c; return e; }
  function px(e, x, y, l, h) { var s = e.style; s.left = x.toFixed(2) + 'px'; s.top = y.toFixed(2) + 'px'; s.width = l.toFixed(2) + 'px'; s.height = h.toFixed(2) + 'px'; }
  var borne = function (x) { return Math.min(1, Math.max(0, x)); }, doux = function (x) { return x * x * (3 - 2 * x); };

  var flammes = null;                                         // une seule planche pour tous les petits feux
  function charge() { if (flammes) return; flammes = new Image(); flammes.decoding = 'async'; flammes.src = src('flammes'); }

  var murs = [].map.call(document.querySelectorAll('.piece .mur'), function (el) {
    return { el: el, piece: el.closest('.piece'), porte: el.dataset.lumiere === 'porte', ecart: (+el.dataset.ecart || 0) / 1000, pans: [], cas: [].map.call(el.querySelectorAll('.case'), function (c) { return { el: c, vue: c.querySelector('.vue'), but: c.querySelector('button.vue,button.objet'), obj: c.querySelector('.objet'), cible: 0, n: 0, e: 0, retard: 0, graine: Math.floor(Math.random() * NF) }; }) };
  });

  /* ---- peindre un mur d'après les cases de la page */
  function vu(e) { return e && e.offsetParent !== null && e.offsetWidth > 0; }
  function mots(P, r) {
    var g = ['', ''];
    [].concat([].slice.call(P.M.el.querySelectorAll('.lettre.entier')), P.cas.map(function (k) { return [].slice.call(k.vue.querySelectorAll('.lettre')); })).forEach(function (bs) {
      [].concat(bs).forEach(function (b) {
        if (!vu(b)) return; var q = b.getBoundingClientRect(), x = q.left - r.left, y = q.top - r.top - P.y, l = q.width, h = q.height;
        [b.dataset.froid, b.dataset.chaud].forEach(function (t, i) {
          var n = t.length, acc = /[ÉÈÊÛÔÀ]/.test(t), gg = Math.max(3, Math.min(.046 * h, l * .02)), s = Math.min(.198 * h, (l - gg * (n - 1)) / n * .30);
          window.Lettres.mot(t, { l: l, h: h, s: s, t: s * .86, g: gg, larg: n === 1 ? [1] : null }).forEach(function (e) { g[i] += '<path transform="translate(' + (x + e.x).toFixed(1) + ' ' + y.toFixed(1) + ')" d="' + e.d + '"/>'; });
        });
      });
    });
    return '<svg class="mot" viewBox="0 0 ' + P.w + ' ' + P.h.toFixed(1) + '"><g class="e1">' + g[1] + '</g><g class="e0">' + g[0] + '</g></svg>';
  }
  function peint(M) {
    var r = M.el.getBoundingClientRect(), w = M.el.clientWidth, rangs = [];
    if (!w) return;
    M.cas.forEach(function (k) { var q = k.vue.getBoundingClientRect(), y = q.top - r.top, p = rangs.find(function (a) { return Math.abs(a.y - y) < 4; }); if (!p) rangs.push(p = { M: M, y: y, h: q.height, w: w, cas: [] }); p.cas.push(k); });
    M.pans.forEach(function (p) { p.el.remove(); }); M.w = w; M.h = M.el.clientHeight;
    M.pans = rangs.map(function (P) {
      var u = P.cas[0].obj, c0 = u && O[u.dataset.objet.split('/')[0]], m = c0 ? u.offsetWidth / (c0.cadre[1] - c0.cadre[0]) : parseFloat(getComputedStyle(M.el).getPropertyValue('--repli-m')) || Math.min(w * .19, innerHeight * .40);
      P.m = m; P.el = neuf('div', 'pan'); P.el.setAttribute('aria-hidden', 'true'); P.el.style.cssText = 'top:' + P.y + 'px;height:' + P.h + 'px;--mm:' + m.toFixed(3) + 'px'; var mot = mots(P, r);
      ['froid', 'chaud'].forEach(function (nom, i) {
        var d = P[nom] = neuf('div', nom), h = '<i class="bas"></i>'; d.innerHTML = h + mot;
        P.cas.forEach(function (k) {
          if (!k.obj) return; var q = k.obj.getBoundingClientRect(), x = q.left - r.left, y = q.top - r.top - P.y, n = k.obj.dataset.objet.split('/'), nn = n[i] || n[0], D = O[nn], l = q.width, H = q.height; if (!D) return;
          var c = D.cadre, sol = y + H + c[2] * m, om = neuf('i', 'ombre');
          px(om, x - l * .06, sol - .075 * m, l * 1.12, .15 * m); d.appendChild(om);
          if (i === 1) { var f = D.feu || [0, (c[3] - c[2]) * .45, 1], X = x + (f[0] - c[0]) * m, Y = y + (c[3] - f[1] - .17 * f[2]) * m; k.lampe = { x: X, y: Y }; var lu = k.lueur = neuf('i', 'lueur'), rl = Math.max(.62 * m, l * .75) * (D.feu ? 1 : .8); px(lu, X - rl, Y - rl * 1.05, 2 * rl, 2.1 * rl); d.appendChild(lu); }
          var im = neuf('img', 'o'); im.alt = ''; im.decoding = 'async'; im.width = D.img[0]; im.height = D.img[1]; im.src = src(nn + '-' + (i ? 'chaud' : 'froid')); px(im, x, y, l, H); d.appendChild(im);
          if (D.feu && (i === 1 || nn === 'avant')) {
            var t = neuf('canvas', 'flammes'), e = D.feu[2]; t.width = FL * 2; t.height = FH * 2; px(t, x + (D.feu[0] - .2 * e - c[0]) * m, y + (c[3] - D.feu[1] - .45 * e) * m, .4 * e * m, .45 * e * m); t.style.webkitMaskImage = t.style.maskImage = 'url(' + src(nn + '-vitre') + ')'; d.appendChild(t); k[i ? 'feu' : 'feu0'] = t.getContext('2d');
          }
          if (i === 1 && k.obj.hasAttribute('data-vapeur')) { var v = neuf('canvas', 'vapeur'); v.width = 330; v.height = 300; px(v, x + (-.42 - c[0]) * m, y + (c[3] - 1.46) * m, .66 * m, .60 * m); d.appendChild(v); k.vap = v.getContext('2d'); }
        });
        P.el.appendChild(d);
      });
      M.el.insertBefore(P.el, M.el.firstChild); return P;
    });
    var ca = M.cas[0].el.querySelector('.cartel'); if (ca) M.el.style.setProperty('--hc', (M.h - (M.cas[0].vue.offsetTop + M.cas[0].el.offsetTop + M.cas[0].vue.offsetHeight)) + 'px');
    M.pans.forEach(function (P) { lumiere(M, P); }); feux(M, performance.now() / 1000);
  }

  /* ---- la lumière : une tache douce par foyer, et le mur entier quand tous brûlent */
  var CHUTE = '#000 0,#000 34%,rgba(0,0,0,.88) 48%,rgba(0,0,0,.60) 63%,rgba(0,0,0,.26) 80%,rgba(0,0,0,.07) 92%,transparent 100%';
  function lumiere(M, P) {
    var g = [], tous = 1, s = P.chaud.style, un = P.cas.length === 1;
    P.cas.forEach(function (k) {
      var e = k.e; tous = Math.min(tous, k.n); if (e <= .001) return;
      if (M.porte) return;
      var L = k.lampe, cw = un ? P.w : k.el.offsetWidth, rx = un ? Math.max(L.x, P.w - L.x) * 1.75 : cw * 1.18, ry = un ? P.h * 1.9 : P.h * 1.55;
      g.push('radial-gradient(' + (rx * (.06 + .94 * e)).toFixed(1) + 'px ' + (ry * (.05 + .95 * e)).toFixed(1) + 'px at ' + L.x.toFixed(1) + 'px ' + L.y.toFixed(1) + 'px,' + CHUTE + ')');
    });
    if (M.porte) return porte(P, P.cas[0].e);
    var t = doux(borne((tous - .45) / .55)); P.t = t;
    if (t >= .999) { s.webkitMaskImage = s.maskImage = 'none'; s.visibility = 'visible'; return; }
    if (t > .001) g.push('linear-gradient(rgba(0,0,0,' + t.toFixed(3) + '),rgba(0,0,0,' + t.toFixed(3) + '))');
    if (!g.length) { s.visibility = 'hidden'; return; }
    s.visibility = 'visible'; s.webkitMaskImage = s.maskImage = g.join(',');
  }
  // une porte s'ouvre à droite, hors de l'image : le bord de sa lumière traverse le mur, plus net près d'elle
  function porte(P, e) {
    var s = P.chaud.style; if (e <= .001) { s.visibility = 'hidden'; return; } s.visibility = 'visible'; if (e >= .999) { s.webkitMaskImage = s.maskImage = 'none'; return; }
    var x = P.w * (1.04 - 1.30 * e), f = P.w * (.03 + .16 * e), a = 90 + 5 * (1 - e); s.webkitMaskImage = s.maskImage = 'linear-gradient(' + a.toFixed(2) + 'deg,transparent ' + (x - f).toFixed(1) + 'px,rgba(0,0,0,.18) ' + (x - f * .55).toFixed(1) + 'px,rgba(0,0,0,.80) ' + (x + f * .35).toFixed(1) + 'px,#000 ' + (x + f).toFixed(1) + 'px)';
  }

  /* ---- les petits feux : la vraie simulation, fondue d'une image à l'autre */
  function flamme(x, t, g, fort) {
    var L = FL * 2, H = FH * 2; x.clearRect(0, 0, L, H); if (!flammes || !flammes.complete || !flammes.naturalWidth || fort <= .01) return; var f = t * IPS + g, i = Math.floor(f), q = f - i, h = H * (.42 + .58 * Math.min(1, fort));
    [[i, 1 - q], [i + 1, q]].forEach(function (z) { var n = ((z[0] % NF) + NF) % NF; x.globalAlpha = Math.min(1, fort * 1.2) * z[1]; x.globalCompositeOperation = 'lighter'; x.drawImage(flammes, (n % FC) * FL, Math.floor(n / FC) * FH, FL, FH, 0, H - h, L, h); }); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  }
  var bouffee = null;
  function vapeur(x, t, fort) {
    if (!bouffee) { bouffee = neuf('canvas'); bouffee.width = bouffee.height = 64; var y = bouffee.getContext('2d'), g = y.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,214,.55)'); g.addColorStop(.5, 'rgba(255,236,204,.20)'); g.addColorStop(1, 'rgba(255,232,196,0)'); y.fillStyle = g; y.fillRect(0, 0, 64, 64); }
    x.clearRect(0, 0, 330, 300); if (fort <= .02) return;
    // la cocotte à gauche, le bec de la cafetière à droite (330 points pour 66 cm)
    [[110, 208, 1, 11], [206, 226, .55, 8]].forEach(function (s, j) { for (var i = 0; i < s[3]; i++) { var d = 3.4, u = ((t + i * d / s[3] + j * 1.3) % d) / d, n = Math.floor((t + i * d / s[3] + j * 1.3) / d) + i * 7, k = Math.sin(n * 12.9898) * .5, r = (14 + 62 * u) * (.6 + .4 * s[2]), X = s[0] + k * 34 * s[2] + Math.sin(u * 4.2 + n * 1.7 + t * .5) * 15 * u, Y = s[1] - 176 * u * (.8 + .2 * s[2]); x.globalAlpha = fort * .50 * s[2] * Math.min(1, u * 7) * Math.pow(1 - u, 1.4); x.drawImage(bouffee, X - r, Y - r, 2 * r, 2 * r); } }); x.globalAlpha = 1;
  }
  function feux(M, t) {
    M.cas.forEach(function (k) {
      if (k.feu) flamme(k.feu, t, k.graine, k.e > .02 ? .35 + .65 * k.e : 0); if (k.feu0) flamme(k.feu0, t, k.graine, 1); if (k.vap) vapeur(k.vap, t, k.e);
      if (k.lueur) { var f = t * IPS + k.graine, i = Math.floor(f), q = f - i, l = LUM[((i % NF) + NF) % NF] * (1 - q) + LUM[(((i + 1) % NF) + NF) % NF] * q; k.lum = k.lum === undefined ? l : k.lum + (l - k.lum) * .3; k.lueur.style.opacity = (k.feu ? .62 + .30 * (k.lum - .6) : .5).toFixed(3); }
    });
  }

  /* ---- allumer, éteindre */
  var general = true;                                         // le bouton de l'en-tête : éteint, rien ne s'allume tout seul
  function etat(k, oui) { k.cible = oui ? 1 : 0; k.el.classList.toggle('allume', !!oui); if (k.but) k.but.setAttribute('aria-pressed', oui ? 'true' : 'false'); }
  function allume(M, oui, ecart) { M.cas.forEach(function (k, i) { k.retard = ecart ? i * ecart : 0; k.veut = oui; if (!k.retard) { etat(k, oui); k.veut = undefined; } }); bilan(M); lance(); }
  function bilan(M) { var n = M.cas.filter(function (k) { return k.cible; }).length; M.piece.classList.toggle('chaude', n * 2 > M.cas.length || n === M.cas.length); M.piece.dispatchEvent(new CustomEvent('lumiere', { detail: { allumes: n, sur: M.cas.length } })); }
  function vide(M) { if (!M.parti) return; }
  function avance(M, dt) {
    var bouge = false;
    M.cas.forEach(function (k) {
      if (k.veut !== undefined) { k.retard -= dt; if (k.retard <= 0) { etat(k, k.veut); k.veut = undefined; bilan(M); } bouge = true; }
      if (k.n !== k.cible) { k.n = k.cible ? Math.min(1, k.n + dt / MONTE) : Math.max(0, k.n - dt / TOMBE); k.e = k.cible ? 1 - Math.pow(1 - k.n, 2.1) : doux(k.n); bouge = true; }
    });
    if (bouge) M.pans.forEach(function (P) { lumiere(M, P); });
    return bouge;
  }

  /* ---- une seule boucle, et seulement quand une pièce est à l'écran */
  var boucle = 0, dernier = 0, horloge = 0, fige = false;
  function vif(M) { return M.vu && M.cas.some(function (k) { return k.veut !== undefined || k.n !== k.cible || k.e > 0 && (k.feu || k.vap) || k.feu0; }); }
  function pas(ms) { boucle = 0; var dt = dernier ? Math.min((ms - dernier) / 1000, .1) : 0; dernier = ms; tourne(dt); if (!fige && !document.hidden && murs.some(vif)) boucle = requestAnimationFrame(pas); else dernier = 0; }
  function tourne(dt) { horloge += dt; murs.forEach(function (M) { if (!M.vu && !M.force) return; avance(M, dt); feux(M, horloge); }); }
  function lance() { if (calme.matches) { murs.forEach(function (M) { M.cas.forEach(function (k) { if (k.veut !== undefined) { etat(k, k.veut); k.veut = undefined; } k.n = k.cible; k.e = k.n; }); bilan(M); M.pans.forEach(function (P) { lumiere(M, P); }); feux(M, 3); }); return; } if (!boucle && !fige) { dernier = 0; boucle = requestAnimationFrame(pas); } }

  murs.forEach(function (M) {
    M.cas.forEach(function (k) { if (k.but) k.but.addEventListener('click', function () { M.touche = true; M.cas.forEach(function (j) { j.veut = undefined; }); etat(k, !k.cible); bilan(M); lance(); }); });
    [].forEach.call(M.piece.querySelectorAll('[data-voir]'), function (b) { b.addEventListener('click', function () { M.touche = true; allume(M, b.dataset.voir === 'chaud'); }); });
    if (M.piece.querySelector('[data-voir]')) M.piece.addEventListener('lumiere', function (e) { var c = e.detail.allumes > 0; [].forEach.call(M.piece.querySelectorAll('[data-voir]'), function (b) { b.setAttribute('aria-pressed', (b.dataset.voir === 'chaud') === c ? 'true' : 'false'); }); });
  });

  // chaque pièce s'allume la première fois qu'on la voit pour de bon
  function guette(els, f, o) { var x; try { x = new IntersectionObserver(f, Object.assign({ root: document }, o)); } catch (e) { x = new IntersectionObserver(f, o); } els.forEach(function (e) { x.observe(e); }); return x; }
  function deQui(el) { return murs.find(function (M) { return M.el === el; }); }
  guette(murs.map(function (M) { return M.el; }), function (es) { es.forEach(function (e) { var M = deQui(e.target); M.vu = e.isIntersecting; if (M.vu) { charge(); if (!M.pret) { M.pret = true; peint(M); } lance(); } }); }, { rootMargin: '35% 0px' });
  var lignes = [];
  murs.forEach(function (M) { M.cas.forEach(function (k) { lignes.push({ el: k.vue, M: M, k: k }); }); });
  guette(lignes.map(function (l) { return l.el; }), function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return; var l = lignes.find(function (q) { return q.el === e.target; }), M = l.M; if (l.k.fait) return;
      // empilés (téléphone), les étages s'allument un par un ; côte à côte, l'un après l'autre
      var seul = !M.pans.length || M.pans.length === M.cas.length, groupe = seul ? [l.k] : M.cas; groupe.forEach(function (k, i) { if (k.fait) return; k.fait = true; if (!general || M.touche) return; k.veut = true; k.retard = .55 + (seul ? 0 : i * M.ecart); }); lance();
    });
  }, { threshold: .55 });

  var taille = 0;
  addEventListener('resize', function () { cancelAnimationFrame(taille); taille = requestAnimationFrame(function () { murs.forEach(function (M) { if (M.pret && (M.el.clientWidth !== M.w || Math.abs(M.el.clientHeight - M.h) > 1)) peint(M); }); lance(); }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) lance(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { murs.forEach(function (M) { if (M.pret && (M.el.clientWidth !== M.w || Math.abs(M.el.clientHeight - M.h) > 1)) peint(M); }); });

  window.Pieces = {
    murs: murs, peint: function () { charge(); murs.forEach(function (M) { M.pret = true; peint(M); }); },
    tout: function (oui) { general = oui; murs.forEach(function (M) { M.touche = true; M.cas.forEach(function (k) { k.fait = true; }); if (!M.pret && M.vu) peint(M); if (M.vu) allume(M, oui); else M.cas.forEach(function (k) { k.veut = undefined; etat(k, oui); k.n = k.cible; k.e = k.n; }); bilan(M); if (!M.vu) M.pans.forEach(function (P) { lumiere(M, P); }); }); lance(); },
    fige: function (oui) { fige = oui; cancelAnimationFrame(boucle); boucle = 0; if (!oui) lance(); },
    avance: function (dt, n) { for (var i = 0; i < (n || 1); i++) tourne(dt); },
    met: function (q, e) { murs[q].force = true; murs[q].cas.forEach(function (k, i) { var v = Array.isArray(e) ? e[i] : e; etat(k, v > .5); k.fait = true; k.n = k.e = v; k.cible = v > .5 ? 1 : 0; }); bilan(murs[q]); murs[q].pans.forEach(function (P) { lumiere(murs[q], P); }); feux(murs[q], horloge); }
  };
})();
