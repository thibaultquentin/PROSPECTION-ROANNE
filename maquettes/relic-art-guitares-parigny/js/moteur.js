/* Relic'Art Guitares : le moteur 3D (WebGL2, sans bibliothèque).
   Repère : le pixel de page. Origine au centre de la toile, y vers le haut, z vers soi, la page est à z = 0. */
(function () {
'use strict';
const RAG = window.RAG = window.RAG || {};
const S = RAG.nuanceurs;

/* ------------------------------------------------ petites matrices (colonnes) */
const M4 = {
  mul(a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let t = 0; for (let k = 0; k < 4; k++) t += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = t; } return o; },
  pose(R, s, x, y, z) { return new Float32Array([R[0] * s, R[1] * s, R[2] * s, 0, R[3] * s, R[4] * s, R[5] * s, 0, R[6] * s, R[7] * s, R[8] * s, 0, x, y, z, 1]); }
};
const M3 = {
  mul(a, b) { const o = new Float32Array(9); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2]; return o; },
  x(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, c, s, 0, -s, c]); },
  y(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 1, 0, s, 0, c]); },
  z(a) { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, -s, c, 0, 0, 0, 1]); },
  app(m, v) { return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]]; }
};
RAG.M3 = M3; RAG.M4 = M4;
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* hexadécimal vers lumière linéaire */
RAG.lin = h => [0, 2, 4].map(i => { const v = parseInt(h.replace('#', '').substr(i, 2), 16) / 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
RAG.srgb = c => c.map(v => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055)));

