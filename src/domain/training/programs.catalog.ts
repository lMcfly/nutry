import type {
  EquipmentFamily,
  ExerciseTag,
  MovementPattern,
  ProgramId,
  SessionDuration,
  SlotRole,
  TrainingLevel,
} from './training.constants';

/**
 * Catalogue des programmes prêts à l'emploi (ADR 0015, complément « progression et
 * programmes »). Contenu propre de Nutry : chaque créneau nomme un exercice du catalogue ET son
 * schéma de mouvement, pour qu'un exercice exclu par les garde-fous (ou absent) soit remplacé
 * automatiquement par une alternative sûre du même schéma (`resolveProgramSlot`).
 */

/** Un créneau d'une séance de programme. */
export interface ProgramSlot {
  readonly exerciseId: string;
  readonly pattern: MovementPattern;
  readonly role: SlotRole;
}

/** Une séance type du programme ; les séances tournent d'une semaine à l'autre (A, B, A…). */
export interface ProgramSessionDef {
  readonly title: string;
  readonly slots: readonly ProgramSlot[];
}

/** Dosage d'une semaine : la progression du programme, semaine après semaine. */
export interface ProgramWeek {
  /** Repère de la semaine, affiché dans l'aperçu (« On découvre les mouvements »). */
  readonly focus: string;
  /** Séries d'un créneau principal ou secondaire ; un accessoire en fait une de moins (1 au moins). */
  readonly sets: number;
  /** Fourchette de répétitions. */
  readonly reps: readonly [number, number];
  /** Secondes tenues (gainage, mobilité, équilibre). */
  readonly hold: readonly [number, number];
  /** Secondes de cardio doux (une série continue). */
  readonly cardio: readonly [number, number];
  readonly restSeconds: number;
}

export interface TrainingProgram {
  readonly id: ProgramId;
  readonly title: string;
  /** Une ou deux phrases. */
  readonly description: string;
  readonly sessionsPerWeek: 2 | 3;
  /** Familles de matériel nécessaires (`sans-materiel` : rien d'autre que le tapis). */
  readonly equipment: readonly EquipmentFamily[];
  readonly level: TrainingLevel;
  /** Programme doux : seul permis pendant la grossesse et juste après une naissance. */
  readonly gentle: boolean;
  /** Durée visée d'une séance (échauffement compris). */
  readonly minutes: SessionDuration;
  /** Exercice dont le mannequin sert de couverture. */
  readonly cover: string;
  readonly sessions: readonly ProgramSessionDef[];
  /** Une entrée par semaine : sa longueur est la durée du programme (4 à 8 semaines). */
  readonly progression: readonly ProgramWeek[];
  /** Programme suggéré à la fin de celui-ci. */
  readonly next: ProgramId;
  /** Réservé à l'après-naissance (post-partum) : accessible sur ce profil, ou sur confirmation. */
  readonly audience?: 'post-partum';
  /** Étiquettes exclues en plus des garde-fous du profil (pas d'impact, pas de crunch…). */
  readonly excludedTags?: readonly ExerciseTag[];
  /** Rappel bien visible sur la fiche. */
  readonly reminder?: string;
}

const s = (exerciseId: string, pattern: MovementPattern, role: SlotRole): ProgramSlot => ({
  exerciseId,
  pattern,
  role,
});

const week = (
  focus: string,
  sets: number,
  reps: readonly [number, number],
  hold: readonly [number, number],
  restSeconds: number,
  cardio: readonly [number, number] = [120, 180],
): ProgramWeek => ({ focus, sets, reps, hold, cardio, restSeconds });

/** Rappel de la reprise après grossesse (repris tel quel sur la fiche et dans l'ADR). */
export const POST_PARTUM_REMINDER =
  'Attends le feu vert de ta sage-femme ou de ton médecin, en général après la visite postnatale.';

