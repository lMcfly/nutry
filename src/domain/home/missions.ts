import { startOfWeek } from '../shared';
import type { IsoDate } from '../shared';
import { DAILY_MISSIONS, EVENT_MISSIONS, WEEKLY_MISSIONS } from './home.constants';
import type {
  DailyMissionId,
  DayLedger,
  MissionId,
  GestureCounts,
  MissionContext,
  MissionDef,
  WeekLedger,
  WeeklyMissionId,
} from './home.types';

/** Hachage FNV-1a 32 bits : déterministe, sans aléa (le tirage dépend de la date). */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

function pick<T>(pool: readonly T[], seed: number): T | undefined {
  return pool.length === 0 ? undefined : pool[seed % pool.length];
}

const APP_DAILY: readonly DailyMissionId[] = [
  'quiz-du-jour',
  'note-un-repas',
  'coche-trois-articles',
  'note-deux-repas',
  'nouvelle-recette-du-jour',
];
const WELLBEING_DAILY: readonly DailyMissionId[] = [
  'mobilite',
  'verre-eau',
  'marche',
  'respiration',
  'fruit-de-saison',
  'etirements',
];

/**
 * Trois missions du jour, déterministes (date + contexte) : une mission d'app, une seconde
 * (la séance un jour de séance), une mission bien-être déclarée. Jamais deux fois la même.
 */
export function dailyMissions(day: IsoDate, context: MissionContext): readonly DailyMissionId[] {
  const seed = hashString(`jour:${day}`);
  const first = pick(APP_DAILY, seed) ?? 'quiz-du-jour';
  const rest = APP_DAILY.filter(
    (id) => id !== first && !(first.startsWith('note') && id.startsWith('note')),
  );
  const second: DailyMissionId = context.trainingDay
    ? 'seance-du-jour'
    : (pick(rest, Math.floor(seed / 7)) ?? 'quiz-du-jour');
  const third = pick(WELLBEING_DAILY, Math.floor(seed / 97)) ?? 'mobilite';
  return [first, second, third];
}

/** Trois missions de la semaine (lundi + contexte) ; avec le Sport, « Fais 2 séances » en fait partie. */
export function weeklyMissions(
  weekStart: IsoDate,
  context: MissionContext,
): readonly WeeklyMissionId[] {
  const seed = hashString(`semaine:${weekStart}`);
  const pool: WeeklyMissionId[] = WEEKLY_MISSIONS.filter((m) => m.requires === undefined).map(
    (m) => m.id,
  );
  const chosen: WeeklyMissionId[] = [];
  if (context.sportEnabled) chosen.push('deux-seances');
  let k = seed;
  while (chosen.length < 3 && pool.length > 0) {
    const index = k % pool.length;
    const [id] = pool.splice(index, 1);
    if (id !== undefined) chosen.push(id);
    k = Math.floor(k / 5) + 3;
  }
  return chosen;
}

export function missionDef(id: MissionId): MissionDef {
  const found =
    DAILY_MISSIONS.find((m) => m.id === id) ??
    WEEKLY_MISSIONS.find((m) => m.id === id) ??
    EVENT_MISSIONS.find((m) => m.id === id);
  // Les identifiants sont fermés (types) : un manque est une erreur de catalogue.
  if (!found) throw new RangeError(`Mission inconnue : ${id}`);
  return found;
}

/** Avancement d'une mission d'après les compteurs (borné à la cible). */
export function missionProgress(def: MissionDef, counts: GestureCounts, done: boolean): number {
  if (done) return def.target;
  if (def.progress.kind === 'declaree') return 0;
  return Math.min(def.target, counts[def.progress.gesture] ?? 0);
}

/** Journal du jour à jour : le même s'il est déjà ouvert pour `day`, sinon un nouveau. */
export function ensureDay(
  ledger: DayLedger | undefined,
  day: IsoDate,
  context: MissionContext,
): DayLedger {
  if (ledger?.day === day) return ledger;
  return { day, missions: dailyMissions(day, context), done: [], counts: {}, seeds: {} };
}

export function ensureWeek(
  ledger: WeekLedger | undefined,
  day: IsoDate,
  context: MissionContext,
): WeekLedger {
  const weekStart = startOfWeek(day);
  if (ledger?.weekStart === weekStart) return ledger;
  return { weekStart, missions: weeklyMissions(weekStart, context), done: [], counts: {} };
}
