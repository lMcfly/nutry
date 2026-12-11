import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { swipe } from './gestes';
import { completeOnboarding, dismissQuiz, seriousViolations } from './helpers';

/**
 * Chez Nutry (ADR 0016) : l'onglet Moi devient l'appartement de Nutry, d'abord vu en plan
 * (toutes les pièces en cases), puis pièce par pièce.
 */
async function openHome(page: Page): Promise<void> {
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.getByRole('link', { name: 'Moi' }).click();
  await expect(page.getByRole('heading', { name: 'Chez Nutry', level: 1 })).toBeVisible();
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
}

/** Du plan, entrer dans une pièce ouverte. */
async function enter(page: Page, room: string): Promise<void> {
  await page.getByRole('button', { name: `${room}, entrer` }).click();
  await expect(page.getByTestId('home-room')).toBeVisible();
}

/** Écrit l'état de la maison dans IndexedDB (table `home`), puis recharge. */
async function setHome(page: Page, patch: Record<string, unknown>): Promise<void> {
  await page.evaluate(
    (changes) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('nutry');
        open.onerror = () => {
          reject(new Error('base introuvable'));
        };
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('home', 'readwrite');
          const store = tx.objectStore('home');
          const read = store.get('current');
          read.onsuccess = () => {
            const current = (read.result as { state?: Record<string, unknown> } | undefined)?.state;
            store.put({ id: 'current', state: { ...current, ...changes } });
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    patch,
  );
  await page.reload();
  await dismissQuiz(page);
}

/** Valide la mission bien-être du jour : 5 graines, plus 10 pour le succès « En mission ». */
/** Solde de graines affiché. */
async function seeds(page: Page): Promise<number> {
  return Number(await page.getByTestId('seeds').getAttribute('data-seeds'));
}

async function declareWellbeing(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Missions/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Missions' });
  await sheet
    .getByRole('button', { name: /^C’est fait/ })
    .last()
    .click();
  await expect(sheet.getByText('Bravo').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
}

test('le plan : toutes les pièces en cases ; une pièce fermée dit ce qu’il faut, sans y entrer', async ({
  page,
}) => {
  await openHome(page);
  const cells = page.getByRole('list', { name: 'Pièces de l’appartement' }).getByRole('button');
  await expect(cells).toHaveCount(6);
  await expect(page.getByRole('button', { name: 'Salon, entrer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Chambre, verrouillée, niveau 6' })).toBeVisible();
  // Nutry est dans sa pièce, en miniature.
  await expect(page.getByTestId('plan-nutry')).toBeVisible();
  // Graines, niveau et dock restent sur le plan.
  await expect(page.getByTestId('seeds')).toBeVisible();
  await expect(page.getByRole('group', { name: 'Actions de Chez Nutry' })).toBeVisible();

  await page.getByRole('button', { name: 'Cuisine, verrouillée, niveau 2' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: 'Cuisine : s’ouvre au niveau 2' }),
  ).toBeVisible();
  await expect(page.getByTestId('home-room')).toHaveCount(0);
  // Au clavier : Tab jusqu'à une case, Entrée pour entrer.
  await page.getByRole('button', { name: 'Salon, entrer' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('home-room')).toBeVisible();
});

test('plan → entrer → ressortir : bouton « Plan », retour, Échap ; glisser vers la pièce voisine', async ({
  page,
}) => {
  await openHome(page);
  // Niveau 3 : salon, cuisine et balcon ouverts.
  await setHome(page, { xp: 100 });
  await expect(page.getByRole('button', { name: 'Balcon, entrer' })).toBeVisible();
  await enter(page, 'Salon');
  await expect(page).toHaveURL(/piece=salon/);
  await expect(
    page.getByRole('button', { name: 'Ma semaine : l’équilibre des repas' }),
  ).toBeVisible();
  await page.getByRole('button', { name: /^Nutry/ }).click();
  await expect(page.getByTestId('home-room').getByRole('status')).not.toHaveText('');

  // Glisser vers la gauche : la cuisine, voisine ; le mini-plan suit.
  const box = await page.getByTestId('rooms').boundingBox();
  if (!box) throw new Error('pièces introuvables');
  await swipe(page, -box.width * 0.6, { x: box.x + box.width * 0.8, y: box.y + box.height * 0.45 });
  await expect(page.getByTestId('plan-button')).toHaveAccessibleName(/tu es dans : cuisine/);
  await expect(page).toHaveURL(/piece=cuisine/);

  // « Plan » ressort au plan.
  await page.getByTestId('plan-button').click();
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
  await expect(page.getByTestId('home-room')).toHaveCount(0);
  // Le retour du navigateur aussi.
  await enter(page, 'Balcon');
  await page.goBack();
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
  // Et Échap.
  await enter(page, 'Salon');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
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
  await expect(page.getByTestId('home-room')).toBeVisible();
  await page.getByRole('button', { name: /^Placer ici : l’étagère/ }).click();
  await expect(page.getByRole('button', { name: 'Cactus' })).toBeVisible();
  // 15 graines dépensées, 10 gagnées par le succès « Emménagement » (premier achat).
  await expect.poll(() => seeds(page)).toBe(before - 15 + 10);

  // Le placement survit au rechargement (Dexie) ; la pièce est dans l'adresse.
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
  report['plan'] = await seriousViolations(page);
  await enter(page, 'Salon');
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
  await page.getByTestId('plan-button').click();
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
  report['plan-sombre'] = await seriousViolations(page);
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

test('Noël (décembre, horloge simulée) : décor, missions, objets limités gardés pour toujours', async ({
  page,
}) => {
  await page.clock.install({ time: new Date('2026-12-15T15:00:00') });
  await openHome(page);
  // Pastille de l'édition, neige sur le toit du plan.
  const chip = page.getByTestId('event-chip');
  await expect(chip).toContainText('Noël');
  await expect(chip).toContainText('Encore 17 jours');
  await expect(page.getByTestId('plan-snow')).toBeAttached();
  // Dans le salon : guirlande, petit sapin, neige à la fenêtre, bonnet de Nutry.
  await enter(page, 'Salon');
  const room = page.getByTestId('home-room');
  await expect(room.getByTestId('festive-tree')).toBeAttached();
  await expect(room.getByTestId('festive-garland')).toBeAttached();
  await expect(room.getByTestId('festive-snow')).toBeAttached();
  await page.getByTestId('plan-button').click();

  // Feuille de l'édition : missions de saison, badge, réglages du décor.
  await chip.click();
  const sheet = page.getByRole('dialog', { name: 'Édition Noël' });
  await expect(sheet.getByText('Teste une recette de saison')).toBeVisible();
  await expect(sheet.getByText('Fais une séance de mobilité')).toBeVisible();
  await expect(sheet.getByText('Partage ta liste de courses')).toBeVisible();
  await expect(sheet.getByText(/Badge Noël 2026/)).toBeVisible();
  await sheet.getByRole('button', { name: 'C’est fait : Fais une séance de mobilité' }).click();
  await expect(sheet.getByText('Missions de saison · 1 sur 3')).toBeVisible();
  report(await seriousViolations(page));
  await sheet.getByRole('switch', { name: 'Décor de saison' }).click();
  await page.keyboard.press('Escape');
  await enter(page, 'Salon');
  await expect(page.getByTestId('festive-tree')).toHaveCount(0);
  await page.getByTestId('plan-button').click();

  // Boutique : étiquette « Édition Noël », achat d'un objet limité.
  await page.getByRole('button', { name: 'Boutique' }).click();
  const shop = page.getByRole('dialog', { name: 'Boutique' });
  await expect(shop.getByTestId('edition-noel')).toContainText('Édition Noël');
  await expect(shop.getByTestId('edition-noel')).toContainText('Encore 17 jours');
  await shop.getByRole('button', { name: /^Chocolat chaud, 15 graines/ }).click();
  await shop.getByRole('button', { name: 'Acheter : Chocolat chaud, 15 graines' }).click();
  await expect(shop.getByRole('button', { name: 'Placer : Chocolat chaud' })).toBeVisible();
  await page.keyboard.press('Escape');

  // En janvier : plus d'événement, le chocolat chaud reste à toi.
  await page.clock.setSystemTime(new Date('2027-01-05T15:00:00'));
  await page.reload();
  await dismissQuiz(page);
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
  await expect(page.getByTestId('event-chip')).toHaveCount(0);
  await page.getByRole('button', { name: 'Boutique' }).click();
  await shop.getByRole('button', { name: 'Édition Noël' }).click();
  await expect(shop.getByRole('button', { name: 'Chocolat chaud, à toi' })).toBeVisible();
  await expect(shop.getByRole('button', { name: 'Sapin de Noël, hors saison' })).toBeVisible();
});

/** Axe sur la feuille de l'édition : aucune violation sérieuse. */
function report(violations: unknown[]): void {
  console.log('Violations axe (Noël) :', JSON.stringify(violations));
  expect(violations).toEqual([]);
}
