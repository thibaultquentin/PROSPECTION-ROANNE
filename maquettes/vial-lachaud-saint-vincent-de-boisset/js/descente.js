/* La descente dans le mur : du château aux grains de sable, puis l'eau, puis le ciment.
   Six images 3D emboîtées, prises du même endroit ; on ne fait que s'approcher. */
(function () {
  "use strict";
  var P = window.Plage && window.Plage.prototype; if (!P) return;

  var F_MUR = window.Plage.TETE + [
    // une image plus fine du mur, posée exactement sur le château
    "uniform sampler2D uMur;uniform vec4 uC,uR;uniform float uA;in vec2 v;out vec4 o;",
    "void main(){vec2 X=vec2(uC.x+v.x*uC.z,uC.y+(1.-v.y)*uC.w);vec2 q=(X-uR.xy)/uR.zw;",
    " vec2 b=lisse(vec2(0.),vec2(.10),q)*lisse(vec2(0.),vec2(.10),1.-q);float a=b.x*b.y*uA;if(a<=0.)discard;",
    " float l=max(log2(length(dFdx(q))*float(textureSize(uMur,0).x)),0.);",
    " vec4 t=textureLod(uMur,q,l);a*=t.a;o=vec4(t.rgb*a,a);}"].join("\n");

  var F_GRAINS = window.Plage.TETE + [
    "uniform sampler2D uN2,uNa,uN3,uNb,uSec,uEau,uCim,uTps;uniform vec4 uV;uniform vec4 uP;uniform vec4 uT,uS;uniform sampler2D uMur;uniform vec4 uC,uR;uniform vec2 uK;in vec2 v;out vec4 o;",   // uV : largeur et hauteur vues (mm), -, mm par pixel ; uP : eau, ciment, puis 1 si l'image entre deux est là ; uT, uS : taille des quatre premières images (mm)
    "vec3 lit(sampler2D t,vec2 q,float mm){return textureLod(t,q,max(log2(uV.w/mm*float(textureSize(t,0).x)),0.)).rgb;}",
    "float bord(vec2 q){vec2 b=lisse(vec2(0.),vec2(.16),q)*lisse(vec2(0.),vec2(.16),1.-q);return b.x*b.y;}",
    // la lumière sans les grains : ce que l'on voit en plissant les yeux
    "vec4 bas(sampler2D t,vec2 q,float px){float l=max(log2(px),0.);vec2 d=.5*exp2(l)/vec2(textureSize(t,0));return .25*(textureLod(t,q+d,l)+textureLod(t,q-d,l)+textureLod(t,q+vec2(d.x,-d.y),l)+textureLod(t,q+vec2(-d.x,d.y),l));}",
    // plus loin que l'image, la même, décalée : pas de symétrie. Le raccord se fait grain par grain : une moyenne des deux ferait une bande floue.
    // L : la lumière floue du tas au même endroit, si px > 0
    "void joint(inout vec3 c,inout vec3 L,vec2 g,float b,float px){float n=lit(uN2,g*.83+vec2(.11,.23),uT.x).g,k=lisse(-.010,.010,b-.045+(n-.42)*.11);c=mix(lit(uN2,g,uT.x),c,k);if(px>0.)L=mix(bas(uN2,g,px).rgb,L,k);}",
    "vec3 large(vec2 q,float px,out vec3 L){vec2 f=fract(q),b=min(f,1.-f);vec3 c=lit(uN2,f,uT.x);L=vec3(1.);if(px>0.)L=bas(uN2,f,px).rgb;if(b.y<.09)joint(c,L,fract(q+vec2(.21,.5)),b.y,px);if(b.x<.09)joint(c,L,fract(q+vec2(.5,.21)),b.x,px);return c;}",
    "void main(){vec2 m=(v-.5)*uV.xy;m.y=-m.y;",
    " vec3 c=vec3(0.),L=vec3(1.);vec2 q2=m/uT.xy+.5,qa=m/uT.zw+.5,q3=m/uS.xy+.5,qb=m/uS.zw+.5,q4=m/3.9+.5;",
    " float aa=bord(qa)*uP.z,a3=bord(q3),ab=bord(qb)*uP.w,a4=bord(q4);",
    " if((aa<1.&&a3<1.)||uK.y<1.)c=large(q2,uK.y<1.?3.*float(textureSize(uN2,0).x)/uT.x:0.,L);",
    " if(aa>0.&&a3<1.)c=mix(c,lit(uNa,qa,uT.z),aa);",
    " if(a3>0.&&ab<1.&&a4<1.)c=mix(c,lit(uN3,q3,uS.x),a3);",
    " if(ab>0.&&a4<1.)c=mix(c,lit(uNb,qb,uS.z),ab);",
    " if(a4>0.){vec3 s=lit(uSec,q4,3.9);float lt=max(log2(float(textureSize(uTps,0).x)/300.),0.);vec2 t=vec2(textureLod(uTps,q4,lt).r,textureLod(uTps,q4,lt*.5).g);",
    // l'eau gagne d'abord le creux entre les grains, puis monte sur eux ; son bord accroche un trait de lumière, fin à toute distance
    "  float fe=uP.x*1.14-t.r,ge=clamp(fwidth(t.r)*1.3,.0020,.014);float e=lisse(0.,.05,fe);vec3 w=e>0.?lit(uEau,q4,3.9):s;s=mix(s,w,e);",
    "  s*=1.-.16*exp(-ca((fe+ge*1.5)/(ge*2.2)))*step(.001,uP.x)*(1.-lisse(.92,1.,uP.x));s+=vec3(.105,.113,.118)*exp(-ca((fe-ge*2.)/(ge*1.6)))*step(.001,uP.x)*(1.-lisse(.92,1.,uP.x));",
    // le ciment part du même creux
    "  float fc=uP.y*1.14-t.g;float k=lisse(0.,.06,fc);if(k>0.){vec3 z=lit(uCim,q4,3.9);s*=1.-.35*exp(-ca((fc-.015)/.03))*(1.-lisse(.9,1.,uP.y));s=mix(s,z,k);}",
    "  c=mix(c,s,a4);}",
    " float a=1.;",
    // au loin, les grains gardent la lumière du mur : ses creux, ses fenêtres, l'ombre de la tour ; ils gagnent l'écran à partir du milieu, un par un
    " if(uK.x<1.||uK.y<1.){vec2 q=(vec2(uC.x+v.x*uC.z,uC.y+(1.-v.y)*uC.w)-uR.xy)/uR.zw;vec4 w=bas(uMur,q,2.*float(textureSize(uMur,0).x)*uC.z/(uR.z*uV.x));",
    "  float lum=dot(c,vec3(.3,.59,.11));vec3 k=c*clamp(w.rgb/max(L,vec3(.05)),.2,2.2);k=mix(w.rgb,k,.78);k=mix(k,.74+.24*tanh((k-.74)/.24),step(.74,k));c=mix(k,c,uK.y);",
    "  a=lisse(0.,1.,(uK.x*1.8-length(m)/(.5*max(uV.x,uV.y)))/.5+(lum-.45)*.5)*mix(lisse(.35,.8,w.a),1.,pow(uK.x,8.));}",
    " o=vec4(c*a,a);}"].join("\n");

  P.preparerDescente = function (tailles) {
    this.tailles = tailles || [240, 150, 85, 53.125, 30, 18.75, 11, 6.875];
    this.ajouter("mur", window.Plage.PLEIN, F_MUR); this.ajouter("grains", window.Plage.PLEIN, F_GRAINS);
  };
  /* region : la place de l'image du mur dans la prise de vue entière */
  P.dessinerMur = function (region, force) {
    if (!this.tex.mur || force <= 0) return; var gl = this.gl, f = this.fen, u = this._u("mur");
    gl.bindVertexArray(this.vao); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this._lie("mur", { uMur: this.tex.mur });
    gl.uniform4f(u.uC, f[0], f[1], f[2], f[3]); gl.uniform4f(u.uR, region[0], region[1], region[2], region[3]); gl.uniform1f(u.uA, force); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /* mm : largeur de mur visible ; force : part de l'écran gagnée par les grains ; propre : 0, la lumière du mur, 1, la leur ; eau, ciment : 0 à 1 */
  P.dessinerGrains = function (mm, force, propre, region, eau, ciment) {
    var gl = this.gl, T = this.tex, u, w = this.toile.width, h = this.toile.height, f = this.fen; if (!T.n2 || force <= 0) return;
    if (!T.mur) { force = 1; propre = 1; } if (force >= 1) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); } else { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); }
    u = this._u("grains"); gl.bindVertexArray(this.vao); this._lie("grains", { uN2: T.n2, uNa: T.n25 || T.n2, uN3: T.n3, uNb: T.n35 || T.n3, uSec: T.sec, uEau: T.eau4, uCim: T.ciment, uTps: T.temps, uMur: T.mur || T.n2 });
    gl.uniform4f(u.uC, f[0], f[1], f[2], f[3]); gl.uniform4f(u.uR, region[0], region[1], region[2], region[3]); gl.uniform2f(u.uK, force, propre);
    gl.uniform4f(u.uV, mm, mm * h / w, 0, mm / w); gl.uniform4f(u.uP, eau, ciment, T.n25 ? 1 : 0, T.n35 ? 1 : 0); gl.uniform4fv(u.uT, this.tailles.slice(0, 4)); gl.uniform4fv(u.uS, this.tailles.slice(4)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
})();
