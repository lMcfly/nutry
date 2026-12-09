import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import type { AgendaItem } from '@application/ports';
import { IdbReminderAgendaStore } from '../db/ReminderAgendaStore';

/** Le code du service worker, chargé tel qu'il est servi (public/sw-rappels.js). */
const SOURCE = readFileSync(new URL('../../../public/sw-rappels.js', import.meta.url), 'utf8');

type Listener = (event: unknown) => void;

interface Api {
  TAG: string;
  localDay(now: Date): string;
  dueItems(agenda: unknown, notified: unknown, now: Date): AgendaItem[];
  notificationBody(items: readonly Pick<AgendaItem, 'text'>[]): string;
  showDue(factory: IDBFactory, registration: unknown, now: Date): Promise<boolean>;
  focusOrOpen(clients: unknown, registration: unknown, tab?: string): Promise<unknown>;
}

function load(factory: IDBFactory = new IDBFactory()) {
  const listeners = new Map<string, Listener>();
  const registration = { showNotification: vi.fn(() => Promise.resolve()), scope: '/nutry/' };
  const clients = { matchAll: vi.fn(() => Promise.resolve([])), openWindow: vi.fn() };
  const scope = {
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    indexedDB: factory,
    registration,
    clients,
  } as Record<string, unknown>;
  runInNewContext(SOURCE, { self: scope });
  return { api: scope['NutryRappels'] as Api, listeners, registration, clients, factory };
}

const item = (over: Partial<AgendaItem> = {}): AgendaItem => ({
  id: 'courses:2026-12-12',
  kind: 'shopping',
  date: '2026-12-12',
  notifyFromMinutes: 600,
  text: 'C’est le jour des courses.',
  tab: 'semaine',
  ...over,
});

/** Un instant LOCAL (le service worker raisonne en heure locale). */
const at = (day: string, hour: number, minute = 0) => {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute);
};

