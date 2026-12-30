// L'atelier en direct : chargement, dessin, qualité. La page dit où est l'œil (chemin.js) et quand dessiner.
import { PIECE, SALLE, PEINT, ECRIT, TRAIT, POUSSIERE, HALO } from './nuances.js';
import { regard } from './chemin.js';

const IMAGES_ = ['nuit-escalier', 'nuit-salle', 'jour1-escalier', 'jour1-salle', 'soleil-escalier', 'soleil-salle', 'chene', 'grains', 'taches', 'craie'], SUITE = ['jour2-escalier', 'jour2-salle', 'jour2-ouvrages', 'soleil-ouvrages'];
export const adresse = (base, n, petit) => (window.IMAGES && IMAGES[n]) || `${base}img/${n}${petit && n === 'chene' ? '-p' : ''}.webp`;

// une image prête pour la carte graphique, réduite si l'appareil est petit
export async function image(src, cote) {
  const b = await fetch(src).then(r => { if (!r.ok) throw Error(r.status); return r.blob(); });
  if (window.createImageBitmap) try { const i = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); if (!cote || i.width <= cote) return i; const p = await createImageBitmap(i, { resizeWidth: cote, resizeHeight: Math.round(i.height * cote / i.width), resizeQuality: 'medium' }).catch(() => null); if (p && p.width === cote) { i.close(); return p; } return i; } catch (e) { /* on passe par une balise */ }
  const u = URL.createObjectURL(b), i = new Image(); i.src = u; await i.decode(); URL.revokeObjectURL(u); return i;
}
async function deplier(b64) { const o = Uint8Array.from(atob(b64), c => c.charCodeAt(0)); return new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
// les nombres sont rangés en écarts d'une ligne à l'autre, octet par octet
function desserrer(o, [d, n, l], N, T) {
  const r = new T(N * n), masque = l === 3 ? 0xffffff : l === 2 ? 0xffff : 0xff;
  for (let c = 0; c < n; c++) { let v = 0; const a = d + c * N, b = a + n * N, e = b + n * N; for (let i = 0; i < N; i++) { const z = o[a + i] | (l > 1 ? o[b + i] << 8 : 0) | (l > 2 ? o[e + i] << 16 : 0); v = (v + ((z >>> 1) ^ -(z & 1))) & masque; r[i * n + c] = v; } }
  return r;
}
export async function charger(base = '', donnees, petit = false) {
  const cote = n => petit ? (n === 'chene' ? 1024 : n.startsWith('soleil-salle') ? 2048 : n.startsWith('soleil') ? 1536 : n.startsWith('nuit') || n.startsWith('jour') ? 1024 : n === 'craie' ? 1536 : 0) : 0;
  const json = donnees || fetch(base + 'donnees/scene.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }), lum = window.LUMIERE || fetch(base + 'donnees/lumiere.json').then(r => r.json());
  const prend = L => Promise.all(L.map(n => image(adresse(base, n, petit), cote(n)).then(i => [n, i]))).then(Object.fromEntries), un = prend(IMAGES_);
  const [meta, ech, im] = await Promise.all([json, lum, un]); const o = await deplier(meta.gz); meta.gz = null;
  const G = {}; for (const g of ['escalier', 'ouvrages']) { const m = meta[g]; G[g] = { P: desserrer(o, m.P, m.n, Uint16Array), N: desserrer(o, m.N, m.n, Int8Array), L: desserrer(o, m.L, m.n, Uint16Array), U: desserrer(o, m.U, m.n, Int16Array), M: desserrer(o, m.M, m.n, Uint8Array), I: desserrer(o, m.I, m.t * 3, Uint32Array) }; }
  const j = meta.traits; G.traits = { A: desserrer(o, j.A, j.n, Uint16Array), M: desserrer(o, j.M, j.n, Int16Array) };
  const fonds = {}, of = ech.gz ? await deplier(ech.gz) : null; for (const n of ['nuit-salle', 'jour1-salle', 'jour2-salle']) { const f = ech[`fond-${n}`]; if (!f) continue; const [, , , c, m] = f, v = desserrer(of, f, c * c, Uint16Array), r = new Float32Array(c * c * 4); for (let i = 0; i < c * c; i++) for (let k = 0; k < 3; k++) r[i * 4 + k] = (v[i * 3 + k] / 65535) ** 2 * m; fonds[n] = { c, r }; }
  return { meta, ech, im, G, fonds, agx: desserrer(o, meta.agx, 32768, Uint8Array), suite: () => prend(SUITE) };
}

// Chaque mot dans sa propre petite image. corps en points, marge comprise ; les lettres sont aussi dans la page pour les lecteurs d'écran.
export function peindre(mots, police, corps = 620) {
  return mots.map(t => { const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = `${corps}px ${police}`; const w = g.measureText(t).width, m = Math.round(corps * .06); let k = Math.min(1, 2048 / (w + 2 * m)); const e = corps * k; c.width = Math.ceil((w + 2 * m) * k); c.height = Math.ceil(e * 1.12); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.font = `${e}px ${police}`; g.textBaseline = 'alphabetic'; g.fillText(t, m * k, e * .84); return { c, l: c.width / e, h: c.height / e, x: m * k / e, b: 1.12 - .84, t_: w / corps }; });
}

export function ouvrir(toile, reglages = {}) {
  const gl = toile.getContext('webgl2', { antialias: reglages.lisse !== false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!reglages.garde }); if (!gl) return null;
  const prog = ([v, f], nom) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); p[t] = h; } gl.linkProgram(p); p.nom = nom; return p; };
  const P = { piece: prog(PIECE, 'piece'), salle: prog(SALLE, 'salle'), peint: prog(PEINT, 'peint'), ecrit: prog(ECRIT, 'ecrit'), trait: prog(TRAIT, 'trait'), poussiere: prog(POUSSIERE, 'poussiere'), halo: prog(HALO, 'halo') }, x = gl.getExtension('KHR_parallel_shader_compile');
  const prets = async () => { if (x) for (const p of Object.values(P)) for (let i = 0; i < 1200 && !gl.isContextLost() && !gl.getProgramParameter(p, x.COMPLETION_STATUS_KHR); i++) await new Promise(r => setTimeout(r, 8)); };
  return { gl, P, prets };
}

