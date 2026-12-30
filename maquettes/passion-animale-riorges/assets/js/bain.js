/* Le bain : un vrai chien trempé, derrière le bord de la baignoire. Il attend, puis il s'ébroue : la tête tourne autour de la truffe,
   la barbe et les oreilles suivent en retard, l'eau part de partout et reste un moment sur la page, où chaque goutte grossit les lettres.
   Repère B : la photo recadrée, 1400 de large ; le bord de la baignoire passe à y = 1400. Au repos, on voit la photo telle quelle. */
(function(){
'use strict';
const sec=document.getElementById('chez-vous'), boite=document.getElementById('trempe'), toile=document.getElementById('bain'); if(!sec||!boite||!toile) return;
const html=document.documentElement, bord=sec.querySelector('.bord'), calme=matchMedia('(prefers-reduced-motion: reduce)').matches, sans=new URLSearchParams(location.search).has('sans-webgl');
const leger=Math.min(innerWidth,innerHeight)<620||(navigator.deviceMemory&&navigator.deviceMemory<4);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function hasard(g){let a=g>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
const PL=[1733,1496], CAL={gauche:[8,8,80,290,390,1410],tete:[414,8,260,20,880,1480],droite:[1310,8,985,270,415,1410]};   // où sont les trois calques dans la planche : x, y, puis leur place en B
const PIV=[725,860], RIVE=1400, NN=10, POSES=20;                                                                // centre du mouvement, bord, nœuds d'une oreille, poses par image au plus
const AXES={gauche:[[372,322],[305,470],[280,618],[262,766],[240,914],[225,1062],[225,1211],[238,1359],[224,1507],[209,1655]],droite:[[1082,318],[1150,467],[1184,615],[1195,764],[1197,912],[1200,1061],[1187,1209],[1148,1358],[1112,1507],[1088,1655]]};

const COMMUN=`uniform vec4 u_vue; uniform vec2 u_res;
vec4 ecran(vec2 b){ vec2 e=(b-vec2(715.,${RIVE}.))*u_vue.z+u_vue.xy; return vec4(e.x/u_res.x*2.-1.,1.-e.y/u_res.y*2.,0.,1.); }
vec4 pixel(vec2 e){ return vec4(e.x/u_res.x*2.-1.,1.-e.y/u_res.y*2.,0.,1.); }`;
// la tête : pour chaque point de l'écran, on cherche quel point de la photo s'y trouve, à plusieurs instants de la pose
const VS_TETE=`#version 300 es
precision highp float; layout(location=0) in vec2 a_c; uniform vec4 u_cadre; ${COMMUN} out vec2 v_b; void main(){ v_b=mix(u_cadre.xy,u_cadre.zw,a_c); gl_Position=ecran(v_b); }`;
const FS_TETE=`#version 300 es
precision highp float; in vec2 v_b; out vec4 o; uniform sampler2D u_im; uniform vec4 u_eb,u_pos; uniform vec4 u_opt; // élan (ampleur, phase, pulsation, inclinaison) ; place, poses, durée ; niveau, paupières, pixel
const vec2 PIV=vec2(${PIV[0]}.,${PIV[1]}.);
float tourne(vec2 v,float t){ float cou=1.-.82*smoothstep(260.,620.,v.y), tard=.030*smoothstep(-40.,430.,v.y)+.010*smoothstep(250.,430.,abs(v.x)); return (u_eb.w+u_eb.x*sin(u_eb.y-u_eb.z*(t+tard)))*cou; }
// la paupière : le poil du dessus descend sur l'œil ; x = de combien on remonte lire dans la photo, y = l'ombre des cils
vec2 paupiere(float y,float haut,float h){ float t=clamp((y-haut+170.)/(h-haut+170.),0.,1.), dessus=1.-smoothstep(-1.2,1.2,y-h); return vec2(-(h-haut)*t*dessus,1.-.55*smoothstep(-9.,0.,y-h)*(1.-smoothstep(0.,3.,y-h))*smoothstep(6.,24.,h-haut)); }
vec4 lit(vec2 b){
  float f=1.;
  if(u_opt.y>0.&&b.y>220.&&b.y<560.){
    vec2 m=vec2(0.,1.); if(b.x>796.&&b.x<950.){ float x=b.x, H=398.+.51*max(x-836.,0.), q=(x-872.)/(x>872.?64.:56.); m=paupiere(b.y,H,mix(H,max(478.-30.*q*q,H),u_opt.y*smoothstep(800.,838.,x)*(1.-smoothstep(926.,946.,x)))); }
    else if(b.x>420.&&b.x<524.){ float x=b.x, q=(x-472.)/38., H=440.+13.*q*q; m=paupiere(b.y,H,mix(H,max(512.-22.*q*q,H),u_opt.y*smoothstep(424.,452.,x)*(1.-smoothstep(496.,520.,x)))); }
    b.y+=m.x; f=m.y;
  }
  vec2 q=b-vec2(${CAL.tete[2]}.,${CAL.tete[3]}.); if(q.x<-6.||q.y<-6.||q.x>${CAL.tete[4]+6}.||q.y>${CAL.tete[5]}.) return vec4(0.);
  vec4 c=textureLod(u_im,(q+vec2(${CAL.tete[0]}.,${CAL.tete[1]}.))/vec2(${PL[0]}.,${PL[1]}.),u_opt.x); return vec4(c.rgb*f,c.a);
}
void main(){
  vec2 d=v_b-PIV-u_pos.xy, v=d; vec4 s=vec4(0.); int n=int(u_pos.z+.5);
  for(int k=0;k<${POSES};k++){ if(k>=n) break; float t=float(k)*u_pos.w/float(n);
    for(int i=0;i<3;i++){ float a=tourne(v,t), c=cos(a), z=sin(a); v=vec2(c*d.x+z*d.y,c*d.y-z*d.x); }
    s+=lit(PIV+v); }
  s/=float(n); s.rgb*=mix(.58,1.,smoothstep(0.,120.,${RIVE}.-v_b.y)); o=s*clamp((${RIVE}.-v_b.y)/u_opt.z+.5,0.,1.);
}`;
// une oreille : son dessin suit une chaîne de dix nœuds
const VS_OREILLE=`#version 300 es
precision highp float; layout(location=0) in vec4 a_v; uniform vec4 u_ax[${NN}]; uniform vec4 u_cal, u_tt; uniform vec2 u_ecart, u_rac; ${COMMUN} out vec2 v_uv; out float v_y; out float v_n; // place en B, rang le long de l'oreille, écart à l'axe
void main(){ int i=int(clamp(floor(a_v.z),0.,${NN-2}.)); float f=a_v.z-float(i), g=clamp(f,0.,1.); vec4 a=u_ax[max(i-1,0)], b=u_ax[i], c=u_ax[i+1], d=u_ax[min(i+2,${NN-1})];
  vec2 p=b.xy+.5*g*(c.xy-a.xy+g*(2.*a.xy-5.*b.xy+4.*c.xy-d.xy+g*(3.*(b.xy-c.xy)+d.xy-a.xy)))+(f-g)*(c.xy-b.xy); float t=mix(b.z,c.z,g);
  p+=vec2(cos(t),sin(t))*a_v.w; v_n=mix(b.w,c.w,g);
  vec2 h=a_v.xy-vec2(${PIV[0]}.,${PIV[1]}.); h=vec2(u_tt.x*h.x-u_tt.y*h.y,u_tt.y*h.x+u_tt.x*h.y)+vec2(${PIV[0]}.,${PIV[1]}.)+u_tt.zw; float w=1.-smoothstep(40.,330.,length((a_v.xy-u_rac)*vec2(1.,.82))); p=mix(p,h,w); v_n*=1.-w; v_uv=(a_v.xy-u_cal.zw+u_cal.xy)/vec2(${PL[0]}.,${PL[1]}.); gl_Position=ecran(p+u_ecart); v_y=p.y+u_ecart.y; }`;
const FS_OREILLE=`#version 300 es
precision highp float; in vec2 v_uv; in float v_y; in float v_n; out vec4 o; uniform sampler2D u_im; uniform vec4 u_opt; // niveau, poids, ombre portée
void main(){ if(u_opt.z>0.){ float a=textureLod(u_im,v_uv,4.6).a*smoothstep(${RIVE}.,${RIVE+22}.,v_y); o=vec4(vec3(.34,.16,.06)*a*u_opt.z,a*u_opt.z); } else o=textureLod(u_im,v_uv,u_opt.x+v_n)*u_opt.y; }`;
const VS_PLEIN=`#version 300 es
precision highp float; layout(location=0) in vec2 a_c; out vec2 v_uv; void main(){ v_uv=a_c; gl_Position=vec4(a_c*2.-1.,0.,1.); }`;
const FS_PLEIN=`#version 300 es
precision highp float; in vec2 v_uv; out vec4 o; uniform sampler2D u_im; void main(){ o=texture(u_im,v_uv); }`;
// une goutte posée sur la page : une loupe
const VS_GOUTTE=`#version 300 es
precision highp float; layout(location=0) in vec2 a_c; layout(location=1) in vec4 i_a; layout(location=2) in vec4 i_b; ${COMMUN} out vec2 v_q; out vec2 v_p; flat out vec4 v_a; flat out vec4 v_b; // x, y, rayon, graine ; allongement, angle, présence
void main(){ vec2 q=(a_c*2.-1.)*1.7*max(i_b.x,1.); v_q=q; vec2 u=vec2(cos(i_b.y),sin(i_b.y)); vec2 p=q*i_a.z; v_p=i_a.xy+p; v_a=i_a; v_b=i_b; gl_Position=pixel(v_p); }`;
const FS_GOUTTE=`#version 300 es
precision highp float; in vec2 v_q; in vec2 v_p; flat in vec4 v_a; flat in vec4 v_b; out vec4 o; uniform sampler2D u_page; uniform vec2 u_res; uniform float u_px;
float bosse(vec2 q){ vec2 u=vec2(cos(v_b.y),sin(v_b.y)); q=vec2(dot(q,u)/v_b.x,dot(q,vec2(-u.y,u.x))*sqrt(v_b.x)); float f=atan(q.y,q.x), g=v_a.w*6.28; return length(q)/(1.+.05*sin(2.*f+g)+.045*sin(3.*f+g*2.3)+.02*sin(5.*f-g)); }
void main(){
  float r=bosse(v_q), aa=max(1.4*u_px/v_a.z,.02), dans=1.-smoothstep(1.-aa,1.,r); vec2 L=vec2(-.55,-.835);                      // la lumière vient d'en haut à gauche
  float som=(1.-smoothstep(.72,1.42,bosse(v_q-vec2(.13,.22))))*.30*(1.-dans);
  vec2 q=v_q/max(length(v_q),1e-3)*min(r,1.); float r2=min(r*r,1.), g=mix(.60,1.12,r2*r2);
  vec3 c=texture(u_page,(v_a.xy+v_q*g*v_a.z)/u_res).rgb; float cote=dot(q,L);
  c*=1.+.05-.34*smoothstep(.35,1.,r)*max(cote,0.)-.10*r2; c+=vec3(.95,1.,1.)*.30*smoothstep(.30,.95,r)*pow(max(-cote,0.),2.);          // ombre du côté du jour, lumière rassemblée de l'autre
  vec2 e=(v_q-vec2(-.36,-.46))*mat2(.835,.55,-.55,.835); float ec=1.-smoothstep(.55,1.,length(e/vec2(.24,.13))); vec2 e2=v_q-vec2(-.02,-.62); ec=max(ec,.55*(1.-smoothstep(.4,1.,length(e2/vec2(.09,.06))))); c=mix(c,vec3(1.),ec*.94);
  float a=dans*v_b.z; o=vec4(c*a+vec3(.10,.20,.28)*som*v_b.z*(1.-a),a+som*v_b.z*(1.-a)); }`;
// une goutte en vol : une perle quand elle est grosse ou lente, un trait qui s'efface aux deux bouts quand elle file
const VS_VOL=`#version 300 es
precision highp float; layout(location=0) in vec2 a_c; layout(location=1) in vec4 i_a; layout(location=2) in vec4 i_b; ${COMMUN} out vec2 v_q; flat out vec4 v_k; // x, y, demi-longueur, rayon ; angle, présence, graine
void main(){ vec2 q=(a_c*2.-1.)*1.12, u=vec2(cos(i_b.x),sin(i_b.x)), p=q*vec2(i_a.z+i_a.w,i_a.w); v_q=q; v_k=vec4(i_a.w/(i_a.z+i_a.w),i_b.y,u); gl_Position=pixel(i_a.xy+u*p.x+vec2(-u.y,u.x)*p.y); }`;
const FS_VOL=`#version 300 es
precision highp float; in vec2 v_q; flat in vec4 v_k; out vec4 o;
void main(){ float r=length(vec2(v_q.x,v_q.y)); if(r>1.) discard; vec2 e=v_q.x*v_k.zw+v_q.y*vec2(-v_k.w,v_k.z); float perle=smoothstep(.30,.80,v_k.x), haut=dot(e,vec2(-.55,-.835));
  float a=mix((1.-r*r)*(1.-r*r)*mix(.55,1.,v_k.x),1.-smoothstep(.86,1.,r),perle)*v_k.y;
  vec3 c=mix(mix(vec3(.50,.70,.81),vec3(1.),smoothstep(-.35,.30,haut)),mix(vec3(.80,.90,.95),vec3(.45,.65,.76),smoothstep(.45,1.,r)*(.55+.45*haut)),perle);
  c=mix(c,vec3(1.),perle*max(1.-smoothstep(.10,.34,length(e-vec2(-.30,-.38))),.7*smoothstep(.55,.85,r)*(1.-smoothstep(.85,1.,r))*max(-haut,0.))); a*=mix(1.,.92,perle); o=vec4(c*a,a); }`;

function Bain(canvas,opts){
  const o=opts||{}, gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:!!o.garder}); if(!gl) return null;
  let P={},T={},V={},n={},im=null,pret=false,perdu=false,lances=null,W=1,H=1,D=1,flou=null;
  const vue={x:0,y:0,z:1}, s={th:0,A:0,phi:0,om:0,inc:0,x:0,y:0,clin:0,pose:1/115,poses:o.leger?8:12};   // pose : la durée pendant laquelle une image se floute (la moitié d'une image à 60 par seconde)
  const lancer=()=>window.Scene.programmes(gl,{tete:[VS_TETE,FS_TETE],oreille:[VS_OREILLE,FS_OREILLE],plein:[VS_PLEIN,FS_PLEIN],goutte:[VS_GOUTTE,FS_GOUTTE],vol:[VS_VOL,FS_VOL]});
  const par=(min,mag)=>{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,min);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,mag||gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);};
  const catmull=(A,s)=>{const i=clamp(Math.floor(s),0,NN-2),f=s-i,g=clamp(f,0,1),a=A[Math.max(i-1,0)],b=A[i],c=A[i+1],d=A[Math.min(i+2,NN-1)];return [0,1].map(k=>b[k]+.5*g*(c[k]-a[k]+g*(2*a[k]-5*b[k]+4*c[k]-d[k]+g*(3*(b[k]-c[k])+d[k]-a[k])))+(f-g)*(c[k]-b[k]));};

  /* ---- une oreille : une chaîne pendue à la tête, qui pèse et qui traîne ---- */
  function Oreille(nom){
    const A=AXES[nom], seg=[0]; for(let i=1;i<NN;i++) seg.push(Math.hypot(A[i][0]-A[i-1][0],A[i][1]-A[i-1][1]));
    const q=A.map((_,i)=>[A[0][0],A[0][1]+seg.slice(0,i+1).reduce((a,b)=>a+b,0)]), av=q.map(p=>p.slice()), hist=[], ax=new Float32Array(NN*4);
    function pas(h,rac,th,cx,cy){
      const g=50000*h*h, f=Math.exp(-h*1.5); hist.unshift(q.map(p=>p.slice())); if(hist.length>9) hist.pop();
      for(let i=1;i<NN;i++){ const p=q[i],a=av[i],vx=(p[0]-a[0])*f,vy=(p[1]-a[1])*f; a[0]=p[0];a[1]=p[1]; p[0]+=vx; p[1]+=vy+g; }
      q[0][0]=rac[0]; q[0][1]=rac[1]; const c=Math.cos(th*.9),z=Math.sin(th*.9);
      for(let k=0;k<12;k++){
        const p=q[1], bx=rac[0]-z*seg[1], by=rac[1]+c*seg[1]; p[0]+=(bx-p[0])*.10; p[1]+=(by-p[1])*.10;                       // le pavillon tient à la tête
        for(let i=1;i<NN;i++){ const a=q[i-1],b=q[i],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,e=(d-seg[i])/d; if(i===1){b[0]-=dx*e;b[1]-=dy*e;} else {a[0]+=dx*e*.42;a[1]+=dy*e*.42;b[0]-=dx*e*.58;b[1]-=dy*e*.58;} }
        for(let i=1;i<NN-1;i++){ const a=q[i-1],b=q[i+1],dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)||1,m=(seg[i]+seg[i+1])*.86; if(d<m){const e=(m-d)/d*.5; if(i>1){a[0]-=dx*e;a[1]-=dy*e;} b[0]+=dx*e*(i>1?1:2);b[1]+=dy*e*(i>1?1:2);} }   // elle ne se casse pas en deux
        for(let i=2;i<NN;i++){ const p=q[i],dx=p[0]-cx,dy=(p[1]-cy)*.82,d=Math.hypot(dx,dy); if(d<322&&d>1){const e=(322-d)/d*.5;p[0]+=dx*e;p[1]+=dy*e;} }                                                                                  // ni ne traverse la tête
      }
    }
    // la place des nœuds à un instant de la pose : recul = nombre de pas en arrière
    function pose(recul,th,px){ const k=Math.floor(recul),f=recul-k,Q=k===0?q:hist[Math.min(k,hist.length)-1]||q,R=hist[Math.min(k+1,hist.length)-1]||Q; let x=mix(Q[0][0],R[0][0],f),y=mix(Q[0][1],R[0][1],f),av1=0; const an=[0];
      for(let i=1;i<NN;i++){ const dx=mix(Q[i][0]-Q[i-1][0],R[i][0]-R[i-1][0],f),dy=mix(Q[i][1]-Q[i-1][1],R[i][1]-R[i-1][1],f); let a=Math.atan2(-dx,dy); while(a-av1>Math.PI)a-=2*Math.PI; while(a-av1<-Math.PI)a+=2*Math.PI; an.push(a); av1=a; }
      ax[0]=x;ax[1]=y;ax[2]=mix(th,an[1],.55); for(let i=1;i<NN;i++){ const c=Math.cos(an[i]),z=Math.sin(an[i]),lx=A[i][0]-A[i-1][0],ly=A[i][1]-A[i-1][1]; x+=c*lx-z*ly; y+=z*lx+c*ly; ax[i*4]=x;ax[i*4+1]=y;ax[i*4+2]=i<NN-1?(an[i]+an[i+1])/2:an[i]; const R0=hist[0]||q; ax[i*4+3]=px?Math.max(0,Math.log2(Math.hypot(q[i][0]-R0[i][0],q[i][1]-R0[i][1])*px+.01)):0; } return ax; }
    const vite=()=>{const R=hist[2];if(!R)return 0;let m=0;for(let i=0;i<NN;i++)m=Math.max(m,Math.hypot(q[i][0]-R[i][0],q[i][1]-R[i][1]));return m;};
    const ecarte=()=>{let m=0;for(let i=1;i<NN;i++)m=Math.max(m,Math.abs(q[i][0]-q[0][0]));return m;};
    return {nom,A,q,av,pas,pose,vite,ecarte,point:i=>[pose(0,0)[i*4],ax[i*4+1]]};
  }
  const ore={gauche:Oreille('gauche'),droite:Oreille('droite')};
  const theta=retard=>s.inc+s.A*Math.sin(s.phi-s.om*(retard||0));
  const tete=(x,y,th)=>{const c=Math.cos(th),z=Math.sin(th),dx=x-PIV[0],dy=y-PIV[1];return[PIV[0]+c*dx-z*dy+s.x,PIV[1]+z*dx+c*dy+s.y];};
  function pas(h){ const th=theta(), c=tete(PIV[0]-10,690,th); for(const k in ore){const e=ore[k];e.pas(h,tete(e.A[0][0],e.A[0][1],th),th,c[0],c[1]);} }

  async function charger(){
    lances=lancer(); const nom=o.leger?'trempe-1040.webp':'trempe-1733.webp', r=await Promise.all([window.Scene.image((o.images&&o.images[nom])||(o.base||'assets/img/')+nom,true),window.Scene.prets(gl,lances)]); im=r[0]; montage();
  }
  const buf=(d,c)=>{const b=gl.createBuffer();gl.bindBuffer(c||gl.ARRAY_BUFFER,b);gl.bufferData(c||gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b;};
  function montage(){
    P=window.Scene.relie(gl,lances||lancer()); lances=null; flou=null; T={}; V={};
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!(window.ImageBitmap&&im instanceof ImageBitmap)); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    T.im=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,T.im);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);par(gl.LINEAR_MIPMAP_LINEAR); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    T.page=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,T.page);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([191,217,230,255]));par(gl.LINEAR);
    n.halo=gl.getExtension('EXT_color_buffer_half_float')||gl.getExtension('EXT_color_buffer_float');
    const carre=buf(new Float32Array([0,0,1,0,0,1,1,1]));
    V.carre=gl.createVertexArray();gl.bindVertexArray(V.carre);gl.bindBuffer(gl.ARRAY_BUFFER,carre);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    for(const k in ore){ const [,,x0,y0,w,h]=CAL[k],A=ore[k].A,v=[],ix=[],nx=8,ny=44; for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){const y=y0+h*j/ny,x=x0+w*i/nx,r=(y-A[0][1])/(A[NN-1][1]-A[0][1])*(NN-1);v.push(x,y,r,x-catmull(A,r)[0]);}
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,c=a+nx+1;ix.push(a,c,a+1,a+1,c,c+1);} n[k]=ix.length;
      V[k]=gl.createVertexArray();gl.bindVertexArray(V[k]);buf(new Float32Array(v));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);buf(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER); }
    for(const k of['goutte','vol']){ const max=k==='vol'?800:420; n[k+'D']=new Float32Array(max*8); V[k]=gl.createVertexArray();gl.bindVertexArray(V[k]);gl.bindBuffer(gl.ARRAY_BUFFER,carre);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      n[k+'B']=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,n[k+'B']);gl.bufferData(gl.ARRAY_BUFFER,n[k+'D'].byteLength,gl.DYNAMIC_DRAW);for(let i=0;i<2;i++){gl.enableVertexAttribArray(1+i);gl.vertexAttribPointer(1+i,4,gl.FLOAT,false,32,i*16);gl.vertexAttribDivisor(1+i,1);} }
    gl.bindVertexArray(null); pret=true;
  }
  function tampon(){ const w=Math.max(2,canvas.width>>1),h=Math.max(2,canvas.height>>1); if(flou&&flou.w===w&&flou.h===h) return flou; if(flou){gl.deleteTexture(flou.t);gl.deleteFramebuffer(flou.f);} const t=gl.createTexture();gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,t);
    if(n.halo) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null); else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null); par(gl.LINEAR); const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER,null); return flou={w,h,t,f,ok}; }
  function taille(w,h,d){W=w;H=h;D=d;const a=Math.max(1,Math.round(w*d)),b=Math.max(1,Math.round(h*d));if(canvas.width!==a||canvas.height!==b){canvas.width=a;canvas.height=b;}}
  function page(toile2){ if(!pret||perdu) return; gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T.page);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,toile2);par(gl.LINEAR); }

  function dessiner(gouttes,vols){
    if(!pret||perdu) return; const HPAS=s.h||1/360, niv=Math.max(0,Math.log2((im.width/PL[0])/(vue.z*D)));
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T.page);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T.im);
    const U=p=>{gl.useProgram(p.p);const u=p.u;if(u.u_vue)gl.uniform4f(u.u_vue,vue.x,vue.y,vue.z,0);if(u.u_res)gl.uniform2f(u.u_res,W,H);if(u.u_im)gl.uniform1i(u.u_im,0);if(u.u_page)gl.uniform1i(u.u_page,1);return u;};
    const nuee=(k,l)=>{ if(!l||!l.length) return; const d=n[k+'D'],m=Math.min(l.length,d.length/8|0);for(let i=0;i<m;i++)for(let j=0;j<8;j++)d[i*8+j]=l[i][j]; const u=U(P[k]); if(u.u_px)gl.uniform1f(u.u_px,1/D); gl.bindVertexArray(V[k]);gl.bindBuffer(gl.ARRAY_BUFFER,n[k+'B']);gl.bufferSubData(gl.ARRAY_BUFFER,0,d,0,m*8);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,m); };
    nuee('goutte',gouttes);
    const colle=(u,r)=>{const t=theta(r);gl.uniform4f(u.u_tt,Math.cos(t),Math.sin(t),s.x,s.y);};
    const oreille=(e,ombre)=>{
      const v=e.vite()*vue.z*D, poses=ombre?1:clamp(Math.ceil(v*s.pose*115/3),1,s.poses); let u=U(P.oreille); gl.bindVertexArray(V[e.nom]); const c=CAL[e.nom]; gl.uniform4f(u.u_cal,c[0],c[1],c[2],c[3]); gl.uniform2f(u.u_rac,e.A[0][0],e.A[0][1]); colle(u,0);
      if(ombre){ const a=.34*(1-ss(120,420,e.ecarte())); if(a<=0) return; gl.uniform2f(u.u_ecart,13/vue.z,11/vue.z); gl.uniform4f(u.u_opt,0,1,a,0); gl.uniform4fv(u['u_ax[0]'],e.pose(0,theta())); gl.drawElements(gl.TRIANGLES,n[e.nom],gl.UNSIGNED_SHORT,0); return; }
      gl.uniform2f(u.u_ecart,0,0);
      if(poses===1){ gl.uniform4f(u.u_opt,niv,1,0,0); gl.uniform4fv(u['u_ax[0]'],e.pose(0,theta())); gl.drawElements(gl.TRIANGLES,n[e.nom],gl.UNSIGNED_SHORT,0); return; }
      const f=tampon(); gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T.im); gl.bindFramebuffer(gl.FRAMEBUFFER,f.f);gl.viewport(0,0,f.w,f.h);gl.clear(gl.COLOR_BUFFER_BIT);gl.blendFunc(gl.ONE,gl.ONE);gl.uniform4f(u.u_opt,niv+1,1/poses,0,0);
      for(let k=0;k<poses;k++){ const r=s.pose*k/poses; colle(u,r); gl.uniform4fv(u['u_ax[0]'],e.pose(r/HPAS,theta(r),vue.z*D*.5*s.pose/HPAS/poses)); gl.drawElements(gl.TRIANGLES,n[e.nom],gl.UNSIGNED_SHORT,0); }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,canvas.width,canvas.height);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); u=U(P.plein);gl.uniform1i(u.u_im,2);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,f.t);gl.bindVertexArray(V.carre);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.activeTexture(gl.TEXTURE0);
    };
    oreille(ore.gauche,true); oreille(ore.droite,true); oreille(ore.gauche);
    { const u=U(P.tete), v=s.A*s.om*s.pose*800*vue.z*D, poses=clamp(Math.ceil(v/3),1,s.poses), a=Math.abs(s.A)+Math.abs(s.inc), m=Math.min(1,a*1.6); gl.uniform4f(u.u_eb,s.A,s.phi,s.om,s.inc); gl.uniform4f(u.u_pos,s.x,s.y,poses,s.pose); gl.uniform4f(u.u_opt,niv,s.clin,1/(vue.z*D),0);
      gl.uniform4f(u.u_cadre,mix(236,-150,m),mix(0,-60,m),mix(1160,1600,m),RIVE+2); gl.bindVertexArray(V.carre);gl.drawArrays(gl.TRIANGLE_STRIP,0,4); }
    oreille(ore.droite); nuee('vol',vols); gl.bindVertexArray(null);
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();perdu=true;pret=false;}); canvas.addEventListener('webglcontextrestored',()=>{perdu=false;montage();if(api.surRetour)api.surRetour();});
  const api={charger,taille,page,dessiner,pas,etat:s,vue,ore,theta,tete,versCSS:(x,y)=>[(x-715)*vue.z+vue.x,(y-RIVE)*vue.z+vue.y],get pret(){return pret;},gl};
  return api;
}
window.Bain=Bain;

