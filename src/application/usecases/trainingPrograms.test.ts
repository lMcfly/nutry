import { describe, expect, it } from 'vitest';
import { FixedClock, createInMemoryPorts } from '../testing';
import { createUseCases } from '.';
import type { UseCases } from '.';
import { PROGRAM_MESSAGES } from './trainingPrograms';
import { EXERCISE_FIXTURES } from '@domain/testing/exercises.fixtures';
import { FIXTURE_RECIPES, makeProfile } from '@domain/testing/fixtures';
import {
  EXPRESS_TEXTS,
  MAX_EXPRESS_PER_WEEK,
  PROGRAM_IDS,
  defaultTrainingInput,
  type TrainingProfileInput,
} from '@domain/training';
import type { Profile } from '@domain/profile';

/** Mercredi 25 novembre 2026 : la semaine du lundi 23. */
const NOW = '2026-11-25T10:00:00.000Z';

function build() {
  const clock = new FixedClock(NOW);
  const ports = createInMemoryPorts({
    recipes: FIXTURE_RECIPES,
    exercises: EXERCISE_FIXTURES,
    clock,
  });
  return { ports, clock, uc: createUseCases(ports) };
}

async function setup(
  input: Partial<TrainingProfileInput> = {},
  profile: Partial<Profile> = {},
): Promise<ReturnType<typeof build>> {
  const env = build();
  await env.uc.saveProfile(makeProfile(profile));
  const saved = await env.uc.saveTrainingProfile({
    ...defaultTrainingInput(),
    setting: 'maison-equipee',
    equipment: ['tapis', 'halteres', 'elastique'],
    level: 'intermediaire',
    sessionMinutes: 45,
    ...input,
  });
  expect(saved.status).toBe('saved');
  return env;
}

async function weekOf(uc: UseCases) {
  const view = await uc.getTrainingWeek();
  if (view.status !== 'ready') throw new Error(view.status);
  return view;
}

/** Fait toutes les séries d'une séance et la termine. */
async function doSession(uc: UseCases, weekStart: string, sessionId: string) {
  const started = await uc.startSession({ weekStart, sessionId });
  if (started.status !== 'ready') throw new Error(started.status);
  for (const item of started.session.main) {
    const done = await uc.markExerciseDone({ weekStart, sessionId, slotId: item.slotId });
    expect(done.status).toBe('ready');
  }
  return uc.completeSession({ weekStart, sessionId });
}

