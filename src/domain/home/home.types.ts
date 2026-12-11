import type { IsoDate } from '../shared';

/**
 * Pièces de la maison, dans l'ordre de déblocage (ADR 0016, sections 5 et 12) : le salon et la
 * cuisine au rez-de-chaussée, la salle de sport et le balcon (une loggia) au premier, la chambre
 * et la salle de bain au second.
 */
export const ROOM_IDS = [
  'salon',
  'cuisine',
  'balcon',
  'salle-de-sport',
  'chambre',
  'salle-de-bain',
] as const;
export type RoomId = (typeof ROOM_IDS)[number];

/**
 * Emplacements d'une pièce. `murs`, `sol` et `fenetre` sont des surfaces (vide : l'aspect natif
 * de la pièce) ; les autres reçoivent un objet.
 */
export const SLOT_IDS = [
  'murs',
  'sol',
  'fenetre',
  'plafond',
  'mur',
  'etagere',
  'sol-gauche',
  'sol-droit',
  'tapis',
  'animal',
  'porte',
] as const;
export type SlotId = (typeof SLOT_IDS)[number];

/** Catégories de la boutique. */
export const ITEM_CATEGORIES = [
  'meubles',
  'plantes',
  'lumieres',
  'murs',
  'sols',
  'fenetres',
  'cuisine',
  'sport',
  'animaux',
  'tenues',
  'noel',
] as const;
export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

/** Objets de décoration (les tenues de Nutry sont des accessoires du compagnon). */
export const HOME_ITEM_IDS = [
  // Meubles
  'pouf',
  'canape',
  'fauteuil',
  'bibliotheque',
  'commode',
  'panier-dodo',
  // Plantes
  'monstera',
  'olivier',
  'cactus',
  'succulentes',
  'bonsai',
  'lavande',
  'pothos',
  // Lumières
  'suspension-rotin',
  'guirlande',
  'lampadaire',
  'lampe-champignon',
  // Murs : décoration murale
  'poster-legumes',
  'tableau-montagne',
  'horloge',
  'miroir-soleil',
  'macrame',
  'poster-agrumes',
  // Murs : papiers peints
  'papier-rayures',
  'papier-feuillage',
  'papier-pois',
  'papier-nuit',
  // Sols et tapis
  'sol-damier',
  'sol-chevrons',
  'sol-terracotta',
  'tapis-sauge',
  'tapis-berbere',
  'tapis-arc',
  'tapis-nuage',
  // Fenêtres
  'fenetre-arrondie',
  'fenetre-hublot',
  'fenetre-atelier',
  // Cuisine
  'theiere',
  'bocaux',
  'corbeille-fruits',
  'frigo-retro',
  // Sport
  'tapis-yoga',
  'halteres',
  'ballon',
  'espalier',
  'coupe',
  // Animaux
  'poisson',
  'chat-plante',
  'escargot',
  'oiseau',
  // Chambre et salle de bain (ADR 0016, section 12)
  'lit-douillet',
  'veilleuse-lune',
  'baignoire',
  'canard',
  // Édition Noël (objets limités, gardés pour toujours, section 13)
  'sapin-noel',
  'boules-noel',
  'chaussettes-noel',
  'couronne-noel',
  'lampe-flocon',
  'bonhomme-neige',
  'chocolat-chaud',
] as const;
export type HomeItemId = (typeof HOME_ITEM_IDS)[number];

/** Tenues de Nutry vendues en boutique (accessoires du compagnon, `unlockAt: boutique`). */
export const OUTFIT_IDS = [
  'chapeau-de-paille',
  'couronne-de-fleurs',
  'noeud-papillon',
  'lunettes-de-soleil',
  'pull-tricot',
  'pull-de-noel',
] as const;
export type OutfitId = (typeof OUTFIT_IDS)[number];

/** Tout ce qui s'achète ou se débloque dans la boutique. */
export type ShopItemId = HomeItemId | OutfitId;

/** Paliers : record de série, séances terminées, recettes testées, bonnes réponses, niveau. */
export type HomeUnlock =
  | { readonly kind: 'serie'; readonly days: number }
  | { readonly kind: 'seances'; readonly count: number }
  | { readonly kind: 'recettes'; readonly count: number }
  | { readonly kind: 'quiz'; readonly count: number }
  | { readonly kind: 'niveau'; readonly level: number };

/** Prix en graines OU palier, jamais les deux. */
export type HomeAcquisition =
  | { readonly kind: 'prix'; readonly seeds: number }
  | { readonly kind: 'palier'; readonly unlock: HomeUnlock };

