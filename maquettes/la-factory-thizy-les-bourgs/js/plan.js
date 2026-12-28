/* La salle vue du dessus. Deux photos : toutes les lampes allumées, et le reste. Pour chaque point, on calcule quelle
   part de sa lumière vient des tables occupées : les autres restent dans la pénombre. */
(function () {
  'use strict';

  var LAMPES = [.44, .27], POSE = 1.2, RAYON = 2.6;      // force d'une lampe seule, et quand toutes sont allumées
  var VERT = '#version 300 es\nin vec2 p;uniform float debout;out vec2 uv;void main(){vec2 q=vec2(p.x*.5+.5,.5-p.y*.5);uv=mix(q,vec2(q.y,1.-q.x),debout);gl_Position=vec4(p,0.,1.);}';

  function frag(n) {
    return '#version 300 es\nprecision highp float;precision highp sampler2D;in vec2 uv;out vec4 o;uniform sampler2D t_lampes,t_ambiance;uniform vec2 k_lampes,k_ambiance,taille;uniform float force;uniform vec3 T[' + n + '];'
      + 'vec3 d3(vec3 v,vec2 k){return k.x*(exp2(v*k.y)-1.);}'
      + 'float grain(vec2 q){vec3 a=fract(vec3(q.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}'
      + 'void main(){vec2 m=uv*taille;vec3 a=vec3(0.);float b=0.;'
      + 'for(int i=0;i<' + n + ';i++){vec2 d=m-T[i].xy;float e=' + RAYON.toFixed(2) + '/(' + RAYON.toFixed(2) + '+dot(d,d));e*=e;float v=max(T[i].z,1e-4);b+=e;a+=e*v*vec3(sqrt(v),v,v*v);}'
      + 'vec3 L=d3(texture(t_ambiance,uv).rgb,k_ambiance)+d3(texture(t_lampes,uv).rgb,k_lampes)*force*a/b;'
      + 'L=max(L*vec3(.93,1.,1.14)*' + POSE.toFixed(2) + ',0.);vec3 c=clamp(L*(2.51*L+.03)/(L*(2.43*L+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));'
      + 'c+=(grain(gl_FragCoord.xy)+grain(gl_FragCoord.xy+61.7)-1.)*(1.4/255.);o=vec4(c,1.);}';
  }

  window.PlanLumiere = function (toile, cadre, dossier) {
    var gl = null;
    try { gl = toile.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false }); } catch (e) { gl = null; }
    if (!gl) return Promise.reject(new Error('pas de WebGL'));
    return Promise.all([
      fetch(dossier + 'plan.json').then(function (r) { return r.json(); }),
      window.chargeImage(dossier + 'plan-lampes.webp'),
      window.chargeImage(dossier + 'plan-ambiance.webp')
    ]).then(function (r) {
      var J = r[0], N = J.tables.length, lm = 1 / J.metre, hm = lm / J.rapport;
      var pr = window.Salle.prototype.programme.call({ gl: gl }, VERT, frag(N));
      if (!pr) throw new Error('programme');
      gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ['lampes', 'ambiance'].forEach(function (n, i) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, r[i + 1]);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.uniform1i(gl.getUniformLocation(pr, 't_' + n), i);
        gl.uniform2f(gl.getUniformLocation(pr, 'k_' + n), J.c[n][0], J.c[n][1]);
      });
      gl.uniform2f(gl.getUniformLocation(pr, 'taille'), lm, hm);
      var uT = gl.getUniformLocation(pr, 'T[0]'), uD = gl.getUniformLocation(pr, 'debout'), uF = gl.getUniformLocation(pr, 'force');

      // les tables par sorte, chacune dans son ordre d'allumage
      var sortes = { t8: [], t12: [], t6: [] }, cle = { r150: 't8', r180: 't12', rect: 't6' };
      var T = new Float32Array(N * 3), but = new Float32Array(N), v = new Float32Array(N);
      J.tables.forEach(function (t, i) { T[i * 3] = t.p[0] * lm; T[i * 3 + 1] = t.p[1] * hm; sortes[cle[t.g]].push(i); });

      var debout = null, boucle = 0, avant = 0, sale = true, mort = false;
      function mesure() {
        if (mort) return;
        var b = cadre.getBoundingClientRect(), d = b.height > b.width, dpr = Math.min(window.devicePixelRatio || 1, 2);
        var w = Math.max(2, Math.round(Math.min(b.width * dpr, d ? J.h : J.l))), h = Math.max(2, Math.round(w * b.height / Math.max(b.width, 1)));
        if (toile.width !== w || toile.height !== h) { toile.width = w; toile.height = h; gl.viewport(0, 0, w, h); sale = true; }
        if (d !== debout) { debout = d; gl.uniform1f(uD, d ? 1 : 0); sale = true; }
      }
      function dessine() {
        for (var i = 0, s = 0; i < N; i++) { T[i * 3 + 2] = v[i]; s += v[i] / N; }
        gl.uniform3fv(uT, T);
        gl.uniform1f(uF, LAMPES[0] + (LAMPES[1] - LAMPES[0]) * Math.sqrt(s));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        sale = false;
      }
      function tour(t) {
        boucle = 0;
        if (mort) return;
        var dt = Math.min(t - avant, 100), bouge = false;
        avant = t;
        for (var i = 0; i < N; i++) {
          var e = but[i] - v[i];
          if (Math.abs(e) < .004) { if (e) { v[i] = but[i]; sale = true; } continue; }
          v[i] += e * (1 - Math.exp(-dt / (e > 0 ? 95 : 130)));
          bouge = sale = true;
        }
        if (sale) dessine();
        if (bouge) boucle = requestAnimationFrame(tour);
      }
      function reveille() { if (!boucle) { avant = performance.now(); boucle = requestAnimationFrame(tour); } }

      mesure();
      // mesurer PUIS dessiner tout de suite : sinon la toile, vidée par son changement de taille, reste noire une image
      new ResizeObserver(function () { mesure(); if (!mort) dessine(); reveille(); }).observe(cadre);
      toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); mort = true; cadre.classList.remove('vive'); });
      return {
        infos: J,
        vise: function (t, net) {
          Object.keys(sortes).forEach(function (k) { sortes[k].forEach(function (i, r) { but[i] = r < t[k] ? 1 : 0; if (net) v[i] = but[i]; }); });
          sale = true;
          if (mort) return;
          if (net) { mesure(); dessine(); } else reveille();
        }
      };
    });
  };
})();
