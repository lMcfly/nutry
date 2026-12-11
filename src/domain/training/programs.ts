import type { Profile } from '../profile';
import { addDays, daysBetween, startOfWeek, type IsoDate } from '../shared';
import type { DayIndex } from '../mealplan';
import { computeCycle } from './cycle';
import { familiesOfEquipment } from './custom';
import { estimateSessionMinutes } from './duration';
import { avoidedExerciseIds } from './pain';
import { historyByExercise, warmupAndCooldown } from './plan';
import { prescribe } from './progression';
import { assessTrainingSafety } from './safety';
import { isExerciseEligible, rankExercises } from './select';
import { cyclicDayGap } from './templates';
import { TRAINING_PROGRAMS } from './programs.catalog';
import type { ProgramSlot, ProgramWeek, TrainingProgram } from './programs.catalog';
import {
  ALWAYS_AVAILABLE_EQUIPMENT,
  CAUTIOUS_MIN_REST_SECONDS,
  DEFAULT_TRAINING_DAYS,
  EXERCISE_TAGS,
  GENTLE_SESSION,
  HOLD_REST_SECONDS,
  MIN_RECOVERY_DAYS,
  MUSCLE_GROUPS,
  RECOVERY_EXEMPT_PATTERNS,
  WEEKLY_VOLUME,
  type Equipment,
  type EquipmentFamily,
  type ExerciseTag,
  type MuscleGroup,
  type ProgramId,
  type SlotRole,
  type TrainingFrequency,
} from './training.constants';
import type { EligibilityContext, ExerciseHistoryEntry } from './training.contracts';
import type {
  ActiveProgram,
  CycleInfo,
  Exercise,
  PainReport,
  PlannedExercise,
  PlannedSession,
  Prescription,
  SessionLog,
  TrainingProfile,
  TrainingSafety,
  WeeklyTrainingPlan,
} from './training.types';
import { weeklyVolumeByGroup } from './volume';

/**
 * Programmes prêts à l'emploi (ADR 0015, complément « progression et programmes ») : une suite
 * de semaines × séances, avec une progression semaine après semaine. Suivi, un programme
 * REMPLACE le planning automatique ; les garde-fous santé s'appliquent toujours (un exercice
 * exclu est remplacé par une alternative sûre du même schéma, un programme incompatible est
 * grisé avec sa raison). Fonctions pures, déterministes.
 */

export type {
  ProgramSessionDef,
  ProgramSlot,
  ProgramWeek,
  TrainingProgram,
} from './programs.catalog';
export { POST_PARTUM_REMINDER, TRAINING_PROGRAMS } from './programs.catalog';

/** Raison pour laquelle un programme est grisé. */
export type ProgramLockReason = 'reserve' | 'grossesse' | 'post-partum' | 'protege' | 'materiel';

export type ProgramAvailability =
  | { readonly status: 'available' }
  /** Programme réservé (après-naissance) : la personne doit confirmer. */
  | { readonly status: 'confirm'; readonly message: string }
  | { readonly status: 'locked'; readonly reason: ProgramLockReason; readonly message: string };

const FAMILY_NAMES: Readonly<Record<EquipmentFamily, string>> = {
  'sans-materiel': 'sans matériel',
  'petit-materiel': 'petit matériel',
  machines: 'machines',
  'barre-banc': 'barre et banc',
};

export const PROGRAM_TEXTS = {
  reserve: 'Ce programme est pensé pour l’après-naissance.',
  reservePregnant: 'Ce programme est pensé pour l’après-naissance : il t’attendra.',
  confirm:
    'Ce programme est pensé pour l’après-naissance. Confirme que c’est ta situation et que tu as eu le feu vert de ta sage-femme ou de ton médecin.',
  grossesse: 'Pendant la grossesse, je te propose les programmes tout en douceur.',
  postPartum:
    'Après une naissance, commence par « Reprise après grossesse » ou un programme tout en douceur.',
  protege: 'Trop soutenu pour ta situation : choisis un programme tout en douceur.',
  materiel: (missing: readonly EquipmentFamily[]): string =>
    `Il te faut : ${missing.map((f) => FAMILY_NAMES[f]).join(', ')}. Ajoute-les dans « Mon matériel ».`,
  missingSlots:
    'Quelques exercices ne te conviennent pas en ce moment : je les ai remplacés ou retirés.',
} as const;

/** Programme du catalogue par identifiant. */
export function programById(id: ProgramId): TrainingProgram {
  return TRAINING_PROGRAMS.find((program) => program.id === id) as TrainingProgram;
}

