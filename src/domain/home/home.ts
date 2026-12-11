import type { IsoDate } from '../shared';
import { newAchievements } from './achievements';
import { activeEvent, ensureEvent } from './events';
import { ROOM_OPENING_LAYOUTS } from './home.catalog';
import {
  ACHIEVEMENT_SEEDS,
  EVENT_BADGE_SEEDS,
  HOME_MAX_VALUE,
  HOME_TEXTS,
  SEED_RULES,
} from './home.constants';
import { isRoomUnlocked, levelOf } from './levels';
import { ensureDay, ensureWeek, missionDef, missionProgress } from './missions';
import type {
  AchievementStats,
  DailyMissionId,
  DayLedger,
  EarnedAchievement,
  EventLedger,
  EventMissionId,
  GestureCounts,
  GestureKind,
  HomeGesture,
  HomeState,
  MissionContext,
  RoomId,
  SeasonalPrefs,
  SeedSource,
  WeekLedger,
} from './home.types';
import { EVENT_MISSION_IDS } from './home.types';

const cap = (value: number) => Math.min(HOME_MAX_VALUE, value);

/** Ajoute des graines au solde et au cumul (jamais de retrait ici). */
export function addSeeds(state: HomeState, seeds: number): HomeState {
  if (seeds <= 0) return state;
  return {
    ...state,
    seeds: cap(state.seeds + seeds),
    lifetimeSeeds: cap(state.lifetimeSeeds + seeds),
  };
}

/** Ouvre (si besoin) les journaux du jour et de la semaine : missions figées à la première lecture. */
export function refreshLedgers(state: HomeState, day: IsoDate, context: MissionContext): HomeState {
  const dayLedger = ensureDay(state.day, day, context);
  const week = ensureWeek(state.week, day, context);
  const event = ensureEvent(state.event, day);
  if (dayLedger === state.day && week === state.week && event === state.event) return state;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { event: _old, ...rest } = state;
  return { ...rest, day: dayLedger, week, ...(event ? { event } : {}) };
}

/** Graines restantes aujourd'hui pour une source (plafond quotidien). */
export function remainingToday(ledger: DayLedger | undefined, source: SeedSource): number {
  const used = ledger?.seeds[source] ?? 0;
  return Math.max(0, SEED_RULES[source].perDay - used);
}

/**
 * Gagne les graines d'une source si son plafond du jour n'est pas atteint. Suppose les journaux
 * ouverts pour le jour (`refreshLedgers`).
 */
export function earn(state: HomeState, source: SeedSource): { state: HomeState; gained: number } {
  const ledger = state.day;
  if (!ledger || remainingToday(ledger, source) === 0) return { state, gained: 0 };
  const seeds = SEED_RULES[source].seeds;
  const next = addSeeds(
    {
      ...state,
      day: { ...ledger, seeds: { ...ledger.seeds, [source]: (ledger.seeds[source] ?? 0) + 1 } },
    },
    seeds,
  );
  return { state: next, gained: seeds };
}

const bump = (counts: GestureCounts, kind: GestureKind): GestureCounts => ({
  ...counts,
  [kind]: Math.min(HOME_MAX_VALUE, (counts[kind] ?? 0) + 1),
});

function count(state: HomeState, kind: GestureKind): HomeState {
  const { day, week, event } = state;
  return {
    ...state,
    ...(day ? { day: { ...day, counts: bump(day.counts, kind) } } : {}),
    ...(week ? { week: { ...week, counts: bump(week.counts, kind) } } : {}),
    ...(event ? { event: { ...event, counts: bump(event.counts, kind) } } : {}),
  };
}

function reward(state: HomeState, seeds: number, xp: number): HomeState {
  const next = addSeeds(state, seeds);
  return {
    ...next,
    xp: cap(next.xp + xp),
    totals: { ...next.totals, missions: cap(next.totals.missions + 1) },
  };
}

/**
 * Crédite les missions remplies (graines et XP tout de suite, rien à réclamer). Une mission du
 * jour accomplie compte pour la mission de la semaine « 10 missions du jour ».
 */
