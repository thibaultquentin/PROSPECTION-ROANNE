// « Toutes les tailles. » : le titre est posé sur trois têtes. On pompe les fauteuils et il se remet d'aplomb.
import { $, borne, doux, suivi } from "./outils.js";

// En rayons du grand ballon. haut, bas : hauteur du client sur son siège ; tete : centre du ballon au-dessus de ce repère ; de, a : quand on pompe (0 à 1).
const CLIENTS = [
  { bas: 6.50, haut: 6.90, tete: 0, r: 1, coups: 1, de: .50, a: .60 },
  { bas: 4.98, haut: 6.7625, tete: .2195, r: .918, coups: 5, de: .10, a: .72 },
  { bas: 4.02, haut: 6.94, tete: .2177, r: .742, coups: 9, de: .04, a: .90 },
];

export function tailles() {
  const section = $("monte"), colle = $("colle"), poutre = $("poutre"), sieges = [...section.querySelectorAll(".siege")], M = {};

  function mesure() {
    const l = $("fauteuils").offsetWidth; M.u = sieges[0].querySelector(".client").offsetWidth / 4.9; M.x = sieges.map(s => s.offsetLeft / M.u);
    // Le pied des lettres de la dernière ligne, là où le titre touche les têtes. Sur un écran étroit, les fauteuils descendent moins : la pente resterait trop raide.
    const t = parseFloat(getComputedStyle(poutre).fontSize), rang = getComputedStyle(poutre).getPropertyValue("--rang").trim() === "1"; M.course = rang ? .66 : 1;
    poutre.style.transformOrigin = `${sieges[0].offsetLeft}px ${(t * (rang ? 1.557 : .782)).toFixed(2)}px`; M.l = l;
  }
  function dessine(p) {
    const Y = CLIENTS.map((c, i) => {
      const t = borne((p - c.de) / (c.a - c.de)) * c.coups, k = Math.min(c.coups, Math.floor(t)), f = t - k, monte = k >= c.coups ? 1 : (k + doux((f - .2) / .5)) / c.coups;
      return { h: c.haut - (c.haut - c.bas) * M.course * (1 - monte), pied: k >= c.coups ? 0 : 13 * doux(f / .45) * (1 - doux((f - .62) / .38)) };
    });
    // La droite qui repose sur la grande et la petite tête : elle touche les deux ballons.
    const [a, m, b] = CLIENTS, ya = Y[0].h + a.tete, yb = Y[2].h + b.tete, dx = M.x[2] - M.x[0], dy = yb - ya, pente = Math.atan2(dy, dx) - Math.asin((a.r - b.r) / Math.hypot(dx, dy));
    const X = -Math.sin(pente) * a.r, Z = ya + Math.cos(pente) * a.r - Math.tan(pente) * X;   // hauteur de la droite au-dessus du grand
    // Celle du milieu ne dépasse jamais la droite : elle attend dessous, ou elle la touche.
    const xm = M.x[1] - M.x[0], limite = Z + Math.tan(pente) * xm - m.r / Math.cos(pente) - m.tete; Y[1].h = Math.min(Y[1].h, limite);
    sieges.forEach((s, i) => { s.style.setProperty("--h", Y[i].h.toFixed(4)); s.style.setProperty("--pied", Y[i].pied.toFixed(2)); });
    poutre.style.transform = `translateY(${((7.9 - Z) * M.u).toFixed(2)}px) rotate(${(-pente * 180 / Math.PI).toFixed(3)}deg)`;
  }
  mesure(); const E = suivi(section, colle, dessine);
  addEventListener("resize", () => { mesure(); E.mesure(); dessine(E.p); });
  window.__scene = Object.assign(window.__scene || {}, { tailles: E, dessineTailles: dessine });
}