describe('programmes prêts à l’emploi', () => {
  it('liste les programmes et les séances express, adaptés au profil', async () => {
    const { uc } = await setup();
    const view = await uc.getPrograms();
    if (view.status !== 'ready') throw new Error(view.status);
    expect(view.programs.map((card) => card.program.id).sort()).toEqual([...PROGRAM_IDS].sort());
    const debuter = view.programs.find((card) => card.program.id === 'debuter-4-semaines');
    expect(debuter).toMatchObject({ weeks: 4, active: false, completed: false });
    expect(debuter?.availability.status).toBe('available');
    expect(debuter?.preview).toHaveLength(4);
    expect(debuter?.preview[0]?.sessions.map((s) => s.title)).toEqual([
      'Corps entier A',
      'Corps entier B',
    ]);
    expect(debuter?.minutes.min).toBeGreaterThan(0);
    expect(debuter?.minutes.max).toBeGreaterThanOrEqual(debuter?.minutes.min ?? 0);
    // Sans machines : le programme de salle est grisé avec sa raison.
    const salle = view.programs.find((card) => card.program.id === 'haut-du-corps-salle');
    expect(salle?.availability).toMatchObject({ status: 'locked', reason: 'materiel' });
    // Reprise après grossesse : à confirmer pour un profil sans post-partum.
    const reprise = view.programs.find((card) => card.program.id === 'reprise-post-partum');
    expect(reprise?.availability.status).toBe('confirm');
    expect(view.express).toHaveLength(10);
    expect(view.express.every((card) => card.minutes > 0)).toBe(true);
    expect(view.current).toBeUndefined();
  });

  it('suivi : remplace le planning automatique, « Semaine 1 sur 4 », puis quitter', async () => {
    const { uc, ports } = await setup();
    const started = await uc.startProgram({ id: 'debuter-4-semaines' });
    expect(started).toMatchObject({
      status: 'started',
      program: { id: 'debuter-4-semaines', week: 1, weeks: 4, finished: false },
    });
    expect(ports.state.training?.program).toEqual({
      id: 'debuter-4-semaines',
      startedOn: '2026-11-23',
    });
    const week = await weekOf(uc);
    expect(week.plan.split).toBe('programme');
    expect(week.plan.sessions.every((s) => s.kind === 'programme')).toBe(true);
    expect(week.program).toMatchObject({ title: 'Débuter en 4 semaines', week: 1, weeks: 4 });
    const programs = await uc.getPrograms();
    expect(programs.status === 'ready' && programs.current?.id).toBe('debuter-4-semaines');
    expect(
      programs.status === 'ready' &&
        programs.programs.find((c) => c.program.id === 'debuter-4-semaines')?.active,
    ).toBe(true);

    const ended = await uc.endProgram();
    expect(ended).toEqual({ status: 'ended', completed: false });
    const after = await weekOf(uc);
    expect(after.program).toBeUndefined();
    expect(after.plan.split).not.toBe('programme');
    expect(await uc.endProgram()).toEqual({
      status: 'unavailable',
      message: PROGRAM_MESSAGES.noProgram,
    });
  });

  it('semaine suivante : Semaine 2 ; au-delà du terme : terminé, rejoint les programmes faits', async () => {
    const { uc, clock, ports } = await setup();
    await uc.startProgram({ id: 'debuter-4-semaines' });
    clock.set('2026-12-02T10:00:00.000Z');
    expect((await weekOf(uc)).program).toMatchObject({ week: 2, finished: false });
    clock.set('2026-12-16T10:00:00.000Z');
    const last = await weekOf(uc);
    expect(last.program).toMatchObject({ week: 4, finished: false });
    clock.set('2026-12-23T10:00:00.000Z');
    const over = await weekOf(uc);
    expect(over.program).toMatchObject({
      week: 4,
      finished: true,
      next: { id: 'remise-en-forme-20', title: 'Remise en forme 20 min' },
    });
    // Le terme passé, le planning automatique a repris.
    expect(over.plan.split).not.toBe('programme');
    expect(await uc.endProgram()).toEqual({ status: 'ended', completed: true });
    expect(ports.state.training?.completedPrograms).toEqual([
      { id: 'debuter-4-semaines', completedOn: '2026-12-23' },
    ]);
    const programs = await uc.getPrograms();
    expect(
      programs.status === 'ready' &&
        programs.programs.find((c) => c.program.id === 'debuter-4-semaines')?.completed,
    ).toBe(true);
  });

  it('dernière semaine : toutes ses séances faites, le programme est terminé', async () => {
    const { uc, clock } = await setup();
    await uc.startProgram({ id: 'debuter-4-semaines' });
    clock.set('2026-12-18T10:00:00.000Z');
    const week = await weekOf(uc);
    expect(week.program).toMatchObject({ week: 4, finished: false });
    for (const session of week.plan.sessions) {
      const done = await doSession(uc, week.plan.weekStart, session.id);
      expect(done.status).toBe('completed');
    }
    expect((await weekOf(uc)).program?.finished).toBe(true);
  });

  it('garde-fous : grisé refusé, réservé à confirmer, identifiant inconnu', async () => {
    const { uc } = await setup();
    expect(await uc.startProgram({ id: 'haut-du-corps-salle' })).toMatchObject({
      status: 'unavailable',
    });
    expect(await uc.startProgram({ id: 'reprise-post-partum' })).toEqual({
      status: 'unavailable',
      message: PROGRAM_MESSAGES.needsConfirmation,
    });
    expect(await uc.startProgram({ id: 'inconnu' as 'debuter-4-semaines' })).toEqual({
      status: 'unavailable',
      message: PROGRAM_MESSAGES.unknown,
    });
    const confirmed = await uc.startProgram({ id: 'reprise-post-partum', confirmed: true });
    expect(confirmed.status).toBe('started');
  });

  it('post-partum : la reprise s’ouvre sans confirmation, les programmes soutenus sont grisés', async () => {
    const { uc, ports } = await setup(
      { pregnancyStage: 'post-partum' },
      { sex: 'femme', pregnantOrBreastfeeding: true },
    );
    const view = await uc.getPrograms();
    if (view.status !== 'ready') throw new Error(view.status);
    expect(view.programs.find((c) => c.program.id === 'reprise-post-partum')?.availability).toEqual(
      { status: 'available' },
    );
    expect(
      view.programs.find((c) => c.program.id === 'fessiers-jambes')?.availability,
    ).toMatchObject({ status: 'locked', reason: 'post-partum' });
    expect(view.needsAcknowledgement).toBe(true);
    await uc.startProgram({ id: 'reprise-post-partum' });
    expect(ports.state.training?.program?.confirmed).toBeUndefined();
  });

  it('sans profil ou sans Sport : rien à proposer', async () => {
    const env = build();
    expect(await env.uc.getPrograms()).toEqual({ status: 'no-profile' });
    await env.uc.saveProfile(makeProfile());
    expect(await env.uc.getPrograms()).toEqual({ status: 'inactive' });
    expect(await env.uc.startProgram({ id: 'debuter-4-semaines' })).toEqual({
      status: 'inactive',
    });
    expect(await env.uc.endProgram()).toEqual({ status: 'inactive' });
    expect(await env.uc.startExpressSession('pause-bureau')).toEqual({ status: 'inactive' });
  });

  it('stockage en panne : message doux', async () => {
    const { uc, ports } = await setup();
    ports.training.saveProfile = () => Promise.reject(new Error('plein'));
    expect((await uc.startProgram({ id: 'debuter-4-semaines' })).status).toBe('failed');
  });
});