/* ------------------------------------------------ la page ------------------------------------------------ */
let sc=null,charge=null,W=1,H=1,D=1,dMax=1,lent=0,T=0,vu=false,assez=false,raf=0,dernier=0,mesures=[],attente=0,eb=-1,fois=0,parti=false,clinT=-9,clin=2.4,sourdine=0; const HP=1/360; let reste=0;
let gouttes=[],vols=[],pendues=[],rnd=hasard(5); const ptr={x:0,y:0,la:false};
const DUREE=2.35; // l'ébrouement, élan compris

function mesure(){
  if(!sc) return; const r=sec.getBoundingClientRect(), b=boite.getBoundingClientRect(), q=bord.getBoundingClientRect(); W=Math.max(1,r.width); H=Math.max(1,r.height);
  sc.vue.z=b.width/1340; sc.vue.x=b.left-r.left+(715-60)*sc.vue.z; sc.vue.y=q.top-r.top;
  dMax=Math.min(window.devicePixelRatio||1,2); const pts=W*H*dMax*dMax,lim=leger?1.7e6:4.6e6; if(pts>lim) dMax*=Math.sqrt(lim/pts); D=dMax*(1-.26*lent); sc.taille(W,H,D); page();
}
// la page redessinée telle qu'elle est, pour que les gouttes la grossissent : fond, bord de la baignoire et textes, lettre par lettre
let feuille=null;
function page(){
  if(!sc||!sc.pret) return; const k=Math.min(D,1.5), r=sec.getBoundingClientRect(); feuille=feuille||document.createElement('canvas'); feuille.width=Math.round(W*k); feuille.height=Math.round(H*k); const c=feuille.getContext('2d'); c.setTransform(k,0,0,k,0,0);
  c.fillStyle='#BFD9E6'; c.fillRect(0,0,W,H); const y=sc.vue.y, lv=parseFloat(getComputedStyle(bord,'::before').height)||50; c.fillStyle='#FFF3E1'; c.fillRect(0,y,W,H-y); const g=c.createLinearGradient(0,y,0,y+lv); [[0,'#DCE9F0'],[.08,'#FFF'],[.3,'#FFF'],[.48,'#FBF8F2'],[.68,'#EFE8DC'],[.88,'#DCD1C0'],[1,'#C6B7A2']].forEach(a=>g.addColorStop(a[0],a[1])); c.fillStyle=g; c.fillRect(0,y,W,lv); { const o=c.createLinearGradient(0,y+lv,0,y+lv*2); o.addColorStop(0,'rgba(96,70,48,.5)'); o.addColorStop(.3,'rgba(96,70,48,.15)'); o.addColorStop(1,'rgba(96,70,48,0)'); c.fillStyle=o; c.fillRect(0,y+lv,W,lv); }
  c.textBaseline='alphabetic'; const pl=document.createRange(); textes=[];
  for(const e of sec.querySelectorAll('h2 span,.reste p,.lui')){ if(e.classList.contains('lui')&&sec.classList.contains('attend')) continue; const st=getComputedStyle(e); c.font=`${st.fontWeight} ${st.fontSize} ${st.fontFamily}`; c.fillStyle=st.color; { const b=e.getBoundingClientRect(), n=e.classList.contains('grand')||e.closest('h2')?1:0; for(let i=0;i<=n;i++) textes.push([b.left-r.left,b.top-r.top,b.right-r.left,b.bottom-r.top]); } const m=c.measureText('Hx').fontBoundingBoxAscent;
    const tw=document.createTreeWalker(e,NodeFilter.SHOW_TEXT); for(let t;t=tw.nextNode();) for(let i=0;i<t.length;i++){ const l=t.data[i]; if(/\s/.test(l)) continue; pl.setStart(t,i); pl.setEnd(t,i+1); const q=pl.getClientRects()[0]; if(q) c.fillText(l,q.left-r.left,q.top-r.top+m); } }
  sc.page(feuille);
}
function prepare(){
  if(charge) return charge; if(calme||html.classList.contains('sans-scene')){ sec.classList.add('fixe'); return charge=Promise.resolve(); }
  sc=!sans?Bain(toile,{base:window.__base,images:window.__images,leger,garder:window.__garder}):null; if(!sc){ sec.classList.add('fixe'); return charge=Promise.resolve(); }
  return charge=sc.charger().then(()=>document.fonts.ready).then(()=>{ sec.classList.add('vivant','attend'); mesure(); for(let i=0;i<220;i++) sc.pas(HP); dessine(); sc.surRetour=()=>{mesure();reveille();}; reveille(); }).catch(e=>{ console.warn('bain',e); sc=null; sec.classList.add('fixe'); sec.classList.remove('vivant','attend'); });
}
function ebroue(){ if(eb>=0||!sc||!sc.pret) return; eb=0; fois++; reveille(); }

