/* La fin répond à l'arrivée : c'est le même chien, avec la frange que le visiteur lui a coupée. Elle repousse, il ne voit plus rien,
   il souffle dessus, elle retombe ; alors il penche la tête, comme au début. */
(function(){
'use strict';
const sec=document.getElementById('contact'), place=document.getElementById('revenu'), F=window.__frange; if(!sec||!place||!F) return;
const html=document.documentElement; if(html.classList.contains('sans-scene')) return;
const nuit=document.createElement('div'); nuit.className='nuit'; nuit.setAttribute('aria-hidden','true'); place.append(nuit);      // trois nuits passent pendant que ça repousse
{ const s=place.querySelector('.secours'), n='chien-coupe.webp'; s.loading='eager'; s.src=(window.__images&&window.__images[n])||(window.__base||'assets/img/')+n; s.alt=''; }   // en attendant la scène : la frange coupée
const calme=matchMedia('(prefers-reduced-motion: reduce)').matches, leger=Math.min(innerWidth,innerHeight)<620||(navigator.deviceMemory&&navigator.deviceMemory<4);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
let sc=null,demande=null,W=1,H=1,z=1,xb=0,dMax=1,lent=0,num=[0,0],mesures=[],raf=0,dernier=0,vu=false,T=0,depart=-1,pleine=-1,penche=0,ouverts=[1,1],regard=[0,0],cible=[0,0],prochain=0,clin=2.2,clinT=-9;
const ptr={x:0,y:0,vx:0,vy:0,t:-9,la:false};
addEventListener('pointermove',e=>{ if(!vu||e.pointerType==='touch') return; const n=performance.now(),dt=Math.max(8,n-ptr.t),r=sec.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top; ptr.vx=(x-ptr.x)/dt*1e3; ptr.vy=(y-ptr.y)/dt*1e3; ptr.x=x; ptr.y=y; ptr.t=n; ptr.la=true; },{passive:true});
document.addEventListener('pointerleave',()=>{ptr.la=false;});

function mesure(){ // le même cadrage que l'accueil
  if(!sc) return; const r=place.getBoundingClientRect(); W=Math.max(1,r.width); H=Math.max(1,r.height); const haut=innerHeight>innerWidth*1.02, h=haut?innerHeight:Math.min(H,innerHeight*1.02);
  z=haut?Math.min(W*1.17/1842,h*.505/1650):Math.min(W*.62/1842,h*.90/1650); if(haut&&W>600) z=Math.min(W*1.02/1842,h*.56/1650); xb=haut?W*.5+4:W*.988-(1780-921)*z;
  const q=sec.querySelector('.numero').getBoundingClientRect(); num=[q.left+q.width*.5-r.left,q.top+q.height*.5-r.top];
  dMax=Math.min(window.devicePixelRatio||1,2); const pts=W*H*dMax*dMax,lim=leger?1.9e6:5.2e6; if(pts>lim) dMax*=Math.sqrt(lim/pts);
  sc.etat.cam={x:921+(W/2-xb)/z,y:1474+(H/2-H-9)/z,z}; sc.taille(W,H,dMax*(1-.28*lent)); sc.dessiner();
}
function installe(){ // le canevas change de place, la frange garde la coupe du visiteur ; s'il n'a rien coupé, elle est coupée droite, hors de sa vue
  if(demande) return demande;
  return demande=F.preter().then(p=>{ if(!p){demande=null;return;} sc=p.sc; penche=p.penche; const e=sc.etat;
    if(sc.bilan().part<.5){ penche=0; const a=sc.tete(-470,96),b=sc.tete(470,96); sc.couper(a[0],a[1],b[0],b[1],0); sc.chutes.length=0; }
    e.ferme=[0,0]; e.clin=0; e.leve=0; e.ptr=null; e.vise=sc.DROIT+penche; T=0; depart=pleine=-1; regard=[0,0]; ouverts=[1,1]; prochain=0; clin=1.6; clinT=-9;
    place.insertBefore(p.toile,nuit); mesure(); for(let i=0;i<60;i++) sc.pas(1/100); sc.dessiner(); html.classList.add('fin-prete');
    if(calme){ while(sc.repousse(1)); depart=0; pleine=0; T=9; e.vise=0; e.peek=1; for(let i=0;i<400;i++) sc.pas(1/100); regle(.016); sc.dessiner(); }
    reveille(); });
}
function rend(){ if(!demande||!sc) return; demande=null; sc=null; cancelAnimationFrame(raf); raf=0; F.reprendre(); }

const ferme=(t,a,d)=>{const x=t-a;return x<0||x>d*2.4?0:x<d?ss(0,d,x):1-ss(d*1.15,d*2.4,x);};
const POUSSE=2.9, SOUFFLE=.55, PENCHE=1.95; // secondes après la repousse
function regle(dt){
  const e=sc.etat; e.T=T;
  if(depart<0&&sec.getBoundingClientRect().bottom-innerHeight<H*.24) depart=T;
  const t=depart<0?-1:T-depart, u=pleine<0?-1:T-pleine, th=u-PENCHE+2.22, libre=ss(4,5,th);           // th : la même horloge que l'arrivée
  // la frange redescend devant les yeux
  let part=0; if(t>1.05&&pleine<0){ if(!sc.repousse(dt*(.16+.62*ss(1.05,2.6,t)))) pleine=T; if((T*10|0)!==((T-dt)*10|0)) ouverts=[-187,187].map(k=>{const p=sc.tete(k,0);return sc.couvre(p[0],p[1])<=1?1:0;}); part=1; }
  const n3=t>1.05&&t<POUSSE+1.4?ss(-.05,1.05,(t-1.05)/(POUSSE+.2))*3:0, m3=n3%1; nuit.style.visibility=n3>0&&n3<3?'visible':'hidden'; if(n3>0&&n3<3) nuit.style.transform=`translateX(${(-1.9+2.9*m3)*100/1.9}%)`;
  // la tête : droite pendant la repousse, puis elle penche
  e.vise=u>PENCHE?libre*(ptr.la?-.030*clamp((ptr.x-W*.5)/(W*.5),-1,1):0)+libre*.010*Math.sin(T*.55):sc.DROIT+penche*(1-ss(1.0,2.4,t))+.010*Math.sin(T*.55);
  e.peek=ss(2.28,3.2,th);
  const px=ptr.la?clamp((ptr.x-W*.5)/(W*.5),-1,1):0, py=ptr.la?clamp((ptr.y-H*.5)/(H*.5),-1,1):0, k=1-Math.exp(-dt*3.2), pousse=ss(SOUFFLE-.32,SOUFFLE-.06,u)*(1-ss(SOUFFLE,SOUFFLE+.12,u));
  e.look[0]+=((px*15+3*Math.sin(T*.37))-e.look[0])*k; e.look[1]+=((py*9)-12*pousse-e.look[1])*k*(1+2*pousse); e.souffle=2.4*Math.sin(T*1.9)+9*pousse; e.vent=.5*Math.exp(-Math.pow((((T+3)%11)-6)/1.1,2))*libre;
  // les yeux
  if(T>clin){clinT=clin;clin=T+2.4+((T*7.13)%1)*3.6;} const c=ferme(T,clinT,.085), vole=u>SOUFFLE+.05&&u<SOUFFLE+.62, voit=u>=0?[vole?1:0,vole?1:0]:ouverts, kf=1-Math.exp(-dt*17);
  if(th<2.8) for(let i=0;i<2;i++){ e.ferme[i]+=((voit[i]?0:1)-e.ferme[i])*kf; if(e.ferme[i]<.012) e.ferme[i]=0; }
  else { const f=Math.max(1-ss(2.8,3.04,th),ferme(th,3.72,.085)); e.ferme[0]=e.ferme[1]=f; }
  e.clin=voit[0]+voit[1]||th>4.6?c:0;
  if(T>prochain){prochain=T+1.1+((T*3.77)%1)*2.4;if(!ptr.la)cible=[(((T*5.31)%1)-.5)*1.7,(((T*2.17)%1)-.5)*1.1];}
  const numero=th>5&&th<6.5; if(ptr.la||numero){ const X=xb+(1131-921)*z,Y=H+9-(1474-565)*z,dx=(numero?num[0]:ptr.x)-X,dy=(numero?num[1]:ptr.y)-Y,n=Math.hypot(dx,dy)+120; cible=[dx/n*1.15,dy/n*1.15]; }   // une fois, il regarde le numéro ; sinon, la souris
  const but=th>4.8?cible:th>3.2?[.05,.1]:th>2?[-.75,.55]:vole?[0,.15]:part?[.1*Math.sin(t*5),mix(-1.25,.7,ss(1.2,2.7,t))]:t>.6?[0,-1.25]:cible, kr=1-Math.exp(-dt*15);
  regard[0]+=(but[0]-regard[0])*kr; regard[1]+=(but[1]-regard[1])*kr; const s=Math.sin(-e.ang),o=Math.cos(e.ang); e.regard=[(regard[0]*o-regard[1]*s)*6.2,(regard[0]*s+regard[1]*o)*4.4];
  const sour=th>3.1?13*ss(3.1,3.3,th)*(1-.62*ss(3.8,4.8,th))+2.5*Math.sin(T*.8)*libre:t>.6&&u<0?14*(1-ss(1.6,2.8,t)):vole?12:0; e.sourcil+=(sour-e.sourcil)*(1-Math.exp(-dt*11));
  // il souffle vers le haut ; sinon, la souris dans les poils
  const n=performance.now();
  e.leve=ss(SOUFFLE,SOUFFLE+.07,u)*(1-ss(SOUFFLE+.34,SOUFFLE+.52,u));
  if(ptr.la&&n-ptr.t<160&&libre>.5) e.ptr={x:e.cam.x+(ptr.x-W/2)/z,y:e.cam.y+(ptr.y-H/2)/z,r:clamp(66/z,60,190),f:5200,vx:clamp(ptr.vx/z,-2600,2600),vy:clamp(ptr.vy/z,-2600,2600)}; else e.ptr=null;
}
function avance(dt,muet){ if(!sc) return; T+=dt; regle(dt); const n=Math.max(1,Math.min(14,Math.ceil(dt*120))),h=Math.min(dt,.12)/n; for(let i=0;i<n;i++) sc.pas(h); if(muet) return; const f=sc.etat.ferme,a=f[0],b=f[1],c=sc.etat.clin||0; f[0]=Math.max(a,c); f[1]=Math.max(b,c); sc.dessiner(); f[0]=a; f[1]=b; }
function image(n){ raf=0; if(!vu||document.hidden||!sc||!sc.pret||window.__manuel){dernier=0;return;} const dt=dernier?(n-dernier)/1e3:1/60; dernier=n;
  if(dt<.25) mesures.push(dt); if(mesures.length>=24){const m=mesures.sort((a,b)=>a-b)[12];mesures=[];if(m>.026&&lent<1.6){lent+=.4;mesure();}}
  avance(Math.min(dt,.3)); if(!calme) raf=requestAnimationFrame(image); else dernier=0; }
function reveille(){ if(!raf&&vu&&!document.hidden&&sc&&sc.pret&&!window.__manuel){dernier=0;raf=requestAnimationFrame(image);} }
new IntersectionObserver(e=>{ if(e[0].isIntersecting) installe(); },{rootMargin:'120% 0px 40% 0px'}).observe(sec);
new IntersectionObserver(e=>{ vu=e[0].isIntersecting; reveille(); },{rootMargin:'30px'}).observe(sec);
new IntersectionObserver(e=>{ if(e[0].isIntersecting) rend(); },{rootMargin:'70% 0px'}).observe(document.getElementById('coupe'));
document.addEventListener('visibilitychange',reveille); let larg=innerWidth; addEventListener('resize',()=>{ if(!sc||!sc.pret||(leger&&innerWidth===larg&&Math.abs(place.offsetHeight-H)<130)) return; larg=innerWidth; mesure(); });
window.__fin={installe,rend,avance,rendu(){mesure();reveille();},get sc(){return sc;},get T(){return T;},get depart(){return depart;},get pleine(){return pleine;}};
})();
