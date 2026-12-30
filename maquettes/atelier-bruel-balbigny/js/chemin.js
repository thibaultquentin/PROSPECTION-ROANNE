// Où l'on se tient : la nuit au pied des marches, puis le recul du matin, la montée au défilement et la maison vue d'en haut.
// Une vue : x, y, z en mètres, cap et tangage en radians, k = demi-largeur du champ à un mètre.
const D = Math.PI / 180, lisse = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, mel = (a, b, t) => a + (b - a) * t;
export const vers = (x, y, z, X, Y, Z, k) => { const dx = X - x, dy = Y - y, dz = Z - z; return { x, y, z, cap: Math.atan2(dy, dx), tang: Math.atan2(dz, Math.hypot(dx, dy)), k }; };
export const entre = (a, b, t) => { const o = {}; for (const c in a) o[c] = mel(a[c], b[c], t); return o; };

// matrice de la vue ; l et h en points
export function regard(v, l, h) {
  const cy = Math.cos(v.cap), sy = Math.sin(v.cap), ct = Math.cos(v.tang), st = Math.sin(v.tang), pr = .06, lo = 60;
  let R = [sy, -cy, 0], U = [-cy * st, -sy * st, ct]; const A = [cy * ct, sy * ct, st];                // droite, haut, avant
  if (v.roul) { const c = Math.cos(v.roul), s = Math.sin(v.roul), r = R; R = r.map((q, i) => q * c + U[i] * s); U = U.map((q, i) => q * c - r[i] * s); }
  const fx = 1 / v.k, fy = l / h / v.k, a = (lo + pr) / (lo - pr), b = -2 * lo * pr / (lo - pr), d = w => -(w[0] * v.x + w[1] * v.y + w[2] * v.z), dr = d(R), du = d(U), da = d(A);
  return { VP: new Float32Array([R[0] * fx, U[0] * fy, A[0] * a, A[0], R[1] * fx, U[1] * fy, A[1] * a, A[1], R[2] * fx, U[2] * fy, A[2] * a, A[2], dr * fx, du * fy, da * a + b, da]), R, U, A };
}
// un point de l'atelier vers l'écran, en fractions (0,0 en haut à gauche)
export function projeter(VP, p) { const q = i => VP[i] * p[0] + VP[i + 4] * p[1] + VP[i + 8] * p[2] + VP[i + 12], w = q(3); return [q(0) / w * .5 + .5, .5 - q(1) / w * .5, w]; }

// Le cadre selon la forme de l'écran, et la place des mots sur le mur : [gauche, ligne de base, corps] en mètres.
// place : { tete, pied, bord } en points : ce que l'en-tête et le texte du bas laissent libre. p : points par mètre sur le mur.
export function mise(l, h, place) {
  const a = l / h, haut = a < .9, m = { a, haut }, { tete, pied, bord } = place;
  if (haut) {
    const A = pied - tete, K = 3.75; let E = (l - 2 * bord) / K, p = l / 5.3; if (2.66 * E + 4.2 * p > A) { p = Math.max(l / 6.9, (A - 2.66 * E) / 4.2); E = Math.max(l / 7.4, Math.min(E, (A - 4.2 * p) / 2.66)); }
    if (E > 1.27 * p) { p = Math.min(l / 5.3, Math.max(p, A / 7.58)); E = Math.min(E, 1.27 * p); }                                      // plus grande, la première ligne monterait dans l'ombre du plafond
    const e = E / p, W = l / 2 / p, X = W * (1 - 24 / l) / 1.51 - 1.85, b = 3.12, y = tete + .35 * Math.max(0, A - 2.66 * E - 4.2 * p), g = X - W + bord / p - .059 * e, Z = 1.65 + (b + 2.66 * e - 1.65) - (h / 2 - y) / p;                    // la lettre commence au bord, pas sa chasse
    m.jour = vers(X, -11.2, 1.65, X, 0, Z, W / 11.2); m.nuit = vers(-.52, -6.15, 1.22, -.93, -3.6, .68, .5 * a);          // de tout près : les mots peints restent hors du cadre
    m.mots = [[g, b + 1.94 * e, e], [g, b + .97 * e, e], [g, b, e]]; m.suite = [g + .02, b - .57, .40]; m.haute = 7.6;
  } else {
    const p = Math.max(l / 15.4, Math.min((pied - tete) / 5.2, l / 2 / Math.min(5.6, 4.9 + (a - .9) * 1.2))), W = l / 2 / p, y = tete + .4 * Math.max(0, pied - tete - 5.2 * p), Z = 1.65 + 2.68 - (h / 2 - y) / p;
    const X = Math.max(mel(.58, .35, lisse((a - 1.15) / .3)), W - 6.8);                   // presque carré : un pas à droite, et la prise de la baladeuse reste à côté du texte. Très large : on se décale, puis on s'approche, et la grande porte ouverte, à gauche, reste hors du cadre
    m.jour = vers(X, -11.2, 1.65, X, 0, Z, W / 11.2); m.nuit = vers(-.30, -6.35, 1.20, -.98, -3.6, 1.00, Math.max(.40, .25 * a));
    m.mots = [[-4., 3.62, .98], [-4., 3.62 - .96, .98], [1.69, 2.72, .98]]; m.suite = [1.73, 2.24, .40]; m.haute = 5.3;
  }
  return m;
}

