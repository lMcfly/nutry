import type { IsoDate } from '../shared';
import type { DoneSet } from './exerciseProgress';
import type { EffortFeeling } from './training.constants';
import type { ExerciseLog, SessionLog, SessionStatus, WeeklyTrainingPlan } from './training.types';

/** Une ligne de l'historique des séances. */
export interface SessionHistoryEntry {
  readonly id: string;
  readonly weekStart: IsoDate;
  readonly sessionId: string;
  readonly date: IsoDate;
  readonly status: SessionStatus;
  /** Titre de la séance prévue, s'il reste dans un programme enregistré. */
  readonly title?: string;
  readonly exerciseCount: number;
  readonly doneSets: number;
  readonly effort?: EffortFeeling;
  /** Détail des séries faites, exercice par exercice (« Série 1 : 12 × 20 kg »). */
  readonly exercises: readonly SessionHistoryExercise[];
}

export interface SessionHistoryExercise {
  readonly exerciseId: string;
  readonly sets: readonly DoneSet[];
}

/** Séries faites d'un exercice, avec leurs valeurs (répétitions, secondes, charge). */
function doneSetDetails(exercise: ExerciseLog): DoneSet[] {
  return (exercise.done ? exercise.sets : exercise.sets.filter((set) => set.done))
    .slice()
    .sort((a, b) => a.index - b.index)
    .map((set) => ({
      ...(set.reps === undefined ? {} : { reps: set.reps }),
      ...(set.seconds === undefined ? {} : { seconds: set.seconds }),
      ...(set.loadKg === undefined || set.loadKg <= 0 ? {} : { loadKg: set.loadKg }),
    }));
}

const doneSetsOf = (exercise: ExerciseLog): number =>
  exercise.done ? exercise.sets.length : exercise.sets.filter((set) => set.done).length;

/** Historique, de la séance la plus récente à la plus ancienne (même jour : identifiant). */
export function sessionHistory(
  logs: readonly SessionLog[],
  plans: readonly WeeklyTrainingPlan[],
): SessionHistoryEntry[] {
  const titles = new Map<string, string>();
  for (const plan of plans) {
    for (const session of plan.sessions)
      titles.set(`${plan.weekStart}:${session.id}`, session.title);
  }
  return [...logs]
    .sort((a, b) => (a.date === b.date ? (a.id < b.id ? 1 : -1) : a.date < b.date ? 1 : -1))
    .map((log) => {
      const title = titles.get(log.id);
      return {
        id: log.id,
        weekStart: log.weekStart,
        sessionId: log.sessionId,
        date: log.date,
        status: log.status,
        ...(title === undefined ? {} : { title }),
        exerciseCount: log.exercises.length,
        doneSets: log.exercises.reduce((sum, exercise) => sum + doneSetsOf(exercise), 0),
        ...(log.effort === undefined ? {} : { effort: log.effort }),
        exercises: log.exercises
          .map((exercise) => ({
            exerciseId: exercise.exerciseId,
            sets: doneSetDetails(exercise),
          }))
          .filter((exercise) => exercise.sets.length > 0),
      };
    });
}
