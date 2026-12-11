import { describe, expect, it } from 'vitest';
import type { Profile } from '../profile';
import { addDays } from '../shared';
import { EXERCISE_FIXTURES } from '../testing/exercises.fixtures';
import { makeProfile } from '../testing/fixtures';
import { TODAY, WEEK, makeTraining } from '../testing/training.fixtures';
import {
  PROGRAM_TEXTS,
  TRAINING_PROGRAMS,
  planProgramWeek,
  programAvailability,
  programById,
  programDays,
  programSafety,
  programWeekOf,
  programWeeks,
  resolveProgramSlot,
  type SlotContext,
} from './programs';
import { assessTrainingSafety } from './safety';
import { cyclicDayGap } from './templates';
import {
  EQUIPMENT_BY_SETTING,
  MIN_RECOVERY_DAYS,
  MUSCLE_GROUPS,
  PROGRAM_IDS,
  TRAINING_LEVELS,
  WEEKLY_VOLUME,
  type PregnancyStage,
  type TrainingLevel,
} from './training.constants';
import type { Exercise, TrainingProfile, WeeklyTrainingPlan } from './training.types';
import { weeklyVolumeByGroup } from './volume';

const BY_ID = new Map(EXERCISE_FIXTURES.map((e) => [e.id, e]));

/** Profils santé balayés par les tests de propriétés. */
const HEALTH_PROFILES: readonly {
  readonly name: string;
  readonly profile: Partial<Profile>;
  readonly stage?: PregnancyStage;
}[] = [
  { name: 'adulte', profile: {} },
  { name: '75 ans', profile: { age: 75 } },
  { name: 'condition de santé', profile: { healthCondition: true } },
  { name: '15 ans', profile: { age: 15 } },
  {
    name: 'grossesse, 1er trimestre',
    profile: { sex: 'femme', pregnantOrBreastfeeding: true },
    stage: 'premier-trimestre',
  },
  { name: 'grossesse, étape inconnue', profile: { sex: 'femme', pregnantOrBreastfeeding: true } },
  {
    name: 'post-partum',
    profile: { sex: 'femme', pregnantOrBreastfeeding: true },
    stage: 'post-partum',
  },
  { name: '72 ans avec condition', profile: { age: 72, healthCondition: true } },
];

function setup(
  health: (typeof HEALTH_PROFILES)[number],
  level: TrainingLevel,
  setting: TrainingProfile['setting'] = 'salle',
) {
  const training = makeTraining({
    level,
    setting,
    equipment: EQUIPMENT_BY_SETTING[setting],
    ...(health.stage ? { pregnancyStage: health.stage } : {}),
  });
  const profile = makeProfile(health.profile);
  return { training, profile, safety: assessTrainingSafety(profile, training) };
}

/** Lundi de départ pour que `WEEK` soit la semaine `n` du programme. */
const startFor = (n: number) => addDays(WEEK, -7 * (n - 1));

function planFor(
  programId: (typeof PROGRAM_IDS)[number],
  n: number,
  training: TrainingProfile,
  profile: Profile,
  catalog: readonly Exercise[] = EXERCISE_FIXTURES,
): WeeklyTrainingPlan {
  return planProgramWeek({
    program: programById(programId),
    active: { id: programId, startedOn: startFor(n) },
    weekStart: WEEK,
    profile,
    training,
    catalog,
    logs: [],
    painReports: [],
    today: TODAY,
  });
}

