/* Petits outils WebGL2, sans dépendance. */
(function () {
  'use strict';
  const GL = window.GL = {};

  /* programmes compilés en parallèle : on les crée tous, on attend qu'ils soient prêts, puis on s'en sert */
  GL.programme = function (gl, vs, fs) {
    const t = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + src); gl.compileShader(s); return s; };
    const P = { p: gl.createProgram(), v: t(gl.VERTEX_SHADER, vs), f: t(gl.FRAGMENT_SHADER, fs), u: null };
    gl.attachShader(P.p, P.v); gl.attachShader(P.p, P.f);
    gl.bindAttribLocation(P.p, 0, 'aP'); gl.bindAttribLocation(P.p, 1, 'aQ');
    gl.linkProgram(P.p); return P;
  };
  GL.prets = function (gl, liste) {
    const x = gl.getExtension('KHR_parallel_shader_compile');
    return new Promise((ok, non) => {
      const finir = () => {
        for (const P of liste) {
          if (!gl.getProgramParameter(P.p, gl.LINK_STATUS)) return non(new Error(gl.isContextLost() ? 'contexte perdu' : 'nuanceur : ' + (gl.getShaderInfoLog(P.v) || '') + (gl.getShaderInfoLog(P.f) || '') + (gl.getProgramInfoLog(P.p) || '')));
          P.u = []; const n = gl.getProgramParameter(P.p, gl.ACTIVE_UNIFORMS);
          for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P.p, i); P.u.push({ nom: a.name.replace('[0]', ''), type: a.type, lieu: gl.getUniformLocation(P.p, a.name) }); }
          gl.deleteShader(P.v); gl.deleteShader(P.f);
        }
        ok();
      };
      if (!x) return finir();
      const voir = () => (gl.isContextLost() ? non(new Error('contexte perdu')) : liste.every((P) => gl.getProgramParameter(P.p, x.COMPLETION_STATUS_KHR)) ? finir() : setTimeout(voir, 12));
      voir();
    });
  };
  /* pose les uniformes d'après leur nom ; une image se donne en { t, c (cible), s (échantillonneur) } */
  GL.poser = function (gl, P, v) {
    gl.useProgram(P.p); let k = 0;
    for (const u of P.u) {
      const x = v[u.nom]; if (x === undefined) continue;
      switch (u.type) {
        case gl.FLOAT: gl.uniform1f(u.lieu, x); break;
        case gl.FLOAT_VEC2: gl.uniform2fv(u.lieu, x); break;
        case gl.FLOAT_VEC3: gl.uniform3fv(u.lieu, x); break;
        case gl.FLOAT_VEC4: gl.uniform4fv(u.lieu, x); break;
        case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.lieu, false, x); break;
        case gl.INT: gl.uniform1i(u.lieu, x); break;
        default: gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(x.c || gl.TEXTURE_2D, x.t); gl.bindSampler(k, x.s || null); gl.uniform1i(u.lieu, k); k++;
      }
    }
  };
  GL.image = function (gl, l, h, interne, format, type, donnees, filtre, bord) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, interne, l, h, 0, format, type, donnees || null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filtre); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filtre === gl.NEAREST ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, bord || gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, bord || gl.CLAMP_TO_EDGE);
    return t;
  };
  GL.cadre = function (gl, couleur, profondeur) {
    const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    if (couleur) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, couleur, 0);
    if (profondeur) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, profondeur, 0);
    return f;
  };

  /* matrices 4 × 4, en colonnes */
  GL.mul = function (a, b) { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + l] * b[c * 4 + k]; o[c * 4 + l] = s; } return o; };
  GL.perspective = function (demiHaut, rapport, d, pres, loin) { // demiHaut : demi-hauteur vue à la distance d
    const f = d / demiHaut, n = 1 / (pres - loin);
    return new Float32Array([f / rapport, 0, 0, 0, 0, f, 0, 0, 0, 0, (pres + loin) * n, -1, 0, 0, 2 * pres * loin * n, 0]);
  };
  GL.ortho = function (g, d, b, h, p, l) { return new Float32Array([2 / (d - g), 0, 0, 0, 0, 2 / (h - b), 0, 0, 0, 0, -2 / (l - p), 0, -(d + g) / (d - g), -(h + b) / (h - b), -(l + p) / (l - p), 1]); };
  const unit = GL.unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const vec = GL.vec = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const pt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  GL.regard = function (oeil, cible, haut) {
    const z = unit([oeil[0] - cible[0], oeil[1] - cible[1], oeil[2] - cible[2]]), x = unit(vec(haut, z)), y = vec(z, x);
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -pt(x, oeil), -pt(y, oeil), -pt(z, oeil), 1]);
  };
  /* couleur #rrggbb en lumière */
  GL.lumiere = (c) => [1, 3, 5].map((i) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
})();
