import type { DayIndex } from '../mealplan';
import { daysBetween, type IsoDate } from '../shared';
import { familiesOfEquipment } from './custom';
import { heavyGroupsOf, resolveProgramSlot, type SlotContext } from './programs';
import {
  ALWAYS_AVAILABLE_EQUIPMENT,
  EXERCISE_TAGS,
  type EquipmentFamily,
  type ExerciseTag,
  type ExpressId,
  type MovementPattern,
  type TrainingLevel,
} from './training.constants';
import type {
  Exercise,
  PlannedExercise,
  PlannedSession,
  Prescription,
  TrainingProfile,
  TrainingSafety,
} from './training.types';

/**
 * Séances express (ADR 0015, complément « progression et programmes ») : courtes, thématiques,
 * lancées en un toucher. Une liste d'exercices du catalogue avec leurs doses ; mêmes garde-fous
 * que le reste (un exercice exclu est remplacé par une alternative sûre du même schéma, une
 * séance incompatible est grisée avec sa raison). Fonctions pures.
 */

export interface ExpressItem {
  readonly exerciseId: string;
  readonly pattern: MovementPattern;
  readonly sets: number;
  /** Dose si l'exercice retenu se compte en répétitions. */
  readonly reps: number;
  /** Dose si l'exercice retenu se tient (secondes). */
  readonly seconds: number;
  readonly restSeconds: number;
}

export interface ExpressSessionDef {
  readonly id: ExpressId;
  readonly title: string;
  /** Durée annoncée (minutes). */
  readonly minutes: number;
  readonly description: string;
  readonly level: TrainingLevel;
  readonly equipment: readonly EquipmentFamily[];
  /** Exercice dont le mannequin sert de couverture. */
  readonly cover: string;
  /** Étiquettes exclues en plus des garde-fous du profil (« sans saut », « sans crunch »). */
  readonly excludedTags?: readonly ExerciseTag[];
  /** Séance qui prépare à un effort avec impact (la course) : grisée si l'impact est exclu. */
  readonly needsImpact?: boolean;
  readonly items: readonly ExpressItem[];
}

const i = (
  exerciseId: string,
  pattern: MovementPattern,
  sets: number,
  reps: number,
  seconds: number,
  restSeconds = 20,
): ExpressItem => ({ exerciseId, pattern, sets, reps, seconds, restSeconds });

