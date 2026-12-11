# ADR 0015 — Module Sport : programme de la semaine, séance guidée, lien avec la Nourriture

- Statut : accepté ; phases 1 (domaine), 2 (données), 3 (application et infrastructure) et 4 (interface) livrées, phases 5 et 6 à venir
- Date : 2026-11-25
- Complète : ADR 0001 (frontières), 0005 (Zod), 0006 (moteur de menu), 0007 (garde-fous
  santé), 0009 (persistance), 0010 (textes), 0012 (compagnon), 0013 (interface sans scroll),
  0014 (médias hors précache)

## Contexte

Nutry devient une app en deux parties : **Nourriture** (l'existant) et **Sport**. La personne
veut une semaine d'entraînement « normale » et cohérente (split adapté à la fréquence,
récupération par groupe musculaire, équilibre poussée/tirage, jambes, tronc, progression), une
séance guidée (images, séries, répétitions, repos, minuteur, « fait », tuto) et une cohérence
avec les repas, sans jamais céder sur les garde-fous santé (ADR 0007 : ils priment).

Contraintes inchangées : tout en local, sans compte, aucune requête réseau depuis `src/`,
CSP stricte, pas de scroll de page (ADR 0013), quatre onglets au plus, cœur pur et testé à
90 % (ADR 0001), textes en français dans le domain quand ils portent une règle (ADR 0010).

## Décision

### 1. Périmètre

**Dans la v1**

- Onboarding Sport facultatif (cinq écrans) et profil sportif modifiable.
- Programme hebdomadaire déterministe : split, jours, exercices, séries, répétitions, repos,
  échauffement et retour au calme, durée cible, rotation, double progression, semaine allégée.
- Séance guidée : un exercice par carte, images, séries à cocher, minuteur de repos, « fait »
  par série ou par exercice, « Remplacer », « Ça fait mal », fiche « Voir le tuto ».
- Garde-fous santé (grossesse, post-partum, condition de santé, 70 ans et plus, mineur,
  débutant, douleur) et mention « Nutry ne remplace pas un coach ni un médecin ».
- Lien Nourriture : jours de séance visibles dans la Semaine, petit bonus de score
  « récupération » les jours de séance, suggestion (jamais automatique) du niveau d'activité.
- Série et compagnon : une séance terminée compte comme geste ; accessoires sportifs.
- Sauvegarde, import, « Tout effacer » couvrent les nouvelles données.

**Hors v1** (évolutions possibles) : cardio programmé (course, vélo) avec allure, supersets et
circuits pour les séances de 20 min, décalage automatique d'une séance manquée, silhouette
musculaire en SVG, statistiques de charge, notifications (impossibles sans serveur push).

### 2. Sources et licences

_Révisé après validation de l'utilisateur (phase 1) : le catalogue est le contenu propre de
Nutry, plus aucune source externe de fiches._

- **Contenu propre** : fiches d'exercices (noms, consignes, conseils, muscles, matériel) rédigées
  pour Nutry (`provider: 'nutry'`) et illustrées par les **mannequins SVG** de Nutry (clé de pose
  `Exercise.movement`). Licence identique à celle du dépôt : **MIT** (code, textes et dessins).
  Plus de wger, plus de CC BY-SA, plus d'attribution d'auteurs tiers pour les fiches. Écran
  « Crédits exercices » : il présente le contenu Nutry et sa licence MIT (texte : fichier
  `LICENSE` du dépôt ; `EXERCISE_LICENSE_URLS.MIT` vaut `https://opensource.org/licenses/MIT`,
  admise par la garde de confidentialité de `privacy.qa.test.ts` avec les pages de licence CC,
  Mixkit et Coverr et la recherche YouTube).
- **Vidéos libres** (facultatives) : Mixkit, Coverr, Wikimedia Commons, **auto-hébergées** en MP4
  courts (≤ 60 s, ≤ 1,5 Mo, H.264, sans son, avec affiche WebP) dans `public/exercices/videos/`,
  chacune créditée (auteur, licence, page d'origine). Mixkit et Coverr ont leur propre licence
  libre (sans attribution exigée) : on crédite quand même. Lues par une balise `<video>` de
  l'app (`media-src 'self'`, à écrire explicitement dans la CSP ; il est déjà couvert par
  `default-src 'self'`). `wger` n'est plus un fournisseur de vidéos.
- **Seul lien sortant** : une **recherche YouTube** sur le nom de l'exercice
  (`https://www.youtube.com/results?search_query=…`), ouverte dans un nouvel onglet
  (`rel="noopener noreferrer"`), libellée « Chercher une vidéo sur YouTube (site externe) ».
  Ni iframe, ni lecture intégrée, ni vidéo YouTube précise (lien qui casse, contenu non
  vérifié). La CSP ne change pas pour ce lien (une navigation n'est pas une ressource).
- Historique : wger (CC BY-SA) puis une base propriétaire d'exercices ont été envisagées puis
  écartées ; rien n'en est repris, aucun lien n'y mène.
- **Images** : les mannequins SVG (poses partagées entre exercices) sont servis par l'app ;
  d'éventuelles images WebP restent auto-hébergées dans `public/exercices/`, exclues du précache,
  `runtimeCaching` CacheFirst `nutry-exercices` (images et vidéos, 300 entrées, 60 jours). Hors
  ligne sans cache : pictogramme du schéma de mouvement, consignes toujours disponibles (elles
  sont dans le JSON).
- **Curation** : ~150 à 200 exercices utiles, choisis pour couvrir chaque schéma × cadre × niveau
  (voir les critères de la phase 2).

### 3. Modèle de domaine (`src/domain/training/`)

Types figés dans `training.types.ts`, vocabulaires et barèmes dans `training.constants.ts`
(tableaux `as const` dont dérivent les schémas Zod), gabarits dans `templates.ts`, textes de
santé dans `safety.constants.ts`, signatures à implémenter dans `training.contracts.ts`.

| Concept             | Type                                                                      | Rôle                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Exercice            | `Exercise`                                                                | schéma de mouvement, pose du mannequin (`movement`), muscles, matériel, niveau, mesure, étiquettes, consignes                     |
| Groupe musculaire   | `MuscleGroup` (11)                                                        | pectoraux, dos, épaules, biceps, triceps, abdominaux, lombaires, fessiers, quadriceps, ischio-jambiers, mollets                   |
| Schéma de mouvement | `MovementPattern` (13)                                                    | poussée/tirage horizontal·vertical, genou, hanche, gainage, flexion/extension du coude, mollets, cardio, mobilité, équilibre      |
| Matériel            | `Equipment` (12) + `EquipmentSetting`                                     | maison (poids du corps), maison équipée (haltères, élastiques), salle (dont `machine`) ; le tapis est toujours supposé disponible |
| Niveau              | `TrainingLevel`                                                           | débutant, intermédiaire, confirmé (distinct du `Level` des recettes)                                                              |
| Objectif            | `TrainingGoal`                                                            | forme, force, muscle, endurance → fourchette de répétitions et repos (`REP_SCHEMES`)                                              |
| Profil sportif      | `TrainingProfile`                                                         | fréquence, jours, cadre, matériel, niveau, objectif, durée, étape de grossesse, début                                             |
| Gabarit de séance   | `SessionTemplate`, `SessionBlock`, `SessionSlot`                          | blocs de 1 ou 2 créneaux (schéma + rôle principal/secondaire/accessoire)                                                          |
| Programme           | `WeeklyTrainingPlan`, `PlannedSession`, `PlannedExercise`, `Prescription` | la semaine : split, cycle, séances, exercices prescrits                                                                           |
| Journal             | `SessionLog`, `ExerciseLog`, `SetLog`                                     | ce qui a été fait, série par série (répétitions, secondes, charge)                                                                |
| Douleur             | `PainReport`                                                              | « Ça fait mal » : exercice écarté 28 jours, muscles concernés                                                                     |
| Sécurité            | `TrainingSafety`                                                          | étiquettes exclues/déconseillées, intensité, progression de charge, plafond de séances, messages                                  |

`WeeklyTrainingPlan` porte ce nom (et non `WeeklyPlan`) pour ne pas croiser le menu des repas.
Le domain ne voit ni chemin d'image, ni vidéo, ni licence : ils passent par le port
`ExerciseCatalog` (`application/ports/ExerciseCatalog.ts`), dont `getMedia` rend images,
vidéos, lien de recherche YouTube et crédit.

### 4. Planification déterministe

Fonction pure `planTrainingWeek(input)` : à entrée égale, sortie égale. **Aucun aléa** : la
rotation dépend des numéros de bloc et de semaine. Ordre des étapes :

1. **Garde-fous** : `assessTrainingSafety(profile, training)` (section 5).
2. **Split** : `chooseSplit(jours, plafond)` (implémenté et testé dans `templates.ts`).

   | Séances de renforcement | Split préféré (alternative)                                |
   | ----------------------- | ---------------------------------------------------------- |
   | 1                       | corps entier A                                             |
   | 2                       | corps entier A, B (sinon haut A, bas A)                    |
   | 3                       | corps entier A, B, C (sinon haut A, bas A, corps entier C) |
   | 4                       | haut A, bas A, haut B, bas B                               |
   | 5                       | poussée, tirage, jambes, haut B, bas B                     |
   | 6                       | poussée, tirage, jambes × 2                                |

   Jours par défaut : 1 → samedi ; 2 → lun, jeu ; 3 → lun, mer, ven ; 4 → lun, mar, jeu, ven ;
   5 → lun, mar, mer, ven, sam ; 6 → lun à sam. La personne peut les changer.
   Recherche : pour chaque split candidat, chaque sous-ensemble de jours (ordre
   lexicographique) et chaque rotation, la première combinaison **sans conflit** l'emporte.
   Plafond de renforcement : débutant 4, 70 ans et plus ou condition de santé 3 ; les jours en
   trop deviennent des séances **douces** (mobilité, équilibre, cardio léger ; avis
   `seances-plafonnees`). Si aucune combinaison ne respecte la récupération (ex. trois jours
   consécutifs), les séances en conflit deviennent douces (avis `jours-rapproches`).

3. **Règle des 48 h** : deux séances à moins de `MIN_RECOVERY_DAYS` = 2 jours d'écart (la
   semaine suivante comprise : dimanche → lundi = 1 jour) ne sollicitent jamais fortement un
   même groupe. « Fortement » = muscle principal permis par un schéma non exempté ; gainage,
   cardio, mobilité et équilibre sont exemptés. Comme un exercice n'est éligible à un créneau
   que si ses muscles principaux sont dans `PATTERN_PRIMARY_GROUPS[schéma]`, la règle se
   vérifie au niveau des gabarits (`templateHeavyGroups`) : un test exhaustif couvre les 126
   ensembles de 1 à 6 jours × 3 plafonds.
