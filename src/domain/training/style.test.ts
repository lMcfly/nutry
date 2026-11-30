import { describe, expect, it } from 'vitest';
import type { DayIndex } from '../mealplan';
import { addDays } from '../shared';
import { makeProfile } from '../testing/fixtures';
import { logOf } from '../testing/planProperties';
import { WEEK, makePlanInput, makeTraining } from '../testing/training.fixtures';
import {
  DEFAULT_TRAINING_DAYS,
  MUSCLE_GROUP_SPLITS,
  PROGRAM_STYLE_REASONS,
  SESSION_TEMPLATES,
  chooseSplit,
  effectiveStyle,
  planTrainingWeek,
  programStyleAdvice,
  sessionsConflict,
  splitCandidates,
  trainingConstraintsKey,
  type TrainingFrequency,
} from '.';

describe('programStyleAdvice : garde-fous du style', () => {
  it('propose le style par groupe à un adulte intermédiaire ou confirmé', () => {
    for (const level of ['intermediaire', 'confirme'] as const) {
      const advice = programStyleAdvice(makeProfile(), level);
      expect(advice.recommended).toBe('par-groupe');
      expect(advice.allowed).toEqual(['par-groupe', 'corps-entier']);
      expect(advice.message).toBeUndefined();
    }
  });

  it('recommande le corps entier (sans l’imposer) au débutant et aux profils protégés', () => {
    const cases = [
      [makeProfile(), 'debutant', 'debutant'],
      [makeProfile({ age: 70 }), 'intermediaire', 'protege'],
      [makeProfile({ healthCondition: true }), 'confirme', 'protege'],
    ] as const;
    for (const [profile, level, reason] of cases) {
      const advice = programStyleAdvice(profile, level);
      expect(advice.recommended).toBe('corps-entier');
      expect(advice.allowed).toContain('par-groupe');
      expect(advice.reason).toBe(reason);
      expect(advice.message).toBe(PROGRAM_STYLE_REASONS[reason]);
    }
    expect(programStyleAdvice(makeProfile({ age: 69 }), 'intermediaire').recommended).toBe(
      'par-groupe',
    );
  });

  it('garde le corps entier seul pendant la grossesse, laisse le choix après la naissance', () => {
    const pregnant = makeProfile({ sex: 'femme', pregnantOrBreastfeeding: true });
    for (const stage of ['premier-trimestre', 'apres-premier-trimestre', undefined] as const) {
      expect(programStyleAdvice(pregnant, 'confirme', stage).allowed).toEqual(['corps-entier']);
    }
    const after = programStyleAdvice(pregnant, 'confirme', 'post-partum');
    expect(after.allowed).toEqual(['corps-entier', 'par-groupe']);
    expect(after.reason).toBe('protege');
    // Un homme qui coche la case par erreur n'est pas concerné.
    const man = makeProfile({ sex: 'homme', pregnantOrBreastfeeding: true });
    expect(programStyleAdvice(man, 'confirme').recommended).toBe('par-groupe');
  });

  it('ramène au corps entier un style que les garde-fous n’autorisent plus', () => {
    const training = makeTraining({ style: 'par-groupe' });
    expect(effectiveStyle(makeProfile(), training)).toBe('par-groupe');
    expect(
      effectiveStyle(makeProfile({ sex: 'femme', pregnantOrBreastfeeding: true }), training),
    ).toBe('corps-entier');
    expect(effectiveStyle(makeProfile(), makeTraining())).toBe('corps-entier');
  });

  it('régénère le programme quand le style change', () => {
    const profile = makeProfile();
    expect(trainingConstraintsKey(profile, makeTraining({ style: 'par-groupe' }))).not.toBe(
      trainingConstraintsKey(profile, makeTraining({ style: 'corps-entier' })),
    );
  });
});

