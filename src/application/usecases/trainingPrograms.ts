import { addDays, startOfWeek } from '@domain/shared';
import {
  EXPRESS_IDS,
  EXPRESS_SESSIONS,
  EXPRESS_TEXTS,
  MAX_EXPRESS_PER_WEEK,
  PROGRAM_IDS,
  TRAINING_PROGRAMS,
  avoidedExerciseIds,
  buildExpressSession,
  exerciseProgress,
  expressAvailability,
  expressById,
  mostPracticedExercises,
  planProgramWeek,
  programAvailability,
  programById,
  programWeeks,
  resolveExpressItems,
} from '@domain/training';
import type {
  Exercise,
  ExerciseProgress,
  ExpressAvailability,
  ExpressId,
  ExpressSessionDef,
  ProgramAvailability,
  ProgramId,
  TrainingProfile,
  TrainingProgram,
} from '@domain/training';
import type { NoProfile, ResolvedPorts, SerialRunner } from './context';
import {
  TRAINING_FAILURE_MESSAGES,
  byDay,
  ensureWeek,
  loadContext,
  programStatusOf,
} from './training';
import type {
  ProgramStatus,
  SessionRef,
  SportInactive,
  TrainingContext,
  TrainingFailure,
  TrainingUnavailable,
} from './training';

/**
 * Cas d'usage des programmes prêts à l'emploi, des séances express et des courbes de
 * progression (ADR 0015, complément « progression et programmes »). Les écritures passent par le
 * verrou sériel ; les échecs de stockage rendent un message doux.
 */

export const PROGRAM_MESSAGES = {
  unknown: 'Ce programme n’existe pas (ou plus).',
  unknownExpress: 'Cette séance express n’existe pas (ou plus).',
  needsConfirmation:
    'Confirme d’abord que ce programme correspond à ta situation (après une naissance, avec le feu vert de ta sage-femme ou de ton médecin).',
  noProgram: 'Aucun programme n’est en cours.',
} as const;

/** Une semaine de l'aperçu d'un programme : son repère et ses séances (exercices adaptés). */
export interface ProgramWeekPreview {
  readonly week: number;
  readonly focus: string;
  /** « 3 × 10–12 » pour les créneaux principaux de la semaine. */
  readonly sets: number;
  readonly reps: readonly [number, number];
  readonly sessions: readonly {
    readonly title: string;
    readonly exercises: readonly Exercise[];
  }[];
}

export interface ProgramCard {
  readonly program: TrainingProgram;
  readonly weeks: number;
  readonly availability: ProgramAvailability;
  /** Durée estimée d'une séance pour ce profil (de la première à la dernière semaine). */
  readonly minutes: { readonly min: number; readonly max: number };
  /** Mannequin de couverture (absent si l'exercice n'est plus au catalogue). */
  readonly cover: Exercise | undefined;
  /** Semaines de l'aperçu, avec les exercices adaptés à ce profil. */
  readonly preview: readonly ProgramWeekPreview[];
  readonly active: boolean;
  readonly completed: boolean;
}

export interface ExpressCard {
  readonly session: ExpressSessionDef;
  readonly availability: ExpressAvailability;
  readonly cover: Exercise | undefined;
  /** Durée estimée pour ce profil (minutes). */
  readonly minutes: number;
  /** Exercices adaptés à ce profil (remplacements compris). */
  readonly exercises: readonly Exercise[];
}

export interface ProgramsView {
  readonly status: 'ready';
  readonly programs: readonly ProgramCard[];
  readonly express: readonly ExpressCard[];
  readonly current: ProgramStatus | undefined;
  /** Les garde-fous demandent encore une lecture (« J'ai compris ») avant une séance. */
  readonly needsAcknowledgement: boolean;
}

export type ProgramsResult = NoProfile | SportInactive | ProgramsView | TrainingFailure;

export type StartProgramResult =
  | NoProfile
  | SportInactive
  | TrainingFailure
  | TrainingUnavailable
  | { readonly status: 'started'; readonly program: ProgramStatus };

export type EndProgramResult =
  | NoProfile
  | SportInactive
  | TrainingFailure
  | TrainingUnavailable
  | {
      readonly status: 'ended';
      /** Vrai si le programme est allé à son terme (il rejoint les programmes terminés). */
      readonly completed: boolean;
    };

export type StartExpressResult =
  | NoProfile
  | SportInactive
  | TrainingFailure
  | TrainingUnavailable
  | { readonly status: 'saved'; readonly ref: SessionRef };

export interface ProgressExerciseView extends ExerciseProgress {
  readonly exercise: Exercise;
}

export interface TrainingProgressView {
  /** Exercices les plus pratiqués, avec leur courbe (du plus pratiqué au moins pratiqué). */
  readonly exercises: readonly ProgressExerciseView[];
}

