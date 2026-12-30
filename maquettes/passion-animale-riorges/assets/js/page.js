/* La page : défilement, barre du haut, menu, communes, formulaire. */
(function(){
'use strict';
const html=document.documentElement, un=s=>document.querySelector(s), tous=s=>[...document.querySelectorAll(s)];
const calme=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---- défilement à peine lissé ---- */
let lenis=null;
if(!calme&&window.Lenis&&!window.__manuel){ lenis=new window.Lenis({lerp:.115,smoothWheel:true}); const tour=t=>{lenis.raf(t);requestAnimationFrame(tour);}; requestAnimationFrame(tour); }
window.__lenis=lenis;
window.__scrollTo=y=>{ if(lenis) lenis.scrollTo(y,{immediate:true,force:true}); else window.scrollTo(0,y); };
function aller(but){ const e=document.querySelector(but); if(!e) return; const y=e.id==='accueil'?0:e.getBoundingClientRect().top+scrollY; if(lenis) lenis.scrollTo(y,{duration:Math.min(1.6,.7+Math.abs(y-scrollY)/9000)}); else window.scrollTo(0,y); }

/* ---- la barre du haut : dans la page tant qu'on est en haut, puis elle revient quand on remonte ---- */
const tete=un('#tete'); let avant=scrollY, cumul=0, fixe=false;
function barre(){
  const y=scrollY, d=y-avant; avant=y;
  if(!fixe&&y>220){ fixe=true; cumul=0; tete.classList.add('fixe'); requestAnimationFrame(()=>requestAnimationFrame(()=>{ if(fixe) tete.classList.add('glisse'); })); }
  else if(fixe&&y<8){ fixe=false; tete.classList.remove('fixe','glisse','montre'); return; }
  if(!fixe) return; cumul=d>0===cumul>0?cumul+d:d;
  if(cumul<-34) tete.classList.add('montre'); else if(cumul>10&&!tete.contains(document.activeElement)) tete.classList.remove('montre');
}
addEventListener('scroll',barre,{passive:true}); barre();
tete.addEventListener('focusin',()=>{ if(fixe) tete.classList.add('montre'); });

/* ---- le menu du téléphone ---- */
const menu=un('#menu'), ouvre=un('.ouvre');
if(menu&&menu.showModal){
  ouvre.addEventListener('click',()=>{ menu.showModal(); if(lenis) lenis.stop(); html.style.overflow='hidden'; });
  menu.addEventListener('close',libere); un('.ferme').addEventListener('click',()=>menu.close());
}
function libere(){ html.style.overflow=''; if(lenis) lenis.start(); }
document.addEventListener('click',e=>{ const a=e.target.closest('a[href^="#"]'); if(!a||e.metaKey||e.ctrlKey) return; const but=a.getAttribute('href'); if(but.length<2) return; e.preventDefault();
  if(menu&&menu.open){ menu.close(); libere(); } aller(but); const c=document.querySelector(but); if(a.classList.contains('evite')){c.tabIndex=-1;c.focus({preventScroll:true});} });

/* ---- votre commune ---- */
const champ=un('#commune'), rep=un('#reponse'), propos=un('#propos'), DEPART=rep?rep.textContent:'';
const lis=(s,loin)=>tous(s).map(e=>({nom:e.textContent.trim(),km:+e.dataset.km,loin})); const communes=[...lis('.anneaux li',false),...lis('.plus-loin li',true)];
const cle=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[’'\-]/g,' ').replace(/\bste\b/g,'sainte').replace(/\bst\b/g,'saint').replace(/^\s*(\d{5})?\s*/,'').replace(/\s+/g,' ').trim();
communes.forEach(c=>{c.cle=cle(c.nom);c.court=c.cle.replace(/^(le|la|les|l) /,'');});
function reponse(c){
  const n=Math.max(1,Math.round(c.km)), k=n+'\u00a0km';
  if(c.cle==='roanne') return 'Oui. De Riorges à Roanne, elle n’a que 3\u00a0km à faire.';
  if(c.cle==='riorges') return 'Oui. C’est de là qu’elle part.';
  return c.loin?`${c.nom} est à ${k} de Roanne, un peu au-delà de ses 30\u00a0km. Demandez-lui.`:`Oui. ${c.nom} est à ${k} de Roanne.`;
}
function cherche(){
  const q=cle(champ.value); propos.textContent=''; if(q.length<2){ rep.textContent=DEPART; return; }
  const exact=communes.filter(c=>c.cle===q||c.court===q), debut=communes.filter(c=>c.cle.startsWith(q)||c.court.startsWith(q)), dedans=q.length>3?communes.filter(c=>c.cle.includes(q)):[];
  const l=debut.length?debut:dedans, c=exact[0]||(l.length===1?l[0]:null);
  if(c){ rep.textContent=reponse(c); const f=un('#f-commune'); if(f&&!f.dataset.main) f.value=c.nom; }
  else if(!l.length) rep.textContent=q.length>3?'Cette commune n’est pas à moins de 30\u00a0km de Roanne. Dans le doute, appelez Fabienne.':'';
  else rep.textContent='';
  const autres=l.filter(x=>x!==c).sort((a,b)=>a.km-b.km).slice(0,c?4:7);
  for(const x of autres){ const b=document.createElement('button'); b.type='button'; b.textContent=x.nom; b.addEventListener('click',()=>{champ.value=x.nom;cherche();rep.scrollIntoView&&champ.focus({preventScroll:true});}); propos.append(b); }
}
if(champ){ champ.addEventListener('input',cherche); champ.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); const b=propos.querySelector('button'); if(b&&(!rep.textContent||rep.textContent===DEPART)) b.click(); } }); }

/* ---- le mot : rien ne part, c'est une maquette ---- */
const form=un('#formulaire');
if(form){
  const dit=un('#f-dit'), tel=un('#f-tel'), com=un('#f-commune'); com.addEventListener('input',()=>{com.dataset.main=1;});
  const envoi=e=>{ e.preventDefault(); const n=(tel.value.match(/\d/g)||[]).length; tel.setAttribute('aria-invalid',n<10?'true':'false');
    if(n<10){ dit.textContent='Il manque votre numéro de téléphone, pour qu’elle vous rappelle.'; tel.focus(); return; }
    const a=un('#f-nom').value.trim(); dit.textContent=`Rien n’est parti\u00a0: c’est une maquette. Une fois le site en ligne, Fabienne recevrait ${a?'le mot sur '+a:'ce mot'} par mail.`; };
  form.addEventListener('submit',envoi); form.querySelector('[type=submit]').addEventListener('click',envoi);
  tel.addEventListener('input',()=>{ if((tel.value.match(/\d/g)||[]).length>=10){ tel.setAttribute('aria-invalid','false'); } });
}
})();
