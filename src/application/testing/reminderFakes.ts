/** Doublures des ports de rappels (ADR 0017) : jamais utilisées en production. */
import type {
  FileShareResult,
  FileSharer,
  FileToSave,
  NotificationPermissionState,
  ReminderAgenda,
  ReminderAgendaStore,
  SystemNotifier,
} from '../ports';
import type { IsoDate } from '@domain/shared';

export class FakeNotifier implements SystemNotifier {
  shown: { title: string; body: string; tag: string }[] = [];
  periodicRegistered = false;
  requests = 0;
  constructor(
    public state: NotificationPermissionState = 'default',
    private readonly answer: NotificationPermissionState = 'granted',
    private readonly installed = true,
    private readonly periodic = true,
    private readonly canShow = true,
  ) {}
  permission() {
    return this.state;
  }
  requestPermission() {
    this.requests += 1;
    this.state = this.answer;
    return Promise.resolve(this.state);
  }
  show(notification: { title: string; body: string; tag: string }) {
    if (!this.canShow) return Promise.resolve(false);
    this.shown.push(notification);
    return Promise.resolve(true);
  }
  isInstalled() {
    return this.installed;
  }
  periodicSyncSupported() {
    return this.periodic;
  }
  registerPeriodicSync() {
    this.periodicRegistered = true;
    return Promise.resolve(true);
  }
  unregisterPeriodicSync() {
    this.periodicRegistered = false;
    return Promise.resolve();
  }
}

export class FakeReminderAgenda implements ReminderAgendaStore {
  agenda: ReminderAgenda | undefined;
  notified = new Map<IsoDate, readonly string[]>();
  cleared = 0;
  save(agenda: ReminderAgenda) {
    this.agenda = agenda;
    return Promise.resolve();
  }
  notifiedIds(day: IsoDate) {
    return Promise.resolve(this.notified.get(day) ?? []);
  }
  markNotified(day: IsoDate, ids: readonly string[]) {
    this.notified.set(day, [...(this.notified.get(day) ?? []), ...ids]);
    return Promise.resolve();
  }
  clear() {
    this.cleared += 1;
    this.agenda = undefined;
    this.notified.clear();
    return Promise.resolve();
  }
}

export class FakeFileSharer implements FileSharer {
  shared: FileToSave[] = [];
  constructor(
    private readonly result: FileShareResult = 'shared',
    private readonly can = true,
  ) {}
  canShare() {
    return this.can;
  }
  share(file: FileToSave) {
    this.shared.push(file);
    return Promise.resolve(this.result);
  }
}
