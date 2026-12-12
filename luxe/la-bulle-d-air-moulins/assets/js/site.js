/* La Bulle d'Air — maquette de démonstration.
   Vanilla + GSAP/Lenis du kit. Un seul moment de défilement : la bulle gonfle et devient la couleur. */
(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const range = (v, a, b) => clamp((v - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = (t) => 1 - (1 - t) ** 3;
  const smooth = (t) => t * t * (3 - 2 * t);
  const html = document.documentElement;

  STUDIO.ready(() => {
    const reduce = STUDIO.reduce;
    const mqLarge = matchMedia("(min-width: 900px)");
    const LARGE = mqLarge.matches;
    const PIN = LARGE && !reduce;
    const fin = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const lenis = window.__lenis;
    html.classList.toggle("is-pin", PIN);
    mqLarge.addEventListener("change", () => location.reload());
    ScrollTrigger.config({ ignoreMobileResize: true });

    /* ═════════ 01 + 02 : repères de la bulle ═════════ */
    const entree = $("#accueil"), pin = $(".entree__pin"), accueil = $(".accueil"), img = $(".accueil__img");
    const film = $(".accueil__film"), filmImg = $("img", film);
    const couleur = $("#couleur"), cImg = $(".couleur__img"), lisere = $(".lisere");
    const cLignes = $$(".couleur__titre .l > span"), cLegs = $$(".couleur__leg, .couleur__mention");
    const h1 = $(".tg"), pa = $(".tg__a"), pb = $(".tg__b"), ta = $(".tg__t", pa), tb = $(".tg__t", pb);
    const bande = $(".bande");
    const [BX, BY, BR] = entree.dataset.bulle.split(",").map((n) => parseFloat(n) / 100);
    const [VX, VY] = entree.dataset.vide.split(",").map((n) => parseFloat(n) / 100);
    let TG = parseFloat(entree.dataset.table) / 100, TD = TG;
    const Z0 = 1.4;                       // zoom de départ de l'image rouge
    const geo = { vw: 0, vh: 0, cx: 0, cy: 0, r: 0, R: 0, tg: 0, td: 0 };
    /* Trajectoire de la bulle dans la vidéo d'accueil, suivie image par image : [t (s), x / largeur, y / hauteur, r / hauteur] */
    const TRAJ = [[0,.6009,.609,.1731],[.25,.6009,.6076,.1731],[.5,.5994,.6034,.1731],[.75,.5986,.5993,.1731],[1,.5978,.5979,.1731],[1.25,.5962,.5937,.1731],[1.5,.5955,.5909,.1745],[1.75,.5939,.5882,.1745],[2,.5923,.5854,.1745],[2.25,.5908,.5826,.1745],[2.5,.5892,.5784,.1745],[2.75,.5876,.5757,.1745],[3,.5861,.5729,.1759],[3.25,.5845,.5715,.1759],[3.5,.583,.5701,.1759],[3.75,.5814,.5673,.1759],[4,.5806,.5659,.1759],[4.25,.5798,.5646,.1759],[4.5,.579,.5632,.1759],[4.75,.579,.5632,.1759],[5,.5783,.559,.1759],[5.25,.5783,.5576,.1759],[5.5,.5775,.5548,.1766],[5.75,.5775,.5548,.1766],[6,.5775,.5548,.1766],[6.25,.5767,.5548,.1766],[6.5,.5759,.5521,.1773],[6.75,.5751,.5521,.1773],[7,.5744,.5534,.1773],[7.25,.5744,.5534,.1773],[7.5,.5736,.5548,.1766],[7.75,.572,.5548,.1773],[8,.5712,.5548,.1773],[8.25,.5705,.5548,.1773],[8.5,.5697,.5548,.1773],[8.75,.5689,.5534,.1773],[9,.5681,.5521,.1773],[9.25,.5681,.5507,.1773],[9.5,.5681,.5493,.1773],[9.75,.5673,.5493,.1766],[10,.5673,.5465,.1766]];
    const video = $(".accueil__video");
    function bulleA(t) {
      const T = TRAJ[TRAJ.length - 1][0]; t = Math.max(0, Math.min(T, t || 0));
      let i = 0; while (i < TRAJ.length - 2 && TRAJ[i + 1][0] < t) i++;
      const a = TRAJ[i], b = TRAJ[i + 1], k = (t - a[0]) / (b[0] - a[0] || 1);
      return { x: lerp(a[1], b[1], k), y: lerp(a[2], b[2], k), r: lerp(a[3], b[3], k) };
    }
    const cur = video ? bulleA(0) : { x: 0, y: 0, r: 0 };
    let cadre = null;   // ox, oy, w, h : l'image (et la vidéo, même cadrage) dans l'accueil
    let rayon = 0, pScene = 0;

    /* L'arête de la table est lue dans l'image : les lettres du titre se posent dessus. */
    function lireTable() {
      try {
        const W = img.naturalWidth, H = img.naturalHeight;
        if (!W) return;
        const c = document.createElement("canvas"); c.width = 1; c.height = H;
        const x = c.getContext("2d", { willReadFrequently: true });
        const lire = (fx) => {
          x.drawImage(img, Math.round(W * fx), 0, 6, H, 0, 0, 1, H);
          const d = x.getImageData(0, 0, 1, H).data;
          const lum = (y) => d[y * 4] + d[y * 4 + 1] + d[y * 4 + 2];
          let best = 0, at = -1;
          for (let y = Math.round(H * .55); y < H * .88; y++) { const g = lum(y - 2) - lum(y + 2); if (g > best) { best = g; at = y; } }
          return best > 90 ? at / H : null;
        };
        const g = lire(.2), d = lire(.88);
        if (g && Math.abs(g - TG) < .05) TG = g;
        if (d && Math.abs(d - TD) < .05) TD = d;
      } catch (e) { /* repli : valeur de data-table */ }
    }

    function caler() {
      const W = img.naturalWidth || 2576, H = img.naturalHeight || 1449;
      const vw = accueil.clientWidth, vh = accueil.clientHeight;
      const s = Math.max(vw / W, vh / H), w = W * s, h = H * s;
      const ox = clamp((LARGE ? .575 : .5) * vw - BX * w, vw - w, 0), oy = (vh - h) / 2;
      img.style.objectPosition = `${ox}px ${oy}px`;
      cadre = { ox, oy, w, h };
      const bx = video ? cur.x : BX, by = video ? cur.y : BY, br = video ? cur.r : BR;
      const cx = ox + bx * w, cy = oy + by * h, r = br * h;
      Object.assign(geo, { vw, vh, cx, cy, r, tg: oy + TG * h, td: oy + TD * h, R: Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy)) + 4 });
      film.style.width = film.style.height = `${2 * r}px`;
      film.style.transform = `translate3d(${cx - r}px, ${cy - r}px, 0)`;
      Object.assign(filmImg.style, { width: `${w}px`, height: `${h}px`, left: `${ox - cx + r}px`, top: `${oy - cy + r}px`, transformOrigin: `${cx - ox}px ${cy - oy}px` });
      if (PIN) {
        const W2 = cImg.naturalWidth || 2576, H2 = cImg.naturalHeight || 1449, s2 = Math.max(vw / W2, vh / H2);
        const vx = (vw - W2 * s2) / 2 + VX * W2 * s2, vy = (vh - H2 * s2) / 2 + VY * H2 * s2;
        cImg.style.transformOrigin = `${(Z0 * vx - cx) / (Z0 - 1)}px ${(Z0 * vy - cy) / (Z0 - 1)}px`;
      }
      calerTitre();
    }

    /* Le nom se cale sur la bulle : « La Bulle » à gauche, « d'Air » à droite, pieds sur l'arête de la table. */
    function calerTitre() {
      if (!LARGE) return;
      const { vw, r } = geo, m = parseFloat(getComputedStyle(bande).left) || 40, gap = r * .2;
      const pts = video && cadre ? TRAJ : [[0, BX, BY, BR]];
      const gauche = Math.min(...pts.map((q) => cadre.ox + q[1] * cadre.w - q[3] * cadre.h));
      const droite = Math.max(...pts.map((q) => cadre.ox + q[1] * cadre.w + q[3] * cadre.h));
      h1.style.fontSize = "100px";
      const wa = ta.offsetWidth, wb = tb.offsetWidth;
      const fs = Math.min(clamp(vw * .105, 64, 192), ((gauche - gap - m) / wa) * 100, ((vw - droite - gap - m) / wb) * 100);
      h1.style.fontSize = `${fs}px`;
      const bl = $(".sonde", ta).getBoundingClientRect().top - ta.getBoundingClientRect().top;
      pa.style.setProperty("--bl", `${bl}px`); pb.style.setProperty("--bl", `${bl}px`);
      pa.style.right = `${vw - (gauche - gap) - fs * .03}px`; pa.style.top = `${geo.tg + 2 - bl}px`;
      pb.style.left = `${droite + gap}px`; pb.style.top = `${geo.td + 2 - bl}px`;
    }

    /* ═════════ La scène : la bulle gonfle (ordinateur, épinglée 220 vh) ═════════
       0.00–0.15  le nom s'écarte, les légendes s'effacent
       0.10–0.25  le rouge monte dans le contour exact de la bulle
       0.25–0.78  le cercle gonfle jusqu'aux coins ; dedans, l'image dézoome de 1,4 à 1
       0.78–0.94  « Une couleur à la fois. » monte, la légende suit ; puis on tient */
    const B = { titre: [0, .15], rouge: [.1, .25], gonfle: [.25, .7], phrase: [.64, .8] };
    function suivreVideo(arreter) {
      if (!video) return;
      if (arreter) {
        if (!video.paused) { video.pause(); }
        const b = bulleA(video.currentTime);
        if (b.x !== cur.x || b.y !== cur.y) { Object.assign(cur, b); majBulle(); }
      } else if (video.paused && !video.ended) video.play().catch(() => {});
    }
    function majBulle() {
      if (!cadre) return;
      const { ox, oy, w, h } = cadre, { vw, vh } = geo;
      geo.cx = ox + cur.x * w; geo.cy = oy + cur.y * h; geo.r = cur.r * h;
      geo.R = Math.hypot(Math.max(geo.cx, vw - geo.cx), Math.max(geo.cy, vh - geo.cy)) + 4;
      if (PIN) {
        const W2 = cImg.naturalWidth || 2576, H2 = cImg.naturalHeight || 1449, s2 = Math.max(vw / W2, vh / H2);
        const vx = (vw - W2 * s2) / 2 + VX * W2 * s2, vy = (vh - H2 * s2) / 2 + VY * H2 * s2;
        cImg.style.transformOrigin = `${(Z0 * vx - geo.cx) / (Z0 - 1)}px ${(Z0 * vy - geo.cy) / (Z0 - 1)}px`;
      }
    }
    function rendre(p) {
      pScene = p;
      suivreVideo(p > .002);
      const { cx, cy, r, vw } = geo;
      const kT = smooth(range(p, B.titre[0], B.titre[1]));
      const kR = range(p, B.rouge[0], B.rouge[1]);
      const kG = range(p, B.gonfle[0], B.gonfle[1]);
      const R = r + (geo.R - r) * Math.pow(kG, 1.45);
      couleur.style.opacity = kR.toFixed(3);
      couleur.style.pointerEvents = kR > .5 ? "auto" : "none";
      couleur.style.clipPath = `circle(${R.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
      cImg.style.transform = `scale(${(1 + (Z0 - 1) * (1 - Math.min(1, kG / .7)) ** 2).toFixed(4)})`;
      const pousse = kT * vw * .03 + (R - r);
      pa.style.transform = `translate3d(${(-pousse).toFixed(1)}px,0,0)`;
      pb.style.transform = `translate3d(${pousse.toFixed(1)}px,0,0)`;
      bande.style.opacity = (1 - kT).toFixed(3);
      bande.style.transform = `translate3d(0,${(-kT * 14).toFixed(1)}px,0)`;
      film.style.opacity = (1 - kR).toFixed(3);
      const kL = kR * (1 - range(p, .5, .76));
      lisere.style.opacity = kL.toFixed(3);
      if (kL > 0) { lisere.style.width = lisere.style.height = `${(2 * R).toFixed(1)}px`; lisere.style.transform = `translate3d(${(cx - R).toFixed(1)}px,${(cy - R).toFixed(1)}px,0)`; }
      cLignes.forEach((l, i) => { const k = easeOut(range(p, B.phrase[0] + i * .03, B.phrase[0] + .12 + i * .03)); l.style.transform = `translate3d(0,${((1 - k) * 112).toFixed(2)}%,0)`; });
      const kLeg = range(p, B.phrase[0] + .04, B.phrase[1]).toFixed(3);
      cLegs.forEach((l) => { l.style.opacity = kLeg; });
      rayon = kR > .5 ? R : 0;
    }


    caler();
    if (PIN) {
      ScrollTrigger.create({ trigger: entree, start: "top top", end: "bottom bottom", onUpdate: (s) => rendre(s.progress), onRefresh: (s) => rendre(s.progress) });
      rendre(0);
    } else if (!reduce) {
      /* Téléphone : pas d'épinglage. La même ouverture se joue une fois, depuis la bulle restée au-dessus. */
      const st = { k: 0 };
      const dessiner = () => {
        if (video && st.k < 1) { Object.assign(cur, bulleA(video.currentTime)); majBulle(); }
        const oy = geo.cy - geo.vh, R0 = -oy - 2, R1 = Math.hypot(Math.max(geo.cx, geo.vw - geo.cx), couleur.clientHeight - oy) + 4;
        couleur.style.clipPath = st.k >= 1 ? "none" : `circle(${lerp(R0, R1, st.k).toFixed(1)}px at ${geo.cx.toFixed(1)}px ${oy.toFixed(1)}px)`;
      };
      dessiner();
      gsap.timeline({ scrollTrigger: { trigger: couleur, start: "top 74%", once: true } })
        .to(st, { k: 1, duration: 1.6, ease: "studioInOut", onUpdate: dessiner }, 0)
        .from(cImg, { scale: 1.3, duration: 2.4 }, 0)
        .from(cLignes, { yPercent: 112, duration: 1.2, stagger: .08 }, .75)
        .from(cLegs, { autoAlpha: 0, duration: 1, stagger: .15 }, 1);
      ScrollTrigger.addEventListener("refresh", dessiner);
    }
    ScrollTrigger.addEventListener("refreshInit", caler);
    const recaler = () => { lireTable(); caler(); if (PIN) rendre(pScene); };
    if (img.complete && img.naturalWidth) recaler(); else img.addEventListener("load", recaler, { once: true });
    cImg.addEventListener("load", () => { caler(); if (PIN) rendre(pScene); }, { once: true });

    /* ═════════ 00 Préambule, puis entrée de l'accueil ═════════ */
    function souffle(el, poids, duree, delai, st) {
      const f = { w: 100, s: 0 };
      const poser = () => { el.style.fontVariationSettings = `"opsz" 144, "wght" ${f.w.toFixed(1)}, "SOFT" ${f.s.toFixed(1)}, "WONK" 0`; };
      return gsap.to(f, { w: poids, s: 100, duration: duree, delay: delai || 0, ease: "studio", scrollTrigger: st, onStart: poser, onUpdate: poser, onComplete: () => { el.style.fontVariationSettings = ""; } });
    }
    const pre = $(".preambule");
    if (reduce || window.scrollY > 40) {
      pre && pre.remove();
    } else {
      const anneau = $(".preambule__anneau"), mot = $(".preambule__mot");
      gsap.set(anneau, { x: geo.cx - 5, y: geo.vh + 30, width: 10, height: 10 });
      gsap.timeline()
        .from(mot, { autoAlpha: 0, duration: .4 }, 0)
        .to(anneau, { x: () => geo.cx - geo.r, y: () => geo.cy - geo.r, width: () => 2 * geo.r, height: () => 2 * geo.r, duration: 1.25, ease: "studioInOut" }, .05)
        .to(pre, { backgroundColor: "rgba(245,243,238,0)", duration: .9, ease: "power2.out" }, 1)
        .to(mot, { autoAlpha: 0, duration: .4 }, 1)
        .to(anneau, { autoAlpha: 0, duration: .8 }, 1.4)
        .add(() => pre.remove(), 2.3);
      const d0 = 1.1;
      gsap.from(img, { scale: 1.05, duration: 2.8, delay: d0 - .2 });
      gsap.from([ta, tb], { yPercent: 104, duration: 1.4, stagger: .1, delay: d0 });
      souffle(h1, LARGE ? 150 : 200, 2.2, d0);
      gsap.from($$(".tg__r"), { autoAlpha: 0, duration: 1.6, delay: d0 + .9 });
      gsap.from($$(".bande .leg"), { autoAlpha: 0, y: 14, duration: 1, stagger: .08, delay: d0 + .55 });
      gsap.from($$(".barre [data-nav]"), { autoAlpha: 0, duration: 1, stagger: .05, delay: d0 + .35, clearProps: "opacity,visibility" });
    }

    /* ═════════ Barre : chaque élément change de ton quand le bord du cercle le dépasse ═════════ */
    const navs = $$("[data-nav]"), zones = $$("main [data-ton], footer[data-ton]");
    let menuOuvert = false;
    function ton(x, y) {
      if (PIN) {
        const rc = pin.getBoundingClientRect();
        if (y >= rc.top && y < rc.bottom) return rayon > 0 && Math.hypot(x - geo.cx, y - rc.top - geo.cy) < rayon ? "sombre" : "clair";
      }
      for (const z of zones) {
        const rc = z.getBoundingClientRect();
        if (y >= rc.top && y < rc.bottom) return z === accueil && y - rc.top > geo.tg ? "sombre" : z.dataset.ton;   // le granit de l'accueil est sombre
      }
      return "clair";
    }
    function majTon() {
      html.classList.toggle("hors-accueil", window.scrollY > entree.offsetTop + entree.offsetHeight - innerHeight * .45);
      if (menuOuvert) return;
      navs.forEach((n) => { const rc = n.getBoundingClientRect(); n.classList.toggle("sur-sombre", ton(rc.left + rc.width / 2, rc.top + rc.height / 2) === "sombre"); });
    }
    ScrollTrigger.create({ start: 0, end: "max", onUpdate: majTon, onRefresh: majTon });
    majTon();

    /* ═════════ Déplacements ═════════ */
    function aller(cible, immediat) {
      const y = typeof cible === "number" ? cible : cible.getBoundingClientRect().top + window.scrollY;
      if (lenis) lenis.scrollTo(y, immediat ? { immediate: true, force: true } : { duration: 1.8, force: true });
      else window.scrollTo(0, y);
      if (immediat) ScrollTrigger.update();
    }

    /* ═════════ Menu plein écran : un cercle Granit part du bouton ═════════ */
    const menu = $("#menu"), bMenu = $(".barre__menu"), bMot = $(".barre__menu-mot"), main = $("main"), pied = $(".pied"), dock = $(".dock");
    const mLiens = $$(".menu__m > span", menu), mInfos = $$(".menu__infos p", menu);
    const origine = () => { const rc = $(".barre__menu-o").getBoundingClientRect(); const x = rc.left + rc.width / 2, y = rc.top + rc.height / 2; return { x, y, R: Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 6 }; };
    function ouvrirMenu() {
      const o = origine();
      menuOuvert = true; menu.hidden = false; html.classList.add("menu-ouvert");
      bMenu.setAttribute("aria-expanded", "true"); bMot.textContent = "Fermer";
      navs.forEach((n) => n.classList.add("sur-sombre"));
      lenis && lenis.stop(); main.inert = true; pied.inert = true; dock.inert = true;
      gsap.killTweensOf([menu, mLiens, mInfos]);
      gsap.fromTo(menu, { clipPath: `circle(0px at ${o.x}px ${o.y}px)` }, { clipPath: `circle(${o.R}px at ${o.x}px ${o.y}px)`, duration: 1.1, ease: "studioInOut" });
      gsap.fromTo(mLiens, { yPercent: 112 }, { yPercent: 0, duration: 1.1, stagger: .06, delay: .3 });
      gsap.fromTo(mInfos, { autoAlpha: 0 }, { autoAlpha: 1, duration: .9, stagger: .06, delay: .7 });
    }
    function fermerMenu(apres) {
      const o = origine();
      bMenu.setAttribute("aria-expanded", "false"); bMot.textContent = "Menu";
      lenis && lenis.start(); main.inert = false; pied.inert = false; dock.inert = false;
      if (apres) apres();
      gsap.killTweensOf(menu);
      gsap.to(menu, { clipPath: `circle(0px at ${o.x}px ${o.y}px)`, duration: .9, ease: "studioInOut", onComplete: () => { menu.hidden = true; } });
      menuOuvert = false; html.classList.remove("menu-ouvert"); majTon();
    }
    bMenu.addEventListener("click", () => (menuOuvert ? fermerMenu() : ouvrirMenu()));
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && menuOuvert) { fermerMenu(); bMenu.focus(); } });

    $$('a[href^="#"]:not(.evitement)').forEach((a) => a.addEventListener("click", (e) => {
      const id = a.getAttribute("href"), cible = id.length > 1 && $(id);
      if (!cible) return;
      e.preventDefault();
      if (a.closest("#menu")) fermerMenu(() => aller(cible, true));
      else aller(id === "#accueil" ? 0 : cible);
    }));

    /* ═════════ Titres : lignes masquées qui montent, la lettre prend son souffle ═════════ */
    if (!reduce) {
      $$("[data-titre]").forEach((el) => {
        const st = { trigger: el.dataset.sur ? $(el.dataset.sur) : el, start: el.dataset.debut || "top 88%", once: true };
        SplitText.create(el, { type: "lines", mask: "lines", linesClass: "ligne", autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, { yPercent: 110, duration: 1.2, stagger: .08, scrollTrigger: st }) });
        souffle(el, 200, 1.8, 0, st);
      });

      /* 03 : le manifeste se teinte mot à mot */
      const man = $("[data-teinte]");
      if (man) {
        const sp = SplitText.create(man, { type: "words", wordsClass: "mot" });
        gsap.set(sp.words, { color: "rgba(29,32,34,.15)" });
        gsap.to(sp.words, { color: (i, w) => (w.closest("em") ? "#8A1F45" : "#1D2022"), duration: 1, ease: "none", stagger: .45,
          scrollTrigger: { trigger: man, start: "top 80%", end: "bottom 52%", scrub: true } });
      }

      /* filets tracés de gauche à droite */
      $$("[data-filet]").forEach((f) => gsap.from(f, { scaleX: 0, duration: 1.5, ease: "studioInOut", scrollTrigger: { trigger: f, start: "top 94%", once: true } }));
      $$(".plat").forEach((li, i) => gsap.from($$(":scope > :not(.filet)", li), { autoAlpha: 0, y: 26, duration: 1.2, delay: i * .09, scrollTrigger: { trigger: ".plats", start: "top 84%", once: true } }));
      gsap.from($$(".val .trait"), { scaleX: 0, duration: 1.4, ease: "studioInOut", stagger: .14, scrollTrigger: { trigger: ".resa__phrase", start: "top 82%", once: true } });
      if ($(".pied__mot")) gsap.from(".pied__mot span", { yPercent: 100, duration: 1.8, scrollTrigger: { trigger: ".pied__mot", start: "top 98%", once: true } });

      /* 07 : le soir tombe */
      gsap.fromTo(".reserver", { backgroundColor: "#F5F3EE" }, { backgroundColor: "#1D2022", ease: "none", scrollTrigger: { trigger: ".reserver", start: "top bottom", end: "top 58%", scrub: true } });

      /* 06 : la terrasse arrive dans un cercle qui gonfle */
      const dehors = $("#dehors"), dCadre = $(".dehors__cadre"), dImg = $("img", dCadre);
      const ouvrirDehors = (k) => {
        const w = dehors.clientWidth, h = dehors.clientHeight;
        dCadre.style.clipPath = k >= 1 ? "none" : `circle(${lerp(Math.min(w, h) * .3, Math.hypot(w, h) + 4, k).toFixed(1)}px at 50% ${lerp(18, 50, k).toFixed(1)}%)`;
        dImg.style.transform = `scale(${(1.22 - .22 * k).toFixed(4)})`;
      };
      ScrollTrigger.create({ trigger: dehors, start: "top 98%", end: "top 35%", onUpdate: (s) => ouvrirDehors(smooth(s.progress)), onRefresh: (s) => ouvrirDehors(smooth(s.progress)) });
      gsap.from(".dehors__texte .num, .dehors__legende", { autoAlpha: 0, duration: 1.2, scrollTrigger: { trigger: dehors, start: "top 22%", once: true } });
    }

    /* ═════════ 04 : aperçu rond qui suit le curseur ═════════ */
    const ap = $(".apercu");
    if (ap && fin && !reduce) {
      const ax = gsap.quickTo(ap, "x", { duration: .5, ease: "power3" }), ay = gsap.quickTo(ap, "y", { duration: .5, ease: "power3" });
      gsap.set(ap, { scale: 0, x: innerWidth / 2, y: innerHeight / 2 });
      $(".plats").addEventListener("pointermove", (e) => { ax(e.clientX + 40); ay(e.clientY - 200); });
      $$(".plat").forEach((li) => {
        const src = li.dataset.img; if (!src) return;
        const im = new Image(); let pret = false;
        im.onload = () => { pret = true; }; im.src = src;   // pas d'image réelle du plat : pas d'aperçu
        li.addEventListener("pointerenter", () => { if (!pret) return; ap.style.backgroundImage = `url("${src}")`; gsap.to(ap, { scale: 1, duration: .6, overwrite: "auto" }); });
        li.addEventListener("pointerleave", () => gsap.to(ap, { scale: 0, duration: .45, overwrite: "auto" }));
      });
    }

    /* ═════════ 05 : la matière, piste horizontale (ordinateur) ═════════ */
    const matiere = $("#matiere"), piste = $(".matiere__piste"), jauge = $(".matiere__jauge span");
    const cadres = $$(".m-cadre img"), chiffres = $$(".m-chiffre__n");
    const compter = (el) => {
      if (el._fait) return; el._fait = true;
      el.style.minWidth = el.offsetWidth + "px";   // largeur figée : le compteur ne pousse plus les images
      if (reduce) return;
      const o = { v: 0 }, n = +el.dataset.compte;
      gsap.to(o, { v: n, duration: 1.6, ease: "power2.out", onUpdate: () => { el.textContent = Math.round(o.v); } });
    };
    if (PIN) {
      let voyage = 0;
      const mesurer = () => { voyage = Math.max(0, piste.scrollWidth - innerWidth); matiere.style.height = `${Math.round(innerHeight + voyage * .62)}px`; };   // 1 px défilé = 1,6 px de piste
      const rouler = (p) => {
        piste.style.transform = `translate3d(${(-p * voyage).toFixed(1)}px,0,0)`;
        const vw = innerWidth, rects = cadres.map((c) => c.parentElement.getBoundingClientRect()), rn = chiffres.map((c) => c.getBoundingClientRect());
        rects.forEach((rc, i) => { cadres[i].style.transform = `translate3d(${(((rc.left + rc.width / 2 - vw / 2) / vw) * -52).toFixed(1)}px,0,0) scale(1.16)`; });
        rn.forEach((rc, i) => { if (rc.left < vw * .9 && rc.right > 0 && rc.top < innerHeight && rc.bottom > 0) compter(chiffres[i]); });
        jauge.style.transform = `scaleX(${p.toFixed(4)})`;
      };
      mesurer();
      ScrollTrigger.addEventListener("refreshInit", mesurer);
      ScrollTrigger.create({ trigger: matiere, start: "top top", end: "bottom bottom", onUpdate: (s) => rouler(s.progress), onRefresh: (s) => rouler(s.progress) });
    } else {
      ScrollTrigger.create({ trigger: ".m-rail", start: "top 80%", once: true, onEnter: () => chiffres.forEach(compter) });
    }

    /* ═════════ 07 : la phrase-formulaire ═════════ */
    const form = $("#resa"), cadran = $(".cadran"), noteEl = $("[data-note]"), noteTxt = noteEl.textContent;
    const selC = $("#f-couverts"), selJ = $("#f-jour"), selS = $("#f-service"), fNom = $("#f-nom"), fTel = $("#f-tel");
    const JOURS = [];
    { const d = new Date(); d.setHours(12, 0, 0, 0); while (JOURS.length < 10) { d.setDate(d.getDate() + 1); if (d.getDay() >= 2) JOURS.push(new Date(d)); } }
    const fLong = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });
    const fJour = new Intl.DateTimeFormat("fr-FR", { weekday: "short" }), fMois = new Intl.DateTimeFormat("fr-FR", { month: "long" });
    const libelle = (d) => fLong.format(d).replace(/ 1 /, " 1er ");
    const etat = { couverts: 2, jour: 0, service: "diner" };
    const libService = () => (etat.service === "diner" ? "au dîner" : "au déjeuner");
    selJ.innerHTML = JOURS.map((d, i) => `<option value="${i}">${libelle(d)}</option>`).join("");
    function maj() {
      $('[data-val="couverts"]').textContent = etat.couverts;
      $('[data-val="jour"]').textContent = libelle(JOURS[etat.jour]);
      $('[data-val="service"]').textContent = libService();
      selC.value = etat.couverts; selJ.value = etat.jour; selS.value = etat.service;
    }
    maj();
    selC.addEventListener("change", () => { etat.couverts = +selC.value; maj(); });
    selJ.addEventListener("change", () => { etat.jour = +selJ.value; maj(); });
    selS.addEventListener("change", () => { etat.service = selS.value; maj(); });

    /* chaque valeur ouvre ses choix dans un rond */
    let actif = null;
    function fermerCadran(sansFocus) {
      if (!actif) return;
      const b = actif; actif = null;
      b.setAttribute("aria-expanded", "false"); cadran.hidden = true;
      if (!sansFocus) b.focus({ preventScroll: true });
    }
    function ouvrirCadran(btn) {
      fermerCadran(true);
      const champ = btn.dataset.champ;
      actif = btn; btn.setAttribute("aria-expanded", "true");
      cadran.innerHTML = ""; cadran.hidden = false;
      cadran.setAttribute("aria-label", { couverts: "Nombre de couverts", jour: "Jour", service: "Service" }[champ]);
      const S = cadran.offsetWidth, rr = S / 2 - 40;
      const centre = document.createElement("div"); centre.className = "cadran__c";
      const bouton = (parent, cls, contenu, on, choisir) => {
        const b = document.createElement("button"); b.type = "button"; b.className = cls; b.innerHTML = contenu; b.setAttribute("aria-pressed", on ? "true" : "false");
        b.addEventListener("click", () => { choisir(); maj(); fermerCadran(); });
        parent.appendChild(b); return b;
      };
      const poser = (b, i, n) => { const a = -Math.PI / 2 + (i / n) * 2 * Math.PI; b.style.transform = `translate(${(Math.cos(a) * rr).toFixed(1)}px, ${(Math.sin(a) * rr).toFixed(1)}px)`; };
      if (champ === "couverts") {
        for (let n = 1; n <= 8; n++) poser(bouton(cadran, "cadran__o", n, etat.couverts === n, () => { etat.couverts = n; }), n - 1, 8);
        centre.innerHTML = '<span class="legende">Couverts</span><a href="tel:+33470342461">9 et plus : appeler</a>';
      } else if (champ === "jour") {
        JOURS.forEach((d, i) => poser(bouton(cadran, "cadran__o", `<small>${fJour.format(d)}</small>${d.getDate()}`, etat.jour === i, () => { etat.jour = i; }), i, JOURS.length));
        const m0 = fMois.format(JOURS[0]), m1 = fMois.format(JOURS[JOURS.length - 1]);
        centre.innerHTML = `<span class="legende">${m0 === m1 ? m0 : m0 + "<br>" + m1}</span>`;
      } else {
        bouton(centre, "cadran__s", "au déjeuner<small>12 h – 13 h 45</small>", etat.service === "dejeuner", () => { etat.service = "dejeuner"; });
        bouton(centre, "cadran__s", "au dîner<small>20 h – 21 h 45</small>", etat.service === "diner", () => { etat.service = "diner"; });
      }
      cadran.appendChild(centre);
      const rb = btn.getBoundingClientRect(), rf = form.getBoundingClientRect();
      cadran.style.left = `${clamp(rb.left + rb.width / 2 - rf.left - S / 2, -20, Math.max(-20, rf.width - S))}px`;
      cadran.style.top = `${rb.top + rb.height / 2 - rf.top - S / 2}px`;
      gsap.fromTo(cadran, { scale: .3, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: .6, ease: "studio" });
      (cadran.querySelector('[aria-pressed="true"]') || cadran.querySelector("button")).focus({ preventScroll: true });
    }
    $$(".val").forEach((b) => b.addEventListener("click", () => (b === actif ? fermerCadran() : ouvrirCadran(b))));
    document.addEventListener("pointerdown", (e) => { if (actif && !e.target.closest(".cadran, .val")) fermerCadran(true); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && actif) fermerCadran(); });

    /* à l'envoi, le bouton gonfle en cercle plein écran : « C'est noté. » (rien n'est envoyé) */
    const note = $(".note"), bEnvoi = $(".resa .envoi"), bFermer = $("[data-fermer-note]");
    let oNote = null;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const nom = fNom.value.trim(), tel = fTel.value.replace(/\D/g, "");
      if (!nom || tel.length < 8) {
        noteEl.textContent = !nom ? "Il manque votre nom." : "Il manque un numéro où vous rappeler.";
        noteEl.classList.add("alerte"); (!nom ? fNom : fTel).focus(); return;
      }
      noteEl.textContent = noteTxt; noteEl.classList.remove("alerte");
      $("[data-recap]").textContent = `Une table pour ${etat.couverts}, ${libelle(JOURS[etat.jour])}, ${libService()}, au nom de ${nom}.`;
      const rc = bEnvoi.getBoundingClientRect(), x = rc.left + rc.width / 2, y = rc.top + rc.height / 2;
      oNote = { x, y, R: Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 6 };
      note.hidden = false; lenis && lenis.stop(); main.inert = true;
      gsap.fromTo(note, { clipPath: `circle(${rc.height / 2}px at ${x}px ${y}px)` }, { clipPath: `circle(${oNote.R}px at ${x}px ${y}px)`, duration: 1.4, ease: "studioInOut" });
      gsap.fromTo($$(".note__in > *"), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 1.1, stagger: .08, delay: .55 });
      bFermer.focus({ preventScroll: true });
    });
    bFermer.addEventListener("click", () => {
      main.inert = false; lenis && lenis.start();
      gsap.to(note, { clipPath: `circle(0px at ${oNote.x}px ${oNote.y}px)`, duration: 1, ease: "studioInOut", onComplete: () => { note.hidden = true; bEnvoi.focus({ preventScroll: true }); } });
    });

    /* ═════════ Heure de Moulins et état du service (horaires à confirmer) ═════════ */
    const elH = $("[data-heure]"), elE = $("[data-etat]"), legH = $(".leg--heure");
    const fH = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Paris", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
    function heure() {
      const o = {}; fH.formatToParts(new Date()).forEach((p) => { o[p.type] = p.value; });
      const j = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(o.weekday), t = +o.hour * 60 + +o.minute;
      const ouvert = j >= 2;
      let e, sert = false;
      if (!ouvert) e = j === 1 ? "On respire jusqu’à demain midi" : "On respire jusqu’à mardi midi";
      else if (t < 720) e = "Premier service à midi";
      else if (t <= 825) { e = "On sert jusqu’à 13 h 45"; sert = true; }
      else if (t < 1200) e = "Prochain service à 20 h";
      else if (t <= 1305) { e = "On sert jusqu’à 21 h 45"; sert = true; }
      else e = j === 6 ? "On respire jusqu’à mardi midi" : "À demain midi";
      elH.textContent = `Moulins, ${+o.hour} h ${o.minute}`; elE.textContent = e; legH.classList.toggle("sert", sert);
      $$(".semaine li").forEach((li, i) => li.classList.toggle("auj", (i + 1) % 7 === j));
    }
    try { heure(); setInterval(heure, 30000); } catch (e) { /* le texte statique reste */ }

    /* ═════════ Curseur : un anneau qui gonfle avec un mot ; bouton Réserver magnétique ═════════ */
    if (fin && !reduce) {
      const cur = $(".curseur"), mot = $(".curseur__mot");
      const qx = gsap.quickTo(cur, "x", { duration: .35, ease: "power3" }), qy = gsap.quickTo(cur, "y", { duration: .35, ease: "power3" });
      window.addEventListener("pointermove", (e) => {
        qx(e.clientX); qy(e.clientY); cur.classList.add("est-la");
        const el = e.target instanceof Element ? e.target : null, c = el && el.closest("[data-curseur]"), z = el && el.closest("[data-ton]");
        cur.classList.toggle("est-actif", !!c); if (c) mot.textContent = c.dataset.curseur;
        cur.classList.toggle("sur-sombre", (z ? z.dataset.ton : ton(e.clientX, e.clientY)) === "sombre" || menuOuvert);
      }, { passive: true });
      document.addEventListener("pointerleave", () => cur.classList.remove("est-la"));
      const br = $(".btn-rond");
      br.addEventListener("pointermove", (e) => { const rc = br.getBoundingClientRect(); gsap.to(br, { x: (e.clientX - rc.left - rc.width / 2) * .35, y: (e.clientY - rc.top - rc.height / 2) * .35, duration: .6 }); });
      br.addEventListener("pointerleave", () => gsap.to(br, { x: 0, y: 0, duration: 1.2, ease: "elastic.out(1,.45)" }));
    }
  });
})();

/* Barre opaque : passé l'accueil sur grand écran, dès le premier défilement sur téléphone (corrections à la main) */
(() => {
  const h = document.documentElement, tel = matchMedia("(max-width: 899px)");
  const maj = () => h.classList.toggle("barre-pleine", tel.matches ? scrollY > 40 : h.classList.contains("hors-accueil"));
  addEventListener("scroll", maj, { passive: true }); addEventListener("resize", maj);
  new MutationObserver(maj).observe(h, { attributes: true, attributeFilter: ["class"] }); maj();
})();

/* Pied : « La Bulle d'Air » en entier, ajusté à la largeur de la grille */
(() => {
  const p = document.querySelector(".pied__mot"), sp = p && p.querySelector("span");
  if (!sp) return;
  const ajuster = () => { p.style.fontSize = "100px"; const dispo = p.clientWidth - parseFloat(getComputedStyle(p).paddingLeft) - parseFloat(getComputedStyle(p).paddingRight); p.style.fontSize = Math.floor(100 * dispo / sp.scrollWidth * .99) + "px"; };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(ajuster); addEventListener("resize", ajuster);
})();

/* Vidéo d'accueil : pas de boucle (la bulle sauterait). Elle ralentit sur la fin et se pose sur la dernière image. */
(() => {
  const v = document.querySelector(".accueil__video"); if (!v) return;
  v.addEventListener("timeupdate", () => { const d = v.duration; if (!d) return; const reste = d - v.currentTime; v.playbackRate = reste < 2.5 ? Math.max(.15, reste / 2.5) : 1; });
})();
/* Téléphone : vignettes des plats chargées à l'approche ; barre Réserver/Appeler masquée sur le formulaire */
(() => {
  const vs = document.querySelectorAll(".plat__vignette");
  if (vs.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting && getComputedStyle(e.target).display !== "none") { e.target.style.backgroundImage = `url("${e.target.dataset.fond}")`; io.unobserve(e.target); } }), { rootMargin: "300px" });
    vs.forEach((v) => io.observe(v));
  }
  const dock = document.querySelector(".dock"), resa = document.querySelector("#reserver");
  if (dock && resa && "IntersectionObserver" in window) new IntersectionObserver(([e]) => dock.classList.toggle("dock--cache", e.isIntersecting), { threshold: .05 }).observe(resa);
})();
