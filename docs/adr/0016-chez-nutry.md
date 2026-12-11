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
- Pièces : **salon** au niveau 1, **cuisine** au 2, **balcon** au 3, **salle de sport** au 4,
  **chambre** au 6, **salle de bain** au 8 (section 12). Les niveaux suivants offrent un cadeau
  (objet à palier « niveau »). Une pièce verrouillée se voit sur le plan, estompée, avec
  « Niveau N ».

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
  bulle repliable, dock de quatre boutons ronds (les points des pièces sont remplacés par le
  bouton « Plan » et son mini-plan, section 12). On glisse d'une pièce à
  l'autre (carrousel des repas réutilisé) ; une pièce fermée montre une porte close et son
  niveau. Ordinateur : grande pièce presque carrée et panneau compact (missions du jour,
  étagère à trophées).
- **Objets** : les 50 dessins partagent un contour commun, un dégradé de volume et une ombre
  de contact (`drawings/kit.tsx`).

### 12. L'appartement en plan : toutes les pièces, on entre case par case (2026-12-09)

Demande : « que Chez Nutry soit un appartement avec toutes les salles visibles mais pas
accessibles, et tu rentres case par case ».

- **Vue d'ensemble** (`ApartmentPlan.tsx`, `plan.ts`) : le point d'entrée de l'onglet Moi est la
  maison **en coupe de maison de poupée** : trois niveaux, deux pièces par niveau de part et
  d'autre d'une cage d'escalier (volées en lacet, portes de palier, porte d'entrée sous
  l'escalier), toit à deux pentes avec œil-de-bœuf et cheminée, jardin. Rez-de-chaussée : salon
  et cuisine ; premier : salle de sport et balcon (une loggia : le paysage derrière) ; second :
  chambre et salle de bain. La coupe est dessinée en pixels de l'écran (`planLayout`) : rien ne
  se déforme, les cases gardent des proportions de 0,95 à 1,75 et au moins 44 px (testé).
- **Cases** : une pièce ouverte montre sa **miniature réelle**, le même composant `Room` que la
  pièce plein écran, cadré sur le mur du fond et le sol (`cellView`) : mêmes objets, mêmes
  couleurs, même lumière (jour, soir, nuit, thème sombre) et même décor de saison. Nutry est
  dans la dernière pièce visitée (mémorisée dans le navigateur seulement : simple confort). Une
  pièce fermée est estompée (grisée, voile hachuré), avec un cadenas et « Niveau N » ; la
  toucher affiche une bulle non modale (« Chambre : s'ouvre au niveau 6 (encore 2 niveaux). Les
  missions font monter la maison. ») sans y entrer.
- **Accessibilité** : chaque case est un bouton nommé (« Salon, entrer », « Chambre,
  verrouillée, niveau 6 »), dans une liste « Pièces de l'appartement » ; Tab puis Entrée pour
  entrer ; au retour, le focus revient sur la case de la pièce quittée.
