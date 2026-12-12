// Vignettes de la galerie du tableau de bord.
// Rend chaque maquette (maquettes/*.html) en 480 × 300, range les vignettes par planches WebP de 5 × 4 cases
// et écrit index.json (nom, métier, ville, famille, date d'ajout, case). Ne rend que les maquettes nouvelles
// ou modifiées : les planches déjà faites ne bougent pas, les nouvelles maquettes remplissent la suite.
//
// Lancé par .github/workflows/galerie-vignettes.yml, qui range le résultat dans la branche « galerie-vignettes ».
// À la main, depuis la racine du dépôt :
//   (cd galerie/outils && npm install && npx playwright install chromium)
//   SORTIE=/tmp/galerie node galerie/outils/vignettes.mjs
// Variables : SORTIE (dossier du résultat, défaut galerie/sortie), MAX (essai sur N maquettes),
// EN_MEME_TEMPS (pages rendues en parallèle, défaut 4), CHROMIUM (chemin d'un Chromium déjà installé).
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const RACINE = process.cwd();
const SOURCE = "maquettes";
const SORTIE = path.resolve(process.env.SORTIE || "galerie/sortie");
const L = 480, H = 300, COLS = 5, LIGNES = 4, PAR = COLS * LIGNES;
const MAX = Number(process.env.MAX) || Infinity;
const EN_MEME_TEMPS = Number(process.env.EN_MEME_TEMPS) || 4;
const ESSAIS_MAX = 3;

const lireJson = (f) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
const empreinte = (b) => crypto.createHash("sha1").update(b).digest("hex").slice(0, 12);
const sansAccents = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
const norm = (s) => sansAccents(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const nomPlanche = (n) => `p${String(n + 1).padStart(3, "0")}.webp`;

// ---------- Inventaire ----------
function datesAjout() {
  const dates = {};
  try {
    const sortie = execFileSync("git", ["log", "--diff-filter=A", "--no-renames", "--format=@@%cI", "--name-only", "--", `${SOURCE}/*.html`],
      { encoding: "utf8", maxBuffer: 256 << 20 });
    let d = null;
    for (const l of sortie.split("\n")) {
      if (l.startsWith("@@")) d = l.slice(2);
      // Du plus récent au plus ancien : la dernière valeur lue est le premier ajout.
      else if (l.startsWith(`${SOURCE}/`) && l.endsWith(".html") && !l.slice(SOURCE.length + 1).includes("/")) dates[l.slice(SOURCE.length + 1, -5)] = d;
    }
  } catch (e) { console.warn("Dates d'ajout illisibles :", e.message); }
  return dates;
}

function lireTitre(html) {
  const m = html.match(/<title>([\s\S]*?)<\/title>/i);
  if (!m) return "";
  return m[1]
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, "\"").replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/\s+/g, " ").trim();
}

function couperTitre(titre, slug) {
  let parts = titre.split(/\s+[—–]\s+|\s+-\s+(?=[A-ZÀ-Ý])/);
  if (parts.length < 2) parts = titre.split(/\s+\|\s+/);
  const nom = (parts[0] || "").trim() || slug;
  const metier = (parts.slice(1).join(" — ").split(/\s+\|\s+/)[0] || "").trim();
  return { nom, metier };
}

