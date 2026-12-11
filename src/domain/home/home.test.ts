import { describe, expect, it } from 'vitest';
import { COMPANION_ACCESSORIES, INITIAL_COMPANION_STATE, equip, isUnlocked } from '../companion';
import { addDays } from '../shared';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_IDS,
  ACHIEVEMENT_SEEDS,
  CATEGORY_LABELS,
  DAILY_MISSIONS,
  DAILY_MISSION_IDS,
  HOME_ITEMS,
  HOME_ITEM_IDS,
  HOME_MAX_VALUE,
  HOME_TEXTS,
  INITIAL_HOME_STATE,
  ITEM_CATEGORIES,
  OUTFIT_IDS,
  OUTFIT_ITEMS,
  ROOM_IDS,
  ROOM_SLOTS,
  SEED_RULES,
  SEED_SOURCES,
  SHOP_ITEMS,
  SLOT_IDS,
  STARTER_ITEMS,
  WEEKLY_MISSIONS,
  WEEKLY_MISSION_IDS,
  acknowledgeNews,
  addSeeds,
  buy,
  dailyMissions,
  dayPeriod,
  declareMission,
  earn,
  ensureDay,
  ensureWeek,
  findHomeItem,
  findShopItem,
  hashString,
  homeNews,
  isAchievementMet,
  isOwned,
  isRoomUnlocked,
  isUnlockReached,
  levelOf,
  levelProgress,
  missionDef,
  missionProgress,
  newAchievements,
  nextRoom,
  ownedItems,
  ownedOutfitIds,
  pendingDailyMissions,
  place,
  plantCount,
  purchaseCount,
  recordGesture,
  refreshLedgers,
  remainingToday,
  settleMissions,
  syncAchievements,
  unlockedRooms,
  weeklyMissions,
  xpForLevel,
} from '.';
import type { AchievementStats, HomeGesture, HomeProgress, HomeState, MissionContext } from '.';

/** Valeur attendue (les tests échouent clairement si elle manque). */
function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('valeur attendue');
  return value;
}

const DAY = '2026-11-30'; // un lundi
const CTX: MissionContext = { sportEnabled: false, trainingDay: false };
const PROGRESS: HomeProgress = { best: 0, sessions: 0, recipesTried: 0, quizCorrect: 0, level: 1 };
const STATS: AchievementStats = {
  ...PROGRESS,
  gestures: 0,
  missions: 0,
  purchases: 0,
  ownedItems: 0,
  plants: 0,
  rainbowWeek: false,
};

const input = (
  overrides: Partial<{ day: string; streakContinued: boolean; context: MissionContext }> = {},
) => ({
  day: DAY,
  context: CTX,
  streakContinued: false,
  ...overrides,
});

function gestures(state: HomeState, gesture: HomeGesture, times: number, day = DAY): HomeState {
  let next = state;
  for (let i = 0; i < times; i += 1) next = recordGesture(next, gesture, input({ day }));
  return next;
}

/** État dont les missions du jour et de la semaine sont imposées (tests de règles). */
function withMissions(
  state: HomeState,
  daily: HomeState['day'] extends infer D ? (D extends { missions: infer M } ? M : never) : never,
  weekly: readonly (typeof WEEKLY_MISSION_IDS)[number][] = [],
): HomeState {
  return {
    ...state,
    day: { day: DAY, missions: daily, done: [], counts: {}, seeds: {} },
    week: { weekStart: DAY, missions: weekly, done: [], counts: {} },
  };
}

