import { describe, expect, it } from 'vitest';
import {
  FakeFileSharer,
  FakeNotifier,
  FakeReminderAgenda as FakeAgenda,
  FixedClock,
  createInMemoryPorts,
} from '../testing';
import type { InMemoryPorts } from '../testing';
import { createUseCases } from '.';
import type { UseCases } from '.';
import { NOTIFICATION_TAG, REMINDER_DEVICE_KEYS } from './reminders';
import { EXERCISE_FIXTURES } from '@domain/testing/exercises.fixtures';
import { FIXTURE_RECIPES, ing, makeProfile, makeRecipe } from '@domain/testing/fixtures';
import { IcsError, propOf, unescapeIcsText, validateNutryCalendar } from '@domain/testing/ics';
import { REMINDER_TEXTS } from '@domain/reminders';
import { defaultTrainingInput } from '@domain/training';
import { addDays, dayOfWeek } from '@domain/shared';
import type { IsoDate } from '@domain/shared';
import type { DayIndex } from '@domain/mealplan';

/** Un plat qui demande de sortir un surgelé la veille. */
const THAW = makeRecipe({
  id: 'omelette-epinards',
  name: 'Omelette aux épinards',
  ingredients: [ing('épinards surgelés', 300, 'g', 'surgeles')],
  steps: ['Fais décongeler les épinards et presse-les très fort.'],
});

/** Heure locale de la journée `day` (jour local du clock de test, à l'heure `hour`). */
function localInstant(day: IsoDate, hour: number, minute = 0): Date {
  const [y = 0, m = 1, d = 1] = day.split('-').map(Number);
  return new Date(y, m - 1, d, hour, minute);
}

/** Horloge dont le jour est celui de l'appareil, quel que soit le fuseau des tests. */
function clockAt(day: IsoDate, hour = 12, minute = 0): FixedClock {
  const at = localInstant(day, hour, minute);
  return new FixedClock(at.toISOString(), -at.getTimezoneOffset());
}

interface Env {
  readonly ports: InMemoryPorts;
  readonly clock: FixedClock;
  readonly notifier: FakeNotifier;
  readonly agenda: FakeAgenda;
  readonly sharer: FakeFileSharer;
  readonly uc: UseCases;
}

interface Options {
  readonly notifier?: FakeNotifier;
  readonly sharer?: FakeFileSharer;
  readonly day?: IsoDate;
  readonly sport?: boolean;
}

async function setup(options: Options = {}): Promise<Env> {
  const clock = clockAt(options.day ?? '2026-11-25');
  const base = createInMemoryPorts({
    recipes: [...FIXTURE_RECIPES, THAW],
    exercises: EXERCISE_FIXTURES,
    clock,
  });
  const notifier = options.notifier ?? new FakeNotifier();
  const agenda = new FakeAgenda();
  const sharer = options.sharer ?? new FakeFileSharer('shared', false);
  const uc = createUseCases({
    ...base,
    notifier,
    reminderAgenda: agenda,
    fileSharer: sharer,
  });
  await uc.saveProfile(makeProfile());
  if (options.sport !== false) {
    const saved = await uc.saveTrainingProfile({
      ...defaultTrainingInput(),
      setting: 'maison-equipee',
      equipment: ['tapis', 'halteres', 'elastique'],
      level: 'intermediaire',
      goal: 'muscle',
      sessionMinutes: 45,
    });
    expect(saved.status).toBe('saved');
  }
  return { ports: base, clock, notifier, agenda, sharer, uc };
}

/** Remplace le dîner du jour `dayIndex` par un plat à décongeler (menu enregistré). */
async function planWithThaw(env: Env, dayIndex: number) {
  const view = await env.uc.getCurrentPlan();
  if (view.status !== 'ready') throw new Error('menu attendu');
  const meals = view.plan.meals.map((meal) =>
    meal.dayIndex === dayIndex && meal.slot === 'diner'
      ? { ...meal, recipeId: THAW.id, isLeftover: false }
      : meal,
  );
  await env.ports.plans.save({ ...view.plan, meals });
  const target = meals.find((meal) => meal.dayIndex === dayIndex && meal.slot === 'diner');
  if (!target) throw new Error('repas attendu');
  return target;
}

