import { describe, expect, it } from 'vitest';
import { FixedClock, createInMemoryPorts } from '../testing';
import { createUseCases } from '.';
import type { HomeView, ShoppingResult } from '.';
import { HOME_TEXTS, INITIAL_HOME_STATE, SEED_RULES } from '@domain/home';
import type { HomeState } from '@domain/home';
import type { QuizQuestion } from '@domain/quiz';
import { FIXTURE_RECIPES, makeProfile } from '@domain/testing/fixtures';
import { makeTraining } from '@domain/testing/training.fixtures';
import type { SessionLog } from '@domain/training';

/** Valeur attendue (les tests échouent clairement si elle manque). */
function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('valeur attendue');
  return value;
}

const QUESTIONS: QuizQuestion[] = ['q1', 'q2', 'q3', 'q4', 'q5'].map((id) => ({
  id,
  question: `Question ${id} ?`,
  choices: ['A', 'B', 'C', 'D'],
  correctIndex: 1,
  explanation: `Parce que ${id}.`,
  category: 'histoire',
  difficulty: 'facile',
}));

// Lundi 30 novembre 2026, 10 h UTC.
const setup = async (instant = '2026-11-30T10:00:00.000Z') => {
  const ports = createInMemoryPorts({
    recipes: FIXTURE_RECIPES,
    questions: QUESTIONS,
    clock: new FixedClock(instant),
  });
  const uc = createUseCases(ports);
  await uc.saveProfile(makeProfile());
  return { ports, uc };
};
type Env = Awaited<ReturnType<typeof setup>>;

async function answer({ uc }: Env, index = 1): Promise<void> {
  const quiz = await uc.getQuiz();
  await uc.answerQuiz({ questionId: quiz?.questionId ?? '', answerIndex: index });
}

const nextDay = ({ ports }: Env) => {
  ports.clock.set(new Date(ports.clock.now().getTime() + 86_400_000).toISOString());
  ports.device.values.session.clear();
};

async function meals({ uc }: Env) {
  const view = await uc.getCurrentPlan();
  if (view.status !== 'ready') throw new Error('menu attendu');
  return view.plan.meals.map((m) => ({ weekStart: view.plan.weekStart, mealId: m.id }));
}

const keys = (result: ShoppingResult): string[] => {
  if (result.status !== 'ready') throw new Error('liste attendue');
  return result.list.sections.flatMap((s) => s.items).map((i) => i.key);
};

const withSeeds = (env: Env, seeds: number, patch: Partial<HomeState> = {}) => {
  env.ports.state.home = { ...env.ports.state.home, seeds, lifetimeSeeds: seeds, ...patch };
};

const status = (home: HomeView, id: string) => home.shop.find((e) => e.item.id === id)?.status;

describe('getHome', () => {
  it('ouvre la maison : salon offert, trois missions du jour et de la semaine, aucune graine', async () => {
    const env = await setup();
    const home = await env.uc.getHome();
    expect(home).toMatchObject({ enabled: true, seeds: 0, level: 1, levelInto: 0, levelSpan: 40 });
    expect(home.nextRoom).toEqual({ room: 'cuisine', level: 2 });
    expect(home.rooms.map((r) => [r.id, r.unlocked])).toEqual([
      ['salon', true],
      ['cuisine', false],
      ['balcon', false],
      ['salle-de-sport', false],
      ['chambre', false],
      ['salle-de-bain', false],
    ]);
    expect(home.rooms[0]?.layout).toEqual(INITIAL_HOME_STATE.rooms.salon);
    expect(home.daily).toHaveLength(3);
    expect(home.weekly).toHaveLength(3);
    expect(home.daily.every((m) => m.progress === 0 && !m.done)).toBe(true);
    expect(home.achievements.every((a) => a.on === undefined)).toBe(true);
    expect(home.rules).toEqual(SEED_RULES);
    expect(home.period).toBe('matin');
    expect(home.season).toBe('automne');
    expect(status(home, 'pouf')).toBe('owned');
    expect(status(home, 'canape')).toBe('expensive');
    expect(status(home, 'tapis-yoga')).toBe('locked');
    // Les missions sont figées et enregistrées dès la première lecture.
    expect(env.ports.state.home.day?.missions).toEqual(home.daily.map((m) => m.id));
    expect((await env.uc.getHome()).daily).toEqual(home.daily);
  });

  it('pièce : équilibre, favoris, série ; pas de balance sans suivi du poids', async () => {
    const env = await setup();
    const [meal] = await meals(env);
    await env.uc.rateMeal({ ...must(meal), verdict: 'up' });
    const { fixtures } = await env.uc.getHome();
    expect(fixtures.balance).toHaveLength(4);
    expect(fixtures.favorites).toBe(1);
    expect(fixtures).toMatchObject({ streak: 1, best: 1, sportEnabled: false, sessionsTotal: 0 });
    expect(fixtures.weightTracking).toBe(true);
    await env.uc.setWeightTracking(false);
    expect((await env.uc.getHome()).fixtures.weightTracking).toBe(false);
  });

  it('profil protégé : la balance n’apparaît pas par défaut (ADR 0007)', async () => {
    const env = await setup();
    await env.uc.saveProfile(makeProfile({ age: 16 }));
    expect((await env.uc.getHome()).fixtures.weightTracking).toBe(false);
  });

  it('soir et nuit selon l’heure de l’appareil', async () => {
    const night = await setup('2026-11-30T23:30:00.000Z');
    // L'horloge des tests est en UTC ; getHours lit l'heure locale du processus.
    const hours = night.ports.clock.now().getHours();
    const expected =
      hours >= 22 || hours < 6 ? 'nuit' : hours < 11 ? 'matin' : hours < 18 ? 'jour' : 'soir';
    expect((await night.uc.getHome()).period).toBe(expected);
  });
});

