/* Le moteur : une seule carte graphique cachée, recopiée dans la toile de chaque scène visible.
   Il s'arrête tout seul quand rien ne bouge, et baisse la finesse si l'appareil peine vraiment. */
(function () {
  "use strict";
  const E = window.ECR;
  const doc = document.documentElement;
  const moins = matchMedia("(prefers-reduced-motion: reduce)");

  const MO = (E.moteur = {
    scenes: [],
    gl: null,
    calme: moins.matches, // « Arrête ton cirque » : plus rien ne bouge
    budget: 2.7e6, // points dessinés au plus par image
    tenu: false, // l'horloge est tenue à la main (film, contrôles)
    temps: 0,
    vers: 0, // change quand la carte graphique a été reprise
    base: "",
  });

  let avant = 0, tourne = 0;
  const lents = [];

  MO.prepare = function () {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    let gl = null;
    try {
      gl = c.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    } catch (e) {}
    if (!gl) return false;
    MO.toile = c;
    MO.gl = gl;
    c.addEventListener("webglcontextlost", (e) => {
      e.preventDefault(); // la carte peut revenir ; en attendant, chaque toile garde sa dernière image
      MO.perdu = true;
      MO.vers++;
      E.images = null;
      for (const s of MO.scenes) {
        s.pret = false;
        s.enCours = null;
      }
      MO.attente = setTimeout(async () => {
        await MO.secours();
        if (MO.perdu) garde(() => MO.scenes.forEach(fige));
      }, 4000);
    });
    c.addEventListener("webglcontextrestored", async () => {
      clearTimeout(MO.attente);
      MO.perdu = false;
      await prepare(MO.scenes[0]); // les autres se servent de ses nuanceurs
      await Promise.all(MO.scenes.map((s) => s.proche && prepare(s))); // celles que l'on voit, avant de retirer leur image fixe
      if (MO.perdu) return;
      garde(() => MO.scenes.forEach((s) => !s.rate && bloc(s).classList.remove("secours")));
      MO.reveille();
    });
    return true;
  };
  const bloc = (s) => s.toile.closest(".scene");
  /* l'image fixe est sous la toile : on vide la toile, et les textes reprennent leur place */
  function fige(s) {
    s.toile.width = s.toile.height = 1;
    s.w = s.h = 0;
    if (s.range) s.range();
    bloc(s).classList.add("secours");
  }
  /* où l'on en est : le bloc qui passe à 40 % de l'écran, et la part déjà lue */
  const PART = 0.4;
  function repere() {
    const x = document.elementFromPoint(innerWidth / 2, innerHeight * PART), b = x && x.closest(".venir,.combien,.histoire-haut,.dates,.pourtous-toile,.pourtous-texte,section,footer");
    if (!b) return null;
    const r = b.getBoundingClientRect(), colle = b.querySelector(".colle") && r.height > innerHeight * 1.2;
    return { b, colle, f: colle ? -r.top / (r.height - innerHeight) : (innerHeight * PART - r.top) / r.height };
  }
  function remet(o) {
    if (!o) return;
    const r = o.b.getBoundingClientRect(), d = o.colle && r.height > innerHeight * 1.2 ? o.f * (r.height - innerHeight) : o.f * r.height - innerHeight * PART;
    scrollTo({ top: scrollY + r.top + d, behavior: "instant" });
  }
  /* la page change de hauteur, et l'on reste sur la même partie */
  function garde(change) {
    const o = repere();
    change();
    remet(o);
  }
  /* une scène ne peut pas se dessiner : son image fixe la remplace */
  let feuille = null;
  MO.secours = function (...qui) {
    feuille =
      feuille ||
      new Promise((ok) => {
        const dans = /<style>([^]*)<\/style>/.exec((document.querySelector("head noscript") || {}).textContent);
        const l = document.createElement(dans ? "style" : "link");
        l.onload = l.onerror = ok;
        if (dans) l.textContent = dans[1]; // la page tient en un seul fichier
        else {
          l.rel = "stylesheet";
          l.href = MO.base + "css/secours.css";
        }
        document.head.append(l);
      });
    return feuille.then(() => qui.forEach(fige));
  };

  /* une scène : { toile, charge(gl) -> promesse, mesure(), avance(dt), peint(gl, l, h), bouge, sale } */
  MO.ajoute = function (s) {
    s.ctx = s.toile.getContext("2d");
    s.vue = false;
    s.sale = true;
    s.pret = false;
    MO.scenes.push(s);
    proche.observe(s.toile);
    visible.observe(s.toile);
    return s;
  };
  function prepare(s) {
    if (s.enCours || !MO.gl || MO.perdu) return s.enCours;
    const vers = MO.vers;
    s.enCours = Promise.resolve(s.charge(MO.gl))
      .then(async () => {
        for (const p of s.programmes || []) {
          while (!p.pret()) await new Promise((r) => setTimeout(r, 30));
          if (!p.verifie()) throw new Error("nuanceur refusé");
        }
        if (vers !== MO.vers) return;
        s.pret = true;
        s.sale = true;
        if (s.arrive && !s.arrivee) {
          s.arrivee = true;
          s.arrive();
        }
        dabord(s);
        MO.reveille();
      })
      .catch((e) => {
        if (vers !== MO.vers || MO.gl.isContextLost()) return; // la carte est partie en route : on recommencera
        s.rate = true;
        MO.secours(s);
        if (s.echoue) s.echoue(e);
        console.warn("scène", s.nom, e);
      });
    return s.enCours;
  }
  MO.prepareScene = prepare;
  /* root: document, car dans un cadre d'un autre domaine le navigateur ignore sinon les marges */
  const guette = (f, marge) => {
    try {
      return new IntersectionObserver(f, { root: document, rootMargin: marge });
    } catch (e) {
      return new IntersectionObserver(f, { rootMargin: marge });
    }
  };
  const proche = guette((l) => {
    for (const x of l) {
      const s = MO.scenes.find((s) => s.toile === x.target);
      if (!s) continue;
      s.proche = x.isIntersecting;
      if (x.isIntersecting) {
        prepare(s);
        dabord(s);
      } else if (s.w && !MO.perdu) {
        /* loin : on rend la mémoire */
        s.toile.width = s.toile.height = 1;
        s.w = s.h = 0;
        s.sale = true;
      }
    }
  }, "220% 0px 220% 0px");
  const visible = guette((l) => {
    for (const x of l) {
      const s = MO.scenes.find((s) => s.toile === x.target);
      if (!s) continue;
      s.vue = x.isIntersecting;
      if (s.vue) s.sale = true;
      if (s.voit) s.voit(s.vue);
    }
    MO.reveille();
  }, "12% 0px 12% 0px");

  /* une première image avant que la scène n'entre à l'écran : on n'y voit jamais une toile vide */
  function dabord(s) {
    if (!s.pret || !s.proche || s.vue || s.w || MO.perdu || MO.tenu) return;
    if (s.mesure) s.mesure();
    if (s.avance) s.avance(0, 0.016);
    peins(s);
    s.sale = true;
  }

  /* mesure → taille → dessin, dans cet ordre et dans la même image : pas d'éclair noir */
  function peins(s) {
    const gl = MO.gl, r = s.boite || (s.boite = s.toile.getBoundingClientRect());
    const L = s.toile.clientWidth, H = s.toile.clientHeight;
    if (!L || !H) return;
    const f = Math.min(window.devicePixelRatio || 1, s.finesse || 2, Math.sqrt(MO.budget / (L * H)));
    const w = Math.max(2, Math.round(L * f)), h = Math.max(2, Math.round(H * f));
    const T = MO.toile;
    if (T.width < w || T.height < h) {
      T.width = Math.max(T.width, w);
      T.height = Math.max(T.height, h);
    }
    if (s.w !== w || s.h !== h) {
      s.toile.width = w;
      s.toile.height = h;
      s.w = w;
      s.h = h;
    }
    s.L = L;
    s.H = H;
    s.peint(gl, w, h);
    if (gl.isContextLost()) return; // panne de la carte : on garde la dernière image
    s.ctx.globalCompositeOperation = "copy";
    s.ctx.drawImage(T, 0, T.height - h, w, h, 0, 0, w, h);
    s.sale = false;
    void r;
  }

  function image(dt) {
    MO.temps += dt;
    let vivant = false;
    if (!MO.gl || MO.perdu) return false;
    for (const s of MO.scenes) {
      if (!s.vue) continue;
      if (!s.pret) {
        if (s.mesure && !s.rate) s.mesure(); // pas encore prête : ses textes suivent déjà le lecteur
        continue;
      }
      if (s.mesure && (s.sale || MO.defile)) s.mesure();
      const d = MO.calme ? 0 : dt;
      if (s.avance) {
        const n = Math.max(1, Math.ceil(dt / 0.05)); // appareil lent : le temps reste le vrai, par petits pas
        for (let i = 0; i < n; i++) s.avance(d / n, dt / n);
      }
      if (s.sale || (s.bouge && !MO.calme)) {
        peins(s);
        vivant = true;
      }
      if (s.bouge && !MO.calme) vivant = true;
    }
    MO.defile = false;
    return vivant;
  }
  MO.pas = image; // pour tenir l'horloge à la main

  /* la finesse : on la baisse si l'appareil peine, et on la rend si la baisse n'a servi à rien
     (un téléphone qui économise sa batterie plafonne à 30 images par seconde, quoi qu'on dessine) */
  let essai = null;
  const vaines = new Set(); // les scènes où dessiner moins fin n'a rien changé
  const regle = (b) => {
    MO.budget = b;
    lents.length = 0;
    for (const s of MO.scenes) s.sale = true;
  };
  function juge(ms) {
    lents.push(ms);
    if (lents.length < 14) return;
    const m = lents.slice().sort((a, b) => a - b)[lents.length >> 1], qui = MO.scenes.filter((s) => s.vue && s.pret).map((s) => s.nom).join();
    if (essai) {
      if (lents.length < 20) return;
      const e = essai;
      essai = null;
      if (e.qui === qui && m > e.m * 0.88) {
        vaines.add(qui);
        regle(e.budget);
      } else lents.length = 0;
    } else if (MO.budget > 0.55e6 && !vaines.has(qui) && (m > 60 || (m > 27 && lents.length >= 50))) {
      essai = { m, qui, budget: MO.budget };
      regle(MO.budget * (m > 60 ? 0.5 : 0.68));
    } else if (lents.length >= 50) lents.length = 0;
  }

  function tour(t) {
    tourne = 0;
    if (MO.tenu) return;
    const brut = t - avant, dt = Math.min(0.3, Math.max(0, brut / 1000));
    avant = t;
    const vivant = image(dt);
    if (vivant && brut < 700) juge(brut);
    if (vivant) tourne = requestAnimationFrame(tour);
  }
  MO.reveille = function () {
    if (tourne || MO.tenu) return;
    avant = performance.now();
    tourne = requestAnimationFrame(tour);
  };

  addEventListener(
    "scroll",
    () => {
      MO.defile = true;
      for (const s of MO.scenes) {
        if (s.vue && s.suitDefilement) s.sale = true;
        /* un saut (menu, touche Fin) : l'observateur ne le verrait qu'une image plus tard, toile vide */
        if (s.pret && !s.vue && !s.w) {
          const r = s.toile.getBoundingClientRect();
          if (r.bottom > 0 && r.top < innerHeight) s.vue = s.proche = s.sale = true;
        }
      }
      MO.reveille();
    },
    { passive: true }
  );
  /* le téléphone que l'on tourne : on se retrouve devant la même partie de la page */
  const largeur = () => doc.clientWidth;
  let large = largeur(), place = null, note = 0, tourneA = 0;
  addEventListener(
    "scroll",
    () => {
      if (note || largeur() !== large || performance.now() - tourneA < 600) return;
      note = setTimeout(() => {
        note = 0;
        if (largeur() === large && !MO.tenu) place = scrollY > 2 ? repere() : null;
      }, 90);
    },
    { passive: true }
  );
  addEventListener("resize", () => {
    const change = largeur() !== large;
    for (const s of MO.scenes) {
      s.sale = true;
      s.boite = null;
      s.barre = undefined;
      if (s.retaille) s.retaille(change);
    }
    large = largeur();
    if (change && place) {
      const o = place, t = (tourneA = performance.now());
      remet(o);
      setTimeout(() => t === tourneA && remet(o), 260); // Safari replace encore la page après avoir tourné
    }
    MO.reveille();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      lents.length = 0;
      for (const s of MO.scenes) s.sale = true;
      MO.reveille();
    }
  });

  MO.reglecalme = function (oui) {
    MO.calme = oui;
    doc.classList.toggle("calme", oui);
    for (const s of MO.scenes) {
      s.sale = true;
      if (s.calme) s.calme(oui);
    }
    MO.reveille();
  };

  /* avancée du défilement dans un bloc collant : 0 au début, 1 à la fin */
  MO.avancee = function (bloc) {
    const r = bloc.getBoundingClientRect(), n = MO.course(bloc);
    return n > 0 ? E.borne(-r.top / n, 0, 1) : 0;
  };
  /* le chemin que fait la scène collée, le même que la barre d'adresse soit dépliée ou non */
  MO.course = (bloc) => bloc.offsetHeight - (bloc.colle || (bloc.colle = bloc.querySelector(".colle"))).offsetHeight;

  /* téléphone : ce que la toile a de plus que l'écran quand la barre d'adresse est là. On compose au-dessus, la toile continue
     dessous ; quand la barre se replie, il n'y a pas de bande vide */
  MO.barre = function (s) {
    if (s.barre === undefined) s.barre = parseFloat(getComputedStyle(s.toile.parentNode).paddingBottom) || -parseFloat(getComputedStyle(s.toile).marginBottom) || 0;
    return s.barre;
  };
})();
