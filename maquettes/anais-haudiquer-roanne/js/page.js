/* Le reste de la page : la liste à raconter, ce qui apparaît au défilement, le menu. */
(function () {
  'use strict';
  const id = (n) => document.getElementById(n), H = document.documentElement;

  /* la liste : « J’ai eu une chute et une entorse. J’ai un travail assis. » */
  const cases = [...document.querySelectorAll('.ligne input')], compte = id('compte'), phrase = id('phrase'), copier = id('copier'), note = id('noteFil');
  const NB = ['Aucun nœud', 'Un nœud', 'Deux nœuds', 'Trois nœuds', 'Quatre nœuds', 'Cinq nœuds', 'Six nœuds', 'Sept nœuds', 'Huit nœuds', 'Neuf nœuds', 'Dix nœuds', 'Onze nœuds', 'Douze nœuds'];
  const suite = (t) => (t.length < 2 ? t.join('') : t.slice(0, -1).join(', ') + ' et ' + t[t.length - 1]);
  const dire = () => {
    const pris = (g) => cases.filter((c) => c.checked && c.dataset.genre === g).map((c) => c.value), eu = pris('eu'), ai = pris('ai'), n = eu.length + ai.length;
    compte.innerHTML = n ? NB[n] + '. <span class="lie">' + (n > 4 ? 'On a de quoi parler.' : 'On part de là.') + '</span>' : 'Aucun nœud&nbsp;? <span class="lie">Racontez quand même.</span>';
    phrase.textContent = ((eu.length ? 'J’ai eu ' + suite(eu) + '. ' : '') + (ai.length ? 'J’ai ' + suite(ai) + '.' : '')).replace(/\b(et|une?|des?|dans|les|qui) /g, '$1\u00a0'); phrase.hidden = copier.hidden = note.hidden = !n; copier.textContent = 'Copier pour le jour J';
  };
  cases.forEach((c) => c.addEventListener('change', dire)); if (cases.some((c) => c.checked)) dire();
  copier.addEventListener('click', async () => {
    const t = phrase.textContent.replace(/\u00a0/g, ' '); let ok = false;
    try { await navigator.clipboard.writeText(t); ok = true; } catch (e) { const z = document.createElement('textarea'); z.value = t; z.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(z); z.select(); try { ok = document.execCommand('copy'); } catch (f) { ok = false; } z.remove(); copier.focus(); }
    copier.textContent = ok ? 'C’est copié' : 'Sélectionnez la phrase au-dessus';
  });

  /* l'en-tête prend la couleur de la page dès que l'accueil s'en va : les grandes lettres passent dessous */
  const tete = id('tete'), accueil = id('noeud'), scene = id('scene'), rouge = id('seance');
  const poser = () => { const r = accueil.getBoundingClientRect(); tete.classList.toggle('posee', H.classList.contains('sans-scene') ? r.top < -6 : r.bottom < scene.offsetHeight - 2); const s = rouge.getBoundingClientRect(); tete.classList.toggle('sur-rouge', s.top < 44 && s.bottom > 44); };
  addEventListener('scroll', poser, { passive: true }); addEventListener('resize', poser); poser();

  /* le menu des petits écrans */
  const ouvrir = id('ouvrir'), menu = id('menu'), reste = [document.querySelector('main'), document.querySelector('.nom')];
  const basculer = (la, rendre) => { H.classList.toggle('menu-la', la); ouvrir.setAttribute('aria-expanded', la); ouvrir.textContent = la ? 'Fermer' : 'Menu'; reste.forEach((e) => { e.inert = la; }); if (rendre) ouvrir.focus(); };
  ouvrir.addEventListener('click', () => basculer(!H.classList.contains('menu-la')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) basculer(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && H.classList.contains('menu-la')) basculer(false, true); });
  matchMedia('(min-width:1001px)').addEventListener('change', (e) => { if (e.matches) basculer(false); });

  /* aujourd'hui, à Roanne */
  try { const j = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Europe/Paris' }).format(new Date())); document.querySelector('.jour[data-jour="' + j + '"] .jour-nom').textContent = 'Aujourd’hui'; } catch (e) { /* sans la date, la semaine se lit quand même */ }

  /* les images se chargent un écran et demi avant d'être vues ; `lazy` tout seul attend le dernier moment dans un cadre */
  document.querySelectorAll('img[loading="lazy"]').forEach((i) => guetter(i, '150% 0px', (la, o) => { if (la) { o.disconnect(); i.loading = 'eager'; } }));

  /* le mouchoir : son coin se noue quand on arrive en bas de page ; on peut le refaire en le touchant.
     S'il était déjà à l'écran quand ses images arrivent, il reste noué : rien ne saute sous les yeux. */
  const mouchoir = id('mouchoir'), toile = mouchoir.querySelector('canvas'), fond = mouchoir.querySelector('img');
  if (!H.classList.contains('calme') && 'IntersectionObserver' in window) {
    const N = 28, CADRE = [72, 36, 828, 780], src = (k) => (window.__mouchoir ? window.__mouchoir[k] : 'img/mouchoir/' + String(k).padStart(2, '0') + '.webp'), vues = [];
    let pret = null, joue = false, vu = false, ouvert = false, c;
    const montrer = (k) => { c.clearRect(...CADRE); c.drawImage(vues[k], CADRE[0], CADRE[1]); ouvert = k === 0; };
    const charger = () => pret || (pret = (async () => {
      for (let k = 0; k < N; k++) { vues[k] = new Image(); vues[k].src = src(k); } fond.loading = 'eager';
      await Promise.all([fond.decode(), ...vues.map((v) => v.decode())]); c = toile.getContext('2d'); if (!c) throw 0; c.drawImage(fond, 0, 0, 1800, 1800); montrer(vu ? N - 1 : 0); mouchoir.classList.add('vivant'); return true;
    })().catch(() => false));
    const nouer = async () => {
      if (joue || !(await charger())) return; joue = true; const D = 1250, t0 = performance.now(); let der = -1;
      const pas = (t) => { const u = Math.min(1, Math.max(0, (t - t0) / D)), k = Math.round((N - 1) * (1 - Math.pow(1 - u, 2.2))); if (k !== der) { montrer(k); der = k; } if (u < 1) requestAnimationFrame(pas); else joue = false; }; requestAnimationFrame(pas);
    };
    window.__mouchoirVue = async (k) => { await charger(); montrer(k); };
    if (new URLSearchParams(location.search).has('pas-a-pas')) return; // pour le film : l'horloge est tenue de l'extérieur
    guetter(mouchoir, '0px', (la) => { vu = la; });
    guetter(mouchoir, '120% 0px', (la, o) => { if (la) { o.disconnect(); charger(); } });
    guetter(mouchoir, '0px 0px -42% 0px', (la, o) => { if (la) { o.disconnect(); setTimeout(() => { if (ouvert) nouer(); }, 350); } });
    mouchoir.addEventListener('click', nouer);
  }
})();
