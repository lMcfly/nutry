/// <reference lib="dom" />
// Les callbacks de page.evaluate et le script d'initialisation s'exécutent dans le navigateur.
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import {
  completeOnboarding,
  completeSportOnboarding,
  dismissQuiz,
  seriousViolations,
} from './helpers';

/**
 * Rappels sans serveur (ADR 0017) : réglages, fichier .ics (contenu vérifié), bandeau du jour et
 * notification à l'ouverture. L'horloge est figée au mercredi 9 décembre 2026, midi (heure de
 * l'appareil) : « aujourd'hui » est connu, sans dépendre de la date de lancement des tests.
 */
const TODAY = new Date(2026, 11, 9, 12, 0);

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(TODAY);
});

async function openReminders(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Moi' }).click();
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Rappels : agenda et notifications' }).click();
  await expect(page.getByRole('dialog', { name: 'Rappels' })).toBeVisible();
}

async function closeReminders(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Rappels' })).toBeHidden();
}

/** Lignes logiques d'un fichier iCalendar (dépliées), après contrôle des fins de ligne. */
function unfold(ics: string): string[] {
  expect(ics.endsWith('\r\n'), 'fichier terminé par CRLF').toBe(true);
  expect(ics.replace(/\r\n/g, ''), 'aucun saut de ligne isolé').not.toMatch(/[\r\n]/);
  const lines: string[] = [];
  for (const line of ics.slice(0, -2).split('\r\n')) {
    expect(Buffer.byteLength(line, 'utf8'), `ligne trop longue : ${line}`).toBeLessThanOrEqual(75);
    if (line.startsWith(' ') && lines.length > 0) {
      lines[lines.length - 1] = `${lines[lines.length - 1] ?? ''}${line.slice(1)}`;
    } else lines.push(line);
  }
  return lines;
}

test('rappels : réglages, fichier agenda, bandeau du jour', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);

  // Réglages : tout est désactivé tant qu'on ne l'a pas choisi.
  await openReminders(page);
  const dialog = page.getByRole('dialog', { name: 'Rappels' });
  for (const name of ['Séances de sport', 'Préparer les repas', 'Courses']) {
    await expect(dialog.getByRole('switch', { name })).not.toBeChecked();
  }
  await expect(dialog.getByText(/Sur iPhone, ajoute les rappels à ton agenda/)).toBeVisible();

  // Sans rien d'activé : message doux, aucun fichier.
  await dialog.getByRole('button', { name: 'Ajouter à mon agenda' }).click();
  await expect(dialog.getByText(/Aucun rappel à ajouter pour l’instant/)).toBeVisible();

  // Active les trois types, à des heures choisies ; courses le jour même.
  await dialog.getByRole('switch', { name: 'Séances de sport' }).check();
  await dialog.getByLabel('Heure de la séance').fill('07:30');
  await dialog.getByRole('switch', { name: 'Préparer les repas' }).check();
  await dialog.getByRole('switch', { name: 'Courses' }).check();
  await dialog.getByLabel('Jour des courses').selectOption({ label: 'mercredi' });
  await expect(dialog.getByLabel('Jour des courses')).toHaveValue('2');

  // Le fichier .ics : téléchargement local, contenu vérifié.
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    dialog.getByRole('button', { name: 'Ajouter à mon agenda' }).click(),
  ]);
  expect(download.suggestedFilename()).toBe('nutry-rappels.ics');
  const filePath = await download.path();
  const ics = readFileSync(filePath, 'utf8');
  const lines = unfold(ics);
  expect(lines.slice(0, 5)).toEqual([
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Nutry//Rappels//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]);
  expect(lines.at(-1)).toBe('END:VCALENDAR');
  const events = lines.filter((l) => l === 'BEGIN:VEVENT').length;
  expect(events).toBeGreaterThanOrEqual(2);
  expect(lines.filter((l) => l === 'END:VEVENT')).toHaveLength(events);
  // Courses le jour choisi, à l'heure par défaut, alarme à l'heure.
  expect(lines).toContain('SUMMARY:Nutry : les courses');
  expect(lines).toContain('DTSTART:20261209T100000');
  // Séances à l'heure choisie, alarme 30 minutes avant.
  const sessions = lines.filter((l) => l.startsWith('SUMMARY:Séance Nutry'));
  expect(sessions.length).toBeGreaterThanOrEqual(1);
  expect(lines.filter((l) => /^DTSTART:\d{8}T073000$/.test(l)).length).toBe(sessions.length);
  expect(lines.filter((l) => l === 'TRIGGER:-PT30M')).toHaveLength(sessions.length);
  expect(lines.filter((l) => l.startsWith('DTSTAMP:2026')).length).toBe(events);
  // UID stables, sans doublon, aucune donnée personnelle.
  const uids = lines.filter((l) => l.startsWith('UID:'));
  expect(new Set(uids).size).toBe(uids.length);
  expect(uids.every((u) => u.endsWith('@nutry.local'))).toBe(true);
  expect(await seriousViolations(page)).toEqual([]);

  // Les réglages persistent (rechargement de la page).
  await closeReminders(page);
  await page.reload();
  await openReminders(page);
  await expect(page.getByRole('switch', { name: 'Séances de sport' })).toBeChecked();
  await expect(page.getByLabel('Heure de la séance')).toHaveValue('07:30');
  await expect(page.getByLabel('Jour des courses')).toHaveValue('2');
  await closeReminders(page);

  // Bandeau du jour dans l'onglet concerné, masquable pour la journée.
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  const banner = page.getByTestId('reminder-banner');
  await expect(banner).toContainText('C’est le jour des courses');
  await banner.getByRole('button', { name: 'Masquer ce rappel pour aujourd’hui' }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId('meal').first()).toBeVisible();
  await expect(page.getByTestId('reminder-banner')).toHaveCount(0);

  // Séance prévue aujourd'hui (d'après le fichier) : bandeau dans l'onglet Sport.
  const sessionToday = lines.some((l) => l === 'DTSTART:20261209T073000');
  await page.getByRole('link', { name: 'Sport' }).click();
  await expect(page.getByRole('heading', { name: 'Sport', level: 1 })).toBeVisible();
  if (sessionToday) {
    await expect(page.getByTestId('reminder-banner')).toContainText('Séance prévue aujourd’hui');
  } else {
    await expect(page.getByTestId('reminder-banner')).toHaveCount(0);
  }
});

