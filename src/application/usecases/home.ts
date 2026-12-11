import {
  ACHIEVEMENTS,
  DEFAULT_SEASONAL,
  ROOM_IDS,
  ROOM_LEVELS,
  ROOM_SLOTS,
  SEED_RULES,
  SHOP_ITEMS,
  acknowledgeNews,
  activeEvent,
  buy,
  dayPeriod,
  declareMission as declareInDomain,
  findEvent,
  furnishOpenedRooms,
  homeNews,
  isInSeason,
  isOwned,
  levelOf,
  levelProgress,
  missionDef,
  missionProgress,
  nextRoom,
  ownedItems,
  place,
  plantCount,
  purchaseCount,
  recordGesture,
  refreshLedgers,
  setSeasonalPrefs,
  syncAchievements,
} from '@domain/home';
import type {
  AchievementId,
  AchievementStats,
  DayPeriod,
  HomeGesture,
  HomeItemId,
  HomeProgress,
  HomeState,
  HomeUnlock,
  MissionContext,
  MissionId,
  RoomId,
  RoomLayout,
  SeasonalEventId,
  SeasonalPrefs,
  SeedSource,
  ShopItem,
  ShopItemId,
  SlotId,
} from '@domain/home';
import { currentStreak } from '@domain/companion';
import { computeWeekBalance } from '@domain/mealplan';
import type { BalanceGauge } from '@domain/mealplan';
import { favoriteRecipeIds } from '@domain/preferences';
import { isWeightTrackingEnabledByDefault } from '@domain/profile';
import { isRecipeCompatible } from '@domain/recipe';
import { seasonOf } from '@domain/season';
import type { Season } from '@domain/season';
import { dayOfWeek, startOfWeek } from '@domain/shared';
import { completedSessionCount, trainingDaysOf } from '@domain/training';
import { isWeightTrackingEnabled } from '@domain/userdata';
import type { AppPorts, SerialRunner } from './context';

/** Un objet de la boutique tel que l'interface le présente. */
export interface ShopEntry {
  readonly item: ShopItem;
  /**
   * `owned` : possédé ; `buyable` : prix payable ; `expensive` : pas encore assez de graines ;
   * `locked` : palier ; `hors-saison` : objet limité dont l'événement n'est pas en cours.
   */
  readonly status: 'owned' | 'buyable' | 'expensive' | 'locked' | 'hors-saison';
  /** Palier à atteindre (objets à palier pas encore obtenus). */
  readonly unlock?: HomeUnlock;
}

/** Événement de saison en cours (ADR 0016, section 13). */
export interface EventView {
  readonly id: SeasonalEventId;
  readonly label: string;
  readonly emoji: string;
  readonly year: number;
  /** Jours restants, aujourd'hui compris. */
  readonly daysLeft: number;
  readonly end: string;
  readonly missions: readonly MissionView[];
  /** Badge de l'édition obtenu (jour), absent sinon. */
  readonly badgeOn?: string;
}

/** Badge d'une édition d'événement (« Noël 2026 »). */
export interface BadgeView {
  readonly event: SeasonalEventId;
  readonly year: number;
  readonly title: string;
  readonly emoji: string;
  readonly on: string;
}

export interface MissionView {
  readonly id: MissionId;
  readonly title: string;
  readonly emoji: string;
  readonly progress: number;
  readonly target: number;
  readonly seeds: number;
  readonly xp: number;
  readonly done: boolean;
  /** Validée par « C'est fait ». */
  readonly declared: boolean;
}

export interface AchievementView {
  readonly id: AchievementId;
  readonly title: string;
  readonly emoji: string;
  readonly condition: string;
  /** Jour d'obtention, absent si pas encore obtenu. */
  readonly on?: string;
}

export interface RoomView {
  readonly id: RoomId;
  readonly unlocked: boolean;
  readonly level: number;
  readonly slots: readonly SlotId[];
  readonly layout: RoomLayout;
}

/** Ce que montrent les objets de progrès de la pièce (aucun nombre de poids). */
export interface HomeFixtures {
  readonly balance: readonly BalanceGauge[];
  readonly favorites: number;
  readonly streak: number;
  readonly best: number;
  /** Balance présente seulement si le suivi du poids est activé (ADR 0007). */
  readonly weightTracking: boolean;
  readonly sportEnabled: boolean;
  readonly sessionsThisWeek: number;
  readonly sessionsPlanned: number;
  readonly sessionsTotal: number;
}

