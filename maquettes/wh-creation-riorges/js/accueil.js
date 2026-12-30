/* L'arrivée : « C'est une pastèque. » Elle se taille toute seule ; ses tranches et ses copeaux tombent sur la table
   (leur chute est calculée dans atelier/fruit/chute.py, avec le même calendrier). « C'était une pastèque. »
   Puis, au défilement, on descend jusqu'au coeur de la fleur, où tout est rouge. */
(function () {
'use strict';
var F = window.FRUIT, S = window.SCENE, T = S.trois, rac = document.documentElement, sec = document.querySelector('#accueil'), plan = sec.querySelector('.plan'), hote = plan.querySelector('.scene'), pose = plan.querySelector('.pose'),
  titre = plan.querySelector('.titre'), est = titre.querySelector('.est'), etait = titre.querySelector('.etait'), restes = titre.querySelectorAll('.reste'), chapo = plan.querySelector('.chapo'), rouge = plan.querySelector('.rouge');
var C = F.chute().cal, K = F.especes.pasteque.anneaux.length, ATTEND = 1.15, MOT = C.taille + (K - .6) * C.tour, FIN = C.fin + .2, lisse = S.lisse, borne = S.borne;
var requete = new URLSearchParams(location.search), fige = requete.has('t') ? +requete.get('t') : null;
var ROSE = '#ff9fa6', LIN = F.lin(ROSE), FOND = [1, 3, 5].map(function (i) { return parseInt(ROSE.substr(i, 2), 16) / 255; });
var E = {}, vues = 0, horloge = 0, pv = 0, pc = 0, change = false, SOL = [-.62, .80, .62], sol = SOL.slice(), but = null, doigt = matchMedia('(hover: none)').matches, souffle = doigt ? 0 : 1, der = '';

function mesure(l, h) {
  E.W = l; E.HT = h; E.H = h - S.barre(plan); E.D = pose.offsetWidth; E.x = pose.offsetLeft + E.D / 2; E.y = pose.offsetTop + E.D / 2; E.s = E.D / 2 / .985;
  /* où commence le texte du bas, mesuré sur la table (l'appareil est à 8, et la regarde de haut) */
  var Y = (chapo.offsetTop - E.y) / E.s; E.loin = l < h ? (8.17 * Y - 7.07) / (1.512 + .982 * Y) - .16 : 9;
}
function mel(a, b, k) { return a.map(function (x, i) { return x + (b[i] - x) * k; }); }
/* p : la descente. L'appareil se met dans l'axe de la fleur, puis avance jusqu'à son coeur */
var AXE = [Math.sin(C.vire1) * Math.cos(C.leve), Math.sin(C.leve), Math.cos(C.vire1) * Math.cos(C.leve)];
function camera(p) {
  var k = lisse(0, .42, p), z = borne(p / .93, 0, 1), g = z < .5 ? 2 * z * z * .9 + .1 * z : 1 - 2 * (1 - z) * (1 - z) * .9 - .1 * (1 - z), f = E.s * 8, bout = .055 * f / (Math.hypot(E.W, E.HT) / 2), d = 8 * Math.pow(bout / 8, g);
  return { cx: E.x + (E.W / 2 - E.x) * k, cy: E.y + (E.HT / 2 - E.y) * k, s: f / d, d: d, haut: .19 + (C.leve - .19) * k, tour: C.vire1 * k, vise: AXE.map(function (x) { return x * .82 * k; }) };
}
function dessine() {
  var t = horloge - ATTEND, po = F.poseTaille(t), c = camera(pv);
  F.dessine({
    cam: c, lum: { dir: sol, sol: [1.62, 1.54, 1.40], ciel: [.50, .53, .60], table: LIN.map(function (x) { return x * .44; }), page: FOND, expo: .62 },
    table: -.90, copeaux: pv < .62 ? t : null, loin: E.loin,
    objets: [{ e: 'pasteque', m: F.pose(-po[0], po[1], 0), pelure: (t - C.peau) / C.pas, taille: (t - C.taille) / C.tour, grave: lisse(0, 1, (t - C.taille - (K + .9) * C.tour) / 1.1) }]
  });
}
/* le titre : le couteau passe dans « C'est », les deux moitiés tombent, et le reste se pousse */
function taille(vite) {
  if (change) return; change = true; rac.classList.add('taillee');
  if (vite || !est.animate) { titre.classList.add('fait'); return; }
  var a = est.getBoundingClientRect().width, b = etait.getBoundingClientRect().width, h = window.innerHeight; titre.classList.add('coupe');
  [].forEach.call(titre.querySelectorAll('.moitie'), function (m, i) {
    m.animate([{ transform: 'none' }, { transform: i ? 'translate(-.05em,.03em)' : 'translate(.05em,-.03em)', offset: .12, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: 'translate(' + (i ? '-.35em' : '.30em') + ',' + (h * .95).toFixed(0) + 'px) rotate(' + (i ? -38 : 24) + 'deg)' }], { duration: i ? 760 : 880, delay: i ? 60 : 120, fill: 'both' });
  });
  [].forEach.call(restes, function (m) {                  /* sur téléphone, « pastèque » est à la ligne : elle ne bouge pas */
    if (Math.abs(m.offsetTop - restes[0].offsetTop) < 4) m.animate([{ transform: 'translateX(' + (a - b).toFixed(1) + 'px)' }, { transform: 'none' }], { duration: 620, delay: 260, easing: 'cubic-bezier(.3,0,.1,1)', fill: 'backwards' });
  });
  etait.animate([{ opacity: 0, transform: 'translateY(.18em)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: 520, easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' });
  setTimeout(function () { titre.classList.remove('coupe'); titre.classList.add('fait'); }, 1150);
}
function peint() {
  var a = 1 - lisse(.02, .12, pv), r = lisse(.60, .88, pv), k = a.toFixed(3) + r.toFixed(3); if (k === der) return; der = k;
  chapo.style.opacity = a; chapo.style.visibility = a > 0 ? '' : 'hidden'; rouge.style.opacity = r; titre.style.visibility = pv > .55 ? 'hidden' : '';
}
function soleil(dt, temps) {
  var b, k = 1 - Math.exp(-dt * 3.6), a;
  if (but) { var x = (but[0] - E.x) / E.s, y = -(but[1] - E.y) / E.s, r = Math.hypot(x, y), l = Math.min(r, 2.2) / (r || 1); b = [x * l * .55, .55 + borne(y * l, -.5, 2.2) * .42, .72]; }
  else { souffle += ((doigt || T.lent() ? 0 : 1) - souffle) * k; a = .10 * souffle * Math.sin(temps * .35); b = [SOL[0] * Math.cos(a) - SOL[2] * Math.sin(a), SOL[1], SOL[2] * Math.cos(a) + SOL[0] * Math.sin(a)]; }
  var n = mel(sol, b, k), e = Math.abs(n[0] - sol[0]) + Math.abs(n[1] - sol[1]) + Math.abs(n[2] - sol[2]); sol = n; return e > .0004;
}
function descente() { var h = sec.offsetHeight - E.HT; return h > 0 ? borne((window.scrollY - sec.offsetTop) / h, 0, 1) : 0; }
var scene = {
  el: sec, hote: hote, mesure: mesure, dessine: dessine,
  image: function (dt, temps) {
    pc = descente(); var bouge = horloge < FIN + ATTEND; if (bouge) horloge += dt * (pc > .004 ? 2.2 : 1);
    var but2 = horloge > ATTEND + MOT + .3 ? pc : 0, a = pv; pv += (but2 - pv) * (1 - Math.exp(-dt * 9)); if (Math.abs(but2 - pv) < 1e-5) pv = but2;
    if (horloge > ATTEND + MOT) taille(); if (horloge > ATTEND + MOT + .4) rac.classList.add('posee');
    if (vues < 4 && ++vues === 4) rac.classList.add('dessinee');          /* la photo d'attente s'en va quand la même image, en 3D, est bien là */
    peint(); return soleil(dt, temps) || bouge || a !== pv;
  }
};
window.PAGE = { scene: scene, E: E, image: function (t, p) { rac.classList.add('dessinee'); horloge = t; pv = p || 0; if (t > ATTEND + MOT) taille(true); T.prend(scene); T.regle(scene); peint(); dessine(); F.attend(); } };

function photos() { window.PHOTOS(); ['fromages', 'contact'].forEach(function (i) { document.getElementById(i).classList.add('fait'); }); }   /* leurs photos montrent la fin de l'histoire : la phrase aussi */
function sans() { rac.classList.add('sans'); photos(); setTimeout(function () { taille(!est.animate || S.calme); rac.classList.add('posee'); }, S.calme ? 0 : 1600); }   /* pas de 3D : deux photos se suivent, et la phrase change quand même */
if (S.calme) { horloge = 99; taille(true); rac.classList.add('posee', 'calme'); }
var polices = document.fonts ? Promise.race([document.fonts.load('900 100px Piazzolla'), new Promise(function (r) { setTimeout(r, 1500); })]) : Promise.resolve();
Promise.all([F.ouvre(), polices]).then(function () {
  T.pret = true; rac.classList.add('prete'); if (fige != null) { T.ajoute(scene); T.pret = false; window.PAGE.image(fige, +requete.get('p') || 0); return; }
  T.ajoute(scene); S.regarde(); document.dispatchEvent(new Event('toile-prete'));
}, function (e) { console.warn(e && e.message); sans(); });
document.addEventListener('toile-perdue', function () { photos(); rac.classList.add('perdu'); if (horloge < ATTEND + MOT) { horloge = 99; taille(true); rac.classList.add('posee'); } });
document.addEventListener('toile-revenue', function () { rac.classList.remove('perdu'); if (T.ici) T.ici.vieux = true; });
S.vise(document, plan, function (x, y) { return y < E.HT && Math.hypot(x - E.x, y - E.y) < E.D * .6; }, function (p) { but = p; });
})();