test('notifications : demandées sur un clic, affichées une fois à l’ouverture', async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  await context.grantPermissions(['notifications']);
  // Le Chromium headless de la CI peut refuser les notifications malgré l'autorisation : on saute.
  await page.goto('./');
  const supported = await page.evaluate(
    () => 'Notification' in window && Notification.permission === 'granted',
  );
  test.skip(!supported, 'notifications indisponibles dans ce navigateur');
  // Journal des notifications affichées par le service worker (survit au rechargement).
  await page.addInitScript(() => {
    type Show = (
      this: ServiceWorkerRegistration,
      title: string,
      options?: NotificationOptions,
    ) => Promise<void>;
    const original = Object.getOwnPropertyDescriptor(
      ServiceWorkerRegistration.prototype,
      'showNotification',
    )?.value as Show;
    ServiceWorkerRegistration.prototype.showNotification = function (title, options) {
      const shown = JSON.parse(sessionStorage.getItem('e2e-shown') ?? '[]') as unknown[];
      shown.push({ title, body: options?.body ?? '' });
      sessionStorage.setItem('e2e-shown', JSON.stringify(shown));
      return original.call(this, title, options);
    };
  });
  const shown = () =>
    page.evaluate(
      () => JSON.parse(sessionStorage.getItem('e2e-shown') ?? '[]') as { body: string }[],
    );

  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.evaluate(() => navigator.serviceWorker.ready);

  await openReminders(page);
  const dialog = page.getByRole('dialog', { name: 'Rappels' });
  // Rien n'est demandé tant qu'on n'a pas cliqué.
  expect(await page.evaluate(() => Notification.permission)).toBe('granted');
  await expect(dialog.getByTestId('notification-guidance')).toContainText('Facultatif');
  await dialog.getByRole('switch', { name: 'Courses' }).check();
  await dialog.getByLabel('Jour des courses').selectOption({ label: 'mercredi' });
  await dialog.getByLabel('Heure du rappel').fill('00:05');
  await dialog.getByRole('button', { name: 'Activer les notifications' }).click();
  await expect(dialog.getByRole('button', { name: 'Désactiver les notifications' })).toBeVisible();
  // Honnête sur l'appareil : au premier plan seulement, l'agenda reste le plus fiable.
  await expect(dialog.getByTestId('notification-guidance')).toContainText('quand tu ouvres Nutry');
  await expect(dialog.getByTestId('notification-guidance')).toContainText('agenda');
  await closeReminders(page);

  // À la réouverture de l'app, le rappel dû s'affiche une seule fois dans la journée.
  await page.reload();
  await expect.poll(async () => (await shown()).length).toBe(1);
  expect((await shown())[0]?.body).toContain('jour des courses');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForTimeout(800);
  expect(await shown()).toHaveLength(1);

  // Couper les notifications.
  await openReminders(page);
  await page.getByRole('button', { name: 'Désactiver les notifications' }).click();
  await expect(page.getByRole('button', { name: 'Activer les notifications' })).toBeVisible();
});
