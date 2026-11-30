import { describe, expect, it } from 'vitest';
import { addDays } from '../shared';
import { makeProfile } from '../testing/fixtures';
import { EXERCISE_FIXTURES } from '../testing/exercises.fixtures';
import { TODAY, WEEK, makeTraining } from '../testing/training.fixtures';
import {
  CUSTOM_SESSION_RULES,
  CUSTOM_SESSION_TEXTS,
  EQUIPMENT_FAMILIES,
  LIBRARY_GROUPS,
  WEEKLY_VOLUME,
  assessTrainingSafety,
  buildCustomSession,
  computeCycle,
  customSessionTitle,
  equipmentFamilyOf,
  equipmentOfFamilies,
  estimateSessionMinutes,
  familiesOfEquipment,
  libraryGroupOf,
  matchesFamilies,
  recoveringGroups,
  settingOfFamilies,
  type CustomSessionInput,
  type Exercise,
  type PlannedSession,
  type SessionLog,
  type TrainingProfile,
} from '.';
import type { Profile } from '../profile';

const BY_ID = new Map(EXERCISE_FIXTURES.map((e) => [e.id, e]));
const exercise = (id: string) => BY_ID.get(id) as Exercise;

function input(
  overrides: Partial<CustomSessionInput> = {},
  profile: Partial<Profile> = {},
  training: Partial<TrainingProfile> = {},
): CustomSessionInput {
  const t = makeTraining(training);
  return {
    id: 'p1',
    weekStart: WEEK,
    date: TODAY,
    groups: ['dos', 'biceps'],
    families: ['sans-materiel', 'petit-materiel'],
    minutes: 45,
    training: t,
    safety: assessTrainingSafety(makeProfile(profile), t),
    catalog: EXERCISE_FIXTURES,
    cycle: computeCycle({ level: t.level, weekStart: WEEK, completedWeekStarts: [] }),
    history: new Map(),
    avoidedExerciseIds: [],
    recovering: [],
    rotation: 0,
    ...overrides,
  };
}

const ready = (result: ReturnType<typeof buildCustomSession>) => {
  if (result.status !== 'ready') throw new Error(`séance attendue : ${result.status}`);
  return result;
};

describe('rangement de la bibliothèque', () => {
  it('range chaque exercice dans le groupe de son muscle principal, ou cardio, ou mobilité', () => {
    expect(libraryGroupOf(exercise('rowing-barre'))).toBe('dos');
    expect(libraryGroupOf(exercise('jumping-jacks'))).toBe('cardio');
    expect(libraryGroupOf(exercise('chat-vache'))).toBe('mobilite');
    expect(libraryGroupOf(exercise('equilibre-unipodal-libre'))).toBe('mobilite');
    for (const e of EXERCISE_FIXTURES) expect(LIBRARY_GROUPS).toContain(libraryGroupOf(e));
  });

  it('classe le matériel en quatre familles, la plus lourde l’emporte', () => {
    expect(equipmentFamilyOf(exercise('pompes'))).toBe('sans-materiel');
    expect(equipmentFamilyOf(exercise('curl-halteres'))).toBe('petit-materiel');
    expect(equipmentFamilyOf(exercise('squat-barre'))).toBe('barre-banc');
    expect(equipmentFamilyOf(exercise('presse-a-cuisses'))).toBe('machines');
    expect(equipmentFamilyOf({ equipment: ['halteres', 'banc', 'poulie'] })).toBe('machines');
    expect(equipmentFamilyOf({ equipment: ['tapis'] })).toBe('sans-materiel');
  });

  it('filtre par puces : aucune puce, tout ; sinon la famille cochée', () => {
    expect(matchesFamilies(exercise('squat-barre'), [])).toBe(true);
    expect(matchesFamilies(exercise('squat-barre'), ['barre-banc'])).toBe(true);
    expect(matchesFamilies(exercise('squat-barre'), ['sans-materiel'])).toBe(false);
  });

  it('traduit puces et matériel du profil dans les deux sens', () => {
    expect(equipmentOfFamilies([])).toEqual(['tapis']);
    expect(equipmentOfFamilies(['petit-materiel'])).toEqual([
      'tapis',
      'halteres',
      'elastique',
      'kettlebell',
      'swiss-ball',
    ]);
    expect(familiesOfEquipment(['tapis'])).toEqual(['sans-materiel']);
    expect(familiesOfEquipment(['tapis', 'halteres', 'machine'])).toEqual([
      'petit-materiel',
      'machines',
    ]);
    for (const family of EQUIPMENT_FAMILIES) {
      const round = familiesOfEquipment(equipmentOfFamilies([family]));
      expect(round).toEqual([family]);
    }
    expect(settingOfFamilies(['sans-materiel'])).toBe('maison');
    expect(settingOfFamilies(['petit-materiel'])).toBe('maison-equipee');
    expect(settingOfFamilies(['petit-materiel', 'machines'])).toBe('salle');
    expect(settingOfFamilies(['barre-banc'])).toBe('salle');
  });

  it('écrit des titres clairs', () => {
    expect(customSessionTitle(['dos'])).toBe('Dos');
    expect(customSessionTitle(['dos', 'biceps'])).toBe('Dos et biceps');
    expect(customSessionTitle(['pectoraux', 'epaules', 'triceps'])).toBe(
      'Pecs, épaules et triceps',
    );
    expect(customSessionTitle([])).toBe('Ma séance');
  });
});

