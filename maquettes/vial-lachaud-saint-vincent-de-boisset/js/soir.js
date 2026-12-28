/* La fin : le soir, le même château, les fenêtres allumées. Le numéro est écrit dans le sable ; la mer remonte et l'efface. */
(function () {
  "use strict";
  var VL = window.VL = window.VL || {}, doc = document;
  // la vague doit passer sur tout le numéro avant EFFACE (vérifié : essais/efface.cjs)
  var VAGUE = { large: { haut: .120, y: 2.9, long: 1.0, elan: 1.4 }, haut: { haut: .134, y: 2.9, long: 1.0, elan: 1.4 } }, EFFACE = 4.8;
  var SOLEIL = { large: [-.612, .784, .105], haut: [-.815, .570, .105] };
  function $(s, r) { return r.querySelector(s); }

  function Soir(section) {
    var S = this, O = VL.outils; S.s = section; S.scene = $(".scene-soir", section); S.plage = $(".plage", section); S.ciel = $(".ciel", section); S.titre = $(".titre", section); S.calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    S.nom = O.choisir(innerWidth, innerHeight); S.taille(); addEventListener("resize", function () { S.taille(); });
    S.cielPret = O.balise("soir/" + S.nom + "/ciel.webp").then(function (i) { S.imgCiel = i; S.ciel.appendChild(i); S.taille(); }).catch(function () { });
    O.balise("soir/" + S.nom + (S.calme || VL.lent ? "/affiche-fin.webp" : "/affiche.webp")).then(function (i) { S.affiche = i; S.plage.insertBefore(i, S.plage.firstChild); S.taille(); }).catch(function () { });
    if (!VL.film && "IntersectionObserver" in window) new IntersectionObserver(function (e) {
      e = e[e.length - 1]; S.vu = e.isIntersecting; if (e.intersectionRatio > .62) S.lance = true;
    }, { threshold: [0, .3, .63, .9] }).observe(S.scene); else S.vu = true;
    if (S.calme || VL.lent) S.fini();
  }
  var P = Soir.prototype;
  P.taille = function () {
    var S = this, O = VL.outils; S.w = S.scene.clientWidth; S.h = S.scene.clientHeight; S.c = O.CADRES[S.nom]; S.fen = O.fenetre(S.c, S.w, S.h, .74);
    if (S.imgCiel) O.caler(S.imgCiel, S.fen, S.w, S.h); if (S.affiche) O.caler(S.affiche, S.fen, S.w, S.h); if (S.P) { S.finesse(); S.peindreTitre(); S.dessiner(); }
  };
  P.finesse = function () {
    var S = this, q = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, S.c.l * S.fen[2] * 1.12 / S.w)) * (S.baisse || 1), w = Math.round(S.w * q), h = Math.round(S.h * q);
    if (S.toile.width !== w || S.toile.height !== h) { S.toile.width = w; S.toile.height = h; }
  };
  P.peindreTitre = function () { this.P.image("titre", VL.outils.peindre(this.titre, this.scene, this.w, this.h), { mip: 1 }); };
  P.preparer = function () {
    var S = this, O = VL.outils; if (S.calme || VL.lent && !VL.film || S.P || S.perdu) return Promise.resolve();
    // la finesse trouvée à l'arrivée vaut aussi pour le soir
    var A = VL.accueil; if (!S.baisse && A && A.dpr && A.max) S.baisse = Math.max(.4, A.dpr / A.max);
    S.toile = doc.createElement("canvas"); S.toile.setAttribute("aria-hidden", "true"); S.finesse();
    try { S.P = new window.Plage(S.toile, { garder: !!VL.film, teintes: window.Plage.SOIR, soleil: SOLEIL[S.nom] }); } catch (e) { S.arreter(); return Promise.resolve(); }
    var P = S.P, d = "soir/" + S.nom + "/", mien = P;
    S.toile.addEventListener("webglcontextlost", function (e) { e.preventDefault(); if (S.P === mien) S.arreter(); });
    var L = [["avant", d + "avant", { mip: 1 }], ["apres", d + "apres"], ["beton", d + "beton"], ["plan", d + "plan"], ["miroirs", d + "miroirs"], ["planm", d + "planm"], ["ecume", "eau/ecume", { mip: 1, repete: 1 }], ["rides", "eau/rides", { mip: 1, repete: 1 }], ["carte", "soir/cartes" + (S.nom === "haut" ? "-haut" : "")]];
    return Promise.all(L.map(function (l) { return O.pixels(l[1] + ".webp").then(function (i) { if (S.P !== mien) return; P.image(l[0], i, l[2]); if (l[0] === "carte") S.carte = i; else if (i.close) i.close(); }); }).concat([S.cielPret, new Promise(function (ok) { (function g() { if (P.pret()) ok(); else setTimeout(g, 30); })(); })])).then(function () {
      if (S.P !== mien) return; P.tex.sable = P.tex.beton; S.peindreTitre(); S.depart(); P.dessiner(); P.tic(); P.dessiner(); S.depart(); P.dessiner(); P.gl.finish(); S.plage.appendChild(S.toile); S.pret = true;
      if (VL.film) { if (S.affiche) S.affiche.style.visibility = "hidden"; } else { setTimeout(function () { if (S.affiche && S.pret) S.affiche.style.visibility = "hidden"; }, 300); if (!S.tourne) { S.tourne = true; S.avant = 0; requestAnimationFrame(function g(t) { requestAnimationFrame(g); S.image(t); }); } }
    }).catch(function (e) { console.warn("soir :", e && e.message); S.arreter(); });
  };
  P.depart = function () { var S = this, P = S.P; P.remplir(S.carte, VAGUE[S.nom]); P.houle[0][0] = P.houle[1][0] = 0; P.cadrer(S.c, S.fen); S.etat(0); S.reste = 0; S.efface = false; S.s.classList.remove("efface"); };
  P.etat = function (t) { var S = this, b = S.P.b, d = VL.outils.doux; b.beton = 2; b.humide = 2; b.sec = 1; b.titre = d(.7, 1.9, t) * (1 - d(3.6, 5.6, t)); if (t > EFFACE && !S.efface) { S.efface = true; S.s.classList.add("efface"); } };
  P.fini = function () { this.s.classList.add("efface", "sans-vague"); };
  P.houle = function (t) { var k = VL.outils.doux(5, 11, t), P = this.P; P.houle[0][0] = .028 * k; P.houle[1][0] = .017 * k; };
  P.dessiner = function () { if (!this.P || !this.pret) return; this.P.cadrer(this.c, this.fen); this.P.dessiner(); };
  P.va = function (t) { var S = this, P = S.P; if (t < P.t - .001) S.depart(); var n = Math.round(t * 60); while (P.tics < n) { S.houle(P.t); P.tic(); } S.etat(t); S.dessiner(); };
  P.image = function (ts) {
    var S = this, dt = Math.min(.1, (ts - S.avant) / 1000 || 0); S.avant = ts; if (!S.pret || !S.vu || doc.hidden) return;
    if (!S.lance) { return; }
    S.durees = S.durees || []; if (!VL.force) S.durees.push(dt); if (S.durees.length === (S.vite ? 40 : 14)) {
      var m = S.durees.sort(function (a, b) { return a - b; })[S.durees.length * .56 | 0]; S.durees = []; S.vite = true;
      var bride = VL.accueil && VL.accueil.cout < 20 && m < .045;
      if (m > .026 && !bride && (S.baisse || 1) > .42) { S.baisse = Math.max(.4, (S.baisse || 1) * Math.max(.5, Math.sqrt(.019 / m))); S.finesse(); }
      else if (m > .09) { S.arreter(); return; }
    }
    S.reste += dt; var n = 0; while (S.reste >= 1 / 60 && n < 5) { S.houle(S.P.t); S.P.tic(); S.reste -= 1 / 60; n++; } if (n === 5) S.reste = 0; if (n) { S.etat(S.P.t); S.dessiner(); }
  };
  /* trop lent, ou carte graphique perdue : l'image d'après la vague, et le numéro au sec */
  P.arreter = function () {
    var S = this; S.perdu = true; S.P = null; S.pret = false; VL.outils.balise("soir/" + S.nom + "/affiche-fin.webp").then(function (i) { var v = S.affiche; S.plage.appendChild(i); S.affiche = i; S.taille(); if (v) v.remove(); }).catch(function () { }).then(function () { if (S.toile) S.toile.remove(); S.fini(); });
  };
  /* loin de la fin : tout est rendu ; la prochaine fois, le numéro sera de nouveau écrit */
  P.ranger = function () { var S = this, P = S.P; if (!P) return; S.P = null; S.pret = false; S.lance = false; if (S.affiche) S.affiche.style.visibility = ""; S.toile.remove(); S.s.classList.remove("efface"); var x = P.gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); };
  VL.Soir = Soir;
})();
