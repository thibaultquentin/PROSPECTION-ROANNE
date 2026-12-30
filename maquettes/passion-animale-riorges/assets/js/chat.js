/* Le chat : une vraie photo de pelage. Au repos on voit la photo telle quelle ; là où la main passe, elle se découpe
   en touffes qui se couchent ou se rebroussent, puis se remettent en place.
   Repère Q : la photo à 1500 x 1000. Le poil va de la tête (à gauche) vers la queue (à droite).
   Le champ garde, sur une grille, la direction où le poil est couché : (1,0) = sens naturel, (-1,0) = à rebours,
   et plus le vecteur est court, plus le poil est dressé vers nous. */
(function(){
'use strict';
const PW=1500, PH=1000, GX=96, GY=64, SX=48, SY=32;
const SENS='aGZkZWdnZ2hqamlpaWpsbW9vb29xc3V3eHl5eHl5eXh3dnRycXFyc3R2eHl5eHl5bGppamtramtsbGtqamttbm9wcHBxc3V2d3h5eHl5eXh3dnV0c3N0dXZ3eXl5eHh5cXBwcHBvbm5vbmxra21ub3BwcXFxcnR1dnd4eHl5eHh3d3d3dnZ3d3h5eXl4eHh4dXR0dHNzcnFxcG5sbG5vb3BwcG9wcXN0dHV3eHl5eXh4eXl6enl5eXl5eXl4d3d4eHh3dnZ0c3NycW9ubW5vb29vbWxtb3Fyc3R2d3l5eXh5ent8fHx7enp6enl4d3d4e3p6eXd1c3JycXBvb29vb25tamlqbXBxcnN1d3h5eXl5e3x+fn18e3p6enl4eHh4e3x7enh1c3FxcG9vb29vb25saWhpbG9xcnN1dnh5enp7fH1+f359fHt7e3p5eXl6e3t7enh1cnBvb29vb29vb25saWlqbXByc3R1d3l6e3x8fX5/f399fHx8fHt6ent8ent7enh1cW9ubm5vb29vcG9ta2ttcHN0dXV2eHp8fX5+fn5/f39+fX18fXx8fH19ent6eXd0cW9ubm9vb3BxcXFvbm5wc3V2d3h4ent9fn9/f35+fn5+fn19fn59fn5/fHx7end0cW9vb3BwcHFzc3NycHBydHZ4eXp7fH1+f4CAf39+fn5+fn5+fn5/f3+Afn59e3h0cW9vcHFxcXN0dXRzcnJ0dnd5e3x9fX5/gICAf39+fn5+fn5/f3+AgIGBgYB/fXp2c3FwcHFxcnR2d3Z0dHR1d3l7fX5/f3+AgYGBgH9/fn19fn9/gICBgoKCg4KAfnt4dXNxcnJydHZ4eHd2dnZ3eXt9gIGBgIGCg4OCgYB/fn19fn+AgYKDg4SEhIOBf317eHZ0dHN0dXd5enp5eHl5e36AgoSEg4OEhYWEgoF/fn5+f4CBgYKEhIWGhYSCgX99e3l3dnV2d3l7fH18fHx9foGDhYaGhoaGh4eGhIGAf3+AgIGCgoOEhYaHh4aEg4GAf317eXh4eXt9f3+AgICBg4WGiImJiYiIiYmIhoOBgIGBgoKCg4SFhoeIiomHhYSDg4F/fHt7fX6AgYKDhIWGh4iJiouMjIyLi4uKiIWCgoKDg4KDhIWGh4iIjIyKiYeHiIeFgYCBgoKDhIWHiImKi4yMjY6PkJCPjo2MioeFhYSEg4OEhYaHh4iJjo6NjIyMjo6MiYiJiYiIiIiJi4yOjo6PkJGSk5OSkY+OjIqIh4eGhYSFhoeIiYmKkZGRkpOTlJWTkZCRkZCOjY2NjY+QkJCQkZKTlJWUk5GQjoyLiomIhoaGh4iJiYqKl5iZm5ycnJqZmJeZmpqXlZORkZGSk5KRkpKUlZaWlJOSkY+OjIuKiIeHh4iJiYmJoaGhoaOjoZ+dnZ6gpKakn5uXlZSVlZSSkpOUlpeXlpWVlJKQjoyKiYiHh4iIiIiIqKelpaanpaOioqSorbCuqaKdmpmZmJaUk5SWmJmZmJiXlpSSj4yKiIiIh4eHh4eHrKupqampp6amqKuvs7WzrqikoaCgnpyZmZqcnJycnJuamJaTkIyKiYmIh4eGhYWFrKyrrK2sqqmqrbC0t7i2sq6rqainpqSjo6SjoaCgoJ+dmpeUkY2KiYmJh4aFhISFq6usrq+vra2usLS4urq4tbKwsK+trKurrK2qpaSmpqShnZqWk4+MiomJh4WEg4SEqqqrra+wsLCxs7a6vLy5trSzs7Kwr66ur7CtqqqsrKmkn5yYlJCNiomIhoSDg4OErKysrK2wsrOztLe7vr26t7W0tLOysa+ur7Cwr7Cysa2noZ2ZlZKOi4mHhoWDg4OEr66trKywtLW0tLe7vr26t7a1tLSzsq+trrCxsrS1s66oo52ZlpKPjImIh4WEhISEsK+urKywtba0srW5vb25trW0tLSzsq+urrCys7W1s6+qpJ6ZlpKPjIqJiIeFhYWFr6+ura2xtre0sbO4vLy4tbOzs7OzsrCvr7Cxs7W1s6+rpZ+ZlpKPjIuKiYeGhYWG';                              // sens du poil, une grille de 48 x 32 angles relevée sur la photo
const FIN=1500, QUEUE=1180;                         // où s'arrête l'arrière du chat, longueur de la queue
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
function hasard(g){let a=g>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

const COMMUN=`
uniform vec4 u_vue; uniform vec2 u_res; uniform float u_t; uniform vec4 u_onde; uniform vec2 u_ronron; uniform vec2 u_place; uniform vec4 u_main;
float fin(vec2 p){ float y=clamp(p.y/1000.,-.2,1.2); return ${FIN}.-4.-(210.*pow(abs(y-.46)*1.7,2.2)-12.*sin(y*9.))*smoothstep(0.,420.,-u_place.x); }  // l'arrière-train : il s'arrondit en partant
float dos(vec2 p){ float x=p.x/1500.; return mix(-150.,44.-70.*sin(x*2.9+.1),smoothstep(0.,420.,u_place.y)); }                               // la ligne du dos, quand il revient par en bas
vec2 corps(vec2 p){                                  // la respiration, le frisson de la peau, la main qui entraîne la peau, le ronron
  vec2 q=p; q+=vec2((p.x-620.)*.006,(p.y-900.)*.016)*sin(u_t*2.15);
  if(u_onde.z>0.){ vec2 d=p-u_onde.xy; float r=length(d)+1.,f=r-u_onde.w*1500.; q+=d/r*exp(-f*f/9000.)*exp(-u_onde.w*3.4)*u_onde.z*30.; }
  vec2 m=p-u_main.xy; q+=u_main.zw*exp(-dot(m,m)/52000.);
  q+=u_ronron*(.6+.4*sin(p.x*.01+p.y*.017));
  return q+u_place; }
vec4 ecran(vec2 q){ vec2 e=q*u_vue.z+u_vue.xy; return vec4(e.x/u_res.x*2.-1.,1.-e.y/u_res.y*2.,0.,1.); }
`;
const LIRE=`
// la photo, et au-delà de ses bords d'autres poils de la même photo, couchés dans le même sens : les plus clairs passent devant, on ne voit pas la couture
vec3 mele(vec3 a,vec3 b,float k){ return mix(a,b,smoothstep(0.,1.,clamp(k+dot(b-a,vec3(1.6))*4.*k*(1.-k),0.,1.))); }
vec3 photo(sampler2D t,vec2 p){
  const vec2 PQ=vec2(${PW}.,${PH}.); vec2 gx=dFdx(p)/PQ, gy=dFdy(p)/PQ, m=vec2(.001);
  vec3 c=textureGrad(t,clamp(p/PQ,m,1.-m),gx,gy).rgb; float kx=smoothstep(1340.,1488.,p.x), ky=1.-smoothstep(10.,130.,p.y);
  if(kx>0.) c=mele(c,textureGrad(t,clamp((p-vec2(560.,24.))/PQ,m,1.-m),gx,gy).rgb,kx);
  if(ky>0.) c=mele(c,textureGrad(t,clamp(vec2(p.x*.8+130.,p.y+175.)/PQ,m,1.-m),gx,gy).rgb,ky);
  return c; }`;

const VS_BASE=`#version 300 es
precision highp float; layout(location=0) in vec2 a_p; ${COMMUN} out vec2 v_p;
void main(){ v_p=a_p; gl_Position=ecran(corps(a_p)); }`;
const FS_BASE=`#version 300 es
precision highp float; in vec2 v_p; out vec4 o; uniform sampler2D u_photo,u_champ; uniform float u_bords; ${COMMUN} ${LIRE}
void main(){ vec4 c=texture(u_champ,v_p/vec2(${PW}.,${PH}.)); float m=smoothstep(.10,.85,length(c.xy-vec2(1.,0.)));
  vec3 k=photo(u_photo,v_p); if(m>0.){ vec3 f=photo(u_photo,vec2(v_p.x>760.?v_p.x-560.:v_p.x+520.,v_p.y>420.?v_p.y-300.:v_p.y+240.)); k=mix(k,f*vec3(.72,.62,.58),m); }   // sous le poil dérangé, d'autres poils, dans l'ombre
  float a=1.; if(u_bords>0.){ float x=v_p.x-fin(v_p), y=dos(v_p)-v_p.y; a=(1.-smoothstep(-16.,4.,x))*(1.-smoothstep(-14.,4.,y)); k*=mix(1.,.80,smoothstep(-420.,-60.,x))*mix(1.12,1.,1.-smoothstep(-160.,0.,y)); }
  o=vec4(k*a,a); }`;

// une touffe : une bande de poils qui porte le morceau de photo de sa place au repos
const VS_TOUFFE=`#version 300 es
precision highp float; precision highp int;
layout(location=0) in vec2 a_c; layout(location=1) in vec4 i_a; // bande (travers, long) ; racine x, y, graine, dessin
uniform sampler2D u_champ,u_sens; uniform float u_rebours,u_bords; ${COMMUN}
out vec2 v_r; out vec2 v_t; out vec4 v_k; out float v_f;
float ecart(vec4 c){ return length(c.xy-vec2(1.,0.))+abs(c.z)*.35; }
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453); }
void main(){
  const vec2 PQ=vec2(${PW}.,${PH}.); vec2 r=i_a.xy; float g=i_a.z, t=a_c.y;
  float th=(texture(u_sens,r/PQ).r*255./127.5-1.)*3.14159265+(g-.5)*.12; vec2 d0=vec2(cos(th),sin(th)), n0=vec2(-d0.y,d0.x);
  float L=mix(88.,132.,fract(g*7.31)), w=mix(18.,26.,fract(g*3.17));
  vec4 c=texture(u_champ,r/PQ); float amp=max(ecart(c),max(ecart(texture(u_champ,(r+d0*L*.55)/PQ)),ecart(texture(u_champ,(r+d0*L)/PQ))));
  float lis=0.; if(u_bords>0.) lis=max(smoothstep(-140.,-6.,r.x-fin(r)),smoothstep(-70.,-4.,dos(r)-r.y));
  bool hors=(amp<.03&&lis<=0.)||(c.x<0.)!=(u_rebours>0.)||(u_bords>0.&&(r.x>fin(r)+4.||r.y<dos(r)-4.));
  if(hors){ gl_Position=vec4(2.,2.,0.,1.); v_r=vec2(0.);v_t=vec2(0.);v_k=vec4(0.);v_f=0.; return; }
  float des=smoothstep(.12,1.1,length(c.xy-vec2(1.,0.)));                       // à quel point le poil est dérangé
  L*=1.+.22*des; w*=1.+.40*des;
  float va=(fract(g*13.7)-.5)*.50*des, cv=cos(va), sv=sin(va); vec2 cl=mat2(cv,sv,-sv,cv)*c.xy*(1.+(fract(g*5.3)-.5)*.36*des);
  vec2 cel=floor(r/vec2(88.,58.)), ctr=(cel+.5+.7*(h2(cel)-.5))*vec2(88.,58.);   // les poils voisins se rejoignent par la pointe
  vec2 D=cl.x*d0+cl.y*n0+(ctr-r)/88.*.46*des; float ld=length(D); if(ld>1.05) D*=1.05/ld;
  float a=.13*des*(1.-(1.-t)*(1.-t)); vec2 q=r+L*(d0*a+D*(t-.35*a)); vec2 T=normalize(D+d0*.16+vec2(1e-4)), n=vec2(-T.y,T.x);
  float dr=clamp(1.-dot(D,D),0.,1.);                                             // dressé vers nous
  q+=n*a_c.x*w*(1.+.35*dr*des*t);
  v_r=r+d0*t*L+n0*a_c.x*w; v_t=vec2((a_c.x*.5+.5+floor(i_a.w*3.99))/4.,t);
  float lum=mix(1.,mix(.62,1.16,smoothstep(0.,.8,t))*(1.-.12*T.y),des);         // racines dans l'ombre, pointes au jour (la lumière vient d'en haut)
  if(u_bords>0.) lum*=mix(1.,.80,smoothstep(-420.,-60.,r.x-fin(r)))*mix(1.,.80,smoothstep(-60.,10.,r.x-fin(r))*(1.-t));   // l'arrière-train tourne dans l'ombre
  v_k=vec4(lum,des,max(c.z,0.)*(1.-des),t); v_f=max(smoothstep(.03,.10,amp),lis); gl_Position=ecran(corps(q));
}`;
const FS_TOUFFE=`#version 300 es
precision highp float; in vec2 v_r; in vec2 v_t; in vec4 v_k; in float v_f; out vec4 o; uniform sampler2D u_photo,u_touffe; ${LIRE}
void main(){ float a=min(texture(u_touffe,v_t).r*v_f,1.); if(a<.004) discard; vec3 c=photo(u_photo,v_r);
  float l=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(l)*vec3(1.78,1.08,.62)+vec3(.09,.05,.025),.55*v_k.y*(1.-.6*v_k.w));   // le poil relevé montre son pied, plus pâle
  c*=v_k.x; c=mix(c,c*1.10+vec3(.045,.036,.028),v_k.z*smoothstep(.05,.6,v_k.w)); o=vec4(min(c,1.)*a,a); }`;

// la queue : les mêmes touffes, enroulées autour d'une ligne qui ondule
const VS_QUEUE=`#version 300 es
precision highp float; layout(location=0) in vec2 a_c; layout(location=1) in vec4 i_a; // bande ; place le long, tour, graine, dessin
uniform sampler2D u_sens; uniform float u_fouet; ${COMMUN} out vec2 v_r; out vec2 v_t; out vec4 v_k; out float v_f;
void main(){
  float s=i_a.x, ph=i_a.y, g=i_a.z, t=a_c.y; const float N=14.; vec2 p=vec2(${FIN}.-92.,318.); float an=-.16;
  float k=s*N; for(float i=0.;i<N;i+=1.){ float f=clamp(k-i,0.,1.); if(f<=0.) break; float x=(i+.5)/N; an=-.20+.62*x*x+u_fouet*x*sin(u_t*2.3-x*2.6)*.62; p+=vec2(cos(an),sin(an))*f*${QUEUE}./N; }
  vec2 d=vec2(cos(an),sin(an)), n=vec2(-d.y,d.x); float R=mix(104.,64.,smoothstep(0.,.55,s))*sqrt(clamp(1.-pow(max(s-.70,0.)/.31,2.2),.02,1.));
  float L=mix(80.,118.,fract(g*7.31)), w=mix(15.,21.,fract(g*3.17)); vec2 r=p+n*sin(ph)*R; vec2 D=normalize(d+n*(sin(ph)*.30+(fract(g*13.7)-.5)*.20)); L*=mix(1.,.72,smoothstep(.8,1.,s));
  vec2 q=r+D*L*t+vec2(-D.y,D.x)*a_c.x*w;
  vec2 b=vec2(700.+mod(s*930.,700.),332.+ph*72.); float th=(texture(u_sens,b/vec2(${PW}.,${PH}.)).r*255./127.5-1.)*3.14159265; vec2 d0=vec2(cos(th),sin(th));
  v_r=b+d0*L*t+vec2(-d0.y,d0.x)*a_c.x*w; v_t=vec2((a_c.x*.5+.5+floor(i_a.w*3.99))/4.,t);
  float an2=smoothstep(.25,.85,.5+.5*sin(s*44.+.8*sin(ph*2.))); float lum=mix(.50,1.10,.5+.5*cos(ph+.75))*mix(1.,.62,an2*smoothstep(.02,.12,s))*mix(.86,1.1,t);
  v_k=vec4(lum,0.,0.,t); v_f=2.6; gl_Position=ecran(corps(vec2(${FIN}.,p.y))-vec2(${FIN}.,p.y)+q);
}`;

function Chat(canvas,opts){
  const o=Object.assign({base:'assets/img/',leger:false},opts||{});
  const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false,preserveDrawingBuffer:!!o.garder}); if(!gl) return null;
  let P={},T={},V={},n={},pret=false,perdu=false,im={},W=1,H=1,k=1,ox=0,oy=0;
  const bin=atob(SENS), sens=new Uint8Array(SX*SY); for(let i=0;i<sens.length;i++) sens[i]=bin.charCodeAt(i);
  const ang=(x,y)=>{const u=clamp(x/PW*SX-.5,0,SX-1.001),v=clamp(y/PH*SY-.5,0,SY-1.001),i=u|0,j=v|0,f=u-i,g=v-j,s=(a,b)=>sens[b*SX+a];return((s(i,j)*(1-f)+s(i+1,j)*f)*(1-g)+(s(i,j+1)*(1-f)+s(i+1,j+1)*f)*g)/127.5*Math.PI-Math.PI;};
  const champ=new Float32Array(GX*GY*4), rep=new Float32Array(GX*GY), bruit=new Float32Array(GX*GY); let actif=0;
  { const r=hasard(31),g=[];for(let i=0;i<20*14;i++)g.push(r()*2-1);for(let j=0;j<GY;j++)for(let i=0;i<GX;i++){const x=i/GX*18,y=j/GY*12,a=x|0,b=y|0,f=x-a,h=y-b,s=(p,q)=>g[q*20+p];bruit[j*GX+i]=(s(a,b)*(1-f)+s(a+1,b)*f)*(1-h)+(s(a,b+1)*(1-f)+s(a+1,b+1)*f)*h;} }
  let vite=1;  // à quelle allure le poil se recouche
  const lisse=()=>{vite=1;for(let c=0;c<champ.length;c+=4){champ[c]=1;champ[c+1]=champ[c+2]=champ[c+3]=0;}actif=0;}; lisse();
  const s={t:0,ronron:0,onde:null,x:0,y:0,fouet:1,main:[0,0,0,0]};              // x, y : où est le chat (0,0 = il remplit l'écran)
  let lances=null; const lancer=()=>window.Scene.programmes(gl,{base:[VS_BASE,FS_BASE],touffe:[VS_TOUFFE,FS_TOUFFE],queue:[VS_QUEUE,FS_TOUFFE]});
  const image=nom=>window.Scene.image((o.images&&o.images[nom])||o.base+nom);
  const par=f=>{gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,f);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);};
  const buf=(d,c)=>{const b=gl.createBuffer();gl.bindBuffer(c||gl.ARRAY_BUFFER,b);gl.bufferData(c||gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b;};
  function montage(){
    P=window.Scene.relie(gl,lances||lancer()); lances=null;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    const tex=i=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,i);gl.generateMipmap(gl.TEXTURE_2D);par(gl.LINEAR_MIPMAP_LINEAR);return t;};
    T.photo=tex(im.photo);T.touffe=tex(im.touffe);
    T.sens=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,T.sens);gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,SX,SY,0,gl.RED,gl.UNSIGNED_BYTE,sens);par(gl.LINEAR);
    T.champ=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,T.champ);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,GX,GY,0,gl.RGBA,gl.FLOAT,champ);par(gl.LINEAR);
    const v=[],ix=[],nx=44,ny=24,x1=1560;for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++)v.push(-60+(x1+60)*i/nx,-160+1220*j/ny);for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const a=j*(nx+1)+i,c=a+nx+1;ix.push(a,c,a+1,a+1,c,c+1);}n.base=ix.length;
    V.base=gl.createVertexArray();gl.bindVertexArray(V.base);buf(new Float32Array(v));gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buf(new Uint16Array(ix),gl.ELEMENT_ARRAY_BUFFER);gl.bindVertexArray(null);
    const st=[];for(let i=0;i<=5;i++)st.push(-1,i/5,1,i/5); const bande=buf(new Float32Array(st));
    const vao=l=>{const a=gl.createVertexArray();gl.bindVertexArray(a);gl.bindBuffer(gl.ARRAY_BUFFER,bande);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);buf(new Float32Array(l.flat()));gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,0,0);gl.vertexAttribDivisor(1,1);gl.bindVertexArray(null);return a;};
    const r=hasard(9),tf=[],px=o.leger?26:21,py=o.leger?16:12.5;for(let y=-130;y<1040;y+=py)for(let x=-110;x<FIN+6;x+=px)tf.push([x+(r()-.5)*px*1.3,y+(r()-.5)*py*1.4,r(),r()]);
    tf.sort((a,b)=>(b[0]+b[1]*.45)-(a[0]+a[1]*.45)); n.touffe=tf.length; V.touffe=vao(tf); V.rebours=vao(tf.slice().reverse());   // les bouts recouvrent les racines suivantes, dans un sens puis dans l'autre
    const qu=[],ps=o.leger?.017:.013;for(let a=1;a>=0;a-=ps){const l=[];for(let i=0;i<19;i++)l.push([clamp(a+(r()-.5)*ps*1.4,0,1),(i+.5+(r()-.5)*.8)/19*3.5-1.75,r(),r()]);l.sort((x,y)=>Math.abs(y[1])-Math.abs(x[1]));qu.push(...l);} n.queue=qu.length; V.queue=vao(qu);
    pret=true;
  }
  function taille(w,h,d){W=w;H=h;canvas.width=Math.max(1,Math.round(w*d));canvas.height=Math.max(1,Math.round(h*d));k=Math.max(w/PW,h/PH)*1.035;const fx=w<h?.42:.5;ox=(w-PW*k)*fx;oy=(h-PH*k)*.5;}
  const versQ=(x,y)=>[(x-ox)/k,(y-oy)/k];
  // une caresse, de a à b (points de l'écran) ; rend le chemin fait dans le sens du poil et celui fait à rebours
  function caresse(x0,y0,x1,y1,force){
    const a=versQ(x0,y0),b=versQ(x1,y1),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy); if(L<.4) return [0,0];
    const R=clamp(96/Math.pow(k,.55),84,170), ux=dx/L,uy=dy/L, i0=Math.max(0,Math.floor((Math.min(a[0],b[0])-R)/PW*GX)),i1=Math.min(GX-1,Math.ceil((Math.max(a[0],b[0])+R)/PW*GX)),j0=Math.max(0,Math.floor((Math.min(a[1],b[1])-R)/PH*GY)),j1=Math.min(GY-1,Math.ceil((Math.max(a[1],b[1])+R)/PH*GY));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){ const x=(i+.5)/GX*PW,y=(j+.5)/GY*PH,t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(L*L),0,1),e=(uy*(a[0]-x)+ux*(y-a[1]))/R, b1=bruit[(j*37%GY)*GX+(i*3%GX)], d=Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t)*(1+.22*b1); if(d>R) continue;
      const w=ss(R,R*.22,d)*clamp(L/24,0,1)*(force||1), th=ang(x,y), gx=Math.cos(th),gy=Math.sin(th), al=ux*gx+uy*gy, cr=gx*uy-gy*ux, c=(j*GX+i)*4, b0=bruit[j*GX+i];
      let cx,cy,ec=0; if(al>-.2){const X=al+.95-cr*e*.2,Y=cr*.72+al*e*.2,N=Math.hypot(X,Y);cx=X/N;cy=Y/N;ec=al>0?al:0;}
      else {const N=Math.min(1,.86+.14*b0);cx=(al-cr*e*.75)*N;cy=(cr+al*e*.75)*N+b0*.30;}                      // les poils s'ouvrent de chaque côté de la main
      champ[c]+=(cx-champ[c])*w; champ[c+1]+=(cy-champ[c+1])*w; champ[c+2]+=(ec-champ[c+2])*w; rep[j*GX+i]=al>-.2?.35+.5*Math.abs(b0):.8+1.3*Math.abs(b0); }
    actif=1; const th=ang((a[0]+b[0])/2,(a[1]+b[1])/2), al=ux*Math.cos(th)+uy*Math.sin(th); return al>=0?[L*al,0]:[0,-L*al];
  }
  function pas(dt){ s.t+=dt; if(s.onde){s.onde.t+=dt;if(s.onde.t>1.5)s.onde=null;}
    if(actif){ let m=0; const e=Math.exp(-dt*1.5*vite),f=Math.exp(-dt*2*vite); for(let i=0,c=0;i<rep.length;i++,c+=4){ if(rep[i]>0){rep[i]-=dt*vite;} else { const X=champ[c],Y=champ[c+1]; if(X<.55){ const q=Math.max(.62,Math.hypot(X,Y)),h=Math.atan2(Y,X)*e,l=1+(q-1)*e; champ[c]=Math.cos(h)*l; champ[c+1]=Math.sin(h)*l; }   // il revient en tournant, sans se ratatiner
        else { champ[c]=1+(X-1)*e; champ[c+1]=Y*e; } champ[c+2]*=f; } const a=Math.abs(champ[c]-1)+Math.abs(champ[c+1])+Math.abs(champ[c+2]); if(a<.006){champ[c]=1;champ[c+1]=champ[c+2]=0;} else if(a>m) m=a; } actif=m; } }
  function dessiner(){ if(!pret||perdu) return; gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T.champ);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,GX,GY,gl.RGBA,gl.FLOAT,champ);
    const parti=s.x!==0||s.y!==0;
    const U=p=>{const u=p.u;gl.useProgram(p.p);gl.uniform4f(u.u_vue,ox,oy,k,0);gl.uniform2f(u.u_res,W,H);gl.uniform1f(u.u_t,s.t);const w=s.onde;gl.uniform4f(u.u_onde,w?w.x:0,w?w.y:0,w?w.a:0,w?w.t:0);const r=s.ronron*.95;gl.uniform2f(u.u_ronron,Math.sin(s.t*157)*r*.45,Math.cos(s.t*157)*r);gl.uniform2f(u.u_place,s.x,s.y);gl.uniform4f(u.u_main,s.main[0],s.main[1],s.main[2],s.main[3]);if(u.u_bords)gl.uniform1f(u.u_bords,parti?1:0);if(u.u_fouet)gl.uniform1f(u.u_fouet,s.fouet);
      gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T.photo);gl.uniform1i(u.u_photo,0);if(u.u_champ)gl.uniform1i(u.u_champ,1);gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,T.sens);if(u.u_sens)gl.uniform1i(u.u_sens,2);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,T.touffe);if(u.u_touffe)gl.uniform1i(u.u_touffe,3);};
    if(s.x<0){U(P.queue);gl.bindVertexArray(V.queue);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,12,n.queue);}
    U(P.base);gl.bindVertexArray(V.base);gl.drawElements(gl.TRIANGLES,n.base,gl.UNSIGNED_SHORT,0);
    if(actif||parti){U(P.touffe);gl.uniform1f(P.touffe.u.u_rebours,0);gl.bindVertexArray(V.touffe);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,12,n.touffe);
      if(actif>.9){gl.uniform1f(P.touffe.u.u_rebours,1);gl.bindVertexArray(V.rebours);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,12,n.touffe);}}
    gl.bindVertexArray(null); }
  async function charger(){ lances=lancer(); const [a,b]=await Promise.all([image(o.leger?'chat-1300.webp':'chat-2200.webp'),image('touffes.webp'),window.Scene.prets(gl,lances)]); im={photo:a,touffe:b}; montage(); }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();perdu=true;pret=false;}); canvas.addEventListener('webglcontextrestored',()=>{perdu=false;P={};T={};V={};montage();if(api.surRetour)api.surRetour();});
  const api={etat:s,charger,taille,caresse,pas,dessiner,versQ,lisse,apaise(v){vite=v;},surRetour:null,frisson(x,y,a){const q=versQ(x,y);s.onde={x:q[0],y:q[1],a:a||1,t:0};},
    get pret(){return pret&&!perdu;},get actif(){return actif;},get sortie(){return -(FIN+QUEUE+260+ox/k);},get k(){return k;}};
  return api;
}
window.Chat=Chat;
})();