describe('recoveringGroups : la règle des 48 h pour une séance composée', () => {
  const log = (date: string, exerciseId: string, done = true): SessionLog => ({
    id: `${WEEK}:${date}`,
    weekStart: WEEK,
    sessionId: date,
    date,
    status: 'en-cours',
    startedAt: `${date}T08:00:00`,
    exercises: [
      { slotId: 'b0-s0', exerciseId, sets: [{ index: 0, done }], done: false },
      { slotId: 'b0-s1', exerciseId: 'planche', sets: [{ index: 0, done: true }], done: false },
    ],
  });
  const planned = (id: string, date: string, heavy: PlannedSession['heavyGroups']) =>
    ({
      id,
      dayIndex: 0,
      date,
      kind: 'dos-biceps',
      title: 'Dos et biceps',
      warmup: [],
      main: [],
      cooldown: [],
      estimatedMinutes: 40,
      heavyGroups: heavy,
    }) as PlannedSession;
  const groups = (
    logs: readonly SessionLog[],
    sessions: readonly PlannedSession[] = [],
  ): string[] =>
    recoveringGroups({
      date: TODAY,
      today: TODAY,
      weekStart: WEEK,
      logs,
      planned: sessions,
      byId: BY_ID,
    });

  it('laisse récupérer les muscles travaillés la veille, pas ceux d’avant-hier ni le gainage', () => {
    expect(groups([log(addDays(TODAY, -1), 'rowing-barre')])).toEqual(['dos']);
    expect(groups([log(addDays(TODAY, -2), 'rowing-barre')])).toEqual([]);
    expect(groups([log(addDays(TODAY, -1), 'rowing-barre', false)])).toEqual([]);
  });

  it('protège aussi la séance prévue demain, pas celle du jour, ni celle d’hier manquée, ni une séance déjà commencée', () => {
    expect(groups([], [planned('d3', addDays(TODAY, 1), ['pectoraux'])])).toEqual(['pectoraux']);
    expect(groups([], [planned('d1', addDays(TODAY, -1), ['pectoraux'])])).toEqual([]);
    expect(groups([], [planned('d2', TODAY, ['pectoraux'])])).toEqual([]);
    const started = { ...log(addDays(TODAY, 1), 'pompes', false), id: `${WEEK}:d3` };
    expect(groups([started], [planned('d3', addDays(TODAY, 1), ['pectoraux'])])).toEqual([]);
    expect(groups([], [{ ...planned('d3', addDays(TODAY, 1), []), kind: 'douce' }])).toEqual([]);
  });
});

