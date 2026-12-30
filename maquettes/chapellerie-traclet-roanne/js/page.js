/* Chapellerie Traclet.
   L'arrivée : un chapeau lancé se pose sur « tete », qui devient « tête ».
   Puis trois gestes : les chapeaux des mots, le feutre que l'on pince, le mètre que l'on tire.
   Sans script, ou si le visiteur préfère peu de mouvement, tout est déjà en place. */
(() => {
  "use strict";

  const M = window.MESURES, racine = document.documentElement;
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const anime = racine.classList.contains("anime");
  const borne = (v, a, b) => Math.min(b, Math.max(a, v));
  const adresse = (nom) => (window.IMAGES && window.IMAGES[nom]) || "images/" + nom;
  const attendre = (ms) => new Promise((f) => setTimeout(f, ms));
  // dans le cadre d'une page privée, une marge n'est comptée que si l'on nomme la page elle-même comme fenêtre
  const guetter = (f, o) => { try { return new IntersectionObserver(f, { root: document, ...o }); } catch { return new IntersectionObserver(f, o); } };
  const image = async (nom) => {
    const i = new Image();
    i.src = adresse(nom);
    await i.decode();
    return i;
  };
  window.TRACLET = {};
  // les images remises à plus tard partent toutes au premier défilement : elles sont là avant le visiteur, même dans un cadre fermé
  addEventListener("scroll", () => { for (const i of document.images) i.loading = "eager"; }, { once: true, passive: true });

  /* ---------- Un chapeau filmé : lui sur une toile, ce que son ombre retire sur une autre ---------- */

  class Film {
    constructor(plateau, nom) {
      this.nom = nom;
      this.m = M[nom];
      this.couches = [
        { c: $("canvas.ombre", plateau), rects: this.m.ombre, part: 0.4 },
        { c: $("canvas.vol", plateau), rects: this.m.chapeau, part: 1 },
      ];
      this.fin = this.m.debut + this.m.chapeau.length - 1;
    }
    async charger(largeur, rapport) {
      const [ombre, chapeau] = await Promise.all([image(this.nom + "-ombre.webp"), image(this.nom + "-chapeau.webp")]);
      this.couches[0].planche = ombre;
      this.couches[1].planche = chapeau;
      for (const o of this.couches) {
        o.c.width = Math.round(largeur * o.part);
        o.c.height = Math.round(largeur * o.part / rapport);
        o.g = o.c.getContext("2d");
        o.g.imageSmoothingQuality = "high";
      }
    }
    dessiner(i) {
      if (i === this.vu) return;
      this.vu = i;
      for (const { c, g, rects, planche, part } of this.couches) {
        g.clearRect(0, 0, c.width, c.height);
        const r = rects[i - this.m.debut];
        if (r) g.drawImage(planche, r[0], r[1], r[2], r[3], r[4] * c.width, r[5] * c.height, r[6] * c.width, r[7] * c.height);
      }
    }
  }
  // la photo du chapeau posé monte par-dessus sa dernière image, et l'on range les toiles seulement après
  const poser = (plateau) => {
    plateau.classList.add("fini");
    const montee = new Promise((f) => $(".coiffe", plateau).addEventListener("transitionend", f, { once: true }));
    return Promise.race([montee, attendre(2500)]).then(() => plateau.classList.remove("joue"));
  };
  const finesse = (el, max) => Math.min(max, Math.round(el.clientWidth * Math.min(devicePixelRatio || 1, 2.5)));

  /* ---------- L'arrivée ---------- */

  const CADENCE = 30, CONTACT = 30;
  const tete = $("#haut"), plateau = $("#plateau");
  let forme = window.placerTete();

  function reposer() {
    racine.classList.add("touche");
    Promise.all([poser(plateau), attendre(600)]).then(() => {
      racine.classList.remove("arrive", "touche");
      $$("canvas", plateau).forEach((c) => { c.width = c.height = 0; });
    });
  }

  async function arriver() {
    const nu = $(".nu img", plateau), coiffe = $(".coiffe img", plateau);
    const film = new Film(plateau, "vol-" + forme), depart = forme;
    const pret = Promise.all([nu.decode(), film.charger(finesse(plateau, forme === "large" ? 1920 : 1215), nu.width / nu.height)]);
    const tard = attendre(5000).then(() => { throw new Error("trop tard"); });
    await Promise.race([pret, tard]);
    if (scrollY > innerHeight * 0.7 || depart !== forme) return;
    plateau.classList.add("joue");
    await new Promise((fin) => {
      let t0 = 0;
      const pas = (t) => {
        t0 = t0 || t + 750;                                   // le temps de lire « tete »
        const i = Math.floor((t - t0) / 1000 * CADENCE);
        if (i >= CONTACT) racine.classList.add("touche");
        if (i >= film.fin || depart !== forme) return fin();
        if (i >= film.m.debut) film.dessiner(i);
        requestAnimationFrame(pas);
      };
      requestAnimationFrame(pas);
    });
    if (depart !== forme) return plateau.classList.remove("joue");     // l'écran a tourné pendant le vol : la photo posée prend le relais, sans le film de l'autre format
    film.dessiner(film.fin);
    await coiffe.decode().catch(() => {});
  }
  window.TRACLET.arrivee = anime ? arriver().catch(() => {}).then(reposer) : Promise.resolve();

  let largeur = innerWidth;
  addEventListener("resize", () => {
    forme = window.placerTete();
    if (innerWidth !== largeur) { largeur = innerWidth; mesurer(); }
  });
  if (document.fonts) document.fonts.ready.then(() => { forme = window.placerTete(); mesurer(); });

  /* ---------- L'entête et le menu ---------- */

  const entete = $("#entete"), menu = $("#menu");
  let avant = scrollY, mene = true;                         // mene : c'est la page qui défile (un lien, une page rouverte plus bas, un téléphone que l'on tourne)
  addEventListener("scroll", () => {
    const y = scrollY;
    if (Math.abs(y - avant) < 6) return;
    entete.classList.toggle("revient", !mene && y < avant && y > innerHeight * 0.6);
    avant = y;
  }, { passive: true });
  // un lien mène à un titre : l'entête ne vient pas se poser dessus, elle attend que l'on remonte soi-même
  $$('a[href^="#"]').forEach((a) => a.addEventListener("click", () => { mene = true; entete.classList.remove("revient"); }));
  addEventListener("resize", () => { mene = true; });
  for (const n of ["wheel", "touchmove", "pointerdown", "keydown", "scrollend"]) addEventListener(n, () => { mene = false; }, { passive: true });
  $(".ouvrir").addEventListener("click", () => { menu.showModal(); racine.style.overflow = "hidden"; });
  menu.addEventListener("close", () => { racine.style.overflow = ""; });
  $$("nav a", menu).forEach((a) => a.addEventListener("click", () => menu.close()));

  /* ---------- Les mots : chaque chapeau tombe sur sa lettre quand on arrive ---------- */

  if (anime && "IntersectionObserver" in window) {
    const veille = guetter((vus) => {
      for (const v of vus) {
        if (!v.isIntersecting) continue;
        const mot = v.target;
        veille.unobserve(mot);
        Promise.race([$(".coiffe", mot).decode().catch(() => {}), attendre(2500)]).then(() => {
          mot.style.setProperty("--retard", mot.offsetLeft > innerWidth * 0.2 ? ".16s" : "0s");
          mot.classList.replace("attend", "pose");
          $(".coiffe", mot).addEventListener("animationend", () => mot.classList.remove("pose"), { once: true });
        });
      }
    }, { threshold: 0.45 });
    for (const mot of $$(".mot")) {
      const r = mot.getBoundingClientRect();
      if (r.top < innerHeight * 0.4) continue;                // page rouverte plus bas : déjà posé
      mot.classList.add("attend");
      veille.observe(mot);
    }
  }

  /* ---------- Les formes : le même feutre, image par image, sous la main du visiteur ---------- */

  const formes = $("#formes"), scene = $(".scene-formes"), feutre = $(".feutre"), liste = $(".noms"), noms = $$(".noms li");
  if (anime) {
    const P = M.pincer, toile = $("canvas", feutre), g = toile.getContext("2d");
    const images = [], pretes = new Set();
    const PALIER = 1, PASSAGE = 0.85, TOTAL = PALIER * 6 + PASSAGE * 5;
    let vue = -1, cible = 0, dernier = 0, enRoute = false;

    // le feutre occupe la droite de l'écran, ou le haut sur téléphone
    const cadrer = () => {
      const W = scene.clientWidth, H = liste.offsetTop, large = W > H * 1.05;       // H : la hauteur utile, sans ce que cache la barre d'adresse du téléphone
      const b = large ? [.355, .315, .675, .825] : [.36, .32, .645, .70], z = large ? [.43 * W, .07 * H, W, .985 * H] : [.03 * W, .19 * H, .97 * W, .62 * H];
      let s = Math.min((z[2] - z[0]) / (b[2] - b[0]) / 2400, (z[3] - z[1]) / (b[3] - b[1]) / 1500);
      s = Math.max(s, W / 2400, H / 1500);
      const x = borne((z[0] + z[2]) / 2 - s * 2400 * (b[0] + b[2]) / 2, W - s * 2400, 0), y = borne((z[1] + z[3]) / 2 - s * 1500 * (b[1] + b[3]) / 2, H - s * 1500, 0);
      feutre.style.cssText = `left:${x}px;top:${y}px;width:${s * 2400}px;height:${s * 1500}px`;
    };
    toile.style.cssText = `left:${P.zone[0] * 100}%;top:${(1 - P.zone[3]) * 100}%;width:${(P.zone[1] - P.zone[0]) * 100}%;height:${(P.zone[3] - P.zone[2]) * 100}%`;
    toile.width = P.taille[0];
    toile.height = P.taille[1];

    const montrer = (i) => {
      let j = i;
      if (!pretes.has(j)) j = Math.round(i / P.pas) * P.pas;
      const k = Math.round(i / P.pas);
      noms.forEach((n, m) => n.classList.toggle("la", m === k));
      if (!pretes.has(j)) return;
      g.clearRect(0, 0, toile.width, toile.height);
      g.drawImage(images[j], 0, 0);
    };
    const charger = (i) => {
      if (images[i]) return;
      const im = images[i] = new Image();
      im.src = adresse(`pincer-${String(i).padStart(2, "0")}.webp`);
      im.decode().then(() => { pretes.add(i); if (i === vue || i === Math.round(vue / P.pas) * P.pas) montrer(vue); }).catch(() => {});
    };
    const avancer = (t) => {
      if (t - dernier > 42) {                                 // une vingtaine d'images par seconde, comme un film d'animation
        const d = cible - vue;
        if (!d) { enRoute = false; return; }
        dernier = t;
        vue += Math.sign(d) * Math.min(Math.abs(d), Math.abs(d) > 9 ? 2 : 1);
        montrer(vue);
      }
      requestAnimationFrame(avancer);
    };
    const suivre = () => {
      const r = formes.getBoundingClientRect(), course = r.height - scene.offsetHeight;
      let u = borne(-r.top / course, 0, 1) * TOTAL, i = 0;
      for (; i < 5 && u > PALIER + PASSAGE; i++) u -= PALIER + PASSAGE;
      cible = Math.round((i + (i < 5 ? borne((u - PALIER) / PASSAGE, 0, 1) : 0)) * P.pas);
      if (vue < 0) { vue = cible; montrer(vue); }
      if (cible !== vue && !enRoute) { enRoute = true; requestAnimationFrame(avancer); }
    };
    noms[0].classList.add("la");
    // au clavier, le lien d'une forme amène la forme
    noms.forEach((n, k) => n.addEventListener("focusin", () => {
      if (!$("a", n).matches(":focus-visible")) return;
      const r = formes.getBoundingClientRect();
      scrollTo({ top: r.top + scrollY + (r.height - scene.offsetHeight) * (k * (PALIER + PASSAGE) + PALIER / 2) / TOTAL });
    }));
    cadrer();
    addEventListener("resize", () => { cadrer(); suivre(); });
    guetter(([v], o) => {
      if (!v.isIntersecting) return;
      o.disconnect();
      for (let k = 0; k <= 5; k++) charger(k * P.pas);
      Promise.all(images.filter(Boolean).map((im) => im.decode().catch(() => {}))).then(() => { for (let i = 0; i < P.nombre; i++) charger(i); });
      addEventListener("scroll", suivre, { passive: true });
      suivre();
    }, { rootMargin: "150% 0px" }).observe(formes);
  }

  /* ---------- La taille : on tire le mètre, les chiffres défilent sous l'embout de laiton ---------- */

  const metre = $("#metre"), photo = $(".photo", metre), plan = $(".plan", metre), encre = $("canvas", metre), curseur = $("#curseur");
  const tour = $("#tour"), demi = $("#demi"), conseil = $("#conseil");
  const US = { 53: "6 ⅝", 54: "6 ¾", 55: "6 ⅞", 56: "7", 57: "7 ⅛", 58: "7 ¼", 59: "7 ⅜", 60: "7 ½", 61: "7 ⅝", 62: "7 ¾", 63: "7 ⅞", 64: "8", 65: "8 ⅛" };
  let lecture = 57, ruban = null, pxcm = 16;

  async function preparerRuban() {
    const m = M.metre, [carte, masque, grad] = await Promise.all([image("metre-plan.png"), image("metre-masque.png"), image("metre-graduations.webp")]);
    const l = Math.min(m.pixels[0], Math.max(600, Math.round(plan.clientWidth * m.zone[2] * Math.min(devicePixelRatio || 1, 2)))), h = Math.round(m.pixels[1] * l / m.pixels[0]);
    const lire = (im, L, H, lisse) => {
      const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
      c.width = L; c.height = H;
      g.imageSmoothingEnabled = lisse;
      g.imageSmoothingQuality = "high";
      g.drawImage(im, 0, 0, L, H);
      return g.getImageData(0, 0, L, H).data;
    };
    const cl = carte.width, ch = carte.height, C = lire(carte, cl, ch, false), A = lire(masque, l, h, true);
    // un ruban de graduations à la finesse de l'écran : pas de moiré
    const ppc = Math.min(m.ppc, Math.max(12, l / (m.zone[2] * 96) * 1.35)), gl = Math.round(m.ruban[0] * ppc / m.ppc), gh = Math.round(m.ruban[1] * ppc / m.ppc);
    const G = lire(grad, gl, gh, true);
    const n = [], U = [], V = [], K = [];
    const val = (x, y) => { const p = 4 * (y * cl + x); return [(C[p] * 256 + C[p + 1]) / 65535 * 128 - 30, C[p + 2] / 255 * 2 - 0.5]; };
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const a = A[4 * (y * l + x)];
      if (a < 8) continue;
      const fx = borne((x + 0.5) * cl / l - 0.5, 0, cl - 1.001), fy = borne((y + 0.5) * ch / h - 0.5, 0, ch - 1.001), x0 = fx | 0, y0 = fy | 0, tx = fx - x0, ty = fy - y0;
      const p = val(x0, y0), q = val(x0 + 1, y0), r = val(x0, y0 + 1), s = val(x0 + 1, y0 + 1);
      const u = (p[0] * (1 - tx) + q[0] * tx) * (1 - ty) + (r[0] * (1 - tx) + s[0] * tx) * ty;
      const v = (p[1] * (1 - tx) + q[1] * tx) * (1 - ty) + (r[1] * (1 - tx) + s[1] * tx) * ty;
      if (v < 0.01 || v > 0.99) continue;
      n.push(4 * (y * l + x)); U.push((u - m.debut) * gl / (m.ruban[0] / m.ppc)); V.push((1 - v) * gh - 0.5); K.push(a * 0.9 / 255);
    }
    encre.width = l;
    encre.height = h;
    const g = encre.getContext("2d");
    ruban = { g, G, gl, gh, parcm: gl / (m.ruban[0] / m.ppc), n: Int32Array.from(n), U: Float32Array.from(U), V: Float32Array.from(V), K: Float32Array.from(K), im: g.createImageData(l, h) };
    encrer();
  }

  function encrer() {
    if (!ruban) return;
    const { g, G, gl, gh, parcm, n, U, V, K, im } = ruban, D = im.data, dx = lecture * parcm - 0.5;
    for (let i = 0; i < n.length; i++) {
      const x = U[i] + dx, y = V[i], o = n[i];
      if (x < 0 || x >= gl - 1) { D[o + 3] = 0; continue; }
      const x0 = x | 0, y0 = y < 0 ? 0 : y > gh - 2 ? gh - 2 : y | 0, tx = x - x0, ty = y < 0 ? 0 : y > gh - 2 ? 1 : y - y0;
      const p = 4 * (y0 * gl + x0), q = p + 4 * gl, a = (1 - tx) * (1 - ty), b = tx * (1 - ty), c = (1 - tx) * ty, d = tx * ty;
      const A = a * G[p + 3] + b * G[p + 7] + c * G[q + 3] + d * G[q + 7];
      if (A < 2) { D[o + 3] = 0; continue; }
      D[o] = (a * G[p] * G[p + 3] + b * G[p + 4] * G[p + 7] + c * G[q] * G[q + 3] + d * G[q + 4] * G[q + 7]) / A;
      D[o + 1] = (a * G[p + 1] * G[p + 3] + b * G[p + 5] * G[p + 7] + c * G[q + 1] * G[q + 3] + d * G[q + 5] * G[q + 7]) / A;
      D[o + 2] = (a * G[p + 2] * G[p + 3] + b * G[p + 6] * G[p + 7] + c * G[q + 2] * G[q + 3] + d * G[q + 6] * G[q + 7]) / A;
      D[o + 3] = A * K[i];
    }
    g.putImageData(im, 0, 0);
  }

  function lire(v) {
    lecture = borne(v, 52, 65);
    const r = Math.round(lecture * 2) / 2, entier = r % 1 === 0;
    plan.style.transform = `scale(${(lecture / 58).toFixed(4)})`;
    if (+curseur.dataset.lu !== r) {
      curseur.dataset.lu = curseur.value = r;
      curseur.setAttribute("aria-valuetext", String(r).replace(".", ",") + " centimètres");
      tour.textContent = Math.floor(r);
      demi.hidden = entier;
      conseil.textContent = !entier ? `Entre deux tailles, prenez\u00a0${Math.ceil(r)}.` : US[r] ? `Taille américaine ${US[r].replace(" ", "\u00a0")}.` : "Sous 53, passez nous\u00a0voir.";
    }
    encrer();
  }

  // place l'image : le chapeau à gauche, le mètre jusqu'au bord droit
  function mesurer() {
    const L = photo.clientWidth, H = photo.clientHeight, etroit = getComputedStyle(photo).position !== "absolute";
    const s = etroit ? L / (0.45 * 2400) : 1.13 * Math.max(L / 2400, H / 1350);
    const x = etroit ? -0.092 * s * 2400 : borne(-0.03 * s * 2400, L * 1.0 - s * 2400, 0), y = etroit ? H * 0.5 - 0.51 * s * 1350 : borne(H * 0.56 - 0.56 * s * 1350, H - s * 1350, 0);
    plan.style.width = s * 2400 + "px";
    plan.style.left = x + "px";
    plan.style.top = y + "px";
    pxcm = 0.0106 * s * 2400;
    metre.style.setProperty("--haut-ruban", y + s * 1350 * 0.545 + "px");
    metre.style.setProperty("--bas-ruban", y + s * 1350 * 0.625 + "px");
  }

  const glisser = (vers, duree) => {
    const de = lecture, t0 = performance.now(), moi = glisser.tour = {};
    const pas = (t) => {
      if (glisser.tour !== moi) return;
      const k = borne((t - t0) / duree, 0, 1);
      lire(de + (vers - de) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(pas);
    };
    anime ? requestAnimationFrame(pas) : lire(vers);
  };
  let prise = null;
  photo.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    glisser.tour = null;
    prise = { x: e.clientX, l: lecture };
    photo.setPointerCapture(e.pointerId);
    photo.classList.add("tire");
  });
  photo.addEventListener("pointermove", (e) => { if (prise) lire(prise.l - (e.clientX - prise.x) / pxcm); });
  for (const n of ["pointerup", "pointercancel"]) photo.addEventListener(n, () => {
    if (!prise) return;
    prise = null;
    photo.classList.remove("tire");
    glisser(Math.round(lecture * 2) / 2, 160);
  });
  curseur.addEventListener("input", () => glisser(+curseur.value, 180));
  $$("[data-pas]", metre).forEach((b) => b.addEventListener("click", () => glisser(borne(Math.round(lecture * 2) / 2 + +b.dataset.pas, 52, 65), 180)));
  encre.style.cssText = `left:${M.metre.zone[0] * 100}%;top:${M.metre.zone[1] * 100}%;width:${M.metre.zone[2] * 100}%;height:${M.metre.zone[3] * 100}%`;
  mesurer();
  lire(anime ? 61 : 57);
  guetter(([v], o) => {
    if (!v.isIntersecting) return;
    o.disconnect();
    preparerRuban().catch(() => {});
  }, { rootMargin: "90% 0px" }).observe(metre);
  if (anime) guetter(([v], o) => {
    if (!v.isIntersecting) return;
    o.disconnect();
    if (lecture === 61) glisser(57, 1500);                    // on serre une première fois, pour montrer le geste
  }, { threshold: 0.55 }).observe(metre);

  /* ---------- À bientôt : le chapeau salue ---------- */

  const adieu = $("#adieu .plateau");
  if (anime) {
    let film = null, occupe = false;
    const saluer = async () => {
      if (occupe) return;
      occupe = true;
      const nom = "salut-" + (matchMedia("(min-width: 761px)").matches ? "large" : "haut");
      if (!film || film.nom !== nom) { film = new Film(adieu, nom); await film.charger(finesse(adieu, 2000), adieu.clientWidth / adieu.clientHeight); }
      film.vu = -1;
      film.dessiner(0);
      adieu.classList.add("joue");
      adieu.classList.remove("fini");
      const n = film.fin, monte = 0.42, tient = 0.62, descend = 0.5;
      await new Promise((fin) => {
        let t0 = 0;
        const pas = (t) => {
          t0 = t0 || t;
          const s = (t - t0) / 1000;
          if (s > monte + tient + descend) return fin();
          const k = s < monte ? s / monte : s < monte + tient ? 1 : 1 - (s - monte - tient) / descend;
          film.dessiner(Math.round(k * n));
          requestAnimationFrame(pas);
        };
        requestAnimationFrame(pas);
      });
      await poser(adieu);
      occupe = false;
    };
    window.TRACLET.saluer = saluer;
    guetter(([v], o) => {
      if (!v.isIntersecting) return;
      o.disconnect();
      setTimeout(() => saluer().catch(() => { adieu.classList.add("fini"); adieu.classList.remove("joue"); }), 350);
    }, { threshold: 0.6 }).observe(adieu);
    adieu.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse" && film) saluer().catch(() => {}); });
  }
})();