describe('catalogue des programmes', () => {
  it('chaque identifiant a son programme, de 4 à 8 semaines, avec ses textes', () => {
    expect(TRAINING_PROGRAMS.map((p) => p.id).sort()).toEqual([...PROGRAM_IDS].sort());
    for (const program of TRAINING_PROGRAMS) {
      expect(programWeeks(program)).toBeGreaterThanOrEqual(4);
      expect(programWeeks(program)).toBeLessThanOrEqual(8);
      expect(program.title.length).toBeGreaterThan(3);
      expect(program.description).not.toMatch(/%/);
      expect(program.sessions.length).toBeGreaterThan(0);
      expect(PROGRAM_IDS).toContain(program.next);
      expect(program.next).not.toBe(program.id);
    }
  });

  it('la reprise après grossesse : rappel visible, sans impact ni crunch', () => {
    const program = programById('reprise-post-partum');
    expect(program.reminder).toMatch(/sage-femme ou de ton médecin/);
    expect(program.excludedTags).toEqual(expect.arrayContaining(['impact', 'flexion-tronc']));
    expect(program.gentle).toBe(true);
    const safety = setup(HEALTH_PROFILES[0] as (typeof HEALTH_PROFILES)[number], 'confirme').safety;
    expect(programSafety(program, safety).excludedTags).toEqual(
      expect.arrayContaining(['impact', 'haute-intensite', 'flexion-tronc', 'charge-axiale']),
    );
    expect(programSafety(programById('debuter-4-semaines'), safety)).toBe(safety);
  });
});

describe('programWeekOf', () => {
  it('compte les semaines depuis le lundi de départ', () => {
    const active = { id: 'debuter-4-semaines' as const, startedOn: WEEK };
    expect(programWeekOf(active, WEEK)).toBe(1);
    expect(programWeekOf(active, addDays(WEEK, 9))).toBe(2);
    expect(programWeekOf(active, addDays(WEEK, 28))).toBe(5);
  });
});

describe('programAvailability', () => {
  const at = (name: string) =>
    HEALTH_PROFILES.find((h) => h.name === name) as (typeof HEALTH_PROFILES)[number];
  const check = (
    id: (typeof PROGRAM_IDS)[number],
    name: string,
    level: TrainingLevel = 'intermediaire',
    setting: TrainingProfile['setting'] = 'salle',
  ) => {
    const { profile, training, safety } = setup(at(name), level, setting);
    return programAvailability(programById(id), profile, training, safety);
  };

  it('ouvre les programmes à un adulte équipé', () => {
    for (const id of PROGRAM_IDS) {
      if (id === 'reprise-post-partum') continue;
      expect(check(id, 'adulte').status).toBe('available');
    }
  });

  it('reprise après grossesse : ouverte en post-partum, à confirmer sinon, grisée pendant la grossesse ou pour un homme', () => {
    expect(check('reprise-post-partum', 'post-partum').status).toBe('available');
    expect(check('reprise-post-partum', 'adulte')).toEqual({
      status: 'confirm',
      message: PROGRAM_TEXTS.confirm,
    });
    expect(check('reprise-post-partum', 'grossesse, 1er trimestre')).toMatchObject({
      status: 'locked',
      reason: 'reserve',
    });
    const man = setup({ name: 'homme', profile: { sex: 'homme' } }, 'debutant');
    expect(
      programAvailability(programById('reprise-post-partum'), man.profile, man.training),
    ).toMatchObject({ status: 'locked', reason: 'reserve' });
  });

  it('grossesse et post-partum : seuls les programmes doux', () => {
    expect(check('fessiers-jambes', 'grossesse, étape inconnue')).toMatchObject({
      status: 'locked',
      reason: 'grossesse',
    });
    expect(check('remise-en-forme-20', 'post-partum')).toMatchObject({
      status: 'locked',
      reason: 'post-partum',
    });
    expect(check('dos-sans-douleur', 'grossesse, étape inconnue').status).toBe('available');
  });

  it('70 ans et plus ou condition de santé : rien au-dessus du niveau débutant', () => {
    expect(check('haut-du-corps-salle', '75 ans')).toMatchObject({ reason: 'protege' });
    expect(check('fessiers-jambes', 'condition de santé')).toMatchObject({ reason: 'protege' });
    expect(check('debuter-4-semaines', '75 ans').status).toBe('available');
  });

  it('matériel manquant : grisé avec ce qu’il faut', () => {
    const locked = check('haut-du-corps-salle', 'adulte', 'intermediaire', 'maison');
    expect(locked).toMatchObject({ status: 'locked', reason: 'materiel' });
    expect(locked.status === 'locked' && locked.message).toMatch(/machines, petit matériel/);
  });
});

