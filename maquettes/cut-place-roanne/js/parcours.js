// Le parcours, vu d'en haut : le ballon roule vraiment (il tourne de la distance parcourue divisée par son rayon), sur le bitume la nuit, puis sur le parquet.
// Le sol et les mots sont dans la page ; seuls le ballon et son ombre sont dessinés ici. Les lampes ont une place sur le sol : l'ombre tourne quand il passe dessous.
import { ouvre, programme, pret, rectangle, RECTANGLE } from "./gl.js";
import { CUIR } from "./cuir.js";
import { $, borne, doux, guette } from "./outils.js";

const LAMPES = 5, CHAMP = 3.2;   // lampes à la fois ; demi-côté de la toile, en rayons du ballon

const BALLON = CUIR + `in vec2 px; out vec4 c; uniform vec2 toile; uniform float R, fini; uniform mat3 tour; uniform vec4 lampe[${LAMPES}]; uniform vec4 teinte[${LAMPES}]; uniform vec3 ciel; uniform float sombre;
// Repère du sol, en rayons, ballon au centre : x à droite, y vers le haut de l'écran, z vers l'œil. lampe = place et hauteur, puis sa grosseur ; teinte = couleur et force.
float eclaire(vec4 l, float force, vec2 g) { float h2 = l.z * l.z, d2 = dot(g - l.xy, g - l.xy) + h2; return force * h2 * l.z / (d2 * sqrt(d2)); }
void main(){
  grossir(clamp(3.6 / R / PAS, 1., 3.));
  vec2 s = (px - toile * .5) / R; s.y = -s.y; float r = length(s), dedans = clamp((1. - r) * R + .5, 0., 1.), ombre = 0., total = 1e-4;
  // Au sol : ce que le ballon cache de chaque lampe, avec une pénombre qui s'élargit en s'éloignant.
  for (int i = 0; i < ${LAMPES}; i++) {
    float E = eclaire(lampe[i], teinte[i].a, s); vec3 u = lampe[i].xyz - vec3(s, 0.), C = vec3(-s, 1.); float T = length(u); u /= T; float t = dot(C, u), d = length(C - t * u), p = .02 + lampe[i].w * max(t, 0.) / T;
    total += E; ombre += E * (1. - smoothstep(1. - p, 1. + p, d));
  }
  float contact = .75 * exp(-max(r - .55, 0.) * 5.5), noir = 1. - (1. - ombre / (total + sombre)) * (1. - contact); noir *= 1. - smoothstep(${(CHAMP - .7).toFixed(1)}, ${CHAMP.toFixed(1)}, max(abs(s.x), abs(s.y)));
  c = vec4(0., 0., 0., noir);
  if (dedans > 0.) {
    float q = min(r, .9995); vec3 n = vec3(s * (q / max(r, 1e-4)), sqrt(1. - q * q)), pente; float creux; vec3 k = cuir(n * tour, 1. / R / max(n.z, .25), pente, creux), m = normalize(n - tour * pente), L = ciel * k * (.55 + .45 * m.z);
    for (int i = 0; i < ${LAMPES}; i++) {
      vec3 u = lampe[i].xyz - vec3(0., 0., 1.); float d = length(u); u /= d; float E = teinte[i].a * lampe[i].z * lampe[i].z / (d * d), D = dot(m, u); vec3 h = normalize(u + vec3(0., 0., 1.));
      float nh = max(dot(m, h), 0.), a2 = .055 + lampe[i].w * .10, g = a2 / (nh * nh * (a2 - 1.) + 1.); L += teinte[i].rgb * E * (k * smoothstep(-.10, 1., D) * (D * .5 + .5) * 1.15 * (1. - creux) + .0125 * g * g / a2 * smoothstep(-.05, .3, D));
    }
    c = vec4(vers_ecran(L * (1. - .5 * smoothstep(.8, 1., r))), 1.) * dedans + c * (1. - dedans);
  }
  c *= fini;
}`;

// Rotations : [x, y, z, w]
const produit = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const matrice = ([x, y, z, w]) => [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)];