describe('public/sw-rappels.js', () => {
  it('s’abonne à periodicsync et notificationclick, avec la même étiquette que l’app', () => {
    const { listeners, api } = load();
    expect([...listeners.keys()].sort()).toEqual(['notificationclick', 'periodicsync']);
    expect(api.TAG).toBe('nutry-rappels');
  });

  it('formate le jour local', () => {
    const { api } = load();
    expect(api.localDay(at('2026-01-05', 23, 59))).toBe('2026-01-05');
    expect(api.localDay(at('2026-12-31', 0, 0))).toBe('2026-12-31');
  });

  it('ne retient que les rappels du jour dont l’heure est venue et non notifiés', () => {
    const { api } = load();
    const agenda = {
      generatedOn: '2026-12-09',
      items: [
        item({ id: 'a' }),
        item({ id: 'b', notifyFromMinutes: 1200 }),
        item({ id: 'c', date: '2026-12-13' }),
        item({ id: 'd' }),
      ],
    };
    const now = at('2026-12-12', 11);
    expect(api.dueItems(agenda, undefined, now).map((i) => i.id)).toEqual(['a', 'd']);
    expect(api.dueItems(agenda, { day: '2026-12-12', ids: ['a'] }, now).map((i) => i.id)).toEqual([
      'd',
    ]);
    // L'historique d'un autre jour ne compte pas.
    expect(
      api.dueItems(agenda, { day: '2026-12-11', ids: ['a', 'd'] }, now).map((i) => i.id),
    ).toEqual(['a', 'd']);
    expect(api.dueItems(agenda, undefined, at('2026-12-12', 9, 59))).toEqual([]);
    expect(api.dueItems(undefined, undefined, now)).toEqual([]);
    expect(api.dueItems({ items: 'x' }, undefined, now)).toEqual([]);
  });

  it('regroupe le texte comme l’app (premier rappel, puis le nombre des autres)', () => {
    const { api } = load();
    expect(api.notificationBody([{ text: 'Un' }])).toBe('Un');
    expect(api.notificationBody([{ text: 'Un' }, { text: 'Deux' }])).toBe(
      'Un (et 1 autre rappel du jour)',
    );
    expect(api.notificationBody([{ text: 'Un' }, { text: 'Deux' }, { text: 'Trois' }])).toBe(
      'Un (et 2 autres rappels du jour)',
    );
  });

  it('lit l’agenda écrit par l’app, notifie une fois et le note', async () => {
    const factory = new IDBFactory();
    const store = new IdbReminderAgendaStore(factory);
    await store.save({ generatedOn: '2026-12-09', items: [item()] });
    const { api, registration } = load(factory);
    const now = at('2026-12-12', 11);
    await expect(api.showDue(factory, registration, now)).resolves.toBe(true);
    expect(registration.showNotification).toHaveBeenCalledWith('Nutry', {
      body: 'C’est le jour des courses.',
      tag: 'nutry-rappels',
      icon: 'icons/icon-192.png',
      lang: 'fr',
      data: { tab: 'semaine' },
    });
    // Le magasin de l'app voit ce que le service worker a noté, et inversement.
    expect(await store.notifiedIds('2026-12-12')).toEqual(['courses:2026-12-12']);
    await expect(api.showDue(factory, registration, now)).resolves.toBe(false);
    expect(registration.showNotification).toHaveBeenCalledOnce();
  });

  it('ne montre rien sans agenda ou sans rappel dû', async () => {
    const factory = new IDBFactory();
    const { api, registration } = load(factory);
    await expect(api.showDue(factory, registration, at('2026-12-12', 11))).resolves.toBe(false);
    await new IdbReminderAgendaStore(factory).save({ generatedOn: '2026-12-09', items: [item()] });
    await expect(api.showDue(factory, registration, at('2026-12-11', 11))).resolves.toBe(false);
    expect(registration.showNotification).not.toHaveBeenCalled();
  });

  it('cumule les rappels notifiés dans la journée', async () => {
    const factory = new IDBFactory();
    const store = new IdbReminderAgendaStore(factory);
    await store.save({
      generatedOn: '2026-12-09',
      items: [item({ id: 'a' }), item({ id: 'b', notifyFromMinutes: 1200 })],
    });
    const { api, registration } = load(factory);
    await api.showDue(factory, registration, at('2026-12-12', 11));
    await api.showDue(factory, registration, at('2026-12-12', 21));
    expect(await store.notifiedIds('2026-12-12')).toEqual(['a', 'b']);
    expect(registration.showNotification).toHaveBeenCalledTimes(2);
  });

  it('l’événement periodicsync notifie ; une autre étiquette ou une erreur ne casse rien', async () => {
    const factory = new IDBFactory();
    const { listeners, registration } = load(factory);
    const run = async (tag: string) => {
      const waits: Promise<unknown>[] = [];
      listeners.get('periodicsync')?.({
        tag,
        waitUntil: (p: Promise<unknown>) => waits.push(p),
      });
      return Promise.all(waits);
    };
    await expect(run('autre')).resolves.toEqual([]);
    // Aucun agenda : la promesse se résout sans notification.
    await expect(run('nutry-rappels')).resolves.toEqual([false]);
    expect(registration.showNotification).not.toHaveBeenCalled();
    // Base inutilisable : l'erreur est absorbée.
    const broken = load({
      open: () => {
        throw new Error('indisponible');
      },
    } as unknown as IDBFactory);
    const waits: Promise<unknown>[] = [];
    broken.listeners.get('periodicsync')?.({
      tag: 'nutry-rappels',
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    await expect(Promise.all(waits)).resolves.toEqual([false]);
  });

  it('le clic sur la notification la ferme et ramène l’app', async () => {
    const { listeners, clients } = load();
    const close = vi.fn();
    const waits: Promise<unknown>[] = [];
    listeners.get('notificationclick')?.({
      notification: { close, data: { tab: 'sport' } },
      waitUntil: (p: Promise<unknown>) => waits.push(p),
    });
    await Promise.all(waits);
    expect(close).toHaveBeenCalled();
    expect(clients.openWindow).toHaveBeenCalledWith('/nutry/#/sport');
  });

  it('focalise une fenêtre déjà ouverte plutôt que d’en ouvrir une autre', async () => {
    const { api } = load();
    const focus = vi.fn(() => Promise.resolve('focus'));
    const clients = {
      matchAll: () => Promise.resolve([{ focus }]),
      openWindow: vi.fn(),
    };
    await api.focusOrOpen(clients, { scope: '/nutry/' }, 'semaine');
    expect(focus).toHaveBeenCalled();
    expect(clients.openWindow).not.toHaveBeenCalled();
    // Sans onglet connu : la racine de l'app.
    const none = { matchAll: () => Promise.resolve([]), openWindow: vi.fn() };
    await api.focusOrOpen(none, { scope: '/nutry/' });
    expect(none.openWindow).toHaveBeenCalledWith('/nutry/');
  });
});