describe('catalogue de la maison', () => {
  it('chaque identifiant a exactement une entrée, et inversement', () => {
    expect(HOME_ITEMS.map((i) => i.id)).toEqual([...HOME_ITEM_IDS]);
    expect(OUTFIT_ITEMS.map((i) => i.id)).toEqual([...OUTFIT_IDS]);
    expect(new Set(SHOP_ITEMS.map((i) => i.id)).size).toBe(SHOP_ITEMS.length);
  });

  it('propose une cinquantaine d’objets dans toutes les catégories', () => {
    expect(SHOP_ITEMS.length).toBeGreaterThanOrEqual(50);
    for (const category of ITEM_CATEGORIES) {
      expect(
        SHOP_ITEMS.some((i) => i.category === category),
        category,
      ).toBe(true);
      expect(CATEGORY_LABELS[category]).toBeTruthy();
    }
  });

  it('un objet a un prix positif OU un palier, et des emplacements existants', () => {
    for (const item of SHOP_ITEMS) {
      if (item.acquisition.kind === 'prix') {
        expect(item.acquisition.seeds, item.id).toBeGreaterThan(0);
        expect(item.acquisition.seeds, item.id).toBeLessThanOrEqual(200);
      }
      expect(item.line.length, item.id).toBeGreaterThan(5);
      if (item.kind === 'deco') {
        expect(item.slots.length, item.id).toBeGreaterThan(0);
        for (const slot of item.slots) expect(SLOT_IDS).toContain(slot);
      }
    }
  });

  it('chaque emplacement accueille au moins un objet, dans au moins une pièce', () => {
    for (const slot of SLOT_IDS) {
      expect(
        HOME_ITEMS.some((i) => i.slots.includes(slot)),
        slot,
      ).toBe(true);
      expect(
        ROOM_IDS.some((r) => ROOM_SLOTS[r].includes(slot)),
        slot,
      ).toBe(true);
    }
  });

  it('les accessoires sportifs et les paliers de séances suivent l’ADR 0015', () => {
    const sport = HOME_ITEMS.filter((i) => i.category === 'sport');
    expect(sport.every((i) => i.acquisition.kind === 'palier')).toBe(true);
  });

  it('les tenues de la boutique sont des accessoires du compagnon à débloquer par achat', () => {
    for (const id of OUTFIT_IDS) {
      const accessory = COMPANION_ACCESSORIES.find((a) => a.id === id);
      expect(accessory?.unlockAt, id).toEqual({ kind: 'boutique' });
      expect(isUnlocked(must(accessory), INITIAL_COMPANION_STATE, 0, [])).toBe(false);
      expect(isUnlocked(must(accessory), INITIAL_COMPANION_STATE, 0, [id])).toBe(true);
    }
    const look = {
      color: 'menthe',
      eyes: 'ronds',
      accessories: { tete: 'chapeau-de-paille' },
    } as const;
    expect(equip(INITIAL_COMPANION_STATE, look).ok).toBe(false);
    expect(equip(INITIAL_COMPANION_STATE, look, 0, ['chapeau-de-paille']).ok).toBe(true);
  });

  it('les objets de départ sont placés et gratuits', () => {
    expect(STARTER_ITEMS.every((id) => findHomeItem(id) !== undefined)).toBe(true);
    expect(Object.values(INITIAL_HOME_STATE.rooms.salon ?? {})).toEqual(
      expect.arrayContaining([...STARTER_ITEMS]),
    );
  });

  it('cherche un objet par identifiant', () => {
    expect(findShopItem('canape')?.label).toBe('Canapé sauge');
    expect(findShopItem('pull-tricot')?.kind).toBe('tenue');
    expect(findShopItem('fusee')).toBeUndefined();
    expect(findHomeItem('pull-tricot')).toBeUndefined();
  });
});

