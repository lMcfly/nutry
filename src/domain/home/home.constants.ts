import type {
  AchievementId,
  DailyMissionId,
  EventMissionId,
  HomeItemId,
  HomeState,
  MissionDef,
  RoomId,
  SeedSource,
  WeeklyMissionId,
} from './home.types';

/**
 * Gains fixes et plafonds quotidiens (ADR 0016, section 2) : `seeds` par gain, `perDay` gains
 * au plus par jour local. Aucun hasard.
 */
export const SEED_RULES: Readonly<Record<SeedSource, { seeds: number; perDay: number }>> = {
  quiz: { seeds: 3, perDay: 2 },
  repas: { seeds: 3, perDay: 3 },
  'nouvelle-recette': { seeds: 5, perDay: 2 },
  courses: { seeds: 1, perDay: 5 },
  seance: { seeds: 10, perDay: 1 },
  serie: { seeds: 2, perDay: 1 },
};

/** Graines d'un succès. */
export const ACHIEVEMENT_SEEDS = 10;

/** Graines du badge d'une édition d'événement (« Noël 2026 »). */
export const EVENT_BADGE_SEEDS = 15;

/** Plafond absolu du solde et de l'XP (garde-fou de l'import). */
export const HOME_MAX_VALUE = 10_000_000;

/** XP cumulée pour atteindre chaque niveau (index 0 = niveau 1), puis +400 par niveau. */
export const LEVEL_THRESHOLDS: readonly number[] = [
  0, 40, 100, 180, 280, 400, 550, 750, 1000, 1300,
];
export const LEVEL_STEP_AFTER = 400;
export const MAX_LEVEL = 99;

/** Objets offerts à l'arrivée : le pouf (où Nutry s'assoit), des succulentes et un tapis rond. */
export const STARTER_ITEMS: readonly HomeItemId[] = ['pouf', 'succulentes', 'tapis-sauge'];

export const INITIAL_HOME_STATE: HomeState = {
  seeds: 0,
  lifetimeSeeds: 0,
  xp: 0,
  totals: { gestures: 0, quizCorrect: 0, missions: 0, recipesTried: 0 },
  owned: [],
  rooms: { salon: { 'sol-gauche': 'pouf', etagere: 'succulentes', tapis: 'tapis-sauge' } },
  achievements: [],
  seen: { seeds: 0, level: 1, achievements: 0 },
};

const geste = (gesture: MissionDef['progress'] & { kind: 'geste' }) => gesture;

/** Missions du jour : d'app (gestes) puis bien-être (déclarées). */
export const DAILY_MISSIONS: readonly (MissionDef & { id: DailyMissionId })[] = [
  {
    id: 'quiz-du-jour',
    scope: 'jour',
    title: 'Réponds au quiz',
    emoji: '💡',
    progress: geste({ kind: 'geste', gesture: 'quiz' }),
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'note-un-repas',
    scope: 'jour',
    title: 'Note un repas',
    emoji: '🍽️',
    progress: geste({ kind: 'geste', gesture: 'repas' }),
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'note-deux-repas',
    scope: 'jour',
    title: 'Note deux repas',
    emoji: '🥗',
    progress: geste({ kind: 'geste', gesture: 'repas' }),
    target: 2,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'coche-trois-articles',
    scope: 'jour',
    title: 'Coche 3 articles de courses',
    emoji: '🧺',
    progress: geste({ kind: 'geste', gesture: 'courses' }),
    target: 3,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'nouvelle-recette-du-jour',
    scope: 'jour',
    title: 'Goûte une nouvelle recette',
    emoji: '🍲',
    progress: geste({ kind: 'geste', gesture: 'nouvelle-recette' }),
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'seance-du-jour',
    scope: 'jour',
    title: 'Termine ta séance du jour',
    emoji: '🏋️',
    progress: geste({ kind: 'geste', gesture: 'seance' }),
    target: 1,
    seeds: 5,
    xp: 10,
    requires: 'jour-de-seance',
  },
  {
    id: 'mobilite',
    scope: 'jour',
    title: 'Fais 10 min de mobilité',
    emoji: '🤸',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'verre-eau',
    scope: 'jour',
    title: 'Bois un grand verre d’eau',
    emoji: '💧',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'marche',
    scope: 'jour',
    title: 'Marche 10 minutes',
    emoji: '🚶',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'respiration',
    scope: 'jour',
    title: 'Prends 3 min pour respirer',
    emoji: '🌬️',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'fruit-de-saison',
    scope: 'jour',
    title: 'Croque un fruit de saison',
    emoji: '🍐',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 5,
    xp: 10,
  },
  {
    id: 'etirements',
    scope: 'jour',
    title: 'Étire-toi 5 minutes',
    emoji: '🧘',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 5,
    xp: 10,
  },
];

