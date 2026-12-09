import { describe, expect, it } from 'vitest';
import {
  PROGRESS_RULES,
  bestSetOf,
  exerciseProgress,
  personalRecord,
  mostPracticedExercises,
  summarizeProgress,
} from './exerciseProgress';
import type { ExerciseLog, SessionLog, SetLog } from './training.types';

const set = (index: number, values: Partial<SetLog> = {}, done = true): SetLog => ({
  index,
  done,
  ...values,
});

function log(
  date: string,
  exercises: readonly ExerciseLog[],
  weekStart = '2026-11-02',
): SessionLog {
  return {
    id: `${weekStart}:${date}`,
    weekStart,
    sessionId: date,
    date,
    status: 'terminee',
    startedAt: `${date}T08:00:00.000Z`,
    exercises,
  };
}

const ex = (exerciseId: string, sets: readonly SetLog[], done = false): ExerciseLog => ({
  slotId: 's0',
  exerciseId,
  sets,
  done,
});

describe('exerciseProgress', () => {
  it('trace la charge maximale du jour et les répétitions à cette charge', () => {
    const logs = [
      log('2026-11-03', [
        ex('goblet', [set(0, { reps: 12, loadKg: 10 }), set(1, { reps: 10, loadKg: 12 })]),
      ]),
      log('2026-11-10', [
        ex('goblet', [set(0, { reps: 12, loadKg: 12 }), set(1, { reps: 11, loadKg: 12 })]),
      ]),
      log('2026-11-17', [ex('goblet', [set(0, { reps: 10, loadKg: 14.5 })])]),
    ];
    const curve = exerciseProgress(logs, 'goblet', 'repetitions');
    expect(curve?.metric).toBe('charge');
    expect(curve?.points.map((p) => p.value)).toEqual([12, 12, 14.5]);
    expect(curve?.points.map((p) => p.reps)).toEqual([10, 12, 10]);
    expect(curve?.summary).toEqual({ kind: 'charge', deltaKg: 2.5, since: '2026-11-03' });
    expect(curve?.sessions).toBe(3);
    expect(curve?.lastDate).toBe('2026-11-17');
  });

  it('au poids du corps : les répétitions ; séries non cochées ignorées', () => {
    const logs = [
      log('2026-11-03', [ex('pompes', [set(0, { reps: 12 }), set(1, { reps: 30 }, false)])]),
      log('2026-11-05', [ex('pompes', [set(0, { reps: 15 })])]),
    ];
    const curve = exerciseProgress(logs, 'pompes', 'repetitions');
    expect(curve?.metric).toBe('repetitions');
    expect(curve?.points.map((p) => p.value)).toEqual([12, 15]);
    expect(curve?.summary).toEqual({ kind: 'repetitions', from: 12, to: 15 });
  });

  it('gainage : la durée ; un exercice validé d’un geste compte toutes ses séries', () => {
    const logs = [
      log('2026-11-03', [ex('planche', [set(0, { seconds: 30 }, false)], true)]),
      log('2026-11-06', [ex('planche', [set(0, { seconds: 45 })])]),
    ];
    const curve = exerciseProgress(logs, 'planche', 'duree');
    expect(curve?.metric).toBe('duree');
    expect(curve?.summary).toEqual({ kind: 'duree', from: 30, to: 45 });
  });

  it('même charge : le résumé parle des répétitions ; rien qui bouge : stable', () => {
    const same = [
      log('2026-11-03', [ex('curl', [set(0, { reps: 8, loadKg: 8 })])]),
      log('2026-11-10', [ex('curl', [set(0, { reps: 12, loadKg: 8 })])]),
    ];
    expect(exerciseProgress(same, 'curl', 'repetitions')?.summary).toEqual({
      kind: 'repetitions',
      from: 8,
      to: 12,
      loadKg: 8,
    });
    const flat = [
      log('2026-11-03', [ex('curl', [set(0, { reps: 8, loadKg: 8 })])]),
      log('2026-11-10', [ex('curl', [set(0, { reps: 8, loadKg: 8 })])]),
    ];
    expect(exerciseProgress(flat, 'curl', 'repetitions')?.summary).toEqual({
      kind: 'stable',
      metric: 'charge',
      value: 8,
      since: '2026-11-03',
    });
  });

  it('une baisse de charge reste un écart absolu (aucun pourcentage)', () => {
    const logs = [
      log('2026-11-03', [ex('rowing', [set(0, { reps: 10, loadKg: 20 })])]),
      log('2026-11-10', [ex('rowing', [set(0, { reps: 10, loadKg: 18 })])]),
    ];
    expect(exerciseProgress(logs, 'rowing', 'repetitions')?.summary).toEqual({
      kind: 'charge',
      deltaKg: -2,
      since: '2026-11-03',
    });
  });

  it('un seul jour : première séance ; deux séances le même jour : un seul point', () => {
    const logs = [
      log('2026-11-03', [ex('squat', [set(0, { reps: 10 })])]),
      { ...log('2026-11-03', [ex('squat', [set(0, { reps: 14 })])]), id: 'autre' },
    ];
    const curve = exerciseProgress(logs, 'squat', 'repetitions');
    expect(curve?.points).toHaveLength(1);
    expect(curve?.points[0]?.value).toBe(14);
    expect(curve?.summary).toEqual({ kind: 'premiere', date: '2026-11-03' });
  });

  it('sans série faite ni valeur : pas de courbe', () => {
    expect(exerciseProgress([], 'squat', 'repetitions')).toBeUndefined();
    const logs = [log('2026-11-03', [ex('squat', [set(0, {})])])];
    expect(exerciseProgress(logs, 'squat', 'repetitions')).toBeUndefined();
    expect(summarizeProgress('charge', [])).toBeUndefined();
  });

  it('garde les points les plus récents seulement', () => {
    const logs = Array.from({ length: PROGRESS_RULES.maxPoints + 4 }, (_, i) =>
      log(`2026-10-${String(i + 1).padStart(2, '0')}`, [ex('pompes', [set(0, { reps: i + 1 })])]),
    );
    const curve = exerciseProgress(logs, 'pompes', 'repetitions');
    expect(curve?.points).toHaveLength(PROGRESS_RULES.maxPoints);
    expect(curve?.points[0]?.value).toBe(5);
    expect(curve?.sessions).toBe(PROGRESS_RULES.maxPoints + 4);
  });

  it('est déterministe quel que soit l’ordre des journaux', () => {
    const logs = [
      log('2026-11-10', [ex('pompes', [set(0, { reps: 15 })])]),
      log('2026-11-03', [ex('pompes', [set(0, { reps: 12 })])]),
    ];
    expect(exerciseProgress(logs, 'pompes', 'repetitions')).toEqual(
      exerciseProgress([...logs].reverse(), 'pompes', 'repetitions'),
    );
  });
});

