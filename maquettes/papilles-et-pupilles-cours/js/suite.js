/* Tout ce qui suit l'œil : le menu, l'heure de la boutique, la semaine en chocolats, le number cake et sa commande. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], racine = document.documentElement;
  const heure = () => window.__heure != null ? window.__heure : performance.now() / 1000, borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const calme = matchMedia('(prefers-reduced-motion: reduce)'), base = window.PAPILLES_BASE || '';
  const mini = $('#mini');

  /* ------------------------------------------------------------ l'heure de la boutique (heure de Paris) */
  const SEMAINE = { 1: null, 2: [540, 1080], 3: [450, 1110], 4: [450, 1080], 5: [450, 1110], 6: [420, 1110], 0: [420, 750] }, JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const dit = m => `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`;
  function maintenant() {
    const d = window.__date ? new Date(window.__date) : new Date(), p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit', year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return { j: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m: +p.hour * 60 + +p.minute, a: +p.year, mo: +p.month, d: +p.day };
  }
  function boutique() {
    const n = maintenant(), h = SEMAINE[n.j], ouvert = !!h && n.m >= h[0] && n.m < h[1]; let t;
    if (ouvert) t = `Ouvert jusqu’à ${dit(h[1])}`;
    else { let k = 0, j = n.j; if (!(h && n.m < h[0])) do { k++; j = (n.j + k) % 7; } while (!SEMAINE[j]); t = `Fermé, ouvre ${k === 0 ? '' : k === 1 ? 'demain ' : JOURS[j] + ' '}à ${dit(SEMAINE[j][0])}`; }
    return { n, ouvert, t };
  }
  let B = boutique();
  function affiche() {
    B = boutique(); $('#etat').textContent = B.t; $('#maintenant').textContent = B.t + '. Horaires habituels, à vérifier les jours fériés.'; mini.classList.toggle('dort', !B.ouvert);
    $$('.semaine li').forEach(l => l.classList.toggle('auj', +l.dataset.j === B.n.j)); $('#buches').hidden = !((B.n.mo === 12 && B.n.d >= 6) || (B.n.mo === 1 && B.n.d === 1));
  }
  affiche(); setInterval(affiche, 30000);
  // l'œil de l'en-tête se réveille quand on passe dessus
  const ens = $('.enseigne'); ens.addEventListener('pointerenter', () => mini.classList.remove('dort')); ens.addEventListener('pointerleave', () => mini.classList.toggle('dort', !B.ouvert));

  /* ------------------------------------------------------------ le menu : une seule colonne */
  const menu = $('#menu'), bouton = $('.ouvre-menu'), tete = $('#tete');
  function ouvre(o) { menu.hidden = !o; bouton.setAttribute('aria-expanded', o); bouton.textContent = o ? 'Fermer' : 'Menu'; racine.classList.toggle('au-menu', o); if (o) $('a', menu).focus({ preventScroll: true }); teinte(); }
  bouton.addEventListener('click', () => ouvre(menu.hidden)); addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { ouvre(false); bouton.focus(); } if (e.key === 'Tab' && !menu.hidden) { const L = [...$$('a', menu), bouton], i = L.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); L[(i + (e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); } });
  $$('a', menu).forEach(a => a.addEventListener('click', () => ouvre(false))); addEventListener('focusin', e => { if (!menu.hidden && !menu.contains(e.target) && !tete.contains(e.target)) ouvre(false); });
  // on arrive sur l'aplat, juste après l'arc
  const arrive = c => c.getBoundingClientRect().top + scrollY + (parseFloat(getComputedStyle(c).borderTopLeftRadius.split(' ')[1]) || 0) * .8 + innerHeight * (c.dataset.arrive || 0);
  // un lien vers une partie de la page y va d'un coup : pas de défilement à travers toute la scène
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const c = $(a.getAttribute('href')); if (!c) return; e.preventDefault(); const y = c.id === 'haut' ? 0 : arrive(c); scrollTo({ top: y, behavior: 'instant' }); c.setAttribute('tabindex', '-1'); c.focus({ preventScroll: true }); }));

  /* ------------------------------------------------------------ couleur de l'en-tête et de la barre du téléphone */
  const fonds = $$('[data-fond]'), theme = $('meta[name=theme-color]'), sombre = f => { const lu = [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16)); return lu[0] * .3 + lu[1] * .5 + lu[2] * .2 < 110; }; let dernier = '';
  /* chaque écran commence par un arc : à gauche et à droite, l'en-tête est encore sur l'écran d'avant. Chaque mot prend donc la couleur de ce qu'il a sous lui. */
  function teinte() {
    const W = racine.clientWidth, R = fonds.map(f => [f, f.getBoundingClientRect().top, parseFloat(getComputedStyle(f).borderTopLeftRadius.split(' ')[1]) || 0]), dessous = (x, y) => { let c = fonds[0]; for (const [f, h, arc] of R) { const u = (x - W / 2) / (W / 2); if (h + arc * (1 - Math.sqrt(Math.max(0, 1 - u * u))) <= y) c = f; } return c; };
    const auMenu = racine.classList.contains('au-menu'), nu = !auMenu && W > 900 && scrollY + innerHeight > racine.scrollHeight - 4;      // tout en bas, plus rien ne passe sous l'en-tête : le relief de la paupière va jusqu'en haut
    [ens, $('.etat'), $('.cmd'), bouton].forEach(e => { const r = e.getBoundingClientRect(); if (!r.width) return; const f = auMenu ? '#2b140c' : dessous(r.left + r.width / 2, r.top + r.height / 2).dataset.fond; e.classList.toggle('sombre', sombre(f)); e.style.setProperty('--sous', nu ? 'transparent' : f); });
    const c = dessous(W / 2, 30), f = auMenu ? '#2b140c' : c.dataset.fond; racine.classList.toggle('passe', scrollY > $('#haut').offsetHeight - 80); mini.classList.toggle('grand-ouvert', c.id === 'fruits-rouges'); if (f !== dernier) { dernier = f; theme.content = f; }
  }
  let att = 0; addEventListener('scroll', () => { if (!att) att = requestAnimationFrame(() => { att = 0; teinte(); }); }, { passive: true }); addEventListener('resize', teinte); teinte();

  /* le téléphone tourne, la fenêtre change de largeur : on reste devant la même chose */
  let repere = null, large = racine.clientWidth; const ligne = .35;
  const note = () => { if (racine.clientWidth !== large) return; const h = innerHeight * ligne; for (const f of fonds) { const r = f.getBoundingClientRect(); if (r.top <= h && r.bottom > h) repere = [f, (h - r.top) / r.height]; } };
  addEventListener('scroll', note, { passive: true }); addEventListener('resize', () => { if (racine.clientWidth === large) return; large = racine.clientWidth; if (repere && scrollY > 4) { const r = repere[0].getBoundingClientRect(); scrollTo({ top: scrollY + r.top + repere[1] * r.height - innerHeight * ligne, behavior: 'instant' }); } });

  /* ------------------------------------------------------------ sept chocolats */
  const lin = h => [1, 3, 5].map(i => { const s = parseInt(h.slice(i, i + 2), 16) / 255; return s > .04045 ? Math.pow((s + .055) / 1.055, 2.4) : s / 12.92; });
  const IRIS = ['#8a5836', '#c07a2e', '#6f8a45', '#b0123a', '#8a5836', '#c07a2e', '#6f8a45'].map(lin); let S = null, vus = false, dem = 0, souris = null, tS = -9; const jours = $$('.semaine li'), Y = jours.map((l, i) => ({ haut: 0, x: 0, y: 0, pup: .3, iris: IRIS[i], clin: 3 + i * 1.7 % 5, j: +l.dataset.j }));
  function semaine() {
    dem = 0; if (!S || !vus) return; const t = heure(), c = $('#semaine').getBoundingClientRect(); let bouge = false;
    Y.forEach((o, i) => {
      const ferme = !SEMAINE[o.j], auj = o.j === B.n.j, b = S.B[i]; let but = ferme ? 0 : auj && !B.ouvert ? .42 : .86; const d = t - o.clin; if (!ferme && d > 0) { but *= d < .09 ? 1 - d / .09 : d < .15 ? 0 : d < .32 ? (d - .15) / .17 : 1; if (d > .34) o.clin = t + 2.5 + ((i * 7.3 + t * 3.1) % 5); }
      if (ferme && souris && t - tS < 2 && Math.hypot(souris[0] - c.left - b.x, souris[1] - c.top - b.y) < b.r * 1.3) but = .24;       // on le réveille un peu, il se rendort
      let gx = 0, gy = 0; if (souris && t - tS < 4) { const dx = souris[0] - c.left - b.x, dy = -(souris[1] - c.top - b.y), f = 260; gx = .44 * Math.tanh(dx / f); gy = .36 * Math.tanh(dy / f); }
      const k = window.__heure != null ? 1 : .22, kh = d > 0 && d < .34 ? .6 : k; const nh = o.haut + (but - o.haut) * kh, nx = o.x + (gx - o.x) * k, ny = o.y + (gy - o.y) * k; if (Math.abs(nh - o.haut) + Math.abs(nx - o.x) + Math.abs(ny - o.y) > .0015 || (d > 0 && d < .34)) bouge = true; o.haut = nh; o.x = nx; o.y = ny; o.pup = auj ? .9 : .42;
    });
    S.dessine(Y); if (window.__heure != null) return; if (bouge) dem = requestAnimationFrame(semaine); else { const p = Math.min(...Y.filter(o => SEMAINE[o.j]).map(o => o.clin)) - t; clearTimeout(semaine.m); semaine.m = setTimeout(reveille, borne(p * 1000, 16, 900)); }
  }
  const reveille = () => { if (!dem && vus && S && window.__heure == null) dem = requestAnimationFrame(semaine); };
  const pointe = e => { souris = [e.clientX, e.clientY]; tS = heure(); reveille(); }; addEventListener('pointermove', pointe, { passive: true }); addEventListener('pointerdown', pointe, { passive: true });
  async function lanceSemaine() {
    if (S || lanceSemaine.fait) return; lanceSemaine.fait = true; try { if (window.SANS_GL) throw 0; const s = new window.Semaine($('#semaine'), $$('.semaine i')); if (!s.gl) throw 0; await s.prepare(); racine.classList.remove('sans-chocolats'); s.mesure(); s.dessine(Y); S = s; semaine(); } catch (e) { racine.classList.add('sans-chocolats'); if (e) console.warn(e); }
  }
  new ResizeObserver(() => { if (!S) return; S.mesure(); if (window.__heure == null) { cancelAnimationFrame(dem); semaine(); } }).observe($('.semaine'));
  // mémoire graphique perdue : les chocolats en image, puis les vrais dès qu'elle revient
  $('#semaine').addEventListener('webglcontextlost', e => { e.preventDefault(); S = null; racine.classList.add('sans-chocolats'); }); $('#semaine').addEventListener('webglcontextrestored', () => { lanceSemaine.fait = false; lanceSemaine(); });

  /* ------------------------------------------------------------ le number cake */
  const form = $('#commande'), titre = $('.nombre > h2'), signe = $('#signe'), toile = $('#gateau'), N = window.Nombre ? new window.Nombre(toile, base) : null; let pret = false, montre = false;
  const choix = () => ({ creme: form.elements.creme.value, fruits: form.elements.fruits.value });
  function monte(saute) { if (!pret) return; const t = signe.value.trim() || '30'; const b = toile.parentNode.getBoundingClientRect(); if (toile.width !== Math.round(b.width * Math.min(devicePixelRatio || 1, 2))) N.cadre(b.width, b.height); N.compose(t, choix(), saute || calme.matches); toile.setAttribute('aria-label', `Un number cake en forme de ${t.toUpperCase()}, vu de dessus`); }
  async function lanceNombre() {
    if (lanceNombre.fait || !N) return; lanceNombre.fait = true; try { await N.prepare(); } catch (e) { racine.classList.add('sans-gateau'); console.warn(e); return; } pret = true; const b = toile.parentNode.getBoundingClientRect(); N.cadre(b.width, b.height); $$('.pastilles canvas').forEach(c => N.icone(c, c.dataset.v.split(',').map(Number)));
    let l = b.width, h = b.height; new ResizeObserver(() => { const q = toile.parentNode.getBoundingClientRect(); if (Math.abs(q.width - l) + Math.abs(q.height - h) < 2) return; l = q.width; h = q.height; N.cadre(l, h); if (montre) monte(true); }).observe(toile.parentNode); if (montre) monte();
  }
  signe.addEventListener('input', () => { const v = [...signe.value.toUpperCase()].filter(k => /[0-9A-ZÀ-Ý&!?]/.test(k)).slice(0, 2).join(''); if (v !== signe.value) signe.value = v; if (v) monte(); }); signe.addEventListener('focus', () => signe.select()); signe.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); signe.blur(); } }); signe.addEventListener('blur', () => { if (!signe.value.trim()) { signe.value = '30'; monte(); } });
  $$('input[type=radio]', form).forEach(r => r.addEventListener('change', () => monte()));

  // le jour : une liste des jours possibles, quatre jours d'avance et jamais le lundi (un champ de date s'affiche mal dans Safari)
  const jour = $('#jour'), faute = $('#faute'); { const n = maintenant(), mois = {}; for (let k = 4; k < 74; k++) { const d = new Date(Date.UTC(n.a, n.mo - 1, n.d + k, 12)); if (!SEMAINE[d.getUTCDay()]) continue; const m = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric', timeZone: 'UTC' }); if (!mois[m]) { mois[m] = document.createElement('optgroup'); mois[m].label = m; jour.append(mois[m]); } const o = document.createElement('option'); o.value = o.textContent = d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/ 1 /, ' 1er '); mois[m].append(o); } }
  function verifie() {
    const E = form.elements, L = [[jour, jour.value ? '' : 'Choisissez un jour.'], [E.nom, E.nom.value.trim() ? '' : 'Il manque votre nom.'], [E.tel, E.tel.value.replace(/\D/g, '').length >= 10 ? '' : 'Il manque un numéro de téléphone complet.']]; L.forEach(([c, f]) => { if (f) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid'); }); return L.find(x => x[1]);
  }
  function commande(e) {
    if (e) e.preventDefault(); const f = verifie(); faute.textContent = f ? f[1] : ''; if (f) { f[0].focus(); return; }
    const E = form.elements, c = choix(), d = jour.value, T = $('#ticket'), cr = { vanille: 'ivoire', rose: 'rose', chocolat: 'chocolat' }[c.creme], fr = { fraises: 'des fraises', framboises: 'des framboises', deux: 'des fraises et des framboises' }[c.fruits], s = signe.value.trim().toUpperCase() || '30';
    T.replaceChildren(); const met = (b, t, k) => { const n = document.createElement(b); n.textContent = t; if (k) n.className = k; T.append(n); return n; }; met('h2', 'Beau gâteau.'); met('p', `Un number cake « ${s} », crème ${cr}, avec ${fr}, pour le ${d.replace(/ /g, '\u00a0')}, au nom de ${E.nom.value.trim()}.${E.mot.value.trim() ? ' Votre mot : ' + E.mot.value.trim() : ''}`, 'recap');
    met('p', 'Cette page est une maquette : rien n’est parti. Pour le commander pour de vrai, appelez la boutique.'); const a = met('a', '09 83 03 02 07', 'lien'); a.href = 'tel:+33983030207'; T.append(document.createElement('br')); const r = met('button', 'Changer quelque chose'); r.type = 'button'; r.addEventListener('click', () => { T.hidden = true; form.hidden = titre.hidden = false; signe.focus(); });
    form.hidden = titre.hidden = true; T.hidden = false; T.focus({ preventScroll: true }); scrollTo({ top: arrive($('#number-cake')), behavior: 'instant' });
  }
  form.addEventListener('submit', commande); $$('input, select', form).forEach(i => i.addEventListener('input', () => { if (i.hasAttribute('aria-invalid')) { verifie(); if (!$('[aria-invalid]', form)) faute.textContent = ''; } }));

  /* ------------------------------------------------------------ on ne prépare chaque scène qu'à son approche */
  const pres = (el, marge, fn) => { const v = () => { const r = el.getBoundingClientRect(), H = innerHeight; fn(r.top < H * (1 + marge) && r.bottom > -H * marge, r, H); }; addEventListener('scroll', v, { passive: true }); addEventListener('resize', v); v(); };
  pres($('#boutique'), 1.2, p => { if (p) lanceSemaine(); }); pres($('.semaine'), 0, p => { const a = vus; vus = p; if (p && !a) reveille(); });
  pres($('#number-cake'), 1.5, p => { if (p) lanceNombre(); }); pres($('.table'), 0, (p, r, H) => { if (!montre && p && r.top < H * .72) { montre = true; monte(); } });

  // le grand gâteau pèse le plus lourd : on le demande dès le premier geste (certains cadres ne chargent les images qu'une fois à l'écran)
  addEventListener('scroll', () => { $('.grand').loading = 'eager'; }, { passive: true, once: true });

  /* ------------------------------------------------------------ l'onglet dort quand on le quitte */
  const icone = $('#icone'), ouv = icone.href; document.addEventListener('visibilitychange', () => { icone.href = document.hidden ? (window.PAPILLES_DORT || ouv.replace('oeil-ouvert', 'oeil-ferme')) : ouv; });
  window.suite = { semaine() { vus = true; semaine(); }, Y, get S() { return S; }, get pret() { return pret; }, lanceSemaine, lanceNombre, monte, N, affiche, commande, montre() { montre = true; monte(); }, souris(x, y) { souris = [x, y]; tS = heure(); } };
})();
