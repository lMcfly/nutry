import { ROOM_IDS } from './home.types';
import type { RoomId } from './home.types';
import { ROOM_LEVELS } from './home.catalog';
import { LEVEL_STEP_AFTER, LEVEL_THRESHOLDS, MAX_LEVEL } from './home.constants';

/** XP cumulée nécessaire pour atteindre `level` (1 = 0 XP). */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  const index = level - 1;
  const known = LEVEL_THRESHOLDS[index];
  if (known !== undefined) return known;
  const last = LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] ?? 0;
  return last + (index - (LEVEL_THRESHOLDS.length - 1)) * LEVEL_STEP_AFTER;
}

/** Niveau de maison pour une XP donnée (1 au départ, `MAX_LEVEL` au plus). */
export function levelOf(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) level += 1;
  return level;
}

/** Progression dans le niveau : XP acquise et XP nécessaire pour le suivant (sans pourcentage). */
export function levelProgress(xp: number): {
  readonly level: number;
  readonly into: number;
  readonly span: number;
} {
  const level = levelOf(xp);
  if (level >= MAX_LEVEL) return { level, into: 0, span: 0 };
  const start = xpForLevel(level);
  return { level, into: xp - start, span: xpForLevel(level + 1) - start };
}

/** Pièces ouvertes au niveau donné, dans l'ordre. */
export function unlockedRooms(level: number): readonly RoomId[] {
  return ROOM_IDS.filter((room) => ROOM_LEVELS[room] <= level);
}

export function isRoomUnlocked(room: RoomId, level: number): boolean {
  return ROOM_LEVELS[room] <= level;
}

/** Prochaine pièce à ouvrir et son niveau ; `undefined` quand tout est ouvert. */
export function nextRoom(
  level: number,
): { readonly room: RoomId; readonly level: number } | undefined {
  const room = ROOM_IDS.find((r) => ROOM_LEVELS[r] > level);
  return room === undefined ? undefined : { room, level: ROOM_LEVELS[room] };
}
