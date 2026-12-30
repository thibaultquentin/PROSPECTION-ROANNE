// Le strict nécessaire pour dessiner en WebGL2 : des programmes courts, compilés tous ensemble, des images, un rectangle.
export function ouvre(toile, options = {}) {
  const gl = toile.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance", ...options });
  if (!gl) return null;
  gl.para = gl.getExtension("KHR_parallel_shader_compile");
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return gl;
}

const TETE = "#version 300 es\nprecision highp float; precision highp int; precision highp sampler2D;\n";

// Un programme se prépare sans bloquer ; `pret()` dit quand on peut s'en servir.
export function programme(gl, sommets, fragments) {
  const p = gl.createProgram(), S = [[gl.VERTEX_SHADER, sommets], [gl.FRAGMENT_SHADER, fragments]].map(([t, s]) => { const x = gl.createShader(t); gl.shaderSource(x, TETE + s); gl.compileShader(x); gl.attachShader(p, x); return x; });
  gl.linkProgram(p);
  const lieux = {}, o = {
    p, pret: () => !gl.para || gl.getProgramParameter(p, gl.para.COMPLETION_STATUS_KHR) !== false || gl.isContextLost(),
    verifie() { if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(S.map(x => gl.getShaderInfoLog(x)).join("\n") + gl.getProgramInfoLog(p)); return o; },
    // Règle les valeurs d'un coup : un nombre, une liste de 2 à 4 nombres, ou 9 pour une matrice.
    met(v) {
      gl.useProgram(p);
      for (const n in v) {
        if (!(n in lieux)) lieux[n] = gl.getUniformLocation(p, n);
        const l = lieux[n], x = v[n]; if (l === null) continue;
        if (typeof x === "number") gl.uniform1f(l, x); else if (typeof x === "boolean") gl.uniform1i(l, x ? 1 : 0);
        else if (x.length === 9) gl.uniformMatrix3fv(l, false, x); else gl["uniform" + x.length + "fv"](l, x);
      }
      return o;
    },
    image(n, place, t) { gl.useProgram(p); if (!(n in lieux)) lieux[n] = gl.getUniformLocation(p, n); gl.activeTexture(gl.TEXTURE0 + place); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(lieux[n], place); return o; }
  };
  return o;
}

export function texture(gl, source, { mip = false, repete = false } = {}) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  const c = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, c); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, c);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, source instanceof HTMLImageElement);
  if (source) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); if (mip) gl.generateMipmap(gl.TEXTURE_2D); }
  return t;
}

// Une image prête à poser : couleurs déjà multipliées par la transparence, sans correction de couleur. Un vieux Safari refuse ces réglages : on passe alors par une image ordinaire.
export async function decode(blob) {
  try { return await createImageBitmap(blob, { premultiplyAlpha: "premultiply", colorSpaceConversion: "none" }); }
  catch (e) { const i = new Image(), u = URL.createObjectURL(blob); i.src = u; await i.decode(); URL.revokeObjectURL(u); return i; }
}

// Un rectangle de l'écran, en pixels de la toile : `boite` = gauche, haut, largeur, hauteur.
export const RECTANGLE = `uniform vec4 boite; uniform vec2 toile; out vec2 uv; out vec2 px;
void main(){ vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); uv = c; px = boite.xy + c * boite.zw; gl_Position = vec4(px / toile * 2. - 1., 0., 1.); gl_Position.y = -gl_Position.y; }`;
export const rectangle = gl => gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

export const pret = async (...P) => { while (P.some(p => !p.pret())) await new Promise(r => setTimeout(r, 12)); P.forEach(p => p.verifie()); };
