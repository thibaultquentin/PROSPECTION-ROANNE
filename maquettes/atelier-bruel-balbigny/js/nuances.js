// Les programmes de la carte graphique. La lampe, le ciel et les rebonds du soleil sont calculés d'avance (Blender) ;
// le bord de la grande porte qui glisse, les reflets, les lettres peintes et la réponse de l'image sont calculés ici.

const TETE = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D;
`;

const LUMIERE = `
uniform vec3 uCam, uVers, uAmpoule, uEtat; uniform vec4 uPorte, uEcran; uniform sampler3D uAgx; uniform sampler2D uGrains; uniform vec2 uContraste; uniform vec4 uTexte; uniform float uAppui;
const vec3 SOLEIL = vec3(6., 4.8, 3.36), CIEL = vec3(.86, 1.09, 1.55), LAMPE = vec3(1., .64, .32);

// la grande porte de l'atelier, vue depuis le point : ce qui passe entre son montant et le bord qui glisse
float cadre(vec3 p, vec3 d, float flou) {
  if (d.x > -.02) return 0.; float t = (p.x - uPorte.w) / -d.x, w = max(t * flou, .004); vec2 q = p.yz + d.yz * t;
  vec3 b = clamp(vec3(uPorte.x - q.x, q.x - uPorte.y, uPorte.z - q.y) / w + .5, 0., 1.); b *= b * (3. - 2. * b); return b.x * b.y * b.z * smoothstep(.0, .3, uPorte.x - uPorte.y);
}
vec3 lu(vec3 c, float e) { return c * c * e; }
float ggx(vec3 n, vec3 v, vec3 l, float a) { vec3 h = normalize(l + v); float nh = max(dot(n, h), 0.), a2 = a * a, q = nh * nh * (a2 - 1.) + 1.; return a2 / (3.14159 * q * q) * .25 / max(.1, dot(l, h) * dot(l, h)); }
vec3 fin(vec3 c) {                                            // le contraste tourne autour du gris moyen ; l'ombre se creuse un peu dans le coin où se lit le menu
  vec2 e = gl_FragCoord.xy / uEcran.xy; c *= 1. - uContraste.y * smoothstep(.76, 1.02, e.y) * smoothstep(.2, .55, e.x);
  c = (log2(max(c * uEcran.z, 1e-5)) + 2.4739) * uContraste.x - 2.4739; c = c * (1. / 14.5) + 10. / 14.5; c = texture(uAgx, clamp(c, 0., 1.) * (31. / 32.) + .5 / 32.).rgb;
  // sous le texte de l'accueil, l'ombre de l'escalier s'éclaircit comme si le sol lui renvoyait du jour : juste ce qu'il faut pour lire (page.js)
  vec2 q = max(abs(e - uTexte.xy) - uTexte.zw, 0.) * vec2(uEcran.x / uEcran.y, 1.); float k = dot(c, vec3(.3, .6, .1)); c += uAppui * k * (1. - smoothstep(0., .2, length(q))) * (1. - smoothstep(.4, .74, k));
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)) + uEcran.w * .37)); return c + (g - .5) / 150.;
}
`;

// ------------------------------------------------------------------ l'escalier et les ouvrages
export const PIECE = [TETE + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aL; layout(location=3) in vec2 aU; layout(location=4) in uvec2 aM;
uniform mat4 uVP; uniform vec3 uBas, uEtendue; uniform vec3 uCouleurs[20]; out vec3 vP, vN, vC; centroid out vec2 vL; out vec2 vU; flat out ivec2 vM; flat out float vT;
void main() { vP = uBas + aP * uEtendue; vN = aN; vL = vec2(aL.x, 1. - aL.y); vU = aU / 2000. / 1.1; vM = ivec2(aM); vC = uCouleurs[vM.x]; vT = float(aM.y) / 200.; gl_Position = uVP * vec4(vP, 1.); }`,
TETE + LUMIERE + `
in vec3 vP, vN, vC; centroid in vec2 vL; in vec2 vU; flat in ivec2 vM; flat in float vT; out vec4 sortie;
uniform sampler2D uBois, uNuit, uJour1, uJour2, uSoleil; uniform vec4 uEch; uniform float uVerre;
void main() {
  vec3 n = normalize(vN), v = normalize(uCam - vP), a = vC; int m = vM.x; float ru = .5, sp = .04, me = 0.; if (dot(n, v) < 0.) n = -n;
  if (m < 10) {                                               // le chêne et les autres bois : un même débit, teinté
    vec3 d = texture(uBois, vec2(vU.x, 1. - vU.y)).rgb; d = d * d * 2.2; float f = m == 8 ? 1.25 : m == 5 ? .8 : 1.; d = pow(max(d, .02), vec3(f)); a *= d * (1. - .42 * vT) * vec3(1.02, .985, .87); ru = .46 - .08 * d.g; sp = .035;
  } else if (m == 10) { a *= .92 + .16 * texture(uGrains, vU * 1.3).r; ru = .5; }
  else if (m == 11) { ru = .42; sp = .05; } else if (m == 12 || m == 13) { ru = .32; me = 1.; }
  vec3 nuit = lu(texture(uNuit, vL).rgb, uEch.x), jour = lu(texture(uJour1, vL).rgb, uEch.y) * uEtat.y + lu(texture(uJour2, vL).rgb, uEch.z) * uEtat.z;
  float s = texture(uSoleil, vL).r; s *= s; float pt = uEtat.y + uEtat.z > 0. ? cadre(vP, uVers, .0157) : 0.; vec3 dir = SOLEIL * s * pt * .3183;
  vec3 L = nuit * uEtat.x + jour + dir, c = a * L * (1. - me * .85);
  // reflets : la porte ouverte, le soleil, l'ampoule, et le mur clair tout autour
  float nv = clamp(dot(n, v), 0., 1.), fr = sp + (1. - sp) * pow(1. - nv, 5.) * (1. - ru); vec3 r = reflect(-v, n), F = mix(vec3(fr), a, me); float oc = min(1., dot(L, vec3(.33)) * 1.4);
  c += F * (CIEL * cadre(vP, r, .34 * ru + .06) * (uEtat.y + uEtat.z) * oc + L * (.55 + .30 * r.z));
  float nl = max(dot(n, uVers), 0.); if (nl > 0. && pt > 0.) c += SOLEIL * pt * min(1., s / max(nl, .06)) * F * min(ggx(n, v, uVers, ru * ru) * nl, 9.);
  vec3 la = uAmpoule - vP; float dl = dot(la, la); la /= sqrt(dl); float ll = max(dot(n, la), 0.); if (uEtat.x > 0.) c += LAMPE * uEtat.x * 4.8 / dl * min(1., dot(nuit, vec3(.6)) * dl / 4.8) * F * min(ggx(n, v, la, ru * ru) * ll, 14.);
  if (m == 16) c = LAMPE * vec3(1., 1.15, 1.5) * (60. * uEtat.x) + a * L;
  sortie = vec4(fin(c), 1.); if (m == 17) sortie.a = .16 + .5 * fr;
}`];

