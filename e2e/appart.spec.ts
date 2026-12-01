import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { swipe } from './gestes';
import { completeOnboarding, dismissQuiz, seriousViolations } from './helpers';

/** Chez Nutry (ADR 0016) : l'onglet Moi devient l'appartement de Nutry. */
async function openHome(page: Page): Promise<void> {
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.getByRole('link', { name: 'Moi' }).click();
  await expect(page.getByRole('heading', { name: 'Chez Nutry', level: 1 })).toBeVisible();
  await expect(page.getByTestId('home-room')).toBeVisible();
}

/** Valide la mission bien-être du jour : 5 graines, plus 10 pour le succès « En mission ». */
/** Solde de graines affiché. */
async function seeds(page: Page): Promise<number> {
  return Number(await page.getByTestId('seeds').getAttribute('data-seeds'));
}

async function declareWellbeing(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Missions/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Missions' });
  await sheet.getByRole('button', { name: /^C’est fait/ }).click();
  await expect(sheet.getByText('Bravo')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
}

test('l’appartement : objets de progrès, Nutry qui réagit, pièces verrouillées', async ({
  page,
}) => {
  await openHome(page);
  await expect(
    page.getByRole('button', { name: 'Ma semaine : l’équilibre des repas' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Nutry/ }).click();
  await expect(page.getByTestId('home-room').getByRole('status')).not.toHaveText('');
  await page.getByRole('button', { name: 'Ma série' }).click();
  await expect(page.getByRole('dialog', { name: 'Ma série' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /Cuisine, s’ouvre au niveau 2/ }).click();
  await expect(page.getByText(/au niveau 2/).first()).toBeVisible();
});

test('pièces : on glisse d’une pièce à l’autre ; le dock et les points sont nommés', async ({
  page,
}) => {
  await openHome(page);
  const dock = page.getByRole('group', { name: 'Actions de Chez Nutry' });
  for (const name of ['Boutique', /^Missions/, 'Succès', 'Personnaliser Nutry']) {
    await expect(dock.getByRole('button', { name })).toBeVisible();
  }
  const rooms = page.getByRole('group', { name: 'Pièces' });
  await expect(rooms.getByRole('button', { name: 'Salon' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  // Glissé vers la gauche sur la pièce : la cuisine (encore fermée) arrive, porte close.
  const box = await page.getByTestId('rooms').boundingBox();
  if (!box) throw new Error('pièces introuvables');
  await swipe(page, -box.width * 0.6, { x: box.x + box.width * 0.8, y: box.y + box.height * 0.45 });
  await expect(rooms.getByRole('button', { name: /^Cuisine/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText(/La cuisine s’ouvre au niveau 2/)).toBeVisible();
  await rooms.getByRole('button', { name: 'Salon' }).click();
  await expect(page.getByTestId('home-room')).toBeVisible();
});

test('mission déclarée, achat en boutique puis placement en touchant un emplacement', async ({
  page,
}) => {
  await openHome(page);
  const start = await seeds(page);
  await declareWellbeing(page);
  // Badge non modal de la célébration : graines et succès.
  await expect(page.getByTestId('home-news')).toContainText('graines');
  await expect.poll(() => seeds(page)).toBeGreaterThanOrEqual(start + 15);
  const before = await seeds(page);

  await page.getByRole('button', { name: 'Boutique' }).click();
  const shop = page.getByRole('dialog', { name: 'Boutique' });
  await shop.getByRole('button', { name: 'Plantes' }).click();
  await shop.getByRole('button', { name: /^Cactus, 15 graines/ }).click();
  await expect(shop.getByTestId('shop-preview')).toBeVisible();
  await shop.getByRole('button', { name: 'Acheter : Cactus, 15 graines' }).click();
  await shop.getByRole('button', { name: 'Placer : Cactus' }).click();
  await expect(shop).toBeHidden();
  await expect(page.getByText(/Où poser/)).toBeVisible();
  await page.getByRole('button', { name: /^Placer ici : l’étagère/ }).click();
  await expect(page.getByRole('button', { name: 'Cactus' })).toBeVisible();
  // 15 graines dépensées, 10 gagnées par le succès « Emménagement » (premier achat).
  await expect.poll(() => seeds(page)).toBe(before - 15 + 10);

  // Le placement survit au rechargement (Dexie).
  await page.reload();
  await dismissQuiz(page);
  await expect(page.getByRole('button', { name: 'Cactus' })).toBeVisible();

  await page.getByRole('button', { name: 'Succès' }).click();
  const trophies = page.getByRole('dialog', { name: 'Succès' });
  await expect(trophies.getByText(/Obtenu le/).first()).toBeVisible();
});

test('axe : appartement, boutique, missions et succès sans violation sérieuse (clair et sombre)', async ({
  page,
}) => {
  await openHome(page);
  const report: Record<string, unknown> = {};
  report['appart'] = await seriousViolations(page);
  for (const [action, dialog] of [
    ['Boutique', 'Boutique'],
    [/^Missions/, 'Missions'],
    ['Succès', 'Succès'],
    ['Personnaliser Nutry', 'Personnaliser Nutry'],
  ] as const) {
    await page.getByRole('button', { name: action }).click();
    await expect(page.getByRole('dialog', { name: dialog })).toBeVisible();
    report[dialog] = await seriousViolations(page);
    await page.keyboard.press('Escape');
  }
  await page.emulateMedia({ colorScheme: 'dark' });
  report['appart-sombre'] = await seriousViolations(page);
  console.log('Violations axe (Chez Nutry) :', JSON.stringify(report));
  for (const violations of Object.values(report)) expect(violations).toEqual([]);
});

test('désactiver la gamification ramène une page Moi sobre, réactivable', async ({ page }) => {
  await openHome(page);
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page
    .getByRole('dialog', { name: 'Réglages' })
    .getByRole('button', { name: 'Apparence et suivi' })
    .click();
  const sheet = page.getByRole('dialog', { name: 'Apparence et suivi' });
  await sheet.getByRole('switch', { name: /Chez Nutry/ }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Moi', level: 1 })).toBeVisible();
  await expect(page.getByTestId('home-room')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Favoris/ })).toBeVisible();
  await page.reload();
  await dismissQuiz(page);
  await expect(page.getByRole('heading', { name: 'Moi', level: 1 })).toBeVisible();

  await page.getByRole('button', { name: 'Réglages' }).click();
  await page
    .getByRole('dialog', { name: 'Réglages' })
    .getByRole('button', { name: 'Apparence et suivi' })
    .click();
  await page
    .getByRole('dialog', { name: 'Apparence et suivi' })
    .getByRole('switch', { name: /Chez Nutry/ })
    .click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('heading', { name: 'Chez Nutry', level: 1 })).toBeVisible();
});
