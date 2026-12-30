/* Ce que partagent les scènes de la page : une seule horloge, qui ne fait tourner que ce que l'on voit,
   une seule toile 3D qui va là où l'on regarde, la lumière sous le doigt et la coupe des phrases. */
(function () {
'use strict';
var S = window.SCENE = {}, L = [], avant = 0, debout = false;
S.fige = new URLSearchParams(location.search).has('t');
S.calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
S.borne = function (x, a, b) { return x < a ? a : x > b ? b : x; };
/* sur téléphone, une scène collée descend sous la barre d'adresse (--barre dans la feuille de style) : cette part ne compte pas dans la composition */
S.barre = function (e) { return parseFloat(getComputedStyle(e).paddingBottom) || 0; };
S.lisse = function (a, b, x) { x = S.borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

/* pas de petit mot oublié en bout de ligne : « la », « une » ou « c'est » restent avec le mot qui les suit */
(function () {
  var petit = /^(à|a|y|de|du|des|la|le|les|un|une|et|en|au|aux|dans|sur|par|pour|se|ne|ce|c’est|il|elle|on|qui|que|ou|sa|son|ses|sans|leur|vous|n’a|l’a|lui|ça)$/i;
  document.querySelectorAll('main p,.pied p').forEach(function (p) {
    var t = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), n;
    while ((n = t.nextNode())) n.data = n.data.replace(/(\S+) (?=\S)/g, function (tout, mot) { return petit.test(mot) ? mot + '\u00a0' : tout; });
  });
})();

/* une scène : { el, avance: écrans d'avance pour se préparer, ouvre(), taille(), image(dt, temps, place), sort() }
   place : 0 quand le haut de l'élément touche le bas de l'écran, 1 quand son bas en quitte le haut */
S.ajoute = function (s) { L.push(s); s.vue = false; s.ouverte = false; regarde(); return s; };
function regarde() {
  var h = window.innerHeight;
  L.forEach(function (s) {
    var r = s.el.getBoundingClientRect(), pres = r.top < h * (1 + (s.avance == null ? 1.2 : s.avance)) && r.bottom > -h * .6, vue = r.top < h && r.bottom > 0 && r.width > 0;
    if (pres && !s.ouverte) { s.ouverte = true; if (s.ouvre) s.ouvre(); }
    if (vue !== s.vue) { s.vue = vue; if (vue && s.entre) s.entre(); if (!vue && s.sort) s.sort(); }
    s.rect = r;
  });
  if (!debout && L.some(function (s) { return s.vue; })) { debout = true; avant = 0; requestAnimationFrame(tour); }
}
S.regarde = regarde;
function tour(ms) {
  var dt = avant ? Math.min(.1, (ms - avant) / 1000) : 1 / 60, h = window.innerHeight, un = false; avant = ms;
  L.forEach(function (s) { if (!s.vue) return; un = true; var r = s.rect = s.el.getBoundingClientRect(); if (s.image) s.image(dt, ms / 1000, S.borne((h - r.top) / (h + r.height), 0, 1), r); });
  if (un && S.apres) S.apres(dt, ms / 1000);
  if (un) requestAnimationFrame(tour); else debout = false;
}
addEventListener('scroll', regarde, { passive: true });
addEventListener('resize', function () { L.forEach(function (s) { if (s.ouverte && s.taille) s.taille(); }); regarde(); });
addEventListener('load', regarde);

/* où va la lumière : sous la souris ; sous le doigt aussi, s'il touche l'objet ou glisse de côté, puis elle y reste un instant.
   Le doigt qui fait défiler la page ne la dérange pas. dedans(x, y) : est-on sur l'objet ? pose([x, y] ou null) reçoit la réponse. */
S.vise = function (el, hote, dedans, pose) {
  var pris = null, glisse = false, fin = 0;
  function ou(e) { var r = hote.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function lache(ms) { clearTimeout(fin); fin = setTimeout(function () { pose(null); }, ms); }
  el.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' || !e.isPrimary) return; var p = ou(e); glisse = false; pris = dedans(p[0], p[1]) ? e.clientX : null; }, { passive: true });
  el.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse') { clearTimeout(fin); return pose(ou(e)); }
    if (pris === null || !e.isPrimary || (!glisse && Math.abs(e.clientX - pris) < 8)) return;
    glisse = true; clearTimeout(fin); pose(ou(e));
  }, { passive: true });
  el.addEventListener('pointerup', function (e) { if (pris === null) return; if (!glisse) pose(ou(e)); pris = null; lache(1800); }, { passive: true });
  el.addEventListener('pointercancel', function () { if (pris !== null && glisse) lache(400); pris = null; }, { passive: true });
  el.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') pose(null); });
};

/* ------------------------------------------------------------------ une seule toile 3D pour toute la page
   Elle se pose dans la partie que l'on regarde ; en partant, elle y laisse une copie de sa dernière image.
   une scène 3D : { el, hote, charge() : promesse de ses formes, mesure(l, h), image(dt, temps) : rend vrai s'il faut redessiner, dessine() } */
var T = S.trois = { pret: false, ici: null }, G = [], F = window.FRUIT, MAXI = Math.min(window.devicePixelRatio || 1, 2), fin = MAXI, plafond = MAXI, net = false, repos = 0;
T.ajoute = function (s) {
  s.sale = true; s.vue3 = false; G.push(s);
  S.ajoute({ el: s.el, avance: s.charge ? 1.6 : .9, ouvre: function () { if (s.charge) s.charge().then(function () { s.pres = true; }, function (e) { console.warn(e && e.message); }); else s.pres = true; }, entre: function () { s.vue3 = true; }, sort: function () { s.vue3 = false; }, taille: function () { s.sale = true; s.vieux = true; } });
  return s;
};
function regle(s, f) { var w = s.hote.clientWidth, h = s.hote.clientHeight; F.taille(w, h, f || fin); s.mesure(w, h); s.vieux = false; net = !!f; }
function copie(s) {
  var c = s.copie; if (!c) { c = s.copie = document.createElement('canvas'); c.className = 'toile copie'; c.setAttribute('aria-hidden', 'true'); s.hote.appendChild(c); s.hote.classList.add('faite'); }
  c.style.visibility = ''; c.width = F.toile.width; c.height = F.toile.height; c.style.width = F.toile.style.width; c.style.height = F.toile.style.height; c.getContext('2d').drawImage(F.toile, 0, 0);
}
function prend(s) {
  var v = T.ici; if (v === s) return;
  if (v && !F.perdu) { if (v.vieux) regle(v); v.dessine(); copie(v); }
  T.ici = s; s.hote.appendChild(F.toile); s.hote.classList.add('faite'); regle(s); s.sale = true; if (s.copie) s.copie.style.visibility = 'hidden';
}
/* une partie qui approche reçoit d'avance sa première image, dessinée puis copiée sans que rien ne se voie */
function prepare(s) { regle(s); if (s.avant) s.avant(); s.dessine(); copie(s); s.vieux = false; if (T.ici) { regle(T.ici); T.ici.dessine(); } }
S.apres = function (dt, temps) {
  if (!T.pret || F.perdu) return; var m = null, h = window.innerHeight;
  G.forEach(function (s) { if (!s.vue3 || !s.pres) return; var r = s.hote.getBoundingClientRect(), v = Math.min(h, r.bottom) - Math.max(0, r.top); if (s === T.ici) v *= 1.3; if (v > 0 && (!m || v > m.v)) { m = s; } s.v = v; });
  if (m) {
    prend(m); if (m.vieux) { regle(m); m.sale = true; }
    if (m.image(dt, temps) || m.sale) { if (net) regle(m); m.sale = false; repos = 0; m.dessine(); juge(dt); }
    /* plus rien ne bouge : un appareil lent a le temps de dessiner une image fine, une seule */
    else if (!net && T.lent() && (repos += dt) > .45) { regle(m, Math.min(MAXI, fin * Math.sqrt(.5 / Math.max(.008, duree)))); m.dessine(); }
  }
  for (var i = 0; i < G.length; i++) if (G[i].pres && !G[i].copie && G[i] !== T.ici) { prepare(G[i]); break; }
};
/* L'appareil suit-il ? On regarde la durée du milieu de 24 images. Trop lent : l'image perd en finesse, cran par cran, et la reprend quand ça va mieux ;
   un cran repris qui ne tient pas n'est plus retenté. Deux crans perdus sans rien gagner : la lenteur ne vient pas de là, on les rend.
   Un écran bridé à trente images par seconde (batterie faible) n'est pas un appareil lent. */
var D = [], duree = .016, perdus = [], bon = 0, essai = false, sourd = false;
function change(f) { fin = f; if (T.ici) T.ici.vieux = true; }
function juge(dt) {
  if (sourd) return; D.push(dt); if (D.length < 24) return; var d = duree = D.sort(function (a, b) { return a - b; })[12], bas = MAXI > 1 ? MAXI / 2 : .66, tient = !essai || d < .026; D = []; essai = false;
  if (!tient) { bon = 0; plafond = Math.max(bas, fin * .78); return change(plafond); }
  if (d > .036 && fin > bas + .01) {
    if (perdus.length > 1 && d > perdus[0] * .85) { sourd = true; return change(MAXI); }
    perdus.push(d); bon = 0; change(Math.max(bas, fin * (d > .06 ? .6 : .78)));
  } else if (d < .021 && fin < plafond - .01) { if (++bon > 4) { bon = 0; essai = true; perdus = []; change(Math.min(plafond, fin / .78)); } } else bon = 0;
}
addEventListener('resize', function () { var m = Math.min(window.devicePixelRatio || 1, 2); if (m === MAXI) return; fin *= m / MAXI; plafond *= m / MAXI; MAXI = m; if (T.ici) T.ici.vieux = true; });   /* fenêtre passée sur un autre écran */
T.lent = function () { return fin < MAXI - .01; };
T.finesse = function (x) { if (x) { fin = x; D = []; } return fin; };
T.prend = prend; T.regle = regle;
})();
