import type { IsoDate } from '../shared';
import type { ExerciseMeasure } from './training.constants';
import type { ExerciseLog, SessionLog, SetLog } from './training.types';

/**
 * Courbes de progression par exercice (ADR 0015, complément « progression et programmes ») :
 * calcul pur à partir des journaux de séance. Un point par jour de séance où l'exercice a au
 * moins une série faite avec une valeur ; la mesure suit la nature de l'exercice : charge
 * (exercice chargé), répétitions (poids du corps) ou durée (gainage, mobilité…). Aucun
 * pourcentage : les résumés disent des écarts absolus (« +2,5 kg », « 12 → 15 répétitions »).
 */

/** Record personnel battu : la plus lourde charge, ou le plus de répétitions, ou le plus long. */
export interface PersonalRecord {
  readonly exerciseId: string;
  readonly metric: ProgressMetric;
  /** Nouvelle meilleure valeur (kg, répétitions ou secondes). */
  readonly value: number;
  /** Ancienne meilleure valeur. */
  readonly previous: number;
}

/** Ce que la courbe montre. */
export type ProgressMetric = 'charge' | 'repetitions' | 'duree';

/** Une série faite, telle qu'enregistrée (répétitions, secondes, charge). */
export interface DoneSet {
  readonly reps?: number;
  readonly seconds?: number;
  readonly loadKg?: number;
}

export interface ExerciseProgressPoint {
  readonly date: IsoDate;
  /** Séries faites ce jour-là, dans l'ordre (détail au toucher d'un point). */
  readonly sets: readonly DoneSet[];
  /** Volume du jour : somme des répétitions × charge (exercice chargé seulement). */
  readonly volume?: number;
  /** Meilleure série du jour : la plus lourde, puis la plus longue ou la plus répétée. */
  readonly best?: DoneSet;
  /** Valeur tracée : kg (charge), répétitions ou secondes. */
  readonly value: number;
  /** Meilleures répétitions du jour (à la charge maximale pour `charge`). */
  readonly reps?: number;
  /** Charge maximale du jour (kg). */
  readonly loadKg?: number;
  /** Plus longue série tenue du jour (secondes). */
  readonly seconds?: number;
}

/** Résumé en une phrase, en écarts absolus (la présentation le met en mots). */
export type ExerciseProgressSummary =
  | { readonly kind: 'premiere'; readonly date: IsoDate }
  /** La charge a bougé depuis le premier point. */
  | { readonly kind: 'charge'; readonly deltaKg: number; readonly since: IsoDate }
  /** Même charge (ou sans charge) : les répétitions ont bougé. */
  | {
      readonly kind: 'repetitions';
      readonly from: number;
      readonly to: number;
      readonly loadKg?: number;
    }
  | { readonly kind: 'duree'; readonly from: number; readonly to: number }
  /** Rien n'a bougé : la même valeur depuis le premier point. */
  | {
      readonly kind: 'stable';
      readonly metric: ProgressMetric;
      readonly value: number;
      readonly since: IsoDate;
    };

export interface ExerciseProgress {
  readonly exerciseId: string;
  readonly metric: ProgressMetric;
  /** Du plus ancien au plus récent (au plus `PROGRESS_RULES.maxPoints`). */
  readonly points: readonly ExerciseProgressPoint[];
  /** Jours de séance où l'exercice a été fait (tous, même au-delà des points montrés). */
  readonly sessions: number;
  readonly lastDate: IsoDate;
  readonly summary: ExerciseProgressSummary;
}

export const PROGRESS_RULES = {
  /** Points montrés au plus (les plus récents). */
  maxPoints: 16,
  /** Exercices montrés dans « Mes séances ». */
  topExercises: 5,
} as const;

/** Séries faites d'un exercice : cochées, ou toutes quand l'exercice est validé d'un geste. */
const doneSets = (exercise: ExerciseLog): readonly SetLog[] =>
  exercise.done ? exercise.sets : exercise.sets.filter((set) => set.done);

interface DayBest {
  date: IsoDate;
  sets: DoneSet[];
  loadKg: number | undefined;
  reps: number | undefined;
  repsAtLoad: number | undefined;
  seconds: number | undefined;
}

