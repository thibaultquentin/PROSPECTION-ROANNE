/* La page : elle regarde où l'on en est, dit au drap dans quelle pièce aller, et le dessine au bon endroit. */
(function () {
  'use strict';
  const W = window, doc = document, racine = doc.documentElement, $ = (s, e) => (e || doc).querySelector(s), $$ = (s, e) => [...(e || doc).querySelectorAll(s)];
  const D = W.DECORS, essai = /[?&]essai/.test(location.search), calme = W.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const borne = (x, a, b) => x < a ? a : x > b ? b : x, dou = D.dou, mix = (a, b, k) => a + (b - a) * k;
  /* la page est arrivée si tard que les images fixes sont déjà en place : on part de là, sans rejouer l'arrivée */
  W.PAGE = 1; let tard = !racine.classList.contains('js');
  const accueil = $('#accueil'), voile = $('#voile'), toile = $('#toile');

  /* ------------------------------------------------ où sont les pièces */
  const etages = $$('.etage[data-scene]').map((el, i) => ({ el, i, nom: el.dataset.scene, plateau: $('.plateau', el) }));
  let H = 0, L = 0, docH = 0, toit = 0, marge = 0, large = true;
  const mesure = () => { H = W.innerHeight; L = racine.clientWidth; toit = $('#toit').offsetHeight; docH = doc.body.scrollHeight; const y0 = W.scrollY; large = getComputedStyle(racine).getPropertyValue('--debout').trim() !== '1';
    for (const e of etages) { const r = e.el.getBoundingClientRect(), p = e.plateau.getBoundingClientRect(), c = getComputedStyle(e.el); e.haut = r.top + y0; e.h = r.height; e.S = p.height / 2; e.cx = p.left; e.base = p.bottom + y0; e.mur = D.lin(hex(c.getPropertyValue('--mur'))); e.sol = D.lin(hex(c.getPropertyValue('--sol') || c.getPropertyValue('--mur'))); e.oeil = e.nom === 'arrivee' || e.nom === 'fin' ? D.piece.oeil : [0, parseFloat(c.getPropertyValue('--oeil')) || 1.25, 6]; e.x = r.left; e.l = r.width; const q = $('.piece', e.el); /* l'ombre s'arrête au bord de la pièce */ e.vu = q ? q.getBoundingClientRect().height : r.height; } };
  const hex = s => { s = s.trim(); return s.length === 7 ? s : '#5d6b4c'; };

  /* ------------------------------------------------ le moteur du drap : dans un fil à part si l'on peut */
  let etat = null, pos = null, enCours = false, pret = false, fil = null, T = null, file = null, tampon = null, numero = 0;
  const recu = r => { enCours = false; if (r.no <= seuil) { if (r.b) libre = r.b; return; } if (r.b) { if (tampon) libre = tampon; tampon = r.b; pos = new Float32Array(r.b); } etat = r; neuves = true; calmeOuPas(r); for (const v of r.ev) evenement(v, r.nom); };
  let libre = null, neuves = false, seuil = 0;
  /* le drap bouge-t-il encore ? Une cinquantaine de points suffisent à le dire */
  let bouge = 0, lueurs = 0; const temoin = new Float32Array(150); const calmeOuPas = r => { let m = 0; for (let k = 0; k < 50; k++) { const j = ((k + .5) * pos.length / 200 | 0) * 4; m = Math.max(m, Math.hypot(pos[j] - temoin[3 * k], pos[j + 1] - temoin[3 * k + 1], pos[j + 2] - temoin[3 * k + 2])); temoin.set(pos.subarray(j, j + 3), 3 * k); } const l = r.lampe[3] + r.jour + r.rideau + r.yeux[3] + r.yeux[7]; if (m * 60 / r.n > .06 || Math.abs(l - lueurs) > .004) occupe(0); lueurs = l; }, occupe = ms => { bouge = Math.max(bouge, performance.now() + ms); };
  const demarre = () => new Promise((ok, non) => {
    const surPlace = () => { try { T = W.Theatre(W.MOTEUR, W.POSES, { vif: !essai }); ok(); } catch (e) { non(e); } };
    if (essai || !W.Worker || /[?&]surplace/.test(location.search)) return surPlace();
    try { const u = URL.createObjectURL(new Blob(['"use strict";var self=this;', ...W.CODE.map(f => '(' + f + ')(self);\n'), '(', String(W.Fil), ')(self);'], { type: 'text/javascript' })); const f = new Worker(u); let fait = false; const rate = () => { if (fait) return; fait = true; f.terminate(); surPlace(); }; const t = setTimeout(rate, 4000); f.onerror = rate; f.onmessage = e => { const m = e.data; if (m.pret) { if (fait) return; fait = true; clearTimeout(t); fil = f; ok(); return; } if (m.panne) return rate(); recu(m); }; f.postMessage({ MOTEUR: W.MOTEUR, POSES: W.POSES, opt: { vif: true } }); } catch (e) { surPlace(); } });
  const envoie = m => { m.no = ++numero; if (fil) { enCours = true; const t = []; if (libre) { m.b = libre; t.push(libre); libre = null; } fil.postMessage(m, t); } else { const r = W.Joue(T, m); pos = T.sortie(); r.b = null; recu(r); } };

  /* ------------------------------------------------ le dessin */
  let R = null, palier = 1, base = 1, haut = 0, Hc = 0, dernierS = -1; const reglages = { lin: D.LIN.lin.slice(), laisse: D.LIN.laisse.slice(), motif: [0, .74, -1, 0] };
  const taille = (finesse = palier) => { marge = large ? 130 : 90; Hc = Math.min(Math.max(H, W.screen && !large ? Math.min(W.screen.height, H + 120) : H) + 2 * marge, docH); const d = Math.min(W.devicePixelRatio || 1, 2.5), lim = Math.sqrt((large ? 4.6e6 : 3.4e6) / (L * Hc)); base = Math.min(d, lim); R.taille(L, Hc, Math.max(.6, base * finesse)); toile.style.width = L + 'px'; toile.style.height = Hc + 'px'; };
  const camera = e => ({ oeil: oeilDe(e), S: e.S, cx: e.cx, cy: e.base - oeilDe(e)[1] * e.S - haut }), oeilDe = e => e.oeil;
  let objetsDe = ''; const quelEtage = nom => etages.find(e => e.nom === (nom === 'retour' ? 'arrivee' : nom)) || etages[0];
  const dessine = () => { if (!etat || !pos) return; const e = quelEtage(etat.nom), y = W.scrollY; haut = Math.max(0, Math.min(docH - Hc, Math.round(y - (Hc - H) / 2)));
    const c = (y + toit / 2 + H / 2 - e.haut - e.h / 2) / H, feu = e.nom === 'arrivee' || e.nom === 'fin' ? 1 : (1 - dou(.26, .47, Math.abs(c))) * dou(.7, 1.5, etat.t);
    const d = D.dessin(etat.nom, etat, e.mur, e.sol, feu, 1); if (neuves) { R.positions(pos); neuves = false; } const cle = etat.nom + (etat.lien ? etat.no : ''); if (cle !== objetsDe || etat.lien) { if (etat.nom !== 'corde' || etat.pinces) { R.objets(D.objets(etat.nom, etat)); objetsDe = cle; } }
    R.dessine({ camera: camera(e), cadre: [e.x, e.haut - haut, e.l, e.vu], lumiere: d.lumiere, faces: d.faces, yeux: etat.yeux, ang: etat.ang, lin: reglages.lin, laisse: reglages.laisse, alpha: .985, motif: reglages.motif, sansObjets: (etat.nom === 'corde' || etat.nom === 'tenture') && etat.t < .5 });
    toile.style.transform = 'translate3d(0,' + haut + 'px,0)'; };

  /* ------------------------------------------------ d'une pièce à l'autre */
  let actif = null, demande = null, debut = 0, vus = {};
  const milieu = () => W.scrollY + toit / 2 + H / 2;
  const choisit = () => { const m = milieu(); let b = null; for (const e of etages) if (m >= e.haut && m < e.haut + e.h) b = e; if (b && actif && b !== actif) { const d = m < b.haut + b.h / 2 ? m - b.haut : b.haut + b.h - m; if (d < H * .03) b = actif; } return b || actif; };
  const entre = e => { const a = actif; actif = e; etages.forEach(q => q.el.classList.toggle('vivant', q === e)); if (!pret) return; const o = { large }; let nom = e.nom;
    if (nom === 'arrivee' && vus.arrivee && !o.rejoue) nom = 'retour';
    if (a && etat) { const oA = oeilDe(a), oB = oeilDe(e), z = .95, kA = a.S * oA[2] / (oA[2] - z), kB = e.S * oB[2] / (oB[2] - z), ech = kA / kB, yA = a.base - oA[1] * a.S, yB = e.base - oB[1] * e.S; const dy = Math.abs(yA - yB); if (dy > H * 1.7) o.neuf = true; else o.decal = [(a.cx - e.cx) / kB, oB[1] - oA[1] * ech + (yB - yA) / kB, 0, ech]; } else o.neuf = true;
    if (nom === 'arrivee' && !large) { /* sur téléphone, il monte jusqu'au titre */ const t = $('.enseigne').getBoundingClientRect().top + W.scrollY, w = (e.base - t) / e.S; o.haut = borne((w - 1.45) / 1.18 + 1.34, 2.9, 4.4); } vus[nom] = 1; demande = { entre: nom, o }; occupe(nom === 'arrivee' ? 6000 : 3000); E.allume = nom === 'lampe'; };
  /* ce que la page dit au drap */
  const E = { regard: [0, 0], rayon: null, oeil: [0, 1.25, 6], allume: false, tire: 0, ferme: false, serre: 0 };
  const souris = { x: null, y: null, t: -1e9, doigt: false };
  const versScene = (e, px, py) => { const o = oeilDe(e), r = W.scrollY; return [(px - e.cx) / e.S, o[1] - (py + r - (e.base - o[1] * e.S)) / e.S]; };
  const regarde = t => { const e = actif; E.oeil = oeilDe(e); E.rayon = null; let cx = 0, cy = 0; if (etat && souris.x != null && t - souris.t < 6000) { const o = E.oeil, h = etat.tete, k = o[2] / (o[2] - h[2]), p = versScene(e, souris.x, souris.y); cx = p[0] - (o[0] + (h[0] - o[0]) * k); cy = p[1] - (o[1] + (h[1] - o[1]) * k); const l = Math.hypot(cx, cy), g = l > 1e-3 ? Math.min(1, l / .7) / l : 0; cx *= g; cy *= g; if (t - souris.t < 1400) E.rayon = p; } if (champ && actif.nom === 'visite') { const p = champ.getBoundingClientRect(), q = versScene(e, p.left + p.width / 2, p.top + p.height / 2); cx = borne(q[0] - (etat ? etat.tete[0] : 0), -1, 1); cy = borne(q[1] - 1.4, -1, 1); }
    E.regard = [cx, cy]; const f = etages[etages.length - 1], ferme = actif === f && milieu() > f.haut + f.h * .40; if (ferme !== E.ferme) occupe(6500); E.ferme = ferme; };
  let champ = null, leve = null;
  $$('.dessous').forEach(a => { const e = a.closest('.etage').dataset.scene, oui = () => { leve = e; }, non = () => { leve = null; };
    a.addEventListener('pointerenter', q => { if (q.pointerType === 'mouse') oui(); }); a.addEventListener('pointerleave', non); a.addEventListener('focus', oui); a.addEventListener('blur', non); });

  /* ------------------------------------------------ l'accueil : le jour entre, le nom change derrière le drap */
  let posee = false; const lignes = $$('.lettres span, .an b').map(el => ({ el, ici: 1e5 }));
  const nomQuiChange = () => { if (!etat || etat.nom !== 'arrivee') return; accueil.style.setProperty('--jour', etat.jour.toFixed(3)); if (posee || etat.t < 1.9) return;
    /* ligne par ligne : où est le bord du drap, à la hauteur de ces lettres ? À sa droite le nouveau nom, à sa gauche l'ancien */
    const e = etages[0], o = e.oeil, S = e.S, y0 = W.scrollY, n = pos.length / 4;
    for (const q of lignes) { q.r = q.el.getBoundingClientRect(); q.k = q.r.height / 3; q.b = [1e5, 1e5, 1e5]; }
    for (let i = 0; i < n; i++) { const f = o[2] / (o[2] - pos[4 * i + 2]), x = e.cx + (o[0] + (pos[4 * i] - o[0]) * f) * S, y = e.base - y0 - (o[1] + (pos[4 * i + 1] - o[1]) * f) * S; for (const q of lignes) { const j = Math.floor((y - q.r.top) / q.k); if (j >= 0 && j < 3 && x < q.b[j]) q.b[j] = x; } }
    for (const q of lignes) { const v = q.b.filter(x => x < 9e4); if (v.length === 3 || v.length && q.ici < 9e4) q.ici = Math.min(q.ici, Math.max(...v) + .05 * S); q.el.style.setProperty('--ici', (q.ici - q.r.left).toFixed(1) + 'px'); }
    if (etat.t > 3.25) { posee = true; accueil.classList.add('fixe'); } if (etat.t > 3.1) accueil.classList.add('arrive'); };
  const evenement = (v, nom) => { if (v === 'yeux' && (nom === 'arrivee' || nom === 'retour')) accueil.classList.add('arrive'); };

  /* ------------------------------------------------ la finesse */
  /* Un appareil lent perd des points, jamais le mouvement. Il les retrouve dès que cela va mieux, sauf si le cran du dessus n'a pas tenu. Un téléphone bridé à trente
     images par seconde n'est pas lent : quand deux baisses n'ont rien changé, on lui rend tout une fois, pour voir. */
  const durees = []; let cadence = 16, plafond = 1, fluides = 0, avantBaisse = 0, vaines = 0, essaie = false, bride = false, tout = false, cran = 1, lent = false;
  const plusBas = () => Math.max(.36, Math.min(1, .6 / base));
  const juge = ms => { if (ms > 400) { durees.length = 0; return false; } durees.push(ms); const k = durees.length, p = palier; if (k < 24 && !(k > 6 && durees.every(x => x > 45))) return false;
    const m = cadence = durees.sort((a, b) => a - b)[k >> 1]; durees.length = 0;
    if (tout) { tout = false; if (m > 45) { palier = cran; plafond = Math.min(1, cran * 1.3); lent = true; } else bride = true; }
    else if (m > (bride ? 45 : 30)) { fluides = 0;
      if (essaie) plafond = palier = Math.max(plusBas(), palier * .78);
      else if (palier > plusBas() + .01) { vaines = avantBaisse && m > avantBaisse * .9 ? vaines + 1 : 0; avantBaisse = m; if (vaines > 1 && m < 45 && !lent) { tout = true; cran = palier; palier = plafond; avantBaisse = vaines = 0; } else palier = Math.max(plusBas(), palier * (m > 60 ? .6 : .78)); }
      essaie = false; }
    else { essaie = false; avantBaisse = 0; if (m < (bride ? 38 : 21) && palier < plafond && ++fluides > 4) { palier = Math.min(plafond, palier / .78); fluides = 0; essaie = true; } }
    return p !== palier; };
  /* ce qui réveille l'image, quand elle s'est arrêtée */
  let remue = 0, net = false; ['scroll', 'pointermove', 'pointerdown', 'keydown', 'focusin', 'click', 'resize'].forEach(n => addEventListener(n, () => { remue = performance.now(); }, { passive: true, capture: true }));

  /* ------------------------------------------------ la boucle */
  let t0 = 0, reste = 0, attend = true; /* tant que rien n'est dessiné, une image du rideau tiré tient sa place */
  const tourne = () => { const e = actif; return e && W.scrollY + H + 60 > e.haut && W.scrollY - 60 < e.haut + e.h; };
  const tissu = k => { /* le tissu change de couleur peu à peu */ const c = coupe(); for (let i = 0; i < 3; i++) { reglages.lin[i] += (c.lin[i] - reglages.lin[i]) * k; reglages.laisse[i] += (c.laisse[i] - reglages.laisse[i]) * k; } reglages.motif = c.m; };
  const pas = (t, n) => { const e = choisit(); if (e !== actif) entre(e); regarde(t); const m = { n, e: { regard: E.regard, rayon: E.rayon, oeil: E.oeil, allume: E.allume, tire: E.tire, ferme: E.ferme, pudeur: !!champ && e.nom === 'visite' && 'discret' in champ.dataset, leve: leve === e.nom } }; if (demande) { Object.assign(m, demande); demande = null; objetsDe = ''; } if (geste) { m.geste = geste; geste = null; occupe(1500); } E.tire = 0; envoie(m); };
  const image = t => { requestAnimationFrame(image); if (!t0) t0 = t; const ms = t - t0, d = Math.min(.1, ms / 1000); t0 = t; if (!pret || doc.hidden) { durees.length = 0; return; }
    if (net) { if (t - remue > 400) return; net = false; durees.length = 0; taille(); }
    const plus = etat && etat.cout > 9 ? 3 : 6; reste = Math.min(reste + d * 60, plus + 1);
    if (!tourne() && !demande && choisit() === actif) { reste = 0; durees.length = 0; return; }
    if (!enCours && reste >= .92) { const n = Math.min(plus, Math.max(1, Math.round(reste))); reste = Math.max(0, reste - n); pas(t, n); }
    tissu(.10); front(d); if (!etat) return; nomQuiChange(); lueur(); if (juge(ms)) taille();
    /* sur un appareil lent, dès que plus rien ne bouge : une dernière image, fine, et l'on s'arrête là */
    if (palier < .8 && t - remue > 600 && t - bouge > 600) { net = true; taille(Math.min(1, palier * Math.sqrt(500 / cadence))); }
    dessine(); if (attend) { attend = false; racine.classList.add('js', 'vu'); } };

  /* ------------------------------------------------ la lampe */
  const el = { lampe: $('.etage.lampe'), cordon: $('.cordon'), fin: $('.etage.fin') };
  let rid = -1; const lueur = () => { el.lampe.style.setProperty('--lueur', etat.nom === 'lampe' ? etat.lampe[3].toFixed(3) : 0); const r = etat.nom === 'fin' ? etat.rideau : 0; if (r !== rid) { rid = r; el.fin.style.setProperty('--rideau', r.toFixed(3)); } };
  el.cordon.addEventListener('click', () => { E.allume = !E.allume; E.tire = E.allume ? 1 : -1; el.cordon.setAttribute('aria-pressed', E.allume); el.cordon.classList.add('tire'); setTimeout(() => el.cordon.classList.remove('tire'), 130); });

  /* ------------------------------------------------ les tissus */
  let choix = 0, annee = null, av = -.2; const motifs = {}; let motifMis = '';
  const metMotif = nom => { if (!R || motifMis === nom) return; R.motif(motifs[nom] || (motifs[nom] = D.motif(nom))); motifMis = nom; };
  /* quel tissu porte le drap en ce moment */
  const coupe = () => { const n = etat && etat.nom; if (n === 'tenture') { metMotif('fleurs'); return { ...D.LIN, m: [av < 2.9 ? 1 : 0, .74, av, 0] }; } if (n === 'canape') { const c = D.tissus[choix]; if (mis) { metMotif(mis.motif); return { ...c, m: [1, mis.pas, frontC, 0] }; } return { ...c, m: [0, 1, 0, 0] }; } return { ...D.LIN, m: [0, 1, 0, 0] }; };
  let frontC = 3, mis = null; const front = d => { const av0 = av, f0 = frontC; /* les fleurs s'effacent de haut en bas en descendant la page, ou selon l'année choisie */ const e = etages.find(q => q.nom === 'tenture'), c = (milieu() - e.haut) / e.h, but = annee === '1967' ? -.25 : annee === '2001' ? 3 : mix(-.25, 3, dou(.50, .80, c)); av += borne((but - av) * d * 6, -d * 3.4, d * 3.4); if (etat && etat.nom === 'tenture') $$('[data-annee]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.annee === '2001') === (av > 1.3))); /* un tissu à motif monte sur le canapé, et redescend avant de laisser la place au suivant */ const veut = D.tissus[choix].motif ? D.tissus[choix] : null; if (mis === veut) frontC += borne((-.4 - frontC) * d * 6, -d * 4.2, 0); else if (mis && frontC < 2.8) frontC += d * 6; else { mis = veut; frontC = 2.8; } if (Math.abs(av - av0) + Math.abs(frontC - f0) > .001) occupe(0); };
  $$('[data-annee]').forEach(b => b.addEventListener('click', () => { annee = b.dataset.annee; }));
  const carres = $('.carres'); D.tissus.forEach((c, i) => { const b = doc.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c.h); b.setAttribute('aria-pressed', i === 0); b.title = c.nom; if (c.motif === 'fleurs') b.style.background = 'url(' + D.motif('fleurs').toDataURL('image/webp', .7) + ') center/150%'; b.innerHTML = '<span>' + c.nom + '</span>'; b.addEventListener('click', () => { if (choix === i) return; choix = i; $$('button', carres).forEach((q, k) => q.setAttribute('aria-pressed', k === i)); }); carres.appendChild(b); });

  /* ------------------------------------------------ gestes, menu, formulaire, horaires */
  let geste = null; $$('[data-geste]').forEach(b => { const g = () => { geste = b.dataset.geste; }; b.addEventListener('click', g); });
  addEventListener('pointermove', e => { souris.x = e.clientX; souris.y = e.clientY; souris.t = performance.now(); }, { passive: true }); addEventListener('pointerdown', e => { souris.x = e.clientX; souris.y = e.clientY; souris.t = performance.now(); }, { passive: true }); doc.addEventListener('pointerleave', () => { souris.t = -1e9; });
  const menu = $('#menu'), ouvre = $('.ouvre'), ferme = () => { menu.classList.remove('ouvert'); ouvre.setAttribute('aria-expanded', 'false'); }; ouvre.addEventListener('click', () => { const o = menu.classList.toggle('ouvert'); ouvre.setAttribute('aria-expanded', o); }); menu.addEventListener('click', e => { if (e.target.closest('a')) ferme(); }); addEventListener('keydown', e => { if (e.key === 'Escape') ferme(); });
  const mot = $('.mot'), retour = $('.retour'); mot.addEventListener('submit', e => { e.preventDefault(); if (!$('[name=message]', mot).value.trim()) { retour.textContent = 'Il attend votre question.'; $('[name=message]', mot).focus(); return; } retour.textContent = 'Maquette : rien n’est parti. Sur le vrai site, votre message arrivera à la boutique.'; }); mot.addEventListener('focusin', e => { champ = e.target.matches('input,textarea') ? e.target : null; }); mot.addEventListener('focusout', () => { champ = null; });
  const horaires = d => { const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'short', hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric', year: 'numeric', hour12: false }).formatToParts(d).reduce((o, q) => (o[q.type] = q.value, o), {}); const j = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'].indexOf(p.weekday), h = +p.hour % 24 + +p.minute / 60, a = +p.year, fixe = p.day + '/' + p.month; const G = a % 19, C = a / 100 | 0, h1 = (C - (C / 4 | 0) - ((8 * C + 13) / 25 | 0) + 19 * G + 15) % 30, h2 = h1 - (h1 / 28 | 0) * (1 - (29 / (h1 + 1) | 0) * ((21 - G) / 11 | 0)), h3 = (a + (a / 4 | 0) + h2 + 2 - C + (C / 4 | 0)) % 7, l = h2 - h3, mo = 3 + ((l + 40) / 44 | 0), jo = l + 28 - 31 * (mo / 4 | 0), paq = Date.UTC(a, mo - 1, jo), mobiles = [1, 39, 50].map(n => { const x = new Date(paq + n * 864e5); return x.getUTCDate() + '/' + (x.getUTCMonth() + 1); }); const ferie = ['1/1', '1/5', '8/5', '14/7', '15/8', '1/11', '11/11', '25/12', ...mobiles].includes(fixe); return { j, h, ferie }; };
  const plages = j => j === 0 ? [] : j === 1 ? [[14, 19]] : [[9.5, 12.5], [14, 19]], dit = h => Math.floor(h) + ' h' + (h % 1 ? ' 30' : ''), noms = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  const etatOuvert = () => { const { j, h, ferie } = horaires(new Date()), q = $('#etat'); $$('.heures tr').forEach(r => { const [a, b] = r.dataset.j.split('-').map(Number); r.classList.toggle('jour', b ? j >= a && j <= b : j === a); }); if (ferie) { q.textContent = 'Jour férié : mieux vaut appeler avant de venir.'; return; } const p = plages(j).find(x => h >= x[0] && h < x[1]); if (p) { q.textContent = 'La boutique est ouverte, jusqu’à ' + dit(p[1]) + '.'; return; } const s = plages(j).find(x => h < x[0]); if (s) { q.textContent = 'La boutique est fermée, elle ouvre à ' + dit(s[0]) + '.'; return; } let k = (j + 1) % 7, n = 1; while (!plages(k).length) { k = (k + 1) % 7; n++; } q.textContent = 'La boutique est fermée, elle ouvre ' + (n === 1 ? 'demain' : noms[k]) + ' à ' + dit(plages(k)[0][0]) + '.'; };
  etatOuvert(); setInterval(etatOuvert, 60000);
  /* relever le rideau : il est à la même place en haut de la page, on y passe d'un coup et tout recommence */
  $('[data-relever]').addEventListener('click', e => { e.preventDefault();
    const va = () => {
      racine.style.scrollBehavior = 'auto'; W.scrollTo(0, 0); racine.style.scrollBehavior = ''; if (!pret) return;
      posee = false; lignes.forEach(q => { q.ici = 1e5; q.el.style.removeProperty('--ici'); }); accueil.classList.remove('fixe', 'arrive'); accueil.style.setProperty('--jour', 0);
      /* l'image du rideau tiré tient la place le temps que le drap y soit ; ce qui était en cours de calcul ne compte plus */
      racine.classList.remove('vu'); attend = true; seuil = numero; vus.arrivee = 0; etat = null; actif = null; entre(etages[0]); if (!essai) pas(performance.now(), 1);
    };
    if (doc.startViewTransition && !calme) doc.startViewTransition(va); else va();
  });

  /* ------------------------------------------------ le départ */
  const dansLaPlace = () => { posee = true; accueil.classList.add('fixe', 'arrive'); accueil.style.setProperty('--jour', 1); }, presse = q => $$(q).forEach(i => { i.loading = 'eager'; });
  const fixe = () => { racine.classList.add('sans-drap'); dansLaPlace(); etages.forEach(e => e.el.classList.add('vivant')); presse('img[loading=lazy]'); };
  const prepare = () => new Promise((ok, non) => { const v = () => { try { R.pret() ? ok() : setTimeout(v, 16); } catch (e) { non(e); } }; v(); });
  let perdu = false, refaites = 0;
  const part = async () => { mesure(); if (calme) return fixe(); /* huit secondes : les images fixes en attendant ; vingt : on s'en tient à elles */ const attente = setTimeout(() => { tard = true; racine.classList.remove('js'); }, 8000), delai = setTimeout(() => { perdu = true; racine.classList.add('js'); fixe(); }, 20000); try { R = W.Rendu(toile, { garde: essai }); if (!R) throw new Error('pas de WebGL 2'); await Promise.all([demarre(), doc.fonts ? Promise.race([doc.fonts.load('40px Caprasimo'), new Promise(r => setTimeout(r, 1500))]) : 0]); await prepare(); } catch (e) { clearTimeout(attente); clearTimeout(delai); console.warn(e); racine.classList.add('js'); return fixe(); }
    clearTimeout(attente); clearTimeout(delai); if (perdu) return; if (tard) { dansLaPlace(); vus.arrivee = 1; }
    mesure(); taille(); pret = true; actif = null; racine.classList.add('drap'); if (essai) { W.ESSAI = { pas: (n, muet) => { for (let i = 0; i < n; i++) { temps += 1000 / 60; pas(temps, 1); tissu(.10); front(1 / 60); nomQuiChange(); lueur(); } if (!muet) { dessine(); racine.classList.add('js', 'vu'); R.gl.finish(); } return { nom: etat.nom, t: etat.t, err: R.gl.getError(), jour: etat.jour }; }, get etat() { return etat; }, mesure: () => { mesure(); taille(); }, etages, R, E, T: () => T, secours: quoi => { const e = quelEtage(etat.nom), d = D.dessin(etat.nom, etat, e.mur, e.sol, 1, 1); d.faces.forEach(f => { f.part = 0; f.deja = 0; }); const cx = etat.nom === 'arrivee' || etat.nom === 'fin' ? L * .32 : L / 2; R.dessine({ camera: camera({ ...e, cx }), cadre: [0, e.haut - haut, L, e.h], lumiere: d.lumiere, faces: d.faces, yeux: etat.yeux, ang: etat.ang, lin: reglages.lin, laisse: reglages.laisse, alpha: 1, motif: reglages.motif, sansObjets: quoi === 'drap', cache: quoi === 'tringle' }); R.gl.finish(); return { url: toile.toDataURL('image/png'), S: e.S, cx, base: e.base - haut, L, Hc }; }, souris: (x, y) => { souris.x = x; souris.y = y; souris.t = temps; }, reglages }; W.PRET = true; return; } requestAnimationFrame(image); };
  let temps = 0;
  /* téléphone que l'on tourne : la page change de hauteur, on garde sous les yeux ce que l'on lisait */
  const blocs = $$('main > *'); let repere = null, largeur = W.innerWidth;
  const note = () => { if (W.innerWidth !== largeur) return; repere = null; if (W.scrollY < 8) return; const y = W.innerHeight * .4; for (const b of blocs) { const r = b.getBoundingClientRect(); if (r.bottom > y) { repere = [b, (y - r.top) / r.height]; return; } } };
  const reprend = () => { if (W.innerWidth === largeur) return; largeur = W.innerWidth; if (!repere) return; const r = repere[0].getBoundingClientRect(); racine.style.scrollBehavior = 'auto'; W.scrollTo(0, W.scrollY + r.top + repere[1] * r.height - W.innerHeight * .4); racine.style.scrollBehavior = ''; };
  addEventListener('scroll', note, { passive: true }); addEventListener('scroll', () => presse('img[loading=lazy]:not(.secours)'), { passive: true, once: true });
  let retaille = 0; addEventListener('resize', () => { const l = L; if (racine.clientWidth === l && Math.abs(W.innerHeight - H) < 130 && !large) { H = W.innerHeight; return; } if (getComputedStyle(ouvre).display === 'none') ferme(); clearTimeout(retaille); retaille = setTimeout(() => requestAnimationFrame(() => { reprend(); mesure(); if (pret) { net = false; taille(); dessine(); } }), 60); });
  if (W.ResizeObserver) { let h0 = 0; new ResizeObserver(() => { const h = doc.body.scrollHeight; if (h !== h0) { h0 = h; if (pret) { mesure(); } } }).observe($('main')); }
  /* carte graphique reprise par l'appareil après une longue veille : les images fixes, puis la scène quand on nous la rend */
  toile.addEventListener('webglcontextlost', e => { e.preventDefault(); if (!pret) return; pret = false; fixe(); });
  toile.addEventListener('webglcontextrestored', async () => { if (calme || perdu || !actif || ++refaites > 2) return; try { R = W.Rendu(toile, { garde: essai }); await prepare(); } catch (e) { return; }
    motifMis = objetsDe = ''; neuves = !!pos; net = false; taille(); etages.forEach(e => e.el.classList.toggle('vivant', e === actif)); racine.classList.remove('sans-drap'); pret = true; });
  part();
})();