/**
 * Événements de saison (ADR 0016, section 13) : datés, déterministes à partir du jour. Seul Noël
 * est dessiné ; les autres sont prévus (dates, structure) sans contenu.
 */
export const SEASONAL_EVENT_IDS = ['noel', 'nouvel-an', 'printemps', 'ete', 'halloween'] as const;
export type SeasonalEventId = (typeof SEASONAL_EVENT_IDS)[number];

interface ShopItemBase {
  readonly label: string;
  readonly emoji: string;
  readonly category: ItemCategory;
  readonly acquisition: HomeAcquisition;
  /** Ce que dit Nutry quand on touche l'objet (tutoiement, bienveillant). */
  readonly line: string;
  /** Objet limité : achetable seulement pendant cet événement, gardé pour toujours ensuite. */
  readonly event?: SeasonalEventId;
}

export interface HomeItem extends ShopItemBase {
  readonly kind: 'deco';
  readonly id: HomeItemId;
  /** Emplacements compatibles. */
  readonly slots: readonly SlotId[];
  /** Plante : compte pour le succès « jardinier ». */
  readonly plant?: boolean;
  /** Objet propre à certaines pièces (le lit dans la chambre, la baignoire dans la salle de bain). */
  readonly rooms?: readonly RoomId[];
}

export interface OutfitItem extends ShopItemBase {
  readonly kind: 'tenue';
  readonly id: OutfitId;
}

export type ShopItem = HomeItem | OutfitItem;

/** Agencement d'une pièce : un objet par emplacement. */
export type RoomLayout = Partial<Record<SlotId, HomeItemId>>;

/** Gestes reconnus (les mêmes que la série, ADR 0012), plus les missions déclarées. */
export const GESTURE_KINDS = [
  'quiz',
  'repas',
  'nouvelle-recette',
  'courses',
  'seance',
  'mission-jour',
] as const;
export type GestureKind = (typeof GESTURE_KINDS)[number];

/** Sources de graines plafonnées par jour (missions et succès : leurs propres règles). */
export const SEED_SOURCES = [
  'quiz',
  'repas',
  'nouvelle-recette',
  'courses',
  'seance',
  'serie',
] as const;
export type SeedSource = (typeof SEED_SOURCES)[number];

export type GestureCounts = Partial<Record<GestureKind, number>>;
export type SeedCounts = Partial<Record<SeedSource, number>>;

/** Missions : identifiants stables (dérivent les schémas Zod). */
export const DAILY_MISSION_IDS = [
  'quiz-du-jour',
  'note-un-repas',
  'note-deux-repas',
  'coche-trois-articles',
  'nouvelle-recette-du-jour',
  'seance-du-jour',
  'mobilite',
  'verre-eau',
  'marche',
  'respiration',
  'fruit-de-saison',
  'etirements',
] as const;
export type DailyMissionId = (typeof DAILY_MISSION_IDS)[number];

export const WEEKLY_MISSION_IDS = [
  'cinq-quiz',
  'sept-repas',
  'quinze-articles',
  'deux-nouvelles-recettes',
  'dix-missions',
  'deux-seances',
] as const;
export type WeeklyMissionId = (typeof WEEKLY_MISSION_IDS)[number];

/** Missions d'événement (toute la durée de l'événement). */
export const EVENT_MISSION_IDS = [
  'recette-de-saison',
  'seance-mobilite',
  'partage-courses',
] as const;
export type EventMissionId = (typeof EVENT_MISSION_IDS)[number];
export type MissionId = DailyMissionId | WeeklyMissionId | EventMissionId;

export interface MissionDef {
  readonly id: MissionId;
  readonly scope: 'jour' | 'semaine' | 'evenement';
  readonly title: string;
  readonly emoji: string;
  /** Geste compté ; `declaree` : validée par « C'est fait ». */
  readonly progress:
    { readonly kind: 'geste'; readonly gesture: GestureKind } | { readonly kind: 'declaree' };
  readonly target: number;
  readonly seeds: number;
  readonly xp: number;
  /** Ne peut être tirée que si le Sport est activé (ou un jour de séance). */
  readonly requires?: 'sport' | 'jour-de-seance';
}

/** Ce qui oriente le tirage des missions (jamais le poids, jamais l'alimentation). */
export interface MissionContext {
  readonly sportEnabled: boolean;
  readonly trainingDay: boolean;
}

