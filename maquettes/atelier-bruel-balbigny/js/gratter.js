// La vieille porte : on gratte la peinture, couche après couche, jusqu'au chêne.
import { guetter } from './usage.js';
import { image, adresse } from './scene.js';
const $ = id => document.getElementById(id), W = 500, H = 625, SEUILS = [1, 1.95, 2.9], calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
const V = `#version 300 es
in vec2 aQ; out vec2 vT; void main() { vT = vec2(aQ.x, 1. - aQ.y); gl_Position = vec4(aQ * 2. - 1., 0., 1.); }`;
const F = `#version 300 es
precision highp float; in vec2 vT; out vec4 sortie; uniform sampler2D uMasque, uChene, uCartes, uBruit; uniform vec4 uEch; uniform vec3 uTeinte; uniform vec2 uPas;
float carte(float i, vec2 t) { return texture(uCartes, vec2(t.x, (clamp(t.y, .002, .998) + i) / 3.)).r; }
// combien de peinture est partie : 0 rien, 1 le brun, 2 le crème, 3 le vert
float parti(vec2 t, out float s) {
  float m = texture(uMasque, t).r * 5., c = (carte(2., t) - .5) * 2.; vec2 q = t * vec2(1., 1.25); vec4 g = texture(uBruit, q * 1.7), e = texture(uBruit, q * 6.1 + .37), f = texture(uBruit, q * vec2(23., 3.1));
  s = m * (1. + .95 * min(c, 0.) + .25 * max(c, 0.)) + smoothstep(0., .5, m) * ((g.r - .5) * 1.5 + (e.g - .5) * 1.3 + (f.b - .5) * .55);
  s = max(s, smoothstep(.30, .95, c + (g.b - .5) * 1.4 + (e.r - .5) * .9) * 1.55 + smoothstep(.80, .93, g.g + (e.b - .5) * .25) * 1.25 * smoothstep(.2, .9, t.y));   // l'usure : les arêtes et quelques éclats
  float w = max(fwidth(s), .02); return smoothstep(1. - w, 1. + w, s) + smoothstep(1.95 - w, 1.95 + w, s) + smoothstep(2.9 - w, 2.9 + w, s);
}
vec3 agx(vec3 c) {
  c = mat3(.842479062253094, .0784335999999992, .0792237451477643, .0423282422610123, .878468636469772, .0791661274605434, .0423756549057051, .0784336, .879142973793104) * c;
  c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0., 1.); vec3 a = c * c, b = a * a; c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
  return mat3(1.19687900512017, -.0980208811401368, -.0990297440797205, -.0528968517574562, 1.15190312990417, -.0989611768448433, -.0529716355144438, -.0980434501171241, 1.15107367264116) * c;
}
void main() {
  float s, s2, k = parti(vT, s), o = parti(vT - uPas, s2), l = carte(0., vT), r = carte(1., vT), c = (carte(2., vT) - .5) * 2.; l = l * l * uEch.x; r = r * r * uEch.y;
  vec2 q = vT * vec2(1., 1.25); vec4 g = texture(uBruit, q * 2.3 + .2), e = texture(uBruit, q * vec2(9., 1.3)), f = texture(uBruit, q * vec2(3.1, 27.));
  vec3 brun = vec3(.088, .036, .017) * (1. + .5 * (g.r - .5) + .35 * (e.g - .5)), creme = vec3(.62, .49, .27) * (1. + .22 * (g.g - .5) + .16 * (e.r - .5)), vert = vec3(.105, .205, .150) * (1. + .4 * (g.b - .5) + .3 * (e.b - .5));
  vec3 bois = texture(uChene, vT).rgb; bois = bois * bois * uEch.z; bois = mix(bois, vert * l * .8, .5 * smoothstep(.635, .77, e.b * .8 + g.r * .2 - .12 * smoothstep(2.9, 4.6, s)));      // un reste de vert dans le fil du bois
  vec3 a = mix(brun, creme, clamp(k, 0., 1.)); a = mix(a, vert, clamp(k - 1., 0., 1.)); float brille = mix(1., .30, clamp(k, 0., 1.)) * (.75 + .5 * g.g); a *= 1. - .10 * clamp(k, 0., 1.) * smoothstep(.55, .75, f.r);
  vec3 p = mix(a * uTeinte * l * (1. + .35 * min(c, 0.)) + r * brille, bois, clamp(k - 2., 0., 1.));
  float bord = clamp(k - o, -1., 1.); p *= 1. - .52 * max(bord, 0.) + .55 * max(-bord, 0.);                              // l'épaisseur de la peinture au bord d'un éclat
  p = agx(p * uEch.w); sortie = vec4(p + (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 200., 1.);
}`;

