import { daysBetween, type IsoDate } from '../shared';
import type { DayIndex } from '../mealplan';
import { estimateSessionMinutes } from './duration';
import { gentlePrescription, warmupAndCooldown } from './plan';
import { prescribe } from './progression';
import { hasEquipment, isExerciseSafe } from './select';
import {
  ALWAYS_AVAILABLE_EQUIPMENT,
  CUSTOM_SESSION_RULES,
  EQUIPMENT,
  EQUIPMENT_BY_FAMILY,
  EQUIPMENT_FAMILIES,
  GUIDED_EQUIPMENT,
  GUIDED_EQUIPMENT_BONUS,
  LIBRARY_GROUPS,
  MIN_RECOVERY_DAYS,
  MIN_SETS_WHEN_TRIMMED,
  MUSCLE_GROUPS,
  PATTERN_PRIMARY_GROUPS,
  RECOVERY_EXEMPT_PATTERNS,
  ROTATION_POOL,
  SESSION_DURATIONS,
  TIMING,
  UNILATERAL_PENALTY_MAX_MINUTES,
  WEEKLY_VOLUME,
  type Equipment,
  type EquipmentFamily,
  type EquipmentSetting,
  type LibraryGroup,
  type MuscleGroup,
  type SessionDuration,
  type SlotRole,
} from './training.constants';
import type { ExerciseHistoryEntry } from './training.contracts';
import type {
  CycleInfo,
  Exercise,
  PlannedExercise,
  PlannedSession,
  SessionLog,
  TrainingProfile,
  TrainingSafety,
} from './training.types';

/**
 * Bibliothèque et séance composée (ADR 0015, complément « bibliothèque ») : rangement des
 * exercices par groupe et par famille de matériel, et séance générée en trois touchers (groupes,
 * matériel, durée) avec les mêmes garde-fous que le programme : sécurité, douleurs, 48 h,
 * plafond de volume. Fonctions pures, déterministes.
 */

/** Noms courts des groupes, pour les titres des séances composées (« Dos et biceps »). */
export const LIBRARY_GROUP_NAMES: Readonly<Record<LibraryGroup, string>> = {
  pectoraux: 'pecs',
  dos: 'dos',
  epaules: 'épaules',
  biceps: 'biceps',
  triceps: 'triceps',
  abdominaux: 'abdos',
  fessiers: 'fessiers',
  quadriceps: 'quadriceps',
  'ischio-jambiers': 'ischios',
  mollets: 'mollets',
  lombaires: 'lombaires',
  cardio: 'cardio',
  mobilite: 'mobilité',
};

export const CUSTOM_SESSION_TEXTS = {
  resting: (names: string): string =>
    `${names} : déjà sollicités dans les 48 h autour d’aujourd’hui. Je les laisse récupérer.`,
  allResting:
    'Ces muscles ont besoin de récupérer encore un peu (48 h). Choisis un autre groupe, ou la mobilité.',
  empty:
    'Aucun exercice ne correspond à ce matériel pour ces muscles. Ajoute une puce de matériel ou choisis un autre groupe.',
  invalidGroups: 'Choisis de 1 à 3 groupes.',
  invalidMinutes: 'Choisis une durée de 20, 30, 45 ou 60 minutes.',
  invalidExercise: 'Cet exercice n’est pas adapté à ta situation ou à ton matériel aujourd’hui.',
  tooManyExercises: `Une séance compte ${CUSTOM_SESSION_RULES.maxExercises} exercices au plus.`,
} as const;

// ------------------------------------------------------------------- Rangement

/** Groupe de la bibliothèque d'un exercice : son muscle principal, ou cardio, ou mobilité. */
export function libraryGroupOf(exercise: Exercise): LibraryGroup {
  if (exercise.pattern === 'cardio') return 'cardio';
  if (exercise.pattern === 'mobilite' || exercise.pattern === 'equilibre') return 'mobilite';
  return (
    exercise.primaryMuscles[0] ??
    PATTERN_PRIMARY_GROUPS[exercise.pattern][0] ??
    /* c8 ignore next */ 'abdominaux'
  );
}