/* ---- l'eau ---- */
const visible=()=>{const r=sec.getBoundingClientRect();return[Math.max(0,-r.top)+8,Math.min(H,innerHeight-r.top)-8];};
function lance(x,y,vx,vy,gros){ // une goutte part de (x, y), en pixels ; une sur six vient se poser sur la page
  if(vols.length>(leger?360:760)) return; const k=clamp(W/1100,.72,1.15), r=(gros?mix(2.4,5,rnd()):mix(.7,2.9,Math.pow(rnd(),2.4)))*k; let but=null;
  if(rnd()<.085&&gouttes.length<130){ const v=visible(), z=sc.vue, t=rnd()<.5?textes[Math.floor(rnd()*textes.length)]:null; for(let i=0;i<6&&!but;i++){ const bx=t?mix(t[0],t[2],rnd()):rnd()*W, by=t?mix(t[1],t[3],rnd()):mix(v[0],Math.min(v[1],z.y+44),rnd()), ex=(bx-z.x)/z.z/640, ey=(by-z.y)/z.z/1380+.5; if(by>v[0]&&by<v[1]&&ex*ex+ey*ey*3>1&&(bx-x)*vx>-4e4) but=[bx,by]; } }
  if(but){ const d=.20+.30*rnd(); vols.push({x,y,vx:(but[0]-x)/d,vy:(but[1]-y)/d-.5*1500*d,r:r+.6,t:0,d,but,g:rnd(),R:mix(2.6,16,Math.pow(rnd(),1.7))*k}); }
  else vols.push({x,y,vx,vy,r,t:0,d:.45+.55*rnd(),but:null,g:rnd()});
}
let textes=[], bouts={};
function gerbe(cle,p,dt,nb,k,dis){ // les gouttes quittent un point qui bouge, une à une : elles dessinent une courbe
  const c=sc.versCSS(p[0],p[1]), a=bouts[cle]||(bouts[cle]={c,v:[0,0]}), v=[(c[0]-a.c[0])/dt,(c[1]-a.c[1])/dt], q=Math.hypot(v[0],v[1]); if(q>700) for(let i=0;i<Math.floor(nb+rnd());i++){ const u=rnd(), vx=mix(a.v[0],v[0],u)*k+(rnd()-.5)*dis, vy=mix(a.v[1],v[1],u)*k+(rnd()-.5)*dis; lance(mix(a.c[0],c[0],u)+vx*(1-u)*dt+(rnd()-.5)*6,mix(a.c[1],c[1],u)+vy*(1-u)*dt+(rnd()-.5)*6,vx,vy,rnd()<.07); } bouts[cle]={c,v};
}
function eau(dt,force){
  if(dt<=0) return; const th=sc.theta(.02);
  for(const k in sc.ore){ const e=sc.ore[k]; gerbe(k+9,e.point(9).slice(),dt,dt*620*force,.25,60); gerbe(k+7,e.point(7).slice(),dt,dt*260*force,.30,170); gerbe(k+4,e.point(4).slice(),dt,dt*130*force,.42,300); }
  for(const b of [[330,1190],[930,1320],[640,1300],[560,70],[1000,150]]){ const p=sc.tete(b[0],b[1],th); gerbe('b'+b[0],p,dt,dt*120*force,.42,150); }
  for(const v of vols){ v.t+=dt; if(!v.but){const f=Math.exp(-dt*1.7);v.vx*=f;v.vy*=f;} v.vy+=1500*dt; v.x+=v.vx*dt; v.y+=v.vy*dt; if(v.but&&v.t>=v.d){ pose(v.but[0],v.but[1],v.R,v.vx,v.vy); v.t=9; } }
  vols=vols.filter(v=>v.t<v.d&&v.y<H+30);
  for(const g of gouttes){ g.t+=dt; g.e+=(1-g.e)*(1-Math.exp(-dt*9)); g.k+=(1-g.k)*(1-Math.exp(-dt*26));
    if(g.coule>0&&g.t>g.coule){ const but=g.R*7*(.6+.4*Math.sin(g.t*5+g.g*20)); g.v+=(Math.max(0,but)-g.v)*(1-Math.exp(-dt*5)); const y0=g.y; g.y+=g.v*dt; g.x+=Math.sin(g.y*.045+g.g*30)*g.v*dt*.12; g.R*=Math.exp(-(g.y-y0)*.0022); g.tr+=g.y-y0; if(g.tr>g.R*1.5){ g.tr=-rnd()*g.R*1.3; if(gouttes.length<400) gouttes.push({x:g.x+(rnd()-.5)*g.R*.5,y:g.y-g.R*1.1,R:g.R*mix(.14,.30,rnd()),g:rnd(),t:0,k:.4,e:1,a:0,coule:0,v:0,tr:0,seche:.10+.1*rnd()}); }
      if(g.y>sc.vue.y-g.R*.6&&y0<=sc.vue.y) g.R*=Math.exp(-dt*3); for(const h of gouttes) if(h!==g&&h.R<g.R&&Math.abs(h.x-g.x)<g.R+h.R*.4&&Math.abs(h.y-g.y)<g.R){ g.R=Math.min(17,Math.cbrt(g.R*g.R*g.R+h.R*h.R*h.R)); h.R=0; } }
    if(g.t>2.6) g.R-=dt*g.seche*(1+g.t*.10); }
  gouttes=gouttes.filter(g=>g.R>.45&&g.y<H+20);
}
function pose(x,y,R,vx,vy){ const v=Math.hypot(vx,vy)||1; gouttes.push({x,y,R,g:rnd(),t:0,k:.45,e:1+Math.min(1.1,v/1500),a:Math.atan2(vy,vx),coule:R>7.5&&y<sc.vue.y-60?.5+rnd()*2.6:0,v:0,tr:0,seche:mix(.5,1.1,rnd())});
  for(let i=0;i<2+rnd()*4;i++){ const a=Math.atan2(vy,vx)+(rnd()-.5)*2.2,d=R*(1.4+rnd()*3.2); gouttes.push({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d,R:mix(.8,2.4,rnd()*rnd()),g:rnd(),t:0,k:.4,e:1.2,a,coule:0,v:0,tr:0,seche:.12+.2*rnd()}); } }
