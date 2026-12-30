// Petits outils communs à toutes les parties de la page.
export const $ = i => document.getElementById(i);
export const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const doux = x => { x = borne(x); return x * x * (3 - 2 * x); };
export const calme = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const vite = !!window.__vite;   // les essais passent les deux films

// Prévient quand un élément entre à l'écran ou en sort. Dans un cadre (page d'aperçu), la marge n'est respectée que si la racine est le document.
export function guette(e, suite, options = {}) {
  let o; try { o = new IntersectionObserver(suite, { root: document, ...options }); } catch (x) { o = new IntersectionObserver(suite, options); }
  o.observe(e); return o;
}

// Où en est le défilement dans une partie plus haute que l'écran (0 en haut, 1 en bas), avec un léger amorti qui gomme les crans de la molette.
export function suivi(section, colle, dessine) {
  const E = { but: 0, p: -1, raf: 0, t: 0 };
  const boucle = t => {
    E.raf = 0; const dt = Math.min(64, t - (E.t || t)), e = E.but - E.p; E.t = t;
    E.p = Math.abs(e) < 4e-4 ? E.but : E.p + e * (1 - Math.exp(-dt / 70)); dessine(E.p);
    if (E.p !== E.but) E.raf = requestAnimationFrame(boucle); else E.t = 0;
  };
  E.mesure = () => {
    const r = section.getBoundingClientRect(), h = r.height - colle.offsetHeight; E.but = h > 40 ? borne(-r.top / h) : 1;
    // Loin de l'écran, on se place sans animer.
    if (E.p < 0 || r.bottom < -200 || r.top > innerHeight + 200) { if (E.p !== E.but) dessine(E.p = E.but); return; }
    if (E.p !== E.but && !E.raf) E.raf = requestAnimationFrame(boucle);
  };
  addEventListener("scroll", E.mesure, { passive: true }); E.mesure(); return E;
}