describe('niveaux et pièces', () => {
  it('seuils cumulés puis +400 par niveau', () => {
    expect(xpForLevel(0)).toBe(0);
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(40);
    expect(xpForLevel(10)).toBe(1300);
    expect(xpForLevel(11)).toBe(1700);
    expect(levelOf(0)).toBe(1);
    expect(levelOf(39)).toBe(1);
    expect(levelOf(40)).toBe(2);
    expect(levelOf(100)).toBe(3);
    expect(levelOf(1700)).toBe(11);
    expect(levelOf(HOME_MAX_VALUE)).toBe(99);
  });

  it('progression dans le niveau, sans pourcentage', () => {
    expect(levelProgress(50)).toEqual({ level: 2, into: 10, span: 60 });
    expect(levelProgress(HOME_MAX_VALUE)).toEqual({ level: 99, into: 0, span: 0 });
  });

  it('salon au niveau 1, cuisine 2, balcon 3, salle de sport 4, chambre 6, salle de bain 8', () => {
    expect(unlockedRooms(1)).toEqual(['salon']);
    expect(unlockedRooms(2)).toEqual(['salon', 'cuisine']);
    expect(unlockedRooms(4)).toEqual(['salon', 'cuisine', 'balcon', 'salle-de-sport']);
    expect(unlockedRooms(6)).toContain('chambre');
    expect(unlockedRooms(8)).toEqual([...ROOM_IDS]);
    expect(isRoomUnlocked('balcon', 2)).toBe(false);
    expect(isRoomUnlocked('balcon', 3)).toBe(true);
    expect(nextRoom(1)).toEqual({ room: 'cuisine', level: 2 });
    expect(nextRoom(4)).toEqual({ room: 'chambre', level: 6 });
    expect(nextRoom(8)).toBeUndefined();
  });
});

describe('moment de la journée', () => {
  it.each([
    [0, 'nuit'],
    [5, 'nuit'],
    [6, 'matin'],
    [10, 'matin'],
    [11, 'jour'],
    [17, 'jour'],
    [18, 'soir'],
    [21, 'soir'],
    [22, 'nuit'],
    [23, 'nuit'],
  ] as const)('%i h : %s', (hour, period) => {
    expect(dayPeriod(hour)).toBe(period);
  });
});

describe('missions déterministes', () => {
  it('hachage stable', () => {
    expect(hashString('a')).toBe(hashString('a'));
    expect(hashString('a')).not.toBe(hashString('b'));
    expect(hashString('')).toBe(0x811c9dc5);
  });

  it('même date et même contexte : mêmes missions ; trois missions distinctes', () => {
    for (let i = 0; i < 60; i += 1) {
      const day = addDays(DAY, i);
      const missions = dailyMissions(day, CTX);
      expect(missions).toEqual(dailyMissions(day, CTX));
      expect(missions).toHaveLength(3);
      expect(new Set(missions).size).toBe(3);
      // Une mission d'app, puis une seconde, puis une mission bien-être déclarée.
      expect(missionDef(must(missions[0])).progress.kind).toBe('geste');
      expect(missionDef(must(missions[1])).progress.kind).toBe('geste');
      expect(missionDef(must(missions[2])).progress.kind).toBe('declaree');
      expect(missions).not.toContain('seance-du-jour');
    }
  });

  it('varie d’un jour à l’autre et couvre tout le catalogue du jour', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 120; i += 1) {
      for (const id of dailyMissions(addDays(DAY, i), {
        sportEnabled: true,
        trainingDay: i % 3 === 0,
      })) {
        seen.add(id);
      }
    }
    expect([...seen].sort()).toEqual([...DAILY_MISSION_IDS].sort());
  });

  it('un jour de séance : « Termine ta séance du jour »', () => {
    expect(dailyMissions(DAY, { sportEnabled: true, trainingDay: true })[1]).toBe('seance-du-jour');
  });

  it('missions de la semaine : trois, distinctes, les séances seulement avec le Sport', () => {
    for (let i = 0; i < 30; i += 1) {
      const week = addDays(DAY, i * 7);
      const plain = weeklyMissions(week, CTX);
      expect(plain).toEqual(weeklyMissions(week, CTX));
      expect(new Set(plain).size).toBe(3);
      expect(plain).not.toContain('deux-seances');
      const sport = weeklyMissions(week, { sportEnabled: true, trainingDay: false });
      expect(sport).toContain('deux-seances');
      expect(new Set(sport).size).toBe(3);
    }
  });

  it('aucune mission ne parle de poids, de calories ni de restriction', () => {
    for (const mission of [...DAILY_MISSIONS, ...WEEKLY_MISSIONS]) {
      expect(mission.title).not.toMatch(/poids|kilo|kcal|calori|moins manger|régime|maigr|peser/i);
    }
    expect(DAILY_MISSIONS.map((m) => m.id)).toEqual([...DAILY_MISSION_IDS]);
    expect(WEEKLY_MISSIONS.map((m) => m.id)).toEqual([...WEEKLY_MISSION_IDS]);
  });

  it('missionDef refuse un identifiant inconnu', () => {
    expect(() => missionDef('inconnue' as never)).toThrow(RangeError);
  });

  it('avancement borné à la cible ; une déclarée vaut 0 tant qu’elle n’est pas faite', () => {
    expect(missionProgress(missionDef('coche-trois-articles'), { courses: 7 }, false)).toBe(3);
    expect(missionProgress(missionDef('coche-trois-articles'), {}, false)).toBe(0);
    expect(missionProgress(missionDef('mobilite'), {}, false)).toBe(0);
    expect(missionProgress(missionDef('mobilite'), {}, true)).toBe(1);
  });

  it('les journaux sont figés pour le jour et la semaine', () => {
    const day = ensureDay(undefined, DAY, CTX);
    expect(ensureDay(day, DAY, { sportEnabled: true, trainingDay: true })).toBe(day);
    expect(ensureDay(day, addDays(DAY, 1), CTX).day).toBe(addDays(DAY, 1));
    const week = ensureWeek(undefined, addDays(DAY, 3), CTX);
    expect(week.weekStart).toBe(DAY);
    expect(ensureWeek(week, addDays(DAY, 6), CTX)).toBe(week);
    expect(ensureWeek(week, addDays(DAY, 7), CTX).weekStart).toBe(addDays(DAY, 7));
    const state = refreshLedgers(INITIAL_HOME_STATE, DAY, CTX);
    expect(refreshLedgers(state, DAY, CTX)).toBe(state);
  });
});

