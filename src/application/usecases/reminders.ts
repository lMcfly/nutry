import {
  ICS_FILE_NAME,
  ICS_MIME_TYPE,
  REMINDER_TEXTS,
  buildIcs,
  buildReminders,
  hasActiveReminder,
  isValidReminderPatch,
  notificationGuidance,
  notifyFromMinutes,
  remindersOn,
  resolveReminderSettings,
  upcomingReminders,
} from '@domain/reminders';
import type {
  ReminderEvent,
  ReminderKind,
  ReminderSession,
  ReminderSettings,
  ReminderTab,
} from '@domain/reminders';
import { startOfWeek } from '@domain/shared';
import type { IsoDate } from '@domain/shared';
import type { NotificationPermissionState } from '../ports';
import type { ResolvedPorts, SerialRunner } from './context';
import type { PlanResult } from './plan';
import type { TrainingWeekResult } from './training';

/** Clés du stockage d'appareil propres aux rappels (jamais sauvegardées, ADR 0017). */
export const REMINDER_DEVICE_KEYS = {
  /** Rappels masqués par la personne aujourd'hui : `{ day, ids }` (portée `local`). */
  dismissed: 'reminders.dismissed',
} as const;

/** Étiquette de regroupement des notifications : un nouveau rappel remplace le précédent. */
export const NOTIFICATION_TAG = 'nutry-rappels';

/** Rappel du jour, prêt à afficher dans un bandeau. */
export interface DueReminder {
  readonly id: string;
  readonly kind: ReminderKind;
  readonly tab: ReminderTab;
  readonly text: string;
}

/** Modifiable à la main ; les notifications passent par `enableNotifications`. */
export type ReminderSettingsPatch = Partial<Omit<ReminderSettings, 'notifications'>>;

export type SaveReminderSettingsResult =
  | { readonly status: 'saved'; readonly settings: ReminderSettings }
  | { readonly status: 'invalid'; readonly message: string };

export type CalendarExportResult =
  | {
      readonly status: 'done';
      /** `shared` : feuille de partage du système ; `downloaded` : fichier téléchargé. */
      readonly method: 'shared' | 'downloaded';
      readonly count: number;
      readonly message: string;
    }
  | { readonly status: 'cancelled' }
  | { readonly status: 'empty'; readonly message: string }
  | { readonly status: 'failed'; readonly message: string };

export interface NotificationStatus {
  readonly permission: NotificationPermissionState;
  readonly installed: boolean;
  readonly periodicSync: boolean;
  /** Choisies par la personne ET autorisées par l'appareil. */
  readonly enabled: boolean;
  /** Ce qui marche sur cet appareil, en une ou deux phrases. */
  readonly guidance: string;
}

export interface ReminderUseCases {
  /** Réglages complets (valeurs par défaut pour ce qui n'a jamais été choisi). */
  readonly getReminderSettings: () => Promise<ReminderSettings>;
  readonly saveReminderSettings: (
    patch: ReminderSettingsPatch,
  ) => Promise<SaveReminderSettingsResult>;
  /** Rappels du jour pour un onglet (ou tous), sans ceux déjà masqués aujourd'hui. */
  readonly getTodayReminders: (tab?: ReminderTab) => Promise<readonly DueReminder[]>;
  /** Masque un rappel pour aujourd'hui sur cet appareil. */
  readonly dismissReminder: (id: string) => void;
  /** Fichier .ics de la semaine : partage du système si possible, sinon téléchargement. */
  readonly exportCalendar: () => Promise<CalendarExportResult>;
  readonly getNotificationStatus: () => Promise<NotificationStatus>;
  /** À appeler dans le gestionnaire d'un clic : c'est là que l'autorisation est demandée. */
  readonly enableNotifications: () => Promise<NotificationStatus>;
  readonly disableNotifications: () => Promise<NotificationStatus>;
  /**
   * À l'ouverture de l'app et au retour au premier plan : met à jour l'agenda lu par le service
   * worker, et affiche une notification si un rappel est dû et pas encore notifié.
   */
  readonly notifyDueReminders: () => Promise<boolean>;
}