describe('gestes : graines, plafonds, missions', () => {
  it('le quiz rapporte des graines et compte les bonnes réponses', async () => {
    const env = await setup();
    await answer(env, 1);
    const home = await env.uc.getHome();
    expect(home.seeds).toBeGreaterThanOrEqual(SEED_RULES.quiz.seeds);
    expect(env.ports.state.home.totals.quizCorrect).toBe(1);
    expect(env.ports.state.home.totals.gestures).toBe(1);
    // Premier pas : un succès mémorisé.
    expect(home.achievements.find((a) => a.id === 'premier-pas')?.on).toBe('2026-11-30');
  });

  it('noter des repas : graines plafonnées, nouvelle recette, avis 👎 récompensé pareil', async () => {
    const env = await setup();
    const list = await meals(env);
    await env.uc.rateMeal({ ...must(list[0]), verdict: 'down' });
    const after1 = env.ports.state.home;
    expect(after1.day?.seeds['repas']).toBe(1);
    expect(after1.day?.seeds['nouvelle-recette']).toBe(1);
    expect(after1.totals.recipesTried).toBe(1);
    for (const meal of list.slice(1, 8)) await env.uc.rateMeal({ ...meal, verdict: 'up' });
    const after = env.ports.state.home;
    expect(after.day?.seeds['repas']).toBe(SEED_RULES.repas.perDay);
    expect(after.day?.seeds['nouvelle-recette']).toBe(SEED_RULES['nouvelle-recette'].perDay);
    expect(after.day?.counts['repas']).toBe(8);
  });

  it('cocher rapporte, décocher ne retire rien', async () => {
    const env = await setup();
    const list = keys(await env.uc.getShoppingList());
    await env.uc.toggleShoppingItem(must(list[0]));
    const seeds = env.ports.state.home.seeds;
    expect(seeds).toBeGreaterThan(0);
    await env.uc.toggleShoppingItem(must(list[0]));
    expect(env.ports.state.home.seeds).toBe(seeds);
    expect(env.ports.state.home.day?.counts['courses']).toBe(1);
  });

  it('série prolongée : bonus le lendemain', async () => {
    const env = await setup();
    await answer(env);
    nextDay(env);
    await answer(env);
    expect(env.ports.state.home.day?.seeds['serie']).toBe(1);
  });

  it('une séance terminée rapporte des graines et débloque le tapis de yoga', async () => {
    const env = await setup();
    env.ports.state.training = makeTraining();
    const log: SessionLog = {
      id: '2026-11-30:d0',
      weekStart: '2026-11-30',
      sessionId: 'd0',
      date: '2026-11-30',
      status: 'terminee',
      startedAt: '2026-11-30T09:00:00.000Z',
      completedAt: '2026-11-30T09:40:00.000Z',
      exercises: [],
    };
    env.ports.state.sessionLogs.set(log.id, log);
    const home = await env.uc.getHome();
    expect(status(home, 'tapis-yoga')).toBe('owned');
    expect(home.fixtures).toMatchObject({
      sportEnabled: true,
      sessionsTotal: 1,
      sessionsThisWeek: 1,
    });
    expect(home.achievements.find((a) => a.id === 'premiere-seance')?.on).toBe('2026-11-30');
    expect(home.weekly.map((m) => m.id)).toContain('deux-seances');
  });

  it('un échec de la maison n’annule jamais le geste', async () => {
    const env = await setup();
    env.ports.home.save = () => Promise.reject(new Error('disque plein'));
    await answer(env);
    expect(env.ports.state.quiz.seenIds).toHaveLength(1);
    expect(env.ports.state.companion.streak).toBe(1);
  });

  it('mission accomplie par des gestes : graines et XP', async () => {
    const env = await setup();
    env.ports.state.home = {
      ...INITIAL_HOME_STATE,
      day: {
        day: '2026-11-30',
        missions: ['quiz-du-jour', 'note-un-repas', 'mobilite'],
        done: [],
        counts: {},
        seeds: {},
      },
    };
    await answer(env);
    const home = await env.uc.getHome();
    expect(home.daily[0]).toMatchObject({ id: 'quiz-du-jour', done: true, progress: 1, target: 1 });
    expect(home.levelInto).toBe(10);
  });
});

