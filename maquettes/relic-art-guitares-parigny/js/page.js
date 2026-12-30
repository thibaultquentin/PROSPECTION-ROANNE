/* Relic'Art Guitares : la page. Un seul nombre commande l'accueil, l'âge du vernis (0 à 10) :
   les lettres, la guitare, le bouton et le soleil en découlent. Ensuite, c'est le défilement qui mène. */
(function () {
'use strict';
const RAG = window.RAG, doc = document, racine = doc.documentElement;
const $ = s => doc.querySelector(s), $$ = s => Array.from(doc.querySelectorAll(s));
const borne = (x, a, b) => Math.min(b, Math.max(a, x)), mele = (a, b, t) => a + (b - a) * t;
const lisse = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const doux = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const calme = window.matchMedia('(prefers-reduced-motion: reduce)');
const params = new URLSearchParams(location.search);
const RAD = Math.PI / 180, DEBOUT = '(orientation: portrait), (max-width: 860px) and (min-height: 521px)',
  DESSOUS = '(max-aspect-ratio: 87/100), (max-width: 599px) and (orientation: portrait), (max-width: 599px) and (min-height: 521px)';      // les mêmes que dans style.css

/* ================================================================ l'état */
const E = {
  A: 0, cible: 10, arrivee: 0, pose: 0, trop: 0,
  teinte: RAG.teintes.findIndex(t => t.nom === 'Sonic Blue'), usure: 'medium', forfait: 'complet', presse: false,
  page: null, versPage: null, lettres: null, souris: [0, 0], visee: [0, 0], defile: 0, age: .72, tour: 0, fin: 10
};
let moteur = null, toile = $('#toile'), W = 1, H = 1, dpr = 1, dessinable = false, boucle = 0, dernier = 0;
const lieu = {};                 // mesures de la page, refaites à chaque changement de taille

/* ================================================================ couleurs de la page */
const teinteLin = i => RAG.lin(RAG.teintes[i].hex);
const BLANC = RAG.lin('ebeae0'), ROUGE = RAG.lin('d23c2c'), SONIC = RAG.lin('a8d0db');
const lab = l => { const f = v => v > .008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116; const x = f((.4124 * l[0] + .3576 * l[1] + .1805 * l[2]) / .9505), y = f(.2126 * l[0] + .7152 * l[1] + .0722 * l[2]), z = f((.0193 * l[0] + .1192 * l[1] + .9505 * l[2]) / 1.089); return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
const ecart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
/* les lettres sont rouges, sauf si la page l'est déjà */
const teinteLettres = page => ecart(page, ROUGE) > 52 ? ROUGE : ecart(page, BLANC) > 40 ? BLANC : SONIC;
function peintPage() {
  const l = E.page, c = RAG.css(l);
  if (c === peintPage.c) return; peintPage.c = c;
  racine.style.setProperty('--page', c);
  racine.style.setProperty('--neuf', RAG.css(E.neuf));
  const cl = RAG.lum(l); racine.classList.toggle('nuit', cl < .195); racine.classList.toggle('mi', cl >= .195 && cl < .31);
  const m = $('meta[name=theme-color]'); if (m) m.content = c;
}

/* ================================================================ mesures */
function mesure() {
  const de = doc.documentElement, cale = $('.cale'); gardeLaPlace();
  W = de.clientWidth; H = cale.offsetHeight || innerHeight;
  const vh = lieu.vh = $('#accueil').offsetHeight, haut = e => { const r = e.getBoundingClientRect(); return r.top + scrollY; };
  lieu.debout = matchMedia(DEBOUT).matches; lieu.bas = !lieu.debout && vh < 520;
  /* fenêtre étroite mais peu haute (volet à côté d'une conversation) : l'accueil et la fin gardent la composition de l'ordinateur, le texte à côté
     de la guitare ; empilés, il ne lui resterait qu'une bande de cent pixels. À 0,87 de large pour 1 de haut, elle est aussi grande des deux façons */
  lieu.cote = !matchMedia(DESSOUS).matches;
  const m = lieu.marge = parseFloat(getComputedStyle($('.entete')).paddingLeft);
  /* le mot : cinq lettres et un bouton, sur toute la largeur */
  const J = lieu.cote ? F.large : F.etroit, dispo = W - 2 * m; if (lieu.jeu !== J) { lieu.jeu = J; for (const k in cache) if (k !== 'bouton') delete cache[k]; }
  const h = Math.min(dispo / J.long, vh * (lieu.bas ? .25 : .292));
  const lg = $('.logo'), logoB = lg.offsetTop + lg.offsetHeight, accentG = m + h * (J.X[1] + J.l * .36);
  const y0 = accentG < lg.offsetLeft + lg.offsetWidth + 14 || !lieu.cote ? logoB + 10 + h * .30 : Math.max(44 + h * .27, 84);
  lieu.lettres = { h, x: m, y: lieu.bas ? logoB + 4 + h * .30 : y0 };
  const bas = lieu.lettres.y + h;
  const t = $('.accroche').getBoundingClientRect(), th = haut($('#accueil'));
  const tx = t.left, ty = t.top + scrollY - th;
  const P = lieu.poses = { accueil: pose(bas, h, m, tx, ty, vh) };
  /* la fin reprend la composition de l'accueil */
  const f = $('#fin'), tf = $('#fin-texte'); P.fin = pose(bas, h, m, tf.offsetLeft, tf.offsetTop, f.offsetHeight);
  /* les gestes */
  const U = lieu.debout ? Math.min(W / 390, vh / 640) : Math.min(W / 1440, vh / 800);
  lieu.textes = [];
  const g = lieu.gestes = $$('.geste').map(e => {
    const t = e.querySelector('.texte'); t.style.opacity = '';
    if (!lieu.debout) { const r = t.getBoundingClientRect(); return r.top + scrollY + r.height / 2 - vh / 2; }
    /* debout : le texte reste collé en bas, la guitare est au-dessus */
    const tl = t.offsetHeight, y = Math.min(vh * .585, vh - tl - 20); t.style.setProperty('--haut', y + 'px');
    const de = haut(e) + parseFloat(getComputedStyle(e).paddingTop) - y, a = haut(e) + e.offsetHeight - tl - y;
    lieu.textes.push({ t, y, bas: a + y }); return (de + a) / 2;
  });
  lieu.voile = 100 * Math.min(...lieu.textes.map(t => t.y), H) / H;
  if (lieu.debout) {
    P.bras = { o: [-9.2, -5, 0], x: W * .56, y: vh * .30, ech: 21 * U, rz: -10, ry: 14, rx: -6, z: 60 };
    P.mediator = { o: [.6, 11.5, 0], x: W * .5, y: vh * .30, ech: 17.5 * U, rz: 7, ry: -10, rx: 8, z: 60 };
    P.boucle = { o: [-2.4, 8.4, -4.4], x: W * .5, y: vh * .30, ech: 14.5 * U, rz: 6, ry: 188, rx: 4, z: 90 };
    P.pouce = { o: [0, 47, -1], x: W * .5, y: vh * .30, ech: 33 * U, rz: 32, ry: 176, rx: 0, z: 80 };
  } else {
    P.bras = { o: [-8.6, -5, 0], x: W * .665, y: vh * .52, ech: 41 * U, rz: -9, ry: 15, rx: -7, z: 90 };
    P.mediator = { o: [1.5, 11.2, 0], x: W * .725, y: vh * .5, ech: 29 * U, rz: 8, ry: -12, rx: 9, z: 90 };
    P.boucle = { o: [-2.2, 8.6, -4.4], x: W * .725, y: vh * .5, ech: 27 * U, rz: 7, ry: 189, rx: 5, z: 150 };
    P.pouce = { o: [0, 45.5, -1], x: W * .69, y: vh * .5, ech: 58 * U, rz: 27, ry: 174, rx: 0, z: 120 };
  }
  /* puis elle sort par le haut, toute entière et son ombre avec : on ne cesse de la dessiner qu'une fois dehors */
  const pb = P.pouce, ps = P.sortie = Object.assign({}, pb, { o: [0, 20, -1], x: pb.x + W * .1, y: 0, rz: pb.rz + 14, ech: pb.ech * .66 }), q = place(ps);
  ps.y = -vh * .25 - Math.max(...[[-12, -19], [12, -19], [-17, -12], [17, -12], [-17, 30], [17, 30]].map(c => H / 2 - q.M[13] - M3.app(q.R, [c[0], c[1], 0])[1] * q.ech));
  /* la plaque géante, et son texte */
  const b = $('#bleue'); lieu.bleue = haut(b); lieu.bleueH = b.offsetHeight - vh;
  const couche = lieu.debout && !lieu.bas;
  const ep = couche ? Math.min(W * 1.22 / 25.4, vh * .92 / 39.5) : Math.min(W * .84 / 39.5, vh * (lieu.bas ? 1.14 : .86) / 25.6);
  const cx = .85, cy = 9.1;                                  // milieu de la plaque
  lieu.plaque = { ech: ep, rz: couche ? 0 : -90, o: [cx, cy, 0], x: W / 2, y: vh / 2 };
  const l = couche ? 25.4 * ep : 39.5 * ep, k = couche ? 39.5 * ep : 25.6 * ep;
  const zone = couche ? { x: 2.25, y: 9.75, l: 13, h: 13.7 } : { x: 2.0, y: 10, l: 13, h: 13.3 };      // la plus grande place où écrire
  for (const e of $$('.plaque')) {
    e.style.width = l + 'px'; e.style.height = k + 'px';
    const s = e.style, tx2 = couche ? (zone.x - cx) * ep : (zone.y - cy) * ep, ty2 = couche ? -(zone.y - cy) * ep : (zone.x - cx) * ep;
    s.setProperty('--tl', zone.l * ep + 'px'); s.setProperty('--tx', l / 2 + tx2 + 'px'); s.setProperty('--ty', k / 2 + ty2 + 'px');
    const tx3 = e.querySelector('.dessus, .dessous');
    for (let k = 1; k > .6; k -= .04) { s.setProperty('--th', borne(ep * 1.62, 20, 50) * k + 'px'); s.setProperty('--tp', borne(ep * .70, 14.5, 21) * k + 'px'); if (tx3.offsetHeight <= zone.h * ep) break; }
  }
  const svg = $('#empreinte'); if (svg && lieu.contour) { svg.setAttribute('viewBox', `0 0 ${l} ${k}`); svg.firstElementChild.setAttribute('d', 'M' + lieu.contour.map(p => { const X = (p[0] - cx) * ep, Y = (p[1] - cy) * ep; return couche ? [l / 2 + X, k / 2 - Y] : [l / 2 + Y, k / 2 + X]; }).map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z'); }
  /* la vôtre, la fin */
  lieu.votre = haut($('#la-votre')); lieu.fin = haut($('#fin')); lieu.finH = $('#fin').offsetHeight;

  const pl = $('#plateau'); lieu.plateau = haut(pl); lieu.plateauFin = haut(pl) + pl.offsetHeight;
  /* des repères le long de la page, les mêmes à toutes les tailles : chaque geste, la plaque, puis chaque morceau de texte au tiers de l'écran */
  let m0 = 0; lieu.large = W;
  const textes = $$('.nuancier, .trois, .total, .mois h2, .triptyque figure, .cote h2, .refus > div, .colonne h2, .papier, .fin').map(e => haut(e) - vh * .3);
  lieu.reperes = [0, ...g.map(y => y + lieu.plateau), lieu.bleue, lieu.bleue + lieu.bleueH, lieu.votre, ...textes, de.scrollHeight - innerHeight].map(y => (m0 = Math.max(m0, y)));
  finesse(); placeBouton();
}
/* téléphone que l'on tourne, fenêtre que l'on élargit : on garde sous les yeux la même partie de la page */
function retrouve(avant, y) {
  const ici = lieu.reperes; let i = avant.length - 2; while (i > 0 && avant[i] > y) i--;
  scrollTo({ top: mele(ici[i], ici[i + 1], borne((y - avant[i]) / Math.max(1, avant[i + 1] - avant[i]), 0, 1)), behavior: 'instant' });
  E.defile = scrollY - lieu.plateau; lieu.saut = true;
}
/* la guitare posée sous le mot, à côté du texte : (tx, ty) est le coin haut gauche du texte, bas le pied des lettres */
function pose(bas, h, m, tx, ty, vh) {
  if (!lieu.cote) {
    const libre = ty - bas - 26, e = Math.min(libre / 44, W / 38);
    return { o: [0, 7, 0], x: W * .5, y: ty - 4 - (libre - 43 * e) * .45 - 19.8 * e, ech: e, rz: -66, ry: 0, rx: 0, z: 40 };
  }
  /* aussi grande que possible : la corne du bas s'arrête avant le texte, le manche passe au-dessus de lui,
     et le corps ne mord que d'un sixième sur les lettres (il monte de 18,3 cm au-dessus de son milieu) */
  const libre = vh - bas, pente = .149;
  const e = borne(Math.min(libre / 34.5, (tx - 24 - m) / 44.9, (ty - 22 + pente * (tx - m) - bas + .17 * h) / 24.8), 5, 26);
  return { o: [0, 7.5, 0], x: m + e * 23.2, y: Math.min(bas + libre * .53, ty - 22 - 3 * e + pente * (tx - m - 23.2 * e)), ech: e, rz: -81.5, ry: 0, rx: 0, z: 62 };
}
/* finesse de l'image : celle de l'écran, plafonnée, et moindre en mouvement si l'appareil peine */
function finesse(q) {
  const max = moteur && moteur.leger ? 1.9e6 : 4.6e6;
  dpr = params.has('finesse') ? parseFloat(params.get('finesse')) : Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(max / (W * H))) * (q || (moteur && moteur.qualite) || 1);
}
/* mesure la cadence pendant le mouvement ; si baisser la finesse n'y change rien (écran bridé à 30 images), on la remet */
const cadence = { moy: 16, n: 0, avant: 0, fige: false };
function surveille(ecart) {
  const c = cadence; if (c.fige || params.has('finesse') || ecart > 260) return; c.moy += (ecart - c.moy) * .09; if (++c.n < 22 || c.moy < 27) return;
  if (c.avant && c.moy > c.avant * .9) { moteur.qualite = c.garde; c.fige = true; } else { c.garde = moteur.qualite || 1; c.avant = c.moy; moteur.qualite = Math.max(.45, c.garde * .8); if (moteur.qualite === .45) c.fige = true; }
  c.n = 0; c.moy = 20; finesse();
}
/* tout est immobile : une dernière image à pleine finesse */
function nette() { cadence.repos = 0; if (boucle || !dessinable) return; finesse(1); scene(performance.now()); cadence.nette = true; }
/* le bouton de volume, qui sert de point */
function bouton() { const l = lieu.lettres, d = l.h * .40; return { d, x: l.x + l.h * lieu.jeu.bouton + d / 2, y: l.y + l.h - d / 2 }; }
function placeBouton() {
  const b = bouton(), e = $('#bouton-age'), g = Math.max(8, (44 - b.d) / 2); e.style.cssText = `left:${b.x - b.d / 2 - g}px;top:${b.y - b.d / 2 - g}px;width:${b.d + 2 * g}px;height:${b.d + 2 * g}px`;
  /* « Tournez » : au-dessus du bouton, où il n'y a jamais rien ; sur un écran debout la place manque, il passe dessous, à gauche, où la corne de la guitare ne monte pas */
  const m = $('#mode'), l = m.offsetWidth || 74; m.style.left = (lieu.cote ? Math.min(b.x - Math.min(l, b.d) / 2, W - 6 - l) : b.x - b.d / 2 - 5 - l) + 'px'; m.style.top = b.y + (lieu.cote ? -b.d / 2 - 12 - (m.offsetHeight || 22) : b.d / 2 + 5) + 'px';
  const t = $('#trop'); t.style.right = lieu.marge + 'px'; t.style.top = b.y + b.d / 2 + 14 + 'px';
}

/* ================================================================ le soleil : une position entre 0 et 1, un tour par jour */
function soleil(ph) {
  const j = ph - Math.floor(ph), s = Math.sin(Math.PI * j), U = Math.max(W, H * 1.15) / 1440;
  return {
    L: [mele(-.86, .86, j < NUIT || j > 1 - NUIT ? mele(1 - NUIT, NUIT, lisse(0, 1, (j < .5 ? j + NUIT : j - 1 + NUIT) / (2 * NUIT))) : j), .60, .98], force: .60 + .40 * Math.pow(Math.max(s, 0), .5) / Math.pow(Math.sin(Math.PI * REPOS), .5),
    fen: { x: mele(-1.62, 1.62, j) * W * .72 + E.visee[0] * -120, y: H * .20 + E.visee[1] * 80, w: 430 * U, h: 640 * U, a: .20, f: 11.5 * lisse(0, .16, j) * lisse(1, .84, j), b: 1.1 },
    /* la tache de soleil sur la page est grande et floue ; le reflet dans la laque est petit et net */
    fenObjets: { x: mele(-1.5, 1.5, j) * W * .72 + E.visee[0] * -190, y: H * .235 + E.visee[1] * 110, w: 250 * U, h: 380 * U, a: .20, f: 10 * lisse(0, .16, j) * lisse(1, .84, j), b: .9 }, nuit: 1 - lisse(0, .2, j) * lisse(1, .8, j)
  };
}
const REPOS = .245, NUIT = .17;

/* ================================================================ les lettres selon l'âge */
const F = RAG.formes, M3 = RAG.M3, M4 = RAG.M4;
const cache = {};
function maille(nom, contour, centre, cle) {
  if (cache[nom] === cle) return; cache[nom] = cle;
  const g = F.lettre(contour, centre); moteur.maille(nom, g.v, g.i, 'f', true);
}
const tombe = u => u < .60 ? Math.pow(u / .60, 2.3) : u < .82 ? 1 - .085 * Math.sin(Math.PI * (u - .60) / .22) : 1 - .022 * Math.sin(Math.PI * (u - .82) / .18);
function lettres(A, y, x0, h, z, age, teinte) {
  const J = lieu.jeu, X = J.X, m = J.w / 2, n = J.l / 2, o = [], s = h / F.HAUT, ep = F.EP * s, e = (a, b) => borne((A - a) / (b - a), 0, 1);
  const pose = (nom, cx, cy, rot, g, zz, k) => { const R = M3.z(rot || 0); o.push({ M: M4.pose(R, s * (k || 1), x0 + cx * h - W / 2, H / 2 - (y + (1 - cy) * h), ep + (zz || 0) + z), R, ech: s, age, teinte, jaune: .30, lots: [{ maille: nom, prog: 'peinture', forme: [1, F.EP, 0, g] }] }); };
  /* N perd sa jambe et devient V */
  if (A < 2.2) { maille('l0', J.N, [m, .5], 'n'); pose('l0', m, .5, 0, 1.7); }
  else {
    const q0 = e(3.0, 5.6), q = q0 < 1 ? doux(q0) + .05 * Math.sin(Math.PI * q0) * q0 : 1;
    maille('l0', J.NV(q), [m, .5], 'v' + q.toFixed(3)); pose('l0', m, .5, 0, 1.7);
    const fente = e(2.2, 2.75), ch = e(2.75, 6.0), jc = [J.T / 2, J.B / 2];
    if (ch < 1) { maille('jambe', J.JAMBE, jc, 'j'); pose('jambe', jc[0] - .035 * fente - .05 * ch, jc[1] - .012 * fente - ch * ch * (H / h + .4), .02 * fente + .85 * ch, 1.7, -ep * .1); }
    /* la pointe saute et va se poser sur le E */
    const pc = [J.x * .36, (1 + J.B * 2) / 3], v = e(2.75, 5.0), w = v < 1 ? doux(v) : 1, choc = A > 5 ? .02 * Math.sin(Math.min(1, e(5, 5.7)) * Math.PI) : 0;
    maille('accent', J.ECLAT, pc, 'a');
    const ax = mele(pc[0] - .02 * fente, X[1] + n + .02, w), ay = mele(pc[1], 1 + J.x * .74 + .06, w) + 1.24 * w * (1 - w) + choc;
    pose('accent', ax, ay, mele(0, 1.93 - 2 * Math.PI, w), 5.2, 90 * 4 * w * (1 - w) * h / 235, mele(1, .96, w));
  }
  const choc = A > 5 ? -.018 * Math.sin(e(5, 5.6) * Math.PI) : 0;
  maille('l1', J.E, [n, .5], 'e'); pose('l1', X[1] + n, .5 + choc, 0, 3.4);
  /* U bascule et devient C */
  const v = e(1.5, 3.9), u = tombe(v), saut = Math.sin(Math.PI * Math.min(1, v / .60)), k = J.w < 1 ? borne(u, 0, 1) : 0, bl = J.w + (1 - J.w) * k, bh = 1 + (J.w - 1) * k;
  maille('l2', J.U(k), [bl / 2, bh / 2], 'u' + k.toFixed(3)); pose('l2', X[2] + m, .5 + .17 * saut, -Math.PI / 2 * u, 5.1, 12 * saut);
  /* V s'use en U */
  const r = doux(e(4.4, 8.0)); maille('l3', F.mele(J.V, J.U0, r), [m, .5], 'w' + r.toFixed(3)); pose('l3', X[3] + m, .5, 0, 6.8);
  pose('l1', X[4] + n, .5, 0, 8.5);
  return o;
}
function volume(A, y, x0, h, z, age) {
  if (!cache.bouton) { const g = F.bouton(264); moteur.maille('bouton', g.v, g.i, 'f'); cache.bouton = 1; }
  const d = h * .40, s = d / 2.54, R = M3.z(-A * 30 * RAD), x = x0 + h * lieu.jeu.bouton + d / 2;
  return { M: M4.pose(R, s, x - W / 2, H / 2 - (y + h - d / 2), 1 + z), R, ech: s, age, teinte: [1, 1, 1], lots: [{ maille: 'bouton', prog: 'plastique', forme: [1, 0, 1, 0] }] };
}

/* ================================================================ la guitare */
const rot = p => M3.mul(M3.z(p.rz * RAD), M3.mul(M3.y(p.ry * RAD), M3.x(p.rx * RAD)));
function place(p, dy) {
  const R = rot(p), a = M3.app(R, p.o), s = p.ech;
  return { R, ech: s, M: M4.pose(R, s, p.x - W / 2 - a[0] * s, H / 2 - (p.y + (dy || 0)) - a[1] * s, p.z + 4.4 * s * .5 - a[2] * s * .0 + (p.zz || 0)) };
}
const entre = (a, b, t) => { const o = { o: a.o.map((v, i) => mele(v, b.o[i], t)) }; for (const k of ['x', 'y', 'rz', 'ry', 'rx', 'z']) o[k] = mele(a[k], b[k], t); o.ech = Math.exp(mele(Math.log(a.ech), Math.log(b.ech), t)); return o; };

/* ================================================================ une image */
function scene(now) {
  const sy = scrollY, vh = lieu.vh, rel = sy - lieu.plateau, objets = [], P = lieu.poses;
  let ph = REPOS, masque = 1, sansSol = false, age = E.A / 10, haut = 700, nuit = 0;
  const g = lieu.gestes, s = E.defile, etapes = [0, ...g];
  const enFin = E.enFin;
  if (enFin) {
    /* le bas de page : la scène de l'accueil, avec la couleur et l'usure que l'on vient de choisir */
    const l = lieu.lettres, A = E.fin, a = A / 10, t = teinteLettres(E.page), z = lieu.cote ? 0 : 58; ph = REPOS + 3 * a;
    objets.push(...lettres(A, l.y, l.x, l.h, z, a, t), volume(A, l.y, l.x, l.h, z * .3, a));
    objets.push(Object.assign(place(P.fin), { age: E.age * a, teinte: E.guitare, voile: E.voileG, metal: E.metalG, lots: moteur.lots.tout, cordes: true }));
  } else {
    ph = REPOS + 3 * E.A / 10;
    /* 1. le mot de l'accueil, qui part avec la page */
    if (rel < vh * 1.02) {
      const l = lieu.lettres, y = l.y - rel, t = teinteLettres(E.page), z = lieu.cote ? 0 : 58;
      objets.push(...lettres(E.A, y, l.x, l.h, z, age, t), volume(E.A, y, l.x, l.h, z * .3, age));
    }
    const oa = racine.classList.contains('arrive') ? '' : (1 - lisse(vh * .03, vh * .24, rel)).toFixed(2); if (oa !== lieu.oa) { const t = $('.accroche'); lieu.oa = t.style.opacity = oa; t.style.pointerEvents = oa !== '' && oa < .1 ? 'none' : ''; }
    for (const q of lieu.textes) { const o = lisse(q.y - vh * .15, q.y - vh * .02, Math.min(q.y, q.bas - sy)).toFixed(2); if (o !== q.o) q.t.style.opacity = q.o = o; }
    /* 2. la guitare, de l'accueil aux gestes */
    const sortie = g[3] + vh * .62, dehors = sortie + vh * .40;
    /* la lumière avance un peu pendant les gestes, puis revient à sa place quand la guitare s'en va */
    ph += Math.min(s, dehors) / vh * .012 * (1 - lisse(g[3] + vh * .1, dehors, s));
    if (s < dehors + 2) {
      const cle = [P.accueil, P.bras, P.mediator, P.boucle, P.pouce, P.sortie], T = [0, ...g, dehors];
      let i = 0; while (i < T.length - 2 && s > T[i + 1]) i++;
      const long_ = T[i + 1] - T[i], arret = i === 0 ? 0 : vh * .20; let t = borne((s - T[i] - arret) / Math.max(1, long_ - arret * (i === 4 ? 1 : 2)), 0, 1);
      if (i === 0) t = borne((s - vh * .02) / Math.max(1, long_ - vh * .16), 0, 1);
      if (calme.matches) t = t < .5 ? 0 : 1;
      const p = entre(cle[i], cle[i + 1], i === 0 || i === 4 ? lisse(0, 1, t) : doux(t));
      if (i === 0) p.zz = 60 * Math.sin(Math.PI * t);
      if (i === 2) p.zz = 260 * Math.sin(Math.PI * t) * (lieu.debout ? .5 : 1);
      const pos = place(p);
      /* l'usure se refait sous les yeux, geste après geste */
      const retour = 1 - lisse(vh * .10, g[0] - vh * .55, s), us = (k, a, b) => lisse(g[k] - vh * a, g[k] + vh * b, s);
      const n = .97, base = E.A / 10 * retour;
      const ages = { peinture: Math.max(base, .05 + n * us(0, .36, .34)), plastique: Math.max(base, us(1, .36, .30)), metal: Math.max(base, .9 * us(1, .9, .2)), bois: Math.max(base, us(3, .40, .30)), corde: Math.max(base, .5 * us(1, .9, .2)) };
      const o = Object.assign(pos, { age: 1, ages, ageDos: Math.max(base, .05 + n * us(2, .30, .34)), teinte: E.neuf, voile: E.voile, metal: E.metal, lots: moteur.lots.tout, cordes: true });
      if (E.pose < 1) {                                      // à l'arrivée, on la pose sur la page
        const q = 1 - Math.pow(1 - E.pose, 3.2), k = 1 - q; o.M[12] += k * W * (lieu.cote ? .95 : .9); o.M[13] += k * H * .10; o.M[14] += 420 * k;
      }
      objets.push(o);
      if (lieu.debout) masque = 1 - lisse(vh * .25, g[0] - vh * .15, s) * (1 - lisse(g[3] + vh * .3, sortie, s));
    }
    /* 3. la plaque géante */
    const q = (sy - lieu.bleue) / lieu.bleueH, yb = Math.max(-1.2, Math.min(0, q)) ;
    if (sy > lieu.bleue - vh * 1.1 && q < 1.0 + vh / lieu.bleueH) {
      const pp = lieu.plaque, dy = sy < lieu.bleue ? lieu.bleue - sy : q > 1 ? -(q - 1) * lieu.bleueH : 0;
      const dv = lisse(.30, .44, q), v = lisse(.42, .80, q), d = v * v;
      const f = { o: pp.o, x: pp.x + d * W * .25, y: pp.y + dy - d * vh * 1.75, ech: pp.ech, rz: pp.rz - 24 * d, ry: 13 * lisse(.42, .55, q) * (lieu.debout ? 0 : 1), rx: (lieu.debout ? -13 : 9) * lisse(.42, .55, q), z: 0 };
      f.zz = 190 * lisse(.42, .62, q);
      if (q < .9) {
        const R = rot(f), a = M3.app(R, f.o), e = f.ech; const M = M4.pose(R, e, f.x - W / 2 - a[0] * e, H / 2 - f.y - a[1] * e, f.zz + 1);
        objets.push({ M, R, ech: e, age: .12, teinte: E.neuf, lots: [{ maille: 'm3g2', prog: 'plastique', forme: [0, 0, 1, 0] }] });
        lieu.vis.forEach((c, i) => {                         // les vis sortent l'une après l'autre
          const k = lisse(.27 + i * .007, .345 + i * .007, q), sortiV = lisse(.33 + i * .007, .43 + i * .007, q); if (sortiV >= 1) return;
          const zv = .20 + k * 1.7 + sortiV * 3, Rv = M3.mul(R, M3.z(k * 14 + i * 1.3 + .4)), w = M3.app(R, [c[0], c[1], zv]);
          const dx = sortiV * sortiV * W * .06 * (i % 2 ? 1 : -1), dyv = sortiV * sortiV * vh * 1.2;
          objets.push({ M: M4.pose(Rv, e, M[12] + w[0] * e + dx, M[13] + w[1] * e - dyv, M[14] + w[2] * e), R: Rv, ech: e, age: .1, teinte: [1, 1, 1], lots: [{ maille: 'vis', prog: 'metal', forme: [0, 0, 0, 0] }, { maille: 'croix', prog: 'plastique', forme: [3, 0, 0, 0] }] });
        });
        /* le texte imprimé sur la plaque part avec elle */
        const R0 = M3.z(-pp.rz * RAD), Q = M3.mul(R, R0), t = $('.haut .plaque').style;
        t.transform = q <= .42 ? 'none' : `matrix3d(${[Q[0], -Q[1], Q[2], 0, -Q[3], Q[4], -Q[5], 0, Q[6], -Q[7], Q[8], 0, f.x - pp.x, f.y - pp.y - dy, f.zz + .23 * e, 1].map(v => +v.toFixed(5)).join(',')})`;
        t.visibility = 'visible';
      } else $('.haut .plaque').style.visibility = 'hidden';
      const vu = q > .40 ? 'visible' : 'hidden'; if (vu !== lieu.vuDessous) { lieu.vuDessous = vu; $('#empreinte').style.visibility = vu; $('.dessous').style.visibility = vu; }
      haut = 900;
    }
    /* 4. la vôtre */
    const pv = $('#place').getBoundingClientRect();
    if (pv.top < H && pv.bottom > -200 && sy > lieu.votre - H) {
      /* debout, on s'approche du corps : le manche sort de l'écran à droite */
      const seul = E.vu, pres = lieu.debout && W < 700 && seul === 'complet', long_ = seul === 'corps' ? 47 : seul === 'manche' ? 72 : pres ? 47 : 102, large = seul === 'manche' ? 9 : 34;
      const e = Math.min(pv.width / long_, pv.height / large), mil = seul === 'corps' || pres ? 7.7 : seul === 'manche' ? 51 : 34.3;
      const p = { o: [seul === 'manche' ? 0 : -.6, mil, 0], x: pres ? pv.left + 24.5 * e : pv.left + pv.width / 2, y: pv.top + pv.height / 2, ech: e, rz: -90 + (seul === 'complet' ? pres ? 4 : 1.2 : 3), ry: 0, rx: 0, z: 14 };
      const t = E.tour; if (t > 0) p.zz = 90 * Math.sin(Math.PI * t);
      const pos = place(p); if (t > 0) { const S = M3.mul(M3.z(p.rz * RAD), M3.y((t < .5 ? t : t - 1) * 180 * RAD)); const a = M3.app(S, p.o); pos.R = S; pos.M = M4.pose(S, e, p.x - W / 2 - a[0] * e, H / 2 - p.y - a[1] * e, 14 + 2.2 * e + p.zz); }
      const L = moteur.lots, lots = seul === 'corps' ? L.corps : seul === 'manche' ? L.manche : L.tout;
      objets.push(Object.assign(pos, { age: E.age, teinte: E.guitare, voile: E.voileG, metal: E.metalG, lots, cordes: seul === 'complet', cavites: seul === 'corps' }));
    }
  }
  const so = soleil(ph), m = lieu.masque = masque; if (enFin) so.fen.y -= H * .16;
  const mk = m > .999 ? 'none' : `linear-gradient(#000 ${mele(100, lieu.voile - 8.5, 1 - m).toFixed(1)}%, transparent ${mele(125, lieu.voile + 7.5, 1 - m).toFixed(1)}%)`;
  if (mk !== toile._m) { toile._m = mk; toile.style.maskImage = mk; toile.style.webkitMaskImage = mk; }
  lieu.guitare = objets.find(o => o.cordes) || null; if (lieu.guitare) lieu.guitare.vib = E.vib;
  /* même sans rien à poser, la page garde sa lumière ; elle s'efface pendant que « La vôtre » s'en va, avant que la toile ne quitte l'écran */
  const reste = enFin ? 1 : 1 - lisse(lieu.plateauFin - H * .72, lieu.plateauFin - H * .08, sy);
  if (!objets.length && !reste) { if (!scene.vide) { scene.vide = true; moteur.gl.clearColor(0, 0, 0, 0); moteur.gl.clear(moteur.gl.COLOR_BUFFER_BIT); } return; }
  scene.vide = false;
  const cle = .735 * so.force;
  moteur.dessine({ W, H, dpr, D: 2400, L: so.L, key: [cle, cle * .975, cle * .92], ciel: [.40, .42, .45], page: E.page, objets, fen: so.fen, fenObjets: so.fenObjets, naissance: enFin ? .36 : 0, haut, zN: 1900,
    reflet: .0095 * reste * (1 - .35 * (enFin ? E.fin / 10 : age)), refletFlou: .03 + .05 * (enFin ? E.fin / 10 : age), jour: [so.L[0] * .75, .75, .10 * reste, .10 * so.nuit * reste], flou: .17 });
}

/* ================================================================ la boucle : elle s'arrête dès que rien ne bouge */
function reveille() { if (!dessinable) { couleurs(1e4); return; } if (!boucle) { dernier = 0; boucle = requestAnimationFrame(tour); } }
function tour(now) {
  boucle = 0; if (!dessinable) return;
  if (dernier) surveille(now - dernier); if (cadence.nette) { cadence.nette = false; finesse(); }
  const passe = dernier ? now - dernier : 16, dt = Math.min(50, passe); dernier = now; let encore = false;
  if (E.arrivee) {
    const v = scrollY > lieu.vh * .25 ? 1.8 : 1; E.temps = (E.temps || 0) + Math.min(160, passe) / 1000 * v;
    const k = E.temps; E.pose = borne((k - .10) / .95, 0, 1); if (k > .78) racine.classList.remove('arrive');
    const a = borne((k - 1.45) / 4.5, 0, 1); E.A = 10 * (a < 1 ? .5 * a + .5 * lisse(0, 1, a) : 1);
    if (a >= 1) { E.arrivee = 0; E.pose = 1; finArrivee(); }
    encore = true;
  } else if (Math.abs(E.cible - E.A) > .002) { E.A += (E.cible - E.A) * (1 - Math.exp(-dt / 90)); if (Math.abs(E.cible - E.A) <= .002) E.A = E.cible; encore = true; }
  if (E.animFin) { encore = E.animFin(now) || encore; }
  /* la scène suit le défilement au temps réel, même sur un appareil lent ; un grand saut ne rejoue pas toute la page */
  const c = 1 - Math.exp(-passe / (calme.matches ? 1 : 85)), d = scrollY - lieu.plateau - E.defile;
  if (Math.abs(d) > .3) { E.defile += Math.abs(d) > lieu.vh * 3 ? d : d * c; encore = true; } else E.defile += d;
  if (freineCordes(dt)) encore = true;
  for (const i of [0, 1]) { const x = E.souris[i] - E.visee[i]; if (Math.abs(x) > .002) { E.visee[i] += x * (1 - Math.exp(-dt / 160)); encore = true; } }
  if (couleurs(dt)) encore = true;
  if (E.tourne) { E.tour += dt / 620; if (E.tour >= .5 && E.vu !== E.forfaitVu) E.vu = E.forfaitVu; if (E.tour >= 1) { E.tour = 0; E.tourne = false; } encore = true; }
  const av = { soft: .40, medium: .72, hard: 1 }[E.usure]; if (Math.abs(av - E.age) > .002) { E.age += (av - E.age) * (1 - Math.exp(-dt / 260)); encore = true; }
  scene(now);
  clearTimeout(cadence.repos);
  if (encore) boucle = requestAnimationFrame(tour); else if (moteur.qualite < 1) cadence.repos = setTimeout(nette, 140);
}
/* d'une teinte à l'autre en une demi-seconde, à pas égaux pour l'œil (rouge, vert, bleu, voile, métal) */
const mue = {};
function mueVers(cle, vers, dt) {
  const m = mue[cle] || (mue[cle] = { vers, est: vers, t: 1 });
  if (vers.some((v, i) => v !== m.vers[i])) { m.de = m.est; m.vers = vers; m.t = 0; }
  if (m.t < 1) {
    m.t = calme.matches ? 1 : Math.min(1, m.t + dt / 480); const k = .4 * m.t * (2 - m.t) + .6 * lisse(0, 1, m.t);
    m.est = m.t < 1 ? vers.map((v, i) => Math.pow(mele(Math.sqrt(m.de[i]), Math.sqrt(v), k), 2)) : vers;
  }
  return m.est;
}
/* la page prend la teinte choisie, et jaunit entre l'accueil et la plaque ; en Freestyle, la guitare a la sienne */
function couleurs(dt) {
  const cinq = i => { const t = RAG.teintes[i]; return [...teinteLin(i), t.voile, t.metal]; }, p = mueVers('page', cinq(E.teinte), dt), g = mueVers('guitare', cinq(E.libre != null ? E.libre : E.teinte), dt);
  E.neuf = p.slice(0, 3); E.voile = p[3]; E.metal = p[4]; E.guitare = g.slice(0, 3); E.voileG = g[3]; E.metalG = g[4];
  const s = scrollY - lieu.plateau, a = E.enFin ? E.fin / 10 : lisse(lieu.vh * .5, (lieu.bleue || 1) - lieu.plateau - lieu.vh * .2, s);
  E.page = RAG.vieillit(E.neuf, a); peintPage(); return mue.page.t < 1 || mue.guitare.t < 1;
}

/* ================================================================ l'accueil : arrivée, bouton de volume */
function finArrivee() { racine.classList.remove('arrive'); $('#bouton-age').classList.add('la'); const m = $('#mode'); m.classList.add('la'); E.cible = E.A = 10; ditAge(); setTimeout(RAG.son.prepare, 1200); }
function ditAge() { const v = Math.round(E.cible), b = $('#bouton-age'); b.setAttribute('aria-valuenow', v); b.setAttribute('aria-valuetext', v + (v === 0 ? ', neuve' : v === 10 ? ', vécue' : '')); }
/* l'étiquette sous le bouton : la page y répond quand on insiste */
function dit(html, duree) { const t = $('#trop'); if (!E.trop || t.dataset.dit !== html) { t.innerHTML = html; t.dataset.dit = html; } t.classList.add('la'); clearTimeout(E.trop); E.trop = setTimeout(tais, duree); }
function tais() { clearTimeout(E.trop); E.trop = 0; $('#trop').classList.remove('la'); }
function regle(v) {
  E.arrivee = 0; E.pose = 1; $('#mode').classList.remove('la');
  if (E.trop && v < 9.5) tais();                              // on la remet à neuf : la réponse d'avant ne vaut plus
  if (v > 10.8) dit('<b>On s’arrête à 10.</b>« Des craquelures réalistes sont des craquelures discrètes. »', 3800);
  E.cible = borne(v, 0, 10); ditAge(); reveille();
}
function brancheBouton() {
  const b = $('#bouton-age'); let prise = null;
  const angle = e => { const r = b.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  b.addEventListener('pointerdown', e => { b.setPointerCapture(e.pointerId); prise = { a: angle(e), v: E.cible, t: 0, y: e.clientY, x: e.clientX }; e.preventDefault(); b.focus({ preventScroll: true }); });
  b.addEventListener('pointermove', e => { if (!prise) return; let a = angle(e), d = a - prise.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; prise.a = a; prise.t += d; const v = prise.v + prise.t / (30 * RAD); regle(v); if (v > 13 || v < -3) { prise.v = E.cible; prise.t = 0; } });
  const lache = () => { prise = null; }; b.addEventListener('pointerup', lache); b.addEventListener('pointercancel', lache);
  b.addEventListener('keydown', e => { const k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 3, PageDown: -3 }[e.key]; if (k) { e.preventDefault(); regle(Math.round(E.cible) + k); } else if (e.key === 'Home') { e.preventDefault(); regle(0); } else if (e.key === 'End') { e.preventDefault(); regle(10); } });
}

/* ================================================================ les cordes : on peut les gratter
   En passant dessus, elles frémissent ; en appuyant, elles sonnent. Vieille, la guitare est un peu fausse : il ne la règle pas. */
const AMPLE = [.42, .39, .35, .32, .27, .24], REPLI = [1150, 1050, 940, 840, 740, 640];       // largeur du fuseau (cm), temps qu'il met à se refermer (ms)
E.vib = new Float32Array(6);
function freineCordes(dt) {
  const o = lieu.guitare; let bouge = false;
  for (let k = 0; k < 6; k++) if (E.vib[k]) { E.vib[k] *= Math.exp(-dt / REPLI[k]); if (E.vib[k] * (o ? o.ech : 10) < .16) E.vib[k] = 0; bouge = true; }
  return bouge;
}
/* où passent les six cordes à l'écran, entre les pontets et le sillet */
function lignes() {
  const o = lieu.guitare; if (!o || !dessinable || o.R[8] < .35) return null;
  const M = o.M, r = toile.getBoundingClientRect(), D = 2400;
  const voit = p => { const v = [0, 1, 2].map(i => M[i] * p[0] + M[4 + i] * p[1] + M[8 + i] * p[2] + M[12 + i]), s = D / (D - v[2]); return [r.left + W / 2 + v[0] * s, r.top + H / 2 - v[1] * s]; };
  return Array.from({ length: 6 }, (_, k) => [voit([mele(-2.72, 2.72, k / 5), .3, 1.08]), voit([mele(-1.74, 1.74, k / 5), 64.9, 1.2])]);
}
function gratte(k, ou, force, sonne, dans) {
  E.vib[k] = Math.max(E.vib[k], AMPLE[k] * (sonne ? .45 + .55 * force : .22)); reveille();
  if (!sonne) return;
  const o = lieu.guitare; RAG.son.note({ corde: k, force, ou, age: borne(!o ? 1 : o.ages ? o.ages.corde * 2 : o.age, 0, 1) }, dans);
  const q = performance.now(); E.grattees = (E.grattees || []).filter(x => q - x < 2500); E.grattees.push(q);
  if (E.grattees.length > 2 && E.A > 6 && !E.trop && scrollY < lieu.vh * .3) dit('<b>Elle sonne faux ?</b>C’est normal.<br>Il la vieillit, il ne la règle pas.', 5200);
}
function brancheCordes() {
  let main = null, avant = null;
  const touche = e => e.target.closest && !e.target.closest('a, button, input, select, textarea, label, .bouton-age, .entete'), texte = e => e.target.closest('h1, h2, h3, p');
  /* les cordes croisées par le trait qui va de a à b, dans l'ordre */
  const croise = (a, b, sonne, dt) => {
    const L = lignes(); if (!L) return;
    const dx = b[0] - a[0], dy = b[1] - a[1], v = borne(Math.hypot(dx, dy) / Math.max(4, dt) / 2.4, .3, 1), vues = [];
    L.forEach(([p, q], k) => {
      const ex = q[0] - p[0], ey = q[1] - p[1], d = dx * ey - dy * ex; if (Math.abs(d) < 1e-6) return;
      const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / d, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / d;
      if (t > 0 && t <= 1 && u >= 0 && u <= 1) vues.push([t, k, u]);
    });
    vues.sort((x, y) => x[0] - y[0]).forEach(([, k, u], i) => gratte(k, u, v, sonne, i * .014));
  };
  /* la corde la plus proche : distance, numéro, endroit */
  const pres = (x, y) => {
    let m = null; for (const [k, [p, q]] of (lignes() || []).entries()) {
      const ex = q[0] - p[0], ey = q[1] - p[1], l = ex * ex + ey * ey, u = ((x - p[0]) * ex + (y - p[1]) * ey) / l, d = Math.abs((x - p[0]) * ey - (y - p[1]) * ex) / Math.sqrt(l);
      if (u >= 0 && u <= 1 && (!m || d < m[0])) m = [d, k, u];
    } return m;
  };
  addEventListener('pointerdown', e => {
    if (e.button || !touche(e) || texte(e)) return; const m = pres(e.clientX, e.clientY); if (!m || m[0] > lieu.guitare.ech * 17) return;      // posé sur la guitare
    const doigt = e.pointerType !== 'mouse', touchee = m[0] <= Math.max(doigt ? 16 : 9, lieu.guitare.ech * .6) ? m : null;
    main = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), doigt, touchee, x0: e.clientX, y0: e.clientY }; RAG.son.reveille(); RAG.son.prepare();
    if (touchee && !doigt) gratte(m[1], m[2], .55, true);                              // au doigt, on attend de savoir s'il fait défiler la page
  });
  doc.addEventListener('mousedown', e => { if (main) e.preventDefault(); });            // on gratte, on ne sélectionne pas le texte
  addEventListener('pointermove', e => {
    const t = performance.now(), x = e.clientX, y = e.clientY;
    if (main && main.id === e.pointerId) {
      if (main.doigt && main.touchee !== false) { const l = Math.abs(x - main.x0); if (l < 7 || l < Math.abs(y - main.y0)) return; main.touchee = false; }
      croise([main.x, main.y], [x, y], true, t - main.t); Object.assign(main, { x, y, t }); return;
    }
    if (e.pointerType !== 'mouse' || calme.matches || !touche(e)) { avant = null; return; }
    if (avant && t - avant.t < 400) croise([avant.x, avant.y], [x, y], false, t - avant.t);
    avant = { x, y, t }; if (!RAG.son.prete) { const m = pres(x, y); if (m && m[0] < 40) RAG.son.prepare(); }
  }, { passive: true });
  const lache = e => {
    if (!main || main.id !== e.pointerId) return; const m = main; main = null; if (e.type !== 'pointerup') return;
    RAG.son.reveille(); if (m.doigt && m.touchee && Math.hypot(e.clientX - m.x0, e.clientY - m.y0) < 9) gratte(m.touchee[1], m.touchee[2], .55, true);
  };
  addEventListener('pointerup', lache); addEventListener('pointercancel', lache);
  /* « Écoutez » : les six cordes d'un seul geste, telles qu'il les rend */
  $('#ecoute').addEventListener('click', () => { RAG.son.reveille(); for (let k = 0; k < 6; k++) RAG.son.note({ corde: k, force: .7, ou: .2, age: 1 }, k * .042); });
}

/* ================================================================ la vôtre */
const PRIX = { complet: 650, corps: 400, manche: 400, libre: 500 };
const DIT = { soft: 'Elle a surtout connu son étui.', medium: 'Trente ans de samedis soir.', hard: 'Elle n’a jamais vu l’intérieur d’un étui.' };
const euro = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0') + '\u00a0€';
const LIBRE = ['Rangez le nuancier. En Freestyle, c’est lui qui décide de tout.', 'Là aussi, c’est lui.'];
const ditTeinte = t => colle(`${t.nom}. ${t.auto ? t.auto + ' ' : ''}${t.dit}`);
const delai = (piece, presse) => colle(`Hors transport. ${piece ? 'Prêt' : 'Prête'} dans ${presse ? 'deux' : 'trois'} mois environ, et rien à payer avant la fin.`);
function legende() {
  const libre = E.forfait === 'libre';
  $('#legende').textContent = libre ? colle(LIBRE[0]) : ditTeinte(RAG.teintes[E.teinte]); $('#dit-usure').textContent = colle(libre ? LIBRE[1] : DIT[E.usure]);
}
/* chaque phrase qui change garde la place de la plus longue : ce que l'on touche ne bouge pas sous le doigt */
function gardeLaPlace() {
  const dits = { '#legende': [colle(LIBRE[0]), ...RAG.teintes.map(ditTeinte)], '#dit-usure': [LIBRE[1], ...Object.values(DIT)].map(colle), '#delai': [delai(0, 0), delai(1, 1), delai(0, 1), delai(1, 0)] };
  for (const k in dits) {
    const e = $(k), c = e.cloneNode(); c.removeAttribute('id'); c.removeAttribute('aria-live'); c.style.cssText = `position:absolute;visibility:hidden;min-height:0;width:${e.clientWidth}px`; e.after(c); let h = 0;
    for (const t of dits[k].sort((a, b) => b.length - a.length).slice(0, 4)) { c.textContent = t; h = Math.max(h, c.offsetHeight); }
    c.remove(); e.style.minHeight = h + 'px';
  }
}
function calcule() {
  const piece = E.forfait === 'corps' || E.forfait === 'manche', sup = piece ? 100 : 150, p = PRIX[E.forfait] + (E.presse ? sup : 0);
  $('#prix').textContent = euro(p); $('#prix-presse').textContent = '+\u00a0' + euro(sup);
  $('#delai').textContent = delai(piece, E.presse);
  legende();
  $('#f-travail').value = E.forfait; $('#f-usure').value = E.usure; $('#f-presse').checked = E.presse; $('#f-couleur').value = E.forfait === 'libre' ? 'À lui de choisir' : RAG.teintes[E.teinte].nom;
  const c = teinteLin(E.teinte), s = $('#eclat').style; s.setProperty('--n', RAG.css(c)); s.setProperty('--v', RAG.css(RAG.vieillit(c, 1))); s.visibility = E.forfait === 'libre' ? 'hidden' : '';
}
function choisit(i, foc) {
  E.teinte = i; $$('.pastille').forEach((p, k) => { p.setAttribute('aria-checked', k === i); p.tabIndex = k === i ? 0 : -1; if (k === i && foc) p.focus(); });
  if (E.forfait === 'libre') { E.forfait = 'complet'; $('[name=forfait][value=complet]').checked = true; arreteLibre(); montre('complet'); }
  const bleu = RAG.teintes[i].nom === 'Sonic Blue'; $('#t-bleue').textContent = bleu ? 'Cette page était bleue.' : `Cette page était ${RAG.teintes[i].nom}.`;
  calcule(); reveille();
}
function montre(f) { const v = f === 'libre' ? 'complet' : f; E.forfaitVu = v; if (v === E.vu) return; if (calme.matches) { E.vu = v; reveille(); return; } E.tourne = true; if (E.tour >= .5 || !E.tour) E.tour = 0; reveille(); }
function libre() { const n = RAG.teintes.length; let k = E.libre; while (k === E.libre || k === E.teinte) k = Math.floor(Math.random() * n); E.libre = k; E.usure = ['soft', 'medium', 'hard'][Math.floor(Math.random() * 3)]; reveille(); }
function arreteLibre() { clearInterval(E.des); E.des = 0; E.libre = null; E.usure = ($('[name=usure]:checked') || {}).value || 'medium'; }
function brancheVotre() {
  const n = $('#nuancier');
  RAG.teintes.forEach((t, i) => {
    const b = doc.createElement('button'); b.type = 'button'; b.className = 'pastille'; b.setAttribute('role', 'radio'); b.setAttribute('aria-label', t.nom); b.title = t.nom;
    b.setAttribute('aria-checked', i === E.teinte); b.tabIndex = i === E.teinte ? 0 : -1; const l = RAG.lin(t.hex); b.style.setProperty('--n', RAG.css(l)); b.style.setProperty('--v', RAG.css(RAG.vieillit(l, 1)));
    b.addEventListener('click', () => choisit(i)); n.appendChild(b);
  });
  n.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return; e.preventDefault(); choisit((E.teinte + k + RAG.teintes.length) % RAG.teintes.length, true); });
  $('#reglages').addEventListener('change', e => {
    const c = e.target; if (c.name === 'usure') { if (E.forfait === 'libre') { E.forfait = 'complet'; $('[name=forfait][value=complet]').checked = true; arreteLibre(); } E.usure = c.value; }
    if (c.name === 'forfait') { E.forfait = c.value; if (c.value === 'libre') { libre(); clearInterval(E.des); if (!calme.matches) E.des = setInterval(() => { const r = $('#place').getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight && !doc.hidden) libre(); }, 1900); } else arreteLibre(); montre(c.value); }
    if (c.name === 'presse') E.presse = c.checked; calcule(); reveille();
  });
  $('#reglages').addEventListener('submit', e => e.preventDefault());
  E.vu = E.forfaitVu = 'complet'; calcule();
}