/** Ce que les rappels demandent aux autres cas d'usage (sans les connaître). */
export interface ReminderSources {
  readonly currentPlan: () => Promise<PlanResult>;
  readonly trainingWeek: () => Promise<TrainingWeekResult>;
}

interface DismissedState {
  readonly day: IsoDate;
  readonly ids: readonly string[];
}

export function createReminderUseCases(
  ports: ResolvedPorts,
  serial: SerialRunner,
  sources: ReminderSources,
): ReminderUseCases {
  const getSettings = async (): Promise<ReminderSettings> =>
    resolveReminderSettings((await ports.settings.get()).reminders);

  /** Tous les rappels de la semaine en cours selon les réglages ; jamais d'exception. */
  async function loadEvents(settings: ReminderSettings): Promise<readonly ReminderEvent[]> {
    if (!hasActiveReminder(settings)) return [];
    const today = ports.clock.today();
    let weekStart = startOfWeek(today);
    let meals: Parameters<typeof buildReminders>[0]['meals'] = [];
    let hasMenu = false;
    if (settings.mealPrep || settings.shopping) {
      const plan = await sources.currentPlan().catch(() => undefined);
      if (plan?.status === 'ready') {
        hasMenu = true;
        weekStart = plan.plan.weekStart;
        meals = plan.plan.meals.map((meal) => ({ meal, recipe: plan.recipes[meal.recipeId] }));
      }
    }
    let sessions: readonly ReminderSession[] = [];
    if (settings.sessions) {
      const week = await sources.trainingWeek().catch(() => undefined);
      if (week?.status === 'ready') {
        sessions = week.plan.sessions.map((session) => ({
          id: session.id,
          date: session.date,
          title: session.title,
          minutes: session.estimatedMinutes,
          done: week.logs[session.id]?.status === 'terminee',
        }));
      }
    }
    // Sans menu (pas de profil), il n'y a ni plat à préparer ni liste de courses.
    const effective = hasMenu ? settings : { ...settings, mealPrep: false, shopping: false };
    return buildReminders({ settings: effective, weekStart, sessions, meals });
  }

  const readDismissed = (today: IsoDate): readonly string[] => {
    const raw = ports.device.get('local', REMINDER_DEVICE_KEYS.dismissed);
    if (raw === undefined) return [];
    try {
      const parsed = JSON.parse(raw) as Partial<DismissedState> | null;
      if (parsed?.day !== today || !Array.isArray(parsed.ids)) return [];
      return parsed.ids.filter((id): id is string => typeof id === 'string');
    } catch {
      return [];
    }
  };

  const notificationStatus = (settings: ReminderSettings): NotificationStatus => {
    const permission = ports.notifier?.permission() ?? 'unsupported';
    const installed = ports.notifier?.isInstalled() ?? false;
    const periodicSync = ports.notifier?.periodicSyncSupported() ?? false;
    const enabled = settings.notifications && permission === 'granted';
    return {
      permission,
      installed,
      periodicSync,
      enabled,
      guidance: notificationGuidance({ permission, installed, periodicSync, enabled }),
    };
  };

  /** Écrit les rappels à venir pour le service worker (Periodic Background Sync). */
  async function syncAgenda(events: readonly ReminderEvent[]): Promise<void> {
    const today = ports.clock.today();
    await ports.reminderAgenda?.save({
      generatedOn: today,
      items: upcomingReminders(events, today).map((event) => ({
        id: event.id,
        kind: event.kind,
        date: event.date,
        notifyFromMinutes: notifyFromMinutes(event),
        text: event.text,
        tab: event.tab,
      })),
    });
  }

  const patchReminders = (change: Partial<ReminderSettings>) =>
    serial(async () => {
      const stored = await ports.settings.get();
      const reminders = { ...resolveReminderSettings(stored.reminders), ...change };
      await ports.settings.save({ ...stored, reminders });
      return reminders;
    });

  const refreshAgenda = async (settings: ReminderSettings): Promise<void> => {
    if (!settings.notifications) return;
    try {
      await syncAgenda(await loadEvents(settings));
    } catch {
      // Les notifications sont un bonus : un échec de stockage ne dérange personne.
    }
  };

  return {
    getReminderSettings: getSettings,

    async saveReminderSettings(patch) {
      if (!isValidReminderPatch(patch)) {
        return { status: 'invalid', message: REMINDER_TEXTS.invalidSettings };
      }
      const settings = await patchReminders(patch);
      await refreshAgenda(settings);
      return { status: 'saved', settings };
    },

    async getTodayReminders(tab) {
      const settings = await getSettings();
      const today = ports.clock.today();
      const dismissed = readDismissed(today);
      const events = remindersOn(await loadEvents(settings), today);
      return events
        .filter(
          (event) => (tab === undefined || event.tab === tab) && !dismissed.includes(event.id),
        )
        .map(({ id, kind, tab: eventTab, text }) => ({ id, kind, tab: eventTab, text }));
    },

    dismissReminder(id) {
      const today = ports.clock.today();
      const ids = [...new Set([...readDismissed(today), id])];
      const state: DismissedState = { day: today, ids };
      ports.device.set('local', REMINDER_DEVICE_KEYS.dismissed, JSON.stringify(state));
    },

    async exportCalendar() {
      try {
        const settings = await getSettings();
        const events = upcomingReminders(await loadEvents(settings), ports.clock.today());
        if (events.length === 0)
          return { status: 'empty', message: REMINDER_TEXTS.nothingToExport };
        const file = {
          name: ICS_FILE_NAME,
          mimeType: ICS_MIME_TYPE,
          content: buildIcs(events, ports.clock.now()),
        };
        if (ports.fileSharer?.canShare(file)) {
          const shared = await ports.fileSharer.share(file, 'Rappels Nutry');
          if (shared === 'shared') {
            return {
              status: 'done',
              method: 'shared',
              count: events.length,
              message: REMINDER_TEXTS.shared,
            };
          }
          if (shared === 'cancelled') return { status: 'cancelled' };
          // Partage refusé par le système (ex. geste expiré) : on télécharge plutôt.
        }
        await ports.fileSaver.save(file);
        return {
          status: 'done',
          method: 'downloaded',
          count: events.length,
          message: REMINDER_TEXTS.exported,
        };
      } catch {
        return { status: 'failed', message: REMINDER_TEXTS.exportFailed };
      }
    },

    async getNotificationStatus() {
      return notificationStatus(await getSettings());
    },

    async enableNotifications() {
      // Première action : la demande d'autorisation doit partir du geste de la personne.
      const permission = (await ports.notifier?.requestPermission()) ?? 'unsupported';
      if (permission !== 'granted') {
        return notificationStatus(await getSettings());
      }
      const settings = await patchReminders({ notifications: true });
      try {
        await ports.notifier?.registerPeriodicSync();
      } catch {
        // Facultatif : sans Periodic Background Sync, l'ouverture de l'app suffit.
      }
      await refreshAgenda(settings);
      return notificationStatus(settings);
    },

    async disableNotifications() {
      const settings = await patchReminders({ notifications: false });
      try {
        await ports.notifier?.unregisterPeriodicSync();
        await ports.reminderAgenda?.clear();
      } catch {
        // Rien à défaire de plus : le réglage est coupé.
      }
      return notificationStatus(settings);
    },

    async notifyDueReminders() {
      try {
        const settings = await getSettings();
        const { notifier, reminderAgenda } = ports;
        if (!notifier || !settings.notifications || notifier.permission() !== 'granted') {
          return false;
        }
        const events = await loadEvents(settings);
        await syncAgenda(events);
        const today = ports.clock.today();
        const now = ports.clock.now();
        const minutes = now.getHours() * 60 + now.getMinutes();
        const already = (await reminderAgenda?.notifiedIds(today)) ?? [];
        const due = remindersOn(events, today).filter(
          (event) => notifyFromMinutes(event) <= minutes && !already.includes(event.id),
        );
        const [first] = due;
        if (!first) return false;
        const others = due.length - 1;
        const body =
          others > 0
            ? `${first.text} (et ${others} autre${others > 1 ? 's' : ''} rappel${others > 1 ? 's' : ''} du jour)`
            : first.text;
        const shown = await notifier.show({ title: 'Nutry', body, tag: NOTIFICATION_TAG });
        if (shown)
          await reminderAgenda?.markNotified(
            today,
            due.map((event) => event.id),
          );
        return shown;
      } catch {
        return false;
      }
    },
  };
}