export const TRAINING_PROGRAMS: readonly TrainingProgram[] = [
  {
    id: 'debuter-4-semaines',
    title: 'Débuter en 4 semaines',
    description:
      'Tout le corps, sans matériel, trois fois par semaine. On apprend les gestes, puis on ajoute une série et quelques répétitions.',
    sessionsPerWeek: 3,
    equipment: ['sans-materiel'],
    level: 'debutant',
    gentle: true,
    minutes: 30,
    cover: 'squat-chaise',
    sessions: [
      {
        title: 'Corps entier A',
        slots: [
          s('squat-chaise', 'genou', 'principal'),
          s('pompes-murales', 'poussee-horizontale', 'principal'),
          s('rowing-sac-a-dos', 'tirage-horizontal', 'secondaire'),
          s('pont-fessier', 'hanche', 'secondaire'),
          s('bird-dog', 'gainage', 'accessoire'),
        ],
      },
      {
        title: 'Corps entier B',
        slots: [
          s('squat-sumo', 'genou', 'principal'),
          s('pompes-inclinees', 'poussee-horizontale', 'principal'),
          s('tirage-serviette-vertical', 'tirage-vertical', 'secondaire'),
          s('charniere-hanche-mur', 'hanche', 'secondaire'),
          s('planche-genoux', 'gainage', 'accessoire'),
        ],
      },
    ],
    progression: [
      week('On découvre les gestes, sans forcer', 2, [8, 10], [15, 20], 75),
      week('Les mêmes gestes, un peu plus de répétitions', 2, [10, 12], [20, 25], 75),
      week('Une série de plus', 3, [10, 12], [20, 30], 60),
      week('On consolide, fier du chemin', 3, [12, 15], [25, 30], 60),
    ],
    next: 'remise-en-forme-20',
  },
  {
    id: 'remise-en-forme-20',
    title: 'Remise en forme 20 min',
    description:
      'Des séances courtes et complètes, un peu de cardio doux sans saut, pour retrouver du souffle et de la tonicité.',
    sessionsPerWeek: 3,
    equipment: ['sans-materiel'],
    level: 'debutant',
    gentle: false,
    minutes: 20,
    cover: 'squat-poids-du-corps',
    sessions: [
      {
        title: 'Forme A',
        slots: [
          s('marche-sur-place', 'cardio', 'secondaire'),
          s('squat-poids-du-corps', 'genou', 'principal'),
          s('pompes-inclinees', 'poussee-horizontale', 'principal'),
          s('rowing-sac-a-dos', 'tirage-horizontal', 'secondaire'),
          s('planche-genoux', 'gainage', 'accessoire'),
        ],
      },
      {
        title: 'Forme B',
        slots: [
          s('step-jack', 'cardio', 'secondaire'),
          s('step-up', 'genou', 'principal'),
          s('pompes-genoux', 'poussee-horizontale', 'principal'),
          s('tirage-serviette-vertical', 'tirage-vertical', 'secondaire'),
          s('pont-fessier', 'hanche', 'accessoire'),
        ],
      },
    ],
    progression: [
      week('On prend le rythme', 2, [10, 12], [20, 25], 45, [90, 120]),
      week('Un peu plus de souffle', 2, [12, 15], [25, 30], 40, [120, 150]),
      week('Moins de pause entre les séries', 2, [12, 15], [25, 30], 30, [120, 150]),
      week('Le plein de forme', 2, [15, 18], [30, 35], 30, [150, 180]),
    ],
    next: 'fessiers-jambes',
  },
  {
    id: 'fessiers-jambes',
    title: 'Fessiers et jambes',
    description:
      'Six semaines pour des jambes solides et des fessiers toniques, sans matériel : ponts, squats, fentes et mouvements de hanche.',
    sessionsPerWeek: 3,
    equipment: ['sans-materiel'],
    level: 'intermediaire',
    gentle: false,
    minutes: 30,
    cover: 'pont-fessier',
    sessions: [
      {
        title: 'Jambes A',
        slots: [
          s('squat-poids-du-corps', 'genou', 'principal'),
          s('pont-fessier', 'hanche', 'principal'),
          s('fentes-arriere', 'genou', 'secondaire'),
          s('abduction-hanche-allonge', 'hanche', 'accessoire'),
          s('mollets-debout-poids-du-corps', 'mollets', 'accessoire'),
        ],
      },
      {
        title: 'Jambes B',
        slots: [
          s('squat-sumo', 'genou', 'principal'),
          s('pont-fessier-unilateral', 'hanche', 'principal'),
          s('step-up', 'genou', 'secondaire'),
          s('quadrupedie-extension-hanche', 'hanche', 'accessoire'),
          s('planche-genoux', 'gainage', 'accessoire'),
        ],
      },
      {
        title: 'Jambes C',
        slots: [
          s('fentes-avant', 'genou', 'principal'),
          s('souleve-de-terre-roumain-une-jambe', 'hanche', 'principal'),
          s('squat-chaise', 'genou', 'secondaire'),
          s('clamshell', 'hanche', 'accessoire'),
          s('bird-dog', 'gainage', 'accessoire'),
        ],
      },
    ],
    progression: [
      week('On place les hanches et les genoux', 2, [10, 12], [20, 25], 60),
      week('Trois séries', 3, [10, 12], [25, 30], 60),
      week('Plus de répétitions', 3, [12, 15], [25, 30], 60),
      week('Semaine plus légère pour récupérer', 2, [12, 15], [25, 30], 60),
      week('On repart plus fort', 3, [12, 15], [30, 35], 60),
      week('La dernière ligne droite', 3, [15, 18], [30, 40], 60),
    ],
    next: 'mobilite-quotidien',
  },
  {
    id: 'dos-sans-douleur',
    title: 'Dos sans douleur',
    description:
      'Mobilité, gainage et renforcement doux du dos, en vingt minutes. Pour un dos plus souple et mieux soutenu au quotidien.',
    sessionsPerWeek: 3,
    equipment: ['sans-materiel'],
    level: 'debutant',
    gentle: true,
    minutes: 20,
    cover: 'bird-dog',
    sessions: [
      {
        title: 'Dos souple',
        slots: [
          s('chat-vache', 'mobilite', 'secondaire'),
          s('bird-dog', 'gainage', 'principal'),
          s('pont-fessier', 'hanche', 'principal'),
          s('wall-angels', 'poussee-verticale', 'secondaire'),
          s('position-enfant', 'mobilite', 'accessoire'),
        ],
      },
      {
        title: 'Dos solide',
        slots: [
          s('rotation-thoracique', 'mobilite', 'secondaire'),
          s('dead-bug', 'gainage', 'principal'),
          s('charniere-hanche-mur', 'hanche', 'principal'),
          s('superman-genoux', 'hanche', 'secondaire'),
          s('etirement-ischio', 'mobilite', 'accessoire'),
        ],
      },
    ],
    progression: [
      week('Bouger sans forcer', 2, [8, 10], [15, 20], 45),
      week('Un peu plus longtemps', 2, [10, 12], [20, 25], 45),
      week('Une série de plus', 3, [10, 12], [20, 25], 45),
      week('Le gainage s’installe', 3, [10, 12], [25, 30], 45),
      week('Un dos plus sûr de lui', 3, [12, 15], [25, 35], 45),
    ],
    next: 'mobilite-quotidien',
  },
  {
    id: 'mobilite-quotidien',
    title: 'Mobilité au quotidien',
    description:
      'Une vingtaine de minutes de mouvements doux pour délier les épaules, les hanches et le dos. Idéal pour compléter les autres séances.',
    sessionsPerWeek: 3,
    equipment: ['sans-materiel'],
    level: 'debutant',
    gentle: true,
    minutes: 20,
    cover: 'chat-vache',
    sessions: [
      {
        title: 'Épaules et hanches',
        slots: [
          s('cercles-de-bras', 'mobilite', 'secondaire'),
          s('rotation-epaules', 'mobilite', 'secondaire'),
          s('cercles-hanches', 'mobilite', 'secondaire'),
          s('chat-vache', 'mobilite', 'principal'),
          s('etirement-pectoraux-porte', 'mobilite', 'secondaire'),
          s('etirement-ischio', 'mobilite', 'accessoire'),
        ],
      },
      {
        title: 'Dos et jambes',
        slots: [
          s('rotation-thoracique', 'mobilite', 'principal'),
          s('etirement-flechisseurs-hanche', 'mobilite', 'secondaire'),
          s('etirement-quadriceps', 'mobilite', 'secondaire'),
          s('etirement-mollets', 'mobilite', 'secondaire'),
          s('marche-talon-pointe', 'equilibre', 'secondaire'),
          s('position-enfant', 'mobilite', 'accessoire'),
        ],
      },
    ],
    progression: [
      week('On découvre chaque mouvement', 2, [6, 8], [20, 25], 15),
      week('Un peu plus d’amplitude', 2, [8, 10], [25, 30], 15),
      week('On tient plus longtemps', 2, [8, 10], [30, 35], 15),
      week('La souplesse au quotidien', 2, [10, 12], [30, 40], 15),
    ],
    next: 'dos-sans-douleur',
  },
  {
    id: 'haut-du-corps-salle',
    title: 'Haut du corps en salle',
    description:
      'Pectoraux, dos, épaules et bras aux machines et aux haltères, deux fois par semaine, avec une progression de charge simple.',
    sessionsPerWeek: 2,
    equipment: ['machines', 'petit-materiel'],
    level: 'intermediaire',
    gentle: false,
    minutes: 45,
    cover: 'developpe-pectoraux-machine',
    sessions: [
      {
        title: 'Haut du corps A',
        slots: [
          s('developpe-pectoraux-machine', 'poussee-horizontale', 'principal'),
          s('tirage-vertical-poulie-haute', 'tirage-vertical', 'principal'),
          s('developpe-epaules-machine', 'poussee-verticale', 'secondaire'),
          s('rowing-machine-assis', 'tirage-horizontal', 'secondaire'),
          s('curl-halteres', 'flexion-coude', 'accessoire'),
          s('extension-triceps-poulie-corde', 'extension-coude', 'accessoire'),
        ],
      },
      {
        title: 'Haut du corps B',
        slots: [
          s('developpe-incline-halteres', 'poussee-horizontale', 'principal'),
          s('tirage-poulie-basse', 'tirage-horizontal', 'principal'),
          s('elevations-laterales-halteres', 'poussee-verticale', 'secondaire'),
          s('tirage-vertical-machine', 'tirage-vertical', 'secondaire'),
          s('curl-marteau', 'flexion-coude', 'accessoire'),
          s('extension-triceps-poulie-barre', 'extension-coude', 'accessoire'),
        ],
      },
    ],
    progression: [
      week('Trouve tes charges', 3, [10, 12], [30, 40], 75),
      week('Mêmes charges, plus propre', 3, [10, 12], [30, 40], 75),
      week('Un peu plus lourd', 3, [8, 12], [30, 40], 90),
      week('Semaine plus légère pour récupérer', 2, [10, 12], [30, 40], 75),
      week('On pousse la charge', 3, [8, 10], [30, 40], 90),
      week('Bilan : tes meilleures séries', 3, [6, 10], [30, 40], 90),
    ],
    next: 'fessiers-jambes',
  },
  {
    id: 'reprise-post-partum',
    title: 'Reprise après grossesse',
    description:
      'Respiration, périnée et transverse d’abord, puis le corps entier, en douceur. Sans impact ni crunch. Contracte le périnée en soufflant, à chaque effort.',
    sessionsPerWeek: 3,
    equipment: ['sans-materiel'],
    level: 'debutant',
    gentle: true,
    minutes: 20,
    cover: 'rentree-ventre',
    audience: 'post-partum',
    excludedTags: ['impact', 'haute-intensite', 'flexion-tronc', 'charge-axiale'],
    reminder: POST_PARTUM_REMINDER,
    sessions: [
      {
        title: 'Centre et bassin',
        slots: [
          s('rentree-ventre', 'gainage', 'principal'),
          s('pont-fessier', 'hanche', 'principal'),
          s('bird-dog', 'gainage', 'secondaire'),
          s('squat-chaise', 'genou', 'secondaire'),
          s('clamshell', 'hanche', 'accessoire'),
          s('chat-vache', 'mobilite', 'accessoire'),
        ],
      },
      {
        title: 'Centre et haut du corps',
        slots: [
          s('rentree-ventre', 'gainage', 'principal'),
          s('dead-bug', 'gainage', 'secondaire'),
          s('pompes-murales', 'poussee-horizontale', 'secondaire'),
          s('rowing-sac-a-dos', 'tirage-horizontal', 'secondaire'),
          s('cercles-hanches', 'mobilite', 'accessoire'),
        ],
      },
    ],
    progression: [
      week('Respirer, sentir le périnée et le transverse', 2, [6, 8], [10, 15], 60),
      week('Les mêmes gestes, un peu plus longtemps', 2, [8, 10], [15, 20], 60),
      week('Le bassin se renforce', 2, [10, 12], [15, 20], 60),
      week('Une série de plus', 3, [10, 12], [20, 25], 60),
      week('Le centre tient mieux', 3, [10, 12], [20, 30], 60),
      week('Prête pour la suite, en douceur', 3, [12, 15], [25, 30], 60),
    ],
    next: 'debuter-4-semaines',
  },
];
