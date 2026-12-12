# Galerie : vignettes des maquettes

Le tableau de bord (onglet Galerie, partie « Basiques ») montre toutes les maquettes de `maquettes/`.
Pour qu'il reste rapide, les vignettes sont rangées par planches WebP de 5 × 4 cases (480 × 300 chacune)
avec un `index.json` (nom, métier, ville, famille de métier, date d'ajout, case).

- `outils/vignettes.mjs` rend les maquettes nouvelles ou modifiées avec Chromium et complète les planches.
  La ville vient de la liste officielle des communes (paquet `@etalab/decoupage-administratif`).
- `.github/workflows/galerie-vignettes.yml` le lance à chaque ajout de maquette sur `main` et range le résultat
  dans la branche `galerie-vignettes` (un seul commit, remplacé à chaque passage).
- À la main : `(cd galerie/outils && npm ci && npx playwright install chromium)` puis
  `SORTIE=/tmp/galerie node galerie/outils/vignettes.mjs` depuis la racine du dépôt
  (`MAX=40` pour un essai, `INVENTAIRE_SEUL=/tmp/inv.json` pour contrôler noms, villes et familles sans rien rendre).