// au repos, il goutte : une perle grossit au bout de chaque oreille et de la barbe, puis tombe
const BOUTS=[['gauche',NN-1,0,0],['droite',NN-1,0,0],['barbe',930,1335],['barbe',700,1290]];
function perles(dt){ if(!pendues.length) pendues=BOUTS.map((b,i)=>({b,t:-.6-i*.9,y:0,v:0,la:true}));
  for(const p of pendues){ p.t+=dt; const [k,a,b]=p.b, q=k==='barbe'?sc.tete(a,b,sc.theta(.03)*.55):sc.ore[k].point(a), c=sc.versCSS(q[0],q[1]); if(p.la){ p.x=c[0]; p.y0=c[1]; if(p.t>1.5+p.b[1]%7*.21||(eb>.3&&p.t>0)){ p.la=false; p.v=20; p.y=c[1]+3; } } else { p.v+=2100*dt; p.y+=p.v*dt; if(p.y>H+20||(k==='barbe'&&p.y>sc.vue.y)){ p.la=true; p.t=-rnd()*2.2-(eb>=0?2:0); } } } }

function regle(dt){
  const e=sc.etat; let force=0;
  // le souffle, un léger balancement, et la tête qui se tourne à peine vers la souris
  const suit=ptr.la?clamp((ptr.x-sc.vue.x)/(W*.6),-1,1)*.045:0; sourdine+=(suit-sourdine)*(1-Math.exp(-dt*3)); let inc=sourdine+.012*Math.sin(T*.62), y=5*Math.sin(T*1.7), x=4*Math.sin(T*.5);
  e.A=0; let ferme=0;
  if(eb>=0){ eb+=dt; const u=eb-.42;
    inc+=-.17*ss(0,.30,eb)*(1-ss(.36,.60,eb)); y+=34*ss(0,.32,eb)*(1-ss(.40,.75,eb)); ferme=Math.max(ss(.10,.26,eb)*(1-ss(2.02,2.22,eb)),.5*ss(2.94,3.14,eb)*(1-ss(4.3,4.55,eb)));   // les yeux fermés pendant, à demi après
    if(u>0){ const f=mix(3.3,4.6,ss(0,.45,u))*mix(1,.72,ss(1.35,1.95,u)); e.phi+=dt*f*2*Math.PI; e.om=f*2*Math.PI; e.A=.62*ss(0,.34,u)*(1-ss(1.35,2.0,u)); force=ss(.05,.35,u)*(1-ss(1.15,1.75,u)); x+=26*Math.sin(e.phi-1.1)*e.A; y+=16*Math.cos(2*e.phi)*e.A; if(u>2.02) e.phi=0; }
    if(eb>2.86&&sec.classList.contains('attend')){ sec.classList.remove('attend'); page(); }
    if(eb>4.7) eb=-1; }
  if(T>clin){ clinT=T; clin=T+2.6+rnd()*3.4; } const c=T-clinT, cl=c<.09?ss(0,.09,c):1-ss(.11,.27,c); e.clin=Math.max(ferme,eb<0?cl*(clinT>0?1:0):0);
  e.inc=inc; e.x=x; e.y=y; return force;
}
function avance(dt,muet){
  if(!sc||!sc.pret) return; reste+=Math.min(dt,.1); let f=0; const m=Math.floor(reste/HP), g=Math.max(1,Math.ceil(m/6)); sc.etat.h=HP;
  for(let i=0,fait=0;i<g&&m>0;i++){ const k=Math.floor((i+1)*m/g)-fait; fait+=k; T+=k*HP; f=regle(k*HP); for(let j=0;j<k;j++) sc.pas(HP); eau(k*HP,f); perles(k*HP); }
  reste-=m*HP; if(!muet) dessine();
}
function dessine(){
  const G=[],F=[]; for(const g of gouttes) G.push([g.x,g.y,g.R*g.k,g.g,g.e,g.a,Math.min(1,g.R/1.4),0]);
  for(const p of pendues) if(p.la){ if(p.t>0) G.push([p.x,p.y0+2+p.t*1.3,Math.min(3.6,.6+p.t*2.1)*clamp(sc.vue.z/.42,.7,1.2),.3,1.12,1.57,1,0]); } else F.push([p.x,p.y,clamp(p.v*.004,.4,6),2.3,1.57,1,0,0]);
  for(const v of vols){ const q=Math.hypot(v.vx,v.vy), a=v.but?Math.min(1,v.t*14):Math.min(1,v.t*20)*(1-ss(v.d*.55,v.d,v.t)); const l=Math.min(26,q*.0042)*(v.r>2.3?.32:1); F.push([v.x-v.vx/q*l,v.y-v.vy/q*l,l,v.r*(v.but?1+.7*v.t/v.d:1),Math.atan2(v.vy,v.vx),a*(l>8?.9:1),v.g,0]); }
  sc.dessiner(G,F);
}
function image(t){ raf=0; if(!vu||document.hidden||!sc||!sc.pret||window.__manuel){dernier=0;return;} const dt=dernier?(t-dernier)/1e3:1/60; dernier=t;
  if(dt<.25) mesures.push(dt); if(mesures.length>=24){const m=mesures.sort((a,b)=>a-b)[12];mesures=[];if(m>.026&&lent<1.6){lent+=.4;mesure();}}
  if(assez&&eb<0&&(fois===0||(parti&&fois<3))){ attente+=dt; if(attente>1.1){ attente=0; parti=false; ebroue(); } }
  avance(Math.min(dt,.1)); raf=requestAnimationFrame(image); }
