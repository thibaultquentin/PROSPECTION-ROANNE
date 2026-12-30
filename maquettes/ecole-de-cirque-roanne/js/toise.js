/* La toise : on pose un livre sur la tête, l'ombre a l'âge du livre, et le cours de cet âge s'affiche. */
(function () {
  "use strict";
  const E = window.ECR, { V, M, doux, mele, borne, onde } = E, MO = E.moteur, A = E.attitudes;
  const CADRE = [-0.62, -0.3, 1.96, 2.46], CAM = [-0.15, 0.95, 6]; // comme dans toise.py
  const LIVRE = [-0.17, -0.03, 0.34, 0.115], EP = 0.052;
  const Z = 0.15;
  const AGES = [1.5, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 25];
  const NOMS = AGES.map((a) => (a === 1.5 ? ["18", "mois"] : a === 25 ? ["Adulte", ""] : [String(a), "ans"]));

  const FS = `#version 300 es
precision highp float;
in vec2 m; out vec4 c;
uniform sampler2D img,marques,obj;
uniform vec4 lampe,livre; // livre : milieu bas (x, y), angle, présent
uniform vec3 cam;
${E.LIRE_OMBRE}
const vec4 CI=vec4(${CADRE.join(",")});
const vec4 CL=vec4(${LIVRE.join(",")});
vec3 lis(sampler2D t,vec2 u){vec3 x=texture(t,u).rgb;return x*x*1.6;}
vec3 ton(vec3 x){x=max(x,0.);return pow(x*(1.+x*.06)/(1.+x*.16),vec3(1./2.2));}
void main(){
  vec2 u=(m-CI.xy)/CI.zw;
  u=clamp(u,vec2(.003,.002),vec2(.997,.998));
  vec3 T=lis(img,vec2(u.x,(1.-u.y)*.5)),C=lis(img,vec2(u.x,.5+(1.-u.y)*.5));
  if(m.x<CI.x+.3&&m.y>.13){
    // le mur nu, à gauche : la même teinte, sans le grain de l'image étirée
    vec3 a=vec3(0.);
    for(int i=0;i<6;i++){vec3 q=textureLod(img,vec2(.02+.026*float(i),(1.-u.y)*.5),3.).rgb;a+=q*q*1.6;}
    T=mix(a/6.,T,smoothstep(CI.x,CI.x+.3,m.x));
  }
  vec2 p=m;
  if(m.y<0.){
    float t=(0.-cam.y)/(m.y-cam.y),z=cam.z-cam.z*t;
    vec2 P=cam.xy+(m-cam.xy)*t;
    p=P-lampe.xy*(z/lampe.z);
  }
  float s=ombreMur(p);
  // les traits de crayon sur le montant
  vec2 k=(m-vec2(.022,0.))/vec2(.076,2.);
  if(k.x>0.&&k.x<1.&&k.y>0.&&k.y<1.){
    vec4 q=texture(marques,vec2(k.x,1.-k.y));
    T=mix(T,T*q.rgb,q.a);C=mix(C,C*q.rgb,q.a);
  }
  vec3 x=C+(T-C)*(1.-s);
  /* le livre, devant tout le reste */
  float f=cam.z/(cam.z-${Z.toFixed(2)});
  vec2 o=cam.xy+(livre.xy-cam.xy)*f,d=(m-o)/f;
  float a=livre.z;
  d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;
  vec2 v=(d-CL.xy)/CL.zw;
  if(v.x>0.&&v.y>0.&&v.x<1.&&v.y<1.){
    // couleur en haut de l'image, transparence en bas : sans marge, un fil apparaît là où elles se touchent
    float e=4./float(textureSize(obj,0).y),h=clamp(1.-v.y,e,1.-e)*.5;
    x=mix(x,lis(obj,vec2(v.x,h)),texture(obj,vec2(v.x,.5+h)).r);
  }
  c=vec4(ton(x),1.);
}`;

  /* chiffres tracés à la main, au crayon : des traits dans un carré de 0 à 1 */
  const TRAITS = {
    0: [[[0.5, 0], [0.12, 0.3], [0.15, 0.75], [0.5, 1], [0.85, 0.7], [0.82, 0.25], [0.45, 0.02]]],
    1: [[[0.25, 0.22], [0.6, 0], [0.55, 1]]],
    2: [[[0.12, 0.2], [0.45, 0], [0.8, 0.22], [0.6, 0.55], [0.1, 0.98], [0.9, 0.95]]],
    3: [[[0.15, 0.08], [0.8, 0.1], [0.45, 0.42], [0.85, 0.7], [0.5, 1], [0.1, 0.88]]],
    4: [[[0.6, 0], [0.1, 0.65], [0.9, 0.62]], [[0.66, 0.35], [0.6, 1]]],
    5: [[[0.8, 0.02], [0.25, 0.04], [0.2, 0.45], [0.7, 0.45], [0.82, 0.75], [0.45, 1], [0.08, 0.88]]],
    6: [[[0.72, 0], [0.25, 0.4], [0.18, 0.8], [0.5, 1], [0.82, 0.75], [0.5, 0.52], [0.2, 0.72]]],
    7: [[[0.1, 0.05], [0.85, 0.02], [0.4, 1]], [[0.3, 0.5], [0.72, 0.48]]],
    8: [[[0.75, 0.15], [0.45, 0], [0.22, 0.22], [0.75, 0.65], [0.55, 1], [0.18, 0.78], [0.72, 0.3], [0.76, 0.14]]],
    9: [[[0.8, 0.3], [0.45, 0.48], [0.18, 0.25], [0.5, 0], [0.8, 0.22], [0.7, 0.65], [0.4, 1]]],
  };

  class SceneToise {
    constructor(bloc) {
      this.nom = "toise";
      this.bloc = bloc;
      this.toile = bloc.querySelector("canvas");
      this.regle = bloc.querySelector("#age");
      this.poignee = bloc.querySelector(".poignee");
      this.texte = bloc.querySelector(".toise-haut");
      this.nombre = bloc.querySelector("#age-nombre");
      this.mot = bloc.querySelector("#age-mot");
      this.liste = bloc.querySelector("#age-cours");
      this.finesse = 2;
      this.enf = new E.Enfant(9, { x: -0.11, z: Z, sol: 0, tour: -Math.PI / 2 });
      this.i = +this.regle.value;
      this.age = AGES[this.i];
      this.ageV = 0;
      this.temps = 0;
      this.angle = 0;
      this.enf.age(this.age);
      this.y = this.enf.corps.f.haut;
      this.haut = AGES.map((a) => {
        this.enf.age(a);
        return this.enf.corps.f.haut;
      });
      this.enf.age(this.age);
      this.cours = [...document.querySelectorAll(".semaine li")].map((l) => ({ de: +l.dataset.de, a: +l.dataset.a, jour: l.closest("[data-jour]").dataset.jour, el: l }));
      this.regle.addEventListener("input", () => {
        this.touche = true;
        this.met(+this.regle.value);
      });
      this.prise();
      this.affiche();
    }
    /* le livre se prend à la souris ou au doigt */
    prise() {
      const p = this.poignee;
      p.addEventListener("pointerdown", (e) => {
        if (!this.s) return;
        e.preventDefault();
        p.setPointerCapture(e.pointerId);
        this.touche = true;
        this.tient = { y: e.clientY, h: this.haut[this.i] };
        this.main = this.haut[this.i];
        p.classList.add("prise");
      });
      p.addEventListener("pointermove", (e) => {
        if (!this.tient) return;
        this.main = borne(this.tient.h + (this.tient.y - e.clientY) / this.s, this.haut[0] - 0.03, this.haut[17] + 0.04);
        let k = 0;
        this.haut.forEach((h, i) => Math.abs(h - this.main) < Math.abs(this.haut[k] - this.main) && (k = i));
        this.met(k);
      });
      const fin = () => {
        this.tient = null;
        this.main = null;
        p.classList.remove("prise");
      };
      p.addEventListener("pointerup", fin);
      p.addEventListener("pointercancel", fin);
    }
    met(i) {
      if (i === this.i) return;
      this.i = i;
      this.regle.value = i;
      this.affiche();
      this.sale = true;
      if (MO.calme) {
        this.age = AGES[i];
        this.y = this.haut[i];
      }
      MO.reveille();
    }
    affiche() {
      const a = AGES[this.i], [n, u] = NOMS[this.i], v = a === 25 ? 18 : a;
      this.nombre.textContent = n;
      this.mot.textContent = u;
      this.nombre.classList.toggle("mot", !u);
      this.regle.setAttribute("aria-valuetext", (n + " " + u).trim());
      const l = this.cours.filter((c) => c.de <= v && v <= c.a);
      this.liste.replaceChildren(
        ...l.map((c) => {
          const li = document.createElement("li"), h = c.el.querySelector(".heure"), n = c.el.querySelector(".note-cours"), e = c.el.querySelector(".etat");
          li.innerHTML = `<b>${c.jour}</b> ${h.innerHTML}${e ? ` <span class="etat">${e.innerHTML}</span>` : ""}${n ? `<small>${n.innerHTML}</small>` : ""}`;
          if (c.el.classList.contains("plein")) li.className = "plein";
          return li;
        })
      );
      this.marquesSales = true;
    }
    async charge(gl) {
      const [a, b] = await Promise.all(["toise.webp", "livre.webp"].map((n) => E.charge(MO.base + "img/" + n)));
      this.tImg = E.texture(gl, a, { mip: true });
      this.tObj = E.texture(gl, b, { mip: true });
      this.tMar = gl.createTexture();
      this.marquesSales = true;
      this.prog = E.programme(gl, E.PLEIN, FS);
      this.omb = new E.Ombres(gl, 1024, E.accueil && E.accueil.omb);
      this.F = new E.Formes(gl);
      this.programmes = [this.prog, this.omb.prog, this.F.prog];
    }
    arrive() {
      this.bloc.classList.add("vivant");
      this.mesure();
    }
    /* le montant et ses marques */
    marques(gl) {
      const c = this.cv || (this.cv = document.createElement("canvas")), H = 2048, L = 80, k = H / 2;
      c.width = L;
      c.height = H;
      const g = c.getContext("2d"), h = E.hasard(7);
      g.clearRect(0, 0, L, H);
      g.lineCap = g.lineJoin = "round";
      /* vers la fin on ne grandit plus guère : une marque qui tomberait sur une autre n'est pas tracée */
      const ecrits = [this.i];
      AGES.forEach((a, i) => i !== this.i && ecrits.every((j) => Math.abs(this.haut[i] - this.haut[j]) * k > 43) && ecrits.push(i));
      AGES.forEach((a, i) => {
        const y = H - this.haut[i] * k, ici = i === this.i;
        if (a === 1.5 || (a !== 25 && !ecrits.includes(i))) return;
        g.strokeStyle = ici ? "#c2281b" : "#5b5f6b";
        g.lineWidth = ici ? 5 : 2.8;
        g.globalAlpha = ici ? 1 : 0.85;
        g.beginPath();
        g.moveTo(3, y + h() * 3 - 1);
        g.quadraticCurveTo(36, y + h() * 5 - 2.5, 70 + h() * 7, y + h() * 3 - 2);
        g.stroke();
        const t = a === 25 ? "" : String(a), w = t.length > 1 ? 17 : 21, he = 34;
        [...t].forEach((q, j) => {
          const x0 = 40 - (t.length * (w + 5)) / 2 + j * (w + 5) + h() * 3, y0 = y - he - 7 + h() * 3, r = (h() - 0.5) * 0.16;
          g.lineWidth = ici ? 5 : 3;
          for (const l of TRAITS[q]) {
            const P = l.map(([a, b]) => [x0 + a * w + (b - 0.5) * he * -r + h() * 0.8, y0 + b * he + h() * 0.8]);
            g.beginPath();
            g.moveTo(...P[0]);
            for (let m = 1; m < P.length - 1; m++) g.quadraticCurveTo(P[m][0], P[m][1], (P[m][0] + P[m + 1][0]) / 2, (P[m][1] + P[m + 1][1]) / 2);
            g.lineTo(...P[P.length - 1]);
            g.stroke();
          }
        });
      });
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.tMar);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.marquesSales = false;
    }
    mesure() {
      const L = this.toile.clientWidth, H = this.toile.clientHeight;
      if (!L || !H) return;
      const large = L / innerHeight >= 1.05;
      let s, x0, y0;
      if (large) {
        s = Math.min(Math.min(H, innerHeight * 1.12) / 2.1, L / 2.5);
        y0 = -0.19;
        x0 = -0.02 - (0.7 * L) / s;
      } else {
        const libre = H - (this.texte.offsetTop + this.texte.offsetHeight);
        s = Math.min((libre - 14) / 1.96, L / 1.05);
        y0 = -0.17;
        x0 = 0.0 - (0.72 * L) / s;
      }
      this.s = s;
      this.zone = [x0, y0, x0 + L / s, y0 + H / s];
      this.place();
    }
    /* la poignée invisible suit le livre */
    place() {
      const z = this.zone, y = this.main || this.haut[this.i], H = this.toile.clientHeight;
      this.poignee.style.transform = `translate(${((this.enf.x - z[0]) * this.s).toFixed(1)}px,${(H - (y + 0.03 - z[1]) * this.s).toFixed(1)}px) translate(-50%,-50%)`;
    }
    get bouge() {
      return true;
    }
    avance(dt) {
      if (!dt && !MO.calme) return;
      const e = this.enf, t = (this.temps += dt), but = AGES[this.i];
      if (dt) {
        const pas = Math.min(dt, 1 / 40);
        this.ageV += ((this.haut[this.i] - this.taille()) * 260 - this.ageV * 24) * pas;
        this.h1 = borne(this.taille() + this.ageV * pas, this.haut[0], this.haut[17]);
        this.age = this.ageDe(this.h1);
      } else this.age = but;
      e.age(this.age);
      const H = e.corps.f.haut, k = H / 1.25;
      e.x = -0.105 * mele(1, k, 0.8);
      /* tant qu'on ne touche à rien, il triche : sur la pointe des pieds */
      const u = t % 7.5, triche = this.touche && this.temps - (this.tt || 0) < 4 ? 0 : doux(4.3, 4.75, u) * (1 - doux(6.1, 6.35, u)) * (this.age > 2.4 ? 1 : 0);
      if (this.tient) this.tt = this.temps;
      /* le livre suit la main ; l'enfant se tasse dessous, ou se grandit */
      const voulu = this.main || H + 0.062 * k * triche;
      this.y = dt ? mele(this.y, voulu, 1 - Math.exp(-dt * (this.main ? 30 : 16))) : H;
      const ecart = borne((H - this.y) / k, -0.09, 0.22), tasse = Math.max(0, ecart), leve = Math.max(0, -ecart);
      const r = MO.calme ? 0 : 1, res = r * Math.sin(t * 1.7) * 0.004;
      const l = leve / 0.09;
      const q = {
        bassin: [0, -tasse * 0.98 + leve - 0.004, tasse * 0.35 + 0.02 * l],
        assise: [-0.02 + tasse * 0.6, 0, 0],
        dos: [-0.1 + tasse * 0.5 + res, 0, 0],
        cou: [-0.02 - tasse * 0.6, 0, 0],
        tete: [0.02 + r * 0.02 * onde(t * 0.8, 3), 0, 0],
        epaules: [-0.02 + 0.2 * l, -0.02 + 0.2 * l],
        ml: [0.16, 0.55 - tasse * 0.5 + leve, 0.02 + 0.02 * onde(t, 4) * r],
        mr: [-0.16, 0.55 - tasse * 0.5 + leve, 0.0 + 0.03 * onde(t * 0.7, 5) * r],
        vl: [0.1, -1, 0.12],
        vr: [-0.1, -1, 0.12],
        nl: [-1, 0, 0.1],
        nr: [1, 0, 0.1],
        pl: [0.07, 0.085 * l, 0.02 + 0.03 * l],
        pr: [-0.07, 0.085 * l, 0.0 + 0.03 * l],
        ol: [0.12, -0.75 * l, 1],
        or: [-0.12, -0.75 * l, 1],
        hl: [0, 1, 0.75 * l],
        hr: [0, 1, 0.75 * l],
      };
      e.prend(q);
      this.angle = r * (0.02 * Math.sin(t * 2.3) + 0.05 * triche * Math.sin(t * 9) * (1 - triche * 0.5)) - borne(this.ageV * 0.05, -0.12, 0.12);
      this.place();
    }
    taille() {
      return this.h1 === undefined ? (this.h1 = this.enf.corps.f.haut) : this.h1;
    }
    /* l'âge d'une taille donnée */
    ageDe(h) {
      const T = E.TAILLES, G = E.AGES;
      let i = 0;
      while (i < T.length - 2 && h > T[i + 1]) i++;
      return G[i] + ((h - T[i]) / (T[i + 1] - T[i])) * (G[i + 1] - G[i]);
    }
    peint(gl, w, h) {
      const z = this.zone, e = this.enf, S = E.SOLEIL, F = this.F.vide(), R = M.axe([0, 0, 1], this.angle);
      if (this.marquesSales) this.marques(gl);
      const x = e.x - 0.012, bas = this.y - 0.012 * (e.corps.f.haut / 1.25);
      F.pave([0.14, EP / 2, 0.095], R, [x, bas + EP / 2, Z]);
      const cadre = [-0.95, -0.25, 2.15, 2.15], lampe = [S[0], S[1], S[2], 0];
      this.omb.peins([e.corps], { lampe, cadre, loin: 0.6, plus: (g, o) => F.peins(g, o) });
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      const p = this.prog;
      gl.useProgram(p.id);
      const tex = (i, t, n) => {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.uniform1i(p.u(n), i);
      };
      tex(0, this.tImg, "img");
      tex(1, this.tMar, "marques");
      tex(2, this.tObj, "obj");
      tex(3, this.omb.tex, "ombre");
      gl.uniform4fv(p.u("zone"), z);
      gl.uniform4fv(p.u("lampe"), lampe);
      gl.uniform4f(p.u("livre"), x, bas, this.angle, 1);
      gl.uniform3fv(p.u("cam"), CAM);
      gl.uniform4fv(p.u("cadre"), cadre);
      gl.uniform1f(p.u("loin"), 0.6);
      gl.uniform1f(p.u("flou"), 0.03);
      gl.uniform1f(p.u("coteOmbre"), 1024);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  void V;
  E.SceneToise = SceneToise;
})();