export function settleMissions(state: HomeState): HomeState {
  let next = state;
  const day = next.day;
  if (day) {
    for (const id of day.missions) {
      const current = next.day as DayLedger;
      if (current.done.includes(id)) continue;
      const def = missionDef(id);
      if (missionProgress(def, current.counts, false) < def.target) continue;
      next = reward(
        { ...next, day: { ...current, done: [...current.done, id] } },
        def.seeds,
        def.xp,
      );
      next = count(next, 'mission-jour');
    }
  }
  const week = next.week;
  if (week) {
    for (const id of week.missions) {
      const current = next.week as WeekLedger;
      if (current.done.includes(id)) continue;
      const def = missionDef(id);
      if (missionProgress(def, current.counts, false) < def.target) continue;
      next = reward(
        { ...next, week: { ...current, done: [...current.done, id] } },
        def.seeds,
        def.xp,
      );
    }
  }
  const event = next.event;
  if (event) {
    for (const id of event.missions) {
      const current = next.event as EventLedger;
      if (current.done.includes(id)) continue;
      const def = missionDef(id);
      if (missionProgress(def, current.counts, false) < def.target) continue;
      next = reward(
        { ...next, event: { ...current, done: [...current.done, id] } },
        def.seeds,
        def.xp,
      );
    }
  }
  return next;
}

/**
 * Badge de l'édition (« Noël 2026 ») : obtenu quand toutes ses missions sont accomplies, daté de
 * `day`, gardé pour toujours, avec ses graines.
 */
export function settleEventBadge(state: HomeState, day: IsoDate): HomeState {
  const event = state.event;
  if (!event || event.missions.length === 0) return state;
  if (!event.missions.every((id) => event.done.includes(id))) return state;
  const badges = state.badges ?? [];
  if (badges.some((b) => b.event === event.id && b.year === event.year)) return state;
  return addSeeds(
    { ...state, badges: [...badges, { event: event.id, year: event.year, on: day }] },
    EVENT_BADGE_SEEDS,
  );
}

export interface GestureInput {
  readonly day: IsoDate;
  readonly context: MissionContext;
  /** Premier geste d'un jour qui prolonge une série d'au moins deux jours. */
  readonly streakContinued: boolean;
}

/**
 * Enregistre un geste : graines plafonnées, compteurs du jour et de la semaine, missions
 * remplies. Ne retire jamais rien.
 */
export function recordGesture(
  state: HomeState,
  gesture: HomeGesture,
  input: GestureInput,
): HomeState {
  let next = refreshLedgers(state, input.day, input.context);
  next = { ...next, totals: { ...next.totals, gestures: cap(next.totals.gestures + 1) } };
  const gain = (source: SeedSource) => {
    next = earn(next, source).state;
  };
  switch (gesture.kind) {
    case 'quiz':
      gain('quiz');
      next = count(next, 'quiz');
      if (gesture.correct) {
        next = {
          ...next,
          totals: { ...next.totals, quizCorrect: cap(next.totals.quizCorrect + 1) },
        };
      }
      break;
    case 'repas':
      gain('repas');
      next = count(next, 'repas');
      if (gesture.recipesTried > next.totals.recipesTried) {
        gain('nouvelle-recette');
        next = count(next, 'nouvelle-recette');
      }
      if (gesture.recipesTried !== next.totals.recipesTried) {
        next = {
          ...next,
          totals: { ...next.totals, recipesTried: cap(Math.max(0, gesture.recipesTried)) },
        };
      }
      break;
    case 'courses':
      gain('courses');
      next = count(next, 'courses');
      break;
    case 'seance':
      gain('seance');
      next = count(next, 'seance');
      break;
  }
  if (input.streakContinued) gain('serie');
  return settleEventBadge(settleMissions(next), input.day);
}

export type DeclareResult =
  | { readonly ok: true; readonly state: HomeState }
  | { readonly ok: false; readonly message: string };

/**
 * « C'est fait » sur une mission bien-être du jour : la confiance plutôt que le contrôle. Refuse
 * une mission absente du jour ou qui n'est pas déclarative ; déjà faite : état inchangé.
 */
export function declareMission(
  state: HomeState,
  id: string,
  day: IsoDate,
  context: MissionContext,
): DeclareResult {
  const next = refreshLedgers(state, day, context);
  if ((EVENT_MISSION_IDS as readonly string[]).includes(id)) {
    return declareEventMission(next, id as EventMissionId, day);
  }
  const ledger = next.day as DayLedger;
  const mission = ledger.missions.find((m) => m === id);
  if (mission === undefined || missionDef(mission).progress.kind !== 'declaree') {
    return { ok: false, message: HOME_TEXTS.missionUnknown };
  }
  if (ledger.done.includes(mission)) return { ok: true, state: next };
  const def = missionDef(mission);
  let done = reward(
    { ...next, day: { ...ledger, done: [...ledger.done, mission] } },
    def.seeds,
    def.xp,
  );
  done = count(done, 'mission-jour');
  return { ok: true, state: settleMissions(done) };
}