export async function parcours() {
  const section = $("parcours"), balle = $("balle"), toile = $("toile-balle"), dehors = $("dehors"), dedans = $("dedans"), nuit = $("lampadaires"), fond = $("bitume"), etapes = [...section.querySelectorAll(".etape")];
  const E = { raf: 0, vue: false }, M = {};

  // La place de chaque lampe et le chemin du ballon viennent de la mise en page : ils suivent toutes les largeurs d'écran.
  function mesure() {
    const s = section.getBoundingClientRect(), ou = e => { const r = e.getBoundingClientRect(); return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, h: r.height, g: r.left - s.left, d: r.right - s.left, haut: r.top - s.top }; };
    M.W = s.width; M.HT = s.height; M.H = balle.offsetHeight; M.HF = $("fixe").offsetHeight; M.R = Math.max(12, toile.offsetWidth / (2 * CHAMP));
    const etroit = matchMedia("(max-width: 760px)").matches, R = M.R, W = M.W, T = [...section.querySelectorAll(".peint")].map(ou), P = etapes.map(e => Object.assign(ou(e), { cote: e.dataset.cote }));
    M.porte = ou(dedans).haut; M.local = M.H * (etroit ? .60 : .56);
    // Le chemin : des points (x, y) reliés en courbes douces, toujours du côté laissé libre par le texte. Sur un écran étroit, il part d'abord au ras du premier.
    const ras = e => { const g = document.createRange(); g.selectNodeContents(e); return Math.max(...[...g.getClientRects()].map(r => r.right - s.left)) + R + 10; };
    const C = etroit ? [[borne(ras(etapes[0]), W * .74, W - R * 1.5), M.local], [W - R * 1.5, T[0].y + T[0].h * .7], [W - R * 1.45, M.porte - R * 6], [W * .5, M.porte + R], [W - R * 1.45, T[1].y + T[1].h], [W - R * 1.45, 1e6]]
      : [[W * .72, M.local], [W * .60, T[0].y + T[0].h * .42], ...P.slice(0, 3).map(e => [e.cote === "g" ? W * .72 : W * .24, e.y]), [W * .5, M.porte], [W * .44, T[1].y], [P[3].cote === "g" ? W * .72 : W * .27, P[3].y], [W * .27, 1e6]];
    C.sort((a, b) => a[1] - b[1]); M.x = y => { if (y <= C[0][1]) return C[0][0]; let i = 0; while (i < C.length - 2 && C[i + 1][1] < y) i++; const [a, b] = [C[i], C[i + 1]]; return a[0] + (b[0] - a[0]) * doux((y - a[1]) / (b[1] - a[1])); };
    // L'attitude du ballon tout le long du chemin, calculée une fois : remonter la page le fait rouler à l'envers, exactement.
    M.pas = 6; M.Q = []; let q = [.35, .12, .28, .886]; const l = Math.hypot(...q); q = q.map(v => v / l);
    for (let y = M.local, x0 = M.x(y); y <= M.HT + M.pas; y += M.pas) { M.Q.push(q); const x1 = M.x(y + M.pas), dx = x1 - x0, d = Math.hypot(dx, M.pas), a = d / R / 2, s = Math.sin(a) / d; q = produit([M.pas * s, dx * s, 0, Math.cos(a)], q); x0 = x1; }
    // Les lampes : une au fond de la rainure, où l'on arrive, trois lampadaires dehors, la porte ouverte, puis les rampes du plafond.
    const h = Math.max(R * 4.6, W * .27), une = (x, y, z, r, c, I, plus) => ({ x, y, z, r, c, I, ...plus }), chaud = [1, .84, .66], larg = etroit ? 1.25 : 1;
    M.L = [une(W * .5, -M.HF * .5, h * 1.4, .4, chaud, .34), une(W * (etroit ? .2 : .42), T[0].y - T[0].h * .16, h * 1.7, .4, chaud, 1.12), une(W * (etroit ? .3 : .46), P[0].y - P[0].h * .1, h * larg, .35, chaud, 1.25), une(W * (etroit ? .3 : .54), P[1].y, h * 1.05 * larg, .35, chaud, 1.25), une(W * (etroit ? .3 : .44), P[2].y - P[2].h * .1, h * larg, .35, chaud, 1.2),
      une(W * .5, M.porte + R * 1.2, R * 4.4, 1.6, [1, .92, .80], 1.5)];
    for (let y = M.porte + R * 12, i = 0; y < M.HT + R * 14; y += R * 12, i++) for (const x of [.2, .8]) M.L.push(une(W * x, y, R * 11, 2.6, [1, .97, .93], .74, { dedans: true }));
    peint();
  }
  const lumiere = (x, y, seulement) => { let e = 0; for (const l of M.L) { if (seulement && l.dedans) continue; const d2 = (x - l.x) ** 2 + (y - l.y) ** 2 + l.z * l.z; e += l.I * l.z ** 3 / (d2 * Math.sqrt(d2)); } return e; };

  // La nuit sur le bitume : une petite image sombre, claire sous les lampadaires et devant la porte, agrandie par le navigateur.
  function ombre(toile, x0, x1, y0, y1) {
    const k = 14, l = Math.ceil((x1 - x0) / k), h = Math.ceil((y1 - y0) / k), I = new ImageData(l, h); toile.width = l; toile.height = h; toile.style.background = "none";
    for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < l; i++, n += 4) { const e = lumiere(x0 + (i + .5) * (x1 - x0) / l, y0 + (j + .5) * (y1 - y0) / h, true); I.data[n] = 9; I.data[n + 1] = 8; I.data[n + 2] = 9; I.data[n + 3] = Math.round(255 * (1 - borne(.07 + 1.12 * e / (.16 + .84 * Math.max(e, 1)), 0, 1))) + (Math.random() > .5 ? 1 : 0); }
    toile.getContext("2d").putImageData(I, 0, 0);
  }
  function peint() { ombre(nuit, 0, M.W, 0, M.porte); ombre(fond, -.15 * M.W, 1.15 * M.W, -1.15 * M.HF, .15 * M.HF); }

  const gl = ouvre(toile); let P = null;
  function dessine() {
    const s = section.getBoundingClientRect(), b = balle.getBoundingClientRect(), y = b.top - s.top + M.local, x = M.x(y), R = M.R, d = Math.min(devicePixelRatio || 1, 2), n = Math.round(toile.offsetWidth * d);
    toile.style.transform = `translate(${(x - R * CHAMP).toFixed(2)}px,${(M.local - R * CHAMP).toFixed(2)}px)`;
    if (!P || gl.isContextLost()) return;
    if (toile.width !== n) toile.width = toile.height = n;
    const i = borne((y - M.local) / M.pas, 0, M.Q.length - 1.001), a = M.Q[i | 0], c = M.Q[(i | 0) + 1], t = i % 1, z = a[0] * c[0] + a[1] * c[1] + a[2] * c[2] + a[3] * c[3] < 0 ? -1 : 1; let q = a.map((v, j) => v + (c[j] * z - v) * t); const l = Math.hypot(...q); q = q.map(v => v / l);
    const vues = M.L.map(l => { const d2 = (x - l.x) ** 2 + (y - l.y) ** 2 + l.z * l.z; return { l, e: l.I * l.z ** 3 / (d2 * Math.sqrt(d2)) * (l.dedans && y < M.porte ? doux(1 - (M.porte - y) / (R * 3)) : 1) }; }).sort((a, b) => b.e - a.e).slice(0, LAMPES), dans = doux((y - M.porte + R) / (R * 2));
    const v = { toile: [n, n], boite: [0, 0, n, n], R: R * d, tour: matrice(q), ciel: [.05 + .35 * dans, .055 + .34 * dans, .075 + .30 * dans], sombre: .03 + .22 * dans, fini: 1 };
    for (let j = 0; j < LAMPES; j++) { const { l, e } = vues[j] || { l: { x, y, z: 1e3, r: 1, c: [0, 0, 0], I: 0 }, e: 0 }, vrai = l.I * l.z ** 3 / (((x - l.x) ** 2 + (y - l.y) ** 2 + l.z * l.z) ** 1.5); v[`lampe[${j}]`] = [(l.x - x) / R, (y - l.y) / R, l.z / R, l.r]; v[`teinte[${j}]`] = [...l.c, l.I * (vrai > 0 ? e / vrai : 0)]; }
    gl.viewport(0, 0, n, n); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); P.met(v); rectangle(gl);
  }
  const demande = () => { if (!E.raf && E.vue) E.raf = requestAnimationFrame(() => { E.raf = 0; dessine(); }); };

  await document.fonts.ready; mesure(); dessine();
  addEventListener("scroll", demande, { passive: true });
  let l = innerWidth; addEventListener("resize", () => { if (innerWidth === l && matchMedia("(pointer: coarse)").matches) return; l = innerWidth; mesure(); dessine(); });
  guette(section, e => { E.vue = e[e.length - 1].isIntersecting; demande(); }, { rootMargin: "20%" });
  if (gl) { P = programme(gl, RECTANGLE, BALLON); await pret(P); dessine(); balle.classList.add("la"); toile.addEventListener("webglcontextlost", e => e.preventDefault()); toile.addEventListener("webglcontextrestored", async () => { P = null; ouvre(toile); P = programme(gl, RECTANGLE, BALLON); await pret(P); dessine(); }); }
  window.__scene = Object.assign(window.__scene || {}, { parcours: M, dessineBalle: dessine });
}