/** Durée du programme, en semaines. */
export const programWeeks = (program: TrainingProgram): number => program.progression.length;

/** Ce que le profil permet : programme ouvert, à confirmer, ou grisé avec sa raison. */
export function programAvailability(
  program: TrainingProgram,
  profile: Profile,
  training: TrainingProfile,
  safety: TrainingSafety = assessTrainingSafety(profile, training),
): ProgramAvailability {
  const nursing = profile.pregnantOrBreastfeeding && profile.sex !== 'homme';
  const stage = nursing ? (training.pregnancyStage ?? 'apres-premier-trimestre') : undefined;
  const pregnant = stage === 'premier-trimestre' || stage === 'apres-premier-trimestre';
  const postPartum = stage === 'post-partum';
  const locked = (reason: ProgramLockReason, message: string): ProgramAvailability => ({
    status: 'locked',
    reason,
    message,
  });

  if (program.audience === 'post-partum') {
    if (profile.sex === 'homme') return locked('reserve', PROGRAM_TEXTS.reserve);
    if (pregnant) return locked('reserve', PROGRAM_TEXTS.reservePregnant);
  }
  if (!program.gentle && pregnant) return locked('grossesse', PROGRAM_TEXTS.grossesse);
  if (!program.gentle && postPartum) return locked('post-partum', PROGRAM_TEXTS.postPartum);
  const protectedProfile = profile.age >= 70 || profile.healthCondition === true;
  if (
    (protectedProfile && program.level !== 'debutant') ||
    (!program.gentle && program.sessionsPerWeek > safety.maxStrengthSessions)
  ) {
    return locked('protege', PROGRAM_TEXTS.protege);
  }
  const owned = familiesOfEquipment(training.equipment);
  const missing = program.equipment.filter(
    (family) => family !== 'sans-materiel' && !owned.includes(family),
  );
  if (missing.length > 0) return locked('materiel', PROGRAM_TEXTS.materiel(missing));
  if (program.audience === 'post-partum' && !postPartum) {
    return { status: 'confirm', message: PROGRAM_TEXTS.confirm };
  }
  return { status: 'available' };
}

/**
 * Semaine du programme (1, 2…) pour le lundi `weekStart` ; au-delà de la durée, le programme
 * est arrivé à son terme (`weeks + 1` et plus).
 */
export function programWeekOf(active: ActiveProgram, weekStart: IsoDate): number {
  return Math.floor(daysBetween(startOfWeek(active.startedOn), startOfWeek(weekStart)) / 7) + 1;
}

/** Garde-fous d'un programme : ceux du profil, plus ses propres exclusions. */
export function programSafety(program: TrainingProgram, safety: TrainingSafety): TrainingSafety {
  const extra = program.excludedTags ?? [];
  if (extra.length === 0) return safety;
  return {
    ...safety,
    excludedTags: EXERCISE_TAGS.filter(
      (tag) => safety.excludedTags.includes(tag) || extra.includes(tag),
    ),
    discouragedTags: safety.discouragedTags.filter((tag) => !extra.includes(tag)),
  };
}

// --------------------------------------------------------------- Créneaux et doses

/** Ce qu'il faut pour choisir un exercice sûr : catalogue, niveau, matériel, garde-fous. */
export interface SlotContext {
  readonly catalog: readonly Exercise[];
  readonly byId: ReadonlyMap<string, Exercise>;
  readonly level: TrainingProfile['level'];
  readonly equipment: readonly Equipment[];
  readonly safety: TrainingSafety;
  readonly avoidedExerciseIds: readonly string[];
}

const overlap = (a: Exercise, groups: readonly MuscleGroup[]): number =>
  [...a.primaryMuscles, ...a.secondaryMuscles].filter((g) => groups.includes(g)).length;

/**
 * Exercice d'un créneau : celui prévu s'il passe les filtres durs (schéma, matériel, niveau,
 * garde-fous, douleurs) ; sinon ses variantes plus faciles ; sinon la meilleure alternative sûre
 * du même schéma (muscles communs d'abord, puis le classement habituel). Jamais un exercice
 * déjà pris dans la séance (`taken`). `undefined` : aucune alternative sûre.
 */
