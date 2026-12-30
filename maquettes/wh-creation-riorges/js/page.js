/* La place que l'on garde en tournant son téléphone, et le menu. */
(function () {
'use strict';
var S = window.SCENE;
/* les photos attendent le premier défilement, puis viennent toutes d'avance : dans un cadre, le navigateur ne les demanderait qu'une fois visibles */
addEventListener('scroll', function () { document.querySelectorAll('img[loading=lazy]').forEach(function (i) { if (i.getClientRects().length) i.loading = 'eager'; }); }, { once: true, passive: true });

/* téléphone que l'on tourne : on garde le même endroit de la page sous les yeux */
(function () {
  var l = window.innerWidth, ici = null, parties = [].slice.call(document.querySelectorAll('main>section'));
  /* dans une partie épinglée, on retient la part déjà défilée ; ailleurs, ce qui passe aux deux cinquièmes de l'écran */
  function course(s, r) { return s.querySelector('.plan') ? r.height - window.innerHeight : 0; }
  addEventListener('scroll', function () {
    if (window.innerWidth !== l) return; var y = window.innerHeight * .4;
    parties.some(function (s) { var r = s.getBoundingClientRect(), c = course(s, r); if (r.top > y || r.bottom <= y) return false; ici = [s, c > 1 ? S.borne(-r.top / c, 0, 1) : (y - r.top) / r.height]; return true; });
  }, { passive: true });
  addEventListener('resize', function () {
    if (window.innerWidth === l) return; l = window.innerWidth; if (!ici) return;
    var r = ici[0].getBoundingClientRect(), c = course(ici[0], r); window.scrollTo({ top: window.scrollY + r.top + (c > 1 ? ici[1] * c : ici[1] * r.height - window.innerHeight * .4), behavior: 'instant' });
  });
})();

/* le menu du téléphone */
(function () {
  var b = document.querySelector('.bouton-menu'), m = document.querySelector('.menu'), t = document.querySelector('.tete');
  function ouvre(o) { t.classList.toggle('ouverte', o); b.setAttribute('aria-expanded', o); b.textContent = o ? 'Fermer' : 'Menu'; }
  b.addEventListener('click', function () { ouvre(b.getAttribute('aria-expanded') !== 'true'); });
  m.addEventListener('click', function (e) { if (e.target.closest('a')) ouvre(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && t.classList.contains('ouverte')) { ouvre(false); b.focus(); } });
})();
})();