4. **Équilibres** (en séries par semaine, testés pour chaque split, chaque niveau et chaque
   niveau de raccourcissement) : tirage / poussée entre 1 et 2 ; genou / hanche entre 0,67 et
   1,5. Ils tiennent par construction : chaque bloc associe poussée et tirage, ou genou et
   hanche, et on abandonne des blocs entiers.
5. **Volume par groupe** (muscle principal = 1 série, secondaire = 0,5) : plafond toujours
   respecté (`WEEKLY_VOLUME.max` : 12 / 18 / 22 séries selon le niveau), cible minimale
   (4 / 8 / 10) vérifiée dès trois séances de 45 min. Séries par créneau : `SETS_BY_ROLE`.
6. **Cycle** (`computeCycle`) : semaines actives = semaines avec au moins une séance
   terminée. Bloc de 6 (débutant), 5 (intermédiaire) ou 4 (confirmé) semaines, la dernière
   **allégée** : séries × 0,5 (arrondi au-dessus), charges × 0,9, aucune progression. Après
   deux semaines sans séance, la semaine de **reprise** est allégée aussi.
7. **Sélection** par créneau : filtre dur (`isExerciseEligible` : schéma, matériel disponible,
   niveau de l'exercice ≤ niveau, aucune étiquette exclue, pas écarté pour douleur, muscles
   principaux permis), puis classement (`rankExercises` : +3 matériel préféré du cadre pour un
   créneau principal, +4 machine guidée pour un débutant (principal et secondaire), +1 niveau égal, −2 par étiquette déconseillée, −5 déjà utilisé dans la
   semaine ; égalité : `id`).
