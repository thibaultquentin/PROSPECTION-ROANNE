/* Le jardin vu à la verticale. Tout est calculé en direct (WebGL2) : la pelouse, le cordeau, le trou, le béton,
   les margelles, l'eau et sa lumière. Une seule grandeur fait avancer la scène : le jour, de 0 (24 décembre) à 179 (21 juin).
   Le repère est en mètres, l'origine au centre du bassin, x vers la droite, y vers le haut de l'image, z vers la caméra. */
(function () {
  'use strict';

  const JOURS = 179, LAT = 46.04, HEURE = 14.6, HAUT = 258, MARGELLE = .33;
  const rad = a => a * Math.PI / 180, borne = (x, a, b) => Math.min(b, Math.max(a, x));
  const lisse = (a, b, x) => { x = borne((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const mix = (a, b, t) => a + (b - a) * t;

  /* Le soleil à Perreux, chaque jour à la même heure (voir fabrication/matieres/soleil.py). */
  function soleil(jour) {
    const d = rad(-23.44) * Math.cos(2 * Math.PI * (368 + jour) / 365.25), f = rad(LAT), h = rad((HEURE - 12) * 15);
    const s = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(h), e = Math.asin(s);
    const a = Math.atan2(Math.cos(d) * Math.sin(h), Math.cos(h) * Math.cos(d) * Math.sin(f) - Math.sin(d) * Math.cos(f)) + rad(180 - HAUT);
    return [Math.sin(a) * Math.cos(e), Math.cos(a) * Math.cos(e), s];
  }

  /* Ce que la caméra voit de la lumière ce jour-là : pose réglée sur la lumière reçue au sol. */
  function lumiere(jour) {
    const v = soleil(jour), am = 1 / Math.max(v[2], .1), direct = 13.1 * Math.pow(.7, Math.pow(am, .678));
    const c = [1, Math.exp(-.048 * am), Math.exp(-.115 * am)], ciel = .56 + .75 * v[2];
    const cc = [.57 - .02 * v[2], .74, 1], sol = direct * v[2], tot = sol * c[1] + ciel * cc[1], pose = 1.86 / tot;
    return { v, soleil: c.map(x => x * direct * pose), ciel: cc.map(x => x * ciel * pose) };
  }

  /* L'état du chantier jour par jour. */
  function chantier(j) {
    const pas = (a, b, n) => { const x = borne((j - a) / (b - a), 0, 1) * n, i = Math.floor(x); return Math.min(1, (i + lisse(.25, .75, x - i)) / n); };
    return {
      givre: 1 - .98 * lisse(17, 35, j), vert: lisse(52, 128, j),
      boue: lisse(37, 41, j) * (1 - lisse(112, 150, j)),
      creux: 1.72 * pas(38, 50, 5), beton: borne((j - 53) / 36, 0, 1), enduit: borne((j - 92) / 11, 0, 1), margelles: borne((j - 104) / 20, 0, 1),
      eau: j < 127 ? -99 : mix(-1.5, -.11, Math.pow(borne((j - 127) / 23, 0, 1), .85)), agite: lisse(127, 131, j) * (1 - lisse(150, 158, j)),
      cordeau: 1 - lisse(37.4, 38.6, j), pas: 1 - lisse(22, 33, j), feuilles: lisse(96, 132, j), ete: lisse(160, 166, j)
    };
  }

  /* ------------------------------------------------------------------ les nuanceurs
     La scène est peinte par couches, avec un petit programme pour chacune : la carte graphique les prépare en parallèle,
     en moins d'une seconde. (La première version tenait en un seul programme : huit secondes de préparation sur un PC portable.) */
  const TETE = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n';
  const PLEIN = TETE + 'out vec2 v; void main(){ v = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(v * 2. - 1., 0., 1.); }';
  /* un rectangle du jardin, donné en mètres */
  const CARRE = TETE + 'uniform vec4 uRect, uVue; uniform vec2 uTaille; void main(){ vec2 g = mix(uRect.xy, uRect.zw, vec2(gl_VertexID & 1, gl_VertexID >> 1)); gl_Position = vec4((g - uVue.xy) * uVue.w * 2. / uTaille, 0., 1.); }';

  /* l'eau : une nappe que l'on peut toucher, sa pente, et la lumière qu'elle resserre au fond */
  const SIM = TETE + `
in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uPas, uDem; uniform float uDt; uniform vec4 uGoutte[4]; uniform vec4 uMur;
void main(){
  vec4 c = texture(uS, v); vec2 d = 2. * uDem * uPas;
  float g = texture(uS, v - vec2(uPas.x, 0.)).r, r = texture(uS, v + vec2(uPas.x, 0.)).r, b = texture(uS, v - vec2(0., uPas.y)).r, h = texture(uS, v + vec2(0., uPas.y)).r;
  float lap = (g + r - 2. * c.r) / (d.x * d.x) + (b + h - 2. * c.r) / (d.y * d.y);
  float vit = (c.g + 1.7 * lap * uDt) * exp(-.85 * uDt), x = c.r;
  vec2 p = (v * 2. - 1.) * uDem;
  for (int i = 0; i < 4; i++) { if (uGoutte[i].w == 0.) continue; vec2 q = (p - uGoutte[i].xy) / uGoutte[i].z; float k = dot(q, q); vit += uGoutte[i].w * (1. - k) * exp(-k); }
  /* une paroi que l'on déplace pousse l'eau devant elle */
  vec2 e = uDem - abs(p); vit += uMur.x * step(p.x, 0.) * exp(-e.x * 7.) + uMur.y * step(0., p.x) * exp(-e.x * 7.) + uMur.z * step(p.y, 0.) * exp(-e.y * 7.) + uMur.w * step(0., p.y) * exp(-e.y * 7.);
  x += vit * uDt; x *= .9994;
  o = vec4(clamp(x, -.2, .2), clamp(vit, -3., 3.), 0., 1.);
}`;

  const SURFACE = TETE + `
in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uPas, uDem; uniform float uT, uForce; uniform vec4 uOnde[20]; uniform float uPhase[20];
void main(){
  vec2 p = (v * 2. - 1.) * uDem, g = vec2(0.); float h = 0.;
  for (int i = 0; i < 20; i++) { float a = dot(uOnde[i].xy, p) - uOnde[i].z * uT + uPhase[i]; h += uOnde[i].w * sin(a); g += uOnde[i].w * uOnde[i].xy * cos(a); }
  vec2 d = 4. * uDem * uPas;
  vec2 s = vec2(texture(uS, v + vec2(uPas.x, 0.)).r - texture(uS, v - vec2(uPas.x, 0.)).r, texture(uS, v + vec2(0., uPas.y)).r - texture(uS, v - vec2(0., uPas.y)).r) / d;
  o = vec4(g * uForce + s, h * uForce + texture(uS, v).r, 1.);
}`;

  /* La lumière qui traverse la surface : une grille posée sur l'eau, projetée au fond ; là où elle se resserre, ça brille. */
  const CAUST_V = TETE + `
in vec2 g; out vec2 a; out vec2 b; uniform sampler2D uSurf; uniform vec2 uDem; uniform vec3 uSol; uniform float uProf, uIndice;
void main(){
  vec2 u = g * .5 + .5; vec3 s = textureLod(uSurf, u, 0.).xyz; vec3 n = normalize(vec3(-s.xy, 1.));
  vec3 r = refract(-uSol, n, 1. / uIndice), m = refract(-uSol, vec3(0., 0., 1.), 1. / 1.333);
  vec2 p = g * uDem; a = p; vec2 q = p + (r.xy / -r.z - m.xy / -m.z) * uProf; b = q; gl_Position = vec4(q / uDem, 0., 1.);
}`;
  const CAUST_F = TETE + `
in vec2 a; in vec2 b; out vec4 o; uniform float uGain;
void main(){ vec2 x = dFdx(a), y = dFdy(a), X = dFdx(b), Y = dFdy(b); float n = abs(x.x * y.y - x.y * y.x), d = max(abs(X.x * Y.y - X.y * Y.x), 1e-9); o = vec4(vec3(min(n / d, 14.) * uGain), 1.); }`;

  const HASARD = `
float h1(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }`;

  /* Les nuages de hasard, calculés une fois : a.r = grandes taches (16 cases par carreau), a.g = grain (64 cases) ; b = relief de la terre (carreau de 10 m). */
  const ALEA = TETE + HASARD + `
in vec2 v; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b;
float grille(vec2 u, float n, float s){ vec2 p = u * n, i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); i = mod(i, n); vec2 j = mod(i + 1., n) + s; i += s; return mix(mix(h1(i), h1(vec2(j.x, i.y)), f.x), mix(h1(vec2(i.x, j.y)), h1(j), f.x), f.y); }
void main(){
  vec2 w = v + (vec2(grille(v, 16., 205.), grille(v, 16., 409.)) - .5) * .06;
  a = vec4((.5 * grille(w, 16., 11.) + .25 * grille(w, 32., 52.) + .125 * grille(w, 64., 93.) + .0625 * grille(w, 128., 177.)) / .9375, grille(v, 64., 321.), 0., 1.);
  b = vec4(grille(v, 24., 31.), grille(v, 90., 133.), .68 * grille(v, 256., 19.) + .32 * grille(v, 50., 87.), 1.);
}`;

  /* L'ombre des arbres : la part de soleil qui passe entre les branches, puis entre les feuilles, relevée au sol. */
  const OMBRE = TETE + `
in vec2 v; out vec4 o; uniform sampler2D uArbre; uniform vec3 uSol; uniform vec4 uBoite, uArbres[3]; uniform float uFeuilles;
void main(){
  float l = 1., ch = length(uSol.xy); vec3 r = normalize(vec3(uSol.y, -uSol.x, 0.)), h = cross(r, uSol); h *= sign(h.z); vec3 P = vec3(uBoite.xy + v * uBoite.zw, 0.);
  for (int i = 0; i < 3; i++) { vec4 A = uArbres[i]; float k = max(abs(A.w), .01); vec3 d = P - vec3(A.xy, A.z); vec2 q = vec2(dot(d, r) * sign(A.w), dot(d, h)) / (k * 11.) + .5;
    float dist = max(dot(-d.xy, uSol.xy) / (ch * ch), .5) * .0050, lod = log2(max(dist / (k * 11. / 512.), 1.)), e = exp2(lod) / 512. * .4;
    vec2 t = (textureLod(uArbre, q + vec2(-e, -e), lod).rg + textureLod(uArbre, q + vec2(e, -e), lod).rg + textureLod(uArbre, q + vec2(-e, e), lod).rg + textureLod(uArbre, q + e, lod).rg) * .25;
    vec2 g = step(abs(q - .5), vec2(.5)); l *= 1. - mix(t.r, max(t.g, t.r), uFeuilles) * .96 * g.x * g.y * step(.02, abs(A.w)); }
  o = vec4(l, 0., 0., 1.);
}`;

  /* ce que toutes les couches partagent */
  const SOCLE = TETE + `
uniform sampler2D uAlea, uOmbre; uniform vec2 uTaille, uDemi; uniform vec4 uVue, uZone; uniform vec3 uSol, uLs, uLc; uniform float uT;
const float ME = .33, HM = .03, HP = .46, PI = 3.14159265; const vec3 ROSE = vec3(.66, .017, .125);` + HASARD + `
float nuage(vec2 p){ return textureLod(uAlea, p * .0625, 0.).r; }
float bruit(vec2 p){ return textureLod(uAlea, p * .015625, 0.).g; }
float ombre(vec2 p){ return textureLod(uOmbre, (p - uZone.xy) * uZone.zw, 0.).r; }
float boite(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
float lum(vec3 c){ return dot(c, vec3(.2126, .7152, .0722)); }
/* une prise dans une image de n points qui couvre T mètres */
vec3 prise(sampler2D s, vec2 u, float T, float n){ return textureLod(s, u / T, max(log2(n / (uVue.w * T)), 0.)).rgb; }
vec2 vise(){ return uVue.xy + (gl_FragCoord.xy - .5 * uTaille) / uVue.w; }                       /* le point du sol sous ce point de l'image */
vec2 dessus(vec2 g){ return uVue.xy + (g - uVue.xy) * (uVue.z - HM) / uVue.z; }                  /* le même rayon, au niveau du dessus des margelles */
/* développement : bords un peu plus sombres, épaule douce sur les hautes lumières, sRGB, un grain qui évite les marches de dégradé */
vec4 fin(vec3 c, float a){
  vec2 k = (gl_FragCoord.xy - .5 * uTaille) / (.5 * length(uTaille)); c = max(c * (1. - .30 * smoothstep(.45, 1.05, length(k))), 0.);
  const float A = .62; c = mix(c, A + (1. - A) * (1. - exp(-(c - A) / (1. - A))), step(A, c));
  c = mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); c += (h1(gl_FragCoord.xy + fract(uT) * 61.) - .5) / 255.; return vec4(c * a, a);
}
/* la terre : deux prises décalées, pour que l'œil ne retrouve pas le motif */
vec3 terreau(sampler2D s, vec2 u){ return mix(prise(s, u, 2.4, 768.), prise(s, u + vec2(.83, 1.31), 2.4, 768.), smoothstep(.475, .525, nuage(u * 1.9 + 5.))); }
/* l'ombre de la bouée quand elle est en l'air */
uniform vec4 uBouee; float ombreBouee(vec2 p){ vec2 o_ = p + uSol.xy / uSol.z * uBouee.z - uBouee.xy; return uBouee.w * step(.02, uBouee.z) * .5 * smoothstep(.17 + .06 * uBouee.z, .12 - .05 * uBouee.z, abs(length(o_) - .43)); }
`;

  /* La pelouse, préparée une fois pour toute la vue : e = l'herbe d'été, h = la même sous le givre (et, en transparence, l'ordre du dégel). */
  const PRE = SOCLE + `
layout(location = 0) out vec4 e; layout(location = 1) out vec4 h; uniform sampler2D uEte, uHiver; uniform vec3 uMe, uMh; uniform vec2 uCentre;
/* feuilles tombées : une par case au plus */
vec4 feuilles(vec2 p, float T, float part){
  vec4 r = vec4(0.); vec2 i = floor(p / T);
  for (int k = 0; k < 9; k++) { vec2 c = i + vec2(float(k % 3) - 1., float(k / 3) - 1.); float a = h1(c + 31.) * 6.283, s = .026 + .024 * h1(c + 7.);
    vec2 q = p - (c + .2 + .6 * h2(c + 5.)) * T; q = mat2(cos(a), sin(a), -sin(a), cos(a)) * q / s; float x = q.x / 1.5, l = (1. - x * x) * .72, m = smoothstep(.12, -.05, abs(q.y) - l) * step(abs(x), 1.) * step(h1(c + 11.), part);
    vec3 t = mix(vec3(.30, .115, .030), vec3(.46, .27, .070), h1(c + 3.)) * (.75 + .5 * h1(c + 19.)) * mix(1., .62, smoothstep(.10, .0, abs(q.y))); r = mix(r, vec4(t, m), step(r.a, m) * step(.001, m)); }
  return r;
}
void main(){
  vec2 m = vise() + uCentre, u = m / 4.8, q = mat2(1., 0., -.57735027, 1.15470054) * (m / 2.3), i = floor(q); float L = max(log2(1280. / (4.8 * uVue.w)), 0.);
  /* une texture qui se répète, sans que l'œil retrouve le motif : trois prises décalées, fondues sans perdre le grain */
  vec3 b = vec3(fract(q), 0.); b.z = 1. - b.x - b.y; float f = step(0., -b.z), g = 2. * f - 1.; vec3 w = pow(max(vec3(-b.z * g, f - b.y * g, f - b.x * g), 0.), vec3(5.)); w /= w.x + w.y + w.z;
  vec2 a0 = u + h2(i + f), a1 = u + h2(i + vec2(f, 1. - f)), a2 = u + h2(i + vec2(1. - f, f)); float W = 1. / sqrt(dot(w, w));
  vec3 c = max(uMe + (w.x * (textureLod(uEte, a0, L).rgb - uMe) + w.y * (textureLod(uEte, a1, L).rgb - uMe) + w.z * (textureLod(uEte, a2, L).rgb - uMe)) * W, 0.);
  vec3 d = max(uMh + (w.x * (textureLod(uHiver, a0, L).rgb - uMh) + w.y * (textureLod(uHiver, a1, L).rgb - uMh) + w.z * (textureLod(uHiver, a2, L).rgb - uMh)) * W, 0.) / .6, mh = uMh / .6;
  float n = nuage(m * .30), n2 = nuage(m * .95 + 9.);
  c *= mix(vec3(1.09, .985, .86), vec3(.94, 1.01, 1.02), smoothstep(.28, .72, n * .6 + n2 * .4)) * (.92 + .16 * n2);
  { float x = lum(c) / lum(uMe); c *= mix(1., pow(max(x, .02), -.42), smoothstep(1.05, 1.5, x)) * .74; }
  e = vec4(c, 1.);
  float x = lum(d) / lum(mh), t = .50 * smoothstep(.26, .74, nuage(m * .38 + 6.3)) + .30 * nuage(m * 1.9 + 7.) + .10 * x;
  d = mh * pow(max(x, .05), .68) * mix(vec3(.74, .90, .62), vec3(1.07, 1.06, 1.05), smoothstep(.40, .98, x + .20 * (nuage(m * 1.1 + 4.) - .5))) * vec3(1.46, 1.45, 1.42) * (.95 + .1 * n);
  vec4 fe = feuilles(m, .31, .015 + .06 * smoothstep(.52, .74, nuage(m * .16 + 2.))); d = mix(d, mix(fe.rgb, vec3(.62, .64, .64), .30 * h1(floor(m * 140.)) + .18) * 1.05, fe.a);
  h = vec4(d * .4, t);
}`;

  /* Le sol : pelouse, terre remuée, ombres, cordeau. */
  const SOL = SOCLE + `
out vec4 o; uniform sampler2D uPreE, uPreH, uTerre, uPasTex; uniform vec2 uCentre, uCote; uniform vec3 uMe, uMh; uniform vec4 uHerbe; uniform vec2 uCordeau; uniform float uTraces, uPiquets, uLampe, uNuit, uMarg, uDedans;
float segment(vec3 P, vec3 s, vec2 b, float z1){                          /* distance entre le rayon P + s t et un piquet planté en b */
  vec2 d = b - P.xy; float t = max(dot(d, s.xy) / dot(s.xy, s.xy), 0.), z = P.z + s.z * t; t = z > z1 ? max((z1 - P.z) / s.z, 0.) : t; return length(P.xy + s.xy * t - b);
}
void main(){
  vec2 p = vise(), w = gl_FragCoord.xy / uTaille; float H = uVue.z, din = boite(dessus(p), uDemi); if (uDedans > .5 && din < 0.) discard;
  float v = ombre(p), ex = boite(p, uDemi + ME); vec3 e = textureLod(uPreE, w, 0.).rgb; vec4 hi = textureLod(uPreH, w, 0.);
  const vec3 TE = vec3(1.02, .84, .82);                                    /* l'herbe d'hiver, sans gel, tire sur le gris */
  vec3 c = mix(mix(vec3(lum(e)), e, .62) * TE, e, uHerbe.y), mc = mix(mix(vec3(lum(uMe)), uMe, .62) * TE, uMe, uHerbe.y);
  float f = smoothstep(hi.a - .11, hi.a + .11, uHerbe.x * 1.32 - .16) * (1. - .80 * uTraces * textureLod(uPasTex, (p + uCentre) / uCote + .5, 0.).r);
  c = mix(c, hi.rgb * 2.5, f); mc = mix(mc, uMh, f); float brin = lum(c) / max(lum(mc), .01);
  /* à l'ombre : seulement la lumière du ciel, moins de contraste */
  vec3 s = uLs * uSol.z, t = s + uLc; c = mix(mc * pow(max(c / max(mc, 1e-3), 0.), vec3(.55)) * (uLc / t) * 1.28, c, v) * mix(vec3(1.), t / 1.86, uNuit);
  float b = uHerbe.z * smoothstep(1.15, .05, ex + .62 * nuage(p * 1.25) + .30 * bruit(p * 7.3) - .12);
  if (b > .003) c = mix(c, terreau(uTerre, p) * (s * v + uLc) * .72, smoothstep(.22, .74, b + .42 * (1. - brin)));
  c *= mix(1., ex > 0. ? 1. - .34 * smoothstep(.05, .0, ex) : mix(.66, .86, smoothstep(.0, -.012, ex)), uMarg);
  c += vec3(.034, .058, .026) * vec3(.26, .90, 1.) * brin * (exp(-max(din, 0.) * 1.7) * .30 + exp(-max(din, 0.) * .55) * .06) * uLampe * 1.7;
  c *= 1. - ombreBouee(p) * v;
  if (uPiquets > .001) {                                                   /* le cordeau, son ombre et celle des piquets */
    vec2 k = uDemi + ME + .10, a = p + uSol.xy / uSol.z * .15, z = uVue.xy + (p - uVue.xy) * (H - .15) / H; float l = length(uSol.xy) / uSol.z * .62 + .2, n = .42 * smoothstep(.012, .003, abs(boite(a, k)));
    for (int i = 0; i < 4; i++) { vec2 q = k * vec2((i & 1) * 2 - 1, (i >> 1) * 2 - 1); n = max(n, .92 * smoothstep(.044, .026, segment(vec3(p, 0.), uSol, q, HP)) * step(length(p - q), l)); }
    c *= mix(vec3(1.), uLc / t * 1.28, n * v * uPiquets);
    float d = boite(z, k) + uCordeau.x * sin(PI * clamp(z.x / k.x * .5 + .5, 0., 1.)) * step(abs(abs(z.y) - k.y), .2) + uCordeau.y * sin(PI * clamp(z.y / k.y * .5 + .5, 0., 1.)) * step(abs(abs(z.x) - k.x), .2);
    float r = max(.0105, 1. / uVue.w); c = mix(c, ROSE * (s * v + uLc + .1), smoothstep(r + .55 / uVue.w, r - .55 / uVue.w, abs(d)) * uPiquets);
  }
  o = fin(c, 1.);
}`;

  /* Part de ciel vue depuis un point du fond, à la profondeur h sous l'ouverture. */
  const CIEL = `
float ciel(vec2 p, vec2 a, float h){ vec2 x = max(a - p, 0.) / max(h, .02), y = max(a + p, 0.) / max(h, .02), s = .5 * (x / sqrt(1. + x * x) + y / sqrt(1. + y * y)); return s.x * s.y; }`;

  /* Le trou, creusé à la pelle : un relief parcouru par le rayon, puis par la lumière. */
  const TROU = SOCLE + CIEL + `
out vec4 o; uniform sampler2D uRel, uTerre; uniform float uCreux;
float relief(vec2 p){ vec3 n = textureLod(uRel, p * .1, 0.).rgb - .5; float d = -boite(p, uDemi + .30) - .17 * n.b; return -uCreux * smoothstep(0., .20, d) + .10 * n.r * smoothstep(.1, .5, d) * min(uCreux, 1.) + .035 * n.g * smoothstep(.0, .2, d); }
void main(){
  vec2 g = vise(); if (boite(g, uDemi + .30) + .17 * (textureLod(uRel, g * .1, 0.).b - .5) > 0.) discard;
  vec3 q = vec3(g, 0.), d = normalize(vec3(g - uVue.xy, -uVue.z)); float a = 0., b = -(uCreux + .12) / d.z, pas = b / 18.; bool pris = false;
  for (int i = 0; i < 18; i++) { if (!pris) { float k = a + pas; vec3 x = q + d * k; if (x.z < relief(x.xy)) { b = k; pris = true; } else a = k; } }
  for (int i = 0; i < 5; i++) { float m = .5 * (a + b); vec3 x = q + d * m; if (x.z < relief(x.xy)) b = m; else a = m; }
  vec3 F = q + d * b; const float e = .03; float z = relief(F.xy); vec3 N = normalize(vec3(z - relief(F.xy + vec2(e, 0.)), z - relief(F.xy + vec2(0., e)), e));
  float v = 1., L = -F.z / uSol.z; for (int i = 1; i <= 14; i++) { float s = L * float(i) / 14.; vec3 x = F + uSol * s; v = min(v, smoothstep(-.02 - .03 * s, .02 + .01 * s, x.z - relief(x.xy) + .012)); }
  v *= ombre(F.xy - uSol.xy / uSol.z * F.z);
  vec2 u = N.z > .5 ? F.xy : (abs(N.x) > abs(N.y) ? F.yz : F.xz); vec3 al = terreau(uTerre, u) * mix(vec3(.66, .62, .60), vec3(1.16, 1.06, .92), smoothstep(-.12, -.42, F.z + .16 * bruit(F.xy * 3.) - .08));
  float h = -F.z, k = mix(1., ciel(F.xy, uDemi + .30, h), smoothstep(0., .2, h));
  o = fin(al * (uLs * max(dot(N, uSol), 0.) * v + uLc * k * (.6 + .4 * N.z) + uLs * uSol.z * .05), 1.);
}`;

  /* Le bassin. genre 0 : à sec, pendant que les murs montent ; 1 : en eau ; 2 : en eau, la nuit. */
  const BASSIN = genre => SOCLE + CIEL + '\n#define GENRE ' + genre + `
out vec4 o; uniform sampler2D uBeton, uGrain, uSurf, uCaust; uniform float uTourne, uBati, uEnduit, uMarches, uEau, uLampe; uniform vec3 uFond;
const float GIRON = .32, HMAR = .26;
/* Rayon qui descend dans le bassin (repère du bassin : x dans la longueur, marches du côté des x négatifs). */
float touche(vec3 q, vec3 d, vec2 a, out vec3 n){
  vec2 sg = step(0., d.xy) * 2. - 1., w = (sg * a - q.xy) / (d.xy + 1e-7 * sg); float t = w.x; n = vec3(-sg.x, 0., 0.); if (w.y < t) { t = w.y; n = vec3(0., -sg.y, 0.); }
  float f = (-1.5 - q.z) / d.z; if (f < t) { t = f; n = vec3(0., 0., 1.); }
  if (uMarches > .5) for (int i = 0; i < 4; i++) { float xb = -a.x + float(i + 1) * GIRON, zt = -.09 - HMAR * float(i + 1), tt = (zt - q.z) / d.z, tr = (xb - q.x) / (d.x + 1e-7 * sg.x);
    if (tt > 0. && tt < t && q.x + d.x * tt < xb) { t = tt; n = vec3(0., 0., 1.); }
    if (d.x < 0. && tr > 0. && tr < t && q.z + d.z * tr < zt) { t = tr; n = vec3(1., 0., 0.); } }
  return t;
}
mat2 sens(){ return abs(uTourne - 1.) < .5 ? mat2(0., -1., 1., 0.) : (uTourne > 1.5 ? mat2(-1., 0., 0., -1.) : mat2(1.)); }
/* La matière vue au point F, avant éclairage : béton, puis enduit. */
vec3 paroi(vec3 F, vec3 N, vec2 a, float sec){
  vec2 u = N.z > .6 ? F.xy : (abs(N.x) > .6 ? F.yz : F.xz); vec3 f = uFond * (1. + (textureLod(uGrain, u / 1.3, max(log2(512. / (uVue.w * 1.3)), 0.)).r - .5) * .55) * mix(1., .56, sec); float k = 1.;
#if GENRE == 0
  vec3 b = prise(uBeton, u, 2.4, 512.) * .70; if (N.z < .6) b *= mix(.86, 1., smoothstep(0., .02, abs(fract(u.x / 1.2) - .5) * 1.2));
  k = smoothstep(0., .02, uEnduit * 1.06 - (a.x - F.x) / (2. * a.x) - .03 * (bruit(u * 5.) - .5)); f = mix(b, f, k);
#endif
  float xb = fract((F.x + a.x) / GIRON) * GIRON; return mix(f, f * 1.28 + .02, k * smoothstep(GIRON - .05, GIRON - .042, xb) * .8 * step(.6, N.z) * step(-1.4, F.z));   /* nez de marche */
}
vec3 asec(vec3 F, vec3 N, vec3 al, vec3 S, mat2 R, vec2 a){
  float h = HM - F.z; vec2 X = F.xy + S.xy * (h / S.z); float e = min(a.x - abs(X.x), a.y - abs(X.y)), n = .004 + .0047 * h / S.z, v = smoothstep(-n, n, e) * ombre(R * X), k = N.z > .6 ? ciel(F.xy, a, h) : .5 * (.25 + .75 * exp(-h * .55));
  return al * (uLs * max(dot(N, S), 0.) * v + uLc * k + al * (uLs * S.z * .55 + uLc) * (N.z > .6 ? .225 : .30));
}
#if GENRE == 2
/* les étoiles, que l'on ne voit dans l'eau que lampe éteinte */
vec3 etoiles(vec2 q){
  vec3 s = vec3(0.); for (int i = 0; i < 2; i++) { float K = i == 0 ? 17. : 38.; vec2 g = q * K + float(i) * 9.7, c = floor(g); float h = h1(c + 3.), d = length(fract(g) - .5 - (h2(c) - .5) * .8) / K, e = pow(max(h - .52, 0.) / .48, 3.) * (i == 0 ? 1. : .45) + .10;
    s += step(.52, h) * e * (smoothstep(.0024, .0, d) + .10 * smoothstep(.0075, .0, d)) * mix(vec3(.72, .84, 1.), vec3(1., .88, .74), h1(c + 9.)); }
  return s;
}
#endif
void main(){
  vec2 g = vise(), pm = dessus(g); if (boite(pm, uDemi) >= 0.) discard;
  vec2 a = abs(uTourne - 1.) < .5 ? uDemi.yx : uDemi; mat2 R = sens(); vec3 S = vec3(uSol.xy * R, uSol.z), q = vec3(pm * R, HM), d = normalize(vec3((g - uVue.xy) * R, -uVue.z)), N, c; float t;
#if GENRE == 0
  t = touche(q, d, a, N); vec3 F = q + d * t;
  if (uBati < 1.) { bool b; if (N.z > .6) b = (a.x - F.x) / (2. * a.x) < uBati / .22 * 1.05 - .05 * bruit(F.xy * 4.); else { vec2 w = R * F.xy / uDemi; b = fract(atan(w.y, w.x) / (2. * PI) + .62) < (uBati - .22) / .78 * 1.02; } if (!b) discard; }
  c = asec(F, N, paroi(F, N, a, 1.), S, R, a);
#else
  vec3 P = q + d * ((uEau - q.z) / d.z); bool eau = abs(P.x) < a.x && abs(P.y) < a.y;
  vec3 s = textureLod(uSurf, P.xy / a * .5 + .5, 0.).xyz, n = normalize(vec3(-s.xy, 1.)), r = eau ? refract(d, n, 1. / 1.333) : d, O = eau ? P : q; t = touche(O, r, a, N); vec3 F = O + r * t, al = paroi(F, N, a, eau ? 0. : 1.);
  if (!eau) c = asec(F, N, al, S, R, a);
  else {
    float h = uEau - F.z; vec3 m = refract(-S, vec3(0., 0., 1.), 1. / 1.333); vec2 X = F.xy - m.xy / -m.z * h, cu = clamp(X / a * .5 + .5, 0., 1.);
    vec3 ca = mix(vec3(1.), textureLod(uCaust, cu, 0.).rgb, smoothstep(0., .75, h));
    vec2 Y = X + textureLod(uSurf, cu, 0.).xy * .25 * h + S.xy / S.z * (HM - uEau); float v = smoothstep(-.012, .012 + .01 * h, min(a.x - abs(Y.x), a.y - abs(Y.y))) * ombre(R * Y);
    const vec3 sig = vec3(.40, .080, .036); float ao = N.z > .6 ? mix(.62, 1., ciel(F.xy, a, h * .75)) : .62;
    ca *= mix(vec3(1.), vec3(.60, .13, .21), smoothstep(.165 + .02 * h, .125 - .02 * h, abs(length(R * Y + uSol.xy / uSol.z * uBouee.z - uBouee.xy) - .43)) * uBouee.w);
    vec3 ls = uLs * S.z * .965 * (max(dot(N, -m), 0.) / -m.z) * v * ca * exp(-sig * h / -m.z), lc = uLc * ao * exp(-sig * h * 1.18), reb = (uLs * S.z * .30 + uLc * .25) * exp(-sig * h * 1.6) * uFond, vu = exp(-sig * t);
    c = al * (ls + lc + reb) * (.56 / (1. - .47 * al)) * vu; float voile = 1. - exp(-t * .9);
#if GENRE == 2
    { vec3 e_ = vec3(0.), g_ = vec3(0.), M = P + r * t * .5;                /* deux projecteurs dans un grand côté, et l'eau qui les diffuse ; bassin debout : tous deux du côté des marches, loin du titre */
      for (int i = 0; i < 2; i++) { vec3 L = vec3(a.x * (abs(uTourne - 1.) < .5 ? float(i) * .62 - .46 : float(i) * 1.05 - .525), .01 - a.y, -.62), D = F - L, G = M - L; float d2 = dot(D, D), dd = sqrt(d2), g2 = dot(G, G), gd = sqrt(g2); D /= dd;
        e_ += (.16 + pow(max(D.y, 0.), 1.4)) * (max(dot(N, -D), 0.) + .30) * exp(-sig * dd * .55) / (d2 + 1.1); g_ += (.30 + max(G.y / gd, 0.)) * exp(-sig * gd * .75) / (g2 + 1.1);
        c += vec3(1., .97, .88) * uLampe * 2.2 * smoothstep(.135, .105, length(F.xz - L.xz)) * step(.5, N.y); }
      c += al * e_ * uLampe * vec3(1., .96, .86) * 5.2 * vu * (.8 + .2 * ca.g) + g_ * vec3(.05, .42, .50) * uLampe * .50 * voile; }
#endif
    c += (uLs * S.z * .5 + uLc) * vec3(.004, .020, .030) * voile;
    float fr = .02 + .98 * pow(1. - max(dot(-d, n), 0.), 5.), li = min(a.x - abs(P.x), a.y - abs(P.y)); vec3 rf = reflect(d, n);
    c = c * (1. - fr) + fr * mix(vec3(.92, .96, 1.), vec3(.50, .70, 1.), smoothstep(.1, .95, rf.z)) * uLc * 1.4;
#if GENRE == 2
    c += etoiles(reflect(d, normalize(vec3(-s.xy * .10, 1.))).xy) * (1. - uLampe) * (1. - uLampe) * .95;
#endif
    c = mix(c, c * 1.22 + .02, smoothstep(.018, .004, li) * .6);           /* le liseré de l'eau contre la paroi */
  }
#endif
  o = fin(c, 1.);
}`;

  /* Les margelles, posées une à une, et l'arase du mur en dessous. */
  const BORDS = SOCLE + `
out vec4 o; uniform sampler2D uMargelle, uBeton, uPreE; uniform vec3 uMe; uniform float uBati, uMarg, uLampe;
void main(){
  vec2 g = vise(), p = dessus(g), a = uDemi, q = abs(p), l, dim, id, ce; float din = boite(p, a), dex = boite(p, a + ME); if (din < 0. || dex > 0.) discard;
  bool coin = q.x > a.x && q.y > a.y, hor = q.y > a.y; vec2 n = floor(2. * a / .5 + .5), s = 2. * a / n, t = (p + a) / s, sp = step(0., p) * 2. - 1.;
  if (coin) { l = q - a; dim = vec2(ME); id = sp * 7.3; ce = sp * (a + ME * .5); }
  else if (hor) { l = vec2(fract(t.x) * s.x, q.y - a.y); dim = vec2(s.x, ME); id = vec2(floor(t.x), sp.y * 3.); ce = vec2((floor(t.x) + .5) * s.x - a.x, sp.y * (a.y + ME * .5)); }
  else { l = vec2(fract(t.y) * s.y, q.x - a.x); dim = vec2(s.y, ME); id = vec2(sp.x * 5., floor(t.y) + 40.); ce = vec2(sp.x * (a.x + ME * .5), (floor(t.y) + .5) * s.y - a.y); }
  float pose = uMarg * 1.03 - fract(atan(ce.y / a.y, ce.x / a.x) / (2. * PI) + .62), v = ombre(p), k = 1.; vec3 c;
  if (pose > 0.) {
    vec2 bo = min(l, dim - l), sg = vec2(l.x < dim.x * .5 ? -1. : 1., l.y < dim.y * .5 ? -1. : 1.); float e = min(bo.x, bo.y);
    vec2 pente = (bo.x < bo.y ? vec2(sg.x, 0.) : vec2(0., sg.y)) * smoothstep(.016, .004, e) * .55; pente = !hor && !coin ? pente.yx * vec2(sp.x, 1.) : pente * vec2(coin ? sp.x : 1., sp.y);
    c = mix(vec3(.50, .45, .37), prise(uMargelle, l + h2(id + 1.7) * 2.4, 2.4, 1024.) * (.84 + .16 * h1(id + 4.)), smoothstep(.0025, .0055, e)); vec3 N = normalize(vec3(pente, 1.));
    c *= (1. - smoothstep(.05, 0., din) * .10) * (uLs * max(dot(N, uSol), 0.) * v + uLc * (.88 + .12 * N.z));
    float ex = boite(g, a + ME); if (uMarg > .99) k = 1. - smoothstep(.0, .35, lum(textureLod(uPreE, gl_FragCoord.xy / uTaille, 0.).rgb) / lum(uMe) * .55 + ex * 22. + .02) * step(-.05, ex);   /* des brins passent par-dessus */
  } else { if (din > .22 || (uBati < 1. && fract(atan(p.y / a.y, p.x / a.x) / (2. * PI) + .62) > (uBati - .22) / .78 * 1.02 - .006)) discard; c = prise(uBeton, g, 2.4, 512.) * .72 * (uLs * uSol.z * v + uLc); }
  c += vec3(.42, .40, .34) * vec3(.26, .90, 1.) * (exp(-din * 1.7) * .30 + exp(-din * .55) * .06) * uLampe * .55; c *= 1. - ombreBouee(g) * v; o = fin(c, k);
}`;

  /* Un piquet de 7 cm, 46 cm hors de terre : rayon contre boîte, quatre prises par point. */
  const PIQUET_V = TETE + `
uniform vec4 uVue; uniform vec2 uTaille, uDemi; flat out vec2 b; flat out float n;
void main(){ int i = gl_InstanceID; n = float(i); b = (uDemi + .43) * vec2((i & 1) * 2 - 1, (i >> 1) * 2 - 1); vec2 h = uVue.xy + (b - uVue.xy) * uVue.z / (uVue.z - .46), g = mix(min(b, h) - .07, max(b, h) + .07, vec2(gl_VertexID & 1, gl_VertexID >> 1)); gl_Position = vec4((g - uVue.xy) * uVue.w * 2. / uTaille, 0., 1.); }`;
  const PIQUET = SOCLE + `
flat in vec2 b; flat in float n; out vec4 o; uniform float uPiquets, uGivre;
void main(){
  vec2 g = vise(); float v = ombre(g); vec4 s = vec4(0.);
  for (int i = 0; i < 4; i++) { vec3 d = normalize(vec3(g + (vec2(float(i & 1), float(i >> 1)) - .5) * .5 / uVue.w - uVue.xy, -uVue.z)), q = vec3(uVue.xy - b, uVue.z - HP * .5), m = 1. / (d + 1e-6), f = m * -q, w = abs(m) * vec3(.034, .034, HP * .5), t1 = f - w, t2 = f + w;
    float tn = max(max(t1.x, t1.y), t1.z), tf = min(min(t2.x, t2.y), t2.z); if (tn < tf) {
      vec3 X = q + d * tn, N = -sign(d) * step(t1.yzx, t1.xyz) * step(t1.zxy, t1.xyz); float z = X.z + HP * .5; bool rose = z > HP - .13 || abs(z - .15) < .016;
      vec3 al = rose ? ROSE : mix(vec3(.46, .30, .17), vec3(.66, .47, .29), bruit(vec2((abs(N.x) > .5 ? X.y : X.x) * 260., z * 9. + n * 7.)));
      al = mix(al, vec3(.9, .94, .98), uGivre * (N.z > .5 ? .42 : .16) * smoothstep(.2, .8, bruit(X.xy * 90. + z * 40.)));
      s += vec4(al * (rose ? uLs * uSol.z * v * (.35 + max(dot(N, uSol), 0.) * 1.3) + uLc : uLs * max(dot(N, uSol), 0.) * v * .55 + uLc * (.55 + .45 * N.z)), 1.) * .25; } }
  if (s.a <= 0.) discard; o = fin(s.rgb / s.a, s.a * uPiquets);
}`;

  /* La bouée : un anneau de vinyle rose, vu de dessus. uBouee = centre, hauteur au-dessus de l'eau, présence. */
  const BOUEE_V = TETE + `
uniform vec4 uVue, uBouee; uniform vec2 uTaille; uniform float uEau;
void main(){ float k = uVue.z / (uVue.z - uEau - .2 - uBouee.z); vec2 g = uVue.xy + (uBouee.xy + (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * .64 - uVue.xy) * k; gl_Position = vec4((g - uVue.xy) * uVue.w * 2. / uTaille, 0., 1.); }`;
  const BOUEE = SOCLE + `
out vec4 o; uniform float uEau, uLampe;
void main(){
  const float R = .43, r = .145; vec3 ro = vec3(uVue.xy, uVue.z), d = normalize(vec3(vise() - uVue.xy, -uVue.z)); float zc = uEau + .055 + uBouee.z, z = 0., b = 0.; vec2 q;
  for (int i = 0; i < 3; i++) { q = (ro + d * ((zc + z - ro.z) / d.z)).xy - uBouee.xy; b = length(q) - R; z = sqrt(max(r * r - b * b, 0.)); }
  float px = 1.2 / uVue.w, m = smoothstep(r + px, r - px, abs(b)) * uBouee.w; if (m <= 0.) discard;
  vec3 n = normalize(vec3(q / max(length(q), 1e-4) * b, max(z, .02))), h = normalize(uSol + vec3(0., 0., 1.)), al = vec3(.86, .030, .175); float nl = max(dot(n, uSol), 0.), nh = max(dot(n, h), 0.), v = ombre(uBouee.xy);
  vec3 c = al * (uLs * nl * v + uLc * (.55 + .45 * n.z)) + al * (uLs * uSol.z * v * .30 + uLc * .22) * (1. - .55 * n.z) + uLampe * vec3(.95, .10, .30) * .62 * (1.25 - n.z);
  o = fin(c + (.04 + .96 * pow(1. - n.z, 5.)) * uLc * 1.5 + uLs * v * (pow(nh, 420.) * 9. + pow(nh, 40.) * .10), m);
}`;

  /* ------------------------------------------------------------------ le moteur */
  const MOYENNES = { ete: [.1395, .2418, .0471], hiver: [.3188, .3292, .3414] };      /* couleur moyenne des deux pelouses, en lumière linéaire */
  function creer(toile, opt) {
    const gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    if (!gl) return null;
    if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) return null;
    gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
    const para = gl.getExtension('KHR_parallel_shader_compile'), aniso = gl.getExtension('EXT_texture_filter_anisotropic');

    function nuanceur(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    function programme(vs, fs) {
      const p = gl.createProgram(), a = nuanceur(gl.VERTEX_SHADER, vs), b = nuanceur(gl.FRAGMENT_SHADER, fs);
      gl.attachShader(p, a); gl.attachShader(p, b); gl.bindAttribLocation(p, 0, 'g'); gl.linkProgram(p);
      return { p, a, b, u: null };
    }
    function pret(P) {
      if (P.u) return true;
      if (para && !gl.getProgramParameter(P.p, para.COMPLETION_STATUS_KHR)) return false;
      if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) { if (!gl.isContextLost()) { E.panne = true; console.error(gl.getShaderInfoLog(P.a) || gl.getShaderInfoLog(P.b) || gl.getProgramInfoLog(P.p)); } return false; }
      P.u = {}; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) { const x = gl.getActiveUniform(P.p, i); P.u[x.name.replace('[0]', '')] = { l: gl.getUniformLocation(P.p, x.name), t: x.type }; }
      return true;
    }
    function regle(P, v) {
      gl.useProgram(P.p); let k = 0;
      for (const n in P.u) { const u = P.u[n], x = v[n]; if (x === undefined) continue;
        switch (u.t) {
          case gl.FLOAT: x.length ? gl.uniform1fv(u.l, x) : gl.uniform1f(u.l, x); break;
          case gl.FLOAT_VEC2: gl.uniform2fv(u.l, x); break; case gl.FLOAT_VEC3: gl.uniform3fv(u.l, x); break; case gl.FLOAT_VEC4: gl.uniform4fv(u.l, x); break;
          case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(u.l, k++); break;
        } }
    }
    /* une image où peindre, à une ou deux couches */
    function cible(w, h, format, couches, repete) {
      const f = gl.createFramebuffer(), ts = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      for (let i = 0; i < (couches || 1); i++) { const t = gl.createTexture(); ts.push(t); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format || gl.RGBA16F, w, h); const r = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
        for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, r], [gl.TEXTURE_WRAP_T, r]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0); }
      gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      return { t: ts[0], t2: ts[1], f, w, h, ts };
    }
    function jette(c) { if (!c) return; c.ts.forEach(t => gl.deleteTexture(t)); gl.deleteFramebuffer(c.f); }
    function image(src, o) {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      if (src) gl.texImage2D(gl.TEXTURE_2D, 0, o.lin ? gl.RGBA8 : gl.SRGB8_ALPHA8, gl.RGBA, gl.UNSIGNED_BYTE, src); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(o.px || [0, 0, 0, 255]));
      gl.generateMipmap(gl.TEXTURE_2D); const r = o.bord ? gl.CLAMP_TO_EDGE : gl.REPEAT;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }

    const NX = 256, NY = 128, CX = opt.caustX || 1024, CY = CX / 2, GX = opt.grilleX || 288, GY = GX / 2;
    const P = { sim: programme(PLEIN, SIM), surf: programme(PLEIN, SURFACE), cau: programme(CAUST_V, CAUST_F), alea: programme(PLEIN, ALEA), ombre: programme(PLEIN, OMBRE), pre: programme(PLEIN, PRE), sol: programme(PLEIN, SOL),
      trou: programme(CARRE, TROU), sec: programme(CARRE, BASSIN(0)), eau: programme(CARRE, BASSIN(1)), bords: programme(CARRE, BORDS), piquet: programme(PIQUET_V, PIQUET), bouee: programme(BOUEE_V, BOUEE) }, JOUR = Object.keys(P);
    const vide = gl.createVertexArray(), grille = gl.createVertexArray(); let nIdx = 0;
    { gl.bindVertexArray(grille); const v = new Float32Array((GX + 1) * (GY + 1) * 2); let k = 0;
      for (let y = 0; y <= GY; y++) for (let x = 0; x <= GX; x++) { v[k++] = x / GX * 2 - 1; v[k++] = y / GY * 2 - 1; }
      const f = new Uint32Array(GX * GY * 6); k = 0; for (let y = 0; y < GY; y++) for (let x = 0; x < GX; x++) { const a = y * (GX + 1) + x, b = a + GX + 1; if ((x + y) & 1) f.set([a, a + 1, b, a + 1, b + 1, b], k); else f.set([a, a + 1, b + 1, a, b + 1, b], k); k += 6; }
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, f, gl.STATIC_DRAW); nIdx = f.length; gl.bindVertexArray(vide); }
    let sA = cible(NX, NY), sB = cible(NX, NY); const surf = cible(NX * 2, NY * 2), cau = cible(CX, CY);
    let alea = null, ombre = null, pre = null, demi = null;

    /* les rides : vingt trains d'ondes, choisis pour que la lumière se resserre au fond du bassin */
    let gr = 7; const hasard = () => (gr = (gr * 16807) % 2147483647) / 2147483647;
    const ondes = new Float32Array(80), phases = new Float32Array(20);
    for (let i = 0; i < 20; i++) { const l = .30 * Math.pow(1.25 / .30, (i + hasard()) / 20), k = 2 * Math.PI / l, a = hasard() * 6.283; ondes.set([k * Math.cos(a), k * Math.sin(a), Math.sqrt(9.81 * k) * .42, 1.15 / (k * k) * Math.sqrt(2 / 20)], i * 4); phases[i] = hasard() * 6.283; }

    const tex = {}; const E = { gl, toile, w: 0, h: 0, dpr: 1, jour: 0, etat: null, bassin: { L: 9, l: 4, x: 0, y: 0, tourne: 0 }, vue: { x: 0, y: 0, H: 11, s: 99 }, fond: [.17, .20, .225], calme: 1, marches: 1, piquets: 1, traces: 1, pincee: [0, 0], arbres: opt.arbres || [], gouttes: [], murs: [0, 0, 0, 0], bouee: [0, 0, 0, 0], lampe: 0, nuit: 0, t: 0, encore: false };
    E.textures = function (im) { for (const n in im) { if (tex[n]) gl.deleteTexture(tex[n]); tex[n] = image(im[n].src, im[n]); if (aniso && im[n].src) { gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); } } if (pre && (im.ete || im.hiver)) pre.cle = ''; };
    E.pret = () => JOUR.every(k => pret(P[k]));
    /* le programme de la nuit se prépare plus tard, quand la page est déjà en vie ; il est essayé sur un seul point, pour que la carte l'ait déjà vu */
    E.prepareNuit = () => {
      if (!P.nuit) P.nuit = programme(CARRE, BASSIN(2)); if (!pret(P.nuit)) return false;
      if (!P.nuit.vu && E.dernier) { P.nuit.vu = true; vers(null); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, 1, 1); carre(P.nuit, E.dernier); gl.disable(gl.SCISSOR_TEST); }
      return true;
    };
    E.cadre = function (w, h, dpr) { E.w = w; E.h = h; E.dpr = dpr; const W = Math.max(2, Math.round(w * dpr)), Hh = Math.max(2, Math.round(h * dpr)); if (toile.width !== W || toile.height !== Hh) { toile.width = W; toile.height = Hh; } };
    E.goutte = (x, y, r, f) => { if (E.gouttes.length < 12) E.gouttes.push([x, y, r, f]); };

    /* Quelqu'un est venu tracer ce matin : ses pas dans le givre, le long du cordeau. */
    E.marche = function (chemin) {
      const n = 1024, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), m = n / 16; x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.fillStyle = '#fff';
      let k = 0, reste = .3, s = 11; const h = () => (s = (s * 16807) % 2147483647) / 2147483647;
      for (let i = 1; i < chemin.length; i++) { const [ax, ay] = chemin[i - 1], [bx, by] = chemin[i], L = Math.hypot(bx - ax, by - ay), a = Math.atan2(by - ay, bx - ax); let d = reste;
        for (; d < L; d += .66 + h() * .08) { const c1 = (k++ & 1 ? 1 : -1) * (.10 + h() * .035), px = ax + Math.cos(a) * d - Math.sin(a) * c1, py = ay + Math.sin(a) * d + Math.cos(a) * c1, t = a + (k & 1 ? -1 : 1) * .13 + (h() - .5) * .16;
          x.save(); x.translate(n / 2 + px * m, n / 2 - py * m); x.rotate(-t); x.globalAlpha = .72 + h() * .28; x.beginPath(); x.ellipse(.055 * m, 0, .088 * m, .050 * m, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(-.092 * m, 0, .046 * m, .037 * m, 0, 0, 7); x.fill(); x.fillRect(-.09 * m, -.026 * m, .1 * m, .052 * m); x.restore(); }
        reste = d - L; }
      E.textures({ pas: { src: c, lin: 1, bord: 1 } });
    };
    function vers(dst) { gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.f : null); gl.viewport(0, 0, dst ? dst.w : toile.width, dst ? dst.h : toile.height); }
    function plein(prog, dst, u) { vers(dst); regle(prog, u); gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    function carre(prog, u, n) { regle(prog, u); gl.bindVertexArray(vide); if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); else gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }

    /* fait avancer l'eau de dt secondes */
    E.avance = function (dt) {
      const b = E.bassin, dem = [b.L / 2, b.l / 2], pas = [1 / NX, 1 / NY], fin = .62 / (1.304 * Math.hypot(NX / b.L, NY / b.l)), n = borne(Math.ceil(dt / fin), 1, 8);   /* pas assez court pour rester stable, même dans un petit bassin */ E.t += dt; gl.disable(gl.BLEND);
      for (let i = 0; i < n; i++) { const g = new Float32Array(16); E.gouttes.splice(0, 4).forEach((x, k) => g.set(x, k * 4));
        plein(P.sim, sB, { uS: sA.t, uPas: pas, uDem: dem, uDt: Math.min(dt / n, fin), uGoutte: g, uMur: E.murs }); const t = sA; sA = sB; sB = t; }
      E.murs = E.murs.map(x => x * .6);
    };
    /* Où tombe un point du jardin sur la toile, en pixels de la page (z : hauteur en mètres). */
    E.versEcran = (x, y, z) => { const v = E.vue, k = v.s * v.H / (v.H - (z || 0)); return [E.w / 2 + (x - v.x) * k, E.h / 2 - (y - v.y) * k]; };

    /* partiel : seule l'eau a bougé, on ne repeint que le bassin */
    E.dessine = function (partiel) {
      const e = E.etat || chantier(E.jour), lu = E.lumiere || lumiere(E.jour), b = E.bassin, v = E.vue, demL = [b.L / 2, b.l / 2], dem = b.tourne === 1 ? [demL[1], demL[0]] : demL;
      const S = lu.v, sl = b.tourne === 1 ? [-S[1], S[0], S[2]] : b.tourne === 2 ? [-S[0], -S[1], S[2]] : S, mouille = e.eau > -9, W = toile.width, H = toile.height, s = v.s * E.dpr; E.encore = false;
      gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST);
      if (!alea) { alea = cible(512, 512, gl.RGBA8, 2, 1); plein(P.alea, alea, {}); }
      if (mouille) {
        plein(P.surf, surf, { uS: sA.t, uPas: [1 / NX, 1 / NY], uDem: demL, uT: E.t, uForce: E.calme * (1 + 1.6 * e.agite), uOnde: ondes, uPhase: phases });
        vers(cau); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(grille);
        const prof = Math.max(.15, e.eau + 1.5); [1.3295, 1.333, 1.3375].forEach((n, i) => { gl.colorMask(i === 0, i === 1, i === 2, false); regle(P.cau, { uSurf: surf.t, uDem: demL, uSol: sl, uProf: prof, uIndice: n, uGain: 1 }); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_INT, 0); });
        gl.colorMask(true, true, true, true); gl.disable(gl.BLEND);
      }
      const k = { uTaille: [W, H], uDemi: dem, uVue: [v.x - b.x, v.y - b.y, v.H, s], uCentre: [b.x, b.y], uSol: S, uLs: lu.soleil, uLc: lu.ciel, uT: E.t, uAlea: alea.t, uBouee: mouille ? E.bouee : [0, 0, 0, 0], uLampe: mouille ? E.lampe : 0, uNuit: E.nuit, uMe: MOYENNES.ete, uMh: MOYENNES.hiver };
      if (!partiel) {
        /* l'ombre des arbres, sur le sol visible et un peu plus loin côté soleil (pour le fond du trou) */
        const px = e.creux ? borne(1.8 * S[0] / S[2], -5, 5) : 0, py = e.creux ? borne(1.8 * S[1] / S[2], -5, 5) : 0, lx = W / s, ly = H / s, x0 = v.x - lx / 2 + Math.min(px, 0) - .3, y0 = v.y - ly / 2 + Math.min(py, 0) - .3, zx = lx + Math.abs(px) + .6, zy = ly + Math.abs(py) + .6;
        if (!ombre) ombre = cible(640, 640, gl.RGBA8); const ar = new Float32Array(12); E.arbres.slice(0, 3).forEach((a, i) => ar.set(a, i * 4));
        plein(P.ombre, ombre, { uArbre: tex.arbre, uSol: S, uBoite: [x0, y0, zx, zy], uArbres: ar, uFeuilles: e.feuilles }); E.zone = [x0, y0, 1 / zx, 1 / zy];
        /* la pelouse : préparée une fois par cadrage, à demi-finesse tant que le cadrage bouge */
        const cle = [W, H, v.x, v.y, s].map(x => x.toFixed(4)).join(), bouge = pre && pre.cle !== cle && E.derniere !== cle, vue = { uTaille: null, uVue: null, uCentre: [0, 0], uAlea: alea.t, uEte: tex.ete, uHiver: tex.hiver, uMe: MOYENNES.ete, uMh: MOYENNES.hiver };
        if (bouge) { const w = Math.ceil(W / 2), h = Math.ceil(H / 2); if (!demi || demi.w !== w || demi.h !== h) { jette(demi); demi = cible(w, h, gl.SRGB8_ALPHA8, 2); } plein(P.pre, demi, { ...vue, uTaille: [w, h], uVue: [v.x, v.y, v.H, s * w / W] }); E.sol = demi; E.encore = true; }
        else { if (!pre || pre.w !== W || pre.h !== H) { jette(pre); pre = cible(W, H, gl.SRGB8_ALPHA8, 2); } if (pre.cle !== cle) { plein(P.pre, pre, { ...vue, uTaille: [W, H], uVue: [v.x, v.y, v.H, s] }); pre.cle = cle; } E.sol = pre; }
        E.derniere = cle;
      }
      Object.assign(k, { uOmbre: ombre.t, uZone: [E.zone[0] - b.x, E.zone[1] - b.y, E.zone[2], E.zone[3]] }); vers(null);
      const chantierEnCours = e.creux > .001 && e.beton < 1, m = 2 / s, z = v.H / (v.H - .03), coin = (c, h) => { const x = v.x - b.x, y = v.y - b.y; return [x + (-c[0] - x) * h - m, y + (-c[1] - y) * h - m, x + (c[0] - x) * h + m, y + (c[1] - y) * h + m]; };
      const cordeau = Math.max(e.cordeau, 0) * E.piquets, dehors = [dem[0] + MARGELLE, dem[1] + MARGELLE];
      if (!partiel) {
        regle(P.sol, { ...k, uPreE: E.sol.t, uPreH: E.sol.t2, uTerre: tex.terre, uPasTex: tex.pas, uCote: [16, 16], uMe: MOYENNES.ete.map(x => x * .74), uMh: MOYENNES.hiver.map((x, i) => x / .6 * [1.46, 1.45, 1.42][i]), uHerbe: [e.givre, e.vert, e.boue, 0], uCordeau: E.pincee, uTraces: e.pas * E.traces, uPiquets: cordeau, uMarg: e.margelles, uDedans: chantierEnCours || e.beton >= 1 ? 1 : 0 });
        gl.bindVertexArray(vide); gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (chantierEnCours) carre(P.trou, { ...k, uRect: [-dem[0] - .5, -dem[1] - .5, dem[0] + .5, dem[1] + .5], uRel: alea.t2, uTerre: tex.terre, uCreux: e.creux });
      }
      if (e.beton > 0) {
        const nuit = E.nuit && E.prepareNuit(); if (E.nuit && !nuit) E.encore = true;
        E.dernier = { ...k, uRect: coin(dem, z), uBeton: tex.beton, uGrain: tex.grain, uSurf: surf.t, uCaust: cau.t, uTourne: b.tourne, uBati: e.beton, uEnduit: e.enduit, uMarches: e.beton > .86 ? E.marches : 0, uEau: e.eau, uFond: E.fond }; vers(null); carre(mouille ? nuit ? P.nuit : P.eau : P.sec, E.dernier);
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      if (!partiel && e.beton > 0) carre(P.bords, { ...k, uRect: coin(dehors, z), uMargelle: tex.margelle, uBeton: tex.beton, uPreE: E.sol.t, uMe: MOYENNES.ete.map(x => x * .74), uBati: e.beton, uMarg: e.margelles });
      if (!partiel && cordeau > .001) carre(P.piquet, { ...k, uPiquets: cordeau, uGivre: e.givre }, 4);
      if (mouille && E.bouee[3] > 0) carre(P.bouee, { ...k, uEau: e.eau });
      gl.disable(gl.BLEND);
    };
    /* attend que la carte ait fini de peindre, et dit combien de temps elle a mis */
    E.mesure = function (n) { const x = new Uint8Array(4), t = performance.now(); for (let i = 0; i < (n || 1); i++) E.dessine(false); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, x); return (performance.now() - t) / (n || 1); };
    return E;
  }

  window.Jardin = { creer, JOURS, MARGELLE, soleil, lumiere, chantier, outils: { borne, lisse, mix } };
})();
