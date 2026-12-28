/* Vial-Lachaud : la page. Pas de bibliothèque. */
(function () {
  "use strict";
  var doc = document, $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  var calme = matchMedia("(prefers-reduced-motion: reduce)");
  var VL = window.VL = window.VL || {};
  // un des autres scripts s'est perdu en route : la page fixe, entière, vaut mieux qu'une page à moitié vivante (voir le début d'index.html)
  if (!(window.Plage && window.Plage.prototype.preparerDescente && VL.Toile && VL.Tirer && VL.Seaux && VL.Pistes && VL.Soir)) return;
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function doux(a, b, x) { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }

  /* guette l'arrivée d'une partie à l'écran ; dans un cadre fermé (aperçu), la marge ne compte que si la racine est donnée */
  function guetter(e, f, marge) {
    if (!("IntersectionObserver" in window)) { f([{ isIntersecting: true }]); return { disconnect: function () { } }; }
    var o; try { o = new IntersectionObserver(f, { root: doc, rootMargin: marge }); } catch (x) { o = new IntersectionObserver(f, { rootMargin: marge }); }
    o.observe(e); return o;
  }
  /* ---------------------------------------------------------------- images
     adresse(nom) : le fichier, ou sa copie rangée dans la page (version en un seul fichier) */
  VL.adresse = function (n) { return VL.images && VL.images[n] || "images/" + n; };
  function balise(n, encore) {
    return new Promise(function (ok, non) {
      var i = new Image(); i.decoding = "async"; var pret = function () { ok(i); }; i.onload = function () { if (i.decode) i.decode().then(pret, pret); else pret(); };
      // perdue en route (réseau de téléphone) : redemandée une fois
      i.onerror = function () { if (encore) non(new Error(n)); else setTimeout(function () { balise(n, true).then(ok, non); }, 800); }; i.src = VL.adresse(n);
    });
  }
  function pixels(n) {
    // hors du fil principal quand c'est possible : l'envoi à la carte graphique ne bloque pas la page
    var u = VL.adresse(n);
    if (!window.createImageBitmap || /^file:/.test(location.protocol) && !/^data:/.test(u)) return balise(n);
    var b = /^data:/.test(u) ? Promise.resolve(blob(u)) : fetch(u).then(function (r) { if (!r.ok) throw new Error(n); return r.blob(); });
    return b.then(function (b) { return createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); }).catch(function () { return balise(n); });
  }
  function blob(u) {
    var i = u.indexOf(","), t = u.slice(5, u.indexOf(";")), s = atob(u.slice(i + 1)), a = new Uint8Array(s.length);
    for (var k = 0; k < s.length; k++) a[k] = s.charCodeAt(k);
    return new Blob([a], { type: t });
  }
  VL.pixels = pixels; VL.balise = balise;

  /* ---------------------------------------------------------------- cadrages */
  var CADRES = {
    large: { ox: -.12, oy: -2.05, h: .33, F: .731429, hz: .45, cx: .549524, l: 3360, H: 1600, fx: 0, fy: .4, mur: [.47714, .640], pm: 1.84, zone: [.37429, .505, .20571, .27] },
    haut: { ox: -.03, oy: -2.60, h: .42, F: 2.176, hz: .46, cx: .484, l: 1500, H: 2400, fx: .5, fy: .75, mur: [.248, .645], pm: 2.39, zone: [.104, .555, .288, .18] }
  };
  function choisir(w, h) { return w / h >= .95 ? "large" : "haut"; }
  function fenetre(c, w, h, carre) {
    var a = c.l / c.H, r = w / h, fw = 1, fh = 1, fy = c.fy; if (r > a) fh = a / r; else fw = r / a;
    // ordinateur, tablette couchée : le drapeau bouge à peine d'une fenêtre à l'autre (--mat, dans la feuille de style, dit où il est) ;
    // presque carré, on garde les prénoms et la pelle entiers, et le ciel continue au-dessus de l'image
    if (c.l > c.H && r < a) return r < 1.5015 ? [.136, 1 - 1.5015 / r, .715, 1.5015 / r] : [r < 1.6 ? .226 - .06 * r : .5459 - .25995 * r, 0, fw, 1];
    if (r < .95 && fh < 1) fy = carre || borne((.303 - (66 + .014 * h + .097 * w) / h * fh) / (1 - fh), .6, 1);    // presque carré : le drapeau flotte sur la deuxième ligne du titre
    return [(1 - fw) * c.fx, (1 - fh) * fy, fw, fh];
  }
  /* cale une image de la prise de vue entière derrière la fenêtre */
  function caler(img, f, w, h) {
    img.style.width = w / f[2] + "px"; img.style.height = h / f[3] + "px";
    img.style.transform = "translate(" + -f[0] / f[2] * w + "px," + -f[1] / f[3] * h + "px)";
  }

  /* ================================================================ l'arrivée */
  var A = VL.accueil = { t: 0, pret: false, joue: false, p: 0 };
  var scene = $("#scene"), plage = $("#plage"), ciel = $("#ciel"), titre = $("#titre"), suite = $("#suite");
  A.nom = choisir(innerWidth, innerHeight);
  /* la barre d'adresse du téléphone : la scène descend jusque sous elle, mais se cadre dans ce que l'on voit à l'ouverture */
  var sonde = doc.createElement("i"); sonde.setAttribute("aria-hidden", "true"); sonde.style.cssText = "position:absolute;visibility:hidden;width:0;height:var(--barre)"; scene.appendChild(sonde);
  function cadrage() { var f = fenetre(A.cadre, A.w, A.h - A.barre); return [f[0], f[1], f[2], f[3] * A.h / (A.h - A.barre)]; }
  /* la part de la scène que la barre laisse voir après s pixels de défilement : elle se replie avec les premiers */
  function vue(s) { return (A.h - A.barre + borne(s, 0, A.barre)) / A.h; }
  /* la photo s'arrête avant le bas de l'écran agrandi : le grossissement qu'il faut au moins pour qu'elle le couvre */
  function couvrir(z, vu) { return A.barre ? Math.max(z, A.fen0[3] * vu / (1 - Math.min(0, A.fen0[1]))) : z; }
  /* la fenêtre de la photo pour un grossissement z (zf : le même, borné tant que les grains ne sont pas là) */
  function viser(z, zf, vu) {
    var c = A.cadre, f = A.fen0, fw = f[2] / zf, fh = f[3] / zf, s0 = [(c.mur[0] - f[0]) / f[2], (c.mur[1] - f[1]) / f[3]], s = [.5 + (s0[0] - .5) / z, .5 + (s0[1] - .5) / z];
    var haut = c.mur[1] - s[1] * fh; return [c.mur[0] - s[0] * fw, A.barre ? Math.min(haut, 1 - fh * vu) : haut, fw, fh];
  }
  function poserAffiche() { var vu = vue(scrollY), z = couvrir(1, vu); caler(A.affiche, z === 1 ? A.fen0 : viser(z, z, vu), A.w, A.h); }

  function taille() {
    A.w = scene.clientWidth; A.h = scene.clientHeight; A.barre = Math.min(sonde.offsetHeight, A.h * .4);
    var n = choisir(A.w, A.h); if (n !== A.nom && A.cadre) { A.nom = n; recharger(); }
    A.cadre = CADRES[A.nom]; A.fen0 = cadrage();
    if (A.ciel) caler(A.ciel, A.fen0, A.w, A.h);
    if (A.affiche) poserAffiche();
    if (A.P) { finesse(); peindreTitre(); A.sale = true; }
  }
  A.dpr = 0;
  function finesse(k) {
    var d = Math.min(window.devicePixelRatio || 1, 2); A.max = d; if (!A.dpr) A.dpr = d; if (k) A.dpr = Math.max(.75, A.dpr * k);
    // pas plus fin que les images
    var c = A.cadre, lim = c.l * A.fen0[2] * 1.12 / A.w; var q = Math.min(A.dpr, Math.max(1, lim));
    var w = Math.round(A.w * q), h = Math.round(A.h * q);
    if (A.toile.width !== w || A.toile.height !== h) { A.toile.width = w; A.toile.height = h; A.sale = true; }
  }

  /* le titre, repeint dans une petite toile, pour son reflet dans le sable mouillé */
  function peindre_mots(titre, scene, W, H) {
    var ct = doc.createElement("canvas"), k = .5, w = ct.width = Math.max(2, Math.round(W * k)), h = ct.height = Math.max(2, Math.round(H * k)), x = ct.getContext("2d");
    x.scale(k, k); x.fillStyle = "#fff"; x.textBaseline = "alphabetic";
    var s = getComputedStyle(titre), base = scene.getBoundingClientRect();
    x.font = s.fontWeight + " " + s.fontSize + " " + s.fontFamily; try { x.fontStretch = "condensed"; } catch (e) { }
    if (x.letterSpacing !== undefined) x.letterSpacing = s.letterSpacing;
    $$("span", titre).forEach(function (e) {
      var r = e.getBoundingClientRect(); if (!r.width) return; var t = e.textContent.trim();
      x.save(); x.translate(r.left - base.left, r.top - base.top + r.height * .5); var m = x.measureText(t).width || 1;
      x.scale(r.width / m, 1); x.fillText(t, 0, parseFloat(s.fontSize) * .32); x.restore();
    });
    return ct;
  }
  function peindreTitre() { A.P.image("titre", peindre_mots(titre, scene, A.w, A.h), { mip: 1 }); }

  var COUCHES = [["avant", "avant", { mip: 1 }], ["apres", "apres", {}], ["sable", "sable", {}], ["beton", "beton", {}], ["plan", "plan", {}], ["miroirs", "miroirs", {}], ["planm", "planm", {}]];
  var EAU = [["ecume", "eau/ecume.webp", { mip: 1, repete: 1 }], ["rides", "eau/rides.webp", { mip: 1, repete: 1 }], ["carte", "eau/cartes.webp", {}]];
  function charger(P, nom, avecEau) {
    var L = COUCHES.map(function (c) { return [c[0], nom + "/" + c[1] + ".webp", c[2]]; }).concat(avecEau ? EAU : []);
    return Promise.all(L.map(function (l) {
      return pixels(l[1]).then(function (i) { P.image(l[0], i, l[2]); if (l[0] === "carte") A.carte = i; else if (i.close) i.close(); });
    }));
  }
  function recharger() { if (!A.P || A.change) return; A.change = true; charger(A.P, A.nom).then(function () { A.change = false; A.P.cadrer(CADRES[A.nom], A.fen); A.sale = true; }); }

  /* l'histoire de l'arrivée, en secondes */
  var VAGUE = { haut: .125, y: 1.45, long: .9, elan: 1.4 }, PRISE = 4.1;
  function etat(t) {
    var b = A.P.b;
    b.humide = -.06 + 1.0 * Math.pow(borne((t - .95) / 1.75, 0, 1), .62);
    b.beton = -.08 + 1.02 * Math.pow(borne((t - 1.45) / 1.85, 0, 1), .72);
    if (t <= .95) b.humide = -.2; if (t <= 1.45) b.beton = -.2; if (t > 3.3) b.beton = 2; if (t > 2.7) b.humide = 2;
    b.sec = doux(2.7, 5.4, t);
    b.titre = doux(.2, 1.1, t) * (1 - doux(3.4, 5.3, t));   // le reflet du titre vient avec l'eau, puis le sable boit et il s'efface sous le texte
    if (A.p > .012) {                       // en descendant, le château redevient ce qu'il a toujours été
      var r = doux(.015, .15, A.p); b.beton = Math.min(b.beton, 1.0 - 1.15 * r); b.humide = Math.min(b.humide, 1.0 - 1.15 * r); b.titre *= 1 - doux(.0, .06, A.p);
    }
  }
  function houle(t) {
    // après la première vague, la mer respire ; de temps en temps elle revient jusqu'aux douves
    var P = A.P, k = doux(4, 9, t); P.houle[0][0] = .030 * k; P.houle[1][0] = .018 * k;
  }
  A.va = function (t) {
    var P = A.P; if (t < P.t - .001) P.remplir(A.carte, VAGUE);
    var n = Math.round(t * 60); while (P.tics < n) { houle(P.t); P.tic(); }
    etat(t); A.t = t; scene.classList.toggle("prise", t > PRISE); peindre();
  };
  function peindre() {
    if (!A.P || A.perdue || A.change) return; var P = A.P; P.cadrer(A.cadre, A.fen || A.fen0, A.fen0);
    var g = P.tex.n2 && P.tex.n3 ? A.grains : 0;
    if (g < 1) { P.dessiner(); P.dessinerMur(A.cadre.zone, A.murVu); }
    P.dessinerGrains(A.mm, g, A.propre, A.cadre.zone, A.eau, A.cim); A.sale = false;
  }

  /* loin de la première scène, on rend sa mémoire à la carte graphique ; elle revient avant qu'on y remonte */
  A.ranger = function () {
    if (!A.pret || A.vide || A.perdue) return; A.vide = true; A.pret = false; A.toile.style.visibility = "hidden"; var P = A.P;
    ["avant", "apres", "sable", "beton", "plan", "miroirs", "planm", "titre", "mur", "n2", "n25", "n3", "n35", "sec", "eau4", "ciment", "temps"].forEach(function (n) { if (P.tex[n]) { P.gl.deleteTexture(P.tex[n]); delete P.tex[n]; } });
  };
  A.revenir = function () {
    if (!A.vide) return; A.vide = false;
    charger(A.P, A.nom).then(function () { peindreTitre(); P_cadre(); A.pret = true; A.sale = true; A.pVu = -1; A.toile.style.visibility = ""; return chargerMur(); }).catch(function () { A.perdue = true; montrerFin(); });
  };
  function P_cadre() { A.P.cadrer(A.cadre, A.fen || A.fen0, A.fen0); }

  A.descendre = function () { defiler(); etat(A.t); peindre(); };
  /* un lien touché juste avant que la page change de hauteur : on y conduit quand même le visiteur */
  var vise = null;
  doc.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) vise = [a.hash.slice(1), performance.now()]; });
  /* sans la descente : les trois états du sable se lisent côte à côte, sur une seule et même image */
  function finImmediate() {
    if (accueil.classList.contains("fixe")) return; var avant = accueil.getBoundingClientRect(), d = $("#dits");
    scene.classList.add("prise"); accueil.classList.add("fixe"); accueil.appendChild(d);
    dits.forEach(function (e, i) { e.removeAttribute("style"); e.style.backgroundImage = "url(" + VL.adresse("grains/" + (A.nom === "haut" ? "p-" : "") + ["sec", "eau", "ciment"][i] + ".webp") + ")"; });
    titre.removeAttribute("style"); if (A.ciel) A.ciel.style.visibility = ""; suite.removeAttribute("style"); if (tete) tete.removeAttribute("style"); scene.style.removeProperty("--ombre"); taille();
    // le visiteur garde sa place dans la page
    var apres = accueil.getBoundingClientRect(); if (avant.bottom < innerHeight) scrollBy({ top: apres.bottom - avant.bottom, behavior: "instant" }); else if (avant.top < -A.h * .6) scrollBy({ top: d.getBoundingClientRect().top, behavior: "instant" });
    var but = vise && performance.now() - vise[1] < 2500 && doc.getElementById(vise[0]); if (but) but.scrollIntoView();
  }

  function lancer() {
    A.toile = doc.createElement("canvas"); A.toile.setAttribute("aria-hidden", "true");
    A.cadre = CADRES[A.nom]; A.fen0 = cadrage(); finesse();
    try { A.P = new window.Plage(A.toile, { garder: !!VL.film }); } catch (e) { A.P = null; return Promise.reject(e); }
    var P = A.P;
    A.toile.addEventListener("webglcontextlost", function (e) { e.preventDefault(); A.perdue = true; A.toile.style.visibility = "hidden"; montrerFin(); });
    // au bout de quinze secondes devant l'image fixe, on ne fait plus attendre
    var limite = new Promise(function (ok, non) { var t = 0, i = setInterval(function () { if (A.pret || VL.film) clearInterval(i); else if (!doc.hidden && (t += .5) >= 15) { clearInterval(i); A.perdue = true; non(new Error("images trop longues à venir")); } }, 500); });
    return Promise.race([Promise.all([charger(P, A.nom, true), doc.fonts && doc.fonts.ready, attendre(function () { return P.pret(); }, 9000)]), limite]).then(function () {
      peindreTitre(); P.remplir(A.carte, VAGUE); A.fen = A.fen0; P.cadrer(A.cadre, A.fen); etat(0); houle(0);
      // premier dessin derrière l'image fixe : l'à-coup ne se voit pas
      P.dessiner(); P.tic(); P.dessiner();
      // la finesse se règle avant le départ ; sans vraie carte graphique, on garde l'image fixe
      if (!VL.film && !VL.force) {           // VL.force : essais sur une machine sans carte graphique
        A.cout = P.cout(3); if (A.cout > 14) { finesse(Math.max(.4, Math.sqrt(11 / A.cout))); P.cadrer(A.cadre, A.fen); A.cout = P.cout(2); }
        if (A.cout > 70) { VL.lent = true; A.perdue = true; throw new Error("appareil trop lent, " + Math.round(A.cout) + " ms par image"); }
      }
      P.remplir(A.carte, VAGUE); etat(0); P.dessiner(); P.gl.finish();
      plage.appendChild(A.toile); A.pret = true;
    });
  }
  function attendre(f, max) {
    return new Promise(function (ok) { var t0 = performance.now(); (function g() { if (f() || performance.now() - t0 > max) ok(); else setTimeout(g, 30); })(); });
  }
  /* sans la vague (vieil appareil, mouvements réduits) : le château de béton, en image */
  function montrerFin() {
    return balise(A.nom + "/affiche-fin.webp").then(function (i) { plage.appendChild(i); caler(i, A.fen0, A.w, A.h); var v = A.affiche; A.affiche = i; if (v) setTimeout(function () { v.remove(); }, 60); finImmediate(); }).catch(finImmediate);
  }

  /* une image après l'autre */
  var avantT = 0, reste = 0, durees = [], lent = 0;
  function boucle(ts) {
    requestAnimationFrame(boucle);
    if (!A.pret || A.perdue || VL.film) return;
    var brut = (ts - avantT) / 1000 || 0, dt = Math.min(.1, brut); avantT = ts;
    if (!A.visible || doc.hidden) { reste = 0; return; }
    if (A.joue && !A.pause) {
      // fluidité : on baisse la finesse avant de laisser ramer
      if (!VL.force) durees.push(brut); if (durees.length === (A.mesure ? 40 : 14)) {
        var m = durees.slice().sort(function (a, b) { return a - b; })[durees.length * .56 | 0]; durees = []; A.mesure = true;
        var bride = A.cout < 20 && m < .045;   // économie de batterie : trente images par seconde imposées, moins de finesse n'y changerait rien
        if (m > .026 && !bride && A.dpr > .76) finesse(Math.max(.5, Math.sqrt(.019 / m))); else if (m > .075) { if (++lent > 1) { VL.lent = true; A.perdue = true; montrerFin().then(function () { A.toile.remove(); }); return; } }
      }
      reste += dt; var n = 0; while (reste >= 1 / 60 && n < 5) { houle(A.P.t); A.P.tic(); reste -= 1 / 60; n++; } if (n === 5) reste = 0;
      A.t = A.P.t; etat(A.t); defiler(); if (A.t > PRISE) scene.classList.add("prise");
      if (n || A.sale) peindre();
    } else if (A.sale) { defiler(); peindre(); }
  }

  /* ================================================================ la descente vers les grains */
  var FOND = 3.55;                 // largeur vue à l'arrivée, en millimètres (moins sur un écran étroit)
  A.p = 0; A.grains = 0; A.propre = 0; A.murVu = 0; A.eau = 0; A.cim = 0; A.mm = 2000; A.pVu = -1;
  var accueil = $("#accueil"), motsDits = $("#dits"), dits = $$(".dit", accueil), tete = $("#tete");
  function defiler() {
    var r = accueil.getBoundingClientRect(), p = borne(-r.top / Math.max(1, r.height - A.h), 0, 1);
    if (Math.abs(p - A.pVu) < 1e-5 && !A.sale) return; A.pVu = A.p = p; A.sale = true;
    var c = A.cadre, f = A.fen0, e = doux(.02, .53, p), part = vue(-r.top);
    // largeur du mur visible, en millimètres : on divise toujours par le même facteur
    var mm0 = c.pm / c.F * f[2] * 1000, mm1 = Math.min(FOND, 3.62 * A.w / A.h), z = couvrir(Math.pow(mm0 / mm1, e), part);
    A.mm = mm0 / z; var vu = Math.log(A.mm * Math.max(1, .62 * A.h / A.w)); A.grains = 1 - doux(Math.log(120), Math.log(430), vu); A.propre = 1 - doux(Math.log(55), Math.log(150), vu); A.murVu = doux(Math.log(1500), Math.log(900), Math.log(A.mm)) * doux(.145, .175, p);
    A.eau = borne((p - .50) / .15, 0, 1); A.cim = borne((p - .745) / .17, 0, 1);
    // le point visé glisse vers le milieu de l'écran ; tant que les grains ne sont pas là, on reste devant la tour
    var zf = Math.min(z, A.P && A.P.tex.n2 && A.P.tex.n3 ? 44 : 7); A.fen = z === 1 ? f : viser(z, zf, part);
    // le titre et le ciel suivent le même mouvement
    var loin = A.grains >= 1 || zf > 6, k = f[2] / A.fen[2], tx = (f[0] - A.fen[0]) / A.fen[2] * A.w, ty = (f[1] - A.fen[1]) / A.fen[3] * A.h;
    titre.style.visibility = loin ? "hidden" : ""; titre.style.transform = z > 1 ? "translate(" + (tx + (k - 1) * titre.offsetLeft) + "px," + (ty + (k - 1) * titre.offsetTop) + "px) scale(" + k + ")" : "";
    if (A.ciel) { A.ciel.style.visibility = loin ? "hidden" : ""; if (!loin) caler(A.ciel, A.fen, A.w, A.h); }
    suite.style.opacity = p > .005 ? 1 - doux(.01, .055, p) : ""; suite.style.visibility = p > .055 ? "hidden" : ""; scene.style.setProperty("--ombre", 1 - doux(.0, .06, p));
    var voile = 0;
    dits.forEach(function (d) { var de = +d.dataset.de, x = +d.dataset.a, o = doux(de, de + .035, p) * (x > 1 ? 1 : 1 - doux(x - .035, x, p)); voile = Math.max(voile, o); d.style.opacity = o; d.style.visibility = o > .003 ? "visible" : "hidden"; d.style.transform = "translateY(" + ((1 - doux(de, de + .05, p)) * 20).toFixed(1) + "px)"; });
    motsDits.style.setProperty("--voile", voile.toFixed(3));
    // l'en-tête s'en va avec le texte : dans les grains, il ne reste que les mots et le menu
    if (tete) { tete.style.opacity = p > .005 ? 1 - doux(.01, .055, p) : ""; tete.style.visibility = p > .055 ? "hidden" : ""; }
  }
  /* les images de la descente arrivent après la vague */
  var MUR = [["mur", "mur", { mip: 1 }], ["n2", "24cm", { mip: 1, miroir: 1 }], ["n3", "3cm", { mip: 1 }], ["sec", "sec", { mip: 1 }], ["n25", "8cm", { mip: 1 }], ["n35", "1cm", { mip: 1 }], ["eau4", "eau", { mip: 1 }], ["ciment", "ciment", { mip: 1 }], ["temps", "temps", { mip: 1 }]];
  function chargerMur() {
    var P = A.P; P.preparerDescente(A.nom === "haut" ? [140, 150, 53, 113.95, 20, 43, 6, 12.9] : null);
    // elles se téléchargent tout de suite, mais ne passent dans la carte graphique qu'une fois la vague retirée
    var suite = attendre(function () { return VL.film || A.t > 3.7 || A.p > .002 || A.perdue; }, 20000);
    MUR.forEach(function (m) {
      var b = pixels((m[0] === "mur" ? A.nom + "/" : "grains/" + (A.nom === "haut" ? "p-" : "")) + m[1] + ".webp"); b = b.catch(function (e) { console.warn("image absente :", e && e.message); });
      suite = suite.then(function () { return b; }).then(function (i) { if (i) return new Promise(function (ok) { (VL.film ? function (f) { f(); } : requestAnimationFrame)(function () { if (!A.perdue) { P.image(m[0], i, m[2]); A.sale = true; } if (i.close) i.close(); setTimeout(ok, VL.film ? 0 : 60); }); }); });
    });
    return suite;
  }

  // dans le cadre fermé d'un aperçu, une image « lazy » n'est jamais chargée d'avance : on les demande au premier défilement
  addEventListener("scroll", function () { $$("img[loading=lazy]").forEach(function (i) { i.loading = "eager"; }); }, { once: true, passive: true });

  /* ================================================================ ce qu'on fait */
  var M = null, terrain = $("#terrain");
  function preparerMetier() {
    if (!terrain || M) return; M = VL.metier = new VL.Tirer(terrain); M.arret = M.large ? .57 : .48; M.brancher(); addEventListener("resize", function () { M.taille(); });
    var pret = M.preparer(Math.min(innerWidth, innerHeight) < 700 ? "p-" : "").catch(function (e) { console.warn("propriété :", e && e.message); });
    if (M.calme) { M.aller(M.arret); pret.then(function () { M.sale = true; }); }
    M.vu = false; if (VL.film) return pret;
    new IntersectionObserver(function (e) {
      e = e[e.length - 1]; M.vu = e.isIntersecting; if (e.intersectionRatio > .55 && !M.parti && !M.calme) { M.parti = true; pret.then(function () { if (!M.cible) M.seul = 0; }); }
    }, { threshold: [0, .3, .56, .8] }).observe($(".vue", terrain));
    var t0 = 0, suivi = false; (function boucleM(ts) {
      requestAnimationFrame(boucleM); var brut = (ts - t0) / 1000 || 0; t0 = ts; if (!M.vu || doc.hidden) { suivi = false; return; }
      if (suivi && M.pret && !M.calme && !VL.force) M.mesurer(brut); suivi = true; M.pas(Math.min(.05, brut));
    })(0);
    return pret;
  }
  VL.preparerMetier = preparerMetier;
  if (terrain && !VL.film) bientot(terrain, preparerMetier);

  /* ================================================================ combien de seaux */
  var S = null, seaux = $("#seaux");
  if (seaux) {
    S = VL.seaux = new VL.Seaux(seaux); S.calme = calme.matches; addEventListener("resize", function () { S.taille(); });
    VL.preparerSeaux = function () { return S.preparer().catch(function (e) { S.pret = false; console.warn("seaux :", e && e.message); }); };
    if (!VL.film) bientot(seaux, function () {
      VL.preparerSeaux().then(function () {
        if (!S.pret) return; if (S.calme) { S.regler(); return; }
        var t0 = 0, vu = false, part = false; new IntersectionObserver(function (e) { e = e[e.length - 1]; vu = e.isIntersecting; if (e.intersectionRatio > .5 && !part) { part = true; S.regler(); } }, { threshold: [0, .25, .51, .8] }).observe($(".rangs", seaux));
        (function g(ts) { requestAnimationFrame(g); var dt = Math.min(.05, (ts - t0) / 1000 || 0); t0 = ts; if (vu) S.pas(dt); })(0);
      });
    });
  }
  /* ================================================================ deux copains */
  var nous = $("#nous"), pistes = null;
  if (nous) (doc.fonts && doc.fonts.ready || Promise.resolve()).then(function () {
    pistes = VL.pistes = new VL.Pistes(nous); if (VL.film) return; function marcher() { var r = nous.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) pistes.avancer(innerHeight * .80 - r.top); }
    addEventListener("scroll", marcher, { passive: true }); addEventListener("resize", function () { pistes.tracer(); marcher(); }); marcher();
  });

  /* ================================================================ la fin : le même château, le soir */
  VL.outils = { CADRES: CADRES, choisir: choisir, fenetre: fenetre, caler: caler, balise: balise, pixels: pixels, borne: borne, doux: doux, peindre: peindre_mots };
  var fin = $("#fin");
  if (fin && VL.Soir) {
    VL.preparerFin = function () { VL.soir = VL.soir || new VL.Soir(fin); return VL.soir.preparer(); };
    if (!VL.film) {
      guetter(fin, function (e) { if (e[e.length - 1].isIntersecting) { A.ranger(); VL.preparerFin(); } }, "130% 0px");
      guetter(accueil, function (e) { if (e[e.length - 1].isIntersecting && A.vide) { if (VL.soir) VL.soir.ranger(); A.revenir(); } }, "110% 0px");
    }
  }

  /* ================================================================ menu, formulaire */
  (function () {
    var b = $(".bouton-menu"), m = $("#menu"), reste = [$("#contenu"), $(".pied")], t; if (!b || !m) return;
    function ouvrir(o) {
      if ((b.getAttribute("aria-expanded") === "true") === o) return; clearTimeout(t); b.setAttribute("aria-expanded", o); b.textContent = o ? "Fermer" : "Menu"; doc.documentElement.style.overflow = o ? "hidden" : "";
      reste.forEach(function (e) { if (e) e.inert = o; });
      if (o) { m.hidden = false; m.offsetWidth; m.classList.add("ouvert"); } else { m.classList.remove("ouvert"); t = setTimeout(function () { m.hidden = true; }, calme.matches ? 0 : 320); }
    }
    b.addEventListener("click", function () { ouvrir(m.hidden || !m.classList.contains("ouvert")); });
    addEventListener("keydown", function (e) { if (e.key === "Escape" && !m.hidden) { ouvrir(false); b.focus(); } });
    m.addEventListener("click", function (e) { if (e.target.closest("a")) ouvrir(false); });
  })();
  (function () {
    var f = $("#demande"), r = $("#retour"), p = $("#projet"), auto = ""; if (!f) return;
    // le compte de seaux remplit la demande
    $$("[data-projet]").forEach(function (a) {
      a.addEventListener("click", function () { var c = $("input[value=" + a.dataset.projet + "]", f); if (c) c.checked = true; if (S && (!p.value.trim() || p.value === auto)) p.value = auto = "Une terrasse de " + S.m2 + " m²."; });
    });
    function manque(e, oui) { e.setAttribute("aria-invalid", oui); return oui; }
    function envoyer(e) {
      e.preventDefault(); var n = $("#nom"), t = $("#tel"), a = manque(n, !n.value.trim()), b = manque(t, t.value.replace(/\D/g, "").length < 9);
      r.textContent = a || b ? (a && b ? "Il manque votre nom et votre téléphone." : a ? "Il manque votre nom." : "Il manque votre téléphone, avec ses dix chiffres.") : "C’est une maquette : rien n’a été envoyé. Sur le vrai site, Pierrick et Sébastien recevraient votre demande.";
      if (a || b) (a ? n : t).focus(); else r.focus();
    }
    f.addEventListener("submit", envoyer);
    $("button[type=submit]", f).addEventListener("click", function (e) { envoyer(e); });
  })();

  /* prépare une partie de la page un peu avant qu'on y arrive */
  function bientot(e, f) {
    var fait = false, g = guetter(e, function (l) { if (!fait && l[l.length - 1].isIntersecting) { fait = true; if (g) g.disconnect(); f(); } }, "160% 0px");
  }

  /* ================================================================ départ */
  if (!scene) return;
  taille();
  A.visible = true;
  guetter(scene, function (e) { A.visible = e[e.length - 1].isIntersecting; }, "80px");
  addEventListener("resize", taille);
  // l'image d'attente couvre aussi ce que la barre découvre
  addEventListener("scroll", function () { if (A.barre && A.affiche && !A.pret && scrollY < A.h) poserAffiche(); }, { passive: true });
  /* le téléphone que l'on tourne : on retrouve ce qu'on regardait */
  (function () {
    var parties = $$("#contenu > *, .pied"), large = innerWidth, place = null, essais = [], zoom = function (e) { return e === accueil && !accueil.classList.contains("fixe"); };
    function noter() {
      if (innerWidth !== large || essais.length) return; var y = innerHeight / 2; place = null;
      parties.some(function (e) { var r = e.getBoundingClientRect(); if (r.top > y || r.bottom <= y) return false; place = [e, zoom(e) ? -r.top / (r.height - A.h) : (y - r.top) / r.height]; return true; });
    }
    function retrouver() {
      if (!place) return; var e = place[0], r = e.getBoundingClientRect();
      scrollTo({ top: scrollY + r.top + place[1] * (zoom(e) ? r.height - A.h : r.height) - (zoom(e) ? 0 : innerHeight / 2), behavior: "instant" });
    }
    function lacher() { essais.forEach(clearTimeout); essais = []; }
    addEventListener("scroll", noter, { passive: true }); addEventListener("touchstart", lacher, { passive: true }); addEventListener("wheel", lacher, { passive: true });
    addEventListener("resize", function () { if (innerWidth === large) return; large = innerWidth; lacher(); retrouver(); essais = [setTimeout(retrouver, 120), setTimeout(function () { retrouver(); essais = []; }, 400)]; });
  })();
  Promise.all([balise(A.nom + "/ciel.webp"), balise(A.nom + (calme.matches ? "/affiche-fin.webp" : "/affiche.webp"))]).then(function (r) {
    A.ciel = r[0]; ciel.appendChild(r[0]); A.affiche = r[1]; plage.insertBefore(r[1], plage.firstChild); taille();
    if (calme.matches) { finImmediate(); return; }
    return lancer().then(function () {
      A.mursPrets = chargerMur().then(function () { A.murPret = true; }).catch(function (e) { console.warn("mur :", e && e.message); });
      A.joue = !VL.film; setTimeout(function () { if (A.affiche && !A.perdue) A.affiche.style.visibility = "hidden"; }, VL.film ? 0 : 400);
    }).catch(function (e) { VL.erreur = String(e && e.stack || e); console.warn("vague :", e && e.message); return montrerFin(); });
  }).catch(function (e) { A.perdue = true; console.warn("accueil :", e && e.message); return montrerFin(); });
  requestAnimationFrame(boucle);
  VL.page = true;
})();