/**
 * Famille de matériel d'un exercice, la plus « lourde » de son matériel : machines (et poulie),
 * puis barre et banc, puis petit matériel ; sinon sans matériel (tapis compris).
 */
export function equipmentFamilyOf(exercise: Pick<Exercise, 'equipment'>): EquipmentFamily {
  for (const family of ['machines', 'barre-banc', 'petit-materiel'] as const) {
    if (exercise.equipment.some((item) => EQUIPMENT_BY_FAMILY[family].includes(item))) {
      return family;
    }
  }
  return 'sans-materiel';
}

/** Filtre de la bibliothèque : aucune puce = tout ; sinon la famille de l'exercice est cochée. */
export function matchesFamilies(
  exercise: Pick<Exercise, 'equipment'>,
  families: readonly EquipmentFamily[],
): boolean {
  return families.length === 0 || families.includes(equipmentFamilyOf(exercise));
}

/** Matériel disponible pour des puces cochées (le tapis toujours), dans l'ordre de `EQUIPMENT`. */
export function equipmentOfFamilies(families: readonly EquipmentFamily[]): Equipment[] {
  const items = new Set<Equipment>(ALWAYS_AVAILABLE_EQUIPMENT);
  for (const family of families) for (const item of EQUIPMENT_BY_FAMILY[family]) items.add(item);
  return EQUIPMENT.filter((item) => items.has(item));
}

/**
 * Puces d'un matériel disponible (profil) : chaque famille dont un objet est présent ; rien
 * d'autre que le tapis : « sans matériel » seul. Le poids du corps reste toujours possible.
 */
export function familiesOfEquipment(equipment: readonly Equipment[]): EquipmentFamily[] {
  const families = EQUIPMENT_FAMILIES.filter(
    (family) =>
      family !== 'sans-materiel' &&
      EQUIPMENT_BY_FAMILY[family].some((item) => equipment.includes(item)),
  );
  return families.length > 0 ? families : ['sans-materiel'];
}

/** Cadre déduit des puces : machines ou barre et banc → salle ; petit matériel → maison équipée. */
export function settingOfFamilies(families: readonly EquipmentFamily[]): EquipmentSetting {
  if (families.includes('machines') || families.includes('barre-banc')) return 'salle';
  if (families.includes('petit-materiel')) return 'maison-equipee';
  return 'maison';
}

// ------------------------------------------------------------------ Récupération

const doneSomething = (log: SessionLog): boolean =>
  log.exercises.some((exercise) => exercise.done || exercise.sets.some((set) => set.done));

/**
 * Groupes à laisser récupérer pour une séance le jour `date` (règle des 48 h) : muscles
 * principaux (hors gainage, cardio, mobilité, équilibre) des séances faites ou commencées à
 * moins de deux jours, et des séances prévues les jours suivants (à moins de deux jours, pas
 * encore commencées). La séance prévue le jour même ne compte pas : la séance composée peut la
 * remplacer ; si elle est faite d'abord, son journal compte.
 */
export function recoveringGroups(input: {
  readonly date: IsoDate;
  readonly today: IsoDate;
  readonly weekStart: IsoDate;
  readonly logs: readonly SessionLog[];
  readonly planned: readonly PlannedSession[];
  readonly byId: ReadonlyMap<string, Exercise>;
}): MuscleGroup[] {
  const { date, byId } = input;
  const groups = new Set<MuscleGroup>();
  const close = (other: IsoDate) => Math.abs(daysBetween(other, date)) < MIN_RECOVERY_DAYS;
  const addFrom = (exerciseId: string) => {
    const exercise = byId.get(exerciseId);
    if (!exercise || RECOVERY_EXEMPT_PATTERNS.includes(exercise.pattern)) return;
    for (const group of exercise.primaryMuscles) groups.add(group);
  };
  const logged = new Set<string>();
  for (const log of input.logs) {
    logged.add(log.id);
    if (!close(log.date) || !doneSomething(log)) continue;
    for (const exercise of log.exercises) {
      if (exercise.done || exercise.sets.some((set) => set.done)) addFrom(exercise.exerciseId);
    }
  }
  for (const session of input.planned) {
    if (session.kind === 'douce' || session.date <= input.today || !close(session.date)) continue;
    if (logged.has(`${input.weekStart}:${session.id}`)) continue;
    for (const group of session.heavyGroups) groups.add(group);
  }
  return MUSCLE_GROUPS.filter((group) => groups.has(group));
}

