/* La page. Le calendrier commande la scène, le visiteur tire un piquet, le formulaire garde son tracé. */
(function () {
  'use strict';
  const { borne, lisse, mix } = Jardin.outils, ETE = Jardin.JOURS;
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], html = document.documentElement;
  const jardin = $('#haut'), scene = $('#scene'), toile = $('#toile'), tete = $('#tete'), accueil = $('h1.accueil'), pied = $('#pied'), nuit = $('#nuit');
  const doux = matchMedia('(prefers-reduced-motion: reduce)'), debout = matchMedia('(max-aspect-ratio: 4/5), (max-width: 760px) and (max-aspect-ratio: 5/4)');
  const nb = (x, n) => x.toLocaleString('fr-FR', { maximumFractionDigits: n === undefined ? 1 : n });

  /* le calendrier et l'outil prennent place dans la scène */
  scene.append($('#calendrier'), $('#tracer'));

  /* ------------------------------------------------ les dates (comptées en jours)
     La visite part du jour où l'on est tant que ce calendrier tient encore avant l'été : du 1er novembre au 18 janvier. Le reste de l'année, elle part d'un 24 décembre.
     Le dernier jour est toujours le 21 juin et chaque étape du chantier reste dans son mois. Essai : fabrication/essais/dates.cjs */
  const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], utc = (a, m, j) => Date.UTC(a, m, j) / 864e5, moisDe = n => new Date(n * 864e5).getUTCMonth();
  const horloge = new Date(), AN = horloge.getFullYear(), AUJ = utc(AN, horloge.getMonth(), horloge.getDate()), VOEUX = AUJ < utc(AN, 0, 19), JUIN = utc(VOEUX ? AN : AN + 1, 5, 21), DEPART = VOEUX || AUJ >= utc(AN, 10, 1) ? AUJ : utc(AN, 11, 24);
  const calendrier = j => VOEUX ? mix(DEPART, JUIN, j / ETE) : j > 14 ? JUIN - ETE + j : mix(DEPART, JUIN - ETE + 14, j / 14);
  const moisDepart = MOIS[moisDe(DEPART)], MoisDepart = moisDepart[0].toUpperCase() + moisDepart.slice(1);
  const eJour = $('#jour'), eReste = $('#reste'); let ecrit = -1, moisVu = 5;
  function date(j) {
    const n = Math.round(calendrier(j)); if (n === ecrit) return; if (ecrit < 0) eJour.parentElement.classList.add('juste'); ecrit = n;
    const q = new Date(n * 864e5).getUTCDate(); moisVu = moisDe(n); eJour.textContent = (q === 1 ? '1er' : q) + ' ' + MOIS[moisVu];
    const r = JUIN - n; eReste.textContent = r === 0 ? 'premier jour de l’été' : r === 1 ? 'l’été est demain' : `${r} jours avant l’été`;
  }
  { /* le vrai compte à rebours, près du formulaire, et l'au revoir du pied de page */
    const ete = utc(AN, 5, 21), n = (AUJ < ete ? ete : utc(AN + 1, 5, 21)) - AUJ, loin = AUJ >= ete && AUJ < utc(AN, 11, 1);
    $('.invite h2').innerHTML = `Il reste <span>${n > 1 ? n + ' jours' : 'un jour'}</span> avant l’été${AUJ >= ete && AUJ < utc(AN, 8, 23) ? ' prochain' : ''}.`;
    $('#acetete').textContent = loin ? 'À l’été prochain.' : 'À cet été.';
  }

  /* ------------------------------------------------ le défilement remonte le temps */
  const ETAPES = $$('.etape').filter(e => e.dataset.jour !== '0'), MOIS_ETAPES = ETAPES.map(e => moisDe(Math.round(calendrier(+e.dataset.jour)))), PALIERS = [[ETE, 0, .045]]; let bord = .045;
  const PASSE = .078, POSE = .064; ETAPES.forEach(e => { const a = bord + PASSE; PALIERS.push([+e.dataset.jour, a, a + POSE]); bord = a + POSE; }); PALIERS.push([0, bord + PASSE, 1]);
  /* le dégel (du jour 17 au jour 35) se traverse, on ne s'y arrête pas : un texte y serait à moitié sur la neige, à moitié sur l'herbe */
  const degel = j => j > 17 && j < 35 ? (j > 26.5 ? 35 : 17) : j;
  function jourDe(p) { for (let i = 0; i < PALIERS.length; i++) { const [j, a, b] = PALIERS[i]; if (p <= b) { if (p >= a || !i) return j; const [k, , c] = PALIERS[i - 1]; return degel(mix(k, j, lisse(0, 1, (p - c) / (a - c)))); } } return 0; }
  const course = () => Math.max(1, jardin.offsetHeight - scene.offsetHeight), avancee = () => borne((scrollY - jardin.offsetTop) / course(), 0, 1);
  const ancres = { '#haut': () => 0, '#calendrier': () => jardin.offsetTop + course() * (PALIERS[1][1] + .02), '#tracer': () => jardin.offsetTop + course() * Math.min(1, PALIERS[PALIERS.length - 1][1] + .06) };

  /* ------------------------------------------------ l'arrivée : cent soixante-dix-neuf jours en un peu plus de trois secondes */
  const COURBE = [[0, 0], [.4, 0], [1.0, 37], [1.6, 51], [2.15, 90], [2.4, 103], [2.8, 125], [3.4, 152], [3.7, 179]];
  function jourA(t) {
    const n = COURBE.length; if (t >= COURBE[n - 1][0]) return ETE; if (t <= COURBE[1][0]) return 0;
    let i = 1; while (COURBE[i + 1][0] < t) i++;                               /* pentes de Fritsch-Carlson : le temps ne recule jamais */
    const d = k => (COURBE[k + 1][1] - COURBE[k][1]) / (COURBE[k + 1][0] - COURBE[k][0]), m = k => { if (k <= 1 || k >= n - 1) return 0; const a = d(k - 1), b = d(k); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const [x, y] = COURBE[i], [X, Y] = COURBE[i + 1], h = X - x, u = (t - x) / h, u2 = u * u, u3 = u2 * u;
    return y * (2 * u3 - 3 * u2 + 1) + m(i) * h * (u3 - 2 * u2 + u) + Y * (3 * u2 - 2 * u3) + m(i + 1) * h * (u3 - u2);
  }

  /* ------------------------------------------------ l'état */
  const FONDS = { ardoise: [.17, .20, .225], gris: [.40, .43, .44], sable: [.60, .50, .36], blanc: [.72, .74, .73] }, NOMS = { ardoise: 'fond ardoise', gris: 'fond gris clair', sable: 'fond sable', blanc: 'fond blanc' };
  const S = { jour: 0, p: 0, k: 0, L: 9, l: 4, dim: [9, 4], defaut: [9, 4], but: [0, 0], centre: [0, 0], fond: 'ardoise', teinte: FONDS.ardoise.slice(), ete: 0, eteVoulu: 0, traces: 1, change: false, tire: null, corde: null, arrivee: null, pret: false, visible: true, lieu: 'jardin', lampe: 0, voulue: 0 };
  let J = null, raf = 0, avant = 0, sale = true, dprMax = 1, finesse = 1, lents = 0, vues = 0, cadre = null;

  /* le rectangle de la page (le titre) donne l'échelle du jardin */
  function mesure() {
    const W = scene.clientWidth, H = scene.clientHeight, s0 = getComputedStyle(accueil), w = accueil.offsetWidth, h = accueil.offsetHeight, x = accueil.offsetLeft, y = accueil.offsetTop, v = debout.matches;
    const d = v ? [Math.round(h / w * 4 * 10) / 10, 4] : [9, 4], out = $('#outil').offsetHeight || 170, bref = H < 481 && !v, marge = v || bref ? 26 : 60, haut = tete.offsetHeight + (v ? 34 : bref ? 10 : 22), bas = $('#tracer').offsetHeight - out - (v ? 58 : bref ? 34 : 66), LM = v ? 10 : 12, lM = 6;
    const e = (Jardin.MARGELLE + .1) * 2 + .1, sm = v ? Math.min((W - 2 * marge) / (lM + e), (bas - haut) / (LM + e)) : Math.min((W - 2 * marge) / (LM + e), (bas - haut) / (lM + e));
    cadre = { W, H, x, y, w, h, v, s: v ? w / d[1] : w / d[0], cx: x + w / 2, cy: y + h / 2, st: Math.min(sm, v ? w / d[1] : w / d[0]), cty: (haut + bas) / 2, LM, police: parseFloat(s0.fontSize) };
    const memes = S.dim[0] === S.defaut[0] && S.dim[1] === S.defaut[1]; S.defaut = d; if (memes) S.dim = d.slice(); rL.max = LM; if (S.dim[0] > LM) S.dim[0] = LM; ecritOutil();
    if (J) { J.arbres = v ? ARBRES.v : ARBRES.h; J.bassin.tourne = v ? 1 : 2; const a = (v ? d[1] : d[0]) / 2 + .43, b = (v ? d[0] : d[1]) / 2 + .43;
      J.marche(v ? [[a + 2, -b - .2], [a + .42, -b + .3], [a + .45, b - .5], [a - .3, b - .42], [-a + .35, b - .45], [-a - .42, b - .9], [-a - .44, -b + .4], [-a - 2, -b - .1]] : [[a + 2.8, -b + .1], [a + .55, -b + .25], [a + .5, b - .5], [a - .4, b - .45], [-a + .4, b - .42], [-a - .5, b - .8], [-a - .52, -b + .2], [-a - 2.8, -b + .5]]); }
    dprMax = Math.min(devicePixelRatio || 1, 2); sale = true;
  }
  const ARBRES = { h: [[-9.1, 9.3, 5.4, 1.0], [-17.5, 8.6, 5.4, -1.1], [8.4, 11.5, 5.4, .9]], v: [[-5.6, 10.3, 5.4, .9], [-13.4, 8.6, 5.4, -1.1], [5.5, 13.5, 5.4, .8]] };
  const pixels = n => { const b = cadre.v ? 1.35e6 : 3.6e6, a = n || cadre.W * cadre.H; return Math.min(dprMax, Math.max(.6, Math.sqrt(b / a))) * finesse; };

  /* ------------------------------------------------ une image de la scène */
  const doitVoir = new Map(); function bascule(e, c, oui) { const k = c + (e.id || e.dataset.jour || 'x'); if (doitVoir.get(k) !== oui) { doitVoir.set(k, oui); e.classList.toggle(c, oui); } }
  const mesureEl = $('#mesure'), mB = mesureEl.querySelector('b'), mS = mesureEl.querySelector('span'), piquets = $$('.piquet');
  const bouee = { x: 3, y: 1.3, vx: 0, vy: 0, z: 9, vz: 0, la: false, tour: 0 };

  const acetete = $('#acetete'), NUIT = { v: [.45, .5, .74], soleil: [.030, .042, .075], ciel: [.010, .018, .040] }, lampe = $('#lampe');
  const DE_NUIT = { ardoise: [.36, .42, .44], gris: [.42, .46, .46], sable: [.50, .45, .35], blanc: [.54, .565, .56] };
  function poseNuit() {                                                        /* au pied de la page : le même jardin, la nuit, avec le bassin que vous avez tracé */
    const W = pied.clientWidth, H = pied.clientHeight, v = cadre.v, [L, l] = S.dim, X = v ? l : L, Y = v ? L : l, w0 = cadre.w, h0 = cadre.h, s = Math.min(w0 / X, h0 / Y, cadre.s * 1.35), w = X * s, h = Y * s, cx = cadre.cx, cy = cadre.cy;
    acetete.style.cssText = `left:${cx - w / 2}px;top:${cy - h / 2}px;width:${w}px;height:${h}px;font-size:${Math.min(cadre.police, w * (v ? .2 : .19), h * .42)}px`;
    if (!J) return; Object.assign(J.bassin, { L, l, x: 0, y: 0 }); J.vue.s = s; J.vue.H = 11 * cadre.s / s; J.vue.x = -(cx - W / 2) / s; J.vue.y = (cy - H / 2) / s; { const f = mix(.55, 1, borne((L * l - 10) / 22, 0, 1)); J.fond = DE_NUIT[S.fond].map(x => x * f); }     /* deux lampes dans un petit bassin : on assombrit le fond, sinon le titre s'y perd */
    J.traces = 0; J.cadre(W, H, pixels(W * H));
  }
  function change(lieu) {                                                      /* une seule toile pour les deux scènes : elle va où l'on regarde */
    if (S.lieu === lieu) return; S.lieu = lieu; const n = lieu === 'nuit'; if (!J) return; (n ? nuit : scene).append(toile); if (!n) scene.insertBefore(toile, $('#cadre'));
    J.nuit = n ? 1 : 0; J.lumiere = n ? NUIT : null; J.calme = n ? .022 : 1; J.piquets = n ? 0 : 1; bouee.la = false; bouee.z = 9; if (n) { S.lampe = 0; J.lampe = 0; bouee.la = true; bouee.z = 0; bouee.vx = bouee.vy = 0; const a = cadre.v ? S.dim[1] : S.dim[0], b = cadre.v ? S.dim[0] : S.dim[1]; bouee.x = Math.max(a / 2 - .62, 0) * .82; bouee.y = Math.max(b / 2 - .62, 0) * .8; } else J.lampe = 0;
    sale = true; S.dessine = undefined; reveille();
  }

  function pose(dt) {                                                          /* met tout l'habillage d'accord avec le jour */
    const c = cadre, k = S.k, s = mix(c.s, c.st, k), cx = mix(c.cx, c.W / 2, k), cy = mix(c.cy, c.cty, k);
    const L = mix(S.defaut[0], S.L, k), l = mix(S.defaut[1], S.l, k), X = c.v ? l : L, Y = c.v ? L : l;
    const b = { L, l, x: S.centre[0] * k, y: S.centre[1] * k };
    if (J) { if (J.bassin.L !== L || J.bassin.l !== l || J.bassin.x !== b.x || J.bassin.y !== b.y || J.vue.s !== s) sale = true; Object.assign(J.bassin, b); J.vue.s = s; J.vue.H = 11 * c.s / s; J.vue.x = -(cx - c.W / 2) / s; J.vue.y = (cy - c.H / 2) / s; J.fond = S.teinte; J.traces = S.traces; }
    montre(s); date(S.jour); const herbe = S.jour > 26.5;
    bascule(scene, 'herbeuse', herbe); bascule(scene, 'dedans', herbe); bascule(scene, 'estival', S.jour > 90); bascule(scene, 'eauclaire', S.jour > 98 && S.fond !== 'ardoise');
    bascule(accueil, 'parti', S.p > .075); $$('.volet.accueil').forEach(e => e.classList.toggle('parti', S.p > .06));
    ETAPES.forEach((e, i) => { const [, a, z] = PALIERS[i + 1]; bascule(e, 'vue', !S.arrivee && moisVu === MOIS_ETAPES[i] && S.p > a - PASSE * .42 && S.p < z + PASSE * .42); });
    const outil = !S.arrivee && S.p > PALIERS[PALIERS.length - 1][1] - PASSE * .35; bascule(scene, 'outillee', outil);
    S.herbe = herbe; if (!S.sorti) tete.classList.toggle('claire', herbe);
    if (outil || k > 0) {                                                      /* la mesure et les poignées suivent le rectangle */
      const x = cx + b.x * s, y = cy - b.y * s, w = X * s, h = Y * s; mesureEl.style.cssText = `left:${x - w / 2}px;top:${y - h / 2}px;width:${w}px;height:${h}px;font-size:${Math.min(c.police, w * (c.v ? .205 : .150), h * .34)}px;font-stretch:${Math.round(borne(100 + (w / h - 2.1) * 9, 80, 118))}%;--corde:${((Jardin.MARGELLE + .1) * s).toFixed(1)}px`;
      const ex = X / 2 + Jardin.MARGELLE + .1, ey = Y / 2 + Jardin.MARGELLE + .1, H = 11 * c.s / s, f = J && S.jour < 38 ? H / (H - .5) : 1;
      bascule(mesureEl, 'mince', w < 150); bascule(mesureEl, 'etroit', w < 110);
      piquets.forEach((q, i) => { const px = (b.x + ex * ((i & 1) * 2 - 1)) - (-(cx - c.W / 2) / s), py = (b.y + ey * ((i >> 1) * 2 - 1)) - (cy - c.H / 2) / s; q.style.transform = `translate(${(c.W / 2 + px * s * f).toFixed(1)}px,${(c.H / 2 - py * s * f).toFixed(1)}px)`; });
    }
  }

  function flotte(dt) {                                                        /* la bouée : elle arrive avec l'été, dérive, et l'eau la pousse */
    const c = cadre, X = J.bassin.tourne === 1 ? J.bassin.l : J.bassin.L, Y = J.bassin.tourne === 1 ? J.bassin.L : J.bassin.l, r = .60, mx = Math.max(X / 2 - r, .02), my = Math.max(Y / 2 - r, .02);
    const la = S.lieu === 'nuit' || S.jour > 172; if (la !== bouee.la) { bouee.la = la; if (la) { bouee.x = mx * .82; bouee.y = my * .92; bouee.z = doux.matches ? 0 : 7.2; bouee.vz = -1.5; sale = true; bouee.vx = bouee.vy = 0; bouee.dep = 0; } }
    if (la) {
      if (bouee.z > 0) { bouee.vz -= 9.81 * 1.6 * dt; bouee.z += bouee.vz * dt; bouee.tour += dt * 2.4; if (bouee.z <= 0) { bouee.z = 0; plouf(repere(bouee.x, bouee.y), .5, -1.7); bouee.vx = -.16; bouee.vy = -.05; bouee.tr = .5; } sale = true; }
      else {
        const t = J.t; bouee.vx += (Math.sin(t * .21) * .012 + (mx * .80 - bouee.x) * .010) * dt * 6; bouee.vy += (Math.cos(t * .17) * .010 + (my * .86 - bouee.y) * .012) * dt * 6;
        const f = Math.exp(-dt * .55); bouee.vx *= f; bouee.vy *= f; bouee.x += bouee.vx * dt; bouee.y += bouee.vy * dt; bouee.tour += (bouee.vx * .5 + .02) * dt;
        if (Math.abs(bouee.x) > mx) { bouee.x = borne(bouee.x, -mx, mx); bouee.vx *= -.5; } if (Math.abs(bouee.y) > my) { bouee.y = borne(bouee.y, -my, my); bouee.vy *= -.5; }
      }
    } else if (bouee.z < 9) { bouee.z = Math.max(bouee.z, .05) + (3 + bouee.z * 3) * dt; sale = true; if (bouee.z > 9) bouee.z = 9; }
    J.bouee = [bouee.x, bouee.y, bouee.z, bouee.z > 8.2 ? 0 : 1];
  }
  const repere = (x, y) => J.bassin.tourne === 1 ? [-y, x] : J.bassin.tourne === 2 ? [-x, -y] : [x, y];   /* du jardin au repère du bassin */
  const plouf = (n, r, f) => { J.goutte(n[0], n[1], r, f); J.goutte(n[0], n[1], r * .5, f * .5); };

  /* ------------------------------------------------ la boucle */
  function tic(t) {
    raf = 0; const brut = Math.min(.25, (t - avant) / 1000 || .016); avant = t; image(Math.min(brut, .05), brut); if (vivant()) lance();
  }
  function image(dt, brut) {
    if (!cadre) mesure(); if (S.lieu === 'nuit') return imageNuit(dt, brut); S.p = avancee();
    const cible = S.pret || vues_ ? but(dt) : 0, ecart = cible - S.jour;          /* tant que la scène n'est pas prête, l'image fixe est en hiver : les textes aussi */
    if (S.arrivee !== null) S.jour = cible; else if (doux.matches || Math.abs(ecart) < .02) S.jour = cible; else S.jour += ecart * (1 - Math.exp(-dt * 11));
    const kv = lisse(PALIERS[PALIERS.length - 2][2] + PASSE * .15, PALIERS[PALIERS.length - 1][1], S.p), d = doux.matches ? 1 : 1 - Math.exp(-dt * 14);
    S.k += (kv - S.k) * (Math.abs(kv - S.k) < .002 ? 1 : d);
    { for (const i of [0, 1]) { const o = i ? 'l' : 'L', q = S.dim[i] - S[o]; S[o] += Math.abs(q) < .003 ? q : q * d; const g = S.but[i] - S.centre[i]; S.centre[i] += Math.abs(g) < .003 ? g : g * (S.tire ? d : 1 - Math.exp(-dt * 6)); } }
    const f = FONDS[S.fond]; for (let i = 0; i < 3; i++) { const g = f[i] - S.teinte[i]; if (Math.abs(g) > .001) { S.teinte[i] += g * (1 - Math.exp(-dt * 6)); sale = true; } }
    const tr = S.dim[0] === S.defaut[0] && S.dim[1] === S.defaut[1] && !S.tire ? 1 : 0; if (S.traces !== tr) { S.traces += borne(tr - S.traces, -dt * 3, dt * 3); if (Math.abs(S.traces - tr) < .01) S.traces = tr; sale = true; }
    pose(dt);
    if (!J || !S.pret) return;
    if (Math.abs(S.jour - (S.dessine === undefined ? -9 : S.dessine)) > .004) sale = true;
    const mouille = S.jour > 126;
    if (mouille) { flotte(dt); J.avance(dt); if (S.pointe && bouee.z <= 0) S.pointe = null; } else if (bouee.z < 9) flotte(dt);
    if (Math.abs(J.pincee[0]) + Math.abs(J.pincee[1]) > .0005 || S.corde) { const q = S.corde || (S.corde = { t: 0, a: J.pincee.slice() }); q.t += dt; const e = Math.exp(-q.t * 5.5); J.pincee = q.a.map(x => x * e * Math.cos(q.t * 46)); if (e < .02) { J.pincee = [0, 0]; S.corde = null; } sale = true; }
    J.jour = S.jour;
    const dpr = pixels(); if (toile.width !== Math.round(J.w * dpr)) { sale = true; }
    J.cadre(cadre.W, cadre.H, dpr);
    if (sale) { J.dessine(false); S.dessine = S.jour; sale = J.encore; } else if (mouille && !doux.matches) J.dessine(true);
    if (brut) allure(brut);
  }
  function imageNuit(dt, brut) {
    poseNuit(); if (!J || !S.pret) return; const v = S.lampe, o = S.voulue; if (v !== o) { S.lampe = Math.abs(o - v) < .004 ? o : v + (o - v) * (1 - Math.exp(-dt * (o ? 5 : 7))); sale = true; }
    J.lampe = S.lampe; J.calme = .022 + .75 * S.lampe; J.jour = ETE; flotte(dt); J.avance(dt); if (toile.width !== Math.round(J.w * pixels(J.w * J.h))) sale = true;
    if (sale) { J.dessine(false); sale = J.encore; } else if (!doux.matches) J.dessine(true); if (brut) allure(brut);
  }
  function allure(dt) {                                                        /* appareil modeste : moins de points, jamais moins d'images */
    if (doux.matches) return; vues++; if (vues < 4) return; lents = dt > .030 ? lents + 1 : Math.max(0, lents - .5);
    if (lents > 7 && finesse > .45) { finesse *= .8; lents = 0; vues = 0; sale = true; }
  }
  const vivant = () => S.lieu === 'nuit' ? S.visible && (!doux.matches || sale || S.lampe !== S.voulue) : S.arrivee !== null || S.visible && (sale || S.jour > 126 && !doux.matches || Math.abs(S.jour - but(0)) > .02 || S.tire || S.corde || S.ete !== S.eteVoulu || S.L !== S.dim[0] || S.l !== S.dim[1] || S.centre[0] !== S.but[0] || S.centre[1] !== S.but[1] || bouee.z > 0 && bouee.z < 9 || S.traces !== (S.dim[0] === S.defaut[0] && S.dim[1] === S.defaut[1] && !S.tire ? 1 : 0));
  function lance() { if (!raf && !document.hidden) { raf = requestAnimationFrame(tic); } }
  function reveille() { if (!raf) avant = performance.now() - 16; lance(); }

  /* le jour que la page demande */

  function but(dt) {
    if (S.arrivee !== null) { S.arrivee += dt; if (S.p > .03) { S.arrivee = null; return jourDe(S.p); } if (S.arrivee > 3.8) { S.arrivee = null; scene.classList.add('arrivee-finie'); return ETE; } return jourA(S.arrivee); }
    if (S.ete !== S.eteVoulu) { const v = doux.matches ? 1 : dt * (S.eteVoulu ? .42 : .85); S.ete = borne(S.ete + (S.eteVoulu ? v : -v), 0, 1); }
    const j = jourDe(S.p); return S.k > 0 && S.ete > 0 ? mix(j, S.eteVoulu ? jourA(COURBE[1][0] + S.ete * 3.3) : ETE * lisse(0, 1, S.ete), S.k) : j;
  }

  /* ------------------------------------------------ l'outil */
  const rL = $('#rL'), rl = $('#rl'), regle = $('#regle'), saison = $('#saison'), titre = $('#outil h2');
  function ecritOutil() {
    const [L, l] = S.dim, a = L * l, m = nb(a), v = Math.round(a * 1.4 / 5) * 5; rL.value = L; rl.value = l; $('#vL').textContent = nb(L) + ' m'; $('#vl').textContent = nb(l) + ' m';
    rL.setAttribute('aria-valuetext', nb(L) + ' mètres'); rl.setAttribute('aria-valuetext', nb(l) + ' mètres'); mB.textContent = `${nb(L)} × ${nb(l)} m`; mS.innerHTML = S.change ? `${m} m²<i>,</i> <i>environ ${v} m³ d’eau</i>` : 'Tirez un piquet.'; mesureEl.classList.toggle('conseil', !S.change);
    regle.textContent = a <= 10 ? 'Jusqu’à 10 m², aucune démarche, sauf en secteur protégé.' : 'Une déclaration préalable en mairie, un mois de réponse.';
  }
  function regler(L, l, par) { L = borne(Math.round(L * 2) / 2, 4, cadre.LM); l = borne(Math.round(l * 2) / 2, 2.5, 6); if (L === S.dim[0] && l === S.dim[1]) return; const d = [L - S.dim[0], l - S.dim[1]]; S.dim = [L, l]; S.change = true; if (par !== 'piquet' && J) { J.murs = [d[0] * 1.6, d[0] * 1.6, d[1] * 1.6, d[1] * 1.6]; pince(.02); } ecritOutil(); noteTrace(); reveille(); }
  function pince(a) { if (!J) return; S.corde = null; J.pincee = [a, a * .7]; }
  rL.addEventListener('input', () => regler(+rL.value, S.dim[1])); rl.addEventListener('input', () => regler(S.dim[0], +rl.value));
  $$('input[name=fond]').forEach(i => i.addEventListener('change', () => { S.fond = i.value; S.change = true; if (!S.eteVoulu) enEte(true); noteTrace(); reveille(); }));
  function enEte(oui) { S.eteVoulu = oui ? 1 : 0; saison.textContent = oui ? `Revenir en ${moisDepart}` : 'Voir en juin'; titre.innerHTML = oui ? 'Juin, <span>on plonge.</span>' : `${MoisDepart}, <span>on trace.</span>`; reveille(); }
  titre.dataset.mois = MoisDepart; titre.firstChild.data = MoisDepart + ', '; saison.dataset.long = `Revenir en ${moisDepart}`;
  saison.addEventListener('click', () => enEte(!S.eteVoulu));

  piquets.forEach((q, i) => {
    const sx = (i & 1) * 2 - 1, sy = (i >> 1) * 2 - 1;
    q.addEventListener('pointerdown', e => {
      if (e.button) return; e.preventDefault(); q.setPointerCapture(e.pointerId); q.classList.add('tire', 'main'); q.focus({ preventScroll: true }); if (lenis) lenis.stop();
      const c = cadre, X = c.v ? S.dim[1] : S.dim[0], Y = c.v ? S.dim[0] : S.dim[1]; S.tire = { x: e.clientX, y: e.clientY, X, Y, bx: S.but[0], by: S.but[1], c: [S.but[0] - sx * X / 2, S.but[1] - sy * Y / 2] }; reveille();
    });
    q.addEventListener('pointermove', e => {
      const T = S.tire; if (!T) return; const s = cadre.st, v = cadre.v, dx = (e.clientX - T.x) / s * sx, dy = -(e.clientY - T.y) / s * sy, [mX, MX, mY, MY] = v ? [2.5, 6, 4, cadre.LM] : [4, cadre.LM, 2.5, 6];
      const X = borne(Math.round((T.X + dx) * 10) / 10, mX, MX), Y = borne(Math.round((T.Y + dy) * 10) / 10, mY, MY), L = v ? Y : X, l = v ? X : Y; if (L === S.dim[0] && l === S.dim[1]) return;
      if (J) { const gL = (L - S.dim[0]) * 9, gl = (l - S.dim[1]) * 9, cote = v ? [sy > 0 ? 0 : 1, sx > 0 ? 3 : 2] : [sx > 0 ? 0 : 1, sy > 0 ? 2 : 3]; J.murs[cote[0]] -= gL * .5; J.murs[cote[1]] -= gl * .5; if (!S.corde) J.pincee = [.012, .012]; }
      S.dim = [L, l]; S.but = [T.c[0] + sx * X / 2, T.c[1] + sy * Y / 2]; S.change = true; ecritOutil(); reveille();
    });
    const fin = () => { if (!S.tire) return; S.tire = null; q.classList.remove('tire'); if (lenis) lenis.start(); S.dim = [Math.round(S.dim[0] * 2) / 2, Math.round(S.dim[1] * 2) / 2]; S.but = [0, 0]; pince(.035); ecritOutil(); noteTrace(); reveille(); };
    q.addEventListener('pointerup', fin); q.addEventListener('pointercancel', fin); q.addEventListener('lostpointercapture', fin);
    q.addEventListener('blur', () => q.classList.remove('main'));                 /* pris à la main : pas d'anneau de clavier, il revient dès qu'une touche sert */
    q.addEventListener('keydown', e => { q.classList.remove('main'); const m = { ArrowRight: [.5 * sx, 0], ArrowLeft: [-.5 * sx, 0], ArrowUp: [0, .5 * sy], ArrowDown: [0, -.5 * sy] }[e.key]; if (!m) return; e.preventDefault(); const [a, b] = cadre.v ? [m[1], m[0]] : m; regler(S.dim[0] + a, S.dim[1] + b); });
  });

  /* ------------------------------------------------ toucher l'eau */
  let dernier = null;
  function touche(e, fort) {
    if (!J || !S.pret || S.jour < 150 || doux.matches || S.arrivee !== null) return; const r = toile.getBoundingClientRect(), v = J.vue, b = J.bassin, k = v.s * v.H / (v.H + .1);
    const x = v.x + (e.clientX - r.left - J.w / 2) / k - b.x, y = v.y - (e.clientY - r.top - J.h / 2) / k - b.y, X = b.tourne === 1 ? b.l : b.L, Y = b.tourne === 1 ? b.L : b.l; if (Math.abs(x) > X / 2 || Math.abs(y) > Y / 2) { dernier = null; return; }
    const n = repere(x, y), t = performance.now(), d = dernier ? Math.hypot(x - dernier.x, y - dernier.y) : 0;
    if (fort) plouf(n, .16, -1.5); else if (dernier && d > .05) J.goutte(n[0], n[1], .11, -Math.min(.75, d * 3.2));
    if (dernier && d > .02 || fort) { const q = Math.hypot(bouee.x - x, bouee.y - y); if (q < 1.15) { const g = (fort ? .5 : .9 * Math.min(1, d * 6)) * (1.15 - q) * .5; bouee.vx += (bouee.x - x) / (q + .1) * g; bouee.vy += (bouee.y - y) / (q + .1) * g; } }
    if (!dernier || d > .05 || fort) dernier = { x, y, t };
  }
  for (const z of [scene, pied]) { z.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') touche(e); }, { passive: true }); z.addEventListener('pointerdown', e => { if (!e.target.closest('a,button,input,label')) touche(e, true); }, { passive: true }); }

  /* ------------------------------------------------ la nuit, au pied de la page */
  let touchee = false;
  function allume(oui) { S.voulue = oui ? 1 : 0; lampe.textContent = oui ? 'Éteindre le bassin' : 'Rallumer le bassin'; lampe.setAttribute('aria-pressed', String(!!oui)); sale = true; reveille(); }
  lampe.addEventListener('click', () => { touchee = true; allume(!S.voulue); });

  /* ------------------------------------------------ aller d'un lieu à l'autre */
  let lenis = null;
  if (!doux.matches && window.Lenis) { lenis = new Lenis({ lerp: .13, wheelMultiplier: 1, smoothWheel: true, autoRaf: true }); lenis.on('scroll', () => { defile(); }); }
  function va(y) { if (lenis && !doux.matches) { lenis.start(); lenis.scrollTo(y, { duration: borne(Math.abs(y - scrollY) / 2600, .8, 2.2), easing: u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, force: true }); } else scrollTo(0, y); }
  const ouvre = $('.ouvre'), menu = $('#menu');
  function ferme() { if (!html.classList.contains('menuouvert')) return; html.classList.remove('menuouvert'); ouvre.setAttribute('aria-expanded', 'false'); ouvre.textContent = 'Menu'; if (lenis) lenis.start(); }
  ouvre.addEventListener('click', () => { if (html.classList.contains('menuouvert')) return ferme(); html.classList.add('menuouvert'); ouvre.setAttribute('aria-expanded', 'true'); ouvre.textContent = 'Fermer'; if (lenis) lenis.stop(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && html.classList.contains('menuouvert')) { ferme(); ouvre.focus(); } }); menu.addEventListener('click', e => { if (e.target === menu) ferme(); });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const h = a.getAttribute('href'), c = $(h); if (!c) return; e.preventDefault(); ferme(); if (a.id === 'envoyer') { S.change = true; noteTrace(true); }
    va(ancres[h] ? ancres[h]() : Math.max(0, c.getBoundingClientRect().top + scrollY)); try { history.replaceState(null, '', h === '#haut' ? location.pathname + location.search : h); } catch (_) { /* aperçu fermé : l'adresse ne change pas */ }
    const t = c.querySelector('h1,h2') || c; if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true });
  }));

  function defile() {
    const h = tete.offsetHeight, sorti = jardin.getBoundingClientRect().bottom < innerHeight - 6, bas = pied.getBoundingClientRect().top <= h / 2; S.sorti = sorti; tete.classList.toggle('pleine', sorti && !bas); tete.classList.toggle('claire', bas || !sorti && S.herbe);
    if (S.visible) reveille();
  }
  addEventListener('scroll', defile, { passive: true });
  addEventListener('scroll', () => $$('img[loading=lazy]').forEach(i => { i.loading = 'eager'; }), { passive: true, once: true });     /* dans un cadre fermé, une image différée ne part qu'une fois à l'écran : dès le premier défilement, on les demande toutes */

  /* ------------------------------------------------ le formulaire (il n'envoie rien : c'est une maquette) */
  const form = $('#formulaire'), trace = $('#trace'), erreur = $('#erreur'), envoye = $('#envoye'); let joint = false;
  function noteTrace(oui) { if (oui) joint = true; trace.hidden = !joint; if (joint) trace.querySelector('span').textContent = `Votre tracé : ${nb(S.dim[0])} × ${nb(S.dim[1])} m, ${NOMS[S.fond]}`; }
  $('#retirer').addEventListener('click', () => { joint = false; trace.hidden = true; });
  function envoie(e) {
    e.preventDefault(); const nom = form.nom, jo = form.joindre, v = jo.value.trim(), bon = /^\S+@\S+\.\S{2,}$/.test(v) || v.replace(/\D/g, '').length >= 10, f = [];
    if (!nom.value.trim()) f.push([nom, 'votre nom']); if (!bon) f.push([jo, 'un téléphone ou un mail où vous joindre']); [nom, jo].forEach(x => x.removeAttribute('aria-invalid'));
    if (f.length) { f.forEach(x => x[0].setAttribute('aria-invalid', 'true')); erreur.textContent = `Il manque ${f.map(x => x[1]).join(' et ')}.`; erreur.hidden = false; envoye.hidden = true; if (document.activeElement === f[0][0]) degage(f[0][0]); else f[0][0].focus(); return; }
    erreur.hidden = true; envoye.hidden = false; envoye.textContent = `Merci ${nom.value.trim()}. Sur le vrai site, votre demande${joint ? ' et votre tracé partiraient' : ' partirait'} chez Jules. Ici, rien n’est envoyé : c’est une maquette.`;
    const bas = envoye.getBoundingClientRect().bottom + 28 - innerHeight; if (bas > 0) va(scrollY + bas);     /* sur un téléphone, la réponse serait sous le bord de l'écran */
  }
  /* un champ choisi ne reste pas caché sous l'en-tête fixe, son étiquette non plus : Safari ne dégage que la ligne où l'on écrit */
  function degage(e) { const y = e.getBoundingClientRect().top, h = tete.offsetHeight; if (y < h + 34) va(Math.max(0, scrollY + y - h - 60)); }
  [form, $('.infos')].forEach(l => l.addEventListener('focusin', e => requestAnimationFrame(() => degage(e.target))));
  form.addEventListener('submit', envoie); form.querySelector('[type=submit]').addEventListener('click', envoie);     /* dans un aperçu protégé, « submit » n'est jamais annoncé */

  /* ------------------------------------------------ apparitions */
  /* dans un cadre venu d'ailleurs (aperçu, page privée), l'avance « rootMargin » n'est comptée que si la racine est nommée */
  function guette(f, o) { try { return new IntersectionObserver(f, Object.assign({ root: document }, o)); } catch (e) { return new IntersectionObserver(f, o); } }
  if ('IntersectionObserver' in window && !doux.matches) {
    const o = guette(l => l.forEach(x => { if (x.isIntersecting) { x.target.classList.add('la'); o.unobserve(x.target); } }), { rootMargin: '0px 0px -8% 0px' });
    $$('.renover h2, .chapeau, .avant, .apres li, .maison .texte, .magasin h2, .colonnes > div, .infos, .invite, .contact form').forEach(e => { if (e.getBoundingClientRect().top > innerHeight) { e.classList.add('monte'); o.observe(e); } });
  }

  /* ------------------------------------------------ mise en route */
  const vue = new Set();
  if ('IntersectionObserver' in window) {
    const o = guette(l => { l.forEach(x => x.isIntersecting ? vue.add(x.target) : vue.delete(x.target)); S.visible = vue.size > 0; if (vue.has(jardin)) change('jardin'); else if (vue.has(pied)) change('nuit'); if (S.visible) reveille(); }, { rootMargin: '12% 0px' }); o.observe(jardin); o.observe(pied);
    const n = guette(l => { if (l[0].isIntersecting && !touchee) allume(true); }, { threshold: doux.matches ? .01 : .55 }); n.observe(pied);
  }
  let large = 0; addEventListener('resize', () => { const w = innerWidth, h = innerHeight; if (debout.matches && w === large && Math.abs(h - (cadre ? cadre.H : 0)) < 130) return; large = w; mesure(); reveille(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reveille(); });

  const adresse = n => (window.IMAGES || {})[n] || 'img/' + n + '.webp';     /* IMAGES : la version en un seul fichier, à ouvrir d'un double-clic */
  const charge = u => new Promise((ok, non) => { const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => ok(i), () => ok(i)); i.onerror = non; i.src = u; }), image_ = n => charge(adresse(n));
  async function monte() {
    mesure(); pose(0); reveille();
    J = window.WebGL2RenderingContext ? Jardin.creer(toile, { caustX: debout.matches ? 768 : 1024, grilleX: debout.matches ? 224 : 288 }) : null; if (!J) return secours();
    toile.addEventListener('webglcontextlost', e => { e.preventDefault(); S.pret = false; scene.classList.remove('vive'); }, { once: true }); toile.addEventListener('webglcontextrestored', monte, { once: true });
    let t; try { t = await Promise.all(['pelouse-ete', 'pelouse-hiver', 'margelle', 'beton', 'grain', 'terre', 'arbres'].map(image_)); } catch (e) { return secours(); }
    J.textures({ ete: { src: t[0] }, hiver: { src: t[1] }, margelle: { src: t[2] }, beton: { src: t[3] }, grain: { src: t[4], lin: 1 }, terre: { src: t[5] }, arbre: { src: t[6], lin: 1, bord: 1 }, pas: { px: [0, 0, 0, 255], lin: 1 } });
    const t0 = performance.now(); while (!J.pret()) { if (J.panne || performance.now() - t0 > 20000) return secours(); await new Promise(r => setTimeout(r, 15)); }
    await Promise.race([document.fonts ? document.fonts.ready : 0, new Promise(r => setTimeout(r, 1500))]);
    mesure(); S.p = avancee(); const joue = S.p <= .03 && !doux.matches; S.jour = joue ? 0 : jourDe(S.p); pose(0); J.cadre(cadre.W, cadre.H, pixels());
    if (!/[?&]banc/.test(location.search) && !await repete(joue)) return secours();
    mesure(); S.pret = true; S.p = avancee(); if (S.p > .03 || !joue) { S.jour = jourDe(S.p); S.arrivee = null; } else { S.jour = 0; S.arrivee = 0; }
    pose(0); J.bouee = [0, 0, 9, 0]; J.cadre(cadre.W, cadre.H, pixels()); J.jour = S.jour; J.dessine(false); sale = J.encore; requestAnimationFrame(() => { scene.classList.add('vive'); avant = performance.now(); lance(); });
    setTimeout(function nuit_() { if (J && !J.prepareNuit()) setTimeout(nuit_, 400); }, joue ? 5200 : 1500);
  }
  /* Répétition derrière l'image fixe : chaque moment de l'arrivée est peint une fois, pour que la carte graphique l'ait déjà vu,
     et l'on mesure sa vitesse. Trop lente : moins de points. Vraiment trop lente : la page reste sur ses images. */
  async function repete(joue) {
    J.bouee = [0, 0, 0, 1]; for (const j of joue ? [0, 45, 70, 97, 115, 140, ETE] : [S.jour]) { J.jour = j; J.dessine(false); await new Promise(r => setTimeout(r, 0)); if (!J) return false; }
    J.jour = joue ? 62 : S.jour; J.mesure(1); let ms = J.mesure(2); if (ms > 20) { finesse = borne(Math.sqrt(15 / ms), .45, 1); J.cadre(cadre.W, cadre.H, pixels()); J.mesure(1); ms = J.mesure(1); }
    return ms < 70;
  }
  /* pas de scène en direct : les mêmes instants, en images */
  let vues_ = null;
  async function secours() {
    if (vues_) return; $('.fixe.hiver').classList.add('la'); html.classList.add('sansgl'); S.arrivee = null; if (J) { const p = J.gl.getExtension('WEBGL_lose_context'); J = null; if (p) p.loseContext(); } const f = $('.fixes'), pose_ = (c, j, img, teinte) => { const d = document.createElement('div'); d.className = 'fixe ' + c; d.dataset.j = j; if (img) { d.style.setProperty('--c', teinte); d.style.backgroundImage = `var(--bords), url(${adresse(img)})`; } f.append(d); return d; };
    [['fevrier', 48, '#565c3e'], ['mars', 75, '#56603b'], ['avril', 113, '#4f652d'], ['mai', 141, '#4a6229']].forEach(([n, j, c]) => pose_('mois', j, 'mois-' + n + (debout.matches ? '-tel' : ''), c)); const toutes = [...f.children], gel = pose_('gel', 0); f.after(gel); toutes.push(gel); lampe.hidden = true;
    /* une image ne se montre qu'une fois arrivée : sinon le jardin gelé fondrait vers un vert uni. La page attend celle du moment, six secondes au plus */
    toutes.forEach(e => { const u = /url\("?([^")]+)"?\)/.exec(getComputedStyle(e).backgroundImage); e.venue = (u ? charge(u[1]) : Promise.resolve()).catch(() => 0).then(() => { e.vient = false; if (vues_) reveille(); }); e.vient = true; });
    const la = proche(toutes, jourDe(avancee())); await Promise.race([la.venue, new Promise(r => setTimeout(r, 6000))]); la.vient = false; vues_ = toutes; S.jour = jourDe(avancee()); reveille();
  }
  function proche(l, j) { let m = null; for (const e of l) { const d = Math.abs(e.dataset.j - j); if (!m || d < m[0]) m = [d, e]; } return m[1]; }
  function montre(s) {                                                         /* l'image dont le jour est le plus proche */
    if (!vues_) return; const ici = vues_.filter(e => !S.herbe || e.dataset.j > 30), la = ici.filter(e => !e.vient), gel = $('.fixe.gel'); let m = proche(la.length ? la : ici, S.jour);     /* jamais la neige sous un texte blanc */ if (S.k > .3 && !gel.vient) m = gel; else if (m === gel) m = $('.fixe.hiver'); vues_.forEach(e => e.classList.toggle('la', e === m));
    const c = cadre, x = mix(c.cx, c.W / 2, S.k) - c.cx, y = mix(c.cy, c.cty, S.k) - c.cy; $('.fixes').style.transform = `translate(${x}px,${y}px) scale(${s / c.s})`;
  }
  window.Page = { S, get J() { return J; }, get finesse() { return finesse; }, image, pose, mesure, va, ancres, PALIERS, enEte, regler, bouee, arret() { cancelAnimationFrame(raf); raf = 1; } };
  defile(); monte();
})();
