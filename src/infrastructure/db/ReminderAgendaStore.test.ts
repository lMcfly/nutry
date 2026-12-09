import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import type { ReminderAgenda } from '@application/ports';
import {
  IdbReminderAgendaStore,
  REMINDER_AGENDA_KEY,
  REMINDER_DB_NAME,
  REMINDER_DB_STORE,
} from './ReminderAgendaStore';

const agenda: ReminderAgenda = {
  generatedOn: '2026-12-09',
  items: [
    {
      id: 'courses:2026-12-12',
      kind: 'shopping',
      date: '2026-12-12',
      notifyFromMinutes: 600,
      text: 'Jour des courses',
      tab: 'semaine',
    },
  ],
};

/** Lit directement la base, comme le fait le service worker. */
function readRaw(factory: IDBFactory, key: string): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const open = factory.open(REMINDER_DB_NAME, 1);
    open.onerror = () => {
      reject(open.error ?? new Error('IndexedDB'));
    };
    open.onsuccess = () => {
      const get = open.result
        .transaction(REMINDER_DB_STORE, 'readonly')
        .objectStore(REMINDER_DB_STORE)
        .get(key);
      get.onsuccess = () => {
        resolve(get.result);
      };
      get.onerror = () => {
        reject(get.error ?? new Error('IndexedDB'));
      };
    };
  });
}

describe('IdbReminderAgendaStore', () => {
  it('enregistre l’agenda tel que le service worker le relit', async () => {
    const factory = new IDBFactory();
    const store = new IdbReminderAgendaStore(factory);
    await store.save(agenda);
    expect(await readRaw(factory, REMINDER_AGENDA_KEY)).toEqual(agenda);
    // Un second enregistrement remplace le premier.
    await store.save({ generatedOn: '2026-12-10', items: [] });
    expect(await readRaw(factory, REMINDER_AGENDA_KEY)).toEqual({
      generatedOn: '2026-12-10',
      items: [],
    });
  });

  it('retient les rappels notifiés, jour par jour, sans doublon', async () => {
    const store = new IdbReminderAgendaStore(new IDBFactory());
    expect(await store.notifiedIds('2026-12-09')).toEqual([]);
    await store.markNotified('2026-12-09', ['a', 'b']);
    await store.markNotified('2026-12-09', ['b', 'c']);
    expect(await store.notifiedIds('2026-12-09')).toEqual(['a', 'b', 'c']);
    // Un autre jour repart de zéro.
    expect(await store.notifiedIds('2026-12-10')).toEqual([]);
    await store.markNotified('2026-12-10', ['d']);
    expect(await store.notifiedIds('2026-12-09')).toEqual([]);
    expect(await store.notifiedIds('2026-12-10')).toEqual(['d']);
  });

  it('s’efface entièrement', async () => {
    const factory = new IDBFactory();
    const store = new IdbReminderAgendaStore(factory);
    await store.save(agenda);
    await store.markNotified('2026-12-09', ['a']);
    await store.clear();
    expect(await readRaw(factory, REMINDER_AGENDA_KEY)).toBeUndefined();
    expect(await store.notifiedIds('2026-12-09')).toEqual([]);
  });

  it('une base inutilisable fait échouer l’appel (l’appelant le rattrape)', async () => {
    const broken = {
      open: () => {
        const request = {} as IDBOpenDBRequest;
        setTimeout(() => {
          Object.defineProperty(request, 'error', { value: new Error('indisponible') });
          request.onerror?.(new Event('error'));
        }, 0);
        return request;
      },
    } as unknown as IDBFactory;
    await expect(new IdbReminderAgendaStore(broken).save(agenda)).rejects.toThrow('indisponible');
  });
});
