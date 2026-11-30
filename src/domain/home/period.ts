import type { DayPeriod } from './home.constants';

/**
 * Moment de la journée d'après l'heure LOCALE (0 à 23) : nuit de 22 h à 6 h (Nutry dort),
 * matin jusqu'à 11 h, soir à partir de 18 h (les lampes s'allument).
 */
export function dayPeriod(hour: number): DayPeriod {
  if (hour >= 22 || hour < 6) return 'nuit';
  if (hour < 11) return 'matin';
  if (hour < 18) return 'jour';
  return 'soir';
}