export const EXPRESS_SESSIONS: readonly ExpressSessionDef[] = [
  {
    id: 'reveil-musculaire',
    title: 'Réveil musculaire',
    minutes: 5,
    description: 'Mobilité douce pour bien commencer la journée.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'cercles-de-bras',
    items: [
      i('marche-sur-place', 'cardio', 1, 10, 60, 0),
      i('cercles-de-bras', 'mobilite', 1, 10, 30, 0),
      i('rotation-epaules', 'mobilite', 1, 10, 30, 0),
      i('cercles-hanches', 'mobilite', 1, 10, 30, 0),
      i('chat-vache', 'mobilite', 1, 8, 30, 0),
    ],
  },
  {
    id: 'pause-bureau',
    title: 'Pause bureau',
    minutes: 7,
    description: 'Nuque, épaules et dos, debout ou près de ta chaise.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'etirement-pectoraux-porte',
    items: [
      i('rotation-epaules', 'mobilite', 1, 10, 30, 0),
      i('cercles-de-bras', 'mobilite', 1, 10, 30, 0),
      i('wall-angels', 'poussee-verticale', 2, 10, 30),
      i('etirement-pectoraux-porte', 'mobilite', 1, 10, 40, 0),
      i('squat-chaise', 'genou', 2, 10, 30),
      i('etirement-ischio', 'mobilite', 1, 10, 30, 0),
    ],
  },
  {
    id: 'etirements-du-soir',
    title: 'Étirements du soir',
    minutes: 10,
    description: 'On relâche tout, en douceur, avant d’aller dormir.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'position-enfant',
    items: [
      i('chat-vache', 'mobilite', 1, 10, 40, 0),
      i('rotation-thoracique', 'mobilite', 1, 8, 40, 0),
      i('etirement-flechisseurs-hanche', 'mobilite', 1, 10, 40, 0),
      i('etirement-quadriceps', 'mobilite', 1, 10, 40, 0),
      i('etirement-ischio', 'mobilite', 1, 10, 40, 0),
      i('etirement-mollets', 'mobilite', 1, 10, 40, 0),
      i('cobra', 'mobilite', 1, 10, 30, 0),
      i('position-enfant', 'mobilite', 1, 10, 60, 0),
    ],
  },
  {
    id: 'abdos-gainage',
    title: 'Abdos et gainage',
    minutes: 10,
    description: 'Un centre solide, sans crunch : gainage et contrôle.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'planche-genoux',
    excludedTags: ['flexion-tronc'],
    items: [
      i('dead-bug', 'gainage', 3, 10, 30, 30),
      i('planche-genoux', 'gainage', 3, 10, 30, 30),
      i('bird-dog', 'gainage', 3, 10, 30, 30),
      i('rentree-ventre', 'gainage', 2, 10, 30, 30),
    ],
  },
  {
    id: 'cardio-doux',
    title: 'Cardio doux',
    minutes: 12,
    description: 'Du souffle sans un seul saut : voisins tranquilles.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'step-jack',
    excludedTags: ['impact', 'haute-intensite'],
    items: [
      i('marche-sur-place', 'cardio', 1, 10, 150, 0),
      i('squat-poids-du-corps', 'genou', 2, 12, 30, 20),
      i('step-jack', 'cardio', 2, 10, 60, 20),
      i('step-up', 'genou', 2, 8, 30, 20),
      i('cercles-de-bras', 'mobilite', 1, 12, 30, 0),
      i('marche-talon-pointe', 'equilibre', 1, 10, 60, 0),
    ],
  },
  {
    id: 'jambes-express',
    title: 'Jambes express',
    minutes: 15,
    description: 'Squats, fentes et ponts pour des jambes toniques.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'squat-poids-du-corps',
    items: [
      i('squat-poids-du-corps', 'genou', 3, 12, 30, 45),
      i('pont-fessier', 'hanche', 3, 12, 30, 45),
      i('fentes-arriere', 'genou', 2, 10, 30, 45),
      i('quadrupedie-extension-hanche', 'hanche', 2, 12, 30, 30),
      i('mollets-debout-poids-du-corps', 'mollets', 2, 15, 30, 30),
      i('etirement-quadriceps', 'mobilite', 1, 10, 30, 0),
    ],
  },
  {
    id: 'haut-du-corps-express',
    title: 'Haut du corps express',
    minutes: 15,
    description: 'Pompes, tirages et épaules, sans matériel.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'pompes-inclinees',
    items: [
      i('pompes-inclinees', 'poussee-horizontale', 3, 10, 30, 45),
      i('rowing-penche-sac-a-dos', 'tirage-horizontal', 3, 12, 30, 45),
      i('wall-angels', 'poussee-verticale', 2, 12, 30, 30),
      i('tirage-serviette-vertical', 'tirage-vertical', 2, 12, 30, 30),
      i('extension-triceps-mur', 'extension-coude', 2, 12, 30, 30),
      i('planche-genoux', 'gainage', 2, 10, 30, 30),
    ],
  },
  {
    id: 'special-dos',
    title: 'Spécial dos',
    minutes: 10,
    description: 'Délier, gainer et renforcer le dos, sans forcer.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'bird-dog',
    items: [
      i('chat-vache', 'mobilite', 1, 10, 40, 0),
      i('bird-dog', 'gainage', 2, 10, 30, 30),
      i('pont-fessier', 'hanche', 2, 12, 30, 30),
      i('superman-genoux', 'hanche', 2, 8, 30, 30),
      i('rotation-thoracique', 'mobilite', 1, 8, 40, 0),
      i('position-enfant', 'mobilite', 1, 10, 45, 0),
    ],
  },
  {
    id: 'devant-la-tele',
    title: 'Séance devant la télé',
    minutes: 10,
    description: 'Des mouvements simples à faire sur le tapis du salon.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'clamshell',
    items: [
      i('squat-chaise', 'genou', 2, 10, 30, 20),
      i('pont-fessier', 'hanche', 2, 12, 30, 20),
      i('clamshell', 'hanche', 2, 10, 30, 15),
      i('mollets-debout-poids-du-corps', 'mollets', 2, 12, 30, 15),
      i('abduction-hanche-allonge', 'hanche', 1, 10, 30, 15),
      i('etirement-ischio', 'mobilite', 1, 10, 30, 0),
    ],
  },
  {
    id: 'avant-de-courir',
    title: 'Avant de courir',
    minutes: 6,
    description: 'L’échauffement qui prépare chevilles, hanches et souffle.',
    level: 'debutant',
    equipment: ['sans-materiel'],
    cover: 'talons-fesses',
    needsImpact: true,
    items: [
      i('marche-sur-place', 'cardio', 1, 10, 90, 0),
      i('cercles-hanches', 'mobilite', 1, 10, 30, 0),
      i('squat-poids-du-corps', 'genou', 1, 10, 30, 0),
      i('talons-fesses', 'cardio', 2, 10, 30, 15),
      i('mollets-debout-poids-du-corps', 'mollets', 1, 15, 30, 0),
      i('etirement-mollets', 'mobilite', 1, 10, 30, 0),
    ],
  },
];

