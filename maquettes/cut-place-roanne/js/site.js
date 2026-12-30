import { accueil } from "./accueil.js";
import { parcours } from "./parcours.js";
import { tailles } from "./tailles.js";
import { tarifs } from "./tarifs.js";
import { fin } from "./fin.js";
import { $, guette } from "./outils.js";
import { adresse } from "./fichiers.js";

const html = document.documentElement, tete = $("tete");

// L'en-tête s'efface quand on descend et revient dès qu'on remonte, à la couleur de ce qu'il recouvre.
{
  const S = [...document.querySelectorAll("[data-ton]")], clair = { nuit: 1, noir: 1 }; let y0 = scrollY, cumul = 0;
  const suit = () => {
    const y = scrollY, d = y - y0; y0 = y; cumul = d * cumul < 0 ? d : cumul + d;
    if (y < 40 || cumul < -24) tete.classList.remove("cache"); else if (cumul > 30) tete.classList.add("cache");
    const h = 34; let s = S[0]; for (const e of S) { const r = e.getBoundingClientRect(); if (r.top <= h && r.bottom > h) s = e; }
    // Au fond de la rainure du ballon, l'accueil est déjà dans la nuit.
    const ton = s.id === "haut" && window.__scene && window.__scene.accueil && window.__scene.accueil.p > .72 ? "nuit" : s.dataset.ton;
    tete.classList.toggle("haute", y < 40); tete.classList.toggle("clair", !!clair[ton]); tete.dataset.ton = ton;
  };
  addEventListener("scroll", suit, { passive: true }); suit();
}

// Le menu des petits écrans.
{
  const b = tete.querySelector(".ouvre"), ferme = () => { tete.classList.remove("ouverte"); b.setAttribute("aria-expanded", "false"); b.textContent = "Menu"; html.style.overflow = ""; };
  b.addEventListener("click", () => { if (tete.classList.contains("ouverte")) return ferme(); tete.classList.add("ouverte"); b.setAttribute("aria-expanded", "true"); b.textContent = "Fermer"; html.style.overflow = "hidden"; });
  tete.addEventListener("click", e => { if (e.target.closest("a")) ferme(); }); addEventListener("keydown", e => { if (e.key === "Escape") ferme(); });
  matchMedia("(min-width: 901px)").addEventListener("change", ferme);
}

// Les mots peints dehors s'usent dès que l'image de l'usure est là (en un seul fichier, elle est déjà dans la page).
if (window.FICHIERS) html.classList.add("use"); else { const i = new Image(); i.src = adresse("usure.webp"); i.decode().catch(() => 0).then(() => html.classList.add("use")); }

window.__pret = true;
const essaie = f => { try { const r = f(); if (r && r.catch) r.catch(e => console.warn(e)); } catch (e) { console.warn(e); } };
essaie(tailles); essaie(tarifs);
{ const t = $("tactique"); guette(t, e => { if (e.some(x => x.isIntersecting)) t.classList.add("vu"); }, { threshold: .45 }); }
accueil().catch(e => { console.warn(e); window.__secours(); }).then(() => { essaie(parcours); essaie(fin); });