describe('rotation par groupe musculaire', () => {
  const titles: Readonly<Record<TrainingFrequency, readonly string[]>> = {
    1: ['Corps entier A'],
    2: ['Haut du corps A', 'Bas du corps A'],
    3: ['Pecs, épaules et triceps', 'Dos et biceps', 'Jambes et abdos'],
    4: ['Pecs et triceps', 'Dos et biceps', 'Jambes', 'Épaules et abdos'],
    5: ['Pecs', 'Dos', 'Jambes', 'Épaules et bras', 'Fessiers et abdos'],
    6: [
      'Pecs, épaules et triceps',
      'Dos et biceps',
      'Jambes et abdos',
      'Pecs, épaules et triceps',
      'Dos et biceps',
      'Jambes et abdos',
    ],
  };

  it.each([1, 2, 3, 4, 5, 6] as const)(
    '%i séance(s) aux jours par défaut : la rotation de l’ADR, sans conflit de 48 h',
    (frequency) => {
      const assignment = chooseSplit(DEFAULT_TRAINING_DAYS[frequency], 6, 'par-groupe');
      expect(assignment.tooClose).toBe(false);
      expect(assignment.sessions.map((s) => SESSION_TEMPLATES[s.kind as 'pecs'].title)).toEqual(
        titles[frequency],
      );
      const { sessions } = assignment;
      for (const [i, a] of sessions.entries()) {
        for (const b of sessions.slice(i + 1)) expect(sessionsConflict(a, b)).toBe(false);
      }
    },
  );

  it('place la rotation même sur des jours consécutifs, là où le corps entier ne peut pas', () => {
    const grouped = chooseSplit([0, 1, 2], 6, 'par-groupe');
    expect(grouped.split).toBe('groupes');
    expect(grouped.tooClose).toBe(false);
    expect(chooseSplit([0, 1, 2], 6, 'corps-entier').tooClose).toBe(true);
  });

  it('se replie sur les splits du corps entier, et place la rotation sur tout ensemble de jours', () => {
    const sets: DayIndex[][] = Array.from({ length: 127 }, (_, m) => m + 1)
      .map((m) => ([0, 1, 2, 3, 4, 5, 6] as const).filter((d) => (m >> d) & 1))
      .filter((d) => d.length <= 6);
    for (const days of sets) {
      const assignment = chooseSplit(days, 6, 'par-groupe');
      expect(assignment.tooClose, days.join()).toBe(false);
      expect(assignment.split).toBe(MUSCLE_GROUP_SPLITS[days.length]?.split);
    }
    expect(splitCandidates(3, 'par-groupe').map((c) => c.split)).toEqual([
      'groupes',
      'full-body',
      'haut-bas-full',
    ]);
    expect(splitCandidates(2, 'par-groupe').map((c) => c.split)).toEqual(['haut-bas', 'full-body']);
    expect(splitCandidates(3, 'corps-entier').map((c) => c.split)).toEqual([
      'full-body',
      'haut-bas-full',
    ]);
    expect(splitCandidates(0, 'par-groupe')).toEqual([]);
  });

  it('plafonne un profil protégé à 3 séances, en rotation de 3', () => {
    const assignment = chooseSplit(DEFAULT_TRAINING_DAYS[5], 3, 'par-groupe');
    expect(assignment.capped).toBe(true);
    expect(
      assignment.sessions
        .filter((s) => s.kind !== 'douce')
        .map((s) => s.kind)
        .sort(),
    ).toEqual([...(MUSCLE_GROUP_SPLITS[3]?.kinds ?? [])].sort());
  });

  it('donne un titre clair à chaque séance du programme', () => {
    const plan = planTrainingWeek(
      makePlanInput({ style: 'par-groupe', frequency: 4, days: DEFAULT_TRAINING_DAYS[4] }),
    );
    expect(plan.split).toBe('groupes');
    expect(plan.sessions.map((s) => s.title)).toEqual(titles[4]);
    const dos = plan.sessions.find((s) => s.kind === 'dos-biceps');
    expect(dos?.heavyGroups).toContain('dos');
    expect(dos?.heavyGroups).not.toContain('pectoraux');
  });

  it('varie les exercices : accessoires chaque semaine, principaux à chaque bloc', () => {
    const input = (weeks: number) =>
      makePlanInput(
        { style: 'par-groupe', frequency: 3, days: [0, 2, 4], sessionMinutes: 60 },
        {},
        { logs: Array.from({ length: weeks }, (_, i) => logOf(addDays(WEEK, -7 * (i + 1)))) },
      );
    const ids = (weeks: number, role: 'principal' | 'accessoire') =>
      planTrainingWeek(input(weeks))
        .sessions.flatMap((s) => s.main.filter((m) => m.role === role).map((m) => m.exerciseId))
        .join();
    expect(ids(1, 'accessoire')).not.toBe(ids(2, 'accessoire'));
    expect(ids(1, 'principal')).toBe(ids(2, 'principal'));
    // Un bloc intermédiaire dure 5 semaines : la 6e semaine active ouvre le bloc suivant.
    expect(ids(5, 'principal')).not.toBe(ids(1, 'principal'));
  });
});
