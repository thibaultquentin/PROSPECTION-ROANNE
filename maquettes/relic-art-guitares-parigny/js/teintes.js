/* Le nuancier : les teintes de sa liste (relicartguitares.fr), et les voitures d'où elles viennent. */
(function () {
'use strict';
const RAG = window.RAG = window.RAG || {};
const BLANC = 'Le vernis jaunit, elle tourne à la crème.', BLEU = 'Le vernis jaunit, et le bleu glisse vers le vert.', VERT = 'Le vernis jaunit, et le vert se réchauffe.',
  ROUGE = 'Les rouges pâlissent, puis tirent sur le saumon.', JAUNE = 'Elle fonce doucement, comme du miel.', NOIR = 'Le noir ne change pas. Ce sont les craquelures qu’on voit.';
RAG.teintes = [
  ['Olympic White', 'ebeae0', 'Une Cadillac de 1958.', BLANC], ['Vintage White', 'efe3c2', '', BLANC], ['Blonde', 'e2cf9f', '', JAUNE, .55], ['Butterscotch', 'd9a154', '', JAUNE, .6],
  ['Shoreline Gold', 'b79d6c', 'Une Pontiac de 1959.', JAUNE, 0, 1], ['Graffiti Yellow', 'efcf3e', '', JAUNE], ['Capri Orange', 'e2632c', '', ROUGE], ['Tahitian Coral', 'ee8468', '', ROUGE],
  ['Fiesta Red', 'd23c2c', 'Une Ford Thunderbird de 1956.', ROUGE], ['Candy Apple Red', '9c1a20', '', ROUGE, 0, 1], ['Burgundy Mist', '94707a', 'Une Oldsmobile de 1959.', ROUGE, 0, 1],
  ['Coral Pink', 'f0a596', '', ROUGE], ['Shell Pink', 'f1c4b3', 'Une DeSoto de 1956.', ROUGE], ['Surf Green', 'a9d6bf', 'Une Chevrolet de 1957.', VERT], ['Seafoam Green', '8dbb9f', 'Une Buick de 1956.', VERT],
  ['Sherwood Green', '2c5a49', 'Une Mercury de 1957.', VERT, 0, 1], ['Teal Green', '15666b', '', VERT, 0, 1], ['Sonic Blue', 'a8d0db', 'Une Cadillac de 1956.', BLEU], ['Daphne Blue', '7fb9d2', 'Une Cadillac de 1958.', BLEU],
  ['Cerulean Blue', '4f9ac4', '', BLEU], ['Lake Placid Blue', '2f6f9f', 'Une Cadillac de 1958.', BLEU, 0, 1], ['Jet Black', '17191b', '', NOIR]
].map(t => ({ nom: t[0], hex: t[1], auto: t[2], dit: t[3], voile: t[4] || 0, metal: t[5] || 0 }));

/* la même formule que dans la laque : le vernis jaunit, la couleur passe un peu */
RAG.vieillit = function (lin, a) {
  const g = lin[0] * .3 + lin[1] * .5 + lin[2] * .2, k = a * .5, j = Math.min(1, .85 * a), v = [.90, .825, .50];
  return lin.map((c, i) => (c + ((g + (c - g) * .82) * 1.05 - c) * k) * (1 + (v[i] - 1) * j));
};
RAG.lum = l => .2126 * l[0] + .7152 * l[1] + .0722 * l[2];
RAG.css = l => 'rgb(' + RAG.srgb(l).join(',') + ')';
})();
