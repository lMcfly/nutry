import { describe, expect, it } from 'vitest';
import { FixedClock, createInMemoryPorts } from '../testing';
import { createUseCases } from '.';
import type { UseCases } from '.';
import { TRAINING_MESSAGES } from './training';
import { DEVICE_KEYS } from './settings';
import { EXERCISE_FIXTURES } from '@domain/testing/exercises.fixtures';
import { FIXTURE_RECIPES, makeProfile } from '@domain/testing/fixtures';
import {
  CUSTOM_SESSION_RULES,
  CUSTOM_SESSION_TEXTS,
  defaultTrainingInput,
  type CustomSessionSpec,
  type TrainingProfileInput,
} from '@domain/training';
import type { Profile } from '@domain/profile';

/** Mercredi 25 novembre 2026 : la semaine du lundi 23. */
const NOW = '2026-11-25T10:00:00.000Z';

function build() {
  const ports = createInMemoryPorts({
    recipes: FIXTURE_RECIPES,
    exercises: EXERCISE_FIXTURES,
    clock: new FixedClock(NOW),
  });
  return { ports, uc: createUseCases(ports) };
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

const SPEC: CustomSessionSpec = {
  groups: ['dos', 'biceps'],
  families: ['sans-materiel', 'petit-materiel'],
  minutes: 30,
};

async function weekOf(uc: UseCases) {
  const view = await uc.getTrainingWeek();
  if (view.status !== 'ready') throw new Error(view.status);
  return view;
}

describe('bibliothèque d’exercices', () => {
  it('range tout le catalogue, signale ce qui est déconseillé et mémorise les filtres', async () => {
    const { uc, ports } = await setup({ level: 'debutant', style: 'corps-entier' });
    const library = await uc.getExerciseLibrary();
    if (library.status !== 'ready') throw new Error(library.status);
    expect(library.entries).toHaveLength(EXERCISE_FIXTURES.length);
    const names = library.entries.map((e) => e.exercise.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, 'fr')));
    const squat = library.entries.find((e) => e.exercise.id === 'squat-barre');
    expect(squat).toMatchObject({ group: 'quadriceps', family: 'barre-banc', suitable: false });
    expect(library.entries.find((e) => e.exercise.id === 'pompes-murales')?.suitable).toBe(true);
    expect(library.filters).toEqual({ families: [] });
    expect(library.profileFamilies).toEqual(['petit-materiel']);
    expect(library.sessionMinutes).toBe(45);

    uc.saveLibraryFilters({ families: ['machines', 'inconnu' as 'machines'], level: 'debutant' });
    expect(JSON.parse(ports.device.get('local', DEVICE_KEYS.libraryFilters) ?? '')).toEqual({
      families: ['machines'],
      level: 'debutant',
    });
    const again = await uc.getExerciseLibrary();
    expect(again.status === 'ready' && again.filters).toEqual({
      families: ['machines'],
      level: 'debutant',
    });
    uc.saveLibraryFilters({ families: ['sans-materiel'], level: 'expert' as 'debutant' });
    const third = await uc.getExerciseLibrary();
    expect(third.status === 'ready' && third.filters).toEqual({ families: ['sans-materiel'] });
  });

  it('ignore des filtres illisibles et suit l’état du Sport', async () => {
    const { uc, ports } = await setup();
    ports.device.set('local', DEVICE_KEYS.libraryFilters, '{oups');
    const broken = await uc.getExerciseLibrary();
    expect(broken.status === 'ready' && broken.filters).toEqual({ families: [] });
    ports.device.set('local', DEVICE_KEYS.libraryFilters, '"texte"');
    const text = await uc.getExerciseLibrary();
    expect(text.status === 'ready' && text.filters).toEqual({ families: [] });
    ports.device.set('local', DEVICE_KEYS.libraryFilters, '{"families":"x"}');
    const odd = await uc.getExerciseLibrary();
    expect(odd.status === 'ready' && odd.filters).toEqual({ families: [] });

    const fresh = build();
    expect(await fresh.uc.getExerciseLibrary()).toEqual({ status: 'no-profile' });
    await fresh.uc.saveProfile(makeProfile());
    expect(await fresh.uc.getExerciseLibrary()).toEqual({ status: 'inactive' });
    expect(await fresh.uc.previewCustomSession(SPEC)).toEqual({ status: 'inactive' });
    expect(await fresh.uc.saveCustomSession(SPEC)).toEqual({ status: 'inactive' });
  });
});