8. **Rotation** : principal et secondaire restent **les mêmes sur tout un bloc** (sinon la
   progression n'a pas de sens) et changent au bloc suivant (`rang = numéro de bloc mod
min(n, 3)`) ; les accessoires tournent chaque semaine (`numéro de semaine mod min(n, 3)`).
   Créneau sans candidat : retiré, avis `catalogue-insuffisant`.
9. **Prescription** (`prescribe`) — double progression :
   - fourchette de `REP_SCHEMES[objectif]` (force 6–8, muscle 8–12, forme 10–15, endurance
     15–20 ; plancher 8 pour un débutant, 10 pour un profil protégé ; accessoires +2) ;
     exercices en durée : `HOLD_SECONDS` par niveau ;
   - première fois : « Trouve ta charge » (garde 2 ou 3 répétitions en réserve) ;
   - toutes les séries à la borne haute → charge + incrément (`LOAD_INCREMENT_KG` : haltères
     1 kg, barre 2,5 kg, kettlebell 4 kg) et retour à la borne basse ; au poids du corps ou à
     l'élastique : borne haute + 2 jusqu'à 20, puis « Passe à la variante plus difficile »
     (`harderId`) ;
   - deux séances de suite sous la borne basse → charge × 0,9 ;
   - sinon « Ajoute une répétition » ; `loadProgression: false` → « Maintiens ».
10. **Échauffement** (3 min pour 20 min, 5 min sinon) : cardio doux (sans `impact` si exclu)
    puis mobilité des groupes du jour ; série d'approche légère avant le premier exercice
    chargé. **Retour au calme** (2 à 4 min) : mobilité et respiration.
11. **Durée cible** (20, 30, 45 ou 60 min, échauffement compris) : estimation = transitions
    (60 s) + séries × (répétitions moyennes × 4 s, ou secondes tenues, × 2 si unilatéral) +
    repos. Tant que l'estimation dépasse la cible de plus de 10 % : retirer les accessoires,
    ramener les séries à 2, abandonner les blocs jusqu'à `minBlocks`. **Séance de 20 min :
    `minBlocks` vaut 1** (un seul bloc) ; le bloc gardé alterne d'une séance à l'autre
    (`SessionTemplate.shortBlocks`, rang = séance de la semaine + semaines actives), parmi les
    blocs équilibrés à eux seuls (poussée et tirage, ou genou et hanche).
12. **Programme enregistré** : comme le menu (ADR 0009), il porte une empreinte des contraintes
    (`trainingConstraintsKey` : jours, matériel, niveau, objectif, durée, étape de grossesse,
    champs santé du profil). Il est régénéré si l'empreinte change ou si un exercice n'existe
    plus ou n'est plus éligible ; sinon il reste stable toute la semaine.

### 5. Garde-fous santé

Ils sont des **filtres durs**, appliqués par toute fonction qui propose un exercice (programme,
remplacement, douleur), comme `isRecipeCompatible` pour les repas. Textes dans
`TRAINING_SAFETY_MESSAGES` (tutoiement, aucune calorie, testé).

| Situation                                        | Exclu (`SAFETY_EXCLUDED_TAGS`)                                                        | Autres règles                                                                                                             |
| ------------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Grossesse, 1er trimestre                         | impact, haute intensité, à plat ventre, enroulement du buste, instable, charge axiale | intensité modérée (« tu dois pouvoir parler »), 3 répétitions en réserve, pas de progression de charge                    |
| Grossesse après le 1er trimestre **ou inconnue** | idem + **allongée sur le dos**                                                        | idem ; message « Demande l'avis de ta sage-femme ou de ton médecin » à lire avant la première séance                      |
| Post-partum / allaitement                        | impact, haute intensité, enroulement du buste                                         | intensité modérée, pas de progression de charge ; message sage-femme et rééducation du périnée                            |
| Condition de santé (`healthCondition`)           | impact, haute intensité                                                               | 3 séances de renforcement au plus, intensité modérée, pas de progression de charge ; « parles-en à ton médecin »          |
| 70 ans et plus                                   | impact (pas de pliométrie), haute intensité, instable, charge axiale                  | 3 séances au plus, bloc **équilibre et mobilité** dans chaque séance complète ; « au sol » et « à plat ventre » pénalisés |
| Moins de 18 ans                                  | charge axiale                                                                         | 10 répétitions au moins, technique d'abord ; « avec un adulte ou un encadrant »                                           |
| Débutant                                         | —                                                                                     | 4 séances de renforcement au plus, 8 répétitions au moins ; charge axiale et instable pénalisées                          |

- L'étape de grossesse (`pregnancyStage`) n'est demandée que si `Profile.pregnantOrBreastfeeding`
  est vrai ; sans réponse, la règle la plus protectrice s'applique.
- Les règles se cumulent (exclusions réunies, plafond le plus bas, plancher le plus haut).
- **« Ça fait mal »** (bouton sur chaque carte d'exercice) : la série en cours s'arrête,
  messages `douleur` (arrête, gêne ≠ douleur vive ou articulaire, consulte si ça dure) et
  `urgence` (douleur dans la poitrine, malaise : appelle le 15 ou le 112) ; l'exercice est
  écarté 28 jours et remplacé (variante `easierId`, puis sans charge, puis niveau plus bas, sans
  les étiquettes de l'exercice douloureux). Deux signalements sur un même groupe en 14 jours :
  message `douleur-repetee` (repos de la zone, avis médical).
- Mention permanente sur l'écran Sport et dans chaque fiche : « Nutry ne remplace pas un coach
  ni un médecin. » Les seuils restent à faire valider par un professionnel, comme ceux de
  l'ADR 0007.

### 6. Lien avec la Nourriture, la série et Nutry

- **Jours d'entraînement** : `trainingDaysOf(plan)` donne les jours de séance (hors séances
  douces) ; la Semaine les marque d'un petit pictogramme dans le bandeau des jours, sans
  ajouter de hauteur.
- **Ajustements prudents** (les garde-fous de l'ADR 0007 priment) :
  - **aucune** modification automatique des portions ni des calories, **aucune** « dépense »
    affichée, aucune idée de nourriture « méritée » ou de séance pour « compenser » ;
  - un composant de score `sport` (+1) au déjeuner et au dîner d'un jour de séance pour une
    recette avec protéine principale et au moins un quart de féculents ; « Pourquoi ce plat ? »
    dit « Jour de séance : de quoi bien récupérer ». C'est une préférence, jamais un filtre
    (mise à jour de l'ADR 0006 à la phase 5) ;
  - **suggestion** de niveau d'activité : si le volume prévu (fréquence × durée) dépasse
    `ACTIVITY_FLOOR_BY_WEEKLY_MINUTES` (60 min → léger, 150 → modéré, 300 → actif) et que le
    niveau déclaré est plus bas, une carte propose de le relever **d'un cran**, sur
    confirmation, refusable (réglage `activitySuggestionDismissedOn`). Le déficit de « perdre
    en douceur » reste plafonné à 15 % ; un profil protégé n'a toujours aucun déficit et un
    facteur de portion ≥ 1 ;
  - rappel d'hydratation dans l'écran de séance.
- **Série** : une séance **terminée** (`isSessionComplete`) compte comme le geste du jour
  (`recordCompanionActivity` appelé dans `completeSession`, sous le verrou sériel, au mieux
  comme pour les autres gestes : un échec du compagnon n'annule pas la séance). Cocher une
  série seule ne compte pas.
- **Nutry** : accessoires sportifs débloqués par le **nombre cumulé de séances terminées**
  (dérivé des journaux, donc rien ne se reperd) : bandeau (tête) à 1 séance, serviette (cou) à
  5, casquette (tête) à 10, médaille (cou) à 20. `unlockAt` devient
  `{ kind: 'serie', days } | { kind: 'seances', count }` (migration du catalogue et de son
  test de concordance ; le schéma de l'apparence suit le tuple des identifiants).

### 7. Navigation (sans scroll de page, 4 onglets au plus)

**Décision : un onglet « Sport »**, entre Semaine et Courses : **Semaine · Sport · Courses ·
Moi**. Alternatives écartées :

- double planning Repas/Sport dans la Semaine : l'écran est déjà plein au téléphone (bandeau
  des jours, onglets repas, grande carte) ; deux niveaux d'onglets superposés et une carte
  plus petite ;
- interrupteur « Repas | Sport » en tête de Semaine : fonction cachée, et conflit avec les
  onglets repas existants.

Écrans :

- **Sport** (`/sport`) : même bandeau des 7 jours (jours de séance marqués) ; une grande carte
  pour le jour choisi : séance prévue (titre, « 35 min · 5 exercices », groupes du jour, trois
  vignettes, bouton « Commencer »), séance faite (résumé), ou jour de repos (suggestion douce,
  Nutry). En bas : « 2 séances sur 3 » et « Semaine 3 sur 5 » ou « Semaine allégée ». Menu
  « ⋯ » : mon programme, matériel et jours, crédits exercices.
- **Séance** (`/sport/seance/:weekStart/:sessionId`, mode concentré sans barre d'onglets) :
  échauffement, puis une carte par exercice (glissement et boutons ‹ ›, comme les repas) :
  image en `fill`, nom, « 3 × 8–12 · repos 1 min 30 », pastilles de séries à cocher (répétitions
  et charge modifiables d'un toucher), « Fait » pour tout l'exercice, « Voir le tuto »,
  « Remplacer », « Ça fait mal ». Cocher une série lance le **minuteur de repos** (bande en bas :
  temps restant, +15 s, Passer ; calculé depuis l'instant de fin, donc juste après une mise en
  veille ; vibration et annonce `aria-live` à la fin seulement). Écran maintenu allumé pendant la
  séance (port `ScreenWakeLock`, repli silencieux). Fin : ressenti (facile, correct, difficile)
  et célébration de Nutry.
- **Tuto** (feuille plein écran) : images (début et fin du mouvement), vidéo auto-hébergée si
  elle existe, consignes, conseils, muscles ciblés, matériel, crédit, lien « Chercher une vidéo
  sur YouTube (site externe) », mention de prudence. Les listes longues défilent dans leur
  `ScrollArea`.
- Tablette et ordinateur : Sport en deux colonnes (jours / séance du jour) ; séance avec image
  à gauche et séries à droite. `sans-scroll.spec.ts` couvre les nouveaux écrans.

### 8. Persistance

- **Dexie version 4** (`DB_VERSIONS`, ajout en fin de liste) : nouvelles tables
  `trainingProfile: 'id'` (singleton), `trainingPlans: 'weekStart'`,
  `sessionLogs: 'id, weekStart, date'`, `painReports: 'id, date, exerciseId'`. Pas d'`upgrade`
  (tables nouvelles, absence = Sport non activé). Test dans `migrations.test.ts`.
- **`SNAPSHOT_SCHEMA_VERSION` = 4** : clés `training?` (`TrainingProfile`), `trainingPlans`,
  `sessionLogs`, `painReports` ; `ScoreComponentKey` gagne `sport` ; `UserSettings` gagne
  `activitySuggestionDismissedOn?`. Migration 3 → 4 : listes vides, pas de profil sportif.
- **Schémas Zod de sauvegarde** alignés à la compilation (`Same<…>` comme aujourd'hui), bornés :
  1 500 programmes, 3 000 journaux, 60 exercices par séance, 20 séries par exercice,
  répétitions 0–200, secondes 0–3 600, charge 0–500 kg, 500 signalements ; dates et cohérence
  (`id` = `weekStart:sessionId`, `weekStart` un lundi, `date` dans la semaine ou après, rien
  après `exportedAt` + 1 jour, `days` triés, uniques et de longueur `frequency`).
  `UserDataStore` (export, import atomique, `clearAll`) couvre les quatre tables.
- **Catalogue** : `src/infrastructure/data/exercises.json` (192 exercices, phase 2), format `exerciseCatalogFileSchema`
  (`exerciseSchemas.ts`, testé) : en-tête de provenance (`source: { name: 'nutry', license: 'MIT' }`), puis pour chaque exercice les champs
  de `Exercise` + `images` + `videos` + `youtubeSearchUrl?` + `credit`. Contrôles : nature
  cohérente avec le schéma, muscles principaux permis, séries en durée seulement pour gainage,
  cardio, mobilité, équilibre, variantes existantes et du même schéma, médias sans doublon,
  licences et hôtes des sources de vidéos vérifiés, pose `movement` obligatoire (clés connues :
  `movementKeys.ts`), lien YouTube limité à une recherche. Muscles principaux permis par le schéma
  pour **toutes** les natures (cardio, mobilité et équilibre : aucun, leurs muscles sont
  secondaires). Chargé à la demande par `StaticExerciseCatalog` (import dynamique, validé par
  Zod à chaque chargement), validé aussi par `npm run validate-data` et par `exercises.test.ts`.

### 9. Onboarding Sport

Proposé au premier passage sur l'onglet Sport (« Envie de bouger avec Nutry ? »), jamais
imposé. Mêmes composants que l'onboarding Nourriture (une question par écran, Nutry dans une
bulle, « Continuer » sous le pouce). Textes dans `domain/training` (ADR 0010).

1. **Combien de fois par semaine ?** (1 à 6, cartes) puis les jours, préremplis
   (`DEFAULT_TRAINING_DAYS`), ajustables en pastilles.
2. **Où t'entraînes-tu ?** maison sans matériel, maison avec haltères ou élastiques, salle ;
   « Ajuster mon matériel » déplie les cases.
3. **Ton niveau ?** débutant (« je débute ou je reprends »), intermédiaire, confirmé.
4. **Ton objectif ?** forme, force, muscle, endurance.
5. **Combien de temps par séance ?** 20, 30, 45, 60 min.

Si la personne est enceinte ou allaite : une question de plus (« Où en es-tu ? » : 1er
trimestre, après, post-partum). Avant la première séance, les messages de sécurité qui
demandent un avis (grossesse, post-partum, condition de santé, 70 ans et plus) s'affichent avec
« J'ai compris » (`safetyAcknowledgedOn`).

## Plan d'implémentation par phases

Chaque phase laisse `npm run lint`, `typecheck`, `format:check`, `test:coverage` (90 % sur
domain et application) et `build` verts, et se termine par un commit. Les phases 1 et 2 sont
parallélisables ; 3 dépend de 1 et 2 ; 4 et 5 dépendent de 3 ; 6 clôt.

### Phase 0 — Conception (ce commit)

- Fichiers : cet ADR ; `src/domain/training/` (constantes, types, gabarits, `chooseSplit`,
  textes de sécurité, contrats) ; `application/ports/ExerciseCatalog.ts` ;
  `infrastructure/data/exerciseSchemas.ts`.
- Tests : `training.test.ts` (vocabulaires, gabarits, équilibres, 48 h exhaustif, textes),
  `exerciseSchemas.test.ts` (exemple de référence et refus).

### Phase 1 — Domaine (agent « domaine ») ; découpable en 1a / 1b

- 1a : `safety.ts` (`assessTrainingSafety`, `excludedTagsOf`), `cycle.ts`, `progression.ts`
  (`prescribe`), `duration.ts` (`estimateSessionMinutes`, `fitSessionToDuration`), `pain.ts`.
- 1b : `select.ts` (`isExerciseEligible`, `rankExercises`, `pickExercise`, `findAlternatives`),
  `plan.ts` (`planTrainingWeek`), `fingerprint.ts`, `session.ts` (`isSessionComplete`),
  `meals.ts` (`trainingDaysOf`), textes d'avis `TRAINING_NOTICES`, et un catalogue de test dans
  `src/domain/testing/` (~40 exercices couvrant chaque schéma × cadre).
- Tests : bornes de santé (69/70 ans, 17/18 ans, chaque étape de grossesse, cumul) ; propriété
  sur 200 profils à graine fixe : aucune étiquette exclue, 48 h respectées sur le programme
  produit, équilibres, plafond de volume, durée ≤ cible × 1,1, déterminisme ; progression
  (borne haute → charge, deux échecs → baisse, poids du corps → variante, allégée, maintien) ;
  cycle (blocs, reprise après 2 semaines) ; rotation (stable sur un bloc, accessoires
  hebdomadaires).
- Fin : contrats implémentés sous leur nom, `training.contracts.ts` réduit aux types encore
  utiles, couverture ≥ 90 %.

### Phase 2 — Données (livrée ; contenu propre de Nutry)

- Livré : `src/infrastructure/data/exercises.json` (192 exercices : 168 de force, 7 de cardio,
  13 de mobilité, 4 d'équilibre ; `provider: 'nutry'`, licence MIT, sans image ni vidéo, les
  mannequins SVG s'appuyant sur `movement`), `movementKeys.ts` (136 clés de pose),
  `StaticExerciseCatalog` (port `ExerciseCatalog`, branché dans `main.tsx` et `AppPorts.exercises`),
  `validate-data` étendu. Reste à faire plus tard : `scripts/exercises/media.ts`,
  `public/exercices/`, `docs/EXERCICES.md` (aucun média pour l'instant).
- **Adducteurs** : pas de groupe musculaire propre ; la machine à adducteurs est un exercice de
  schéma `hanche`, muscle principal `ischio-jambiers`, secondaire `fessiers` (comme le catalogue de
  test du domaine).
- Tests de données (`exercises.test.ts`) : schéma Zod ; 150 à 200 exercices, identifiants
  uniques ; `easierId` et `harderId` existants, du même schéma, niveau jamais inversé ;
  11 groupes × 3 cadres (au moins 2 exercices, dont 1 débutant) ; pour chaque schéma de
  mouvement, au moins un exercice sans matériel ni étiquette de sécurité (exigence du
  planificateur) ; un seul muscle principal par exercice ; chaque `movement` dans `MOVEMENT_KEYS`,
  chaque clé utilisée.
- Test d'intégration (`exercises.plan.test.ts`) : les propriétés de `plan.test.ts` (matrice
  partagée `domain/testing/planProperties.ts`) rejouées avec le vrai catalogue, y compris le
  déterminisme, l'absence de `catalogue-insuffisant` et la cible minimale de volume.
- **Corrections de données** faites pour que ces propriétés tiennent : 4 exercices à poids du
  corps ou à l'élastique ajoutés pour les schémas `tirage-vertical` et `extension-coude` (aucun
  n'existait sans salle ni haltères), 3 exercices bilatéraux (squat sumo, charnière de hanche au
  mur, rowing penché avec sac à dos) pour tenir les séances de 30 min d'un profil protégé ; muscles
  principaux ramenés à un seul par exercice (les autres en secondaire : les fessiers dépassaient
  le plafond de volume des débutants) ; cardio, mobilité et équilibre sans muscle principal (le
  filtre d'éligibilité les écartait) ; adducteurs réalignés sur le domaine.

### Phase 3 — Application et infrastructure (agent « application/infra »)

- Ports : `ExerciseCatalog` (déjà là), `TrainingRepository` (profil sportif, programmes),
  `SessionLogRepository`, `PainReportRepository`, `ScreenWakeLock`.
- Cas d'usage (`application/usecases/training.ts`) : `getTrainingProfile`,
  `saveTrainingProfile`, `getTrainingWeek` (charge ou génère, empreinte),
  `startSession`, `logSet`, `markExerciseDone`, `replaceExercise`, `reportPain`,
  `completeSession` (geste de la série), `getExerciseSheet`, `listExerciseCredits`,
  `getTrainingDays` ; tous les écrits sous le verrou sériel, échecs de stockage rendus en
  messages doux.
- Infrastructure : `StaticExerciseCatalog` (sépare `Exercise` et `ExerciseMedia`, construit la
  recherche YouTube par défaut), Dexie v4, `backupSchema.ts` v4 + migration 3 → 4 +
  alignement à la compilation, `UserDataStore` étendu, `NavigatorWakeLock`, PWA
  (`nutry-exercices`), CSP `media-src 'self'`. Fakes en mémoire dans `application/testing`.
- Tests : cas d'usage avec fakes (régénération par empreinte, douleur → remplacement et
  écartement, séance terminée → série), migrations Dexie, sauvegarde v3 → v4, durcissement des
  imports (bornes), `privacy.qa.test.ts` (seul hôte sortant : `www.youtube.com` en lien).

### Phase 4 — Interface (agent « UI »)

- Onglet Sport et route, onboarding Sport, pages Sport et Séance, feuille Tuto, minuteur
  (`useRestTimer`), pastilles de séries, feuille « Ça fait mal », page « Crédits exercices »,
  pictogrammes (haltère, minuteur), libellés dans `presentation/i18n/labels.ts` (test
  d'exhaustivité), marqueurs de séance dans le `DayStrip` de la Semaine.
- Tests (Testing Library) : parcours d'onboarding, cocher une série lance le minuteur (horloge
  simulée), « Fait » par exercice, tuto (crédit, lien externe `noopener noreferrer`), douleur
  (messages, remplacement), mention de prudence, accessibilité des onglets.
- Fin : écrans sans scroll de page de 360 × 640 à 1440 × 900 ; aucun texte métier dans les
  composants.

### Phase 5 — Nourriture et compagnon (agent « domaine » puis « UI »)

- `ScoreComponentKey` `sport` et fait « jour de séance » dans le scoring et
  « Pourquoi ce plat ? » (ADR 0006 complété), `GeneratePlanInput.trainingDays` ;
  `suggestActivityLevel` et sa carte dans « Moi » ; accessoires sportifs et `unlockAt`
  étendu (ADR 0012 complété), dessins SVG des accessoires.
- Tests : le bonus ne change jamais un filtre dur ni les portions ; profil protégé inchangé ;
  suggestion d'un cran au plus, refusable ; déblocage par séances cumulées, rien ne se reperd.

### Phase 6 — Bout en bout (agent « e2e »)

- `e2e/sport.spec.ts` : onboarding Sport → programme → séance (cocher, minuteur, fait,
  tuto, douleur) → fin → série de Nutry ; hors ligne après une première visite ;
  `sans-scroll.spec.ts` et `responsive.spec.ts` (axe) étendus aux écrans Sport ; `csp.spec.ts` :
  vidéo locale lue, aucune iframe, aucune requête vers un autre hôte ; captures
  (`docs/captures/sport.png`, `seance.png`) et README.

## Conséquences

- Le Sport reste facultatif : sans profil sportif, rien ne change pour la Nourriture.
- Toute nouvelle règle de sécurité s'ajoute dans `safety.constants.ts` et s'applique partout
  par le filtre d'éligibilité ; un test « aucune étiquette exclue » la protège.
- Le dépôt grossit (~10 à 15 Mo d'images et de vidéos) ; les médias restent hors précache.
- **Décisions validées par l'utilisateur** (phase 1) :
  1. une condition de santé déclarée limite à **3 séances de renforcement** par semaine
     (`MAX_STRENGTH_SESSIONS_PROTECTED`, comme les 70 ans et plus) ;
  2. les accessoires sportifs de Nutry se débloquent au **nombre cumulé de séances terminées**
     (et non par la série), dérivé des journaux (phase 5) ;
  3. pour la grossesse, l'onboarding Sport demande **l'étape** (1er trimestre, 2e/3e trimestre,
     post-partum) ; sans réponse, la règle la plus prudente s'applique (`apres-premier-trimestre`) ;
  4. **machines de salle** : `machine` rejoint le matériel (salle uniquement) ; un débutant en
     salle voit les machines guidées en tête (+4) ;
  5. le catalogue est le contenu propre de Nutry, sous licence MIT (section 2) ; `Exercise`
     porte la clé de pose `movement`.
- Toujours ouvert (valeur par défaut retenue) : le jour unique par défaut est le samedi.
- Les seuils de santé (plafonds, repos plancher de 60 s pour un débutant ou une intensité
  modérée, planchers de répétitions) restent à faire valider par un professionnel de santé.

## Complément (phase 1, domaine)

Livré dans `src/domain/training/` : `safety.ts`, `select.ts`, `cycle.ts`, `progression.ts`,
`duration.ts`, `plan.ts`, `pain.ts`, `fingerprint.ts`, `session.ts`, `meals.ts` (`trainingDaysOf`),
`volume.ts`, `notices.ts` ; catalogue de test `src/domain/testing/exercises.fixtures.ts`.
Écarts assumés avec le texte ci-dessus :

- **Raccourcissement uniforme** : le niveau de raccourcissement (retraits d'accessoires, séries à
  2, derniers blocs, repos) est le même pour toutes les séances de renforcement de la semaine
  (le plus fort nécessaire à l'une d'elles). Sans cela, poussée et tirage pouvaient se
  désaligner dans le split poussée/tirage/jambes.
- **Plafond de volume** : le planificateur resserre ce même niveau tant qu'un groupe dépasse
  `WEEKLY_VOLUME.max` (il n'est pas garanti par les gabarits seuls : trois séances corps entier
  débutant dépassaient 12 séries de fessiers).
- **Repos raccourci** (dernière étape) : repos plafonné à 45 s, ou 60 s pour un débutant ou une
  intensité modérée, quand la durée cible l'exige encore.
- **Durée de 20 min** (arbitrée en phase 2) : `minBlocks` vaut 1 pour les séances de 20 min, avec
  alternance du bloc gardé d'une séance à l'autre (`shortBlocks`, `trimOptionsFor`). Le test de
  durée n'a plus aucune tolérance de plancher : toute séance tient dans cible × 1,1. Seule
  exception conservée, **pour les 70 ans et plus** : le bloc équilibre et mobilité (obligatoire)
  s'ajoute au plancher du gabarit (30 min : 3 blocs en corps entier ; 20 min : équilibre + 1
  bloc) et la séance peut alors dépasser, de 1,3 × la cible au plus (`SENIOR_FLOOR_OVERRUN`,
  1,23 × mesuré) ; elle est indispensable tant que cet équilibre prime sur la durée.
- **Séances de 30 min ou moins** : au classement, un exercice unilatéral (durée doublée) perd
  1 point (`SHORT_SESSION_UNILATERAL_PENALTY`), pour que le plancher de blocs tienne dans la
  durée avec le vrai catalogue (objectif endurance : 15 à 20 répétitions).
- **Cible minimale de volume** : avec trois séances corps entier, elle n'est tenue que pour le
  niveau débutant (pectoraux à 50 % de la cible en intermédiaire, 40 % en confirmé).
- **Choix principal/secondaire avant les accessoires** : la rotation par bloc ne dépend pas des
  accessoires, qui changent chaque semaine.
- **Exercices assistés** (id contenant `assiste`) : progression comme au poids du corps ; la
  charge réglée est une aide, jamais augmentée (`ASSISTED_ID_PATTERN`).
- `PlannedExercise.unilateral` (durée estimée doublée), `Exercise.movement`,
  `LOAD_INCREMENT_KG.machine` (5 kg), `GUIDED_EQUIPMENT`, `GENTLE_SESSION` sont ajoutés.
- Après une douleur, la variante `easierId` est seule dispensée du filtre « sans les étiquettes de
  l'exercice douloureux ».
- La « série d'approche légère » avant le premier exercice chargé n'est pas dans le programme :
  elle se déduit côté interface (premier exercice dont `loadEquipmentOf` existe).
- Pour un exercice en durée, « Ajoute une répétition » veut dire « tiens un peu plus longtemps ».
- Contrats : `training.contracts.ts` ne garde que les types d'entrée et `SuggestActivityLevel`
  (phase 5) ; les fonctions portent leur nom en camelCase dans leur fichier.

## Complément (phase 3, application et infrastructure)

Livré :

- **Ports** (`application/ports/`) : `TrainingRepository` (profil sportif, programmes),
  `SessionLogRepository`, `PainReportRepository`, `ScreenWakeLock` ; `AppPorts` gagne `training`,
  `sessionLogs`, `painReports`, `wakeLock`. Fakes dans `application/testing` (`InMemoryTrainingRepository`,
  `InMemorySessionLogRepository`, `InMemoryPainReportRepository`, `FakeScreenWakeLock`).
- **Cas d'usage** (`application/usecases/training.ts`, `TrainingUseCases`, tous les écrits sous le
  verrou sériel, échecs de stockage ou de catalogue en `{ status: 'failed', message }`) :
  `getTrainingProfile`, `saveTrainingProfile`, `acknowledgeTrainingSafety`, `getTrainingWeek`,
  `getTrainingDays`, `getTrainingSession`, `startSession`, `logSet`, `markExerciseDone`,
  `getExerciseAlternatives`, `replaceExercise`, `reportPain`, `completeSession`, `getExerciseSheet`,
  `listExerciseCredits`, `getTrainingHistory`, `getSportRewards`, `keepScreenOn`, `releaseScreen`.
  Ajouts au-delà de la liste de la phase : `acknowledgeTrainingSafety` (« J'ai compris »),
  `getTrainingSession` (lecture sans écrire), `getExerciseAlternatives` (le choix du « Remplacer »),
  `getTrainingHistory`, `getSportRewards` et la paire `keepScreenOn` / `releaseScreen` (la
  présentation n'atteint les ports que par les cas d'usage).
- **Domain** (petits ajouts nécessaires aux cas d'usage) : `onboarding.ts` (textes et validation des
  cinq écrans + étape de grossesse, ADR 0010), `rewards.ts` (seuils des accessoires sportifs,
  nombre cumulé de séances terminées), `replace.ts` (`replaceInPlan`), `history.ts`, et
  `historyByExercise` exporté de `plan.ts`.
- **Infrastructure** : Dexie v4 (`trainingProfile`, `trainingPlans`, `sessionLogs`, `painReports`,
  sans `upgrade`), `SNAPSHOT_SCHEMA_VERSION` 4, migration d'export 3 → 4 (listes vides, pas de
  profil sportif ; les clés du Sport d'un fichier v3 sont écrasées), schémas Zod bornés alignés à
  la compilation (`Same<…>`) avec les bornes de la section 8 et les contrôles de cohérence
  (identifiants, lundis, dates, jours, statuts), `NavigatorWakeLock`, `runtimeCaching`
  `nutry-exercices` hors précache, CSP `media-src 'self'` (le test `e2e/csp.spec.ts` suit).
- **Règles retenues** : un programme enregistré est régénéré si l'empreinte change ou si un
  exercice (échauffement, principal, retour au calme) n'existe plus ou n'est plus éligible
  (douleur comprise) ; le programme est stable sinon, y compris après un remplacement (le
  nouvel exercice est écrit dans le programme et le journal, `replacedExerciseId` garde la trace).
  Terminer une séance sans aucune série cochée rend `nothing-done` et n'enregistre rien ; une
  séance terminée est le geste de la série (`recordCompanionActivity`, au mieux) ; terminer deux
  fois ne compte qu'une séance. Les saisies d'une série sont bornées comme l'import (répétitions
  0–200, secondes 0–3 600, charge 0–500 kg, 20 séries).

Écarts assumés avec le texte ci-dessus :

- **`ScoreComponentKey` `sport`** (section 8) reste à la phase 5 avec le composant de score ; le
  schéma Zod des menus l'ajoutera alors (un export v4 sans ce composant reste valide).
- **Accessoires de Nutry** : la phase 3 fournit le décompte cumulé et les seuils (`getSportRewards`,
  `SPORT_ACCESSORY_UNLOCKS`, accessoires débloqués renvoyés par `completeSession`) ; l'extension du
  catalogue du compagnon (`unlockAt` à deux formes, équipement, dessins SVG) est la phase 5.
- `ImportCounts` (résultat d'import) n'est pas étendu : l'interface actuelle ne l'affiche pas.

## Complément (phase 4, interface)

Livré dans `src/presentation` :

- **Navigation** : quatre onglets Semaine · Sport · Courses · Moi (barre en bas, rail latéral sur
  grand écran). La Semaine repère les jours de séance (`getTrainingDays`) par un petit trait sous
  le numéro du jour, sur la ligne du point « aujourd'hui » : aucune hauteur en plus (`DayStrip`,
  `mark`). Le nom accessible du jour dit « jour de séance ».
- **Onglet Sport** (`pages/SportPage.tsx`) : invitation de Nutry au premier passage (« Oui, on
  essaie », « Pas maintenant »), puis bandeau des jours (trait creux : séance prévue, plein : faite),
  carte de la séance du jour (titre, durée estimée, nombre d'exercices, muscles travaillés, aperçu à
  petits mannequins, grand bouton « Commencer la séance »), carte de repos (Nutry fait la sieste,
  « Prochaine séance »), résumé « 1 séance sur 3 » en pastilles, « Bon à savoir » pour les avis du
  planificateur. Sous-titre du cycle : « Semaine 2 sur 6 », ou « Semaine allégée, pour bien
  récupérer » / « Semaine de reprise, en douceur ». Menu « ⋯ » : Mon programme, Mes séances, Crédits
  exercices. Grand écran : texte et programme détaillé à gauche, mannequins à droite, colonne de la
  semaine.
- **Onboarding Sport** (`/sport/bienvenue`, mode concentré) : mêmes composants et même feuille de
  style que l'onboarding Nourriture (Nutry dans une bulle, une question par écran, passage
  automatique au toucher pour les choix uniques), étape de grossesse seulement si elle est posée
  (« Passer » = règle la plus prudente), puis les garde-fous et la mention de prudence avec
  « J'ai compris ». Si un garde-fou demande encore une lecture (profil changé), « Commencer » ouvre
  d'abord ce message.
- **Réglages** : `SportSettingsSheet` (depuis le menu du Sport et depuis Moi › Réglages › Sport) ;
  pour le sexe « autre », choix du corps du mannequin, retenu sur l'appareil (cas d'usage
  `exerciseBody` / `setExerciseBody`, clé `DEVICE_KEYS.exerciseBody`) ; « homme » et « femme »
  prennent le corps du profil.
- **Séance** (`/sport/seance/:weekStart/:sessionId`, sans barre d'onglets ni question du moment,
  écran maintenu allumé par `keepScreenOn` / `releaseScreen`, repris au retour au premier plan) :
  échauffement, exercices et retour au calme en étapes, progression en segments, grand mannequin
  animé (muscles surlignés), « 3 × 10–15 · repos 1 min », charge conseillée ou conseil de
  progression, pastilles de séries, saisie rapide des répétitions (ou secondes) et de la charge,
  « Valider la série », « Tout est fait », minuteur de repos automatique (`useRestTimer`, calculé
  depuis l'instant de fin : juste après une veille ; anneau, +15 s, Passer ; annonce polie au
  début et à la fin, vibration à la fin), minuteur des mouvements d'échauffement, « Voir le tuto »,
  « Remplacer » (trois remplaçants), « Ça fait mal » (confirmation, messages `douleur`, `urgence`,
  `douleur-repetee`, remplaçant). Quitter propose « Reprendre plus tard » ou « Terminer
  maintenant ». Fin : ressenti facultatif, récapitulatif, Nutry qui saute de joie, série du jour,
  accessoire gagné ou prochain accessoire, rappel d'hydratation. Grand écran : mannequin à gauche,
  détails à droite.
- **Tuto** (`TutoSheet`, plein écran, large sur ordinateur) : mannequin avec repères, pause,
  Mouvement / Départ / Arrivée, muscles principaux et en renfort, matériel, consignes numérotées,
  conseils de sécurité, variantes plus facile et plus difficile, vidéo auto-hébergée si elle existe,
  « Voir une vidéo » (recherche YouTube, nouvel onglet, `rel="noopener noreferrer"`), crédit MIT et
  mention de prudence. Le détail défile dans son `ScrollArea`.
- **Historique** (`HistorySheet`, « Mes séances ») : séances terminées et en cours, séries et
  ressenti, séances par semaine en barres (sans pourcentage), prochain accessoire de Nutry.
- **Crédits** : écran « Crédits exercices » (`/credits-exercices`, `EXERCISE_CREDITS_TEXTS`), lien
  depuis Confidentialité et depuis « Crédits photos ».
- **Textes** : libellés des identifiants du Sport (muscles, matériel, emojis, ressentis, conseils de
  progression, accessoires) dans `presentation/i18n/labels.ts`, vérifiés exhaustifs par
  `labels.test.ts` ; questions, réponses, garde-fous, avis et messages d'échec restent dans le
  domain et l'application (ADR 0010).
- **Tests** : `SessionPage.test.tsx` (séries, minuteur à horloge simulée, « Tout est fait »,
  douleur, remplacement, tuto, fin), `SportOnboardingPage.test.tsx`, `SportPage.test.tsx`,
  `useRestTimer.test.tsx` ; e2e `sport.spec.ts` (parcours complet et clavier + axe), `sans-scroll`
  (tous les écrans et feuilles du Sport, du 360 × 640 au 1440 × 900), `responsive` (axe, mannequin à
  gauche dès 1000 px), `csp`, `parcours-principal` (quatre onglets), captures `sport.png`,
  `seance.png`, `tuto.png`, `sport-ordinateur.png`, `seance-ordinateur.png`, `onboarding-sport.png`.

Écart assumé : l'aperçu des exercices et la séance montrent les poses de départ et d'arrivée côte à
côte quand `prefers-reduced-motion` est actif (comportement d'`ExerciseFigure`), sans animation.

## Complément (mannequins exacts, sécurité)

Le mannequin doit montrer l'exercice, pas celui d'un voisin qui partage sa pose. Audit des 192
exercices dans `docs/audit-mannequins.md` (64 corrigés) :

- le composant reçoit le matériel réel : `figureOf(exercise)` (`figure/exerciseFigure.ts`) donne la
  clé de pose, le matériel dessiné et la variante ; une pose ne dessine que ce matériel ;
- table d'équivalences explicite : matériel du catalogue → dessin (`CATALOGUE_DRAWING`),
  accessoires du foyer (mur, chaise, table, marche, serviette, sac à dos, bouteilles, sliders,
  coussin) déclarés par exercice (`EXERCISE_FIGURES`) ;
- même position, autre objet : `Variant.equipmentOverride` (`load`, `rig`, `grip`) ; position
  différente : pose dédiée (`library/variants.ts`, douze nouvelles clés de `movement`) ;
- test `scripts/training/figure-equipment.test.ts` : pour chaque exercice, matériel dessiné =
  matériel du catalogue + accessoires déclarés, et tout accessoire cité dans les consignes est
  dessiné ;
- abduction et adduction à la machine : de face, cuisses raccourcies, écart de 8° à 50°, boudins
  visibles côté extérieur (abduction) ou intérieur (adduction) du genou.

## Complément (phase 5, Nourriture et compagnon)

Livré :

- **Score** : composant `sport` (+1) au déjeuner et au dîner d'un jour de séance pour une recette
  avec protéine principale et au moins un quart de féculents ; fait `trainingDay`, phrase de
  « Pourquoi ce plat ? », `GeneratePlanInput.trainingDays` et `ReplaceMealInput.trainingDays`
  (ADR 0006 complété). Les tests montrent que ni un filtre dur, ni le facteur de portion, ni les
  calories (profil protégé compris) ne bougent.
- **Niveau d'activité** : `suggestActivityLevel` (le niveau suivant, d'un cran au plus), cas
  d'usage `getActivitySuggestion` / `acceptActivitySuggestion` (recalculée côté application) /
  `dismissActivitySuggestion` (réglage `activitySuggestionDismissedOn`, silence de 28 jours),
  carte refusable dans « Moi » (`ActivitySuggestionCard`) ; textes dans le domain, sans calorie
  ni dépense affichée.
- **Nutry** : accessoires bandeau, serviette, casquette, médaille (SVG), `unlockAt` à deux formes,
  onglet « Sport » de la feuille de personnalisation (ADR 0012 complété).
- Écart assumé : un menu déjà enregistré garde ses scores ; le bonus apparaît à la prochaine
  génération (« Nouveau menu ») ou aux alternatives proposées.

## Complément (lisibilité du mouvement, machines de salle, séance épurée)

Retours de l'utilisateur : « je ne vois pas trop les mouvements », « les machines doivent
ressembler à celles des grandes salles », « trop de boutons ».

- **Lisibilité** (`figure/model.ts`, `ExerciseFigure`) : cadre serré sur la boîte englobante de
  l'animation (le décor ne déborde que de 30 cm de côté et 22 cm en haut), fond de carte teinté
  (`--figure-bg`), contour fin plus foncé du corps (`--figure-outline`), membres côté caché plus
  sombres et désaturés, pose de départ en transparence derrière le mannequin animé (calque
  `data-ghost`), trajectoire de la partie qui bouge en couleur d'accent (`--figure-path`, liseré
  du fond), points sur les articulations qui travaillent (`workingJoints` : articulations des
  muscles surlignés dont l'angle varie le plus, deux au plus, les deux côtés de face), tempo
  ralenti (× 1,3) avec pause d'au moins 0,4 s au départ et à l'arrivée (`move`, `tempo: 'lent'`
  par défaut ; échauffement et cardio au rythme réel, `BRISK_MOVEMENTS`). Vue choisie pour
  l'amplitude : le développé épaules à la machine passe de face. Contrastes 3:1 vérifiés par
  `contrast.test.ts`.
- **Machines** (`library/machineKit.ts`, pièces `tube`, `tower`, `cushion`, `roller`,
  `pulley`, `handle`, `knob`, `rail`, `disc` de `equipment.ts`) : châssis en tubes carrés sombres,
  tour carénée avec pile de plaques et goupille du sélecteur, poulies et câbles, sellerie noire,
  boudins, réglages percés, disques sur les machines à charger. Machines génériques, sans modèle
  de marque, logo ni couleur de marque. `machine.*` (scene.ts) et `pulley()` délèguent au kit :
  tout le décor de salle est cohérent.
- **Séance** : un seul bouton principal selon l'état (« Valider la série », « Passer » pendant le
  repos, puis « Exercice suivant » ou « Terminer la séance ») ; actions secondaires en rangée
  discrète d'icônes à libellé court (Tuto, Remplacer, Ça fait mal : douleur en deux touchers) ;
  toucher le mannequin ouvre le tuto ; étapes par glissement ou petites flèches ; répétitions et
  charge préremplies, modifiables d'un toucher sur la valeur. « +15 s » est retiré (remis ensuite en bouton discret, voir le complément « progression et programmes »). Le Sport garde
  un seul CTA (« Prochaine séance » devient un lien discret).

## Complément (bibliothèque, séance en trois touchers, style par groupe musculaire)

Retours de l'utilisateur : « rendre la création et l'utilisation plus simples », « les séances
sont trop souvent les mêmes ».

- **Onglet Sport = menu principal à deux espaces**, sélecteur « Exercices · Ma semaine »
  (`SportSwitch`, même allure que « Menu · Courses »), adresse `/sport?vue=exercices|semaine`
  (aucune route nouvelle). Sans `vue`, l'onglet ouvre « Ma semaine » si une séance non faite est
  prévue aujourd'hui, sinon « Exercices ». La séance et sa fin ramènent à « Ma semaine ».
- **Exercices** (`LibraryView`) : silhouette de face et de dos façon mannequin (`BodyMap`, SVG,
  chaque muscle est un `role="button"` focalisable, nommé « Dos, 24 exercices », Entrée ou
  Espace), puces « Cardio » et « Mobilité » (mobilité et équilibre), recherche par nom (sans
  accents), puces de matériel et niveau mémorisés sur l'appareil (`DEVICE_KEYS.libraryFilters`,
  cas d'usage `saveLibraryFilters`). Un exercice appartient au groupe de son muscle principal
  (`libraryGroupOf`). Liste visuelle : petit mannequin, nom, niveau, matériel, « Déconseillé pour
  toi » si les garde-fous l'excluent ; toucher ouvre le tuto existant. Téléphone : silhouette, puis
  liste du muscle (retour) ; tablette et ordinateur : silhouette et liste côte à côte (l'une sur
  l'autre en portrait). Un seul bouton principal : « Créer ma séance ».
- **Puces de matériel** (`EQUIPMENT_FAMILIES`, `EQUIPMENT_BY_FAMILY`) : sans matériel (poids du
  corps, tapis), petit matériel (haltères, élastique, kettlebell, swiss ball), machines (et
  poulie), barre / banc (barre, barre EZ, bancs, barre de traction). Famille d'un exercice : la
  plus « lourde » de son matériel (`equipmentFamilyOf`). Dans la bibliothèque, les puces filtrent
  (aucune = tout). Pour le profil et la séance composée, elles disent le matériel disponible
  (« Sans matériel » exclusif, le poids du corps reste toujours possible) : `equipmentOfFamilies`,
  `familiesOfEquipment`, `settingOfFamilies` (le cadre se déduit des puces). « Ma semaine » montre
  les puces du profil : un toucher (`setTrainingEquipment`) change le matériel et le programme se
  régénère par l'empreinte.
- **Séance composée en trois touchers** (`buildCustomSession`, `custom.ts`) : 1 à 3 groupes, les
  puces (préremplies), la durée (20 / 30 / 45 / 60), « Créer ma séance ». Mêmes garde-fous que le
  programme : `isExerciseSafe` (sécurité, niveau, douleurs), matériel des puces, plancher de
  répétitions et prescription habituelle (`prescribe`), échauffement et retour au calme partagés
  avec le planificateur (`warmupAndCooldown`), au plus la moitié du plafond hebdomadaire de séries
  par groupe dans la séance, ajustement à la durée (accessoires, séries à 2, derniers exercices).
  **48 h** (`recoveringGroups`) : un groupe sollicité fortement (hors gainage, cardio, mobilité,
  équilibre) par une séance faite ou commencée à moins de deux jours, ou par une séance prévue les
  jours suivants (pas encore commencée), est laissé de côté, avec la phrase « … je les laisse
  récupérer » ; si tous les groupes choisis récupèrent, aucun exercice n'est proposé. Écart
  assumé : la séance prévue **le jour même** ne bloque pas (la séance composée peut la remplacer ;
  si elle est faite d'abord, son journal bloque). Variété : départ qui tourne avec les semaines
  actives et les séances déjà composées dans la semaine. Aperçu : retirer ou ajouter un exercice à
  la main (`exerciseIds`, chaque exercice revérifié côté domaine, 10 au plus), puis « Lancer la
  séance » ou « Ajouter à ma semaine ». La séance (`kind: 'perso'`, `id` `p1`, `p2`…, 7 par
  semaine au plus) est ajoutée **à aujourd'hui** dans le programme enregistré ; elle se joue comme
  les autres, survit à la régénération (exercices encore permis, sans contrôle de matériel puisque
  les puces du moment peuvent différer du profil) ; « Ma semaine » montre plusieurs séances d'un
  même jour en puces. `BACKUP_LIMITS.sessionsPerWeek` passe à 14. Cas d'usage :
  `getExerciseLibrary`, `previewCustomSession`, `saveCustomSession`.
- **Style de programme** (`PROGRAM_STYLES`, `TrainingProfile.style?`, `style.ts`) :
  `par-groupe` (défaut des nouveaux profils) ou `corps-entier` (profil d'avant le style : style
  absent = corps entier, rien ne change pour lui). Rotations par groupe (`MUSCLE_GROUP_SPLITS`),
  titres clairs :

  | Séances | Rotation                                                    |
  | ------- | ----------------------------------------------------------- |
  | 1       | Corps entier A                                              |
  | 2       | Haut du corps / Bas du corps                                |
  | 3       | Pecs, épaules et triceps / Dos et biceps / Jambes et abdos  |
  | 4       | Pecs et triceps / Dos et biceps / Jambes / Épaules et abdos |
  | 5       | Pecs / Dos / Jambes / Épaules et bras / Fessiers et abdos   |
  | 6       | la rotation de 3, deux fois (poussée, tirage, jambes × 2)   |

  Les gabarits de poussée et de tirage se répondent (mêmes rôles aux mêmes positions de blocs,
  `shortBlocks: [0]` partout) : l'équilibre tirage/poussée (1 à 2) et genou/hanche (0,67 à 1,5)
  tient sur la semaine à chaque niveau de raccourcissement (raccourcissement uniforme, inchangé).
  `chooseSplit(jours, plafond, style)` essaie la rotation par groupe (sous-ensembles × rotations),
  puis les splits du corps entier (`splitCandidates`) ; la rotation trouve une place sans conflit
  de 48 h pour chacun des 126 ensembles de jours (test exhaustif), y compris trois jours
  consécutifs, là où le corps entier passe une séance en douce. Plafond de volume inchangé ;
  rotation des exercices inchangée (accessoires chaque semaine, principaux à chaque bloc) et
  pénalité « déjà utilisé cette semaine » : la rotation de 6 ne répète pas les mêmes exercices.

- **Garde-fous du style** (`programStyleAdvice`) : grossesse (1er trimestre, après, ou étape
  inconnue) → corps entier seul ; post-partum, 70 ans et plus, condition de santé → corps entier
  conseillé, par groupe permis ; débutant → corps entier conseillé, non imposé. La phrase
  d'explication s'affiche sous le choix. `effectiveStyle` ramène au corps entier un style devenu
  non permis ; l'empreinte du programme inclut le style appliqué. `validateTrainingInput` (avec le
  profil) refuse un style non permis.
- **Onboarding Sport raccourci** : jours, **matériel en puces** (avec ce qu'elles recouvrent),
  niveau, **style** (conseil selon le niveau, passage au toucher), durée (+ étape de grossesse).
  L'objectif (« forme » par défaut) se règle dans « Mon programme », qui gagne les puces et le
  style.
- **Tests** : propriétés du planificateur rejouées pour les **deux styles** sur toutes les
  combinaisons (balayage des 126 ensembles de jours × niveaux, et profils santé × matériel ×
  niveaux × durées), fixtures et vrai catalogue ; `style.test.ts` (conseil, rotations, titres,
  variété), `custom.test.ts` et `exercises.custom.test.ts` (13 groupes × 15 jeux de puces × 6
  profils santé, vrai catalogue : garde-fous, matériel, niveau, durée, plafond, récupération,
  déterminisme), `library.test.ts` (cas d'usage). Écart assumé : la cible minimale de volume
  n'est pas vérifiée pour un profil protégé (70 ans et plus, condition, post-partum) qui choisit
  le style par groupe malgré le conseil (chaque groupe une fois par semaine, bloc équilibre).
- **E2E** : bibliothèque au clavier (silhouette, liste, tuto, filtre mémorisé, recherche, axe),
  création en trois touchers avec retrait et ajout, rotation par groupe et puces de « Ma
  semaine » ; `sans-scroll` inchangé et vert (petit téléphone : la liste du programme remplace les
  mannequins dans la carte du jour). Captures : `sport.png` (semaine par groupes),
  `sport-bibliotheque.png`, `sport-muscle.png`, `sport-creer.png`, `sport-creer-apercu.png`,
  `sport-bibliotheque-tablette.png`, `sport-bibliotheque-ordinateur.png`,
  `sport-semaine-ordinateur.png`, `onboarding-sport-style.png`.

## Complément (silhouette facile à toucher, moins d'informations, tuto façon recette)

Retours de l'utilisateur : « avec le corps, des fois j'ai du mal à cliquer », « des fois beaucoup
d'infos », « repense ça pour que ce soit top ».

- **Silhouette** (`BodyMap`) : un seul mannequin (volumes doux, contour fin, coudes et genoux
  marqués, ombre au sol), retournable par « Face · Dos · Liste » (petite rotation 3D, coupée en
  mouvement réduit) ; la face et le dos côte à côte seulement sur tablette en portrait (« Silhouette
  · Liste »). Chaque muscle est une grande cible : une **étiquette** reliée au muscle par un trait
  (colonnes de part et d'autre du corps, libellés courts « Abdos », « Ischios »), dont la zone de
  toucher invisible fait 104 × 54 dans un repère de 340 × 290 ; le dessin du muscle, élargi d'un
  liseré invisible de 12, se touche aussi. La silhouette ne descend jamais sous 0,85 : au moins
  44 × 44 px du 360 × 640 à l'ordinateur (mesuré par `sans-scroll`). Au survol, au focus et au
  toucher, le muscle et son étiquette se colorent et une ligne dit « Dos · 24 exercices » (en
  bulle au-dessus de la tête au téléphone) ; au téléphone, la liste s'ouvre 220 ms après le
  toucher (tout de suite en mouvement réduit ou au clavier). Muscles avec des exercices pour les
  filtres : teintés ; sans : grisés, toujours atteignables. Autre voie : « Liste », de grosses
  puces avec une petite silhouette où seul le muscle est coloré (cœur pour Cardio, feuille pour
  Mobilité). Cardio et Mobilité restent dans les coins bas de la carte. Chaque zone est un
  `role="button"` nommé « Dos, 24 exercices » (Tab, Entrée, Espace), axe sans violation sérieuse.
- **Exercices** : une seule rangée d'outils, recherche et « Filtres » (pastille du nombre de
  filtres actifs) ; la feuille « Filtres » porte le matériel (puces avec ce qu'elles recouvrent) et
  le niveau, « Tout effacer » et « Voir 192 exercices ». Liste d'un muscle : vignette de 72 px,
  nom, une seule ligne « niveau · matériel » (« Déconseillé pour toi » à la suite) ; sections
  « Sans matériel / Petit matériel / Machines / Barre / banc » quand la liste dépasse six exercices
  et mêle plusieurs matériels. Le bandeau de puces défilant (`FamilyChips`, `layout="row"`) gagne un
  fondu aux bords où il reste des puces.
- **Ma semaine** : carte du jour courte : jour, titre, « environ 28 min · 4 exercices », « Voir le
  détail », trois ou quatre vignettes (dernière case « +N »), « Commencer la séance ». Muscles
  travaillés et programme détaillé passent dans la feuille « Voir le détail ». Les puces « Mon
  matériel » quittent l'écran pour le menu « ⋯ › Mon matériel » (même effet immédiat).
- **Créer ma séance** : muscles et durée ; le matériel (déjà celui du profil) tient en une ligne
  « Matériel · Petit matériel · Changer », révélée d'un toucher.
- **Tuto, mis en page comme la fiche recette** (`TutoSheet`, feuille plein écran `cover`, titre lu
  mais non affiché) : téléphone, mannequin animé à gauche (45 %), nom, « niveau · matériel » et
  muscles à droite, puis onglets « Consignes · Conseils · Variantes » ; tablette et ordinateur,
  deux colonnes : grand mannequin (Mouvement, Départ, Arrivée), muscles et matériel à gauche ;
  consignes numérotées à cocher, conseils (et la recherche YouTube) et variantes à droite. Toucher
  une vignette (liste d'un muscle, aperçu de « Créer ma séance », aperçu de « Ma semaine ») ou le
  mannequin de la séance fait **voyager le mannequin** jusqu'en haut à gauche de la fiche, et
  retour à la fermeture : même mécanisme View Transitions que photo → recette
  (`transitions/exerciseTransition.ts`, nom `exercise-figure` posé par la classe `vt-exercise`),
  sans animation sans l'API ou en mouvement réduit. La fiche s'ouvre par-dessus l'écran : la séance
  reprend exactement où elle en était. Écart assumé : la règle « trois consignes visibles au plus »
  n'est pas appliquée, chaque exercice a quatre consignes et l'onglet « Consignes » les montre
  toutes (les conseils et variantes sont derrière leurs onglets).
- **Séance** : un seul bouton principal par état (inchangé) ; le repos ne dit plus « Respire, la
  prochaine série arrive », seulement « Ensuite : … » à la fin d'un exercice.
- **Tests** : `exerciseTransition.test.tsx` (nom passé de la vignette à la fiche, repli, délai),
  `SportPage.test.tsx` et `SessionPage.test.tsx` mis à jour ; e2e `sport.spec.ts` (silhouette
  retournable au clavier, sections, feuille « Filtres » et pastille, liste des groupes, transition
  aller-retour en mouvement normal), `sans-scroll.spec.ts` (Exercices : silhouette face et dos,
  liste des groupes, liste d'un muscle, feuilles, et cibles d'au moins 44 px sur les sept tailles).
  Captures : `sport-bibliotheque*.png`, `sport-groupes.png`, `sport-filtres.png`,
  `sport-muscle.png`, `sport-detail.png`, `tuto.png`, `tuto-ordinateur.png`, et les autres captures
  du Sport régénérées.

## Complément (progression, programmes prêts à l'emploi, séances express)

Demandes de l'utilisateur : remettre « +15 s » pendant le repos, voir sa progression exercice
par exercice (charge saisie série par série, records), suivre des programmes guidés de 4 à
6 semaines, lancer des séances courtes en un toucher.

- **Repos** : « +15 s » revient en bouton secondaire discret (fantôme, 44 px) à gauche de
  « Passer », qui reste l'action principale ; nom accessible « +15 s de repos ». Une série sans
  repos prescrit (séance express, mouvement doux) ne lance plus de minuteur et n'affiche plus
  « repos 0 s » ; « Garde la même charge » n'est plus dit d'un exercice sans charge.
- **Charge série par série** : chaque série garde les répétitions (ou secondes) et la charge
  réellement utilisées (inchangé). La charge est préremplie avec la série d'avant, sinon la
  **dernière charge utilisée sur cet exercice** (`TrainingSessionView.lastLoads`), sauf quand
  le conseil la change exprès (augmenter, alléger, semaine allégée) : la charge conseillée.
  Pas de la saisie (`LOAD_INPUT_STEP_KG`) : 0,5 kg aux barres, 1 kg aux haltères et à la
  kettlebell, 5 kg aux machines et à la poulie.
- **Record personnel** (`personalRecord`, domain) : la série validée dépasse tout ce qui a été
  fait sur l'exercice dans les AUTRES séances (charge la plus lourde, sinon répétitions, ou
  durée) ; jamais à la première fois. `logSet` le rend (`ActiveSessionView.record`) et Nutry le
  fête doucement quatre secondes (« Nouveau record ! 25 kg (avant : 22,5 kg) »), annoncé avec
  la validation de la série.
- **Courbes de progression** (`exerciseProgress.ts`, pur et testé) : un point par jour de
  séance (meilleure série du jour), les 16 derniers ; mesure selon l'exercice : charge
  maximale (exercice chargé, avec les répétitions à cette charge), répétitions (poids du
  corps) ou durée (gainage…). Chaque point garde le détail des séries, le volume (répétitions ×
  charge) et la meilleure série. Résumé en écarts absolus, **jamais de pourcentage** :
  « +2,5 kg depuis le 3 novembre », « 12 → 15 répétitions », « 30 s → 45 s de tenue »,
  « Stable à 20 kg depuis le … », « Première fois le … ». `mostPracticedExercises` classe les
  exercices (jours pratiqués, puis le plus récent).
  - Interface : `ProgressChart`, SVG maison sans librairie (attributs SVG, aucun attribut
    `style`) : dates en abscisse (écart réel), points reliés (trait de 2 px, couleur primaire),
    grille discrète aux valeurs extrêmes, dernier point plein et étiqueté. Chaque point est un
    `role="button"` (cible de 28 px, flèches gauche et droite, Entrée) qui montre le détail des
    séries du jour (« Série 1 : 12 × 20 kg · Série 2 : 10 × 22,5 kg · volume 465 kg ») ; un
    tableau caché (`visually-hidden`) donne les mêmes valeurs aux lecteurs d'écran.
    `Sparkline` (décorative) dans la liste.
  - « Mes séances » : section « Ma progression » (cinq exercices les plus pratiqués, résumé et
    mini-courbe, un toucher ouvre la courbe) ; chaque séance passée se déplie sur le détail
    de ses séries (`SessionHistoryEntry.exercises`, noms dans `TrainingHistoryView.exerciseNames`).
  - Tuto d'un exercice déjà pratiqué : onglet « Progrès » au téléphone, section « Ma
    progression » sur grand écran (`getExerciseProgress`).
- **Programmes prêts à l'emploi** (`programs.catalog.ts`, `programs.ts`) : suite de semaines ×
  séances. Chaque séance type liste des créneaux `{ exercice du catalogue, schéma, rôle }` ; les
  séances tournent d'une semaine à l'autre (A, B, A puis B, A, B) ; chaque semaine a sa dose
  (séries, répétitions, secondes tenues, cardio, repos) et un repère (« Une série de plus »).

  | Programme               | Semaines | Séances | Matériel                 | Niveau        | Doux |
  | ----------------------- | -------- | ------- | ------------------------ | ------------- | ---- |
  | Débuter en 4 semaines   | 4        | 3       | sans                     | débutant      | oui  |
  | Remise en forme 20 min  | 4        | 3       | sans                     | débutant      | non  |
  | Fessiers et jambes      | 6        | 3       | sans                     | intermédiaire | non  |
  | Dos sans douleur        | 5        | 3       | sans                     | débutant      | oui  |
  | Mobilité au quotidien   | 4        | 3       | sans                     | débutant      | oui  |
  | Haut du corps en salle  | 6        | 2       | machines, petit matériel | intermédiaire | non  |
  | Reprise après grossesse | 6        | 3       | sans                     | débutant      | oui  |
  - **Suivi** : `TrainingProfile.program` (`{ id, startedOn (lundi), confirmed? }`) ; tant
    qu'il dure, `planProgramWeek` REMPLACE `planTrainingWeek` (séances `kind: 'programme'`,
    identifiants `g<jour>`, `split: 'programme'`, cycle = semaine du programme sur sa durée).
    L'empreinte gagne `pg=<id>@<lundi>` (seulement s'il y a un programme : les empreintes
    d'avant ne bougent pas). Semaine du programme = semaines écoulées depuis le lundi de départ
    - 1. Terminé : semaine au-delà du terme, ou dernière semaine dont toutes les séances du
         programme sont faites. Au-delà du terme, le planning automatique reprend de lui-même.
         `endProgram` quitte (retour au planning automatique) ou clôt (programme terminé : il
         rejoint `completedPrograms`). Séances composées et express gardées à la régénération.
  - **Garde-fous** : chaque créneau passe par `resolveProgramSlot` (filtres durs habituels :
    schéma, matériel, niveau, étiquettes exclues, douleurs ; puis les variantes plus faciles,
    puis la meilleure alternative sûre du même schéma, muscles communs d'abord). Un programme
    peut exclure des étiquettes de plus (reprise après grossesse : impact, haute intensité,
    enroulement du buste, charge axiale). Dose : plancher de répétitions des garde-fous, repos
    plancher d'une intensité modérée, charge de la double progression (`prescribe`). Plafond
    de volume du niveau de la personne : on retire d'abord une série aux créneaux qui en ont
    plusieurs (le moins prioritaire d'abord), un créneau seulement s'ils sont tous à une
    série. Jours : ceux du profil s'ils sont aussi nombreux et respectent les 48 h, sinon les
    jours par défaut (espacés).
  - **Programmes grisés** (`programAvailability`, la raison s'affiche) : reprise après
    grossesse réservée (homme, ou grossesse en cours : « il t'attendra ») ; pendant la
    grossesse ou juste après une naissance, seuls les programmes doux ; 70 ans et plus ou
    condition de santé : rien au-dessus du niveau débutant, ni plus de séances que le plafond ;
    matériel manquant (« Il te faut : machines, petit matériel »). La reprise après grossesse
    est ouverte d'office en post-partum, **sur confirmation** sinon (interrupteur « C'est ma
    situation, et j'ai eu le feu vert »), avec le rappel bien visible : « Attends le feu vert
    de ta sage-femme ou de ton médecin, en général après la visite postnatale. » Plancher
    pelvien et transverse d'abord (rentrée de ventre à chaque séance, consigne « contracte le
    périnée en soufflant »), sans impact ni crunch.
  - **Interface** : sélecteur à trois espaces « Exercices · Programmes · Ma semaine »
    (`/sport?vue=programmes`, `&programme=<id>` ouvre une fiche ; « ⋯ › Programmes » aussi).
    Cartes avec mannequin de couverture, semaines, séances par semaine, niveau, matériel,
    « Tout en douceur », « En cours · Semaine 2 sur 4 », « Déjà terminé », raison du grisé ;
    fiche plein écran : description, repères, rappel, confirmation, « Semaine après semaine »
    (dose et repère de chaque semaine, séances de la semaine 1 avec les exercices adaptés au
    profil), « Commencer » ou « Quitter le programme ». « Ma semaine » remplace le sous-titre
    du cycle par le bandeau « Programme : Débuter en 4 semaines · Semaine 2 sur 4 », qui ouvre
    la fiche. À la fin, Nutry saute de joie (« Programme terminé ! ») et propose le programme
    suivant (`next`) ou le retour au planning.

- **Séances express** (`express.ts`) : dix séances courtes (Réveil musculaire 5 min, Pause
  bureau 7, Étirements du soir 10, Abdos et gainage 10, Cardio doux 12, Jambes express 15,
  Haut du corps express 15, Spécial dos 10, Séance devant la télé 10, Avant de courir 6), sans
  matériel, avec mannequin de couverture, durée, niveau et une ligne de description. Exercices
  du catalogue avec leurs doses, résolus comme les programmes (« Cardio doux » exclut l'impact,
  « Abdos et gainage » l'enroulement du buste) ; grisées avec leur raison : « Avant de courir »
  quand l'impact est exclu, matériel manquant, ou moins de la moitié des exercices adaptés.
  Un toucher (`startExpressSession`) ajoute la séance à aujourd'hui (`kind: 'express'`,
  `e1`, `e2`…, 7 par semaine au plus) et ouvre la séance guidée existante (garde-fous à lire
  d'abord s'il y en a) ; terminée, elle compte comme les autres pour la série, les graines et
  les accessoires de Nutry. Pas de règle des 48 h pour elles (courtes, surtout mobilité), écart
  assumé. Durée affichée : celle annoncée ; l'estimation reste à ×0,6–×1,35 (testé).
- **Persistance** : aucune nouvelle table ni version Dexie (le programme suivi vit dans le
  profil sportif, singleton existant) ; `SNAPSHOT_SCHEMA_VERSION` inchangé (champs
  facultatifs : un export d'avant reste valide). Zod : `program` (`PROGRAM_IDS`, lundi, pas
  après l'export), `completedPrograms` (200 au plus), `SESSION_KINDS` gagne `programme` et
  `express`, `SplitName` gagne `programme`, `BACKUP_LIMITS.sessionsPerWeek` passe à 21.
- **Tests** : `exerciseProgress.test.ts` (mesures, résumés, détail, volume, records, ordre),
  `programs.test.ts` (catalogue, disponibilité, résolution, jours, et propriétés : tous les
  programmes × huit profils santé × trois niveaux × chaque semaine — aucun exercice
  contre-indiqué, 48 h, volume sous le plafond, plancher de répétitions, séances non vides,
  déterminisme), `express.test.ts` (toutes les séances × profils santé × niveaux),
  `exercises.programs.test.ts` (vrai catalogue : exercices cités et schémas, programmes ×
  profils × niveaux × cadres × semaines, séances express et durées), `trainingPrograms.test.ts`
  (cas d'usage : liste, suivi, semaines, fin, garde-fous, express et série de Nutry, dernières
  charges, records, courbes, historique), `sportBackup.test.ts` (aller-retour et refus),
  `ProgressChart.test.tsx`, `SessionPage.test.tsx` (+15 s). E2E `sport-programmes.spec.ts`
  (+15 s, courbe dans Mes séances et dans le tuto, choix et suivi d'un programme, bandeau,
  quitter, séance express) ; `sans-scroll` couvre Programmes, la fiche et « Ma semaine » avec
  un programme. Captures : `programmes.png`, `programme.png`, `progression.png`,
  `seances-express.png`, `sport-programme-semaine.png`, et les captures du Sport régénérées.