describe('économie : graines et plafonds', () => {
  it('chaque source a un gain et un plafond positifs', () => {
    for (const source of SEED_SOURCES) {
      expect(SEED_RULES[source].seeds).toBeGreaterThan(0);
      expect(SEED_RULES[source].perDay).toBeGreaterThan(0);
    }
  });

  it('sans journal ouvert, aucun gain', () => {
    expect(earn(INITIAL_HOME_STATE, 'quiz')).toEqual({ state: INITIAL_HOME_STATE, gained: 0 });
    expect(remainingToday(undefined, 'quiz')).toBe(2);
  });

  it.each([
    ['quiz', { kind: 'quiz', correct: false }, 3, 2],
    ['repas', { kind: 'repas', recipesTried: 0 }, 3, 3],
    ['courses', { kind: 'courses' }, 1, 5],
    ['seance', { kind: 'seance' }, 10, 1],
  ] as const)('%s : %i graines, %i fois par jour au plus', (source, gesture, seeds, perDay) => {
    const empty = withMissions(INITIAL_HOME_STATE, ['mobilite', 'verre-eau', 'marche']);
    const once = recordGesture(empty, gesture, input());
    expect(once.seeds).toBe(seeds);
    const many = gestures(empty, gesture, perDay + 5);
    expect(many.seeds).toBe(seeds * perDay);
    expect(many.day?.seeds[source]).toBe(perDay);
    expect(remainingToday(many.day, source)).toBe(0);
    // Le lendemain, le plafond repart.
    const tomorrow = recordGesture(many, gesture, input({ day: addDays(DAY, 1) }));
    expect(tomorrow.seeds - many.seeds).toBeGreaterThanOrEqual(seeds);
  });

  it('nouvelle recette : bonus quand le nombre de recettes testées augmente, plafonné', () => {
    const empty = withMissions(INITIAL_HOME_STATE, ['mobilite', 'verre-eau', 'marche']);
    const first = recordGesture(empty, { kind: 'repas', recipesTried: 1 }, input());
    expect(first.seeds).toBe(3 + 5);
    expect(first.totals.recipesTried).toBe(1);
    const same = recordGesture(first, { kind: 'repas', recipesTried: 1 }, input());
    expect(same.seeds - first.seeds).toBe(3);
    const second = recordGesture(same, { kind: 'repas', recipesTried: 2 }, input());
    expect(second.seeds - same.seeds).toBe(8);
    const third = recordGesture(second, { kind: 'repas', recipesTried: 3 }, input());
    expect(third.seeds - second.seeds).toBe(0); // repas et nouvelle recette au plafond
    expect(third.totals.recipesTried).toBe(3);
    // Un avis retiré fait baisser le compte sans rien retirer.
    const fewer = recordGesture(third, { kind: 'repas', recipesTried: 1 }, input());
    expect(fewer.seeds).toBe(third.seeds);
    expect(fewer.totals.recipesTried).toBe(1);
  });

  it('série prolongée : 2 graines, une fois par jour', () => {
    const empty = withMissions(INITIAL_HOME_STATE, ['mobilite', 'verre-eau', 'marche']);
    const once = recordGesture(empty, { kind: 'courses' }, input({ streakContinued: true }));
    expect(once.seeds).toBe(1 + 2);
    const twice = recordGesture(once, { kind: 'courses' }, input({ streakContinued: true }));
    expect(twice.seeds - once.seeds).toBe(1);
  });

  it('bonnes réponses et gestes comptés à vie', () => {
    const state = recordGesture(
      recordGesture(INITIAL_HOME_STATE, { kind: 'quiz', correct: true }, input()),
      { kind: 'quiz', correct: false },
      input(),
    );
    expect(state.totals.quizCorrect).toBe(1);
    expect(state.totals.gestures).toBe(2);
  });

  it('aucun geste ne retire de graines ; solde et cumul plafonnés', () => {
    const rich = {
      ...INITIAL_HOME_STATE,
      seeds: HOME_MAX_VALUE - 1,
      lifetimeSeeds: HOME_MAX_VALUE - 1,
    };
    const next = gestures(rich, { kind: 'seance' }, 3);
    expect(next.seeds).toBe(HOME_MAX_VALUE);
    expect(next.lifetimeSeeds).toBe(HOME_MAX_VALUE);
    expect(addSeeds(rich, 0)).toBe(rich);
    expect(addSeeds(rich, -5)).toBe(rich);
  });
});