/* ================================================================ le devis (maquette : rien ne part) */
function brancheDevis() {
  const f = $('#fiche'), r = $('#retour');
  const envoie = e => {
    e.preventDefault(); let faux = null;
    for (const c of ['f-nom', 'f-mail', 'f-guitare']) { const x = $('#' + c), bon = x.value.trim() && (c !== 'f-mail' || /^\S+@\S+\.\S+$/.test(x.value.trim())); x.setAttribute('aria-invalid', !bon); if (!bon && !faux) faux = x; }
    if (faux) { r.textContent = faux.id === 'f-mail' && faux.value.trim() ? 'Il manque un bout à cette adresse e-mail.' : 'Il manque ' + { 'f-nom': 'votre nom', 'f-mail': 'votre e-mail', 'f-guitare': 'la guitare ou la basse' }[faux.id] + '.'; faux.focus(); return; }
    r.textContent = 'C’est noté. Ceci est une maquette : rien n’a été envoyé.';
  };
  f.addEventListener('submit', envoie); $('#envoie').addEventListener('click', envoie);
  f.addEventListener('input', e => { if (e.target.getAttribute('aria-invalid') === 'true') { e.target.setAttribute('aria-invalid', 'false'); r.textContent = ''; } });
}

/* ================================================================ la fin */
function brancheFin() {
  const b = $('#remise'), rep = $('#reponse'), dit = b.innerHTML; let retour = 0;
  const non = () => { b.style.minWidth = b.offsetWidth + 'px'; b.textContent = 'Non.'; b.classList.add('non-merci'); rep.textContent = 'Non.'; clearTimeout(retour); retour = setTimeout(() => { b.innerHTML = dit; b.classList.remove('non-merci'); b.style.minWidth = ''; rep.textContent = ''; }, 4200); };
  b.addEventListener('click', () => {
    if (E.animFin || b.classList.contains('non-merci')) return;
    if (!dessinable || calme.matches) return non();
    const t0 = performance.now(); let fait = false;
    /* le bouton redescend, la page et la guitare redeviennent neuves, le temps d'un regard, puis tout revient à 10 */
    E.animFin = now => {
      const t = Math.max(0, now - t0) / 1000;
      if (t < 1.9) E.fin = 10 * (1 - doux(t / 1.9)); else if (t < 2.75) E.fin = 0;
      else { const u = Math.min(1, (t - 2.75) / 1.9); E.fin = 10 * lisse(0, 1, u); if (!fait) { fait = true; non(); } if (u >= 1) { E.fin = 10; E.animFin = null; } }
      return true;
    }; reveille();
  });
}
/* une seule toile pour le haut et le bas : elle change de place entre les deux */
function range() {
  if (!moteur) return; const y = scrollY, enFin = y > lieu.plateauFin && y > lieu.fin - H * 1.6;
  if (enFin === !!E.enFin) return; E.enFin = enFin;
  (enFin ? $('#fin-toile') : $('.cale')).appendChild(toile);
}

