import { describe, expect, it } from 'vitest';
import { makeProfile } from '@domain/testing/fixtures';
import { TODAY, WEEK, makeTraining } from '@domain/testing/training.fixtures';
import {
  EQUIPMENT_BY_SETTING,
  EQUIPMENT_SETTINGS,
  EXPRESS_SESSIONS,
  MIN_RECOVERY_DAYS,
  MUSCLE_GROUPS,
  TRAINING_LEVELS,
  TRAINING_PROGRAMS,
  WEEKLY_VOLUME,
  assessTrainingSafety,
  buildExpressSession,
  cyclicDayGap,
  expressAvailability,
  planProgramWeek,
  programAvailability,
  programSafety,
  programWeeks,
  weeklyVolumeByGroup,
  type Exercise,
  type PregnancyStage,
} from '@domain/training';
import type { Profile } from '@domain/profile';
import { addDays } from '@domain/shared';
import { StaticExerciseCatalog } from '../catalog/StaticExerciseCatalog';

/**
 * Programmes prêts à l'emploi et séances express avec le VRAI catalogue : chaque exercice cité
 * existe avec son schéma ; pour tous les programmes × profils santé × niveaux × cadres × semaines,
 * aucun exercice contre-indiqué, la règle des 48 h, les volumes dans les bornes ; pour toutes les
 * séances express × profils santé, aucun exercice contre-indiqué et une durée proche de
 * l'annonce.
 */
const catalog = await new StaticExerciseCatalog('/').getExercises();
const BY_ID = new Map(catalog.map((e) => [e.id, e]));

const HEALTH: readonly { name: string; profile: Partial<Profile>; stage?: PregnancyStage }[] = [
  { name: 'adulte', profile: {} },
  { name: '75 ans', profile: { age: 75 } },
  { name: 'condition', profile: { healthCondition: true } },
  { name: '15 ans', profile: { age: 15 } },
  {
    name: 'grossesse 1er trimestre',
    profile: { sex: 'femme', pregnantOrBreastfeeding: true },
    stage: 'premier-trimestre',
  },
  { name: 'grossesse', profile: { sex: 'femme', pregnantOrBreastfeeding: true } },
  {
    name: 'post-partum',
    profile: { sex: 'femme', pregnantOrBreastfeeding: true },
    stage: 'post-partum',
  },
];

describe('programmes : exercices cités', () => {
  it('chaque créneau nomme un exercice du catalogue, de ce schéma ; la couverture existe', () => {
    for (const program of TRAINING_PROGRAMS) {
      expect(BY_ID.has(program.cover), program.cover).toBe(true);
      for (const session of program.sessions) {
        for (const slot of session.slots) {
          expect(BY_ID.get(slot.exerciseId)?.pattern, `${program.id} : ${slot.exerciseId}`).toBe(
            slot.pattern,
          );
        }
      }
    }
    for (const session of EXPRESS_SESSIONS) {
      expect(BY_ID.has(session.cover), session.cover).toBe(true);
      for (const item of session.items) {
        expect(BY_ID.get(item.exerciseId)?.pattern, `${session.id} : ${item.exerciseId}`).toBe(
          item.pattern,
        );
      }
    }
  });

  it('la reprise après grossesse ne prévoit ni impact, ni crunch, ni haute intensité', () => {
    const program = TRAINING_PROGRAMS.find((p) => p.id === 'reprise-post-partum');
    for (const session of program?.sessions ?? []) {
      for (const slot of session.slots) {
        const tags = BY_ID.get(slot.exerciseId)?.tags ?? [];
        expect(tags).not.toContain('impact');
        expect(tags).not.toContain('flexion-tronc');
        expect(tags).not.toContain('haute-intensite');
      }
    }
  });
});