function reveille(){ if(!raf&&vu&&!document.hidden&&sc&&sc.pret&&!window.__manuel){dernier=0;raf=requestAnimationFrame(image);} }

boite.addEventListener('click',ebroue);
sec.addEventListener('pointermove',e=>{ if(e.pointerType==='touch') return; const r=sec.getBoundingClientRect(); ptr.x=e.clientX-r.left; ptr.y=e.clientY-r.top; ptr.la=true; },{passive:true}); sec.addEventListener('pointerleave',()=>{ptr.la=false;});
new IntersectionObserver(e=>{ if(e[0].isIntersecting) prepare(); },{rootMargin:'130% 0px'}).observe(sec);
new IntersectionObserver(e=>{ vu=e[0].isIntersecting; if(!vu){ if(fois) parti=true; attente=0; } reveille(); },{rootMargin:'30px'}).observe(sec);
new IntersectionObserver(e=>{ assez=e[0].intersectionRatio>=.62; if(!assez) attente=0; },{threshold:[0,.62,1]}).observe(boite);
document.addEventListener('visibilitychange',reveille); let larg=innerWidth; addEventListener('resize',()=>{ if(!sc||!sc.pret) return; const b=sec.getBoundingClientRect(); if(innerWidth===larg&&Math.abs(b.height-H)<2) return; larg=innerWidth; gouttes=[]; mesure(); dessine(); });
window.__bain={prepare,avance,ebroue,mesure,get sc(){return sc;},get T(){return T;},get eb(){return eb;},get gouttes(){return gouttes;},get vols(){return vols;}};
})();
