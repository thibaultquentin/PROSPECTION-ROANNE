/* La mimolette et le savon : ce qui se taille aussi, et qui n'est pas un légume.
   Les lettres : on prend un texte, on mesure en chaque point la distance au bord de la lettre, et l'on creuse en biseau. */
(function () {
'use strict';
var F = window.FRUIT, E = F.especes, RAD = Math.PI / 180, an = window.JARDIN.anneaux;
E.mimolette = {
  forme: { a: 1.02, b: .93, c: 1.02, n: 2.25 }, am: 84 * RAD, graine: 4, fin: 210, anneaux: [], queue: 0,
  chair: [['#dba25c', .004, .012], ['#f0922e', .012, .028], ['#f28420', .040, .060], ['#ea7414', .080, .110], ['#e06a0e', .12, .16]],
  sang: [.30, .12, .015], grain: [.07, .10], fort: .3, ride: .05, bosse: 3.4, ru: [.74, .40], peau: 'mimolette', tige: [.25, .95, .18]
};
/* un pain de savon : un pavé aux arêtes douces, une seule couleur jusqu'au coeur */
E.savon = {
  forme: { a: 1.25, b: .92, c: .62, n: 8 }, am: 70 * RAD, graine: 9, fin: 150, fins: [41, 16], queue: 0, affleure: .012,
  anneaux: an([[6, .4, 3, .22], [12, 3, 5, .25], [18.8, 7.4, 6, .27], [26.4, 12.8, 8, .275], [34.6, 19.4, 9, .27], [43, 27, 11, .25], [51, 35.6, 13, .19]], { large: 1.28, rond: .44, pointe: .045, creux: .045, tors: .15, roule: .028, ep: .024, pente: 1.25 }),
  chair: [['#f6efdd', .002, .006], ['#f6efdd', .02, .03], ['#f4ecd8', .05, .08], ['#f1e7cf', .10, .14], ['#efe3c8', .15, .20]], peauC: '#f6efdd',
  sang: [.20, .165, .12], travers: [1, .86, .66], grain: [.025, .02], fort: .1, ride: .035, ru: [.40, .36], tige: [0, 1, 0], or: 1.7
};
/* la profondeur d'un texte : larg x haut points pour 1,64 x 0,82 de large sur la face */
var W = 896, H = 448, toile = document.createElement('canvas'), x2 = null;
function texte(mot, police) {
  if (!x2) { toile.width = W; toile.height = H; x2 = toile.getContext('2d', { willReadFrequently: true }); }
  x2.fillStyle = '#000'; x2.fillRect(0, 0, W, H); x2.fillStyle = '#fff'; x2.textAlign = 'center'; x2.textBaseline = 'alphabetic';
  var c = 300, m, i, x, y; x2.font = '900 100px ' + police; m = x2.measureText(mot); c = Math.min(330, 100 * W * .955 / Math.max(1, m.width)); x2.font = '900 ' + c.toFixed(1) + 'px ' + police; m = x2.measureText(mot);
  x2.fillText(mot, W / 2, H / 2 + ((m.actualBoundingBoxAscent || c * .7) - (m.actualBoundingBoxDescent || 0)) / 2);
  var a = x2.getImageData(0, 0, W, H).data, D = new Float32Array(W * H), r2 = Math.SQRT2;
  for (i = 0; i < W * H; i++) { var v = a[i * 4] / 255; D[i] = v <= 0 ? 0 : v < 1 ? v * .8 : 1e4; }
  function passe(i, j, k) { if (D[j] + k < D[i]) D[i] = D[j] + k; }
  for (y = 1; y < H - 1; y++) for (x = 1; x < W - 1; x++) { i = y * W + x; if (D[i] > 0) { passe(i, i - 1, 1); passe(i, i - W, 1); passe(i, i - W - 1, r2); passe(i, i - W + 1, r2); } }
  for (y = H - 2; y > 0; y--) for (x = W - 2; x > 0; x--) { i = y * W + x; if (D[i] > 0) { passe(i, i + 1, 1); passe(i, i + W, 1); passe(i, i + W + 1, r2); passe(i, i + W - 1, r2); } }
  var R = new Float32Array(W * H * 2); for (i = 0; i < W * H; i++) { var d = Math.min(1e3, D[i]) / W * 1.64; R[i * 2] = .072 * (1 - Math.exp(-d * 1.9 / .072)); }   /* 1,64 : la largeur gravée */
  return R;
}
window.TABLE = { texte: texte, W: W, H: H, face: [1 / 1.64, 2 / 1.64] };
})();
