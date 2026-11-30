import { describe, expect, it } from 'vitest';
import { makeProfile } from '@domain/testing/fixtures';
import { TODAY, WEEK, makeTraining } from '@domain/testing/training.fixtures';
import {
  EQUIPMENT_FAMILIES,
  LIBRARY_GROUPS,
  RECOVERY_EXEMPT_PATTERNS,
  SESSION_DURATIONS,
  TRAINING_LEVELS,
  WEEKLY_VOLUME,
  assessTrainingSafety,
  buildCustomSession,
  computeCycle,
  equipmentOfFamilies,
  libraryGroupOf,
  type CustomSessionInput,
  type EquipmentFamily,
  type Exercise,
  type LibraryGroup,
  type TrainingLevel,
} from '@domain/training';
import type { Profile } from '@domain/profile';
import { StaticExerciseCatalog } from '../catalog/StaticExerciseCatalog';

/**
 * Séances composées (bibliothèque, « Créer ma séance ») avec le VRAI catalogue : pour chaque
 * groupe, chaque jeu de puces, chaque durée, chaque niveau et plusieurs profils santé, la séance
 * respecte les garde-fous, le matériel, la durée, le plafond de séries et la récupération.
 */
const catalog = await new StaticExerciseCatalog('/').getExercises();
const BY_ID = new Map(catalog.map((e) => [e.id, e]));

const HEALTH: readonly { name: string; profile: Partial<Profile>; stage?: 'post-partum' }[] = [
  { name: 'adulte', profile: {} },
  { name: '75 ans', profile: { age: 75 } },
  { name: 'grossesse', profile: { sex: 'femme', pregnantOrBreastfeeding: true } },
  {
    name: 'post-partum',
    profile: { sex: 'femme', pregnantOrBreastfeeding: true },
    stage: 'post-partum',
  },
  { name: 'condition', profile: { healthCondition: true } },
  { name: '15 ans', profile: { age: 15 } },
];

const ADULT = HEALTH[0] as (typeof HEALTH)[number];

/** Les 15 jeux de puces non vides. */
const FAMILY_SETS: EquipmentFamily[][] = Array.from({ length: 15 }, (_, mask) =>
  EQUIPMENT_FAMILIES.filter((_, i) => ((mask + 1) >> i) & 1),
);

function makeInput(
  groups: readonly LibraryGroup[],
  families: readonly EquipmentFamily[],
  minutes: (typeof SESSION_DURATIONS)[number],
  level: TrainingLevel,
  health: (typeof HEALTH)[number],
  recovering: CustomSessionInput['recovering'] = [],
): CustomSessionInput {
  const training = makeTraining({
    level,
    ...(health.stage ? { pregnancyStage: health.stage } : {}),
  });
  return {
    id: 'p1',
    weekStart: WEEK,
    date: TODAY,
    groups,
    families,
    minutes,
    training,
    safety: assessTrainingSafety(makeProfile(health.profile), training),
    catalog,
    cycle: computeCycle({ level, weekStart: WEEK, completedWeekStarts: [] }),
    history: new Map(),
    avoidedExerciseIds: [],
    recovering,
    rotation: groups.length + minutes,
  };
}