export interface HomeView {
  /** Gamification affichée (réglage, activé par défaut). */
  readonly enabled: boolean;
  readonly seeds: number;
  readonly level: number;
  /** XP acquise dans le niveau et XP du niveau (barre sans pourcentage). */
  readonly levelInto: number;
  readonly levelSpan: number;
  readonly nextRoom?: { readonly room: RoomId; readonly level: number };
  readonly rooms: readonly RoomView[];
  readonly shop: readonly ShopEntry[];
  readonly daily: readonly MissionView[];
  readonly weekly: readonly MissionView[];
  readonly achievements: readonly AchievementView[];
  readonly fixtures: HomeFixtures;
  readonly period: DayPeriod;
  readonly season: Season;
  /** Règles des graines, pour « Comment gagner des graines ». */
  readonly rules: Readonly<Record<SeedSource, { readonly seeds: number; readonly perDay: number }>>;
  /** Événement de saison en cours (absent hors événement). */
  readonly event?: EventView;
  readonly badges: readonly BadgeView[];
  /** Décor de saison et bonnet de Nutry. */
  readonly seasonal: SeasonalPrefs;
}

export interface HomeNewsView {
  readonly seeds: number;
  readonly level?: number;
  readonly achievements: readonly AchievementView[];
}

export type HomeActionResult =
  | { readonly status: 'ok'; readonly home: HomeView }
  | { readonly status: 'refused'; readonly message: string };

export interface HomeUseCases {
  readonly getHome: () => Promise<HomeView>;
  /** Graines, niveau et succès pas encore célébrés (vide si la gamification est désactivée). */
  readonly getHomeNews: () => Promise<HomeNewsView>;
  readonly acknowledgeHomeNews: () => Promise<void>;
  readonly buyHomeItem: (id: ShopItemId) => Promise<HomeActionResult>;
  /** Pose un objet (ou vide l'emplacement avec `itemId` absent). */
  readonly placeHomeItem: (input: {
    readonly room: RoomId;
    readonly slot: SlotId;
    readonly itemId?: HomeItemId;
  }) => Promise<HomeActionResult>;
  /** « C'est fait » sur une mission bien-être du jour. */
  readonly declareMission: (id: MissionId) => Promise<HomeActionResult>;
  readonly setGamification: (enabled: boolean) => Promise<HomeView>;
  /** Décor de saison (neige, guirlande, sapin) et bonnet de Nutry : activés par défaut. */
  readonly setSeasonalDecor: (prefs: Partial<SeasonalPrefs>) => Promise<HomeView>;
}

/** Recettes distinctes notées (« recettes testées »). */
async function recipesTried(ports: AppPorts): Promise<number> {
  return new Set((await ports.ratings.getAll()).map((r) => r.recipeId)).size;
}

/** Contexte des missions : Sport activé, jour de séance (jamais l'alimentation ni le poids). */
async function missionContext(ports: AppPorts): Promise<MissionContext> {
  try {
    const training = await ports.training.getProfile();
    if (!training) return { sportEnabled: false, trainingDay: false };
    const today = ports.clock.today();
    const plan = await ports.training.getPlan(startOfWeek(today));
    const days = plan ? trainingDaysOf(plan).trainingDays : [];
    return {
      sportEnabled: true,
      trainingDay: (days as readonly number[]).includes(dayOfWeek(today)),
    };
  } catch {
    return { sportEnabled: false, trainingDay: false };
  }
}

async function homeProgress(ports: AppPorts, state: HomeState): Promise<HomeProgress> {
  const [companion, logs, tried] = await Promise.all([
    ports.companion.get(),
    ports.sessionLogs.listAll().catch(() => []),
    recipesTried(ports),
  ]);
  return {
    best: companion.best,
    sessions: completedSessionCount(logs),
    recipesTried: tried,
    quizCorrect: state.totals.quizCorrect,
    level: levelOf(state.xp),
  };
}

/** Les repas notés de la semaine couvrent les quatre familles de l'équilibre. */
async function rainbowWeek(ports: AppPorts): Promise<boolean> {
  const weekStart = startOfWeek(ports.clock.today());
  const [plan, ratings, recipes] = await Promise.all([
    ports.plans.getByWeek(weekStart),
    ports.ratings.getAll(),
    ports.recipes.getAll(),
  ]);
  if (!plan) return false;
  const rated = new Set(ratings.filter((r) => r.weekStart === weekStart).map((r) => r.mealId));
  const meals = plan.meals.filter((m) => rated.has(m.leftoverOf ?? m.id));
  if (meals.length === 0) return false;
  return computeWeekBalance({ ...plan, meals }, recipes).every((g) => g.count >= 1);
}

async function achievementStats(
  ports: AppPorts,
  state: HomeState,
  progress: HomeProgress,
): Promise<AchievementStats> {
  return {
    ...progress,
    gestures: state.totals.gestures,
    missions: state.totals.missions,
    purchases: purchaseCount(state),
    ownedItems: ownedItems(state, progress).length,
    plants: plantCount(state, progress),
    rainbowWeek: await rainbowWeek(ports).catch(() => false),
  };
}