describe('missions accomplies', () => {
  it('une mission de geste se remplit et crédite graines et XP tout de suite, une seule fois', () => {
    const start = withMissions(INITIAL_HOME_STATE, [
      'coche-trois-articles',
      'quiz-du-jour',
      'mobilite',
    ]);
    const two = gestures(start, { kind: 'courses' }, 2);
    expect(two.day?.done).toEqual([]);
    const three = gestures(two, { kind: 'courses' }, 1);
    expect(three.day?.done).toEqual(['coche-trois-articles']);
    expect(three.xp).toBe(10);
    expect(three.seeds).toBe(3 + 5);
    expect(three.totals.missions).toBe(1);
    expect(three.week?.counts['mission-jour']).toBe(1);
    const four = gestures(three, { kind: 'courses' }, 1);
    expect(four.xp).toBe(10);
    expect(pendingDailyMissions(four)).toEqual(['quiz-du-jour', 'mobilite']);
  });

  it('mission déclarée : « C’est fait » une fois ; refus hors programme ou non déclarative', () => {
    const start = withMissions(INITIAL_HOME_STATE, ['quiz-du-jour', 'note-un-repas', 'mobilite']);
    const done = declareMission(start, 'mobilite', DAY, CTX);
    expect(done.ok).toBe(true);
    if (!done.ok) return;
    expect(done.state.day?.done).toEqual(['mobilite']);
    expect(done.state.seeds).toBe(5);
    expect(done.state.xp).toBe(10);
    const again = declareMission(done.state, 'mobilite', DAY, CTX);
    expect(again.ok && again.state.seeds).toBe(5);
    expect(declareMission(start, 'marche', DAY, CTX)).toEqual({
      ok: false,
      message: HOME_TEXTS.missionUnknown,
    });
    expect(declareMission(start, 'quiz-du-jour', DAY, CTX).ok).toBe(false);
  });

  it('mission de la semaine : 40 XP et 15 graines ; « 10 missions du jour » compte les missions', () => {
    let state = withMissions(
      INITIAL_HOME_STATE,
      ['mobilite', 'verre-eau', 'marche'],
      ['dix-missions', 'cinq-quiz', 'sept-repas'],
    );
    state = { ...state, week: { ...must(state.week), counts: { 'mission-jour': 9 } } };
    const done = declareMission(state, 'marche', DAY, CTX);
    expect(done.ok && done.state.week?.done).toEqual(['dix-missions']);
    expect(done.ok && done.state.xp).toBe(10 + 40);
    expect(done.ok && done.state.seeds).toBe(5 + 15);
  });

  it('settleMissions sans journaux : inchangé', () => {
    expect(settleMissions(INITIAL_HOME_STATE)).toBe(INITIAL_HOME_STATE);
  });

  it('une journée complète fait monter de niveau sans jamais redescendre', () => {
    let state: HomeState = INITIAL_HOME_STATE;
    for (let i = 0; i < 14; i += 1) {
      const day = addDays(DAY, i);
      state = refreshLedgers(state, day, CTX);
      for (const id of must(state.day).missions) {
        const def = missionDef(id);
        if (def.progress.kind === 'declaree') {
          const result = declareMission(state, id, day, CTX);
          if (result.ok) state = result.state;
        }
      }
      for (const gesture of [
        { kind: 'quiz', correct: true },
        { kind: 'repas', recipesTried: i + 1 },
        { kind: 'repas', recipesTried: i + 1 },
        { kind: 'courses' },
        { kind: 'courses' },
        { kind: 'courses' },
      ] as const) {
        const before = state;
        state = recordGesture(state, gesture, input({ day }));
        expect(state.seeds).toBeGreaterThanOrEqual(before.seeds);
        expect(state.xp).toBeGreaterThanOrEqual(before.xp);
      }
      expect(state.day?.done).toHaveLength(3);
    }
    expect(levelOf(state.xp)).toBeGreaterThanOrEqual(4);
  });
});