export const WEEKLY_MISSIONS: readonly (MissionDef & { id: WeeklyMissionId })[] = [
  {
    id: 'cinq-quiz',
    scope: 'semaine',
    title: 'Réponds à 5 quiz',
    emoji: '💡',
    progress: geste({ kind: 'geste', gesture: 'quiz' }),
    target: 5,
    seeds: 15,
    xp: 40,
  },
  {
    id: 'sept-repas',
    scope: 'semaine',
    title: 'Note 7 repas',
    emoji: '🍽️',
    progress: geste({ kind: 'geste', gesture: 'repas' }),
    target: 7,
    seeds: 15,
    xp: 40,
  },
  {
    id: 'quinze-articles',
    scope: 'semaine',
    title: 'Coche 15 articles',
    emoji: '🧺',
    progress: geste({ kind: 'geste', gesture: 'courses' }),
    target: 15,
    seeds: 15,
    xp: 40,
  },
  {
    id: 'deux-nouvelles-recettes',
    scope: 'semaine',
    title: 'Goûte 2 nouvelles recettes',
    emoji: '🍲',
    progress: geste({ kind: 'geste', gesture: 'nouvelle-recette' }),
    target: 2,
    seeds: 15,
    xp: 40,
  },
  {
    id: 'dix-missions',
    scope: 'semaine',
    title: 'Accomplis 10 missions du jour',
    emoji: '⭐',
    progress: geste({ kind: 'geste', gesture: 'mission-jour' }),
    target: 10,
    seeds: 15,
    xp: 40,
  },
  {
    id: 'deux-seances',
    scope: 'semaine',
    title: 'Fais 2 séances',
    emoji: '🏋️',
    progress: geste({ kind: 'geste', gesture: 'seance' }),
    target: 2,
    seeds: 15,
    xp: 40,
    requires: 'sport',
  },
];

/**
 * Missions d'événement (ADR 0016, section 13) : saines, jamais culpabilisantes, valables toute
 * la durée de l'édition. Les gestes de l'app comptent d'eux-mêmes ; les autres sont déclarées.
 */
export const EVENT_MISSIONS: readonly (MissionDef & { id: EventMissionId })[] = [
  {
    id: 'recette-de-saison',
    scope: 'evenement',
    title: 'Teste une recette de saison',
    emoji: '🍲',
    progress: geste({ kind: 'geste', gesture: 'repas' }),
    target: 1,
    seeds: 10,
    xp: 20,
  },
  {
    id: 'seance-mobilite',
    scope: 'evenement',
    title: 'Fais une séance de mobilité',
    emoji: '🤸',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 10,
    xp: 20,
  },
  {
    id: 'partage-courses',
    scope: 'evenement',
    title: 'Partage ta liste de courses',
    emoji: '🧺',
    progress: { kind: 'declaree' },
    target: 1,
    seeds: 10,
    xp: 20,
  },
];