// Ce qui est écrit ailleurs que sur le grand mur : sur les contremarches, à la hauteur de l'étage qui manque, puis au sol dans le plan.
const MARCHES = [['Deux hauteurs', 8, .118, .055], ['et un giron', 7, .118, .075], ['font un pas.', 6, .118, .095], ['Blondel, 1675', 5, .068, .115], ['Vos jambes', 13, .118, .285], ['le savaient', 12, .118, .305], ['déjà.', 11, .118, .325]];
const PIECES = [['cuisine', 8.95, -2.95, 8.4, -2.6], ['entrée', 9.45, -5.45, 9.45, -5.45], ['chambre', 9.0, -8.2, 8.7, -8.3, 1.95], ['salle à manger', 4.95, -4.4, 3.85, -2.6], ['salon', 4.0, -9.35, 3.05, -7.4]], MANQUE = ['Il ne', 'manque que', 'la maison.'];
export const ECRITS = [...MARCHES.map(q => q[0]), 'Ici, l’étage.', '+ 2,72 m', ...PIECES.map(q => q[0]), ...MANQUE];
export function ecrits(m, marche, xd, premier) {
  const { foulee: F, H } = marche, bleu = [.165, .47, 1.02], craie = [1.62, 1.62, 1.60], L = [], haut = [0, 0, 1]; let n = premier;
  for (const [, k, c, u] of MARCHES) { const p = F[2 * (k - 1) + 8], C = Math.cos(p[3]), S = Math.sin(p[3]), g = .07; L.push({ mot: n++, centre: 1, o: [p[0] - C * .0015 - S * g, p[1] - S * .0015 + C * g, (k - 1) * H + .064 - c * .36], x: [S, -C, 0], z: haut, c, encre: bleu, de: u, duree: .03 }); }
  const z = (marche.N + 1) * H, g = m.haut ? -1.15 : -1.3, c = m.haut ? 1.42 : 1.55, x = [0, -1, 0], mur = { x, z: haut, encre: craie, craie: 1, jusque: .76 };                 // vus d'en haut, sur un écran debout, ces mots reviendraient à moitié coupés
  L.push({ ...mur, mot: -1, o: [xd - .004, 0, z], c: m.haut ? .045 : .03, l: 16, de: .43, duree: .12 }, { ...mur, mot: n++, o: [xd - .004, g, z + .28], c, de: .49, duree: .05 }, { ...mur, mot: n++, o: [xd - .004, g, z - .36], c: .30, grain: .4, de: .53, duree: .03 });
  // au sol, on lit vers l'est sur un écran large, vers le sud sur un écran debout
  const sol = { x: m.haut ? [0, -1, 0] : [1, 0, 0], z: m.haut ? [1, 0, 0] : [0, 1, 0], encre: craie, craie: 1 };
  PIECES.forEach(([, a, b, A, B, fort], i) => { const c = .52, o = m.haut ? [A - c * .36, B, .0012] : [a, b - c * .36, .0012]; L.push({ ...sol, encre: fort ? craie.map(v => v * fort / craie[0]) : craie, mot: n++, centre: 1, o, c, grain: .4, de: .69 + i * .018, duree: .04 }); });   // « chambre » est dans l'ombre : craie plus appuyée
  MANQUE.forEach((_, i) => { const c = m.haut ? 1.32 : 1.16; L.push({ ...sol, mot: n++, o: m.haut ? [.72 - i * 1.26, -4.75, .0012] : [-2.32, -6.50 - i * 1.10, .0012], c, de: .84 + i * .035, duree: .045 }); });
  return (u, M) => L.filter(q => u > q.de).map(q => { const w = q.centre ? M[q.mot].t_ * q.c / 2 : 0; return { ...q, o: q.o.map((v, i) => v - q.x[i] * w), passe: Math.min(1, (u - q.de) / q.duree), force: q.jusque ? 1 - lisse((u - q.jusque) / .07) : 1 }; });
}

