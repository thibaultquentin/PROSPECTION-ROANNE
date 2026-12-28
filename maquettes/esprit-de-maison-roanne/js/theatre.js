/* Le théâtre : tout ce que fait le drap. Aucun accès à la page, pour pouvoir tourner dans un fil à part (tissu.js).
   Une image = un soixantième de seconde. Unités : mètres. Chaque scène a son sol en y = 0 et son mur en z = 0. */
(function (G) { const F = function (G) {
  'use strict';
  const NU = 96, NV = 92, N = NU * NV, PAS = .0275, LU = (NU - 1) * PAS, LV = (NV - 1) * PAS, DT = 1 / 60;
  const borne = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, k) => a + (b - a) * k, dou = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const octets = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  /* chemin passant par des points [t, x, y, z...], sans à-coup */
  const chemin = pts => { const n = pts.length, d = pts[0].length - 1, m = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], h = b[0] - a[0] || 1; return Array.from({ length: d }, (_, k) => i === 0 || i === n - 1 ? 0 : (b[k + 1] - a[k + 1]) / h); });
    return t => { if (t <= pts[0][0]) return pts[0].slice(1); if (t >= pts[n - 1][0]) return pts[n - 1].slice(1); let i = 0; while (t > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, u2 = u * u, u3 = u2 * u; return Array.from({ length: d }, (_, k) => (2 * u3 - 3 * u2 + 1) * a[k + 1] + (u3 - 2 * u2 + u) * h * m[i][k] + (3 * u2 - 2 * u3) * b[k + 1] + (u3 - u2) * h * m[i + 1][k]); }; };

  G.Theatre = function (MOTEUR, POSES, opt) {
    opt = opt || {};
    let w; try { w = new WebAssembly.Instance(new WebAssembly.Module(octets(opt.simple ? MOTEUR.simple : MOTEUR.simd)), {}).exports; } catch (e) { w = new WebAssembly.Instance(new WebAssembly.Module(octets(MOTEUR.simple)), {}).exports; }
    const mem = w.memory.buffer, F = (n, k) => new Float32Array(mem, w[n].value, k), un = {}, met = (n, v) => { (un[n] || (un[n] = F(n, 1)))[0] = v; }, nc = new Int32Array(mem, w.nc.value, 1);
    const X = F('X', 3 * N), V = F('V', 3 * N), W = F('W', N), K = F('K', 24 * 12), Ci = F('Cible', 3 * N), Fo = F('Force', N), But = F('But', 3 * N), S = F('S', 4 * N);
    const T = { X, V, W, S, NU, NV, N, LU, LV, PAS, scenes: {}, t: 0, sous: opt.sous || 10, vif: !!opt.vif };
    const regle = o => { for (const k in o) met(k, o[k]); };
    const BASE = { gy: -9.81, air: 3, amorti: .3, frotsol: .5, sol: 0, mur: .02, ventx: 0, venty: 0, ventz: 0, rafale: 0, comp: .35, cis: 3, pli: .35, vmax: 14, soi: 1, but: 0 };
    /* objets invisibles : os (deux bouts, deux rayons), boîte, disque, œuf */
    let lo = []; const os = (a, b, r, r2, f) => ({ g: 0, a, b, r, r2: r2 == null ? r : r2, f }), boite = (a, b, r, f) => ({ g: 1, a, b, r, r2: r, f }), disque = (a, r, h, b, f) => ({ g: 2, a, b: [r, h, r], r: b, r2: b, f }), oeuf = (a, b, r, f) => ({ g: 3, a, b, r: r || .004, r2: 0, f }), lien = (a, h, r, f) => ({ g: 4, a, b: [0, h, 0], r, r2: 0, f: f == null ? .5 : f });
    const pose = l => { lo = l; K.fill(0); let i = 0; for (const o of l) { if (!o) continue; K.set([o.g, o.a[0], o.a[1], o.a[2], o.b[0], o.b[1], o.b[2], o.r, o.r2, o.f == null ? .3 : o.f, 0, o.id || i + 1], i * 12); i++; } nc[0] = i; };
    /* le drap à plat dans l'air, à hauteur y, froissé un rien (sinon il tombe comme une planche). u0, v0 : le point de la toile posé en (x, z) */
    const nappe = (y, o) => { o = o || {}; const r = new Float32Array(3 * N), cx = o.x || 0, cz = o.z == null ? .85 : o.z, a = o.tourne || 0, c = Math.cos(a), s = Math.sin(a), u0 = o.u0 == null ? LU / 2 : o.u0, v0 = o.v0 == null ? LV / 2 : o.v0, b = o.bosse || .008; for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const k = j * NU + i, u = i * PAS - u0, v = j * PAS - v0; r[k] = cx + u * c - v * s; r[N + k] = y + b * (Math.sin(i * .31 + .4) + Math.cos(j * .27 + i * .05) + Math.sin((i + j) * .19)) - (o.creux || 0) * (u * u + v * v); r[2 * N + k] = cz + u * s + v * c; } return r; };
    const plat = (y, o) => { X.set(nappe(y, o)); V.fill(0); W.fill(1); Fo.fill(0); w.remet(); };
    /* bouge tout le drap d'un coup : on change de pièce, il doit rester au même endroit de l'écran */
    const decale = d => { const e = d[3] || 1; for (let i = 0; i < N; i++) { X[i] = X[i] * e + d[0]; X[N + i] = X[N + i] * e + d[1]; X[2 * N + i] = X[2 * N + i] * e + d[2]; } for (let i = 0; i < 3 * N; i++) V[i] *= .5; };
    const cible = p => { But.set(p); };
    /* le tour du drap à une hauteur donnée : par où passe l'embrasse */
    const tour = (c, ep) => { const n = 30, r = new Float32Array(n); for (let i = 0; i < N; i++) { if (Math.abs(X[N + i] - c[1]) > .02) continue; const x = X[i] - c[0], z = X[2 * N + i] - c[2], l = Math.hypot(x, z); if (l > .30) continue; const a = ((Math.atan2(x, z) / 6.283185 + 1) % 1) * n | 0; if (l > r[a]) r[a] = l; } const p = []; for (let k = 0; k < n; k++) { let q = 0, w = 0; for (let d = -2; d < 3; d++) { const v = r[(k + d + n) % n]; if (v > 0) { q += v * (3 - Math.abs(d)); w += 3 - Math.abs(d); } } const l = Math.max(w ? q / w : .1, r[k] * .95) + ep, a = (k + .5) / n * 6.283185; p.push([c[0] + Math.sin(a) * l, c[1], c[2] + Math.cos(a) * l]); } return p; };
    /* le doigt (ou la souris) : une bille invisible qui s'enfonce de quelques centimètres dans la toile */
    const dg = { z: null, x: 0, y: 0 }; const doigt = () => { const r = E.rayon; if (!r) { dg.z = null; return null; } /* il s'enfonce par rapport à la forme que le drap veut garder, sinon il le poursuivrait sans fin */
      const o = E.oeil, tenu = un.but && un.but[0] > 0, A = tenu ? But : X, l = tenu ? .006 : .036; let m = -9, pres = false; for (let i = 0; i < N; i++) { const z = X[2 * N + i], k = o[2] / (o[2] - z), x = o[0] + (X[i] - o[0]) * k - r[0], y = o[1] + (X[N + i] - o[1]) * k - r[1], d = x * x + y * y; if (d < .004) pres = true; const z2 = A[2 * N + i], k2 = o[2] / (o[2] - z2), x2 = o[0] + (A[i] - o[0]) * k2 - r[0], y2 = o[1] + (A[N + i] - o[1]) * k2 - r[1]; if (x2 * x2 + y2 * y2 < l && z2 > m) m = z2; } if (!pres || m < -1) { dg.z = null; return null; }
      const k = (o[2] - m) / o[2], x = o[0] + (r[0] - o[0]) * k, y = o[1] + (r[1] - o[1]) * k, zc = m + .078 - (tenu ? .085 : .062); let id = 90; if (dg.z == null) { dg.z = m + .10; dg.x = x; dg.y = y; id = 91 + (dg.n = ((dg.n || 0) + 1) % 5); dg.id = id; } dg.z += (zc - dg.z) * .22; dg.x += (x - dg.x) * .5; dg.y += (y - dg.y) * .5; return { g: 0, a: [dg.x, dg.y, dg.z], b: [dg.x, dg.y + .004, dg.z], r: .078, r2: .078, f: .35, id: dg.id }; };
    const lit = i => [X[i], X[N + i], X[2 * N + i]];
    /* point de la toile le plus proche d'un endroit : [u, v] en mètres sur la toile, affiné entre les points */
    const proche = (p, si) => { let b = 1e9, q = 0; for (let i = 0; i < N; i++) { const x = X[i] - p[0], y = X[N + i] - p[1], z = X[2 * N + i] - p[2], d = x * x + y * y + z * z; if (d < b && (!si || si(i))) { b = d; q = i; } } const iu = q % NU, iv = q / NU | 0; return [iu * PAS, iv * PAS, Math.sqrt(b), q]; };
    const point = (u, v) => { const a = borne(u / PAS, 0, NU - 1.001), b = borne(v / PAS, 0, NV - 1.001), i = a | 0, j = b | 0, f = a - i, g = b - j, k = j * NU + i, r = []; for (let c = 0; c < 3; c++) { const o = c * N + k; r.push(mix(mix(X[o], X[o + 1], f), mix(X[o + NU], X[o + NU + 1], f), g)); } return r; };
    /* yeux : place sur la toile, taille, ouverture ; ils clignent, et glissent un rien vers ce qu'ils regardent */
    const yeux = [0, 1, 2, 3].map(() => ({ u: 0, v: 0, r: .036, o: 0, veut: 0, x: 0, y: 0 })); let clin = 2.2, clinT = -1, clinN = 0, graine = 7; const alea = () => { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
    const regarde = (i, p, r) => { const q = proche(p), y = yeux[i]; y.u = q[0]; y.v = q[1]; if (r) y.r = r; return q; };
    /* le drap s'accroche à ce qui le porte : les points choisis suivent un endroit mobile, sans glisser */
    const accro = { l: [], d: null }; const accroche = (c, choix, force) => { const l = []; for (let i = 0; i < N; i++) { const d = [X[i] - c[0], X[N + i] - c[1], X[2 * N + i] - c[2]], q = choix(d, i); if (q > 0) l.push([i, d[0], d[1], d[2], q * force]); } accro.l = l; for (const q of l) Fo[q[0]] = q[4]; return l.length; };
    const suit = c => { for (const q of accro.l) { const i = q[0]; Ci[i] = c[0] + q[1]; Ci[N + i] = c[1] + q[2]; Ci[2 * N + i] = c[2] + q[3]; } }; const decroche = () => { for (const q of accro.l) Fo[q[0]] = 0; accro.l = []; };
    /* poses apprises, rangées un point sur deux : on retrouve les autres par une courbe */
    const connues = {}; const apprise = nom => { if (connues[nom]) return connues[nom]; const b = new Int16Array(octets(POSES.apprises[nom])), mu = NU / 2, mv = NV / 2, r = new Float32Array(3 * N), cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
      for (let k = 0; k < 3; k++) { const g = (i, j) => { const x = borne(i, 0, mu - 1), y = borne(j, 0, mv - 1); let v = b[k * mu * mv + y * mu + x]; if (i > mu - 1) v += (i - mu + 1) * (v - b[k * mu * mv + y * mu + mu - 2]); if (j > mv - 1) v += (j - mv + 1) * (v - b[k * mu * mv + (mv - 2) * mu + x]); if (i < 0) v += i * (b[k * mu * mv + y * mu + 1] - v); if (j < 0) v += j * (b[k * mu * mv + mu + x] - v); return v * 1e-4; };
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = i >> 1, c = j >> 1, f = (i & 1) / 2, h = (j & 1) / 2, l = q => f ? cat(g(a - 1, q), g(a, q), g(a + 1, q), g(a + 2, q), f) : g(a, q); r[k * N + j * NU + i] = h ? cat(l(c - 1), l(c), l(c + 1), l(c + 2), h) : l(c); } } return connues[nom] = r; };
    /* tire doucement le drap vers une pose, posée en (x, y, z), éventuellement tournée */
    const vers = (nom, d, force) => { met('but', force); if (force <= 0) return; const p = apprise(nom); for (let i = 0; i < N; i++) { But[i] = p[i] + d[0]; But[N + i] = p[N + i] + d[1]; But[2 * N + i] = p[2 * N + i] + d[2]; } };
    const ferme = () => yeux.forEach(y => { y.veut = 0; });
    const E = { souris: null, regard: [0, 0], tete: [0, 0, 0], jour: 0, evenements: [], lampe: [0, 0, 0, 0], tour: 0, rayon: null, oeil: [0, 1.25, 6], ang: 0, clos: false, motif: 0 };
    Object.assign(T, { met, regle, BASE, os, boite, disque, oeuf, pose, plat, nappe, decale, cible, doigt, tour, lien, proche, point, lit, regarde, ferme, accroche, suit, decroche, apprise, vers, yeux, E, Ci, Fo, But, POSES, chemin, borne, mix, dou, alea, w, remet: () => w.remet() });
    /* ce que la page dit au théâtre à chaque image : souris (en mètres, dans la scène), réglages */
    T.entre = (nom, o) => { T.nom = nom; T.t = 0; E.ang = 0; E.clos = false; E.lampe = [0, 0, 0, 0]; dg.z = null; if (o && o.decal) decale(o.decal); T.o = o || {}; const s = T.scenes[nom]; if (!s) throw new Error('scène inconnue : ' + nom); T.sc = s; Fo.fill(0); s.entre(T, T.o, E); };
    T.image = e => { if (e) Object.assign(E, e); E.evenements.length = 0; T.t += DT; T.sc.image(T, T.t, DT, E); w.pas(T.sous, DT / T.sous);
      /* battement de paupières */
      if (yeux[0].o > .5) { clin -= DT; if (clin < 0) { clinT = 0; clin = clinN-- > 1 ? .24 : alea() < .22 ? .28 : 2.4 + alea() * 3.6; } } let f = 1; if (clinT >= 0) { clinT += DT; const k = clinT / .15; f = k < 1 ? Math.abs(1 - 2 * k) : 1; f = k < 1 ? borne(f * 1.15 - .08, 0, 1) : 1; if (k >= 1) clinT = -1; } T.pud = (T.pud || 0) + ((E.pudeur ? 1 : 0) - (T.pud || 0)) * .35; f *= 1 - T.pud;
      for (const y of yeux) { y.o += (y.veut - y.o) * (y.veut > y.o ? .34 : .45); y.x += (borne(E.regard[0], -1, 1) * .014 - y.x) * .10; y.y += (borne(-E.regard[1], -1, 1) * .012 - y.y) * .10; } T.f = f; };
    T.cligne = n => { clinN = n; clin = 0; };
    T.sortie = () => { w.sortie(); return S; };
    T.lesyeux = () => { const r = new Float32Array(16); yeux.forEach((y, i) => { if (y.o < .02) return; r.set([y.u + y.x, y.v + y.y, y.r * (y.o > .98 ? 1 : .6 + .4 * y.o), Math.max(y.o * (E.clos ? .20 : T.f), .09)], 4 * i); }); return r; };
    for (const k in G.SCENES) T.scenes[k] = G.SCENES[k];
    return T;
  };

  /* un ordre de la page, une ou plusieurs images calculées, et ce qu'il faut pour les dessiner */
  G.Joue = function (T, m) {
    const E = T.E, ev = [], t0 = performance.now(); if (m.entre) T.entre(m.entre, m.o);
    if (m.geste === 'oeillets') T.cligne(3); if (m.geste === 'tete') E.hocheT = 0; if (m.geste === 'embrasse') E.serre = E.serre ? 0 : 1;
    for (let i = 0; i < m.n; i++) { if (E.hocheT != null) { E.hocheT += 1 / 60; const k = E.hocheT / 1.1; E.hoche = k < 1 ? -.075 * Math.sin(k * Math.PI * 4) * (1 - k) : 0; if (k >= 1) E.hocheT = null; } T.image(i ? null : m.e); for (const v of E.evenements) ev.push(v); }
    /* un calcul trop lent pour suivre : un peu moins de pas intermédiaires, la forme change de deux centimètres au plus */
    if (T.vif) { T.cout = mix(T.cout || 5, (performance.now() - t0) / m.n, .08); if (T.sous === 10 && T.cout > 11) T.sous = 7; else if (T.sous === 7 && T.cout < 5) T.sous = 10; }
    return { nom: T.nom, t: T.t, no: m.no, n: m.n, cout: T.cout || 0, tete: E.tete.slice(), jour: E.jour, lampe: E.lampe.slice(), rideau: E.rideau || 0, ang: E.ang, serre: T.sc.s || 0, lien: T.sc.s > .25 ? T.tour([E.tete[0], E.tete[1] - .245, E.tete[2]], .006) : null, yeux: T.lesyeux(), ev, pinces: T.sc.p ? T.sc.p.map(i => T.lit(T.sc.j * T.NU + i)) : null };
  };
  /* le même, dans un fil à part */
  G.Fil = function (G) { let T; const libres = []; G.onmessage = e => { const m = e.data; if (m.MOTEUR) { try { T = G.Theatre(m.MOTEUR, m.POSES, m.opt); G.postMessage({ pret: 1 }); } catch (x) { G.postMessage({ panne: String(x) }); } return; } if (m.b) libres.push(m.b); const r = G.Joue(T, m); r.b = libres.pop() || new ArrayBuffer(16 * T.N); new Float32Array(r.b).set(T.sortie().subarray(0, 4 * T.N)); G.postMessage(r, [r.b]); }; };
}; (G.CODE || (G.CODE = [])).push(F); F(G); })(typeof self !== 'undefined' ? self : window);
