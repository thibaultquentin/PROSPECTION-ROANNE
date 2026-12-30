// Le fil de la page : l'arrivée, la montée au défilement, puis le mur, la vieille porte, le message et la lampe du soir.
import { charger, ouvrir, creer, peindre } from './scene.js';
import { mise, monter, entre, ecrits, ECRITS } from './chemin.js';
import { menu, mur, garder, tenir, message, soir, guetter } from './usage.js';
import { reglage } from './finesse.js';

const H = document.documentElement, $ = id => document.getElementById(id), section = $('montee'), scene = $('scene'), toile = $('toile');
const borne = t => Math.max(0, Math.min(1, t)), lisse = t => { t = borne(t); return t * t * (3 - 2 * t); }, tres = t => { t = borne(t); return t * t * t * (t * (6 * t - 15) + 10); }, mel = (a, b, t) => a + (b - a) * t;
const MOTS = ['Cet escalier', 'ne mène', 'nulle part.', 'Pour l’instant.'], POLICE = '"Special Gothic Condensed One"';
const calme = matchMedia('(prefers-reduced-motion: reduce)').matches, petit = Math.min(screen.width, screen.height) < 700, T = 4.3;

const tard = !H.classList.contains('js'); if (tard) tenir(() => H.classList.add('js', 'sans3d'));                  // le script arrive quand la page ne l'attendait plus : tout, sauf la 3D
menu(); message(); soir(); mur(); garder();
import('./gratter.js').then(m => m.gratter()).catch(e => { console.error(e); $('consigne').hidden = true; for (const l of $('couches').children) l.classList.add('vu'); });

let ouvert, D, S, M, chemin, ecrire, fini = false, t = H.classList.contains('nuit') ? 0 : T, avant = 0, us = 0, course = 1, F = reglage(), suite = false, bougee = 0, nette = false, visible = true, attente = 0, appui = 0, texte = [0, 0, 0, 0];