// Familles de métiers (à égalité de position, la première de la liste l'emporte).
const FAMILLES = [
  ["Restaurants et cafés", /\b(restaurants?|restauration|brasserie|pizzeria|pizzas?|bistrots?|creperie|snack|burgers?|kebab|cafe|bars?|salon de the|guinguette|traiteurs?|food ?truck|poke|bowls?|cantine|rotisserie|friterie|sushis?)\b/],
  ["Commerces de bouche", /\b(boulang\w*|patiss\w*|boucher\w*|charcut\w*|fromag\w*|epicer\w*|chocolat\w*|confiser\w*|confitur\w*|primeur|caviste|cave|torrefa\w*|glacier|glaces|miel\w*|apicult\w*|magasin de producteurs|escargots?|helicicult\w*|champignons?|truites?|piscicult\w*|distiller\w*|gin|liqueurs?|cakes?|biscui\w*|fruits|legumes|bio livres|volailles?|oeufs|produits fermiers|poissonn\w*|viandes?|farines?|huiles?|huilerie|tisanes?|brioches?|pralines?|safran|pommes de terre|myrtilles|fournitures pour metiers de bouche)\b/],
  ["Vins et terroir", /\b(vins?|vignerons?|viticult\w*|producteurs?|elevage|maraich\w*|brasserie artisanale|bieres?)\b/],
  ["Hébergement et tourisme", /\b(hotels?|gites?|chambres? d hotes?|maison d hotes|table d hotes|camping|hebergement|location saisonniere|chateau|tourisme|insolite|cabanes?|eco lieu|seminaires?|croisieres?|chambres?|jacuzzi|musee)\b/],
  ["Beauté et bien-être", /\b(coiff\w*|barbier|esthetique|estheticienne|beaute|onglerie|ongles|massages?|spa|sophrolog\w*|hypno\w*|naturopath\w*|reflexolog\w*|bien etre|tatou\w*|maquill\w*|institut|shiatsu|bain de foret|magnetis\w*)\b/],
  ["Santé", /\b(kine\w*|osteopath\w*|infirmi\w*|dentiste|orthodont\w*|podolog\w*|psycholog\w*|medecin|cabinet medical|pharmac\w*|opticien|audioprothes\w*|veterinaire|dieteticien\w*|orthophon\w*|prothes\w*|orthoped\w*)\b/],
  ["Auto, moto et vélo", /\b((?<!portes? de )garages?|garagiste|automobiles?|auto|carross\w*|mecanique auto|motos?|motoculture|pneu\w*|controle technique|depannage auto|auto ecole|ecole de conduite|conduite|permis b|poids lourds|voitures?|vehicules neufs|velos?|vae|cycles?|trottinettes?|quads?|occasions|bateaux)\b/],
  ["Bâtiment et travaux", /\b(macon\w*|menuis\w*|plomb\w*|electric\w*|chauffag\w*|couvreur|couverture|toitures?|charpent\w*|carrel\w*|peintre|peinture|platr\w*|isolation|terrass\w*|travaux publics|tp|facad\w*|plaquiste|gros oeuvre|genie civil|constructeurs? de maisons|serrur\w*|metall\w*|ferronn\w*|vitrer\w*|vitrage\w*|vitrier|renovation|construction|batiment|btp|zinguerie|etancheite|climatisation|pompes? a chaleur|photovoltaique|solaires?|cuisines?|cuisiniste|agencement|salles? de bains?|douche|parquet|sols|demolition|assainissement|fenetres|volets|portails?|stores|piscin\w*|chalets?|ossature bois|architecte|architecture|bureau d etudes|geometre|diagnostic\w*|poeles?|chemine\w*|ramon\w*|forages?|geothermie|granules|beton|fioul|marbr\w*|revetements?|moquette|resine|aspiration centralisee|audit energetique|dpe|verandas?|pergolas?|garde corps)\b/],
  ["Jardin et paysage", /\b(paysag\w*|jardin\w*|plantes|elagage|elagueur|espaces verts|pepinier\w*|horticult\w*|fleuriste|fleurs|floral|arbres?)\b/],
  ["Artisanat et création", /\b(ceramique|ceramiste|poter\w*|bijou\w*|joaill\w*|tapiss\w*|ebenist\w*|couture|couturiere|retouche\w*|artisans? d art|artisane d art|sculpt\w*|verrier|vitrail|ferronnier d art|luth\w*|vitrail\w*|verre|savon\w*|sell\w*|guitares?|maroquin\w*|tourneur|savonnerie|bougies?|encadrement|coutel\w*|marqueterie|grav\w*|enlumin\w*|galerie d art|antiquit\w*|illustr\w*|aquarelle|dessins?|plasticienne?|artiste|scie musicale|modiste)\b/],
  ["Sport et loisirs", /\b(danse|coach\w*|sport\w*|fitness|musculation|yoga|pilates|equit\w*|centre equestre|escalade|accrobranche|accro|karting|paintball|escape|bowling|golf|tennis|natation|arts martiaux|judo|karate|boxe|musique|ecole de musique|velorail|bapteme|ulm|paramoteur|montgolfi\w*|aventures?|parapente|crossfit|multisport\w*|parcours d obstacles|planeur|vol en|tir a l arc|archery|peche|arts vivants|theatre|spectacles?)\b/],
  ["Animaux", /\b(toilett\w*|chiens?|chats?|canin\w*|felin\w*|pension|animaux|animalier|eleveur|educat\w* canin|equide\w*|marechal ferrant|pet sitt\w*|alpagas?)\b/],
  ["Industrie", /\b(fonderie|chaudronn\w*|usinage|tolerie|industri\w*|mecanique|decolletage|soudure|soudeur|textile|tissus|tissage|bonneterie|plasturgie|plastique|serigraph\w*|impression 3d|epareuses|broyeurs|imprimerie|imprimeur|emballage|logistique|materiel agricole|materiel forestier|scieries?|affutage|mobilier urbain|tricots?|levage|manutention|soie)\b/],
  ["Commerces", /\b(magasins?|boutiques?|vetements?|librairie|presse|jouets?|jeux|decoration|decoratrice|luminaires?|depot vente|seconde main|mode|pret a porter|chaussures?|lingerie|cadeaux|fete|mariee|linge|quincaillerie|outillage|electromenager|literie|meubles?|mobilier|armurerie|chauss\w*|bouquin\w*|tailleur|costumes?)\b/],
  ["Services", /\b(immobili\w*|assurances?|comptab\w*|expert comptable|avocat|notaire|conseil|consultant|informatique|web|communication|nettoyage|menage|transport\w*|taxi|ambulance\w*|demenag\w*|pompes funebres|funeraire|photograph\w*|formation|ecole|creche|aide a domicile|services? a la personne|securite|alarme|videosurveillance|courtier|courtage|banque|evenementiel|mariage|traduction|deratis\w*|desinsect\w*|nuisibles|enseignes?|signaletique|covering|depannage|dj|sono|animat\w*|coworking|laverie|ressourcerie|copieurs?|artific\w*|signalisation|mam|assistantes? maternelles?|controles?|controleur)\b/],
];
const NOMS_FAMILLES = [...FAMILLES.map(([n]) => n), "Autres"];
// Mots trop généraux pour trancher seuls (« Artisan fleuriste » est un fleuriste) : seulement faute de mieux.
const FAIBLES = [
  ["Industrie", /\b(fabricants?|fabrique|manufacture|usine)\b/],
  ["Artisanat et création", /\b(ateliers?|artisans?|artisane|artisanal\w*|creations?|faits? main)\b/],
  ["Vins et terroir", /\b(domaine|fermes?|fermier\w*|cotes? roannaise)\b/],
  ["Restaurants et cafés", /\b(auberge)\b/],
  ["Services", /\b(agence|location|services?)\b/],
  ["Sport et loisirs", /\b(club|parc|loisirs)\b/],
];
// Le métier d'abord, puis le nom, le nom de fichier et le titre entier ; dans un texte, le mot reconnu le plus tôt l'emporte
// (« Paysagiste, pisciniste » est un paysagiste) ; à égalité, la famille la plus haut dans la liste.
function premiere(texte, liste) {
  let choix = null, pos = Infinity;
  for (const [nom, re] of liste) { const m = re.exec(texte); if (m && m.index < pos) { pos = m.index; choix = nom; } }
  return choix;
}
function famille(it) {
  const textes = [it.metier, it.nom, it.slug.replace(/-/g, " "), it.titre].map((x) => norm(x || ""));
  for (const liste of [FAMILLES, FAIBLES]) for (const t of textes) { const f = premiere(t, liste); if (f) return NOMS_FAMILLES.indexOf(f); }
  return FAMILLES.length;
}