/** « C'est fait » sur une mission déclarée de l'événement en cours (journaux déjà ouverts). */
function declareEventMission(state: HomeState, id: EventMissionId, day: IsoDate): DeclareResult {
  const ledger = state.event;
  if (!ledger?.missions.includes(id) || missionDef(id).progress.kind !== 'declaree') {
    return { ok: false, message: HOME_TEXTS.missionUnknown };
  }
  if (ledger.done.includes(id)) return { ok: true, state };
  const def = missionDef(id);
  const done = reward(
    { ...state, event: { ...ledger, done: [...ledger.done, id] } },
    def.seeds,
    def.xp,
  );
  return { ok: true, state: settleEventBadge(settleMissions(done), day) };
}

/**
 * Meuble les pièces qui viennent de s'ouvrir et n'ont jamais été touchées (le lit de la chambre,
 * la baignoire de la salle de bain : les cadeaux du niveau qui les ouvre).
 */
export function furnishOpenedRooms(state: HomeState): HomeState {
  const level = levelOf(state.xp);
  let next = state;
  for (const [room, layout] of Object.entries(ROOM_OPENING_LAYOUTS) as [
    RoomId,
    NonNullable<HomeState['rooms'][RoomId]>,
  ][]) {
    if (next.rooms[room] !== undefined || !isRoomUnlocked(room, level)) continue;
    next = { ...next, rooms: { ...next.rooms, [room]: layout } };
  }
  return next;
}

/** Réglages du décor de saison (absent : décor et bonnet activés). */
export const DEFAULT_SEASONAL: SeasonalPrefs = { decor: true, hat: true };

export function setSeasonalPrefs(state: HomeState, prefs: Partial<SeasonalPrefs>): HomeState {
  const current = state.seasonal ?? DEFAULT_SEASONAL;
  const seasonal = { ...current, ...prefs };
  if (seasonal.decor === current.decor && seasonal.hat === current.hat) return state;
  return { ...state, seasonal };
}

/** Événement en cours vu depuis l'état (journal de la bonne édition, ou rien). */
export function liveEvent(state: HomeState, day: IsoDate): EventLedger | undefined {
  const event = activeEvent(day);
  const ledger = state.event;
  return event && ledger?.id === event.id && ledger.year === event.year ? ledger : undefined;
}

/** Mémorise les succès nouvellement remplis et crédite leurs graines. */
export function syncAchievements(
  state: HomeState,
  stats: AchievementStats,
  today: IsoDate,
): HomeState {
  const fresh = newAchievements(state.achievements, stats, today);
  if (fresh.length === 0) return state;
  return addSeeds(
    { ...state, achievements: [...state.achievements, ...fresh] },
    fresh.length * ACHIEVEMENT_SEEDS,
  );
}

/** Ce qui n'a pas encore été célébré. */
export interface HomeNews {
  readonly seeds: number;
  /** Nouveau niveau atteint (absent si aucun). */
  readonly level?: number;
  readonly achievements: readonly EarnedAchievement[];
}

export function homeNews(state: HomeState): HomeNews {
  const level = levelOf(state.xp);
  return {
    seeds: Math.max(0, state.lifetimeSeeds - state.seen.seeds),
    ...(level > state.seen.level ? { level } : {}),
    achievements: state.achievements.slice(state.seen.achievements),
  };
}

export function acknowledgeNews(state: HomeState): HomeState {
  const seen = {
    seeds: state.lifetimeSeeds,
    level: levelOf(state.xp),
    achievements: state.achievements.length,
  };
  const same =
    seen.seeds === state.seen.seeds &&
    seen.level === state.seen.level &&
    seen.achievements === state.seen.achievements;
  return same ? state : { ...state, seen };
}

/** Missions du jour encore à faire (pour une pastille). */
export function pendingDailyMissions(state: HomeState): readonly DailyMissionId[] {
  return state.day ? state.day.missions.filter((id) => !state.day?.done.includes(id)) : [];
}
