/* facade.js : la même cuisine vue de dehors. Les placards de face, les tiroirs vus d'en haut.
   Les mesures sont en mètres, les mêmes que dans atelier/facade.py. */
(function () {
  'use strict';
  var A = window.ALIMEO = window.ALIMEO || {};
  var CADRE = { x0: -2.4, x1: 2.4, z0: 1.17, z1: 2.52 }, JEU = 0;   /* le jour entre les portes est déjà dans l'image */
  /* nom, x gauche, x droite, z bas, z haut, charnière, départ, place sur la planche des faces intérieures */
  var PORTES = [
    ['a1', -1.8, -1.2, 1.42, 2.42, 'g', .06, 0, 0, 1], ['a2', -1.2, -.6, 1.42, 2.42, 'd', .00, 1, 0, 1],
    ['c1', .6, 1.2, 1.42, 1.92, 'g', .12, 2, 1, .5], ['c2', 1.2, 1.8, 1.42, 1.92, 'd', .17, 3, 1, .5],
    ['c3', .6, 1.2, 1.92, 2.42, 'g', .20, 2, 0, .5], ['c4', 1.2, 1.8, 1.92, 2.42, 'd', .26, 3, 0, .5]];
  var TIROIRS = [['a1', -1.8, -1.2, .10], ['a2', -1.2, -.6, .16], ['b', -.6, .6, .04], ['c1', .6, 1.2, .20], ['c2', 1.2, 1.8, .24]];
  var CASES = [[-1.8, -.6], [.6, 1.8]];
  var FOYERS = {
    1: { titre: 'Ceux qui reçoivent', texte: 'Des assiettes en piles, des verres pour tout le monde, et tout ce qui se boit au même endroit : personne ne traverse la cuisine.', cocotte: 'La cocotte, juste sous la plaque.', x: 0 },
    2: { titre: 'Une famille de cinq', texte: 'Cinq tasses, cinq bols, les céréales sur l’étagère. Les gourdes et les boîtes du goûter sont en bas, à portée des petits.', cocotte: 'La cocotte, au bout : elle sort le dimanche.', x: 1.5 },
    3: { titre: 'Un mordu de pâtisserie', texte: 'Trois farines, du sucre, des amandes, du cacao. Quatre assiettes suffisent ; les saladiers, eux, ont pris un placard entier.', cocotte: 'La cocotte, près de la farine : elle cuit le pain.', x: -.9 }
  };

  function borne(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function doux(x) { x = borne(x); return x * x * (3 - 2 * x); }
  function pc(x) { return (100 * x).toFixed(4) + '%'; }
  function cree(genre, classe, parent) { var e = document.createElement(genre); if (classe) e.className = classe; if (parent) parent.appendChild(e); return e; }

  function Facade(racine) {
    var moi = this;
    this.racine = racine; this.o = -1; this.passe = 1; this.vise = 0; this.k = 1;
    var L = CADRE.x1 - CADRE.x0, H = CADRE.z1 - CADRE.z0, mur = racine.querySelector('.mur'), dedans = racine.querySelector('.interieurs'), portes = racine.querySelector('.portes');
    this.murOuvert = cree('img', 'mur-ouvert'); this.murOuvert.alt = '';
    mur.insertBefore(this.murOuvert, dedans);
    dedans.style.cssText = 'inset:0';
    this.cases = CASES.map(function (c) {
      var e = cree('div', 'case', dedans);
      e.style.cssText = 'position:absolute;left:' + pc((c[0] - CADRE.x0) / L) + ';width:' + pc((c[1] - c[0]) / L) + ';top:' + pc((CADRE.z1 - 2.42) / H) + ';height:' + pc(1 / H) +
        ';background-position:' + pc((c[0] - CADRE.x0) / (L - (c[1] - c[0]))) + ' ' + pc((CADRE.z1 - 2.42) / (H - 1));
      return e;
    });
    this.portes = PORTES.map(function (p) {
      var e = cree('div', 'porte ' + p[5], portes), l = p[2] - p[1] - 2 * JEU, h = p[4] - p[3] - 2 * JEU, x = p[1] + JEU, z = p[4] - JEU;
      e.style.cssText = 'left:' + pc((x - CADRE.x0) / L) + ';width:' + pc(l / L) + ';top:' + pc((CADRE.z1 - z) / H) + ';height:' + pc(h / H);
      var f = cree('i', 'dehors-porte', e), d = cree('i', 'dedans', e); cree('i', 'chant', e);
      f.style.cssText = 'background-image:url("' + A.adresse('mur-0.webp') + '");background-position:' + pc((x - CADRE.x0) / (L - l)) + ' ' + pc((CADRE.z1 - z) / (H - h));
      d.style.cssText = 'background-image:url("' + A.adresse('portes-dedans.webp') + '");background-size:400% ' + 100 / p[9] + '%;background-position:' + pc(p[7] / 3) + ' ' + pc(p[8]);
      return { e: e, sens: p[5] === 'g' ? -1 : 1, d: p[6] };
    });
    var t = racine.querySelector('.tiroirs');
    this.tiroirs = TIROIRS.map(function (q) {
      var e = cree('div', 'tiroir', t);
      e.style.left = pc((q[1] + 1.8) / 3.6); e.style.width = pc((q[2] - q[1]) / 3.6);
      return { e: e, nom: q[0], d: q[3], img: cree('img', '', e) };
    });
    this.titre = racine.querySelector('[data-t=titre]'); this.texte = racine.querySelector('[data-t=texte]');
    this.cocotte = racine.querySelector('[data-t=cocotte]'); this.ici = racine.querySelector('.ici');
    this.mots = [racine.querySelector('.hotte'), this.cocotte];
    [-1.2, 0, 1.2].forEach(function (x, i) { cree('span', 'arret', racine).style.left = 'calc(var(--m) * ' + (1.2 * i) + ')'; });
    this.poser(1); this.fixer(0);
  }

  Facade.FOYERS = FOYERS;

  /* Range un foyer dans la cuisine. On ne l'appelle que portes fermées. */
  Facade.prototype.poser = function (k) {
    var f = FOYERS[k], u = A.adresse('mur-' + k + '.webp');
    this.k = k;
    this.murOuvert.src = u;
    this.cases.forEach(function (c) { c.style.backgroundImage = 'url("' + u + '")'; });
    this.tiroirs.forEach(function (t) { t.img.src = A.adresse('tiroir-' + k + '-' + t.nom + '.webp'); t.img.alt = ''; t.img.className = 'la'; });
    this.titre.textContent = f.titre; this.texte.textContent = f.texte.replace(/ ([:;?!])/g, '\u00a0$1');
    this.cocotte.textContent = f.cocotte.replace(/ ([:;?!])/g, '\u00a0$1');
    this.cocotte.style.left = 'calc(var(--m) * ' + Math.min(2.3, Math.max(-.2, f.x + 1.8 - .75)).toFixed(3) + ')';
  };

  /* Les images d'un foyer, prêtes avant qu'on ouvre. */
  Facade.prototype.charger = function (k) {
    var n = ['mur-' + k + '.webp'].concat(TIROIRS.map(function (t) { return 'tiroir-' + k + '-' + t[0] + '.webp'; }));
    return Promise.all(n.map(function (x) {
      var i = new Image(); i.src = A.adresse(x);
      return i.decode ? i.decode().catch(function () {}) : new Promise(function (oui) { i.onload = i.onerror = oui; });
    }));
  };

  /* o de 0 (tout fermé) à 1 (tout ouvert). Chaque porte part à son heure. */
  Facade.prototype.fixer = function (o) {
    o = borne(Math.min(o, this.passe));
    if (Math.abs(o - this.o) < 1e-4) return;
    this.o = o;
    var ouvert = 105, x = 0;
    this.portes.forEach(function (p) {
      var u = doux((o * 1.30 - p.d) / 1.0), a = ouvert * (1 - Math.pow(1 - u, 1.35));
      x = Math.max(x, u);
      p.e.style.transform = 'rotateY(' + (p.sens * a).toFixed(2) + 'deg)';
      p.e.style.setProperty('--ombre', (.42 * Math.pow(Math.sin(Math.min(a, 90) * Math.PI / 180), 1.6) * (p.sens < 0 ? 1 : .55) * (a < 90 ? 1 : Math.max(0, 1 - (a - 90) / 15))).toFixed(3));
    });
    this.tiroirs.forEach(function (t) {
      var u = doux((o * 1.30 - t.d) / .96);
      t.e.style.transform = 'translateY(' + (-96.3 * (1 - (1 - Math.pow(1 - u, 1.5)))).toFixed(3) + '%)';
    });
    var nuit = Math.pow(1 - borne(o * 1.25), 1.7);
    this.cases.forEach(function (c) { c.style.setProperty('--nuit-case', (.86 * nuit).toFixed(3)); });
    this.murOuvert.style.opacity = borne(o * 1.6).toFixed(3);
    var m = borne((o - .72) / .22);
    this.mots.forEach(function (e) { e.style.opacity = m.toFixed(3); });
    this.ici.style.opacity = this.k === 1 ? m.toFixed(3) : 0;
  };

  A.Facade = Facade;
})();