async function sessionDates(env: Env): Promise<readonly IsoDate[]> {
  const week = await env.uc.getTrainingWeek();
  if (week.status !== 'ready') throw new Error('programme attendu');
  return week.plan.sessions.map((s) => s.date);
}

const ALL = { sessions: true, mealPrep: true, shopping: true } as const;

describe('réglages des rappels', () => {
  it('tout est désactivé par défaut, sans rien générer', async () => {
    const env = await setup();
    expect(await env.uc.getReminderSettings()).toMatchObject({
      sessions: false,
      mealPrep: false,
      shopping: false,
      notifications: false,
      sessionTime: '18:30',
    });
    expect(await env.uc.getTodayReminders()).toEqual([]);
    expect(await env.uc.exportCalendar()).toEqual({
      status: 'empty',
      message: REMINDER_TEXTS.nothingToExport,
    });
    expect(env.ports.state.plans.size).toBe(0);
  });

  it('enregistre un changement et garde les autres réglages', async () => {
    const env = await setup();
    await env.uc.setTheme('dark');
    const result = await env.uc.saveReminderSettings({ sessions: true, sessionTime: '07:45' });
    expect(result).toMatchObject({ status: 'saved', settings: { sessions: true } });
    const stored = await env.uc.getSettings();
    expect(stored.theme).toBe('dark');
    expect(stored.reminders).toMatchObject({
      sessions: true,
      sessionTime: '07:45',
      mealPrep: false,
    });
    // Complète le précédent sans l'écraser.
    await env.uc.saveReminderSettings({ shoppingDay: 2 });
    expect(await env.uc.getReminderSettings()).toMatchObject({
      sessions: true,
      sessionTime: '07:45',
      shoppingDay: 2,
    });
  });

  it('refuse une heure ou un jour invalides sans rien enregistrer', async () => {
    const env = await setup();
    expect(await env.uc.saveReminderSettings({ prepTime: '25:99' })).toEqual({
      status: 'invalid',
      message: REMINDER_TEXTS.invalidSettings,
    });
    expect((await env.uc.getSettings()).reminders).toBeUndefined();
  });
});