export const EXPRESS_TEXTS = {
  impact: 'Courir n’est pas conseillé pour toi en ce moment : essaie plutôt « Cardio doux ».',
  tooFew: 'Trop d’exercices de cette séance ne te conviennent pas en ce moment.',
  materiel: 'Il te manque le matériel de cette séance (« Mon matériel »).',
  tooMany: (max: number): string =>
    `Tu as déjà lancé ${max} séances express cette semaine : termine-en une avant d’en lancer une autre.`,
} as const;

export type ExpressAvailability =
  { readonly status: 'available' } | { readonly status: 'locked'; readonly message: string };

/** Repos plancher d'une séance express en intensité modérée (grossesse, condition…). */
const EXPRESS_MODERATE_MIN_REST_SECONDS = 30;

/** Séances express lancées au plus par semaine. */
export const MAX_EXPRESS_PER_WEEK = 7;

/** Séance express par identifiant. */
export function expressById(id: ExpressId): ExpressSessionDef | undefined {
  return EXPRESS_SESSIONS.find((session) => session.id === id);
}

/** Secondes d'enchaînement entre deux mouvements d'une séance express. */
const EXPRESS_TRANSITION_SECONDS = 15;
const SECONDS_PER_REP = 3.5;

/** Durée estimée d'une séance express (minutes, arrondie) : travail, repos, enchaînements. */
export function expressMinutes(items: readonly PlannedExercise[]): number {
  const seconds = items.reduce((total, item) => {
    const { sets, target, restSeconds } = item.prescription;
    const work =
      (target.measure === 'repetitions'
        ? ((target.minReps + target.maxReps) / 2) * SECONDS_PER_REP
        : (target.minSeconds + target.maxSeconds) / 2) * (item.unilateral ? 2 : 1);
    return total + EXPRESS_TRANSITION_SECONDS + sets * work + Math.max(0, sets - 1) * restSeconds;
  }, 0);
  return Math.max(1, Math.round(seconds / 60));
}