describe('resolveProgramSlot', () => {
  const context = (overrides: Partial<SlotContext> = {}): SlotContext => {
    const { training, safety } = setup(
      HEALTH_PROFILES[0] as (typeof HEALTH_PROFILES)[number],
      'confirme',
    );
    return {
      catalog: EXERCISE_FIXTURES,
      byId: BY_ID,
      level: training.level,
      equipment: training.equipment,
      safety,
      avoidedExerciseIds: [],
      ...overrides,
    };
  };

  it('garde l’exercice prévu quand il convient', () => {
    expect(
      resolveProgramSlot(
        { exerciseId: 'pompes', pattern: 'poussee-horizontale', role: 'principal' },
        context(),
      )?.id,
    ).toBe('pompes');
  });

  it('remplace un exercice exclu par sa variante plus facile, puis par une alternative sûre', () => {
    const pregnant = setup(HEALTH_PROFILES[5] as (typeof HEALTH_PROFILES)[number], 'confirme');
    const ctx = context({ safety: pregnant.safety });
    const crunch = resolveProgramSlot(
      { exerciseId: 'crunch', pattern: 'gainage', role: 'accessoire' },
      ctx,
    );
    expect(crunch).toBeDefined();
    expect(crunch?.tags.some((t) => pregnant.safety.excludedTags.includes(t))).toBe(false);
    expect(crunch?.pattern).toBe('gainage');
  });

  it('écarte un exercice douloureux et ceux déjà pris ; un exercice inconnu passe par son schéma', () => {
    const avoided = resolveProgramSlot(
      { exerciseId: 'pompes', pattern: 'poussee-horizontale', role: 'principal' },
      context({ avoidedExerciseIds: ['pompes'] }),
    );
    expect(avoided?.id).not.toBe('pompes');
    const unknown = resolveProgramSlot(
      { exerciseId: 'inconnu', pattern: 'genou', role: 'principal' },
      context(),
      new Set(['squat-chaise']),
    );
    expect(unknown?.pattern).toBe('genou');
    expect(unknown?.id).not.toBe('squat-chaise');
    expect(
      resolveProgramSlot(
        { exerciseId: 'x', pattern: 'genou', role: 'principal' },
        context({ catalog: [] }),
      ),
    ).toBeUndefined();
  });
});

describe('programDays', () => {
  it('garde les jours du profil s’ils respectent les 48 h, sinon les jours par défaut', () => {
    expect(programDays(2, [1, 4], [['quadriceps'], ['quadriceps']])).toEqual([1, 4]);
    expect(programDays(2, [1, 2], [['quadriceps'], ['quadriceps']])).toEqual([0, 3]);
    expect(programDays(2, [1, 2], [['quadriceps'], ['pectoraux']])).toEqual([1, 2]);
    expect(programDays(3, [1, 2], [[], [], []])).toEqual([0, 2, 4]);
  });
});