// --------------------------------------------------------------- Séance composée

/** Ce que la personne choisit : 1 à 3 groupes, ses puces de matériel, une durée. */
export interface CustomSessionSpec {
  readonly groups: readonly LibraryGroup[];
  readonly families: readonly EquipmentFamily[];
  readonly minutes: SessionDuration;
  /** Exercices choisis à la main (ajout, retrait), dans l'ordre ; absent : choix automatique. */
  readonly exerciseIds?: readonly string[];
}

export interface CustomSessionInput extends CustomSessionSpec {
  readonly id: string;
  readonly weekStart: IsoDate;
  readonly date: IsoDate;
  readonly training: TrainingProfile;
  readonly safety: TrainingSafety;
  readonly catalog: readonly Exercise[];
  readonly cycle: CycleInfo;
  readonly history: ReadonlyMap<string, readonly ExerciseHistoryEntry[]>;
  readonly avoidedExerciseIds: readonly string[];
  /** Groupes à laisser récupérer (`recoveringGroups`). */
  readonly recovering: readonly MuscleGroup[];
  /** Rang de rotation (semaines actives + séances composées de la semaine) : varie les choix. */
  readonly rotation: number;
}

export type CustomSessionResult =
  | {
      readonly status: 'ready';
      readonly session: PlannedSession;
      /** Groupes choisis laissés de côté pour récupérer. */
      readonly resting: readonly MuscleGroup[];
      /** Exercices qu'on peut ajouter à la main (groupes choisis, adaptés, pas déjà là). */
      readonly addable: readonly Exercise[];
      readonly notices: readonly string[];
    }
  | {
      readonly status: 'empty';
      readonly resting: readonly MuscleGroup[];
      readonly message: string;
    }
  | { readonly status: 'invalid'; readonly message: string };