/** Journal du jour : missions tirées, gestes comptés, graines déjà gagnées par source. */
export interface DayLedger {
  readonly day: IsoDate;
  readonly missions: readonly DailyMissionId[];
  readonly done: readonly DailyMissionId[];
  readonly counts: GestureCounts;
  readonly seeds: SeedCounts;
}

/** Journal de la semaine (lundi). */
export interface WeekLedger {
  readonly weekStart: IsoDate;
  readonly missions: readonly WeeklyMissionId[];
  readonly done: readonly WeeklyMissionId[];
  readonly counts: GestureCounts;
}

export const ACHIEVEMENT_IDS = [
  'premier-pas',
  'premiere-seance',
  'dix-seances',
  'serie-3',
  'serie-7',
  'serie-30',
  'gourmet-10',
  'gourmet-25',
  'quiz-10',
  'quiz-50',
  'semaine-arc-en-ciel',
  'premiere-mission',
  'trente-missions',
  'premier-achat',
  'decorateur',
  'jardinier',
  'niveau-3',
  'toutes-les-pieces',
] as const;
export type AchievementId = (typeof ACHIEVEMENT_IDS)[number];

export interface EarnedAchievement {
  readonly id: AchievementId;
  readonly on: IsoDate;
}

/** Journal d'un événement de saison (une édition : `noel` 2026). */
export interface EventLedger {
  readonly id: SeasonalEventId;
  readonly year: number;
  readonly missions: readonly EventMissionId[];
  readonly done: readonly EventMissionId[];
  readonly counts: GestureCounts;
}

/** Badge d'une édition d'événement (« Noël 2026 »), gardé pour toujours. */
export interface EventBadge {
  readonly event: SeasonalEventId;
  readonly year: number;
  readonly on: IsoDate;
}

/** Réglages du décor de saison (absent : tout est activé). */
export interface SeasonalPrefs {
  /** Neige à la fenêtre, guirlande, petit sapin. */
  readonly decor: boolean;
  /** Nutry porte le bonnet de saison chez lui. */
  readonly hat: boolean;
}

/** Compteurs cumulés tenus par la maison (le reste est dérivé des autres données). */
export interface HomeTotals {
  readonly gestures: number;
  readonly quizCorrect: number;
  readonly missions: number;
  /** Recettes distinctes notées, au dernier geste (détecte une nouvelle recette). */
  readonly recipesTried: number;
}

/** Ce qui a déjà été célébré (badge de graines, niveau, succès). */
export interface HomeSeen {
  readonly seeds: number;
  readonly level: number;
  readonly achievements: number;
}

/** État persisté de la maison de Nutry. */
export interface HomeState {
  /** Solde de graines. */
  readonly seeds: number;
  /** Graines gagnées depuis toujours (jamais diminué). */
  readonly lifetimeSeeds: number;
  readonly xp: number;
  readonly totals: HomeTotals;
  readonly day?: DayLedger;
  readonly week?: WeekLedger;
  /** Objets et tenues achetés (les paliers sont dérivés). */
  readonly owned: readonly ShopItemId[];
  readonly rooms: Partial<Record<RoomId, RoomLayout>>;
  readonly achievements: readonly EarnedAchievement[];
  readonly seen: HomeSeen;
  /** Événement de saison en cours (missions de l'édition). */
  readonly event?: EventLedger;
  /** Badges d'événements obtenus. */
  readonly badges?: readonly EventBadge[];
  readonly seasonal?: SeasonalPrefs;
}

/** Ce qu'il faut savoir pour les paliers et les succès (dérivé des autres données). */
export interface HomeProgress {
  /** Record de série (ADR 0012). */
  readonly best: number;
  readonly sessions: number;
  readonly recipesTried: number;
  readonly quizCorrect: number;
  readonly level: number;
}

/** Statistiques pour les succès. */
export interface AchievementStats extends HomeProgress {
  readonly gestures: number;
  readonly missions: number;
  readonly purchases: number;
  readonly ownedItems: number;
  readonly plants: number;
  /** Les repas notés de la semaine couvrent toutes les familles de l'équilibre. */
  readonly rainbowWeek: boolean;
}

/** Geste vu par la maison. */
export type HomeGesture =
  | { readonly kind: 'quiz'; readonly correct: boolean }
  | { readonly kind: 'repas'; readonly recipesTried: number }
  | { readonly kind: 'courses' }
  | { readonly kind: 'seance' };

export type BuyRefusal = 'inconnu' | 'deja-possede' | 'palier' | 'graines' | 'hors-saison';
export type PlaceRefusal = 'piece-verrouillee' | 'emplacement' | 'non-possede' | 'incompatible';
