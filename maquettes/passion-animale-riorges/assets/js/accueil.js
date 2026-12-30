/* L'accueil : d'abord des poils plein l'écran, puis on recule, c'est un chien ; il penche la tête et un œil apparaît.
   Au défilement, la mèche s'écarte et l'on descend dans cet œil, où quelqu'un se tient debout. */
(function(){
'use strict';
const sec=document.getElementById('accueil'), toile=document.getElementById('chien'), dit=sec&&sec.querySelector('.dit'), chapo=sec&&sec.querySelector('.chapo'); if(!sec||!toile) return;
const html=document.documentElement, q=new URLSearchParams(location.search);
const calme=matchMedia('(prefers-reduced-motion: reduce)').matches;
const leger=Math.min(innerWidth,innerHeight)<620||(navigator.deviceMemory&&navigator.deviceMemory<4);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const io=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const scene=window.Chien&&!q.has('sans-webgl')?Chien(toile,{base:window.__base||'assets/img/',images:window.__images,leger,garder:window.__garder}):null;
const FIN=4.0, BAS=9;                                   // durée de l'arrivée, en secondes
let W=1,H=1,A=0,D=1,dMax=1,z0=1,z1=1,z2=1,xb=0,T=0,prog=0,vu=true,marche=false,dernier=0,lent=0,mesures=[];
function secours(){ html.classList.add('sans-scene','pret','lettres'); }
if(!scene){ secours(); window.__accueil={pret:true}; return; }

function mesure(){
  const r=toile.getBoundingClientRect(); W=Math.max(1,r.width); H=Math.max(1,r.height); A=Math.max(0,H-dit.offsetHeight); const haut=H>W*1.02;   // A : ce que la barre d'adresse du téléphone cache en bas
  dMax=Math.min(window.devicePixelRatio||1,2); const pts=W*H*dMax*dMax, lim=leger?1.9e6:5.2e6; if(pts>lim) dMax*=Math.sqrt(lim/pts); D=dMax*(1-.28*lent);
  z0=Math.max(W/590,H/400);
  z1=haut?Math.min(W*1.17/1842,((H-A)*.505+A)/1650):Math.min(W*.62/1842,H*.90/1650);
  if(haut&&W>600) z1=Math.min(W*1.02/1842,((H-A)*.56+A)/1650);
  if(haut) z1=Math.min(z1,(H-chapo.offsetTop-chapo.offsetHeight-2)/1562);   // la tête reste sous la phrase, même sur un petit écran
  xb=haut?W*.5+4:W*.988-(1780-921)*z1;           // où se pose le milieu du bas de la photo
  z2=Math.max(W/250,H/(haut?200:152));
  scene.taille(W,H,D);
}
const vers=(px,py,sx,sy,z)=>({x:px+(W/2-sx)/z,y:py+(H/2-sy)/z,z}); // le point P (px,py) tombe en (sx,sy) à l'écran

let ptr={x:0,y:0,t:-9,vx:0,vy:0,la:false}, regard=[0,0], cible=[0,0], prochain=0, clin=5.2, clinT=-9;
addEventListener('pointermove',e=>{const n=performance.now(),dt=Math.max(8,n-ptr.t);if(e.pointerType==='touch')return;ptr.vx=(e.clientX-ptr.x)/dt*1e3;ptr.vy=(e.clientY-ptr.y)/dt*1e3;ptr.x=e.clientX;ptr.y=e.clientY;ptr.t=n;ptr.la=true;reveille();},{passive:true});
addEventListener('pointerdown',e=>{ptr.x=e.clientX;ptr.y=e.clientY;ptr.t=performance.now();ptr.vx=ptr.vy=0;ptr.tape=T;},{passive:true});
document.addEventListener('pointerleave',()=>{ptr.la=false;});

const ferme=(t,a,d)=>{const x=t-a;return x<0||x>d*2.4?0:x<d?ss(0,d,x):1-ss(d*1.15,d*2.4,x);};
function regle(dt){ // tout ce qui ne dépend que du temps et du défilement
  const e=scene.etat, t=calme?FIN+2:T; e.T=T;
  // la tête et la mèche
  const pench=t>2.22, s=prog;
  e.peek=calme?1:ss(2.28,3.2,t); e.balaye=ss(.0,.34,s);
  const px=ptr.la?clamp((ptr.x-W*.5)/(W*.5),-1,1):0, py=ptr.la?clamp((ptr.y-H*.5)/(H*.5),-1,1):0, libre=ss(FIN-.3,FIN+.9,t)*(1-ss(.1,.4,s));
  e.vise=(pench||calme?0:scene.DROIT)+libre*(-.030*px+.010*Math.sin(t*.55)); 
  const k=1-Math.exp(-dt*3.2); e.look[0]+=((px*17+3*Math.sin(t*.37))*libre-e.look[0])*k; e.look[1]+=((py*10)*libre-e.look[1])*k;
  e.souffle=2.2*Math.sin(t*1.9)*(1-ss(.2,.6,s)); e.vent=.5*Math.exp(-Math.pow((((t+3)%11)-6)/1.1,2))*libre;
  // les yeux : ils s'ouvrent quand la mèche passe, puis cherchent le visiteur
  let f=t<2.8?1:1-ss(2.8,3.04,t); if(calme)f=0; f=Math.max(f,ferme(t,3.72,.085)); if(t>FIN+1){ if(t>clin){clinT=clin;clin=t+(s>.5?4.5:2.6)+((t*7.13)%1)*3.6;} f=Math.max(f,ferme(t,clinT,mix(.085,.12,ss(.5,.9,s)))); }
  e.ferme[0]=e.ferme[1]=f;
  if(t>prochain){prochain=t+1.1+((t*3.77)%1)*2.4; if(!ptr.la) cible=[(((t*5.31)%1)-.5)*1.7,(((t*2.17)%1)-.5)*1.1];}
  if(ptr.la){ const X=xb+(1131-921)*z1, Y=H+BAS-(1474-565)*z1; const dx=ptr.x-X,dy=ptr.y-Y,n=Math.hypot(dx,dy)+120; cible=[dx/n*1.15,dy/n*1.15]; }
  const go=t<3.2?[-.75,.55]:t<4.8?[.05,.1]:cible, kr=1-Math.exp(-dt*(t<3.6?26:15)), cal=1-ss(.18,.5,s);
  regard[0]+=(go[0]*cal-regard[0])*kr; regard[1]+=(go[1]*cal-regard[1])*kr; e.regard=[regard[0]*6.2,regard[1]*4.2];
  e.sourcil=(13*ss(3.1,3.3,t)*(1-.62*ss(3.8,4.8,t))+2.5*Math.sin(t*.8)*libre)*(1-ss(.3,.6,s));
  // la caméra
  const a=calme?1:io(clamp((t-.08)/2.2,0,1)), u=ss(.13,.90,s), za=Math.exp(mix(Math.log(z0),Math.log(z1),a));
  const R=vers(921,1474,xb,H+BAS,z1), m0=(1/za-1/z1)/(1/z0-1/z1||1); let cam={x:mix(R.x,1040,m0),y:mix(R.y,604,m0),z:za};
  if(u>0){ // vers l'œil gauche ; il glisse à sa place pendant que l'on approche
    const z=Math.exp(mix(Math.log(z1),Math.log(z2),u)), ex=xb+(770-921)*z1, ey=H+BAS-(1474-664)*z1, haut=H>W*1.02, v=1-(1/z-1/z2)/(1/z1-1/z2||1);
    cam=vers(770,664,mix(ex,haut?W*.5:W*.64,v),mix(ey,haut?H*.36:H*.50,v),z);
    cam.y=Math.min(cam.y,1474-(H/2+BAS)/z); }   // le bas de la photo ne remonte jamais dans l'écran
  e.cam=cam; e.pres=ss(1.05,2.2,cam.z); e.meche=1;
  // la main (la souris, le doigt) dans les poils
  const n=performance.now(); if(ptr.la&&n-ptr.t<160&&s<.2&&t>FIN-.6) e.ptr={x:cam.x+(ptr.x-W/2)/cam.z,y:cam.y+(ptr.y-H/2)/cam.z,r:clamp(66/cam.z,60,190),f:5200,vx:clamp(ptr.vx/cam.z,-2600,2600),vy:clamp(ptr.vy/cam.z,-2600,2600)};
  else if(ptr.tape!==undefined&&T-ptr.tape<.22&&s<.2) e.ptr={x:cam.x+(ptr.x-W/2)/cam.z,y:cam.y+(ptr.y-H/2)/cam.z,r:clamp(74/cam.z,80,260),f:14000,vx:0,vy:-900}; else e.ptr=null;
  // les textes
  sec.style.setProperty('--voile',ss(.54,.86,s).toFixed(3)); html.classList.toggle('lettres',t>1.3||calme); html.classList.toggle('pret',t>2.0||calme); sec.classList.toggle('dedans',s>.74); sec.classList.toggle('parti',s>.035);
}
function avance(dt,muet){ let n=Math.max(1,Math.min(14,Math.ceil(dt*120))); const h=Math.min(dt,.12)/n; T+=dt; regle(dt); for(let i=0;i<n;i++) scene.pas(h); if(!muet) scene.dessiner(); }
function defile(){ const l=window.__lenis, y=l&&l.animatedScroll!==undefined?l.animatedScroll:scrollY, d=sec.offsetHeight-H; return d>40?clamp((y-sec.offsetTop)/d,0,1):0; }
let raf=0; function image(n){ raf=0; if(!vu||document.hidden||!scene.pret){dernier=0;marche=false;return;}
  let dt=dernier?(n-dernier)/1e3:1/60; dernier=n; prog=defile();
  if(dt<.25){mesures.push(dt);} if(mesures.length>=24){const m=mesures.sort((a,b)=>a-b)[12];mesures=[];if(m>.026&&lent<1.6){lent+=.4;mesure();}}
  avance(Math.min(dt,.3)); raf=requestAnimationFrame(image); }
function reveille(){ if(!raf&&vu&&!document.hidden&&scene.pret&&!window.__manuel){dernier=0;raf=requestAnimationFrame(image);} }
new IntersectionObserver(e=>{vu=e[0].isIntersecting;reveille();},{rootMargin:'60px'}).observe(sec);
document.addEventListener('visibilitychange',reveille);
let larg=0; addEventListener('resize',()=>{ const l=innerWidth; if(l===larg&&leger&&Math.abs(innerHeight-H)<130) return; larg=l; mesure(); if(scene.pret){prog=defile();regle(.016);scene.dessiner();} });
scene.surRetour=()=>{scene.chargerOeil().catch(()=>{});mesure();reveille();};

mesure(); larg=innerWidth;
const pret=scene.charger().then(()=>{ mesure(); if(scrollY>H*.5||calme) T=FIN+1; prog=defile(); regle(.016); if(T>FIN){const e=scene.etat;e.ang=e.a1=e.a2=e.vise;e.vang=e.v1=e.v2=0;} scene.pose(); scene.dessiner(); html.classList.add('scene'); if(calme){ return scene.chargerOeil().catch(()=>{}); } reveille(); setTimeout(()=>scene.chargerOeil().catch(()=>{}),1200); })
  .catch(e=>{console.warn('scène',e);secours();});
setTimeout(()=>{ if(!scene.pret) html.classList.add('lettres','pret'); },3400);
// pour les essais et le film : on avance l'horloge à la main
window.__accueil={get pret(){return scene.pret;},attend:pret,scene,avance:(dt,muet)=>{prog=defile();avance(dt,muet);},vaA:(t)=>{const h=1/60;while(T<t-1e-6){prog=defile();const d=Math.min(h,t-T);T+=d;regle(d);scene.pas(d/2);scene.pas(d/2);}scene.dessiner();},prog:(s)=>{prog=s;},mesure,get T(){return T;},FIN};
})();
