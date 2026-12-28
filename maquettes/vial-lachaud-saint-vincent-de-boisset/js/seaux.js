/* « Combien de seaux ? » : une terrasse, comptée en pâtés de sable d'un litre.
   Deux photos (la plage pleine, la plage vide) et le numéro de chaque pâté : on montre les N premiers. */
(function () {
  "use strict";
  var VL = window.VL = window.VL || {};
  var EPAISSEUR = .12, A = 2400 / 1500;
  var FS = ["uniform sampler2D uPlein,uVide,uNo;uniform vec4 uC,uZ;uniform vec2 uN;in vec2 v;out vec4 o;",
    "float no(vec2 X){vec3 c=textureLod(uNo,X,0.).rgb;return floor(c.r*255.+.5)*256.+floor(c.g*255.+.5);}",
    "void main(){vec2 X=vec2(uC.x+v.x*uC.z,uC.y+(1.-v.y)*uC.w);vec2 Y=vec2((X.x-uZ.x)/uZ.y,X.y);",
    " float n=no(X);vec3 a=textureLod(uPlein,Y,uN.y).rgb,b=textureLod(uVide,Y,uN.y).rgb;",
    " o=vec4(n<.5||n<=uN.x?a:b,1.);}"].join("\n");

  function Seaux(racine) {
    var S = this; S.r = racine; S.vue = racine.querySelector(".rangs"); S.regle = racine.querySelector("input"); S.n = 0; S.but = 0;
    S.surfaces = racine.querySelectorAll("[data-surface]"); S.nb = racine.querySelector("#nb"); S.m3 = racine.querySelector("#m3");
    S.regle.addEventListener("input", function () { S.regler(); }); S.regler(true); S.taille();
  }
  var P = Seaux.prototype, ecrire = function (x, d) { return x.toFixed(d || 0).replace(".", ",").replace(/\B(?=(\d{3})+(?!\d))/g, "\u202f"); };
  P.regler = function (debut) {
    var S = this, m2 = S.m2 = +S.regle.value; S.but = Math.round(m2 * EPAISSEUR * 1000);
    S.surfaces.forEach(function (e) { e.textContent = m2 + "\u00a0m²"; }); S.m3.textContent = ecrire(m2 * EPAISSEUR, 1).replace(",0", ""); S.regle.style.setProperty("--part", ((m2 - S.regle.min) / (S.regle.max - S.regle.min) * 100).toFixed(1) + "%");
    S.regle.setAttribute("aria-valuetext", m2 + " mètres carrés, " + ecrire(S.but) + " seaux"); if (debut || !S.pret || S.calme) { S.n = S.but; S.afficher(); }
  };
  P.afficher = function () { this.nb.textContent = ecrire(Math.round(this.n)); if (this.pret) this.dessiner(); };
  P.taille = function () {
    var S = this, w = S.vue.clientWidth, h = S.vue.clientHeight; if (!w || !h) return; S.w = w; S.h = h;
    // debout, on ne garde que la moitié droite : les pâtés et le seau
    var d = S.debout = w / h < 1.25, z = d ? [.315, .685] : [0, 1], a = A * z[1], L = Math.max(w, h * a), H = L / a, x = d ? (w - L) * .5 : (w - L) * .8, y = (h - H) * .62;
    S.zone = z; S.fen = [z[0] - x / L * z[1], -y / H, w / L * z[1], h / H]; S.vue.style.setProperty("--fond", (L / z[1]).toFixed(1) + "px " + H.toFixed(1) + "px"); S.vue.style.setProperty("--place", (x - z[0] * L / z[1]).toFixed(1) + "px " + y.toFixed(1) + "px");
    // fenêtre basse : le haut du ciel est coupé, il ne resterait que sa partie pâle derrière le titre ; un voile lui rend son bleu, jusqu'à l'horizon
    S.vue.style.setProperty("--horizon", Math.max(0, y + .2745 * H).toFixed(1) + "px"); S.vue.style.setProperty("--voile", d ? 0 : Math.min(1, Math.max(0, -y / H / .13)).toFixed(3));
    if (S.G) { S.finesse(); S.dessiner(); }
  };
  P.finesse = function () { var S = this, k = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, S.src / (S.w / S.fen[2]))); S.G.c.width = Math.round(S.w * k); S.G.c.height = Math.round(S.h * k); };
  P.preparer = function () {
    var S = this, nom = S.nom = S.debout ? "p-" : "", G = S.G = new VL.Toile(FS, function () { S.pret = false; }); S.src = nom ? 1150 / .685 : 2400; S.coupe = nom ? [.315, .685] : [0, 1]; S.finesse();
    return G.charger([["uPlein", "seaux/" + nom + "plein.webp", "m"], ["uVide", "seaux/" + nom + "vide.webp", "m"], ["uNo", "seaux/numeros.webp", "n"]]).then(function () { S.pret = true; S.n = 0; S.but = 0; S.afficher(); S.vue.appendChild(G.c); });
  };
  P.dessiner = function () {
    var S = this; if (!S.pret) return; var gl = S.G.debut(), u = S.G.u;
    gl.uniform4f(u.uC, S.fen[0], S.fen[1], S.fen[2], S.fen[3]); gl.uniform4f(u.uZ, S.coupe[0], S.coupe[1], 0, 0); gl.uniform2f(u.uN, S.n, Math.max(0, Math.log2(S.src / (S.G.c.width / S.fen[2])) - .3)); S.G.fin();
  };
  P.pas = function (dt) { var S = this, e = S.but - S.n; if (Math.abs(e) < .5) { if (S.n !== S.but) { S.n = S.but; S.afficher(); } return; } S.n += e * (1 - Math.exp(-dt * (S.parti ? 7 : 2.1))) + Math.sign(e) * Math.min(Math.abs(e), dt * 60); S.afficher(); if (Math.abs(S.but - S.n) < 1) S.parti = true; };
  VL.Seaux = Seaux;
})();
