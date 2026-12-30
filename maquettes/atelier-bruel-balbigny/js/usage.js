// Ce que la page fait en dehors de la 3D : le menu, le mur que l'on fait glisser, le message, la lampe du soir.
const $ = id => document.getElementById(id);

// prévient quand un élément approche de l'écran ; sans « root: document », la marge est ignorée si la page est ouverte dans un cadre
export function guetter(el, f, reglage) { let o; try { o = new IntersectionObserver(f, { root: document, ...reglage }); } catch { o = new IntersectionObserver(f, reglage); } o.observe(el); return o; }

export function menu() {
  const b = $('bouton-menu'), m = $('menu'), met = v => { m.classList.toggle('ouvert', v); b.setAttribute('aria-expanded', v); b.textContent = v ? 'Fermer' : 'Menu'; document.body.style.overflow = v ? 'hidden' : ''; };
  b.addEventListener('click', () => met(b.getAttribute('aria-expanded') !== 'true')); m.addEventListener('click', e => { if (e.target.closest('a')) met(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && m.classList.contains('ouvert')) { met(false); b.focus(); } });
  matchMedia('(max-width: 900px), (max-width: 980px) and (max-height: 480px), (max-aspect-ratio: 9/10)').addEventListener('change', () => met(false));
}

// Le mur des ouvrages : il défile de lui-même au doigt et au pavé tactile ; à la souris, on le tire ou on prend les flèches.
export function mur() {
  const z = $('mur'), b = $('bande'), g = $('avant'), d = $('apres'); if (!b.children.length) return;
  const etat = () => { g.disabled = z.scrollLeft < 8; d.disabled = z.scrollLeft > z.scrollWidth - z.clientWidth - 8; };
  const aller = s => { const pas = [...b.children].map(e => e.offsetLeft), x = z.scrollLeft, cible = s > 0 ? pas.find(p => p > x + 30) : [...pas].reverse().find(p => p < x - 30); z.scrollTo({ left: cible ?? (s > 0 ? z.scrollWidth : 0), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  g.addEventListener('click', () => aller(-1)); d.addEventListener('click', () => aller(1)); z.addEventListener('scroll', etat, { passive: true }); addEventListener('resize', etat); etat();
  let tire = null, v = 0, an = 0;
  z.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.button) return; cancelAnimationFrame(an); tire = { x: e.clientX, s: z.scrollLeft, d: e.clientX, t: e.timeStamp }; v = 0; });
  addEventListener('pointermove', e => { if (!tire) return; if (Math.abs(e.clientX - tire.x) > 4) z.classList.add('tient'); z.scrollLeft = tire.s - (e.clientX - tire.x); const dt = e.timeStamp - tire.t; if (dt > 0) v = v * .6 + (tire.d - e.clientX) / dt * .4; tire.d = e.clientX; tire.t = e.timeStamp; });
  const lache = e => { if (!tire) return; v = e.timeStamp - tire.t > 80 ? 0 : Math.max(-3, Math.min(3, v)); tire = null; z.classList.remove('tient'); let p = performance.now(); const glisse = n => { const dt = n - p; p = n; z.scrollLeft += v * dt; v *= Math.exp(-dt / 260); if (Math.abs(v) > .03) an = requestAnimationFrame(glisse); }; if (Math.abs(v) > .1) an = requestAnimationFrame(glisse); };
  addEventListener('pointerup', lache); addEventListener('pointercancel', lache); z.addEventListener('dragstart', e => e.preventDefault());
}

// On tourne le téléphone, ou la fenêtre change de largeur : ce que l'on regardait revient au milieu de l'écran.
export function garder() {
  const parties = [...document.querySelectorAll('main > section'), $('soir')], z = $('mur'), scene = $('scene'); let large = innerWidth, la = null, n = 0, r = 0;
  // dans la montée, la hauteur compte en part du chemin ; ailleurs, en part de la section
  const noter = () => { if (r || innerWidth !== large) return; const m = innerHeight / 2, e = parties.find(p => p.getBoundingClientRect().bottom > m) || $('soir'), b = e.getBoundingClientRect(); la = { e, f: e.contains(scene) ? -b.top / (b.height - scene.offsetHeight || 1) : (m - b.top) / b.height, x: (z.scrollLeft + z.clientWidth / 2) / z.scrollWidth }; };
  const remettre = () => { const { e, f, x } = la, b = e.getBoundingClientRect(); z.scrollTo({ left: x * z.scrollWidth - z.clientWidth / 2, behavior: 'instant' }); scrollTo({ top: scrollY + b.top + (e.contains(scene) ? f * (b.height - scene.offsetHeight) : f * b.height - innerHeight / 2), behavior: 'instant' }); };
  const attendre = () => { clearTimeout(n); n = setTimeout(noter, 90); }; for (const e of [window, z]) e.addEventListener('scroll', attendre, { passive: true }); noter();
  addEventListener('resize', () => { if (innerWidth === large) return; large = innerWidth; clearTimeout(r); remettre(); r = setTimeout(() => { remettre(); r = 0; noter(); }, 160); });
}