// ce que l'en-tête et le texte d'accueil laissent à l'image (une partie du bas peut être cachée par la barre du navigateur)
function libre(l, h) { const q = $('accueil'), bas = parseFloat(getComputedStyle(q).bottom), haut = l / h < .9; return { tete: $('tete').offsetHeight + (h < 500 ? -10 : haut ? 4 : 8), pied: haut ? q.offsetTop - 12 : h - Math.max(0, (bas - .036 * h) / .964) - 14, bord: parseFloat(getComputedStyle(q).left) || 20 }; }
function taille() {
  const l = scene.clientWidth, h = scene.clientHeight, plein = Math.min(devicePixelRatio || 1, petit ? 2 : 2), r = Math.min(plein, Math.sqrt((petit ? 1.9e6 : 4.6e6) / (l * h))) * (nette ? 1 : F.ratio);
  toile.width = Math.round(l * r); toile.height = Math.round(h * r); M = mise(l, h, libre(l, h)); chemin = D && monter(M, D.meta.marche); ecrire = D && ecrits(M, D.meta.marche, D.meta.sol[0] + D.meta.sol[2], MOTS.length); course = Math.max(1, section.offsetHeight - h);
}
// tout ce que l'heure et le défilement décident, dans un seul objet
function instant(u) {
  const p = lisse((t - .95) / 2.5), q = lisse((u - .655) / .15), nuit = 1 - p, v = chemin(u);
  return { vue: t < T ? entre(M.nuit, v, tres((t - .5) / 3.2)) : v, etat: { lampe: borne((T - .12 - t) / .16), jour: Math.pow(p, .8), porte: -1.2 - 6.8 * p - 7.5 * q, second: q, craie: mel(.22, 1, lisse(u / .45)), haute: M.haute, meubles: u > .13, temps: t + performance.now() / 1000 % 500, expo: mel(mel(3.5, 1.72, lisse((t - .9) / 1.9)), 1.92, q) + .28 * lisse((u - .44) / .15) * (1 - q), contraste: mel(mel(1.56, 1.22, lisse((t - .9) / 1.9)), 1.16, q), coin: M.haut ? 0 : .34 * lisse((t - .9) / 1.9) * (1 - lisse(u / .3)), texte, appui: appui * lisse((t - 2.4) / 1.8) * (1 - lisse(u / .08)), ecrits: S ? ecrire(u, S.mots()) : [], mots: M.mots.map(m => [...m, 1, 1]).concat([[...M.suite, borne((t - 3.25) / .8), 1]]) } };
}
// Les textes du haut sont noirs au soleil, blancs à l'ombre : on regarde ce qu'ils auront dessous le matin, car cela change avec la forme de l'écran.
// Celui de l'accueil, long, tombe souvent des deux côtés à la fois : il reste noir, et l'on éclaircit l'ombre juste assez pour qu'il se lise partout.
const lumiere = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
function encrer() {
  const heure = t; t = T; appui = 0; const i = instant(0), b = toile.getBoundingClientRect(), k = toile.width / b.width, plie = getComputedStyle($('bouton-menu')).display !== 'none'; t = heure; S.dessiner(i.vue, i.etat);
  for (const q of ['.nom', '.menu', '.tete-menu', '.accueil-qui', '.monter']) {
    const e = document.querySelector(q), r = (q === '.monter' ? e.firstElementChild : e).getBoundingClientRect(), haut = (e.closest('.scene') ? b : section.getBoundingClientRect()).top; if (!r.width || q === '.menu' && plie) { e.style.color = ''; continue; } if (e.closest('.tete') && document.querySelector('.menu.ouvert')) continue;
    // la clarté moyenne du plus sombre et du plus clair des petits carrés, grands comme une lettre
    const l = Math.round(r.width * k), h = Math.round(r.height * k), P = S.lire(Math.round((r.left - b.left) * k), Math.round((haut + b.height - r.bottom) * k), l, h), n = Math.min(h, Math.max(6, Math.round(14 * k))); let sombre = 1, clair = 0;
    for (let y = 0; y + n <= h; y += n) for (let x = 0; x + n <= l; x += n) { let c = 0, m = 0; for (let v = 1; v < n; v += 4) for (let u = 1; u < n; u += 4) { const j = 4 * ((y + v) * l + x + u); c += .2126 * lumiere(P[j]) + .7152 * lumiere(P[j + 1]) + .0722 * lumiere(P[j + 2]); m++; } sombre = Math.min(sombre, c / m); clair = Math.max(clair, c / m); }
    const long = q === '.accueil-qui'; e.style.color = !long && 1.05 / (clair + .05) > (sombre + .05) / .056 ? '#fff' : '#14110d';
    if (long) { appui = Math.max(0, Math.min(.66, (.225 / sombre) ** .45 - 1)); texte = [(r.left + r.right) / 2 - b.left, b.bottom - (r.top + r.bottom) / 2, r.width / 2, r.height / 2].map((v, i) => v / (i % 2 ? b.height : b.width)); }
  }
}
// le texte de l'accueil s'efface dès que l'on monte, assez vite pour ne pas traîner sur les marches
function parler(u) { for (const n of ['accueil', 'monter']) { const e = $(n).style; e.opacity = u > .001 ? 1 - lisse(u / .06) : ''; e.transitionDuration = u > .001 ? '.15s' : ''; e.pointerEvents = u > .04 ? 'none' : ''; } }
function tour(ms) {
  attente = requestAnimationFrame(tour); if (!visible || !S) return;
  const dt = Math.min(.9, (ms - avant) / 1000 || 0), but = calme ? 0 : borne((scrollY - section.offsetTop) / course), arrive = t < T, bouge = arrive || Math.abs(but - us) >= 1e-5;
  if (!bouge && (nette || ms - avant < 30)) { suite = false; if (nette) avant = ms; return; } avant = ms;
  if (arrive) { t = Math.min(T, t + Math.min(dt, .12) * (but > .01 ? 2.6 : 1)); if (t > .9) H.classList.add('leve'); if (t > 3) H.classList.remove('nuit'); }
  us = Math.abs(but - us) < 4e-5 ? but : us + (but - us) * (1 - Math.exp(-dt / .085));
  // un appareil qui peine : moins de points pendant qu'il bouge (finesse.js) ; au repos, une seule image, mais avec tous ses points.
  // Toujours avant de dessiner : changer la taille d'une toile l'efface.
  if (!bouge) { if (F.ratio < 1 && ms - bougee > 300) { nette = true; taille(); } }
  else { bougee = ms; if (nette) { nette = false; taille(); } else if (suite && F.image(dt, arrive && t < 3)) taille(); }
  suite = bouge;
  const i = instant(us); S.dessiner(i.vue, i.etat); parler(us);
}
// pas de 3D : la vue du matin en image (la fonction matin est dans la page, pour servir même si ce script tarde)
function secours() {
  if (H.classList.contains('sans3d')) return; cancelAnimationFrame(attente); S = null; H.classList.remove('peint'); matin(); const sans = () => H.classList.add('sans3d');
  if (document.readyState === 'complete') tenir(sans); else { sans(); if (location.hash && location.hash !== '#haut') document.querySelector(location.hash)?.scrollIntoView(); }
}

