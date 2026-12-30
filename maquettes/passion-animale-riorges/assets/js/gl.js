/* Ce que les trois scènes ont en commun : des images décodées à part et des programmes préparés tous ensemble, sans jamais arrêter la page. */
(function(){
'use strict';
async function image(url,premultiplie){
  if(window.createImageBitmap) try{
    let b;
    if(url.startsWith('data:')){ const s=atob(url.slice(url.indexOf(',')+1)), a=new Uint8Array(s.length); for(let i=0;i<a.length;i++) a[i]=s.charCodeAt(i); b=new Blob([a],{type:url.slice(5,url.indexOf(';'))}); }
    else { const r=await fetch(url); if(!r.ok) throw new Error(url); b=await r.blob(); }
    return await createImageBitmap(b,{premultiplyAlpha:premultiplie?'premultiply':'none',colorSpaceConversion:'none'});
  }catch(_){}
  return new Promise((ok,ko)=>{ const i=new Image(); i.decoding='async'; i.onload=()=>ok(i); i.onerror=()=>ko(new Error(url.slice(0,80))); i.src=url; });
}
// liste : { nom : [sommets, couleur] } ; tout est lancé d'un coup, on ne demande l'état de rien avant la fin
function programmes(gl,liste){
  const P={};
  for(const n in liste){ const p=gl.createProgram(), e=[[gl.VERTEX_SHADER,liste[n][0]],[gl.FRAGMENT_SHADER,liste[n][1]]].map(([t,s])=>{ const x=gl.createShader(t); gl.shaderSource(x,s); gl.compileShader(x); gl.attachShader(p,x); return x; }); gl.linkProgram(p); P[n]={p,e}; }
  return P;
}
function prets(gl,P){
  const x=gl.getExtension('KHR_parallel_shader_compile'); if(!x) return Promise.resolve();
  return new Promise(ok=>{ (function voir(){ if(gl.isContextLost()||Object.values(P).every(q=>gl.getProgramParameter(q.p,x.COMPLETION_STATUS_KHR))) ok(); else setTimeout(voir,12); })(); });
}
function relie(gl,P){
  const R={};
  for(const n in P){ const {p,e}=P[n]; if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost()) console.error(n,gl.getProgramInfoLog(p),...e.map(x=>gl.getShaderInfoLog(x)));
    const u={}, m=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0; for(let i=0;i<m;i++){ const a=gl.getActiveUniform(p,i); u[a.name]=gl.getUniformLocation(p,a.name); } R[n]={p,u}; }
  return R;
}
window.Scene={image,programmes,prets,relie};
})();
