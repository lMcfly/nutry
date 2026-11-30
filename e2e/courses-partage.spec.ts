/// <reference lib="dom" />
// Les scripts d'initialisation et page.evaluate s'exécutent dans le navigateur : types DOM requis.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { completeOnboarding, dismissCelebration, dismissQuiz } from './helpers';

/** Partage de la liste de courses : rien ne part sans appui, texte clair, repli presse-papiers. */

interface Spies {
  shared: { text?: string }[];
  copied: string[];
}
const spies = (page: Page) =>
  page.evaluate(() => (window as unknown as { __spies: Spies }).__spies);

/** Simule `navigator.share` et/ou le presse-papiers, en gardant la trace des appels. */
async function stubSharing(page: Page, options: { share: boolean }) {
  await page.addInitScript((withShare) => {
    const state: Spies = { shared: [], copied: [] };
    (window as unknown as { __spies: Spies }).__spies = state;
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: withShare
        ? (data: { text?: string }) => {
            state.shared.push(data);
            return Promise.resolve();
          }
        : undefined,
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        writeText: (text: string) => {
          state.copied.push(text);
          return Promise.resolve();
        },
      },
    });
  }, options.share);
}

async function openShareSheet(page: Page) {
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.getByRole('link', { name: 'Courses' }).click();
  await expect(page.getByRole('heading', { name: 'Mes courses', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Partager', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Partager ma liste' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByTestId('share-preview')).toContainText('Courses Nutry — semaine du');
  return sheet;
}

test('Partager : aperçu lisible, puis feuille de partage du système seulement sur appui', async ({
  page,
}) => {
  await stubSharing(page, { share: true });
  const sheet = await openShareSheet(page);
  const preview = (await sheet.getByTestId('share-preview').textContent()) ?? '';

  // Titre avec la semaine, rayons avec pictogramme, lignes à tirets avec quantités.
  expect(preview).toMatch(/^Courses Nutry — semaine du \d{1,2}(er)? \p{L}+\n\n/u);
  expect(preview).toMatch(/\n🥕 Fruits et légumes\n- /);
  expect(preview).toMatch(/^- .*\d/m);
  // Rien n'est parti tant qu'on n'a pas appuyé.
  expect(await spies(page)).toEqual({ shared: [], copied: [] });
  await expect(sheet.getByRole('link', { name: 'Par SMS' })).toHaveCount(0);

  await sheet.getByRole('button', { name: 'Partager', exact: true }).click();
  await expect.poll(async () => (await spies(page)).shared.length).toBe(1);
  expect((await spies(page)).shared[0]?.text).toBe(preview);
  expect((await spies(page)).copied).toEqual([]);
});

test('Partager : les articles déjà pris sont laissés de côté, ou gardés avec ✓', async ({
  page,
}) => {
  await stubSharing(page, { share: true });
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.getByRole('link', { name: 'Courses' }).click();
  const box = page.getByTestId('shopping-list').getByRole('checkbox').first();
  const taken = (await box.getAttribute('aria-label')) ?? '';
  await box.click();
  // Premier geste : Nutry gagne une feuille, qu'on referme.
  await dismissCelebration(page);
  await page.getByRole('button', { name: 'Partager', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Partager ma liste' });
  const preview = sheet.getByTestId('share-preview');
  await expect(preview).toContainText('Courses Nutry');
  await expect(preview).not.toContainText('✓');
  await sheet.getByText('Le garder, avec ✓').click();
  await expect(preview).toContainText('✓');
  const first = taken.split(',')[0]?.toLowerCase() ?? '';
  expect(((await preview.textContent()) ?? '').toLowerCase()).toContain(
    first.split(' ').pop() ?? '',
  );
});

test('sans feuille de partage : copie avec « Liste copiée » et propose SMS et courriel', async ({
  page,
}) => {
  await stubSharing(page, { share: false });
  const sheet = await openShareSheet(page);
  const preview = (await sheet.getByTestId('share-preview').textContent()) ?? '';
  expect((await spies(page)).copied).toEqual([]);

  const sms = sheet.getByRole('link', { name: 'Par SMS' });
  const mail = sheet.getByRole('link', { name: 'Par courriel' });
  expect(decodeURIComponent((await sms.getAttribute('href')) ?? '')).toBe(`sms:?&body=${preview}`);
  expect(await mail.getAttribute('href')).toMatch(/^mailto:\?subject=Courses%20Nutry/);

  await sheet.getByRole('button', { name: 'Copier la liste' }).click();
  await expect(page.getByText('Liste copiée')).toBeVisible();
  expect((await spies(page)).copied).toEqual([preview]);
  await expect(sheet).toBeHidden();
});
