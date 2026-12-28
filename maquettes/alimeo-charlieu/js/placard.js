/* placard.js : l'accueil. On est dans un placard, ses portes s'ouvrent sur la pièce.
   La lumière du placard a été calculée pour treize positions des portes ; la page passe de l'une à l'autre,
   dessine les portes à leur vraie place et règle la pose comme un œil qui s'habitue au jour. */
(function () {
  'use strict';
  var S = window.ALIMEO_SCENE, A = window.ALIMEO = window.ALIMEO || {};
  var CHEMIN = 'img/', IMAGES = window.ALIMEO_IMAGES || {};

  function adresse(n) { return IMAGES[n] || CHEMIN + n; }
  A.adresse = adresse;

  /* Où tombe l'ouverture du placard dans la fenêtre : elle laisse une bande en bas pour les mots. */
  A.cadre = function (W, H) {
    var fmt = W / H < .85 ? 'haut' : 'large', f = S[fmt], s, haut, bas;
    var demi = f.x / f.recul, dessus = (f.z1 - f.oeil) / f.recul, dessous = (f.oeil - f.z0) / f.recul, h = dessus + dessous;
    if (fmt === 'large') {
      haut = H < 520 ? 52 : 72; bas = H < 520 ? 116 : Math.max(262, H * .30);
      s = Math.min(W * .89 / (2 * demi), (H - haut - bas) / h);
    } else {
      haut = 62; bas = Math.max(286, H * .335);
      /* écran court : l'ouverture s'arrête au-dessus des mots, dont la page donne la hauteur */
      s = Math.min(W * .79 / (2 * demi), Math.max((H - haut - bas) / h, W * .47 / (2 * demi), Math.min(W * .60 / (2 * demi), (H - haut - (A.bande || 260)) / (h + .07))));
    }
    var libre = H - haut - bas - s * h, y = haut + Math.max(0, libre * .42) + s * dessus;
    return { fmt: fmt, s: s, cx: W / 2, cy: y, x0: W / 2 - demi * s, x1: W / 2 + demi * s, y0: y - dessus * s, y1: y + dessous * s };
  };

  function borne(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  /* Les mêmes règles que dans atelier/accueil.py. */
  function angles(f, t) {
    return f.vantaux === 1 ? [f.ouvert * borne(t)] : [f.ouvert * borne(t * 1.1), f.ouvert * borne(t * 1.1 - .1)];
  }
  function charniere(f, a) { var u = borne(a / 40); return -f.ep + .021 * u * u * (3 - 2 * u); }

  var SOMMETS = '#version 300 es\nin vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
  var FRAGMENTS = ['#version 300 es',
    'precision highp float;',
    'uniform vec2 uC; uniform float uS, uH, uRecul, uOeil, uPose, uFin, uVoile, uGlisse;',
    'uniform vec4 uPiece, uCadre, uTA, uTB, uQ, uP[2], uPA[2], uPB[2];',
    'uniform vec3 uMel; uniform vec2 uPE[2], uTuile; uniform float uSens[2], uPH;',
    'uniform sampler2D tPiece, tDedans, tOuvert, tBords, tPortes;',
    'out vec4 sortie;',
    'vec3 lumiere(vec3 t){ vec3 e = pow(max(t, vec3(0.)), vec3(2.2)); return e / max(vec3(1.) - e, vec3(.02)); }',
    'float entre(float x, float a, float b, float w){ return clamp((x - a) / w + .5, 0., 1.) * clamp((b - x) / w + .5, 0., 1.); }',
    'vec3 pellicule(vec3 c){',
    '  c = max(c * uPose, vec3(0.));',
    '  float l = dot(c, vec3(.2126, .7152, .0722));',
    '  c = mix(c, vec3(l), clamp((l - 1.) / 6., 0., .45)) * .62;',
    '  c = clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.);',
    '  return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-6)), vec3(1. / 2.4)) - .055, step(vec3(.0031308), c));',
    '}',
    'float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }',
    'void main(){',
    '  float X = (gl_FragCoord.x - uC.x) / uS, Y = (uC.y - (uH - gl_FragCoord.y)) / uS;',
    /* la pièce */
    '  vec2 a = vec2((X - uGlisse + uPiece.x) / (2. * uPiece.x), (uPiece.z - Y) / (uPiece.z - uPiece.y));',
    '  vec3 c = lumiere(texture(tPiece, clamp(a, .0005, .9995)).rgb) * uPiece.w;',
    /* les portes : la face, et le chant que l'on voit par la fente */
    '  vec2 v = vec2(X, 1.), o = vec2(0., -uRecul);',
    '  for (int i = 0; i < 2; i++) {',
    '    vec2 K = uP[i].xy, w = vec2(uSens[i] * uP[i].z, uP[i].w), n = vec2(-uSens[i] * uP[i].w, uP[i].z);',
    '    float d = dot(v, n), e = abs(d) < 1e-4 ? 1e-4 : d;',
    '    float r = dot(K - o, n) / e, q = r + uQ.w / e;',
    '    float u = dot(o + r * v - K, w), z = uOeil + Y * r, u2 = dot(o + q * v - K, w), z2 = uOeil + Y * q;',
    '    float pu = max(fwidth(u), 1e-5), pz = max(fwidth(z), 1e-5);',
    '    float la = d > 0. && r > 0. ? uQ.z : -1.;',
    '    float face = la < 0. ? 0. : entre(u, 0., uQ.x, pu) * entre(z, uQ.y, uQ.z, pz);',
    '    float dos = la < 0. ? 0. : entre(u2, 0., uQ.x, pu) * entre(z2, uQ.y, uQ.z, pz);',
    '    vec2 t = clamp(vec2(uSens[i] > 0. ? u / uQ.x : 1. - u / uQ.x, .5 + ((uQ.y + uQ.z) * .5 - z) / uPH), .001, .999);',
    '    vec3 b = lumiere(texture(tPortes, uPA[i].xy + t * uPA[i].zw).rgb) * uPE[i].x + lumiere(texture(tPortes, uPB[i].xy + t * uPB[i].zw).rgb) * uPE[i].y;',
    '    c = mix(c, vec3(.045, .088, .118), max(0., dos - face));',
    '    c = mix(c, b, face);',
    '  }',
    /* le placard et ce qu'il contient, par-dessus */
    '  vec2 t = vec2((X + uCadre.x) / (2. * uCadre.x), (uCadre.z - Y) / (uCadre.z - uCadre.y));',
    '  vec2 g = clamp(t, .0005, .9995);',
    '  vec3 da = lumiere(texture(tDedans, uTA.xy + g * uTA.zw).rgb) * uMel.x;',
    '  vec3 db = uFin > .5 ? lumiere(texture(tOuvert, g).rgb) * uMel.y : lumiere(texture(tDedans, uTB.xy + g * uTB.zw).rgb) * uMel.y;',
    '  c = da + db + c * (1. - texture(tBords, g).r);',
    /* hors du calcul, le noir du placard ; en bas, l'ombre où l'on écrit */
    '  c *= (1. - smoothstep(uCadre.x - uCadre.w, uCadre.x, abs(X))) * smoothstep(uCadre.y, uCadre.y + .14, Y) * (1. - smoothstep(uCadre.z - .08, uCadre.z, Y));',
    '  c *= mix(1., uMel.z, (1. - smoothstep(uVoile - .30, uVoile, Y)));',
    '  sortie = vec4(pellicule(c) + (grain(gl_FragCoord.xy) - .5) / 255., 1.);',
    '}'].join('\n');

  function Placard(toile) {
    this.toile = toile; this.t = 0; this.pose = 3; this.pret = false; this.finesse = 1; this.fmt = null;
    this.images = {}; this.perdu = false;
    var moi = this;
    toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); moi.perdu = true; moi.pret = false; if (moi.surPerte) moi.surPerte(); });
    toile.addEventListener('webglcontextrestored', function () { moi.perdu = false; moi.monter(); moi.poser(moi.fmt); if (moi.surRetour) moi.surRetour(); });
    this.monter();
  }

  Placard.prototype.monter = function () {
    var gl = this.gl = this.toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sans WebGL2');
    function morceau(genre, texte) {
      var s = gl.createShader(genre); gl.shaderSource(s, texte); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s));
      return s;
    }
    var p = gl.createProgram();
    gl.attachShader(p, morceau(gl.VERTEX_SHADER, SOMMETS)); gl.attachShader(p, morceau(gl.FRAGMENT_SHADER, FRAGMENTS));
    gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    var u = this.u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (var i = 0; i < n; i++) { var x = gl.getActiveUniform(p, i).name; u[x.replace('[0]', '')] = gl.getUniformLocation(p, x); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.textures = {};
  };

  var PIECES = [['tPiece', 'piece-', '', 1], ['tDedans', 'dedans-', '', 0], ['tOuvert', 'dedans-', '-ouvert', 1], ['tBords', 'dedans-', '-bords', 1], ['tPortes', 'portes-', '', 0]];

  Placard.prototype.charger = function (fmt) {
    var moi = this;
    if (this.images[fmt]) return this.images[fmt];
    return this.images[fmt] = Promise.all(PIECES.map(function (q) {
      var i = new Image(); i.decoding = 'async'; i.src = adresse(q[1] + fmt + q[2] + '.webp');
      return (i.decode ? i.decode() : new Promise(function (oui, non) { i.onload = oui; i.onerror = non; })).then(function () { return i; });
    })).then(function (l) { moi.images[fmt].liste = l; return l; });
  };

  /* Envoie les images d'un format à la carte graphique. */
  Placard.prototype.poser = function (fmt) {
    var gl = this.gl, l = this.images[fmt] && this.images[fmt].liste, u = this.u, f = S[fmt], moi = this;
    if (!l || this.perdu) return false;
    this.fmt = fmt;
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    PIECES.forEach(function (q, i) {
      if (moi.textures[i]) gl.deleteTexture(moi.textures[i]);
      var t = moi.textures[i] = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t);
      if (q[0] === 'tBords') gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, l[i]);
      else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, l[i]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      if (q[3]) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, q[3] ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.uniform1i(u[q[0]], i);
    });
    var larg = (2 * f.x - (f.vantaux + 1) * f.jeu) / f.vantaux;
    this.larg = larg;
    gl.uniform1f(u.uRecul, f.recul); gl.uniform1f(u.uOeil, f.oeil);
    /* sur téléphone, la pièce glisse un peu vers la droite : sinon la porte ouverte rogne le A du nom */
    gl.uniform1f(u.uGlisse, fmt === 'haut' ? .027 : 0);
    gl.uniform4f(u.uPiece, f.piece.demi, f.piece.bas, f.piece.haut, f.piece.ech);
    gl.uniform4f(u.uQ, larg, f.z0 + f.jeu, f.z1 - f.jeu, f.ep);
    gl.uniform1f(u.uPH, larg * f.portes.tuile[1] / f.portes.tuile[0]);
    this.pret = true; this.sale = true;
    return true;
  };

  function case_(d, i) {                       /* la place d'une vignette sur sa planche, bord de deux points compris */
    var x = i % d.col, y = (i / d.col) | 0, l = d.tuile[0], h = d.tuile[1];
    return [(x * (l + 4) + 2) / d.planche[0], (y * (h + 4) + 2) / d.planche[1], l / d.planche[0], h / d.planche[1]];
  }

  Placard.prototype.taille = function (W, H, dpr) {
    this.W = W; this.H = H; this.dpr = dpr; this.sale = true;
  };

  Placard.prototype.dessiner = function (t, pose, ombre) {
    if (!this.pret || this.perdu) return;
    var gl = this.gl, u = this.u, f = S[this.fmt], c = A.cadre(this.W, this.H), k = this.dpr * this.finesse;
    var l = Math.max(1, Math.round(this.W * k)), h = Math.max(1, Math.round(this.H * k));
    if (this.toile.width !== l || this.toile.height !== h) { this.toile.width = l; this.toile.height = h; }
    gl.viewport(0, 0, l, h);
    /* entre quelles positions calculées est-on ? */
    var n = f.cles.length, i = 0;
    while (i < n - 2 && t >= f.cles[i + 1]) i++;
    var m = borne((t - f.cles[i]) / (f.cles[i + 1] - f.cles[i])), fin = i + 1 === n - 1, d = f.dedans, q = f.portes, v = f.vantaux;
    gl.uniform2f(u.uC, c.cx * k, c.cy * k); gl.uniform1f(u.uS, c.s * k); gl.uniform1f(u.uH, h);
    /* si le calcul couvre toute la largeur, rien à fondre ; sinon ses bords s'éteignent dans le noir du placard */
    gl.uniform4f(u.uCadre, d.demi, d.bas, d.haut, d.demi * c.s >= this.W / 2 ? .004 : .16);
    gl.uniform1f(u.uPose, pose); gl.uniform1f(u.uFin, fin ? 1 : 0);
    gl.uniform4fv(u.uTA, case_(d, i)); gl.uniform4fv(u.uTB, case_(d, fin ? i : i + 1));
    gl.uniform3f(u.uMel, d.ech[i] * (1 - m), d.ech[i + 1] * m, ombre === undefined ? .5 : ombre);
    gl.uniform1f(u.uVoile, (f.z0 - f.oeil) / f.recul - (this.fmt === 'large' ? .02 : .06));
    var a = angles(f, t), P = [], PA = [], PB = [], PE = [], s = [];
    for (var j = 0; j < 2; j++) {
      var o = Math.min(j, v - 1), sens = o === 0 ? 1 : -1, r = a[o] * Math.PI / 180;
      s.push(sens);
      /* un seul vantail : le second est rangé loin, hors de vue */
      P.push(j < v ? -sens * (f.x - f.jeu) : 50, charniere(f, a[o]), Math.cos(r), Math.sin(r));
      PA = PA.concat(case_(q, i * v + o)); PB = PB.concat(case_(q, (i + 1) * v + o));
      PE.push(q.ech[i * v + o] * (1 - m), q.ech[(i + 1) * v + o] * m);
    }
    gl.uniform4fv(u.uP, P); gl.uniform4fv(u.uPA, PA); gl.uniform4fv(u.uPB, PB); gl.uniform2fv(u.uPE, PE); gl.uniform1fv(u.uSens, s);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.sale = false;
  };

  A.Placard = Placard;
})();
