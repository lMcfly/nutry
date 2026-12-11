import type { IsoDate } from '../shared';
import { ROOM_LEVELS } from './home.catalog';
import { ACHIEVEMENTS } from './home.constants';
import type { AchievementId, AchievementStats, EarnedAchievement } from './home.types';

/** Niveau qui ouvre la dernière pièce. */
const LAST_ROOM_LEVEL = Math.max(...Object.values(ROOM_LEVELS));

/** Condition de chaque succès (fonctions pures des statistiques). */
const RULES: Readonly<Record<AchievementId, (s: AchievementStats) => boolean>> = {
  'premier-pas': (s) => s.gestures >= 1,
  'premiere-seance': (s) => s.sessions >= 1,
  'dix-seances': (s) => s.sessions >= 10,
  'serie-3': (s) => s.best >= 3,
  'serie-7': (s) => s.best >= 7,
  'serie-30': (s) => s.best >= 30,
  'gourmet-10': (s) => s.recipesTried >= 10,
  'gourmet-25': (s) => s.recipesTried >= 25,
  'quiz-10': (s) => s.quizCorrect >= 10,
  'quiz-50': (s) => s.quizCorrect >= 50,
  'semaine-arc-en-ciel': (s) => s.rainbowWeek,
  'premiere-mission': (s) => s.missions >= 1,
  'trente-missions': (s) => s.missions >= 30,
  'premier-achat': (s) => s.purchases >= 1,
  decorateur: (s) => s.ownedItems >= 10,
  jardinier: (s) => s.plants >= 3,
  'niveau-3': (s) => s.level >= 3,
  'toutes-les-pieces': (s) => s.level >= LAST_ROOM_LEVEL,
};

export function isAchievementMet(id: AchievementId, stats: AchievementStats): boolean {
  return RULES[id](stats);
}

/**
 * Succès nouvellement obtenus : remplis par les statistiques et pas encore mémorisés. Ils sont
 * datés de `today` et gardés pour toujours (certains, comme la semaine arc-en-ciel, sont
 * éphémères).
 */
export function newAchievements(
  earned: readonly EarnedAchievement[],
  stats: AchievementStats,
  today: IsoDate,
): readonly EarnedAchievement[] {
  const have = new Set(earned.map((a) => a.id));
  return ACHIEVEMENTS.filter((a) => !have.has(a.id) && RULES[a.id](stats)).map((a) => ({
    id: a.id,
    on: today,
  }));
}
