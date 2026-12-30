// Le cuir du ballon, en direct : rainures et picots calculés à toute distance, sans image.
// Même dessin que fabrication/ballon.py, les coins arrondis en plus (on les voit de très près) : 1 = le rayon du ballon, repère du ballon (x à droite, y vers le fond, z en haut).
export const CUIR = `
const float PI = 3.14159265, DEMI = .027, FOND = .020;
float NB = 38000., PAS = .018185, BOSSE = .0036;   // un petit ballon a des picots un peu plus gros (voir grossir), sinon ils disparaissent
void grossir(float k) { PAS *= k; BOSSE *= k; NB = floor(12.56637 / (PAS * PAS)); }

// Deux rainures qui se croisent : les quatre coins de cuir sont arrondis.
float croise(float a, float b) { float h = max(.030 - abs(a - b), 0.) / .030; return min(a, b) - h * h * .0075; }

// Distance, sur la sphère, à la rainure la plus proche : deux grands cercles et une boucle ovale à chaque bout.
float rainure(vec3 p) {
  vec3 a = min(abs(p), 1.);
  float k = max(p.y * p.y + p.z * p.z, 1e-6), c2 = (p.y * p.y - p.z * p.z) / k, s2 = 2. * p.y * p.z / k;
  float pente = .314159 * s2 / max(sqrt(max(1. - a.x * a.x, 0.)), 1e-3);
  float boucle = abs(acos(a.x) - .872665 - .15708 * c2) / sqrt(1. + pente * pente);
  return croise(croise(asin(a.x), asin(a.z)), boucle);
}

// Partie décimale de i fois le nombre d'or, sans perdre de précision quand i est grand.
float dore(float i) { float h = floor(i / 256.); return fract(fract(h * .21670112) + fract((i - 256. * h) * .61803399)); }
vec3 hasard(float i) { uvec3 v = uvec3(uint(i), uint(i) * 7u + 3u, uint(i) * 13u + 11u) * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v & 65535u) / 65535. - .5; }

// Le picot le plus proche : 38 000 points rangés en spirale sur la sphère, chacun un peu poussé au hasard.
vec4 picot(vec3 p) {
  float phi = min(atan(p.y, p.x), PI), h = clamp(p.z, -1., 1.);
  float k = max(2., floor(log(NB * PI * 2.2360680 * max(1. - h * h, 1e-7)) / .96242365)), F = pow(1.6180340, k) / 2.2360680;
  vec2 f = vec2(floor(F + .5), floor(F * 1.6180340 + .5)), a = 2. * PI * (vec2(dore(f.x + 1.), dore(f.y + 1.)) - .61803399), b = -2. * f / NB;
  float det = a.x * b.y - a.y * b.x, base = 1. - 1. / NB;
  vec2 v = vec2(phi, h - base), c = floor(vec2(b.y * v.x - a.y * v.y, -b.x * v.x + a.x * v.y) / det);
  vec4 pres = vec4(0., 0., 0., 9.);
  for (int s = 0; s < 4; s++) {
    float ct = dot(b, vec2(float(s & 1), float(s >> 1)) + c) + base; ct = clamp(ct, -1., 1.) * 2. - ct;
    float i = clamp(floor(NB * .5 - ct * NB * .5), 0., NB - 1.), t = 2. * PI * dore(i); ct = 1. - (2. * i + 1.) / NB;
    vec3 q = normalize(vec3(vec2(cos(t), sin(t)) * sqrt(max(1. - ct * ct, 0.)), ct) + hasard(i) * PAS * .18);
    float d = dot(p - q, p - q); if (d < pres.w) pres = vec4(q, d);
  }
  pres.w = sqrt(pres.w); return pres;
}

// Couleur du cuir (lumière linéaire), pente du relief, creux. « gros » : taille d'un pixel sur la sphère.
vec3 cuir(vec3 p, float gros, out vec3 pente, out float creux) {
  float s = rainure(p); pente = vec3(0.); creux = 0.;
  float vu = (1. - smoothstep(.24, .62, gros / PAS));
  if (vu > 0. && s > DEMI * .9) {
    vec4 q = picot(p); float R = PAS * .515, x = min(q.w / R, 1.);
    if (s > DEMI + .04 || rainure(q.xyz) > DEMI + .013) { pente -= vu * BOSSE * 6. * x * (1. - x) / R * (p - q.xyz) / max(q.w, 1e-5); creux = vu * .25 * smoothstep(.4, .92, x); }
    else creux = vu * .25;
  }
  float t = clamp((s - .55 * DEMI) / (.95 * DEMI), 0., 1.);
  if (s < 1.5 * DEMI && gros < .02) {
    vec3 u = normalize(abs(p.z) < .8 ? cross(p, vec3(0., 0., 1.)) : cross(p, vec3(1., 0., 0.))), w = cross(p, u); float e = .0015;
    vec2 g = vec2(rainure(normalize(p + u * e)) - s, rainure(normalize(p + w * e)) - s) / e;
    pente += FOND * 6. * t * (1. - t) / (.95 * DEMI) * (g.x * u + g.y * w) * (1. - smoothstep(.008, .02, gros));
  }
  float use = .5 + .22 * sin(dot(p, vec3(5.1, 3.7, -4.2)) + 1.7 * sin(dot(p, vec3(-3.1, 6.3, 2.2)))) + .16 * sin(dot(p, vec3(-9.7, 4.4, 11.3)) + 2.1 * sin(dot(p, vec3(8.2, 7.1, -5.6))));
  vec3 c = vec3(.6584, .0976, .0103) * mix(vec3(1.), vec3(.80, .70, .62), .55 * smoothstep(.3, .85, use));
  float bord = max(.0035, gros);
  return mix(c, vec3(.010, .009, .009), clamp((DEMI - s) / bord + .5, 0., 1.));
}
vec3 vers_ecran(vec3 c) { c = clamp(c, 0., 1.); return mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
`;