describe('programmes × profils santé × niveaux × cadres × semaines (vrai catalogue)', () => {
  for (const health of HEALTH) {
    it(health.name, () => {
      const profile = makeProfile(health.profile);
      for (const level of TRAINING_LEVELS) {
        for (const setting of EQUIPMENT_SETTINGS) {
          const training = makeTraining({
            level,
            setting,
            equipment: EQUIPMENT_BY_SETTING[setting],
            ...(health.stage ? { pregnancyStage: health.stage } : {}),
          });
          const safety = assessTrainingSafety(profile, training);
          for (const program of TRAINING_PROGRAMS) {
            const excluded = programSafety(program, safety).excludedTags;
            const open =
              programAvailability(program, profile, training, safety).status !== 'locked';
            for (let n = 1; n <= programWeeks(program); n += 1) {
              const plan = planProgramWeek({
                program,
                active: { id: program.id, startedOn: addDays(WEEK, -7 * (n - 1)) },
                weekStart: WEEK,
                profile,
                training,
                catalog,
                logs: [],
                painReports: [],
                today: TODAY,
              });
              const where = `${program.id} s${n} ${level} ${setting}`;
              for (const session of plan.sessions) {
                for (const item of [...session.warmup, ...session.main, ...session.cooldown]) {
                  const exercise = BY_ID.get(item.exerciseId) as Exercise;
                  expect(
                    exercise.tags.filter((t) => excluded.includes(t)),
                    where,
                  ).toEqual([]);
                }
                // Un programme ouvert à ce profil propose toujours une vraie séance.
                if (open) expect(session.main.length, where).toBeGreaterThanOrEqual(3);
              }
              plan.sessions.forEach((a, i) => {
                plan.sessions.forEach((b, j) => {
                  if (j <= i || cyclicDayGap(a.dayIndex, b.dayIndex) >= MIN_RECOVERY_DAYS) return;
                  expect(
                    a.heavyGroups.filter((g) => b.heavyGroups.includes(g)),
                    where,
                  ).toEqual([]);
                });
              });
              const volume = weeklyVolumeByGroup(plan, catalog);
              for (const group of MUSCLE_GROUPS) {
                expect(volume[group], `${where} ${group}`).toBeLessThanOrEqual(
                  WEEKLY_VOLUME[level].max,
                );
              }
            }
          }
        }
      }
    });
  }
});

describe('séances express × profils santé (vrai catalogue)', () => {
  for (const health of HEALTH) {
    it(health.name, () => {
      const profile = makeProfile(health.profile);
      for (const level of TRAINING_LEVELS) {
        const training = makeTraining({
          level,
          setting: 'maison',
          equipment: EQUIPMENT_BY_SETTING.maison,
          ...(health.stage ? { pregnancyStage: health.stage } : {}),
        });
        const safety = assessTrainingSafety(profile, training);
        for (const def of EXPRESS_SESSIONS) {
          const context = { training, safety, catalog, avoidedExerciseIds: [] };
          const session = buildExpressSession(def, {
            ...context,
            id: 'e1',
            weekStart: WEEK,
            date: TODAY,
          });
          const excluded = [...safety.excludedTags, ...(def.excludedTags ?? [])];
          for (const item of session.main) {
            const exercise = BY_ID.get(item.exerciseId) as Exercise;
            expect(
              exercise.tags.filter((t) => excluded.includes(t)),
              def.id,
            ).toEqual([]);
          }
          if (expressAvailability(def, context).status === 'available') {
            // La durée estimée reste proche de l'annonce (« Pause bureau 7 min »).
            expect(session.estimatedMinutes, def.id).toBeGreaterThanOrEqual(
              Math.floor(def.minutes * 0.6),
            );
            expect(session.estimatedMinutes, def.id).toBeLessThanOrEqual(
              Math.ceil(def.minutes * 1.35),
            );
          }
        }
      }
    });
  }

  it('un adulte voit toutes les séances express ouvertes', () => {
    const training = makeTraining({ setting: 'maison', equipment: EQUIPMENT_BY_SETTING.maison });
    const safety = assessTrainingSafety(makeProfile(), training);
    for (const def of EXPRESS_SESSIONS) {
      expect(
        expressAvailability(def, { training, safety, catalog, avoidedExerciseIds: [] }).status,
        def.id,
      ).toBe('available');
    }
  });
});
