/* Le metteur en scène : cadrage du colis dans la fenêtre, ouverture, visite, lac qui descend, fermeture.
   Tout part de deux nombres, l'heure (t) et le défilement (p, en hauteurs d'écran) : on peut tenir l'horloge. */
(function () {
  "use strict";
  var PI = Math.PI, L = window.LETTRES;
  function lerp(a, b, u) { return a + (b - a) * u; }
  function borne(x, a, b) { return x < a ? a : x > b ? b : x; }
  function part(x, a, b) { return borne((x - a) / (b - a), 0, 1); }
  function doux(u) { u = borne(u, 0, 1); return u * u * (3 - 2 * u); }
  function doux5(u) { u = borne(u, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); }
  function mel(a, b, u) { return a.map(function (x, i) { return lerp(x, b[i], u); }); }
  function nor(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }
  /* une vue : ce que l'on regarde, d'où (cap, plongée, distance), et la focale */
  function regarde(p, c, f) { var x = c[0] - p[0], y = c[1] - p[1], z = c[2] - p[2]; return place({ cx: c[0], cy: c[1], cz: c[2], d: Math.hypot(x, y, z), lacet: Math.atan2(x, y), tangage: Math.atan2(z, Math.hypot(x, y)), f: f, dx: 0, dy: 0 }); }
  function place(o) { var ct = Math.cos(o.tangage); o.x = o.cx - Math.sin(o.lacet) * ct * o.d; o.y = o.cy - Math.cos(o.lacet) * ct * o.d; o.z = o.cz - Math.sin(o.tangage) * o.d; return o; }
  function melCam(a, b, u, arc, w, tq) { var d = b.lacet - a.lacet, z; if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; z = Math.exp(lerp(Math.log(a.d), Math.log(b.d), u)); if (w == null) w = u; if (tq == null) tq = u; return place({ cx: lerp(a.cx, b.cx, w), cy: lerp(a.cy, b.cy, w), cz: lerp(a.cz, b.cz, w), d: z * (1 + (arc || 0) * 4 * u * (1 - u)), lacet: a.lacet + d * tq, tangage: lerp(a.tangage, b.tangage, tq) - (arc || 0) * .5 * u * (1 - u), f: lerp(a.f, b.f, u), dx: lerp(a.dx, b.dx, tq), dy: lerp(a.dy, b.dy, tq) }); }

  /* lumières : jour, automne, soir */
  var JOUR = { sol: [-.62, .55, .86], s: [1.04, .955, .815], c: [.345, .405, .475], r: [.125, .085, .05], f: [.925, .902, .855], n: 0 };
  var AUTOMNE = { sol: [.26, .70, .60], s: [1.24, .93, .64], c: [.31, .35, .42], r: [.13, .085, .05], f: [.925, .902, .855], n: 0 };
  var SOIR = { sol: [-.62, .55, .86], s: [.045, .06, .11], c: [.05, .072, .145], r: [.012, .014, .026], f: [.150, .150, .190], n: 1 };
  function lumiere(a, b, u) { return { sol: mel(a.sol, b.sol, u), s: mel(a.s, b.s, u), c: mel(a.c, b.c, u), r: mel(a.r, b.r, u), f: mel(a.f, b.f, u), n: lerp(a.n, b.n, u) }; }

  function Port(toile, donnees) { this.toile = toile; this.d = donnees; this.t = 0; this.T = 0; this.souris = [0, 0]; this.vise = [0, 0]; this.bat = null; this.but = null; this.accuR = 0; this.gouttes = []; }

  /* ---- le cadre : où est le trou du carton dans la fenêtre */
  Port.prototype.mesure = function (W, H, V, texte, adieu) {
    var m = { W: W, H: H, V: V, adieu: adieu }, r = W / V, w, h, reg; m.genre = r >= 1.25 && W >= 640 ? "cote" : r >= .8 ? "dessus" : "debout";
    if (m.genre === "cote") {
      var haut = V < 560 ? 66 : 84, bas = V < 560 ? 40 : 62; w = Math.min(W * .585, (V - haut - bas) * 1.6); h = w / 1.6; reg = [55, -388, 425, -157]; m.hx = W - Math.max(22, W * .034) - w / 2; m.hy = haut + (V - haut - bas) / 2;
      m.fx = Math.max(16, W * .02); m.fw = m.hx - w / 2 - m.fx; m.fy = m.hy - h / 2; m.fh = h; m.ft = Math.min((m.fw - Math.max(26, m.fw * .085) - 24) / 6.9, h * .16, 150); m.prof = [h / 2, h / 2, m.fw, Math.max(60, W - m.hx - w / 2 + 40)];
    } else if (m.genre === "dessus") {
m.ft = Math.min(W * .062, 54); w = Math.min(W - 44, 1040); var tx = texte(w, m.ft, false) + 34, pl = V - 60 - tx - 74; h = borne(pl, w / 2.2, w / 1.2); if (h > pl) { h = Math.max(pl, 170); w = Math.min(w, h * 2.2); } var hz = 370 * h / w, sn = 322 - .714 * hz; reg = [55, -(sn + hz), 425, -sn];
      m.hx = W / 2; m.hy = V - 74 - h / 2 - Math.max(0, (pl - h) * .5); m.fw = w; m.fx = W / 2 - w / 2; m.fh = tx; m.fy = m.hy - h / 2 - tx; m.prof = [tx, V, Math.min(w * .4, W), Math.min(w * .4, W)];
    } else {
      m.ft = borne(W * .1, 28, 46); w = W - 2 * Math.max(14, W * .045); var tx2 = texte(w, m.ft, true) + 26; h = V - 58 - tx2 - 78; h = Math.max(h, w * .72); var ra = w / h, lm = 268, hm = lm / ra; m.hx = W / 2; m.hy = 58 + tx2 + h / 2; var s0 = borne(322 - .60 * hm, 6, 200), s1 = s0 + hm; reg = [52, -s1, 52 + lm, -s0];
      m.fx = W / 2 - w / 2; m.fw = w; m.fy = 58; m.fh = tx2; m.prof = [tx2, h / 2, w * .5, w * .5];
    }
    m.w = w; m.h = h; m.k = w / (reg[2] - reg[0]); m.boite = reg; m.bord = Math.max(368, 367 + (-reg[1] - 388) * .24); m.prof = m.prof.map(function (x) { return x / m.k; });
    m.dpx = m.genre === "debout" ? 860 : 1040;
    /* couvercle : assez grand pour remplir tout l'écran */
    m.Z = Math.max(W / w, 2 * Math.max(V / 2, H - V / 2) / h) * 1.05; m.profC = [h / 2 / m.k, h / 2 / m.k];
    var change = !this.m || this.m.boite.join() !== reg.join(); this.m = m; this.vues = this.poseVues(m);
    if (!this.bat) this.bat = m.genre === "debout" ? { x: 296, y: -186, a: 3.36, v: 11, etape: 1 } : { x: 372, y: -186, a: 3.36, v: 11, etape: 1 };      // il part vers l'ouest, tout droit
    if (change) this.masque = null; if (this.fini) { if (change) { this.s.caisse(reg); this.s.fR = null; } this.couvercle(this.mot || "offerts"); }
    return m;
  };
  Port.prototype.poseVues = function (m) {
    var d = m.genre === "debout", bas = m.V <= 480 && m.W >= 600, c = m.W > 900 || bas, g = c ? (bas ? .46 : (Math.max(20, m.W * .042) + Math.min(400, m.W * .36)) / m.W) : 0, b = c ? 0 : d ? .30 : .26;
    function v(p, t, f, fd, rec) { var q = d ? p.map(function (x, i) { return t[i] + (x - t[i]) * (rec || 1.2); }) : p, o = regarde(q, t, d ? (fd || 1.55) : c ? f : f * .92); o.dx = g * .92; o.dy = b; return o; }
    var V = [v([64, -258, 333], [133, -291, 316], 2.0, 1.5, 1.0), v([212.5, -274, 323.5], [227.5, -301, 316.2], 1.72, 1.35, 1.22), v([232, -286, 327], [221.5, -313.5, 318.4], 1.95, 1.45, 1.18), v([259, -289, 336.5], [283, -318, 322.5], 1.85, 1.5, 1.18), v([66, -214, 340], [146, -300, 309], 1.9, 1.35, 1.0)]; if (!c) { V[4].dy += .13; place(V[4]); }
        return V;
  };
  /* caméra à la verticale ; le bord du carton tombe juste au pixel, même quand la souris bouge */
  Port.prototype.dessus = function (z, hx, hy, mx, my) { var m = this.m, k = m.k * z, D = m.dpx / k, b = m.boite, vx = (b[0] + b[2]) / 2 + (m.W / 2 - hx) / k, vy = (b[1] + b[3]) / 2 - (m.H / 2 - hy) / k, f = D / (m.H / 2 / k); mx = (mx || 0) * D * .05; my = (my || 0) * D * .05; return { x: vx + mx, y: vy + my, z: m.bord + D, lacet: 0, tangage: -PI / 2, f: f, dx: f * mx / D / (m.W / m.H), dy: f * my / D }; };

  /* ---- ce qui est imprimé sur le couvercle : rouge = encre, vert = lettres du ruban */
  Port.prototype.dessineCouvercle = function (c, e, mot, couleurs) {      // e : échelle ; l'origine est le coin haut gauche de l'écran
    var m = this.m, W = m.W, V = m.V, cy = V / 2, deb = m.genre === "debout", mg = deb ? 22 : Math.max(24, W * .048), rb = this.ruban = deb ? 21 : borne(V * .054, 22, 58), fin = mot === "gratuits", fs, i;
    function ecrit(n, x, y, s) { c.save(); c.translate(x, y); c.scale(s / 1000, s / 1000); c.fill(new Path2D(L[n].d)); c.restore(); }
    var haut = fin ? "Retours" : "Frais de port", bas = fin ? "gratuits." : "offerts.";
    c.fillStyle = couleurs.encre;
    if (deb && !fin) { fs = Math.min((W - 2 * mg) / 3.9, (cy - rb - 74) / 1.95); ecrit("de port", mg - fs * .05, cy - rb - fs * .30, fs); ecrit("Frais", mg - fs * .06, cy - rb - fs * 1.22, fs); }
    else { fs = Math.min((W - 2 * mg) / (fin ? 4.55 : 6.7), (cy - rb - (deb ? 70 : 34)) / 1.06, fin ? (V - cy - rb - (m.adieu || 104) - 14) / 1.2 : 330, 330); ecrit(haut, mg - fs * .06, cy - rb - fs * .30, fs); }
    ecrit(bas, mg - fs * .04, cy + rb + fs * .96, fs); m.fsC = fs;
    if (!fin) { var py = V - (deb ? 34 : borne(V * .06, 26, 52)), s = deb ? 16 : borne(W * .0135, 16, 24), x = deb ? mg : Math.max(mg + fs * 4.3, W * .60); c.font = "600 " + s + "px Archivo, Arial, sans-serif"; c.textBaseline = "alphabetic"; var li = ["Expéditeur\u00a0: Le Port de Bully, 42260 Bully", "Destinataire\u00a0: vous"]; var ln = c.measureText(li[0]).width; if (ln > W - 2 * mg) { s *= (W - 2 * mg) / ln; ln = W - 2 * mg; c.font = "600 " + s + "px Archivo, Arial, sans-serif"; } x = Math.max(mg, Math.min(x, W - mg - ln)); for (i = 0; i < 2; i++) c.fillText(li[i], x, py - (1 - i) * s * 1.5); }
    /* ruban */
    if (couleurs.ruban) { c.fillStyle = couleurs.ruban; c.fillRect(-W, cy - rb, W * 3, 2 * rb); }
    c.fillStyle = couleurs.blanc; var t = rb * 1.12, pas = t * 9.2; for (i = -2; i < Math.ceil(W / pas) + 2; i++) ecrit("Le Port de Bully", mg + i * pas, cy + t * .36, t);
  };
  Port.prototype.couvercle = function (mot) {
    var m = this.m, s = this.s; if (!this.fini) return; var dpr = Math.min(window.devicePixelRatio || 1, 2), lw = m.w * m.Z, lh = m.h * m.Z, e = Math.min(dpr, 4096 / lw, 4096 / lh, s.gl.getParameter(s.gl.MAX_TEXTURE_SIZE) / Math.max(lw, lh)), cle = [mot, m.W, m.V, m.H, e, m.genre].join(); if (cle === this.cleC) return; this.cleC = cle; this.mot = mot;
    var t = document.createElement("canvas"); t.width = Math.round(lw * e); t.height = Math.round(lh * e); var c = t.getContext("2d"); c.fillStyle = "#000"; c.fillRect(0, 0, t.width, t.height); c.globalCompositeOperation = "lighter"; c.setTransform(e, 0, 0, e, (lw / 2 - m.W / 2) * e, (lh / 2 - m.V / 2) * e);
    this.dessineCouvercle(c, e, mot, { encre: "#f00", blanc: "#0f0" }); s.encre(t);
  };

  /* ---- le petit bateau */
  Port.prototype.libre = function () {
    if (this.masque) return this.masque; var E = this.d.eau, n = E.n[0], h = E.n[1], a = atob(E.b), M = new Uint8Array(n * h), b = this.m.boite, i, x, y; for (i = 0; i < n * h; i++) { x = (i % n + .5) * 4; y = -(((i / n) | 0) + .5) * 4; M[i] = (a.charCodeAt(i >> 3) >> (7 - (i & 7))) & 1 && x > b[0] + 9 && x < b[2] - 9 && y > b[1] + 9 && y < b[3] - 9 ? 1 : 0; }
    this.nG = n; this.hG = h; return this.masque = M;
  };
  Port.prototype.proche = function (x, y) { var M = this.libre(), n = this.nG, h = this.hG, i = borne((x / 4) | 0, 0, n - 1), j = borne((-y / 4) | 0, 0, h - 1), r, a, b, m = 1e9, k = -1; if (M[j * n + i]) return j * n + i; for (r = 1; r < 40; r++) { for (b = -r; b <= r; b++) for (a = -r; a <= r; a++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; var u = i + a, v = j + b; if (u < 0 || v < 0 || u >= n || v >= h || !M[v * n + u]) continue; var d = a * a + b * b; if (d < m) { m = d; k = v * n + u; } } if (k >= 0) return k; } return -1; };
  Port.prototype.cap = function (x, y) {            // distances par l'eau jusqu'au but
    var c = this.proche(x, y); if (c < 0 || c === this.cible) return; this.cible = c; var M = this.libre(), n = this.nG, h = this.hG, D = this.D || (this.D = new Float32Array(n * h)), Q = this.Q || (this.Q = new Int32Array(n * h * 4)), a = 0, z = 0, i; D.fill(1e6); D[c] = 0; Q[z++] = c;
    while (a < z) { var k = Q[a++], d = D[k], u = k % n, v = (k / n) | 0; for (i = 0; i < 8; i++) { var p = u + [1, -1, 0, 0, 1, 1, -1, -1][i], q = v + [0, 0, 1, -1, 1, -1, 1, -1][i]; if (p < 0 || q < 0 || p >= n || q >= h) continue; var w = q * n + p, e = d + (i < 4 ? 1 : 1.414); if (M[w] && e < D[w] - .01 && z < Q.length) { D[w] = e; Q[z++] = w; } } }
  };
  Port.prototype.navigue = function (dt) {
    var b = this.bat, m = this.m, B = m.boite, tour = m.genre === "debout" ? [[290, -190], [200, -214], [105, -196], [80, -226], [170, -236], [262, -222]] : [[372, -184], [262, -214], [140, -190], [84, -214], [170, -240], [300, -222]], but = this.but;
    if (!but) { var w = tour[b.etape % 6]; if (Math.hypot(w[0] - b.x, w[1] - b.y) < 26) { b.etape++; w = tour[b.etape % 6]; } but = w; }
    this.cap(but[0], but[1]); var c = this.proche(b.x, b.y), n = this.nG, D = this.D, i, j; if (c < 0 || !D) return;
    for (i = 0; i < 9; i++) { var u = c % n, v = (c / n) | 0, me = D[c], k = c; for (j = 0; j < 8; j++) { var q = (v + [0, 0, 1, -1, 1, -1, 1, -1][j]) * n + u + [1, -1, 0, 0, 1, 1, -1, -1][j]; if (D[q] < me) { me = D[q]; k = q; } } if (k === c) break; c = k; }
    var X = (c % n + .5) * 4, Y = -(((c / n) | 0) + .5) * 4; if (D[c] < 1) { X = borne(but[0], B[0] + 9, B[2] - 9); Y = but[1]; if (!this.masque[borne((-Y / 4) | 0, 0, this.hG - 1) * n + borne((X / 4) | 0, 0, n - 1)]) { X = (c % n + .5) * 4; Y = -(((c / n) | 0) + .5) * 4; } }
    var dx = X - b.x, dy = Y - b.y, d = Math.hypot(dx, dy), vis = Math.atan2(dy, dx), e = vis - b.a; e = Math.atan2(Math.sin(e), Math.cos(e)); var arr = this.but && d < 7, vm = arr ? 0 : Math.min(this.but ? 34 : 11, 3 + d * .92) * (1 - .55 * Math.min(1, Math.abs(e) / 1.6)); b.v += (vm - b.v) * (1 - Math.exp(-dt * (vm < b.v ? 1.8 : 1.5))); b.a += borne(e, -1, 1) * Math.min(this.but ? 2.7 : 1.9, .4 + b.v * .16) * dt * (arr ? 0 : 1); b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; b.x = borne(b.x, B[0] + 6, B[2] - 6); b.y = borne(b.y, B[1] + 6, B[3] - 6);
  };
  /* le point de l'eau sous le doigt */
  Port.prototype.surLeau = function (x, y) { var c = this.e && this.e.cam, m = this.m; if (!c) return null; var X = (x / m.W * 2 - 1 - c.dx) * (m.W / m.H) / c.f, Y = (1 - y / m.H * 2 - c.dy) / c.f, cl = Math.cos(c.lacet), sl = Math.sin(c.lacet), ct = Math.cos(c.tangage), st = Math.sin(c.tangage), av = [sl * ct, cl * ct, st], dr = [cl, -sl, 0], ha = [dr[1] * av[2], -dr[0] * av[2], dr[0] * av[1] - dr[1] * av[0]], d = [av[0] + dr[0] * X + ha[0] * Y, av[1] + dr[1] * X + ha[1] * Y, av[2] + ha[2] * Y]; if (d[2] > -.02) return null; var t = (this.e.niv - c.z) / d[2], q = [c.x + d[0] * t, c.y + d[1] * t], b = m.boite; return q[0] > b[0] && q[0] < b[2] && q[1] > b[1] && q[1] < b[3] ? q : null; };

  /* ---- l'état de la scène ; T : secondes depuis l'ouverture, p : défilement, q : fin de page (null sinon) */
  var DUREE = Port.DUREE = 4.3;
  function rabat(u, trop) { var a = doux5(Math.min(1, u * 1.12)); return PI * (a + (trop || 0) * Math.sin(PI * part(u, .80, 1)) * .018); }
  Port.prototype.etat = function (T, p, q) {
    var m = this.m, V = this.vues, e = { boite: m.boite, bord: m.bord, t: this.t, niv: 315, reflet: 0, agit: 1, ruban: this.ruban / (m.k * m.Z), coupe: 1, pose: 1, ouv: 1, bateau: null }, l = JOUR, cam, u, i;
    if (q != null) return this.etatFin(e, q);
    var co = doux(part(T, 0, .85)), o1 = part(T, .80, 3.1), o2 = part(T, 1.35, 3.6), z = doux5(part(T, .75, 4.0)); e.coupe = co * 1.02;
    e.rab = [rabat(o1, 1), rabat(part(T, .92, 3.25), 1), rabat(o2, 1), rabat(part(T, 1.5, 3.75), 1)]; var cot = (m.boite[2] - m.boite[0]) * .27, al = function (i) { return lerp(Math.min(cot, m.prof[i]), m.prof[i], doux(part(e.rab[i], 1.1, 2.1))); }; e.prof = [m.profC[0], m.profC[1], al(2), al(3)]; if (o1 > .5) e.prof[0] = Math.max(m.prof[0], m.profC[0]);
    e.ouv = T <= .8 ? 0 : borne(doux(part(T, .8, 2.7)), .002, 1);
    /* la lame passe, le carton s'écarte, on recule */
    var zo = Math.exp(lerp(Math.log(m.Z), 0, z)), cx = lerp(m.W / 2, m.hx, z), cy = lerp(m.V / 2, m.hy, z), sx = this.vise[0] * z, sy = this.vise[1] * z; cam = this.dessus(zo, cx, cy, sx, sy); e.heros = p < 1.05;
    if (p > 0) {
      /* une vue tenue à la main : elle bouge un peu avec la page et la souris. La plongée vise déjà cette vue-là, sinon l'œil saute à l'arrivée */
      var de = Math.sin(p * 2.1) * .018, vx = this.vise[0] * .03, vy = this.vise[1] * .014, tenue = function (c) { return place({ cx: c.cx, cy: c.cy, cz: c.cz, d: c.d, lacet: c.lacet + de + vx, tangage: c.tangage + vy, f: c.f, dx: c.dx, dy: c.dy }); };
      if (p < 1.15) { u = part(p, .02, 1.1); var b = tenue(V[0]); cam.cx = cam.x; cam.cy = cam.y; cam.cz = 315; cam.d = cam.z - 315; var uu = doux(u), dd = Math.exp(lerp(Math.log(cam.d), Math.log(b.d), uu)); cam = melCam(cam, b, uu, 0, part(cam.d - dd, 0, cam.d - b.d), doux(part(u, .16, 1))); e.reflet = part(u, .5, .85); }
      else {
        e.reflet = 1; var J = [[0, 2.0, 2.5], [1, 3.05, 3.55], [2, 4.1, 4.6], [3, 5.65, 6.4]], arc = [.55, .28, .22, .5]; cam = V[0]; u = p - 1.15;
        for (i = 0; i < 4; i++) if (p >= J[i][1]) cam = p >= J[i][2] ? V[i + 1] : melCam(V[i], V[i + 1], doux5(part(p, J[i][1], J[i][2])), arc[i]);
        cam = tenue(cam);
      }
      var au = doux(part(p, 5.75, 6.7)) * (1 - doux(part(p, 7.75, 8.5))); l = lumiere(JOUR, au ? { sol: [.26, .70, .60 + Math.max(0, 231 - m.boite[3] + m.boite[1]) * .006], s: AUTOMNE.s, c: AUTOMNE.c, r: AUTOMNE.r, f: AUTOMNE.f, n: 0 } : AUTOMNE, au);      // boîte étroite : soleil plus haut, sinon la paroi met les bateaux à l'ombre
      e.niv = 315 - 11 * doux(part(p, 6.55, 7.45)) + 11 * doux(part(p, 7.85, 8.6));
    }
    if (p > 0) this.retient(cam);
    e.cam = cam; this.eclaire(e, l); if (T > 1.2 && e.niv > 314.5) e.bateau = [this.bat.x, this.bat.y, this.bat.a, this.ech(cam)]; return this.e = e;
  };
  /* l'œil ne traverse pas le carton : au-dessus du bord il s'écarte d'autant, plus bas il reste dedans */
  Port.prototype.retient = function (c) { var b = this.m.boite, l = Math.max(0, c.z - this.m.bord - 2) - 6; function mou(x, m) { var d = x - m; return m + (d + Math.sqrt(d * d + 30)) / 2; } c.x = mou(c.x, b[0] - l); c.x = -mou(-c.x, -(b[2] + l)); c.y = mou(c.y, b[1] - l); c.y = -mou(-c.y, -(b[3] + l)); };
  Port.prototype.etatFin = function (e, q) {
    var m = this.m, no = doux(part(q, .0, .24)), z = doux5(part(q, .24, .78)), z0 = m.genre === "cote" ? .80 : .92, zo = Math.exp(lerp(Math.log(z0), Math.log(m.Z), z)), lc = (m.boite[2] - m.boite[0]) * .27, hc = m.profC[0], a = part(q, .40, .74), b = part(q, .36, .70), g = part(q, .26, .56), d = part(q, .30, .60); e.fin = true;
    e.prof = [hc, hc, lc, lc]; e.rab = [PI - rabat(a, 0), PI - rabat(b, 0), PI - rabat(g, 0), PI - rabat(d, 0)];
    e.ouv = q > .755 ? 0 : borne(1 - doux(part(q, .45, .755)), .02, 1); e.pose = doux(part(q, .78, .90)) * 1.02; e.coupe = 0; e.cam = this.dessus(zo, m.W / 2, m.V / 2, this.vise[0] * (1 - z), this.vise[1] * (1 - z));
    var r = doux(part(q, .66, .82)), l = lumiere(lumiere(JOUR, SOIR, no), JOUR, r); this.eclaire(e, l); e.nuit = no * (1 - r); if (q < .7) e.bateau = [this.bat.x, this.bat.y, this.bat.a, this.ech(e.cam)]; return this.e = e;
  };
  Port.prototype.eclaire = function (e, l) { e.sol = nor(l.sol); e.cSol = l.s; e.cCiel = l.c; e.cReb = l.r; e.fond = l.f; e.nuit = l.n; };

  /* le petit bateau est un jouet : assez gros pour qu'on le voie du ciel, à la taille des autres quand on descend */
  Port.prototype.ech = function (c) { var m = this.m, u = borne((c.z - 380) / Math.max(40, m.bord + m.dpx / m.k - 380), 0, 1), k = m.k * (m.W < 700 ? .92 : 1); return lerp(1.15, borne(27 / (5.6 * k), 1.15, 3.6), u * u * (3 - 2 * u)); };

  /* avance d'un pas ; rend l'état dessiné */
  Port.prototype.pas = function (dt, T, p, q) {
    this.couvercle(q == null ? "offerts" : "gratuits");
    this.t += dt; this.T = T; var a = 1 - Math.exp(-dt * 5), i; this.vise[0] += (this.souris[0] - this.vise[0]) * a; this.vise[1] += (this.souris[1] - this.vise[1]) * a;
    var actif = (q == null && T > 1.2 && p < 6.4) || (q != null && q < .5); if (actif) { this.navigue(Math.min(dt, .05)); this.accuR += Math.min(dt, .1); var n = 0, b = this.bat, f = b.v / 12, ec = this.e && this.e.cam ? this.ech(this.e.cam) : 1.15, la = 1 + (ec - 1) * .10, am = 1 / (1 + (ec - 1) * .95); while (this.accuR > 1 / 60 && n < 3) { this.accuR -= 1 / 60; n++; var S = [[b.x + Math.cos(b.a) * .8 * ec, b.y + Math.sin(b.a) * .8 * ec, Math.cos(b.a), Math.sin(b.a), Math.min(1.5, f * f * 1.1) * am, 2.7 * la, 1.05 * la, borne((f - .25) * 1.35, 0, 1.2)]]; if (this.gouttes.length) { var g = this.gouttes[0]; S.push([g[0], g[1], 1, 0, 3.2, 1.8, 1.8, 0]); if (++g[2] > 5) this.gouttes.shift(); } this.s.rides(this.m.boite, S); } if (n === 3) this.accuR = 0; this.s.barre(b.x, b.y, b.a, Math.min(.07, b.v * .0045), ec); }
    var e = this.etat(T, p, q); this.s.dessine(e); return e;
  };
  Port.prototype.prepare = function () { var d = this.d, s = this.s = new Scene(this.toile, { reliefJ: d.reliefJ, reliefB: d.reliefB, objetsJ: d.objetsJ, objetsB: d.objetsB, sol: d.sol, boite: this.m.boite, garder: d.garder }); s.lampes = [[221, -312, 323.5, 34], [281, -309.5, 327, 26], [104, -284, 319.5, 17], [262, -268, 319.5, 17]]; };
  Port.prototype.finit = function () { this.s.verifie(); this.s.matieres(); this.s.charge(); this.fini = true; this.cleC = ""; this.couvercle("offerts"); };
  /* position à l'écran d'un point du bord, tant que l'on regarde à la verticale */
  Port.prototype.rebord = function (e) { var c = e.cam, m = this.m, k = c.f * m.H / 2 / (c.z - e.bord); return { k: k / m.k, x: function (X) { return m.W / 2 + (X - c.x) * k + c.dx * m.W / 2; }, y: function (Y) { return m.H / 2 - (Y - c.y) * k - c.dy * m.H / 2; }, ok: c.z > e.bord + 4 && c.tangage < -1.5 }; };
  window.Port = Port;
})();
