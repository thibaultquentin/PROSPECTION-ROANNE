/* La page : chargement, défilement, bordereau, villes, mois, demande. */
(function () {
  "use strict";
  var H = document.documentElement, $ = function (i) { return document.getElementById(i); }, calme = H.classList.contains("calme"), toile = $("toile"), colis = $("colis"), fin = $("fin"), rabat = $("rabat"), couv = $("couvercle"), bord = $("bordereau"), tasse = $("tasse"), tete = $("tete");
  var R = window.LETTRES && window.Port, port = null, pret = false, T = 0, debut = performance.now(), vu = 0, tenu = false, haut = 1, large = 1, voir = 1, defil = 0, cible = 0, qualite = 1, moteur = 0, dernier = 0, images = 0, bouge = 0, erreur = false;
  H.classList.add("attend");

  /* ---------------- mesures ---------------- */
  function mesure() {
    large = toile.clientWidth || innerWidth; haut = toile.clientHeight || innerHeight; voir = Math.min(innerHeight, haut); if (!port) return;
    var st = $("cadre").style, cl = $("cadre"), m = port.mesure(large, haut, voir, function (w, ft, deb) { cl.className = "cadre c-" + (deb ? "debout" : "dessus"); st.setProperty("--fw", w + "px"); st.setProperty("--ft", ft + "px"); st.setProperty("--fh", "auto"); st.setProperty("--fl", "20px"); st.setProperty("--fr", "16px"); return rabat.offsetHeight; }, voir - $("adieu").offsetTop), vide = m.genre === "cote";
    st.setProperty("--fx", m.fx + "px"); st.setProperty("--fy", m.fy + "px"); st.setProperty("--fw", m.fw + "px"); st.setProperty("--fh", m.fh + "px"); st.setProperty("--ft", m.ft.toFixed(1) + "px"); st.setProperty("--fl", (vide ? Math.max(26, m.fw * .085) : 20) + "px"); st.setProperty("--fr", (vide ? 24 : 16) + "px");
    st.setProperty("--ax", (m.hx - m.w / 2) + "px"); st.setProperty("--ay", (m.hy + m.h / 2 + (vide ? 16 : 14)) + "px"); st.setProperty("--aw", m.w + "px"); st.setProperty("--th", (m.hy - m.h / 2) + "px"); st.setProperty("--ab", (m.hy + m.h / 2 - m.fy) + "px"); $("cadre").className = "cadre c-" + m.genre;
    taille();
  }
  function taille() { var d = Math.min(window.devicePixelRatio || 1, 2), max = large < 900 ? 2.4e6 : 4.2e6; d = Math.min(d, Math.sqrt(max / (large * haut))) * qualite; var w = Math.round(large * d), h = Math.round(haut * d); if (toile.width !== w || toile.height !== h) { toile.width = w; toile.height = h; return true; } return false; }

  /* ---------------- le couvercle, dessiné tout de suite, avant que la 3D soit prête ---------------- */
  function couvercle() {
    var c = document.createElement("canvas"), d = Math.min(devicePixelRatio || 1, 2), x = c.getContext("2d"), i; c.width = large * d; c.height = voir * d; c.style.cssText = "position:absolute;left:0;top:0;width:" + large + "px;height:" + voir + "px"; x.scale(d, d); x.fillStyle = "#caa478"; x.fillRect(0, 0, large, voir); var g = x.createLinearGradient(0, 0, large, 0); g.addColorStop(0, "#627e7c"); g.addColorStop(.27, "#617d7c"); g.addColorStop(.52, "#476e6f"); g.addColorStop(.75, "#336468"); g.addColorStop(1, "#2e6366");
    var pas = 6.85 * port.m.k * port.m.Z; for (i = 0; i < large / pas + 1; i++) { x.fillStyle = "rgba(255,226,180,.035)"; x.fillRect(i * pas, 0, pas / 2, voir); } port.dessineCouvercle(x, d, "offerts", { encre: "#3a332d", blanc: "#e8eee9", ruban: g }); couv.textContent = ""; couv.appendChild(c);
  }

  /* ---------------- chargement ---------------- */
  function lit(u, genre) { return fetch(u).then(function (r) { if (!r.ok) throw new Error(u); return genre === "j" ? r.json() : r.blob(); }); }
  function octets(b) { var a = atob(b), n = a.length, o = new Uint8Array(n), i; for (i = 0; i < n; i++) o[i] = a.charCodeAt(i); return o.buffer; }
  function deux(u, g) { return lit(u, g).catch(function () { return lit(u, g); }); }
  function image(b) { return new Promise(function (ok, non) { function repli() { var i = new Image(), u = URL.createObjectURL(b); i.onload = function () { ok(i); }; i.onerror = non; i.src = u; } if (window.createImageBitmap) { try { createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }).then(ok, repli); } catch (e) { repli(); } } else repli(); }); }
  function charge() {
    var D = window.PB_DONNEES, b = "scene/", P = D ? D() : Promise.all([deux(b + "relief.json", "j"), deux(b + "objets.json", "j"), deux(b + "eau.json", "j"), deux(b + "sol.webp", "i").then(image)]);
    port.prepare(); return P.then(function (r) { var d = port.d; d.reliefJ = r[0]; d.reliefB = octets(r[0].b); d.objetsJ = r[1]; d.objetsB = octets(r[1].b); d.eau = r[2]; d.sol = r[3]; for (var k in d) port.s.f[k] = d[k]; return attendProg(); }).then(function () { port.s.f.boite = port.m.boite; port.finit(); taille(); port.pas(0, 0, 0); if (erreur) throw new Error("trop tard"); pret = true; });
  }
  function attendProg() { return new Promise(function (ok) { var s = port.s, x = s.par, n = 0; (function f() { var fini = true; if (x) for (var k in s.p) if (!s.gl.getProgramParameter(s.p[k].p, x.COMPLETION_STATUS_KHR)) fini = false; if (fini || ++n > 400) ok(); else setTimeout(f, 25); })(); }); }
  function fixe(e) { if (erreur) return; if (e) H.setAttribute("data-panne", String(e && e.message || e).slice(0, 180)); erreur = true; H.classList.remove("attend", "vivant", "patiente"); H.classList.add("fixe"); [rabat, $("astuce")].forEach(function (x) { x.style.cssText = ""; }); $("cadre").className = "cadre"; $("cadre").style.cssText = ""; listeFixe(); }

  /* ---------------- défilement ---------------- */
  function lireDefil() { var y = window.scrollY || 0; return y / haut; }
  function finDefil() { var r = fin.getBoundingClientRect(), l = fin.offsetHeight - voir; return -r.top / Math.max(1, l); }
  var pas = -1;
  function pose(p, e) {
    /* le titre est imprimé sur le rabat : il suit le carton */
    var m = port.m, tr = "", op = 1; if (p > 0 && p < 1.1) { var b = port.rebord(e); op = 1 - Math.min(1, Math.max(0, (p - .20) / .20)); if (b.ok) { var x0 = m.boite[0] - (m.hx - m.w / 2 - m.fx) / m.k, y0 = m.boite[3] + (m.hy - m.h / 2 - m.fy) / m.k; tr = "translate(" + (b.x(x0) - m.fx).toFixed(2) + "px," + (b.y(y0) - m.fy).toFixed(2) + "px) scale(" + b.k.toFixed(4) + ")"; } else op = 0; } else if (p >= 1.1) op = 0;
    rabat.style.transform = tr; rabat.style.opacity = op < 1 ? op : ""; rabat.style.visibility = op <= 0 ? "hidden" : ""; $("astuce").style.opacity = p > .02 ? Math.max(0, 1 - p * 9) : ""; $("astuce").style.visibility = p > .12 ? "hidden" : "";
    var n = p < .95 ? -1 : p < 2.25 ? 0 : p < 3.3 ? 1 : p < 4.35 ? 2 : p < 5.12 ? 3 : p < 5.72 ? 4 : 5; if (n !== pas) { pas = n; liste.forEach(function (li, i) { li.classList.toggle("ici", i === Math.min(n, 4)); li.classList.toggle("coche", i < n || (i === 4 && n === 4)); }); bord.classList.toggle("la", n >= 0 && n < 5); tasse.classList.toggle("la", n === 5 && p < 8.9); }
    if (n === 5) { var niv = Math.round(e.niv), d = niv > 314 && p < 7 ? "au plus haut, l’été" : p < 7.42 ? (315 - niv) + (315 - niv > 1 ? "\u00a0feuilles au sec" : "\u00a0feuille au sec") : p < 7.9 ? "11\u00a0feuilles au sec, à\u00a0la\u00a0mi\u2011septembre" : niv < 315 ? "il remonte dès la fin\u00a0novembre" : "au plus haut, jusqu’à la fin de\u00a0l’été"; if ($("metres").textContent !== "" + niv) $("metres").textContent = niv; if ($("date").textContent !== d) $("date").textContent = d; }
  }
  var liste = [].slice.call(bord.querySelectorAll("li")); liste.forEach(function (li) { li.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 28 28" aria-hidden="true"><path d="M4 15.500c2.500 2 4 4.500 5.500 7.500C12.500 14.500 17.500 8 25 3.500"/></svg>'); });
  function listeFixe() {
    liste.forEach(function (li) { li.classList.add("ici", "coche"); }); function met(ou, n, alt, avant) { var i = new Image(); i.src = (window.PB_IMAGES || {})[n] || "img/" + n + ".webp"; i.alt = alt; i.className = "vue-fixe"; i.loading = "lazy"; ou.insertBefore(i, avant || null); }
    if (!$("secours").querySelector("img")) met($("secours"), "accueil", "Un carton ouvert vu du dessus : le port de Bully en maquette, au bord du lac."); [].forEach.call(document.querySelectorAll("[data-image]"), function (d) { met(d, d.getAttribute("data-image"), d.getAttribute("data-alt"), d.id === "tasse" ? d.children[1] : null); d.removeAttribute("data-image"); });
  }

  /* ---------------- la boucle ---------------- */
  function tour(t) {
    moteur = requestAnimationFrame(tour); if (tenu || document.hidden || !pret) { dernier = t; return; }
    var dt = Math.min(.1, (t - dernier) / 1000); cible = lireDefil(); var q = finDefil(), dansFin = q > -.34, dansColis = cible < 9.9 && colis.getBoundingClientRect().bottom > 0; if (!dansColis && T < Port.DUREE) { T = Port.DUREE; H.classList.remove("attend"); }
    if (!dansFin && !dansColis) { dernier = t; toile.style.visibility = "hidden"; return; }
    var repos = bouge < t - 4000 && T > Port.DUREE && Math.abs(defil - cible) < .0005 && port.bat.v < 1; if (repos && dt < .028 && dt > 0) return;       // au repos : une image sur deux
    dernier = t; toile.style.visibility = ""; defil += (cible - defil) * (1 - Math.exp(-dt * (large < 900 ? 22 : 11))); if (Math.abs(cible - defil) < .0004) defil = cible;
    if (dansFin && !dansColis) { avance(dt, 0, q); } else { if (vu) T += dt * (cible > .03 && T < Port.DUREE ? 3.4 : 1); avance(dt, defil, null); }
    if (repos) images = somme = 0; else juge(dt);
  }
  function avance(dt, p, q) {
    var e = port.pas(dt, T, p, q); if (q == null) { pose(p, e); if (T > 3.35 && H.classList.contains("attend")) H.classList.remove("attend"); } else $("adieu").classList.toggle("la", q > .9); if (!H.classList.contains("vivant")) { H.classList.add("vivant"); }
  }
  /* appareil lent : moins de points, sans éclair noir (on redessine aussitôt). Si cela n'accélère rien, c'est l'écran qui va à 30 images par seconde : on rend toute la finesse et on n'y touche plus.
     Si l'appareil n'était qu'occupé et qu'il a de nouveau de la marge, on lui rend la finesse, deux fois au plus. */
  var somme = 0, avant = 0, fige = false, bons = 0, essai = 0, montees = 0;
  function finesse(q) { qualite = q; if (taille()) port.s.dessine(port.e); }
  function juge(dt) {
    if (fige || T < Port.DUREE + .5 || dt <= 0) return; images++; somme += dt; if (images < 45) return; var m = somme / images; images = somme = 0;
    if (essai) { if (m > .024) { finesse(essai); if (montees > 1) fige = true; } essai = 0; return; }
    if (avant) { if (m > avant * .86) { fige = true; finesse(1); return; } avant = 0; }
    if (m > .028) { bons = 0; if (qualite > .7) { avant = m; finesse(.64); } else if (qualite > .5) finesse(.5); }
    else if (qualite < 1 && m < .0205 && ++bons > 3) { bons = 0; essai = qualite; montees++; finesse(1); }
  }

  function part() { if (vu) return; vu = 1; var lu = (performance.now() - debut) / 1000; T = -Math.max(.25, 1.25 - lu); dernier = performance.now(); }
  function demarre() {
    if (!R) return fixe("scripts"); try { port = new Port(toile, {}); mesure(); } catch (e) { return fixe(e); }
    if (calme) { H.classList.remove("attend"); T = Port.DUREE; } else couvercle();
    if (document.fonts && document.fonts.status !== "loaded") document.fonts.ready.then(function () { if (erreur) return; mesure(); if (!pret && !calme) couvercle(); });      // la police est là : les textes ont leur vraie hauteur
    Promise.resolve().then(charge).then(function () { if (calme) { calmer(); return; } if (document.hidden) document.addEventListener("visibilitychange", function f() { if (!document.hidden) { document.removeEventListener("visibilitychange", f); part(); } }); else part(); moteur = requestAnimationFrame(tour); }).catch(fixe);
    /* connexion lente : le colis reste fermé, le menu arrive quand même ; au bout de douze secondes, les images fixes */
    setTimeout(function () { if (!pret && !erreur) H.classList.add("patiente"); }, 2500); setTimeout(function () { if (!pret && !erreur) fixe("lenteur"); }, 12000);
    toile.addEventListener("webglcontextlost", function (e) { e.preventDefault(); pret = false; cancelAnimationFrame(moteur); fixe("contexte"); });
  }
  /* animations coupées : la même scène, posée, qui ne bouge qu'avec le défilement */
  function calmer() { vu = 1; T = Port.DUREE; function f() { var q = finDefil(); if (q > -.34) avance(0, 0, q); else if (lireDefil() < 9.9) avance(0, lireDefil(), null); } window.PB_calme = f; f(); addEventListener("scroll", f, { passive: true }); }

/* fenêtre changée, téléphone tourné : on garde sa place, dans le colis comme dans les sections */
  var lg = 0, place = null, parts = [].slice.call(document.querySelectorAll(".table,.fin"));
  function note() { if (toile.clientWidth !== large) return; var p = lireDefil(), y = voir * .3, i, b; place = { p: p }; if (p >= 9 || erreur) for (i = parts.length; i--;) { b = parts[i].getBoundingClientRect(); if (b.top <= y) { place = { e: parts[i], u: (y - b.top) / b.height }; break; } } }
  addEventListener("resize", function () {
    var w = toile.clientWidth, h = toile.clientHeight; if (w === large && h === haut && Math.abs(innerHeight - voir) < 130) return; var ou = w !== large ? (place && place.e ? place : { p: lireDefil() }) : null; clearTimeout(lg);
    lg = setTimeout(function () {
      mesure(); if (ou) { if (ou.e) { var b = ou.e.getBoundingClientRect(); scrollTo(0, scrollY + b.top + ou.u * b.height - voir * .3); } else if (!erreur) { scrollTo(0, ou.p * haut); defil = ou.p; } }
      if (!pret && !erreur && !calme && port) couvercle(); if (pret) { var q = finDefil(); port.s.dessine(port.etat(T, lireDefil(), q > -.34 ? q : null)); if (window.PB_calme) PB_calme(); }
    }, 60);
  });

  /* souris, doigt : le petit bateau */
  addEventListener("pointermove", function (e) { if (e.pointerType === "touch" || !port) return; bouge = performance.now(); port.souris = [e.clientX / large * 2 - 1, 1 - e.clientY / voir * 2]; if (pret && defil < .4 && T > 3 && !e.target.closest("a,button")) { var q = port.surLeau(e.clientX, e.clientY); if (q) { port.but = q; clearTimeout(rep); rep = setTimeout(function () { port.but = null; }, 7000); } } }, { passive: true }); var rep = 0;
  $("cadre").addEventListener("click", function (e) { if (!pret || defil > .4 || e.target.closest("a,button")) return; var q = port.surLeau(e.clientX, e.clientY); if (q) { port.but = q; port.gouttes.push([q[0], q[1], 0]); clearTimeout(rep); rep = setTimeout(function () { port.but = null; }, 12000); } });

  /* ---------------- tête et menu ---------------- */
  var ouvre = $("ouvre"), menu = $("menu"), yAv = 0; function ferme() { menu.hidden = true; ouvre.setAttribute("aria-expanded", "false"); ouvre.textContent = "Menu"; }
  ouvre.addEventListener("click", function () { var o = menu.hidden; menu.hidden = !o; ouvre.setAttribute("aria-expanded", String(o)); ouvre.textContent = o ? "Fermer" : "Menu"; });
  document.addEventListener("click", function (e) { if (!menu.hidden && !e.target.closest("#menu,#ouvre")) ferme(); }); document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !menu.hidden) { ferme(); ouvre.focus(); } });
  function va(id) { var y, h = haut; if (id === "haut") y = 0; else if (id === "contenu" && !erreur) y = 1.55 * h; else if (id === "lac" && !erreur) y = 6.5 * h; else { var s = $(id); y = s.getBoundingClientRect().top + scrollY; if (id === "retrait" && large <= 900) y = document.querySelector(".etiquette").getBoundingClientRect().top + scrollY - 66; } var loin = Math.abs(y - scrollY) >= 2.2 * h; scrollTo({ top: y, behavior: loin || calme ? "auto" : "smooth" }); if (loin && y < 9.9 * h) defil = y / h; }
  document.addEventListener("click", function (e) { var a = e.target.closest('a[href^="#"]'); if (!a) return; var id = a.getAttribute("href").slice(1); if (!$(id)) return; e.preventDefault(); if (menu.contains(a)) ferme(); if (a.id === "rouvrir") { T = -.2; defil = 0; H.classList.add("attend"); scrollTo(0, 0); if (calme) { T = Port.DUREE; H.classList.remove("attend"); } return; } va(id); if (id === "photos") $(id).focus && $(id).setAttribute("tabindex", "-1"); });
  addEventListener("scroll", function () { var y = scrollY; bouge = performance.now(); note(); tete.classList.toggle("colle", y > 80); if (y > yAv + 4 && !menu.hidden) ferme(); yAv = y; }, { passive: true });

  /* ---------------- le suivi ---------------- */
  (function () {
    var V = window.ROUTES; if (!V) return; var NS = "http://www.w3.org/2000/svg", choix = 0, carte = $("carte"), xs = [], ys = [], i; V.forEach(function (r) { r.p.forEach(function (p) { xs.push(p[0]); ys.push(p[1]); }); }); var x0 = Math.min.apply(0, xs), x1 = Math.max.apply(0, xs), y0 = Math.min.apply(0, ys), y1 = Math.max.apply(0, ys);
    var svg = document.createElementNS(NS, "svg"); svg.setAttribute("viewBox", [x0 - 9, y0 - 10, x1 - x0 + 18, y1 - y0 + 20].join(" ")); carte.appendChild(svg); function el(n, a, p) { var e = document.createElementNS(NS, n); for (var k in a) e.setAttribute(k, a[k]); (p || svg).appendChild(e); return e; }
    function d(r) { return "M" + r.p.map(function (p) { return p.join(" "); }).join("L"); }
    var fonds = V.map(function (r) { return el("path", { d: d(r), "class": "r", "stroke-width": 2.6 }); }), vif = el("path", { "class": "v", "stroke-width": 3.4 }), noms = V.map(function (r) { var p = r.p[0], o = { "Roanne": [3.4, -2, "start"], "Lyon": [3, -3.6, "middle"], "Saint-Étienne": [0, 8.4, "middle"], "Clermont-Ferrand": [-7, 9.4, "start"] }[r.n], t = el("text", { x: p[0] + o[0], y: p[1] + o[1], "font-size": 4.9, "text-anchor": o[2] }); t.textContent = r.n; return t; }), bully = el("text", { x: -4.6, y: -3.4, "font-size": 6.4, "text-anchor": "end", "class": "bully" }); bully.textContent = "Bully";
    var c = el("g", {}); el("rect", { x: -3.4, y: -3, width: 6.8, height: 6, fill: "#6b4d2c", transform: "translate(.6 .8)", opacity: .35 }, c); el("rect", { x: -3.4, y: -3, width: 6.8, height: 6, fill: "#c9a374" }, c); el("rect", { x: -3.4, y: -.75, width: 6.8, height: 1.5, fill: "#175a61" }, c); el("path", { d: "M-3.400 0H3.400", stroke: "#0d3b40", "stroke-width": .18 }, c);
    var an = 0; function pose(u) { var l = vif.getTotalLength(), p = vif.getPointAtLength(l * u), q = vif.getPointAtLength(Math.max(0, l * u - 3)), z = vif.getPointAtLength(Math.min(l, l * u + 3)); vif.setAttribute("stroke-dasharray", (l * u) + " " + (l + 10)); c.setAttribute("transform", "translate(" + p.x + " " + p.y + ") rotate(" + (Math.atan2(z.y - q.y, z.x - q.x) * 57.3).toFixed(1) + ")"); }
    function heure(m) { var t = new Date(Date.now() + m * 6e4); return t.getHours() + " h " + ("0" + t.getMinutes()).slice(-2); }
    function duree(m) { m = Math.round(m / 5) * 5; var h = (m / 60) | 0; return h ? h + "\u00a0h" + (m % 60 ? "\u00a0" + ("0" + m % 60).slice(-2) : "") : m + "\u00a0minutes"; }
    var B = V.map(function (r, i) { var b = document.createElement("button"); b.type = "button"; b.textContent = r.n; b.addEventListener("click", function () { choisit(i, true); }); $("villes").appendChild(b); return b; });
    function choisit(i, joue) {
      choix = i; var r = V[i]; B.forEach(function (b, j) { b.setAttribute("aria-pressed", String(j === i)); }); fonds.forEach(function (f, j) { f.style.opacity = j === i ? 0 : 1; }); noms.forEach(function (t, j) { t.setAttribute("class", j === i ? "" : "loin"); }); vif.setAttribute("d", d(r));
      ecrit(i);
      cancelAnimationFrame(an); if (!joue || calme) { pose(1); return; } var t0 = 0, D = 900 + r.km * 9; (function f(t) { if (!t0) t0 = t || performance.now(); var u = Math.min(1, ((t || t0) - t0) / D); pose(u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2); if (u < 1) an = requestAnimationFrame(f); })(performance.now());
    }
    function ecrit(i) {
      var r = V[i], li = $("etapes").children; li[0].innerHTML = "<b>" + heure(0).replace(/ /g, "\u00a0") + "</b><span>Pris en charge à\u00a0" + r.n.replace("-", "\u2011") + ".</span>"; li[1].innerHTML = "<b>En route</b><span>" + r.km + "\u00a0km, environ " + duree(r.min) + ".</span>"; li[2].innerHTML = "<b>" + heure(r.min).replace(/ /g, "\u00a0") + "</b><span>Livré au\u00a02511, route du\u00a0Pont de\u00a0Presle, à\u00a0Bully. Remise en\u00a0main\u00a0propre.</span>";
    }
    /* la liste garde la place de la plus longue : rien ne saute quand on change de ville */
    function cale() { var e = $("etapes"), h = 0; e.style.minHeight = ""; V.forEach(function (r, i) { ecrit(i); h = Math.max(h, e.offsetHeight); }); ecrit(choix); e.style.minHeight = h + "px"; }
    cale(); if (document.fonts) document.fonts.ready.then(cale); addEventListener("resize", cale); choisit(0, false); guette(carte, function () { choisit(choix, true); });
  })();
  function guette(e, f) { if (!window.IntersectionObserver) return f(); var o, op = { threshold: .35 }; function cb(L) { L.forEach(function (x) { if (x.isIntersecting) { o.disconnect(); f(); } }); } try { op.root = document; o = new IntersectionObserver(cb, op); } catch (x) { delete op.root; o = new IntersectionObserver(cb, op); } o.observe(e); }

  /* ---------------- les douze mois ---------------- */
  (function () {
    var N = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], zone = $("mois"), B = N.map(function (n, i) { var b = document.createElement("button"), o = i > 3 && i < 10; b.type = "button"; b.innerHTML = "<i></i><span>" + n.charAt(0).toUpperCase() + n.slice(1) + "</span>"; b.addEventListener("click", function () { choisit(i); }); zone.appendChild(b); return b; }), ce = new Date().getMonth();
    function image(b, k) { b.firstChild.style.backgroundPosition = (k / 7 * 100).toFixed(3) + "% 0"; }
    function choisit(i) { var o = i > 3 && i < 10, de = /^[ao]/.test(N[i]) ? "En " : "En "; B.forEach(function (b, j) { b.setAttribute("aria-pressed", String(i === j)); }); $("etat").textContent = (i === ce ? "En ce moment, en " : "En ") + N[i] + (o ? ", la\u00a0paillote et\u00a0le\u00a0bar sont au\u00a0bord de\u00a0l’eau, et\u00a0l’on part en\u00a0pédalo, en\u00a0canoë ou\u00a0en\u00a0bateau à\u00a0moteur." : ", le\u00a0bar est au\u00a0chaud, à\u00a0la\u00a0capitainerie, du\u00a0mercredi au\u00a0dimanche, de\u00a011\u00a0h à\u00a020\u00a0h."); }
    choisit(ce); function ouvreTout(k) { B.forEach(function (b, i) { image(b, i > 3 && i < 10 ? k(i - 4) : 0); }); } if (calme) ouvreTout(function () { return 7; }); else guette(zone, function () { var t0 = 0; (function f(t) { if (!t0) t0 = t; var s = (t - t0) / 1000, fini = true; ouvreTout(function (i) { var u = Math.max(0, Math.min(1, (s - .15 - i * .13) / .75)); if (u < 1) fini = false; return Math.round(u * 7); }); if (!fini) requestAnimationFrame(f); })(performance.now()); });
  })();

  /* ---------------- tampons, code-barres ---------------- */
  [].forEach.call(document.querySelectorAll(".ports li"), function (li) { guette(li, function () { li.classList.add("vue"); }); });
  (function () { var T = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" "), n = "0477652336", c = [105], i, s, x = 0, o = ""; for (i = 0; i < n.length; i += 2) c.push(+n.substr(i, 2)); s = c[0]; for (i = 1; i < c.length; i++) s += c[i] * i; c.push(s % 103, 106); c.forEach(function (k) { T[k].split("").forEach(function (w, j) { if (j % 2 === 0) o += "M" + x + " 0h" + w + "v40h-" + w + "z"; x += +w; }); }); $("barres").innerHTML = '<svg viewBox="0 0 ' + x + ' 40" preserveAspectRatio="none" shape-rendering="crispEdges"><path fill="#1c1613" d="' + o + '"/></svg>'; })();

  /* ---------------- la demande ---------------- */
  $("expedier").addEventListener("click", envoie); $("demande").addEventListener("submit", function (e) { e.preventDefault(); envoie(); });
  function envoie() { var f = $("demande"), n = f.nom.value.trim(), c = f.contact.value.trim(), a = $("alerte"); if (!c) { a.textContent = "Il manque un téléphone ou un mail pour vous répondre."; f.contact.focus(); return; } a.textContent = ""; $("guichet").style.minHeight = $("guichet").offsetHeight + "px"; f.hidden = true; var m = $("emballe"); $("emballe-mot").textContent = "Merci" + (n ? " " + n : "") + ". Le port vous répondra au " + c + "."; if (/@/.test(c)) $("emballe-mot").textContent = "Merci" + (n ? " " + n : "") + ". Le port vous répondra à l’adresse " + c + "."; m.hidden = false; m.focus({ preventScroll: true });
    var r = m.getBoundingClientRect(), v = innerHeight; if (r.top < 70 || r.bottom > v) scrollTo(0, scrollY + r.top - Math.max(76, (v - r.height) * .4)); }

  /* pour filmer et contrôler : on tient l'horloge */
  window.PB = { film: function () { fige = true; }, tiens: function () { tenu = true; }, lache: function () { tenu = false; dernier = performance.now(); }, port: function () { return port; }, pret: function () { return pret; }, image: function (t, p, q, dt) { T = t; vu = 1; avance(dt || 0, p, q == null ? null : q); if (!H.classList.contains("vivant")) H.classList.add("vivant"); }, glisse: function (n, p, q) { var s = port.s, d = s.dessine; s.dessine = function () {}; for (var i = 1; i < n; i++) avance(1 / 60, p, q == null ? null : q); s.dessine = d; avance(1 / 60, p, q == null ? null : q); }, finDefil: finDefil, defil: function () { return defil; }, T: function () { return T; }, cale: function (v) { defil = v; } };
  demarre();
})();
