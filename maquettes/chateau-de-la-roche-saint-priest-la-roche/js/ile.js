/* Venir : le château vu du ciel en juillet 1979, au bout d'un éperon ; le lac gagne au défilement, et il devient l'île de 2022.
   Une carte (canal rouge) dit à quel moment l'eau, puis la couleur, atteignent chaque point. Le vert y sépare le lac de la terre. */
(function () {
  'use strict';
  var bloc = document.querySelector('.ile'), toile = bloc && bloc.querySelector('canvas'), dateVue = bloc && bloc.querySelector('.jour-vu');
  if (!bloc || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var JOUR = ['18 juillet 1979', '13 juillet 2022'], gl = null, U = {}, prete = false, visible = false, p = -1, peinte = -1, dernier = 0, large = 0;

  var VS = '#version 300 es\nin vec2 q;out vec2 v;void main(){v=vec2(q.x*.5+.5,.5-q.y*.5);gl_Position=vec4(q,0.,1.);}';
  var FS = '#version 300 es\nprecision highp float;in vec2 v;out vec4 o;uniform sampler2D a,b,m;uniform float p;' +
    'vec3 carte(vec2 u){vec2 e=1.1/vec2(textureSize(m,0));vec3 s=texture(m,u).rgb*4.;' +            // la carte n'a que 256 niveaux : on la lisse
    's+=2.*(texture(m,u+vec2(e.x,0.)).rgb+texture(m,u-vec2(e.x,0.)).rgb+texture(m,u+vec2(0.,e.y)).rgb+texture(m,u-vec2(0.,e.y)).rgb);' +
    's+=texture(m,u+e).rgb+texture(m,u-e).rgb+texture(m,u+vec2(e.x,-e.y)).rgb+texture(m,u-vec2(e.x,-e.y)).rgb;return s/16.;}' +
    'void main(){vec3 k=carte(v);float g=max(fwidth(k.r),.0004),lac=smoothstep(.3,.7,k.g),d=p*1.17-k.r;' +
    'vec3 A=texture(a,v).rgb,B=texture(b,v).rgb;' +
    'vec3 eau=mix(A*vec3(.50,.68,.72)+vec3(.004,.016,.020),B,smoothstep(0.,.34,d));' +       // d'abord on voit le sol au travers, puis le lac se referme
    'vec3 terre=mix(A,B,smoothstep(0.,.17,d));' +
    'vec3 c=mix(terre,mix(A,eau,smoothstep(-g,g,d)),lac);' +
    'float r=(1.-smoothstep(g*.6,g*2.6,abs(d-g)))*lac*smoothstep(.03,.07,p)*(1.-smoothstep(.62,.68,p));' +
    'o=vec4(c+vec3(.80,.66,.44)*r*.55,1.);}';

  function image(nom) {
    return new Promise(function (ok, non) {
      var i = new Image(); i.onload = function () { ok(i); }; i.onerror = non;
      i.src = (window.IMAGES && window.IMAGES[nom]) || 'img/' + nom + '.webp';
    });
  }
  function monter(im) {
    gl = toile.getContext('webgl2', { alpha: false, antialias: false }); if (!gl) return false;
    var pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(pr, s); });
    gl.bindAttribLocation(pr, 0, 'q'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return false;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['a', 'b', 'm'].forEach(function (n, i) {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, n === 'm' ? gl.NONE : gl.BROWSER_DEFAULT_WEBGL);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im[i]);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, n === 'm' ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR); if (n !== 'm') gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(gl.getUniformLocation(pr, n), i);
    });
    U.p = gl.getUniformLocation(pr, 'p'); peinte = -1;
    return true;
  }
  function peindre() {
    var r = bloc.getBoundingClientRect(), k = Math.min(window.devicePixelRatio || 1, 1.6), l = Math.min(2000, Math.round(r.width * k)), h = Math.round(l * r.height / r.width);
    if (toile.width !== l || toile.height !== h) { toile.width = l; toile.height = h; gl.viewport(0, 0, l, h); peinte = -1; }
    if (Math.abs(p - peinte) < .0006) return;
    peinte = p; gl.uniform1f(U.p, p); gl.drawArrays(gl.TRIANGLES, 0, 3);
    bloc.classList.add('vive'); bloc.classList.toggle('avant', p < .82); dateVue.textContent = JOUR[p < .74 ? 0 : 1];
  }
  function ou() {                                                    // 0 : la vue arrive par le bas ; 1 : elle est toute dans la fenêtre
    var r = bloc.getBoundingClientRect(), S = window.innerHeight, haut = r.height < S * .7;
    var debut = haut ? S - r.height * .55 : S * .66, fin = haut ? S * .30 : S * .06;
    return Math.max(0, Math.min(1, (debut - r.top) / (debut - fin)));
  }
  function tour(m) {
    if (!visible) { dernier = 0; return; }
    requestAnimationFrame(tour);
    if (!prete) return;
    var dt = dernier ? Math.min(80, m - dernier) : 16, c = ou(); dernier = m;
    p = p < 0 ? c : p + (c - p) * (1 - Math.exp(-dt / 130)); if (Math.abs(c - p) < .001) p = c;
    peindre();
  }
  function charger() {
    var sfx = matchMedia('(max-aspect-ratio: 9/10)').matches ? '-haut' : '';
    bloc.classList.add('attend');
    Promise.all(['ile' + sfx + '-1979', 'ile' + sfx, 'ile' + sfx + '-temps'].map(image)).then(function (im) { prete = monter(im); if (!prete) fixe(); }).catch(fixe);
  }
  function fixe() { prete = false; bloc.classList.remove('attend', 'vive', 'avant'); dateVue.textContent = JOUR[1]; }

  toile.addEventListener('webglcontextlost', function (e) { e.preventDefault(); fixe(); });
  toile.addEventListener('webglcontextrestored', charger);
  new IntersectionObserver(function (e, o) { if (e.some(function (x) { return x.isIntersecting; })) { o.disconnect(); large = 1; charger(); } }, { rootMargin: '140% 0px' }).observe(bloc);
  new IntersectionObserver(function (e) { var v = e[e.length - 1].isIntersecting; if (v && !visible) { visible = v; p = -1; requestAnimationFrame(tour); } visible = v; }, { rootMargin: '2px 0px' }).observe(bloc);
  window.__ile = { a: function (v) { p = v; peindre(); }, prete: function () { return prete; } };
})();
