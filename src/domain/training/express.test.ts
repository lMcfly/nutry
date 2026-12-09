import { describe, expect, it } from 'vitest';
import type { Profile } from '../profile';
import { EXERCISE_FIXTURES } from '../testing/exercises.fixtures';
import { makeProfile } from '../testing/fixtures';
import { TODAY, WEEK, makeTraining } from '../testing/training.fixtures';
import {
  EXPRESS_SESSIONS,
  EXPRESS_TEXTS,
  buildExpressSession,
  expressAvailability,
  expressById,
  expressMinutes,
  resolveExpressItems,
  type ExpressContext,
} from './express';
import { assessTrainingSafety } from './safety';
import { EXPRESS_IDS, TRAINING_LEVELS, type PregnancyStage } from './training.constants';
import type { Exercise, TrainingProfile } from './training.types';

const BY_ID = new Map(EXERCISE_FIXTURES.map((e) => [e.id, e]));

const HEALTH: readonly { name: string; profile: Partial<Profile>; stage?: PregnancyStage }[] = [
  { name: 'adulte', profile: {} },
  { name: '75 ans', profile: { age: 75 } },
  { name: 'condition', profile: { healthCondition: true } },
  { name: '15 ans', profile: { age: 15 } },
  { name: 'grossesse', profile: { sex: 'femme', pregnantOrBreastfeeding: true } },
  {
    name: 'post-partum',
    profile: { sex: 'femme', pregnantOrBreastfeeding: true },
    stage: 'post-partum',
  },
];

function contextFor(
  health: (typeof HEALTH)[number],
  overrides: Partial<TrainingProfile> = {},
  catalog: readonly Exercise[] = EXERCISE_FIXTURES,
): ExpressContext {
  const training = makeTraining({
    setting: 'maison',
    ...(health.stage ? { pregnancyStage: health.stage } : {}),
    ...overrides,
  });
  return {
    training,
    safety: assessTrainingSafety(makeProfile(health.profile), training),
    catalog,
    avoidedExerciseIds: [],
  };
}

describe('catalogue des séances express', () => {
  it('une séance par identifiant, courte, avec une description d’une ligne', () => {
    expect(EXPRESS_SESSIONS.map((s) => s.id).sort()).toEqual([...EXPRESS_IDS].sort());
    for (const def of EXPRESS_SESSIONS) {
      expect(def.minutes).toBeLessThanOrEqual(15);
      expect(def.description).not.toMatch(/\n|%/);
      expect(expressById(def.id)).toBe(def);
    }
  });
});

describe('séances express, propriétés (toutes × profils santé × niveaux)', () => {
  for (const health of HEALTH) {
    it(`${health.name} : aucun exercice exclu, grisée avec sa raison sinon`, () => {
      for (const level of TRAINING_LEVELS) {
        const context = contextFor(health, { level });
        for (const def of EXPRESS_SESSIONS) {
          const session = buildExpressSession(def, {
            ...context,
            id: 'e1',
            weekStart: WEEK,
            date: TODAY,
          });
          const where = `${def.id}, ${level}`;
          expect(session.kind).toBe('express');
          expect(session.dayIndex).toBe(2);
          expect(session.warmup).toEqual([]);
          const excluded = [...context.safety.excludedTags, ...(def.excludedTags ?? [])];
          for (const item of session.main) {
            const exercise = BY_ID.get(item.exerciseId) as Exercise;
            expect(
              exercise.tags.filter((t) => excluded.includes(t)),
              where,
            ).toEqual([]);
            if (exercise.kind === 'force' && item.prescription.target.measure === 'repetitions') {
              expect(item.prescription.target.minReps).toBeGreaterThanOrEqual(
                context.safety.minReps,
              );
            }
          }
          expect(new Set(session.main.map((m) => m.exerciseId)).size).toBe(session.main.length);
          const availability = expressAvailability(def, context);
          if (availability.status === 'available') {
            expect(session.main.length, where).toBeGreaterThanOrEqual(
              Math.ceil(def.items.length / 2),
            );
          } else {
            expect(availability.message.length).toBeGreaterThan(10);
          }
        }
      }
    });
  }

  it('« Avant de courir » est grisée quand l’impact est exclu', () => {
    const def = expressById('avant-de-courir');
    if (!def) throw new Error('séance manquante');
    expect(expressAvailability(def, contextFor(HEALTH[0] as (typeof HEALTH)[number]))).toEqual({
      status: 'available',
    });
    expect(expressAvailability(def, contextFor(HEALTH[4] as (typeof HEALTH)[number]))).toEqual({
      status: 'locked',
      message: EXPRESS_TEXTS.impact,
    });
  });

  it('« Cardio doux » ne propose jamais de saut', () => {
    const def = expressById('cardio-doux');
    if (!def) throw new Error('séance manquante');
    const items = resolveExpressItems(def, contextFor(HEALTH[0] as (typeof HEALTH)[number]));
    for (const item of items) expect(BY_ID.get(item.exerciseId)?.tags).not.toContain('impact');
  });

  it('trop peu d’exercices adaptés : grisée', () => {
    const def = expressById('jambes-express');
    if (!def) throw new Error('séance manquante');
    const thin = contextFor(HEALTH[0] as (typeof HEALTH)[number], {}, []);
    expect(expressAvailability(def, thin)).toEqual({
      status: 'locked',
      message: EXPRESS_TEXTS.tooFew,
    });
    expect(EXPRESS_TEXTS.tooMany(7)).toMatch(/7/);
  });

  it('matériel manquant : grisée', () => {
    const def = {
      ...(expressById('jambes-express') as NonNullable<ReturnType<typeof expressById>>),
      equipment: ['machines'] as const,
    };
    expect(expressAvailability(def, contextFor(HEALTH[0] as (typeof HEALTH)[number]))).toEqual({
      status: 'locked',
      message: EXPRESS_TEXTS.materiel,
    });
  });

  it('durée estimée : travail, repos et enchaînements', () => {
    expect(expressMinutes([])).toBe(1);
    const def = expressById('special-dos');
    if (!def) throw new Error('séance manquante');
    const items = resolveExpressItems(def, contextFor(HEALTH[0] as (typeof HEALTH)[number]));
    expect(expressMinutes(items)).toBeGreaterThan(3);
  });
});
