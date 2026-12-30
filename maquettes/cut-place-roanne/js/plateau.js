// Le plateau du photographe : un film transparent et son ombre, posés sur du vrai texte, puis des images nettes et un ballon en direct.
// Toutes les mesures sont en rayons du ballon ; l'appareil est à 26 rayons, l'œil un peu plus haut que le ballon, le papier de fond 3,4 rayons derrière.
import { ouvre, programme, texture, decode, pret, rectangle, RECTANGLE } from "./gl.js";
import { CUIR } from "./cuir.js";
import { lis } from "./fichiers.js";

export const LOIN = 26, OEIL = .6, PAPIER = 3.4;
const OMBRE = `in vec2 px; out vec4 c; uniform sampler2D film, fixe; uniform vec4 cadre, coin; uniform float mele, force;
void main(){ vec2 q = clamp((px - cadre.xy) / cadre.zw, 0., 1.); float a = 0.; if (mele > 0.) a += mele * texture(film, clamp(q * coin.xy, vec2(0.), coin.xy) + coin.zw).r; if (mele < 1.) a += (1. - mele) * texture(fixe, q).a; c = vec4(0., 0., 0., a * force); }`;
const FILM = `in vec2 uv; out vec4 c; uniform sampler2D film; uniform float haut, force; uniform vec2 grain;
void main(){ vec2 q = clamp(uv, grain, 1. - grain) * vec2(1., haut); float a = texture(film, q + vec2(0., haut)).r; c = vec4(min(texture(film, q).rgb, vec3(a)), a) * force; }`;
const IMAGE = `in vec2 uv; out vec4 c; uniform sampler2D fixe; uniform float force; void main(){ c = texture(fixe, uv) * force; }`;
const BOULE = CUIR + `in vec2 px; out vec4 c; uniform vec2 point; uniform float foyer; uniform vec3 oeil; uniform mat3 tour; uniform bool fin; uniform sampler2D diffus, reflet, cache;
vec4 un(vec2 s) {
  vec3 d = normalize(vec3((s.x - point.x) / foyer, 1., (point.y - s.y) / foyer)); float b = dot(oeil, d); vec3 h = oeil - b * d; float r = length(h), bord = clamp((1. - r) * foyer / max(-b, .1) + .5, 0., 1.);
  if (bord <= 0. || b > 0.) return vec4(0.);
  float e = sqrt(max(1. - r * r, 1e-5)); vec3 n = normalize(h - e * d), pente; float creux, gros = max(-b - e, .01) / foyer / sqrt(max(-dot(n, d), .08));
  vec3 k = cuir(n * tour, gros, pente, creux), m = normalize(n - tour * pente);
  vec2 q = m.y > 0. ? normalize(m.xz) : m.xz; q = q * vec2(.485, -.485) + .5;
  vec3 E = textureLod(diffus, q, 0.).rgb, S = textureLod(reflet, q, 0.).rgb; vec2 g = textureLod(cache, n.xz * vec2(.485, -.485) + .5, 0.).rg;   // le relief ne change que la lumière ; l'ombre du col dépend de l'endroit
  return vec4(vers_ecran((k * E * E * g.x * (1. - creux) + S * S * g.y * (1. - .6 * creux)) * 1.6), 1.) * bord;
}
// Quatre points par pixel tant que le ballon est petit ; de près, un seul suffit (l'œil ne voit pas la différence) et une carte graphique modeste suit.
// Le calcul n'est écrit qu'une fois, dans une boucle : recopié cinq fois, il mettait une seconde à se préparer sous Windows.
void main(){ int n = fin ? 4 : 1; vec2 d = fin ? vec2(-.125, -.375) : vec2(0.); c = vec4(0.); for (int i = 0; i < n; i++) { c += un(px + d); d = vec2(-d.y, d.x); } c /= float(n);
  c.rgb += (fract(52.9829189 * fract(dot(floor(px), vec2(.06711056, .00583715)))) - .5) / 255. * c.a; }`;   // un grain d'un demi-ton : sans lui, le noir de la rainure montre des marches