describe('séances express', () => {
  it('se lance en un toucher, se joue et compte comme une séance (série de Nutry)', async () => {
    const { uc, ports } = await setup();
    const saved = await uc.startExpressSession('pause-bureau');
    if (saved.status !== 'saved') throw new Error(saved.status);
    expect(saved.ref).toEqual({ weekStart: '2026-11-23', sessionId: 'e1' });
    const week = await weekOf(uc);
    const session = week.plan.sessions.find((s) => s.id === 'e1');
    expect(session).toMatchObject({ kind: 'express', title: 'Pause bureau', dayIndex: 2 });
    const done = await doSession(uc, saved.ref.weekStart, saved.ref.sessionId);
    expect(done).toMatchObject({ status: 'completed', sessionsCompleted: 1 });
    expect(ports.state.companion).toMatchObject({ streak: 1, lastActiveDay: '2026-11-25' });
    // Une deuxième, puis la régénération de la semaine les garde toutes les deux.
    const second = await uc.startExpressSession('special-dos');
    expect(second.status === 'saved' && second.ref.sessionId).toBe('e2');
    await uc.setTrainingEquipment(['sans-materiel']);
    const after = await weekOf(uc);
    expect(after.plan.sessions.filter((s) => s.kind === 'express').map((s) => s.id)).toEqual([
      'e1',
      'e2',
    ]);
  });

  it('grisée : refusée avec sa raison ; inconnue ; plafond de la semaine', async () => {
    const pregnant = await setup(
      { style: 'corps-entier' },
      { sex: 'femme', pregnantOrBreastfeeding: true },
    );
    expect(await pregnant.uc.startExpressSession('avant-de-courir')).toEqual({
      status: 'unavailable',
      message: EXPRESS_TEXTS.impact,
    });
    const { uc } = await setup();
    expect(await uc.startExpressSession('inconnue' as 'pause-bureau')).toEqual({
      status: 'unavailable',
      message: PROGRAM_MESSAGES.unknownExpress,
    });
    for (let i = 0; i < MAX_EXPRESS_PER_WEEK; i += 1) {
      expect((await uc.startExpressSession('reveil-musculaire')).status).toBe('saved');
    }
    expect(await uc.startExpressSession('reveil-musculaire')).toEqual({
      status: 'unavailable',
      message: EXPRESS_TEXTS.tooMany(MAX_EXPRESS_PER_WEEK),
    });
  });
});

