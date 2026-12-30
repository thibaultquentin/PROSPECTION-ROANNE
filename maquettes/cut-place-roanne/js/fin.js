// La fin : même plateau qu'à l'arrivée. La cape s'envole, et dessous c'était une coupe.
import { Plateau, film } from "./plateau.js";
import { $, calme, doux, guette, vite } from "./outils.js";
import { adresse } from "./fichiers.js";

export async function fin() {
  const section = $("fin"), fixe = $("estrade"), repere = $("repere-fin"), E = { etat: "loin", raf: 0 }; let S = null, v = null;
  if (calme) { section.classList.add("nue"); return; }

  const place = () => S.dessine(), debout = matchMedia("(max-aspect-ratio: 87/100)");
  // Au téléphone, l'écran monte bien plus haut que la coupe : un film au cadre plus grand, sinon la cape serait coupée net au milieu du titre.
  async function charge() { E.debout = debout.matches; const f = await film(E.debout ? "fin-debout" : "fin"); if (v) v.pause(); v = f; S.cadreFilm = E.debout ? [-5.2, -6.3, 10.4, 11.05] : S.cadre; }
  function boucle(t) {
    E.raf = 0; let encore = false;
    if (E.etat === "film") { encore = true; section.classList.toggle("nue", v.currentTime > .62); if (v.ended || v.currentTime >= v.duration - .02) { E.etat = "fondu"; E.debut = t; } }
    if (E.etat === "fondu") { S.mele = 1 - doux((t - E.debut) / 240); S.sale = true; if (S.mele <= 0) { E.etat = "pose"; v.pause(); } else encore = true; }
    if (S.sale) place(); if (encore) demande();
  }
  const demande = () => { if (!E.raf) E.raf = requestAnimationFrame(boucle); };
  const recoit = () => { if (E.etat === "film" || E.etat === "pret") { S.recoit(v); demande(); } if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(recoit); };
  async function joue() {
    if (E.etat !== "pret" && E.etat !== "pose") return; const de = E.etat; E.etat = "film";
    // L'écran a été tourné depuis : on prend l'autre film.
    if (E.debout !== debout.matches) { E.etat = de; await charge().catch(() => 0); if (E.etat !== de) return; E.etat = "film"; recoit(); }
    S.mele = 1; section.classList.remove("nue"); v.currentTime = 0;
    try { await v.play(); } catch (e) { S.mele = 0; E.etat = "pose"; section.classList.add("nue"); place(); return; }
    demande(); if (!v.requestVideoFrameCallback) (function suit() { if (E.etat === "film") { S.recoit(v); demande(); requestAnimationFrame(suit); } })();
  }
  async function prepare() {
    E.etat = "charge"; S = new Plateau({ fixe, repere, toile: $("toile-fin"), cadre: [-4.3, -2.5, 8.6, 7.25], cadreOmbre: [-8, -5.2, 16, 9.6], sol: 3.96, noms: { cape: "fin.webp", ombre: "ombre-fin.webp" } });
    await Promise.all([S.prepare(), charge()]); S.mele = 0; S.dessine(); S.recoit(v);
    S.perte = () => { E.etat = "pose"; v.pause(); $("scene-fin").src = adresse("fin.webp"); $("ombre-fin").src = adresse("ombre-fin.webp"); section.classList.add("nue"); };
    S.retour = () => { S.mele = 0; place(); };
    if (vite) { section.classList.add("la", "nue"); E.etat = "pose"; return; }
    S.mele = 1; recoit(); S.dessine(); section.classList.add("la"); E.etat = "pret"; if (E.vue) joue();
  }
  // On prépare en approchant ; la cape part quand la scène est bien en vue.
  const loin = guette(section, e => { if (!e.some(x => x.isIntersecting)) return; loin.disconnect(); prepare().catch(x => { console.warn(x); $("scene-fin").src = adresse("fin.webp"); $("ombre-fin").src = adresse("ombre-fin.webp"); section.classList.add("nue"); }); }, { rootMargin: "150%" });
  guette(repere, e => { E.vue = e[e.length - 1].isIntersecting; if (E.vue && E.etat === "pret") setTimeout(() => { if (E.vue) joue(); }, 260); }, { threshold: .95, rootMargin: "0px 0px -42% 0px" });
  repere.addEventListener("click", joue);
  let l = innerWidth, h = innerHeight; addEventListener("resize", () => { if (!S || !S.P || innerWidth === l && Math.abs(innerHeight - h) < 130 && matchMedia("(pointer: coarse)").matches) return; l = innerWidth; h = innerHeight; S.taille(); place(); });
  Object.assign(E, { joue, plateau: () => S, film: () => v }); window.__scene = Object.assign(window.__scene || {}, { fin: E });
}