- **Entrer** : la case grandit jusqu'à couvrir l'écran (Web Animations, 520 ms, sur un seul
  élément transformé), puis la pièce prend le relais en fondu (même dessin : le raccord ne se
  voit pas). **Sortir** : bouton « Plan » (avec un mini-plan qui montre la pièce où l'on est), le
  retour du navigateur (la pièce est dans l'adresse : `#/moi?piece=salon`), Échap ou un
  pincement à deux doigts ; la case repart de plein écran vers sa place. On passe à la pièce
  voisine en glissant (carrousel des pièces ouvertes seulement). `prefers-reduced-motion` :
  changement immédiat, sans zoom.
- **Toujours accessibles sur le plan** : niveau, graines, pastille de l'événement en cours,
  dock (boutique, missions, succès, Nutry). Ordinateur : le plan est grand, on entre en un clic,
  le panneau garde les missions du jour et celles de l'édition en cours.
- **Domaine** : `ROOM_IDS` gagne `chambre` (niveau 6) et `salle-de-bain` (niveau 8) ; l'économie
  ne change pas (~330 XP par semaine de missions : la chambre vers la 2ᵉ semaine, la salle de
  bain vers la 3ᵉ). Nouvel emplacement `porte` (couronne) dans les pièces intérieures. Objets
  propres aux pièces (`rooms` sur l'objet, vérifié au placement) : **lit douillet** (cadeau du
  niveau 6, chambre) et **baignoire à pieds** (cadeau du niveau 8, salle de bain), posés
  d'office à l'ouverture si la pièce n'a jamais été touchée (`furnishOpenedRooms`) ; **veilleuse
  lune** (30) et **canard de bain** (15). Décor fixe : table de chevet et lampe (chambre),
  faïence, lavabo et miroir (salle de bain). Le succès « Toutes les pièces » suit la dernière
  pièce (niveau 8 ; un succès déjà obtenu reste acquis).

### 13. Événements de saison, Noël d'abord (2026-12-09)

- **Domaine** (`domain/home/events.ts`, pur) : `activeEvent(jour)` rend l'édition en cours
  (identifiant, année, début, fin, jours restants) d'après la date seule, sans horloge.
  `SEASONAL_EVENTS` déclare **Noël (1er – 31 décembre)**, et prévoit **Nouvel An** (1er – 7
  janvier), **printemps** (20 mars – 20 avril), **été** (21 juin – 31 juillet) et **Halloween**
  (20 – 31 octobre), marqués `ready: false` : dates et structure seulement, ils ne s'activent
  pas tant que leur contenu n'est pas dessiné. Les fenêtres ne se chevauchent pas (testé).
- **Décor saisonnier automatique** pendant l'édition : neige à la fenêtre (flocons, congère,
  givre), guirlande lumineuse le long de la corniche (allumée le soir), petit sapin au salon
  (s'efface si un sapin est posé), neige et couronnes sur la maison du plan, et le **bonnet de
  Noël** de Nutry (il remplace son chapeau, chez lui seulement : prop `headwear` de `Nutry`).
  Décor et bonnet se désactivent séparément (`setSeasonalDecor`, feuille de l'édition).
- **Objets limités** (catégorie « Édition Noël », étiquette et compte à rebours doux « Encore
  23 jours », jamais de minuterie ni d'alerte) : sapin (60), boules (25), chaussettes au mur
  (30), couronne de porte (35), lampe flocon (30), bonhomme de neige (45), chocolat chaud (15) et
  le **pull de Noël** de Nutry (50, tenue). `buy` refuse un objet limité hors de son édition
  (« Celui-ci reviendra avec sa saison, rien ne presse. ») ; un objet acheté est **gardé pour
  toujours** et reste plaçable toute l'année (la catégorie reste visible si l'on en possède).
- **Missions de l'édition** (trois au plus, tirées de façon déterministe de l'événement et de
  l'année ; pour Noël, les trois) : « Teste une recette de saison » (un repas noté), « Fais une
  séance de mobilité » et « Partage ta liste de courses » (déclarées, « C'est fait »). 10
  graines et 20 XP chacune ; journal propre à l'édition (`event`), remis à zéro à l'édition
  suivante.
- **Badge** « Noël 2026 » : toutes les missions de l'édition accomplies, 15 graines, gardé pour
  toujours (`badges`), affiché en tête de la vitrine des succès.
- **Persistance** : `HomeState` gagne trois champs **facultatifs** (`event`, `badges`,
  `seasonal`) et les nouveaux identifiants s'ajoutent aux vocabulaires fermés ; le schéma Zod
  les borne (édition connue, missions uniques et faites parmi celles du programme, badges
  uniques et datés au plus tard à l'export). Ajout strictement compatible : `SNAPSHOT_SCHEMA_VERSION`
  reste 5, sans migration (un export v5 antérieur reste valide tel quel) ; la table Dexie ne
  change pas.

## Conséquences

- Captures : `docs/captures/chez-nutry*.png` (plan de jour, de nuit, sombre, 360 × 640,
  tablette, ordinateur ; pièce fermée touchée ; salon, cuisine, balcon, salle de sport, chambre ;
  boutique et Édition Noël ; feuille de l'édition ; entrée en quatre images
  `chez-nutry-entree-1…4`), via `CAPTURES=1`.
- Moi devient un écran de jeu : `e2e/sans-scroll.spec.ts` couvre l'appartement, la boutique, les
  missions et la vitrine du 360 × 640 à l'ordinateur ; `e2e/appart.spec.ts` couvre le plan (cases
  nommées, pièce fermée, clavier), plan → entrer → ressortir (bouton, retour, Échap, glissé),
  achat, placement, mission déclarée, désactivation, axe (plan et pièce, clair et sombre) et
  Noël avec une horloge simulée (`page.clock`).
- Ajouter un objet : son identifiant dans `HOME_ITEM_IDS`, son entrée au catalogue, son dessin
  dans `drawings/` (un test vérifie la concordance) ; le schéma Zod suit.
- Les prix et plafonds se règlent dans `economy.ts` et le catalogue ; les changer n'enlève rien à
  personne (aucun solde n'est recalculé).