describe('progression et records', () => {
  it('courbes, dernière charge préremplie, record personnel et détail de l’historique', async () => {
    const { uc, clock } = await setup({ style: 'corps-entier' });
    const week = await weekOf(uc);
    const session = week.plan.sessions[0];
    if (!session) throw new Error('aucune séance');
    const loaded = session.main.find((item) =>
      EXERCISE_FIXTURES.find((e) => e.id === item.exerciseId)?.equipment.includes('halteres'),
    );
    const ref = { weekStart: week.plan.weekStart, sessionId: session.id };
    const first = await uc.startSession(ref);
    if (first.status !== 'ready') throw new Error(first.status);
    const target = loaded ?? session.main[0];
    if (!target) throw new Error('aucun exercice');
    const slot = { ...ref, slotId: target.slotId };
    const one = await uc.logSet({ ...slot, set: { index: 0, done: true, reps: 12, loadKg: 10 } });
    // Première fois : rien à battre.
    expect(one.status === 'ready' && one.record).toBeUndefined();
    await uc.logSet({ ...slot, set: { index: 1, done: true, reps: 10, loadKg: 12 } });
    await uc.completeSession(ref);

    // Semaine suivante : la même séance ; la dernière charge est connue, un record est battu.
    clock.set('2026-12-02T10:00:00.000Z');
    const next = await weekOf(uc);
    const again = next.plan.sessions.find((s) =>
      s.main.some((item) => item.exerciseId === target.exerciseId),
    );
    if (!again) throw new Error('exercice absent la semaine suivante');
    const ref2 = { weekStart: next.plan.weekStart, sessionId: again.id };
    const opened = await uc.startSession(ref2);
    if (opened.status !== 'ready') throw new Error(opened.status);
    expect(opened.lastLoads[target.exerciseId]).toBe(12);
    const item = again.main.find((m) => m.exerciseId === target.exerciseId);
    if (!item) throw new Error('créneau absent');
    const record = await uc.logSet({
      ...ref2,
      slotId: item.slotId,
      set: { index: 0, done: true, reps: 8, loadKg: 14 },
    });
    expect(record.status === 'ready' && record.record).toMatchObject({
      exerciseId: target.exerciseId,
      metric: 'charge',
      value: 14,
      previous: 12,
    });
    await uc.completeSession(ref2);

    const progress = await uc.getTrainingProgress();
    const curve = progress.exercises.find((c) => c.exerciseId === target.exerciseId);
    expect(curve?.points.map((p) => p.value)).toEqual([12, 14]);
    expect(curve?.summary).toEqual({ kind: 'charge', deltaKg: 2, since: '2026-11-25' });
    expect(curve?.exercise.id).toBe(target.exerciseId);
    expect((await uc.getExerciseProgress(target.exerciseId))?.sessions).toBe(2);
    expect(await uc.getExerciseProgress('inconnu')).toBeUndefined();

    const history = await uc.getTrainingHistory();
    const oldest = history.entries.at(-1);
    expect(oldest?.exercises[0]).toEqual({
      exerciseId: target.exerciseId,
      sets: [
        { reps: 12, loadKg: 10 },
        { reps: 10, loadKg: 12 },
      ],
    });
    expect(history.exerciseNames[target.exerciseId]).toBeDefined();
  });

  it('catalogue indisponible : courbes vides, historique sans noms', async () => {
    const { uc, ports } = await setup();
    ports.exercises.getExercises = () => Promise.reject(new Error('hors ligne'));
    expect(await uc.getTrainingProgress()).toEqual({ exercises: [] });
    expect(await uc.getExerciseProgress('pompes')).toBeUndefined();
    expect((await uc.getTrainingHistory()).exerciseNames).toEqual({});
  });
});