describe('inventaire et boutique', () => {
  const rich = { ...INITIAL_HOME_STATE, seeds: 500 };

  it('paliers : série, séances, recettes, quiz et niveau', () => {
    expect(isUnlockReached({ kind: 'serie', days: 7 }, { ...PROGRESS, best: 7 })).toBe(true);
    expect(isUnlockReached({ kind: 'serie', days: 7 }, { ...PROGRESS, best: 6 })).toBe(false);
    expect(isUnlockReached({ kind: 'seances', count: 3 }, { ...PROGRESS, sessions: 3 })).toBe(true);
    expect(isUnlockReached({ kind: 'recettes', count: 5 }, { ...PROGRESS, recipesTried: 4 })).toBe(
      false,
    );
    expect(isUnlockReached({ kind: 'quiz', count: 10 }, { ...PROGRESS, quizCorrect: 10 })).toBe(
      true,
    );
    expect(isUnlockReached({ kind: 'niveau', level: 5 }, { ...PROGRESS, level: 5 })).toBe(true);
  });

  it('possédé : départ, achat ou palier (dérivé)', () => {
    expect(isOwned(must(findShopItem('pouf')), INITIAL_HOME_STATE, PROGRESS)).toBe(true);
    expect(isOwned(must(findShopItem('canape')), INITIAL_HOME_STATE, PROGRESS)).toBe(false);
    expect(
      isOwned(must(findShopItem('canape')), { ...INITIAL_HOME_STATE, owned: ['canape'] }, PROGRESS),
    ).toBe(true);
    expect(
      isOwned(must(findShopItem('tapis-yoga')), INITIAL_HOME_STATE, { ...PROGRESS, sessions: 1 }),
    ).toBe(true);
    expect(ownedItems(INITIAL_HOME_STATE, PROGRESS).map((i) => i.id)).toEqual([
      'pouf',
      'succulentes',
      'tapis-sauge',
    ]);
  });

  it('achat : débite le solde, refuse inconnu, déjà possédé, palier et solde insuffisant', () => {
    const bought = buy(rich, 'canape', PROGRESS);
    expect(bought.ok && bought.state.seeds).toBe(410);
    expect(bought.ok && bought.state.owned).toEqual(['canape']);
    expect(bought.ok && bought.state.lifetimeSeeds).toBe(0);
    expect(buy(rich, 'fusee', PROGRESS)).toMatchObject({ ok: false, reason: 'inconnu' });
    expect(buy(rich, 'pouf', PROGRESS)).toMatchObject({ ok: false, reason: 'deja-possede' });
    expect(buy(rich, 'tapis-yoga', PROGRESS)).toMatchObject({ ok: false, reason: 'palier' });
    expect(buy(INITIAL_HOME_STATE, 'canape', PROGRESS)).toMatchObject({
      ok: false,
      reason: 'graines',
      message: HOME_TEXTS.refused.graines,
    });
    const outfit = buy(rich, 'noeud-papillon', PROGRESS);
    expect(outfit.ok && ownedOutfitIds(outfit.state)).toEqual(['noeud-papillon']);
    if (bought.ok) expect(purchaseCount(bought.state)).toBe(1);
  });

  it('placement : pièce ouverte, emplacement existant, objet possédé et compatible', () => {
    const owned = { ...INITIAL_HOME_STATE, owned: ['canape', 'poisson', 'papier-pois'] as const };
    const placed = place(
      { ...owned, owned: [...owned.owned] },
      'salon',
      'sol-droit',
      'canape',
      PROGRESS,
    );
    expect(placed.ok && placed.state.rooms.salon).toEqual({
      'sol-gauche': 'pouf',
      etagere: 'succulentes',
      tapis: 'tapis-sauge',
      'sol-droit': 'canape',
    });
    const state = { ...owned, owned: [...owned.owned] };
    expect(place(state, 'cuisine', 'sol-droit', 'canape', PROGRESS)).toMatchObject({
      ok: false,
      reason: 'piece-verrouillee',
    });
    expect(place(state, 'balcon', 'murs', 'papier-pois', { ...PROGRESS, level: 3 })).toMatchObject({
      ok: false,
      reason: 'emplacement',
    });
    expect(place(state, 'salon', 'sol-droit', 'fauteuil', PROGRESS)).toMatchObject({
      ok: false,
      reason: 'non-possede',
    });
    expect(place(state, 'salon', 'mur', 'canape', PROGRESS)).toMatchObject({
      ok: false,
      reason: 'incompatible',
    });
  });

  it('déplacer un objet libère son ancien emplacement ; vider un emplacement', () => {
    const moved = place(INITIAL_HOME_STATE, 'salon', 'sol-droit', 'pouf', PROGRESS);
    expect(moved.ok && moved.state.rooms.salon).toEqual({
      'sol-droit': 'pouf',
      etagere: 'succulentes',
      tapis: 'tapis-sauge',
    });
    const emptied = place(INITIAL_HOME_STATE, 'salon', 'etagere', undefined, PROGRESS);
    expect(emptied.ok && emptied.state.rooms.salon).toEqual({
      'sol-gauche': 'pouf',
      tapis: 'tapis-sauge',
    });
    const fresh = place(INITIAL_HOME_STATE, 'cuisine', 'etagere', 'succulentes', {
      ...PROGRESS,
      level: 2,
    });
    expect(fresh.ok && fresh.state.rooms.cuisine).toEqual({ etagere: 'succulentes' });
  });

  it('plantes comptées (départ, achats, paliers)', () => {
    expect(plantCount(INITIAL_HOME_STATE, PROGRESS)).toBe(1);
    expect(
      plantCount(
        { ...INITIAL_HOME_STATE, owned: ['cactus', 'monstera'] },
        { ...PROGRESS, best: 14 },
      ),
    ).toBe(4);
  });
});

