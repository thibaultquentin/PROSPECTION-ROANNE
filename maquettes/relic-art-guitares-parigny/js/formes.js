/* Relic'Art Guitares : les lettres du titre et le bouton de volume, fabriqués en volume.
   Une lettre est un contour fermé (toujours le même nombre de points, pour pouvoir passer d'une forme à une autre),
   taillé dans une planche : tranche, bord adouci, dessus. Unité : la hauteur d'une lettre. */
(function () {
'use strict';
const RAG = window.RAG = window.RAG || {};
const HAUT = 15;                 // hauteur d'une lettre, en centimètres de guitare
/* arête découpée en n points réguliers (le dernier n'est pas compté) */
const arete = (a, b, n) => { const o = []; for (let i = 0; i < n; i++) o.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); return o; };
const poly = (p, pas) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; o.push(...arete(a, b, Math.max(3, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (pas || .022))))); } return o; };
/* arrondit les angles : quelques moyennes de voisins */
function doux(c, k) { let p = c; const n = c.length; for (let t = 0; t < k; t++) { const q = new Array(n); for (let i = 0; i < n; i++) { const a = p[(i + n - 1) % n], b = p[i], d = p[(i + 1) % n]; q[i] = [(a[0] + 2 * b[0] + d[0]) / 4, (a[1] + 2 * b[1] + d[1]) / 4]; } p = q; } return p; }

/* ---------- contours, sens direct
   Un jeu de lettres dépend de la largeur w d'un N (hauteur = 1) : large sur ordinateur, étroit sur un écran debout. */
const MORC = [40, 14, 40, 12, 34, 10, 34, 12];
/* V et U sont décrits par les mêmes neuf morceaux, donc par le même nombre de points :
   A haut gauche, B intérieur haut gauche, C intérieur haut droit, D haut droit, Eb bas droit, F bas gauche, I creux */
function vPoly(A, B, C, D, Eb, F, I) {
  const e = .012; return [].concat(arete(A, F, MORC[0]), arete(F, Eb, MORC[1]), arete(Eb, D, MORC[2]), arete(D, C, MORC[3]), arete(C, [I[0] + e, I[1]], MORC[4]), arete([I[0] + e, I[1]], [I[0] - e, I[1]], MORC[5]), arete([I[0] - e, I[1]], B, MORC[6]), arete(B, A, MORC[7]));
}
/* U : superellipse, dans une boîte de l sur h */
function uPoly(l, h, T) {
  const m = l / 2, sup = (a, b, p, n) => { const o = []; for (let i = 0; i <= n; i++) { const w = Math.PI * i / n, c = Math.cos(w), s = Math.max(0, Math.sin(w)); o.push([m - a * Math.sign(c) * Math.pow(Math.abs(c), 2 / p), h - b * Math.pow(s, 2 / p)]); } return o; };
  /* répartit régulièrement les points le long de la courbe */
  const egal = (g, n) => { const L = [0]; for (let i = 1; i < g.length; i++) L.push(L[i - 1] + Math.hypot(g[i][0] - g[i - 1][0], g[i][1] - g[i - 1][1])); const o = []; let j = 0; for (let i = 0; i < n; i++) { const d = L[L.length - 1] * i / n; while (L[j + 1] < d) j++; const u = (d - L[j]) / (L[j + 1] - L[j]); o.push([g[j][0] + (g[j + 1][0] - g[j][0]) * u, g[j][1] + (g[j + 1][1] - g[j][1]) * u]); } return o; };
  const ext = egal(sup(m, h, 3.7, 700), MORC[0] + MORC[1] + MORC[2]), int = egal(sup(m - T, h - T, 3.0, 700).reverse(), MORC[4] + MORC[5] + MORC[6]);
  return [].concat(ext, arete([l, h], [l - T, h], MORC[3]), int, arete([T, h], [0, h], MORC[7]));
}
function jeu(w, T, e, ev, f, B, G) {
  const l = .9 * w, d = w - e, x = d * (1 - B), y = 1 - (w - T - e) / d, r = .067 * w;
  const E = poly([[0, 0], [l, 0], [l, T * .94], [T, T * .94], [T, .5 - T * .44], [l - r, .5 - T * .44], [l - r, .5 + T * .44], [T, .5 + T * .44], [T, 1 - T * .94], [l, 1 - T * .94], [l, 1], [0, 1]]);
  const N = poly([[0, 0], [T, 0], [T, 1 - T / d], [d, 0], [w, 0], [w, 1], [w - T, 1], [w - T, y], [e, 1], [0, 1]]);
  /* la jambe gauche du N casse en B : le bas tombe, la pointe fera l'accent */
  const cassure = [[x, B], [.74 * x, B + .022], [.476 * x, B - .018], [.214 * x, B + .014], [0, B - .008]];
  const JAMBE = poly([[0, 0], [T, 0], [T, 1 - T / d], ...cassure]), ECLAT = poly([[0, 1], ...cassure.slice().reverse()]);
  const V = vPoly([0, 1], [ev, 1], [w - ev, 1], [w, 1], [w / 2 + f, 0], [w / 2 - f, 0], [w / 2, 1 - (w / 2 - ev) / (w / 2 - f)]);
  /* q = 0 : le N sans sa jambe ; q = 1 : le V. La pointe glisse vers le milieu. */
  const M = [[0, 1], [e, 1], [w - T, 1], [w, 1], [w, 0], [d, 0], [w - T - .012, y]], K = [[0, 1], [ev, 1], [w - ev, 1], [w, 1], [w / 2 + f, 0], [w / 2 - f, 0], [w / 2, 1 - (w / 2 - ev) / (w / 2 - f)]];
  const NV = q => vPoly(...M.map((p, i) => [p[0] + (K[i][0] - p[0]) * q, p[1] + (K[i][1] - p[1]) * q]));
  /* q = 0 : un U debout ; q = 1 : couché, il fera un C de la même largeur */
  const U = q => uPoly(w + (1 - w) * (q || 0), 1 + (w - 1) * (q || 0), T);
  const X = [0, w + G, w + l + 2 * G, 2 * w + l + 3 * G, 3 * w + l + 4 * G];
  return { w, l, T, B, x, E, N, NV, V, U, U0: U(0), JAMBE, ECLAT, X, bouton: X[4] + l + .067, long: X[4] + l + .067 + .40 + .015 };
}
const mele = (a, b, q) => a.map((p, i) => [p[0] + (b[i][0] - p[0]) * q, p[1] + (b[i][1] - p[1]) * q]);

