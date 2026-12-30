/* Le chat : dans le sens du poil il ronronne ; à rebours sa peau tressaille, il prévient deux fois, puis il s'en va. */
(function(){
'use strict';
const toile=document.getElementById('poils'), boite=document.getElementById('pelage'); if(!toile||!boite) return;
const html=document.documentElement, dit=document.getElementById('chat-dit'), bSens=document.getElementById('sens'), bRebours=document.getElementById('rebours'), derriere=boite.querySelector('.parti-dit');
const calme=matchMedia('(prefers-reduced-motion: reduce)').matches, sans=new URLSearchParams(location.search).has('sans-webgl');
const leger=Math.min(innerWidth,innerHeight)<620||(navigator.deviceMemory&&navigator.deviceMemory<4);
const clamp=(x,a,b)=>x<a?a:x>b?b:x, ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const DEBUT='Caressez-le, de gauche à droite.', SENS=bSens.innerHTML, SEUILS=[620,1500,2500]; // chemin fait à rebours, en points de la photo : il tressaille, il prévient, il part
let sc=null,W=1,H=1,D=1,dMax=1,T=0,vu=false,raf=0,dernier=0,mesures=[],lent=0,charge=null;
let bien=0,mal=0,etape=0,lieu='la',tl=0,auto=null,tient=false,dernierDit=DEBUT; const p={x:0,y:0,t:-9,la:false,m:[0,0]};
if(!html.classList.contains('sans-scene')) dit.textContent=DEBUT;
const phrase=t=>{ if(t!==dernierDit){dernierDit=t;dit.textContent=t;} };

function mesure(){ if(!sc) return; const r=boite.getBoundingClientRect(); W=Math.max(1,r.width); H=Math.max(1,r.height); dMax=Math.min(window.devicePixelRatio||1,2); const pts=W*H*dMax*dMax,lim=leger?1.5e6:4.2e6; if(pts>lim) dMax*=Math.sqrt(lim/pts); D=dMax*(1-.26*lent); sc.taille(W,H,D); }
function prepare(){
  if(charge) return charge; sc=window.Chat&&!sans?window.Chat(toile,{base:window.__base||'assets/img/',images:window.__images,leger,garder:window.__garder}):null;
  if(!sc){ html.classList.add('sans-poils'); dit.textContent='Il part quand il veut.'; return charge=Promise.resolve(); }
  return charge=sc.charger().then(()=>{ mesure(); sc.dessiner(); html.classList.add('poils-prets'); sc.surRetour=()=>{mesure();reveille();}; reveille(); }).catch(e=>{console.warn('chat',e);html.classList.add('sans-poils');dit.textContent='Il part quand il veut.';});
}
function passe(a,b,poids){ // la main passe, de a à b
  if(lieu!=='la') return; const k=sc.k, long=clamp(1500*k/W,1,2.7); let [s,r]=sc.caresse(a[0],a[1],b[0],b[1],1); s*=long; r*=long; // sur un petit écran, une caresse est plus courte : elle compte autant p.m[0]+=(b[0]-a[0])/k*.12; p.m[1]+=(b[1]-a[1])/k*.12;
  bien=clamp(bien+s*poids/2100-r*poids/700,0,1); mal=Math.max(0,mal+r*poids-s*poids*.35);
  if(r>0&&etape<3&&mal>SEUILS[etape]){ etape++; sc.frisson(b[0],b[1],.5+.35*etape); if(etape===1) phrase('À rebours, il n’aime pas.'); else if(etape===2) phrase('Il vous aura prévenu.'); else part(); }
  else if(s>0&&bien>.42&&etape<3) phrase('Il ronronne.');
}
function part(){ lieu='part'; sc.apaise(3.2); tl=0; auto=null; bien=0; derriere.style.visibility='visible'; derriere.removeAttribute('aria-hidden'); bSens.hidden=true; bRebours.hidden=true; reveille(); }
function revient(){ if(lieu!=='parti') return; lieu='revient'; tl=0; mal=0; etape=0; bien=0; sc.lisse(); reveille(); }
function rentre(){ lieu='la'; sc.etat.x=sc.etat.y=0; derriere.style.visibility=''; derriere.setAttribute('aria-hidden','true'); bRebours.hidden=false; bSens.innerHTML=SENS; bSens.hidden=false; phrase(DEBUT); }

function regle(dt){
  const e=sc.etat; tl+=dt;
  if(auto){ auto.t+=dt/auto.d; const u=clamp(auto.t,0,1),v=u*u*(3-2*u),q=[W*(auto.a+(auto.b-auto.a)*v),H*(auto.h+.03*Math.sin(v*3.1))]; if(auto.p) passe(auto.p,q,auto.force); auto.p=q; if(u>=1) auto=null; }
  bien=Math.max(0,bien-dt*.045); mal=Math.max(0,mal-dt*(tient||auto?0:110)); if(etape&&mal<SEUILS[0]*.35&&lieu==='la'){etape=0;}
  const ron=bien*ss(.2,.6,bien); e.ronron+=(ron*(calme?0:1)-e.ronron)*(1-Math.exp(-dt*2.4));
  // la peau suit un peu la main, puis revient
  const f=Math.exp(-dt*6.5); p.m[0]=clamp(p.m[0]*f,-26,26); p.m[1]=clamp(p.m[1]*f,-18,18); const q=sc.versQ(p.x,p.y); e.main=[q[0],q[1],p.m[0],p.m[1]];
  if(lieu==='part'){ const d=calme?.01:3.3,u=clamp((tl-.28)/d,0,1); if(tl>=.28){ e.x=sc.sortie*(u*u*(1.9-.9*u)); e.y=Math.sin(tl*7.4)*9*ss(0,.2,u); if(e.x===0) e.x=-.01; } e.fouet=1.1;
    if(u>=1){ lieu='parti'; e.y=0; phrase('Il revient si on ne l’appelle pas.'); bSens.textContent='Attendre'; bSens.hidden=false; tl=0; } }
  else if(lieu==='parti'){ if(tl>11) revient(); }
  else if(lieu==='revient'){ const u=clamp(tl/(calme?.01:1.7),0,1),v=1-Math.pow(1-u,3); e.x=0; e.y=(1-v)*1330+(u<1?Math.sin(tl*8)*8*(1-u):0); if(u>=1) rentre(); else if(e.y===0) e.y=.01; }
}
function avance(dt,muet){ T+=dt; regle(dt); const n=Math.max(1,Math.ceil(dt/.034)); for(let i=0;i<n;i++) sc.pas(dt/n); if(!muet) sc.dessiner(); }
function image(n){ raf=0; if(!vu||document.hidden||!sc||!sc.pret||window.__manuel){dernier=0;return;} const dt=dernier?(n-dernier)/1e3:1/60; dernier=n;
  if(dt<.25) mesures.push(dt); if(mesures.length>=24){const m=mesures.sort((a,b)=>a-b)[12];mesures=[];if(m>.026&&lent<1.6){lent+=.4;mesure();}}
  avance(Math.min(dt,.3)); if(!calme||auto||tient||sc.actif||lieu!=='la') raf=requestAnimationFrame(image); else dernier=0; }
function reveille(){ if(!raf&&vu&&!document.hidden&&sc&&sc.pret&&!window.__manuel){dernier=0;raf=requestAnimationFrame(image);} }

const ici=e=>{const r=toile.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top];};
toile.addEventListener('pointerdown',e=>{ if(!sc||!sc.pret) return; const q=ici(e); p.x=q[0];p.y=q[1];p.la=true; tient=true; try{toile.setPointerCapture(e.pointerId);}catch(_){} reveille(); });
toile.addEventListener('pointermove',e=>{ if(!sc||!sc.pret) return; const q=ici(e); if(p.la&&!auto) passe([p.x,p.y],q,tient?1:.42); p.x=q[0];p.y=q[1];p.la=true; reveille(); });
for(const t of['pointerup','pointercancel']) toile.addEventListener(t,e=>{tient=false;if(e.pointerType==='touch')p.la=false;});
toile.addEventListener('pointerleave',()=>{p.la=false;});
const main=(a,b,h,d,force)=>{ if(auto||lieu!=='la') return; auto={t:0,p:null,a,b,h,d,force}; reveille(); };
bSens.addEventListener('click',()=>prepare().then(()=>{ if(!sc||!sc.pret) return; if(lieu==='parti') revient(); else main(.06,.94,.40,1.15,1); }));
bRebours.addEventListener('click',()=>prepare().then(()=>{ if(sc&&sc.pret) main(.92,.10,.52,.9,1); }));
new IntersectionObserver(e=>{ if(e[0].isIntersecting) prepare(); },{rootMargin:'130% 0px'}).observe(boite);
new IntersectionObserver(e=>{ vu=e[0].isIntersecting; reveille(); },{rootMargin:'40px'}).observe(boite);
document.addEventListener('visibilitychange',reveille); addEventListener('resize',()=>{ if(sc&&sc.pret){mesure();sc.dessiner();} });
window.__chat={prepare,avance,passe:(a,b,k)=>{p.x=b[0];p.y=b[1];passe(a,b,k===undefined?1:k);},part,revient,get sc(){return sc;},get lieu(){return lieu;},get humeur(){return{bien,mal,etape};}};
})();