function expressPrescription(
  exercise: Exercise,
  item: ExpressItem,
  safety: TrainingSafety,
): Prescription {
  const moderate = safety.intensity === 'moderee';
  const reserve = moderate ? 3 : 2;
  if (exercise.measure === 'duree') {
    return {
      sets: exercise.pattern === 'cardio' ? Math.min(item.sets, 2) : item.sets,
      target: { measure: 'duree', minSeconds: item.seconds, maxSeconds: item.seconds },
      restSeconds: item.restSeconds,
      advice: 'maintiens',
      repsInReserve: reserve,
    };
  }
  const reps = Math.max(item.reps, exercise.kind === 'force' ? safety.minReps : 0);
  return {
    sets: item.sets,
    target: { measure: 'repetitions', minReps: reps, maxReps: reps },
    // Intensité modérée : un peu plus de repos entre deux séries (30 s au moins).
    restSeconds:
      moderate && item.restSeconds > 0
        ? Math.max(item.restSeconds, EXPRESS_MODERATE_MIN_REST_SECONDS)
        : item.restSeconds,
    advice: 'maintiens',
    repsInReserve: reserve,
  };
}

export interface ExpressContext {
  readonly training: TrainingProfile;
  readonly safety: TrainingSafety;
  readonly catalog: readonly Exercise[];
  readonly avoidedExerciseIds: readonly string[];
}

/** Exercices retenus d'une séance express pour ce profil (créneaux sans alternative : retirés). */
export function resolveExpressItems(
  def: ExpressSessionDef,
  context: ExpressContext,
): PlannedExercise[] {
  const extra = def.excludedTags ?? [];
  const slotContext: SlotContext = {
    catalog: context.catalog,
    byId: new Map(context.catalog.map((exercise) => [exercise.id, exercise])),
    level: context.training.level,
    equipment: [...new Set([...context.training.equipment, ...ALWAYS_AVAILABLE_EQUIPMENT])],
    safety: {
      ...context.safety,
      excludedTags: EXERCISE_TAGS.filter(
        (tag) => context.safety.excludedTags.includes(tag) || extra.includes(tag),
      ),
    },
    avoidedExerciseIds: context.avoidedExerciseIds,
  };
  const taken = new Set<string>();
  const items: PlannedExercise[] = [];
  def.items.forEach((item, index) => {
    const exercise = resolveProgramSlot(
      { exerciseId: item.exerciseId, pattern: item.pattern, role: 'secondaire' },
      slotContext,
      taken,
    );
    if (!exercise) return;
    taken.add(exercise.id);
    items.push({
      slotId: `e${index}`,
      exerciseId: exercise.id,
      pattern: exercise.pattern,
      role: 'secondaire',
      unilateral: exercise.unilateral,
      prescription: expressPrescription(exercise, item, context.safety),
    });
  });
  return items;
}

/** Ouverte, ou grisée avec sa raison (impact exclu, matériel, trop d'exercices retirés). */
export function expressAvailability(
  def: ExpressSessionDef,
  context: ExpressContext,
): ExpressAvailability {
  if (def.needsImpact === true && context.safety.excludedTags.includes('impact')) {
    return { status: 'locked', message: EXPRESS_TEXTS.impact };
  }
  const owned = familiesOfEquipment(context.training.equipment);
  if (def.equipment.some((family) => family !== 'sans-materiel' && !owned.includes(family))) {
    return { status: 'locked', message: EXPRESS_TEXTS.materiel };
  }
  const kept = resolveExpressItems(def, context).length;
  if (kept < Math.ceil(def.items.length / 2)) {
    return { status: 'locked', message: EXPRESS_TEXTS.tooFew };
  }
  return { status: 'available' };
}

/** La séance express du jour, prête à jouer (`kind` `express`, identifiant `e1`, `e2`…). */
export function buildExpressSession(
  def: ExpressSessionDef,
  context: ExpressContext & {
    readonly id: string;
    readonly weekStart: IsoDate;
    readonly date: IsoDate;
  },
): PlannedSession {
  const main = resolveExpressItems(def, context);
  const byId = new Map(context.catalog.map((exercise) => [exercise.id, exercise]));
  return {
    id: context.id,
    dayIndex: daysBetween(context.weekStart, context.date) as DayIndex,
    date: context.date,
    kind: 'express',
    title: def.title,
    warmup: [],
    main,
    cooldown: [],
    estimatedMinutes: expressMinutes(main),
    heavyGroups: heavyGroupsOf(main, byId),
  };
}
