import type { ReminderKind, ReminderTab } from '@domain/reminders';
import type { IsoDate } from '@domain/shared';
import type { FileToSave } from './FileSaver';

/** État de l'autorisation de notifier (`unsupported` : l'API n'existe pas ici). */
export type NotificationPermissionState = 'unsupported' | 'default' | 'granted' | 'denied';

/** Notifications système du navigateur, et ce que l'appareil sait en faire (ADR 0017). */
export interface SystemNotifier {
  permission(): NotificationPermissionState;
  /** À appeler uniquement dans le gestionnaire d'une action explicite de la personne. */
  requestPermission(): Promise<NotificationPermissionState>;
  /** Affiche une notification (via le service worker si possible) ; `false` si impossible. */
  show(notification: {
    readonly title: string;
    readonly body: string;
    readonly tag: string;
  }): Promise<boolean>;
  /** Nutry est installée (fenêtre autonome, écran d'accueil). */
  isInstalled(): boolean;
  /** Periodic Background Sync existe sur cet appareil (Chrome, PWA installée). */
  periodicSyncSupported(): boolean;
  registerPeriodicSync(): Promise<boolean>;
  unregisterPeriodicSync(): Promise<void>;
}

/** Un rappel à venir, tel que le service worker le relit sans le reste de l'app. */
export interface AgendaItem {
  readonly id: string;
  readonly kind: ReminderKind;
  readonly date: IsoDate;
  /** Minute (depuis minuit, heure locale) à partir de laquelle la notification peut venir. */
  readonly notifyFromMinutes: number;
  readonly text: string;
  readonly tab: ReminderTab;
}

export interface ReminderAgenda {
  readonly generatedOn: IsoDate;
  readonly items: readonly AgendaItem[];
}

/**
 * Petit magasin partagé entre l'app et le service worker : les rappels à venir (écrits par
 * l'app à chaque ouverture) et ceux déjà notifiés aujourd'hui (une notification par rappel).
 */
export interface ReminderAgendaStore {
  save(agenda: ReminderAgenda): Promise<void>;
  /** Identifiants déjà notifiés le jour donné. */
  notifiedIds(day: IsoDate): Promise<readonly string[]>;
  markNotified(day: IsoDate, ids: readonly string[]): Promise<void>;
  /** Efface l'agenda et l'historique des notifications. */
  clear(): Promise<void>;
}

export type FileShareResult = 'shared' | 'cancelled' | 'failed';

/** Partage d'un fichier par la feuille de partage du système (Web Share API niveau 2). */
export interface FileSharer {
  canShare(file: FileToSave): boolean;
  share(file: FileToSave, title: string): Promise<FileShareResult>;
}