async function lancer() {
  ouvert = ouvrir(toile, { garde: !!window.GARDE }); if (!ouvert || !window.DecompressionStream) return secours();
  const police = document.fonts.load(`100px ${POLICE}`, 'Cet').catch(() => {});
  nette = suite = false; D = await charger('', window.SCENE, petit); await Promise.all([police, ouvert.prets()]); if (H.classList.contains('sans3d')) return; taille();
  S = creer(toile, D, [...peindre(MOTS, POLICE, petit ? 420 : 620), ...peindre(ECRITS, POLICE, 300)], ouvert); if (!S) return secours();
  // un tour à blanc derrière l'image d'attente : la carte graphique prépare tout avant que quelque chose ne bouge
  encrer(); S.attendre(); await new Promise(r => requestAnimationFrame(r));
  for (const e of [{ ...instant(0).etat, jour: .5, porte: -4, lampe: 1 }, instant(0).etat]) { S.dessiner(instant(0).vue, e); S.attendre(); await new Promise(r => requestAnimationFrame(r)); }
  H.classList.add('peint'); if (H.classList.contains('secours')) t = T; us = calme ? 0 : borne((scrollY - section.offsetTop) / course); avant = performance.now(); cancelAnimationFrame(attente); if (!window.ARRET) attente = requestAnimationFrame(tour);
  const reste = () => D.suite().then(async s => { for (const n of Object.keys(s)) { S?.ajouter(n, s[n]); await new Promise(r => setTimeout(r, 60)); } S?.complet(); fini = true; nette = false; }).catch(e => console.error(e));
  if (calme) return; if (t >= T) reste(); else setTimeout(reste, 3600);
}
let perdue; toile.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(attente); S = null; t = T; H.classList.remove('peint'); matin(); perdue = setTimeout(secours, 4000); });
toile.addEventListener('webglcontextrestored', () => { clearTimeout(perdue); if (H.classList.contains('sans3d')) tenir(() => H.classList.remove('sans3d')); lancer().catch(secours); });
guetter(section, ([e]) => { visible = e.isIntersecting; avant = performance.now(); }, { rootMargin: '60px' });
document.addEventListener('visibilitychange', () => { nette = false; });
// la scène change de taille : on la redessine aussitôt, car changer la taille d'une toile l'efface (la barre d'un téléphone qui se replie, elle, n'y change rien)
let large = scene.clientWidth, haute = scene.clientHeight;
new ResizeObserver(() => { if (scene.clientWidth === large && scene.clientHeight === haute) return; large = scene.clientWidth; haute = scene.clientHeight; if (S) { taille(); encrer(); const i = instant(us); S.dessiner(i.vue, i.etat); } }).observe(scene);
if (calme) H.classList.add('calme');
if (!tard) lancer().catch(e => { console.error(e); secours(); });

// pour filmer la page image par image
window.ATELIER = { taille, poser(heure, u) { t = heure; us = u; H.classList.toggle('nuit', t <= 3); H.classList.toggle('leve', t > .9); const i = instant(u); S.dessiner(i.vue, i.etat); parler(u); S.attendre(); }, vue(v, u = 1) { t = T; us = u; S.dessiner(v, { ...instant(u).etat, ...v.etat }); }, pret: () => !!S, renoncer: () => { if (!H.classList.contains('peint')) secours(); }, complet: () => fini, scene: () => S, T };
