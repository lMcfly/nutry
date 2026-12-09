import type { DayIndex } from '../mealplan';
import type { IsoDate } from '../shared';

/** Heure locale `HH:MM` (24 h). */
export type ClockTime = string;

/**
 * Réglages « Rappels » (ADR 0017). Tout est désactivé par défaut : rien ne se passe sans
 * un choix explicite. Facultatifs dans `UserSettings` : une sauvegarde plus ancienne passe.
 */
export interface ReminderSettings {
  /** Séances de sport : bandeau, agenda, notification le jour même. */
  readonly sessions: boolean;
  /** Préparation des repas (décongeler, tremper, mariner) : la veille au soir. */
  readonly mealPrep: boolean;
  /** Courses : le jour choisi. */
  readonly shopping: boolean;
  readonly sessionTime: ClockTime;
  readonly prepTime: ClockTime;
  readonly shoppingDay: DayIndex;
  readonly shoppingTime: ClockTime;
  /**
   * Notifications système demandées par la personne (après une action explicite). Faute de
   * serveur push, elles s'affichent à l'ouverture de l'app, et parfois en arrière-plan.
   */
  readonly notifications: boolean;
}

export const REMINDER_KINDS = ['session', 'meal-prep', 'shopping'] as const;
export type ReminderKind = (typeof REMINDER_KINDS)[number];

/** Onglet où le bandeau du rappel est montré. */
export type ReminderTab = 'semaine' | 'sport';

/** Un rappel daté : source commune du bandeau, des notifications et du fichier agenda. */
export interface ReminderEvent {
  /** Clé stable (identifiant de séance ou de repas + jour) : devient l'UID du fichier agenda. */
  readonly id: string;
  readonly kind: ReminderKind;
  readonly date: IsoDate;
  readonly time: ClockTime;
  readonly durationMinutes: number;
  /** Titre court d'un événement d'agenda. */
  readonly title: string;
  /** Phrase douce du bandeau, de la notification et de la description d'agenda. */
  readonly text: string;
  /** Minutes entre l'alarme et l'heure de l'événement (0 : à l'heure). */
  readonly alarmMinutes: number;
  readonly tab: ReminderTab;
}

/** Ce que demande la préparation d'un plat la veille. */
export type MealPrepKind = 'soak' | 'marinate' | 'overnight' | 'thaw';

export interface MealPrepNeed {
  readonly kind: MealPrepKind;
  /** Ingrédient concerné, tel qu'écrit dans la recette (pour la phrase). */
  readonly ingredient?: string;
}

/** Séance du programme, réduite à ce que le rappel en sait. */
export interface ReminderSession {
  readonly id: string;
  readonly date: IsoDate;
  readonly title: string;
  readonly minutes: number;
  /** Déjà faite : plus de rappel. */
  readonly done: boolean;
}
