/* Une photo par circuit de lumière. La page multiplie chaque photo par la force de son circuit, additionne, puis
   développe l'image : c'est ce que fait la vraie lumière, donc tous les mélanges restent justes. */
(function () {
  'use strict';

  var GRIS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'guirlandes', 'bougies'];
  var COUL = ['ciel', 'enseigne'];
  var TOUS = ['teinte'].concat(COUL, GRIS);

  var VERT = '#version 300 es\nin vec2 p;uniform vec4 cadre;out vec2 uv;void main(){uv=cadre.xy+(p*.5+.5)*cadre.zw;gl_Position=vec4(p,0.,1.);}';

  function frag() {
    var s = '#version 300 es\nprecision highp float;precision highp sampler2D;in vec2 uv;out vec4 o;uniform float expo;uniform sampler2D t_teinte;';
    COUL.concat(GRIS).forEach(function (n) { s += 'uniform sampler2D t_' + n + ';uniform vec3 p_' + n + ';uniform vec2 k_' + n + ';'; });
    s += 'float d1(float v,vec2 k){return k.x*(exp2(v*k.y)-1.);}vec3 d3(vec3 v,vec2 k){return k.x*(exp2(v*k.y)-1.);}';
    s += 'float grain(vec2 q){vec3 a=fract(vec3(q.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}';
    s += 'void main(){vec3 T=texture(t_teinte,uv).rgb;T=T*T*4.;vec3 L=vec3(0.);';
    GRIS.forEach(function (n) { s += 'L+=p_' + n + '*d1(texture(t_' + n + ',uv).r,k_' + n + ');'; });
    s += 'L*=T;';
    COUL.forEach(function (n) { s += 'L+=p_' + n + '*d3(texture(t_' + n + ',uv).rgb,k_' + n + ');'; });
    // développement : la même courbe que celle des images fixes
    s += 'L=max(L*vec3(.93,1.,1.14)*expo,0.);vec3 c=clamp(L*(2.51*L+.03)/(L*(2.43*L+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));';
    s += 'c+=(grain(gl_FragCoord.xy)+grain(gl_FragCoord.xy+61.7)-1.)*(1.4/255.);o=vec4(c,1.);}';
    return s;
  }

  function image(url) {
    return new Promise(function (ok, non) {
      var i = new Image();
      i.decoding = 'async';
      i.onload = function () { (i.decode ? i.decode().catch(function () {}) : Promise.resolve()).then(function () { ok(i); }); };
      i.onerror = function () { non(new Error('image ' + url)); };
      i.src = url;
    });
  }

  function Salle(toile, dossier) {
    this.toile = toile;
    this.dossier = dossier;
    this.finesse = 1;
    this.nom = null;
    this.poids = {};
    var gl = null;
    try { gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); } catch (e) { gl = null; }
    this.gl = gl;
    if (gl && !this.prepare()) this.gl = null;
  }

  /* le programme et ses réglages ; à refaire si le téléphone a repris la mémoire graphique pendant qu'on était ailleurs */
  Salle.prototype.prepare = function () {
    var gl = this.gl, pr = this.programme(VERT, frag());
    if (!pr) return false;
    this.tex = null;
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var l = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(pr);
    this.u = {};
    var self = this;
    ['cadre', 'expo'].forEach(function (n) { self.u[n] = gl.getUniformLocation(pr, n); });
    TOUS.forEach(function (n, i) {
      gl.uniform1i(gl.getUniformLocation(pr, 't_' + n), i);
      self.u['p_' + n] = gl.getUniformLocation(pr, 'p_' + n);
      self.u['k_' + n] = gl.getUniformLocation(pr, 'k_' + n);
    });
    return true;
  };

  Salle.prototype.programme = function (v, f) {
    var gl = this.gl, pr = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (q) {
      var s = gl.createShader(q[0]);
      gl.shaderSource(s, q[1]);
      gl.compileShader(s);
      gl.attachShader(pr, s);
    });
    gl.bindAttribLocation(pr, 0, 'p');
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(pr)); return null; }
    return pr;
  };

  /* charge toutes les photos d'un cadrage, puis les verse d'un coup (l'ancienne image reste affichée d'ici là) */
  Salle.prototype.charge = function (nom, avance) {
    var self = this, gl = this.gl, fait = 0;
    return Promise.all([fetch(this.dossier + nom + '.json').then(function (r) { return r.json(); })].concat(TOUS.map(function (n) {
      return image(self.dossier + nom + '-' + n + '.webp').then(function (i) { fait++; if (avance) avance(fait / TOUS.length); return i; });
    }))).then(function (r) {
      var infos = r[0];
      var ancien = self.tex || [];
      self.tex = TOUS.map(function (n, i) {
        var t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        if (GRIS.indexOf(n) >= 0) gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, r[i + 1]);
        else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, r[i + 1]);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      });
      ancien.forEach(function (t) { gl.deleteTexture(t); });
      COUL.concat(GRIS).forEach(function (n) { var c = infos.c[n]; gl.uniform2f(self.u['k_' + n], c[0], c[1]); });
      self.infos = infos;
      self.nom = nom;
    });
  };

  /* même cadrage que object-fit: cover ; hauteur = part de l'image rognée en haut plutôt qu'en bas (0 à 1) */
  Salle.prototype.cadre = function (lw, lh, dpr, hauteur) {
    var i = this.infos, w = Math.max(2, Math.round(Math.min(lw * dpr, i.l * 1.05) * this.finesse)), h = Math.max(2, Math.round(w * lh / lw));
    if (this.toile.width !== w || this.toile.height !== h) { this.toile.width = w; this.toile.height = h; }
    var a = (lw / lh) / (i.l / i.h), sx = Math.min(1, a), sy = Math.min(1, 1 / a);
    this.gl.viewport(0, 0, w, h);
    this.gl.uniform4f(this.u.cadre, (1 - sx) / 2, (1 - sy) * (1 - hauteur), sx, sy);
  };

  Salle.prototype.dessine = function (poids, expo) {
    var gl = this.gl, self = this;
    if (!this.infos || gl.isContextLost()) return;
    COUL.concat(GRIS).forEach(function (n) {
      var p = poids[n], c = self.infos.c[n];
      if (c.length > 2) gl.uniform3f(self.u['p_' + n], p[0] * c[2], p[1] * c[3], p[2] * c[4]);
      else gl.uniform3f(self.u['p_' + n], p[0], p[1], p[2]);
    });
    gl.uniform1f(this.u.expo, expo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  window.Salle = Salle;
  window.chargeImage = image;
})();
