/* « Ce qu'on fait » : la même propriété en sable et en maçonnerie.
   Le visiteur tire la vague ; derrière elle, l'eau est montée dans les murs et tout est devenu dur.

   Chaque pixel connaît sa place sur la plage (la caméra est fixe) et sa hauteur (une petite carte) :
   l'eau passe au pied des murs, et le béton monte. */
(function () {
  "use strict";
  var VL = window.VL = window.VL || {}, doc = document;
  var $ = function (s, r) { return (r || doc).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || doc).querySelectorAll(s)); };
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }

  // la prise de vue : appareil, avant, droite, haut, focale, largeur / hauteur (fabrication/scene/propriete.py)
  var C = { o: [.10, -2.62, 1.78], f: [-.019494, .845939, -.532923], d: [.999735, .02303, 0], h: [.012273, -.532781, -.846164], F: 1.03, a: 3000 / 1650 };
  (function () {      // repère recalculé pour rester juste au dernier chiffre
    var v = [.035, .205, 0], f = v.map(function (x, i) { return x - C.o[i]; }), n = Math.hypot(f[0], f[1], f[2]); f = f.map(function (x) { return x / n; });
    var d = [f[1], -f[0], 0], m = Math.hypot(d[0], d[1]); d = [d[0] / m, d[1] / m, 0];
    C.f = f; C.d = d; C.h = [d[1] * f[2], -d[0] * f[2], d[0] * f[1] - d[1] * f[0]];
  })();
  function auSol(u, v) {
    var a = (u - .5) / C.F, b = (.5 - v) / C.a / C.F, r = [0, 1, 2].map(function (i) { return C.f[i] + a * C.d[i] + b * C.h[i]; }), t = -C.o[2] / r[2];
    return [C.o[0] + r[0] * t, C.o[1] + r[1] * t];
  }

  var FS = [
    "uniform sampler2D uA,uB,uH,uE,uR;uniform vec4 uC;uniform vec4 uT;uniform vec3 uO,uF,uD,uV;uniform vec3 uL;in vec2 v;out vec4 o;",   // uC : fenêtre ; uT : front, temps, force, -
    "vec3 li(vec3 c){return c*c;}",
    "vec2 sol(vec2 X){vec3 r=uF+(X.x-.5)/uL.x*uD+(.5-X.y)/uL.y/uL.x*uV;return uO.xy-r.xy*uO.z/r.z;}",
    "float front(float y){float t=uT.y;return uT.x+.050*sin(y*1.9+.7)+.028*sin(y*4.7+2.+t*.21)+.012*sin(y*11.+.4-t*.33)+.013*sin(t*.95+y*1.6);}",
    "void main(){vec2 X=vec2(uC.x+v.x*uC.z,uC.y+(1.-v.y)*uC.w);",
    " vec2 H=textureLod(uH,X,0.).rg*.43-.07;vec2 g=sol(X);",
    // le point vu, une fois sa hauteur connue
    " vec2 za=clamp(H,0.,.4);vec2 ga=mix(g,uO.xy,za.x/uO.z),gb=mix(g,uO.xy,za.y/uO.z);",
    " float D=uT.w;vec2 q=g*.62;vec3 n=textureLod(uE,q*1.7+.31,max(D+1.,.6)).rgb;float br=n.r*.6+n.g*.4;",
    " float da=front(ga.y)-ga.x,db=front(gb.y)-gb.x,d=front(g.y)-g.x+(br-.45)*.035;",
    // la maçonnerie prend de bas en haut, juste derrière l'eau
    " float ka=da-1.05*za.x+(br-.45)*.05,kb=db-1.05*za.y+(br-.45)*.05;",
    " float k=lisse(.030,.052,min(ka,kb));",
    " float e=lisse(.0,.03,da-.55*za.x+(n.g-.4)*.05);",
    " vec2 vg=g;float ep=0.;",
    // la nappe d'eau : épaisse au bord, puis en langues qui se retirent
    " float t2=textureLod(uE,g*.21+vec2(.0,uT.y*.002),3.).r*.7+textureLod(uE,g*.47+.4,2.).g*.6;",
    " float loin=.62+.55*(t2-.62);float nap=lisse(.0,.012,d)*(1.-lisse(loin*.55,loin,d));",
    " float sousA=lisse(.016,.004,H.x),sousB=lisse(.016,.004,H.y);float sous=mix(sousA,sousB,k);",
    " ep=nap*sous*uT.z;",
    " vec2 r1=textureLod(uR,g*1.55+vec2(uT.y*.016,-uT.y*.010),max(D+1.25,0.)).rg-.5,r2=textureLod(uR,g*3.3+vec2(-uT.y*.024,uT.y*.018),max(D+2.5,0.)).rg-.5;",
    " ep*=mix(1.,.42,lisse(.02,loin,d));vec2 pe=(r1+r2*.55)*min(ep*1.4,1.);",
    " vec2 X2=X+pe*vec2(.0055,.0085);",
    " vec3 A=li(textureLod(uA,X2,uL.z).rgb),B=li(textureLod(uB,X2,uL.z).rgb);",
    " A*=mix(vec3(1.),vec3(.50,.45,.40),e*uT.z);",
    " float frais=exp(-max(min(ka,kb)-.03,0.)*3.1);B*=mix(vec3(1.),vec3(.55,.56,.58),frais*uT.z);",
    " vec3 c=mix(A,B,k);",
    // l'ombre du bourrelet, juste devant l'eau
    " c*=1.-.42*lisse(-.016,-.002,d)*lisse(.004,-.001,d)*sous*uT.z;",
    // l'eau : un peu de couleur, un peu de ciel
    " vec3 ciel=mix(vec3(.50,.68,.80),vec3(.78,.86,.90),.5+3.*pe.y);",
    " c=mix(c,c*vec3(.70,.90,.93)+vec3(.010,.030,.036),ep*.75);",
    " c=mix(c,ciel*ciel,ep*(.12+.20*lisse(.02,.22,pe.x-pe.y*.6)));",
    // un éclat de soleil de temps en temps
    " c+=ep*vec3(1.,.95,.85)*.22*lisse(.24,.42,dot(r1+r2,vec2(-.62,.55)));",
    // l'écume : un bourrelet, puis une dentelle qui s'ouvre
    " vec3 ec=textureLod(uE,q*2.0+pe*.03,max(D+1.31,0.)).rgb,ec2=textureLod(uE,q*4.3+.37,max(D+2.42,0.)).rgb;",
    " float dens=exp(-max(d,0.)*5.2)*step(0.,d);dens=max(dens,.34*exp(-ca((d-loin*.86)/.020)));",
    " float den=lisse(1.02-dens*1.02,1.20-dens*.95,ec.r*.72+ec2.r*.30+.10);",
    " float bord=lisse(.0,.005,d)*lisse(.050,.012,d+(ec2.g-.4)*.030);",
    " float f=clamp(max(den*.90,bord),0.,1.)*sous*uT.z*lisse(.0,.004,d);",
    " vec3 mo=vec3(.90,.91,.90)*(.80+.24*ec2.b+.10*ec.b);mo*=mix(1.,.86,lisse(.030,.004,d));",
    " c=mix(c,mo*mo,f*.96);",
    " o=vec4(sqrt(clamp(c,0.,1.)),1.);}"].join("\n");

  function Tirer(racine) {
    var T = this; T.r = racine; T.vue = $(".vue", racine); T.photo = $(".photo", racine); T.p = 0; T.cible = 0; T.t = 3; T.w = 0;
    T.lis = $$(".choses li", racine); T.poignee = $(".poignee", racine); T.reglage = $("input[type=range]", racine); T.calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
    T.taille();
  }
  var P = Tirer.prototype;
  P.taille = function () {
    var T = this, w = T.vue.clientWidth, h = T.vue.clientHeight; if (!w || !h) return; T.w = w; T.h = h;
    // la photo couvre la vue ; en largeur, on garde toute la propriété ou l'on suit la vague
    var debout = w / h < .95, L = debout ? h * 1.2 * C.a : Math.max(w, h * C.a), H = L / C.a; T.L = L; T.H = H; T.haut = (h - H) * (debout ? 1 : .82);
    var g = .095, d = .915; T.large = (d - g) * L <= w * 1.02;
    T.x0 = T.large ? w * .5 - L * (g + d) * .5 : w * .03 - L * g; T.x1 = T.large ? T.x0 : w * .97 - L * d;
    if (T.large) T.x0 = T.x1 = borne(T.x0, w - L, 0);
    T.lis.forEach(function (l) { l.mots = [l.children[0].offsetWidth, l.children[1].offsetWidth]; });
    if (T.toile) T.finesse(); T.sale = true; T.poser();
  };
  P.finesse = function () {
    var T = this, k = Math.min(window.devicePixelRatio || 1, 2, Math.max(1, (T.src || 2400) * 1.15 / T.L)) * (T.baisse || 1), w = Math.round(T.w * k), h = Math.round(T.h * k);
    if (T.toile.width !== w || T.toile.height !== h) { T.toile.width = w; T.toile.height = h; }
  };
  /* tout ce qui dépend de la place de la vague */
  P.poser = function () {
    // sur un écran étroit, la vue attend que la vague soit passée à gauche, puis la suit, puis l'attend à droite
    var T = this, p = T.p, q = borne((p - .18) / .64, 0, 1), x = T.x0 + (T.x1 - T.x0) * q * q * (3 - 2 * q), sx = T.w * (-.07 + 1.14 * p); T.x = x; T.sx = sx;
    var vr = .60, u = (sx - x) / T.L; T.front = auSol(u, vr)[0];
    T.fen = [-x / T.L, -T.haut / T.H, T.w / T.L, T.h / T.H];
    T.vue.style.setProperty("--x", x.toFixed(1) + "px"); T.vue.style.setProperty("--L", T.L.toFixed(1) + "px"); T.vue.style.setProperty("--y", T.haut.toFixed(1) + "px"); T.vue.style.setProperty("--H", T.H.toFixed(1) + "px");
    T.vue.style.setProperty("--coupe", (100 * u).toFixed(2) + "%");
    // la poignée suit l'écume, là où elle traverse la plage vide
    var y = +T.poignee.dataset.v, gx = T.front, a = 0, b = 1; for (var i = 0; i < 22; i++) { var m = (a + b) / 2; if (auSol(m, y)[0] < gx) a = m; else b = m; }
    var px = borne(x + a * T.L, 0, T.w), py = T.haut + y * T.H; T.poignee.style.transform = "translate(" + px.toFixed(1) + "px," + py.toFixed(1) + "px)";
    var m = Math.min(20, T.w * .034);
    T.lis.forEach(function (l) {
      var u = +l.dataset.u, v = +l.dataset.v, g = +l.dataset.gu || u, ici = x + g * T.L; l.voir = T.front - auSol(g, +l.dataset.gv || v)[0] > .05; l.mot = l.mots[l.voir ? 1 : 0];
      // un mot qui touche le bord se serre dans l'écran ; il s'efface quand ce qu'il nomme n'y est plus
      var lx = x + u * T.L; l.y = T.haut + v * T.H; l.x = borne(lx, m, Math.max(m, T.w - l.mot - m)); l.ecart = Math.abs(l.x - lx); l.hors = ici < -T.w * .06 || ici > T.w * 1.06;
      if (Math.abs(l.y - 11 - py) < 30 && px + 38 > l.x && px - 38 < l.x + l.mot) l.hors = true;      // la poignée passe devant
    });
    // deux mots qui se toucheraient : celui que l'on a dû pousser le plus s'efface
    T.lis.forEach(function (a, i) { for (var j = i + 1; j < T.lis.length; j++) { var b = T.lis[j]; if (!a.hors && !b.hors && Math.abs(a.y - b.y) < 24 && a.x < b.x + b.mot + 10 && b.x < a.x + a.mot + 10) (a.ecart > b.ecart ? a : b).hors = true; } });
    T.lis.forEach(function (l) {
      if (l.loin !== l.hors) { l.loin = l.hors; l.classList.toggle("loin", l.hors); }
      l.style.transform = "translate(" + l.x.toFixed(1) + "px," + l.y.toFixed(1) + "px)";
      if (l.fait !== l.voir) { l.fait = l.voir; l.classList.toggle("fait", l.voir); }
    });
    if (T.reglage && doc.activeElement !== T.reglage) T.reglage.value = Math.round(p * 100);
    T.sale = true;
  };
  P.preparer = function (nom) {
    var T = this, G = T.G = new VL.Toile(FS, function () { T.pret = false; T.perdu = true; T.r.classList.remove("vive"); }); T.toile = G.c;
    T.src = nom ? 1900 : 3000; T.finesse();
    return G.charger([["uA", "propriete/" + nom + "sable.webp", "m"], ["uB", "propriete/" + nom + "macon.webp", "m"], ["uH", "propriete/hauteur.webp"], ["uE", "eau/ecume.webp", "rm"], ["uR", "eau/rides.webp", "rm"]])
      .then(function () { T.pret = true; T.poser(); T.dessiner(); T.photo.appendChild(G.c); T.r.classList.add("vive"); });
  };
  P.dessiner = function () {
    var T = this; if (!T.pret) return; var gl = T.G.debut(), u = T.G.u;
    gl.uniform4f(u.uC, T.fen[0], T.fen[1], T.fen[2], T.fen[3]); gl.uniform4f(u.uT, T.front, T.t, 1, Math.log2(512 / (C.F * T.L * T.toile.width / T.w / 3.1)));
    gl.uniform3f(u.uO, C.o[0], C.o[1], C.o[2]); gl.uniform3f(u.uF, C.f[0], C.f[1], C.f[2]); gl.uniform3f(u.uD, C.d[0], C.d[1], C.d[2]); gl.uniform3f(u.uV, C.h[0], C.h[1], C.h[2]); gl.uniform3f(u.uL, C.F, C.a, Math.max(0, Math.log2(T.src / (T.L * T.toile.width / T.w)) - .3));
    T.G.fin(); T.sale = false;
  };
  P.aller = function (p) { this.p = this.cible = borne(p, 0, 1); this.poser(); this.dessiner(); };
  /* une image de plus */
  P.pas = function (dt) {
    var T = this; if (!T.calme) T.t += dt;
    if (T.seul !== undefined) {           // la vague arrive seule, la première fois
      T.seul += dt; var s = borne(T.seul / 3.2, 0, 1), e = 1 - Math.pow(1 - s, 2.6); T.p = T.cible = T.arret * e; T.poser(); if (s >= 1) T.seul = undefined;
    } else if (Math.abs(T.cible - T.p) > 1e-4) { T.p += (T.cible - T.p) * (1 - Math.exp(-dt * 16)); T.poser(); }
    if (!T.calme || T.sale) T.dessiner();
  };
  /* appareil lent : la vague perd en finesse, puis laisse la place aux deux images */
  P.mesurer = function (dt) {
    var T = this, d = T.durees = T.durees || []; d.push(dt); if (d.length < (T.vite ? 40 : 14)) return; T.vite = true; var m = d.sort(function (a, b) { return a - b; })[d.length * .56 | 0]; T.durees = [];
    var bride = VL.accueil && VL.accueil.cout < 20 && m < .045; if (m > .026 && !bride && (T.baisse || 1) > .42) { T.baisse = Math.max(.4, (T.baisse || 1) * Math.max(.5, Math.sqrt(.019 / m))); T.finesse(); T.sale = true; }
    else if (m > .09) { T.pret = false; T.perdu = true; T.r.classList.remove("vive"); T.toile.remove(); }
  };
  P.brancher = function () {
    var T = this, v = T.vue, debut = null;
    function prendre(e) { if (e.button) return; T.seul = undefined; debut = { x: e.clientX, p: T.cible, id: e.pointerId, y: e.clientY }; v.classList.add("tire"); try { v.setPointerCapture(e.pointerId); } catch (x) { } T.r.classList.add("touchee"); }
    v.addEventListener("pointerdown", prendre);
    v.addEventListener("pointermove", function (e) { if (!debut || e.pointerId !== debut.id) return; T.cible = borne(debut.p + (e.clientX - debut.x) / (T.w * 1.14), 0, 1); });
    function lacher(e) { if (!debut || e.pointerId !== debut.id) return; debut = null; v.classList.remove("tire"); }
    v.addEventListener("pointerup", lacher); v.addEventListener("pointercancel", lacher);
    T.reglage.addEventListener("input", function () { T.seul = undefined; T.cible = T.reglage.value / 100; });
    T.reglage.addEventListener("focus", function () { T.poignee.classList.add("vise"); }); T.reglage.addEventListener("blur", function () { T.poignee.classList.remove("vise"); });
  };
  VL.Tirer = Tirer; Tirer.auSol = auSol; Tirer.C = C;
})();
