/* La page : défilement, barre, menu, les coups de l'esprit, l'eau dans la salle, le cadenas au clavier, la réservation. */
(function () {
  'use strict';
  var $ = function (s, e) { return (e || document).querySelector(s); }, $$ = function (s, e) { return [].slice.call((e || document).querySelectorAll(s)); };
  var calme = matchMedia('(prefers-reduced-motion: reduce)').matches, d = document.documentElement;

  /* ---- défilement ---- */
  if (window.Lenis && !calme) {
    window.lenis = new Lenis({ lerp: .11, smoothWheel: true });
    (function tour(t) { if (t) window.lenis.raf(t); requestAnimationFrame(tour); })();
  }
  function aller(cible, vite) {
    var y = cible === '#haut' ? 0 : $(cible).getBoundingClientRect().top + scrollY, de = Math.abs(y - scrollY), l = window.lenis;
    if (cible === '#sortie') y += 2;
    if (l) { l.start(); l.scrollTo(y, { duration: vite ? 0 : Math.min(2.6, .7 + de / 2600), force: true }); } else scrollTo(0, y);
    var c = $(cible); if (c) { c.setAttribute('tabindex', '-1'); c.style.outline = 'none'; c.focus({ preventScroll: true }); }
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
    e.preventDefault();
    if (a.dataset.salle) choisir(a.dataset.salle);
    if (menu.open) menu.close();
    aller(a.getAttribute('href'));
  });

  /* ---- barre et menu ---- */
  var barre = $('.barre'), menu = $('.menu'), jour = $('.plein-jour'), accueil = $('.accueil'), avant = 0, cachee = false;
  $('.ouvre').addEventListener('click', function () { menu.showModal(); if (window.lenis) window.lenis.stop(); });
  $('.ferme').addEventListener('click', function () { menu.close(); });
  menu.addEventListener('close', function () { if (window.lenis) window.lenis.start(); });
  function barrer() {
    var y = scrollY, h = innerHeight, plein = y > h * .3, bas = y > avant + 4, haut = y < avant - 4;
    if (plein ? bas : false) cachee = true; if (haut || !plein) cachee = false;
    if (bas || haut) avant = y;
    barre.classList.toggle('cachee', cachee && !barre.contains(document.activeElement));
    var j = jour.getBoundingClientRect(); barre.classList.toggle('jour', j.top < 60 && j.bottom > 60);
    // une barre qui s'en va ne prend pas de fond : il couperait l'image pendant qu'on s'approche de la fenêtre
    if (!plein || !cachee || j.bottom <= 60) barre.classList.toggle('pleine', plein && j.bottom > 60);
  }
  addEventListener('scroll', barrer, { passive: true }); barrer();
  barre.addEventListener('focusin', function () { cachee = false; barrer(); });

  /* ---- l'esprit répond : un coup pour oui, deux pour non ---- */
  var toc = $('.toc'), mots = $('.mots'), sonB = $('.son'), son = false, audio = null, tache = [];
  function frapper() {
    if (!son || !audio) return;
    var t = audio.currentTime + .01, s = audio.createBufferSource(), n = Math.floor(audio.sampleRate * .35), b = audio.createBuffer(1, n, audio.sampleRate), c = b.getChannelData(0);
    for (var i = 0; i < n; i++) { var u = i / audio.sampleRate; c[i] = Math.sin(2 * Math.PI * 86 * u * (1 - u * .5)) * Math.exp(-u * 26) * .9 + Math.sin(2 * Math.PI * 214 * u) * Math.exp(-u * 48) * .4 + (Math.random() * 2 - 1) * Math.exp(-u * 210) * .5; }
    s.buffer = b; var g = audio.createGain(); g.gain.value = .8; s.connect(g); g.connect(audio.destination); s.start(t);
  }
  function trembler() {                                              // à chaque coup, la lampe manque de s'éteindre
    if (calme) return;
    var t0 = performance.now();
    (function v() {
      var t = performance.now() - t0, n = t < 60 ? t / 60 : t < 130 ? 1 : Math.max(0, 1 - (t - 130) / 240);
      accueil.style.setProperty('--noir', (n * .82).toFixed(3));
      if (t < 380) requestAnimationFrame(v); else accueil.style.setProperty('--noir', 0);
    })();
  }
  function montrer() {                                               // dans une fenêtre basse la réponse tombe sous le bord : la page descend juste assez
    var y = $('.reponse').getBoundingClientRect().bottom + 20 - innerHeight; if (y < 1) return;
    if (window.lenis) window.lenis.scrollTo(scrollY + y, { duration: .7 }); else scrollTo(0, scrollY + y);
  }
  $$('.coups li button').forEach(function (b) {
    b.addEventListener('click', function () {
      tache.forEach(clearTimeout); tache = []; montrer();
      $$('.coups [aria-current]').forEach(function (x) { x.removeAttribute('aria-current'); }); b.setAttribute('aria-current', 'true');
      var n = +b.dataset.coups; toc.textContent = ''; mots.textContent = '';
      for (var i = 0; i < n; i++) (function (i) { tache.push(setTimeout(function () { frapper(); trembler(); var s = document.createElement('span'); s.textContent = 'Toc.'; toc.appendChild(s); }, 260 + i * 620)); })(i);
      tache.push(setTimeout(function () { mots.textContent = (n === 1 ? 'Oui. ' : 'Non. ') + b.dataset.rep; montrer(); }, 260 + (n - 1) * 620 + 520));
    });
  });
  sonB.addEventListener('click', function () {
    son = !son; sonB.setAttribute('aria-pressed', son); sonB.textContent = son ? 'Couper le son' : 'Entendre les coups';
    if (son) { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); frapper(); }
  });

  /* ---- Alerte submersion : l'eau gagne la table à mesure que l'on descend ---- */
  (function () {
    var cuve = $('.cuve'), img = $('img', cuve), cv = $('canvas', cuve), gl, U = {}, pret = false, vu = false, t = 0, dernier = 0;
    if (calme || !window.IntersectionObserver) return;
    var VS = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
    var FS = 'precision highp float;varying vec2 v;uniform sampler2D i;uniform vec4 c;uniform vec2 s;uniform float n,t;' +
      'float o(vec2 q){return sin(q.x*9.+t*1.3)*.5+sin(q.x*17.-t*1.9+1.7)*.28+sin(q.x*31.+t*2.7+.6)*.14;}' +
      'void main(){vec2 a=vec2(v.x*s.x/s.y,v.y);float l=n+o(a)*.0062;float d=v.y-l;' +
      'float w=smoothstep(-.0012,.0012,d);' +
      'vec2 r=vec2(sin(a.y*23.+t*1.6)+sin(a.y*41.-t*2.1+a.x*7.),cos(a.x*19.+t*1.2)+sin(a.x*33.-t*1.7+a.y*9.))*.0048*min(1.,max(d,0.)*9.+.35);' +
      'vec2 q=v+r*w+vec2(0.,-.028*w);q.y+=(1.-smoothstep(0.,.016,abs(d)))*.022*(1.-w);' +
      'vec3 k=texture2D(i,c.xy+clamp(q,0.,1.)*c.zw).rgb;k*=k;' +
      'float e=pow(abs(sin(a.x*13.+sin(a.y*11.+t*.9)*1.4+t*.6)*sin(a.y*15.+sin(a.x*9.-t*.8)*1.5-t*.5)),.5);' +
      'vec3 u=k*exp(-vec3(2.5,.95,.85)*(.62+max(d,0.)*2.3))*1.25;u+=vec3(.006,.030,.032)*(1.+max(d,0.)*1.5);u+=k*vec3(.10,.26,.22)*(1.-smoothstep(.05,.62,e))*exp(-max(d,0.)*3.6);' +
      'vec3 z=mix(k,u,w);z+=vec3(.62,.50,.33)*(1.-smoothstep(0.,.0042,abs(d+.0012)))*.42;' +
      'gl_FragColor=vec4(sqrt(clamp(z,0.,1.)),1.);}';
    function monter() {
      gl = cv.getContext('webgl', { alpha: false, antialias: false }); if (!gl) return;
      var pr = gl.createProgram(); [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(function (x) { var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(pr, s); });
      gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (x) { gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]); });
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      ['i', 'c', 's', 'n', 't'].forEach(function (x) { U[x] = gl.getUniformLocation(pr, x); }); pret = true;
    }
    cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); pret = false; cuve.classList.remove('vive'); });
    cv.addEventListener('webglcontextrestored', function () { monter(); });
    function tour(m) {
      if (!vu) { dernier = 0; return; }
      requestAnimationFrame(tour);
      if (dernier && m - dernier < 15) return;
      t += Math.min(60, dernier ? m - dernier : 16) / 1000; dernier = m;
      if (!pret) return;
      var r = cuve.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(r.width * k), h = Math.round(r.height * k);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      var ri = img.naturalWidth / img.naturalHeight, rc = r.width / r.height, l = Math.min(1, rc / ri), g = Math.min(1, ri / rc);
      var p = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight + r.height)));       // 0 : elle entre par le bas ; 1 : elle est passée
      var q = Math.max(0, Math.min(1, (p - .22) / .5)); q = q * q * (3 - 2 * q);
      gl.uniform4f(U.c, (1 - l) * .4, (1 - g) * .5, l, g); gl.uniform2f(U.s, r.width, r.height); gl.uniform1f(U.n, 1.02 - q * .72); gl.uniform1f(U.t, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3); cuve.classList.add('vive');
    }
    new IntersectionObserver(function (e) {
      var v = e[e.length - 1].isIntersecting; if (v === vu) return; vu = v;
      if (v) { if (!gl) { if (img.complete && img.naturalWidth) monter(); else img.addEventListener('load', monter, { once: true }); } requestAnimationFrame(tour); }
    }, { rootMargin: '10% 0px' }).observe(cuve);
  })();

  /* ---- le cadenas ---- */
  var sortie = $('.sortie'), cad = $('.cadenas'), etat = $('.etat'), debut = performance.now();
  $$('.molette').forEach(function (m, i) {
    $('.plus', m).addEventListener('click', function () { bouger(i, 1); }); $('.moins', m).addEventListener('click', function () { bouger(i, -1); });
    m.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); bouger(i, e.key === 'ArrowUp' ? 1 : -1); }
      if (/^\d$/.test(e.key)) { e.preventDefault(); var de = +e.key - Cadenas.code[i]; if (de) bouger(i, de); var s = $$('.molette')[i + 1]; if (s) $('.plus', s).focus(); }
    });
    m.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) < 8 || !e.ctrlKey && !m.matches(':focus-within')) return; e.preventDefault(); if (m.t && performance.now() - m.t < 130) return; m.t = performance.now(); bouger(i, e.deltaY < 0 ? 1 : -1); }, { passive: false });
    // on tire un chiffre à la souris : un cran par cinquième de sa hauteur
    var y0 = null;
    m.addEventListener('pointerdown', function (e) { y0 = e.clientY; m.tire = false; });
    m.addEventListener('pointermove', function (e) {
      if (y0 === null || e.pointerType === 'touch') return;
      var d = y0 - e.clientY; if (Math.abs(d) < Math.max(34, m.offsetHeight * .2)) return;
      m.tire = true; bouger(i, d > 0 ? 1 : -1); y0 = e.clientY;
    });
    addEventListener('pointerup', function () { y0 = null; });
    m.addEventListener('click', function (e) { if (m.tire) { e.stopPropagation(); e.preventDefault(); m.tire = false; } }, true);
    m.addEventListener('click', function (e) { if (e.target === m) bouger(i, 1); });                      // le chiffre géant lui-même
    m.addEventListener('pointerenter', function (e) { if (e.pointerType !== 'touch') Cadenas.viser(i); }); m.addEventListener('pointerleave', function () { Cadenas.viser(-1); });
    m.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) Cadenas.viser(i); }); m.addEventListener('focusout', function () { Cadenas.viser(-1); });
  });
  var essais = 0, indice = $('.indice');
  function bouger(i, de) {
    if (Cadenas.ouvert()) return;
    Cadenas.tourner(i, de); etat.textContent = 'Code ' + Cadenas.code.join(' ');
    if (++essais === 12) indice.hidden = false;                       // comme au château : quand on cale, le maître du jeu souffle
  }
  function duree() {
    var s = Math.round((performance.now() - debut) / 1000), m = Math.floor(s / 60); s %= 60;
    return m > 59 ? 'plus d’une heure' : m ? m + (m > 1 ? ' minutes' : ' minute') + (s ? ' et ' + s + (s > 1 ? ' secondes' : ' seconde') : '') : s + ' secondes';
  }
  sortie.addEventListener('ouvert', function () { cad.classList.add('ouvert'); $('.avant').hidden = true; $('.chrono').textContent = duree(); if (calme || !d.classList.contains('scene')) d.classList.add('dehors'); });
  sortie.addEventListener('dehors', function () { var a = $('.apres'); a.hidden = false; $('h2', a).focus({ preventScroll: true }); });

  /* ---- réserver ---- */
  var SALLES = { alerte: [2, 6, 20], esprit: [2, 4, 20], visite: [1, 20, 8] }, f = $('.reserver form'), nb = 4, sortieNb = $('output', f), total = $('.total', f), retour = $('.retour', f);
  function quoi() { return (f.querySelector('[name=quoi]:checked') || {}).value || 'alerte'; }
  function compter() {
    var s = SALLES[quoi()]; nb = Math.max(s[0], Math.min(s[1], nb)); sortieNb.textContent = nb;
    $('.pas .moins', f).disabled = nb <= s[0]; $('.pas .plus', f).disabled = nb >= s[1];
    total.textContent = nb * s[2] + '\u00a0€ à régler sur place' + (quoi() === 'visite' ? ', au plein tarif.' : '.'); retour.textContent = '';
  }
  function choisir(v) { var r = f.querySelector('[value="' + v + '"]'); if (r) { r.checked = true; compter(); } }
  f.addEventListener('change', compter);
  $('.pas .moins', f).addEventListener('click', function () { nb--; compter(); }); $('.pas .plus', f).addEventListener('click', function () { nb++; compter(); });
  function envoyer(e) { e.preventDefault(); retour.textContent = 'Dans cette maquette, rien ne part. Sur le vrai site, le calendrier des créneaux s’ouvrirait ici.'; }
  f.addEventListener('submit', envoyer); $('[type=submit]', f).addEventListener('click', envoyer);
  compter();
})();