describe('succès', () => {
  it('une règle par succès, chacune atteignable', () => {
    expect(ACHIEVEMENTS.map((a) => a.id)).toEqual([...ACHIEVEMENT_IDS]);
    const all: AchievementStats = {
      best: 30,
      sessions: 10,
      recipesTried: 25,
      quizCorrect: 50,
      level: 8,
      gestures: 1,
      missions: 30,
      purchases: 1,
      ownedItems: 10,
      plants: 3,
      rainbowWeek: true,
    };
    for (const id of ACHIEVEMENT_IDS) {
      expect(isAchievementMet(id, all), id).toBe(true);
      expect(isAchievementMet(id, STATS), id).toBe(false);
    }
  });

  it.each([
    ['premier-pas', { gestures: 1 }],
    ['premiere-seance', { sessions: 1 }],
    ['serie-7', { best: 7 }],
    ['gourmet-10', { recipesTried: 10 }],
    ['quiz-10', { quizCorrect: 10 }],
    ['semaine-arc-en-ciel', { rainbowWeek: true }],
    ['premiere-mission', { missions: 1 }],
    ['premier-achat', { purchases: 1 }],
    ['jardinier', { plants: 3 }],
    ['niveau-3', { level: 3 }],
  ] as const)('%s', (id, patch) => {
    expect(isAchievementMet(id, { ...STATS, ...patch })).toBe(true);
  });

  it('nouveaux succès datés, jamais en double, et 10 graines chacun', () => {
    const fresh = newAchievements([], { ...STATS, gestures: 1, sessions: 1 }, DAY);
    expect(fresh).toEqual([
      { id: 'premier-pas', on: DAY },
      { id: 'premiere-seance', on: DAY },
    ]);
    const state = syncAchievements(INITIAL_HOME_STATE, { ...STATS, gestures: 1, sessions: 1 }, DAY);
    expect(state.achievements).toHaveLength(2);
    expect(state.seeds).toBe(2 * ACHIEVEMENT_SEEDS);
    // Mémorisés : la semaine arc-en-ciel reste acquise même si la semaine change.
    const rainbow = syncAchievements(state, { ...STATS, rainbowWeek: true }, DAY);
    const later = syncAchievements(rainbow, { ...STATS, rainbowWeek: false }, addDays(DAY, 7));
    expect(later).toBe(rainbow);
    expect(later.achievements.map((a) => a.id)).toContain('semaine-arc-en-ciel');
  });
});