/* ---------- remplissage par oreilles */
function remplit(p) {
  const n = p.length, S = []; for (let i = 0; i < n; i++) S.push(i);
  const o = [], air = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  let garde = n * n, i = 0;
  while (S.length > 3 && garde-- > 0) {
    const m = S.length; i %= m; const a = S[(i + m - 1) % m], b = S[i], c = S[(i + 1) % m];
    let bon = air(p[a], p[b], p[c]) > 1e-9;
    if (bon) for (let j = 0; j < m; j++) { const k = S[j]; if (k === a || k === b || k === c) continue; const q = p[k]; if (air(p[a], p[b], q) >= -1e-12 && air(p[b], p[c], q) >= -1e-12 && air(p[c], p[a], q) >= -1e-12) { bon = false; break; } }
    if (bon) { o.push(a, b, c); S.splice(i, 1); i += 1; } else i++;
  }
  if (S.length === 3) o.push(S[0], S[1], S[2]);
  return o;
}
const oct = (x, y, z) => { const s = Math.abs(x) + Math.abs(y) + Math.abs(z); let a = x / s, b = y / s; if (z < 0) { const t = (1 - Math.abs(b)) * (a >= 0 ? 1 : -1); b = (1 - Math.abs(a)) * (b >= 0 ? 1 : -1); a = t; } return [a, b]; };