/* hasard toujours identique */
RAG.des = g => () => { g |= 0; g = g + 0x6D2B79F5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ------------------------------------------------ décompression (deflate sans en-tête), pour ne dépendre de rien */
RAG.gonfle = function (src, taille) {
  const o = new Uint8Array(taille); let ip = 0, op = 0, bits = 0, nb = 0;
  const lit = n => { while (nb < n) { bits |= src[ip++] << nb; nb += 8; } const v = bits & ((1 << n) - 1); bits >>>= n; nb -= n; return v; };
  const arbre = l => { const c = new Uint16Array(16), d = new Uint16Array(16), s = new Uint16Array(l.length); for (const x of l) c[x]++; c[0] = 0; for (let i = 1; i < 16; i++) d[i] = d[i - 1] + c[i - 1]; for (let i = 0; i < l.length; i++) if (l[i]) s[d[l[i]]++] = i; return { c, s }; };
  const code = a => { let c = 0, f = 0, i = 0; for (let n = 1; n < 16; n++) { if (!nb) { bits = src[ip++]; nb = 8; } c |= bits & 1; bits >>>= 1; nb--; const k = a.c[n]; if (c - k < f) return a.s[i + (c - f)]; i += k; f = (f + k) << 1; c <<= 1; } throw new Error('deflate'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
  const DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577], DX = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
  let fin = 0;
  while (!fin) {
    fin = lit(1); const t = lit(2);
    if (t === 0) { bits = 0; nb = 0; const n = src[ip] | src[ip + 1] << 8; ip += 4; o.set(src.subarray(ip, ip + n), op); ip += n; op += n; continue; }
    let L, D;
    if (t === 1) { const l = new Uint8Array(288); l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280); L = arbre(l); D = arbre(new Uint8Array(30).fill(5)); }
    else {
      const nl = lit(5) + 257, nd = lit(5) + 1, nc = lit(4) + 4, l = new Uint8Array(19), or = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
      for (let i = 0; i < nc; i++) l[or[i]] = lit(3);
      const C = arbre(l), a = new Uint8Array(nl + nd); let i = 0;
      while (i < nl + nd) { const s = code(C); if (s < 16) a[i++] = s; else { let v = 0, n; if (s === 16) { v = a[i - 1]; n = 3 + lit(2); } else n = s === 17 ? 3 + lit(3) : 11 + lit(7); while (n--) a[i++] = v; } }
      L = arbre(a.subarray(0, nl)); D = arbre(a.subarray(nl));
    }
    for (;;) {
      const s = code(L); if (s === 256) break;
      if (s < 256) { o[op++] = s; continue; }
      const n = LB[s - 257] + lit(LX[s - 257]), d = code(D), k = DB[d] + lit(DX[d]);
      for (let i = 0; i < n; i++) { o[op] = o[op - k]; op++; }
    }
  }
  return o;
};

/* ------------------------------------------------ craquelures : des lignes qui avancent jusqu'à en rencontrer une autre */
function fissures(T) {
  const h = RAG.des(11), N = 480, occ = new Int32Array(N * N), segs = [], pas = .16;
  const cel = (x, y) => { let i = Math.floor(x / T * N) % N, j = Math.floor(y / T * N) % N; if (i < 0) i += N; if (j < 0) j += N; return j * N + i; };
  const libre = (x, y, r, moi) => { const k = Math.ceil(r / T * N); for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) if (a * a + b * b <= k * k) { const o = occ[cel(x + a * T / N, y + b * T / N)]; if (o && o !== moi) return false; } return true; };
  let id = 0;
  const avance = (x, y, a, long, t0, tenue, essai) => {
    id++; let d = a, t = t0, L = 0, dir = 0; const pts = [[x, y, t]];
    while (L < long) {
      dir += (h() - .5) * .035; dir *= .95; d += dir * .5 + (h() - .5) * .16;
      if (h() < .07) d += (h() - .5) * .8;
      d += (a - d) * tenue;
      const nx = x + Math.cos(d) * pas, ny = y + Math.sin(d) * pas;
      const o = occ[cel(nx, ny)];
      if (o && o !== id && L > pas * 2) { pts.push([nx, ny, t]); break; }
      x = nx; y = ny; L += pas; t = Math.min(.98, t0 + L * .011); pts.push([x, y, t]);
      occ[cel(x, y)] = id; occ[cel(x - Math.cos(d) * pas / 2, y - Math.sin(d) * pas / 2)] = id;
    }
    if (L < essai) { return null; }
    for (let i = 1; i < pts.length; i++) segs.push([...pts[i - 1], ...pts[i]]);
    return pts;
  };
  const longues = [];
  for (let n = 0, e = 0; n < 17 && e < 500; e++) {           // en travers du fil
    const x = h() * T, y = h() * T; if (!libre(x, y, 1.05, -1)) continue;
    const a = (h() - .5) * .42, t = .30 + .5 * h();
    const g = avance(x, y, a, 3 + 12 * h() * h() + 4 * h(), t, .09, 1), d = avance(x, y, a + Math.PI, 3 + 9 * h(), t, .09, 1);
    if (g) longues.push(g); if (d) longues.push(d); n++;
  }
  for (let n = 0, e = 0; n < 20 && e < 400; e++) {           // branches
    const l = longues[Math.floor(h() * longues.length)], p = l[Math.floor(h() * l.length)];
    const a = (h() < .5 ? 1 : -1) * (.75 + h() * .8) + (h() < .3 ? Math.PI : 0);
    const x = p[0] + Math.cos(a) * .12, y = p[1] + Math.sin(a) * .12;
    if (!libre(x + Math.cos(a) * .6, y + Math.sin(a) * .6, .34, -1)) continue;
    if (avance(x, y, a, 1 + 5 * h() * h(), Math.min(.95, p[2] + .06 + .28 * h()), .06, .4)) n++;
  }
  for (let n = 0, e = 0; n < 24 && e < 500; e++) {           // courtes, tardives
    const x = h() * T, y = h() * T; if (!libre(x, y, .6, -1)) continue;
    if (avance(x, y, (h() - .5) * .9 + (h() < .5 ? Math.PI : 0), .8 + 2.4 * h(), .6 + .36 * h(), .08, .3)) n++;
  }
  return segs;
}

