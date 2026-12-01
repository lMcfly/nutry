# ADR 0016 — « Chez Nutry » : l'onglet Moi devient l'appartement de Nutry

- Statut : accepté (demande de l'utilisateur : « beaucoup plus de personnalisation pour Nutry.
  L'onglet Moi est comme un appart, ça va au-delà de la personnalisation du personnage. Gamifie le
  truc à fond. »)
- Date : 2026-11-30
- Complète : ADR 0007 (garde-fous santé), 0009 (persistance), 0010 (textes), 0012 (compagnon et
  série), 0013 (interface sans scroll), 0015 (Sport, accessoires sportifs)

## Contexte

L'onglet Moi montre Nutry en héros, sa série, puis quatre cartes de progrès (équilibre, favoris,
historique, mesure). Il est sobre mais peu engageant : rien à construire, rien à collectionner, et
la personnalisation se limite aux bulles de « Personnaliser Nutry ». L'utilisateur veut un vrai
lieu de vie, une progression lisible et une boucle de récompense, sans trahir l'esprit de l'app :
bienveillance, aucune pression sur le poids ou les calories, tout en local, sans compte, sans scroll
de page.

## Décision

### 1. La pièce

L'onglet Moi (`/moi`) devient **Chez Nutry** : une pièce illustrée en SVG, vue de face avec une
légère profondeur (murs latéraux en trapèze, sol qui s'élargit vers soi), aplats doux, ombres
portées légères, palette sauge et crème. Le dessin est **original** (aucun jeu, aucun personnage ni
objet repris) et entièrement vectoriel (CSP inchangée, rien à télécharger).

- **Nutry y vit.** Il se promène sur le sol (aller-retour lent), s'arrête, s'assoit sur le meuble du
  sol gauche s'il y en a un, et **dort la nuit** (22 h – 6 h, heure de l'appareil) : yeux fermés,
  « z », lumière tamisée. Le soir (18 h – 22 h), les luminaires s'allument. Un toucher le fait
  sauter et parler (une phrase courte, au tutoiement, tirée d'une liste fixe : `HOME_TEXTS`). Avec
  `prefers-reduced-motion`, il reste immobile au centre et seules les bulles changent.
- **Toucher un objet** déclenche une petite interaction (l'objet frétille, Nutry dit une phrase
  propre à l'objet) ; les objets de progrès ouvrent leur feuille de détail.
- **Les progrès deviennent des objets** (salon) :

  | Objet                  | Où             | Ce qu'il montre                                                     | Feuille                                      |
  | ---------------------- | -------------- | ------------------------------------------------------------------- | -------------------------------------------- |
  | Tableau « Ma semaine » | mur, à droite  | quatre rangées de pastilles (familles de l'équilibre), sans chiffre | équilibre de la semaine (jauges « 3 sur 4 ») |
  | Étagère de recettes    | mur, à droite  | un livre par favori (6 au plus), le reste en pile                   | favoris et menus passés                      |
  | Calendrier             | mur, au centre | la série en cours, en grand                                         | série, record, prochain déblocage            |
  | Coin sport             | sol, à droite  | tapis et haltères, une étoile par séance de la semaine (5 au plus)  | séances, prochain accessoire, lien Sport     |
  | Balance                | sol, à gauche  | rien (jamais de nombre dans la pièce)                               | « Ma mesure de la semaine »                  |

  La **balance n'existe que si le suivi du poids est activé** : désactivé par défaut pour les profils
  protégés (ADR 0007), elle n'y apparaît donc jamais sans un choix explicite. La mesure ne rapporte
  **aucune graine** et n'entre dans aucune mission ni aucun succès.

- **Réglages** : bouton ⚙ en haut, inchangé (mêmes feuilles). La mention médicale reste en pied
  de page.

### 2. Monnaie douce : les graines 🌱

Des graines se gagnent par les bonnes habitudes déjà reconnues par la série (ADR 0012), avec des
**plafonds quotidiens** contre le « farming ». Les gains sont fixes et affichés dans la feuille
Missions (« Comment gagner des graines ») : pas de hasard, pas de coffre, pas d'achat réel, pas de
publicité.

| Source (`SeedSource`) | Quand                                                      | Graines | Plafond / jour |
| --------------------- | ---------------------------------------------------------- | ------- | -------------- |
| `quiz`                | une réponse au quiz (nouvelle)                             | 3       | 2              |
| `repas`               | un repas noté (👍 ou 👎)                                   | 3       | 3              |
| `nouvelle-recette`    | le premier avis sur une recette jamais notée               | 5       | 2              |
| `courses`             | un article coché (décocher ne retire rien)                 | 1       | 5              |
| `seance`              | une séance de Sport terminée                               | 10      | 1              |
| `serie`               | premier geste d'un jour qui prolonge une série (≥ 2 jours) | 2       | 1              |
| missions              | mission du jour / de la semaine accomplie                  | 5 / 15  | 3 / 3          |
| succès                | un succès obtenu                                           | 10      | —              |

Les graines ne se perdent jamais (aucune taxe, aucun loyer, aucune décroissance). Noter un repas
👎 rapporte autant que 👍 : on récompense l'attention portée aux repas, jamais le fait de manger
moins.

### 3. Boutique de déco

Feuille plein écran « Boutique » : catégories (Meubles, Plantes, Lumières, Murs, Sols et tapis,
Fenêtres, Cuisine, Sport, Animaux, Tenues), aperçu en direct dans une miniature de la pièce,
achat, puis **placement en touchant un emplacement** surligné dans la pièce.

- **Catalogue v1** (`domain/home/home.catalog.ts`) : 50 objets dessinés en SVG
  (`presentation/features/home/drawings`), plus cinq tenues pour Nutry (calques de
  `Accessories.tsx`). Chaque objet a un prix en graines **ou** un palier (jamais les deux) :
  - paliers : record de série (jours), séances de Sport terminées (les quatre accessoires sportifs
    de l'ADR 0015 sont présentés dans « Tenues » avec leur palier), recettes testées (recettes
    distinctes notées), bonnes réponses au quiz, niveau de maison (cadeaux de niveau).
  - un objet à palier est obtenu automatiquement (dérivé, comme les déblocages de série) : rien ne
    se reperd, aucun champ de plus à garder cohérent.
- **Emplacements** (plus simple et plus propre au téléphone qu'un placement libre) :
  `murs` (papier peint), `sol` (revêtement), `fenetre`, `plafond`, `mur` (poster, tableau),
  `etagere`, `sol-gauche`, `sol-droit`, `tapis`, `animal`. Chaque objet déclare ses emplacements
  compatibles ; un objet n'occupe qu'un emplacement par pièce (le déplacer libère l'ancien).
  Emplacement vide : l'aspect natif de la pièce (crème et parquet au salon, carreaux en cuisine…).
- **Fenêtres** : la vue change selon la **saison** (`seasonOf`) et le moment (nuit étoilée) ; le
  balcon a son propre paysage (maisons, arbres de saison).
- **Départ** : un pouf, des succulentes et un tapis rond sont offerts et déjà posés au salon.
- **Tenues** : achetées dans la boutique, portées depuis « Personnaliser Nutry ». `Unlock` du
  compagnon gagne `{ kind: 'boutique' }` ; `equip` reçoit la liste des tenues achetées.

### 4. Missions

- **3 missions du jour** et **3 de la semaine**, choisies de façon **déterministe** à partir de la
  date (hachage FNV-1a de la date, aucun `Math.random`) et du contexte (Sport activé, jour de
  séance). Elles sont figées à la première lecture du jour (ou de la semaine) : changer de réglage
  en cours de journée ne les remplace pas.
- Du jour : une mission d'app (quiz, noter un repas, cocher des articles), une seconde (ou
  « Termine ta séance du jour » un jour de séance), une mission **bien-être déclarative** (« Fais
  10 min de mobilité », « Bois un grand verre d'eau », « Marche 10 minutes »…) validée par un bouton
  « C'est fait » : la confiance plutôt que le contrôle.
- De la semaine : « Réponds à 5 quiz », « Note 7 repas », « Coche 15 articles », « Goûte 2
  nouvelles recettes », « Accomplis 10 missions du jour », « Fais 2 séances » (Sport activé).
- La progression vient des compteurs de gestes du jour et de la semaine ; une mission accomplie
  crédite tout de suite ses graines et son XP (pas de récompense à « réclamer », donc rien à
  perdre). Barre de progression en segments, sans pourcentage (« 1 sur 3 »).
- Aucune mission ne parle de poids, de calories, de quantité ou de restriction.

### 5. Niveau de maison

- L'**XP vient des missions** (10 par mission du jour, 40 par mission de la semaine).
- Seuils cumulés : 0, 40, 100, 180, 280, 400, 550, 750, 1 000, 1 300, puis + 400 par niveau.
- Pièces : **salon** au niveau 1, **cuisine** au 2, **balcon** au 3, **salle de sport** au 4. Les
  niveaux suivants offrent un cadeau (objet à palier « niveau »). Une pièce verrouillée se voit
  dans le sélecteur avec « niveau N ».

### 6. Succès

Une vitrine de **18 succès** (`domain/home/achievements.ts`) : premier pas, première séance,
10 séances, séries de 3, 7 et 30 jours, 10 et 25 recettes testées, 10 et 50 bonnes réponses,
**semaine arc-en-ciel** (parmi les repas notés de la semaine : des légumes, des légumineuses, du
poisson et un féculent complet), première mission, 30 missions, premier achat, 10 objets,
jardinier (3 plantes), niveau 3, toutes les pièces. Ils sont évalués après chaque geste et à
l'ouverture de Chez Nutry, **mémorisés** (avec leur jour) car certains sont éphémères, et
rapportent 10 graines chacun. La vitrine montre les succès obtenus en couleur et les autres en
silhouette, avec leur condition.

### 7. Célébration

`CelebrationProvider` (déjà appelé après chaque geste) lit aussi les nouvelles de la maison
(`getHomeNews`) : un badge festif **non modal** (`role="status"`, sans capter les touchers) au-dessus
de la barre d'onglets, « Niveau 2 ! · Succès : Premier pas 👣 · +8 graines 🌱 », qui s'efface seul,
puis `acknowledgeHomeNews()`. Non modal à dessein : il n'interrompt jamais un parcours (courses,
séance, quiz). Rien ne s'affiche quand la gamification est désactivée.

### 8. Bienveillance (règles dures, testées dans le domain)

- Aucune punition : pas de perte de graines, de niveau, d'objet ni de succès. Nutry ne dépérit
  jamais ; les plantes ne fanent pas ; une série interrompue n'a aucun effet sur la maison.
- Aucun message culpabilisant (`HOME_TEXTS` est vérifié : pas de « tu n'as pas », « dommage »,
  « perdu », ni de vocabulaire de poids ou de calories).
- Pas de récompense pour la perte de poids ni pour manger moins ; la mesure ne rapporte rien.
- Profils protégés (ADR 0007) : la balance suit le suivi du poids (désactivé par défaut).
- **Désactiver la gamification** (« Apparence et suivi » → « Chez Nutry : graines, missions et
  succès ») ramène à la page Moi sobre (Nutry, série, cartes de progrès). Les compteurs continuent
  en silence : rien n'est perdu si on la réactive.

### 9. Architecture

- **Domain** `domain/home/` (pur, testé) : types et identifiants (`home.types.ts`), catalogue,
  économie et plafonds (`economy.ts`), missions (`missions.ts`), niveaux (`levels.ts`), succès
  (`achievements.ts`), inventaire et placement (`inventory.ts`), orchestration d'un geste
  (`home.ts` : `recordGesture`, `declareMission`, `syncAchievements`). Textes dans
  `home.constants.ts` (ADR 0010).
- **Application** : port `HomeRepository` (`get`, `save`) ; cas d'usage `getHome`, `getHomeNews`,
  `acknowledgeHomeNews`, `buyHomeItem`, `placeHomeItem`, `declareMission`, `setGamification`.
  Les gestes passent par `recordCompanionActivity(ports, gesture)`, **déjà appelé** dans
  `answerQuiz`, `rateMeal`, `toggleShoppingItem` (coche) et `completeSession` (séance terminée) :
  les appels gagnent seulement le type de geste. Même règle qu'ADR 0012 : sous le verrou sériel,
  au mieux (un échec de la maison n'annule jamais le geste).
- **Présentation** : `features/home/` (pièce, dessins, boutique, missions, vitrine), `MePage`
  choisit entre l'appartement et la page sobre. La présentation n'appelle que des cas d'usage.

### 10. Persistance

- **Dexie version 5** : table singleton `home: 'id'` (sans ligne : état initial).
- **`SNAPSHOT_SCHEMA_VERSION` = 5** : clé `home` ; `UserSettings` gagne `gamification?`.
  Migration 4 → 5 : `home` = état initial (une clé `home` dans un fichier v4 est ignorée).
- **Schéma Zod borné** : graines et XP ≤ 10 000 000, objets connus et uniques (≤ taille du
  catalogue), emplacements existants dans la pièce et compatibles, pièce débloquée par le niveau,
  objet placé possédé (acheté, ou palier atteint d'après le fichier lui-même), succès connus et
  uniques, compteurs bornés, jours valides et jamais après l'export, déjà-vu ≤ courant. Aligné sur
  le domain à la compilation (`Same<…>`). Export, import atomique et « Tout effacer » couvrent la
  table.

### 11. Refonte visuelle « cozy room » (2026-12-01)

- **Une vraie scène** (`geometry.ts`, `Room.tsx`) : perspective à un point de fuite, coin de
  pièce visible (mur du fond, murs latéraux, plafond, sol), plinthes, corniche, parquet dont
  les lames fuient vers le point de fuite, ombres d'angle douces et vignettage. Unités du monde
  en centimètres : les objets ont une échelle commune (plante en pot à hauteur de canapé).
- **Lumière** : rayon de soleil oblique depuis la fenêtre, tache des carreaux au sol selon le
  moment et la saison ; le soir, voile orangé et lampes allumées (halos) ; la nuit, ciel étoilé,
  clair de lune et applique près de la porte.
- **Emplacements précis** : chaque emplacement a une ancre, une échelle de perspective et un
  encombrement maximal (un test vérifie qu'aucun objet n'en sort). Décor fixe : porte en
  perspective, rideaux, prise, interrupteur, paillasson ; galerie à hauteur d'yeux (tableau de
  liège « Ma semaine » et cadre), étagère avec les livres favoris, calendrier de la série à côté
  de la porte.
- **Cadrage** : une « partie sûre » de la scène est toujours visible ; la vue s'élargit ou
  s'allonge au format de l'écran, et se prolonge sous l'interface flottante sans s'y cacher.
- **Nutry en vedette** (~20 % de la hauteur au premier plan) : respire, cligne, regarde les
  objets, va d'un coin à l'autre (devant, tapis, fenêtre, canapé, plante) en sautillant, plus
  petit au fond (perspective). Tout s'arrête avec `prefers-reduced-motion`.
- **Interface minimale** : pastilles translucides (niveau, graines), mission du jour dans une
  bulle repliable, points des pièces, dock de quatre boutons ronds. On glisse d'une pièce à
  l'autre (carrousel des repas réutilisé) ; une pièce fermée montre une porte close et son
  niveau. Ordinateur : grande pièce presque carrée et panneau compact (missions du jour,
  étagère à trophées).
- **Objets** : les 50 dessins partagent un contour commun, un dégradé de volume et une ombre
  de contact (`drawings/kit.tsx`).

## Conséquences

- Captures : `docs/captures/chez-nutry*.png` (téléphone, boutique, missions, succès, cuisine,
  balcon, salle de sport, sombre, nuit, tablette, ordinateur), via `CAPTURES=1`.
- Moi devient un écran de jeu : `e2e/sans-scroll.spec.ts` couvre l'appartement, la boutique, les
  missions et la vitrine du 360 × 640 à l'ordinateur ; `e2e/appart.spec.ts` couvre achat,
  placement, mission déclarée, désactivation et axe.
- Ajouter un objet : son identifiant dans `HOME_ITEM_IDS`, son entrée au catalogue, son dessin
  dans `drawings/` (un test vérifie la concordance) ; le schéma Zod suit.
- Les prix et plafonds se règlent dans `economy.ts` et le catalogue ; les changer n'enlève rien à
  personne (aucun solde n'est recalculé).