// ------------------------------------------------------------------ murs, sol, plafond
export const SALLE = [TETE + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec2 aL; layout(location=3) in float aM;
uniform mat4 uVP; out vec3 vP; out vec2 vL; flat out vec3 vN; flat out float vM;
void main() { vP = aP; vN = aN; vL = vec2(aL.x, 1. - aL.y); vM = aM; gl_Position = uVP * vec4(aP, 1.); }`,
TETE + LUMIERE + `
in vec3 vP; in vec2 vL; flat in vec3 vN; flat in float vM; out vec4 sortie;
uniform sampler2D uNuit, uJour1, uJour2, uFondN, uFondJ1, uFondJ2, uSoleil, uTaches, uCraie; uniform vec4 uEch, uSol, uPlan, uMur; uniform vec3 uCouleurs[20]; uniform float uTrace;
vec3 eclaire(vec2 l, float b) { return lu(textureLod(uNuit, l, b).rgb, uEch.x) * texture(uFondN, l).rgb * uEtat.x + lu(textureLod(uJour1, l, b).rgb, uEch.y) * texture(uFondJ1, l).rgb * uEtat.y + lu(textureLod(uJour2, l, b).rgb, uEch.z) * texture(uFondJ2, l).rgb * uEtat.z; }
void main() {
  vec3 a, v = normalize(uCam - vP), n = vN; float craie = 0.;
  if (vM < .5) {                                              // la dalle de béton, et le plan de la maison à la craie ; de loin, le grain se fond pour que sa répétition ne se voie pas
    vec2 t = (vP.xy - uSol.xy) / uSol.zw; float g = texture(uTaches, vec2(t.x, 1. - t.y)).r - .5, d = texture(uGrains, vP.xy / 2.4).b - .5, f = texture(uGrains, vP.yx / .47).r - .5;
    float e = 1. + g / 1.6 * 1.25 + d / 1.6 * 1.3 + f * .9 * smoothstep(40., 190., .47 / length(fwidth(vP.xy))); a = uCouleurs[19] * e * mix(vec3(1.), vec3(1.03, 1., .95), clamp(g * 4. + .5, 0., 1.));
    vec2 q = (vP.xy - uPlan.xy) / uPlan.zw; if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { craie = texture(uCraie, vec2(q.x, 1. - q.y)).r; craie *= (1.15 + 1.3 * f + .9 * d) * uTrace; a = mix(a, vec3(.92, .91, .87), clamp(craie, 0., .92)); }
  } else {                                                    // la chaux, passée à la brosse
    vec2 q = abs(n.y) > .5 ? vP.xz : abs(n.x) > .5 ? vP.yz : vP.xy; float g = texture(uGrains, q / 3.1).g - .5, f = texture(uGrains, q / .9 + .3).g - .5; a = uCouleurs[18] * (1. + g * .16 + f * .07); if (n.z < -.5) a *= vec3(.40, .33, .26);          // le plafond est en bois sombre
  }
  vec3 L = eclaire(vL, 0.); float s = texture(uSoleil, vL).r; s *= s; L += SOLEIL * s * cadre(vP, uVers, .0157) * .3183 * step(.001, uEtat.y + uEtat.z);
  vec3 c = a * L;
  if (vM < .5) {                                              // un béton lissé renvoie un peu du mur, à contre-jour
    vec3 r = reflect(-v, n); float nv = clamp(dot(n, v), 0., 1.), fr = (.02 + .55 * pow(1. - nv, 5.)) * (1. - .8 * clamp(craie, 0., 1.));
    if (r.y > .02) { float t = max(-vP.y / r.y, .01); vec3 h = vP + r * t; if (h.z < 7.2) { vec2 l = vec2(uMur.x + (h.x + 7.) * uMur.z, 1. - uMur.y - h.z * uMur.z); c += fr * uCouleurs[18] * (eclaire(l, clamp(log2(t * 18.), 1., 6.)) + SOLEIL * .3183 * pow(textureLod(uSoleil, l, clamp(log2(t * 30.), 1., 7.)).r, 2.) * cadre(h, uVers, .02 + .05 * t)); } }
    c += fr * CIEL * cadre(vP, r, .16) * (uEtat.y + uEtat.z);
  }
  sortie = vec4(fin(c), 1.);
}`];

// ------------------------------------------------------------------ les lettres, peintes à même la chaux
export const PEINT = [TETE + `
layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform vec4 uPose, uMur; out vec3 vP; out vec2 vQ, vL;
void main() { vQ = aQ; vP = vec3(uPose.x + aQ.x * uPose.z, 0., uPose.y + aQ.y * uPose.w); vL = vec2(uMur.x + (vP.x + 7.) * uMur.z, 1. - uMur.y - vP.z * uMur.z); gl_Position = uVP * vec4(vP, 1.); gl_Position.z -= .00008 * gl_Position.w; }`,
TETE + LUMIERE + `
in vec3 vP; in vec2 vQ, vL; out vec4 sortie; uniform sampler2D uNuit, uJour1, uJour2, uFondN, uFondJ1, uFondJ2, uSoleil, uMot; uniform vec4 uEch; uniform vec3 uTeinte; uniform vec2 uPasse;
void main() {
  float k = texture(uMot, vec2(vQ.x, 1. - vQ.y)).r, w = max(fwidth(k) * .8, .02); k = smoothstep(.5 - w, .5 + w, k); if (k < .004) discard;
  float g = texture(uGrains, vP.xz / 3.1).g - .5, f = texture(uGrains, vP.zx / .62).g - .5, h = texture(uGrains, vP.xz / .21).r - .5;
  if (uPasse.x < 1.) { float x = uPasse.x * 1.12 - .06 + .05 * f; k *= 1. - smoothstep(x - .02, x + .02, vQ.x); }       // le pinceau avance
  k *= clamp(.955 + f * .22 + h * .5 * smoothstep(.02, .10, abs(f)), 0., 1.) * uPasse.y;
  vec3 a = uTeinte * (1. + g * .20 + f * .30), L = lu(texture(uNuit, vL).rgb, uEch.x) * texture(uFondN, vL).rgb * uEtat.x + lu(texture(uJour1, vL).rgb, uEch.y) * texture(uFondJ1, vL).rgb * uEtat.y + lu(texture(uJour2, vL).rgb, uEch.z) * texture(uFondJ2, vL).rgb * uEtat.z;
  float s = texture(uSoleil, vL).r; L += SOLEIL * s * s * cadre(vP, uVers, .0157) * .3183 * step(.001, uEtat.y + uEtat.z); sortie = vec4(fin(a * L), k);
}`];

// ------------------------------------------------------------------ ce qui est écrit sur les marches, sur l'autre mur ou au sol
// Posé en multipliant l'image déjà dessinée : l'encre garde ainsi l'ombre, le soleil et le fil du bois qui sont dessous.
export const ECRIT = [TETE + `
layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform vec3 uO, uX, uZ; out vec3 vP; out vec2 vQ;
void main() { vQ = aQ; vP = uO + uX * aQ.x + uZ * aQ.y; gl_Position = uVP * vec4(vP, 1.); gl_Position.z -= .00006 * gl_Position.w; }`,
TETE + `
in vec3 vP; in vec2 vQ; out vec4 sortie; uniform sampler2D uMot, uGrains; uniform vec3 uX, uZ, uEncre; uniform vec4 uPasse;
void main() {
  float k = texture(uMot, vec2(vQ.x, 1. - vQ.y)).r, w = max(fwidth(k) * .8, .02); k = smoothstep(.5 - w, .5 + w, k); if (k < .004) discard;
  vec2 q = abs(uX.x) > abs(uX.y) ? vP.xz : vP.yz; if (abs(uZ.z) < .5) q = vP.xy; float f = texture(uGrains, q / .62).g - .5, h = texture(uGrains, q / uPasse.w).r - .5;
  if (uPasse.x < 1.) { float x = uPasse.x * 1.12 - .06 + .05 * f; k *= 1. - smoothstep(x - .02, x + .02, vQ.x); }
  k *= uPasse.y * mix(clamp(.95 + f * .24, 0., 1.), clamp(.78 + 2.1 * h + 1.1 * f, .12, 1.), uPasse.z);
  float a = min(uEncre.r, min(uEncre.g, uEncre.b)); a = min(a, 1.); sortie = vec4(k * (uEncre - a), 1. - k * (1. - a));
}`];

// ------------------------------------------------------------------ les joints entre les planches et autour des tiroirs
// Plus fins qu'un point de l'écran, ils y sautaient en pointillés. Ici un trait d'au moins un point de large, d'autant plus pâle que le joint est fin.
export const TRAIT = [TETE + `
layout(location=0) in vec2 aQ; layout(location=1) in vec3 aA; layout(location=2) in vec3 aB; layout(location=3) in vec3 aC;
uniform mat4 uVP; uniform vec3 uBas, uEtendue, uCam; uniform vec4 uEcran; out vec3 vK;
void main() {
  vec3 A = uBas + aA * uEtendue, B = uBas + aB * uEtendue, C = aC * 1e-6, P = aQ.x < .5 ? A : B; vec4 a = uVP * vec4(A, 1.), b = uVP * vec4(B, 1.); gl_Position = vec4(2., 2., 2., 1.); vK = vec3(0.);
  if (min(a.w, b.w) < .1 || dot(cross(C, B - A), uCam - A) <= 0.) return;                   // derrière l'œil, ou vu de dos
  vec2 r = uEcran.xy * .5, d = normalize((b.xy / b.w - a.xy / a.w) * r + 1e-6); vec4 p = aQ.x < .5 ? a : b, q = uVP * vec4(P + C, 1.);
  float w = max(abs(dot((q.xy / q.w - p.xy / p.w) * r, vec2(-d.y, d.x))), .02), e = max(w, 1.) * .5 + .75, s = aQ.y * 2. - 1.;
  vK = vec3(s * e, max(w, 1.) * .5, min(w, 1.)); gl_Position = uVP * vec4(P + C * (s * e / w), 1.); gl_Position.z -= .00001 * gl_Position.w;
}`, TETE + `in vec3 vK; out vec4 sortie; void main() { sortie = vec4(0., 0., 0., 1. - .8 * vK.z * clamp(vK.y + .5 - abs(vK.x), 0., 1.)); }`];

// ------------------------------------------------------------------ la sciure en suspension, le halo de l'ampoule
export const POUSSIERE = [TETE + `
layout(location=0) in vec4 aG; layout(location=1) in vec4 aH; uniform mat4 uVP; uniform vec3 uCam, uVers, uEtat; uniform vec4 uPorte, uEcran, uZone; uniform float uFoc; out float vF;
float cadre(vec3 p) { float t = (p.x - uPorte.w) / -uVers.x; vec2 q = p.yz + uVers.yz * t; vec3 b = clamp(vec3(uPorte.x - q.x, q.x - uPorte.y, uPorte.z - q.y) / .25 + .5, 0., 1.); return b.x * b.y * b.z; }
void main() {
  float t = uEcran.w; vec3 p = uZone.xyz + (aG.xyz - .5) * uZone.w * vec3(1., 1., .62);
  p += .14 * vec3(sin(t * .23 * (.5 + aH.x) + aH.y * 6.3), sin(t * .19 * (.5 + aH.y) + aH.z * 6.3), sin(t * .15 * (.5 + aH.z) + aH.x * 6.3)) - vec3(0., 0., .02 * sin(t * .1 + aG.w * 6.3));
  float r = .0010 + .0026 * aH.w * aH.w, d = length(p - uCam); gl_Position = uVP * vec4(p, 1.); float s = r * 2. * uFoc / max(gl_Position.w, .05);
  vF = (uEtat.y + uEtat.z) * cadre(p) * (.30 + .70 * aH.x) * smoothstep(.3, 1.1, d) * (1. - smoothstep(uZone.w * .3, uZone.w * .75, d)) * (.65 + .35 * sin(t * (.8 + 1.7 * aH.z) + aH.w * 40.)) * step(.03, p.z) * step(p.y, -.03);
  vF *= min(1., s * s / 2.2); gl_PointSize = clamp(s, 1.5, 9.); if (vF < .003 || gl_Position.w < .1) gl_Position = vec4(2., 2., 2., 1.);
}`, TETE + `in float vF; out vec4 sortie; void main() { vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1.) discard; sortie = vec4(vec3(1., .93, .80) * (1. - d) * vF * .62, 0.); }`];

export const HALO = [TETE + `
layout(location=0) in vec2 aQ; uniform mat4 uVP; uniform vec3 uAmpoule; uniform vec4 uTaille; out vec2 vQ;
void main() { vQ = aQ * 2. - 1.; vec4 c = uVP * vec4(uAmpoule, 1.); gl_Position = c + vec4(vQ * uTaille.xy, -.02, 0.) ; }`,
TETE + `in vec2 vQ; out vec4 sortie; uniform vec4 uTaille; void main() { float d = length(vQ); if (d > 1.) discard; float k = pow(1. - d, 3.2) * .5 + .35 * pow(max(0., 1. - d * 4.5), 2.); sortie = vec4(vec3(1., .74, .42) * k * uTaille.z, 0.); }`];