/* ================================================================ en-tête */
function brancheEntete() {
  const e = $('#entete'), o = $('.ouvre'), m = $('#menu'); let y0 = scrollY, bas = false;
  const ferme = () => { m.classList.remove('la'); e.classList.remove('ouverte'); o.setAttribute('aria-expanded', 'false'); };
  o.addEventListener('click', () => { const x = m.classList.toggle('la'); e.classList.toggle('ouverte', x); o.setAttribute('aria-expanded', x); });
  m.addEventListener('click', ev => { if (ev.target.closest('a')) ferme(); });
  doc.addEventListener('keydown', ev => { if (ev.key === 'Escape' && m.classList.contains('la')) { ferme(); o.focus(); } });
  doc.addEventListener('pointerdown', ev => { if (m.classList.contains('la') && !e.contains(ev.target)) ferme(); });
  /* tablette que l'on tourne : si le bouton du menu disparaît, le menu ne reste pas ouvert */
  addEventListener('resize', () => { if (m.classList.contains('la') && !o.offsetWidth) ferme(); });
  const suit = () => { const y = scrollY; if (lieu.saut) { lieu.saut = false; y0 = y; return; } if (Math.abs(y - y0) > 6) { bas = y > y0 && y > 90; y0 = y; } e.classList.toggle('range', bas && !m.classList.contains('la')); e.classList.toggle('fond', y > 40); };
  e.addEventListener('focusin', () => e.classList.remove('range'));
  addEventListener('scroll', suit, { passive: true }); suit(); requestAnimationFrame(() => e.classList.add('pret'));
}

