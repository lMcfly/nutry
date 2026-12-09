# ADR 0018 — Mode cuisine et menu jour par jour

- Statut : accepté
- Date : 2026-12-09
- Complète : ADR 0010 (textes), ADR 0013 (coque sans scroll, carrousel)

## Mode cuisine

- **Entrée** : « Cuisiner » est le bouton principal de la fiche recette (téléphone, tablette,
  ordinateur). Route `/recette/:id/cuisiner`, en mode concentré (`FOCUS_ROUTE`) : ni barre d'onglets
  ni question du moment. L'écran reste allumé via `keepScreenOn` / `releaseScreen` (port
  `ScreenWakeLock`, déjà utilisé par la séance de sport).
- **Étapes** : une par une, en grand (`CookingPage`), « Étape 2 sur 5 » (titre qui prend le focus à
  chaque étape), barre de progression segmentée, boutons ‹ ›, flèches du clavier, glissé
  (`Swipeable`) et toucher dans le tiers gauche ou droit. Grand écran (≥ 900 × 540) : l'étape au
  centre, minuteurs et ingrédients dans une colonne latérale ; sinon le bouton « Ingrédients » ouvre
  une feuille.
- **Détection** : `domain/recipe/cooking.ts`, fonctions pures. `detectDurations` repère « 10
  minutes », « 3 min », « 1 h 30 », « 1 heure et demie », « 45 s » et les plages « 2 à 3 minutes »
  (minuteur sur la borne haute, plage affichée). Une quantité (« 3 œufs », « 200 ml », « 180 °C »)
  n'est jamais une durée : l'unité doit suivre le nombre et terminer le mot. `stepSegments` découpe
  une étape en texte, durées (boutons « Lancer 10 min ») et ingrédients cités (nom entier puis
  préfixes significatifs, sans accents ni pluriel). `infrastructure/data/cooking.test.ts` mesure sur
  les 123 recettes du catalogue : 323 durées dans 288 étapes sur 515, aucune manquée, aucun faux
  positif.
- **Minuteurs** (`features/cooking/useCookingTimers`) : plusieurs en même temps, calculés depuis
  l'instant de fin (`performance.now`, comme le repos du Sport ; `Date.now` est interdit dans la
  présentation), remis à jour au retour de l'onglet. Ils vivent dans l'écran de cuisine, donc
  survivent au changement d'étape ; quitter avec des minuteurs en cours demande confirmation. Fin :
  vibration, son doux WebAudio (`chime.ts`, aucun fichier, CSP inchangée), annonce `aria-live` et
  bandeau « C'est prêt ! » ; +1 min relance un minuteur fini, Arrêter le retire.
- **Fin** : « Bon appétit ! » propose 👍/👎 avec `rateMeal` (même cas d'usage que le menu, qui crédite
  les graines) ; sans repas du menu (recette ouverte depuis Frigo vide), pas de note.

## Menu : un jour par page

Le carrousel du téléphone ne glisse plus repas par repas mais **jour par jour** (`MealCarousel`
reçoit des journées). Une page = une journée : petit-déjeuner (ligne `slim`, s'il est activé),
déjeuner et dîner en cartes horizontales `compact` (vignette 4:3 entière, nom, durée, 👍 👎 🔁).
Les onglets Déjeuner / Dîner et les boutons « Repas précédent / suivant » disparaissent : le bandeau
des jours et les flèches du clavier sont les équivalents du glissé. Le carrousel s'arrête à lundi et
à dimanche ; un glissé contre le bord déclenche un petit effet d'élastique (`data-bump`, coupé par
`prefers-reduced-motion`) et annule le balayage « retour » du navigateur (écouteur `touchmove` non
passif). Tablette et ordinateur gardent les repas du jour côte à côte, sans carrousel. La
transition photo vers la fiche part de la vignette ; une carte de restes ne réclame pas le nom de
transition (pas de doublon dans la même journée).