/** Succès à jour (avec le niveau qui a pu changer) ; enregistre si besoin. */
async function settle(ports: AppPorts, state: HomeState): Promise<HomeState> {
  // Une pièce qui vient de s'ouvrir reçoit son meuble d'accueil (lit, baignoire).
  const next = furnishOpenedRooms(state);
  // Un succès rapporte des graines mais jamais d'XP : une seule passe suffit.
  const progress = await homeProgress(ports, next);
  return syncAchievements(next, await achievementStats(ports, next, progress), ports.clock.today());
}

/**
 * Enregistre un geste pour la maison (graines plafonnées, missions, succès). Appelé par
 * `recordCompanionActivity`, donc déjà sous le verrou sériel ; au mieux : un échec ne remonte pas.
 */
export async function recordHomeGesture(
  ports: AppPorts,
  gesture: HomeGesture,
  streakContinued: boolean,
): Promise<void> {
  try {
    const state = await ports.home.get();
    const next = recordGesture(state, gesture, {
      day: ports.clock.today(),
      context: await missionContext(ports),
      streakContinued,
    });
    await ports.home.save(await settle(ports, next));
  } catch {
    // Le geste lui-même est déjà enregistré par l'appelant.
  }
}

function missionView(id: MissionId, counts: Record<string, number>, done: boolean): MissionView {
  const def = missionDef(id);
  return {
    id,
    title: def.title,
    emoji: def.emoji,
    progress: missionProgress(def, counts, done),
    target: def.target,
    seeds: def.seeds,
    xp: def.xp,
    done,
    declared: def.progress.kind === 'declaree',
  };
}

const badgeTitle = (event: SeasonalEventId, year: number) => `${findEvent(event).label} ${year}`;

const unlockOf = (item: ShopItem): HomeUnlock | undefined =>
  item.acquisition.kind === 'palier' ? item.acquisition.unlock : undefined;