export function resolveProgramSlot(
  slot: Pick<ProgramSlot, 'exerciseId' | 'pattern' | 'role'>,
  context: SlotContext,
  taken: ReadonlySet<string> = new Set(),
): Exercise | undefined {
  const eligibility: EligibilityContext = {
    pattern: slot.pattern,
    role: slot.role,
    level: context.level,
    equipment: context.equipment,
    safety: context.safety,
    avoidedExerciseIds: context.avoidedExerciseIds,
  };
  const fits = (exercise: Exercise | undefined): boolean =>
    exercise !== undefined && !taken.has(exercise.id) && isExerciseEligible(exercise, eligibility);
  const planned = context.byId.get(slot.exerciseId);
  if (planned && fits(planned)) return planned;
  let easier: Exercise | undefined = planned;
  for (let step = 0; step < 4 && easier?.easierId !== undefined; step += 1) {
    easier = context.byId.get(easier.easierId);
    if (easier && fits(easier)) return easier;
  }
  const groups = planned ? [...planned.primaryMuscles, ...planned.secondaryMuscles] : [];
  const ranked = rankExercises(context.catalog.filter(fits), {
    ...eligibility,
    preferredEquipment: [],
    usedThisWeek: [],
  });
  return ranked
    .map((exercise, index) => ({ exercise, index, hits: overlap(exercise, groups) }))
    .sort((a, b) => b.hits - a.hits || a.index - b.index)[0]?.exercise;
}

/** Séries d'un rôle : un accessoire en fait une de moins (1 au moins). */
const setsFor = (role: SlotRole, sets: number): number =>
  role === 'accessoire' ? Math.max(1, sets - 1) : sets;

/**
 * Prescription d'un exercice de programme pour la semaine : la dose de la semaine (séries,
 * répétitions ou secondes, repos), le plancher de répétitions des garde-fous, le repos
 * plancher d'une intensité modérée, et la charge de la double progression (`prescribe`).
 */
export function programPrescription(input: {
  readonly exercise: Exercise;
  readonly role: SlotRole;
  readonly dose: ProgramWeek;
  readonly training: TrainingProfile;
  readonly safety: TrainingSafety;
  readonly cycle: CycleInfo;
  readonly history: readonly ExerciseHistoryEntry[];
}): Prescription {
  const { exercise, role, dose, safety } = input;
  const moderate = safety.intensity === 'moderee';
  const reserve = moderate || input.training.level === 'debutant' ? 3 : 2;
  if (exercise.measure === 'duree') {
    const cardio = exercise.pattern === 'cardio';
    const range = cardio ? dose.cardio : dose.hold;
    const calm = exercise.pattern === 'mobilite' || exercise.pattern === 'equilibre';
    return {
      sets: cardio ? 1 : setsFor(role, dose.sets),
      target: { measure: 'duree', minSeconds: range[0], maxSeconds: range[1] },
      restSeconds: cardio
        ? 0
        : calm
          ? GENTLE_SESSION.holdRestSeconds
          : Math.min(dose.restSeconds, HOLD_REST_SECONDS),
      advice: 'maintiens',
      repsInReserve: reserve,
    };
  }
  const minReps = Math.max(dose.reps[0], exercise.kind === 'force' ? safety.minReps : 0);
  const maxReps = Math.max(dose.reps[1], minReps);
  const base =
    exercise.kind === 'force'
      ? prescribe({
          exercise,
          role,
          goal: input.training.goal,
          level: input.training.level,
          safety,
          cycle: input.cycle,
          history: input.history,
        })
      : undefined;
  const restSeconds =
    exercise.kind !== 'force'
      ? GENTLE_SESSION.holdRestSeconds
      : moderate
        ? Math.max(dose.restSeconds, CAUTIOUS_MIN_REST_SECONDS)
        : dose.restSeconds;
  return {
    sets: setsFor(role, dose.sets),
    target: { measure: 'repetitions', minReps, maxReps },
    restSeconds,
    ...(base?.loadKg === undefined ? {} : { loadKg: base.loadKg }),
    advice: base?.advice ?? 'maintiens',
    repsInReserve: base?.repsInReserve ?? reserve,
  };
}

/** Groupes fortement sollicités par des exercices (base de la règle des 48 h). */
export function heavyGroupsOf(
  items: readonly PlannedExercise[],
  byId: ReadonlyMap<string, Exercise>,
): MuscleGroup[] {
  const groups = new Set<MuscleGroup>();
  for (const item of items) {
    if (RECOVERY_EXEMPT_PATTERNS.includes(item.pattern)) continue;
    for (const group of byId.get(item.exerciseId)?.primaryMuscles ?? []) groups.add(group);
  }
  return MUSCLE_GROUPS.filter((group) => groups.has(group));
}

