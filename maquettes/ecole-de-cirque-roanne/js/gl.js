/* Une seule carte graphique pour toute la page : une toile cachée, recopiée dans la toile de chaque pièce. */
(function () {
  "use strict";
  const E = (window.ECR = window.ECR || {});

  E.programme = function (gl, vs, fs) {
    const s = (t, src) => {
      const x = gl.createShader(t);
      gl.shaderSource(x, src);
      gl.compileShader(x);
      return x;
    };
    const a = s(gl.VERTEX_SHADER, vs), b = s(gl.FRAGMENT_SHADER, fs), id = gl.createProgram();
    gl.attachShader(id, a);
    gl.attachShader(id, b);
    gl.linkProgram(id);
    const u = {};
    const p = {
      id,
      pret() {
        const x = gl.getExtension("KHR_parallel_shader_compile");
        return !x || gl.getProgramParameter(id, x.COMPLETION_STATUS_KHR);
      },
      verifie() {
        if (gl.isContextLost()) return false;
        if (!gl.getProgramParameter(id, gl.LINK_STATUS)) {
          console.error("nuanceur :", gl.getShaderInfoLog(a) || "", gl.getShaderInfoLog(b) || "", gl.getProgramInfoLog(id) || "");
          return false;
        }
        return true;
      },
      u(n) {
        if (!(n in u)) u[n] = gl.getUniformLocation(id, n);
        return u[n];
      },
    };
    return p;
  };

  E.PLEIN = `#version 300 es
precision highp float;
uniform vec4 zone; // x0, y0, x1, y1 en mètres
out vec2 m;
void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);m=mix(zone.xy,zone.zw,p*.5+.5);}`;

  E.texture = function (gl, img, { lineaire = true, mip = true, repete = false, flip = false } = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, flip);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : lineaire ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, lineaire ? gl.LINEAR : gl.NEAREST);
    const w = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w);
    return t;
  };

  /* un fichier du site, ou sa copie rangée dans la page quand tout tient en un seul fichier */
  E.fichier = async function (url) {
    const d = E.dedans && E.dedans[url];
    if (!d) {
      const r = await fetch(url);
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.blob();
    }
    const [type, corps] = d.slice(5).split(";base64,"), b = atob(corps);
    return new Blob([Uint8Array.from(b, (c) => c.charCodeAt(0))], { type });
  };
  /* image lue telle quelle : ni profil de couleur, ni multiplication par la transparence.
     Les Safari d'avant 2023 refusent ces réglages : une image ordinaire donne le même résultat, un peu moins vite */
  E.image = async (blob) => {
    try {
      return await createImageBitmap(blob, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    } catch (e) {
      const i = new Image(), u = URL.createObjectURL(blob);
      i.src = u;
      await i.decode();
      setTimeout(() => URL.revokeObjectURL(u), 20000);
      return i;
    }
  };
  E.charge = async (url) => E.image(await E.fichier(url));
})();