describe('bandeau du jour', () => {
  it('annonce la séance prévue aujourd’hui dans l’onglet Sport, et la masque pour la journée', async () => {
    const env = await setup();
    const [first] = await sessionDates(env);
    expect(first).toBeDefined();
    env.clock.set(localInstant(first as IsoDate, 12).toISOString());
    await env.uc.saveReminderSettings({ sessions: true });
    const sport = await env.uc.getTodayReminders('sport');
    expect(sport).toHaveLength(1);
    expect(sport[0]).toMatchObject({ kind: 'session', tab: 'sport' });
    expect(sport[0]?.text).toContain('Séance prévue aujourd’hui');
    expect(await env.uc.getTodayReminders('semaine')).toEqual([]);
    expect(await env.uc.getTodayReminders()).toHaveLength(1);

    env.uc.dismissReminder(sport[0]?.id ?? '');
    env.uc.dismissReminder(sport[0]?.id ?? '');
    expect(await env.uc.getTodayReminders('sport')).toEqual([]);
    expect(env.ports.device.get('local', REMINDER_DEVICE_KEYS.dismissed)).toContain(first);
    // Le lendemain, le masquage d'hier ne compte plus (la séance suivante, elle, revient).
    env.clock.set(localInstant(addDays(first as IsoDate, 1), 12).toISOString());
    expect(await env.uc.getTodayReminders('sport')).not.toContain(sport[0]);
  });

  it('plus de rappel pour une séance terminée', async () => {
    const env = await setup();
    const week = await env.uc.getTrainingWeek();
    if (week.status !== 'ready') throw new Error('programme attendu');
    const [session] = week.plan.sessions;
    if (!session) throw new Error('séance attendue');
    env.clock.set(localInstant(session.date, 12).toISOString());
    await env.uc.saveReminderSettings({ sessions: true });
    expect(await env.uc.getTodayReminders('sport')).toHaveLength(1);
    await env.ports.sessionLogs.save({
      id: `${week.plan.weekStart}:${session.id}`,
      weekStart: week.plan.weekStart,
      sessionId: session.id,
      date: session.date,
      status: 'terminee',
      startedAt: '2026-11-25T10:00:00.000Z',
      completedAt: '2026-11-25T10:40:00.000Z',
      exercises: [],
    });
    expect(await env.uc.getTodayReminders('sport')).toEqual([]);
  });

  it('un masquage ancien ou abîmé est ignoré', async () => {
    const env = await setup();
    const [first] = await sessionDates(env);
    env.clock.set(localInstant(first as IsoDate, 12).toISOString());
    await env.uc.saveReminderSettings({ sessions: true });
    for (const raw of ['pas du json', '{"day":"2020-01-01","ids":["x"]}', '{"day":null}', 'null']) {
      env.ports.device.set('local', REMINDER_DEVICE_KEYS.dismissed, raw);
      expect(await env.uc.getTodayReminders('sport')).toHaveLength(1);
    }
  });

  it('prévient la veille au soir de sortir le surgelé, dans l’onglet Semaine', async () => {
    const env = await setup({ sport: false });
    // Dîner du jeudi (jour 3) : rappel le mercredi.
    await planWithThaw(env, 3);
    await env.uc.saveReminderSettings({ mealPrep: true });
    const today = await env.uc.getTodayReminders('semaine');
    expect(today).toHaveLength(1);
    expect(today[0]?.text).toContain('épinards surgelés');
    expect(today[0]?.text).toContain('demain soir');
    expect(await env.uc.getTodayReminders('sport')).toEqual([]);
  });

  it('rappelle les courses le jour choisi', async () => {
    const env = await setup({ sport: false });
    await env.uc.saveReminderSettings({ shopping: true, shoppingDay: 2 });
    const today = await env.uc.getTodayReminders('semaine');
    expect(today.map((r) => r.kind)).toEqual(['shopping']);
  });

  it('sans profil, il n’y a ni menu ni rappel de repas', async () => {
    const base = createInMemoryPorts({ recipes: FIXTURE_RECIPES, clock: clockAt('2026-11-25') });
    const uc = createUseCases(base);
    await uc.saveReminderSettings(ALL);
    expect(await uc.getTodayReminders()).toEqual([]);
  });

  it('un échec de menu ou de programme ne casse pas les rappels', async () => {
    const env = await setup();
    await env.uc.saveReminderSettings(ALL);
    const failing = createUseCases({
      ...env.ports,
      plans: {
        getByWeek: () => Promise.reject(new Error('boom')),
        save: () => Promise.reject(new Error('boom')),
        list: () => Promise.reject(new Error('boom')),
      },
      training: {
        ...env.ports.training,
        getProfile: () => Promise.reject(new Error('boom')),
      },
    });
    expect(await failing.getTodayReminders()).toEqual([]);
  });
});

