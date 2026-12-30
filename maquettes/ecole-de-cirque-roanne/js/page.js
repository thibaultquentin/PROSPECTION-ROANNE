/* La page : menu, boutons, et mise en route des scènes. */
(function () {
  "use strict";
  const E = window.ECR, MO = E.moteur, doc = document.documentElement;
  const un = (s, d) => (d || document).querySelector(s), tous = (s, d) => [...(d || document).querySelectorAll(s)];

  /* ---- menu ---- */
  const menu = un("#menu"), bm = un(".menu-bouton");
  const ouvre = (o) => {
    menu.hidden = !o;
    bm.setAttribute("aria-expanded", o);
    bm.textContent = o ? "Fermer" : "Menu";
  };
  bm.addEventListener("click", () => ouvre(menu.hidden));
  menu.addEventListener("click", (e) => e.target.closest("a") && ouvre(false));
  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      ouvre(false);
      bm.focus();
    }
  });
  document.addEventListener("pointerdown", (e) => {
    if (!menu.hidden && !e.target.closest("#menu,.menu-bouton")) ouvre(false);
  });

  /* ---- « Arrête ton cirque » : tout s'immobilise ---- */
  const bc = un(".calme-bouton");
  const calme = (o) => {
    MO.reglecalme(o);
    bc.setAttribute("aria-pressed", o);
    bc.firstElementChild.textContent = o ? "Reprends ton cirque" : "Arrête ton cirque";
  };
  bc.addEventListener("click", () => calme(!MO.calme));

  /* ---- un petit mot ne reste pas seul en bout de ligne : il tient au suivant, si l'ensemble reste court ---- */
  const petit = /(^|[\s('’])(à|a|et|un|une|le|la|les|de|du|des|en|ou|où|se|sa|son|ses|ce|ça|on|qui|au|aux|pour|par|sur|ne|dans|dès) ([^ ]+)/gi;
  for (const e of tous("main p,main li,main dd,main dt,.pied p"))
    for (const n of e.childNodes)
      if (n.nodeType === 3)
        for (let i = 0; i < 2; i++) n.data = n.data.replace(petit, (x, a, m, s) => (m.length + s.length < (e.closest(".dates,.prix") ? 14 : 18) ? a + m + "\u00a0" + s : x));

  /* ---- les scènes ---- */
  if (!MO.prepare()) {
    doc.classList.add("dit");
    MO.secours();
    bc.hidden = true; // plus rien ne bouge : rien à arrêter
  } else {
    tous(".scene").forEach((s) => s.classList.remove("secours")); // la page arrive avec ses images fixes, pour qui n'a pas de 3D
    const accueil = MO.ajoute(new E.SceneAccueil(un(".accueil")));
    accueil.echoue = () => doc.classList.add("dit");
    E.accueil = accueil;
    un(".redire").addEventListener("click", () => accueil.crie());
    addEventListener("pointermove", (e) => accueil.vue && accueil.p < 0.02 && accueil.pointe(e.clientX, e.clientY), { passive: true });
    E.maison = MO.ajoute(new E.SceneMaison(un(".maison")));
    E.toise = MO.ajoute(new E.SceneToise(un(".toise")));
    E.histoire = MO.ajoute(new E.SceneHistoire(un(".histoire")));
    E.stages = MO.ajoute(new E.SceneStages(un(".stages")));
    E.festival = MO.ajoute(new E.SceneFestival(un(".festival")));
    E.pourtous = MO.ajoute(new E.ScenePourTous(un(".pourtous")));
    E.gradins = MO.ajoute(new E.SceneGradins(un(".venir")));
    E.soir = MO.ajoute(new E.SceneSoir(un(".soir")));
    /* la maison se prépare pendant qu'il est caché sous la table : c'est la plus lourde, et la première que l'on atteint */
    MO.prepareScene(accueil).then(() => setTimeout(() => MO.prepareScene(E.maison), 3200));
    setTimeout(() => accueil.pret && MO.prepareScene(E.soir), 9000); // la dernière n'a rien à télécharger, mais ses nuanceurs sont longs à préparer
  }
  if (MO.calme) calme(true);
  /* au premier geste, les images du bas se préparent : dans un cadre, le navigateur ne les demande qu'une fois à l'écran */
  addEventListener("scroll", () => tous("img[loading=lazy]").forEach((i) => (i.loading = "eager")), { once: true, passive: true });

  /* ---- la branche : une orange se balance quand on regarde son prix ---- */
  const oranger = un(".oranger"), balance = (k) => {
    if (MO.calme) return;
    tous(".o" + k, oranger).forEach((o) => {
      o.classList.remove("bouge");
      void o.offsetWidth;
      o.classList.add("bouge");
    });
  };
  tous(".prix>div", oranger).forEach((d, i) => ["pointerenter", "click"].forEach((n) => d.addEventListener(n, () => balance(i + 1))));
  if (window.IntersectionObserver) {
    const io = new IntersectionObserver((l) => {
      if (!l.some((x) => x.isIntersecting)) return;
      io.disconnect();
      [1, 3, 2].forEach((k, i) => setTimeout(balance, 120 + 170 * i, k));
    }, { threshold: 0.5 });
    io.observe(oranger);
  }

  /* ---- le message : « Bonjour, » est déjà écrit, et l'on répond « Merci. » ----
     (maquette : rien ne part ; en ligne, c'est ici que l'envoi se branche) */
  const form = un(".ecrire form"), retour = un(".retour"), titre = un("#ecrire-titre"), question = titre.innerHTML;
  const dit = (t, champ) => {
    retour.innerHTML = t;
    if (champ) champ.focus();
  };
  let dernier = 0;
  const envoie = (e) => {
    e.preventDefault();
    if (e.timeStamp - dernier < 60) return; // le clic et l'envoi du formulaire sont un seul geste
    dernier = e.timeStamp;
    const { mot, nom, mail } = form.elements;
    if (!mot.value.trim()) return dit("On dit quoi&nbsp;? Bonjour, pour commencer.", mot);
    if (!nom.value.trim()) return dit("C’est de la part de qui&nbsp;?", nom);
    if (!/^\S+@\S+\.\S+$/.test(mail.value.trim())) return dit("Et on répond où&nbsp;?", mail);
    titre.textContent = "Merci.";
    titre.classList.add("merci");
    dit('Ceci est une maquette, votre message n’est pas parti. Pour de vrai&nbsp;: <a href="mailto:contact@cirque-roanne.org">contact@cirque-roanne.org</a>.');
  };
  form.addEventListener("submit", envoie);
  un("button", form).addEventListener("click", envoie);
  form.addEventListener("input", () => {
    if (titre.classList.contains("merci")) {
      titre.classList.remove("merci");
      titre.innerHTML = question;
    }
    retour.textContent = "";
  });
  const mot = un("#mot");
  mot.addEventListener("focus", () => mot.value === "Bonjour, " && mot.setSelectionRange(9, 9), { once: true });

  doc.classList.add("prete");
})();