/** Succès : titre, emoji et condition en clair (ADR 0016, section 6). */
export const ACHIEVEMENTS: readonly {
  readonly id: AchievementId;
  readonly title: string;
  readonly emoji: string;
  readonly condition: string;
}[] = [
  { id: 'premier-pas', title: 'Premier pas', emoji: '👣', condition: 'Faire un premier geste' },
  {
    id: 'premiere-seance',
    title: 'Première séance',
    emoji: '🎽',
    condition: 'Terminer une séance de Sport',
  },
  { id: 'dix-seances', title: 'Dix séances', emoji: '🏅', condition: 'Terminer 10 séances' },
  { id: 'serie-3', title: 'Trois jours', emoji: '🔥', condition: 'Une série de 3 jours' },
  { id: 'serie-7', title: 'Une semaine', emoji: '📅', condition: 'Une série de 7 jours' },
  { id: 'serie-30', title: 'Un mois', emoji: '🌕', condition: 'Une série de 30 jours' },
  { id: 'gourmet-10', title: 'Curieux', emoji: '🍴', condition: 'Goûter 10 recettes' },
  { id: 'gourmet-25', title: 'Fin gourmet', emoji: '👩‍🍳', condition: 'Goûter 25 recettes' },
  { id: 'quiz-10', title: 'Bien vu', emoji: '💡', condition: '10 bonnes réponses au quiz' },
  { id: 'quiz-50', title: 'Encyclopédie', emoji: '🎓', condition: '50 bonnes réponses au quiz' },
  {
    id: 'semaine-arc-en-ciel',
    title: 'Semaine arc-en-ciel',
    emoji: '🌈',
    condition: 'Noter des repas de toutes les familles dans la semaine',
  },
  {
    id: 'premiere-mission',
    title: 'En mission',
    emoji: '⭐',
    condition: 'Accomplir une mission',
  },
  {
    id: 'trente-missions',
    title: 'Pilier de la maison',
    emoji: '🌟',
    condition: 'Accomplir 30 missions',
  },
  { id: 'premier-achat', title: 'Emménagement', emoji: '📦', condition: 'Acheter un objet' },
  { id: 'decorateur', title: 'Décorateur', emoji: '🖼️', condition: 'Avoir 10 objets' },
  { id: 'jardinier', title: 'Main verte', emoji: '🪴', condition: 'Avoir 3 plantes' },
  { id: 'niveau-3', title: 'Maison qui grandit', emoji: '🏡', condition: 'Atteindre le niveau 3' },
  {
    id: 'toutes-les-pieces',
    title: 'Toutes les pièces',
    emoji: '🗝️',
    condition: 'Ouvrir la salle de bain, la dernière pièce',
  },
];

/** Moment de la journée (heure locale de l'appareil). */
export type DayPeriod = 'matin' | 'jour' | 'soir' | 'nuit';

/**
 * Textes de la maison (ADR 0010) : tutoiement, jamais culpabilisants, jamais de poids ni de
 * calories (vérifié par les tests).
 */
export const HOME_TEXTS = {
  title: 'Chez Nutry',
  /** Ce que dit Nutry quand on le touche, à tour de rôle. */
  pets: [
    'Hihi, ça chatouille !',
    'Coucou ! Content de te voir.',
    'On décore un peu ?',
    'J’adore notre petit chez-nous.',
    'Tu as vu mes nouvelles plantes ?',
  ],
  sleeping: 'Chut… Nutry dort. Il se réveillera demain matin.',
  morning: 'Bonjour ! Prêt pour une belle journée ?',
  evening: 'C’est l’heure de se poser tranquillement.',
  refused: {
    inconnu: 'Je ne connais pas cet objet.',
    'deja-possede': 'Tu l’as déjà, il t’attend dans ta maison.',
    palier: 'Celui-ci se débloque en chemin, pas besoin de graines.',
    graines: 'Encore quelques graines et il sera à toi.',
    'piece-verrouillee': 'Cette pièce s’ouvrira bientôt.',
    emplacement: 'Il n’y a pas cet emplacement ici.',
    'non-possede': 'Cet objet n’est pas encore à toi.',
    incompatible: 'Cet objet ne va pas à cet endroit.',
    'hors-saison': 'Celui-ci reviendra avec sa saison, rien ne presse.',
  },
  missionUnknown: 'Cette mission n’est pas au programme aujourd’hui.',
  howToEarn: 'Les graines se gagnent avec tes bons gestes, sans jamais se perdre.',
} as const;

/** Cadeaux des niveaux (objets à palier « niveau »), pour l'annonce d'un niveau. */
export const ROOM_UNLOCK_TEXT: Readonly<Record<RoomId, string>> = {
  salon: 'le salon',
  cuisine: 'la cuisine',
  balcon: 'le balcon',
  'salle-de-sport': 'la salle de sport',
  chambre: 'la chambre',
  'salle-de-bain': 'la salle de bain',
};