describe('export agenda', () => {
  it('télécharge un .ics valide avec séances, préparation et courses', async () => {
    const env = await setup({ day: '2026-11-23' });
    await planWithThaw(env, 3);
    await env.uc.saveReminderSettings({ ...ALL, sessionTime: '07:30' });
    const result = await env.uc.exportCalendar();
    expect(result).toMatchObject({ status: 'done', method: 'downloaded' });
    const files = env.ports.fileSaver.files;
    expect(files).toHaveLength(1);
    const file = files[0];
    expect(file).toMatchObject({ name: 'nutry-rappels.ics', mimeType: 'text/calendar' });
    const events = validateNutryCalendar(file?.content ?? '');
    expect(events.length).toBe(result.status === 'done' ? result.count : -1);
    const summaries = events.map((e) => unescapeIcsText(propOf(e, 'SUMMARY')?.value ?? ''));
    expect(summaries.some((s) => s.startsWith('Séance Nutry'))).toBe(true);
    expect(summaries).toContain('Nutry : à préparer pour demain');
    expect(summaries).toContain('Nutry : les courses');
    const session = events.find((e) => propOf(e, 'SUMMARY')?.value.startsWith('Séance'));
    expect(propOf(session as NonNullable<typeof session>, 'DTSTART')?.value).toMatch(/T073000$/);
    expect(
      propOf((session as NonNullable<typeof session>).children[0] as never, 'TRIGGER')?.value,
    ).toBe('-PT30M');
    // Le rappel de préparation tombe le mercredi 25 à 19h (dîner du jeudi 26).
    const prep = events.find((e) => propOf(e, 'UID')?.value.startsWith('preparation'));
    expect(propOf(prep as NonNullable<typeof prep>, 'DTSTART')?.value).toBe('20261125T190000');
  });

  it('n’exporte pas les rappels des jours passés', async () => {
    const env = await setup({ day: '2026-11-29' });
    await env.uc.saveReminderSettings({ shopping: true, shoppingDay: 0 });
    // Courses prévues lundi 23, nous sommes dimanche 29 : rien à ajouter.
    expect((await env.uc.exportCalendar()).status).toBe('empty');
  });

  it('passe par la feuille de partage quand elle accepte les fichiers', async () => {
    const sharer = new FakeFileSharer('shared');
    const env = await setup({ sharer, sport: false });
    await env.uc.saveReminderSettings({ shopping: true });
    expect(await env.uc.exportCalendar()).toMatchObject({ status: 'done', method: 'shared' });
    expect(sharer.shared).toHaveLength(1);
    expect(env.ports.fileSaver.files).toHaveLength(0);
  });

  it('annulation du partage : rien n’est téléchargé', async () => {
    const env = await setup({ sharer: new FakeFileSharer('cancelled'), sport: false });
    await env.uc.saveReminderSettings({ shopping: true });
    expect(await env.uc.exportCalendar()).toEqual({ status: 'cancelled' });
    expect(env.ports.fileSaver.files).toHaveLength(0);
  });

  it('partage refusé par le système : repli sur le téléchargement', async () => {
    const env = await setup({ sharer: new FakeFileSharer('failed'), sport: false });
    await env.uc.saveReminderSettings({ shopping: true });
    expect(await env.uc.exportCalendar()).toMatchObject({ status: 'done', method: 'downloaded' });
    expect(env.ports.fileSaver.files).toHaveLength(1);
  });

  it('un échec de fichier donne un message doux', async () => {
    const env = await setup({ sport: false });
    await env.uc.saveReminderSettings({ shopping: true });
    const failing = createUseCases({
      ...env.ports,
      fileSaver: { save: () => Promise.reject(new Error('disque plein')) },
    });
    expect(await failing.exportCalendar()).toEqual({
      status: 'failed',
      message: REMINDER_TEXTS.exportFailed,
    });
  });

  it('un fichier mal formé serait refusé par l’analyseur (garde-fou du test)', () => {
    expect(() => validateNutryCalendar('BEGIN:VCALENDAR\r\n')).toThrow(IcsError);
  });
});