function bruit(n) {
  const o = new Uint8Array(n * n * 4); let s = 90210; const al = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const a = new Float32Array(n * n); let am = 1; for (let p = 8; p <= n / 2; p *= 2, am *= .72) { const g = Float32Array.from({ length: p * p }, al), q = n / p; for (let y = 0; y < n; y++) { const v = y / q, j = Math.floor(v), f = v - j, fy = f * f * (3 - 2 * f), j0 = j % p * p, j1 = (j + 1) % p * p; for (let x = 0; x < n; x++) { const u = x / q, i = Math.floor(u), e = u - i, fx = e * e * (3 - 2 * e), i0 = i % p, i1 = (i + 1) % p, h = g[j0 + i0] + (g[j0 + i1] - g[j0 + i0]) * fx, b = g[j1 + i0] + (g[j1 + i1] - g[j1 + i0]) * fx; a[y * n + x] += am * (h + (b - h) * fy); } } }
    let m = 0, e = 0; for (const v of a) m += v; m /= a.length; for (const v of a) e += (v - m) ** 2; e = Math.sqrt(e / a.length); for (let i = 0; i < a.length; i++) o[i * 4 + c] = Math.max(0, Math.min(255, 128 + (a[i] - m) / e * 44));
  }
  return o;
}

export function gratter() {
  const boite = $('vantail'), toile = $('porte'), lignes = [...$('couches').children], tout = $('tout'); lignes[0].classList.add('vu');
  // sans la 3D, la porte est une image déjà grattée : on ne propose plus de le faire
  const montrer = v => { boite.classList.toggle('pret', v); tout.hidden = $('consigne').hidden = !v; };
  const guet = guetter(boite, ([e]) => { if (e.isIntersecting) { guet.disconnect(); lancer().catch(e => { console.error(e); montrer(false); lignes.forEach(l => l.classList.add('vu')); }); } }, { rootMargin: '900px' });

  async function lancer() {
    const gl = toile.getContext('webgl2', { alpha: false, antialias: false, preserveDrawingBuffer: !!window.GARDE }); if (!gl) throw Error('pas de webgl2');
    const programme = () => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, V], [gl.FRAGMENT_SHADER, F]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p[t] = h; } gl.linkProgram(p); return p; };
    const pret = async p => { const x = gl.getExtension('KHR_parallel_shader_compile'); if (x) for (let i = 0; i < 900 && !gl.isContextLost() && !gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR); i++) await new Promise(r => setTimeout(r, 10)); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]) || gl.getProgramInfoLog(p)); };
    const premier = programme(), [chene, cartes, ech] = await Promise.all([...['vieille-chene', 'vieille-cartes'].map(n => image(adresse('', n))), window.VIEILLE || fetch('donnees/vieille.json').then(r => r.json())]); await pret(premier);
    const masque = document.createElement('canvas'), m = masque.getContext('2d', { willReadFrequently: true }), grains = bruit(512); masque.width = W; masque.height = H; m.fillStyle = '#000'; m.fillRect(0, 0, W, H);
    const tex = (i, f) => { gl.activeTexture(gl.TEXTURE0 + i); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); f(); return t; }, bords = (r, mip) => { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); };
    const verser = () => { gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, masque); };
    function installer(p) {
      const u = n => gl.getUniformLocation(p, n); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); tex(0, () => { verser(); bords(gl.CLAMP_TO_EDGE); });
      tex(1, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, chene); bords(gl.CLAMP_TO_EDGE, true); }); tex(2, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, cartes); bords(gl.CLAMP_TO_EDGE); }); tex(3, () => { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 512, 512, 0, gl.RGBA, gl.UNSIGNED_BYTE, grains); bords(gl.REPEAT, true); });
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); const q = gl.getAttribLocation(p, 'aQ'); gl.enableVertexAttribArray(q); gl.vertexAttribPointer(q, 2, gl.FLOAT, false, 0, 0);
      gl.useProgram(p); ['uMasque', 'uChene', 'uCartes', 'uBruit'].forEach((n, i) => gl.uniform1i(u(n), i)); gl.uniform4f(u('uEch'), ...ech.echelles); gl.uniform3f(u('uTeinte'), ...ech.teinte); gl.uniform2f(u('uPas'), -.0016, -.0013);
    }
    installer(premier);

    // la lame : une ligne de dents inégales, tirée dans le sens du geste
    const dents = Float32Array.from({ length: 64 }, (_, i) => .45 + .55 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * .61 + 1))), LAME = 62;
    // ce qui est déjà parti sous la lame, compté comme dans le nuanceur : la ligne d'une couche s'écrit quand on la voit, pas avant
    const usure = (x, y) => { const c = 26, d = m.getImageData(Math.max(0, Math.min(W - c, x - c / 2)) | 0, Math.max(0, Math.min(H - c, y - c / 2)) | 0, c, c).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; return s / (c * c) / 51; };
    const eclats = []; let sale = true, anime = 0, passe = null, avant = 0, vus = 1, main = false;
    function racler(x0, y0, x1, y1, force, lame = LAME, d0 = 0) {
      const d = Math.hypot(x1 - x0, y1 - y0); if (d < .5) return; const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a), ny = Math.cos(a), v = Math.min(1, 26 / (d + 12)) * force; m.save(); m.globalCompositeOperation = 'lighter'; m.lineCap = 'butt';
      for (let i = 0; i < 31; i++) { const e = (i / 30 - .5) * lame, f = dents[(i * 2 + d0 + (Math.floor((x0 + y0) / 90) * 7)) % 64 | 0] * (1 - .85 * Math.pow(Math.abs(i / 15 - 1), 4)), g = Math.round(255 * v * f * .20); if (g < 1) continue; m.strokeStyle = `rgb(${g},${g},${g})`; m.lineWidth = lame / 30 + .7; m.beginPath(); m.moveTo(x0 + nx * e, y0 + ny * e); m.lineTo(x1 + nx * e, y1 + ny * e); m.stroke(); }
      m.restore(); sale = true; const haut = usure((x0 + x1) / 2, (y0 + y1) / 2), n = 1 + SEUILS.filter(s => haut > s + .2).length; while (vus < n) lignes[vus++].classList.add('vu');
      if (!calme && haut < 3.7) for (let i = 0; i < d / 9 && eclats.length < 140; i++) { const e = (Math.random() - .5) * LAME, c = haut < 1 ? 0 : haut < 1.95 ? (Math.random() < .5 ? 0 : 1) : haut < 2.9 ? (Math.random() < .5 ? 1 : 2) : 2; eclats.push({ x: x1 + nx * e, y: y1 + ny * e, vx: Math.cos(a) * 60 * Math.random() + (Math.random() - .5) * 50, vy: Math.sin(a) * 40 * Math.random() - 30 * Math.random(), a: Math.random() * 6, va: (Math.random() - .5) * 14, r: 1.6 + 4.2 * Math.random() ** 2, c, k: .35 + .5 * Math.random() }); }
    }
    const pluie = document.createElement('canvas'), z = pluie.getContext('2d'); pluie.className = 'eclats'; pluie.setAttribute('aria-hidden', 'true'); boite.append(pluie);
    const taille = () => { const r = Math.min(devicePixelRatio || 1, 2), l = boite.clientWidth, h = boite.clientHeight; toile.width = Math.min(1300, Math.round(l * r)); toile.height = Math.round(toile.width * h / l); pluie.width = Math.round(l * r); pluie.height = Math.round(h * r); sale = true; dessiner(); };
    const TEINTES = ['#4b2f20', '#d9c795', '#5b7a68'];
    function dessiner() { if (sale) { verser(); gl.viewport(0, 0, toile.width, toile.height); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); sale = false; } }
    function tour(t) {
      const dt = Math.min(.05, (t - avant) / 1000 || .016); avant = t; if (passe && passe(dt)) passe = null; dessiner(); const r = pluie.width / W; z.clearRect(0, 0, pluie.width, pluie.height);
      for (let i = eclats.length - 1; i >= 0; i--) { const e = eclats[i]; e.vy += 900 * dt; e.vx *= 1 - 1.5 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.a += e.va * dt; if (e.y > H + 10) { eclats.splice(i, 1); continue; } z.save(); z.translate(e.x * r, e.y * r); z.rotate(e.a); z.scale(1, e.k * Math.cos(e.a * 1.3)); z.fillStyle = TEINTES[e.c]; z.beginPath(); z.moveTo(-e.r * r, -e.r * .5 * r); z.lineTo(e.r * .3 * r, -e.r * r); z.lineTo(e.r * r, e.r * .2 * r); z.lineTo(-e.r * .2 * r, e.r * .9 * r); z.fill(); z.restore(); }
      anime = passe || eclats.length || sale ? requestAnimationFrame(tour) : 0;
    }
    const reveiller = () => { if (!anime) { avant = performance.now(); anime = requestAnimationFrame(tour); } };
    const point = e => { const r = toile.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; }; let der = null;
    boite.addEventListener('pointermove', e => { const [x, y] = point(e); if (e.pointerType !== 'mouse' && !main) return; if (der) { racler(der[0], der[1], x, y, e.pointerType !== 'mouse' ? 1.15 : e.buttons & 1 ? 1.5 : .62); reveiller(); } der = [x, y]; });
    boite.addEventListener('pointerdown', e => { main = true; der = point(e); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) boite.addEventListener(n, () => { main = false; der = null; }); boite.addEventListener('dragstart', e => e.preventDefault());
    // une passe de lame toute seule, le long d'une suite de points
    const suivre = (P, duree, force) => { let t = 0, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = L[L.length - 1], ou = d => { let i = 1; while (i < P.length - 1 && L[i] < d) i++; const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f]; }; let d0 = 0; return dt => { t += dt / duree; const d1 = T * Math.min(1, t); let d = d0; while (d < d1 - .5) { const e = Math.min(d1, d + 12); racler(...ou(d), ...ou(e), force); d = e; } d0 = d1; return t >= 1; }; };
    // quelques coups de grattoir pour commencer, de haut en bas, jamais deux pareils : la lame mord peu à peu, puis se lève.
    // Ils vont au bout même si la souris passe par là : sinon l'on ne verrait jamais le chêne sans insister.
    const DEPART = [[139, 74, 121, 286, 56, 0], [97, 128, 106, 262, 40, 9], [166, 96, 158, 252, 44, 21], [118, 62, 131, 214, 50, 33], [150, 132, 143, 304, 48, 5], [109, 104, 117, 244, 46, 17], [134, 112, 128, 272, 60, 40], [160, 146, 150, 238, 36, 27], [121, 138, 124, 256, 44, 12], [139, 126, 133, 232, 40, 50], [127, 152, 129, 262, 34, 3]];
    const morsure = v => Math.min(1, .12 + v / .22) * (1 - .9 * Math.max(0, (v - .74) / .26) ** 1.5);
    const coups = (C, duree, force) => { let i = 0, t = 0; const n = C.length; return dt => { t += dt / duree * n; while (i < n && t >= i) { const c = C[i], f = Math.min(1, (t - i) / .74), p = c.p || 0, d = Math.hypot(c[2] - c[0], c[3] - c[1]), e = v => 1 - (1 - v) * (1 - v); for (let a = p; a < f - 1e-6;) { const z = Math.min(f, a + 9 / d), o = v => [c[0] + (c[2] - c[0]) * e(v) + 2.4 * Math.sin(v * 5 + i * 2), c[1] + (c[3] - c[1]) * e(v)]; racler(...o(a), ...o(z), force * morsure(e((a + z) / 2)), c[4], c[5]); a = z; } c.p = f; if (t < i + 1) break; c.p = 0; i++; } return i >= n; }; };
    let decape = false; const tetu = () => { const P = []; for (let y = 18, s = 0; y < H + 30; y += 36, s ^= 1) P.push([s ? W + 20 : -20, y], [s ? -20 : W + 20, y]); return P; };
    tout.addEventListener('click', () => { if (decape) { passe = null; m.fillStyle = '#000'; m.fillRect(0, 0, W, H); sale = true; decape = false; tout.textContent = 'Tout décaper'; reveiller(); return; } decape = true; tout.textContent = 'Repeindre'; const f = suivre(tetu(), calme ? .01 : 2.4, 6); passe = f; reveiller(); });
    taille(); new ResizeObserver(taille).observe(boite); montrer(true); window.VANTAIL = { racler, dessiner: () => { sale = true; dessiner(); }, depart: () => { const f = coups(DEPART, 1, 1.35); while (!f(.02)); eclats.length = 0; sale = true; dessiner(); }, tout: () => { const f = suivre(tetu(), 1, 6); while (!f(.05)); eclats.length = 0; sale = true; dessiner(); } };
    // un téléphone longtemps en veille reprend sa carte graphique, puis la rend : la porte revient comme on l'a laissée
    toile.addEventListener('webglcontextlost', e => { e.preventDefault(); montrer(false); });
    toile.addEventListener('webglcontextrestored', async () => { try { const p = programme(); await pret(p); installer(p); sale = true; dessiner(); montrer(true); } catch (e) { console.error(e); } });
    if (calme) { VANTAIL.depart(); return; }
    const vue = new IntersectionObserver(([e]) => { if (e.isIntersecting) { vue.disconnect(); setTimeout(() => { if (!passe && !decape) { passe = coups(DEPART, 3.4, 1.35); reveiller(); } }, 350); } }, { threshold: .45 }); vue.observe(boite);
  }
}