// Ville : la fin du nom de fichier. On garde la plus longue fin déjà vue comme ville dans au moins deux titres,
// sinon la plus longue retrouvée dans son propre titre, sinon une règle sur les mots de liaison.
const LIAISONS = new Set(["de", "du", "des", "d", "sur", "sous", "en", "les", "les", "lez", "et", "aux", "au"]);
const ARTICLES = new Set(["le", "la", "les", "l"]);
const SAINTS = new Set(["saint", "sainte", "st", "ste"]);
function finsPossibles(slug) {
  const t = slug.split("-");
  const n = Math.min(8, t.length - 1);
  const fins = [];
  for (let k = 1; k <= n; k++) fins.push(t.slice(-k).join("-"));
  return fins.length ? fins : [slug];
}
function villeParDefaut(slug) {
  const t = slug.split("-");
  let i = t.length - 1;
  while (i > 0) {
    // Au début d'un « Saint-… », seul un autre « Saint-X- » peut encore précéder (« Saint-Jean-Saint-Maurice »).
    if (SAINTS.has(t[i])) { if (i - 2 >= 0 && SAINTS.has(t[i - 2])) { i -= 2; continue; } break; }
    const p = t[i - 1];
    if (ARTICLES.has(p) && !LIAISONS.has(p)) { i -= 1; if (i - 2 >= 0 && SAINTS.has(t[i - 2])) { i -= 2; continue; } break; }
    if (LIAISONS.has(p) && i - 2 >= 0) { i -= 2; continue; }
    if (SAINTS.has(p)) { i -= 1; continue; }
    if (i - 2 >= 0 && SAINTS.has(t[i - 2])) { i -= 2; continue; }
    break;
  }
  return t.slice(i).join("-");
}
// Dernier recours : le dernier mot, avec son article (« les-noes »).
function villeCourte(slug) {
  const t = slug.split("-");
  return t.length > 2 && ARTICLES.has(t[t.length - 2]) ? t.slice(-2).join("-") : t[t.length - 1];
}
function formeAffichee(villeSlug) {
  return villeSlug.split("-").map((m, k) => {
    if (k > 0 && (LIAISONS.has(m) || ARTICLES.has(m))) return m === "d" || m === "l" ? `${m}'` : m;
    return (m === "d" || m === "l") ? `${m.toUpperCase()}'` : m.charAt(0).toUpperCase() + m.slice(1);
  }).reduce((s, m, k, a) => s + (k === 0 ? m : (a[k - 1].endsWith("'") ? "" : (k === 1 && ARTICLES.has(a[0].toLowerCase()) ? " " : "-")) + m), "");
}
// Retrouve la ville telle qu'écrite dans le titre (accents, majuscules), si elle y est.
function dansLeTitre(titre, villeSlug) {
  const mots = [...titre.matchAll(/[\p{L}\p{N}]+/gu)].map((m) => ({ n: norm(m[0]), i: m.index, f: m.index + m[0].length }));
  const cible = villeSlug.split("-");
  for (let a = 0; a + cible.length <= mots.length; a++) {
    if (cible.every((c, k) => mots[a + k].n === c)) return titre.slice(mots[a].i, mots[a + cible.length - 1].f);
  }
  return null;
}