/**
 * Plafond de volume hebdomadaire (séries par groupe, niveau de la personne) : tant qu'un groupe
 * le dépasse, on retire une série au créneau le moins prioritaire qui le sollicite (accessoire
 * d'abord, 1 série au moins), puis on retire ce créneau.
 */
function capWeeklyVolume(
  sessions: PlannedSession[],
  catalog: readonly Exercise[],
  byId: ReadonlyMap<string, Exercise>,
  cap: number,
): PlannedSession[] {
  const rank: Readonly<Record<SlotRole, number>> = { accessoire: 0, secondaire: 1, principal: 2 };
  let current = sessions;
  for (let guard = 0; guard < 500; guard += 1) {
    const volume = weeklyVolumeByGroup(
      { weekStart: '', split: 'programme', cycle: NO_CYCLE, sessions: current, notices: [] },
      catalog,
    );
    const over = MUSCLE_GROUPS.find((group) => volume[group] > cap);
    if (over === undefined) return current;
    // D'abord une série de moins à un créneau qui en a plusieurs (le moins prioritaire, puis
    // celui qui en a le plus) ; un créneau n'est retiré que si tous sont déjà à une série.
    let best: { s: number; i: number; score: number } | undefined;
    current.forEach((session, s) => {
      session.main.forEach((item, i) => {
        const exercise = byId.get(item.exerciseId);
        if (!exercise) return;
        const hits =
          exercise.primaryMuscles.includes(over) || exercise.secondaryMuscles.includes(over);
        if (!hits) return;
        const reducible = item.prescription.sets > 1 ? 0 : 100_000;
        const score = reducible + rank[item.role] * 1000 - item.prescription.sets * 10 - s;
        if (!best || score < best.score) best = { s, i, score };
      });
    });
    if (!best) return current;
    const { s, i } = best;
    current = current.map((session, si) => {
      if (si !== s) return session;
      const item = session.main[i] as PlannedExercise;
      const main =
        item.prescription.sets > 1
          ? session.main.map((m, mi) =>
              mi === i
                ? { ...m, prescription: { ...m.prescription, sets: m.prescription.sets - 1 } }
                : m,
            )
          : session.main.filter((_, mi) => mi !== i);
      return { ...session, main };
    });
  }
  /* c8 ignore next */
  return current;
}

const NO_CYCLE: CycleInfo = {
  activeWeeks: 0,
  blockIndex: 0,
  weekInBlock: 1,
  blockLength: 1,
  deload: false,
};

/**
 * Jours des séances d'un programme : ceux du profil s'il en a autant et qu'ils respectent la
 * règle des 48 h pour ces séances, sinon les jours par défaut de cette fréquence (espacés).
 */
export function programDays(
  sessionsPerWeek: number,
  profileDays: readonly DayIndex[],
  heavy: readonly (readonly MuscleGroup[])[],
): DayIndex[] {
  const fallback = [...DEFAULT_TRAINING_DAYS[sessionsPerWeek as TrainingFrequency]];
  if (profileDays.length !== sessionsPerWeek) return fallback;
  const days = [...profileDays].sort((a, b) => a - b);
  const conflict = days.some((a, i) =>
    days.some(
      (b, j) =>
        j > i &&
        cyclicDayGap(a, b) < MIN_RECOVERY_DAYS &&
        (heavy[i] ?? []).some((group) => (heavy[j] ?? []).includes(group)),
    ),
  );
  return conflict ? fallback : days;
}

export interface PlanProgramWeekInput {
  readonly program: TrainingProgram;
  readonly active: ActiveProgram;
  readonly weekStart: IsoDate;
  readonly profile: Profile;
  readonly training: TrainingProfile;
  readonly catalog: readonly Exercise[];
  readonly logs: readonly SessionLog[];
  readonly painReports: readonly PainReport[];
  readonly today: IsoDate;
}

/**
 * Semaine d'un programme : la dose de la semaine, les séances qui tournent (A, B, A puis B, A,
 * B…), chaque créneau résolu par `resolveProgramSlot`, échauffement et retour au calme, plafond
 * de volume du niveau de la personne, jours espacés (48 h). La semaine au-delà du terme reprend
 * la dernière dose (le programme est alors à clore, voir `programWeekOf`).
 */
