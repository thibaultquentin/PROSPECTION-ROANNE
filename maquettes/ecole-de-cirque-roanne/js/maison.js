/* La maison des cinq interdits : une maison de poupée la nuit, une lampe par pièce, et l'ombre de l'enfant qui fait la bêtise.
   Le décor vient de Blender (une image de nuit, une image par lampe) ; l'ombre et les objets qui bougent sont en direct. */
(function () {
  "use strict";
  const E = window.ECR, { V, doux, mele, borne } = E, MO = E.moteur, J = E.MAISON;
  const PR = 2.1, CZ = 22, CY = 3.75; // profondeur d'une pièce ; l'appareil est en (0, CY, CZ), l'ouverture de la maison en z = 0
  const Y1 = 2.48, Y2 = 4.96, ORIG = [[-1.705, 0], [1.705, 0], [-1.705, Y1], [1.705, Y1], [0, Y2]];
  const LAMPE = [[-0.02, 1.5, 2.7, 1], [0.1, 1.5, 2.7, 1], [0.02, 1.5, 2.7, 1], [1.15, 1.6, 2.1, 1], [0.62, 1.35, 2.7, 1]];
  /* la part de l'image qui revient à chaque pièce : x0, y0, x1, y1 */
  const CASE = [[-3.52, -0.12, 0, 2.415], [0, -0.12, 3.52, 2.415], [-3.52, 2.415, 0, Y2 - 0.03], [0, 2.415, 3.52, Y2 - 0.03], [-4.15, Y2 - 0.03, 4.15, 7.88]];
  /* ce qu'il faut voir quand on regarde une pièce : milieu, largeur, hauteur (ordinateur ; téléphone) */
  const VUE = [
    [-1.705, 1.16, 3.62, 2.66, -1.5, 2.9],
    [1.705, 1.16, 3.62, 2.66, 1.35, 2.75],
    [-1.705, 3.65, 3.62, 2.66, -1.8, 2.75],
    [1.705, 3.65, 3.62, 2.66, 1.75, 2.75],
    [0.05, 6.1, 4.75, 2.75, -0.05, 3.5],
    [0, 3.66, 8.9, 8.9, 0, 8.5],
  ];
  /* un point d'une pièce, tel qu'on le voit sur l'image (plan de l'ouverture) */
  const vu = (k, p) => {
    const f = CZ / (CZ - (p[2] - PR));
    return [(ORIG[k][0] + p[0]) * f, CY + (ORIG[k][1] + p[1] - CY) * f, f];
  };

  const TON = `vec3 ton(vec3 x){x=max(x,0.);return pow(x*(1.+x*.06)/(1.+x*.16),vec3(1./2.2));}`;
  /* la maison sort de l'ombre par le milieu : iris = centre et demi-axes, en points ; rien ne paraît encore au bord du haut,
     où la page d'avant finit. app, une fois la maison en place, ouvre l'iris jusqu'aux bords. */
  const PARU = `uniform vec4 iris;uniform float app,lueur;
float paru(){return mix(lueur*(1.-smoothstep(.42,1.,length((gl_FragCoord.xy-iris.xy)/iris.zw))),1.,app);}`;
  const PIECE = `#version 300 es
precision highp float;
in vec2 m; out vec4 c;
uniform sampler2D nuit,lampes,cache;
uniform vec4 cn,cl,lampe,creux;
uniform vec2 orig;
uniform float lum,larg,rend;
uniform vec3 fond0;
${PARU}
${E.LIRE_OMBRE}
${TON}
const float PR=${PR.toFixed(2)},CZ=${CZ.toFixed(1)},CY=${CY.toFixed(2)},PL=.012;
vec3 lis(sampler2D t,vec2 u){vec3 x=texture(t,vec2(u.x,1.-u.y)).rgb;return x*x*${J.max.toFixed(2)};}
float hasard(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){
  float pa=paru();
  vec2 q=m;
  if(creux.w!=0.){
    // le canapé s'enfonce sous ses pieds
    vec2 d=(m-creux.xy);
    float g=exp(-d.x*d.x/(creux.z*creux.z));
    q.y+=creux.w*g*smoothstep(-.34,.02,d.y)*(1.-smoothstep(.10,.20,d.y));
  }
  vec2 un=(q-cn.xy)/cn.zw;
  vec4 k=texture(cache,vec2(un.x,1.-un.y));
  if(un.x<0.||un.y<0.||un.x>1.||un.y>1.) k=vec4(0.);
  /* la nuit autour */
  vec2 h=(m-vec2(0.,3.2))/vec2(7.5,6.5);
  float halo=exp(-dot(h,h)*1.5);
  vec3 bas=mix(vec3(.030,.066,.150),vec3(.072,.165,.330),halo);
  float sol=(1.-smoothstep(-.50,-.36,m.y));
  vec2 o=(m-vec2(0.,-.42))/vec2(4.3,.42);
  bas*=1.-sol*.18-.5*exp(-dot(o,o)*1.6)*sol;
  bas=mix(fond0,bas,pa*pa); // la nuit vient après la maison
  vec3 col=bas;
  if(k.g>.003){
    vec3 x=lis(nuit,un)*(1.+.9*rend);
    if(lum>.002){
      vec3 l=lis(lampes,(q-cl.xy)/cl.zw);
      float s=0.;
      if(k.r>.01){
        vec2 W=vec2(m.x,m.y-CY)*((CZ+PR)/CZ)+vec2(0.,CY),p;
        if(W.y<orig.y+PL){
          float t=(orig.y+PL-CY)/(m.y-CY),z=CZ-CZ*t+PR;
          vec2 P=vec2(m.x*t-orig.x,PL);
          p=lampe.xy+(P-lampe.xy)*(lampe.z/(lampe.z-z));
        } else p=W-orig;
        if(abs(p.x)<larg) s=ombreMur(p)*k.r;
      }
      x=x*(1.-.5*s*lum)+l*lum*mix(vec3(1.),vec3(.10,.095,.15),s); // il cache aussi un peu le clair de lune
    }
    col=mix(bas,mix(fond0,ton(x),pa),k.g);
  }
  c=vec4(col+(hasard(gl_FragCoord.xy)-.5)/255.,1.);
}`;
  const OBJ_V = `#version 300 es
layout(location=0) in vec4 a;
uniform vec4 zone;
out vec2 uv;
void main(){uv=a.zw;gl_Position=vec4((a.xy-zone.xy)/(zone.zw-zone.xy)*2.-1.,0.,1.);}`;
  const OBJ_F = `#version 300 es
precision highp float;
in vec2 uv; out vec4 c;
uniform sampler2D atlas;
uniform float lum,part;
${PARU}
${TON}
void main(){
  float pa=paru()*part;
  if(uv.x<-1.){
    // le nez rouge : une boule éclairée par la lampe
    vec2 p=uv+vec2(4.,0.);float r=length(p),e=fwidth(r);
    float a=1.-smoothstep(1.-e,1.,r);
    if(a<=0.) discard;
    vec3 n=vec3(p,sqrt(max(0.,1.-r*r))),l=normalize(vec3(.45,.75,.6));
    float d=max(0.,dot(n,l));
    vec3 x=vec3(.86,.035,.022)*(.12+1.15*d)+vec3(1.,.8,.6)*pow(max(0.,dot(reflect(-l,n),vec3(0.,0.,1.))),40.)*1.1;
    c=vec4(ton(x*lum+vec3(.02,.004,.012)),1.)*a*pa;
    return;
  }
  vec3 x=texture(atlas,vec2(uv.x,uv.y*.5)).rgb;
  float a=texture(atlas,vec2(uv.x,.5+uv.y*.5)).r*pa;
  x=x*x*${J.max.toFixed(2)};
  c=vec4(ton(x*(lum+vec3(.030,.052,.105))),1.)*a;
}`;

  /* les objets qui bougent, posés sur l'image */
  class Objets {
    constructor(gl) {
      this.gl = gl;
      this.v = new Float32Array(4 * 1200);
      this.vao = gl.createVertexArray();
      this.b = gl.createBuffer();
      gl.bindVertexArray(this.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.b);
      gl.bufferData(gl.ARRAY_BUFFER, this.v.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);
    }
    debut(k) {
      this.k = k;
      this.n = 0;
    }
    p(x, y, u, v) {
      this.v[this.n++] = x;
      this.v[this.n++] = y;
      this.v[this.n++] = u;
      this.v[this.n++] = v;
    }
    quad(a, b, c, d) {
      for (const q of [a, b, c, a, c, d]) this.p(...q);
    }
    /* l'image « nom », dont le point « de » (au repos) vient en « a », tournée de « ang » autour de lui */
    pose(nom, de, a, ang) {
      const [X, Y, w, h, x0, y0, lx, ly] = J.objets[nom], [AW, AH] = J.atlas;
      const o = vu(this.k, de), n = vu(this.k, a), f = n[2] / o[2], c = Math.cos(ang) * f, s = Math.sin(ang) * f;
      const P = (x, y, u, v) => [n[0] + (x - o[0]) * c - (y - o[1]) * s, n[1] + (x - o[0]) * s + (y - o[1]) * c, u, v];
      this.quad(P(x0, y0, X / AW, (Y + h) / AH), P(x0 + lx, y0, (X + w) / AW, (Y + h) / AH), P(x0 + lx, y0 + ly, (X + w) / AW, Y / AH), P(x0, y0 + ly, X / AW, Y / AH));
    }
    /* une image souple : f(x, y) donne la nouvelle place, dans la pièce, d'un point au repos à la profondeur z */
    ruban(nom, n, f, z) {
      const [X, Y, w, h, x0, y0, lx, ly] = J.objets[nom], [AW, AH] = J.atlas, k = this.k, r = CZ / (CZ - (z - PR));
      let av = null;
      for (let i = 0; i <= n; i++) {
        const t = i / n, y = y0 + ly * (1 - t), l = [];
        for (const e of [0, 0.5, 1]) {
          const q = f((x0 + lx * e) / r - ORIG[k][0], (y - CY) / r + CY - ORIG[k][1]), a = vu(k, q);
          l.push([a[0], a[1], (X + w * e) / AW, (Y + h * t) / AH]);
        }
        if (av) for (let j = 0; j < 2; j++) this.quad(av[j], av[j + 1], l[j + 1], l[j]);
        av = l;
      }
    }
    nez(p, r) {
      const a = LAMPE[this.k], c = a[2] / (a[2] - p[2]), q = vu(this.k, [a[0] + (p[0] - a[0]) * c, a[1] + (p[1] - a[1]) * c, 0.03]), e = r * q[2] * c * 1.06;
      this.quad([q[0] - e, q[1] - e, -5.06, -1.06], [q[0] + e, q[1] - e, -2.94, -1.06], [q[0] + e, q[1] + e, -2.94, 1.06], [q[0] - e, q[1] + e, -5.06, 1.06]);
    }
  }

  const DEBUT = 0.1, FIN = 0.86; // l'arrivée de la nuit, puis cinq pièces, puis toute la maison

  class SceneMaison {
    constructor(bloc) {
      this.nom = "maison";
      this.bloc = bloc;
      this.toile = bloc.querySelector("canvas");
      this.li = [...bloc.querySelectorAll("[data-piece]")];
      this.suitDefilement = true;
      this.finesse = 2;
      this.lum = [0, 0, 0, 0, 0];
      this.age = [0, 0, 0, 0, 0];
      this.etape = -1;
      this.p = 0;
      this.cam = null;
      this.toile.addEventListener("click", (e) => this.touche(e));
      this.toile.addEventListener("pointermove", (e) => (this.toile.style.cursor = this.sous(e) >= 0 ? "pointer" : ""));
    }
    async charge(gl) {
      const T = (n, o) => E.charge(MO.base + "img/" + n).then((i) => E.texture(gl, i, o));
      const l = await Promise.all(["maison-nuit.webp", "maison-cache.webp", "maison-objets.webp", ...[0, 1, 2, 3, 4].map((i) => `maison-${i}.webp`)].map((n) => T(n)));
      [this.tNuit, this.tCache, this.tObj, ...this.tL] = l;
      this.prog = E.programme(gl, E.PLEIN, PIECE);
      this.pObj = E.programme(gl, OBJ_V, OBJ_F);
      const a = new E.Ombres(gl, 768);
      this.omb = [a];
      for (let i = 1; i < 5; i++) this.omb.push(new E.Ombres(gl, 768, a));
      this.F = new E.Formes(gl);
      this.S = new Objets(gl);
      if (!this.actes) this.actes = E.ACTES.map((A) => new A());
      this.programmes = [this.prog, this.pObj, a.prog, this.F.prog];
    }
    arrive() {
      this.bloc.classList.add("vivant");
      this.mesure();
      this.cam = null;
    }
    mesure() {
      const r = this.bloc.getBoundingClientRect(), H = innerHeight;
      this.p = MO.avancee(this.bloc);
      this.entree = borne(1 - r.top / H, 0, 1);
      const p = this.p, n = p < DEBUT ? -1 : p >= FIN ? 5 : Math.floor(((p - DEBUT) / (FIN - DEBUT)) * 5);
      if (n !== this.etape) {
        this.etape = n;
        this.li.forEach((l) => l.classList.toggle("actif", +l.dataset.piece === n));
        this.bloc.classList.toggle("tout", n === 5 || n === -1);
      }
      const L = this.toile.clientWidth, b = MO.barre(this), HH = this.toile.clientHeight - b;
      if (!L || HH <= 0) return;
      this.large = L / HH >= 1.05;
      const i = n < 0 ? 5 : n, v = VUE[i];
      let R; // la place laissée à la maison, en points
      if (this.large) R = i === 5 && n < 0 ? [0.12 * L, 0.05 * HH, 0.88 * L, 0.97 * HH] : [0.4 * L, 0.05 * HH, 0.985 * L, 0.97 * HH];
      else R = n < 0 ? [0.02 * L, 0.12 * HH, 0.98 * L, 0.92 * HH] : [0.0 * L, 0.09 * HH, L, 0.6 * HH];
      const w = this.large ? v[2] : v[5], x = this.large ? v[0] : v[4];
      const s = Math.min((R[2] - R[0]) / w, (R[3] - R[1]) / v[3]);
      this.but = [x - ((R[0] + R[2]) / 2 - L / 2) / s, v[1] + ((R[1] + R[3]) / 2 - (HH + b) / 2) / s, Math.log(s)];
    }
    get bouge() {
      return this.entree > 0.02;
    }
    avance(dt, brut) {
      const calme = !dt && MO.calme;
      if (!this.but) return;
      if (!this.cam || calme) this.cam = this.but.slice();
      else {
        const k = 1 - Math.exp(-dt * 5.2);
        this.cam1 = this.cam1 || this.cam.slice();
        for (let i = 0; i < 3; i++) {
          this.cam1[i] = mele(this.cam1[i], this.but[i], k);
          this.cam[i] = mele(this.cam[i], this.cam1[i], k * 1.4);
        }
      }
      if (calme) this.cam1 = null;
      for (let k = 0; k < 5; k++) {
        const oui = this.etape === k || (this.etape === 5 && (calme || this.temps5 > k * 0.16));
        if (oui) {
          this.age[k] += dt;
          const t = calme ? 9 : this.age[k];
          this.lum[k] = t < 0.05 ? 0.8 : t < 0.12 ? 0.08 : t < 0.2 ? 0.9 : t < 0.27 ? 0.3 : 1 - 0.35 * Math.exp(-(t - 0.27) * 9);
          if (dt) this.actes[k].avance(dt);
        } else {
          this.age[k] = 0;
          this.lum[k] = calme ? 0 : this.lum[k] * Math.exp(-dt * 11);
          if (this.lum[k] < 0.003) this.lum[k] = 0;
          else this.actes[k].avance(dt);
        }
      }
      this.temps5 = this.etape === 5 ? (this.temps5 || 0) + dt : 0;
      void brut;
    }
    peint(gl, w, h) {
      const [cx, cy, ls] = this.cam || this.but, s = Math.exp(ls), L = this.L, H = this.H, S = this.S, F = this.F;
      const zone = [cx - L / 2 / s, cy - H / 2 / s, cx + L / 2 / s, cy + H / 2 / s];
      this.zone = zone;
      const ex = [];
      for (let k = 0; k < 5; k++) {
        if (this.lum[k] <= 0) continue;
        const a = this.actes[k], c = a.cadre;
        a.formes(F.vide());
        this.omb[k].peins([a.enf.corps], { lampe: LAMPE[k], cadre: [c[0], c[1], c[2], c[2]], loin: 1.2, plus: (g, o) => F.peins(g, o) });
        ex.push(k);
      }
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      const p = this.prog;
      const X = (x) => ((x - zone[0]) / (zone[2] - zone[0])) * w, Y = (y) => ((y - zone[1]) / (zone[3] - zone[1])) * h;
      /* on la devine pendant qu'elle monte, elle est là quand elle s'arrête */
      const yc = Y(3.66), ry = Math.max(1, h - yc), rx = Math.max(ry * 1.2, X(5.6) - X(0));
      const sort = (q) => {
        gl.uniform4f(q.u("iris"), X(0), yc, rx, ry);
        gl.uniform1f(q.u("app"), doux(0, 0.045, this.p));
        gl.uniform1f(q.u("lueur"), doux(0.28, 0.85, this.entree));
      };
      const tex = (i, t, n) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(p.u(n), i);
      };
      const fond = [0x27 / 255, 0x55 / 255, 0x7f / 255];
      const passe = (k) => {
        gl.useProgram(p.id);
        gl.uniform4fv(p.u("zone"), zone);
        gl.uniform4fv(p.u("cn"), J.cadre);
        sort(p);
        gl.uniform1f(p.u("rend"), 0.4);
        gl.uniform3fv(p.u("fond0"), fond);
        tex(0, this.tNuit, "nuit");
        tex(1, this.tCache, "cache");
        if (k < 0) {
          gl.uniform1f(p.u("lum"), 0);
          gl.uniform4f(p.u("creux"), 0, 0, 1, 0);
          tex(2, this.tL[0], "lampes");
          tex(3, this.omb[0].tex, "ombre");
        } else {
          const c = this.actes[k].cadre;
          gl.uniform1f(p.u("lum"), this.lum[k]);
          gl.uniform4fv(p.u("cl"), J.pieces[k]);
          gl.uniform4fv(p.u("lampe"), LAMPE[k]);
          gl.uniform2fv(p.u("orig"), ORIG[k]);
          gl.uniform1f(p.u("larg"), k === 4 ? 3.4 : 1.655);
          gl.uniform4f(p.u("cadre"), c[0], c[1], c[2], c[2]);
          gl.uniform1f(p.u("loin"), 1.2);
          gl.uniform1f(p.u("flou"), 0.028);
          gl.uniform1f(p.u("coteOmbre"), 768);
          if (k === 2) {
            const a = this.actes[2], q = vu(2, [a.enf.x, 0.54, 0.72]);
            gl.uniform4f(p.u("creux"), q[0], q[1], 0.36, a.enfonce);
          } else gl.uniform4f(p.u("creux"), 0, 0, 1, 0);
          tex(2, this.tL[k], "lampes");
          tex(3, this.omb[k].tex, "ombre");
        }
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      };
      passe(-1);
      gl.enable(gl.SCISSOR_TEST);
      for (const k of ex) {
        const c = CASE[k], x0 = Math.max(0, Math.round(X(c[0]))), y0 = Math.max(0, Math.round(Y(c[1]))), x1 = Math.min(w, Math.round(X(c[2]))), y1 = Math.min(h, Math.round(Y(c[3])));
        if (x1 <= x0 || y1 <= y0) continue;
        gl.scissor(x0, y0, x1 - x0, y1 - y0);
        passe(k);
      }
      gl.disable(gl.SCISSOR_TEST);
      /* les objets, dans toutes les pièces : éteintes, on les devine */
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      const o = this.pObj;
      for (let k = 0; k < 5; k++) {
        if (k === 4 && !this.lum[k]) continue;
        S.debut(k);
        this.actes[k].objets(S);
        gl.useProgram(o.id);
        gl.uniform4fv(o.u("zone"), zone);
        gl.uniform1f(o.u("lum"), this.lum[k]);
        sort(o);
        gl.uniform1f(o.u("part"), k === 4 ? borne(this.lum[k] * 3, 0, 1) : 1);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.tObj);
        gl.uniform1i(o.u("atlas"), 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, S.b);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.v.subarray(0, S.n));
        gl.bindVertexArray(S.vao);
        gl.drawArrays(gl.TRIANGLES, 0, S.n / 4);
      }
      gl.bindVertexArray(null);
      gl.disable(gl.BLEND);
    }
    /* quelle pièce sous le doigt ? */
    sous(e) {
      if (!this.zone || !this.pret) return -1;
      const r = this.toile.getBoundingClientRect(), z = this.zone;
      const x = z[0] + ((e.clientX - r.left) / r.width) * (z[2] - z[0]), y = z[3] - ((e.clientY - r.top) / r.height) * (z[3] - z[1]);
      const k = CASE.findIndex((c, i) => x > c[0] && x < c[2] && y > c[1] && y < c[3] && (i < 4 || y < 7.4 - Math.abs(x) * 0.66));
      return k === this.etape ? -1 : k;
    }
    touche(e) {
      const k = this.sous(e);
      if (k >= 0) this.va(k);
    }
    va(k) {
      const r = this.bloc.getBoundingClientRect(), n = MO.course(this.bloc), p = k < 5 ? DEBUT + ((k + 0.42) / 5) * (FIN - DEBUT) : 0.95;
      scrollTo({ top: scrollY + r.top + p * n, behavior: MO.calme ? "auto" : "smooth" });
    }
  }
  void V;
  E.SceneMaison = SceneMaison;
})();