describe('missions déclarées', () => {
  it('« C’est fait » une fois, refus pour une mission hors programme', async () => {
    const env = await setup();
    const home = await env.uc.getHome();
    const declared = home.daily.find((m) => m.declared);
    expect(declared).toBeDefined();
    const done = await env.uc.declareMission(must(declared).id);
    expect(done.status).toBe('ok');
    if (done.status !== 'ok') return;
    expect(done.home.daily.find((m) => m.id === must(declared).id)?.done).toBe(true);
    expect(done.home.seeds).toBeGreaterThanOrEqual(5);
    const other = ['mobilite', 'verre-eau', 'marche'].find(
      (id) => id !== must(declared).id,
    ) as 'mobilite';
    const refused = await env.uc.declareMission(
      home.daily.some((m) => m.id === other) ? 'quiz-du-jour' : other,
    );
    expect(refused).toEqual({ status: 'refused', message: HOME_TEXTS.missionUnknown });
  });
});

describe('boutique et placement', () => {
  it('acheter puis placer ; refus sans assez de graines', async () => {
    const env = await setup();
    expect(await env.uc.buyHomeItem('canape')).toEqual({
      status: 'refused',
      message: HOME_TEXTS.refused.graines,
    });
    withSeeds(env, 100);
    const bought = await env.uc.buyHomeItem('canape');
    expect(bought.status).toBe('ok');
    if (bought.status !== 'ok') return;
    // 100 − 90, puis 10 graines pour le succès « Emménagement ».
    expect(bought.home.seeds).toBe(20);
    expect(status(bought.home, 'canape')).toBe('owned');
    expect(bought.home.achievements.find((a) => a.id === 'premier-achat')?.on).toBe('2026-11-30');
    const placed = await env.uc.placeHomeItem({
      room: 'salon',
      slot: 'sol-droit',
      itemId: 'canape',
    });
    expect(placed.status === 'ok' && placed.home.rooms[0]?.layout['sol-droit']).toBe('canape');
    expect(await env.uc.placeHomeItem({ room: 'salon', slot: 'mur', itemId: 'canape' })).toEqual({
      status: 'refused',
      message: HOME_TEXTS.refused.incompatible,
    });
    expect(await env.uc.placeHomeItem({ room: 'cuisine', slot: 'mur' })).toEqual({
      status: 'refused',
      message: HOME_TEXTS.refused['piece-verrouillee'],
    });
    const cleared = await env.uc.placeHomeItem({ room: 'salon', slot: 'sol-droit' });
    expect(cleared.status === 'ok' && cleared.home.rooms[0]?.layout['sol-droit']).toBeUndefined();
  });

  it('une tenue achetée se porte sur Nutry', async () => {
    const env = await setup();
    const look = {
      color: 'menthe',
      eyes: 'ronds',
      accessories: { cou: 'noeud-papillon' },
    } as const;
    expect((await env.uc.customizeCompanion(look)).status).toBe('refused');
    withSeeds(env, 50);
    await env.uc.buyHomeItem('noeud-papillon');
    expect((await env.uc.getCompanion()).unlocked.map((i) => i.id)).toContain('noeud-papillon');
    expect((await env.uc.customizeCompanion(look)).status).toBe('saved');
  });
});

