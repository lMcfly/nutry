import { daysBetween } from '../shared';
import type { IsoDate } from '../shared';
import { EVENT_MISSIONS } from './home.constants';
import { hashString } from './missions';
import type { EventLedger, EventMissionId, SeasonalEventId } from './home.types';

/** Jour du calendrier (mois 1 à 12). */
interface MonthDay {
  readonly month: number;
  readonly day: number;
}

/**
 * Définition d'un événement de saison (ADR 0016, section 13) : une fenêtre de dates fixe chaque
 * année (début et fin inclus, dans la même année civile). `ready` : son contenu (décor, objets,
 * missions, badge) est dessiné ; un événement prévu mais pas prêt ne s'active jamais.
 */
export interface SeasonalEventDef {
  readonly id: SeasonalEventId;
  readonly label: string;
  readonly emoji: string;
  readonly start: MonthDay;
  readonly end: MonthDay;
  readonly ready: boolean;
  /** Missions possibles pendant l'événement (trois au plus sont tirées par édition). */
  readonly missions: readonly EventMissionId[];
}

export const SEASONAL_EVENTS: readonly SeasonalEventDef[] = [
  {
    id: 'noel',
    label: 'Noël',
    emoji: '🎄',
    start: { month: 12, day: 1 },
    end: { month: 12, day: 31 },
    ready: true,
    missions: ['recette-de-saison', 'seance-mobilite', 'partage-courses'],
  },
  // Prévus : dates et structure seulement, rien de dessiné (ils ne s'activent pas).
  {
    id: 'nouvel-an',
    label: 'Nouvel An',
    emoji: '🎆',
    start: { month: 1, day: 1 },
    end: { month: 1, day: 7 },
    ready: false,
    missions: [],
  },
  {
    id: 'printemps',
    label: 'Printemps',
    emoji: '🌷',
    start: { month: 3, day: 20 },
    end: { month: 4, day: 20 },
    ready: false,
    missions: [],
  },
  {
    id: 'ete',
    label: 'Été',
    emoji: '🍉',
    start: { month: 6, day: 21 },
    end: { month: 7, day: 31 },
    ready: false,
    missions: [],
  },
  {
    id: 'halloween',
    label: 'Halloween',
    emoji: '🎃',
    start: { month: 10, day: 20 },
    end: { month: 10, day: 31 },
    ready: false,
    missions: [],
  },
];

/** Une édition d'événement en cours. */
export interface ActiveEvent {
  readonly id: SeasonalEventId;
  readonly label: string;
  readonly emoji: string;
  readonly year: number;
  readonly start: IsoDate;
  readonly end: IsoDate;
  /** Jours restants, aujourd'hui compris (1 le dernier jour). */
  readonly daysLeft: number;
}

const pad = (n: number): string => String(n).padStart(2, '0');
const isoOf = (year: number, md: MonthDay): IsoDate => `${year}-${pad(md.month)}-${pad(md.day)}`;

export function findEvent(id: SeasonalEventId): SeasonalEventDef {
  const found = SEASONAL_EVENTS.find((e) => e.id === id);
  // Les identifiants sont fermés (types) : un manque est une erreur de catalogue.
  if (!found) throw new RangeError(`Événement inconnu : ${id}`);
  return found;
}

/** Fenêtre d'un événement pour une année (dates incluses). */
export function eventWindow(
  id: SeasonalEventId,
  year: number,
): { readonly start: IsoDate; readonly end: IsoDate } {
  const def = findEvent(id);
  return { start: isoOf(year, def.start), end: isoOf(year, def.end) };
}

/**
 * Événement en cours le jour `day` (pur et déterministe : aucune horloge lue ici). Seuls les
 * événements prêts s'activent ; leurs fenêtres ne se chevauchent pas (vérifié par les tests).
 */
export function activeEvent(day: IsoDate): ActiveEvent | undefined {
  const year = Number(day.slice(0, 4));
  for (const def of SEASONAL_EVENTS) {
    if (!def.ready) continue;
    const { start, end } = eventWindow(def.id, year);
    if (day >= start && day <= end) {
      return {
        id: def.id,
        label: def.label,
        emoji: def.emoji,
        year,
        start,
        end,
        daysLeft: daysBetween(day, end) + 1,
      };
    }
  }
  return undefined;
}

/**
 * Missions d'une édition : trois au plus, tirées de façon déterministe (événement et année), dans
 * un ordre stable. Noël en a exactement trois : toutes sont au programme.
 */
export function eventMissions(id: SeasonalEventId, year: number): readonly EventMissionId[] {
  const pool = [...findEvent(id).missions];
  const chosen: EventMissionId[] = [];
  let k = hashString(`evenement:${id}:${year}`);
  while (chosen.length < 3 && pool.length > 0) {
    const [mission] = pool.splice(k % pool.length, 1);
    if (mission !== undefined) chosen.push(mission);
    k = Math.floor(k / 7) + 1;
  }
  // Ordre d'affichage : celui du catalogue (le tirage ne décide que du choix).
  return EVENT_MISSIONS.map((m) => m.id).filter((m) => chosen.includes(m));
}

/**
 * Journal de l'événement à jour pour `day` : gardé s'il est de la même édition, neuf sinon, et
 * absent hors événement (les badges, eux, restent).
 */
export function ensureEvent(
  ledger: EventLedger | undefined,
  day: IsoDate,
): EventLedger | undefined {
  const event = activeEvent(day);
  if (!event) return undefined;
  if (ledger?.id === event.id && ledger.year === event.year) return ledger;
  return {
    id: event.id,
    year: event.year,
    missions: eventMissions(event.id, event.year),
    done: [],
    counts: {},
  };
}
