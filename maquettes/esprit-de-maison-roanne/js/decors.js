/* Les décors : lumière, point de vue, murs, sols et petits objets de chaque pièce. Couleurs en lumière vraie (linéaire). */
(function (G) {
  'use strict';
  const lin = h => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
  const dir = (az, el) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return [Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a), 0]; };
  const nor = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, m = (x, k) => x.map(v => v * k), dou = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const D = G.DECORS = { lin, dir, nor, dou };
  const LAITON = [.86, .60, .27];
  /* la pièce de l'accueil (mêmes cotes que fabrication/piece/piece.py) */
  D.piece = { fen: { x: 1.30, l: .50, y0: .42, y1: 2.28, z: -.05 }, oeil: [0, 1.45, 6.2], soleil: nor([.42, .62, -.66]) };
  D.tringle = (x, l, y, z) => { const c = LAITON, b = l / 2 + .10; return [
    { pts: [[x - b, y, z, .0125], [x + b, y, z, .0125]], couleur: c, mat: 1 },
    ...[-1, 1].map(s => ({ pts: [0, .004, .010, .022, .034, .046, .054, .058].map((d, i) => [x + s * (b + d), y, z, [.0125, .017, .017, .0245, .0275, .0245, .015, .0005][i]]), couleur: c, mat: 1, cotes: 20 })),
    ...[-1, 1].map(s => ({ pts: [[x + s * (b - .045), y, 0, .011], [x + s * (b - .045), y, z, .009]], couleur: c, mat: 1 })), ...[-1, 1].map(s => ({ pts: [[x + s * (b - .045), y, 0, .030], [x + s * (b - .045), y, .008, .030], [x + s * (b - .045), y, .012, .012]], couleur: c, mat: 1, cotes: 20 }))]; };
  D.lumiereAccueil = (jour, soir) => { const P = D.piece, f = P.fen, s = [], a = .06 + .135 * jour, t = [1.0, .96, .88];
    if (soir) { /* la nuit tombe : une lampe à gauche, à sa vraie place, et presque rien d'autre */ const n = [.80, .84, 1.0]; [[-35, 62, .045], [70, 60, .032]].forEach(q => s.push({ p: dir(q[0], q[1]), c: m(n, q[2]) })); s.push({ p: dir(-14, 24), c: [.074, .060, .046] }, { p: dir(-40, -40), c: [.100, .058, .030] });
      /* un abat-jour, pas un point : cinq places voisines, l'ombre des plis y gagne un bord doux */
      [[0, 0, 0], [.10, .30, -.12], [-.05, -.30, .14], [.22, -.05, .26], [-.20, .06, -.24]].forEach(q => s.push({ p: [-1.9 + q[0], 1.62 + q[1], 1.40 + q[2], 3.3], c: [.27, .184, .101] })); }
    else { [[-35, 62, 1.0], [70, 60, .75], [190, 60, .7], [-75, 22, 1.5], [-18, 22, 1.05], [48, 20, .55]].forEach(q => s.push({ p: dir(q[0], q[1]), c: m(t, a * q[2]) }));
      [[-60, -40], [60, -40]].forEach(q => s.push({ p: dir(...q), c: m([.62, .42, .24], a * 1.5 + .10 * jour) })); }
    const k = soir ? .055 : .42, c = soir ? [.50, .56, 1.0] : [1.0, .92, .78]; [[-.28, .85], [.28, .85], [-.28, 1.85], [.28, 1.85], [0, 1.35]].slice(0, 13 - s.length).forEach(q => s.push({ p: [f.x + q[0], q[1], f.z - .02, 1.7], c: m(c, k) }));
    return { sources: s, sol: P.soleil, solC: soir ? [0, 0, 0] : [3.4, 2.65, 1.65], fen: { o: [f.x, (f.y0 + f.y1) / 2, f.z], u: [1, 0, 0], v: [0, 1, 0], t: [f.l, (f.y1 - f.y0) / 2, 2, 3] }, cle: soir ? [-.8, .3, .5] : [-.55, .45, .7], cleC: soir ? [1, .74, .45] : m([1, .94, .84], .35 + .65 * jour) }; };

  /* une pièce peinte : clarté ambiante, grande fenêtre d'un côté (cote = 1 à droite, -1 à gauche), soleil qui passe par ses carreaux */
  D.lumierePiece = (o, mur, sol, feu) => { const s = [], q = o.cote || 1, a = o.amb == null ? .16 : o.amb, t = o.teinte || [1, .97, .90], k = o.cle == null ? .62 : o.cle, tc = o.teinteCle || [1, .93, .82];
    [[-40 * q, 68, 1], [80 * q, 66, .95], [200 * q, 66, .8], [-80 * q, 24, .9], [-15 * q, 20, 1.05], [50 * q, 20, 1]].forEach(d => s.push({ p: dir(d[0], d[1]), c: m(t, a * d[2]) }));
    [[-60, -40], [60, -40]].forEach(d => s.push({ p: dir(...d), c: sol.map((x, i) => (x * 1.5 + mur[i] * .4 + .02) * a * 1.5) }));
    const fx = 2.6 * q; [[fx, 2.0, .9], [fx, 2.0, 2.1], [fx, 1.1, .9], [fx, 1.1, 2.1], [fx, 1.55, 1.5]].forEach(p => s.push({ p: [...p, 1.9], c: m(tc, k) }));
    const d = o.dir || [.80, .42, .42]; return { sources: s, sol: nor([d[0] * q, d[1], d[2]]), solC: m(o.soleil || [1.45, 1.16, .78], feu), fen: o.fen || { o: [2.6 * q, 1.35, 1.75], u: [0, 0, 1], v: [0, 1, 0], t: [.62, .95, 2, 3] }, cle: [.8 * q, .45, .45], cleC: tc }; };

  /* ce qui change d'une pièce à l'autre */
  const P = D.pieces = {
    arrivee: { accueil: 1 }, retour: { accueil: 1 }, fin: { accueil: 1, soir: 1 },
    portrait: { l: { amb: .17, cle: .66 } },
    tenture: { l: { amb: .15, cle: .30, dir: [.62, .50, .62], teinteCle: [1, .90, .76], fen: { o: [2.35, 2.05, 2.1], u: [.7071, 0, -.7071], v: [0, 1, 0], t: [.75, 1.0, 2, 3] }, soleil: [1.25, 1.0, .66] }, tringle: [0, 2.34, 2.60, .12] },
    canape: { l: { amb: .15, cle: .60 } },
    tablee: { l: { amb: .14, cle: .58, cote: 1, teinteCle: [1, .86, .70], soleil: [1.5, 1.0, .58], dir: [.86, .33, .40] } },
    lampe: { l: { amb: .040, cle: .05, soleil: [0, 0, 0], teinte: [.75, .80, 1] } },
    lit: { l: { amb: .048, cle: .085, teinte: [.46, .62, 1.12], teinteCle: [.50, .70, 1.2], soleil: [.62, .86, 1.36], dir: [2.45, 2.0, .62], fen: { o: [2.6, 2.62, 1.72], u: [0, 0, 1], v: [0, 1, 0], t: [.60, .78, 2, 3] } } },
    corde: { dehors: 1, l: { amb: .27, cle: 0, cote: -1, teinte: [.88, .95, 1.05], dir: [.50, .78, .52], soleil: [1.05, .95, .76], fen: { o: [0, 20, 20], u: [1, 0, 0], v: [0, .7071, -.7071], t: [60, 60, 1, 1] } } },
    escalier: { l: { amb: .19, cle: .60, cote: 1, teinteCle: [1, .92, .82] } },
    visite: { l: { amb: .17, cle: .62, cote: -1 } }
  };
  D.dessin = (nom, e, mur, sol, feu, chaud) => { const p = P[nom] || P.canape, L = p.accueil ? D.lumiereAccueil(e.jour, p.soir) : D.lumierePiece(p.l, mur, sol, feu), r = { lumiere: L, faces: [] };
    const W = [[-7, 0, 0], [14, 0, 0], [0, 4.2, 0], [0, 0, 1]], S = [[-7, 0, 0], [14, 0, 0], [0, 0, 4], [0, 1, 0]], f = (q, c, o) => r.faces.push(Object.assign({ o: q[0], u: q[1], v: q[2], n: q[3], couleur: c }, o));
    if (p.accueil) { f(W, mur, { force: .9, flou: 2.6, deja: 1, amb: .55 + .45 * e.jour, part: e.jour }); f(S, sol, { force: 1, doux: .010, deja: 1, amb: .8, part: e.jour * e.jour }); }
    else if (p.dehors) f(S, sol, { force: .9, deja: 1, amb: 1.0, doux: .016 });
    else { f(W, mur, { force: 1, flou: 2.4, part: 1.5 }); if (nom !== 'portrait' && nom !== 'tenture') f(S, sol, { force: 1, doux: .010, part: 1.5 }); }
    if (e.lampe && e.lampe[3] > .01) { const k = e.lampe[3] * (chaud || 1); L.lampe = [e.lampe[0], e.lampe[1], e.lampe[2], .30 * k]; L.lampeC = [1.0, .66, .33]; L.trou = [3.2 * k, 2.1 * k, 1.0 * k]; }
    return r; };
  /* petits objets de la pièce, à refaire à chaque image seulement s'ils bougent */
  D.objets = (nom, e) => { const p = P[nom] || {}; if (p.accueil) return D.tringle(...G.POSES.tringle.slice(0, 4)); if (p.tringle) return D.tringle(...p.tringle);
    if (nom === 'corde' && e.pinces) { const bois = [.50, .33, .17], c = [], a = e.pinces, n = a.length, x0 = a[0][0], x1 = a[n - 1][0], y0 = a[0][1], h = x => { const u = (x - x0) / (x1 - x0); return u < 0 ? y0 + .12 * -u * (x1 - x0) : u > 1 ? y0 + .12 * (u - 1) * (x1 - x0) : 0; }; const f = u => 1.92 - .10 * (1 - (2 * u - 1) * (2 * u - 1)); for (let i = -44; i <= 44; i++) { const x = i * .1, u = x / 2.42 + .5; c.push([x, u >= 0 && u <= 1 ? f(u) : 1.92 + (u < 0 ? -u : u - 1) * 2.42 * .165, .95, .0055]); }
      return [{ pts: c, couleur: [.75, .70, .60], mat: 0, cotes: 7 }, ...a.flatMap(q => [-1, 1].map(s => ({ pts: [[q[0], q[1] + .036, q[2] + s * .010, .006], [q[0], q[1] + .012, q[2] + s * .012, .0085], [q[0], q[1] - .062, q[2] + s * .017, .0075]], couleur: bois, mat: 0, cotes: 8 })))]; }
    if (e.lien) { /* l'embrasse : une cordelière à deux brins, un nœud, deux glands */
      const c = [.40, .035, .062], l = e.lien, n = l.length, v = dou(.25, .7, e.serre), r = .0118 * v, t = [], w = i => l[(i + n) % n], cat = (a, b, c, d, u) => .5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
      for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = w(i - 1), b = w(i), d = w(i + 1), f = w(i + 2), u = k / 4; t.push([cat(a[0], b[0], d[0], f[0], u), cat(a[1], b[1], d[1], f[1], u), cat(a[2], b[2], d[2], f[2], u), r]); } t.push(t[0].slice());
      const a = l[0], brin = (dx, h, w) => { const p = [], N = 12; for (let i = 0; i <= N; i++) { const u = i / N, x = a[0] + dx * (.25 + .9 * Math.sin(Math.min(1, u * 1.5) * 1.5708)), y = a[1] - h * u * u * .35 - h * u * .65, z = a[2] + .012 + (.026 + w) * Math.sin(Math.min(1, u * 1.6) * 1.5708); p.push([x, y, z, r * .82]); } const e = p[N], g = (d, k) => [e[0], e[1] - d * v, e[2] + d * .02, r * k];
        return [{ pts: p, couleur: c, mat: 0, cotes: 8, tors: .030 }, { pts: [g(-.004, .3), g(.001, 1.5), g(.010, 1.95), g(.020, 1.55), g(.024, 1.15), g(.029, 1.55), g(.048, 1.85), g(.075, 2.05), g(.102, 2.15), g(.103, .05)], couleur: c.map(x => x * 1.1), mat: 0, cotes: 28, franges: 14 }]; };
      return [{ pts: t, couleur: c, mat: 0, cotes: 8, tors: .034 }, { pts: [[-.026, .3], [-.020, 1.25], [-.010, 1.75], [0, 1.9], [.010, 1.75], [.020, 1.25], [.026, .3]].map(q => [a[0] + q[0] * v, a[1] + .3 * q[0] * v, a[2] + .008, r * q[1]]), couleur: c, mat: 0, cotes: 14 }, ...brin(-.024, .15 * v, 0), ...brin(.030, .20 * v, .006)]; }
    return []; };

  /* tissus à essayer : couleur du lin éclairé, et de la lumière qui le traverse */
  D.LIN = { lin: [.90, .85, .75], laisse: [.50, .41, .28] };
  const uni = (nom, h, k) => { const c = lin(h); return { nom, h, lin: c, laisse: c.map(v => v * (k || .55)) }; };
  D.tissus = [{ nom: 'Lin écru', h: '#e9dfc8', ...D.LIN }, uni('Brique', '#b4532f'), uni('Moutarde', '#d39a2c'), uni('Sauge', '#8c9f78'), { nom: 'Rayures', h: 'repeating-linear-gradient(90deg,#efe4cb 0 7px,#24425c 7px 11px)', ...D.LIN, motif: 'rayures', pas: .30 }, { nom: 'Grandes fleurs', h: '#d9622b', ...D.LIN, motif: 'fleurs', pas: .74 }];
  /* deux motifs dessinés pour la page : les grandes fleurs, dans l'esprit de 1967, et des rayures de matelas */
  D.motif = nom => { const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    if (nom === 'rayures') { g.fillStyle = '#efe4cb'; g.fillRect(0, 0, n, n); g.fillStyle = '#24425c'; for (let k = 0; k < 4; k++) { const x = k * 256; g.fillRect(x + 40, 0, 74, n); g.fillRect(x + 134, 0, 14, n); g.fillRect(x + 6, 0, 14, n); } return c; }
    g.fillStyle = '#f3e4bf'; g.fillRect(0, 0, n, n);
    const fleur = (x, y, r, p, l, a) => { for (const [dx, dy] of [[0, 0], [n, 0], [-n, 0], [0, n], [0, -n], [n, n], [-n, -n], [n, -n], [-n, n]]) { if (x + dx < -r * 1.1 || x + dx > n + r * 1.1 || y + dy < -r * 1.1 || y + dy > n + r * 1.1) continue; g.save(); g.translate(x + dx, y + dy); g.rotate(a); for (const [q, h] of l) { g.fillStyle = h; if (q < .24) { g.beginPath(); g.arc(0, 0, r * q, 0, 7); g.fill(); continue; } for (let k = 0; k < p; k++) { g.save(); g.rotate(k / p * Math.PI * 2); g.beginPath(); const w = Math.PI / p * .93, R = r * q; g.moveTo(0, 0); g.lineTo(R * .72 * Math.sin(-w), -R * .72 * Math.cos(w)); g.bezierCurveTo(R * 1.0 * Math.sin(-w), -R * 1.0 * Math.cos(w), R * .42 * -Math.sin(w), -R * 1.06, 0, -R * 1.02); g.bezierCurveTo(R * .42 * Math.sin(w), -R * 1.06, R * 1.0 * Math.sin(w), -R * 1.0 * Math.cos(w), R * .72 * Math.sin(w), -R * .72 * Math.cos(w)); g.closePath(); g.fill(); g.restore(); } } g.restore(); } };
    const A = [[1, '#c9481c'], [.80, '#f0a62f'], [.58, '#7a2a14'], [.40, '#ee8f6b'], [.22, '#f3e4bf'], [.12, '#7a2a14']], B = [[1, '#7a2a14'], [.80, '#ee8f6b'], [.58, '#c9481c'], [.36, '#f0a62f'], [.18, '#7a2a14']], C = [[1, '#f0a62f'], [.74, '#c9481c'], [.46, '#f3e4bf'], [.22, '#7a2a14']];
    fleur(256, 270, 236, 9, A, .1); fleur(768, 782, 236, 9, A, .35); fleur(770, 246, 196, 8, B, .2); fleur(254, 770, 196, 8, B, .5); fleur(512, 520, 104, 7, C, 0); fleur(0, 520, 108, 7, C, .3); fleur(512, 8, 104, 7, C, .4); fleur(0, 0, 100, 7, C, .1);
    return c; };
})(typeof self !== 'undefined' ? self : window);