// Ville : une fin du nom de fichier. Indices, du plus sûr au moins sûr :
// 0. ce qui suit le nom de l'entreprise dans le nom de fichier (voir apresLeNom) ;
// 1. la plus longue fin écrite telle quelle dans le titre, hors du nom de l'entreprise (« Boulanger à Riorges ») ;
// 2. la plus longue fin connue comme ville d'au moins deux autres maquettes ;
// 3. une règle sur les mots de liaison (« usson-en-forez », « saint-hilaire-sous-charlieu ») quand elle est sûre ;
// 4. sinon une ville connue même collée à une liaison (« la-cristille-de-noiretable »), puis le dernier mot.
// Une fin ne commence jamais par un mot de liaison (« en-forez ») et, sauf ville connue, ne suit ni une liaison,
// ni un article, ni « saint » (« forez » dans « usson-en-forez » n'est qu'un morceau).
const LIAISONS_SEULES = new Set([...LIAISONS].filter((m) => !ARTICLES.has(m)));
const segmentsDuTitre = (titre) => titre.split(/\s*[|—–·•,]\s*|\s+-\s+/)
  .map((s) => ` ${norm(s).replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte")} `).filter((s) => s.trim());
function precede(slug, fin) {
  const t = slug.split("-"), k = fin.split("-").length;
  return t[t.length - k - 1] || "";
}
const morceau = (slug, fin) => { const p = precede(slug, fin); return LIAISONS.has(p) || ARTICLES.has(p) || SAINTS.has(p); };
const commenceParLiaison = (fin) => LIAISONS_SEULES.has(fin.split("-")[0]);