/* ================================================================ départ */
/* un petit mot (à, de, il, la…) ne reste pas seul en bout de ligne */
const colle = t => { const r = /(^|[\s«(])([A-Za-zÀ-ÿ]{1,2}) (?=\S)/g; return t.replace(r, '$1$2\u00a0').replace(r, '$1$2\u00a0'); };
function colleMots() { const w = doc.createTreeWalker($('main'), NodeFilter.SHOW_TEXT); for (let n; (n = w.nextNode());) if (/\S/.test(n.data) && !n.parentNode.closest('option, textarea, script, svg')) { const c = colle(n.data); if (c !== n.data) n.data = c; } }
/* scène ou images fixes : la page n'a pas la même longueur, on garde sous les yeux la même partie */
function images(oui) {
  if (racine.classList.contains('sans3d') === oui) return; const avant = lieu.reperes, y = scrollY;
  racine.classList.toggle('sans3d', oui); mesure(); if (avant && y > lieu.vh * .2) retrouve(avant, y); lieu.y = scrollY;
}
function sans3d(pourquoi) { console.info('Page sans 3D :', pourquoi); racine.classList.remove('arrive'); dessinable = false; images(true); E.A = E.cible = 10; couleurs(16); }
function vis() {                                             // une vis seule, pour la plaque géante
  const pr = [[.27, 0], [.27, .035], [.25, .075], [.19, .105], [.095, .12], [0, .123]], nc = 28, v = [], ix = [];
  const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z); return [x / s, y / s]; };
  pr.forEach(([r, h], j) => { const a = pr[Math.max(0, j - 1)], b = pr[Math.min(pr.length - 1, j + 1)]; let nx = b[1] - a[1], nz = a[0] - b[0]; if (j < 2) { nx = 1; nz = .1; } const l = Math.hypot(nx, nz); for (let i = 0; i < nc; i++) { const t = 2 * Math.PI * i / nc, c = Math.cos(t), s = Math.sin(t), o = oct(nx / l * c, nx / l * s, nz / l); v.push(r * c, r * s, h, 1, o[0], o[1], 0, 0); } });
  for (let j = 0; j < pr.length - 1; j++) for (let i = 0; i < nc; i++) { const k = (i + 1) % nc, p = j * nc + i, q = j * nc + k; ix.push(p, q, p + nc, q, q + nc, p + nc); }
  moteur.maille('vis', new Float32Array(v), new Uint16Array(ix), 'f');
  const c = [], ic = []; for (const [l, L] of [[.155, .036], [.036, .155]]) { const k = c.length / 8; for (const [x, y] of [[-l, -L], [l, -L], [l, L], [-l, L]]) c.push(x, y, .13, 1, 0, 0, 0, 0); ic.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  moteur.maille('croix', new Float32Array(c), new Uint16Array(ic), 'f');
}
async function demarre3d() {
  const leger = window.matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 8) <= 4 && !params.has('finesse');
  let m = null; try { m = RAG.moteur(toile, { leger, garde: params.has('garde') }); } catch (e) { m = null; }
  if (!m) return sans3d('pas de WebGL2');
  m.leger = leger;
  /* elle tarde trop : les images fixes prennent la place. Si elle finit par arriver, on ne la montre que si l'on est encore en haut */
  let tardive = false; const patience = E.deja || params.has('fixe') || params.has('garde') ? 0 : setTimeout(() => { tardive = true; sans3d('elle tarde'); }, 6000);
  const D = window.RAG_DONNEES || {};
  const image = new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; i.src = D.cartes || 'img/cartes.webp'; });
  const desc = D.guitare ? Promise.resolve(D.guitare) : fetch('donnees/guitare.json').then(r => r.json());
  const brut = D.brut ? Promise.resolve(D.brut) : fetch('donnees/guitare.bin').then(r => { if (!r.ok) throw new Error('guitare'); return r.arrayBuffer(); });
  try {
    const [i, d, b] = await Promise.all([image, desc, brut, m.prepare(), doc.fonts ? Promise.race([doc.fonts.load('600 40px Figtree'), new Promise(r => setTimeout(r, 1500))]) : 0]);
    clearTimeout(patience); if (tardive && scrollY > lieu.vh * .3) return; images(false);
    moteur = m; m.chargeGuitare(d, b); m.chargeCartes(i); m.chargeChiffres(F.chiffres('Figtree, Arial, sans-serif')); lieu.contour = d.plaque; lieu.vis = d.vis; vis();
  } catch (e) { clearTimeout(patience); return sans3d(e.message); }
  mesure(); couleurs(16);
  /* un essai caché : si l'appareil peine, on baisse la finesse avant de montrer quoi que ce soit */
  dessinable = true; const px = new Uint8Array(4), essai = () => { const t = performance.now(); scene(t); m.gl.readPixels(0, 0, 1, 1, m.gl.RGBA, m.gl.UNSIGNED_BYTE, px); return performance.now() - t; };
  const debut = scrollY < lieu.vh * .3 && !tardive && !calme.matches && !params.has('fixe');
  E.defile = scrollY - lieu.plateau; range();
  if (!E.deja) { E.A = E.cible = debut ? 0 : 10; E.pose = debut ? 0 : 1; if (params.has('age')) { E.A = E.cible = parseFloat(params.get('age')); } }
  E.pose = 1; essai(); essai(); let t = Math.min(essai(), essai()); if (t > 26 && !params.has('finesse')) { m.qualite = borne(Math.sqrt(24 / t), .5, 1); mesure(); } E.pose = debut && !E.deja ? 0 : 1;
  if (debut && !E.deja && !racine.classList.contains('arrive')) { E.temps = 1.1; E.pose = 1; }
  scene(performance.now()); toile.classList.add('vive');
  clearTimeout(window.RAG_ATTENTE);
  /* prête trop tard : le texte est déjà là, la guitare ne glisse plus dessous, elle vieillit seulement */
  if (debut && !E.deja) E.arrivee = 1; else finArriveeSansAge();
  E.deja = true; dernier = 0; reveille(); racine.dataset.pret = '1';
}
function finArriveeSansAge() { const a = E.A; finArrivee(); if (params.has('age')) E.A = E.cible = a; }