describe('nouvelles à célébrer', () => {
  it('graines gagnées, niveau et succès depuis le dernier acquittement', () => {
    expect(homeNews(INITIAL_HOME_STATE)).toEqual({ seeds: 0, achievements: [] });
    const state = syncAchievements(
      { ...INITIAL_HOME_STATE, xp: 100, lifetimeSeeds: 12, seeds: 12 },
      { ...STATS, gestures: 1 },
      DAY,
    );
    expect(homeNews(state)).toEqual({
      seeds: 22,
      level: 3,
      achievements: [{ id: 'premier-pas', on: DAY }],
    });
    const seen = acknowledgeNews(state);
    expect(homeNews(seen)).toEqual({ seeds: 0, achievements: [] });
    expect(acknowledgeNews(seen)).toBe(seen);
  });
});

describe('bienveillance', () => {
  const texts = [
    ...HOME_TEXTS.pets,
    HOME_TEXTS.sleeping,
    HOME_TEXTS.morning,
    HOME_TEXTS.evening,
    ...Object.values(HOME_TEXTS.refused),
    HOME_TEXTS.missionUnknown,
    HOME_TEXTS.howToEarn,
    ...SHOP_ITEMS.map((i) => i.line),
    ...ACHIEVEMENTS.map((a) => `${a.title} ${a.condition}`),
  ];

  it('aucun texte culpabilisant ni de poids ou de calories', () => {
    for (const text of texts) {
      expect(text).not.toMatch(
        /tu n['’]as pas|dommage|perdu|échec|paresse|honte|poids|kilo|kcal|calori|grossi|maigri/i,
      );
    }
  });

  it('rien ne décroît avec le temps : un mois sans geste ne change pas l’état', () => {
    const state = { ...INITIAL_HOME_STATE, seeds: 42, xp: 120, owned: ['canape' as const] };
    const later = refreshLedgers(state, addDays(DAY, 30), CTX);
    expect(later.seeds).toBe(42);
    expect(later.xp).toBe(120);
    expect(later.owned).toEqual(['canape']);
    expect(later.rooms).toBe(state.rooms);
  });
});
