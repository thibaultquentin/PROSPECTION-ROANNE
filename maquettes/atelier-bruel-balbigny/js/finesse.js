// La finesse de la toile suit l'appareil. Elle ne se juge que sur des images d'un mouvement, dessinées coup sur coup :
// au repos la page se dessine exprès moins souvent, et compter ces attentes ferait passer tout le monde pour un appareil lent.
//   trop lent           : un cran de moins, gardé seulement si l'appareil en devient vraiment plus rapide. Un téléphone en économie
//                         d'énergie reste à trente images par seconde quoi qu'on fasse : après deux crans pour rien, on remonte ;
//   de nouveau à l'aise : un cran de plus, jusqu'à ce que l'un d'eux se révèle de trop.
const BAS = .5, CRAN = .8, APRES = 4, IMAGES = 20;                    // après un changement, quatre images ne comptent pas ; les vingt suivantes votent

export function reglage() {
  let ratio = 1, attendre = APRES, durees = [], lourdes = 0, crans = 0, sur = 1, reference = 0, cadence = 0, calmes = 0, monte = false, peut = true;
  const poser = r => { ratio = r; attendre = APRES; durees = []; return true; };
  return {
    get ratio() { return ratio; },
    // la durée d'une image, en secondes ; rend vrai quand la toile doit changer de taille. presse : quatre images de suite à moins de dix par seconde suffisent
    image(dt, presse) {
      lourdes = presse && dt > .1 ? lourdes + 1 : 0; if (lourdes > 3 && ratio > BAS) { crans = 0; return poser(BAS); }
      if (attendre > 0) { attendre--; return false; }
      if (durees.push(dt) < IMAGES) return false;
      const m = durees.sort((a, b) => a - b)[IMAGES / 2]; durees = [];
      if (crans && m < reference * .85) crans = 0;
      if (crans > 1 || crans && ratio <= BAS) { crans = 0; cadence = reference; return poser(sur); }
      if (m > Math.max(.026, cadence * 1.25)) {
        calmes = 0; if (monte) monte = peut = false; if (ratio <= BAS) return false;
        if (!crans++) { sur = ratio; reference = m; } return poser(Math.max(BAS, ratio * CRAN));
      }
      monte = false; if (ratio === 1 || !peut || m > Math.max(.019, cadence * 1.1) || ++calmes < 3) return false;
      calmes = 0; monte = true; return poser(Math.min(1, ratio / CRAN));
    }
  };
}
