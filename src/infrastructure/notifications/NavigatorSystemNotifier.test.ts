import { describe, expect, it, vi } from 'vitest';
import {
  NavigatorSystemNotifier,
  PERIODIC_SYNC_MIN_INTERVAL_MS,
  PERIODIC_SYNC_TAG,
  browserNotifierEnvironment,
} from './NavigatorSystemNotifier';
import type { NotifierEnvironment, RegistrationLike } from './NavigatorSystemNotifier';

const ICON = '/nutry/icons/icon-192.png';
const message = { title: 'Nutry', body: 'Séance prévue aujourd’hui', tag: 'nutry-rappels' };

/** Enregistrement factice ; `spies` donne accès aux doublures sans passer par les méthodes. */
function registration(overrides: Partial<RegistrationLike> = {}) {
  const spies = {
    showNotification: vi.fn(() => Promise.resolve()),
    register: vi.fn(() => Promise.resolve()),
    unregister: vi.fn(() => Promise.resolve()),
  };
  const reg: RegistrationLike = {
    showNotification: spies.showNotification,
    periodicSync: { register: spies.register, unregister: spies.unregister },
    ...overrides,
  };
  return Object.assign(reg, { spies });
}

function environment(overrides: Partial<NotifierEnvironment> = {}): NotifierEnvironment {
  return {
    notification: { permission: 'granted', requestPermission: () => Promise.resolve('granted') },
    registration: () => Promise.resolve(registration()),
    isStandalone: () => true,
    hasPeriodicSyncApi: () => true,
    ...overrides,
  };
}

describe('NavigatorSystemNotifier', () => {
  it('lit l’autorisation, ou « unsupported » sans API', () => {
    const notifier = (permission: string | undefined) =>
      new NavigatorSystemNotifier(
        environment({
          notification:
            permission === undefined
              ? undefined
              : { permission, requestPermission: () => Promise.resolve(permission) },
        }),
        ICON,
      );
    expect(notifier('default').permission()).toBe('default');
    expect(notifier('granted').permission()).toBe('granted');
    expect(notifier('denied').permission()).toBe('denied');
    expect(notifier(undefined).permission()).toBe('unsupported');
    expect(notifier('étrange').permission()).toBe('unsupported');
  });

  it('demande l’autorisation et rend la réponse, avec repli sans exception', async () => {
    const ask = (answer: () => Promise<string>, permission = 'default') =>
      new NavigatorSystemNotifier(
        environment({ notification: { permission, requestPermission: answer } }),
        ICON,
      ).requestPermission();
    await expect(ask(() => Promise.resolve('granted'))).resolves.toBe('granted');
    await expect(ask(() => Promise.resolve('denied'))).resolves.toBe('denied');
    await expect(ask(() => Promise.resolve('bizarre'))).resolves.toBe('default');
    await expect(ask(() => Promise.reject(new Error('non')))).resolves.toBe('default');
    await expect(
      new NavigatorSystemNotifier(
        environment({ notification: undefined }),
        ICON,
      ).requestPermission(),
    ).resolves.toBe('unsupported');
  });

  it('affiche la notification par le service worker', async () => {
    const reg = registration();
    const notifier = new NavigatorSystemNotifier(
      environment({ registration: () => Promise.resolve(reg) }),
      ICON,
    );
    await expect(notifier.show(message)).resolves.toBe(true);
    expect(reg.spies.showNotification).toHaveBeenCalledWith('Nutry', {
      body: message.body,
      tag: message.tag,
      icon: ICON,
      lang: 'fr',
    });
  });

  it('se replie sur new Notification sans service worker, sinon renonce', async () => {
    const fallbackNotify = vi.fn();
    const withFallback = new NavigatorSystemNotifier(
      environment({ registration: () => Promise.resolve(undefined), fallbackNotify }),
      ICON,
    );
    await expect(withFallback.show(message)).resolves.toBe(true);
    expect(fallbackNotify).toHaveBeenCalledOnce();
    const without = new NavigatorSystemNotifier(
      environment({ registration: () => Promise.resolve(undefined) }),
      ICON,
    );
    await expect(without.show(message)).resolves.toBe(false);
  });

  it('n’affiche rien sans autorisation, ni si le système refuse', async () => {
    const denied = new NavigatorSystemNotifier(
      environment({
        notification: { permission: 'denied', requestPermission: () => Promise.resolve('denied') },
      }),
      ICON,
    );
    await expect(denied.show(message)).resolves.toBe(false);
    const failing = new NavigatorSystemNotifier(
      environment({
        registration: () =>
          Promise.resolve(
            registration({ showNotification: () => Promise.reject(new TypeError('non')) }),
          ),
      }),
      ICON,
    );
    await expect(failing.show(message)).resolves.toBe(false);
  });

  it('dit si l’app est installée et si Periodic Background Sync existe', () => {
    const a = new NavigatorSystemNotifier(
      environment({ isStandalone: () => false, hasPeriodicSyncApi: () => false }),
      ICON,
    );
    expect(a.isInstalled()).toBe(false);
    expect(a.periodicSyncSupported()).toBe(false);
    const b = new NavigatorSystemNotifier(environment(), ICON);
    expect(b.isInstalled()).toBe(true);
    expect(b.periodicSyncSupported()).toBe(true);
  });

  it('s’abonne à Periodic Background Sync (12 h mini) et s’en désabonne', async () => {
    const reg = registration();
    const notifier = new NavigatorSystemNotifier(
      environment({ registration: () => Promise.resolve(reg) }),
      ICON,
    );
    await expect(notifier.registerPeriodicSync()).resolves.toBe(true);
    expect(reg.spies.register).toHaveBeenCalledWith(PERIODIC_SYNC_TAG, {
      minInterval: PERIODIC_SYNC_MIN_INTERVAL_MS,
    });
    expect(PERIODIC_SYNC_MIN_INTERVAL_MS).toBe(43_200_000);
    await notifier.unregisterPeriodicSync();
    expect(reg.spies.unregister).toHaveBeenCalledWith(PERIODIC_SYNC_TAG);
  });

  it('pas d’abonnement hors PWA installée, sans API, sans enregistrement ou en cas d’erreur', async () => {
    const notInstalled = new NavigatorSystemNotifier(
      environment({ isStandalone: () => false }),
      ICON,
    );
    await expect(notInstalled.registerPeriodicSync()).resolves.toBe(false);
    const noApi = new NavigatorSystemNotifier(
      environment({ hasPeriodicSyncApi: () => false }),
      ICON,
    );
    await expect(noApi.registerPeriodicSync()).resolves.toBe(false);
    const noReg = new NavigatorSystemNotifier(
      environment({ registration: () => Promise.resolve(undefined) }),
      ICON,
    );
    await expect(noReg.registerPeriodicSync()).resolves.toBe(false);
    await expect(noReg.unregisterPeriodicSync()).resolves.toBeUndefined();
    const noManager = new NavigatorSystemNotifier(
      environment({
        registration: () => Promise.resolve({ showNotification: () => Promise.resolve() }),
      }),
      ICON,
    );
    await expect(noManager.registerPeriodicSync()).resolves.toBe(false);
    const rejecting = registration({
      periodicSync: {
        register: () => Promise.reject(new Error('refusé')),
        unregister: () => Promise.reject(new Error('refusé')),
      },
    });
    const failing = new NavigatorSystemNotifier(
      environment({ registration: () => Promise.resolve(rejecting) }),
      ICON,
    );
    await expect(failing.registerPeriodicSync()).resolves.toBe(false);
    await expect(failing.unregisterPeriodicSync()).resolves.toBeUndefined();
  });
});