// Communes de France (jeu officiel d'Etalab, paquet @etalab/decoupage-administratif) : la ville est la plus longue
// fin du nom de fichier qui porte le nom d'une commune. Entre homonymes, les départements autour de Roanne d'abord.
// Les règles ci-dessus ne servent plus que de secours (faute de frappe, lieu-dit).
const PROCHES = ["42", "69", "71", "03", "63", "43", "58", "01", "21", "38", "07", "15", "23", "18", "89"];
const slugDe = (s) => sansAccents(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function lireCommunes() {
  const f = path.join(path.dirname(fileURLToPath(import.meta.url)), "node_modules/@etalab/decoupage-administratif/data/communes.json");
  const liste = lireJson(f);
  if (!Array.isArray(liste)) { console.warn("Liste des communes absente : villes devinées sans elle."); return null; }
  const rang = (c) => { const r = PROCHES.indexOf(c.departement); return (r < 0 ? 100 : r) * 10 + (c.type === "commune-actuelle" ? 0 : 1); };
  const mieux = (c, a) => !a || rang(c) < rang(a) || (rang(c) === rang(a) && (c.population || 0) > (a.population || 0));
  const parSlug = new Map(), sansTirets = new Map();
  for (const c of liste) {
    if (c.type === "arrondissement-municipal" || !c.nom) continue;
    const s = slugDe(c.nom);
    if (mieux(c, parSlug.get(s))) parSlug.set(s, c);
  }
  for (const [s, c] of parSlug) { const k = s.replace(/-/g, ""); if (mieux(c, sansTirets.get(k)?.c)) sansTirets.set(k, { s, c }); }
  return { parSlug, sansTirets };
}
const COMMUNES = lireCommunes();
function communeDuSlug(slug) {
  if (!COMMUNES) return null;
  const t = slug.split("-");
  for (let k = t.length - 1; k >= 1; k--) {
    const fin = t.slice(-k), c = COMMUNES.parSlug.get(fin.join("-"));
    if (c) return { slug: fin.join("-"), nom: c.nom };
    const s = COMMUNES.sansTirets.get(fin.join("")); // « saint-andre-dapchon » : Saint-André-d'Apchon
    if (s && fin.join("").length >= 6) return { slug: s.s, nom: s.c.nom };
  }
  // Nom de fichier sans tirets (« hitformeroanne ») : une commune d'au moins 6 lettres collée à la fin.
  const colle = slug.replace(/-/g, "");
  let choix = null;
  for (const [k, v] of COMMUNES.sansTirets) if (k.length >= 6 && colle.length > k.length && colle.endsWith(k) && (!choix || k.length > choix.k.length)) choix = { k, ...v };
  return choix ? { slug: choix.s, nom: choix.c.nom } : null;
}

// Le nom de fichier est presque toujours « nom-de-l-entreprise-ville » : quand tous les mots du nom (premier
// morceau du titre) ouvrent le nom de fichier dans l'ordre, la suite est la ville. Renvoie null sinon.
function apresLeNom(slug, titre) {
  const nom = segmentsDuTitre(titre)[0]?.trim().split(" ").filter(Boolean) || [];
  const t = slug.split("-");
  let k = 0;
  for (const m of nom) {
    if (t[k] === m) { k += 1; continue; }
    if (m === "l" || m === "d") continue; // « L'Escargot » : l'article élidé manque souvent au nom de fichier
    return null;
  }
  return k > 0 && k < t.length ? t.slice(k).join("-") : null;
}

function inventaire() {
  const dates = datesAjout();
  const fichiers = fs.readdirSync(path.join(RACINE, SOURCE)).filter((f) => f.endsWith(".html")).sort();
  const items = fichiers.map((f) => {
    const slug = f.slice(0, -5);
    const brut = fs.readFileSync(path.join(RACINE, SOURCE, f));
    const titre = lireTitre(brut.toString("utf8", 0, Math.min(brut.length, 40000)));
    const { nom, metier } = couperTitre(titre, slug);
    return { slug, titre, nom, metier, empreinte: empreinte(brut), date: (dates[slug] || "").slice(0, 10) || null };
  });
  const connues = new Map();
  for (const it of items) {
    // Le premier morceau du titre est le nom de l'entreprise : on ne cherche la ville que dans la suite.
    const suite = segmentsDuTitre(it.titre).slice(1);
    it.fins = finsPossibles(it.slug).filter((c) => !commenceParLiaison(c)).sort((a, b) => b.length - a.length);
    it.dansTitre = it.fins.filter((c) => suite.some((s) => s.includes(` ${c.replace(/-/g, " ")} `)));
    for (const c of it.dansTitre) if (!morceau(it.slug, c)) connues.set(c, (connues.get(c) || 0) + 1);
  }
  const estConnue = (c) => (connues.get(c) || 0) >= 2;
  const vues = new Map();
  for (const it of items) for (const c of it.dansTitre) vues.set(c, (vues.get(c) || 0) + 1);
  const formes = new Map();
  for (const it of items) {
    const commune = communeDuSlug(it.slug);
    if (commune) { it.villeSlug = commune.slug; it.villeOfficielle = commune.nom; continue; }
    // La règle des liaisons ne doit pas avaler tout le nom (« la-cristille-de-noiretable ») ; elle est sûre
    // quand elle aboutit à un « Saint-… » ou à une ville écrite dans un titre.
    const ext = villeParDefaut(it.slug), extValide = ext !== it.slug;
    const extSure = extValide && (SAINTS.has(ext.split("-")[0]) || vues.has(ext));
    const apres = apresLeNom(it.slug, it.titre);
    it.villeSlug = it.dansTitre.find((c) => !morceau(it.slug, c))
      || it.fins.find((c) => estConnue(c) && !morceau(it.slug, c))
      || (apres && !commenceParLiaison(apres) && apres)
      || (extSure && ext)
      || it.dansTitre.find((c) => estConnue(c))
      || it.fins.find((c) => estConnue(c))
      || (extValide && ext)
      || villeCourte(it.slug);
    const forme = dansLeTitre(it.titre, it.villeSlug);
    if (forme) { const m = formes.get(it.villeSlug) || new Map(); m.set(forme, (m.get(forme) || 0) + 1); formes.set(it.villeSlug, m); }
  }
  for (const it of items) {
    const m = formes.get(it.villeSlug);
    // La forme la plus fréquente, en préférant celle qui commence par une majuscule.
    it.ville = it.villeOfficielle || (m ? [...m.entries()].sort((a, b) => (/^\p{Lu}/u.test(b[0]) - /^\p{Lu}/u.test(a[0])) || b[1] - a[1])[0][0] : formeAffichee(it.villeSlug));
    if (/^\p{Ll}/u.test(it.ville)) it.ville = it.ville.charAt(0).toUpperCase() + it.ville.slice(1);
    it.famille = famille(it);
    delete it.fins; delete it.dansTitre; delete it.villeOfficielle;
  }
  return items;
}

// ---------- Rendu ----------
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf", ".mp4": "video/mp4", ".webm": "video/webm", ".ico": "image/x-icon" };
function serveur() {
  const s = http.createServer((req, res) => {
    const u = new URL(req.url, "http://x");
    const p = path.join(RACINE, decodeURIComponent(u.pathname));
    if (!p.startsWith(RACINE + path.sep) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(p).toLowerCase()] || "application/octet-stream" });
    fs.createReadStream(p).pipe(res);
  });
  return new Promise((ok) => s.listen(0, "127.0.0.1", () => ok(s)));
}

