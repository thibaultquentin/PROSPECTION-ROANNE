// L'arrivée : la touffe tombe, la tête est un ballon. Ensuite le ballon vit (il suit la souris), et la descente plonge dans le croisement de ses rainures.
import { Plateau, film } from "./plateau.js";
import { $, borne, calme, doux, vite } from "./outils.js";
import { adresse } from "./fichiers.js";

const html = document.documentElement;

export async function accueil() {
  const section = $("haut"), fixe = $("fixe"), papier = $("papier"), bas = $("bas"), nuit = $("nuit"), repere = $("repere");
  const S = new Plateau({ fixe, repere, toile: $("toile"), cadre: [-4.3, -2.5, 8.6, 5.9], cadreOmbre: [-8, -5.2, 16, 9.6], noms: { diffus: "atelier-diffus.webp", reflet: "atelier-reflet.webp", cache: "atelier-cache.webp", cape: "cape.webp", ombre: "ombre-ensemble.webp" } });
  const E = { but: 0, vise: [0, 0], etat: "attente", raf: 0, t: 0, prise: null, elan: null };
  let v = null;

  const mesure = () => { const h = section.offsetHeight - fixe.offsetHeight; E.but = h > 40 ? borne((scrollY - section.offsetTop) / h) : 0; if (Math.abs(E.but - S.p) > .5) { S.p = E.but; S.sale = true; } if (S.sale || Math.abs(E.but - S.p) > 1e-5) demande(); };
  const place = () => {
    const q = S.dessine() || S.plan(S.vue(), 3.4), debout = getComputedStyle(bas).getPropertyValue("--debout").trim() === "1";
    papier.style.transform = S.p > 0 ? `translate(${q.x.toFixed(2)}px,${q.y.toFixed(2)}px) scale(${q.k.toFixed(4)})` : "";
    papier.style.visibility = q.k > 7 ? "hidden" : "";
    bas.style.transform = S.p > 0 ? debout ? `translateY(${(borne(S.p * 5) * 101).toFixed(2)}%)` : `translate(${(q.x - bas.offsetLeft * (1 - q.k)).toFixed(2)}px,${(q.y - bas.offsetTop * (1 - q.k)).toFixed(2)}px) scale(${q.k.toFixed(4)})` : "";
    bas.style.visibility = S.p > .3 ? "hidden" : ""; repere.style.visibility = S.p > .02 ? "hidden" : "";
    const n = doux((S.p - .78) / .17); nuit.style.opacity = n.toFixed(3); nuit.style.transform = `scale(${(.8 + .2 * doux((S.p - .7) / .3)).toFixed(4)})`;   // on continue d'approcher, puis le sol prend sa place
  };
  const demande = () => { if (!E.raf) E.raf = requestAnimationFrame(boucle); };
  function boucle(t) {
    E.raf = 0; const dt = Math.min(64, t - (E.t || t)); E.t = t; let encore = false;
    // La descente est suivie de près, avec un léger amorti qui gomme les crans de la molette.
    const e = E.but - S.p; if (Math.abs(e) > 1e-5) { S.p = Math.abs(e) < 2e-4 ? E.but : S.p + e * (1 - Math.exp(-dt / 55)); S.sale = encore = true; }
    const libre = 1 - doux(S.p * 5); for (const i of E.prise || E.elan ? [1] : [0, 1]) { const d = E.vise[i] * libre - S.tour[i]; if (Math.abs(d) > 2e-4) { S.tour[i] += d * (1 - Math.exp(-dt / 170)); S.sale = encore = true; } }
    if (E.elan) {   // un ressort sans rebond : il part à la vitesse du doigt et s'arrête la même face devant
      const L = E.elan, n = Math.ceil(dt / 6), k = S.p > 0 ? 12 : L.k; for (let i = 0; i < n; i++) { L.w += (k * k * (L.face - S.tour[0]) - 2 * k * L.w) * dt / n / 1000; S.tour[0] += L.w * dt / n / 1000; }
      if (Math.abs(L.face - S.tour[0]) < 1e-3 && Math.abs(L.w) < .01) { S.tour[0] -= L.face; E.elan = null; } S.sale = encore = true;
    }
    if (E.etat === "film") { encore = true; if (v.ended || v.currentTime >= v.duration - .02) { E.etat = "fondu"; E.debut = t; } }
    if (E.etat === "fondu") { S.mele = 1 - doux((t - E.debut) / 280); S.sale = true; if (S.mele <= 0) { E.etat = "pose"; v.pause(); } else encore = true; }
    if (S.sale && S.p < 1.0001) place();
    if (encore) demande(); else E.t = 0;
  }
  const recoit = () => { if (E.etat === "film" || E.etat === "depart") { S.recoit(v); demande(); } if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(recoit); };
  const pose = () => { S.mele = 0; E.etat = "pose"; place(); html.classList.add("la", "arrivee"); };
  async function joue() {
    E.etat = "depart"; S.mele = 1; v.currentTime = 0; S.recoit(v); place(); html.classList.add("la");
    try { await v.play(); } catch (e) { return pose(); }
    E.etat = "film"; html.classList.add("arrivee"); demande();
    if (!v.requestVideoFrameCallback) (function suit() { if (E.etat === "film") { S.recoit(v); demande(); requestAnimationFrame(suit); } })();
  }

  addEventListener("scroll", mesure, { passive: true });
  await S.prepare(); mesure(); S.p = E.but;
  // L'image fixe de la fin est dessinée une fois, cachée : rien à préparer au moment du raccord.
  S.mele = 0; S.dessine();
  if (calme || vite || S.p > .15) pose();
  else {
    const trop = new Promise(ok => setTimeout(ok, Math.max(900, 5200 - performance.now()), null));
    v = await Promise.race([film("arrivee").catch(() => null), trop]);
    if (v && document.hidden) await new Promise(ok => document.addEventListener("visibilitychange", ok, { once: true }));   // ouverte dans un onglet caché : on l'attend
    if (!v || S.p > .15) pose(); else { recoit(); S.dessine(); await joue(); }
  }
  let l = innerWidth, h = innerHeight; addEventListener("resize", () => { if (innerWidth === l && Math.abs(innerHeight - h) < 130 && matchMedia("(pointer: coarse)").matches) return; l = innerWidth; h = innerHeight; S.taille(); mesure(); place(); });
  S.perte = () => { if (E.etat !== "pose") { E.etat = "pose"; if (v) v.pause(); } $("scene").src = adresse("ensemble.webp"); $("ombre").src = adresse("ombre-ensemble.webp"); };
  S.retour = () => { S.mele = 0; mesure(); place(); };
  if (matchMedia("(hover: hover)").matches && !calme) {
    addEventListener("pointermove", e => { if (S.p > .4) return; E.vise = [-(e.clientX - S.cx) / S.W * .5, borne((e.clientY - S.cy) / S.H, -.5, .5) * .22]; demande(); }, { passive: true });
    html.addEventListener("pointerleave", () => { E.vise = [0, 0]; demande(); });
  }
  // On peut aussi lancer le ballon, au doigt ou à la souris : il tourne sur lui-même.
  repere.addEventListener("pointerdown", e => { E.glisse = false; if (E.etat !== "pose" || calme || !S.P || S.perdu || S.p > .02) return; E.elan = null; E.prise = { x: e.clientX, de: S.tour[0], suite: [[e.timeStamp, S.tour[0]]] }; try { repere.setPointerCapture(e.pointerId); } catch (x) {} });
  repere.addEventListener("pointermove", e => {
    const P = E.prise; if (!P) return; const a = (e.clientX - P.x) / S.R; if (Math.abs(a) > .06) E.glisse = true; if (!E.glisse) return;
    S.tour[0] = P.de + a; P.suite.push([e.timeStamp, S.tour[0]]); while (P.suite.length > 2 && e.timeStamp - P.suite[0][0] > 90) P.suite.shift(); S.sale = true; demande();
  });
  for (const n of ["pointerup", "pointercancel"]) repere.addEventListener(n, e => {
    const P = E.prise; if (!P) return; E.prise = null; const [t0, a0] = P.suite[0], [t1, a1] = P.suite[P.suite.length - 1], tour = 2 * Math.PI, w = e.timeStamp - t1 < 60 && t1 > t0 ? borne((a1 - a0) / (t1 - t0) * 1000, -26, 26) : 0;
    const face = Math.round((S.tour[0] + w * .75) / tour) * tour, d = face - S.tour[0]; E.elan = { face, w, k: w * d > 0 ? borne(w / d, 1.3, 6) : 5 }; demande();
  });
  repere.addEventListener("click", async e => { if (E.etat !== "pose" || calme || E.glisse && e.detail) return; if (!v) { v = await film("arrivee").catch(() => null); if (!v) return; recoit(); } joue(); });
  window.__scene = Object.assign(window.__scene || {}, { accueil: S, E, place, get film() { return v; } });
}