/** « Pecs », « Dos et biceps », « Pecs, épaules et triceps ». */
export function customSessionTitle(groups: readonly LibraryGroup[]): string {
  const names = groups.map((group) => LIBRARY_GROUP_NAMES[group]);
  const text =
    names.length <= 1
      ? (names[0] ?? 'ma séance')
      : `${names.slice(0, -1).join(', ')} et ${names.at(-1) as string}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function customScore(
  exercise: Exercise,
  input: Pick<CustomSessionInput, 'families' | 'training' | 'safety' | 'minutes'>,
): number {
  let total = 0;
  const family = equipmentFamilyOf(exercise);
  if (family !== 'sans-materiel' && input.families.includes(family)) total += 3;
  if (
    input.training.level === 'debutant' &&
    exercise.equipment.some((item) => GUIDED_EQUIPMENT.includes(item))
  ) {
    total += GUIDED_EQUIPMENT_BONUS;
  }
  if (exercise.level === input.training.level) total += 1;
  total -= 2 * exercise.tags.filter((tag) => input.safety.discouragedTags.includes(tag)).length;
  if (input.minutes <= UNILATERAL_PENALTY_MAX_MINUTES && exercise.unilateral) total -= 1;
  return total;
}

const byPointsThenId =
  (points: (exercise: Exercise) => number) =>
  (a: Exercise, b: Exercise): number =>
    points(b) - points(a) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

const ROLE_ORDER: readonly SlotRole[] = ['principal', 'secondaire', 'accessoire'];

/** Rôle du `rank`-ième exercice d'un groupe : principal, secondaire, puis accessoires. */
const roleAt = (rank: number): SlotRole => ROLE_ORDER[Math.min(rank, 2)] as SlotRole;

/**
 * Séance composée : contrôle des choix, groupes à laisser récupérer, exercices adaptés (sécurité,
 * douleurs, niveau, matériel des puces), répartis à tour de rôle entre les groupes avec un
 * départ qui tourne (`rotation`), plafond de séries par groupe (la moitié du plafond
 * hebdomadaire), prescription habituelle, échauffement et retour au calme, puis ajustement à
 * la durée (accessoires retirés, séries ramenées à 2, derniers exercices). Avec `exerciseIds`,
 * la liste choisie à la main est gardée telle quelle, chaque exercice revérifié.
 */
export function buildCustomSession(input: CustomSessionInput): CustomSessionResult {
  const groups = [...new Set(input.groups)];
  if (
    groups.length === 0 ||
    groups.length > CUSTOM_SESSION_RULES.maxGroups ||
    groups.length !== input.groups.length ||
    !groups.every((group) => LIBRARY_GROUPS.includes(group))
  ) {
    return { status: 'invalid', message: CUSTOM_SESSION_TEXTS.invalidGroups };
  }
  if (!SESSION_DURATIONS.includes(input.minutes)) {
    return { status: 'invalid', message: CUSTOM_SESSION_TEXTS.invalidMinutes };
  }
  const families = input.families.filter((family) => EQUIPMENT_FAMILIES.includes(family));
  const available = equipmentOfFamilies(families);
  const { training, safety, catalog, recovering } = input;
  const safetyContext = {
    level: training.level,
    safety,
    avoidedExerciseIds: input.avoidedExerciseIds,
  };
  const needsRest = (exercise: Exercise): boolean =>
    !RECOVERY_EXEMPT_PATTERNS.includes(exercise.pattern) &&
    exercise.primaryMuscles.some((group) => recovering.includes(group));
  const allowed = (exercise: Exercise): boolean =>
    isExerciseSafe(exercise, safetyContext) &&
    hasEquipment(exercise, available) &&
    !needsRest(exercise);

  const resting = MUSCLE_GROUPS.filter(
    (group) => groups.includes(group) && recovering.includes(group),
  );
  const active = groups.filter((group) => !(resting as readonly string[]).includes(group));
  const points = (exercise: Exercise) => customScore(exercise, { ...input, families });
  const poolOf = (group: LibraryGroup): Exercise[] =>
    catalog
      .filter((exercise) => libraryGroupOf(exercise) === group && allowed(exercise))
      .sort(byPointsThenId(points));
  const pools = new Map(active.map((group) => [group, poolOf(group)] as const));
  const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]));

  // 1. Le choix : à la main (revérifié), ou automatique.
  let picks: { readonly exercise: Exercise; readonly role: SlotRole }[];
  const manual = input.exerciseIds !== undefined;
  if (input.exerciseIds !== undefined) {
    const ids = input.exerciseIds;
    if (ids.length > CUSTOM_SESSION_RULES.maxExercises) {
      return { status: 'invalid', message: CUSTOM_SESSION_TEXTS.tooManyExercises };
    }
    const chosen = [...new Set(ids)].map((id) => byId.get(id));
    if (chosen.some((exercise) => exercise === undefined || !allowed(exercise))) {
      return { status: 'invalid', message: CUSTOM_SESSION_TEXTS.invalidExercise };
    }
    const seen = new Map<LibraryGroup, number>();
    picks = (chosen as Exercise[]).map((exercise) => {
      const group = libraryGroupOf(exercise);
      const rank = seen.get(group) ?? 0;
      seen.set(group, rank + 1);
      return { exercise, role: roleAt(rank) };
    });
  } else {
    const target = CUSTOM_SESSION_RULES.exercisesByMinutes[input.minutes];
    const cap = WEEKLY_VOLUME[training.level].max * CUSTOM_SESSION_RULES.groupVolumeShare;
    const volume = new Map<MuscleGroup, number>();
    const taken = new Set<string>();
    const rank = new Map<LibraryGroup, number>();
    picks = [];
    let progressed = true;
    while (picks.length < target && progressed) {
      progressed = false;
      for (const group of active) {
        if (picks.length >= target) break;
        const pool = pools.get(group) ?? [];
        const k = rank.get(group) ?? 0;
        if (k >= pool.length) continue;
        rank.set(group, k + 1);
        progressed = true;
        const offset = input.rotation % Math.min(pool.length, ROTATION_POOL);
        const exercise = pool[(offset + k) % pool.length] as Exercise;
        if (taken.has(exercise.id)) continue;
        const role = roleAt(picks.filter((p) => libraryGroupOf(p.exercise) === group).length);
        const sets = prescribeFor(exercise, role, input).sets;
        if (exercise.primaryMuscles.some((m) => (volume.get(m) ?? 0) + sets > cap)) continue;
        for (const m of exercise.primaryMuscles) volume.set(m, (volume.get(m) ?? 0) + sets);
        taken.add(exercise.id);
        picks.push({ exercise, role });
      }
    }
  }

  if (picks.length === 0) {
    return {
      status: 'empty',
      resting,
      message: active.length === 0 ? CUSTOM_SESSION_TEXTS.allResting : CUSTOM_SESSION_TEXTS.empty,
    };
  }

  // 2. La séance : prescriptions, échauffement, retour au calme.
  let main: PlannedExercise[] = picks.map(({ exercise, role }, index) => ({
    slotId: `x${index}`,
    exerciseId: exercise.id,
    pattern: exercise.pattern,
    role,
    unilateral: exercise.unilateral,
    prescription: prescribeFor(exercise, role, input),
  }));
  const strength = picks.some(({ exercise }) => exercise.kind === 'force');
  const { warmup, cooldown } = strength
    ? warmupAndCooldown({
        main,
        byId,
        catalog,
        context: {
          pattern: 'cardio',
          role: 'accessoire',
          level: training.level,
          equipment: available,
          safety,
          avoidedExerciseIds: input.avoidedExerciseIds,
        },
        cycle: input.cycle,
        minutes: input.minutes,
      })
    : { warmup: [], cooldown: [] };
  const draft = (items: readonly PlannedExercise[]) => ({
    id: input.id,
    dayIndex: daysBetween(input.weekStart, input.date) as DayIndex,
    date: input.date,
    kind: 'perso' as const,
    title: customSessionTitle(
      groups.filter((g) => picks.some((p) => libraryGroupOf(p.exercise) === g)),
    ),
    warmup,
    main: items,
    cooldown,
    heavyGroups: [] as MuscleGroup[],
  });

  // 3. La durée (choix automatique seulement : une liste faite à la main reste telle quelle).
  if (!manual) {
    const limit = input.minutes * (1 + TIMING.overrunRatio);
    const over = () => estimateSessionMinutes(draft(main)) > limit;
    while (over()) {
      const lastAccessory = main.map((m) => m.role).lastIndexOf('accessoire');
      if (lastAccessory >= 0) {
        main = main.filter((_, i) => i !== lastAccessory);
      } else if (main.some((m) => m.prescription.sets > MIN_SETS_WHEN_TRIMMED)) {
        main = main.map((m) => ({
          ...m,
          prescription: {
            ...m.prescription,
            sets: Math.min(m.prescription.sets, MIN_SETS_WHEN_TRIMMED),
          },
        }));
      } else if (main.length > 1) {
        main = main.slice(0, -1);
      } else {
        break;
      }
    }
  }

  const heavy = new Set<MuscleGroup>();
  for (const item of main) {
    if (RECOVERY_EXEMPT_PATTERNS.includes(item.pattern)) continue;
    for (const group of byId.get(item.exerciseId)?.primaryMuscles ?? []) heavy.add(group);
  }
  const base = draft(main);
  const session: PlannedSession = {
    ...base,
    heavyGroups: MUSCLE_GROUPS.filter((group) => heavy.has(group)),
    estimatedMinutes: estimateSessionMinutes(base),
  };
  const inSession = new Set(main.map((m) => m.exerciseId));
  const addable = active.flatMap((group) =>
    (pools.get(group) ?? []).filter((exercise) => !inSession.has(exercise.id)),
  );
  const notices =
    resting.length > 0 ? [CUSTOM_SESSION_TEXTS.resting(customSessionTitle(resting))] : [];
  return { status: 'ready', session, resting, addable, notices };
}

function prescribeFor(
  exercise: Exercise,
  role: SlotRole,
  input: Pick<CustomSessionInput, 'training' | 'safety' | 'cycle' | 'history'>,
) {
  if (exercise.kind !== 'force') return gentlePrescription(exercise, input.training, input.cycle);
  return prescribe({
    exercise,
    role,
    goal: input.training.goal,
    level: input.training.level,
    safety: input.safety,
    cycle: input.cycle,
    history: input.history.get(exercise.id) ?? [],
  });
}
