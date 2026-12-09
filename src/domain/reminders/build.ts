import type { DayIndex, MealSlot, PlannedMeal } from '../mealplan';
import type { Recipe } from '../recipe';
import { addDays } from '../shared';
import type { IsoDate } from '../shared';
import { mealPrepNeed } from './prep';
import {
  CLOCK_TIME_PATTERN,
  DEFAULT_REMINDER_SETTINGS,
  PREP_DURATION_MINUTES,
  REMINDER_TEXTS,
  SESSION_ALARM_MINUTES,
  SHOPPING_DURATION_MINUTES,
  sessionReminderText,
} from './reminders.constants';
import type {
  ClockTime,
  MealPrepNeed,
  ReminderEvent,
  ReminderSession,
  ReminderSettings,
} from './reminders.types';

export const isClockTime = (value: unknown): value is ClockTime =>
  typeof value === 'string' && CLOCK_TIME_PATTERN.test(value);

const isDayIndex = (value: unknown): value is DayIndex =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 6;

/** Réglages complets : une valeur absente ou invalide reprend celle par défaut. */
export function resolveReminderSettings(
  stored: Partial<Record<keyof ReminderSettings, unknown>> | undefined,
): ReminderSettings {
  const d = DEFAULT_REMINDER_SETTINGS;
  const flag = (value: unknown, fallback: boolean) =>
    typeof value === 'boolean' ? value : fallback;
  const time = (value: unknown, fallback: ClockTime) => (isClockTime(value) ? value : fallback);
  return {
    sessions: flag(stored?.sessions, d.sessions),
    mealPrep: flag(stored?.mealPrep, d.mealPrep),
    shopping: flag(stored?.shopping, d.shopping),
    sessionTime: time(stored?.sessionTime, d.sessionTime),
    prepTime: time(stored?.prepTime, d.prepTime),
    shoppingDay: isDayIndex(stored?.shoppingDay) ? stored.shoppingDay : d.shoppingDay,
    shoppingTime: time(stored?.shoppingTime, d.shoppingTime),
    notifications: flag(stored?.notifications, d.notifications),
  };
}

/** Une modification de réglages est valide : heures `HH:MM`, jour de 0 à 6, interrupteurs. */
export function isValidReminderPatch(patch: Partial<Record<keyof ReminderSettings, unknown>>) {
  const times = [patch.sessionTime, patch.prepTime, patch.shoppingTime];
  const flags = [patch.sessions, patch.mealPrep, patch.shopping, patch.notifications];
  return (
    times.every((t) => t === undefined || isClockTime(t)) &&
    flags.every((f) => f === undefined || typeof f === 'boolean') &&
    (patch.shoppingDay === undefined || isDayIndex(patch.shoppingDay))
  );
}

/** Au moins un type de rappel est activé. */
export const hasActiveReminder = (settings: ReminderSettings): boolean =>
  settings.sessions || settings.mealPrep || settings.shopping;

/** Minutes depuis minuit pour une heure `HH:MM`. */
export function clockMinutes(time: ClockTime): number {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return h * 60 + m;
}

/** Minute (depuis minuit) à partir de laquelle une notification peut s'afficher ce jour-là. */
export const notifyFromMinutes = (event: Pick<ReminderEvent, 'time' | 'alarmMinutes'>): number =>
  Math.max(0, clockMinutes(event.time) - event.alarmMinutes);

const WHEN: Readonly<Record<MealSlot, string>> = {
  'petit-dejeuner': 'demain matin',
  dejeuner: 'demain midi',
  diner: 'demain soir',
};

/** Phrase de préparation (ADR 0010) : la veille au soir, sans pression. */
export function prepReminderText(need: MealPrepNeed, recipeName: string, slot: MealSlot): string {
  const when = WHEN[slot];
  const dish = `« ${recipeName} » est au menu ${when}.`;
  switch (need.kind) {
    case 'thaw':
      return need.ingredient
        ? `Pense à sortir du congélateur : ${need.ingredient}. ${dish}`
        : `Pense à sortir du congélateur ce qu’il faut pour « ${recipeName} », au menu ${when}.`;
    case 'soak':
      return need.ingredient
        ? `Pense à faire tremper : ${need.ingredient}. ${dish}`
        : `Pense à faire tremper ce qu’il faut pour « ${recipeName} », au menu ${when}.`;
    case 'marinate':
      return `Pense à mettre à mariner pour « ${recipeName} », au menu ${when}.`;
    case 'overnight':
      return `« ${recipeName} » se prépare la veille : une petite étape ce soir, pour ${when}.`;
  }
}

export interface BuildRemindersInput {
  readonly settings: ReminderSettings;
  /** Lundi de la semaine du menu. */
  readonly weekStart: IsoDate;
  readonly sessions: readonly ReminderSession[];
  readonly meals: readonly { readonly meal: PlannedMeal; readonly recipe: Recipe | undefined }[];
}

const byDateThenTime = (a: ReminderEvent, b: ReminderEvent): number =>
  a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id);

/**
 * Tous les rappels de la semaine selon les réglages : séances (jour et heure choisis),
 * préparation des repas (la veille au soir, repas cuisinés seulement), courses (jour choisi).
 * Fonction pure : la même liste nourrit le bandeau, les notifications et le fichier agenda.
 */
export function buildReminders(input: BuildRemindersInput): readonly ReminderEvent[] {
  const { settings, weekStart } = input;
  const events: ReminderEvent[] = [];

  if (settings.sessions) {
    for (const session of input.sessions) {
      if (session.done) continue;
      events.push({
        id: `seance:${session.date}:${session.id}`,
        kind: 'session',
        date: session.date,
        time: settings.sessionTime,
        durationMinutes: Math.max(10, Math.round(session.minutes)),
        title: `Séance Nutry : ${session.title}`,
        text: sessionReminderText(session.title),
        alarmMinutes: SESSION_ALARM_MINUTES,
        tab: 'sport',
      });
    }
  }

  if (settings.mealPrep) {
    for (const { meal, recipe } of input.meals) {
      if (meal.isLeftover || !recipe) continue;
      const need = mealPrepNeed(recipe);
      if (!need) continue;
      const date = addDays(meal.date, -1);
      events.push({
        id: `preparation:${date}:${meal.id}`,
        kind: 'meal-prep',
        date,
        time: settings.prepTime,
        durationMinutes: PREP_DURATION_MINUTES,
        title: REMINDER_TEXTS.eventTitles.prep,
        text: prepReminderText(need, recipe.name, meal.slot),
        alarmMinutes: 0,
        tab: 'semaine',
      });
    }
  }

  if (settings.shopping) {
    const date = addDays(weekStart, settings.shoppingDay);
    events.push({
      id: `courses:${date}`,
      kind: 'shopping',
      date,
      time: settings.shoppingTime,
      durationMinutes: SHOPPING_DURATION_MINUTES,
      title: REMINDER_TEXTS.eventTitles.shopping,
      text: REMINDER_TEXTS.shopping,
      alarmMinutes: 0,
      tab: 'semaine',
    });
  }

  return events.sort(byDateThenTime);
}

/** Rappels à partir de `today` inclus (un rappel passé n'a plus de raison d'être). */
export const upcomingReminders = (
  events: readonly ReminderEvent[],
  today: IsoDate,
): readonly ReminderEvent[] => events.filter((event) => event.date >= today);

/** Rappels d'un jour donné. */
export const remindersOn = (
  events: readonly ReminderEvent[],
  day: IsoDate,
): readonly ReminderEvent[] => events.filter((event) => event.date === day);