export class Plateau {
  // cadre, cadreFilm, cadreOmbre : [gauche, haut, largeur, hauteur] autour du centre du ballon. sol : l'ombre du papier s'arrête là (le bord de la table).
  constructor({ fixe, repere, toile, cadre, cadreFilm = cadre, cadreOmbre, noms, sol = 0 }) {
    Object.assign(this, { fixe, repere, toile, cadre, cadreFilm, cadreOmbre, noms, sol, p: 0, sale: true, mele: 1, voile: 1, tour: [0, 0], T: {} });
  }
  async prepare() {
    const gl = this.gl = ouvre(this.toile); if (!gl) throw new Error("pas de WebGL2");
    // Quand la carte graphique lâche (veille, trop d'onglets), la photo prend la suite ; quand elle revient, tout est refait sur place.
    if (!this.guet) {
      this.guet = true; this.toile.addEventListener("webglcontextlost", e => { e.preventDefault(); this.perdu = true; this.fixe.classList.add("perdu"); this.perte(); });
      this.toile.addEventListener("webglcontextrestored", async () => { await this.prepare(); this.perdu = false; this.retour(); this.fixe.classList.remove("perdu"); });
    }
    this.P = { ombre: programme(gl, RECTANGLE, OMBRE), film: programme(gl, RECTANGLE, FILM), image: programme(gl, RECTANGLE, IMAGE), boule: programme(gl, RECTANGLE, BOULE) };
    const N = ["diffus", "reflet", "cache", "cape", "ombre"], I = await Promise.all(N.map(n => this.noms[n] ? lis(this.noms[n]).then(decode) : null));
    await pret(...Object.values(this.P));
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    N.forEach((n, i) => { if (I[i]) this.T[n] = texture(gl, I[i], { mip: n === "cape" }); });
    this.T.film = texture(gl, null); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.F = null; this.taille();
  }
  perte() {}
  retour() {}
  taille() {
    const f = this.fixe.getBoundingClientRect(), r = this.repere.getBoundingClientRect();
    this.W = f.width; this.H = f.height; this.R = r.width / 2; this.cx = r.left - f.left + this.R; this.cy = r.top - f.top + this.R;
    const d = this.dens = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (this.W * this.H))), w = Math.round(this.W * d), h = Math.round(this.H * d);
    if (this.toile.width !== w || this.toile.height !== h) { this.toile.width = w; this.toile.height = h; }
    this.sale = true;
  }
  // Où se trouve l'appareil quand on avance vers le croisement des rainures (p de 0 à 1).
  vue() {
    const p = this.p, s = p * p * (2 - p), t = Math.min(1, p * 1.5), a = t * t * (3 - 2 * t), D = 1 + (LOIN - 1) * (.2 / (LOIN - 1)) ** s, x = this.cx, y = this.cy - OEIL * this.R;
    return { D, Z: OEIL * (1 - a), x: x + (this.W / 2 - x) * a, y: y + (this.H / 2 - y) * a, f: LOIN * this.R };
  }
  // Ce que devient, vu de là, un plan parallèle à l'écran, à la profondeur y : une échelle et un glissement.
  plan(v, y) {
    const k = (LOIN + y) / (v.D + y); return { k, x: v.x - this.cx * k, y: v.y - (this.cy - OEIL * this.R) * k - v.f * (OEIL - v.Z) / (v.D + y) };
  }
  boite([g, h, l, a], q) { const d = this.dens, R = this.R; return [((this.cx + g * R) * q.k + q.x) * d, ((this.cy + h * R) * q.k + q.y) * d, l * R * q.k * d, a * R * q.k * d]; }
  // Une image du film : couleur, transparence et ombre, l'une sous l'autre.
  recoit(film) {
    const gl = this.gl, w = film.videoWidth, h = film.videoHeight; if (!w || this.perdu) return;
    gl.bindTexture(gl.TEXTURE_2D, this.T.film); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, film);
    const s = Math.round(w / 3), b = Math.round(s * this.cadreOmbre[3] / this.cadreOmbre[2] / 2) * 2, a = (h - b) / 2;
    this.F = { haut: a / h, grain: [.5 / w, .5 / a], coin: [(s - 1) / w, (b - 1) / h, .5 / w, (2 * a + .5) / h] }; this.sale = true;
  }
  dessine() {
    const { gl, P, T, F, dens } = this; if (this.perdu || !P) return; this.sale = false;
    const v = this.vue(), fond = this.plan(v, PAPIER), devant = this.plan(v, -.9), toile = [this.toile.width, this.toile.height], m = F ? this.mele : 0;
    gl.viewport(0, 0, ...toile); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    P.ombre.met({ toile, boite: [0, 0, toile[0], this.sol ? Math.min(toile[1], (this.cy + this.sol * this.R) * dens) : toile[1]], cadre: this.boite(this.cadreOmbre, fond), mele: m, force: this.voile, coin: F ? F.coin : [1, 1, 0, 0] }).image("film", 0, T.film).image("fixe", 1, T.ombre || T.film); rectangle(gl);
    if (m < 1) {
      if (T.diffus) {
        const r = v.f / Math.sqrt(v.D * v.D - 1) * 1.03 + 3, x = v.x, y = v.y + v.f * v.Z / v.D, b = [Math.max(0, x - r) * dens, Math.max(0, y - r) * dens, 0, 0]; b[2] = Math.min(toile[0], (x + r) * dens) - b[0]; b[3] = Math.min(toile[1], (y + r) * dens) - b[1];
        const [l, h] = this.tour, cl = Math.cos(l), sl = Math.sin(l), ch = Math.cos(h), sh = Math.sin(h);
        P.boule.met({ toile, boite: b, point: [v.x * dens, v.y * dens], foyer: v.f * dens, oeil: [0, -v.D, v.Z], tour: [cl, sl, 0, -sl * ch, cl * ch, sh, sl * sh, -cl * sh, ch], fin: r * dens < 420 }).image("diffus", 0, T.diffus).image("reflet", 1, T.reflet).image("cache", 2, T.cache); rectangle(gl);
      }
      if (devant.k < 14) { P.image.met({ toile, boite: this.boite(this.cadre, devant), force: 1 }).image("fixe", 0, T.cape); rectangle(gl); }
    }
    if (m > 0) { P.film.met({ toile, boite: this.boite(this.cadreFilm, devant), haut: F.haut, grain: F.grain, force: m }).image("film", 0, T.film); rectangle(gl); }
    return fond;
  }
}

// Un film muet, chargé en entier avant de partir. Rend la vidéo prête à jouer, sa première image déjà décodée.
export async function film(nom) {
  const v = document.createElement("video"), mp4 = v.canPlayType('video/mp4; codecs="avc1.640032"');
  v.muted = v.defaultMuted = v.playsInline = true; v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.preload = "auto"; v.disableRemotePlayback = true;
  v.src = URL.createObjectURL(await lis(nom + (mp4 ? ".mp4" : ".webm")));
  await new Promise((ok, non) => { v.oncanplaythrough = ok; v.onerror = () => non(new Error("film " + nom)); v.load(); });
  return v;
}