// La montée. Le tableau « foulee » donne, tous les quarts de marche ou presque, le pied, la hauteur et le cap.
export function monter(m, marche) {
  const F = marche.foulee, G = marche.G, H = marche.H, L = (marche.N - 1) * G, larg = m.haut ? mel(.44, .60, lisse((m.a - .42) / .45)) : Math.max(.66, .40 * m.a), oeil = 1.60;
  const pied = s => { const q = Math.max(0, Math.min(F.length - 1.001, (s + 4 * G) / (G / 2))), i = Math.floor(q), f = q - i; return F[i].map((v, c) => mel(v, F[i + 1][c], f)); };
  const sur = s => { const p = pied(s), n = s / G, c = pied(Math.min(L, s + 3 * G))[3], r = n - Math.floor(n), z = s <= -G ? 0 : Math.min(marche.N * H, mel((n + 1) * H, (Math.floor(n) + 1 + lisse(r)) * H, .40)); return { x: p[0], y: p[1], z: oeil + Math.max(0, z), cap: c, tang: mel(1, -9, lisse((s + 3 * G) / (6 * G))) * D, k: larg }; };
  const top = sur(L - .02), cles = [[0, m.jour]]; for (let i = 0; i <= 60; i++) cles.push([mel(.155, .60, i / 60), sur(mel(-3.4 * G, L - .02, i / 60))]);
  // d'en haut, la maison entière : le nord en haut de l'écran, ou l'est si l'écran est debout (le seuil de la grande porte reste au bord)
  const Z = 7.28, kh = mel(.80, .98, lisse((m.a - .5) / .4)), kl = Math.max(1.10, Math.min(1.85, .745 * m.a)), fin = m.haut ? { x: Math.max(mel(4.0, 4.6, lisse((m.a - .5) / .4)), Math.min(7.2, Z * kh / m.a - 6.95)), y: -5.65, z: Z, cap: 0, tang: -89.9 * D, k: kh } : { x: Math.max(4.35, Z * kl - 6.7), y: -5.35, z: Z, cap: 90 * D, tang: -89.9 * D, k: kl };
  cles.push([.665, { ...top, tang: -7 * D }]);
  for (let i = 1; i <= 24; i++) { const t = i / 24, a = lisse(t), b = lisse((t - .12) / .88), c = lisse(t * 1.25); cles.push([mel(.665, .945, t), { x: mel(top.x, fin.x, a), y: mel(top.y, fin.y, a), z: mel(top.z, fin.z, c), cap: mel(top.cap, fin.cap, b), tang: mel(-7 * D, fin.tang, lisse(t * 1.12)), k: mel(top.k, fin.k, a) }]); }
  cles.push([1, fin]);
  // un pas régulier d'une clé à l'autre, puis un lissage pour qu'aucun changement de vitesse ne se voie
  const N = 480, c = ['x', 'y', 'z', 'cap', 'tang', 'k'], T = c.map(() => new Float32Array(N + 1)); let j = 0;
  for (let i = 0; i <= N; i++) { const u = i / N; while (j < cles.length - 2 && u > cles[j + 1][0]) j++; const [a, A] = cles[j], [b, B] = cles[j + 1]; let t = (u - a) / (b - a); if (b - a > .03) t = lisse(t); c.forEach((n, q) => { T[q][i] = mel(A[n], B[n], t); }); }
  // écran large : en s'approchant on tourne un peu la tête vers la droite, sinon le bord gauche de l'atelier entre dans le cadre, et derrière il n'y a rien
  if (!m.haut) for (let i = 1; i < N * .4; i++) T[3][i] -= Math.max(0, T[3][i] + Math.atan(T[5][i]) + .035 * lisse(i / N / .05) - Math.atan2(-T[1][i], -7 - T[0][i]));
  const doux = c.map((n, q) => { let v = T[q]; for (let k = 0; k < 3; k++) { const o = new Float32Array(N + 1), r = 9; for (let i = 0; i <= N; i++) { let s = 0; const e = Math.min(r, i, N - i); for (let d = -e; d <= e; d++) s += v[i + d]; o[i] = s / (2 * e + 1); } v = o; } return v; });
  return u => { const p = Math.max(0, Math.min(N - 1e-3, u * N)), i = Math.floor(p), f = p - i, o = {}; c.forEach((n, q) => { const v = doux[q], a = v[Math.max(0, i - 1)], b = v[i], d = v[i + 1], e = v[Math.min(N, i + 2)]; o[n] = b + .5 * f * (d - a + f * (2 * a - 5 * b + 4 * d - e + f * (3 * (b - d) + e - a))); }); return o; };
}
