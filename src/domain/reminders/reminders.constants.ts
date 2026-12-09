import type { DayIndex } from '../mealplan';
import type { ReminderSettings } from './reminders.types';

/** Tout est désactivé tant que la personne ne l'a pas choisi. */
export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  sessions: false,
  mealPrep: false,
  shopping: false,
  sessionTime: '18:30',
  prepTime: '19:00',
  shoppingDay: 5,
  shoppingTime: '10:00',
  notifications: false,
};

/** L'alarme d'une séance sonne 30 minutes avant ; les autres rappels, à l'heure choisie. */
export const SESSION_ALARM_MINUTES = 30;
export const PREP_DURATION_MINUTES = 15;
export const SHOPPING_DURATION_MINUTES = 60;

/** Format `HH:MM` strict (00:00 à 23:59). */
export const CLOCK_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Textes d'interface liés aux rappels (ADR 0010) : doux, jamais culpabilisants. */
export const REMINDER_TEXTS = {
  calendarName: 'Nutry',
  eventTitles: {
    prep: 'Nutry : à préparer pour demain',
    shopping: 'Nutry : les courses',
  },
  shopping: 'C’est le jour des courses : ta liste t’attend, dans Semaine puis Courses.',
  nothingToExport:
    'Aucun rappel à ajouter pour l’instant : active au moins un type de rappel, ou attends que ton menu et ton programme de la semaine soient prêts.',
  exportFailed:
    'Le fichier d’agenda n’a pas pu être préparé. Rien n’a quitté ton appareil : réessaie dans un instant.',
  exported: 'C’est prêt : ouvre le fichier téléchargé pour l’ajouter à ton agenda.',
  shared: 'Choisis ton agenda dans la feuille qui s’ouvre.',
  agendaAdvice:
    'Sur iPhone, ajoute les rappels à ton agenda : c’est la façon la plus fiable de les recevoir à l’heure. Le fichier reste sur ton appareil, rien n’est envoyé.',
  weekOnlyNote:
    'Le fichier couvre la semaine en cours. Quand ton menu change, ajoute-le de nouveau : les rappels déjà présents se mettent à jour sans doublon.',
  invalidSettings: 'Cette heure n’est pas valide : choisis une heure entre 00:00 et 23:59.',
} as const;

/** Phrase du bandeau pour une séance. */
export function sessionReminderText(title: string): string {
  return `Séance prévue aujourd’hui : ${title}.`;
}

/** Libellés des jours pour les textes (réglage du jour des courses). */
export const REMINDER_DAYS: readonly { readonly value: DayIndex; readonly label: string }[] = [
  { value: 0, label: 'lundi' },
  { value: 1, label: 'mardi' },
  { value: 2, label: 'mercredi' },
  { value: 3, label: 'jeudi' },
  { value: 4, label: 'vendredi' },
  { value: 5, label: 'samedi' },
  { value: 6, label: 'dimanche' },
];

/** Ce que l'appareil permet pour les notifications (ADR 0017). */
export interface NotificationCapabilities {
  readonly permission: 'unsupported' | 'default' | 'granted' | 'denied';
  readonly installed: boolean;
  readonly periodicSync: boolean;
  readonly enabled: boolean;
}

/** Explication honnête de ce qui marche sur cet appareil. */
export function notificationGuidance(caps: NotificationCapabilities): string {
  if (caps.permission === 'unsupported') {
    return 'Ce navigateur ne sait pas afficher de notifications pour Nutry. Ajoute plutôt les rappels à ton agenda : c’est fiable partout.';
  }
  if (caps.permission === 'denied') {
    return 'Les notifications sont bloquées pour Nutry dans les réglages de ton appareil. Tu peux les autoriser là-bas, ou garder l’agenda.';
  }
  if (!caps.enabled) {
    return 'Facultatif : Nutry peut afficher un rappel quand tu l’ouvres. Sans serveur, il ne peut pas te réveiller à heure fixe : l’agenda reste le plus fiable.';
  }
  const open = 'Un rappel s’affichera quand tu ouvres Nutry ou que tu y reviens.';
  if (caps.installed && caps.periodicSync) {
    return `${open} Ton appareil permet aussi des rappels en arrière-plan, à un moment que le système choisit, sans garantie : pour les recevoir à l’heure, l’agenda reste le plus sûr.`;
  }
  if (caps.installed) {
    return `${open} Ton appareil ne permet pas les rappels en arrière-plan : pour les recevoir à l’heure, ajoute-les à ton agenda.`;
  }
  return `${open} Installe Nutry sur ton écran d’accueil pour de meilleures chances, et ajoute les rappels à ton agenda pour les recevoir à l’heure.`;
}