describe('mostPracticedExercises', () => {
  it('classe par nombre de jours, puis le plus récent, puis l’identifiant ; ignore l’inconnu', () => {
    const logs = [
      log('2026-11-03', [ex('a', [set(0, { reps: 10 })]), ex('b', [set(0, { reps: 10 })])]),
      log('2026-11-05', [ex('b', [set(0, { reps: 11 })]), ex('c', [set(0, { reps: 9 })])]),
      log('2026-11-07', [ex('d', [set(0, { reps: 9 })]), ex('x', [set(0, { reps: 9 })])]),
    ];
    const measure = (id: string) => (id === 'x' ? undefined : 'repetitions');
    const top = mostPracticedExercises(logs, measure, 3);
    expect(top.map((c) => c.exerciseId)).toEqual(['b', 'd', 'c']);
    expect(mostPracticedExercises(logs, measure, 0)).toEqual([]);
    expect(mostPracticedExercises(logs, measure).length).toBe(4);
  });
});

describe('séries, volume et meilleure série', () => {
  it('garde le détail des séries du jour, le volume et la meilleure série', () => {
    const logs = [
      log('2026-11-03', [
        ex('dc', [
          set(0, { reps: 12, loadKg: 20 }),
          set(1, { reps: 10, loadKg: 22.5 }),
          set(2, { reps: 9 }, false),
        ]),
      ]),
    ];
    const point = exerciseProgress(logs, 'dc', 'repetitions')?.points[0];
    expect(point?.sets).toEqual([
      { reps: 12, loadKg: 20 },
      { reps: 10, loadKg: 22.5 },
    ]);
    expect(point?.volume).toBe(12 * 20 + 10 * 22.5);
    expect(point?.best).toEqual({ reps: 10, loadKg: 22.5 });
  });

  it('sans charge : pas de volume ; la meilleure série a le plus de répétitions', () => {
    expect(bestSetOf([{ reps: 10 }, { reps: 14 }, { reps: 12 }])).toEqual({ reps: 14 });
    expect(bestSetOf([])).toBeUndefined();
    const logs = [log('2026-11-03', [ex('pompes', [set(0, { reps: 10 }), set(1, {})])])];
    const point = exerciseProgress(logs, 'pompes', 'repetitions')?.points[0];
    expect(point?.volume).toBeUndefined();
    expect(point?.sets).toEqual([{ reps: 10 }]);
  });
});

describe('personalRecord', () => {
  const before = [
    log('2026-11-03', [
      ex('dc', [set(0, { reps: 12, loadKg: 20 }), set(1, { reps: 8, loadKg: 22.5 })]),
    ]),
    log('2026-11-05', [
      ex('pompes', [set(0, { reps: 15 })]),
      ex('planche', [set(0, { seconds: 40 })]),
    ]),
  ];

  it('une charge plus lourde que jamais est un record', () => {
    expect(personalRecord(before, 'dc', 'repetitions', { reps: 6, loadKg: 25 })).toEqual({
      exerciseId: 'dc',
      metric: 'charge',
      value: 25,
      previous: 22.5,
    });
    expect(personalRecord(before, 'dc', 'repetitions', { reps: 15, loadKg: 22.5 })).toBeUndefined();
  });

  it('au poids du corps : les répétitions ; tenu : les secondes', () => {
    expect(personalRecord(before, 'pompes', 'repetitions', { reps: 16 })?.value).toBe(16);
    expect(personalRecord(before, 'pompes', 'repetitions', { reps: 15 })).toBeUndefined();
    expect(personalRecord(before, 'planche', 'duree', { seconds: 45 })?.previous).toBe(40);
    expect(personalRecord(before, 'planche', 'duree', {})).toBeUndefined();
  });

  it('jamais à la première fois', () => {
    expect(personalRecord(before, 'squat', 'repetitions', { reps: 50 })).toBeUndefined();
  });
});