export interface TrainingProgramUseCases {
  /** Catalogue des programmes et des séances express, adaptés au profil (grisés avec la raison). */
  readonly getPrograms: () => Promise<ProgramsResult>;
  /** Commence un programme cette semaine : il remplace le planning automatique. */
  readonly startProgram: (input: {
    readonly id: ProgramId;
    /** Confirmation d'un programme réservé (après une naissance). */
    readonly confirmed?: boolean;
  }) => Promise<StartProgramResult>;
  /**
   * Quitte le programme (retour au planning automatique) ; s'il est terminé, il rejoint les
   * programmes menés à leur terme.
   */
  readonly endProgram: () => Promise<EndProgramResult>;
  /** Ajoute la séance express à aujourd'hui, prête à lancer. */
  readonly startExpressSession: (id: ExpressId) => Promise<StartExpressResult>;
  /** Courbes des exercices les plus pratiqués (« Mes séances »). */
  readonly getTrainingProgress: () => Promise<TrainingProgressView>;
  /** Courbe d'un exercice (tuto d'un exercice déjà pratiqué) ; `undefined` sans historique. */
  readonly getExerciseProgress: (exerciseId: string) => Promise<ExerciseProgress | undefined>;
}

const unavailable = (message: string): TrainingUnavailable => ({ status: 'unavailable', message });

/** Aperçu d'un programme pour ce profil : chaque semaine planifiée (exercices adaptés). */
function programCard(
  ctx: TrainingContext,
  program: TrainingProgram,
  weekStart: string,
  today: string,
  avoided: ReturnType<typeof avoidedExerciseIds>,
): ProgramCard {
  const weeks = programWeeks(program);
  const preview: ProgramWeekPreview[] = [];
  const durations: number[] = [];
  for (let week = 1; week <= weeks; week += 1) {
    const plan = planProgramWeek({
      program,
      active: { id: program.id, startedOn: addDays(weekStart, -7 * (week - 1)) },
      weekStart,
      profile: ctx.profile,
      training: ctx.training,
      catalog: ctx.catalog,
      logs: [],
      painReports: avoided.map((exerciseId) => ({
        id: `${today}:${exerciseId}`,
        date: today,
        exerciseId,
        muscles: [],
      })),
      today,
    });
    const dose = program.progression[week - 1];
    for (const session of plan.sessions) durations.push(session.estimatedMinutes);
    preview.push({
      week,
      focus: dose?.focus ?? '',
      sets: dose?.sets ?? 0,
      reps: dose?.reps ?? [0, 0],
      sessions: plan.sessions
        .filter((session, i, all) => all.findIndex((s) => s.title === session.title) === i)
        .map((session) => ({
          title: session.title,
          exercises: session.main
            .map((item) => ctx.byId.get(item.exerciseId))
            .filter((exercise): exercise is Exercise => exercise !== undefined),
        })),
    });
  }
  return {
    program,
    weeks,
    availability: programAvailability(program, ctx.profile, ctx.training, ctx.safety),
    minutes: { min: Math.min(...durations), max: Math.max(...durations) },
    cover: ctx.byId.get(program.cover),
    preview,
    active: ctx.training.program?.id === program.id,
    completed: (ctx.training.completedPrograms ?? []).some((done) => done.id === program.id),
  };
}

function expressCard(
  ctx: TrainingContext,
  session: ExpressSessionDef,
  avoided: readonly string[],
): ExpressCard {
  const context = {
    training: ctx.training,
    safety: ctx.safety,
    catalog: ctx.catalog,
    avoidedExerciseIds: avoided,
  };
  const items = resolveExpressItems(session, context);
  const built = buildExpressSession(session, {
    ...context,
    id: 'e0',
    weekStart: '2026-01-05',
    date: '2026-01-05',
  });
  return {
    session,
    availability: expressAvailability(session, context),
    cover: ctx.byId.get(session.cover),
    minutes: built.estimatedMinutes,
    exercises: items
      .map((item) => ctx.byId.get(item.exerciseId))
      .filter((exercise): exercise is Exercise => exercise !== undefined),
  };
}