async function rendre(navigateur, base, slug) {
  const contexte = await navigateur.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "fr-FR" });
  const page = await contexte.newPage();
  try {
    await page.goto(`${base}/${SOURCE}/${encodeURIComponent(slug)}.html`, { waitUntil: "domcontentloaded", timeout: 25000 });
    await page.waitForLoadState("load", { timeout: 15000 }).catch(() => {});
    await page.evaluate(() => document.fonts?.ready).catch(() => {});
    await page.waitForTimeout(1500);
    // Les apparitions en fondu restent souvent à mi-chemin : on termine les animations encore en cours.
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      for (const a of document.getAnimations?.() || []) { try { a.finish(); } catch {} }
      try { window.gsap?.globalTimeline?.progress(1); } catch {}
    }).catch(() => {});
    await page.waitForTimeout(400);
    const jpeg = await page.screenshot({ type: "jpeg", quality: 88 });
    return await sharp(jpeg).resize(L, H, { fit: "cover", position: "top" }).removeAlpha().png().toBuffer();
  } finally {
    await contexte.close().catch(() => {});
  }
}

async function caseVide(texte) {
  const t = String(texte || "?").slice(0, 2).toUpperCase().replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}"><rect width="100%" height="100%" fill="#ecebf3"/>` +
    `<text x="50%" y="54%" text-anchor="middle" font-family="sans-serif" font-size="72" font-weight="600" fill="#b9b7c9">${t}</text></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

// ---------- Programme ----------
const avant = lireJson(path.join(SORTIE, "index.json"));
const items = inventaire().slice(0, MAX);
if (process.env.INVENTAIRE_SEUL) {
  // Contrôle sans rien rendre : l'inventaire complet en JSON.
  fs.writeFileSync(process.env.INVENTAIRE_SEUL, JSON.stringify(items.map(({ slug, titre, nom, metier, ville, villeSlug, famille: f, date }) => ({ slug, titre, nom, metier, ville, villeSlug, famille: NOMS_FAMILLES[f], date })), null, 1));
  console.log(`Inventaire écrit : ${items.length} maquettes.`);
  process.exit(0);
}
const ancien = new Map((avant?.maquettes || []).map((m) => [m.s, m]));
let prochaine = Math.max(-1, ...(avant?.maquettes || []).map((m) => m.i)) + 1;

const aRendre = [];
const nouvelles = items.filter((it) => !ancien.has(it.slug)).sort((a, b) => (a.date || "9").localeCompare(b.date || "9") || a.slug.localeCompare(b.slug));
for (const it of items) {
  const a = ancien.get(it.slug);
  if (a) {
    it.i = a.i; it.essais = a.e || 0;
    if (a.h !== it.empreinte || (a.x && it.essais < ESSAIS_MAX)) aRendre.push(it);
  }
}
for (const it of nouvelles) { it.i = prochaine++; it.essais = 0; aRendre.push(it); }
console.log(`${items.length} maquettes, ${nouvelles.length} nouvelles, ${aRendre.length} à rendre.`);

const cases = new Map(); // index global -> image PNG 480 × 300
const ratees = new Set();
if (aRendre.length) {
  const srv = await serveur();
  const base = `http://127.0.0.1:${srv.address().port}`;
  const navigateur = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  let fait = 0;
  const file = [...aRendre];
  await Promise.all(Array.from({ length: EN_MEME_TEMPS }, async () => {
    for (let it = file.shift(); it; it = file.shift()) {
      try { cases.set(it.i, await rendre(navigateur, base, it.slug)); it.essais = 0; }
      catch (e) { ratees.add(it.slug); it.essais += 1; cases.set(it.i, await caseVide(it.nom)); console.warn(`Raté : ${it.slug} (${e.message.split("\n")[0]})`); }
      if (++fait % 50 === 0) console.log(`${fait} / ${aRendre.length}`);
    }
  }));
  await navigateur.close();
  srv.close();
}