describe('planProgramWeek, propriétés (tous les programmes × profils santé × semaines × niveaux)', () => {
  for (const health of HEALTH_PROFILES) {
    it(`${health.name} : garde-fous, 48 h, volumes, séances`, () => {
      for (const level of TRAINING_LEVELS) {
        const { training, profile, safety } = setup(health, level);
        for (const program of TRAINING_PROGRAMS) {
          const excluded = programSafety(program, safety).excludedTags;
          for (let n = 1; n <= programWeeks(program); n += 1) {
            const plan = planFor(program.id, n, training, profile);
            const where = `${program.id}, semaine ${n}, ${level}`;
            expect(plan.split, where).toBe('programme');
            expect(plan.cycle.weekInBlock, where).toBe(n);
            expect(plan.cycle.blockLength, where).toBe(programWeeks(program));
            expect(plan.sessions, where).toHaveLength(program.sessionsPerWeek);
            for (const session of plan.sessions) {
              expect(session.kind).toBe('programme');
              expect(session.main.length, where).toBeGreaterThan(0);
              for (const item of [...session.warmup, ...session.main, ...session.cooldown]) {
                const exercise = BY_ID.get(item.exerciseId) as Exercise;
                expect(exercise, where).toBeDefined();
                expect(
                  exercise.tags.filter((t) => excluded.includes(t)),
                  `${where} : ${exercise.id}`,
                ).toEqual([]);
                if (
                  item.prescription.target.measure === 'repetitions' &&
                  exercise.kind === 'force'
                ) {
                  expect(item.prescription.target.minReps).toBeGreaterThanOrEqual(safety.minReps);
                }
              }
              expect(new Set(session.main.map((m) => m.exerciseId)).size).toBe(session.main.length);
            }
            // 48 h : deux séances à moins de deux jours ne partagent aucun groupe sollicité fortement.
            plan.sessions.forEach((a, i) => {
              plan.sessions.forEach((b, j) => {
                if (j <= i || cyclicDayGap(a.dayIndex, b.dayIndex) >= MIN_RECOVERY_DAYS) return;
                expect(
                  a.heavyGroups.filter((g) => b.heavyGroups.includes(g)),
                  where,
                ).toEqual([]);
              });
            });
            // Volume : jamais au-dessus du plafond hebdomadaire du niveau.
            const volume = weeklyVolumeByGroup(plan, EXERCISE_FIXTURES);
            for (const group of MUSCLE_GROUPS) {
              expect(volume[group], `${where} : ${group}`).toBeLessThanOrEqual(
                WEEKLY_VOLUME[level].max,
              );
            }
            // Séances de renforcement : jamais plus que le plafond des garde-fous.
            if (!program.gentle) {
              expect(program.sessionsPerWeek).toBeLessThanOrEqual(
                programAvailability(program, profile, training, safety).status === 'locked'
                  ? 99
                  : safety.maxStrengthSessions,
              );
            }
          }
        }
      }
    });
  }

  it('suit la progression : plus de séries ou de répétitions au fil des semaines', () => {
    const { training, profile } = setup(
      HEALTH_PROFILES[0] as (typeof HEALTH_PROFILES)[number],
      'confirme',
    );
    const first = planFor('debuter-4-semaines', 1, training, profile);
    const last = planFor('debuter-4-semaines', 4, training, profile);
    const sets = (plan: WeeklyTrainingPlan) =>
      plan.sessions.reduce((n, s) => n + s.main.reduce((m, i) => m + i.prescription.sets, 0), 0);
    expect(sets(last)).toBeGreaterThan(sets(first));
    // Les séances tournent : A, B, A puis B, A, B.
    expect(first.sessions.map((s) => s.title)).toEqual([
      'Corps entier A',
      'Corps entier B',
      'Corps entier A',
    ]);
    expect(planFor('debuter-4-semaines', 2, training, profile).sessions[0]?.title).toBe(
      'Corps entier B',
    );
  });

  it('au-delà du terme : la dernière dose ; avant le départ : la première', () => {
    const { training, profile } = setup(
      HEALTH_PROFILES[0] as (typeof HEALTH_PROFILES)[number],
      'confirme',
    );
    expect(planFor('debuter-4-semaines', 7, training, profile).cycle.weekInBlock).toBe(4);
    expect(planFor('debuter-4-semaines', 0, training, profile).cycle.weekInBlock).toBe(1);
  });

  it('jours du profil gardés quand ils conviennent ; avis si un créneau n’a aucune alternative', () => {
    const { profile } = setup(HEALTH_PROFILES[0] as (typeof HEALTH_PROFILES)[number], 'confirme');
    const training = makeTraining({ frequency: 3, days: [1, 3, 5], level: 'confirme' });
    const plan = planFor('debuter-4-semaines', 1, training, profile);
    expect(plan.sessions.map((s) => s.id)).toEqual(['g1', 'g3', 'g5']);
    const thin = planFor(
      'debuter-4-semaines',
      1,
      training,
      profile,
      EXERCISE_FIXTURES.filter((e) => e.pattern !== 'tirage-horizontal'),
    );
    expect(thin.notices.map((n) => n.code)).toEqual(['catalogue-insuffisant']);
  });

  it('est déterministe', () => {
    const { training, profile } = setup(
      HEALTH_PROFILES[0] as (typeof HEALTH_PROFILES)[number],
      'intermediaire',
    );
    expect(planFor('fessiers-jambes', 3, training, profile)).toEqual(
      planFor('fessiers-jambes', 3, training, profile, [...EXERCISE_FIXTURES].reverse()),
    );
  });
});