function depart() {
  colleMots(); mesure(); couleurs(16); brancheEntete(); brancheBouton(); brancheCordes(); brancheVotre(); brancheDevis(); brancheFin();
  let l0 = innerWidth, h0 = innerHeight, att = 0;
  const change = () => { cancelAnimationFrame(att); att = requestAnimationFrame(() => {
    const avant = lieu.large && doc.documentElement.clientWidth !== lieu.large && lieu.y > lieu.vh * .2 && lieu.reperes;
    mesure(); if (avant) retrouve(avant, lieu.y);
    lieu.y = scrollY; range();
    /* changer la taille d'une toile l'efface : on la redessine dans la même image, sinon elle clignote */
    if (dessinable) scene(performance.now()); reveille();
  }); };
  addEventListener('resize', () => { if (innerWidth === l0 && Math.abs(innerHeight - h0) < 140 && matchMedia('(pointer: coarse)').matches) { return; } l0 = innerWidth; h0 = innerHeight; change(); });
  addEventListener('scroll', () => { if (doc.documentElement.clientWidth === lieu.large) lieu.y = scrollY; range(); reveille(); }, { passive: true });
  addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || calme.matches) return; E.souris = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; if (scrollY < lieu.plateauFin || E.enFin) reveille(); }, { passive: true });
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden) { dernier = 0; reveille(); } });
  /* la carte graphique reprend parfois sa mémoire (téléphone que l'on rouvre) : on lui laisse le temps de la rendre avant de passer aux images */
  let perdue = 0;
  toile.addEventListener('webglcontextlost', e => { e.preventDefault(); dessinable = false; toile.classList.remove('vive'); clearTimeout(perdue); perdue = setTimeout(() => images(true), 1500); });
  toile.addEventListener('webglcontextrestored', () => { clearTimeout(perdue); for (const k in cache) delete cache[k]; demarre3d(); });
  if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(change);
  addEventListener('load', change);
  demarre3d();
}
window.RAG_PAGE = { E, lieu, scene, mesure, reveille, regle, gratte, lignes, get moteur() { return moteur; } };
depart();
})();