// Le haut de la page change de hauteur (la 3D ne viendra pas) : ce que l'on regardait reste sous les yeux.
export function tenir(changer) {
  const m = innerHeight / 2, e = [...document.querySelectorAll('main > section'), $('soir')].find(p => p.getBoundingClientRect().bottom > m), monte = e.contains($('scene')), y = e.getBoundingClientRect().top; changer();
  const b = e.getBoundingClientRect(); scrollBy({ top: monte ? Math.min(0, b.bottom - innerHeight) : b.top - y, behavior: 'instant' });
}

// Une phrase à compléter. Chaque ouvrage propose sa propre fin.
const FINS = [['un escalier', 'mène au grenier'], ['une porte', 'ne grince pas'], ['une fenêtre', 'regarde les monts du Forez'], ['des volets', 'ferment pour de bon'], ['un parquet', 'craque juste ce qu’il faut'], ['une cuisine', 'ouvre l’appétit'], ['une bibliothèque', 'monte jusqu’au plafond'], ['un dressing', 'range à ma place'], ['un meuble à restaurer', 'a connu ma grand-mère'], ['autre chose', 'n’existe pas encore']];
export function message() {
  const f = $('phrase'), q = $('quoi'), r = $('qui'), ret = $('retour'); q.innerHTML = FINS.map(([a]) => `<option>${a}</option>`).join(''); let sien = false;
  const mesure = document.createElement('canvas').getContext('2d'), ajuste = e => { mesure.font = getComputedStyle(e).font; const t = e.value || e.placeholder || ''; e.style.width = Math.ceil(mesure.measureText(t).width + parseFloat(getComputedStyle(e).fontSize) * .13) + 'px'; };
  const large = () => { for (const e of [r, $('ou'), $('joindre')]) ajuste(e); if (!CSS.supports('field-sizing', 'content')) { mesure.font = getComputedStyle(q).font; q.style.width = mesure.measureText(q.value).width + parseFloat(getComputedStyle(q).fontSize) * .95 + 'px'; } };
  const choisir = () => { if (!sien) r.value = FINS[q.selectedIndex][1]; large(); }; q.addEventListener('change', choisir); r.addEventListener('input', () => { sien = r.value.trim() !== ''; large(); }); for (const i of ['ou', 'joindre']) $(i).addEventListener('input', large);
  choisir(); document.fonts.ready.then(large); addEventListener('resize', large);
  let fait = 0; const envoyer = e => { e.preventDefault(); if (performance.now() - fait < 300) return; fait = performance.now(); const j = $('joindre'); if (!j.value.trim()) { ret.textContent = 'Il manque votre téléphone ou votre mail, pour qu’il puisse vous répondre.'; j.setAttribute('aria-invalid', 'true'); j.focus(); return; } j.removeAttribute('aria-invalid'); ret.textContent = 'Ce site est une maquette : votre message n’a pas été envoyé. Pour le joindre dès maintenant, appelez le 06 07 42 71 42.'; };
  f.addEventListener('submit', envoyer); $('envoyer').addEventListener('click', envoyer);
}

// La lampe du soir. Le bouton est écrit en toutes lettres ; l'interrupteur de l'image, près de la porte, marche aussi.
const MURAL = { large: [.776, .613], haute: [.714, .59] };                                  // sa place dans chaque image, en fractions
export function soir() {
  const s = $('soir'), b = $('soir-bouton'), i = $('interrupteur'), m = $('soir-mot'), im = s.querySelector('.allume');
  const basculer = () => { const noir = s.classList.toggle('noir'); b.textContent = noir ? 'Rallumer' : 'Éteindre'; m.innerHTML = noir ? 'Le dernier&nbsp;couché a&nbsp;éteint.' : 'Là-haut, quelqu’un a&nbsp;laissé&nbsp;allumé.'; };
  const placer = () => { const l = im.clientWidth, h = im.clientHeight, debout = l / h < .9, [w, k] = debout ? [1000, 2000] : [1920, 1200], [fx, fy] = debout ? MURAL.haute : MURAL.large, e = Math.max(l / w, h / k), [px, py] = getComputedStyle(im).objectPosition.split(' ').map(v => parseFloat(v) / 100); i.style.left = (l - w * e) * px + fx * w * e + 'px'; i.style.top = (h - k * e) * py + fy * k * e + 'px'; };
  b.addEventListener('click', basculer); i.addEventListener('click', basculer); placer(); addEventListener('resize', placer);
  guetter(s, ([e]) => document.documentElement.classList.toggle('bas', e.isIntersecting));
}