describe('buildCustomSession : une séance en trois touchers', () => {
  it('compose une séance « Dos et biceps » adaptée, avec échauffement, dans la durée', () => {
    const { session, addable, resting, notices } = ready(buildCustomSession(input()));
    expect(session.kind).toBe('perso');
    expect(session.id).toBe('p1');
    expect(session.title).toBe('Dos et biceps');
    expect(session.date).toBe(TODAY);
    expect(session.dayIndex).toBe(2);
    expect(session.main.length).toBeGreaterThanOrEqual(3);
    expect(session.main[0]?.role).toBe('principal');
    expect(session.warmup.length).toBeGreaterThan(0);
    expect(session.cooldown.length).toBeGreaterThan(0);
    expect(session.estimatedMinutes).toBe(estimateSessionMinutes(session));
    expect(session.estimatedMinutes).toBeLessThanOrEqual(45 * 1.1);
    expect(session.heavyGroups).toEqual(expect.arrayContaining(['dos']));
    const groups = session.main.map((m) => libraryGroupOf(exercise(m.exerciseId)));
    expect(new Set(groups)).toEqual(new Set(['dos', 'biceps']));
    for (const m of session.main) {
      expect(exercise(m.exerciseId).equipment.every((e) => e !== 'machine')).toBe(true);
    }
    expect(addable.every((e) => !session.main.some((m) => m.exerciseId === e.id))).toBe(true);
    expect(resting).toEqual([]);
    expect(notices).toEqual([]);
  });

  it('préfère le matériel choisi et tient la durée choisie', () => {
    const machines = ready(buildCustomSession(input({ families: ['machines'], groups: ['dos'] })));
    expect(equipmentFamilyOf(exercise(machines.session.main[0]?.exerciseId ?? ''))).toBe(
      'machines',
    );
    for (const minutes of [20, 30, 45, 60] as const) {
      const { session } = ready(
        buildCustomSession(input({ minutes, groups: ['pectoraux', 'dos', 'quadriceps'] })),
      );
      expect(session.estimatedMinutes, String(minutes)).toBeLessThanOrEqual(minutes * 1.1);
      expect(session.main.length).toBeLessThanOrEqual(
        CUSTOM_SESSION_RULES.exercisesByMinutes[minutes],
      );
    }
  });

  it('applique les garde-fous : grossesse, douleur, niveau', () => {
    const pregnant = ready(
      buildCustomSession(
        input(
          { groups: ['pectoraux', 'abdominaux'], families: ['sans-materiel'] },
          { sex: 'femme', pregnantOrBreastfeeding: true },
        ),
      ),
    );
    const excluded = ['impact', 'allonge-dos', 'allonge-ventre', 'flexion-tronc'];
    for (const m of [
      ...pregnant.session.main,
      ...pregnant.addable.map((e) => ({ exerciseId: e.id })),
    ]) {
      expect(exercise(m.exerciseId).tags.some((t) => excluded.includes(t))).toBe(false);
    }
    const avoided = ready(buildCustomSession(input({ avoidedExerciseIds: ['rowing-elastique'] })));
    expect(avoided.session.main.map((m) => m.exerciseId)).not.toContain('rowing-elastique');
    expect(avoided.addable.map((e) => e.id)).not.toContain('rowing-elastique');
    const beginner = ready(
      buildCustomSession(input({ families: EQUIPMENT_FAMILIES }, {}, { level: 'debutant' })),
    );
    for (const e of [
      ...beginner.addable,
      ...beginner.session.main.map((m) => exercise(m.exerciseId)),
    ]) {
      expect(e.level).toBe('debutant');
    }
  });

  it('laisse récupérer un groupe travaillé à moins de 48 h et le dit', () => {
    const result = ready(buildCustomSession(input({ recovering: ['dos'] })));
    expect(result.resting).toEqual(['dos']);
    expect(result.session.title).toBe('Biceps');
    expect(result.notices).toEqual([CUSTOM_SESSION_TEXTS.resting('Dos')]);
    for (const m of result.session.main) {
      expect(exercise(m.exerciseId).primaryMuscles).not.toContain('dos');
    }
    const all = buildCustomSession(input({ groups: ['dos'], recovering: ['dos'] }));
    expect(all).toEqual({
      status: 'empty',
      resting: ['dos'],
      message: CUSTOM_SESSION_TEXTS.allResting,
    });
  });

  it('dit quand le matériel ne permet rien, et refuse des choix invalides', () => {
    expect(
      buildCustomSession(
        input({ groups: ['mollets'], families: ['barre-banc'] }, {}, { level: 'debutant' }),
      ).status,
    ).toBe('ready');
    const none = buildCustomSession(
      input({ groups: ['biceps'], families: ['sans-materiel'] }, {}, { level: 'debutant' }),
    );
    expect(none.status === 'empty' || none.status === 'ready').toBe(true);
    expect(buildCustomSession(input({ groups: [] })).status).toBe('invalid');
    expect(
      buildCustomSession(input({ groups: ['dos', 'biceps', 'triceps', 'pectoraux'] })).status,
    ).toBe('invalid');
    expect(buildCustomSession(input({ groups: ['dos', 'dos'] })).status).toBe('invalid');
    expect(buildCustomSession(input({ groups: ['nuque' as 'dos'] })).status).toBe('invalid');
    expect(buildCustomSession(input({ minutes: 25 as 20 })).status).toBe('invalid');
  });

  it('rend une séance vide avec un message quand rien ne convient', () => {
    const result = buildCustomSession(
      input({
        groups: ['biceps'],
        families: [],
        catalog: EXERCISE_FIXTURES.filter(
          (e) => e.equipment.length > 0 && e.pattern === 'flexion-coude',
        ),
      }),
    );
    expect(result).toEqual({ status: 'empty', resting: [], message: CUSTOM_SESSION_TEXTS.empty });
  });

  it('garde un choix fait à la main (ajout, retrait), revérifié exercice par exercice', () => {
    const auto = ready(buildCustomSession(input()));
    const added = auto.addable[0] as Exercise;
    const ids = [...auto.session.main.slice(1).map((m) => m.exerciseId), added.id];
    const manual = ready(buildCustomSession(input({ exerciseIds: ids })));
    expect(manual.session.main.map((m) => m.exerciseId)).toEqual(ids);
    expect(manual.addable.map((e) => e.id)).not.toContain(added.id);
    expect(buildCustomSession(input({ exerciseIds: ['inconnu'] }))).toEqual({
      status: 'invalid',
      message: CUSTOM_SESSION_TEXTS.invalidExercise,
    });
    expect(buildCustomSession(input({ exerciseIds: ['presse-a-cuisses'] })).status).toBe('invalid');
    expect(
      buildCustomSession(input({ exerciseIds: Array.from({ length: 11 }, () => 'pompes') })),
    ).toEqual({ status: 'invalid', message: CUSTOM_SESSION_TEXTS.tooManyExercises });
  });

  it('ne dépasse jamais la moitié du plafond hebdomadaire de séries d’un groupe', () => {
    for (const level of ['debutant', 'intermediaire', 'confirme'] as const) {
      const { session } = ready(
        buildCustomSession(
          input(
            { groups: ['pectoraux'], minutes: 60, families: EQUIPMENT_FAMILIES },
            {},
            { level },
          ),
        ),
      );
      const sets = session.main.reduce((n, m) => n + m.prescription.sets, 0);
      expect(sets).toBeLessThanOrEqual(WEEKLY_VOLUME[level].max / 2);
    }
  });

  it('fait varier les exercices d’une séance à l’autre et reste déterministe', () => {
    const ids = (rotation: number) =>
      ready(
        buildCustomSession(
          input({ rotation, groups: ['pectoraux'], families: EQUIPMENT_FAMILIES }),
        ),
      )
        .session.main.map((m) => m.exerciseId)
        .join();
    expect(ids(0)).toBe(ids(0));
    expect(ids(1)).not.toBe(ids(0));
    const reversed = buildCustomSession(input({ catalog: [...EXERCISE_FIXTURES].reverse() }));
    expect(reversed).toEqual(buildCustomSession(input()));
  });

  it('compose aussi une séance de cardio ou de mobilité, sans échauffement de force', () => {
    const { session } = ready(buildCustomSession(input({ groups: ['mobilite'], minutes: 20 })));
    expect(session.warmup).toEqual([]);
    expect(session.heavyGroups).toEqual([]);
    expect(session.main.every((m) => m.prescription.target.measure === 'duree')).toBe(true);
  });
});