describe('notifications', () => {
  it('l’état dit ce que l’appareil permet', async () => {
    const env = await setup({ notifier: new FakeNotifier('default') });
    expect(await env.uc.getNotificationStatus()).toMatchObject({
      permission: 'default',
      enabled: false,
      installed: true,
      periodicSync: true,
    });
    const bare = createUseCases(createInMemoryPorts());
    const status = await bare.getNotificationStatus();
    expect(status.permission).toBe('unsupported');
    expect(status.installed).toBe(false);
    expect(status.guidance).toContain('agenda');
    expect(await bare.enableNotifications()).toMatchObject({ enabled: false });
    expect(await bare.disableNotifications()).toMatchObject({ enabled: false });
    expect(await bare.notifyDueReminders()).toBe(false);
  });

  it('l’autorisation n’est demandée qu’à l’activation explicite', async () => {
    const env = await setup();
    await env.uc.getNotificationStatus();
    await env.uc.getTodayReminders();
    await env.uc.notifyDueReminders();
    expect(env.notifier.requests).toBe(0);
    const status = await env.uc.enableNotifications();
    expect(env.notifier.requests).toBe(1);
    expect(status.enabled).toBe(true);
    expect(env.notifier.periodicRegistered).toBe(true);
    expect((await env.uc.getReminderSettings()).notifications).toBe(true);
  });

  it('refus de l’autorisation : rien n’est activé', async () => {
    const env = await setup({ notifier: new FakeNotifier('default', 'denied') });
    const status = await env.uc.enableNotifications();
    expect(status).toMatchObject({ permission: 'denied', enabled: false });
    expect(status.guidance).toContain('bloquées');
    expect((await env.uc.getReminderSettings()).notifications).toBe(false);
    expect(env.notifier.periodicRegistered).toBe(false);
  });

  it('affiche une seule fois le rappel dû, une fois l’heure venue', async () => {
    const env = await setup({ notifier: new FakeNotifier('granted') });
    const [first] = await sessionDates(env);
    const day = first as IsoDate;
    await env.uc.saveReminderSettings({ sessions: true, sessionTime: '18:30' });
    await env.uc.enableNotifications();

    // 17h00 : l'alarme est à 18h00, pas encore.
    env.clock.set(localInstant(day, 17).toISOString());
    expect(await env.uc.notifyDueReminders()).toBe(false);
    expect(env.notifier.shown).toHaveLength(0);
    expect(env.agenda.agenda?.items.some((i) => i.date === day)).toBe(true);

    env.clock.set(localInstant(day, 18, 5).toISOString());
    expect(await env.uc.notifyDueReminders()).toBe(true);
    expect(env.notifier.shown).toHaveLength(1);
    expect(env.notifier.shown[0]).toMatchObject({ title: 'Nutry', tag: NOTIFICATION_TAG });
    expect(env.notifier.shown[0]?.body).toContain('Séance prévue aujourd’hui');

    // Retour au premier plan : déjà notifié.
    expect(await env.uc.notifyDueReminders()).toBe(false);
    expect(env.notifier.shown).toHaveLength(1);
  });

  it('regroupe plusieurs rappels en une notification', async () => {
    const env = await setup({ notifier: new FakeNotifier('granted'), sport: false });
    await env.uc.saveReminderSettings({ mealPrep: true, shopping: true, shoppingDay: 2 });
    await planWithThaw(env, 3);
    await env.uc.enableNotifications();
    env.clock.set(localInstant('2026-11-25', 21).toISOString());
    expect(await env.uc.notifyDueReminders()).toBe(true);
    expect(env.notifier.shown[0]?.body).toMatch(/et 1 autre rappel du jour/);
    // Trois rappels : pluriel.
    await env.uc.saveReminderSettings({ sessions: true });
    expect(env.notifier.shown).toHaveLength(1);
  });

  it('pluriel quand plusieurs autres rappels sont dus', async () => {
    const env = await setup({ notifier: new FakeNotifier('granted') });
    const [first] = await sessionDates(env);
    const day = first as IsoDate;
    const index = dayOfWeek(day);
    // Séance, courses et préparation (le plat à décongeler est au menu le lendemain).
    await planWithThaw(env, index + 1);
    await env.uc.saveReminderSettings({
      ...ALL,
      shoppingDay: index as DayIndex,
      sessionTime: '08:00',
      shoppingTime: '08:00',
      prepTime: '08:00',
    });
    await env.uc.enableNotifications();
    env.clock.set(localInstant(day, 23).toISOString());
    expect(await env.uc.getTodayReminders()).toHaveLength(3);
    expect(await env.uc.notifyDueReminders()).toBe(true);
    expect(env.notifier.shown[0]?.body).toMatch(/et 2 autres rappels du jour/);
  });

  it('ne notifie pas si la notification n’a pas pu s’afficher, et réessaiera', async () => {
    const env = await setup({
      notifier: new FakeNotifier('granted', 'granted', true, true, false),
    });
    await env.uc.saveReminderSettings({ shopping: true, shoppingDay: 2 });
    await env.uc.enableNotifications();
    env.clock.set(localInstant('2026-11-25', 12).toISOString());
    expect(await env.uc.notifyDueReminders()).toBe(false);
    expect(env.agenda.notified.size).toBe(0);
  });

  it('rien sans autorisation du navigateur ou sans réglage', async () => {
    const env = await setup({ notifier: new FakeNotifier('granted') });
    await env.uc.saveReminderSettings({ shopping: true, shoppingDay: 2 });
    expect(await env.uc.notifyDueReminders()).toBe(false);
    env.notifier.state = 'denied';
    await env.uc.saveReminderSettings({});
    expect(await env.uc.notifyDueReminders()).toBe(false);
  });

  it('un changement de réglage remet l’agenda à jour, la désactivation l’efface', async () => {
    const env = await setup({ notifier: new FakeNotifier('granted'), sport: false });
    await env.uc.saveReminderSettings({ shopping: true, shoppingDay: 3 });
    await env.uc.enableNotifications();
    expect(env.agenda.agenda?.items.map((i) => i.kind)).toEqual(['shopping']);
    await env.uc.saveReminderSettings({ shoppingDay: 4, shoppingTime: '09:00' });
    expect(env.agenda.agenda?.items[0]).toMatchObject({
      date: '2026-11-27',
      notifyFromMinutes: 540,
    });
    const off = await env.uc.disableNotifications();
    expect(off.enabled).toBe(false);
    expect(env.agenda.agenda).toBeUndefined();
    expect(env.notifier.periodicRegistered).toBe(false);
  });

  it('un échec du magasin d’agenda ne dérange pas', async () => {
    const env = await setup({ notifier: new FakeNotifier('granted'), sport: false });
    const broken = createUseCases({
      ...env.ports,
      notifier: env.notifier,
      reminderAgenda: {
        save: () => Promise.reject(new Error('boom')),
        notifiedIds: () => Promise.reject(new Error('boom')),
        markNotified: () => Promise.reject(new Error('boom')),
        clear: () => Promise.reject(new Error('boom')),
      },
    });
    await broken.saveReminderSettings({ shopping: true });
    expect((await broken.enableNotifications()).enabled).toBe(true);
    expect(await broken.notifyDueReminders()).toBe(false);
    expect((await broken.disableNotifications()).enabled).toBe(false);
    await expect(broken.wipeAllData()).resolves.toEqual({ status: 'wiped' });
  });

  it('« Tout effacer » vide aussi l’agenda et l’abonnement', async () => {
    const env = await setup({ notifier: new FakeNotifier('granted'), sport: false });
    await env.uc.saveReminderSettings({ shopping: true });
    await env.uc.enableNotifications();
    expect(env.notifier.periodicRegistered).toBe(true);
    await env.uc.wipeAllData();
    expect(env.agenda.cleared).toBeGreaterThan(0);
    expect(env.notifier.periodicRegistered).toBe(false);
    expect((await env.uc.getSettings()).reminders).toBeUndefined();
  });

  it('un échec d’abonnement périodique ne bloque pas l’activation', async () => {
    const env = await setup({ sport: false });
    const notifier = new FakeNotifier('default');
    notifier.registerPeriodicSync = () => Promise.reject(new Error('non'));
    const uc = createUseCases({ ...env.ports, notifier, reminderAgenda: env.agenda });
    expect((await uc.enableNotifications()).enabled).toBe(true);
  });
});
