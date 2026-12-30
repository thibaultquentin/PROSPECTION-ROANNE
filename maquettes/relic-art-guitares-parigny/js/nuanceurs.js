/* Relic'Art Guitares : les nuanceurs. Un petit programme par matière (sur Windows, un gros
   programme unique mettrait plusieurs secondes à se préparer). Couleurs en lumière linéaire. */
(function () {
'use strict';
const RAG = window.RAG = window.RAG || {};

const TETE = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
precision highp sampler2DShadow;
float ca(float x){ return x * x; }   // jamais pow(x, 2.) : d'un nombre négatif, certaines cartes ne rendent rien
`;

/* ---------- sommets : la guitare (entiers) et les lettres (flottants) partagent la même entrée ---------- */
const SOMMET = TETE + `
layout(location=0) in vec4 aP;
layout(location=1) in vec4 aN;
uniform mat4 uVP, uM;
uniform vec3 uEch;           // position, ombre douce, repère libre
out vec3 vO, vW, vNo;
out vec2 vE;
out float vAO;
vec3 octa(vec2 e){
  vec3 n = vec3(e, 1. - abs(e.x) - abs(e.y));
  if(n.z < 0.) n.xy = (1. - abs(n.yx)) * vec2(n.x >= 0. ? 1. : -1., n.y >= 0. ? 1. : -1.);
  return normalize(n);
}
void main(){
  vO = aP.xyz * uEch.x;
  vAO = aP.w * uEch.y;
  vNo = octa(aN.xy);
  vE = aN.zw * uEch.z;
  vec4 w = uM * vec4(vO, 1.);
  vW = w.xyz;
  gl_Position = uVP * w;
}`;

/* ---------- la pièce : une fenêtre, une bande douce, l'ombre portée ---------- */
const PIECE = `
in vec3 vO, vW, vNo;
in vec2 vE;
in float vAO;
out vec4 sortie;
uniform mat3 uN;
uniform vec3 uCam, uL, uKey, uCiel, uPage;
uniform mat4 uOmb;
uniform vec4 uFen, uFenR;      // centre et demi-taille ; cosinus, sinus, force, force de la bande
uniform float uZs, uPx, uAge;
uniform vec4 uPen;             // un point de la carte (repère carte), pente de la pénombre, rayon de recherche, un point en pixels de page
uniform sampler2DShadow uOmbre;
uniform sampler2D uProf;
uniform sampler2D uBruit;

float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float boite(float x, float e){ return smoothstep(-1. - e, -1. + e, x) - smoothstep(1. - e, 1. + e, x); }

/* ce que voit un reflet parti de P dans la direction r */
vec3 studio(vec3 P, vec3 r, float rug){
  float h = r.z;
  vec3 c = mix(uPage * .40, vec3(.085, .092, .10), smoothstep(-.2, .22, h));
  if(h > .03){
    vec2 q = P.xy + r.xy * (uZs - P.z) / h;
    vec2 d = q - uFen.xy;
    float lu = length(d) / (uFen.z * 5.);
    c += vec3(.42, .435, .45) * exp(-lu * lu) * smoothstep(.03, .4, h);
    vec2 f = vec2(d.x * uFenR.x + d.y * uFenR.y, -d.x * uFenR.y + d.y * uFenR.x) / uFen.zw;
    float e = .035 + rug * 2.6;
    float w = boite(f.x, e) * boite(f.y, e * uFen.z / uFen.w);
    float eb = .018 + rug * 1.7;
    float b1 = exp(-ca(f.x / (.05 + eb))) * .05 / (.05 + eb);
    vec2 g = vec2(f.y - .34, f.y + .34);
    float b2 = (exp(-ca(g.x / (.045 + eb))) + exp(-ca(g.y / (.045 + eb)))) * .045 / (.045 + eb);
    w *= 1. - min(1., b1 + b2);
    w *= .82 + .18 * f.y;
    c += vec3(1., .985, .95) * uFenR.z * w / (1. + rug * 5.);
    float b = boite((d.x - uFen.z * 7.) / (uFen.z * .6), .5 + rug * 2.) * boite(d.y / (uFen.w * 2.6), .6);
    c += vec3(.86, .93, 1.) * uFenR.w * b;
  }
  return c;
}

/* ombre : d'abord la distance de ce qui cache, puis un flou en rapport, jamais plus large que la zone fouillée (sinon le bord grésille) */
float ombre(vec3 P, vec3 N){
  float inc = clamp(1. - dot(N, uL), 0., 1.);
  vec4 q = uOmb * vec4(P + N * uPen.w * (1.1 + 2.4 * inc), 1.);
  vec3 s = q.xyz * .5 + .5;
  float a = ign(gl_FragCoord.xy) * 6.2832;
  float z = 0., n = 0.;
  for(int i = 0; i < N_CACHE; i++){
    float t = (float(i) + .5) / float(N_CACHE), g = a + float(i) * 2.39996;
    float d = texture(uProf, s.xy + vec2(cos(g), sin(g)) * sqrt(t) * uPen.z * 1.12).r;
    if(d < s.z - .0004){ z += d; n += 1.; }
  }
  if(n < .5) return 1.;
  float rf = clamp((s.z - z / n) * uPen.y, uPen.x * 1.1, uPen.z);
  float o = 0.;
  for(int i = 0; i < N_OMBRE; i++){
    float t = (float(i) + .5) / float(N_OMBRE), g = a + float(i) * 2.39996;
    o += texture(uOmbre, vec3(s.xy + vec2(cos(g), sin(g)) * sqrt(t) * rf, s.z - .0002));
  }
  return o / float(N_OMBRE);
}
/* la moyenne de quatre points voisins, sans rien relire. Certaines cartes ne connaissent que l'écart de la première ligne : le quatrième point garde alors sa valeur */
float calme(float o){
  vec2 m = mod(floor(gl_FragCoord.xy), 2.) - .5; float dx = dFdx(o), dy = dFdy(o), t = dFdx(m.x * m.y);
  return m.x > 0. && m.y > 0. && t < 0. ? o : clamp(o - dx * m.x - dy * m.y, 0., 1.);
}

vec3 epaule(vec3 c){ vec3 h = max(c - .74, 0.); return min(c, .74) + .26 * (1. - exp(-h / .26)); }
vec3 ecran(vec3 c){ c = epaule(max(c, 0.)); return mix(12.92 * c, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }

/* petit relief : penche la normale selon une hauteur h donnée en pixels de page */
vec3 relief(vec3 N, float h){
  vec3 dx = dFdx(vW), dy = dFdy(vW);
  vec3 r1 = cross(dy, N), r2 = cross(N, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(max(abs(det), 1e-6) * N - g);
}
vec3 diffus(vec3 alb, vec3 N, float o, float ao){
  float l = max(dot(N, uL), 0.);
  float haut = .5 + .5 * N.z;
  vec3 amb = mix(uPage * .55, uCiel, haut) * ao;
  return alb * (uKey * l * o + amb);
}
float fresnel(float c, float f0){ float k = 1. - clamp(c, 0., 1.); float k2 = k * k; return f0 + (1. - f0) * k2 * k2 * k; }

/* ombre très fine des six cordes sur ce qui est dessous ; elle s'étale quand la corde vibre */
uniform float uVib[6];
float cordes(vec3 p, vec3 Lo, float force){
  if(p.y < -.4 || p.y > 66. || abs(p.x) > 5. || force <= 0.) return 1.;
  float h = 1.24 - p.z;
  if(h < .02) return 1.;
  vec2 s = p.xy + Lo.xy / max(Lo.z, .2) * h;
  if(s.y < 0. || s.y > 64.9) return 1.;
  float k = s.y / 64.8, b = mix(2.72, 1.74, k), pas = b * .4;
  float i = (s.x + b) / pas, j = clamp(floor(i + .5), 0., 5.);
  float d = abs(i - j) * pas, r = mix(.062, .02, sqrt(j / 5.)), e = .012 + h * .11 + uPx + uVib[int(j)] * .8 * sin(3.14159 * k);
  return 1. - force * clamp(r / (e + r), 0., 1.) * exp(-d * d / (e * e)) * 1.15;
}
`;

/* ---------- la laque : corps et lettres ---------- */
const PEINTURE = `
uniform sampler2D uCartes, uCraq;
uniform vec3 uTeinte, uDessous;
uniform vec4 uForme;           // genre (0 corps, 1 lettre), épaisseur, force des cordes, graine
uniform float uJaune, uNu, uBrut, uVoile, uMetal;
uniform vec3 uCadre;

vec3 aulne(vec2 q, float gris){
  float f = texture(uBruit, vec2(q.x * .115, q.y * .0085)).a;
  float f2 = texture(uBruit, vec2(q.x * .31 + .3, q.y * .021)).a;
  float c = texture(uBruit, vec2(q.x * .02, q.y * .006) + .2).r;
  float cerne = .5 + .5 * sin((q.x * .9 + c * 9.) * 2.1);
  float fin = texture(uBruit, vec2(q.x * .85, q.y * .05) + .8).a;
  vec3 b = mix(vec3(.53, .325, .165), vec3(.76, .535, .315), f * .75 + .25 * cerne);
  b *= mix(.84, 1.06, f2) * mix(.90, 1.05, fin);
  return b * mix(vec3(1.), vec3(.60, .53, .46), gris);
}

/* corps démonté : logements des micros, des réglages et du manche, creusés dans l'épaisseur */
float pil(vec2 p, vec2 c, float a, vec2 d, float r){ p -= c; p = vec2(p.x * cos(a) + p.y * sin(a), -p.x * sin(a) + p.y * cos(a)); vec2 q = abs(p) - d + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float loge(vec2 p){
  float d = pil(p, vec2(0., 15.45), 0., vec2(4.45, 1.25), .6);
  d = min(d, pil(p, vec2(0., 9.9), 0., vec2(4.45, 1.25), .6));
  d = min(d, pil(p, vec2(0., 4.35), .157, vec2(4.45, 1.25), .6));
  d = min(d, pil(p, vec2(9.35, -1.1), -1.22, vec2(6.6, 1.55), 1.3));
  d = min(d, pil(p, vec2(5.4, 3.1), -.55, vec2(2.4, .34), .3));
  return min(d, pil(p, vec2(0., 19.6), 0., vec2(2.86, 4.6), .3));
}
void main(){
  vec3 n0 = normalize(vNo);
  float uAge = uAgeG;
  if(uCadre.z >= 0. && vO.z < -2.2) uAge = uCadre.z;
  float zp = max(min(-vO.z, uForme.y + vO.z), 0.);
  vec2 q = vO.xy + n0.xy * zp + uForme.w * vec2(3.7, 1.9);
  vec4 b0 = texture(uBruit, q / 16.);
  vec4 b1 = texture(uBruit, q / 3.7 + .37);
  vec4 b2 = texture(uBruit, q / 1.35 + .11);
  float detail = (b0.g - .5) * .62 + (b1.g - .5) * .5 + (b1.b - .5) * .28 + (b2.b - .5) * .16;
  float mur = 1. - abs(n0.z);
  float ao = vAO, S, zone = 0.;
  if(uForme.x < .5){
    vec2 uv = vec2((vO.x + 17.5) / 35., (35. - vO.y) / 52.);
    uv = clamp(uv, vec2(.004), vec2(.996));
    bool dos = vO.z < -2.2;
    float col = dos ? 2. : 0.;
    ao = mix(texture(uCartes, vec2((uv.x + col) / 3., uv.y * .5)).g, ao, smoothstep(.35, .9, mur));
    S = texture(uCartes, vec2((uv.x + (dos ? 1. : 0.)) / 3., .5 + uv.y * .5)).g * 1.5;
    zone = 1. - smoothstep(.35, 1.2, S);
    S += smoothstep(.35, 1., mur) * (.62 * smoothstep(.30, .62, b0.r) - .02);
  } else {
    float d = vE.x * 3.;
    float arete = exp(-max(d, 0.) / .34);
    S = 1.36 - arete * (.60 + .55 * (b0.r - .5));
    S -= smoothstep(.62, .92, b0.r) * .42;
    S += smoothstep(.6, 1., mur) * (.25 + .55 * b0.r);
  }
  if(uCadre.y > .5) ao = mix(ao, 1., .9);
  /* w > 0 : la couleur est partie */
  float w = uAge * 1.08 - max(S, .05) + detail * .30 * smoothstep(0., .12, uAge) - (1. - smoothstep(.0, .05, uAge));
  if(uNu > 0.) w = mix(w, 1.5, uNu);
  float aw = max(fwidth(w), .002) * .9;

  /* éclats : de petits chocs, chacun à son âge */
  vec4 k = texture(uCraq, q / 24.);
  float ne = k.a;
  float vie = clamp((uAge - ne * .92 - .06) / .05, 0., 1.);
  float de = (k.b - .5) * 1.2 + (b2.g - .5) * .10 + (1. - vie) * .5;
  float ae = max(uPx * .9, .004);
  float eclat = (ne < .985 ? 1. : 0.) * (1. - smoothstep(-ae, ae, de)) * step(.001, vie);
  float eclatBois = eclat * (1. - smoothstep(-ae, ae, de + .07 + .06 * b0.g));

  float parti = max(smoothstep(-aw, aw, w), eclat);
  float bande = .018 + .055 * b1.r;
  float bois = max(smoothstep(bande - aw, bande + aw, w), eclatBois);
  float vernisUse = smoothstep(-.17, -.015, w + (b1.r - .5) * .13);

  /* craquelures : fines, discrètes, en travers du fil */
  float dc = k.r * .30;
  float nc = clamp((uAge * 1.02 - k.g) / .035, 0., 1.) * step(k.g, .985);
  float lc = .0062 + .004 * uAge;
  float ligne = nc * clamp(lc / max(uPx * .75, lc), 0., 1.) * (1. - smoothstep(lc * .6, lc * .6 + max(uPx * 1.15, .006), dc));
  ligne *= (1. - parti) * mix(.35, 1., smoothstep(.30, .62, b0.g * .5 + b1.r * .5));

  /* couleur, couche par couche */
  float jaune = uJaune * uAge * (1. - .82 * vernisUse) * (.86 + .28 * b0.r);
  vec3 vernis = mix(vec3(1.), vec3(.90, .825, .50), clamp(jaune, 0., 1.));
  vec3 fane = mix(uTeinte, mix(vec3(dot(uTeinte, vec3(.3, .5, .2))), uTeinte, .82) * 1.05, uAge * .5);
  if(uVoile > 0.) fane = mix(fane, fane * aulne(q, 0.) * 2.05, uVoile);
  vec3 alb = fane * vernis;
  alb *= 1. - .12 * uAge * (b0.r - .42);
  float gris = uAge * clamp(.30 + .9 * (b0.r - .35) + .55 * (1. - smoothstep(.0, .22, w)), 0., 1.) * (1. - uNu);
  vec3 bo = aulne(q, gris * .85);
  vec3 sous = uDessous * mix(1., .80, uAge * b1.r);
  alb = mix(alb, mix(sous, bo, bois), parti);
  alb = mix(alb, vec3(.045, .036, .028), ligne * (.42 + .4 * uAge) * .9);
  /* crasse dans les creux et au bord des manques */
  float creux = 1. - smoothstep(.25, .85, ao);
  alb *= 1. - uAge * .45 * creux;
  alb *= 1. - parti * (1. - bois) * .10;

  /* relief : l'épaisseur des couches, la peau de la laque, le fil du bois qui remonte */
  float fil = texture(uBruit, vec2(q.x * .19, q.y * .012)).a;
  float h = -parti * .010 - bois * .012;
  h += (1. - parti) * uAge * ((fil - .5) * .0026 + (b0.g - .5) * .0020);
  h += bois * (fil - .5) * .010;
  h -= nc * .004 * exp(-dc / .02) * (1. - parti);
  vec3 N = normalize(uN * n0);
  vec3 V = normalize(uCam - vW);
  vec3 Nr = relief(N, h * uCadre.x);
  float o = calme(ombre(vW, N));
  vec3 Lo = transpose(uN) * uL;
  if(uForme.z > 0. && vO.z > -.3) o *= cordes(vO, Lo, uForme.z);

  vec3 c = diffus(alb, normalize(mix(N, Nr, .7)), o, ao);
  if(uMetal > 0.) c += alb * uMetal * (1. - parti) * (studio(vW, reflect(-V, N), .55) * 1.5 + .10);
  /* la laque : miroir neuve, satinée ensuite, éteinte où elle est usée */
  float poli = 1. - parti;
  float rug = mix(.006, .085 + .10 * b0.r + .05 * b1.g, smoothstep(.04, .85, uAge));
  rug = mix(rug, .16, vernisUse * .6 * uAge) ;
  rug = mix(.42, rug, poli);
  rug = mix(rug, .5, max(uNu, uBrut));
  float F = fresnel(dot(Nr, V), .043);
  float fort = mix(.22, 1. - .30 * uAge * b0.r - .25 * vernisUse * uAge, poli) * (1. - .8 * max(uNu, uBrut)) * (1. - .46 * uAge);
  float oc = smoothstep(.05, .75, ao);
  vec3 rr = reflect(-V, Nr);
  rr.xy += (vec2(b0.r, texture(uBruit, q / 19. + .5).r) - .5) * mix(.009, .06, uAge) * poli;
  c += F * fort * oc * studio(vW, normalize(rr), rug);
  vec3 H = normalize(uL + V);
  float nh = max(dot(Nr, H), 0.), a2 = max(rug * rug, .0015);
  float dd = nh * nh * (a2 - 1.) + 1.;
  c += uKey * F * fort * o * min(a2 / (3.14 * dd * dd), 40.) * .10;
  if(uCadre.y > .5 && vO.z > -.6){
    float ls = loge(vO.xy);
    if(ls < uPx){
      vec3 vO3 = transpose(uN) * V, lO = transpose(uN) * uL;
      float prof = vO.y > 14.9 && abs(vO.x) < 2.9 && vO.y > 16.8 ? 1.5 : 1.75;
      vec2 fond = vO.xy - vO3.xy / max(vO3.z, .25) * prof;
      float sf = loge(fond), par = smoothstep(-.02, .02, sf);
      float so = 1. - smoothstep(-.35, .12, loge(fond + lO.xy / max(lO.z, .25) * prof));
      vec3 b = aulne(fond * vec2(1., 1.) + 2.3, .12) * .92;
      vec3 cf = b * (uKey * .95 * so + uCiel * (.30 + .55 * smoothstep(0., 1.1, -sf)));
      vec3 cm = b * (uKey * .30 + uCiel * .55) * .8;
      c = mix(c, mix(cf, cm, par), 1. - smoothstep(-uPx * .5, uPx * .5, ls));
      c *= 1. - .35 * (1. - smoothstep(0., uPx * 1.5 + .03, abs(ls)));
    }
  }
  sortie = vec4(ecran(c), 1.);
}`;

/* ---------- érable du manche et palissandre de la touche ---------- */
const BOIS = `
uniform vec4 uForme;           // 0 érable, 1 palissandre ; force des cordes
float frette(float n){ return 64.8 * exp2(-n / 12.); }
void main(){
  vec3 n0 = normalize(vNo), N = normalize(uN * n0), V = normalize(uCam - vW);
  vec3 alb; float rug, fort, h = 0., ao = vAO;
  vec2 q = vO.xy + n0.xy * vec2(1., 0.) * vO.z;
  vec4 b0 = texture(uBruit, q / 13.), b1 = texture(uBruit, q / 3.1 + .2);
  if(uForme.x < .5){
    float f = texture(uBruit, vec2(q.x * .12 + .4, q.y * .008)).a;
    float f2 = texture(uBruit, vec2(q.x * .34, q.y * .02) + .6).a;
    float onde = texture(uBruit, vec2(q.x * .03, q.y * .085)).r;
    alb = mix(vec3(.66, .455, .245), vec3(.80, .60, .37), f * .55 + .45 * onde) * mix(.93, 1.04, f2);
    alb = mix(alb, alb * vec3(.90, .655, .315), uAge * (.80 + .3 * b0.r));
    /* là où glisse le pouce : verni parti, bois lisse et un peu gris */
    float dos = 1. - smoothstep(-.6, -.1, n0.z);
    float long_ = smoothstep(25., 33., vO.y) * (1. - smoothstep(58., 64., vO.y));
    float paume = exp(-ca(ca(vO.x / 1.75)));
    float S = 1.45 - dos * long_ * paume * (.98 + .5 * (b0.r - .5));
    float w = uAge * 1.05 - S + (b0.g - .5) * .30 + (b1.g - .5) * .20 + (b1.b - .5) * .12;
    float aw = max(fwidth(w), .003);
    float nu = smoothstep(-aw, aw + .03, w);
    vec3 us = mix(vec3(.60, .455, .30), vec3(.74, .585, .405), f) * mix(1., .82, b0.r * uAge);
    alb = mix(alb, us, nu);
    alb *= 1. - .35 * uAge * exp(-ca(max(abs(w), 0.) / .05)) * (1. - nu);
    rug = mix(mix(.02, .13 + .08 * b0.r, uAge), .34, nu);
    fort = mix(1. - .25 * uAge, .35, nu);
    h = (f - .5) * .003 * (.3 + uAge) - nu * .008;
  } else {
    float f = texture(uBruit, vec2(q.x * .19, q.y * .0105) + .3).a;
    float f2 = texture(uBruit, vec2(q.x * .55, q.y * .03)).a;
    float pores = smoothstep(.62, .8, texture(uBruit, vec2(q.x * .9, q.y * .05) + .7).a);
    alb = mix(vec3(.062, .026, .016), vec3(.140, .062, .035), f * .75 + .25 * f2);
    alb *= 1. - .42 * pores;
    /* usé entre les frettes, sous les doigts */
    float cases = 0.;
    float n = 12. * log2(64.8 / max(vO.y, 1.));
    float i = floor(n), a = frette(i), b = frette(i + 1.);
    float m = 1. - abs((vO.y - .5 * (a + b)) / (.5 * (a - b)));
    float aime = exp(-ca((n - 3.) / 4.5)) + .55 * exp(-ca((n - 12.) / 3.));
    cases = smoothstep(.25, .9, m) * aime * (1. - smoothstep(1.2, 2.3, abs(vO.x + .3 * sin(n * 2.))));
    float us = clamp(uAge * (cases * 1.1 + (b0.r - .5) * .7), 0., 1.);
    alb = mix(alb, vec3(.30, .185, .115) * mix(.8, 1.1, f), us * .62);
    alb *= 1. - .5 * uAge * smoothstep(.75, 1., 1. - m) * .7;
    /* repères */
    float dn = 1e3;
    int r = int(i) + 1;
    float yc = .5 * (a + b);
    if(r == 3 || r == 5 || r == 7 || r == 9 || r == 15 || r == 17 || r == 19 || r == 21) dn = length(vec2(vO.x, vO.y - yc)) - .32;
    if(r == 12) dn = length(vec2(abs(vO.x) - 1.18, vO.y - yc)) - .32;
    float p = 1. - smoothstep(-uPx * .7, uPx * .7, dn);
    if(n0.z > .5) alb = mix(alb, mix(vec3(.80, .79, .72), vec3(.60, .53, .37), uAge) * (.92 + .16 * b1.r), p);
    float cerne = 1. - smoothstep(0., uPx + .03, abs(dn));
    if(n0.z > .5) alb *= 1. - .55 * cerne;
    rug = .30; fort = .55; h = -pores * .003;
  }
  vec3 Nr = relief(N, h / max(uPx, 1e-4) * .5);
  float o = calme(ombre(vW, N));
  if(uForme.x > .5 && n0.z > .5) o *= cordes(vO, transpose(uN) * uL, uForme.y);
  vec3 c = diffus(alb, N, o, ao);
  float F = fresnel(dot(Nr, V), .043);
  c += F * fort * smoothstep(.05, .75, ao) * studio(vW, reflect(-V, Nr), rug);
  sortie = vec4(ecran(c), 1.);
}`;

/* ---------- plastiques : plaque trois plis, capots, boutons, sillet ---------- */
const PLASTIQUE = `
uniform sampler2D uCartes, uCraq, uChiffres;
uniform vec4 uForme;           // 0 plaque, 1 capots et boutons, 2 sillet, 3 noir ; force des cordes ; grand bouton
void main(){
  vec3 n0 = normalize(vNo), N = normalize(uN * n0), V = normalize(uCam - vW);
  vec4 b0 = texture(uBruit, vO.xy / 11. + vO.z * .1), b1 = texture(uBruit, vO.xy / 2.9);
  vec3 alb; float rug = mix(.05, .22, uAge), fort = 1., ao = vAO, h = 0.;
  if(uForme.x < .5){
    alb = mix(vec3(.835, .835, .795), vec3(.735, .735, .565), uAge * (.9 + .3 * (b0.r - .5)));
    if(uForme.z > .5) ao = 1.;
    if(vO.z > -1.){
      float lz = max(1.7 * uPx, .008);
      float pli = clamp((min(vO.z + lz * .5, .150) - max(vO.z - lz * .5, .072)) / lz, 0., 1.) * step(vO.z, .2285);
      alb = mix(alb, vec3(.02), pli);
      if(n0.z > .9 && uForme.z < .5){
        vec2 uv = vec2((vO.x + 17.5) / 35., (35. - vO.y) / 52.);
        ao = texture(uCartes, vec2((uv.x + 1.) / 3., uv.y * .5)).g;
        float z = texture(uCartes, vec2((uv.x + 2.) / 3., .5 + uv.y * .5)).g;
        /* rayures du médiator : des arcs courts et serrés */
        vec2 c = vO.xy - vec2(3., -34.);
        float an = atan(c.x, c.y) * 9., ra = length(c);
        float r1 = texture(uBruit, vec2(ra * .62, an * .035)).a, r2 = texture(uBruit, vec2(ra * 1.5 + an * .3, an * .06) + .4).a;
        float ray = (smoothstep(.66, .80, r1) * .7 + smoothstep(.70, .84, r2)) * z * uAge;
        alb *= 1. - .30 * ray;
        h -= ray * .004;
        rug += ray * .25 + z * uAge * .12;
        /* poussière autour des vis et des capots */
        alb *= mix(vec3(1.), vec3(.55, .52, .43), uAge * (1. - smoothstep(.45, .98, ao)));
      }
    }
  } else if(uForme.x < 1.5){
    alb = mix(vec3(.845, .84, .80), vec3(.755, .66, .425), uAge * (.88 + .4 * (b0.r - .5)));
    alb *= 1. - uAge * .60 * (1. - smoothstep(.30, .90, ao));
    alb *= 1. - .10 * uAge * smoothstep(.5, .9, b1.r);
    float r = length(vE);
    if(uForme.z > .5 || r > .9){
      vec2 u = vE / 1.4;
      float m = texture(uChiffres, u * .5 + .5).a * step(.2, n0.z);
      alb = mix(alb, mix(vec3(.05, .055, .05), vec3(.19, .16, .10), uAge * .8), m * (1. - uAge * .30 * smoothstep(.45, .75, b1.r)));
    }
  } else if(uForme.x < 2.5){
    alb = mix(vec3(.78, .74, .62), vec3(.60, .47, .27), uAge); rug = .25;
  } else { alb = vec3(.012); rug = .3; fort = .4; }
  vec3 Nr = h != 0. ? relief(N, h / max(uPx, 1e-4) * .5) : N;
  float o = calme(ombre(vW, N));
  if(vO.z > 0. && n0.z > .5) o *= cordes(vO, transpose(uN) * uL, uForme.y);
  vec3 c = diffus(alb, N, o, ao);
  float F = fresnel(dot(Nr, V), .042);
  c += F * fort * smoothstep(.05, .75, ao) * studio(vW, reflect(-V, Nr), rug);
  sortie = vec4(ecran(c), 1.);
}`;

/* ---------- nickel ---------- */
const METAL = `
void main(){
  vec3 n0 = normalize(vNo), N = normalize(uN * n0), V = normalize(uCam - vW);
  vec4 b0 = texture(uBruit, vO.xy / 5. + vO.z * .13), b1 = texture(uBruit, vO.xy / 1.3 + vO.z * .4);
  float terni = uAge * clamp(.55 + 1.1 * (b0.r - .5) + .5 * (b1.g - .5), 0., 1.);
  vec3 F0 = mix(vec3(.74, .715, .67), vec3(.50, .45, .355), terni);
  float rug = mix(.025, .20 + .12 * b1.r, terni);
  float o = calme(ombre(vW, N));
  float ao = vAO;
  vec3 r = reflect(-V, N);
  float F = fresnel(dot(N, V), 0.);
  r.xy += (b0.rg - .5) * mix(.05, .22, terni);
  vec3 S = studio(vW, normalize(r), rug) * mix(1.75, 1.05, terni);
  vec3 c = (F0 + (1. - F0) * F * .7) * S * mix(.25, 1., smoothstep(.0, .8, ao));
  c += F0 * uKey * max(dot(N, uL), 0.) * o * mix(.16, .30, terni);
  c += F0 * uCiel * .20 * ao;
  float rouille = smoothstep(.70, .92, b1.r * .42 + b1.b * .22 + b0.g * .36 + uAge * .12 + .16 * (1. - ao)) * uAge;
  vec3 rl = vec3(.21, .098, .042) * (uKey * max(dot(N, uL), 0.) * o + uCiel * ao);
  c = mix(c, rl, rouille * .62);
  c *= 1. - .45 * uAge * (1. - smoothstep(.2, .8, ao));
  sortie = vec4(ecran(c), 1.);
}`;

/* ---------- cordes : des rubans tournés vers soi, jamais plus fins qu'un pixel.
   Une corde qui vibre est un fuseau : l'œil ne voit que le temps qu'elle passe à chaque endroit ---------- */
const S_CORDE = TETE + `
layout(location=0) in vec3 aA;
layout(location=1) in vec3 aB;
layout(location=2) in vec4 aC;   // côté, bout, rayon, filée + 2 × numéro
uniform mat4 uVP, uM;
uniform vec3 uCam;
uniform float uPxM, uVib[6];
out vec3 vW; out vec3 vX; out vec4 vC; out float vLong; out vec2 vF;
void main(){
  vec3 a = (uM * vec4(aA, 1.)).xyz, b = (uM * vec4(aB, 1.)).xyz;
  vec3 p = mix(a, b, aC.y), t = normalize(b - a), v = normalize(uCam - p);
  vec3 x = normalize(cross(t, v));
  float ech = length(uM[0].xyz);
  float r = aC.z * ech, m = max(r, .62 * uPxM), num = floor(aC.w * .5);
  vLong = mix(aA.y, aB.y, aC.y);
  float f = uVib[int(num)] * ech * sin(3.14159265 * clamp((vLong - .3) / 64.6, 0., 1.));
  float cote = aC.x * (m + f + .5 * uPxM);
  vW = p + x * cote;
  vX = x; vC = vec4(cote / m, r / m, aC.w - 2. * num, m / uPxM); vF = vec2(cote, f) / m;
  gl_Position = uVP * vec4(vW, 1.);
}`;
const CORDE = `
in vec3 vX; in vec4 vC; in float vLong; in vec2 vF;
uniform mat4 uM;
void main(){
  float bat = smoothstep(.05, .9, vF.y);
  float x = clamp(vC.x, -1., 1.) * smoothstep(.8, 2.6, vC.w) * (1. - bat);
  vec3 V = normalize(uCam - vW);
  vec3 Z = V, N = normalize(vX * x + Z * sqrt(max(1. - x * x, 0.)));
  if(vC.z > .5){
    float per = .034; float f = fract(vLong / per);
    float vis = smoothstep(1.2, 4., per / uPx);
    vec3 T = normalize(cross(vX, V));
    N = normalize(N + T * (f - .5) * 1.5 * vis);
  }
  vec3 F0 = mix(vec3(.80, .79, .76), vec3(.56, .50, .41), uAge * .75);
  vec3 c = F0 * min(studio(vW, reflect(-V, N), mix(.10, .24, uAge)), 1.6) * .85;
  c += F0 * uKey * max(dot(N, uL), 0.) * .30 + F0 * .05;
  float cou = clamp((1. - abs(vC.x)) * vC.w + .5, 0., 1.) * min(1., vC.y * 1.12);
  if(vF.y > .05){                // la part du temps passée ici, pour un va-et-vient régulier
    float d = 1. + .5 / vC.w, fu = (asin(clamp((vF.x + d) / vF.y, -1., 1.)) - asin(clamp((vF.x - d) / vF.y, -1., 1.))) / 3.14159265;
    cou = mix(cou, fu * min(1., vC.y * 1.12), bat);
  }
  sortie = vec4(ecran(c), 1.) * cou;
}`;

/* ---------- profondeur vue de la lampe ---------- */
const S_PROF = TETE + `
layout(location=0) in vec4 aP;
uniform mat4 uVP, uM; uniform vec3 uEch;
void main(){ gl_Position = uVP * uM * vec4(aP.xyz * uEch.x, 1.); }`;
const PROF = TETE + `void main(){}`;

/* ---------- l'ombre de tout ce qui est posé sur la page, en petite définition ---------- */
const S_PLEIN = TETE + `
layout(location=0) in vec2 aQ; out vec2 vU;
void main(){ vU = aQ * .5 + .5; gl_Position = vec4(aQ, 0., 1.); }`;
const SOL = TETE + `
in vec2 vU; out vec4 sortie;
uniform mat4 uOmb; uniform sampler2D uProf; uniform vec4 uVue, uPen;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main(){
  vec3 P = vec3((vU - .5) * uVue.xy, uVue.z);
  vec3 s = (uOmb * vec4(P, 1.)).xyz * .5 + .5;
  float a = ign(gl_FragCoord.xy) * 6.2832, z = 0., n = 0.;
  for(int i = 0; i < 14; i++){
    float t = (float(i) + .5) / 14., g = a + float(i) * 2.39996;
    float d = texture(uProf, s.xy + vec2(cos(g), sin(g)) * sqrt(t) * uPen.z).r;
    if(d < s.z - .0006){ z += d; n += 1.; }
  }
  float o = 0.;
  if(n > .5){
    float rf = clamp((s.z - z / n) * uPen.y, uPen.x * 1.5, uPen.z * 1.3);
    for(int i = 0; i < 26; i++){
      float t = (float(i) + .5) / 26., g = a + float(i) * 2.39996;
      o += step(texture(uProf, s.xy + vec2(cos(g), sin(g)) * sqrt(t) * rf).r, s.z - .0006);
    }
    o /= 26.;
  }
  sortie = vec4(o, 0., 0., 1.);
}`;
const FLOU = TETE + `
in vec2 vU; out vec4 sortie; uniform sampler2D uImg; uniform vec2 uPas;
void main(){
  vec4 c = texture(uImg, vU) * .2042;
  for(int i = 1; i < 5; i++){
    float d = float(i) * 1.45, p = exp(-float(i * i) * .115) * .2042;
    c += (texture(uImg, vU + uPas * d) + texture(uImg, vU - uPas * d)) * p;
  }
  sortie = c / 1.012;
}`;
/* composition sur la page : l'ombre assombrit, la fenêtre éclaire */
const PAGE = TETE + `
in vec2 vU; out vec4 sortie;
uniform sampler2D uSol, uDouce; uniform vec4 uVue, uFen, uFenR; uniform vec4 uDose, uJour; uniform vec3 uTon; uniform float uZs;
float ign(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
float boite(float x, float e){ return smoothstep(-1. - e, -1. + e, x) - smoothstep(1. - e, 1. + e, x); }
void main(){
  /* en bas de page, la lumière et l'ombre d'ambiance ne naissent que peu à peu sous le haut de la toile : sinon on voit où elle commence */
  float ne = uVue.z > 0. ? smoothstep(0., uVue.z, 1. - vU.y) : 1., nd = uVue.z > 0. ? smoothstep(0., uVue.z * .4, 1. - vU.y) : 1.;
  float o = texture(uSol, vU).r * uDose.x, d = texture(uDouce, vU).r * uDose.y * nd;
  float a = 1. - (1. - o) * (1. - d);
  vec2 P = (vU - .5) * uVue.xy;
  /* reflet de la fenêtre dans la page, qui est une laque elle aussi */
  vec2 q = P + P * (uZs / uVue.w) - uFen.xy;
  vec2 f = vec2(q.x * uFenR.x + q.y * uFenR.y, -q.x * uFenR.y + q.y * uFenR.x) / uFen.zw;
  float e = .05 + uDose.w * 2.4, eb = .02 + uDose.w * 1.6;
  float w = boite(f.x, e) * boite(f.y, e);
  float b1 = exp(-ca(f.x / (.05 + eb))) * .05 / (.05 + eb);
  vec2 g = vec2(f.y - .34, f.y + .34);
  float b2 = (exp(-ca(g.x / (.045 + eb))) + exp(-ca(g.y / (.045 + eb)))) * .045 / (.045 + eb);
  w *= (1. - min(1., b1 + b2)) * ne;
  float l = w * uDose.z * uFenR.z * (1. - .55 * a);
  /* le jour vient d'un côté : plus clair près de la fenêtre, plus sombre à l'opposé */
  float jour = dot(P / uVue.xy, uJour.xy);
  a = 1. - (1. - a) * (1. - ne * clamp(uJour.z * smoothstep(-.1, 1., -jour) + uJour.w, 0., 1.));
  l += ne * uJour.z * .55 * smoothstep(-.2, 1., jour) * (1. - a);
  float t = (ign(gl_FragCoord.xy) - .5) / 255.;
  sortie = vec4(vec3(l) + uTon * a + t * step(.002, a + l), a);
}`;

/* ---------- textures fabriquées au chargement ---------- */
const BRUIT = TETE + `
in vec2 vU; out vec4 sortie;
uint hh(uvec2 p, uint s){ uint h = p.x * 374761393u + p.y * 668265263u + s * 2246822519u; h = (h ^ (h >> 13)) * 1274126177u; return h ^ (h >> 16); }
float hf(ivec2 p, ivec2 per, uint s){ p = ivec2((p.x % per.x + per.x) % per.x, (p.y % per.y + per.y) % per.y); return float(hh(uvec2(p), s) & 0xffffu) / 65535.; }
float vn(vec2 p, ivec2 per, uint s){
  ivec2 i = ivec2(floor(p)); vec2 f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hf(i, per, s), hf(i + ivec2(1, 0), per, s), f.x), mix(hf(i + ivec2(0, 1), per, s), hf(i + ivec2(1, 1), per, s), f.x), f.y);
}
float fbm(vec2 u, int n, int oct, uint s){
  float a = .5, t = 0., w = 0.; ivec2 p = ivec2(n);
  for(int i = 0; i < 6; i++){ if(i >= oct) break; t += a * vn(u * vec2(p), p, s + uint(i) * 17u); w += a; a *= .5; p *= 2; }
  return t / w;
}
void main(){
  float r = fbm(vU, 5, 4, 1u), g = fbm(vU, 26, 4, 2u), b = fbm(vU, 96, 3, 3u);
  /* fil du bois : très étiré */
  float w = 0., s = 0., a = 1.; ivec2 p = ivec2(24, 3);
  vec2 u = vU + vec2(.02 * (vn(vU * vec2(4., 3.), ivec2(4, 3), 9u) - .5), 0.);
  for(int i = 0; i < 4; i++){ w += a * vn(u * vec2(p), p, 40u + uint(i)); s += a; a *= .72; p *= ivec2(2, 2); }
  vec4 c = vec4(r, g, b, w / s);
  sortie = clamp((c - .5) * vec4(1.75, 1.6, 1.5, 1.9) + .5, 0., 1.);
}`;
const S_FISSURE = TETE + `
layout(location=0) in vec4 aS;   // les deux bouts, en cm
layout(location=1) in vec4 aT;   // naissance aux deux bouts, coin
uniform float uTuile; out vec2 vP; flat out vec4 vS; flat out vec2 vN;
void main(){
  vec2 a = aS.xy, b = aS.zw, d = b - a; float L = max(length(d), 1e-4); d /= L; vec2 n = vec2(-d.y, d.x);
  float r = .31; vec2 p = mix(a - d * r, b + d * r, aT.z) + n * aT.w * r;
  vP = p; vS = aS; vN = aT.xy;
  gl_Position = vec4(p / uTuile * 2. - 1., 0., 1.);
}`;
const FISSURE = TETE + `
in vec2 vP; flat in vec4 vS; flat in vec2 vN; out vec4 sortie;
void main(){
  vec2 ab = vS.zw - vS.xy; float t = clamp(dot(vP - vS.xy, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
  float d = length(vP - vS.xy - ab * t) / .30;
  if(d > 1.) discard;
  gl_FragDepth = d; sortie = vec4(d, mix(vN.x, vN.y, t), 0., 0.);
}`;
const S_ECLAT = TETE + `
layout(location=0) in vec4 aS;   // centre, rayon, naissance
layout(location=1) in vec4 aT;   // coin, graine, allongement
uniform float uTuile; out vec2 vP; flat out vec4 vS; flat out vec2 vG;
void main(){ vP = aT.xy * (aS.z * 1.7 + .62); vS = aS; vG = aT.zw; gl_Position = vec4((aS.xy + vP) / uTuile * 2. - 1., 0., 1.); }`;
const ECLAT = TETE + `
in vec2 vP; flat in vec4 vS; flat in vec2 vG; out vec4 sortie;
void main(){
  float a = vG.x * 6.28; vec2 p = mat2(cos(a), sin(a), -sin(a), cos(a)) * vP; p.y *= vG.y;
  float t = atan(p.y, p.x);
  float r = vS.z * (1. + .22 * sin(t * 2. + vG.x * 40.) + .15 * sin(t * 3. + vG.x * 71.) + .10 * sin(t * 5. + vG.x * 19.) + .07 * sin(t * 9. + vG.x * 90.));
  float d = length(p) - r;
  if(d > .60) discard;
  gl_FragDepth = clamp(d / 1.2 + .5, 0., 1.); sortie = vec4(0., 0., d / 1.2 + .5, vS.w);
}`;

RAG.nuanceurs = { TETE, SOMMET, PIECE, PEINTURE, BOIS, PLASTIQUE, METAL, S_CORDE, CORDE, S_PROF, PROF, S_PLEIN, SOL, FLOU, PAGE, BRUIT, S_FISSURE, FISSURE, S_ECLAT, ECLAT };
})();