/* ---------- du contour à la maille (centimètres, dessus à z = 0) */
const EP = 2.6, BIS = .24, ANN = 6;
function lettre(contour, centre, tri) {
  const c = doux(contour, 2), n = c.length, P = c.map(p => [(p[0] - centre[0]) * HAUT, (p[1] - centre[1]) * HAUT]);
  const Nn = P.map((_, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n]; const x = b[1] - a[1], y = a[0] - b[0], l = Math.hypot(x, y) || 1; return [x / l, y / l]; });
  const prof = [[0, -EP, 1, 0], [0, -EP * .55, 1, 0], [0, -BIS, 1, 0]];
  for (let i = 1; i <= ANN; i++) { const a = Math.PI / 2 * i / ANN; prof.push([BIS * (1 - Math.cos(a)), -BIS + BIS * Math.sin(a), Math.cos(a), Math.sin(a)]); }
  prof.push([BIS * 2.4, 0, 0, 1]);
  const R = prof.length, v = new Float32Array(R * n * 8 + n * 8); let k = 0;
  for (const [r, z, nh, nz] of prof) for (let i = 0; i < n; i++) {
    const o = oct(Nn[i][0] * nh, Nn[i][1] * nh, nz);
    v[k++] = P[i][0] - Nn[i][0] * r; v[k++] = P[i][1] - Nn[i][1] * r; v[k++] = z; v[k++] = z < -BIS - .01 ? (z < -EP + .1 ? .35 : .8) : 1;
    v[k++] = o[0]; v[k++] = o[1]; v[k++] = r / 3; v[k++] = 0;
  }
  const ix = []; for (let r = 0; r < R - 1; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = r * n + i, b = r * n + j, d = (r + 1) * n + i, e = (r + 1) * n + j; ix.push(a, b, d, b, e, d); }
  const t = tri || remplit(P); const b = (R - 1) * n; for (const i of t) ix.push(b + i);
  return { v: v.subarray(0, k), i: new Uint16Array(ix), tri: t };
}

/* ---------- le bouton de volume, tourné */
function bouton(nc) {
  const pr = [[1.27, 0], [1.27, .07], [1.23, .13], [1.12, .2], [1.0, .29], [.92, .41], [.875, .55], [.86, .66], [.845, .84], [.82, 1.06], [.79, 1.2], [.72, 1.26], [.6, 1.275], [0, 1.285]];
  const ns = pr.slice(1).map((p, i) => { const x = p[1] - pr[i][1], y = pr[i][0] - p[0], l = Math.hypot(x, y); return [x / l, y / l]; });
  const v = [], ix = []; let base = 0;
  const bandes = [[0, 1], [1, 11], [11, 13]];
  for (const [a, b] of bandes) {
    for (let j = a; j <= b; j++) {
      let nn = j === a ? ns[a] : j === b ? ns[b - 1] : [ns[j - 1][0] + ns[j][0], ns[j - 1][1] + ns[j][1]]; const l = Math.hypot(nn[0], nn[1]); nn = [nn[0] / l, nn[1] / l];
      for (let i = 0; i < nc; i++) {
        const th = 2 * Math.PI * i / nc; let r = pr[j][0], nt = 0; const cote = j >= 6 && j <= 9;
        if (cote) { r -= .055 * (.5 + .5 * Math.cos(33 * th)); nt = .055 * .5 * 33 * Math.sin(33 * th) / pr[j][0] * -1; }
        const c = Math.cos(th), s = Math.sin(th); let nx = nn[0] * c - s * nt * nn[0] * -1, ny = nn[0] * s + c * nt * nn[0] * -1, nz = nn[1]; const q = Math.hypot(nx, ny, nz); const o = oct(nx / q, ny / q, nz / q);
        const ao = j < 2 ? .8 : j < 5 ? .85 : j < 8 ? .72 : 1;
        v.push(r * c, r * s, pr[j][1], ao * (cote ? 1 - .35 * (.5 + .5 * Math.cos(33 * th)) : 1), o[0], o[1], pr[j][0] * c, pr[j][0] * s);
      }
    }
    for (let j = 0; j < b - a; j++) for (let i = 0; i < nc; i++) { const k = (i + 1) % nc, p = base + j * nc + i, q = base + j * nc + k, r = p + nc, s = q + nc; ix.push(p, q, r, q, s, r); }
    base += (b - a + 1) * nc;
  }
  return { v: new Float32Array(v), i: new Uint16Array(ix) };
}
/* les chiffres de 0 à 10 sur la jupe du bouton (l'un en haut, les autres de 30 en 30 degrés) */
function chiffres(police) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
  const e = 512 / 1.4; x.translate(512, 512); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff';
  for (let i = 0; i <= 10; i++) { x.save(); x.rotate(-i * Math.PI / 6); x.font = '600 ' + Math.round(.205 * e) + 'px ' + police; x.fillText(String(i), 0, -1.075 * e); x.restore(); }
  return c;
}
RAG.formes = { HAUT, EP, mele, lettre, bouton, chiffres,
  large: jeu(1, .25, .30, .29, .15, .70, .087), etroit: jeu(.62, .21, .27, .235, .125, .62, .078) };
})();
