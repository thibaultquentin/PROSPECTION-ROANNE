/* Une image calculée par la carte graphique : un programme, quelques textures, un rectangle. */
(function () {
  "use strict";
  var VL = window.VL = window.VL || {}, TETE = "#version 300 es\nprecision highp float;precision highp sampler2D;\nfloat lisse(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}\nvec2 lisse(vec2 a,vec2 b,vec2 x){vec2 t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}\nfloat ca(float x){return x*x;}\n";
  var VS = TETE + "out vec2 v;void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));v=p;gl_Position=vec4(p*2.-1.,0.,1.);}";

  VL.Toile = function (fs, perdu) {
    var c = this.c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true");
    var gl = this.gl = c.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "high-performance", preserveDrawingBuffer: !!VL.film });
    if (!gl) return;
    var p = this.p = gl.createProgram(), T = this; this.para = gl.getExtension("KHR_parallel_shader_compile");
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, TETE + fs]].forEach(function (s) { var x = T.f = gl.createShader(s[0]); gl.shaderSource(x, s[1]); gl.compileShader(x); gl.attachShader(p, x); });
    gl.linkProgram(p); this.vao = gl.createVertexArray();
    c.addEventListener("webglcontextlost", function (e) { e.preventDefault(); T.perdu = true; c.remove(); if (perdu) perdu(); });
  };
  var P = VL.Toile.prototype;
  /* L : [nom dans le programme, fichier, "r" répétée, "m" avec ses réductions, "n" au plus proche] ; une texture par image affichée, pour ne pas figer la page */
  P.charger = function (L) {
    var T = this, gl = T.gl, suite = Promise.resolve(); if (!gl) return Promise.reject(new Error("pas de WebGL2")); T.tex = {};
    L.forEach(function (l) {
      var i = VL.pixels(l[1]); i.catch(function () { });
      suite = suite.then(function () { return i; }).then(function (i) {
        var t = gl.createTexture(), q = l[2] || "", r = /r/.test(q) ? gl.REPEAT : gl.CLAMP_TO_EDGE, m = /m/.test(q), f = /n/.test(q) ? gl.NEAREST : gl.LINEAR; gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, i);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f);
        if (m) gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, m ? gl.LINEAR_MIPMAP_LINEAR : f); T.tex[l[0]] = t; if (i.close) i.close();
        return new Promise(function (ok) { VL.film ? ok() : requestAnimationFrame(function () { setTimeout(ok, 40); }); });
      });
    });
    return suite.then(function () {
      return new Promise(function (ok) { (function g() { if (T.perdu || !T.para || gl.getProgramParameter(T.p, T.para.COMPLETION_STATUS_KHR)) ok(); else setTimeout(g, 30); })(); });
    }).then(function () {
      if (T.perdu) throw new Error("contexte perdu"); if (!gl.getProgramParameter(T.p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(T.p) + gl.getShaderInfoLog(T.f));
      gl.useProgram(T.p); T.u = {}; var n = gl.getProgramParameter(T.p, gl.ACTIVE_UNIFORMS), k = 0;
      for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(T.p, i); T.u[a.name] = gl.getUniformLocation(T.p, a.name); if (a.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, T.tex[a.name]); gl.uniform1i(T.u[a.name], k++); } }
      gl.bindVertexArray(T.vao);
    });
  };
  P.debut = function () { this.gl.viewport(0, 0, this.c.width, this.c.height); return this.gl; };
  P.fin = function () { this.gl.drawArrays(this.gl.TRIANGLES, 0, 3); };
})();