export function createHomeUseCases(ports: AppPorts, serial: SerialRunner): HomeUseCases {
  const fixtures = async (
    best: number,
    streak: number,
    sessionsTotal: number,
  ): Promise<HomeFixtures> => {
    const today = ports.clock.today();
    const weekStart = startOfWeek(today);
    const [profile, settings, plan, ratings, recipes, training, trainingPlan, weekLogs] =
      await Promise.all([
        ports.profiles.get(),
        ports.settings.get(),
        ports.plans.getByWeek(weekStart),
        ports.ratings.getAll(),
        ports.recipes.getAll(),
        ports.training.getProfile().catch(() => undefined),
        ports.training.getPlan(weekStart).catch(() => undefined),
        ports.sessionLogs.listByWeek(weekStart).catch(() => []),
      ]);
    const byId = new Map(recipes.map((r) => [r.id, r]));
    const favorites = favoriteRecipeIds(ratings).filter((id) => {
      const recipe = byId.get(id);
      return recipe !== undefined && (!profile || isRecipeCompatible(recipe, profile));
    }).length;
    return {
      balance: plan ? computeWeekBalance(plan, recipes) : [],
      favorites,
      streak,
      best,
      weightTracking: isWeightTrackingEnabled(
        settings,
        profile ? isWeightTrackingEnabledByDefault(profile) : false,
      ),
      sportEnabled: training !== undefined,
      sessionsThisWeek: completedSessionCount(weekLogs),
      sessionsPlanned: trainingPlan?.sessions.length ?? 0,
      sessionsTotal,
    };
  };

  const view = async (state: HomeState): Promise<HomeView> => {
    const [progress, settings, companion] = await Promise.all([
      homeProgress(ports, state),
      ports.settings.get(),
      ports.companion.get(),
    ]);
    const today = ports.clock.today();
    const { level, into, span } = levelProgress(state.xp);
    const upcoming = nextRoom(level);
    const day = state.day;
    const week = state.week;
    const earned = new Map(state.achievements.map((a) => [a.id, a.on]));
    const current = activeEvent(today);
    const ledger =
      current && state.event?.id === current.id && state.event.year === current.year
        ? state.event
        : undefined;
    const badges = state.badges ?? [];
    const badge = current
      ? badges.find((b) => b.event === current.id && b.year === current.year)
      : undefined;
    return {
      enabled: settings.gamification !== false,
      seeds: state.seeds,
      level,
      levelInto: into,
      levelSpan: span,
      ...(upcoming ? { nextRoom: upcoming } : {}),
      rooms: ROOM_IDS.map((id) => ({
        id,
        unlocked: ROOM_LEVELS[id] <= level,
        level: ROOM_LEVELS[id],
        slots: ROOM_SLOTS[id],
        layout: state.rooms[id] ?? {},
      })),
      shop: SHOP_ITEMS.map((item): ShopEntry => {
        const unlock = unlockOf(item);
        if (isOwned(item, state, progress)) return { item, status: 'owned' };
        if (unlock) return { item, status: 'locked', unlock };
        if (!isInSeason(item, today)) return { item, status: 'hors-saison' };
        return {
          item,
          status:
            item.acquisition.kind === 'prix' && item.acquisition.seeds <= state.seeds
              ? 'buyable'
              : 'expensive',
        };
      }),
      daily: (day?.missions ?? []).map((id) =>
        missionView(id, day?.counts ?? {}, day?.done.includes(id) ?? false),
      ),
      weekly: (week?.missions ?? []).map((id) =>
        missionView(id, week?.counts ?? {}, week?.done.includes(id) ?? false),
      ),
      achievements: ACHIEVEMENTS.map((a) => {
        const on = earned.get(a.id);
        return { ...a, ...(on ? { on } : {}) };
      }),
      fixtures: await fixtures(companion.best, currentStreak(companion, today), progress.sessions),
      period: dayPeriod(ports.clock.now().getHours()),
      season: seasonOf(today),
      rules: SEED_RULES,
      ...(current
        ? {
            event: {
              id: current.id,
              label: current.label,
              emoji: current.emoji,
              year: current.year,
              daysLeft: current.daysLeft,
              end: current.end,
              missions: (ledger?.missions ?? []).map((id) =>
                missionView(id, ledger?.counts ?? {}, ledger?.done.includes(id) ?? false),
              ),
              ...(badge ? { badgeOn: badge.on } : {}),
            },
          }
        : {}),
      badges: badges.map((b) => ({
        event: b.event,
        year: b.year,
        title: badgeTitle(b.event, b.year),
        emoji: findEvent(b.event).emoji,
        on: b.on,
      })),
      seasonal: state.seasonal ?? DEFAULT_SEASONAL,
    };
  };

  /** Lit l'état, ouvre les journaux du jour et met les succès à jour (enregistre si changé). */
  const load = async (): Promise<HomeState> => {
    const stored = await ports.home.get();
    const opened = refreshLedgers(stored, ports.clock.today(), await missionContext(ports));
    const next = await settle(ports, opened);
    if (next !== stored) await ports.home.save(next);
    return next;
  };

  const act = (
    change: (
      state: HomeState,
      progress: HomeProgress,
    ) => { ok: true; state: HomeState } | { ok: false; message: string },
  ) =>
    serial(async (): Promise<HomeActionResult> => {
      const state = await load();
      const result = change(state, await homeProgress(ports, state));
      if (!result.ok) return { status: 'refused', message: result.message };
      const next = await settle(ports, result.state);
      await ports.home.save(next);
      return { status: 'ok', home: await view(next) };
    });

  return {
    getHome: () => serial(async () => view(await load())),

    getHomeNews: () =>
      serial(async () => {
        const [settings, state] = await Promise.all([ports.settings.get(), ports.home.get()]);
        if (settings.gamification === false) return { seeds: 0, achievements: [] };
        const news = homeNews(state);
        return {
          seeds: news.seeds,
          ...(news.level !== undefined ? { level: news.level } : {}),
          achievements: news.achievements.map((earned) => {
            const def = ACHIEVEMENTS.find((a) => a.id === earned.id);
            return {
              id: earned.id,
              title: def?.title ?? earned.id,
              emoji: def?.emoji ?? '⭐',
              condition: def?.condition ?? '',
              on: earned.on,
            };
          }),
        };
      }),

    acknowledgeHomeNews: () =>
      serial(async () => {
        const state = await ports.home.get();
        const next = acknowledgeNews(state);
        if (next !== state) await ports.home.save(next);
      }),

    buyHomeItem: (id) => act((state, progress) => buy(state, id, progress, ports.clock.today())),

    placeHomeItem: ({ room, slot, itemId }) =>
      act((state, progress) => place(state, room, slot, itemId, progress)),

    declareMission: (id) =>
      serial(async (): Promise<HomeActionResult> => {
        const state = await ports.home.get();
        const result = declareInDomain(state, id, ports.clock.today(), await missionContext(ports));
        if (!result.ok) return { status: 'refused', message: result.message };
        const next = await settle(ports, result.state);
        await ports.home.save(next);
        return { status: 'ok', home: await view(next) };
      }),

    setSeasonalDecor: (prefs) =>
      serial(async () => {
        const state = await load();
        const next = setSeasonalPrefs(state, prefs);
        if (next !== state) await ports.home.save(next);
        return view(next);
      }),

    setGamification: (enabled) =>
      serial(async () => {
        const settings = await ports.settings.get();
        await ports.settings.save({ ...settings, gamification: enabled });
        return view(await load());
      }),
  };
}
