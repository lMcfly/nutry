import type { NotificationPermissionState, SystemNotifier } from '@application/ports';

/** Enregistrement du service worker : ce dont on a besoin (injectable pour les tests). */
export interface RegistrationLike {
  showNotification(title: string, options: NotificationOptions): Promise<void>;
  readonly periodicSync?: {
    register(tag: string, options: { minInterval: number }): Promise<void>;
    unregister(tag: string): Promise<void>;
  };
}

export interface NotifierEnvironment {
  /** `window.Notification` ; absent sur iPhone hors PWA installée, et sur certains navigateurs. */
  readonly notification:
    | {
        readonly permission: string;
        requestPermission(): Promise<string>;
      }
    | undefined;
  /** Enregistrement du service worker, ou `undefined` s'il n'y en a pas (ou qu'il tarde). */
  registration(): Promise<RegistrationLike | undefined>;
  isStandalone(): boolean;
  /** `PeriodicSyncManager` existe (Chrome, Edge). */
  hasPeriodicSyncApi(): boolean;
  /** Repli sans service worker : `new Notification(...)`. */
  fallbackNotify?(title: string, options: NotificationOptions): void;
}

/** Étiquette (`tag`) de l'abonnement Periodic Background Sync : la même que `public/sw-rappels.js`. */
export const PERIODIC_SYNC_TAG = 'nutry-rappels';
/** Intervalle minimal demandé : 12 h (le navigateur décide du moment, ADR 0017). */
export const PERIODIC_SYNC_MIN_INTERVAL_MS = 12 * 60 * 60 * 1000;
/** Au-delà, on considère qu'il n'y a pas de service worker actif (développement, premier lancement). */
export const REGISTRATION_TIMEOUT_MS = 2_500;

const isState = (value: string): value is 'default' | 'granted' | 'denied' =>
  value === 'default' || value === 'granted' || value === 'denied';

/**
 * Notifications système et Periodic Background Sync, avec repli silencieux partout : l'API
 * peut manquer (Safari hors PWA installée), être refusée, ou le service worker absent.
 */
export class NavigatorSystemNotifier implements SystemNotifier {
  constructor(
    private readonly env: NotifierEnvironment,
    private readonly iconUrl: string,
  ) {}

  permission(): NotificationPermissionState {
    const permission = this.env.notification?.permission;
    return permission !== undefined && isState(permission) ? permission : 'unsupported';
  }

  async requestPermission(): Promise<NotificationPermissionState> {
    if (!this.env.notification) return 'unsupported';
    try {
      const answer = await this.env.notification.requestPermission();
      return isState(answer) ? answer : this.permission();
    } catch {
      return this.permission();
    }
  }

  async show(notification: {
    readonly title: string;
    readonly body: string;
    readonly tag: string;
  }): Promise<boolean> {
    if (this.permission() !== 'granted') return false;
    const options: NotificationOptions = {
      body: notification.body,
      tag: notification.tag,
      icon: this.iconUrl,
      lang: 'fr',
    };
    try {
      const registration = await this.env.registration();
      if (registration) {
        await registration.showNotification(notification.title, options);
        return true;
      }
      if (this.env.fallbackNotify) {
        this.env.fallbackNotify(notification.title, options);
        return true;
      }
    } catch {
      // Refus du système ou API indisponible : pas de notification, l'app reste utilisable.
    }
    return false;
  }

  isInstalled(): boolean {
    return this.env.isStandalone();
  }

  periodicSyncSupported(): boolean {
    return this.env.hasPeriodicSyncApi();
  }

  async registerPeriodicSync(): Promise<boolean> {
    if (!this.env.hasPeriodicSyncApi() || !this.env.isStandalone()) return false;
    try {
      const periodicSync = (await this.env.registration())?.periodicSync;
      if (!periodicSync) return false;
      await periodicSync.register(PERIODIC_SYNC_TAG, {
        minInterval: PERIODIC_SYNC_MIN_INTERVAL_MS,
      });
      return true;
    } catch {
      return false;
    }
  }

  async unregisterPeriodicSync(): Promise<void> {
    try {
      await (await this.env.registration())?.periodicSync?.unregister(PERIODIC_SYNC_TAG);
    } catch {
      // Déjà désabonné, ou API indisponible.
    }
  }
}

/** Environnement du navigateur (composition root). */
export function browserNotifierEnvironment(win: Window & typeof globalThis): NotifierEnvironment {
  const nav = win.navigator as Navigator & { standalone?: boolean };
  return {
    notification: 'Notification' in win ? win.Notification : undefined,
    registration() {
      if (!('serviceWorker' in nav)) return Promise.resolve(undefined);
      const timeout = new Promise<undefined>((resolve) => {
        win.setTimeout(() => {
          resolve(undefined);
        }, REGISTRATION_TIMEOUT_MS);
      });
      return Promise.race([nav.serviceWorker.ready as Promise<RegistrationLike>, timeout]).catch(
        () => undefined,
      );
    },
    isStandalone: () =>
      nav.standalone === true || win.matchMedia('(display-mode: standalone)').matches,
    hasPeriodicSyncApi: () => 'PeriodicSyncManager' in win,
    fallbackNotify(title, options) {
      new win.Notification(title, options);
    },
  };
}
