/* La semaine en sept chocolats : une coque en chocolat blanc, un iris peint, deux paupières en chocolat noir.
   Un jour ouvert vous suit des yeux, un jour fermé dort. Un seul nuanceur, aucune image. */
(function () {
  'use strict';
  const V = `#version 300 es
in vec2 a; uniform vec4 uBoite; uniform vec2 uToile; out vec2 p; void main() { p = a * 1.62; vec2 q = (uBoite.xy + a * vec2(1., -1.) * uBoite.z * 1.62) / uToile; gl_Position = vec4(q.x * 2. - 1., 1. - q.y * 2., 0., 1.); }`;
  const F = `#version 300 es
precision highp float; in vec2 p; out vec4 s;
uniform vec4 uBoite; uniform vec2 uRegard; uniform vec3 uIris; uniform float uHaut, uPup, uGraine;
const vec3 L = vec3(-.56, .50, .66);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float bruit(vec2 x) { vec2 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
vec3 ecran(vec3 c) { c = max(c, 0.); vec3 h = .6 + .4 * tanh((c - .6) / .4); c = mix(c, h, step(.6, c)); return mix(c * 12.92, 1.055 * pow(max(c, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float carreau(vec2 p, vec2 d, float f) { vec2 a = (1. - smoothstep(d - f, d + f, abs(p))); return a.x * a.y; }
vec3 piece(vec3 r, float flou) {
  vec3 l = normalize(L), e1 = normalize(vec3(1., 0., 0.) - l * l.x), e2 = cross(l, e1); float k = dot(r, l); vec2 q = vec2(dot(r, e1), dot(r, e2)) / max(k, .05), fin = fwidth(q); vec3 c = mix(vec3(.05, .045, .04), vec3(.26, .25, .23), smoothstep(-.1, 1., r.z));
  if (k > .05) { float f = .004 + flou + min(.8 * max(fin.x, fin.y), .12), w = carreau(q, vec2(.27, .32), f), m = (1. - smoothstep(.012, .016 + f, abs(q.x))) + (1. - smoothstep(.012, .016 + f, abs(q.y - .04))); w *= 1. - min(1., m) * .9 * (1. - smoothstep(.0, .14, flou)); c += w * vec3(24., 23., 21.4); }
  vec3 M = normalize(vec3(.88, -.26, .34)); k = dot(r, M); if (k > .05) { vec3 a1 = normalize(cross(vec3(0., 1., 0.), M)), a2 = cross(M, a1); vec2 q = vec2(dot(r, a1), dot(r, a2)) / k; c += carreau(q, vec2(.09, .55), .16 + flou) * vec3(2.6, 2.8, 3.); }
  return c;
}
void main() {
  float R = length(p), t = atan(p.y, p.x), px = 1.62 / uBoite.z * uBoite.w; vec4 c = vec4(0.);
  // l'ombre sur la page
  float o = (1. - smoothstep(.55, 1.62, length(p - vec2(.17, -.20)))); c = vec4(vec3(.012, .004, .002) * o * o * .8, o * o * .8);
  // la caissette plissée
  float n = 34., bord = 1.255 + .030 * cos(t * n) + .012 * sin(t * 5. + uGraine), a = (1. - smoothstep(bord - px, bord + px, R));
  if (a > 0.) { float h = smoothstep(.98, 1.25, R), pli = sin(t * n), cr = cos(t * n); vec3 N = normalize(vec3(-sin(t), cos(t), 0.) * cr * -.95 - vec3(p / max(R, .01), 0.) * .55 + vec3(0., 0., .62)); float l = max(dot(N, normalize(L)), 0.); vec3 k = vec3(.80, .66, .45) * (.16 + .84 * l) * mix(.16, 1., h) * (.86 + .14 * pli); k *= 1. - .55 * (1. - smoothstep(.95, 1.16, length(p - vec2(.10, -.11)))) ; c = mix(c, vec4(ecran(k), 1.), a); }
  // la coque
  a = (1. - smoothstep(1. - px, 1. + px, R));
  if (a > 0.) {
    vec2 q = p / max(1., R + .001); vec3 N = vec3(q, sqrt(max(1. - dot(q, q), 0.)) + .02); N = normalize(N * vec3(1., 1., 1.06)); vec3 l = normalize(L); float nl = dot(N, l), dif = max(nl, 0.) * .86 + .20 + .10 * N.z, wrap = max((nl + .35) / 1.35, 0.);
    // le blanc : chocolat blanc, un peu translucide
    vec3 k = vec3(.93, .80, .57) * mix(dif, wrap, .4); k *= .97 + .03 * bruit(q * 40. + uGraine);
    vec3 g = normalize(vec3(uRegard, 1.)), e1 = normalize(cross(vec3(0., 1., 0.), g)), e2 = cross(g, e1); float ang = acos(clamp(dot(N, g), -1., 1.)), az = atan(dot(N, e2), dot(N, e1)), RI = .66, RP = mix(.24, .42, uPup);
    float ir = (1. - smoothstep(RI - .02, RI + .02, ang)), pu = (1. - smoothstep(RP - .018, RP + .018, ang)); float st = bruit(vec2(ang * 34., az * 3. + uGraine)); vec3 i = uIris * (.92 + .22 * st) * (.72 + .38 * (1. - smoothstep(RI * .72, RI, ang)));      // peint au beurre de cacao : un aplat, des traces de pinceau
    vec3 pe = mix(i * dif, vec3(.010, .0045, .003), pu); k = mix(k, pe, ir); k = mix(k, k * .42, (1. - smoothstep(.0, .035, abs(ang - RI))) * .8);
    // les paupières : deux coquilles de chocolat noir, un peu plus épaisses que l'œil
    float el = atan(N.y, N.z), h1 = mix(-.44, .86, uHaut) + .05 * N.x * uHaut, h2 = mix(-.44, -.98, uHaut), d1 = el - h1, d2 = h2 - el, d = max(d1, d2), f = fwidth(el) + .004;
    float om = 1. - .62 * smoothstep(-.34, .0, d1) - .34 * smoothstep(-.16, .0, d2); k *= om * smoothstep(-.02, .14, h1 - h2); vec3 r = reflect(vec3(0., 0., -1.), N); float nv = clamp(N.z, 0., 1.), fr = .045 + .6 * pow(1. - nv, 5.); vec3 rl = piece(r, .01); k += rl * fr * mix(.55, .72, pu) * (1. - smoothstep(-.10, -.02, d));
    float li = smoothstep(-f, f, d); if (li > 0.) { float e = (1. - smoothstep(.0, .085, d)); vec3 N2 = normalize(N + vec3(0., d1 > d2 ? -1. : 1., .25) * e * .75); float w = bruit(vec2(q.x * 5., el * 6.) + uGraine) - .5; N2 = normalize(N2 + vec3(w, -w, 0.) * .05); vec3 ch = vec3(.098, .040, .020) * (max(dot(N2, l), 0.) * 1.05 + .24); vec3 r2 = reflect(vec3(0., 0., -1.), N2); ch += piece(r2, .035 + .55 * e) / (1. + 11. * e) * (.045 + .5 * pow(clamp(1. - N2.z, 0., 1.), 5.)) * .85; float fente = smoothstep(.0, .16, uHaut); ch *= mix(1. - .8 * (1. - smoothstep(.0, .045, abs(d1 - d2) * .5)), 1., fente); k = mix(k, ch, li); }
    k *= 1. - .5 * smoothstep(.86, 1.02, R); c = mix(c, vec4(ecran(k), 1.), a);
  }
  s = c; }`;

  function Semaine(toile, boites) {
    const gl = toile.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true }); if (!gl) return null; this.gl = gl;
    const pr = gl.createProgram(); [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(pr, o); pr['s' + t] = o; }); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
    const par = gl.getExtension('KHR_parallel_shader_compile'); let u = null, B = [], dpr = 1;
    this.prepare = async () => { while (par && !gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR)) await new Promise(r => setTimeout(r, 30)); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error('semaine : ' + gl.getShaderInfoLog(pr['s' + gl.FRAGMENT_SHADER]) + gl.getProgramInfoLog(pr)); u = {}; ['uBoite', 'uToile', 'uRegard', 'uIris', 'uHaut', 'uPup', 'uGraine'].forEach(k => u[k] = gl.getUniformLocation(pr, k)); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
    this.mesure = () => { const c = toile.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2); toile.width = Math.round(c.width * dpr); toile.height = Math.round(c.height * dpr); B = boites.map(b => { const r = b.getBoundingClientRect(); return { x: r.left - c.left + r.width / 2, y: r.top - c.top + r.height / 2, r: r.width / 2 / 1.29 }; }); this.B = B; };
    /* yeux : [{ haut (0 fermé, 1 ouvert), x, y, pup, iris }] */
    this.dessine = yeux => { gl.viewport(0, 0, toile.width, toile.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(pr); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.uniform2f(u.uToile, toile.width, toile.height);
      yeux.forEach((o, i) => { const b = B[i]; if (!b) return; gl.uniform4f(u.uBoite, b.x * dpr, b.y * dpr, b.r * dpr, 1); gl.uniform2f(u.uRegard, o.x, o.y); gl.uniform3fv(u.uIris, o.iris); gl.uniform1f(u.uHaut, o.haut); gl.uniform1f(u.uPup, o.pup); gl.uniform1f(u.uGraine, i * 3.7 + 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }); };
  }
  window.Semaine = Semaine;
})();