describe('nouvelles et gamification', () => {
  it('graines, niveau et succès à célébrer, puis acquittés', async () => {
    const env = await setup();
    await answer(env);
    const news = await env.uc.getHomeNews();
    expect(news.seeds).toBeGreaterThan(0);
    expect(news.achievements.map((a) => a.id)).toContain('premier-pas');
    expect(news.achievements[0]?.title).toBe('Premier pas');
    await env.uc.acknowledgeHomeNews();
    expect(await env.uc.getHomeNews()).toEqual({ seeds: 0, achievements: [] });
    await env.uc.acknowledgeHomeNews();
    env.ports.state.home = { ...env.ports.state.home, xp: 45 };
    expect((await env.uc.getHomeNews()).level).toBe(2);
  });

  it('désactivée : aucune nouvelle, compteurs en silence ; réactivable', async () => {
    const env = await setup();
    const off = await env.uc.setGamification(false);
    expect(off.enabled).toBe(false);
    expect(env.ports.state.settings.gamification).toBe(false);
    await answer(env);
    expect(await env.uc.getHomeNews()).toEqual({ seeds: 0, achievements: [] });
    expect(env.ports.state.home.seeds).toBeGreaterThan(0);
    expect((await env.uc.setGamification(true)).enabled).toBe(true);
    expect((await env.uc.getHomeNews()).seeds).toBeGreaterThan(0);
  });

  it('export, import et effacement couvrent la maison', async () => {
    const env = await setup();
    withSeeds(env, 30, { owned: ['cactus'] });
    const snapshot = await env.ports.userData.exportAll();
    expect(snapshot.home.seeds).toBe(30);
    await env.uc.wipeAllData();
    expect(env.ports.state.home).toEqual(INITIAL_HOME_STATE);
    await env.ports.userData.importAll(snapshot);
    expect(env.ports.state.home.owned).toEqual(['cactus']);
  });
});

describe('événement de saison (Noël)', () => {
  it('hors décembre : pas d’événement, objets de Noël hors saison', async () => {
    const env = await setup();
    const home = await env.uc.getHome();
    expect(home.event).toBeUndefined();
    expect(status(home, 'sapin-noel')).toBe('hors-saison');
    withSeeds(env, 500);
    expect(await env.uc.buyHomeItem('sapin-noel')).toEqual({
      status: 'refused',
      message: HOME_TEXTS.refused['hors-saison'],
    });
  });

  it('en décembre : compte à rebours, missions, achat gardé pour toujours, badge', async () => {
    const env = await setup('2026-12-09T10:00:00.000Z');
    const home = await env.uc.getHome();
    expect(home.event).toMatchObject({ id: 'noel', year: 2026, daysLeft: 23 });
    expect(home.event?.missions.map((m) => m.id)).toEqual([
      'recette-de-saison',
      'seance-mobilite',
      'partage-courses',
    ]);
    expect(home.seasonal).toEqual({ decor: true, hat: true });
    withSeeds(env, 500);
    const bought = await env.uc.buyHomeItem('sapin-noel');
    expect(bought.status).toBe('ok');
    for (const id of ['seance-mobilite', 'partage-courses'] as const) {
      expect((await env.uc.declareMission(id)).status).toBe('ok');
    }
    const first = must((await meals(env))[0]);
    await env.uc.rateMeal({ ...first, verdict: 'up' });
    const after = await env.uc.getHome();
    expect(after.event?.missions.every((m) => m.done)).toBe(true);
    expect(after.event?.badgeOn).toBe('2026-12-09');
    expect(after.badges).toMatchObject([{ title: 'Noël 2026', on: '2026-12-09' }]);
    // En janvier : l'objet reste à toi, le badge aussi.
    env.ports.clock.set('2027-01-05T10:00:00.000Z');
    const january = await env.uc.getHome();
    expect(january.event).toBeUndefined();
    expect(status(january, 'sapin-noel')).toBe('owned');
    expect(january.badges).toHaveLength(1);
  });

  it('décor et bonnet se désactivent', async () => {
    const env = await setup('2026-12-02T10:00:00.000Z');
    const off = await env.uc.setSeasonalDecor({ decor: false });
    expect(off.seasonal).toEqual({ decor: false, hat: true });
    expect(env.ports.state.home.seasonal).toEqual({ decor: false, hat: true });
  });

  it('la chambre s’ouvre meublée de son lit au niveau 6', async () => {
    const env = await setup();
    env.ports.state.home = { ...env.ports.state.home, xp: 400 };
    const home = await env.uc.getHome();
    expect(home.rooms.find((r) => r.id === 'chambre')).toMatchObject({
      unlocked: true,
      layout: { 'sol-gauche': 'lit-douillet' },
    });
  });
});
