/* La page : l'arrivée, la descente (l'œil devient gâteau, le gâteau devient un A), l'œil qui suit, l'heure de la boutique. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], racine = document.documentElement;
  const borne = (x, a, b) => Math.min(b, Math.max(a, x)), mel = (a, b, k) => a + (b - a) * k, ph = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, lin = (a, b, x) => borne((x - a) / (b - a), 0, 1);
  const hexa = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const calme = matchMedia('(prefers-reduced-motion: reduce)');
  // une seule horloge : les essais et le film de la page la font avancer eux-mêmes
  const heure = () => window.__heure != null ? window.__heure : performance.now() / 1000;

  /* ------------------------------------------------------------ la scène du haut */
  const scene = $('#haut'), colle = $('.colle'), toile = $('#oeil'), trou = $('.trou'), p1 = $('.p1'), p2 = $('.p2'), mot = $('.mot'), touche = $('.touche');
  const etapes = $$('.etape'), approche = $('.approche'); let G = null, oeil = null, t0 = null, avance = 0, dernier = 0, demande = 0, sale = true;
  const E = { ouvre: 0, rond: 0, regard: [0, 0], pupille: .62, phi: 0, coupe: -6, px: 20, x: 0, y: 0, cils: 1, onde: 0, temps: 0, monte: 0, serre: 1, cible: [0, 0, 0], dpr: 1, fonce: hexa('#26330f'), clair: hexa('#f3f9de') };
  const R = { x: 0, y: 0, cx: 0, cy: 0, clin: 0, tClin: -9, souris: null, tSouris: -9, prochain: 5, saut: [0, 0], tSaut: 0 };

  /* la même toile sert en haut et en bas : elle déménage quand on ne voit ni l'un ni l'autre */
  const fin = $('#fin'), couche = $('.couche'), finTitre = $('h2', fin); let lieu = 'haut';
  function demenage(ou) { if (ou === lieu) return; lieu = ou; (ou === 'bas' ? couche : colle).append(toile); if (ou === 'haut') colle.append(touche); mesure(); }

  function mesure() {
    if (lieu === 'bas') { mesureBas(); return; }
    const W = colle.clientWidth, H = $('.cadre').clientHeight, HT = colle.clientHeight, haut = W / H < .82;
    const cx = mot.offsetLeft + trou.offsetLeft + trou.offsetWidth / 2, cy = mot.offsetTop + trou.offsetTop + trou.offsetHeight / 2, emT = parseFloat(getComputedStyle(trou).fontSize);
    G = { W, H, HT, haut, em: emT, cx, cy, pxL: trou.offsetWidth / 18.75, haut2: scene.offsetHeight - HT + (parseFloat(getComputedStyle(scene.nextElementSibling).marginTop) || 0) - 8 };      // la section suivante remonte un peu : la scène finit avant
    // le grand œil de l'arrivée, l'assiette vue de dessus, le gâteau de profil, le A
    G.grand = haut ? { px: Math.min(W / 24, H / 30), x: W / 2, y: H * .60, dy: -.09 * H } : { px: Math.min(W / 34, H / 21.5), x: W * .56, y: H * .69, dy: -.15 * H };      // dy : fermé, il est un peu plus haut, ses cils pendent
    G.dessus = haut ? { px: Math.min(W / 24.6, H / 40), x: W / 2, y: H * .50 } : { px: Math.min(W / 34, H / 26), x: W * .64, y: H * .53 };
    G.profil = haut ? { px: W / 13.2, x: W / 2, y: H * .60 } : { px: Math.min(W / 22, H / 14), x: W * .56, y: H * .64 };
    G.a = { px: G.em * (haut ? .165 : .170), x: cx, y: cy + G.em * .012 };
    const n = devicePixelRatio || 1; E.dpr = Math.min(n, 2, Math.sqrt(3.3e6 / (W * HT))) * regle; toile.width = Math.round(W * E.dpr); toile.height = Math.round(HT * E.dpr);
    touche.style.cssText = `left:${cx - G.pxL * 9.3}px;top:${cy - G.pxL * 5}px;width:${G.pxL * 18.6}px;height:${G.pxL * 10}px`; sale = true;
  }

  let Gb = null;
  function mesureBas() {
    const W = couche.clientWidth, H = couche.clientHeight, th = finTitre.offsetTop, haut = W / innerHeight < .82; Gb = { W, H, px: haut ? Math.min(W / 24, th / 20.4) : Math.min(W / 36, th / 15.6), x: W / 2, y: th * (haut ? .56 : .40) };      // l'œil tient au-dessus du titre, cils compris
    const n = devicePixelRatio || 1; E.dpr = Math.min(n, 2, Math.sqrt(3.3e6 / (W * H))) * regle; toile.width = Math.round(W * E.dpr); toile.height = Math.round(H * E.dpr); sale = true;
  }
  /* la fin : il vous regarde encore un peu, il s'endort ; si l'on bouge, il entrouvre un œil */
  const D = { t0: null, h: 1, peu: -9, vu: null };
  function imageBas(t, dt, haut) {
    if (D.t0 == null && haut < innerHeight * .34) { D.t0 = t; } if (haut > innerHeight * .9) { D.t0 = null; }
    const s = D.t0 == null ? -1 : calme.matches ? 99 : t - D.t0, clos = s > 2.9; let but = s < 0 ? .84 : s < .5 ? .84 : s < 1.05 ? mel(.84, .24, ph(.5, 1.05, s)) : s < 1.55 ? mel(.24, .52, ph(1.05, 1.55, s)) : s < 2.9 ? mel(.52, 0, ph(1.6, 2.75, s)) : 0;
    if (clos && R.souris && R.tSouris > D.t0 + 3.4 && t - R.tSouris < .25 && t - D.peu > 3.8) D.peu = t; const e = t - D.peu; if (clos && e < 2.3) but = .26 * ph(0, .22, e) * (1 - ph(1.35, 1.95, e));      // un œil qui triche
    D.h = but; const cible = vise(t, Gb, dt, 1), vif = 1 - Math.exp(-dt * 12); R.cx += (cible.x - R.cx) * vif; R.cy += (cible.y - R.cy) * vif; const lourd = ph(.84, .2, but);
    Object.assign(E, { ouvre: but, rond: 0, regard: [R.cx, mel(R.cy, -.10, lourd * (clos ? .3 : 1))], pupille: .86, onde: 0, monte: 0, cils: 1, cilsBat: 0, phi: 0, coupe: -6, serre: 1, temps: t, cible: [0, 0, 0], px: Gb.px, x: Gb.x, y: Gb.y });
    const dort = clos && e > 2.4; finesse(!dort); oeil.dessine(E); cadence(t); if (!dort) demander(0);      // endormi, il ne coûte plus rien
  }

  /* l'arrivée : l'œil est fermé, il s'ouvre, regarde à gauche, le titre, puis vous ; il recule et prend sa place dans le nom */
  const FIN = 3.9;
  function arrivee(t) {
    const o = t < .62 ? .035 * Math.sin(Math.PI * lin(.34, .60, t)) : t < 1.02 ? mel(0, .50, ph(.62, 1.02, t)) : t < 1.20 ? mel(.50, .10, ph(1.02, 1.20, t)) : t < 1.62 ? mel(.10, 1.06, ph(1.20, 1.56, t)) : mel(1.06, .94, ph(1.62, 2.05, t));
    const gx = mel(mel(mel(0, -.24, ph(1.50, 1.62, t)), .20, ph(1.98, 2.10, t)), 0, ph(2.42, 2.54, t)), gy = mel(mel(mel(-.02, .03, ph(1.50, 1.62, t)), .17, ph(1.98, 2.10, t)), 0, ph(2.42, 2.54, t));
    const k = ph(2.86, 3.80, t), onde = t > 2.6 ? .085 * Math.exp(-(t - 2.6) * 3.4) * lin(2.6, 2.68, t) : 0;
    return { o, gx, gy, pup: mel(.60, .92, elan(lin(2.60, 3.15, t))), k, onde, lettres: ph(2.95, 3.85, t), };
  }
  const elan = x => x >= 1 ? 1 : 1 - Math.exp(-5.2 * x) * Math.cos(7.2 * x) * (1 - x);

  /* appareil lent : la toile perd un peu de finesse tant que ça bouge, puis une image nette à l'arrêt.
     On juge sur dix images demandées coup sur coup (les pauses de l'œil ne comptent pas), la plus longue mise de côté : un accroc n'est pas de la lenteur. */
  let regle = 1; const lent = { n: 0, s: 0, pire: 0, avant: 0, suite: false, r: 1, repos: 0, seuil: .031, essai: 0 };
  function cadence(t) {
    const d = t - lent.avant; lent.avant = t; if (window.__heure != null || !lent.suite || d > 1.5 || d <= 0) { lent.n = lent.s = lent.pire = 0; return; }
    lent.n++; lent.s += d; lent.pire = Math.max(lent.pire, d); if (lent.n < 10) return;
    const m = (lent.s - lent.pire) / (lent.n - 1); let r = lent.r; lent.n = lent.s = lent.pire = 0;
    if (m > .037) { r = Math.max(.4, r * (m > .120 ? .4 : m > .060 ? .6 : .78)); lent.essai = 0; }
    else if (m < lent.seuil) lent.essai = 0;
    else if (lent.essai) { r = lent.essai; lent.essai = 0; lent.seuil = .037; }      // trente images par seconde : lent, ou batterie faible ? alléger n'a rien changé, c'est la batterie : on reste net
    else if (r > .4) { lent.essai = r; r = Math.max(.4, r * .6); }
    if (r !== lent.r) { regle = lent.r = r; mesure(); oeil.dessine(E); }      // changer la taille efface la toile : on redessine aussitôt
  }
  function finesse(bouge) {
    if (lent.r >= 1) return; clearTimeout(lent.repos); if (bouge) { if (regle !== lent.r) { regle = lent.r; mesure(); } } else lent.repos = setTimeout(() => { if (regle === 1 || demande) return; regle = 1; mesure(); oeil.dessine(E); }, 260);
  }

  function image() {
    demande = 0; if (!oeil || !oeil.etat.pret) return; const t = heure(), dt = borne(t - dernier, 0, .05); dernier = t; if (t0 == null) t0 = t;
    const bas = racine.scrollTop || document.body.scrollTop, y = bas - scene.offsetTop, hf = fin.getBoundingClientRect().top, enBas = hf < innerHeight * 1.15 && y > scene.offsetHeight; if (enBas) { demenage('bas'); imageBas(t, dt, hf); return; } if (y > scene.offsetHeight) return; demenage('haut');
    let p = borne(y / G.haut2, 0, 1); if (calme.matches) p = p < .10 ? 0 : p < .415 ? .35 : p < .665 ? .655 : 1;            // mouvement réduit : quatre images fixes, sans zoom
    if (p > .01 && t - t0 + avance < FIN) avance += dt * 5;                       // on descend sans attendre : l'arrivée finit plus vite
    const ta = calme.matches ? 99 : Math.min(t - t0 + avance, 99), A = arrivee(Math.min(ta, FIN + 1)), fini = ta >= FIN;
    // les moments de la descente
    const z1 = ph(.03, .25, p), ouvreGrand = ph(.10, .27, p), monte = ph(.17, .29, p), z2 = ph(.42, .64, p), tourne = ph(.41, .65, p), coupe = ph(.67, .85, p), z3 = ph(.80, .97, p), lettres = A.lettres * (1 - ph(.02, .17, p)) + ph(.84, .98, p);
    // d'où l'on regarde
    const L = { px: G.pxL, x: G.cx, y: G.cy }, mix = (a, b, k) => ({ px: Math.exp(mel(Math.log(a.px), Math.log(b.px), k)), x: mel(a.x, b.x, k), y: mel(a.y, b.y, k) });
    let v = mix({ ...G.grand, y: G.grand.y + G.grand.dy * (1 - borne(A.o, 0, 1)) }, L, A.k); v = mix(v, G.dessus, z1); v = mix(v, G.profil, z2); v = mix(v, G.a, z3);
    // le regard
    const actif = fini && p < .30, cible = vise(t, v, dt, p); const vif = 1 - Math.exp(-dt * (cible.vif || 14)); R.cx += (cible.x - R.cx) * vif; R.cy += (cible.y - R.cy) * vif; const lib = (1 - ouvreGrand); const gx = (A.gx + R.cx * A.k) * lib, gy = (A.gy + R.cy * A.k) * lib;
    // les paupières : elles suivent, elles clignent, elles s'écarquillent
    if (fini && t > R.prochain && p < .10 && lent.r === 1) { R.tClin = t; R.prochain = t + 2.6 + 4.2 * hasard(t); } const c = t - R.tClin, clin = c < .34 ? (c < .11 ? ph(0, .11, c) : 1 - ph(.14, .34, c)) : 0;
    E.ouvre = mel(A.o, 1.02, ouvreGrand) * (1 - clin * .97 * lib); E.regard = [gx, gy]; E.pupille = mel(A.pup + (fini ? .045 * Math.sin(t * .9) * lib * (R.anime ? 1 : 0) : 0), 1, ph(.05, .3, p)); E.onde = A.onde;
    E.rond = ouvreGrand; E.monte = monte; E.cils = 1 - ph(.10, .185, p); E.cilsBat = ouvreGrand * .9; E.phi = tourne * 1.42; E.coupe = p < .66 ? -6 : mel(-5.4, 0, coupe); E.serre = mel(1, .60, z3); E.temps = t;
    E.cible = [0, 0, mel(0, mel(2.3, 2.95, z3), tourne)]; E.px = v.px; E.x = v.x; E.y = v.y;
    finesse(!fini || p !== R.p || clin > 0 || (p < .28 && Math.abs(cible.x - R.cx) + Math.abs(cible.y - R.cy) > .002)); oeil.dessine(E); cadence(t);
    if (!montree) { montree = true; requestAnimationFrame(() => racine.classList.add('pret')); }      // l'image d'attente reste une image de plus : Firefox peut montrer la toile un rien plus tard
    // les lettres et les phrases
    const ec = (1 - lettres), ou = p > .5 ? .55 : 1; p1.style.transform = `translate3d(${-ec * G.W * .55 * ou}px,0,0)`; p2.style.transform = `translate3d(${ec * G.W * 1.05 * ou}px,0,0)`; mot.style.visibility = lettres < .002 ? 'hidden' : 'visible'; mot.style.zIndex = p > .5 ? 4 : 0;
    const etape = p < .10 ? 0 : p < .415 ? 1 : p < .665 ? 2 : 3; dire(etape); etapes[3].classList.toggle('dit', p > .90); approche.classList.toggle('la', fini && p < .04);
    touche.hidden = !(fini && p < .05);
    const bouge = !fini || (p < .28 && Math.abs(cible.x - R.cx) + Math.abs(cible.y - R.cy) > .0008) || clin > 0 || p !== R.p; R.p = p;
    // rien ne bouge : on ne dessine plus, jusqu'au prochain clin d'œil ou au prochain regard
    if (bouge || sale) { sale = false; demander(0); } else if (lent.r === 1 && p < .28) demander(Math.max(30, 1000 * Math.min(p < .10 ? R.prochain - t : 9, R.tSaut - t, .4)));
  }
  const hasard = x => { const s = Math.sin(x * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); };
  function dire(k) { if (dire.k !== k) { dire.k = k; etapes.forEach(d => d.classList.toggle('la', +d.dataset.i === k)); } }
  /* où regarde-t-il ? la souris ou le doigt d'abord ; sinon il s'occupe : vous, le titre, le bouton */
  function vise(t, v, dt, p) {
    if (R.souris && t - R.tSouris < 3.2) { const dx = R.souris[0] - v.x, dy = -(R.souris[1] - v.y), f = v.px * 34; return { x: .31 * Math.tanh(dx / f * 1.25), y: .22 * Math.tanh(dy / f * 1.3), vif: 13 }; }
    if (lent.r < 1) return { x: 0, y: 0, vif: 10 };                                            // appareil lent : il ne s'occupe pas tout seul
    if (t > R.tSaut) { const n = Math.floor(hasard(t) * 6); R.saut = [[0, 0], [0, 0], [.10, .17], [-.12, .15], [.22, .02], [0, 0]][n]; R.tSaut = t + (n === 0 || n === 1 || n === 5 ? 2.2 + 2.5 * hasard(t + 1) : .7 + .8 * hasard(t + 2)); }
    return { x: R.saut[0], y: R.saut[1], vif: 26 };
  }
  let montree = false, minuterie = 0; function demander(ms) { clearTimeout(minuterie); if (demande || window.__heure != null) return; if (ms > 0) minuterie = setTimeout(() => demander(0), ms); else demande = requestAnimationFrame(() => { image(); lent.suite = demande > 0; }); }

  const pointe = e => { const b = (lieu === 'bas' ? couche : colle).getBoundingClientRect(); R.souris = [e.clientX - b.left, e.clientY - b.top]; R.tSouris = heure(); demander(0); };
  addEventListener('pointermove', pointe, { passive: true }); addEventListener('pointerdown', pointe, { passive: true });
  addEventListener('scroll', () => demander(0), { passive: true });
  // « Approchez » : on descend jusqu'à l'assiette vue de dessus
  approche.addEventListener('click', e => { e.preventDefault(); e.stopImmediatePropagation(); const top = racine.classList.contains('sans-gl') ? etapes[1].getBoundingClientRect().top + scrollY - 90 : scene.offsetTop + (G ? G.haut2 : scene.offsetHeight - innerHeight) * .36; scrollTo({ top, behavior: calme.matches ? 'instant' : 'smooth' }); });
  touche.addEventListener('click', () => { R.tClin = heure(); R.prochain = R.tClin + 4; demander(0); });

  async function demarre() {      // peut être rappelée si la carte graphique perd la mémoire
    try { if (window.SANS_GL) throw 0; oeil = new window.Oeil(toile); if (!oeil.gl) throw 0; await Promise.all([oeil.prepare('', ['img/dessus.webp', 'img/ombre.webp', 'img/dessus2.webp', 'img/section.webp']), document.fonts.ready]); }
    catch (e) { oeil = null; secours(); if (e) console.warn(e); return; }
    chauffe(); mesure(); if (!demarre.vu) { demarre.vu = true; surveille(); } demander(0);
  }
  /* le tout premier dessin de chaque matière accroche (surtout sous Windows) : on les dessine une fois, en tout petit, derrière l'image d'attente */
  function chauffe() {
    toile.width = 68; toile.height = 44; const V = { dpr: 1, px: 2, x: 34, y: 24, regard: [0, 0], pupille: .9, onde: .01, temps: 0, cilsBat: 0, cible: [0, 0, 0], serre: 1 };
    [{ ouvre: .5, rond: 0, cils: 1, phi: 0, coupe: -6, monte: 0 }, { ouvre: 1, rond: .5, cils: .5, phi: .8, coupe: -3, monte: .8 }, { ouvre: 1.02, rond: 1, cils: 0, phi: 1.42, coupe: -.5, monte: 1 }].forEach(e => oeil.dessine({ ...E, ...V, ...e })); oeil.gl.readPixels(0, 0, 1, 1, oeil.gl.RGBA, oeil.gl.UNSIGNED_BYTE, new Uint8Array(4));
  }
  function surveille() {
    let l = innerWidth; new ResizeObserver(() => { if (!oeil) return; if (innerWidth !== l || (lieu === 'haut' && Math.abs(colle.clientHeight - G.HT) > 1) || (lieu === 'bas' && Math.abs(couche.clientHeight - Gb.H) > 1)) { l = innerWidth; const ou = lieu; lieu = 'haut'; mesure(); lieu = ou; if (ou === 'bas') mesure(); cancelAnimationFrame(demande); demande = 0; image(); } }).observe(document.body);
  }
  /* sans carte graphique : les mêmes moments en images fixes, et l'on reste où l'on en était */
  function secours() {
    const h = scene.offsetHeight, y = scrollY, passe = y > scene.offsetTop + h - innerHeight / 2, k = dire.k || 0; racine.classList.add('sans-gl'); [p1, p2, mot].forEach(e => e.removeAttribute('style')); touche.hidden = true;
    if (passe) scrollTo({ top: y + scene.offsetHeight - h, behavior: 'instant' }); else if (k) scrollTo({ top: etapes[k].getBoundingClientRect().top + scrollY - 90, behavior: 'instant' });
  }
  // la carte graphique a tout oublié (téléphone resté longtemps en poche) : on recommence, et si elle ne revient pas, les images fixes
  let perte = 0; toile.addEventListener('webglcontextlost', e => { e.preventDefault(); oeil = null; clearTimeout(perte); perte = setTimeout(() => { if (!oeil) secours(); }, 4000); });
  toile.addEventListener('webglcontextrestored', () => { clearTimeout(perte); if (!racine.classList.contains('sans-gl')) demarre(); });
  window.papilles = { E, R, D, image, mesure, get lieu() { return lieu; }, get G() { return G; }, get Gb() { return Gb; }, get finesse() { return lent.r; }, finir() { avance = 99; demander(0); }, demarre };
  demarre();
})();
