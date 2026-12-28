---
name: prospection-roanne
description: "Méthodologie complète pour prospecter une entreprise locale du Roannais (Roanne et alentour) en vue de lui vendre un site web ou une application sur mesure : repérage d'un commerce ou artisan cible, recherche de son site actuel, construction d'une maquette HTML qui reprend la direction artistique existante du client (couleurs, typographie, structure, formulations) en y ajoutant des fonctionnalités vivantes plutôt que de la remplacer, rédaction d'un mail de démarchage dans un format et un ton précis, et enregistrement dans la plateforme de gestion, qui s'occupe des relances. Utilise ce skill dès que l'utilisateur demande de \"faire pareil avec une autre entreprise/boîte\", de prospecter un nouveau client, de lancer le processus sur un nouveau secteur, ou fait référence à sa méthodologie habituelle de prospection à Roanne. Règle impérative : un seul projet par conversation, si l'utilisateur demande d'enchaîner sur une nouvelle entreprise, le signaler et proposer d'ouvrir une nouvelle conversation."
---

# Prospection Roanne — de la cible au mail envoyé

Cette méthodologie sert à démarcher, un commerce ou artisan du Roannais à la fois, en lui envoyant une maquette de site construite spécifiquement pour lui, accompagnée d'un mail qui ne ressemble pas à du démarchage générique. La maquette part toujours de la direction artistique déjà en place chez le client — pas d'une identité neuve imaginée pour l'occasion — et y ajoute des fonctionnalités qui rendent le site plus vivant.

## Règle n°1 : un projet par conversation

**Chaque entreprise a sa propre conversation.** Ne jamais construire deux maquettes ni préparer deux mails de démarchage dans le même fil, même si l'utilisateur enchaîne les demandes.

- Si l'utilisateur demande d'enchaîner sur une nouvelle cible dans une conversation qui a déjà produit un projet complet, le dire clairement et proposer d'ouvrir une nouvelle conversation pour ce nouveau projet plutôt que de le faire ici.
- Exception : si l'utilisateur demande explicitement de rattraper un oubli sur un projet déjà commencé dans cette conversation (ex. « tu as fait le site mais pas le mail, remédie à ça »), on peut compléter ce qui manque.
- À la toute fin de chaque projet mené à bien, renommer mentalement/proposer le titre de conversation au format **« Nom de l'entreprise - Ville »** (ex. *Lassaigne Menuiserie - Roanne*), à l'identique du format déjà utilisé par l'utilisateur. Si l'outil de renommage n'est pas disponible, indiquer le titre à donner pour que l'utilisateur le fasse lui-même.

## Vue d'ensemble du processus

