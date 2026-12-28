/* Le number cake que l'on compose : n'importe quel chiffre ou lettre, dressé pointe par pointe.
   La forme vient de la police du site (Rammetto) ; les pointes et les fruits sont des photos 3D calculées une fois
   (atelier/scene/vignettes.py). Rien d'aléatoire d'une visite à l'autre : le même chiffre donne le même gâteau. */
(function () {
  'use strict';
  const PPC = 60, U = 34;                       // pixels par cm des vignettes ; unités de travail par cm de gâteau
  const alea = g => () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* la forme : la lettre dessinée en grand, puis la distance au bord en chaque point */
  function forme(texte, haut) {
    const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), q = 6;     // 6 points par cm
    const corps = haut * q / .792; x.font = `400 ${corps}px Rammetto`; const l = [...texte].map(k => { const m = x.measureText(k); return { k, g: m.actualBoundingBoxLeft, d: m.actualBoundingBoxRight, h: m.actualBoundingBoxAscent, b: m.actualBoundingBoxDescent }; });
    const marge = 2.2 * q, entre = 1.3 * q; let W = marge * 2 + entre * (l.length - 1); l.forEach(k => W += k.g + k.d); const h = Math.max(...l.map(k => k.h)), b = Math.max(0, ...l.map(k => k.b)); c.width = Math.ceil(W); c.height = Math.ceil(h + b + marge * 2); x.font = `400 ${corps}px Rammetto`; x.fillStyle = '#000'; let px = marge; l.forEach(k => { x.fillText(k.k, px + k.g, marge + h); px += k.g + k.d + entre; });
    const w = c.width, H = c.height, a = x.getImageData(0, 0, w, H).data, D = new Float32Array(w * H).fill(1e6), Do = new Float32Array(w * H).fill(1e6); for (let i = 0; i < w * H; i++) { if (a[i * 4 + 3] < 128) D[i] = 0; else Do[i] = 0; }
    for (const T of [D, Do]) { const R2 = Math.SQRT2; for (let y = 1; y < H - 1; y++) for (let u = 1; u < w - 1; u++) { const i = y * w + u; T[i] = Math.min(T[i], T[i - 1] + 1, T[i - w] + 1, T[i - w - 1] + R2, T[i - w + 1] + R2); } for (let y = H - 2; y > 0; y--) for (let u = w - 2; u > 0; u--) { const i = y * w + u; T[i] = Math.min(T[i], T[i + 1] + 1, T[i + w] + 1, T[i + w + 1] + R2, T[i + w - 1] + R2); } }
    return { w, h: H, q, D, Do };
  }

  /* le dressage : d'abord les pointes le long du bord, puis on remplit, toujours la plus grosse qui tient */
  function dresse(F, graine) {
    const r = alea(graine), P = [], { w, h, q, D } = F, d = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, k = j * w + i; return (D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + w] * (1 - a) + D[k + w + 1] * a) * b; };
    const R0 = .96, bord = .93 * q, cand = [];
    for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const v = D[y * w + x]; if (v > .62 * q) cand.push([x, y, Math.abs(v - bord) < .75 ? 0 : v > bord ? 1 : 2, v]); }
    const libre = (x, y, R) => { for (const p of P) { const e = (p.r + R) * .875 * q; if ((p.x - x) ** 2 + (p.y - y) ** 2 < e * e) return false; } return true; };
    // le tour : on avance de proche en proche, comme avec la douille
    const tour = cand.filter(c => c[2] === 0); let der = null; const pris = new Uint8Array(tour.length);
    for (; ;) { let m = -1, dm = 1e9; for (let i = 0; i < tour.length; i++) { if (pris[i]) continue; const c = tour[i]; const e = der ? (c[0] - der.x) ** 2 + (c[1] - der.y) ** 2 : c[1] * 1.0 + Math.abs(c[0] - w / 2) * .02; if (e < dm) { dm = e; m = i; } } if (m < 0) break; pris[m] = 1; const c = tour[m]; if (libre(c[0], c[1], R0)) { der = { x: c[0], y: c[1], r: R0 * (.97 + .06 * r()), b: 1 }; P.push(der); } }
    const dedans = cand.filter(c => c[2] === 1); for (const R of [1.0, .86, .72, .58]) { dedans.sort((a, b) => a[3] - b[3]); for (const c of dedans) if (c[3] > R * q * .85 && libre(c[0], c[1], R)) P.push({ x: c[0], y: c[1], r: R, b: 0 }); }
    P.forEach(p => { p.x /= q; p.y /= q; p.a = r(); p.g = r(); }); return P;
  }

  /* quelles gourmandises, et où : les gros fruits d'abord, bien écartés, posés sur les pointes */
  function garnit(P, choix, V, graine) {
    const r = alea(graine + 77), O = [], creme = V.fam[choix.creme] || V.fam.vanille, unis = creme.slice(0, 5), etoiles = creme.slice(5); P.forEach(p => { p.pris = 0; });
    P.forEach((p, i) => { const e = p.r < .66 || (p.g > .72 && p.r < .9); const L = e && etoiles.length ? etoiles : unis; O.push({ k: L[Math.floor(p.a * L.length)], x: p.x, y: p.y, e: p.r / (e ? .93 : 1.0), t: p.g * 6.283, z: 0 }); });
    const fruits = { fraises: ['fraise'], framboises: ['framboise'], deux: ['fraise', 'framboise'] }[choix.fruits] || ['fraise', 'framboise'], poses = [], loin = (x, y, d) => poses.every(q => (q.x - x) ** 2 + (q.y - y) ** 2 > d * d);
    const ordre = P.map((p, i) => i).sort((a, b) => (P[a].a * 7 % 1) - (P[b].a * 7 % 1)); const pose = (fam, n, ecart, taille, enBiais) => { let f = 0; for (const i of ordre) { if (f >= n) break; const p = P[i]; if (p.pris || (enBiais && p.r < .8)) continue; if (!loin(p.x, p.y, ecart)) continue; const L = V.fam[fam]; p.pris = 1; f++; poses.push(p); O.push({ k: L[Math.floor(r() * L.length)], x: p.x + (r() - .5) * .3, y: p.y + (r() - .5) * .3, e: taille * (.95 + .1 * r()), t: 0, z: .55 }); } };
    const n = P.length; if (fruits.includes('fraise')) pose('fraise', Math.round(n * (fruits.length > 1 ? .15 : .24)), 3.1, 1.0, true); if (fruits.includes('framboise')) pose('framboise', Math.round(n * (fruits.length > 1 ? .20 : .34)), 2.1, .98); pose('bonbon', Math.round(n * .07), 2.3, .86); pose('feuille', Math.round(n * .06), 1.7, .80);
    return O;
  }

  function Nombre(toile, base) {
    const x = toile.getContext('2d'); let V = null, im = null, om = null, G = null, S = null, dem = 0; const attente = [];
    const charge = u => new Promise((ok, non) => { const i = new Image(); i.onload = () => ok(i); i.onerror = non; const t = window.FICHIERS && window.FICHIERS[u]; i.src = t ? 'data:image/webp;base64,' + t : base + u; });
    this.prepare = async () => { [V, im, om] = await Promise.all([window.FICHIERS && window.FICHIERS['data/vignettes.json'] ? JSON.parse(atob(window.FICHIERS['data/vignettes.json'])) : fetch(base + 'data/vignettes.json').then(r => r.json()), charge('img/vignettes.webp'), charge('img/vignettes-ombres.webp'), document.fonts.load('400 40px Rammetto')]); };
    const heure = () => window.__heure != null ? window.__heure : performance.now() / 1000;
    this.cadre = (l, h) => { const d = Math.min(devicePixelRatio || 1, 2); toile.width = Math.round(l * d); toile.height = Math.round(h * d); this.l = l; this.h = h; this.d = d; if (G) place(); };
    /* la mie : de petites bulles, toujours les mêmes */
    const mie = (m, cm) => { const t = document.createElement('canvas'), z = t.getContext('2d'), r = alea(5), n = Math.round(m.width * m.height / (cm * cm) * 26); t.width = m.width; t.height = m.height; z.drawImage(m, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = 'rgba(0,0,0,0)'; z.fillRect(0, 0, t.width, t.height); z.globalCompositeOperation = 'source-over'; for (let i = 0; i < n; i++) { const a = r(), R = (.018 + .05 * a * a) * cm; z.fillStyle = r() < .6 ? 'rgba(150,92,34,.42)' : 'rgba(255,236,190,.55)'; z.beginPath(); z.ellipse(r() * t.width, r() * t.height, R * (1 + r() * .8), R, r() * 3, 0, 7); z.fill(); } z.globalCompositeOperation = 'destination-in'; z.drawImage(m, 0, 0); return t; };
    /* le biscuit : la lettre un peu élargie, dorée, posée sur la page ; dessinée une fois, à l'écart */
    const place = () => {
      const F = G.F, cm = Math.min(this.l / (F.w / F.q), this.h / (F.h / F.q)) * this.d; G.cm = cm; G.ox = (toile.width - F.w / F.q * cm) / 2; G.oy = (toile.height - F.h / F.q * cm) / 2;
      const f = document.createElement('canvas'); f.width = toile.width; f.height = toile.height; const c = f.getContext('2d'), corps = G.haut / .792 * cm, L = () => { }; const m = document.createElement('canvas'); m.width = f.width; m.height = f.height; const y = m.getContext('2d'); y.font = `400 ${corps}px Rammetto`; y.lineJoin = 'round'; y.lineWidth = .62 * cm; let px = G.ox + 2.2 * cm; const base2 = G.oy + (2.2 + F.haut) * cm; y.fillStyle = y.strokeStyle = '#E9BE78'; F.l.forEach(k => { y.strokeText(k.k, px + k.g * cm, base2); y.fillText(k.k, px + k.g * cm, base2); px += (k.g + k.d + 1.3) * cm; });
      const teinte = (coul) => { const t = document.createElement('canvas'); t.width = m.width; t.height = m.height; const z = t.getContext('2d'); z.drawImage(m, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = coul; z.fillRect(0, 0, t.width, t.height); return t; };
      const o = teinte('#7A4A18'), e = cm / this.d; c.save(); for (const [k, a, b] of [[2.6, .10, 1.2], [1.5, .13, .7], [.7, .20, .3], [.25, .30, .10]]) { c.globalAlpha = a; c.shadowColor = '#5a3410'; c.shadowBlur = b * cm; c.shadowOffsetX = k * .62 * cm; c.shadowOffsetY = k * .56 * cm; c.drawImage(o, 0, 0); } c.restore();
      const bord = teinte('#C98C45'), clair = teinte('#F6DDA6'); c.drawImage(bord, .05 * cm, .06 * cm); c.drawImage(m, 0, 0); c.save(); c.globalAlpha = .75; c.drawImage(clair, -.03 * cm, -.035 * cm); c.restore(); c.drawImage(m, .03 * cm, .035 * cm); c.save(); const g = mie(m, cm); c.globalAlpha = .55; c.drawImage(g, .03 * cm, .035 * cm); c.restore();
      G.fond = f;
    };
    this.compose = (texte, choix, saute) => {
      texte = [...texte.toUpperCase()].slice(0, 2).join(''); if (!texte) return; const haut = 15; let F = G && G.texte === texte ? G.F : null, P = F ? G.P : null;
      if (!F) { F = forme(texte, haut); const c = document.createElement('canvas').getContext('2d'); c.font = `400 ${haut / .792 * 100}px Rammetto`; const u = v => v / 100; F.l = [...texte].map(k => { const m = c.measureText(k); return { k, g: u(m.actualBoundingBoxLeft), d: u(m.actualBoundingBoxRight), h: u(m.actualBoundingBoxAscent) }; }); F.haut = Math.max(...F.l.map(k => k.h)); P = dresse(F, [...texte].reduce((a, k) => a * 131 + k.charCodeAt(0), 7)); }
      G = { texte, F, P, haut, O: garnit(P, choix, V, 11), t0: saute ? -99 : heure() }; place(); cancelAnimationFrame(dem); trace();
    };
    /* chaque morceau tombe à sa place, dans l'ordre du dressage */
    const trace = () => {
      dem = 0; if (!G) return; const t = heure() - G.t0, { O, cm, ox, oy } = G, n = O.length, duree = .95, k0 = cm / PPC, cs = V.case, ko = cm * V.pas; x.clearRect(0, 0, toile.width, toile.height); x.drawImage(G.fond, 0, 0); let reste = false;
      const nc = G.P.length, av = i => { const o = O[i], a = i < nc ? i / nc * duree : duree * .72 + (i - nc) / Math.max(1, n - nc) * .62, v = (t - a) / .24; if (v < 1) reste = true; return v; };
      const morceau = (o, v) => { const c = V.cases[o.k], q = Math.min(1, Math.max(0, v)), e = o.e * (v >= 1 ? 1 : q * (1 + .32 * Math.sin(q * Math.PI))); if (e <= .01) return; const s = k0 * e, X = ox + o.x * cm, Y = oy + (o.y - o.z * .30) * cm; x.drawImage(im, c[0], c[1], c[2], c[3], X - c[4] * s, Y - c[5] * s, c[2] * s, c[3] * s); };
      const ombre = (o, v) => { if (v <= .25) return; const u = (o.k % V.col) * cs, w = Math.floor(o.k / V.col) * cs, e = o.e * Math.min(1, v), T = ko * e; x.globalAlpha = Math.min(1, v) * (o.z ? .95 : .85); x.drawImage(om, u, w, cs, cs, ox + o.x * cm - T / 2 + o.z * .22 * cm, oy + o.y * cm - T / 2 + o.z * .10 * cm, T, T); x.globalAlpha = 1; };
      for (let i = 0; i < nc; i++) ombre(O[i], av(i)); for (let i = 0; i < nc; i++) morceau(O[i], av(i)); for (let i = nc; i < n; i++) { const v = av(i); ombre(O[i], v); } for (let i = nc; i < n; i++) morceau(O[i], av(i));
      if (reste && window.__heure == null && !dem) dem = requestAnimationFrame(trace);
    };
    /* une ou deux gourmandises dans une petite pastille (les boutons du formulaire) */
    this.icone = (c, L) => { const q = c.getContext('2d'), t = c.width; q.clearRect(0, 0, t, t); L.forEach((k, i) => { const b = V.cases[k], s = (L.length > 1 ? .66 : .9) * t / Math.max(b[2], b[3], 130), X = t / 2 + (L.length > 1 ? (i ? .19 : -.17) * t : 0), Y = t / 2 + (L.length > 1 ? (i ? .14 : -.08) * t : 0); q.drawImage(im, b[0], b[1], b[2], b[3], X - b[2] * s / 2, Y - b[3] * s / 2, b[2] * s, b[3] * s); }); };
    this.trace = trace; this.etat = () => G;
  }
  window.Nombre = Nombre;
})();
