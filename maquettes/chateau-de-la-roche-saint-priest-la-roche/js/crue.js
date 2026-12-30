/* La crue : l'eau monte dans la vraie photo du château.
   Une seule grandeur commande tout, k = hauteur de l'œil au-dessus de l'eau / hauteur au départ.
   Un mur dont le pied touche l'eau à la ligne b de la photo la touche ensuite à : horizon + (b - horizon) * k.
   Les reflets se lisent dans la photo elle-même, par symétrie autour de cette ligne. */
(function () {
  'use strict';

  var PHOTO_L = 5184, PHOTO_H = 3888;       // taille de la photo d'origine, l'unité de toutes les mesures
  var HORIZON = 1895;                       // ligne d'horizon de la photo
  var OEIL = 7.9;                           // mètres entre l'œil et l'eau, le jour de la photo
  var CRUE = 6.62;                          // mètres entre l'eau de ce jour-là et la plaque de 1790

  // Pied des murs, au niveau de l'eau du jour de la photo : [x, ligne]. D'après le relief laser de l'IGN.
  var PIED_CHATEAU = [[0, 2560], [1560, 2560], [1890, 2566], [1976, 2586], [2870, 2669], [3032, 2640], [3290, 2650], [3470, 2650], [4560, 2690], [5184, 2735]];
  var PIED_TERRASSE = [[0, 2660], [1083, 2667], [1737, 2720], [1900, 2712], [2740, 2690], [2910, 2690], [3480, 2676], [5184, 2735]];
  var HAUT_TERRASSE = [[0, 2380], [1060, 2380], [1090, 2270], [1405, 2276], [1408, 2150], [1582, 2150], [1585, 2290], [1800, 2300], [2020, 2330], [2030, 2378], [2740, 2378], [2745, 2325], [3000, 2325], [3120, 2410], [3480, 2590], [3500, 3888], [5184, 3888]];

  var VS = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  var FS = `#version 300 es
precision highp float;
uniform vec2 uToile;
uniform vec4 uCadre;
uniform float uK, uNuit, uLampe, uT, uAgit, uVraie, uPx, uFlou;
uniform vec4 uZone;
uniform vec4 uNom;                  // le nombre : ligne de l'eau, corps, opacité, 1 s'il est derrière le château
uniform vec4 uCx, uCg, uCd, uCn, uCs, uCv; // ses quatre chiffres : centre, bord gauche, bord droit, valeur, part sortie de l'eau, éclat
uniform float uPres, uVitre, uNet, uFond;
uniform sampler2D tPhoto, tPlans, tFond, tBruit, tNom, tPied, tPres, tContour;
out vec4 sortie;

const float HZ = 1895., F = 10480., OEIL = 7.9, RIVE = 2190.;
const vec2 PH = vec2(5184., 3888.);
const vec2 FEN = vec2(1944., 1578.);
const vec4 GP = vec4(1640., 1230., 600., 700.);      // l'agrandissement de la fenêtre
const vec4 CT = vec4(1840., 520., 2960., 1680.);     // le contour du château, relevé à la main sur la photo entière
const float CL = .66, CH = .82;                      // la case d'un chiffre dans la planche, en corps

vec3 photo(vec2 P, float l) {
  vec3 c = textureLod(tPhoto, (P - uZone.xy) / uZone.zw, l).rgb;
  if (uPres > 0.) {
    vec2 v = (P - GP.xy) / GP.zw, b = min(v, 1. - v);
    c = mix(c, textureLod(tPres, v, 0.).rgb, uPres * smoothstep(0., .04, min(b.x, b.y)));
  }
  return c;
}
float etage(vec2 P, float n) {
  vec2 u = clamp((P - uZone.xy) / uZone.zw, vec2(.0004), vec2(.9996));
  return textureLod(tPlans, vec2(u.x, (clamp(u.y, .0012, .9988) + n) / 3.), 0.).r;
}

float chateau(vec2 P, float net) {
  vec2 v = (P - CT.xy) / CT.zw;
  if (min(v.x, v.y) <= 0. || max(v.x, v.y) >= 1.) return etage(P, 0.);
  return clamp((textureLod(tContour, v, 0.).r - .5) * net + .5, 0., 1.);
}

/* La nuit américaine : le plein soleil devient un clair de lune. */
vec3 ciel(vec2 P) {
  vec3 c = mix(vec3(.0045, .0130, .0290), vec3(.0300, .0720, .1080), smoothstep(-500., 900., P.y));
  vec2 g = P / 74., i = floor(g);
  vec4 a = textureLod(tBruit, (i * vec2(37., 71.) + .5) / 256., 0.);
  vec2 o = (g - i - .5) - (a.rg - .5) * .8;
  float e = smoothstep(.72, .80, fract(a.r * 7.31 + a.g * 13.7));
  return c + e * vec3(.50, .56, .60) * (1. - smoothstep(0., .034, length(o)));
}
vec3 nuitMur(vec3 c) {
  float l = dot(c, vec3(.30, .59, .11));
  vec3 g = mix(vec3(l), c, .26);
  g = g * g * mix(.55, 1.12, smoothstep(.10, .85, l));
  return g * vec3(.150, .222, .290) + l * vec3(.0004, .0016, .0030);
}
vec3 nuitForet(vec3 c, vec2 P) {
  float l = dot(c, vec3(.28, .62, .10));
  vec3 g = l * l * vec3(.060, .135, .150);
  float brume = smoothstep(900., 2150., P.y);
  return g + vec3(.0008, .0028, .0044) + brume * vec3(.0012, .0052, .0072);
}
float lueur(vec2 P) {
  vec2 q = (P - FEN) / mix(vec2(150., 190.), vec2(36., 92.), uPres);      // de près, elle n'éclaire plus que l'embrasure
  return exp(-dot(q, q) * 1.6);
}
float carreau(vec2 P) {
  vec2 q = abs(P - FEN) - vec2(6., 54.);
  float r = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 8., f = max(uPx, 1.);
  return 1. - smoothstep(-f, f, r);
}
float barreaux(float y) {
  float d = min(min(abs(y - 1545.), abs(y - 1567.)), min(abs(y - 1589.5), abs(y - 1611.)));
  return smoothstep(.6, 1.3 + uPx, d);
}
vec3 soir() { return mix(vec3(1.), vec3(.92, .62, .44), smoothstep(0., .7, uNuit)); }
vec3 mur(vec2 P, float l) {
  vec3 c = photo(P, l), n = nuitMur(c);
  c *= c;
  n = n * mix(1., .42, uPres) + c * lueur(P) * uLampe * mix(vec3(.70, .30, .075), vec3(.46, .185, .045), uPres);
  vec2 v = (P - FEN) / vec2(26., 80.);
  n = mix(n, vec3(1.36, .72, .25) * (1.12 - .5 * dot(v, v)) * mix(.55, 1., barreaux(P.y)) * uVitre, carreau(P) * uLampe);
  return mix(c * soir(), n, uNuit);
}
vec3 loin(vec2 P, float l) {
  vec3 c = textureLod(tFond, clamp(P / PH, vec2(.001), vec2(.999)), l).rgb;
  float s = P.y < 0. ? 1. - smoothstep(-900., -60., P.y) : etage(P, 2.);
  if (P.y < 0.) c = mix(c, vec3(.22, .46, .80), s);
  vec3 n = mix(nuitForet(c, P), ciel(P), s);
  return mix(c * c * soir(), n, uNuit);
}

/* Le nombre se tient debout dans l'eau. Un chiffre qui change s'y enfonce, le suivant en ressort. */
float chiffres(vec2 P, float l, float net) {
  float h = (uNom.x - P.y) / uNom.y;
  vec4 u = (P.x - uCx) / (uNom.y * CL) + .5, ici = step(uCg, vec4(P.x)) * (1. - step(uCd, vec4(P.x)));
  float v = h + (1. - dot(ici, uCs)) * CH, x = dot(ici, u);
  if (h <= 0. || v >= CH || x <= 0. || x >= 1. || dot(ici, ici) < .5) return 0.;
  float a = textureLod(tNom, vec2((dot(ici, uCn) + x) * .1, 1. - v / CH), l).r;
  return clamp((a - .5) * net + .5, 0., 1.);
}
vec3 teinte(vec2 P) {
  vec2 q = (P - FEN) / vec2(620., 800.);
  vec3 lune = mix(vec3(.80, .76, .63), vec3(.270, .315, .330), uNom.w);
  vec3 c = mix(vec3(.82, .77, .63), lune, uNuit);
  c = mix(c, vec3(.98, .60, .27), uLampe * uNuit * mix(.55 * exp(-abs(P.x - FEN.x) / 520.), .62 * exp(-dot(q, q) * 1.5), uNom.w));
  c = mix(c, vec3(.96, .56, .23), dot(step(uCg, vec4(P.x)) * (1. - step(uCd, vec4(P.x))), uCv) * mix(.62, .40, uNom.w));      // celui que l'on touche s'éclaire
  return c * mix(.62, 1., smoothstep(0., .16, (uNom.x - P.y) / uNom.y));
}

vec2 vagues(vec2 M, float ez) {
  vec2 a = textureLod(tBruit, M / vec2(9.7, 11.3) + vec2(.011, -.017) * uT, 0.).rg - .5;
  vec2 b = textureLod(tBruit, mat2(.94, .34, -.34, .94) * M / vec2(3.1, 3.4) + vec2(-.031, -.043) * uT, 0.).rg - .5;
  vec2 c = textureLod(tBruit, mat2(.87, -.5, .5, .87) * M / vec2(1.05, .95) + vec2(.07, -.11) * uT, 0.).rg - .5;
  return a * .020 * (1. - smoothstep(1.2, 5., ez)) + b * .026 * (1. - smoothstep(.4, 1.8, ez)) + c * .022 * (1. - smoothstep(.12, .6, ez));
}

/* Ce que l'on voit dans l'eau au point P. */
vec3 eau(vec2 P) {
  float d = max(P.y - HZ, 2.), H = OEIL * uK, D = F * H / d;
  vec2 M = vec2((P.x - 2592.) * D / F, D);
  float ez = D / d * uPx;
  vec2 s = vagues(M, ez) * uAgit;
  vec4 pied = textureLod(tPied, vec2(P.x / PH.x, .5), 0.);
  float yC = HZ + (pied.r - HZ) * uK, yT = HZ + (pied.g - HZ) * uK, yL = HZ + (RIVE - HZ) * uK;
  float tC = clamp(1. - (yC - HZ) / d, 0., 1.), tL = clamp(1. - (yL - HZ) / d, 0., 1.);
  float x = P.x + 2. * s.x * d, tN = clamp(1. - (uNom.x - HZ) / d, 0., 1.);
  float flou = (26. + 60. * min(ez, 1.5)) * uFlou * (1. + 1.6 * (1. - smoothstep(7., 17., D)));
  vec3 som = vec3(0.); float tot = 0.;
  float g = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
  for (int i = 0; i < 5; i++) {
    float e = (float(i) + g) / 5. - .5;
    float dy = 2. * F * s.y + e * 2. * flou;
    vec2 T = vec2(x, 2. * yT - P.y - dy * tC); T.y = min(T.y, yT - 1.);
    vec2 C = vec2(x, 2. * yC - P.y - dy * tC); C.y = min(C.y, yC - 1.);
    vec2 L = vec2(x, 2. * yL - P.y - dy * tL); L.y = min(L.y, yL - 1.);
    float hT = chateau(T, 1.) * smoothstep(-4., 4., T.y - pied.b) * step(yT, P.y);
    float hC = chateau(C, 1.) * (1. - smoothstep(-4., 4., C.y - pied.b)) * step(yC, P.y);
    vec3 c = loin(L, uFlou);
    float aN = 0.; vec2 N = vec2(x, min(2. * uNom.x - P.y - dy * tN, uNom.x - 1.));
    if (uNom.z > 0. && P.y > uNom.x) aN = chiffres(N, 1., 1.) * uNom.z * (1. - smoothstep(.02, max(uFond, .021), (uNom.x - N.y) / uNom.y));
    vec3 cN = teinte(N);
    c = mix(c, cN, aN * uNom.w * .72);
    c = mix(c, mur(C, uFlou + .5), hC);
    c = mix(c, mur(T, uFlou + .5), hT);
    c = mix(c, cN * .80, aN * (1. - uNom.w));
    som += c;
  }
  vec3 r = som / 5.;
  float th = clamp(d / F + s.y * .6, .0, 1.);
  float fr = .02 + .98 * pow(1. - th, 6.);
  vec3 fond = mix(vec3(.010, .016, .010), vec3(.0022, .0052, .0068), uNuit);
  return mix(fond, r, fr);
}

void main() {
  vec2 q = vec2(gl_FragCoord.x, uToile.y - gl_FragCoord.y) / uToile;
  vec2 P = uCadre.xy + q * uCadre.zw;
  vec4 pied = textureLod(tPied, vec2(P.x / PH.x, .5), 0.);
  float ch = chateau(P, clamp(4.6 / uPx, 1., 40.)), av = etage(P, 1.);
  float ter = smoothstep(-4., 4., P.y - pied.b);
  float b = mix(RIVE, mix(pied.r, pied.g, ter), ch);
  float clapot = (textureLod(tBruit, vec2(P.x / 700. + uT * .05, uT * .021), 0.).r - .5) * 7. * uAgit * uK;
  float yw = HZ + (b - HZ) * uK + clapot;
  float sec = 1. - smoothstep(yw - uPx * .7, yw + uPx * .7, P.y);

  vec3 direct = vec3(0.);
  if (sec > 0.) {
    vec3 ph = photo(P, 0.); float s = etage(P, 2.);
    vec3 jour = ph * ph * soir();
    vec3 nuit = mix(mix(nuitForet(ph, P), ciel(P), s), mur(P, 0.), ch);
    direct = mix(jour, nuit, uNuit);
    direct *= 1. - .55 * smoothstep(yw - 26., yw, P.y) * ch * (1. - uVraie);     // la pierre mouillée
  }
  vec3 c = direct;
  if (sec < 1.) {
    vec3 e = vec3(0.);
    if (uVraie < 1.) e = eau(P);
    if (uVraie > 0.) {
      float d = max(P.y - HZ, 2.);
      vec2 M = vec2((P.x - 2592.) / F, 1.) * F * OEIL / d;
      vec2 s = vagues(M, .2) * 2.;
      vec3 v = photo(P + vec2(s.x * 160., s.y * 420.) * (1. - av) * smoothstep(b, b + 60., P.y), 0.);
      e = mix(e, v * v, uVraie);
    }
    c = mix(e, direct, sec);
  }
  // le nombre posé sur l'eau
  if (uNom.z > 0.) {
    float a = chiffres(P, max(0., log2(max(uNet, .01))), max(1., 1. / max(uNet, .01))) * uNom.z * (1. - smoothstep(-uPx, uPx, P.y - uNom.x - clapot));
    c = mix(c, teinte(P), a * (1. - uNom.w * ch));
  }
  // le feuillage, tout près de l'œil : l'eau le rattrape à la fin
  if (av > 0.) {
    float D = P.x < 1000. ? 9. : 13.;
    D *= 1. + .5 * (textureLod(tBruit, P / 1900., 2.).g - .5);
    float ya = HZ + F * OEIL * uK / D;
    float w = mix(3., 420., smoothstep(3800., 4200., P.y));                        // au téléphone, la berge ajoutée sous la photo se fond dans l'eau
    float a = av * (1. - smoothstep(-w, w, P.y - ya));
    vec3 f = photo(P, 0.);
    c = mix(c, mix(f * f, nuitForet(f, vec2(0.)) * .55, uNuit), a);
  }
  // la lumière de la lampe dans l'air
  vec2 h = (P - FEN) / 420.;
  c += uLampe * uNuit * vec3(.062, .027, .007) * exp(-dot(h, h) * 1.7) * mix(1., .4, 1. - sec) * (1. - .85 * uPres);
  c = sqrt(clamp(c, 0., 1.));
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
  sortie = vec4(c, 1.);
}`;

  function rampe(t, x) {
    for (var i = 1; i < t.length; i++) if (x <= t[i][0]) { var a = t[i - 1], b = t[i], u = (x - a[0]) / Math.max(1e-6, b[0] - a[0]); return a[1] + (b[1] - a[1]) * Math.max(0, Math.min(1, u)); }
    return t[t.length - 1][1];
  }

  // Pentes d'une surface d'eau, en un petit carreau qui se répète.
  function bruit(n) {
    var o = new Float32Array(n * n * 2), g = 7, max = 0, i, x, y;
    var ale = function () { g = (g * 16807) % 2147483647; return g / 2147483647; };
    for (i = 0; i < 46; i++) {
      var kx = Math.round((ale() * 2 - 1) * 9), ky = Math.round((ale() * 2 - 1) * 13); if (!kx && !ky) ky = 3;
      var m = Math.hypot(kx, ky), am = Math.exp(-m * m / 90) / Math.sqrt(m), ph = ale() * 6.2832, w = 2 * Math.PI / n;
      var cx = new Float32Array(n), sx = new Float32Array(n);
      for (x = 0; x < n; x++) { cx[x] = Math.cos(kx * x * w + ph); sx[x] = Math.sin(kx * x * w + ph); }
      for (y = 0; y < n; y++) {
        var cy = Math.cos(ky * y * w), sy = Math.sin(ky * y * w), l = y * n * 2;
        for (x = 0; x < n; x++) { var v = (cx[x] * cy - sx[x] * sy) * am; o[l + x * 2] += v * kx; o[l + x * 2 + 1] += v * ky; }
      }
    }
    for (i = 0; i < o.length; i++) max = Math.max(max, Math.abs(o[i]));
    var r = new Uint8Array(n * n * 4);
    for (i = 0; i < n * n; i++) { r[i * 4] = 127.5 + 127 * o[i * 2] / max; r[i * 4 + 1] = 127.5 + 127 * o[i * 2 + 1] / max; r[i * 4 + 3] = 255; }
    return r;
  }

  function Crue(toile) {
    var gl = toile.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    var par = gl.getExtension('KHR_parallel_shader_compile');
    var S = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    var pr = gl.createProgram(), vs = S(gl.VERTEX_SHADER, VS), fs = S(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
    var U = {}, T = {}, monte = false, finesse = 1;

    function texture(unite, nom, filtre) {
      var t = T[nom] || (T[nom] = gl.createTexture());
      gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre || gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    function image(unite, nom, img, mip) {
      texture(unite, nom, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    }

    return {
      gl: gl,
      pret: function () { return !par || gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR); },
      monter: function (im) {
        if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr)); return false; }
        gl.useProgram(pr);
        var n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
        for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(pr, i).name; U[a] = gl.getUniformLocation(pr, a); }
        var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        image(0, 'photo', im.photo, true); image(1, 'plans', im.plans); image(2, 'fond', im.fond, true); image(6, 'pres', im.pres); image(7, 'contour', im.contour);
        texture(3, 'bruit', gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, bruit(256)); gl.generateMipmap(gl.TEXTURE_2D);
        texture(4, 'nom'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
        var l = 648, t = new Float32Array(l * 4);
        for (i = 0; i < l; i++) { var x = (i + .5) / l * PHOTO_L; t[i * 4] = rampe(PIED_CHATEAU, x); t[i * 4 + 1] = rampe(PIED_TERRASSE, x); t[i * 4 + 2] = rampe(HAUT_TERRASSE, x); }
        texture(5, 'pied'); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, l, 1, 0, gl.RGBA, gl.FLOAT, t);
        [['tPhoto', 0], ['tPlans', 1], ['tFond', 2], ['tBruit', 3], ['tNom', 4], ['tPied', 5], ['tPres', 6], ['tContour', 7]].forEach(function (c) { gl.uniform1i(U[c[0]], c[1]); });
        gl.uniform4f(U.uZone, im.zone[0], im.zone[1], im.zone[2], im.zone[3]);
        monte = true; return true;
      },
      planche: function (cv, corps) {                                // les dix chiffres, une seule fois
        texture(4, 'nom', gl.LINEAR_MIPMAP_LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, cv); gl.generateMipmap(gl.TEXTURE_2D); finesse = corps;
      },
      dessiner: function (e) {
        if (!monte) return;
        gl.viewport(0, 0, toile.width, toile.height);
        gl.uniform2f(U.uToile, toile.width, toile.height);
        gl.uniform4f(U.uCadre, e.cadre[0], e.cadre[1], e.cadre[2], e.cadre[3]);
        gl.uniform1f(U.uPx, e.cadre[2] / toile.width);
        gl.uniform1f(U.uK, e.k); gl.uniform1f(U.uNuit, e.nuit); gl.uniform1f(U.uLampe, e.lampe); gl.uniform1f(U.uT, e.t);
        gl.uniform1f(U.uAgit, e.agit); gl.uniform1f(U.uVraie, e.vraie); gl.uniform1f(U.uFlou, e.flou);
        gl.uniform1f(U.uPres, e.pres); gl.uniform1f(U.uVitre, e.vitre);
        var n = e.nombre;
        if (n) {
          gl.uniform4f(U.uNom, n.base, n.corps, n.opacite, n.derriere ? 1 : 0); gl.uniform1f(U.uFond, n.fond);
          gl.uniform1f(U.uNet, finesse / n.corps * e.cadre[2] / toile.width);       // points de la planche par point d'écran
          gl.uniform4fv(U.uCx, n.x); gl.uniform4fv(U.uCg, n.g); gl.uniform4fv(U.uCd, n.d); gl.uniform4fv(U.uCn, n.n); gl.uniform4fv(U.uCs, n.s); gl.uniform4fv(U.uCv, n.v || [0, 0, 0, 0]);
        } else gl.uniform4f(U.uNom, 0, 1, 0, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  }
  Crue.OEIL = OEIL; Crue.CRUE = CRUE; Crue.HORIZON = HORIZON; Crue.L = PHOTO_L; Crue.H = PHOTO_H;
  window.Crue = Crue;
})();
