import type { ReminderAgenda, ReminderAgendaStore } from '@application/ports';
import type { IsoDate } from '@domain/shared';

/**
 * Magasin partagé entre l'app et le service worker (`public/sw-rappels.js`, qui lit la même
 * base avec le même schéma). Petite base à part (`nutry-rappels`), sans Dexie : le service
 * worker ne charge aucune bibliothèque. Une seule table clé-valeur : `agenda` et `notified`.
 * Voir docs/adr/0017-rappels-sans-serveur.md.
 */
export const REMINDER_DB_NAME = 'nutry-rappels';
export const REMINDER_DB_STORE = 'kv';
export const REMINDER_AGENDA_KEY = 'agenda';
export const REMINDER_NOTIFIED_KEY = 'notified';

interface NotifiedRecord {
  readonly day: IsoDate;
  readonly ids: readonly string[];
}

const settle = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error ?? new Error('IndexedDB'));
    };
  });

export class IdbReminderAgendaStore implements ReminderAgendaStore {
  private database: Promise<IDBDatabase> | undefined;

  constructor(private readonly factory: IDBFactory = indexedDB) {}

  private open(): Promise<IDBDatabase> {
    this.database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.factory.open(REMINDER_DB_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore(REMINDER_DB_STORE);
      };
      request.onsuccess = () => {
        resolve(request.result);
      };
      request.onerror = () => {
        reject(request.error ?? new Error('IndexedDB'));
      };
    });
    return this.database;
  }

  private async store(mode: IDBTransactionMode): Promise<IDBObjectStore> {
    const db = await this.open();
    return db.transaction(REMINDER_DB_STORE, mode).objectStore(REMINDER_DB_STORE);
  }

  private async put(key: string, value: unknown): Promise<void> {
    await settle((await this.store('readwrite')).put(value, key));
  }

  async save(agenda: ReminderAgenda): Promise<void> {
    await this.put(REMINDER_AGENDA_KEY, agenda);
  }

  async notifiedIds(day: IsoDate): Promise<readonly string[]> {
    const record = (await settle((await this.store('readonly')).get(REMINDER_NOTIFIED_KEY))) as
      NotifiedRecord | undefined;
    return record?.day === day ? record.ids : [];
  }

  async markNotified(day: IsoDate, ids: readonly string[]): Promise<void> {
    const known = await this.notifiedIds(day);
    await this.put(REMINDER_NOTIFIED_KEY, { day, ids: [...new Set([...known, ...ids])] });
  }

  async clear(): Promise<void> {
    await settle((await this.store('readwrite')).clear());
  }
}