/* ------------------------------------------------ le moteur */
const IMMOBILE = new Float32Array(6);
RAG.moteur = function (toile, options) {
  options = options || {};
  const gl = toile.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!options.garde });
  if (!gl) return null;
  const para = gl.getExtension('KHR_parallel_shader_compile');
  const nOmb = options.leger ? 7 : 14, tOmb = options.leger ? 1024 : 2048;
  const moteur = { gl, perdu: false, pret: false };

  /* ---------- programmes, compilés tous ensemble puis attendus sans bloquer */
  const progs = {};
  const piece = S.TETE + '#define N_OMBRE ' + nOmb + '\n#define N_CACHE ' + (options.leger ? 5 : 8) + '\n' + S.PIECE;
  const recettes = {
    peinture: [S.SOMMET, piece.replace('uniform float uZs, uPx, uAge;', 'uniform float uZs, uPx, uAgeG;') + S.PEINTURE], bois: [S.SOMMET, piece + S.BOIS], plastique: [S.SOMMET, piece + S.PLASTIQUE], metal: [S.SOMMET, piece + S.METAL],
    corde: [S.S_CORDE, piece.replace('in vec3 vO, vW, vNo;\nin vec2 vE;\nin float vAO;', 'in vec3 vW;') + S.CORDE],
    prof: [S.S_PROF, S.PROF], sol: [S.S_PLEIN, S.SOL], flou: [S.S_PLEIN, S.FLOU], page: [S.S_PLEIN, S.PAGE], bruit: [S.S_PLEIN, S.BRUIT],
    fissure: [S.S_FISSURE, S.FISSURE], eclat: [S.S_ECLAT, S.ECLAT]
  };
  for (const n in recettes) {
    const p = gl.createProgram(), v = gl.createShader(gl.VERTEX_SHADER), f = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(v, recettes[n][0]); gl.shaderSource(f, recettes[n][1]); gl.compileShader(v); gl.compileShader(f);
    gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); progs[n] = { p, v, f };
  }
  const compile = () => !para || Object.values(progs).every(o => gl.getProgramParameter(o.p, para.COMPLETION_STATUS_KHR));
  function finit() {
    for (const n in progs) {
      const o = progs[n];
      if (!gl.getProgramParameter(o.p, gl.LINK_STATUS)) { console.error(n, gl.getShaderInfoLog(o.v), gl.getShaderInfoLog(o.f), gl.getProgramInfoLog(o.p)); return false; }
      o.u = {}; const k = gl.getProgramParameter(o.p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < k; i++) { const a = gl.getActiveUniform(o.p, i); o.u[a.name] = gl.getUniformLocation(o.p, a.name); }
      gl.deleteShader(o.v); gl.deleteShader(o.f);
    }
    return true;
  }

  /* ---------- textures */
  const tex = (w, h, fi, f, t, d, o) => {
    const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, fi, w, h, 0, f, t, d || null);
    o = o || {}; const m = o.min || gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, o.mag || gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return x;
  };
  const cadre = (c, p) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); if (c) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); if (p) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, p, 0); return f; };
  const T = {}, F = {};
  const quad = gl.createVertexArray();
  gl.bindVertexArray(quad); const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  const plein = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLES, 0, 3); };

  const TUILE = 24;
  function fabrique() {
    gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST);
    const nb = 512;
    T.bruit = tex(nb, nb, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { min: gl.LINEAR_MIPMAP_LINEAR, rep: true });
    let f = cadre(T.bruit); gl.viewport(0, 0, nb, nb); gl.useProgram(progs.bruit.p); plein(); gl.deleteFramebuffer(f);
    gl.bindTexture(gl.TEXTURE_2D, T.bruit); gl.generateMipmap(gl.TEXTURE_2D);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    /* craquelures et éclats dans une même tuile de 24 cm */
    const nt = options.leger ? 1024 : 2048;
    T.craq = tex(nt, nt, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, null, { min: gl.LINEAR_MIPMAP_LINEAR, rep: true });
    const zt = tex(nt, nt, gl.DEPTH_COMPONENT16, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, null, { min: gl.NEAREST, mag: gl.NEAREST });
    f = cadre(T.craq, zt); gl.viewport(0, 0, nt, nt);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clearColor(1, 1, 1, 1); gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const inst = (prog, coins, donnees, k) => {
      const v = gl.createVertexArray(), b = gl.createBuffer(), out = [];
      for (const s of donnees) for (const [i, j] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) out.push(...coins(s, i, j));
      gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(out), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
      gl.useProgram(progs[prog].p); gl.uniform1f(progs[prog].u.uTuile, TUILE); gl.drawArrays(gl.TRIANGLES, 0, out.length / 8);
      gl.deleteBuffer(b); gl.deleteVertexArray(v);
    };
    const copies = (x0, x1, y0, y1, r) => { const l = []; for (const a of [-TUILE, 0, TUILE]) for (const b of [-TUILE, 0, TUILE]) if (x1 + a > -r && x0 + a < TUILE + r && y1 + b > -r && y0 + b < TUILE + r) l.push([a, b]); return l; };
    let L = [];
    for (const s of fissures(TUILE)) for (const [a, b] of (() => { const m = Math.floor(s[0] / TUILE) * TUILE, n = Math.floor(s[1] / TUILE) * TUILE; s[0] -= m; s[3] -= m; s[1] -= n; s[4] -= n; return copies(Math.min(s[0], s[3]), Math.max(s[0], s[3]), Math.min(s[1], s[4]), Math.max(s[1], s[4]), .35); })()) L.push([s[0] + a, s[1] + b, s[3] + a, s[4] + b, s[2], s[5]]);
    gl.colorMask(true, true, false, false);
    inst('fissure', (s, i, j) => [s[0], s[1], s[2], s[3], s[4], s[5], i, j], L);
    gl.clear(gl.DEPTH_BUFFER_BIT); gl.colorMask(false, false, true, true);
    const h = RAG.des(5); L = [];
    for (let i = 0; i < 74; i++) {
      const x = h() * TUILE, y = h() * TUILE, r = .045 + .34 * Math.pow(h(), 4.2), n = .22 + .76 * h();
      for (const [a, b] of copies(x, x, y, y, r * 2 + .7)) L.push([x + a, y + b, r, n, h, 0]);
    }
    inst('eclat', (s, i, j) => [s[0], s[1], s[2], s[3], i * 2 - 1, j, (s[2] * 977 + s[3] * 31) % 1, 1 + ((s[3] * 517) % 1) * 1.1], L);
    gl.colorMask(true, true, true, true); gl.deleteFramebuffer(f); gl.deleteTexture(zt);
    gl.bindTexture(gl.TEXTURE_2D, T.craq); gl.generateMipmap(gl.TEXTURE_2D);
    if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    /* carte d'ombre, lue de deux façons : profondeur brute, ou comparée */
    T.prof = tex(tOmb, tOmb, gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, { min: gl.NEAREST, mag: gl.NEAREST });
    F.prof = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, F.prof); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, T.prof, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    T.compare = gl.createSampler(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.samplerParameteri(T.compare, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  /* petites images de l'ombre au sol, à la taille de l'écran */
  let taille = '';
  function sol(W, H) {
    const w = Math.max(64, Math.round(W * .62)), h = Math.max(64, Math.round(H * .62)), k = w + 'x' + h;
    if (k === taille) return; taille = k;
    for (const n of ['sol', 'sol2', 'haut', 'haut2']) { if (T[n]) { gl.deleteTexture(T[n]); gl.deleteFramebuffer(F[n]); } }
    const q = Math.max(24, Math.round(w / 5)), r = Math.max(24, Math.round(h / 5));
    T.sol = tex(w, h, gl.R8, gl.RED, gl.UNSIGNED_BYTE); T.sol2 = tex(w, h, gl.R8, gl.RED, gl.UNSIGNED_BYTE);
    T.haut = tex(q, r, gl.R8, gl.RED, gl.UNSIGNED_BYTE); T.haut2 = tex(q, r, gl.R8, gl.RED, gl.UNSIGNED_BYTE);
    for (const n of ['sol', 'sol2', 'haut', 'haut2']) F[n] = cadre(T[n]);
    T.dim = [w, h, q, r]; gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  /* ---------- mailles */
  const mailles = {};
  function maille(nom, sommets, indices, type, dyn) {
    /* sommets : 8 nombres (x y z ombre, normale en octaèdre, repère libre) */
    let m = mailles[nom];
    if (!m) { m = mailles[nom] = { v: gl.createVertexArray(), b: gl.createBuffer(), i: gl.createBuffer() }; }
    gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, sommets, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1);
    if (type === 'entier') { gl.vertexAttribPointer(0, 4, gl.SHORT, false, 16, 0); gl.vertexAttribPointer(1, 4, gl.SHORT, true, 16, 8); }
    else { gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    m.n = indices.length; m.type = type; gl.bindVertexArray(null); return m;
  }
  let info = null, nCordes = 0;
  moteur.chargeGuitare = function (desc, brut) {
    info = desc; let o = 0; const b = RAG.gonfle(new Uint8Array(brut), desc.octets);
    /* chaque colonne : octets faibles, octets forts, en différences successives */
    const plan = (n, sortie, dec, pas) => { let v = 0; for (let i = 0; i < n; i++) { v = (v + (b[o + i] | b[o + n + i] << 8)) & 65535; sortie[dec + i * pas] = v; } o += n * 2; };
    for (const l of desc.lots) {
      const so = new Uint16Array(l.sommets * 8), ix = new Uint16Array(l.triangles * 3);
      for (let c = 0; c < 8; c++) plan(l.sommets, so, c, 8);
      plan(ix.length, ix, 0, 1);
      maille('m' + l.mat + 'g' + l.groupe, new Int16Array(so.buffer), ix, 'entier');
    }
    const v = [], ix = [];
    desc.cordes.forEach((c, num) => {
      /* la partie qui sonne, du pontet au sillet, est découpée : elle se bombe quand elle vibre */
      const pts = []; c.pts.forEach((b, i) => { const a = c.pts[i - 1], n = a && b[1] - a[1] > 40 ? 40 : 1; for (let j = i ? 1 : 0; j <= (i ? n : 0); j++) pts.push(a ? a.map((x, q) => x + (b[q] - x) * j / n) : b); });
      for (let i = 1; i < pts.length; i++) {
        const k = v.length / 10;
        for (const [cote, bout] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) v.push(...pts[i - 1], ...pts[i], cote, bout, c.r, (c.file ? 1 : 0) + 2 * num);
        ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
    });
    const m = mailles.cordes = { v: gl.createVertexArray(), b: gl.createBuffer(), i: gl.createBuffer(), n: ix.length };
    gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    for (const [i, t, d] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, t, gl.FLOAT, false, 40, d); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); gl.bindVertexArray(null);
  };
  moteur.chargeCartes = function (img) {
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    T.cartes = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.cartes); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  };
  moteur.chargeChiffres = function (canevas) {
    if (!T.chiffres) T.chiffres = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, T.chiffres); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canevas); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  };
  moteur.maille = maille;

  /* ---------- dessin d'une image */
  const lie = (u, t, unite, samp) => { gl.activeTexture(gl.TEXTURE0 + unite); gl.bindTexture(gl.TEXTURE_2D, t); gl.bindSampler(unite, samp || null); if (u !== undefined && u !== null) gl.uniform1i(u, unite); };
  moteur.dessine = function (e) {
    const W = e.W, H = e.H, dpr = e.dpr, D = e.D || 2400;
    const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (toile.width !== pw || toile.height !== ph) { toile.width = pw; toile.height = ph; }
    sol(W, H);
    const cx = e.cam ? e.cam[0] : 0, cy = e.cam ? e.cam[1] : 0;
    /* caméra : à z = 0, un pixel de page vaut un pixel */
    const zF = e.zF || -900, zN = Math.min(D * .86, e.zN || 1500);
    const A = ((D - zF) / D + (D - zN) / D) / (zF - zN), B = (D - zF) / D - A * zF;
    const VP = new Float32Array([2 / W, 0, 0, 0, 0, 2 / H, 0, 0, 0, 0, A, -1 / D, 0, 0, B, 1]);
    const L = norm(e.L), dr = norm(croix([0, 1, 0], L)), ha = croix(L, dr);
    const E = .5 * Math.hypot(W, H) * 1.06, Zr = E * 1.3 + (e.haut || 500);
    const O = new Float32Array([dr[0] / E, ha[0] / E, -L[0] / Zr, 0, dr[1] / E, ha[1] / E, -L[1] / Zr, 0, dr[2] / E, ha[2] / E, -L[2] / Zr, 0, 0, 0, 0, 1]);
    const texel = 1 / tOmb, pxTexel = 2 * E / tOmb, pente = Zr / E * (e.flou || .17);

    /* 1. la profondeur vue de la lampe */
    gl.bindFramebuffer(gl.FRAMEBUFFER, F.prof); gl.viewport(0, 0, tOmb, tOmb);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
    const pr = progs.prof; gl.useProgram(pr.p); gl.uniformMatrix4fv(pr.u.uVP, false, O);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.4, 2);
    for (const o of e.objets) {
      if (o.sansOmbre) continue;
      gl.uniformMatrix4fv(pr.u.uM, false, o.M);
      for (const l of o.lots) { const m = mailles[l.maille]; if (!m || l.sansOmbre) continue; gl.uniform3f(pr.u.uEch, m.type === 'entier' ? 1 / info.echelle : 1, 1, 1); gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);

    /* 2. l'ombre au sol */
    gl.disable(gl.DEPTH_TEST);
    const [w, h, q, r] = T.dim;
    if (!e.sansSol) {
      const s = progs.sol; gl.useProgram(s.p); gl.bindFramebuffer(gl.FRAMEBUFFER, F.sol); gl.viewport(0, 0, w, h);
      gl.uniformMatrix4fv(s.u.uOmb, false, O); lie(s.u.uProf, T.prof, 0); gl.uniform4f(s.u.uVue, W, H, 0, D); gl.uniform4f(s.u.uPen, texel, pente, pente * .11, 1); plein();
      const f = progs.flou; gl.useProgram(f.p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.sol2); lie(f.u.uImg, T.sol, 0); gl.uniform2f(f.u.uPas, .8 / w, 0); plein();
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.sol); lie(f.u.uImg, T.sol2, 0); gl.uniform2f(f.u.uPas, 0, .8 / h); plein();
      /* ombre d'ambiance : la même, très étalée */
      gl.viewport(0, 0, q, r);
      gl.bindFramebuffer(gl.FRAMEBUFFER, F.haut); lie(f.u.uImg, T.sol, 0); gl.uniform2f(f.u.uPas, 1 / q, 0); plein();
      for (let i = 0; i < 3; i++) { gl.bindFramebuffer(gl.FRAMEBUFFER, F.haut2); lie(f.u.uImg, T.haut, 0); gl.uniform2f(f.u.uPas, 0, (1 + i * .8) / r); plein(); gl.bindFramebuffer(gl.FRAMEBUFFER, F.haut); lie(f.u.uImg, T.haut2, 0); gl.uniform2f(f.u.uPas, (1 + i * .8) / q, 0); plein(); }
    }

    /* 3. l'écran */
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph); gl.clearColor(0, 0, 0, 0); gl.clearDepth(1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const fen = e.fen, fo = e.fenObjets || fen, c = Math.cos(fen.a || 0), si = Math.sin(fen.a || 0), Zs = e.Zs || D;
    if (!e.sansSol) {
      const g = progs.page; gl.useProgram(g.p); lie(g.u.uSol, T.sol, 0); lie(g.u.uDouce, T.haut, 1);
      gl.uniform4f(g.u.uVue, W, H, e.naissance || 0, D); gl.uniform4f(g.u.uFen, fen.x, fen.y, fen.w, fen.h); gl.uniform4f(g.u.uFenR, c, si, fen.f, fen.b || 0);
      gl.uniform4f(g.u.uDose, e.ombreForte === undefined ? .46 : e.ombreForte, e.ombreDouce === undefined ? .13 : e.ombreDouce, e.reflet || 0, e.refletFlou || .1); gl.uniform1f(g.u.uZs, Zs);
      const j = e.jour || [-.6, .75, .10, 0]; gl.uniform4f(g.u.uJour, j[0], j[1], j[2], j[3]);
      gl.uniform3fv(g.u.uTon, RAG.srgb(e.page.map((v, i) => v * [.030, .045, .055][i])).map(v => v / 255)); plein();
    }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK);
    let cour = null;
    const prend = (nom, o) => {
      const p = progs[nom], u = p.u;
      if (cour !== nom) {
        cour = nom; gl.useProgram(p.p); gl.uniformMatrix4fv(u.uVP, false, VP);
        if (u.uCam) gl.uniform3f(u.uCam, cx, cy, D);
        if (u.uL) gl.uniform3fv(u.uL, L);
        if (u.uKey) gl.uniform3fv(u.uKey, e.key); if (u.uCiel) gl.uniform3fv(u.uCiel, e.ciel);
        if (u.uPage) gl.uniform3fv(u.uPage, e.page); if (u.uOmb) gl.uniformMatrix4fv(u.uOmb, false, O);
        if (u.uFen) gl.uniform4f(u.uFen, fo.x, fo.y, fo.w, fo.h); if (u.uFenR) gl.uniform4f(u.uFenR, c, si, fo.f, fo.b || 0);
        if (u.uZs) gl.uniform1f(u.uZs, Zs); if (u.uPen) gl.uniform4f(u.uPen, texel, pente, pente * .035, pxTexel);
        lie(u.uOmbre, T.prof, 0, T.compare); lie(u.uProf, T.prof, 1); lie(u.uBruit, T.bruit, 2);
        if (u.uCartes) lie(u.uCartes, T.cartes, 3); if (u.uCraq) lie(u.uCraq, T.craq, 4); if (u.uChiffres) lie(u.uChiffres, T.chiffres, 5);
        if (u.uPxM) gl.uniform1f(u.uPxM, 1 / dpr);
      }
      gl.uniformMatrix4fv(u.uM, false, o.M);
      if (u.uN) gl.uniformMatrix3fv(u.uN, false, o.R);
      if (u.uAge) gl.uniform1f(u.uAge, o.ages && o.ages[nom] !== undefined ? o.ages[nom] : o.age);
      if (u.uPx) gl.uniform1f(u.uPx, (D - o.M[14]) / D / (o.ech * dpr));
      if (u['uVib[0]']) gl.uniform1fv(u['uVib[0]'], o.vib || IMMOBILE);
      return u;
    };
    for (const nom of ['peinture', 'bois', 'plastique', 'metal']) for (const o of e.objets) for (const l of o.lots) {
      if (l.prog !== nom) continue; const m = mailles[l.maille]; if (!m) continue;
      const u = prend(nom, o);
      gl.uniform3f(u.uEch, m.type === 'entier' ? 1 / info.echelle : 1, m.type === 'entier' ? 1 / 32767 : 1, m.type === 'entier' ? (l.prog === 'peinture' ? 1 : 1.4) : 1);
      if (u.uForme) gl.uniform4fv(u.uForme, l.forme);
      if (u.uAge || u.uAgeG) gl.uniform1f(u.uAge || u.uAgeG, o.ages && o.ages[nom] !== undefined ? o.ages[nom] : o.age);
      if (nom === 'peinture') {
        gl.uniform3fv(u.uTeinte, o.teinte); gl.uniform3fv(u.uDessous, o.dessous || [.70, .68, .60]); gl.uniform1f(u.uJaune, o.jaune === undefined ? .85 : o.jaune);
        gl.uniform1f(u.uNu, o.nu || 0); gl.uniform1f(u.uVoile, o.voile || 0); gl.uniform1f(u.uMetal, o.metal || 0); gl.uniform1f(u.uBrut, o.brut || 0); gl.uniform3f(u.uCadre, o.ech, o.cavites ? 1 : 0, o.ageDos === undefined ? -1 : o.ageDos);
      }
      gl.bindVertexArray(m.v); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    }
    gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    for (const o of e.objets) if (o.cordes && mailles.cordes) { prend('corde', o); gl.bindVertexArray(mailles.cordes.v); gl.drawElements(gl.TRIANGLES, mailles.cordes.n, gl.UNSIGNED_SHORT, 0); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    for (let i = 0; i < 6; i++) gl.bindSampler(i, null);
  };

  /* prêt : attend la fin des compilations, puis fabrique les textures */
  moteur.prepare = () => new Promise((ok, non) => {
    const t0 = performance.now();
    const essai = () => {
      if (gl.isContextLost()) return non(new Error('contexte perdu'));
      if (!compile() && performance.now() - t0 < 20000) return setTimeout(essai, 16);
      if (!finit()) return non(new Error('nuanceur refusé'));
      try { fabrique(); moteur.pret = true; ok(moteur); } catch (x) { non(x); }
    };
    essai();
  });
  /* la guitare par morceaux : on peut n'en montrer qu'une partie */
  const lot = (maille, prog, forme, groupe) => ({ maille, prog, forme, groupe });
  moteur.lots = {
    corps: [lot('m0g0', 'peinture', [0, 4.4, .30, 0])],
    garde: [lot('m3g2', 'plastique', [0, .36, 0, 0])],
    pieces: [lot('m4g0', 'plastique', [1, 0, 0, 0]), lot('m7g0', 'plastique', [3, 0, 0, 0]), lot('m5g0', 'metal', [0, 0, 0, 0])],
    dos: [lot('m3g3', 'plastique', [0, 0, 0, 0]), lot('m7g3', 'plastique', [3, 0, 0, 0]), lot('m5g3', 'metal', [0, 0, 0, 0])],
    manche: [lot('m1g1', 'bois', [0, 0, 0, 0]), lot('m2g1', 'bois', [1, .55, 0, 0]), lot('m6g1', 'plastique', [2, 0, 0, 0]), lot('m5g1', 'metal', [0, 0, 0, 0])]
  };
  moteur.lots.tout = [].concat(moteur.lots.corps, moteur.lots.garde, moteur.lots.pieces, moteur.lots.dos, moteur.lots.manche);
  moteur.textures = T;
  return moteur;
};
})();