export function planProgramWeek(input: PlanProgramWeekInput): WeeklyTrainingPlan {
  const { program, training, catalog } = input;
  const weekStart = startOfWeek(input.weekStart);
  const weeks = programWeeks(program);
  const weekNumber = Math.min(weeks, Math.max(1, programWeekOf(input.active, weekStart)));
  const dose = program.progression[weekNumber - 1] as ProgramWeek;
  const safety = programSafety(program, assessTrainingSafety(input.profile, training));
  const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]));
  const avoided = avoidedExerciseIds(input.painReports, input.today);
  const equipment = [...new Set([...training.equipment, ...ALWAYS_AVAILABLE_EQUIPMENT])];
  const history = historyByExercise(input.logs, weekStart);
  const base = computeCycle({
    level: training.level,
    weekStart,
    completedWeekStarts: input.logs
      .filter((log) => log.status === 'terminee')
      .map((log) => log.weekStart),
  });
  const cycle: CycleInfo = {
    activeWeeks: base.activeWeeks,
    blockIndex: 0,
    weekInBlock: weekNumber,
    blockLength: weeks,
    deload: false,
  };
  const context: SlotContext = {
    catalog,
    byId,
    level: training.level,
    equipment,
    safety,
    avoidedExerciseIds: avoided,
  };
  const dropped: string[] = [];

  const drafts = Array.from({ length: program.sessionsPerWeek }, (_, k) => {
    const def =
      program.sessions[((weekNumber - 1) * program.sessionsPerWeek + k) % program.sessions.length];
    const taken = new Set<string>();
    const main: PlannedExercise[] = [];
    (def?.slots ?? []).forEach((slot, index) => {
      const exercise = resolveProgramSlot(slot, context, taken);
      if (!exercise) {
        dropped.push(slot.exerciseId);
        return;
      }
      taken.add(exercise.id);
      main.push({
        slotId: `g${index}`,
        exerciseId: exercise.id,
        pattern: exercise.pattern,
        role: slot.role,
        unilateral: exercise.unilateral,
        prescription: programPrescription({
          exercise,
          role: slot.role,
          dose,
          training,
          safety,
          cycle,
          history: history.get(exercise.id) ?? [],
        }),
      });
    });
    return { title: def?.title ?? program.title, main };
  });

  const strength = (items: readonly PlannedExercise[]) =>
    items.some((item) => byId.get(item.exerciseId)?.kind === 'force');
  const sessionsOf = (days: readonly DayIndex[]): PlannedSession[] =>
    drafts.map((draft, k) => {
      const dayIndex = days[k] as DayIndex;
      const { warmup, cooldown } = strength(draft.main)
        ? warmupAndCooldown({
            main: draft.main,
            byId,
            catalog,
            context: {
              pattern: 'cardio',
              role: 'accessoire',
              level: training.level,
              equipment,
              safety,
              avoidedExerciseIds: avoided,
            },
            cycle,
            minutes: program.minutes,
          })
        : { warmup: [], cooldown: [] };
      const session = {
        id: `g${dayIndex}`,
        dayIndex,
        date: addDays(weekStart, dayIndex),
        kind: 'programme' as const,
        title: draft.title,
        warmup,
        main: draft.main,
        cooldown,
        heavyGroups: heavyGroupsOf(draft.main, byId),
      };
      return { ...session, estimatedMinutes: estimateSessionMinutes(session) };
    });

  const capped = capWeeklyVolume(
    sessionsOf(DEFAULT_TRAINING_DAYS[program.sessionsPerWeek]),
    catalog,
    byId,
    WEEKLY_VOLUME[training.level].max,
  );
  const days = programDays(
    program.sessionsPerWeek,
    training.days,
    capped.map((session) => session.heavyGroups),
  );
  const sessions = capped.map((session, k) => {
    const dayIndex = days[k] as DayIndex;
    const placed = {
      ...session,
      id: `g${dayIndex}`,
      dayIndex,
      date: addDays(weekStart, dayIndex),
      heavyGroups: heavyGroupsOf(session.main, byId),
    };
    return { ...placed, estimatedMinutes: estimateSessionMinutes(placed) };
  });

  return {
    weekStart,
    split: 'programme',
    cycle,
    sessions,
    notices:
      dropped.length > 0
        ? [{ code: 'catalogue-insuffisant', message: PROGRAM_TEXTS.missingSlots }]
        : [],
  };
}

/** Étiquettes jamais proposées par un programme pour ce profil (pour les tests et l'aperçu). */
export function programExcludedTags(
  program: TrainingProgram,
  safety: TrainingSafety,
): readonly ExerciseTag[] {
  return programSafety(program, safety).excludedTags;
}