function violations(input: CustomSessionInput): string[] {
  const result = buildCustomSession(input);
  if (result.status === 'invalid') return [`invalide : ${result.message}`];
  if (result.status === 'empty') return [];
  const out: string[] = [];
  const { session, addable } = result;
  const available = new Set(equipmentOfFamilies(input.families));
  const level = TRAINING_LEVELS.indexOf(input.training.level);
  const all = [
    ...session.warmup,
    ...session.main,
    ...session.cooldown,
    ...addable.map((e) => ({ exerciseId: e.id })),
  ];
  for (const item of all) {
    const e = BY_ID.get(item.exerciseId) as Exercise;
    const bad = e.tags.filter((t) => input.safety.excludedTags.includes(t));
    if (bad.length > 0) out.push(`${e.id} contre-indiqué (${bad.join()})`);
    if (!e.equipment.every((q) => available.has(q))) out.push(`${e.id} matériel`);
    if (TRAINING_LEVELS.indexOf(e.level) > level) out.push(`${e.id} niveau`);
  }
  for (const item of session.main) {
    const e = BY_ID.get(item.exerciseId) as Exercise;
    if (!input.groups.includes(libraryGroupOf(e))) out.push(`${e.id} hors des groupes`);
    if (
      !RECOVERY_EXEMPT_PATTERNS.includes(e.pattern) &&
      e.primaryMuscles.some((m) => input.recovering.includes(m))
    ) {
      out.push(`${e.id} pendant la récupération`);
    }
    const t = item.prescription.target;
    if (t.measure === 'repetitions' && t.minReps < input.safety.minReps) out.push('plancher');
  }
  if (session.estimatedMinutes > input.minutes * 1.1 && session.main.length > 1) {
    out.push(`durée ${session.estimatedMinutes} > ${input.minutes}`);
  }
  const perGroup = new Map<string, number>();
  for (const item of session.main) {
    for (const m of (BY_ID.get(item.exerciseId) as Exercise).primaryMuscles) {
      perGroup.set(m, (perGroup.get(m) ?? 0) + item.prescription.sets);
    }
  }
  const cap = WEEKLY_VOLUME[input.training.level].max / 2;
  for (const [group, sets] of perGroup) if (sets > cap) out.push(`volume ${group} ${sets}`);
  return out;
}

describe('séances composées et catalogue réel', () => {
  it('respecte garde-fous, matériel, niveau, durée et plafond pour chaque combinaison', () => {
    const failures: string[] = [];
    let ready = 0;
    let checked = 0;
    for (const [g, group] of LIBRARY_GROUPS.entries()) {
      const groups: LibraryGroup[] = [
        group,
        LIBRARY_GROUPS[(g + 4) % LIBRARY_GROUPS.length] as LibraryGroup,
      ];
      for (const [f, families] of FAMILY_SETS.entries()) {
        for (const [h, health] of HEALTH.entries()) {
          const level = TRAINING_LEVELS[(g + f + h) % 3] as TrainingLevel;
          const minutes = SESSION_DURATIONS[(g + f + h) % 4] as 30;
          for (const chosen of [[group], groups]) {
            const input = makeInput(chosen, families, minutes, level, health);
            checked += 1;
            if (buildCustomSession(input).status === 'ready') ready += 1;
            for (const v of violations(input)) {
              failures.push(`${chosen.join('+')}|${families.join(',')}|${health.name} → ${v}`);
            }
          }
        }
      }
    }
    expect(checked).toBe(13 * 15 * 6 * 2);
    expect(ready / checked).toBeGreaterThan(0.9);
    expect(failures.slice(0, 15)).toEqual([]);
  });

  it('trouve une séance sans matériel pour chaque groupe, à chaque niveau', () => {
    const missing: string[] = [];
    for (const group of LIBRARY_GROUPS) {
      for (const level of TRAINING_LEVELS) {
        const result = buildCustomSession(makeInput([group], ['sans-materiel'], 30, level, ADULT));
        if (result.status !== 'ready') missing.push(`${group} ${level}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it('laisse récupérer les groupes travaillés à moins de 48 h', () => {
    const input = makeInput(['pectoraux', 'dos'], EQUIPMENT_FAMILIES, 45, 'intermediaire', ADULT, [
      'dos',
    ]);
    expect(violations(input)).toEqual([]);
    const result = buildCustomSession(input);
    expect(result.status === 'ready' && result.resting).toEqual(['dos']);
  });

  it('est déterministe, quel que soit l’ordre du catalogue', () => {
    const input = makeInput(['fessiers', 'abdominaux'], EQUIPMENT_FAMILIES, 60, 'confirme', ADULT);
    expect(buildCustomSession({ ...input, catalog: [...catalog].reverse() })).toEqual(
      buildCustomSession(input),
    );
  });
});