// Planches : on repart de l'image existante et on ne remplace que les cases refaites.
fs.mkdirSync(path.join(SORTIE, "planches"), { recursive: true });
const planchesTouchees = [...new Set([...cases.keys()].map((i) => Math.floor(i / PAR)))].sort((a, b) => a - b);
const empreintes = new Map((avant?.planches || []).map((p) => [p.f, p.h]));
for (const n of planchesTouchees) {
  const fichier = path.join(SORTIE, "planches", nomPlanche(n));
  const fond = fs.existsSync(fichier)
    ? sharp(fichier).resize(COLS * L, LIGNES * H)
    : sharp({ create: { width: COLS * L, height: LIGNES * H, channels: 3, background: "#ecebf3" } });
  const calques = [...cases.entries()].filter(([i]) => Math.floor(i / PAR) === n)
    .map(([i, input]) => ({ input, left: ((i % PAR) % COLS) * L, top: Math.floor((i % PAR) / COLS) * H }));
  const image = await sharp(await fond.png().toBuffer()).composite(calques).webp({ quality: 74, effort: 5 }).toBuffer();
  fs.writeFileSync(fichier, image);
  empreintes.set(nomPlanche(n), empreinte(image));
}

const presentes = new Set(items.map((it) => it.slug));
const maquettes = [
  ...items.map((it) => ({ s: it.slug, n: it.nom, m: it.metier, v: it.ville, f: it.famille, d: it.date, i: it.i, h: it.empreinte, ...(ratees.has(it.slug) ? { x: 1, e: it.essais } : {}) })),
  // Une maquette retirée du dépôt garde sa case (les planches ne sont pas refaites), mais n'est plus listée.
  ...(avant?.maquettes || []).filter((m) => !presentes.has(m.s) && MAX === Infinity).map((m) => ({ ...m, r: 1 })),
].sort((a, b) => a.i - b.i);
const nbPlanches = Math.ceil((Math.max(-1, ...maquettes.map((m) => m.i)) + 1) / PAR);
const index = {
  version: 1,
  maj: new Date().toISOString(),
  case: { l: L, h: H, colonnes: COLS, lignes: LIGNES },
  familles: NOMS_FAMILLES,
  planches: Array.from({ length: nbPlanches }, (_, n) => ({ f: nomPlanche(n), h: empreintes.get(nomPlanche(n)) || null })),
  maquettes,
};
fs.writeFileSync(path.join(SORTIE, "index.json"), JSON.stringify(index));
console.log(`Fini : ${maquettes.filter((m) => !m.r).length} maquettes, ${nbPlanches} planches, ${planchesTouchees.length} refaites, ${ratees.size} ratées.`);