export function createTrainingProgramUseCases(
  ports: ResolvedPorts,
  serial: SerialRunner,
): TrainingProgramUseCases {
  const run = <T>(kind: 'load' | 'save', task: () => Promise<T>): Promise<T | TrainingFailure> =>
    serial(async () => {
      try {
        return await task();
      } catch {
        return { status: 'failed', message: TRAINING_FAILURE_MESSAGES[kind] } as const;
      }
    });

  const saveTraining = (training: TrainingProfile) => ports.training.saveProfile(training);

  return {
    getPrograms: () =>
      run('load', async (): Promise<ProgramsResult> => {
        const loaded = await loadContext(ports);
        if (loaded.status !== 'ready') return loaded;
        const { ctx } = loaded;
        const today = ports.clock.today();
        const weekStart = startOfWeek(today);
        const avoided = avoidedExerciseIds(await ports.painReports.list(), today);
        const { plan } = await ensureWeek(ports, ctx);
        const weekLogs = await ports.sessionLogs.listByWeek(plan.weekStart);
        return {
          status: 'ready',
          programs: TRAINING_PROGRAMS.map((program) =>
            programCard(ctx, program, weekStart, today, avoided),
          ),
          express: EXPRESS_SESSIONS.map((session) => expressCard(ctx, session, avoided)),
          current: programStatusOf(ctx.training, plan, weekLogs),
          needsAcknowledgement:
            ctx.safety.requiresAcknowledgement && ctx.training.safetyAcknowledgedOn === undefined,
        };
      }),

    startProgram: ({ id, confirmed }) =>
      run('save', async (): Promise<StartProgramResult> => {
        if (!(PROGRAM_IDS as readonly string[]).includes(id)) {
          return unavailable(PROGRAM_MESSAGES.unknown);
        }
        const loaded = await loadContext(ports);
        if (loaded.status !== 'ready') return loaded;
        const { ctx } = loaded;
        const program = programById(id);
        const availability = programAvailability(program, ctx.profile, ctx.training, ctx.safety);
        if (availability.status === 'locked') return unavailable(availability.message);
        if (availability.status === 'confirm' && confirmed !== true) {
          return unavailable(PROGRAM_MESSAGES.needsConfirmation);
        }
        const training: TrainingProfile = {
          ...ctx.training,
          program: {
            id,
            startedOn: startOfWeek(ports.clock.today()),
            ...(availability.status === 'confirm' ? { confirmed: true } : {}),
          },
        };
        await saveTraining(training);
        const next = { ...ctx, training };
        const { plan } = await ensureWeek(ports, next);
        const status = programStatusOf(training, plan, []);
        /* c8 ignore next */
        if (!status) return unavailable(PROGRAM_MESSAGES.unknown);
        return { status: 'started', program: status };
      }),

    endProgram: () =>
      run('save', async (): Promise<EndProgramResult> => {
        const loaded = await loadContext(ports);
        if (loaded.status !== 'ready') return loaded;
        const { ctx } = loaded;
        if (!ctx.training.program) return unavailable(PROGRAM_MESSAGES.noProgram);
        const { plan } = await ensureWeek(ports, ctx);
        const status = programStatusOf(
          ctx.training,
          plan,
          await ports.sessionLogs.listByWeek(plan.weekStart),
        );
        const completed = status?.finished === true;
        const { program, ...rest } = ctx.training;
        const training: TrainingProfile = completed
          ? {
              ...rest,
              completedPrograms: [
                ...(ctx.training.completedPrograms ?? []),
                { id: program.id, completedOn: ports.clock.today() },
              ].slice(-200),
            }
          : rest;
        await saveTraining(training);
        // Le planning automatique reprend tout de suite (l'empreinte a changé).
        await ensureWeek(ports, { ...ctx, training });
        return { status: 'ended', completed };
      }),

    startExpressSession: (id) =>
      run('save', async (): Promise<StartExpressResult> => {
        const def = (EXPRESS_IDS as readonly string[]).includes(id) ? expressById(id) : undefined;
        if (!def) return unavailable(PROGRAM_MESSAGES.unknownExpress);
        const loaded = await loadContext(ports);
        if (loaded.status !== 'ready') return loaded;
        const { ctx } = loaded;
        const today = ports.clock.today();
        const avoided = avoidedExerciseIds(await ports.painReports.list(), today);
        const context = {
          training: ctx.training,
          safety: ctx.safety,
          catalog: ctx.catalog,
          avoidedExerciseIds: avoided,
        };
        const availability = expressAvailability(def, context);
        if (availability.status === 'locked') return unavailable(availability.message);
        const { plan } = await ensureWeek(ports, ctx);
        const express = plan.sessions.filter((session) => session.kind === 'express');
        if (express.length >= MAX_EXPRESS_PER_WEEK) {
          return unavailable(EXPRESS_TEXTS.tooMany(MAX_EXPRESS_PER_WEEK));
        }
        const next = Math.max(0, ...express.map((session) => Number(session.id.slice(1)) || 0)) + 1;
        const session = buildExpressSession(def, {
          ...context,
          id: `e${next}`,
          weekStart: plan.weekStart,
          date: today,
        });
        await ports.training.savePlan({
          ...plan,
          sessions: [...plan.sessions, session].sort(byDay),
        });
        return { status: 'saved', ref: { weekStart: plan.weekStart, sessionId: session.id } };
      }),

    async getTrainingProgress() {
      try {
        const [logs, catalog] = await Promise.all([
          ports.sessionLogs.listAll(),
          ports.exercises.getExercises(),
        ]);
        const byId = new Map(catalog.map((exercise) => [exercise.id, exercise]));
        return {
          exercises: mostPracticedExercises(logs, (id) => byId.get(id)?.measure).map((curve) => ({
            ...curve,
            exercise: byId.get(curve.exerciseId) as Exercise,
          })),
        };
      } catch {
        return { exercises: [] };
      }
    },

    async getExerciseProgress(exerciseId) {
      try {
        const [logs, catalog] = await Promise.all([
          ports.sessionLogs.listAll(),
          ports.exercises.getExercises(),
        ]);
        const exercise = catalog.find((e) => e.id === exerciseId);
        return exercise ? exerciseProgress(logs, exercise.id, exercise.measure) : undefined;
      } catch {
        return undefined;
      }
    },
  };
}
