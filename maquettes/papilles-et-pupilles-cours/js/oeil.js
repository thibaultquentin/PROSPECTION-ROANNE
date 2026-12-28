/* L'œil qui est un gâteau : WebGL 2 sans bibliothèque.
   La lumière diffuse est calculée d'avance (atelier/scene/cuire.py) ; les reflets, les paupières, leurs ombres
   et les cils sont calculés ici. Unité : 1 = 1 cm, x à droite, y vers le fond (le haut de l'écran vu de dessus), z vers le haut. */
(function () {
  'use strict';
  const FOND = .55, RD = 2.9, ZD = 2.05, REXT = 4.97, PROF = 2.7;          // assiette, dôme, bord du nid, profondeur de l'œil sous les paupières
  const L = norme([-.56, .50, .66]);                                      // la fenêtre, en haut à gauche

  function norme(v) { const n = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / n, v[1] / n, v[2] / n]; }
  const borne = (x, a, b) => Math.min(b, Math.max(a, x)), mel = (a, b, k) => a + (b - a) * k;

  /* ------------------------------------------------------------ nuanceurs */
  const COMMUN = `#version 300 es
precision highp float; precision highp int;
uniform vec4 uLid;      // ouverture haut, ouverture bas, passage au rond (0 à 1), demi-largeur
uniform vec4 uLid2;     // hauteur haut, hauteur bas, creux fermé, décalage vertical
uniform float uOmbre;   // force de l'ombre des paupières
const vec3 L = vec3(${L.map(x => x.toFixed(5)).join(',')});
const float RP = 11.72, REXT = ${REXT}, RD0 = ${RD.toFixed(2)};
// distance signée au bord de l'ouverture, positive dedans
vec2 bords(float x) {
  float k = uLid.z, t = clamp(x / uLid.w, -1., 1.), q = max(1. - t * t, 0.);
  float ferme = -uLid2.z * pow(q, 1.12);
  float haut = mix(uLid2.x, RP, k) * pow(q, 1.22) * (1. - .10 * t * (1. - k)), bas = -mix(uLid2.y, RP, k) * pow(q, 1.10) * (1. + .06 * t * (1. - k));
  return vec2(mix(ferme, haut, uLid.x), mix(ferme, bas, uLid.y)) + uLid2.w;
}
// deux arcs de cercle qui se croisent aux coins (demi-largeur w, hauteurs h et b) : l'œil s'arrondit ainsi jusqu'au bord de l'assiette
float amande(vec2 p, float w, float h, float b) {
  float rh = (w * w + h * h) / (2. * h), rb = (w * w + b * b) / (2. * b); vec2 ch = vec2(0., h - rh), cb = vec2(0., rb - b), u = p - ch, v = p - cb; float lu = max(length(u), 1e-4), lv = max(length(v), 1e-4);
  vec2 qh = ch + u * (rh / lu), qb = cb + v * (rb / lv); float coin = length(vec2(abs(p.x) - w, p.y)), dh = lu - rh, db = lv - rb;
  float d = min(abs(qh.x) <= w && qh.y >= 0. ? abs(dh) : coin, abs(qb.x) <= w && qb.y <= 0. ? abs(db) : coin); return max(dh, db) > 0. ? -d : d;
}
float dist(vec2 p) {
  float e = .05, x = clamp(p.x, -uLid.w, uLid.w), xc = clamp(p.x, -uLid.w + 2. * e, uLid.w - 2. * e); vec2 pente = (bords(xc + e) - bords(xc - e)) / (2. * e), k = inversesqrt(1. + pente * pente);
  vec2 a = bords(x) + pente * (p.x - x), h = vec2(p.y - a.x, a.y - p.y) * k; float d = max(h.x, h.y);      // passé le coin de l'œil, chaque paupière continue tout droit
  if (d > 0.) {      // dehors : le plus proche est la paupière, ou le coin de l'œil si l'on tombe au-delà de son bout
    vec2 pied = abs(p.x + pente * (p.y - a) * k * k); float l = length(vec2(p.x - sign(p.x) * uLid.w, p.y - uLid2.w)); d = min(h.x > 0. ? (pied.x < uLid.w ? h.x : l) : 1e3, h.y > 0. ? (pied.y < uLid.w ? h.y : l) : 1e3);
  }
  if (uLid.z <= 0.) return -d; vec2 c = bords(0.);
  return mix(-d, amande(p, uLid.w, min(mix(c.x, RP, uLid.z), uLid.w), min(mix(-c.y, RP, uLid.z), uLid.w)), smoothstep(0., .3, uLid.z));
}
vec3 ecran(vec3 c) { c = max(c, 0.); vec3 h = .6 + .4 * tanh((c - .6) / .4); c = mix(c, h, step(.6, c)); return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float rase(vec3 n, vec3 v) { return clamp(1. - dot(n, v), 0., 1.); }      // jamais négatif, même d'un arrondi : pow y mettrait des points noirs sur certaines cartes
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float tire(vec2 f) { vec3 p = fract(f.xyx * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float grain(vec2 f) { return tire(f) + tire(f + 71.7) - 1.; }      // un dégradé très doux fait des anneaux sur un écran : un grain d'un niveau les efface
float bruit(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float ombreLid(vec3 p) {  // ce que la paupière cache de la fenêtre et de la pièce
  if (uOmbre <= 0.) return 1.; float h = max(-p.z, 0.); vec2 q = p.xy + L.xy / L.z * h; float d = dist(q), f = .10 + .30 * h; return mix(1., smoothstep(-f, f, d), uOmbre);
}
float creuxLid(vec3 p) { float h = max(-p.z, 0.) + .4; return mix(1., .42 + .58 * smoothstep(-.6, 1.25 * h, dist(p.xy)), uOmbre); }
`;
  const PIECE = `
// la pièce, telle que la voit un objet brillant : une fenêtre à quatre carreaux, une autre plus loin, un plafond
float carreau(vec2 p, vec2 d, float f) { vec2 a = (1. - smoothstep(d - f, d + f, abs(p))); return a.x * a.y; }
vec3 piece(vec3 r, float flou) {
  vec3 e1 = normalize(vec3(1., 0., 0.) - L * L.x), e2 = cross(L, e1); float k = dot(r, L); vec2 p = vec2(dot(r, e1), dot(r, e2)) / max(k, .05), fin = fwidth(p); vec3 c = mix(vec3(.10, .095, .085), vec3(.34, .335, .32), smoothstep(-.1, 1., r.z));
  if (k > .05) { float f = .003 + flou + min(.8 * max(fin.x, fin.y), .12), w = carreau(p, vec2(.30, .36), f);      // un bord de carreau large d'un point : pas d'escalier
    float m = (1. - smoothstep(.014, .014 + f, abs(p.x))) + (1. - smoothstep(.014, .014 + f, abs(p.y - .04))); w *= 1. - min(1., m) * .94 * (1. - smoothstep(.0, .12, flou)); c += w * vec3(30., 28.6, 26.6); }
  vec3 M = normalize(vec3(.90, -.22, .30)); k = dot(r, M); if (k > .05) { vec3 a1 = normalize(cross(vec3(0., 1., 0.), M)), a2 = cross(M, a1); vec2 p = vec2(dot(r, a1), dot(r, a2)) / k; c += carreau(p, vec2(.10, .75), .16 + flou) * vec3(3.4, 3.7, 3.9); }      // une porte, à droite, au loin
  return c;
}
`;
  const POS = `
uniform mat3 uVue; uniform vec3 uCible, uOeil; uniform vec4 uPlace; uniform float uDist; // place : échelle x, échelle y, décalage x, y (repère de l'écran)
uniform mat3 uRot; uniform float uFond, uTaille;   // l'œil tourne autour d'un centre placé dessous
vec3 monde(vec3 p) { vec3 c = vec3(0., 0., -9.); return uRot * (p - c) + c + vec3(0., 0., uFond); }
vec4 projette(vec3 m) { vec3 v = (m - uCible) * uVue; float w = 1. - v.z / uDist; return vec4(v.xy * uPlace.xy + uPlace.zw * w, (-v.z * .012) * w, w); }
`;
  const V_CUIT = COMMUN + POS + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC;
uniform float uPup, uNid, uSerreA; centroid out vec3 vM, vN, vC, vO;      // centroid : au bord d'un objet, sinon, un point peut prendre une couleur d'à côté
void main() { vec3 p = aP, n = aN; float ra = length(p.xy); if (ra > 7.) p.xy *= (7. + (ra - 7.) * uSerreA) / ra;
  if (uNid > .5) { float r = length(p.xy); if (r < ${REXT}) { float r0 = ${RD.toFixed(2)}, k = (${REXT} - r0 * uPup) / (${REXT} - r0), q = ${REXT} - (${REXT} - r) * k; p.xy *= q / max(r, .01); } }
  vO = p; vM = monde(p); vN = uRot * n; vC = aC * aC * 1.5; gl_Position = projette(vM); }`;
  const F_CUIT = COMMUN + PIECE + `
centroid in vec3 vM, vN, vC, vO; uniform vec3 uOeil; uniform mat3 uRot; uniform sampler2D uDessus; uniform float uGenre, uCoupe, uPup, uSerre; out vec4 s;
void main() {
  if (uGenre > .5 && vO.y < uCoupe) discard;
  vec3 n = normalize(vN), v = normalize(uOeil - vM); if (!gl_FrontFacing) n = -n; float o = ombreLid(vM), a = creuxLid(vM); vec3 c = vC;
  if (uGenre > .5 && uGenre < 1.5) {                                   // vermicelles : grain très fin, léger satiné, ombre du dôme au pied
    float g = bruit(vO * 26.); c *= .93 + .14 * g; float r = length(vO.xy), rd = ${RD.toFixed(2)} * uPup; c *= mix(1., .55 + .45 * smoothstep(rd - .02, rd + .42, r), uSerre);
    vec3 h = normalize(L + v); float sp = pow(max(dot(n, h), 0.), 26.) * .16 * o; float fr = pow(rase(n, v), 4.); c = c * mix(.42, 1., o) * a + vec3(1., .95, .86) * sp * smoothstep(.05, .5, dot(vC, vec3(.3, .5, .2))) + fr * .035 * a;
    if (!gl_FrontFacing) c = vec3(.25, .130, .056);
  } else if (uGenre > 1.5) {                                          // chocolat : satiné
    float g = bruit(vO * vec3(1.6, 1.6, 5.)) - .5, g2 = bruit(vO * vec3(7., 7., 11.)) - .5; n = normalize(n + vec3(g, -g, g * .2) * .05 + vec3(g2, -g2, g2 * .3) * .016); vec3 r = reflect(-v, n), h = normalize(L + v); float fr = .05 + .6 * pow(rase(n, v), 4.); vec3 re = piece(r, .30) * .30, ro = transpose(uRot) * r;
    // la bande reflète l'assiette, floue ; plus haut, elle voit la table
    float t = max(vO.z - .62, 0.) / max(-ro.z, .035); vec2 p = vO.xy + ro.xy * min(t, 14.); float rp = length(p); vec2 uv = p / max(rp, 11.6) * 11.6 / 24. + .5; uv.y = 1. - uv.y; vec3 bas = pow(textureLod(uDessus, uv, 3.5).rgb, vec3(2.2)) * 1.5; bas = mix(bas, vec3(.10, .125, .068), smoothstep(9.6, 13.4, rp)) * (.35 + .65 * smoothstep(.0, 2.6, t)); re = mix(re, bas * vec3(1., .90, .82) * .95, (1. - smoothstep(-.06, .10, ro.z)));
    float ext = mix(.10, 1., smoothstep(-.60, -.05, dot(normalize(vO.xy), (transpose(uRot) * n).xy))); fr *= ext;      // à l'intérieur, il ne voit que les vermicelles
    re += vec3(1., .94, .87) * .55 * exp(-(r.x + .66) * (r.x + .66) * 25.) * (1. - smoothstep(-.8, -.3, r.y)) * (1. - uOmbre);      // une longue fenêtre, à gauche
    c = c * mix(.42, 1., o) * a + (re * fr * .78 + vec3(1., .95, .88) * pow(max(dot(n, h), 0.), 34.) * .11 * ext) * mix(.2, 1., o); vec3 D = normalize(vec3(-.62, -.72, .30)); float dv = max(dot(n, D), 0.) * (1. - uOmbre); c += vec3(.055, .027, .016) * dv * dv + vec3(1., .93, .86) * pow(max(dot(n, normalize(D + v)), 0.), 16.) * .050 * (1. - uOmbre) * (.8 + .5 * g); if (!gl_FrontFacing) c = vec3(.030, .014, .008);
  } else { vec3 r = reflect(-v, n); float fr = .03 + .4 * pow(rase(n, v), 5.); c = c * mix(.52, 1., o) * a + piece(r, .10) * fr * .10 * o; }
  s = vec4(ecran(c), 1.); }`;
  const V_ASS = COMMUN + POS + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; uniform float uSerreA; centroid out vec3 vM, vN, vO, vC; void main() { vO = aP; vC = aC * aC * 1.5; vec3 p = aP; float r = length(p.xy); if (r > 7.) p.xy *= (7. + (r - 7.) * uSerreA) / r; vM = monde(p); vN = uRot * aN; gl_Position = projette(vM); }`;
  const F_ASS = COMMUN + PIECE + `
centroid in vec3 vM, vN, vO, vC; uniform vec3 uOeil; uniform sampler2D uDessus, uDessus2; uniform float uK2; out vec4 s;
void main() { vec3 n = normalize(vN), v = normalize(uOeil - vM); float ra = length(vO.xy); vec2 q = vO.xy * min(1., 11.3 / max(ra, .01)) / 24. + .5; q.y = 1. - q.y; vec3 c = pow(texture(uDessus, q).rgb, vec3(2.2)) * 1.5; if (uK2 > 0.) c = mix(c, pow(texture(uDessus2, q).rgb, vec3(2.2)) * 1.5, uK2);
  c = mix(c, vC, smoothstep(11.10, 11.42, ra) * (1. - uOmbre));      // la tranche : sa propre lumière, calculée point par point (dans l'œil, elle reste blanche)
  float o = ombreLid(vM), a = creuxLid(vM); vec3 r = reflect(-v, n); float fr = .04 + .7 * pow(rase(n, v), 5.); c = c * mix(vec3(.60, .60, .47), vec3(1.), o) * mix(vec3(.80, .84, .62), vec3(1.), a) * (.35 + .65 * a) + piece(r, .06) * fr * .34 * mix(.2, 1., o) * a; s = vec4(ecran(c) + grain(gl_FragCoord.xy) * .0055, 1.); }`;
  const V_DOME = COMMUN + POS + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform float uPup; centroid out vec3 vM, vN, vO;
void main() { vec3 p = aP; p.xy *= uPup; if (p.z > ${ZD.toFixed(2)}) p.z = ${ZD.toFixed(2)} + (p.z - ${ZD.toFixed(2)}) * uPup; vO = p; vM = monde(p); vN = uRot * aN; gl_Position = projette(vM); }`;
  const F_DOME = COMMUN + PIECE + `
centroid in vec3 vM, vN, vO; uniform vec3 uOeil; uniform mat3 uRot; uniform sampler2D uDessus; uniform float uCoupe, uPup, uTemps, uOnde; out vec4 s;
void main() { if (vO.y < uCoupe) discard; vec3 n = normalize(vN), v = normalize(uOeil - vM); if (!gl_FrontFacing) { s = vec4(ecran(vec3(.030, .014, .008)), 1.); return; }
  // un glaçage n'est jamais une bille parfaite ; et il ondule un peu quand la pupille s'ouvre
  vec3 q = vO * .55 + 3.; float e = .05; float b = bruit(q); vec3 g = vec3(bruit(q + vec3(e, 0, 0)) - b, bruit(q + vec3(0, e, 0)) - b, bruit(q + vec3(0, 0, e)) - b) / e; n = normalize(n - (g - n * dot(g, n)) * .035);
  if (uOnde > .001) { float rr = length(vO.xy) / uPup; n = normalize(n + vec3(vO.xy / max(rr * uPup, .05), 0.) * sin(rr * 5.2 - uTemps * 15.) * uOnde); }
  float o = ombreLid(vM), a = creuxLid(vM); vec3 r = reflect(-v, n); float nv = clamp(dot(n, v), 0., 1.), fr = .045 + .955 * pow(1. - nv, 5.);
  vec3 c = piece(r, 0.); c = mix(c * mix(.05, 1., smoothstep(.0, .9, o)), c, 1. - uOmbre);
  // ce qui descend vers le nid et l'assiette : on regarde où le rayon les touche
  vec3 ro = transpose(uRot) * r; if (ro.z < .05) { float t = max(vO.z - 1.75, .0) / max(-ro.z, .02); vec2 p = vO.xy + ro.xy * min(t, 9.); float rp = max(length(p), .01);
    float q = REXT - .12 - (REXT - RD0 - .28) * exp(-max(rp - RD0 * uPup, 0.) / 1.5);      // les vermicelles proches, étirés : le reflet reste dans le nid
    vec2 uv = p / rp * q / 24. + .5; uv.y = 1. - uv.y; vec3 bas = pow(textureLod(uDessus, uv, 0.).rgb, vec3(2.2)) * 1.5 * mix(.40, 1., o) * a; c = mix(c, bas, (1. - smoothstep(-.62, .02, ro.z))); }
  c = c * fr + vec3(.010, .0045, .0025); s = vec4(ecran(c), 1.); }`;
  // la table : seule l'ombre se dessine, la couleur est celle de la page
  const V_TABLE = COMMUN + POS + `
layout(location=0) in vec3 aP; uniform float uSerreA; out vec3 vM; void main() { vM = aP * 30.; gl_Position = projette(vM * mix(1., (7. + 4.6 * uSerreA) / 11.6, .92)); }`;
  const F_TABLE = COMMUN + `
in vec3 vM; uniform sampler2D uTexOmbre; uniform float uForce; uniform vec3 uFonce; out vec4 s;
void main() { vec2 q = vM.xy / 60. + .5; q.y = 1. - q.y; float o = texture(uTexOmbre, q).r; float a = (1. - o) * uForce; a *= (1. - smoothstep(24., 30., length(vM.xy))); a = max(a + grain(gl_FragCoord.xy) * .0065 * smoothstep(.0, .003, a), 0.); s = vec4(uFonce * a, a); }`;
  // les paupières : la page elle-même, épaisse comme une pâte d'amande
  const V_LID = COMMUN + POS + `
layout(location=0) in vec3 aP; out vec2 vP; void main() { vP = aP.xy * vec2(24., 20.); vec4 q = projette(vec3(vP, 0.)); gl_Position = vec4(q.xy, 0., q.w); }`;
  const F_MASQUE = COMMUN + `
in vec2 vP; out vec4 s; void main() { float d = dist(vP), f = fwidth(d) * .75 + 1e-4; s = vec4(smoothstep(-f, f, d)); }`;
  const F_LID = COMMUN + `
in vec2 vP; uniform sampler2D uCils; uniform vec4 uCilsZone; uniform float uRelief, uForceCils, uGrain; uniform vec3 uFonce, uClair; out vec4 s;
float haut(vec2 p) {                                        // relief de la page autour de l'œil
  float e = -dist(p); float b = .62, h = 0.; if (e < b) { float k = 1. - clamp(e, 0., b) / b; h -= b * (1. - sqrt(max(1. - k * k, 0.))) * 1.05 * (1. - smoothstep(uLid.w - 1.3, uLid.w + .5, abs(p.x) * (1. - uLid.z))); }
  float g = exp(-pow(abs(p.x) / 9.5, 3.) - pow(abs(p.y + .2) / 6.6, 2.6)); h += .85 * g;                                       // l'œil bombe sous la page
  vec2 bo = bords(p.x); float pli = p.y - bo.x - (1.05 + .55 * uLid.x) * pow(max(1. - p.x * p.x / (uLid.w * uLid.w * 1.0816), 0.), .6); h -= .16 * exp(-pli * pli * 14.) * (1. - smoothstep(6., 9.6, abs(p.x))) * uLid.x;      // le pli de la paupière
  return h; }
void main() {
  float d = dist(vP), f = fwidth(d) * .75 + 1e-4, dehors = 1. - smoothstep(-f, f, d) * smoothstep(.0, .03, uLid.x), e = .03; vec2 g = vec2(haut(vP + vec2(e, 0.)) - haut(vP - vec2(e, 0.)), haut(vP + vec2(0., e)) - haut(vP - vec2(0., e))) / (2. * e) * uRelief;
  vec3 n = normalize(vec3(-g, 1.)); float l = (.62 * max(dot(n, L), 0.) / L.z + .38 * (.5 + .5 * n.z)); float x = l - 1.; vec2 uc = (vP - uCilsZone.xy) / uCilsZone.zw; float oc = 0.;
  if (uForceCils > 0.) { for (int i = 0; i < 24; i++) { float r = sqrt((float(i) + .5) / 24.), t = float(i) * 2.39996; oc += texture(uCils, uc + vec2(cos(t), sin(t) * 1.2) * r * .0078).r; } vec2 bz = (1. - smoothstep(.47, .5, abs(uc - .5))); oc = oc / 24. * uForceCils * bz.x * bz.y; }
  float som = clamp(-x * 1.05, 0., .92); som = 1. - (1. - som) * (1. - oc * .62); float cl = clamp(x * 1.2, 0., .6) * (1. - oc);
  // la fente, quand l'œil est fermé
  float fente = (1. - smoothstep(.0, .16, abs(d))) * (1. - smoothstep(.0, .10, uLid.x)) * (1. - smoothstep(uLid.w - 1.6, uLid.w + .05, abs(vP.x))); som = max(som, fente * .86);
  float gr = grain(gl_FragCoord.xy) * .0065 * uGrain * smoothstep(.0, .003, som + cl); if (som > cl) som = max(som + gr, 0.); else cl = max(cl + gr, 0.); s = (vec4(uFonce * som, som) + vec4(uClair * cl, cl) * (1. - som)) * dehors; }`;
  const V_CIL = COMMUN + POS + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; uniform mat4 uCil; uniform vec4 uPlat; centroid out vec3 vM, vN, vO;
void main() { vO = aP; vec4 m = uCil * vec4(aP, 1.); vM = m.xyz; vN = mat3(uCil) * aN; if (uPlat.w > .5) { vec2 q = vM.xy - L.xy / L.z * max(vM.z, 0.); gl_Position = vec4((q - uPlat.xy) / uPlat.z * 2. - 1., 0., 1.); gl_Position.xy = (q - uPlat.xy) / vec2(uPlat.z, uPlat.z * .8333) * 2. - 1.; } else { vec4 p = projette(vM); gl_Position = p; } }`;
  const F_CIL = COMMUN + PIECE + `
centroid in vec3 vM, vN, vO; uniform vec3 uOeil; uniform vec4 uPlat; uniform float uVoile; out vec4 s;
void main() { if (uPlat.w > .5) { s = vec4(1.); return; } vec3 n = normalize(vN), v = normalize(uOeil - vM); float g = bruit(vO * vec3(16., 2.6, 16.)) - .5, g2 = bruit(vO * vec3(34., 9., 34.)) - .5; n = normalize(n + vec3(g, 0., -g) * .34 + vec3(g2, 0., g2) * .16);
  float nl = max(dot(n, L), 0.); vec3 r = reflect(-v, n); float fr = .05 + .5 * pow(rase(n, v), 5.); vec3 c = vec3(.026, .0135, .0085) * (.45 + 1.7 * nl) * (1. + g * .5) + piece(r, .20) * fr * .20 + vec3(.55, .62, .42) * .035 * max(-n.z, 0.); s = vec4(ecran(c), 1.) * uVoile; }`;
  const V_COUPE = COMMUN + POS + `
layout(location=0) in vec3 aP; uniform float uCoupe; out vec3 vM, vO; void main() { vO = vec3(aP.x * 5.6, uCoupe, mix(.4, 5.6, aP.y * .5 + .5)); vM = monde(vO - vec3(0., .03, 0.)); gl_Position = projette(vM); }`;
  const F_COUPE = COMMUN + `
in vec3 vM, vO; uniform sampler2D uSection; out vec4 s; 
void main() { float r = sqrt(vO.x * vO.x + vO.y * vO.y), x = r + (bruit(vec3(vO.x * 5., vO.z * 6., 2.)) - .5) * .045 * smoothstep(.1, 1.2, -vO.y); vec2 gx = vec2(dFdx(vO.x) / 11.2, -dFdx(vO.z) / 5.2), gy = vec2(dFdy(vO.x) / 11.2, -dFdy(vO.z) / 5.2); float z = vO.z; if (z < 1.24 && r < 4.94) { x = abs(vO.x); z = min(z, 1.20); } x -= .035 * smoothstep(4.95, 5.05, x); if (r > 5.3) discard;      // le biscuit remplit tout le disque ; à son bord du haut, ne pas mordre sur la crème
  float zt = 1. - (z - .4) / 5.2, w = smoothstep(-.7, .7, vO.x); vec4 t = mix(textureGrad(uSection, vec2(.5 - x / 11.2, zt), gx, gy), textureGrad(uSection, vec2(.5 + x / 11.2, zt), gx, gy), w); if (t.a < .02) discard;
  // tranchée presque à plat, la coque s'étirerait en longs traits : elle garde un grain régulier
  float coque = (1. - smoothstep(.28, .42, max(t.r, max(t.g, t.b)))) * step(1.24, vO.z) * step(r, 3.) * smoothstep(.12, .45, 1. - abs(vO.x) / max(r, .01)); t.rgb = mix(t.rgb, vec3(.245, .172, .142) * (.90 + .14 * bruit(vec3(vO.xz * 14., 5.)) + .08 * bruit(vec3(vO.xz * 40., 9.))), coque * t.a); s = t; }`;

  /* ------------------------------------------------------------ géométrie */
  function tour(profil, n, envers) {               // un profil (r, z) tourné autour de l'axe ; normales lissées ; envers : le profil monte par l'extérieur
    const m = profil.length / 2, q = envers ? -1 : 1, P = new Float32Array(m * n * 3), N = new Float32Array(m * n * 3), I = [];
    for (let i = 0; i < m; i++) { const a = Math.max(0, i - 1), b = Math.min(m - 1, i + 1), dr = profil[b * 2] - profil[a * 2], dz = profil[b * 2 + 1] - profil[a * 2 + 1], l = Math.hypot(dr, dz) || 1;
      for (let j = 0; j < n; j++) { const t = j / n * 2 * Math.PI, c = Math.cos(t), s = Math.sin(t), k = (i * n + j) * 3; P[k] = profil[i * 2] * c; P[k + 1] = profil[i * 2] * s; P[k + 2] = profil[i * 2 + 1]; N[k] = -dz / l * c * q; N[k + 1] = -dz / l * s * q; N[k + 2] = dr / l * q;
        if (i + 1 < m) { const j2 = (j + 1) % n, A = i * n + j, B = i * n + j2, C = B + n, D = A + n; if (envers) I.push(A, B, D, B, C, D); else I.push(A, D, B, B, D, C); } } }
    return { P, N, I: new Uint32Array(I) };
  }
  function normalesDe(P, nl, nv) {                 // normales d'une grille fermée (gousses)
    const N = new Float32Array(P.length);
    for (let i = 0; i < nl; i++) for (let j = 0; j < nv; j++) { const a = (Math.min(i + 1, nl - 1) * nv + j) * 3, b = (Math.max(i - 1, 0) * nv + j) * 3, c = (i * nv + (j + 1) % nv) * 3, d = (i * nv + (j + nv - 1) % nv) * 3, k = (i * nv + j) * 3;
      const u = [P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]], v = [P[c] - P[d], P[c + 1] - P[d + 1], P[c + 2] - P[d + 2]], n = norme([v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]]); N[k] = n[0]; N[k + 1] = n[1]; N[k + 2] = n[2]; }
    return N;
  }
  function fils(D, nv) {                           // les vermicelles, regonflés à partir de leur ligne de milieu
    const n = D.fil_n, R = D.fil_r, Q = D.fil_p, tot = Q.length / 3, P = new Float32Array(tot * nv * 3), N = new Float32Array(tot * nv * 3), I = []; let deb = 0;
    for (let k = 0; k < n.length; k++) { const m = n[k];
      for (let i = 0; i < m; i++) { const g = q => [Q[(deb + q) * 3] / 4000, Q[(deb + q) * 3 + 1] / 4000, Q[(deb + q) * 3 + 2] / 4000], a = g(Math.max(0, i - 1)), b = g(Math.min(m - 1, i + 1)), c = g(i), T = norme([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), U = norme([-T[2] * T[0], -T[2] * T[1], 1 - T[2] * T[2]]), V = [T[1] * U[2] - T[2] * U[1], T[2] * U[0] - T[0] * U[2], T[0] * U[1] - T[1] * U[0]];
        for (let j = 0; j < nv; j++) { const t = j / nv * 2 * Math.PI, x = Math.cos(t), y = Math.sin(t), o = ((deb + i) * nv + j) * 3; for (let e = 0; e < 3; e++) { const h = x * U[e] + y * V[e]; N[o + e] = h; P[o + e] = c[e] + h * R[k]; }
          if (i + 1 < m) { const j2 = (j + 1) % nv, A = (deb + i) * nv + j, B = (deb + i) * nv + j2, C = B + nv, E = A + nv; I.push(A, B, E, B, C, E); } } }
      deb += m; }
    return { P, N, I: new Uint32Array(I) };
  }

  /* ------------------------------------------------------------ moteur */
  /* un fichier du site, ou sa copie rangée dans la page quand tout tient en un seul fichier (window.FICHIERS, en base 64) */
  async function lis(base, u) {
    const t = window.FICHIERS && window.FICHIERS[u]; if (t) { const s = atob(t), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }
    const r = await fetch(base + u); if (!r.ok) throw new Error(u + ' : ' + r.status); return r.arrayBuffer();
  }
  async function charge(base) {
    const b = await lis(base, 'data/gateau.bin'), n = new Uint32Array(b, 0, 1)[0], t = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), d0 = 4 + n, D = { t };
    const T = { u1: Uint8Array, u2: Uint16Array, i2: Int16Array, f4: Float32Array }; for (const k in t) if (Array.isArray(t[k]) && typeof t[k][1] === 'string') { const [o, ty, f] = t[k], c = T[ty], l = f.reduce((a, x) => a * x, 1); D[k] = new c(b.slice(d0 + o, d0 + o + l * c.BYTES_PER_ELEMENT)); }
    return D;
  }
  const image = async (base, u) => createImageBitmap(new Blob([await lis(base, u)], { type: 'image/webp' }), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });

  function Oeil(toile) {
    const gl = toile.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!gl) return null;
    const par = gl.getExtension('KHR_parallel_shader_compile'), prog = {}, etat = { pret: false }; this.gl = gl; this.toile = toile; this.etat = etat;
    const src = { cuit: [V_CUIT, F_CUIT], ass: [V_ASS, F_ASS], dome: [V_DOME, F_DOME], table: [V_TABLE, F_TABLE], masque: [V_LID, F_MASQUE], lid: [V_LID, F_LID], cil: [V_CIL, F_CIL], coupe: [V_COUPE, F_COUPE] };
    for (const k in src) { const p = gl.createProgram(); [gl.VERTEX_SHADER, gl.FRAGMENT_SHADER].forEach((t, i) => { const s = gl.createShader(t); gl.shaderSource(s, src[k][i]); gl.compileShader(s); gl.attachShader(p, s); p['s' + i] = s; }); gl.linkProgram(p); prog[k] = { p, u: null }; }
    const fini = () => Object.values(prog).every(q => q.p && (!par || gl.getProgramParameter(q.p, par.COMPLETION_STATUS_KHR)));
    this.prepare = async (base, img) => {
      const [D, ...im] = await Promise.all([charge(base), ...img.map(u => image(base, u))]); while (!fini()) await new Promise(r => setTimeout(r, 16));
      for (const k in prog) { const q = prog[k]; if (!gl.getProgramParameter(q.p, gl.LINK_STATUS)) throw new Error(k + ' : ' + gl.getShaderInfoLog(q.p.s0) + gl.getShaderInfoLog(q.p.s1) + gl.getProgramInfoLog(q.p)); q.u = {}; const n = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(q.p, i); q.u[a.name] = [gl.getUniformLocation(q.p, a.name), a.type]; } }
      const M = this.M = {};
      const maille = (P, N, I, C) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); [[P, 3, gl.FLOAT, false], [N, 3, gl.FLOAT, false], [C, 3, gl.UNSIGNED_BYTE, true]].forEach((a, i) => { if (!a[0]) return; gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, a[0], gl.STATIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, a[1], a[2], a[3], 0, 0); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, I, gl.STATIC_DRAW); gl.bindVertexArray(null); return { v, n: I.length }; };
      const f = fils(D, D.t.nv); M.nid = maille(f.P, f.N, f.I, D.fil_c); let g = tour(D.cer_p, 120, true); M.cercle = maille(g.P, g.N, g.I, D.cer_c);
      const deb = D.t.ass_deb; g = tour(D.ass_p, 100); M.dessous = maille(g.P, g.N, g.I.slice((deb + 14) * 600), D.ass_c); g = tour(D.ass_p.slice(0, (deb + 15) * 2), 100); M.dessus = maille(g.P, g.N, g.I, D.ass_c.slice(0, (deb + 15) * 300));
      const pf = new Float32Array(24); for (let i = 0; i < 12; i++) { const r = 2.74 + (5.07 - 2.74) * i / 11, x = borne((r - RD) / (REXT - RD), 0, 1); pf[i * 2] = r; pf[i * 2 + 1] = 1.40 + .30 * Math.pow(1 - x, 1.3) + .10 * Math.sin(Math.PI * x); } g = tour(pf, 60); M.fond = maille(g.P, g.N, g.I, new Uint8Array(g.P.length).map((_, i) => [52, 34, 24][i % 3])); g = tour(D.dome_p, 128); M.dome = maille(g.P, g.N, g.I);
      M.gousses = []; const [ng, nl, nv] = D.t.gou; for (let k = 0; k < ng; k++) { const P = new Float32Array(D.gou_p.slice(k * nl * nv * 3, (k + 1) * nl * nv * 3)).map(x => x / 4000), I = []; for (let i = 0; i < nl - 1; i++) for (let j = 0; j < nv; j++) { const a = i * nv + j, b = i * nv + (j + 1) % nv; I.push(a, b, a + nv, b, b + nv, a + nv); } M.gousses.push(maille(P, normalesDe(P, nl, nv), new Uint32Array(I))); }
      M.carre = maille(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), null, new Uint32Array([0, 1, 2, 0, 2, 3]));
      const texture = (b, mip) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, b); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameterf(gl.TEXTURE_2D, gl.TEXTURE_MAX_LOD, 5); }      // au bord de l'assiette, un point pouvait prendre la couleur moyenne de toute l'image
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
      this.tex = im.map(b => texture(b, true));
      this.cils = { t: gl.createTexture(), f: gl.createFramebuffer(), l: 768, h: 640 }; gl.bindTexture(gl.TEXTURE_2D, this.cils.t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, 768, 640); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, this.cils.f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.cils.t, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      etat.pret = true; };
    const pose = (nom, vals) => { const q = prog[nom]; gl.useProgram(q.p); for (const k in vals) { const u = q.u[k]; if (!u) continue; const v = vals[k]; switch (u[1]) { case gl.FLOAT: gl.uniform1f(u[0], v); break; case gl.FLOAT_VEC3: gl.uniform3fv(u[0], v); break; case gl.FLOAT_VEC4: gl.uniform4fv(u[0], v); break; case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u[0], false, v); break; case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u[0], false, v); break; case gl.SAMPLER_2D: gl.uniform1i(u[0], v); break; } } };
    const trace = m => { gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); };

    /* e : ouvre (0 à 1,1), rond (0 à 1), regard [x, y] (radians), pupille (.55 à 1), phi (0 dessus, 80° profil), coupe (-6 à 0),
           px (pixels par cm), x, y (centre, en pixels CSS), cils (0 à 1), onde, temps, monte (0 à 1 : l'assiette affleure) */
    this.dessine = e => {
      const l = toile.width, h = toile.height, dpr = e.dpr, ec = [2 * e.px * dpr / l, 2 * e.px * dpr / h], D0 = 62, c = Math.cos(e.phi), s = Math.sin(e.phi), cible = e.cible || [0, 0, 0];
      const vue = new Float32Array([1, 0, 0, 0, c, s, 0, -s, c]), dos = [0, -s, c], oeil = [cible[0] + dos[0] * D0, cible[1] + dos[1] * D0, cible[2] + dos[2] * D0];
      const cx = Math.cos(e.regard[0]), sx = Math.sin(e.regard[0]), cy = Math.cos(e.regard[1]), sy = Math.sin(e.regard[1]);
      const rot = new Float32Array([cx, sx * sy, -sx * cy, 0, cy, sy, sx, -cx * sy, cx * cy]);      // colonnes ; regard x tourne autour de y, regard y autour de x
      const o = borne(e.ouvre, 0, 1.12), suit = e.regard[1] * 5.2, lid = [o, borne(o * 1.15, 0, 1), e.rond, mel(9.3, 11.72, e.rond)], lid2 = [4.75 + suit * .55, 4.55 - suit * .35, 2.5, 0];
      const fond = mel(-PROF, 0, e.monte), large = Math.max(mel(1.42, 1, lisse(.35, .9, e.rond)), (lid[3] + .3) * (D0 - fond) / D0 / 11.6), serre = (e.serre == null ? 1 : e.serre) * mel(large, 1, lisse(.86, 1, e.rond));      // tant que la page a du relief, l'assiette dépasse sous les paupières ; elle reprend ensuite sa taille
      const U = { uLid: lid, uLid2: lid2, uOmbre: 1 - lisse(.55, 1, e.rond), uVue: vue, uCible: cible, uOeil: oeil, uPlace: [ec[0], ec[1], 2 * e.x * dpr / l - 1, 1 - 2 * e.y * dpr / h], uDist: D0, uRot: rot, uFond: fond, uTaille: 1, uPup: e.pupille, uCoupe: e.coupe, uTemps: e.temps, uOnde: e.onde || 0, uSerreA: serre, uFonce: e.fonce, uClair: e.clair };
      const T = this.tex, lie = (i, t) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); };
      // ombre des cils, à part
      const cils = e.cils > .01 ? placeCils(e, lid, lid2) : [], za = mel(30, 42, e.rond), zone = [-za / 2, mel(-12.5, -10, e.rond), za, za * .8333];
      if (cils.length) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.cils.f); gl.viewport(0, 0, this.cils.l, this.cils.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); pose('cil', { ...U, uPlat: [zone[0], zone[1], za, 1], uVoile: 1 }); for (const q of cils) { pose('cil', { uCil: q.m }); trace(this.M.gousses[q.g]); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
      gl.viewport(0, 0, l, h); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); lie(0, T[0]); lie(1, T[1]); lie(2, this.cils.t); if (T[2]) lie(3, T[2]); if (T[3]) lie(4, T[3]);
      if (o > .003) {
        gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND);
        if (e.monte > .5) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); pose('table', { ...U, uTexOmbre: 1, uForce: lisse(.6, 1, e.monte) }); trace(this.M.carre); gl.depthMask(true); gl.disable(gl.BLEND); }
        pose('ass', { ...U, uDessus: 0, uDessus2: 3, uK2: T[2] ? lisse(-4.8, -.4, e.coupe) : 0 }); trace(this.M.dessus);
        pose('cuit', { ...U, uGenre: 0, uNid: 0, uSerre: 0, uDessus: 0 }); if (e.phi > .3) trace(this.M.dessous);
        pose('cuit', { uGenre: 2 }); trace(this.M.cercle); pose('cuit', { uGenre: 1, uNid: 1, uSerre: 1 }); trace(this.M.fond); trace(this.M.nid);
        pose('dome', { ...U, uDessus: 0 }); trace(this.M.dome);
        if (e.coupe > -5.2 && T[3]) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); pose('coupe', { ...U, uSection: 4 }); trace(this.M.carre); gl.disable(gl.BLEND); }
        gl.disable(gl.DEPTH_TEST);
        if (e.rond < .999) { gl.enable(gl.BLEND); gl.blendFunc(gl.ZERO, gl.SRC_ALPHA); pose('masque', U); trace(this.M.carre); }
      }
      gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const relief = 1 - lisse(.35, .86, e.rond); if (relief > .004) { pose('lid', { ...U, uCils: 2, uCilsZone: zone, uRelief: relief, uGrain: e.grain == null ? 1 : e.grain, uForceCils: cils.length ? e.cils : 0 }); trace(this.M.carre); }
      if (cils.length) { gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); pose('cil', { ...U, uPlat: [0, 0, 1, 0], uVoile: e.cils }); const passe = () => { for (const q of cils) { pose('cil', { uCil: q.m }); trace(this.M.gousses[q.g]); } };
        if (e.cils < .999) { gl.colorMask(false, false, false, false); passe(); gl.colorMask(true, true, true, true); }      // à moitié effacés : une seule épaisseur par point
        passe(); }
      // la toile vient de changer de taille : on attend que l'image soit faite. Sinon Safari montre la toile vide un quart de seconde sur un appareil lent.
      if (l !== this.vuL || h !== this.vuH) { this.vuL = l; this.vuH = h; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    };
    this.libere = () => { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); };
  }
  const lisse = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  /* neuf gousses plantées au bord de la paupière du haut ; elles basculent avec elle, en passant devant nous */
  const CILS = [-.86, -.66, -.45, -.225, 0, .225, .45, .66, .86].map((t, i) => ({ t, g: [1, 3, 0, 2, 0, 2, 0, 3, 1][i], l: [.66, .82, .93, 1.0, 1.04, 1.0, .93, .82, .66][i], v: t * 1.02 + [.02, -.03, .03, -.02, .0, .03, -.02, .03, -.03][i] }));
  function placeCils(e, lid, lid2) {
    const k = lid[2], rond = lisse(0, .3, k), w = lid[3], haut0 = Math.min(mel(mel(-lid2[2], mel(lid2[0], 11.72, k), lid[0]), 11.72, k), w), r = (w * w + haut0 * haut0) / (2 * haut0);
    const bord = x => { const t = x / lid[3], q = Math.max(1 - t * t, 0); return mel(mel(-lid2[2] * Math.pow(q, 1.12), mel(lid2[0], 11.72, k) * Math.pow(q, 1.22) * (1 - .10 * t * (1 - k)), lid[0]) + lid2[3], haut0 - r + Math.sqrt(Math.max(r * r - x * x, 0)), rond); };      // comme bords et dist, dans les nuanceurs
    return CILS.map(c => { const x = c.t * lid[3], y = bord(x), p = (bord(x + .1) - bord(x - .1)) / .2, a = mel(-1.42, 1.0, lisse(0, 1, lid[0])) + (e.cilsBat || 0);       // -90° : vers le bas ; 90° : vers le haut ; 0 : vers nous
      // le cil part dans l'axe de l'éventail (v), puis se penche de « a » autour de la tangente
      const miroir = c.t < -.01 ? -1 : 1, dir = [Math.sin(c.v) * (lid[0] < .5 ? 1 : 1), Math.cos(c.v)], sa = Math.sin(a), ca = Math.cos(a), Y = norme([dir[0] * Math.abs(sa) + p * 0, dir[1] * sa, ca]), X0 = norme([Math.cos(c.v) * miroir, -Math.sin(c.v) * Math.sign(sa || 1) * miroir * Math.abs(sa), 0]);
      const dxy = X0[0] * Y[0] + X0[1] * Y[1] + X0[2] * Y[2], X = norme([X0[0] - Y[0] * dxy, X0[1] - Y[1] * dxy, X0[2] - Y[2] * dxy]), Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]], k = c.l;
      return { g: c.g, m: new Float32Array([X[0] * k, X[1] * k, X[2] * k, 0, Y[0] * k, Y[1] * k, Y[2] * k, 0, Z[0] * k, Z[1] * k, Z[2] * k, 0, x, y, .12, 1]) }; });
  }
  window.Oeil = Oeil;
})();