describe('browserNotifierEnvironment', () => {
  const fakeWindow = (extra: Record<string, unknown> = {}, nav: Record<string, unknown> = {}) => {
    const created: unknown[] = [];
    const FakeNotification = Object.assign(
      vi.fn(function (...args: unknown[]) {
        created.push(args);
      }),
      { permission: 'default', requestPermission: () => Promise.resolve('granted') },
    );
    const win = {
      Notification: FakeNotification,
      navigator: { ...nav },
      matchMedia: () => ({ matches: false }),
      setTimeout: (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms),
      PeriodicSyncManager: {},
      ...extra,
    } as unknown as Window & typeof globalThis;
    return { win, created };
  };

  it('lit les capacités du navigateur', () => {
    const { win } = fakeWindow();
    const env = browserNotifierEnvironment(win);
    expect(env.notification?.permission).toBe('default');
    expect(env.hasPeriodicSyncApi()).toBe(true);
    expect(env.isStandalone()).toBe(false);
  });

  it('absence d’API : tout se replie', async () => {
    const win = {
      navigator: {},
      matchMedia: () => ({ matches: false }),
    } as unknown as Window & typeof globalThis;
    const env = browserNotifierEnvironment(win);
    expect(env.notification).toBeUndefined();
    expect(env.hasPeriodicSyncApi()).toBe(false);
    await expect(env.registration()).resolves.toBeUndefined();
  });

  it('détecte la PWA installée (display-mode ou iOS standalone)', () => {
    expect(
      browserNotifierEnvironment(
        fakeWindow({ matchMedia: () => ({ matches: true }) }).win,
      ).isStandalone(),
    ).toBe(true);
    expect(
      browserNotifierEnvironment(fakeWindow({}, { standalone: true }).win).isStandalone(),
    ).toBe(true);
  });

  it('rend l’enregistrement du service worker, ou rien s’il tarde ou échoue', async () => {
    const reg = registration();
    const ready = browserNotifierEnvironment(
      fakeWindow({}, { serviceWorker: { ready: Promise.resolve(reg) } }).win,
    );
    await expect(ready.registration()).resolves.toBe(reg);
    const failing = browserNotifierEnvironment(
      fakeWindow({}, { serviceWorker: { ready: Promise.reject(new Error('non')) } }).win,
    );
    await expect(failing.registration()).resolves.toBeUndefined();
    vi.useFakeTimers();
    try {
      const slow = browserNotifierEnvironment(
        fakeWindow(
          { setTimeout: (fn: () => void, ms: number) => globalThis.setTimeout(fn, ms) },
          { serviceWorker: { ready: new Promise(() => undefined) } },
        ).win,
      );
      const pending = slow.registration();
      await vi.advanceTimersByTimeAsync(3_000);
      await expect(pending).resolves.toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('le repli crée une Notification', () => {
    const { win, created } = fakeWindow();
    browserNotifierEnvironment(win).fallbackNotify?.('Nutry', { body: 'x' });
    expect(created).toEqual([['Nutry', { body: 'x' }]]);
  });
});
