/* Une corde de coton à trois torons, dessinée en direct.
   Sa matière (fils, creux, fibres) est calculée une fois dans la carte graphique ; aucune image à charger.
   Unités : 1 = la hauteur des petites lettres. z monte vers l'œil, la page est à z = 0. */
(function () {
  'use strict';
  const DENSE = 330;        // fibres du duvet, par unité de corde
  const PAS = 7.4;          // longueur d'un tour complet des torons, en rayons de corde

  /* ---------- la matière : un seul toron déplié (largeur = un tiers de tour, hauteur = un pas) ---------- */
  const VS_PLEIN = 'in vec2 aP; out vec2 vU; void main(){ vU = aP; gl_Position = vec4(aP * 2. - 1., 0., 1.); }';

  const FS_FILS = `
uniform float uPas; in vec2 vU; out vec4 o;
const float TAU = 6.2831853, RT = .4641, RC = .5359, NF = 12., K = -29. / 12.;
float h(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 43.7); }
float bruit(vec2 p, vec2 per){ vec2 i = floor(p), f = p - i; f = f * f * (3. - 2. * f);
  vec2 a = mod(i, per), b = mod(i + 1., per);
  return mix(mix(h(a), h(vec2(b.x, a.y)), f.x), mix(h(vec2(a.x, b.y)), h(b), f.x), f.y); }
float fibre(float z, float v){ return .6 * bruit(vec2((z + 5. * v) * 22., v * 30.), vec2(22., 30.)) + .4 * bruit(vec2((z + 7. * v) * 46., v * 64.), vec2(46., 64.)); }
void main(){
  float psi = (vU.x - .5) * TAU / 3., v = vU.y, w = TAU / uPas;
  vec2 d = vec2(cos(psi), sin(psi)), e = vec2(-d.y, d.x);
  float ry = RT / (1. + NF / 3.14159265), q = RT - ry, haut = 0., g0 = 0., id = 0.; vec2 n = d;
  for (int j = 0; j < 12; j++) {
    float fj = float(j), g = TAU * fj / NF + K * TAU * v;
    float onde = bruit(vec2(fj * 3. + .5, v * 9.), vec2(64., 9.)) - .5, r = ry * (1.10 + .16 * (h(vec2(fj, 7.)) - .5)), rq = q + onde * ry * .55;
    g += (bruit(vec2(fj * 5. + 9.5, v * 7.), vec2(64., 7.)) - .5) * .16;
    vec2 c = vec2(RC + rq * cos(g), rq * sin(g));
    float b = dot(c, d), D = r * r - dot(c, c) + b * b;
    if (D > 0.) { float t = b + sqrt(D); if (t > haut) { haut = t; n = (d * t - c) / r; g0 = g; id = fj; } }
  }
  // l'âme du toron, au fond des sillons
  { vec2 c = vec2(RC, 0.); float r = RT - 1.25 * ry, b = dot(c, d), D = r * r - dot(c, c) + b * b; if (D > 0.) { float t = b + sqrt(D); if (t > haut) { haut = t; n = (d * t - c) / r; id = 20.; } } }
  vec2 cp = q * K * w * vec2(-sin(g0), cos(g0));
  float z = (atan(n.y, n.x) - g0) / TAU, f = fibre(z, v), df = fibre(z + .012, v) - f;
  vec3 N = vec3(dot(n, d), dot(n, e), 0.); N.z = -(dot(n, cp) + w * haut * N.y);
  N.yz += vec2(df * 2.1, (fibre(z, v + .004) - f) * .7);
  N = normalize(N);
  float ton = clamp(.5 + (h(vec2(id, 3.)) - .5) * .26 + (f - .5) * .62, 0., 1.);
  o = vec4(clamp((haut - .55) / .5, 0., 1.), N.y * .5 + .5, N.z * .5 + .5, ton);
}`;

  /* creux : ce que chaque point voit du ciel, cherché dans seize directions */
  const FS_CREUX = `
uniform sampler2D uFils; uniform float uPas; in vec2 vU; out vec4 o;
void main(){
  vec4 m = texture(uFils, vU); float h0 = m.r * .5 + .55, occ = 0., w = 6.2831853 / uPas;
  for (int i = 0; i < 16; i++) {
    float a = 6.2831853 * (float(i) + .5) / 16.; vec2 d = vec2(cos(a), sin(a)); float s = 0.;
    for (int k = 1; k < 7; k++) {
      float t = .014 * float(k) * (1. + .55 * float(k)); vec2 p = d * t; // p.x : autour, p.y : le long
      vec2 u = vU + vec2((p.x - w * p.y) / 2.0943951, p.y / uPas);
      float dh = textureLod(uFils, u, 0.).r * .5 + .55 - h0 - .5 * p.x * p.x; // la corde est ronde : l'horizon descend
      s = max(s, dh / sqrt(dh * dh + t * t) * (1. - t / .62));
    }
    occ += s;
  }
  o = vec4(m.g, m.b, 1. - clamp(occ / 16. * 1.25, 0., 1.), m.a);
}`;

  /* ---------- la géométrie : le fil du milieu est une image (x, y, z, angle), la corde s'enroule autour ---------- */
  const AXE = `
uniform sampler2D uAxe; uniform vec4 uAx; // nombre de nœuds, premier, dernier, longueur de corde entre deux nœuds
uniform vec4 uCorde, uBouts;               // rayon, longueur au premier nœud ; les deux bouts : leurs abscisses, puis 1 s'ils existent
float versBout(float s){ float d = 1e3; if (uBouts.z > .5) d = min(d, s - uBouts.x); if (uBouts.w > .5) d = min(d, uBouts.y - s); return d / uCorde.x; }
vec4 lire(float i){ return texelFetch(uAxe, ivec2(int(clamp(i, 0., uAx.x - 1.)), 0), 0); }
void axe(float x, out vec4 p, out vec3 t, out vec3 k){
  float i = floor(x), f = x - i, g = 1. - f; vec4 a = lire(i - 1.), b = lire(i), c = lire(i + 1.), d = lire(i + 2.);
  p = (a * g * g * g + b * (3. * f * f * f - 6. * f * f + 4.) + c * (3. * g * g * g - 6. * g * g + 4.) + d * f * f * f) / 6.;
  vec3 v = .5 * ((b - a) * g * g + (c - b) * (1. + 2. * f * g) + (d - c) * f * f).xyz, q = ((a - 2. * b + c) * g + (b - 2. * c + d) * f).xyz;
  t = normalize(v); k = (q - t * dot(q, t)) / dot(v, v); // k : vers le centre du virage, 1 / rayon
}
/* dans le creux d'un virage serré, la corde se tasse au lieu de se traverser */
vec3 tasser(vec3 d, vec3 k){ float q = dot(d, k); return q < .5 ? d : d - k * ((q - .5 - .42 * (1. - exp((.5 - q) / .42))) / dot(k, k)); }`;
  const VS_CORDE = AXE + `
uniform sampler2D uFils; uniform float uPas; uniform mat4 uVP;
in vec2 aP; out vec3 vW, vT; out vec4 vC;
void main(){
  float bouche = clamp(max(-aP.x, aP.x - 1.), 0., 1.), x = mix(uAx.y, uAx.z, clamp(aP.x, 0., 1.)); vec4 p; vec3 t, k0; axe(x, p, t, k0);
  vec3 n = normalize(vec3(0., 0., 1.) - t.z * t), b = cross(t, n);
  float al = aP.y * 6.2831853, s = uCorde.y + x * uAx.w, phi = al - p.w, w = 6.2831853 / (uPas * uCorde.x);
  float u = (phi - w * s) / 2.0943951 + .5, k = floor(u);
  float r = textureLod(uFils, vec2(u, s / (uPas * uCorde.x) + k * .37), 3.).r * .5 + .55, sb = versBout(s);
  float lie = 1. - smoothstep(3.3, 3.7, sb);                              // le fil rouge serre le bout
  r = mix(r, .95, lie * step(.25, sb)); if (lie > 0.) r = mix(r, mix(.86, .95, clamp(sb / .12, 0., 1.)), step(sb, .25));
  r *= 1. - bouche;
  vec3 er = n * cos(al) + b * sin(al); vW = p.xyz + tasser(er * r * uCorde.x, k0); vT = t; vC = vec4(al, phi, s, aP.x < 0. ? bouche : -bouche); gl_Position = uVP * vec4(vW, 1.);
}`;
  /* le duvet : des fibres courtes qui s'échappent, attachées à la matière */
  const VS_POIL = AXE + `
uniform sampler2D uFils; uniform float uPas; uniform mat4 uVP; uniform vec4 uPoil; // première fibre, fibres par unité, longueur
uniform vec3 uL, uFond, uChaud, uCoton; uniform vec4 uPage; in vec2 aP; out vec4 vK;
vec4 h4(float n){ vec4 p = fract(vec4(n) * vec4(.1031, .1030, .0973, .1099)); p += dot(p, p.wzxy + 33.33); return fract((p.xxyz + p.yzzw) * p.zywx); }
void main(){
  float id = aP.x + uPoil.x, t = aP.y; vec4 r = h4(id + .5), q = h4(id * 1.37 + 811.); float s = (id + r.x) / uPoil.y, x = (s - uCorde.y) / uAx.w; vec4 p; vec3 T, k; axe(x, p, T, k);
  vec3 n = normalize(vec3(0., 0., 1.) - T.z * T), b = cross(T, n); float al = r.y * 6.2831853, phi = al - p.w, w = 6.2831853 / (uPas * uCorde.x);
  float u = (phi - w * s) / 2.0943951 + .5, R = textureLod(uFils, vec2(u, s / (uPas * uCorde.x) + floor(u) * .37), 2.).r * .5 + .52;
  vec3 er = n * cos(al) + b * sin(al), ef = b * cos(al) - n * sin(al); float L = uPoil.z * (.35 + r.z * r.z * 1.4), sg = r.w > .5 ? 1. : -1.;
  vec3 d = normalize(er * (.25 + .55 * q.x) + T * sg * .8 + ef * (q.y - .5) * 1.3), W = p.xyz + tasser(er * R * uCorde.x, k) + d * L * t + (er * (q.z - .62) + ef * (q.w - .5)) * L * t * t * .9;
  W.z = max(W.z, .004); gl_Position = uVP * vec4(W, 1.);
  vec3 sol = mix(uChaud, uFond, smoothstep(uPage.z - .45, uPage.z + .45, length(W.xy - uPage.xy))); float cache = step(3.6, versBout(s));
  vK = vec4(uCoton * (vec3(.62) * (.35 + .65 * max(0., dot(er, uL))) + sol * .22 + .16), (1. - t * .75) * cache * step(uAx.y, x) * step(x, uAx.z));
}`;
  const FS_POIL = 'uniform float uFin; in vec4 vK; out vec4 o; void main(){ o = vec4(1.055 * pow(clamp(vK.rgb, .0001, 1.), vec3(1. / 2.4)) - .055, vK.a * uFin); }';
  const FS_VIDE = 'out vec4 o; void main(){ o = vec4(1.); }';
  const FS_HAUT = 'in vec3 vW; out vec4 o; void main(){ o = vec4(clamp(vW.z, 0., 1.), 0., 0., 1.); }';

  /* ---------- la lumière, la même pour la corde, les lettres et la page ---------- */
  const LUMIERE = `
uniform highp sampler2DShadow uOmbre; uniform highp sampler2D uOmbreZ, uCiel; uniform sampler2D uBleu; uniform float uTour; uniform mat4 uSoleil; uniform vec4 uCadre, uPage; uniform vec3 uL, uOeil, uFond, uChaud; uniform vec2 uFlou; uniform float uProf;
float grain(ivec2 p){ return fract(texelFetch(uBleu, p & 63, 0).r + uTour); }
vec2 vogel(int i, float n, float a){ float r = sqrt((float(i) + .5) / n), t = float(i) * 2.3999632 + a; return r * vec2(cos(t), sin(t)); }
float soleil(vec3 w, vec3 n){
  vec3 q = (uSoleil * vec4(w + n * .013 + uL * .004, 1.)).xyz * .5 + .5; float a = grain(ivec2(gl_FragCoord.xy)) * 6.2831853, z = 0., c = 0.;
  for (int i = 0; i < NB; i++) { float d = textureLod(uOmbreZ, q.xy + vogel(i, float(NB), a) * uFlou * .16, 0.).r; if (d < q.z - .0006) { z += d; c += 1.; } }
  if (c < .5) return 1.;
  float e = clamp((q.z - z / c) * uProf * .20, .006, .16), s = 0.;
  for (int i = 0; i < NO; i++) s += textureLod(uOmbre, vec3(q.xy + vogel(i, float(NO), a) * uFlou * e, q.z - .0004), 0.);
  return s / float(NO);
}
float ciel(vec3 w){ vec4 b = texture(uCiel, (w.xy - uCadre.xy) / uCadre.zw); return 1. / (1. + max(0., b.r - w.z - .02) * 2.6 + max(0., b.g - w.z) * 3.4); }
/* la page rougit depuis le nœud : uPage = centre, rayon du disque, demi-largeur de son bord */
vec3 page(vec2 p){ return mix(uChaud, uFond, smoothstep(uPage.z - uPage.w, uPage.z + uPage.w, length(p - uPage.xy))); }
vec3 reflet(vec2 p){ return mix(uChaud, uFond, smoothstep(uPage.z - .45, uPage.z + .45, length(p - uPage.xy))); }
vec3 ecran(vec3 c){ c = clamp(c, 0., 1.); c = mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c)); return c + (grain(ivec2(gl_FragCoord.yx) + 23) - .5) / 255.; }`;

  const FS_CORDE = LUMIERE + `
uniform sampler2D uMat; uniform float uPas; uniform vec4 uCorde, uBouts; uniform vec3 uCoton, uRouge;
float versBout(float s){ float d = 1e3; if (uBouts.z > .5) d = min(d, s - uBouts.x); if (uBouts.w > .5) d = min(d, uBouts.y - s); return d / uCorde.x; }
in vec3 vW, vT; in vec4 vC; out vec4 o;
void main(){
  vec3 t = normalize(vT), n = normalize(vec3(0., 0., 1.) - t.z * t), b = cross(t, n), er = n * cos(vC.x) + b * sin(vC.x), ef = b * cos(vC.x) - n * sin(vC.x);
  float w = 6.2831853 / (uPas * uCorde.x), u = (vC.y - w * vC.z) / 2.0943951 + .5, v = vC.z / (uPas * uCorde.x); vec2 q = vec2(u, v);
  vec4 m = textureGrad(uMat, vec2(u, v + floor(u) * .37), dFdx(q), dFdy(q));
  vec2 nn = m.xy * 2. - 1.; float creux = m.b, ton = m.a; vec3 c = uCoton * (.80 + .34 * ton);
  float sb = versBout(vC.z), lie = 1. - smoothstep(3.42, 3.5, sb);
  if (lie > 0.) { // la surliure : un fil rouge enroulé serré, puis le bout coupé
    float tour = sb * 5.2 + vC.y / 6.2831853, f = fract(tour) * 2. - 1., brin = step(.24, sb);
    vec2 nf = vec2(.10 * sin(vC.y * 9. + sb * 40.), f * .86); nn = mix(nn, mix(nn * .8, nf, brin), lie); creux = mix(creux, mix(.75, 1. - .55 * f * f * f * f, brin), lie);
    c = mix(c, mix(uCoton * .8, uRouge * (.86 + .28 * fract(sin(floor(tour) * 12.9) * 43758.5)), brin), lie);
  }
  vec3 N = normalize(er * sqrt(max(.04, 1. - dot(nn, nn))) + ef * nn.x + t * nn.y);
  if (abs(vC.w) > .001) { N = normalize(-t * sign(vC.w) + er * .25 * (ton - .5)); creux = .55 + .45 * abs(vC.w); c = uCoton * (.55 + .5 * ton); }
  vec3 V = normalize(uOeil - vW); float nl = dot(N, uL), vis = nl > -.25 ? soleil(vW, er) : 0., ao = ciel(vW) * creux;
  float dif = max(0., (nl + .12) / 1.12), bord = pow(1. - max(0., dot(N, V)), 3.);
  vec3 sol = reflet(vW.xy), l = vec3(1., .965, .90) * dif * vis * .98 * mix(.72, 1., creux);
  l += mix(sol * .62, vec3(.40, .43, .47), clamp(N.z * .5 + .5, 0., 1.)) * ao * .92 + sol * .16 * vis * (1. - max(0., N.z)) * ao;
  l += bord * .16 * (vis * .7 + .3) * ao;
  o = vec4(ecran(c * l), 1.);
}`;

  /* la page : exactement sa couleur en plein soleil, les ombres prennent la teinte */
  const VS_SOL = 'uniform mat4 uVP; uniform vec4 uCadre; in vec2 aP; out vec3 vW; void main(){ vW = vec3(uCadre.xy + (aP * 3. - 1.) * uCadre.zw, 0.); gl_Position = uVP * vec4(vW, 1.); }';
  const FS_SOL = LUMIERE + `
in vec3 vW; out vec4 o;
void main(){ vec3 c = page(vW.xy); float vis = soleil(vW, vec3(0., 0., 1.)), ao = ciel(vW); vec3 f = vec3(.60) * vis + .40 * ao; o = vec4(ecran(c * mix(f, vec3(1.), .10 * c)), 1.); }`;

  /* les lettres : des plaques minces, couleur d'encre, posées ou soulevées par la corde */
  const VS_LETTRE = 'uniform mat4 uVP; in vec3 aP; in vec4 aQ; out vec3 vW; out vec4 vQ; void main(){ float c = step(1.5, aQ.w); vW = aP; vQ = vec4(aQ.xyz, aQ.w - 2. * c); gl_Position = uVP * vec4(aP, 1.); gl_Position.z += c * .0003 * gl_Position.w; }' // les tranches passent un rien derrière : pas de trait là où deux jambages se croisent;
  const FS_LETTRE = LUMIERE + `
in vec3 vW; in vec4 vQ; out vec4 o; uniform vec3 uEncre, uRouge;
void main(){
  vec3 N = normalize(vQ.xyz), V = normalize(uOeil - vW), H = normalize(V + uL); float vis = soleil(vW, N), ao = ciel(vW + N * .02), nl = max(0., dot(N, uL));
  vec3 c = mix(uEncre, uRouge, vQ.w), sol = reflet(vW.xy);
  vec3 l = vec3(.80) * nl * vis + (vec3(.26) + sol * .30 * (1. - max(0., N.z))) * ao; float sp = pow(max(0., dot(N, H)), 22.) * .035 * vis + .004 * ao;
  o = vec4(ecran(c * l + sp), 1.);
}`;

  const FS_FLOU = 'uniform sampler2D uSrc; uniform vec2 uPasFlou; in vec2 vU; out vec4 o; void main(){ vec4 s = texture(uSrc, vU) * .2; float w = .2; for (int i = 1; i < 7; i++) { float f = float(i), g = .2 * exp(-f * f / 13.); s += (texture(uSrc, vU + uPasFlou * f) + texture(uSrc, vU - uPasFlou * f)) * g; w += 2. * g; } o = s / w; }';
  const FS_COPIE = 'uniform sampler2D uSrc, uBleu; uniform float uTrame; out vec4 o; void main(){ ivec2 p = ivec2(gl_FragCoord.xy); o = vec4(texelFetch(uSrc, p, 0).rgb + (texelFetch(uBleu, p & 63, 0).r - .5) * uTrame, 1.); }';
  const FS_DEUX = 'uniform sampler2D uSrc, uSrc2; in vec2 vU; out vec4 o; void main(){ o = vec4(texture(uSrc, vU).r, texture(uSrc2, vU).r, 0., 1.); }';

  /* un grain sans motif, 64 x 64 : du hasard dont on retire le flou et que l'on reclasse, douze fois (le « bruit bleu ») */
  function grainBleu() {
    const n = 64, N = n * n, g = [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((k) => Math.exp(-k * k / 4.5)), v = new Float32Array(N), a = new Float32Array(N), cle = new Float64Array(N), s = g.reduce((x, y) => x + y);
    for (let i = 0; i < N; i++) { const x = Math.sin(i * 12.9898 + 4.1) * 43758.5453; v[i] = x - Math.floor(x); }
    for (let t = 0; t < 12; t++) {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let q = 0; for (let k = 0; k < 9; k++) q += g[k] * v[y * n + ((x + k - 4) & 63)]; a[y * n + x] = q / s; }
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let q = 0; for (let k = 0; k < 9; k++) q += g[k] * a[((y + k - 4) & 63) * n + x]; const i = y * n + x; cle[i] = Math.round((v[i] - q / s + 2) * 1e6) * N + i; }
      cle.sort(); for (let r = 0; r < N; r++) v[cle[r] % N] = r / N;
    }
    return Uint8Array.from(v, (x) => x * 256);
  }

  window.Corde = function (gl, o) {
    o = Object.assign({ ombre: 2048, anneaux: 720, tours: 48, nb: 9, no: 18, poils: 6400, haut: [512, 256], noeuds: 288 }, o);
    const D = `const int NB = ${o.nb}; const int NO = ${o.no};\n`, P = {};
    const faire = (n, v, f) => { P[n] = GL.programme(gl, v, f); };
    faire('fils', VS_PLEIN, FS_FILS); faire('creux', VS_PLEIN, FS_CREUX); faire('flou', VS_PLEIN, FS_FLOU); faire('deux', VS_PLEIN, FS_DEUX); faire('copie', VS_PLEIN, FS_COPIE);
    faire('ombreCorde', VS_CORDE, FS_VIDE); faire('hautCorde', VS_CORDE, FS_HAUT); faire('ombreLettre', VS_LETTRE, FS_VIDE); faire('hautLettre', VS_LETTRE, FS_HAUT);
    faire('corde', VS_CORDE, D + FS_CORDE); faire('lettre', VS_LETTRE, D + FS_LETTRE); faire('sol', VS_SOL, D + FS_SOL); if (o.poils) faire('poil', VS_POIL, FS_POIL);

    /* grilles */
    const tampon = (cible, d, u) => { const b = gl.createBuffer(); gl.bindBuffer(cible, b); gl.bufferData(cible, d, u || gl.STATIC_DRAW); return b; };
    const carre = gl.createVertexArray(); gl.bindVertexArray(carre); tampon(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const M = o.anneaux, K = o.tours, S = new Float32Array((M + 3) * (K + 1) * 2), I = new Uint32Array((M + 2) * K * 6);
    for (let m = 0, q = 0; m < M + 3; m++) for (let k = 0; k <= K; k++) { S[q++] = m === 0 ? -1 : m === M + 2 ? 2 : (m - 1) / M; S[q++] = k / K; } // premier et dernier anneaux : les bouts fermés
    for (let m = 0, q = 0; m <= M + 1; m++) for (let k = 0; k < K; k++) { const a = m * (K + 1) + k, b = a + K + 1; I[q++] = a; I[q++] = b; I[q++] = a + 1; I[q++] = a + 1; I[q++] = b; I[q++] = b + 1; }
    const tube = gl.createVertexArray(); gl.bindVertexArray(tube); tampon(gl.ARRAY_BUFFER, S); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); tampon(gl.ELEMENT_ARRAY_BUFFER, I);
    const H = o.poils, SP = new Float32Array(H * 16); for (let i = 0, q = 0; i < H; i++) for (let k = 0; k < 4; k++) { SP[q++] = i; SP[q++] = k / 4; SP[q++] = i; SP[q++] = (k + 1) / 4; }
    const poils = gl.createVertexArray(); gl.bindVertexArray(poils); tampon(gl.ARRAY_BUFFER, SP); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const lettres = gl.createVertexArray(); gl.bindVertexArray(lettres); const bL = tampon(gl.ARRAY_BUFFER, 4, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12);
    gl.bindVertexArray(null); let nL = 0;

    /* images de travail */
    const TL = 256, TH = 1024, [HL, HH] = o.haut, N = o.noeuds;
    const im = (l, h, f, b) => GL.image(gl, l, h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, f, b);
    const tFils = im(TL, TH, gl.LINEAR, gl.REPEAT), tMat = im(TL, TH, gl.LINEAR, gl.REPEAT);
    const tHaut = im(HL, HH, gl.LINEAR), tF = [0, 1, 2, 3].map(() => im(HL / 2, HH / 2, gl.LINEAR)), tCiel = im(HL / 2, HH / 2, gl.LINEAR);
    const zHaut = GL.image(gl, HL, HH, gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null, gl.NEAREST);
    const tOmbre = GL.image(gl, o.ombre, o.ombre, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.NEAREST);
    const tAxe = GL.image(gl, N, 1, gl.RGBA32F, gl.RGBA, gl.FLOAT, null, gl.NEAREST), tBleu = GL.image(gl, 64, 64, gl.R8, gl.RED, gl.UNSIGNED_BYTE, grainBleu(), gl.NEAREST);
    const cFils = GL.cadre(gl, tFils), cMat = GL.cadre(gl, tMat), cHaut = GL.cadre(gl, tHaut, zHaut), cF = tF.map((t) => GL.cadre(gl, t)), cCiel = GL.cadre(gl, tCiel), cOmbre = GL.cadre(gl, null, tOmbre);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const ech = (compare) => { const s = gl.createSampler(), f = compare ? gl.LINEAR : gl.NEAREST; gl.samplerParameteri(s, gl.TEXTURE_MIN_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_MAG_FILTER, f); gl.samplerParameteri(s, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.samplerParameteri(s, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (compare) { gl.samplerParameteri(s, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.samplerParameteri(s, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); } return s; };
    const eOmbre = ech(true), eOmbreZ = ech(false);
    const plein = () => { gl.bindVertexArray(carre); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

    /* tout ce que les nuanceurs partagent */
    const U = { uPas: PAS, uFils: { t: tFils }, uMat: { t: tMat }, uAxe: { t: tAxe }, uCiel: { t: tCiel }, uOmbre: { t: tOmbre, s: eOmbre }, uOmbreZ: { t: tOmbre, s: eOmbreZ }, uBleu: { t: tBleu }, uTour: 0 };

    const C = { gl, P, U, N, M, K,
      prets: () => GL.prets(gl, Object.values(P)),
      matiere() { // une fois, au départ
        gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, TL, TH);
        gl.bindFramebuffer(gl.FRAMEBUFFER, cFils); GL.poser(gl, P.fils, U); plein();
        gl.bindFramebuffer(gl.FRAMEBUFFER, cMat); GL.poser(gl, P.creux, U); plein();
        const x = gl.getExtension('EXT_texture_filter_anisotropic');
        [tFils, tMat].forEach((t) => { gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, null); gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (x) gl.texParameteri(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); });
      },
      axe(A) { gl.activeTexture(gl.TEXTURE0); gl.bindSampler(0, null); gl.bindTexture(gl.TEXTURE_2D, tAxe); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, N, 1, gl.RGBA, gl.FLOAT, A); },
      lettres(S, n) { gl.bindBuffer(gl.ARRAY_BUFFER, bL); gl.bufferData(gl.ARRAY_BUFFER, S, gl.DYNAMIC_DRAW); nL = n; },
      tube() { gl.bindVertexArray(tube); gl.drawElements(gl.TRIANGLES, I.length, gl.UNSIGNED_INT, 0); },
      plaques() { if (!nL) return; gl.bindVertexArray(lettres); gl.drawArrays(gl.TRIANGLES, 0, nL); },
      /* ce qui ne dépend pas de l'œil : l'ombre du soleil et le ciel caché ; boite = x0, y0, largeur, hauteur de ce qu'on voit */
      lumieres(boite, L, haut) {
        haut = haut || 1.1; const [x0, y0, l, h] = boite, cx = x0 + l / 2, cy = y0 + h / 2, r = GL.regard([cx + L[0] * 6, cy + L[1] * 6, L[2] * 6], [cx, cy, 0], [0, 1, 0]);
        let g = 1e9, d = -1e9, b = 1e9, t = -1e9; // boîte vue du soleil
        for (const x of [x0, x0 + l]) for (const y of [y0, y0 + h]) for (const z of [0, haut]) { const X = r[0] * x + r[4] * y + r[8] * z + r[12], Y = r[1] * x + r[5] * y + r[9] * z + r[13]; g = Math.min(g, X); d = Math.max(d, X); b = Math.min(b, Y); t = Math.max(t, Y); }
        const R = Math.hypot(l, h) / 2 + haut; U.uSoleil = GL.mul(GL.ortho(g, d, b, t, 6 - R, 6 + R), r); U.uFlou = [1 / (d - g), 1 / (t - b)]; U.uProf = 2 * R; U.uL = L; U.uCadre = boite;
        gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, cOmbre); gl.viewport(0, 0, o.ombre, o.ombre); gl.clear(gl.DEPTH_BUFFER_BIT); U.uVP = U.uSoleil;
        GL.poser(gl, P.ombreCorde, U); C.tube(); if (nL) { GL.poser(gl, P.ombreLettre, U); C.plaques(); }
        // les hauteurs vues d'en haut, floutées deux fois : le ciel que chaque point ne voit pas
        gl.bindFramebuffer(gl.FRAMEBUFFER, cHaut); gl.viewport(0, 0, HL, HH); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); U.uVP = GL.ortho(x0, x0 + l, y0, y0 + h, -3, 3);
        GL.poser(gl, P.hautCorde, U); C.tube(); if (nL) { GL.poser(gl, P.hautLettre, U); C.plaques(); }
        gl.disable(gl.DEPTH_TEST); gl.viewport(0, 0, HL / 2, HH / 2);
        const flou = (src, c, dx, dy) => { gl.bindFramebuffer(gl.FRAMEBUFFER, c); GL.poser(gl, P.flou, { uSrc: { t: src }, uPasFlou: [dx / l, dy / h] }); plein(); };
        flou(tHaut, cF[0], .030, 0); flou(tF[0], cF[1], 0, .030); flou(tF[1], cF[2], .085, 0); flou(tF[2], cF[3], 0, .085);
        gl.bindFramebuffer(gl.FRAMEBUFFER, cCiel); GL.poser(gl, P.deux, { uSrc: { t: tF[1] }, uSrc2: { t: tF[3] } }); plein();
      },
      /* la vue, dans le cadre déjà lié */
      dessiner(vp, oeil) {
        U.uVP = vp; U.uOeil = oeil; gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
        GL.poser(gl, P.corde, U); C.tube(); if (nL) { GL.poser(gl, P.lettre, U); C.plaques(); }
        GL.poser(gl, P.sol, U); gl.bindVertexArray(carre); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (H && U.uFin > 0) { // le duvet, par-dessus
          const s0 = U.uCorde[1] + U.uAx[1] * U.uAx[3], s1 = U.uCorde[1] + U.uAx[2] * U.uAx[3], k0 = Math.floor(s0 * DENSE); U.uPoil = [k0, DENSE, .046, 0];
          gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); GL.poser(gl, P.poil, U); gl.bindVertexArray(poils); gl.drawArrays(gl.LINES, 0, Math.min(H, Math.ceil((s1 - s0) * DENSE)) * 8); gl.depthMask(true); gl.disable(gl.BLEND);
        }
        gl.bindVertexArray(null);
      },

      /* ---------- la toile : lissée quatre fois ; à l'arrêt, seize images à peine décalées s'ajoutent en une seule, sans grain ---------- */
      tours: 0, TOURS: 16, // images déjà ajoutées
      taille(l, h) { // dessin hors écran, puis recopié : la toile ne clignote pas quand la fenêtre change
        oublier(); if (cadre) { gl.deleteRenderbuffer(cadre.c); gl.deleteRenderbuffer(cadre.z); gl.deleteFramebuffer(cadre.f); }
        const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), garder = (f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, l, h); return r; };
        cadre = { l, h, c: garder(gl.RGBA8), z: garder(gl.DEPTH_COMPONENT24), f: gl.createFramebuffer() }; gl.bindFramebuffer(gl.FRAMEBUFFER, cadre.f);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, cadre.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, cadre.z); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      },
      montrer(vp, oeil) { vue = { vp, oeil }; C.tours = 0; peindre(0); },
      affiner() { // une image de plus, si rien n'a bougé depuis montrer() ; faux quand il n'y a plus rien à gagner
        if (!vue || C.tours >= C.TOURS) return false;
        if (!somme) {
          if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) { C.tours = C.TOURS; return false; }
          const t = GL.image(gl, cadre.l, cadre.h, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, gl.NEAREST), u = GL.image(gl, cadre.l, cadre.h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.NEAREST); somme = { t, u, ft: GL.cadre(gl, t), fu: GL.cadre(gl, u) };
          const bon = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); if (!bon) { oublier(); C.tours = C.TOURS; return false; }
        }
        peindre(++C.tours); return C.tours < C.TOURS;
      }
    };
    let cadre = null, somme = null, vue = null;
    const halton = (i, b) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r - .5; };
    const oublier = () => { if (somme) { [somme.t, somme.u].forEach((t) => gl.deleteTexture(t)); [somme.ft, somme.fu].forEach((f) => gl.deleteFramebuffer(f)); } somme = null; C.tours = 0; };
    /* tour = 0 : une image, droit sur la toile. tour > 0 : la même, décalée d'une fraction de point et avec un autre grain, ajoutée aux précédentes */
    const peindre = (tour) => {
      const { l, h } = cadre, encore = tour > 1; U.uTour = encore ? (tour * .6180340) % 1 : 0;
      gl.bindFramebuffer(gl.FRAMEBUFFER, cadre.f); gl.viewport(0, 0, l, h); C.dessiner(encore ? GL.mul([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, halton(tour - 1, 2) * 2 / l, halton(tour - 1, 3) * 2 / h, 0, 1], vue.vp) : vue.vp, vue.oeil);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, cadre.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tour ? somme.ft : null); gl.blitFramebuffer(0, 0, l, h, 0, 0, l, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.disable(gl.DEPTH_TEST);
      if (tour) { // la moyenne avance d'une image, puis se recopie sur la toile
        gl.bindFramebuffer(gl.FRAMEBUFFER, somme.fu); gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.blendColor(0, 0, 0, 1 / tour); GL.poser(gl, P.copie, { uSrc: { t: somme.t }, uBleu: U.uBleu, uTrame: 0 }); plein(); gl.disable(gl.BLEND);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null); GL.poser(gl, P.copie, { uSrc: { t: somme.u }, uBleu: U.uBleu, uTrame: 1 / 255 }); plein(); gl.bindVertexArray(null);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    return C;
  };
  window.Corde.PAS = PAS;
})();
