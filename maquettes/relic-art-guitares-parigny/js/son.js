/* Les six cordes, calculées : aucun fichier son, et jamais un bruit sans un geste.
   Une corde est une somme de partielles qui s'éteignent chacune à son rythme ; le micro n'en capte qu'une partie,
   l'ampli arrondit le tout, et un ressort dans une boîte fait l'écho, comme dans les années soixante. */
(function () {
'use strict';
const RAG = window.RAG = window.RAG || {}, SR = 44100, TAU = 2 * Math.PI;

/* mi la ré sol si mi : hauteur, raideur, éclat, durée ; et de combien elle a bougé, en centièmes de demi-ton */
const CORDES = [[82.41, 1.1e-4, 1, 1.5, -17], [110, 8e-5, .95, 1.4, 12], [146.83, 6e-5, .9, 1.25, -8], [196, 1.3e-4, .86, 1.05, 25], [246.94, 7e-5, .78, .95, -31], [329.63, 4e-5, .74, .85, 10]];
const MICRO = .155, PINCE = .21, DUREE = 4.2;            // où est le micro, où passe le médiator (part de la corde, depuis le chevalet)
const cache = []; let ctx = null, entree = null, notes = [], graine = 11;
const hasard = () => (graine = graine * 16807 % 2147483647) / 1073741823.5 - 1;

function corde(k) {
  if (cache[k]) return cache[k];
  const [f0, raide, eclat, duree] = CORDES[k], n = Math.round(SR * DUREE), d = new Float32Array(n);
  for (let i = 1; i < 90; i++) {
    const f = f0 * i * Math.sqrt(1 + raide * i * i); if (f > 7200) break;
    /* une corde pincée, vue par un micro : des partielles manquent, là où elle ne bouge pas */
    const r = f / 3900, bobine = 1 / Math.sqrt((1 - r * r) * (1 - r * r) + r * r * .5);
    const a = Math.sin(i * Math.PI * PINCE) * Math.sin(i * Math.PI * MICRO) / Math.pow(i, .72) * bobine;
    const tau = 1 / (1 / duree + 1.9e-7 * f * f + .035 * i / duree);
    /* elle bat dans deux directions, à un cheveu près */
    for (const [ecart, part, vite] of [[1, .72, 1], [1 + .00028 * (1 + k * .3), .34, .62]]) {
      if (part < .5 && i > 24) continue;
      const w = TAU * f * ecart / SR, q = Math.exp(-1 / (tau * vite * SR)), c = 2 * q * Math.cos(w), e = q * q, m = Math.min(n, Math.round(tau * vite * SR * 7.4));
      let y1 = -a * part * Math.sin(w) / q, y2 = -a * part * Math.sin(2 * w) / e;
      for (let j = 0; j < m; j++) { const y = c * y1 - e * y2; y2 = y1; y1 = y; d[j] += y; }
    }
  }
  /* le médiator, quelques millièmes de seconde */
  let bas = 0, lent = 0; for (let j = 0; j < SR * .03; j++) { bas += (hasard() - bas) * .45; lent += (bas - lent) * .06; d[j] += (bas - lent) * .5 * Math.exp(-j / SR / .0035); }
  let crete = 0; for (let j = 0; j < n; j++) crete = Math.max(crete, Math.abs(d[j]));
  const fin = SR * .4; for (let j = 0; j < n; j++) d[j] *= eclat / crete * Math.min(1, j / 24) * Math.min(1, (n - 1 - j) / fin);
  return cache[k] = d;
}

/* la réverbération à ressorts : à chaque aller-retour, les aigus prennent du retard sur les graves. Quatre ressorts, deux de chaque côté */
const RESSORTS = [[.0369, .60, 61], [.0428, .56, 53], [.0457, .57, 59], [.0331, .62, 47]], brins = {};
function ressort(q, taux) {
  if (brins[q + '@' + taux]) return brins[q + '@' + taux];
  const [retard, coef, etages] = RESSORTS[q], n = Math.round(taux * 1.7), d = new Float32Array(n), D = Math.round(retard * taux), P = 4;
  const x1 = new Float32Array(etages * P), y1 = new Float32Array(etages * P); let lp = 0, hp = 0;
  for (let i = 0; i < n; i++) {
    let x = (i === 0 ? 1 : 0) + (i >= D ? d[i - D] * .82 : 0);
    for (let s = i % P; s < etages * P; s += P) { const y = coef * (x - y1[s]) + x1[s]; x1[s] = x; y1[s] = y; x = y; }      // des passe-tout étirés
    lp += (x - lp) * .5; d[i] = lp;
  }
  /* les spires ne sont jamais tout à fait régulières : l'écho s'étale un peu */
  for (const [t, g] of [[.0043, .6], [.0079, .55], [.0117, .5]]) { const T = Math.round(t * taux * (1 + q * .07)), v = new Float32Array(n); for (let i = 0; i < n; i++) { v[i] = d[i] - g * (i >= T ? v[i - T] : 0); d[i] = g * v[i] + (i >= T ? v[i - T] : 0); } }
  let e = 0; for (let i = 0; i < n; i++) { hp += (d[i] - hp) * .03; d[i] -= hp; e += d[i] * d[i]; }
  e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e * Math.min(1, (n - i) / (taux * .3));
  return brins[q + '@' + taux] = d;
}

/* l'ampli : ce qui entre par un bout ressort par le haut-parleur */
function ampli(c, sortie) {
  const e = c.createGain(), f = (type, freq, gain, q) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = freq; if (gain) x.gain.value = gain; if (q) x.Q.value = q; return x; };
  const ligne = [f('highpass', 78, 0, .7), f('peaking', 135, 2.5, .8), f('peaking', 420, -3, .8), f('peaking', 2300, 4, .9), f('lowpass', 5200, 0, .8)]; let y = e;
  for (const x of ligne) { y.connect(x); y = x; }
  const sec = c.createGain(), mouille = c.createGain(), conv = c.createConvolver(), avant = f('highpass', 240, 0, .7), serre = c.createDynamicsCompressor();
  sec.gain.value = .23; mouille.gain.value = .075; const b = c.createBuffer(2, ressort(0, c.sampleRate).length, c.sampleRate); for (let q = 0; q < 4; q++) { const v = b.getChannelData(q % 2), d = ressort(q, c.sampleRate); for (let i = 0; i < d.length; i++) v[i] += d[i] * .7; } conv.normalize = false; conv.buffer = b;
  serre.threshold.value = -16; serre.ratio.value = 3; serre.attack.value = .004; serre.release.value = .22;
  y.connect(sec); y.connect(avant); avant.connect(conv); conv.connect(mouille); sec.connect(serre); mouille.connect(serre); serre.connect(sortie || c.destination);
  return e;
}

/* n : { corde, force (0 à 1), ou (0 au chevalet, 1 au sillet), age (0 à 1) } */
function joue(c, vers, quand, n) {
  const d = corde(n.corde), b = c.createBuffer(1, d.length, SR), s = c.createBufferSource(), g = c.createGain(), ton = c.createBiquadFilter();
  b.getChannelData(0).set(d); s.buffer = b;
  s.playbackRate.value = Math.pow(2, CORDES[n.corde][4] * n.age / 1200);       // en vieillissant, elle se désaccorde
  const pres = 1 - Math.min(1, n.ou * 2.4); ton.type = 'lowpass'; ton.Q.value = .5;     // près du chevalet, plus fort, et neuve : plus claire
  ton.frequency.value = (1500 + 2600 * n.force + 1700 * pres) * (1 - .45 * n.age); g.gain.value = .25 + .75 * n.force;
  s.connect(ton); ton.connect(g); g.connect(vers); s.start(quand); return { s, g };
}

RAG.son = {
  joue, ampli, corde, SR,
  /* calcule d'avance, une corde à la fois, quand la page ne fait rien */
  prepare() { if (RAG.son.prete) return; RAG.son.prete = true; const attend = window.requestIdleCallback || (f => setTimeout(f, 60)); let k = 0; (function suite() { if (k < 10) attend(() => { if (k < 6) corde(k); else ressort(k - 6, SR); k++; suite(); }); })(); },
  /* à appeler dans un geste : sans lui, le navigateur se tait */
  reveille() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    if (!ctx) { try { try { ctx = new A({ sampleRate: SR }); } catch (e) { ctx = new A(); } entree = ampli(ctx); } catch (e) { ctx = null; return; } }
    if (ctx.state !== 'running') ctx.resume();
  },
  note(n, dans) {
    if (RAG.son.journal) RAG.son.journal(n, dans || 0);
    if (!ctx) return;
    const va = () => {
      const t = ctx.currentTime + .006 + (dans || 0), vieille = notes[n.corde]; if (vieille) { vieille.g.gain.setTargetAtTime(0, t, .006); vieille.s.stop(t + .05); }
      const x = notes[n.corde] = joue(ctx, entree, t, n); x.s.onended = () => { if (notes[n.corde] === x) notes[n.corde] = null; };
    };
    if (ctx.state === 'running') va(); else { const demande = performance.now(); ctx.resume().then(() => { if (performance.now() - demande < 900) va(); }, () => {}); }
  }
};
})();