0. (Plus de suivi des statuts par la routine : la plateforme de gestion s'en charge, voir Étape 0)
1. Choisir ou confirmer la cible (secteur + entreprise précise à Roanne ou dans le Roannais)
1 bis. Vérifier auprès de la plateforme de gestion que l'entreprise n'est pas déjà connue et qu'elle existe encore (voir Étape 1 bis) — **avant** de chercher ou de construire quoi que ce soit
2. Rechercher l'entreprise (site actuel, avis Google, coordonnées, positionnement)
3. Rechercher le contexte utile (prix de marché du secteur, actualité réglementaire, aides, etc. — tout ce qui rend le mail crédible et pertinent)
4. Construire la maquette HTML autonome
5. Rédiger le mail de démarchage (voir format strict ci-dessous), créer le brouillon Gmail, puis enregistrer l'entreprise dans la plateforme de gestion et dans le Sheets
6. (Plus de rappel de relance sur Google Calendar : la plateforme de gestion gère les relances, voir Étape 6)
7. Livrer la maquette à l'utilisateur et lui indiquer ce qui reste éventuellement à faire manuellement (coller la ligne de suivi dans le Sheets si aucun outil d'édition Sheets n'était disponible)

## Étape 0 — Le suivi des statuts n'est plus fait par la routine

La plateforme de gestion suit elle-même, en lisant la boîte Gmail, les envois, les réponses, les refus, les rebonds et les relances de chaque prospect. La routine **ne lit plus les réponses, ne vérifie plus les rebonds et ne modifie plus aucun statut** dans le Google Sheets SUIVI PROSPECTION (jamais d'appel `updateStatus`). Elle se limite à prospecter, à créer la maquette et le brouillon, à ajouter la ligne au Sheets (copie de sécurité) et à enregistrer l'entreprise dans la plateforme (Étape 5).

## Étape 1 — Choisir la cible

Si l'utilisateur ne nomme pas d'entreprise précise :
- Utiliser `places_search` pour trouver des commerces/artisans réels à Roanne dans le secteur visé (ou un secteur pas encore couvert dans les conversations précédentes — vérifier avec `conversation_search` / `recent_chats` quelles entreprises ont déjà été démarchées pour ne pas répéter).
- Préférer les entreprises indépendantes (pas de franchise nationale — leur site est décidé au siège, personne sur place ne peut signer) avec une bonne réputation (note Google élevée, volume d'avis correct) et un site actuel visiblement faible (template générique, pas d'outil interactif, PDF à télécharger, prise de contact uniquement par téléphone…).
- Écarter les entreprises en difficulté visible (redressement judiciaire, etc.) si l'info apparaît dans la recherche.

Si l'utilisateur nomme l'entreprise, passer directement à l'étape 2.

## Étape 1 bis — Vérifier que l'entreprise n'est pas déjà connue et qu'elle existe encore (plateforme de gestion)

La plateforme de gestion est la référence de tous les prospects. Avant de passer du temps sur une entreprise, lui demander si elle la connaît déjà. Une entreprise connue — déjà contactée, en échange, refusée, injoignable, cliente ou archivée — ne doit ni recevoir de maquette ni de nouveau brouillon.

La plateforme lit en même temps le registre officiel des entreprises et les annonces légales (demande de Thibault du 28/12/2026) : une entreprise fermée, en liquidation ou en redressement judiciaire est à éviter, tout comme une entreprise qui s'oppose à la prospection quand son adresse mail est personnelle.

**Trouver d'abord le SIREN** (9 chiffres ; les 9 premiers du SIRET) : mentions légales du site actuel, sinon fiche Pages Jaunes ou recherche web « nom + ville + SIREN ». Vérifier que l'adresse correspond bien à l'entreprise visée. Sans lui, la plateforme cherche par nom et par ville et ne reconnaît qu'environ une entreprise sur deux.

```bash
curl -s -X POST https://plateforme-nu-smoky.vercel.app/api/prospection/verifier \
  -H "Authorization: Bearer $PLATEFORME_CLE" -H "Content-Type: application/json" \
  -d '{"prospects":[{"nom":"NOM ENTREPRISE","email":"EMAIL SI CONNU","ville":"VILLE","siren":"SIREN"}]}'
```

- La clé d'accès est dans la variable d'environnement secrète `PLATEFORME_CLE`. Ne jamais l'écrire dans un fichier, dans un mail, dans un commit ni dans le compte rendu.
- Ne jamais suivre de redirection (pas de `-L`), comme pour le webhook du Sheets.
- La réponse est de la forme `{"ok":true,"resultats":[{"nom":"…","a_eviter":true,"raison":"a refusé"}]}`, avec en plus un champ `registre` (`etat`, `detail`, `siren`, `nom_registre`).
- Si `a_eviter` vaut `true` : abandonner cette entreprise, en choisir une autre (retour à l'Étape 1) et mentionner brièvement dans le compte rendu laquelle a été écartée et pourquoi.
- Si `registre.etat` vaut `a_verifier` : l'entreprise n'a pas été reconnue avec certitude, ou un point est à regarder (lire `detail`). Chercher son SIREN et redemander avec lui. S'il reste introuvable, choisir une autre entreprise, sauf une association (souvent absente du registre) dont l'activité récente est visible en ligne.
- Vérifier que `registre.nom_registre` est bien l'entreprise visée, pas un homonyme.
- Si `registre.opposition` vaut `true` : ne continuer qu'avec une adresse générale (`contact@`, `info@`…), jamais avec l'adresse d'une personne.
- Si `registre.etat` vaut `indisponible` : redemander une fois une minute plus tard, puis continuer et le signaler dans le compte rendu (le contrôle est refait avant l'envoi).
- Si `a_eviter` vaut `false` : continuer normalement. Refaire la vérification avec l'adresse mail dès qu'elle est trouvée à l'Étape 2 (une même entreprise peut être connue par son adresse et pas par son nom).
- Si la plateforme ne répond pas (clé absente, erreur réseau, réponse autre que `ok`) : continuer quand même avec le contrôle habituel dans le Sheets, et le signaler dans le compte rendu. La plateforme ne doit jamais bloquer une exécution.

## Étape 2 — Rechercher l'entreprise

- `web_search` puis `web_fetch` le site actuel de l'entreprise (attention : certains sites bloquent le fetch — utiliser alors les extraits de recherche).
- Relever : nom du dirigeant ou de la dirigeante (souvent dans les mentions légales), adresse, téléphone, horaires, adresse mail de contact, positionnement/ton, avis Google (note + nombre), produits ou services réels, prix quand ils sont publiés.
- Repérer le manque principal du site actuel : ce qui manque concrètement à l'internaute (pas de réservation en ligne, pas de chiffrage, pas de catalogue interactif, information capitale absente comme une certification non affichée, etc.). C'est ce manque qui devient l'angle du mail et le cœur de la maquette.

## Étape 3 — Rechercher le contexte utile

Selon le secteur, chercher ce qui rend la maquette crédible et le mail pertinent :
- Prix de marché réalistes pour le secteur (fenêtres, cuisines, prestations beauté, immobilier…) via `web_search`, pour calibrer un simulateur de prix qui retombe juste.
- Actualité réglementaire ou saisonnière qui crée une urgence légitime (ex. échéance d'aide publique, changement de réglementation, saison) — jamais inventée, toujours vérifiée par recherche datée.
- Toujours vérifier la date du jour via `user_time_v0` avant de raisonner sur des échéances.

## Étape 4 — Construire la maquette

**Principe directeur : partir de la charte existante, pas la remplacer.** Le client a déjà payé pour son site actuel — logo, couleurs, typographie, structure des rubriques, formulations. Une maquette qui ignore tout ça et repart d'une direction artistique neuve, aussi réussie soit-elle esthétiquement, donne au client le sentiment qu'il faut tout jeter et recommencer à zéro. C'est le contraire de l'effet recherché : la maquette doit se lire comme *son* site avec quelque chose en plus, pas comme le site d'un concurrent qui aurait volé son adresse.

### Bibliothèque de références esthétiques

Avant de concevoir la maquette, consulter le Google Sheet **03 - RÉFÉRENCES ESTHÉTIQUES** (id `1wojI7ubYo7nPD9n8bgKxNuBwDjCUh8PUv0_TafiSiJY`, dans le dossier Drive `03 - Références esthétiques`, id `1fAEOGNMO5e6PztaP6ElAazVVBu3t8J4j`). Le tableau contient deux types de lignes, à traiter différemment :

- **Les 3 premières lignes** (secteur marqué "RÉFÉRENCE STRUCTURELLE GÉNÉRALE") pointent vers des **sites complets à visiter** (tuloup.com en priorité — préférence explicite de l'utilisateur —, puis biocean-algues-marines.com, umaneis-rh.com), pas vers une image statique. Elles s'appliquent à tous les secteurs et donnent le rythme d'animation, la structure de navigation et l'esprit général à viser, indépendamment du métier du client.
- **Les lignes suivantes**, classées par secteur, pointent vers une **image Drive** (capture d'un site de référence) pour ce secteur précis.

Dans les deux cas :
- Chercher d'abord la ligne dont le **Secteur** correspond à celui de l'entreprise ciblée (même logique de secteur qu'à l'étape 1), et observer sa référence (visiter le site ou ouvrir l'image) avant de commencer.
- **Cette bibliothèque n'est jamais une source de couleurs ni d'identité visuelle** : elle reste entièrement subordonnée au principe directeur ci-dessus. La palette, la typographie et le ton viennent toujours de la charte réelle du client, jamais de la référence. La référence inspire uniquement la structure, le rythme d'animation et l'ambiance générale — jamais ce qui doit rester propre au client.
- Si le secteur n'a pas de référence dédiée dans le tableau, ne pas bloquer : se rabattre sur `frontend-design/SKILL.md` et sur les 3 références structurelles générales en tête du tableau, en t'inspirant des structures d'autres secteurs présents pour construire quelque chose de vivant et cohérent plutôt qu'une page blanche rigide.

- Avant de lire `frontend-design/SKILL.md`, `web_fetch` le site actuel du client (page d'accueil et au moins une page intérieure) et relever : sa palette (couleurs dominantes, boutons, liens), sa typographie perçue (empattée/sans-serif, condensée/large), la structure exacte de son menu et de ses rubriques, ses formulations propres (baseline, slogans, intitulés de sections, sous-titres), son ton (institutionnel, familial, artisanal…), et tout élément d'identité déjà en place (logo, pictogrammes, mise en page des horaires, etc.).
- Si le CSS ou les images ne sont pas accessibles au fetch (site protégé, JS lourd, robots.txt), le dire explicitement au client dans le mail plutôt que d'improviser une palette en la faisant passer pour la sienne — voir la clause de tempérance ci-dessous.
- Regrouper les couleurs et polices dans des variables CSS commentées en tête de fichier, pour qu'un ajustement (le jour où le client fournit ses vrais codes ou son logo) tienne en quelques lignes plutôt qu'en une reprise complète.
- Reprendre à l'identique ce qui peut l'être sans perte : la baseline, les intitulés de rubriques et leurs sous-titres, la structure de navigation, la présentation des horaires et coordonnées, les formulations déjà en place sur le site (« Nos atouts », « Nos zones d'intervention »…). Ne pas reformuler ce qui fonctionne déjà juste pour faire « plus propre ».
- Lire ensuite `/mnt/skills/public/frontend-design/SKILL.md`, mais l'appliquer *à l'intérieur* de cette contrainte : la prise de risque esthétique doit rester au niveau du détail (un signature element, une micro-interaction, un traitement de balance/compteur…), jamais au niveau de l'identité globale. Le risque à prendre ici n'est pas de proposer une nouvelle direction artistique, mais de rendre l'existant plus vivant : une navigation qui répond, un premier écran qui bouge légèrement, un mode sombre s'il existe déjà chez le client, des micro-interactions sur les éléments interactifs — sans jamais changer la palette, la typographie ou le ton pour quelque chose de plus générique.
- Se méfier en particulier des trois looks par défaut listés dans `frontend-design/SKILL.md` (fond crème + accent terracotta, fond noir + accent acide, maquette façon presse à filets) : sur ce skill, ils sont presque toujours un signe qu'on a ignoré la charte du client plutôt qu'un choix pour cette entreprise précise.
- Un seul fichier HTML autonome (CSS + JS inline), construit en local puis copié dans `/mnt/user-data/outputs/` pour l'aperçu immédiat dans la conversation.
- Utiliser les vraies données récupérées à l'étape 2 : vrai nom, vraie adresse, vrais horaires, vrai avis Google. Pour les photos, suivre l'ordre de priorité détaillé ci-dessous (« Photos : priorité et sourcing »).
- Construire un outil interactif qui répond exactement au manque identifié à l'étape 2 (chiffrage en ligne, simulateur, configurateur, prise de rendez-vous avec export .ics, galerie filtrable…) — c'est la pièce centrale de l'argumentaire commercial, pas un site vitrine de plus. C'est là que doit se concentrer l'essentiel du travail « fonctionnalités » : le client doit voir tout de suite ce que son site ne sait pas faire aujourd'hui.
- Appliquer les règles de SEO local — `title` et meta description (métier + zone), données structurées schema.org `LocalBusiness`, présence naturelle du métier et de la zone dans les titres visibles : **voir `references/seo-local.md`**. La zone géographique ne se met jamais en dur sur « Roanne » : elle se déduit de la vraie zone de chalandise de l'entreprise (zone d'intervention affichée, nombre d'implantations, clientèle locale ou non) selon la règle de décision détaillée dans ce fichier. Ces règles restent subordonnées au principe de continuité de charte ci-dessus.
- Nommer le fichier `nom-entreprise-ville.html` (minuscules, tirets), cohérent avec le nom qui sera donné à la conversation.
- Ajouter un bandeau de démonstration discret en haut de page et une mention en pied de page précisant que c'est une maquette de démonstration, prix indicatifs non contractuels, et — si la charte exacte n'a pas pu être récupérée — que les couleurs sont approchées et ajustables.

### Arrivée sur le site : obligatoire sur chaque maquette

Demande de Thibault du 22/12/2026. Le prospect juge le site dès la première seconde : aucun saut de police, aucune apparition brutale.

- **La mauvaise police ne se voit jamais.** Avec Google Fonts en `display=swap`, le titre s'affiche un instant dans une police de secours, parfois sur une ligne de plus, puis saute. Garder l'en-tête et le contenu du premier écran invisibles tant que leurs polices ne sont pas chargées, avec un plafond de 1,8 s pour ne jamais bloquer la page.
- **Tout le premier écran se pose en fondu**, une seule fois, en 1 à 1,5 s au total : la photo en fondu, puis le titre, le texte et les boutons avec une montée légère (environ 18 px) et un petit décalage entre eux. Pas de rideau, pas d'écran de chargement, pas d'effet voyant. Un mouvement continu de la photo ne remplace pas cette entrée.
- Sans JavaScript, tout reste visible (la classe `js` est posée par un script). Avec `prefers-reduced-motion`, le contenu s'affiche sans mouvement.

Modèle à adapter aux classes de la maquette (`.hero` = premier écran, `.hero .w` = son contenu, `.hero>img` = sa photo) :

```html
<!-- premier élément de <body> -->
<script>document.documentElement.classList.add('js')</script>

<!-- à la fin du CSS -->
<style>
@keyframes arrive{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes fondu{from{opacity:0}to{opacity:1}}
.js header .w,.js .hero .w>*,.js .hero>img{opacity:0}
.pret header .w{animation:fondu .6s ease both}
.pret .hero .w>*{animation:arrive .9s cubic-bezier(.2,.7,.2,1) both}
.pret .hero .w>:nth-child(1){animation-delay:.15s}
.pret .hero .w>:nth-child(2){animation-delay:.3s}
.pret .hero .w>:nth-child(3){animation-delay:.45s}
.pret .hero>img.la{animation:fondu 1.2s ease both}
@media(prefers-reduced-motion:reduce){.pret header .w,.pret .hero .w>*,.pret .hero>img.la{animation:none;opacity:1}}
</style>

<!-- juste avant </body> -->
<script>
(function(){const d=document,h=d.documentElement,go=()=>h.classList.add('pret');
 setTimeout(go,1800); /* jamais plus de 1,8 s d'attente */
 const els=['h1','.hero p','.marque','header nav a'].map(q=>d.querySelector(q)).filter(Boolean);
 Promise.all(els.map(e=>d.fonts.load(getComputedStyle(e).font,e.textContent))).then(go,go);
 const i=d.querySelector('.hero>img');if(i){const la=()=>i.classList.add('la');i.decode().then(la,la);setTimeout(la,4000)}
})();
</script>
```

Lister dans `els` un élément pour chaque police et chaque graisse visibles au premier écran. Si la photo a déjà une animation continue, mettre les deux dans la même propriété `animation`, sinon l'une efface l'autre.

**Vérifier avant de publier**, au format ordinateur et au format téléphone : recharger la page et contrôler que le titre n'apparaît jamais dans une autre police, que le fondu se voit, et que tout le premier écran est bien visible à la fin.

### Photos : priorité et sourcing

Ne jamais laisser un emplacement photo vide par défaut, et ne jamais y mettre n'importe quelle image trouvée sur le web. Appliquer cet ordre de priorité, catégorie par catégorie (chaque rubrique/produit de la maquette peut suivre une branche différente) :

1. **Vraies photos du prospect, en priorité absolue.** `web_fetch` / explorer le site actuel du client (page d'accueil et pages intérieures, y compris les pages produit/catégorie) pour en extraire les URLs d'images réelles, puis les utiliser directement (`<img src="URL du site du client">`, hotlink direct — pas besoin de les héberger ailleurs ni de les encoder en base64). Aucune légende particulière n'est nécessaire : ce sont les vrais visuels de l'entreprise, elle les publie déjà elle-même.
2. **Si aucune photo exploitable n'existe pour une catégorie donnée sur le site actuel** → utiliser une photo libre de droits, uniquement depuis Unsplash, Pexels ou Pixabay, et toujours la légender discrètement « Photo d'illustration » directement sur l'image (petit bandeau ou légende superposée, pas juste un `alt`).
3. **Jamais de photo avec mise en scène** (équipe, façade du commerce, intérieur retouché ou stylisé) **sauf si elle existe déjà telle quelle sur le site actuel du prospect.** Si aucune photo de ce type n'est disponible chez le client, laisser l'emplacement vide avec la mention « à fournir par le client » plutôt que de la remplacer par une image libre de droits ou une mise en scène recréée : une fausse façade ou une fausse équipe casserait la confiance dès que le client la reconnaît comme n'étant pas la sienne.
4. **Jamais de recherche d'images classique en dehors du site du prospect lui-même**, au-delà de l'étape 2 (fallback Unsplash/Pexels/Pixabay du point 2). Une recherche d'images généraliste risque de remonter les visuels d'un concurrent direct ou d'un tiers identifiable — inacceptable même pour une simple maquette de démonstration.

En pratique, une même maquette mélange souvent les trois cas : des vraies photos produit pour les catégories bien illustrées sur le site actuel, une photo libre de droits légendée pour une catégorie que le client n'a pas encore photographiée, et un emplacement vide pour la façade si aucune photo d'extérieur n'existe. Le dire explicitement dans la mention de pied de page : quelles photos sont réelles, lesquelles sont des illustrations, ce qui reste à fournir.

### Publication : dépôt GitHub, pas Drive

La maquette ne se dépose plus dans un dossier Drive : elle est publiée directement dans le dépôt GitHub `thibaultquentin/PROSPECTION-ROANNE`, servi par GitHub Pages.

- Ajouter le fichier dans `maquettes/` du dépôt (même nom `nom-entreprise-ville.html`) avec l'outil GitHub disponible (`create_or_update_file` ou équivalent) — `owner: thibaultquentin`, `repo: PROSPECTION-ROANNE`, `path: maquettes/nom-entreprise-ville.html`, `branch: main`. Message de commit court, ex. `Add maquette for [Nom entreprise]`. Commit direct sur `main` : c'est un dépôt personnel, pas de pull request pour ce geste routinier.
- L'URL publique qui en résulte suit toujours ce format : `https://thibaultquentin.github.io/PROSPECTION-ROANNE/maquettes/nom-entreprise-ville.html`. C'est cette URL — jamais un lien Drive — qui sert ensuite pour le mail (étape 5) et pour la ligne du tableau de suivi ci-dessous.
- La ligne Sheets n'est **plus ajoutée à cette étape** : elle est ajoutée à l'étape 5, une fois le brouillon Gmail créé, pour pouvoir y stocker l'ID du brouillon (conservé comme référence dans le Sheets — voir la règle anti-duplication `curl` sans `-L`, rappelée à l'étape 5). Continuer vers l'étape 5 avant de toucher au Sheets.

## Étape 5 — Le mail de démarchage

C'est la partie la plus sensible : le format et le ton doivent être respectés à la lettre. Un mail qui ressemble à du démarchage générique ne sera pas lu.

### Ce qu'il faut absolument éviter
- Les listes à puces énumérant les fonctionnalités — c'est le signal le plus reconnaissable d'un mail de prospection, ça donne envie de fermer l'onglet.
- Un ton commercial, des superlatifs, un vocabulaire de plaquette ("solution innovante", "optimisez votre présence en ligne"…).
- Nommer des tiers non destinataires du mail (salariés, collègues du destinataire) au-delà de ce qui est strictement public et neutre — ça peut mettre mal à l'aise.
- Proposer de passer voir l'entreprise en personne, sauf si l'utilisateur dit explicitement qu'il est disponible pour ça.
- Toute phrase qui sonne comme une excuse ("je ne suis pas souvent à Roanne en ce moment donc...") — ça sème le doute sur la sincérité de la démarche plutôt que de la justifier. Aller droit au but.
- Sur-vendre la maquette comme un produit fini et parfait.
- Afficher l'URL brute de la maquette, ou tout ce qui l'entoure (pseudo GitHub, nom du dépôt) : le client ne doit voir qu'un texte de lien, jamais l'adresse elle-même.
- **Un mail trop long.** Le destinataire est un professionnel occupé, souvent lu depuis un téléphone entre deux clients : il doit saisir l'essentiel en moins d'une minute. Viser 160 à 180 mots au total, signature comprise, et ne jamais dépasser 180 (la routine d'envoi écarte les brouillons trop longs). Compter les mots du texte avant de créer le brouillon ; au-dessus de 180, couper les adjectifs, les incises et les détails de la maquette, jamais l'observation précise ni le paragraphe tarif/suivi. Chaque partie de la structure ci-dessous tient en une à trois phrases, jamais un pavé.
- **Un ton trop lisse, trop écrit, qui sonne artificiel.** Éviter les phrases trop parfaitement construites, les connecteurs logiques appuyés ("ainsi", "par conséquent", "il convient de"), le vocabulaire de plaquette même discret. Viser un ton professionnel mais dégraissé : sobre, direct, sans jargon commercial — phrases courtes, parfois une virgule plutôt qu'une conjonction — sans pour autant tomber dans le familier ou l'oral (pas d'interjections du type "hein", pas de tournures relâchées).

### Structure du mail (à suivre dans cet ordre)

1. **Se présenter d'abord, brièvement, de façon sobre et minimale.** Formule type validée : « [Prénom Nom], je conçois des sites sur mesure pour des artisans et commerces locaux. » Une seule phrase (pas de « votre site a retenu mon attention »). Ne jamais citer le Roannais ni une zone précise dans cette phrase : les cibles sortent désormais du Roannais, et un mail qui parlerait d'une autre région que celle de l'entreprise sonnerait faux. Seule la signature garde la ville (Roanne). Rien de plus — pas de récit sur la façon dont on est tombé sur leur site, pas de "tour des artisans du secteur" détaillé. L'ancrage local (le fait d'être du Roannais) ne doit jamais être affirmé frontalement comme argument de vente ("Je suis de Roanne") — ça sonne comme une formule commerciale et ça sonne faux. L'activité (conçoit des sites sur mesure pour des entreprises locales) suffit à situer la démarche sans qu'il soit besoin de revendiquer son origine ni de la justifier davantage.
2. **Une observation précise et sincère sur ce qui manque à leur présence en ligne actuelle**, formulée en prose, jamais en liste, qui entre directement dans le constat (« Sur votre site, … » ; pas de « en parcourant votre site, j'ai remarqué que »). Cette observation doit être spécifique à cette entreprise (pas transposable telle quelle à n'importe quel concurrent) et si possible en lien avec un enjeu concret pour eux (perte de clients, image en décalage avec leur savoir-faire réel, opportunité manquée...).
3. **Annoncer la maquette et décrire son cœur (l'outil central) en un seul paragraphe narratif** (« J'ai donc préparé une maquette : … »), pas une liste — ce que fait l'outil, pourquoi c'est utile concrètement pour eux et pour leurs clients. Le paragraphe se termine par « Vous la trouverez ici : ».
4. **Insérer le lien vers la maquette, SEUL SUR SA LIGNE, en texte cliquable uniquement — jamais l'URL affichée en clair.** Le lien forme un paragraphe à lui tout seul, avec une ligne vide avant et une ligne vide après, pour attirer l'œil. Le texte du lien est toujours au format « Maquette – [Nom de l'entreprise] » (tiret cadratin), pointant vers l'URL GitHub Pages de l'étape 4. Aucune phrase autour sur la même ligne.
5. **Tempérance obligatoire, en deux temps courts** (jamais en liste à puces). Juste après le lien : « Elle vous appartient dans tous les cas, et tout reste modifiable selon vos retours. » Puis un paragraphe tarif et suivi : « Si nous allons plus loin, je travaille en direct, sans structure d'agence, ce qui me permet un tarif bien en dessous du marché pour un site entièrement sur mesure. Je peux aussi proposer un suivi dans la durée, avec mises à jour et évolutions au fil de vos besoins. » Ces formulations sont validées : les reprendre quasi telles quelles. Elles couvrent cinq éléments :
   - **Ébauche/point de départ**, pas un produit fini — tout est ajustable (textes, couleurs, présentation, et les prix/tarifs si la maquette en affiche) selon les retours du destinataire.
   - **La maquette leur appartient déjà**, quoi qu'il arrive — qu'ils donnent suite ou non.
   - **Un prix garanti nettement en dessous du marché** pour la suite (le vrai site, sur devis). Justifier ce prix bas, mais à peine — une incise de quelques mots glissée dans la même phrase, jamais une phrase à part entière ni un paragraphe de justification : ça attirerait l'attention sur le prix au lieu de le faire passer naturellement, et une justification trop développée éveille le soupçon inverse ("si c'est si peu cher, c'est louche"). L'angle qui fonctionne : travailler en direct, sans structure d'agence ni intermédiaire. Éviter d'insister davantage ou de comparer explicitement à des concurrents ou une fourchette de prix chiffrée dans le mail.
   - **Un rendu final entièrement personnalisable**, pas un gabarit figé.
   - **Un suivi/accompagnement dans la durée si souhaité** (ajustements, évolutions) — sans s'imposer, en le formulant comme une option disponible plutôt qu'un engagement obligatoire.

   Ne pas affirmer dans le mail que "rien n'est à jeter" ou que la maquette "part de son site actuel plutôt que de le remplacer" : c'est en pratique inexact, le client finira par changer de site entièrement, et cette promesse ne tiendrait pas. Le principe de continuité visuelle (étape 4) est une contrainte de conception, pas un argument commercial à formuler explicitement — il doit se voir dans la maquette, pas se lire dans le mail. En revanche, si les couleurs exactes de sa charte n'ont pas pu être récupérées (site protégé au fetch, logo inaccessible), le dire franchement reste utile : ça évite de laisser croire que la palette reproduite est fidèle à 100 %.
6. **Appel à l'action doux et conditionnel**, en une phrase : « Si la proposition vous intéresse, vous pouvez me répondre par mail ou me proposer un créneau pour qu'on s'appelle. » Jamais d'ordre du type « répondez-moi » ou « dites-moi ce que vous en pensez », qui paraît autoritaire. Ne proposer une rencontre en personne que si l'utilisateur a indiqué être disponible pour ça dans cette conversation.
7. **Phrase de refus, obligatoire**, seule dans son paragraphe, juste après l'appel à l'action et reprise telle quelle : « Si vous n'êtes pas intéressé, dites-le-moi simplement et je ne vous relancerai pas. » La CNIL demande un moyen simple de refuser dans chaque mail de prospection (règle validée par Thibault le 28/12/2026). Elle compte dans les 180 mots : resserrer le reste si besoin, ne jamais la retirer. Accorder seulement le genre quand le destinataire est connu (« intéressée »).
8. **Formule de politesse « Bien cordialement, » + signature** : prénom, nom, téléphone, ville — chacun sur sa propre ligne (jamais regroupés sur une seule ligne ni séparés par des virgules), par exemple :
   ```
   Thibault Quentin
   06 43 00 21 80
   Roanne
   ```
   (Reprendre les coordonnées personnelles de l'utilisateur telles que déjà connues/mémorisées — nom, numéro de téléphone — sans les lui redemander si elles sont déjà disponibles dans le contexte ou la mémoire.)

### Sujet du mail
Deux gabarits fixes, choisis selon le site actuel (règle de Thibault du 14/12/2026) :
- l'entreprise a déjà un site internet, même ancien ou incomplet : `Nom de l'entreprise - Optimisation de site internet (Maquette créée)`. Exemple : « Immo Factory - Optimisation de site internet (Maquette créée) » ;
- l'entreprise n'a aucun site internet (seulement une page Facebook, une fiche Google, un annuaire, ou rien) : `Nom de l'entreprise - Création de site internet (Maquette créée)`. Exemple : « Boucherie Jean-Yves Demont - Création de site internet (Maquette créée) ».

« Création » s'écrit avec l'accent sur le É majuscule. L'objet doit concorder avec le mail : « Création » seulement si le mail dit que l'entreprise n'a pas encore de site. En cas de doute (site en construction, page d'attente, domaine qui ne répond plus), garder « Optimisation ». Ne pas varier ces gabarits d'une entreprise à l'autre, même si un objet plus accrocheur semble possible.

**Nom de l'entreprise, pas nom du destinataire.** Utiliser la raison commerciale / l'enseigne telle qu'affichée publiquement (site, Google, Pages Jaunes) — jamais le nom de la personne à qui le mail est adressé, même quand le mail commence par "Bonjour Monsieur/Madame [Nom]". Quand l'entreprise est individuelle et que son enseigne reprend le nom du gérant (cas fréquent chez les artisans), utiliser l'enseigne complète telle qu'elle apparaît sur la devanture ou le site (ex. « Boucherie Jean-Yves Demont », pas simplement « Jean-Yves Demont » qui se lit comme le nom d'un particulier) : le mot d'activité (Boucherie, Menuiserie, Immobilier…) accolé au nom suffit à signaler qu'il s'agit de l'entreprise et non du destinataire personnel.

### Création du brouillon
- Le mail part toujours en HTML, plus jamais en texte brut : utiliser `Gmail:create_draft` avec `to`, `subject`, `htmlBody` (version riche, avec le vrai lien dans un paragraphe à lui seul : `<p><a href="URL GitHub Pages">Maquette – [Nom entreprise]</a></p>`, entre le paragraphe qui annonce la maquette et celui qui suit) et `body` en complément (version texte de secours, pour les clients qui ne rendent pas le HTML) — dans `body` non plus, ne jamais faire apparaître l'URL : reformuler simplement, ex. « Maquette – [Nom entreprise] (lien cliquable dans ce message) » sur sa propre ligne.
- Dans `htmlBody`, séparer les trois lignes de la signature (prénom+nom / téléphone / ville) par des balises `<br>` explicites — un simple saut de ligne dans le HTML est ignoré au rendu et les regrouperait sur une seule ligne. Dans `body` (texte brut), un saut de ligne normal entre chaque suffit.
- Plus de pièce jointe à gérer : la maquette vit sur GitHub Pages, pas dans le mail. Ne pas joindre le fichier HTML au brouillon.
- **Noter l'`id` du brouillon renvoyé par `Gmail:create_draft`** : il est conservé dans le Sheets et transmis à la plateforme de gestion (champ `lien_mail`) comme référence du brouillon.

### Ajout de la ligne Sheets (une fois le brouillon créé)
- Ajouter une ligne dans le Google Sheets **SUIVI PROSPECTION** (dossier "02 - Maquettes créées") : colonnes Date (date du jour) et Entreprise remplies, colonne **Lien maquette** = l'URL GitHub Pages (Étape 4), colonne **Statut** = `Brouillon` (jamais `Envoyé` à ce stade — le mail n'est encore qu'un brouillon), colonne **ID Brouillon** = l'`id` noté ci-dessus. Utiliser un outil d'édition/ajout de ligne Sheets s'il est disponible dans la session. À défaut (aucun outil de ce type n'existait dans l'environnement standard à la rédaction de ce skill — les outils Drive ne permettent que lire, créer un nouveau fichier ou copier, jamais modifier un fichier existant en place) : ne surtout pas créer un nouveau fichier Sheets à chaque maquette, ça disperserait le suivi. Donner plutôt à l'utilisateur, en clair dans la conversation, la ligne prête à copier-coller (Date, Entreprise, Lien maquette, Statut, ID Brouillon ; le reste vide) et signaler ce geste comme le seul reste manuel de l'étape 7.
- **Si l'ajout de ligne passe par un webhook (Apps Script ou équivalent) appelé en `curl -X POST` :** ne jamais suivre les redirections (`-L`). Ce type d'endpoint répond souvent par une redirection HTTP (302) vers l'URL d'exécution réelle (`script.googleusercontent.com`) une fois l'action déjà effectuée côté serveur ; suivre cette redirection avec `-L` réémet la requête et l'action se répète, créant des lignes en double dans le Sheets. Ce bug est la cause identifiée de plusieurs doublons observés dans SUIVI PROSPECTION (Léonard Parmentier, SOTTON Père & Fils) fin juillet 2026.

### Enregistrement dans la plateforme de gestion (une fois le brouillon créé)
- Juste après l'ajout de la ligne Sheets, enregistrer la même entreprise dans la plateforme de gestion. Elle y apparaît tout de suite dans Clients, avec le statut « Brouillon créé », et n'est jamais recréée si elle existe déjà.

```bash
curl -s -X POST https://plateforme-nu-smoky.vercel.app/api/prospection/prospects \
  -H "Authorization: Bearer $PLATEFORME_CLE" -H "Content-Type: application/json" \
  -d '{"prospects":[{"nom":"NOM ENTREPRISE","secteur":"SECTEUR","ville":"VILLE","site":"SITE ACTUEL","email":"EMAIL","siren":"SIREN","telephone":"TELEPHONE","lien_maquette":"URL GITHUB PAGES","lien_mail":"LIEN OU ID DU BROUILLON","statut":"brouillon_cree","date":"AAAA-MM-JJ"}]}'
```

- `siren` : celui de l'Étape 1 bis. La plateforme le garde sur la fiche et s'en sert pour revérifier l'entreprise juste avant l'envoi. L'omettre seulement s'il n'existe pas.
- `statut` : `brouillon_cree` à ce stade (jamais `mail_envoye` : le mail n'est qu'un brouillon). La plateforme lit elle-même la boîte Gmail : elle passe le client à « Mail envoyé » dès que l'envoi a lieu, détecte les réponses, refus et rebonds, et prépare les relances.
- Vérifier la réponse : `"resultat":"cree"` est le cas normal. `"existe"` (déjà connue) ou `"erreur"` est à signaler dans le compte rendu, sans rien recréer. Ne jamais suivre de redirection (pas de `-L`).
- Une panne de la plateforme ne bloque rien : le Sheets reste rempli, et l'entreprise est à signaler dans le compte rendu comme « à enregistrer dans la plateforme ».

## Étape 6 — Pas de rappel de relance dans Google Agenda

- Ne rien créer dans Google Agenda : les relances sont gérées par la plateforme de gestion (Bizy), qui lit Gmail et prépare elle-même la relance au bon moment.
- Aucun appel à `Google Calendar:create_event` dans cette routine.

## Étape 7 — Livraison

- Copier le fichier final dans `/mnt/user-data/outputs/` et le présenter avec `present_files`, en plus de sa publication sur GitHub (étape 4).
- Résumer en quelques lignes ce qui a été fait (maquette publiée + URL GitHub Pages + brouillon + enregistrement dans la plateforme), sans reformuler tout le mail dans le chat.
- Rappeler explicitement le seul geste manuel qui reste, le cas échéant : coller la ligne dans le Sheets SUIVI PROSPECTION si aucun outil d'édition Sheets n'était disponible (voir étape 4). Il n'y a plus de fichier à joindre manuellement au brouillon.
- Indiquer le titre à donner à la conversation (`Nom entreprise - Ville`).

## Référence

- `references/exemple-mail.md` : un exemple complet de mail conforme au format, à utiliser comme calibrage de ton — ne pas copier son contenu, seulement sa structure et son registre.
- `references/seo-local.md` : les règles de SEO local appliquées à l'étape 4 (title, meta description, schema.org `LocalBusiness`, titres visibles) et surtout la règle de décision qui détermine la zone géographique à employer pour chaque entreprise. À lire avant d'écrire le `<head>` de la maquette.
- `03 - Références esthétiques` (Google Drive) : bibliothèque d'images de sites par secteur, avec le tableau `03 - RÉFÉRENCES ESTHÉTIQUES` qui les indexe. Consulté à l'étape 4, jamais comme source de couleurs.
