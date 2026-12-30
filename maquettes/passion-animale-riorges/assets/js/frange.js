/* La séance : c'est vous qui coupez. Un trait de souris ou de doigt coupe la frange pour de bon, les mèches tombent,
   le chien ouvre les yeux, regarde le résultat, et si la frange penche il penche la tête d'autant pour la remettre droite. */
(function(){
'use strict';
const toile=document.getElementById('frange'), boite=document.getElementById('coupe'); if(!toile||!boite) return;
const html=document.documentElement, dit=document.getElementById('frange-dit'), bCoupe=document.getElementById('couper'), bPousse=document.getElementById('repousser');
const calme=matchMedia('(prefers-reduced-motion: reduce)').matches, sans=new URLSearchParams(location.search).has('sans-webgl');
const leger=Math.min(innerWidth,innerHeight)<620||(navigator.deviceMemory&&navigator.deviceMemory<4);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const DEBUT='Une frange, ça a l’air simple. Coupez.';
let sc=null,W=1,H=1,D=1,dMax=1,z=1,T=0,vu=false,raf=0,dernier=0,mesures=[],lent=0,charge=null,voile=null;
let tient=false,trait=null,coupes=0,juge=-1,verdict='',auto=null,pousse=false,ouverts=[0,0],vise=0,penche=0,regard=[0,0],cible=[0,0],prochain=0,clin=3,clinT=-9,frisson=0;
const ptr={x:0,y:0,vx:0,vy:0,t:-9,la:false};

function cadre(){
  const r=boite.getBoundingClientRect(); W=Math.max(1,r.width); H=Math.max(1,r.height);
  z=Math.max(H/1630,Math.min(H/1190,W/980)); return {x:1010,y:-165+H/z/2,z};
}
let prete=false;                                        // la scène est partie jouer la fin de la page (fin.js)
function mesure(){
  if(!sc||prete) return; const c=cadre(); sc.etat.cam=c; dMax=Math.min(window.devicePixelRatio||1,2); const pts=W*H*dMax*dMax,lim=leger?1.7e6:4.6e6; if(pts>lim) dMax*=Math.sqrt(lim/pts); D=dMax*(1-.26*lent); sc.taille(W,H,D);
}
function attente(){ // en attendant la scène : la même image, au même endroit
  const c=cadre(); voile=new Image(); voile.src=(window.__images&&window.__images['chien-frange.webp'])||(window.__base||'assets/img/')+'chien-frange.webp'; voile.alt=''; voile.style.cssText=`position:absolute;max-width:none;left:${W/2+(-24-c.x)*z}px;top:${H/2+(-176-c.y)*z}px;width:${1890*z}px;height:${1650*z}px`; boite.insertBefore(voile,toile); }
if(!html.classList.contains('sans-scene')) dit.textContent=DEBUT;
const secours=()=>{ html.classList.add('sans-frange'); if(voile) voile.remove(); dit.textContent='Une frange, ça a l’air simple.'; };
function prepare(){
  if(charge) return charge; sc=window.Chien&&!sans?window.Chien(toile,{base:window.__base||'assets/img/',images:window.__images,leger,garder:window.__garder,coupe:true,gros:{nom:['visage-2300.webp','visage-1200.webp'],cadre:[300,130,1310,1000]}}):null;
  if(!sc){ secours(); return charge=Promise.resolve(); }
  attente();
  return charge=sc.charger().then(()=>{ const e=sc.etat; e.pres=0; e.peek=0; e.ferme=[1,1]; e.vise=e.ang=e.a1=e.a2=sc.DROIT; mesure(); sc.pose(); for(let i=0;i<50;i++) sc.pas(1/100); sc.dessiner(); voile.remove(); voile=null; html.classList.add('frange-prete');
    sc.surRetour=()=>{sc.chargerOeil().catch(()=>{});if(prete){if(window.__fin)window.__fin.rendu();}else{mesure();reveille();}}; reveille(); return sc.chargerOeil().then(()=>{e.pres=1;sc.dessiner();}).catch(()=>{}); }).catch(e=>{console.warn('frange',e);secours();});
}

const versP=(x,y)=>{const c=sc.etat.cam;return[c.x+(x-W/2)/z,c.y+(y-H/2)/z];};
function yeux(){ const o=[-187,187].map(e=>{const p=sc.tete(e,0);return sc.couvre(p[0],p[1])<=1?1:0;}); ouverts=o; return o[0]+o[1]; }
function coupe(a,b,vx){ const n=sc.couper(a[0],a[1],b[0],b[1],vx); if(n){coupes+=n;frisson=1;} return n; }
function finCoupe(){ sc.detache(.12,0); if(coupes<4){coupes=0;return;} coupes=0; juger(); }
function juger(){
  const n=yeux(), b=sc.bilan(), e=sc.etat; juge=T; pousse=false; const rel=Math.atan(Math.tan(b.pente))-(e.ang-sc.DROIT), deg=Math.round(Math.abs(rel)*57.2958); penche=0;
  if(n===0) verdict=b.part>.5?'Il ne voit toujours rien. Un peu plus haut.':'Il en reste. Allez jusqu’au bout.';
  else if(b.part<.8) verdict='Il vous voit d’un œil. Allez jusqu’au bout.';
  else if(b.haut<.17) verdict='C’est court. Ça repousse, heureusement.';
  else if(deg<2) verdict='Droite, du premier coup\u00a0? Il n’en revient pas.';
  else { penche=clamp(-rel,-.34,.34); verdict=`Elle penche de ${deg}\u00a0degrés. Lui aussi, maintenant.`; }
  if(n&&b.part>=.8&&deg<2) penche=clamp(-rel,-.05,.05);
  vise=penche; bCoupe.hidden=true; bPousse.hidden=false; bPousse.style.visibility='';
}
function repousser(){ if(!sc||!sc.pret) return; pousse=true; juge=-1; vise=0; verdict=''; dit.textContent='Ça repousse.'; bPousse.style.visibility='hidden'; reveille(); }
function couperSeul(){ if(!sc||!sc.pret||auto) return; const s=(Math.random()<.5?-1:1)*(.07+Math.random()*.10), h=92+Math.random()*16; auto={t:0,p:null,f:u=>{const e=mix(-430,430,u);return sc.tete(e,h+e*s+7*Math.sin(u*9));}}; juge=-1; reveille(); }

/* ---- la main ---- */
const ici=e=>{const r=toile.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];};
toile.addEventListener('pointerdown',e=>{ if(e.button>0||!sc||!sc.pret||auto) return; tient=true; trait=ici(e); juge=-1; ptr.bouge=0; try{toile.setPointerCapture(e.pointerId);}catch(_){} reveille(); });
toile.addEventListener('pointermove',e=>{
  if(!sc||!sc.pret) return; const n=performance.now(),q=ici(e),dt=Math.max(8,n-ptr.t); ptr.vx=(q[0]-ptr.x)/dt*1e3; ptr.vy=(q[1]-ptr.y)/dt*1e3; ptr.x=q[0]; ptr.y=q[1]; ptr.t=n; ptr.la=e.pointerType!=='touch';
  if(tient){ const l=e.getCoalescedEvents?e.getCoalescedEvents():[]; for(const c of (l.length?l:[e])){ const p=ici(c); if(Math.hypot(p[0]-trait[0],p[1]-trait[1])<1.5) continue; ptr.bouge+=Math.hypot(p[0]-trait[0],p[1]-trait[1]); coupe(versP(...trait),versP(...p),ptr.vx/z); trait=p; } }
  reveille(); });
const lache=e=>{ if(!tient) return; tient=false; if(e.type==='pointerup'&&ptr.bouge<6){ const p=ici(e); coupe(versP(p[0]-26,p[1]),versP(p[0]+26,p[1]),0); } finCoupe(); };
toile.addEventListener('pointerup',lache); toile.addEventListener('pointercancel',lache); toile.addEventListener('pointerleave',()=>{ptr.la=false;});
bCoupe.addEventListener('click',()=>{ prepare().then(couperSeul); }); bPousse.addEventListener('click',repousser);

const ferme=(t,a,d)=>{const x=t-a;return x<0||x>d*2.4?0:x<d?ss(0,d,x):1-ss(d*1.15,d*2.4,x);};
function regle(dt){
  const e=sc.etat; e.T=T; const j=juge<0?-1:T-juge, vit=calme?0:1;
  if(auto){ auto.t+=dt/.85; const u=clamp(auto.t,0,1), p=auto.f(u*u*(3-2*u)); if(auto.p) coupe(auto.p,p,900); auto.p=p; if(u>=1){auto=null;finCoupe();} }
  if(pousse){ const reste=sc.repousse(dt*.52); if(!reste){pousse=false;verdict='';dit.textContent=DEBUT;bCoupe.hidden=false;bPousse.hidden=true;bPousse.style.visibility='';ouverts=[0,0];} else if((T*8|0)!==((T-dt)*8|0)) yeux(); }
  frisson*=Math.exp(-dt*7);
  const serre=tient||auto||(j>=0&&j<.42); if(j>=.9&&verdict){ dit.textContent=verdict; verdict=''; }
  const etat=j>1.15||(j<0&&!tient&&!auto&&!pousse)?1:0; e.vise=sc.DROIT+(etat?vise:e.ang-sc.DROIT)*(pousse?0:1)+vit*.010*Math.sin(T*.55);
  if(pousse) e.vise=sc.DROIT;
  const px=ptr.la?clamp((ptr.x-W*.5)/(W*.5),-1,1):0, py=ptr.la?clamp((ptr.y-H*.5)/(H*.5),-1,1):0, k=1-Math.exp(-dt*3);
  e.look[0]+=((tient?0:px*13)+vit*3*Math.sin(T*.37)-e.look[0])*k; e.look[1]+=((tient?3:py*7)+4*frisson-e.look[1])*k; e.souffle=vit*2.4*Math.sin(T*1.9); e.vent=vit*.5*Math.exp(-Math.pow(((T+3)%11-6)/1.1,2));
  if(T>clin){clinT=clin;clin=T+2.4+((T*7.13)%1)*3.4;} const c=ferme(T,clinT,.085), kf=1-Math.exp(-dt*(serre?26:17));
  for(let i=0;i<2;i++){ const but=serre?1:ouverts[i]?0:1; e.ferme[i]+=(but-e.ferme[i])*kf; if(e.ferme[i]<.012) e.ferme[i]=0; } if(!serre&&ouverts[0]+ouverts[1]){ e.clin=c; } else e.clin=0;
  // il regarde sa frange, puis vous
  if(T>prochain){prochain=T+1.1+((T*3.77)%1)*2.4;if(!ptr.la)cible=[(((T*5.31)%1)-.5)*1.5,(((T*2.17)%1)-.5)*.9];}
  if(ptr.la){const p=versP(ptr.x,ptr.y),dx=p[0]-1036,dy=p[1]-623,n=Math.hypot(dx,dy)+150;cible=[dx/n*1.15,dy/n*1.15];}
  const but=j>=0&&j<1.5?[.12*Math.sin(j*9),-1.25]:j>=1.5&&j<2.7?[0,.35]:cible, kr=1-Math.exp(-dt*15); regard[0]+=(but[0]-regard[0])*kr; regard[1]+=(but[1]-regard[1])*kr; const s=Math.sin(-(e.ang)),o=Math.cos(e.ang); e.regard=[(regard[0]*o-regard[1]*s)*6.2,(regard[0]*s+regard[1]*o)*4.6];
  e.sourcil+=((j>=.5&&j<2.6?14:2.5*Math.sin(T*.8)*vit)-e.sourcil)*(1-Math.exp(-dt*11));
  const n=performance.now(); if(tient&&trait){const p=versP(ptr.x,ptr.y);e.ptr={x:p[0],y:p[1],r:70,f:1500,vx:0,vy:0};}
  else if(ptr.la&&n-ptr.t<140){const p=versP(ptr.x,ptr.y);e.ptr={x:p[0],y:p[1],r:clamp(60/z,60,150),f:4200,vx:clamp(ptr.vx/z,-2200,2200),vy:clamp(ptr.vy/z,-2200,2200)};} else e.ptr=null;
}
function avance(dt,muet){ T+=dt; regle(dt); const n=Math.max(1,Math.min(12,Math.ceil(dt*120))),h=Math.min(dt,.1)/n; for(let i=0;i<n;i++) sc.pas(h); if(muet) return; const f=sc.etat.ferme,a=f[0],b=f[1],c=sc.etat.clin||0; f[0]=Math.max(a,c); f[1]=Math.max(b,c); sc.dessiner(); f[0]=a; f[1]=b; }
function image(n){ raf=0; if(prete||!vu||document.hidden||!sc||!sc.pret||window.__manuel){dernier=0;return;} const dt=dernier?(n-dernier)/1e3:1/60; dernier=n;
  if(dt<.25) mesures.push(dt); if(mesures.length>=24){const m=mesures.sort((a,b)=>a-b)[12];mesures=[];if(m>.026&&lent<1.6){lent+=.4;mesure();}}
  avance(Math.min(dt,.3)); if(!calme||tient||auto||pousse||sc.chutes.length||T-juge<4) raf=requestAnimationFrame(image); else dernier=0; }
function reveille(){ if(!raf&&!prete&&vu&&!document.hidden&&sc&&sc.pret&&!window.__manuel){dernier=0;raf=requestAnimationFrame(image);} }
new IntersectionObserver(e=>{ if(e[0].isIntersecting) prepare(); },{rootMargin:'130% 0px'}).observe(boite);
new IntersectionObserver(e=>{ vu=e[0].isIntersecting; reveille(); },{rootMargin:'40px'}).observe(boite);
document.addEventListener('visibilitychange',reveille); addEventListener('resize',()=>{ if(sc&&sc.pret&&!prete){mesure();sc.dessiner();} });
// le même chien sert à la fin de la page, avec la frange qu'on lui a coupée
function preter(){ return prepare().then(()=>{ if(!sc||!sc.pret) return null; prete=true; cancelAnimationFrame(raf); raf=0; tient=false; auto=null; pousse=false; ptr.la=false; return {sc,toile,penche:juge>=0?penche:0}; }); }
function reprendre(){ if(!prete) return; prete=false; boite.append(toile); const e=sc.etat; e.peek=0; e.balaye=0; e.ferme=[1,1]; e.clin=0; e.ptr=null; e.vise=e.ang=e.a1=e.a2=sc.DROIT; e.vang=e.v1=e.v2=0; e.regard=[0,0]; while(sc.repousse(1)); sc.chutes.length=0; juge=-1; vise=penche=0; verdict=''; ouverts=[0,0]; dit.textContent=DEBUT; bCoupe.hidden=false; bPousse.hidden=true; bPousse.style.visibility=''; mesure(); sc.pose(); sc.dessiner(); reveille(); }
window.__frange={prepare,avance,preter,reprendre,get prete(){return prete;},couper:(a,b,v)=>coupe(versP(...a),versP(...b),v||900),fin:finCoupe,tenir:v=>{tient=v;},repousser,couperSeul,get sc(){return sc;},get juge(){return juge;},pointe:(x,y,la)=>{ptr.x=x;ptr.y=y;ptr.la=la;ptr.t=performance.now();}};
})();
