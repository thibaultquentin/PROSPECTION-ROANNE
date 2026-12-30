// Les tarifs : le ballon se coiffe selon la prestation, le tableau d'affichage donne le temps de jeu et le prix.
import { $, calme, guette } from "./outils.js";
import { adresse } from "./fichiers.js";

const SOUS = { courte: 1, milongue: 1, longue: 1, serviette: 1 };   // ce qui se pose par le bas
// Des chiffres de sept diodes sur cinq, comme au bord du terrain.
const GLYPHES = { 0: "01110100011000110001100011000101110", 1: "00100011000010000100001000010001110", 2: "01110100010000100110010001000011111", 3: "01110100010000100110000011000101110", 4: "00010001100101010010111110001000010", 5: "11111100001111000001000011000101110", 6: "00110010001000011110100011000101110", 7: "11111000010001000100010000100001000", 8: "01110100011000101110100011000101110", 9: "01110100011000101111000010001001100", "€": "00111010001111001000111100100000111", ":": "0011000110000" };

export function tarifs() {
  const portrait = $("portrait"), tetes = $("tetes"), listes = $("listes"), toile = $("diodes"), boutons = [...listes.querySelectorAll("button")], couches = {}, A = { min: 0, prix: 0, raf: 0 };

  // ---------- le tableau d'affichage ----------
  function affiche(min, prix) {
    // Une ligne d'habitude ; deux quand le tableau est presque carré (tablette) : le temps, et le prix dessous.
    const c = toile.getContext("2d"), W = toile.width, H = toile.height, deux = H > W / 2, pas = deux ? Math.min(W / 30, H / 20) : W / 47, r = pas * .39, x0 = deux ? (W - 28 * pas) / 2 : 0, y0 = (H - (deux ? 16 : 7) * pas) / 2; c.fillStyle = "#050404"; c.fillRect(0, 0, W, H);
    const rond = (x, y, on) => { c.fillStyle = on ? "#ff8a2a" : "#1d1714"; c.beginPath(); c.arc(x0 + x * pas, y0 + y * pas, r, 0, 7); c.fill(); };
    const pose = (g, colonne, eteint, bas = 0) => { for (let i = 0; i < 35; i++) rond(colonne + i % 5 + .5, bas + (i / 5 | 0) + .5, !eteint && g[i] === "1"); };
    const m = String(min).padStart(2, " "), p = String(prix).padStart(2, " "), [x, bas] = deux ? [9.5, 9] : [29, 0];
    pose(GLYPHES[m[0]] || "", 1.5, m[0] === " "); pose(GLYPHES[m[1]], 7.5); for (const y of [2, 4]) rond(14, y + .5, true); pose(GLYPHES[0], 15.5); pose(GLYPHES[0], 21.5);
    pose(GLYPHES[p[0]] || "", x, p[0] === " ", bas); pose(GLYPHES[p[1]], x + 6, false, bas); pose(GLYPHES["€"], x + 12, false, bas);
  }
  function compte(min, prix) {
    toile.setAttribute("aria-label", `${min} minutes, ${prix} euros`); cancelAnimationFrame(A.raf); const a = { ...A }, t0 = performance.now(), duree = calme ? 0 : 420;
    const va = t => { const f = duree ? Math.min(1, (t - t0) / duree) : 1, e = 1 - (1 - f) ** 3; A.min = Math.round(a.min + (min - a.min) * e); A.prix = Math.round(a.prix + (prix - a.prix) * e); affiche(A.min, A.prix); if (f < 1) A.raf = requestAnimationFrame(va); };
    va(t0);
  }

  // ---------- la coiffure ----------
  function couche(nom) {
    if (couches[nom]) return couches[nom]; const i = new Image(); i.alt = ""; i.decoding = "async"; i.className = "poil" + (SOUS[nom] ? " dessous" : ""); i.src = adresse(`tete-${nom}.webp`); couches[nom] = i;
    // Les barbes passent sous les coupes, la serviette par-dessus tout.
    i.style.zIndex = nom === "serviette" ? 3 : SOUS[nom] ? 1 : 2; tetes.append(i); return i;
  }
  let voulu = null;
  async function choisis(b) {
    if (b === voulu) return; voulu = b; for (const x of boutons) x.setAttribute("aria-pressed", x === b); compte(+b.dataset.min, +b.dataset.prix);
    const noms = b.dataset.coiffe.split(" ").filter(n => n !== "vapeur"), I = noms.map(couche); await Promise.all(I.map(i => i.decode().catch(() => 0))); if (b !== voulu) return;
    for (const n in couches) couches[n].classList.toggle("mis", noms.includes(n)); portrait.classList.toggle("enfant", "petit" in b.dataset); portrait.classList.toggle("fume", b.dataset.coiffe.includes("vapeur"));
  }
  for (const b of boutons) { b.addEventListener("click", () => { touche = performance.now(); choisis(b); }); b.addEventListener("focus", () => { if (b.matches(":focus-visible")) choisis(b); }); }
  if (matchMedia("(hover: hover)").matches) listes.addEventListener("pointerover", e => { const b = e.target.closest("button"); if (b) choisis(b); });

  // Au téléphone, la ligne que l'on est en train de lire se choisit toute seule.
  let touche = 0, raf = 0; const debout = matchMedia("(max-aspect-ratio: 23/20)"), lit = () => {
    raf = 0; if (!debout.matches || performance.now() - touche < 700) return; const e = document.querySelector(".vitrine"), v = e.getBoundingClientRect(); if (v.top > parseFloat(getComputedStyle(e).top) + 4 || listes.getBoundingClientRect().bottom < v.bottom) return;
    const y = v.bottom + (innerHeight - v.bottom) * .38; let m = 1e9, q = null; for (const b of boutons) { const r = b.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - y); if (d < m) { m = d; q = b; } } if (q) choisis(q);
  };
  addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(lit); }, { passive: true });

  const taille = () => { const d = Math.min(devicePixelRatio || 1, 2.5), l = Math.round(toile.clientWidth * d), h = getComputedStyle(toile).getPropertyValue("--lignes").trim() === "2" ? Math.round(toile.clientHeight * d) : Math.round(l * 260 / 1200); if (l && (Math.abs(l - toile.width) > 2 || Math.abs(h - toile.height) > 2)) { toile.width = l; toile.height = h; } affiche(A.min || 40, A.prix || 35); };
  addEventListener("resize", taille); taille();
  // Les coiffures se chargent quand on approche.
  const o = guette($("tarifs"), e => { if (!e.some(x => x.isIntersecting)) return; o.disconnect(); choisis(boutons.find(b => b.getAttribute("aria-pressed") === "true")); const reste = ["courte", "taper", "milongue", "coupe", "rasoir", "longue", "mousse", "serviette"]; (function un() { const n = reste.shift(); if (n) couche(n).decode().catch(() => 0).then(un); })(); }, { rootMargin: "120%" });
  window.__scene = Object.assign(window.__scene || {}, { choisis, boutons });
}