export function creer(toile, D, mots, ouvert) {
  const { gl, P } = ouvert, { meta, ech, im, G } = D, aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  for (const p of Object.values(P)) {
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) { console.error(p.nom, gl.getShaderInfoLog(p[gl.VERTEX_SHADER]), gl.getShaderInfoLog(p[gl.FRAGMENT_SHADER]), gl.getProgramInfoLog(p)); return null; }
    p.u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); p.u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); }
  }
  // ---- textures : une unité par nom, les mêmes pour tous les programmes
  const unites = ['uAgx', 'uGrains', 'uBois', 'uNuit', 'uJour1', 'uJour2', 'uSoleil', 'uTaches', 'uCraie', 'uMot', 'uFondN', 'uFondJ1', 'uFondJ2'], U = Object.fromEntries(unites.map((n, i) => [n, i])), GRIS = [gl.R8, gl.RED, gl.UNSIGNED_BYTE], RVB = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  const tex = (src, fmt, rep = gl.CLAMP_TO_EDGE, an = 1) => { const uni = src ? 0 : fmt || [0, 0, 0, 255]; gl.activeTexture(gl.TEXTURE15); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (src) { gl.texImage2D(gl.TEXTURE_2D, 0, ...fmt, src); gl.generateMipmap(gl.TEXTURE_2D); } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(uni)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, rep); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, rep); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (aniso && an > 1) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(an, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); if (src && src.close) src.close(); return t; };
  const noir = tex(null), blanc = tex(null, [255, 255, 255, 255]), T = { noir, chene: tex(im.chene, RVB, gl.REPEAT, 8), grains: tex(im.grains, RVB, gl.REPEAT, 8), taches: tex(im.taches, GRIS, gl.CLAMP_TO_EDGE, 4), craie: tex(im.craie, GRIS, gl.CLAMP_TO_EDGE, 8) };
  for (const n of ['nuit-escalier', 'nuit-salle', 'jour1-escalier', 'jour1-salle']) T[n] = tex(im[n], RVB); for (const n of ['soleil-escalier', 'soleil-salle']) T[n] = tex(im[n], GRIS);
  // les murs et le sol : un fond très doux en nombres fins, que l'image du détail vient seulement nuancer
  for (const n of Object.keys(D.fonds)) { const { c, r } = D.fonds[n], t = T[`fond-${n}`] = gl.createTexture(); gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, c, c, 0, gl.RGBA, gl.FLOAT, r); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); }
  const agx = gl.createTexture(), rgba = new Uint8Array(32768 * 4); for (let i = 0; i < 32768; i++) { rgba[i * 4] = D.agx[i * 3]; rgba[i * 4 + 1] = D.agx[i * 3 + 1]; rgba[i * 4 + 2] = D.agx[i * 3 + 2]; rgba[i * 4 + 3] = 255; }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_3D, agx); gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, 32, 32, 32, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_R, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_3D, k, v);
  const lier = (n, t) => { gl.activeTexture(gl.TEXTURE0 + U[n]); gl.bindTexture(gl.TEXTURE_2D, t); }; lier('uGrains', T.grains); lier('uBois', T.chene); lier('uTaches', T.taches); lier('uCraie', T.craie);
  // ---- maillages
  const tampon = (a, c = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(c, b); gl.bufferData(c, a, gl.STATIC_DRAW); return b; }, vao = f => { const v = gl.createVertexArray(); gl.bindVertexArray(v); f(); gl.bindVertexArray(null); return v; }, att = (i, n, t, norm, pas = 0, o = 0) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, t, norm, pas, o); };
  const V = {}; for (const g of ['escalier', 'ouvrages']) { const q = G[g]; V[g] = vao(() => { tampon(q.P); att(0, 3, gl.UNSIGNED_SHORT, true, 0); tampon(q.N); att(1, 3, gl.BYTE, true, 0); tampon(q.L); att(2, 2, gl.UNSIGNED_SHORT, true, 0); tampon(q.U); att(3, 2, gl.SHORT, false, 0); tampon(q.M); gl.enableVertexAttribArray(4); gl.vertexAttribIPointer(4, 2, gl.UNSIGNED_BYTE, 0, 0); tampon(q.I, gl.ELEMENT_ARRAY_BUFFER); }); }
  const S = meta.salle, sv = new Float32Array(S.V.flatMap((p, i) => [...p, ...S.N[i], ...S.U[i], S.M[i]])); V.salle = vao(() => { tampon(sv); att(0, 3, gl.FLOAT, false, 36, 0); att(1, 3, gl.FLOAT, false, 36, 12); att(2, 2, gl.FLOAT, false, 36, 24); att(3, 1, gl.FLOAT, false, 36, 32); tampon(new Uint16Array(S.F.flat()), gl.ELEMENT_ARRAY_BUFFER); }); const nS = S.F.length * 3;
  V.carre = vao(() => { tampon(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); att(0, 2, gl.FLOAT, false); });
  V.traits = vao(() => { tampon(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); att(0, 2, gl.FLOAT, false); tampon(G.traits.A); att(1, 3, gl.UNSIGNED_SHORT, true, 12); att(2, 3, gl.UNSIGNED_SHORT, true, 12, 6); tampon(G.traits.M); att(3, 3, gl.SHORT, false); for (const i of [1, 2, 3]) gl.vertexAttribDivisor(i, 1); });
  const nG = 520, gr = new Float32Array(nG * 8); let gs = 11; for (let i = 0; i < gr.length; i++) gr[i] = (gs = (gs * 16807) % 2147483647) / 2147483647; V.grains = vao(() => { tampon(gr); att(0, 4, gl.FLOAT, false, 32, 0); att(1, 4, gl.FLOAT, false, 32, 16); });
  let M = []; const lettres = m => { for (const q of M) gl.deleteTexture(q.t); M = m.map(q => ({ ...q, t: tex(q.c, GRIS, gl.CLAMP_TO_EDGE, 8), c: null })); }; lettres(mots);
  // ---- constantes
  const [y0, , , xg] = meta.porte; for (const p of Object.values(P)) { gl.useProgram(p); const u = p.u; for (const n of unites) if (u[n] !== undefined) gl.uniform1i(u[n], U[n]); if (u.uVers) gl.uniform3fv(u.uVers, meta.soleil); if (u.uAmpoule) gl.uniform3fv(u.uAmpoule, meta.ampoule); if (u.uMur) gl.uniform4f(u.uMur, ...meta.mur, 0); if (u.uSol) gl.uniform4fv(u.uSol, meta.sol); if (u.uPlan) gl.uniform4fv(u.uPlan, meta.craie); if (u.uCouleurs) gl.uniform3fv(u.uCouleurs, meta.couleurs.flat()); }
  const E = (g, k) => ech[`${k}-${g}`] || 0; let complet = false;
  const ajouter = (n, i) => { T[n] = tex(i, n.startsWith('soleil') ? GRIS : RVB); };

  // etat : { lampe, jour (0 à 1), porte (bord ouvert, en mètres), second (0 à 1 : l'autre vantail), mots : [[place, passe, force]...], temps, expo }
  function dessiner(vue, e) {
    const l = toile.width, h = toile.height, { VP, A } = regard(vue, l, h), j2 = complet ? e.second : 0, etat = [e.lampe, e.jour * (1 - j2), e.jour * j2];
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, l, h); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); const bas = Math.max(0, Math.min(1, -A[2] * 1.8 - .5)), dehors = [.9 - .04 * bas, .92 - .11 * bas, .95 - .23 * bas]; gl.clearColor(...dehors.map(v => v * e.jour), 1);   // le ciel, ou le sol de la cour si l'on regarde vers le bas
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const prend = p => { gl.useProgram(p); const u = p.u; gl.uniformMatrix4fv(u.uVP, false, VP); if (u.uCam) gl.uniform3f(u.uCam, vue.x, vue.y, vue.z); if (u.uEtat) gl.uniform3fv(u.uEtat, etat); if (u.uPorte) gl.uniform4f(u.uPorte, y0, e.porte, e.haute, xg); if (u.uEcran) gl.uniform4f(u.uEcran, l, h, e.expo, e.temps % 600); if (u.uContraste) gl.uniform2f(u.uContraste, e.contraste || 1, e.coin || 0); if (u.uTexte) { gl.uniform4fv(u.uTexte, e.texte || [0, 0, 0, 0]); gl.uniform1f(u.uAppui, e.appui || 0); } return u; };
    let u = prend(P.piece);
    const groupe = (g, de, n) => { const m = meta[g]; gl.uniform3fv(u.uBas, m.bas); gl.uniform3fv(u.uEtendue, m.etendue); const j1 = T[`jour1-${g}`] ? 'jour1' : 'jour2'; lier('uNuit', T[`nuit-${g}`] || noir); lier('uJour1', T[`${j1}-${g}`] || noir); lier('uJour2', T[`jour2-${g}`] || T[`${j1}-${g}`] || noir); lier('uSoleil', T[`soleil-${g}`] || noir); gl.uniform4f(u.uEch, E(g, 'nuit'), E(g, j1) * (j1 === 'jour2' ? .42 : 1), E(g, 'jour2') || E(g, 'jour1'), 1); gl.bindVertexArray(V[g]); gl.drawElements(gl.TRIANGLES, n * 3, gl.UNSIGNED_INT, de * 12); };
    groupe('escalier', 0, meta.escalier.t); if (complet && e.meubles) groupe('ouvrages', 0, meta.ouvrages.opaque);
    u = prend(P.salle); const g = 'salle'; lier('uNuit', T['nuit-salle']); lier('uJour1', T['jour1-salle']); lier('uJour2', T['jour2-salle'] || T['jour1-salle']); lier('uSoleil', T['soleil-salle']); lier('uFondN', T['fond-nuit-salle']); lier('uFondJ1', T['fond-jour1-salle']); lier('uFondJ2', T[T['jour2-salle'] ? 'fond-jour2-salle' : 'fond-jour1-salle']); const es = [E(g, 'nuit'), E(g, 'jour1'), E(g, 'jour2') || E(g, 'jour1'), 1]; gl.uniform4fv(u.uEch, es); gl.uniform1f(u.uTrace, e.craie ?? 1); gl.bindVertexArray(V.salle); gl.drawElements(gl.TRIANGLES, nS, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false);
    u = prend(P.peint); gl.uniform4fv(u.uEch, es); gl.uniform3fv(u.uTeinte, e.teinte || [.0135, .068, .405]); gl.bindVertexArray(V.carre); e.mots.forEach(([x, z, c, passe, force], i) => { const m = M[i]; if (!m || passe <= 0 || force <= 0) return; lier('uMot', m.t); gl.uniform4f(u.uPose, x - m.x * c, z - m.b * c, m.l * c, m.h * c); gl.uniform2f(u.uPasse, passe, force); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    if (complet && e.meubles) {                                 // les joints du bois, puis les vitres
      u = prend(P.trait); gl.uniform3fv(u.uBas, meta.ouvrages.bas); gl.uniform3fv(u.uEtendue, meta.ouvrages.etendue); gl.blendFuncSeparate(gl.DST_COLOR, gl.SRC_ALPHA, gl.ZERO, gl.ONE); gl.bindVertexArray(V.traits); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, meta.traits.n);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); u = prend(P.piece); groupe('ouvrages', meta.ouvrages.opaque, meta.ouvrages.t - meta.ouvrages.opaque);
    }
    // les autres écrits : { mot (numéro, ou -1 pour un trait), o (pied de la première lettre), x (sens de lecture), z (vers le haut), c (corps), l (longueur du trait), encre, craie, passe }
    if (e.ecrits?.length) { u = prend(P.ecrit); gl.blendFuncSeparate(gl.DST_COLOR, gl.SRC_ALPHA, gl.ZERO, gl.ONE); gl.bindVertexArray(V.carre); for (const q of e.ecrits) { const m = q.mot < 0 ? { t: blanc, x: 0, b: 0, l: q.l / q.c, h: 1 } : M[q.mot]; if (!m || q.passe <= 0) continue; lier('uMot', m.t); const dx = m.x * q.c, dz = m.b * q.c; gl.uniform3f(u.uO, ...q.o.map((v, i) => v - q.x[i] * dx - q.z[i] * dz)); gl.uniform3f(u.uX, ...q.x.map(v => v * m.l * q.c)); gl.uniform3f(u.uZ, ...q.z.map(v => v * m.h * q.c)); gl.uniform3fv(u.uEncre, q.encre); gl.uniform4f(u.uPasse, q.passe, q.force ?? 1, q.craie || 0, q.grain || .21); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_COLOR, gl.ZERO, gl.ONE);
    if (e.jour > .02) { u = prend(P.poussiere); const d = 3.1; gl.uniform4f(u.uZone, vue.x + A[0] * d, vue.y + A[1] * d, vue.z + A[2] * d, 6.4); gl.uniform1f(u.uFoc, l / vue.k / 2); gl.bindVertexArray(V.grains); gl.drawArrays(gl.POINTS, 0, nG); }
    if (e.lampe > .01) { u = prend(P.halo); const r = .62, f = e.lampe * (1 - .72 * e.jour); gl.uniform4f(u.uTaille, r / vue.k, r * l / h / vue.k, f, 0); gl.bindVertexArray(V.carre); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(null); return VP;
  }
  return { gl, dessiner, ajouter, complet: () => { complet = true; }, lettres, mots: () => M, lire: (x, y, l, h) => { const b = new Uint8Array(l * h * 4); gl.readPixels(x, y, l, h, gl.RGBA, gl.UNSIGNED_BYTE, b); return b; }, attendre: () => { const b = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b); } };
}