const maxOf = (a: number | undefined, b: number | undefined): number | undefined =>
  a === undefined ? b : b === undefined ? a : Math.max(a, b);

/** Meilleures valeurs de chaque jour pour un exercice (journaux de toutes les semaines). */
function bestByDay(logs: readonly SessionLog[], exerciseId: string): DayBest[] {
  const days = new Map<IsoDate, DayBest>();
  for (const log of logs) {
    for (const exercise of log.exercises) {
      if (exercise.exerciseId !== exerciseId) continue;
      for (const set of doneSets(exercise)) {
        const day = days.get(log.date) ?? {
          date: log.date,
          sets: [],
          loadKg: undefined,
          reps: undefined,
          repsAtLoad: undefined,
          seconds: undefined,
        };
        const load = set.loadKg !== undefined && set.loadKg > 0 ? set.loadKg : undefined;
        if (load !== undefined && (day.loadKg === undefined || load > day.loadKg)) {
          day.loadKg = load;
          day.repsAtLoad = set.reps;
        } else if (load !== undefined && load === day.loadKg) {
          day.repsAtLoad = maxOf(day.repsAtLoad, set.reps);
        }
        const kept: DoneSet = {
          ...(set.reps === undefined ? {} : { reps: set.reps }),
          ...(set.seconds === undefined ? {} : { seconds: set.seconds }),
          ...(load === undefined ? {} : { loadKg: load }),
        };
        if (Object.keys(kept).length > 0) day.sets.push(kept);
        day.reps = maxOf(day.reps, set.reps);
        day.seconds = maxOf(day.seconds, set.seconds);
        days.set(log.date, day);
      }
    }
  }
  return [...days.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Meilleure série : la plus lourde, puis celle qui a le plus de répétitions ou de secondes. */
export function bestSetOf(sets: readonly DoneSet[]): DoneSet | undefined {
  let best: DoneSet | undefined;
  for (const set of sets) {
    if (!best || compareSets(set, best) > 0) best = set;
  }
  return best;
}

/** Ordre des séries : charge, puis répétitions, puis secondes (positif : `a` meilleure). */
export function compareSets(a: DoneSet, b: DoneSet): number {
  return (
    (a.loadKg ?? 0) - (b.loadKg ?? 0) ||
    (a.reps ?? 0) - (b.reps ?? 0) ||
    (a.seconds ?? 0) - (b.seconds ?? 0)
  );
}

/** Mesure de la courbe : durée pour un exercice tenu, charge dès qu'une série est chargée. */
function metricOf(measure: ExerciseMeasure, days: readonly DayBest[]): ProgressMetric {
  if (measure === 'duree') return 'duree';
  return days.some((day) => day.loadKg !== undefined) ? 'charge' : 'repetitions';
}

function pointOf(day: DayBest, metric: ProgressMetric): ExerciseProgressPoint | undefined {
  const value = metric === 'charge' ? day.loadKg : metric === 'duree' ? day.seconds : day.reps;
  if (value === undefined) return undefined;
  const reps = metric === 'charge' ? day.repsAtLoad : day.reps;
  const loaded = day.sets.filter((set) => set.loadKg !== undefined && set.reps !== undefined);
  const volume =
    loaded.length > 0
      ? Math.round(
          loaded.reduce((sum, set) => sum + (set.reps ?? 0) * (set.loadKg ?? 0), 0) * 100,
        ) / 100
      : undefined;
  const best = bestSetOf(day.sets);
  return {
    date: day.date,
    sets: day.sets,
    ...(volume === undefined ? {} : { volume }),
    ...(best === undefined ? {} : { best }),
    value,
    ...(reps === undefined ? {} : { reps }),
    ...(day.loadKg === undefined ? {} : { loadKg: day.loadKg }),
    ...(day.seconds === undefined ? {} : { seconds: day.seconds }),
  };
}

/** Résumé : premier point contre dernier point de la courbe montrée. */
export function summarizeProgress(
  metric: ProgressMetric,
  points: readonly ExerciseProgressPoint[],
): ExerciseProgressSummary | undefined {
  const first = points[0];
  const last = points.at(-1);
  if (!first || !last) return undefined;
  if (points.length === 1) return { kind: 'premiere', date: first.date };
  if (metric === 'charge') {
    const delta = Math.round((last.value - first.value) * 100) / 100;
    if (delta !== 0) return { kind: 'charge', deltaKg: delta, since: first.date };
    if (first.reps !== undefined && last.reps !== undefined && first.reps !== last.reps) {
      return { kind: 'repetitions', from: first.reps, to: last.reps, loadKg: last.value };
    }
  } else if (first.value !== last.value) {
    return metric === 'duree'
      ? { kind: 'duree', from: first.value, to: last.value }
      : { kind: 'repetitions', from: first.value, to: last.value };
  }
  return { kind: 'stable', metric, value: last.value, since: first.date };
}

/**
 * Courbe d'un exercice : un point par jour (meilleure série du jour), les `maxPoints` derniers.
 * `undefined` tant qu'aucune série faite n'a de valeur.
 */
export function exerciseProgress(
  logs: readonly SessionLog[],
  exerciseId: string,
  measure: ExerciseMeasure,
): ExerciseProgress | undefined {
  const days = bestByDay(logs, exerciseId);
  const metric = metricOf(measure, days);
  const all = days
    .map((day) => pointOf(day, metric))
    .filter((point): point is ExerciseProgressPoint => point !== undefined);
  const points = all.slice(-PROGRESS_RULES.maxPoints);
  const summary = summarizeProgress(metric, points);
  const last = points.at(-1);
  if (!summary || !last) return undefined;
  return { exerciseId, metric, points, sessions: all.length, lastDate: last.date, summary };
}

/**
 * Exercices les plus pratiqués (jours de séance avec une valeur), avec leur courbe : du plus
 * pratiqué au moins pratiqué ; égalité : le plus récent, puis l'identifiant. `measureOf` dit
 * comment se mesure chaque exercice (exercice inconnu du catalogue : ignoré).
 */
export function mostPracticedExercises(
  logs: readonly SessionLog[],
  measureOf: (exerciseId: string) => ExerciseMeasure | undefined,
  limit: number = PROGRESS_RULES.topExercises,
): ExerciseProgress[] {
  const ids = new Set<string>();
  for (const log of logs) for (const exercise of log.exercises) ids.add(exercise.exerciseId);
  const curves: ExerciseProgress[] = [];
  for (const id of ids) {
    const measure = measureOf(id);
    if (measure === undefined) continue;
    const curve = exerciseProgress(logs, id, measure);
    if (curve) curves.push(curve);
  }
  return curves
    .sort(
      (a, b) =>
        b.sessions - a.sessions ||
        (a.lastDate < b.lastDate ? 1 : a.lastDate > b.lastDate ? -1 : 0) ||
        (a.exerciseId < b.exerciseId ? -1 : 1),
    )
    .slice(0, Math.max(0, limit));
}

/**
 * Record personnel : la série `set` dépasse-t-elle tout ce qui a été fait sur cet exercice dans
 * les journaux `previous` (séances AUTRES que celle en cours) ? Charge la plus lourde pour un
 * exercice chargé, sinon le plus de répétitions, ou la plus longue durée. Jamais à la première
 * fois (rien à battre).
 */
export function personalRecord(
  previous: readonly SessionLog[],
  exerciseId: string,
  measure: ExerciseMeasure,
  set: Pick<SetLog, 'reps' | 'seconds' | 'loadKg'>,
): PersonalRecord | undefined {
  const days = bestByDay(previous, exerciseId);
  if (days.length === 0) return undefined;
  const load = set.loadKg !== undefined && set.loadKg > 0 ? set.loadKg : undefined;
  const metric: ProgressMetric =
    measure === 'duree' ? 'duree' : load !== undefined ? 'charge' : 'repetitions';
  const value = metric === 'charge' ? load : metric === 'duree' ? set.seconds : set.reps;
  if (value === undefined) return undefined;
  const best = days.reduce<number | undefined>((top, day) => {
    const v = metric === 'charge' ? day.loadKg : metric === 'duree' ? day.seconds : day.reps;
    return maxOf(top, v);
  }, undefined);
  if (best === undefined || value <= best) return undefined;
  return { exerciseId, metric, value, previous: best };
}