describe('séance composée en trois touchers', () => {
  it('prévisualise sans rien écrire, puis ajoute la séance à aujourd’hui', async () => {
    const { uc } = await setup();
    const before = await weekOf(uc);
    const preview = await uc.previewCustomSession(SPEC);
    if (preview.status !== 'ready') throw new Error(preview.status);
    expect(preview.session.title).toBe('Dos et biceps');
    expect(preview.session.id).toBe('p1');
    expect(preview.weekStart).toBe('2026-11-23');
    for (const item of preview.session.main) {
      expect(preview.exercises[item.exerciseId]).toBeDefined();
    }
    expect((await weekOf(uc)).plan.sessions).toEqual(before.plan.sessions);

    const saved = await uc.saveCustomSession(SPEC);
    expect(saved).toEqual({ status: 'saved', ref: { weekStart: '2026-11-23', sessionId: 'p1' } });
    const after = await weekOf(uc);
    const added = after.plan.sessions.find((s) => s.id === 'p1');
    expect(added).toMatchObject({ kind: 'perso', dayIndex: 2, date: '2026-11-25' });
    expect(after.plan.sessions.map((s) => s.dayIndex)).toEqual(
      [...after.plan.sessions.map((s) => s.dayIndex)].sort((a, b) => a - b),
    );
    // Elle se lance comme une séance du programme.
    const session = await uc.startSession({ weekStart: '2026-11-23', sessionId: 'p1' });
    expect(session.status).toBe('ready');
    // La suivante porte le numéro 2.
    const next = await uc.saveCustomSession({ ...SPEC, groups: ['mobilite'] });
    expect(next.status === 'saved' && next.ref.sessionId).toBe('p2');
  });

  it('garde un choix fait à la main et refuse un exercice non adapté', async () => {
    const { uc } = await setup();
    const preview = await uc.previewCustomSession(SPEC);
    if (preview.status !== 'ready') throw new Error(preview.status);
    const ids = [preview.addable[0]?.id ?? '', ...preview.session.main.map((m) => m.exerciseId)];
    const manual = await uc.previewCustomSession({ ...SPEC, exerciseIds: ids });
    expect(manual.status === 'ready' && manual.session.main.map((m) => m.exerciseId)).toEqual(ids);
    expect(await uc.saveCustomSession({ ...SPEC, exerciseIds: ['presse-a-cuisses'] })).toEqual({
      status: 'invalid',
      message: CUSTOM_SESSION_TEXTS.invalidExercise,
    });
    expect(
      (await uc.previewCustomSession({ ...SPEC, groups: 'dos' as unknown as ['dos'] })).status,
    ).toBe('invalid');
    expect(
      (
        await uc.previewCustomSession({
          ...SPEC,
          families: 'x' as unknown as [],
          exerciseIds: 'y' as unknown as [],
        })
      ).status,
    ).toBe('ready');
  });

  it('respecte les 48 h : un groupe travaillé hier attend', async () => {
    const { uc } = await setup({ style: 'corps-entier' });
    const view = await weekOf(uc);
    const monday = view.plan.sessions[0];
    if (!monday) throw new Error('séance attendue');
    // Séance du lundi faite… mardi : le dos a travaillé hier.
    const ref = { weekStart: view.plan.weekStart, sessionId: monday.id };
    await uc.startSession(ref);
    for (const item of monday.main) await uc.markExerciseDone({ ...ref, slotId: item.slotId });
    const result = await uc.previewCustomSession({ ...SPEC, groups: ['dos'] });
    expect(result.status).toBe('empty');
  });

  it('plafonne les séances ajoutées dans la semaine', async () => {
    const { uc } = await setup();
    for (let i = 0; i < CUSTOM_SESSION_RULES.maxPerWeek; i += 1) {
      expect((await uc.saveCustomSession({ ...SPEC, groups: ['mobilite'] })).status).toBe('saved');
    }
    expect(await uc.saveCustomSession({ ...SPEC, groups: ['mobilite'] })).toEqual({
      status: 'unavailable',
      message: TRAINING_MESSAGES.tooManyCustom,
    });
  });

  it('garde les séances ajoutées quand le programme se régénère', async () => {
    const { uc } = await setup();
    await uc.saveCustomSession(SPEC);
    expect((await uc.setTrainingEquipment(['sans-materiel'])).status).toBe('active');
    const after = await weekOf(uc);
    expect(after.origin).toBe('regenerated');
    expect(after.plan.sessions.some((s) => s.id === 'p1' && s.kind === 'perso')).toBe(true);
  });
});

describe('matériel en puces et style', () => {
  it('change le matériel d’un toucher, le programme suit', async () => {
    const { uc } = await setup();
    const first = await weekOf(uc);
    expect(first.families).toEqual(['petit-materiel']);
    const saved = await uc.setTrainingEquipment(['machines', 'barre-banc']);
    if (saved.status !== 'active') throw new Error(saved.status);
    expect(saved.profile.setting).toBe('salle');
    expect(saved.families).toEqual(['machines', 'barre-banc']);
    expect(saved.profile.equipment).toContain('machine');
    const second = await weekOf(uc);
    expect(second.origin).toBe('regenerated');
    expect(second.families).toEqual(['machines', 'barre-banc']);
    expect(await uc.setTrainingEquipment(['jetpack' as 'machines'])).toEqual({
      status: 'unavailable',
      message: TRAINING_MESSAGES.invalidEquipment,
    });
    expect((await uc.setTrainingEquipment([])).status).toBe('unavailable');
  });

  it('sans profil : rien ; Sport inactif : l’onboarding', async () => {
    const fresh = build();
    expect(await fresh.uc.setTrainingEquipment(['machines'])).toEqual({ status: 'no-profile' });
    await fresh.uc.saveProfile(makeProfile());
    expect((await fresh.uc.setTrainingEquipment(['machines'])).status).toBe('inactive');
  });

  it('applique le style par groupe et le refuse pendant la grossesse', async () => {
    const { uc } = await setup({ style: 'par-groupe' });
    const view = await weekOf(uc);
    expect(view.style).toBe('par-groupe');
    expect(view.plan.split).toBe('groupes');
    expect(view.plan.sessions.map((s) => s.title)).toEqual([
      'Pecs, épaules et triceps',
      'Dos et biceps',
      'Jambes et abdos',
    ]);

    const env = build();
    await env.uc.saveProfile(makeProfile({ sex: 'femme', pregnantOrBreastfeeding: true }));
    const refused = await env.uc.saveTrainingProfile({
      ...defaultTrainingInput(),
      style: 'par-groupe',
    });
    expect(refused.status).toBe('invalid');
    const profile = await env.uc.getTrainingProfile();
    expect(profile.status === 'inactive' && profile.defaults.style).toBe('corps-entier');
  });
});
