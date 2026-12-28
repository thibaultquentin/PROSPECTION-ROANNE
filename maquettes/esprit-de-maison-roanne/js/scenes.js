/* Les scènes : quels objets invisibles se glissent sous le drap, et comment ils bougent. */
(function (G) { const F = function (G) {
  'use strict';
  const S = G.SCENES = {};
  const NU = 96, NV = 92, N = NU * NV, PAS = .0275;

  /* un corps de fantôme : une tête, et une robe qui la suit avec un temps de retard */
  const corps = (T, tete, q, dt, o) => { o = o || {}; const g = o.grossit == null ? 1 : o.grossit, bas = o.bas == null ? .4 : o.bas, k = o.raide || 70, a = o.frein || 11; const but = o.pied || [tete[0], Math.max(bas, tete[1] - 1.04), tete[2]];
    for (let i = 0; i < 3; i++) { q.v[i] += ((but[i] - q.p[i]) * k - q.v[i] * a) * dt; q.p[i] += q.v[i] * dt; }
    const c = [T.mix(tete[0], q.p[0], .22), tete[1] - .27, T.mix(tete[2], q.p[2], .22)];
    T.pose([T.os([tete[0], tete[1], tete[2]], [tete[0], tete[1] + .02, tete[2]], .15, .15, .34), g > .02 ? T.os(c, [q.p[0], q.p[1], q.p[2]], .17 * g, .33 * g, .15) : null, ...(o.plus || [])]); };

  /* ------------------------------------------------ l'arrivée */
  /* chemins de la tête : à droite de la page sur ordinateur, vers le haut sur téléphone */
  const vol = (large, X0, Y) => large
    ? [[.55, X0 + .48, 1.30, -.24], [.95, X0 + .36, 1.36, -.02], [1.42, X0 - .04, 1.44, .03], [1.78, X0 - .10, 1.56, .34], [2.12, X0 - .38, 1.76, .92], [2.52, X0 - 1.9, 1.86, 1.08], [2.92, -2.35, 1.74, 1.02], [3.22, -2.45, 1.62, 1.0], [3.85, -.35, 1.64, 1.05], [4.35, .62, 1.50, .95]]
    : [[.55, X0 + .42, 1.30, -.24], [.95, X0 + .30, 1.36, -.02], [1.42, X0 - .02, 1.44, .03], [1.78, X0 + .02, 1.60, .34], [2.10, X0 + .28, 2.10, .90], [2.38, X0 + .42, Y - .35, 1.0], [2.66, X0 - .30, Y + .04, 1.0], [2.98, X0 - 2.0, Y - .25, 1.0], [3.24, X0 - 2.25, 2.1, 1.0], [3.86, X0 - .55, 1.62, 1.05], [4.35, X0 - .10, 1.50, .95]];
  S.arrivee = {
    entre(T, o, E) { const p = T.POSES, b = new Int16Array(octets(p.rideau)); for (let i = 0; i < 3 * N; i++) T.X[i] = b[i] * 1e-4; T.V.fill(0); T.W.fill(1); T.Fo.fill(0); T.But.set(T.X.subarray(0, 3 * N)); T.Ci.set(T.X.subarray(0, 3 * N));
      this.tenus = p.oeillets.map(i => p.rang * NU + i); for (const n of this.tenus) T.W[n] = 0; T.regle(T.BASE); T.regle({ mur: .012, but: p.garde, rafale: .55, ventz: .25, frotsol: .3 }); T.pose([]); T.remet(); T.ferme();
      this.x0 = p.tringle[0]; this.route = T.chemin(vol(o.large !== false, this.x0, o.haut || 3.3)); this.q = { p: [this.x0, .5, 0], v: [0, 0, 0] }; this.laches = 0; this.pris = this.fini = this.saute = false; T.decroche(); this.ordre = this.tenus.map((n, i) => i).sort((a, b) => Math.abs(a - 6.2) - Math.abs(b - 6.2)); this.vus = false; E.jour = 0; this.t0 = 0; },
    image(T, t, dt, E) {
      const D = 1.74, F = 3.3, h = this.route(t).slice(), vit = T.dou(4.1, 5.2, t);
      /* elle respire, se penche vers la souris */
      if (vit > 0) { const m = E.regard; h[0] += vit * (Math.sin(t * .9) * .018 + m[0] * .07); h[1] += vit * (Math.sin(t * 1.7) * .010 + m[1] * .02); h[2] += vit * (Math.cos(t * .7) * .014); }
      E.tete = h; const g = T.dou(1.95, 2.35, t);
      if (t > .5) corps(T, h, this.q, dt, { grossit: g, plus: [t > 4.8 ? T.doigt() : null] });
      if (!this.pris && t > D + .02 && t < F) { this.pris = true; T.accroche(h, d => { const l = Math.hypot(d[0], d[1], d[2]); return l < .20 && d[2] > .02 ? 1 - T.dou(.05, .13, Math.hypot(d[0], d[1])) : 0; }, .30); } if (this.pris) T.suit(h);
      /* les œillets sautent, du milieu vers les bords */
      const n = Math.max(0, Math.min(14, Math.floor((t - D) / .026))); while (this.laches < n) { const k = this.tenus[this.ordre[this.laches++]]; T.W[k] = 1; T.V[N + k] = 1.3; T.V[2 * N + k] = .5; E.evenements.push('oeillet'); }
      if (t < D) T.met('but', T.POSES.garde * (1 - .75 * T.dou(1.35, D, t))); else if (t > F) { if (!this.fini) { this.fini = true; T.decroche(); } T.met('soi', t < F + .75 ? 0 : 1); /* un reste d'attirance, pour toujours : sans lui, le drap glisse de la tête en quelques secondes */ T.vers('esprit', [h[0], h[1] - 1.5, h[2]], T.mix(.016 * T.dou(F, F + .5, t), tient(T, .0007), T.dou(F + 1.1, F + 2.1, t))); } else T.met('but', 0); T.met('rafale', T.mix(.55, .12, T.dou(1.6, 2.2, t))); T.met('ventz', T.mix(.25, 0, T.dou(1.6, 2.2, t)));
      /* sur téléphone il fait le tour hors de l'écran : il y remet son drap d'aplomb avant de revenir */
      if (T.o.large === false && !this.saute && t > 3.27) { this.saute = true; const p = T.apprise('esprit'); for (let i = 0; i < N; i++) { T.X[i] = p[i] + h[0]; T.X[N + i] = p[N + i] + h[1] - 1.5; T.X[2 * N + i] = p[2 * N + i] + h[2]; T.V[i] = 1.5; T.V[N + i] = T.V[2 * N + i] = 0; } this.q = { p: [h[0], .46, h[2]], v: [1.5, 0, 0] }; T.remet(); }
      T.met('frotsol', t < D ? .3 : .25); T.met('air', t < 3.4 ? 2.2 : 3);
      /* la fenêtre se découvre : part du jour qui passe entre le drap et les vitres */
      const c = new Uint8Array(96); for (let i = 0; i < N; i += 2) { const z = T.X[2 * N + i]; if (z > .75) continue; const a = (T.X[i] + z * .3 - (this.x0 - .53)) / 1.06 * 8 | 0, b = (T.X[N + i] - .42) / 1.86 * 12 | 0; if (a >= 0 && a < 8 && b >= 0 && b < 12) c[b * 8 + a] = 1; } let s = 0; for (let i = 0; i < 96; i++) s += c[i]; const j = T.borne((1 - s / 96) * 1.15 - .04, 0, 1); E.jour += (Math.max(j, E.jour * .98) - E.jour) * .22; if (t > 4.2) E.jour += (1 - E.jour) * .05;
      if (!this.vus && t > 4.22) { this.vus = true; yeuxFace(T, h, .053, -.105, .0345); T.yeux[0].veut = T.yeux[1].veut = 1; E.evenements.push('yeux'); }
    } };
  const octets = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  /* deux yeux sur la face avant d'une tête ronde (écart, hauteur sous le centre) */
  const yeuxFace = (T, h, ec, dy, r, i0) => { i0 = i0 || 0; const z = h[2] + .19; T.regarde(i0, [h[0] - ec, h[1] + dy, z], r); T.regarde(i0 + 1, [h[0] + ec, h[1] + dy, z], r); };
  G.OUTILS = { corps, yeuxFace };

  const LU = (NU - 1) * PAS, LV = (NV - 1) * PAS;
  /* l'attirance tient le drap en place sans lui ôter son élan : on le freine pendant le vol, sinon il repart de côté quand on le lâche */
  const freine = (T, t) => { if (t < .12) return; const V = T.V, k = t < .3 ? .90 : .80; for (let i = 0; i < 3 * N; i++) V[i] *= k; };
  /* la pose apprise attire le drap comme un ressort que l'on tend peu à peu, freiné d'autant : il tombe en une demi-seconde. Tendu d'un coup, il claquait en un dixième. */
  const attire = (T, t, dt, A, B, C, w0) => { const w = (w0 || 9) * T.dou(A + .15, B + .15, t) + 17 * T.dou(B + .20, C, t); if (t < C) { const V = T.V, k = Math.exp(-1.1 * w * dt); for (let i = 0; i < 3 * N; i++) V[i] *= k; } return w * w / 3600 / (T.sous * T.sous); };
  /* la même attirance quel que soit le nombre de sous-pas (7 sur un appareil lent) */
  const tient = (T, f) => f * 100 / (T.sous * T.sous);
  /* le point le plus bas du drap au-dessus d'un endroit : ce qui se glisse dessous part toujours de là et monte, sinon il passerait au travers */
  const dessous = (T, x, z, rx, rz) => { let m = 9; for (let i = 0; i < N; i++) if (Math.abs(T.X[i] - x) < rx && Math.abs(T.X[2 * N + i] - z) < rz && T.X[N + i] < m) m = T.X[N + i]; return m; };

  /* ------------------------------------------------ le drap tombe sur quelque chose
     Il quitte la pièce du dessus, s'étend dans l'air, tombe, et finit dans une pose apprise (fabrication/moteur/poses.py). */
  const drape = d => ({
    entre(T, o, E) { T.decroche(); T.ferme(); T.W.fill(1); T.Fo.fill(0); T.regle(T.BASE); this.neuf = !!o.neuf; if (this.neuf) { T.plat(d.y + .55, d.plat); } this.haut = T.nappe(d.y + .10, Object.assign({ creux: .10 }, d.plat)); this.vus = false; this.tombe = false; this.lv = null; E.jour = 1; this.m = {}; E.ang = d.ang || 0; if (d.entre) d.entre.call(this, T, o, E); },
    image(T, t, dt, E) {
      const A = this.neuf ? .02 : .62, B = A + (d.chute || .55), C = B + (d.pose || .8);
      if (t < A) { T.regle({ gy: -1.2 * T.dou(.3, A, t), sol: -1e6, mur: -1e6, soi: 0, amorti: 1.5, air: 1 }); T.cible(this.haut); T.met('but', .0012 + .010 * T.dou(.05, A * .8, t)); freine(T, t); T.pose([]); }
      else { if (!this.tombe) { this.tombe = true; T.regle(T.BASE); T.regle(Object.assign({ pli: .15 }, d.reg || {})); T.met('but', 0); this.bas = Math.min(0, dessous(T, 0, d.plat.z, 1.15, .55) - d.y + .04); }
        const l = d.objets(T, t, E, this.m); if (this.bas < 0) { for (const o of l) if (o) { o.a[1] += this.bas; if (!o.g) o.b[1] += this.bas; } this.bas = Math.min(0, this.bas + 2.6 * dt); } l.push(T.doigt()); T.pose(l);
        { const f = d.franc && T.sous < 10 ? .010 * T.dou(B - .25, B + .3, t) : attire(T, t, dt, A, B, C, 13); T.vers(d.nom, [0, 0, 0], T.mix(f, d.garde == null ? .0009 : d.garde, T.dou(C, C + .6, t))); } }
      if (!this.vus && t > C - .15) { this.vus = true; E.clos = !!d.clos; (d.yeux || []).forEach((y, i) => { T.regarde(i, y, y[3]); T.yeux[i].veut = 1; }); E.evenements.push('yeux'); }
      if (t > C) souleve(T, E, this, d);
      if (d.image) d.image.call(this, T, t, dt, E);
    } });

  /* quelqu'un soulève l'ourlet de devant pour regarder dessous : quelques points de l'ourlet montent, le reste suit */
  const souleve = (T, E, c, d) => {
    const v = E.leve ? 1 : 0;
    if (v && !c.lv) {
      const z = d.leve || [0, 0]; let b = -1e9, n0 = 0;
      for (let i = 0; i < NU; i++) { const n = (NV - 1) * NU + i, q = T.X[2 * N + n] - Math.abs(T.X[n] - z[0]) * 2.2; if (q > b) { b = q; n0 = i; } }
      c.lv = { l: [], k: 0 };
      for (let j = NV - 4; j < NV; j++) for (let i = Math.max(0, n0 - 9); i <= Math.min(NU - 1, n0 + 9); i++) { const n = j * NU + i, g = Math.pow(Math.cos((i - n0) / 10 * 1.5708), 1.4); c.lv.l.push([n, T.X[n], T.X[N + n], T.X[2 * N + n], g]); }
    }
    if (!c.lv) return;
    c.lv.k += (v - c.lv.k) * (v ? .07 : .12); const k = c.lv.k, h = d.haut || .34;
    for (const q of c.lv.l) { T.Ci[q[0]] = q[1]; T.Ci[N + q[0]] = q[2] + h * k * q[4]; T.Ci[2 * N + q[0]] = q[3] + .05 * k * q[4]; T.Fo[q[0]] = .05 * q[4] * (v ? 1 : k); }
    if (!v && k < .04) { for (const q of c.lv.l) T.Fo[q[0]] = 0; c.lv = null; }
  };

  S.canape = drape({ nom: 'canape', y: 1.02, plat: { v0: .62, z: .60 }, reg: { frotsol: .6, pli: .12 }, yeux: [[-.075, .70, .95, .034], [.075, .70, .95, .034]],
    objets(T) { const z = 1.02; return [T.boite([0, .24, z], [.86, .13, .33], .055, .25), T.boite([0, .53, z - .42], [.98, .27, .035], .075, .3), T.boite([-.985, .32, z - .02], [.035, .24, .36], .06, .3), T.boite([.985, .32, z - .02], [.035, .24, .36], .06, .3), T.oeuf([-.43, .415, z + .02], [.40, .085, .31], 0, .2), T.oeuf([.43, .415, z + .02], [.40, .085, .31], 0, .2), T.oeuf([-.45, .63, z - .27], [.40, .22, .11], 0, .2), T.oeuf([.45, .63, z - .27], [.40, .22, .11], 0, .2)]; } });

  S.tablee = drape({ nom: 'tablee', y: 1.15, plat: { v0: 1.25, z: 1.0 }, reg: { frotsol: .7, pli: .08 }, yeux: [[-.196, 1.035, 1.30, .021], [-.128, 1.035, 1.30, .021], [.128, .925, 1.30, .021], [.194, .925, 1.30, .021]],
    objets(T, t) { const z = 1.0, a = Math.sin(t * 1.3), b = Math.sin(t * 1.7 + 1), q = Math.max(0, Math.sin(t * .55)), r = Math.max(0, -Math.sin(t * .55)); return [T.disque([0, .66, z], .55, .010, .016, .7), T.os([-.165, .76, z + .02], [-.165 + .012 * a + .02 * r, 1.030 + .012 * b * q, z + .02], .072, .086, .6), T.os([.160, .76, z + .05], [.160 - .010 * b - .02 * q, .920 + .014 * a * r, z + .05], .072, .082, .6)]; } });

  S.lampe = drape({ nom: 'lampe', y: 1.70, plat: { v0: 1.22, z: .95 }, yeux: [[-.075, 1.34, 1.5, .034], [.075, 1.34, 1.5, .034]],
    entre(T, o, E) { this.k = 0; this.a = 0; this.va = 0; },
    objets(T, t, E, m) { /* la lampe se balance un peu quand on tire le cordon */ if (E.tire) { m.va = (m.va || 0) + E.tire * .55; E.tire = 0; } m.va = (m.va || 0) + (-38 * (m.a || 0) - 1.6 * (m.va || 0)) / 60; m.a = (m.a || 0) + m.va / 60; const x = m.a * .5, z = .95; m.k = (m.k || 0) + ((E.allume ? 1 : 0) - (m.k || 0)) * .22; E.lampe = [x * .8, 1.36, z, m.k]; return [T.os([x, 1.52, z], [x * .8, 1.20, z], .13, .335, .3), T.os([x * .6, 1.0, z], [0, .1, z], .025, .025, .1)]; } });

  S.lit = drape({ nom: 'lit', y: .92, plat: { v0: 1.15, z: 1.05 }, reg: { frotsol: .6, pli: .12 }, clos: true, ang: 1.25, yeux: [[-.745, .655, 1.5, .030], [-.765, .555, 1.5, .030]],
    objets(T, t) { const z = 1.05, s = Math.sin(t * 1.25), h = .014 * s; return [T.boite([0, .20, z], [1.12, .13, .50], .05, .35), T.boite([-.80, .40, z], [.17, .035, .30], .045, .4), T.os([-.78, .60 + h * .3, z + .04], [-.76, .60 + h * .3, z + .04], .125, .125, .5), T.os([-.46, .50 + h, z + .02], [.10, .50 + h * .8, z + .04], .175 + h * .5, .165, .3), T.os([.10, .49 + h * .5, z + .04], [.82, .44, z + .02], .155, .085, .3), T.os([.88, .47, z - .02], [.88, .52, z + .02], .07, .06, .3)]; } });

  S.escalier = drape({ nom: 'escalier', franc: true, /* à 7 sous-pas, une chute douce laisse la tête passer au travers */ y: 1.40, plat: { v0: .95, z: .7325 }, reg: { frotsol: .7, pli: .10 }, yeux: [[-.056, 1.115, 1.3, .033], [.056, 1.115, 1.3, .033]],
    objets(T, t) { const M = .165, G = .25, Z = .12, y = M * 3, z = Z + G * 2.45, l = [], s = Math.sin(t * .8), q = T.dou(2.2, 3.2, t) * (.5 + .5 * Math.sin(t * .37)); for (let k = 0; k < 5; k++) l.push(T.boite([0, M * (5 - k) / 2, Z + G * (k + .5)], [1.02, M * (5 - k) / 2 - .012, G / 2], .012, .4));
      l.push(T.os([.02 * s + .03 * q, y + .70 - .008 * q, z + .02], [.02 * s + .03 * q, y + .715 - .008 * q, z + .02], .132, .132, .6), T.os([0, y + .44, z], [0, y + .14, z], .15, .19, .2)); for (const k of [-1, 1]) l.push(T.os([k * .10, y + .16, z + .06], [k * .135, y + .17, z + .34], .09, .078, .25), T.os([k * .135, y + .17, z + .34], [k * .13, M + .06, z + .40], .076, .055, .25)); return l; } });

  /* ------------------------------------------------ un fantôme debout (portrait, visite) */
  const debout = d => ({
    entre(T, o, E) { T.decroche(); T.ferme(); T.W.fill(1); T.Fo.fill(0); T.regle(T.BASE); T.met('pli', .15); this.neuf = !!o.neuf; if (this.neuf) T.plat(2.0, { v0: .92, z: d.z, x: (o.large === false && d.xp != null ? d.xp : d.x) || 0 }); this.haut = T.nappe(1.86, { v0: .92, z: d.z, x: this.x = (o.large === false && d.xp != null ? d.xp : d.x) || 0, creux: .12 }); this.h = [this.x, 1.50, d.z]; this.q = { p: [this.x, .46, d.z], v: [0, 0, 0] }; this.vus = false; this.tombe = false; E.jour = 1; E.serre = 0; this.s = 0; },
    image(T, t, dt, E) { const A = this.neuf ? .02 : .62, B = A + .5, C = B + .85, m = E.regard, v = T.dou(C, C + 1, t); const h = [this.h[0] + v * (Math.sin(t * .9) * .016 + m[0] * .05), this.h[1] + v * Math.sin(t * 1.7) * .008 + (E.hoche || 0), this.h[2] + v * Math.cos(t * .7) * .012]; E.tete = h;
      if (t < A) { T.regle({ gy: -1.2 * T.dou(.3, A, t), sol: -1e6, mur: -1e6, soi: 0, amorti: 1.5, air: 1 }); T.cible(this.haut); T.met('but', .0012 + .010 * T.dou(.05, A * .8, t)); freine(T, t); T.pose([]); return; }
      if (!this.tombe) { this.tombe = true; T.regle(T.BASE); T.regle({ pli: .15 }); T.met('but', 0); this.y = Math.min(h[1], dessous(T, h[0], h[2], .26, .26) - .19); }
      if (this.y < h[1]) { this.y += 2.6 * dt; h[1] = Math.min(h[1], this.y); }
      this.s += ((E.serre || 0) - this.s) * .075; corps(T, h, this.q, dt, { plus: [T.doigt()] });
      const f = attire(T, t, dt, A, B, C), bouge = Math.abs((E.serre || 0) - this.s) * 2; T.vers('esprit', [h[0], h[1] - 1.5, h[2]], T.mix(f, T.mix(tient(T, .0007), .018, Math.max(this.s, Math.min(1, bouge))), T.dou(C, C + .5, t))); if (this.s > .004) serre(T, h, this.s);
      if (!this.vus && t > C - .1) { this.vus = true; yeuxFace(T, h, .053, -.105, .0345); T.yeux[0].veut = T.yeux[1].veut = 1; E.evenements.push('yeux'); } } });
  /* l'embrasse : la pose est pincée au cou, le tissu fronce tout seul */
  const serre = (T, h, s) => { const yc = h[1] - .245; for (let i = 0; i < N; i++) { const d = T.But[N + i] - yc, g = s * Math.exp(-Math.pow(d / (d > 0 ? .085 : .20), 2)); if (g < .004) continue; const x = T.But[i] - h[0], z = T.But[2 * N + i] - h[2], r = Math.hypot(x, z) + 1e-5, k = 1 - g + g * (.050 + .13 * r) / r; T.But[i] = h[0] + x * k; T.But[2 * N + i] = h[2] + z * k; } };
  S.portrait = debout({ z: .95 }); S.visite = debout({ z: .95 }); S.retour = debout({ x: .62, xp: 1.20, z: .95 });

  /* ------------------------------------------------ une tenture bien tendue sur sa tringle : le tissu à fleurs de 1967 */
  S.tenture = {
    entre(T, o, E) { T.decroche(); T.ferme(); T.W.fill(1); T.Fo.fill(0); T.regle(T.BASE); T.regle({ mur: .012, sol: -1e6 }); const L = 2.34, YT = 2.60, Z = .12, r = this.but = new Float32Array(3 * N); this.o = Array.from({ length: 14 }, (_, k) => Math.round((.08 + k * (LU - .16) / 13) / PAS));
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const k = j * NU + i, u = i / (NU - 1), a = (u * LU - .08) / ((LU - .16) / 13); r[k] = (u - .5) * L; r[N + k] = YT + .055 - j * PAS * .998; r[2 * N + k] = Z + .044 * Math.sin(Math.PI * a) * (1 - .35 * j / NV); } this.pris = false; E.jour = 1; if (o.neuf) { T.X.set(r); T.V.fill(0); T.remet(); } this.neuf = !!o.neuf; T.pose([]); },
    image(T, t, dt, E) { const A = this.neuf ? .02 : .70; T.cible(this.but); if (!this.pris) { T.regle({ gy: 0, soi: 0, amorti: 1.5, mur: -1e6 }); T.met('but', .0015 + .016 * T.dou(.05, A, t)); freine(T, t); if (t >= A) { this.pris = true; T.regle(T.BASE); T.regle({ mur: .012, sol: -1e6 }); for (const i of this.o) { const n = 2 * NU + i; T.W[n] = 0; for (let c = 0; c < 3; c++) T.Ci[c * N + n] = this.but[c * N + n]; T.Ci[2 * N + n] = .12; } E.evenements.push('oeillet'); } }
      else { T.met('but', T.mix(.012, .0009, T.dou(A, A + .8, t))); T.regle({ rafale: .5, ventz: .12 }); T.pose([T.doigt()]); } } };

  /* ------------------------------------------------ sur la corde à linge, dans le vent */
  S.corde = {
    entre(T, o, E) { T.decroche(); T.ferme(); T.W.fill(1); T.Fo.fill(0); T.regle(T.BASE); T.regle({ mur: -1e6, sol: -1e6 }); const YC = this.yc = 1.92, Z = this.z = .95, L = 2.42, J = this.j = 38, r = this.but = new Float32Array(3 * N); this.p = [4, 26, 48, 69, 91];
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const k = j * NU + i, u = i / (NU - 1), d = (j - J) * PAS, fl = this.fil(u), arr = d > 0 ? 1 : -1, l = Math.max(0, Math.abs(d) - .03); r[k] = (u - .5) * L; r[N + k] = fl + .013 - l - (Math.abs(d) < .03 ? d * d * 12 : .011); r[2 * N + k] = Z + arr * (.024 + l * .05 + .02 * Math.sin(u * 17 + (arr > 0 ? 0 : 2)) * Math.min(1, l * 2)); } this.pris = false; E.jour = 1; if (o.neuf) { T.X.set(r); T.V.fill(0); T.remet(); } this.neuf = !!o.neuf; T.pose([]); },
    /* la corde pend un peu, davantage entre les pinces */
    fil(u) { return this.yc - .10 * (1 - (2 * u - 1) * (2 * u - 1)); },
    image(T, t, dt, E) { const A = this.neuf ? .02 : .75; T.cible(this.but); if (!this.pris) { T.regle({ gy: 0, soi: 0, amorti: 1.5 }); T.met('but', .0015 + .018 * T.dou(.05, A, t)); freine(T, t); if (t >= A) { this.pris = true; T.regle(T.BASE); T.regle({ mur: -1e6, sol: -1e6, air: 4, epl: .015 }); for (const i of this.p) for (let d = -1; d < 2; d++) for (let e = -1; e < 2; e++) { const n = (this.j + d) * NU + i + e; if (i + e < 0 || i + e >= NU) continue; T.W[n] = 0; for (let c = 0; c < 3; c++) T.Ci[c * N + n] = this.but[c * N + n]; } E.evenements.push('pince'); } }
      else { const g = .5 + .5 * Math.sin(t * .62 + Math.sin(t * .31) * 1.4), k = T.dou(A, A + 1.2, t); T.met('but', .010 * (1 - k)); T.regle({ rafale: k * (1.1 + 1.6 * g), ventz: k * (.7 + 1.9 * g), ventx: k * (.8 + 1.2 * g) }); const l = []; for (let q = 0; q < 6; q++) { const a = q / 6, b = (q + 1) / 6; l.push(T.os([(a - .5) * 2.42, this.fil(a) - .004, this.z], [(b - .5) * 2.42, this.fil(b) - .004, this.z], .011, .011, .5)); } l.push(T.doigt()); T.pose(l);
        if (!this.vus && t > A + 1.0) { this.vus = true; } } } };

  /* ------------------------------------------------ la fin : il se raccroche à sa tringle */
  S.fin = {
    entre(T, o, E) { T.decroche(); T.W.fill(1); T.Fo.fill(0); T.regle(T.BASE); T.met('pli', .15); const p = T.POSES; this.x0 = p.tringle[0]; this.h = [this.x0 - .62, 1.50, .95]; this.q = { p: [this.h[0], .46, .95], v: [0, 0, 0] }; this.haut = T.nappe(1.86, { v0: .92, x: this.h[0], z: .95, creux: .12 }); this.neuf = !!o.neuf; if (this.neuf) T.plat(1.9, { v0: .92, x: this.h[0], z: .95 }); T.ferme(); this.vus = this.tombe = this.monte = false; this.nb = 0; this.salue = 1e9; E.jour = 0; E.rideau = 0; const b = new Int16Array(octets(p.rideau)); this.rideau = new Float32Array(3 * N); for (let i = 0; i < 3 * N; i++) this.rideau[i] = b[i] * 1e-4; this.tenus = p.oeillets.map(i => p.rang * NU + i); this.t0 = 1e9; },
    image(T, t, dt, E) { const A = this.neuf ? .02 : .62, B = A + .5, C = B + .85, d = [this.h[0] + Math.sin(t * .9) * .016, 1.50 + Math.sin(t * 1.7) * .008, .95], /* il salue avant de rentrer */ u = t - this.salue, r = T.dou(0, .50, u) * (1 - T.dou(.66, 1.16, u)), h = [d[0], d[1] - .27 * r, d[2] + .25 * r]; E.tete = h;
      if (t < A) { T.regle({ gy: -1.2 * T.dou(.3, A, t), sol: -1e6, mur: -1e6, soi: 0, amorti: 1.5, air: 1 }); T.cible(this.haut); T.met('but', .0012 + .010 * T.dou(.05, A * .8, t)); freine(T, t); T.pose([]); return; }
      if (!this.tombe) { this.tombe = true; T.regle(T.BASE); T.regle({ pli: .15 }); T.met('but', 0); this.y = Math.min(h[1], dessous(T, h[0], h[2], .26, .26) - .19); }
      if (this.y < h[1]) { this.y += 2.6 * dt; h[1] = Math.min(h[1], this.y); }
      if (!this.vus && t > C - .1) { this.vus = true; yeuxFace(T, h, .053, -.105, .0345); T.yeux[0].veut = T.yeux[1].veut = 1; E.evenements.push('yeux'); }
      if (this.salue > 1e8 && E.ferme && t > C + .6) this.salue = t; if (this.t0 > 1e8 && u > 1.30) this.t0 = t;
      const m = t - this.t0;
      if (m < 0) { corps(T, h, this.q, dt, { plus: [T.doigt()], pied: [d[0], d[1] - 1.04, d[2]] }); const f = attire(T, t, dt, A, B, C); T.vers('esprit', [d[0], d[1] - 1.5, d[2]], T.mix(f, tient(T, .0007) * (1 - r), T.dou(C, C + .5, t))); return; }
      if (m < .5) T.ferme();
      /* la tête de rideau monte d'abord, le reste suit, et les œillets reprennent la tringle un par un */
      if (!this.monte) { this.monte = true; this.d0 = T.X.slice(0, 3 * N); T.regle({ soi: 0, mur: -1e6, sol: 0 }); } T.pose([]);
      if (m < 2.4) for (let j = 0; j < NV; j++) { const a = .10 + .42 * j / (NV - 1), k = T.dou(a, a + .95, m), y = .26 * Math.sin(Math.PI * k), D = this.d0, R = this.rideau, X = T.But; for (let i = 0, q = j * NU; i < NU; i++, q++) { X[q] = D[q] + (R[q] - D[q]) * k; X[N + q] = D[N + q] + (R[N + q] - D[N + q]) * k; X[2 * N + q] = D[2 * N + q] + (R[2 * N + q] - D[2 * N + q]) * k + y; } }
      const lache = T.dou(1.2, 1.9, m); T.regle({ gy: -9.81 * (.15 + .85 * lache) }); T.met('but', T.mix(.014, T.POSES.garde, T.dou(1.7, 2.6, m))); if (m < 1.9) { const V = T.V, g = .84 + .16 * lache; for (let i = 0; i < 3 * N; i++) V[i] *= g; }
      const n = Math.max(0, Math.min(14, Math.floor((m - 1.12) / .06))); while (this.nb < n) { const q = this.tenus[this.nb++]; T.W[q] = 0; for (let c = 0; c < 3; c++) T.Ci[c * N + q] = this.rideau[c * N + q]; E.evenements.push('oeillet'); }
      if (m > 2.1) T.regle({ soi: 1, mur: .012, gy: -9.81, rafale: .45, ventz: .1 }); E.rideau = T.dou(1.5, 2.5, m); } };
}; (G.CODE || (G.CODE = [])).push(F); F(G); })(typeof self !== 'undefined' ? self : window);
