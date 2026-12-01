/// <reference lib="dom" />
// Les callbacks de page.evaluate et les scripts d'initialisation s'exécutent dans le navigateur.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { carouselCenter, swipe } from './gestes';
import { completeOnboarding, dismissQuiz, expectRecipeOpen } from './helpers';

/** Menu au téléphone : carrousel des repas à accroche native, aperçu des voisines, glissé au doigt. */

const activeMeal = (page: Page) => page.getByTestId('meal');
const activeId = async (page: Page) => (await activeMeal(page).getAttribute('data-meal-id')) ?? '';

async function openWeek(page: Page) {
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await expect(activeMeal(page)).toBeVisible();
}

test('le carrousel laisse voir le bord du repas suivant (environ 10 %)', async ({ page }) => {
  await openWeek(page);
  const viewport = page.viewportSize();
  const width = viewport?.width ?? 412;
  const current = await activeMeal(page).boundingBox();
  // Le repas suivant : l'aperçu le plus proche à droite (un repas précédent peut dépasser à gauche).
  const peeks = await Promise.all(
    (await page.getByTestId('meal-peek').all()).map((peek) => peek.boundingBox()),
  );
  const next =
    peeks
      .filter((box) => box !== null && box.x > (current?.x ?? 0))
      .sort((a, b) => (a?.x ?? 0) - (b?.x ?? 0))[0] ?? null;
  expect(next).not.toBeNull();
  // Le début du repas suivant est dans l'écran : on voit environ 8 à 12 % de sa carte.
  const visible = (width - (next?.x ?? width)) / width;
  expect(visible, `part visible de la carte suivante : ${visible}`).toBeGreaterThan(0.05);
  expect(visible).toBeLessThan(0.15);
  // La carte du centre est entière dans l'écran.
  expect(current?.x ?? -1).toBeGreaterThanOrEqual(0);
  expect((current?.x ?? 0) + (current?.width ?? 0)).toBeLessThanOrEqual(width);
  // Les cartes voisines ne sont ni lues ni focalisables.
  await expect(
    page.getByTestId('meal-peek').first().locator('xpath=ancestor::*[@inert]'),
  ).toHaveCount(1);
});

test('glisser au doigt passe au repas suivant puis revient, jour et onglet suivent', async ({
  page,
}) => {
  await openWeek(page);
  const start = await activeId(page);
  const dayTabs = page.getByRole('tablist', { name: 'Jours de la semaine' }).getByRole('tab');
  const dayBefore = await dayTabs.evaluateAll((tabs) =>
    tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true'),
  );
  const from = await carouselCenter(page);

  await swipe(page, -from.width * 0.5, from);
  await expect.poll(() => activeId(page)).not.toBe(start);
  const second = await activeId(page);
  // Le déjeuner passe au dîner du même jour : l'onglet repas suit le glissé.
  await expect(page.getByRole('tab', { name: 'Dîner' })).toHaveAttribute('aria-selected', 'true');
  // Annonce pour les lecteurs d'écran : « Dîner, mardi ».
  await expect(
    page.locator('[aria-live="polite"]').filter({ hasText: /^Dîner, \p{L}+$/u }),
  ).toHaveCount(1);

  // Encore une carte : on passe au jour suivant, le bandeau des jours suit.
  await swipe(page, -from.width * 0.5, from);
  await expect.poll(() => activeId(page)).not.toBe(second);
  const dayAfter = await dayTabs.evaluateAll((tabs) =>
    tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true'),
  );
  expect(dayAfter).toBe(dayBefore + 1);
  await expect(page.getByRole('tab', { name: 'Déjeuner' })).toHaveAttribute(
    'aria-selected',
    'true',
  );

  // Retour au doigt vers la droite.
  await swipe(page, from.width * 0.5, from);
  await expect.poll(() => activeId(page)).toBe(second);
  // Pas de scroll de page pendant tout cela.
  const scrolls = await page.evaluate(
    () => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight,
  );
  expect(scrolls).toBeLessThanOrEqual(1);
});

test('flèches du clavier, onglets et jours déplacent le carrousel', async ({ page }) => {
  await openWeek(page);
  const start = await activeId(page);
  await page.getByTestId('meal-carousel').focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => activeId(page)).not.toBe(start);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => activeId(page)).toBe(start);
  // Un jour plus loin : la carte centrale change, la piste suit sans saut de page.
  const days = page.getByRole('tablist', { name: 'Jours de la semaine' }).getByRole('tab');
  await days.last().click();
  await expect.poll(() => activeId(page)).toMatch(/^6-/);
  await expect(activeMeal(page)).toBeInViewport();
});

test('toucher la carte qui dépasse l’amène au centre', async ({ page }) => {
  await openWeek(page);
  const start = await activeId(page);
  // La carte elle-même est inerte : on touche son emplacement dans la piste.
  await page
    .locator('[data-active="false"]')
    .first()
    .click({ position: { x: 4, y: 40 } });
  await expect.poll(() => activeId(page)).not.toBe(start);
});

/** Compte les transitions et le nom de transition posé au départ (script d'initialisation). */
async function spyViewTransitions(page: Page) {
  await page.addInitScript(() => {
    const spy = { calls: 0, named: [] as number[], ready: 0, skipped: 0 };
    (window as unknown as { __vt: typeof spy }).__vt = spy;
    const original = document.startViewTransition.bind(document);
    document.startViewTransition = (callback) => {
      spy.calls += 1;
      spy.named.push(document.querySelectorAll('.vt-photo').length);
      const transition = original(callback);
      transition.ready.then(
        () => (spy.ready += 1),
        () => (spy.skipped += 1),
      );
      return transition;
    };
  });
}
const vt = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          __vt: { calls: number; named: number[]; ready: number; skipped: number };
        }
      ).__vt,
  );

test.describe('transition partagée vers la recette', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('la photo voyage vers la fiche et revient, sans doublon de nom', async ({ page }) => {
    await spyViewTransitions(page);
    await openWeek(page);
    // On regarde le dîner : le retour doit rouvrir ce repas, pas celui d'aujourd'hui.
    await page.getByRole('tab', { name: 'Dîner' }).click();
    const meal = await activeId(page);

    await activeMeal(page)
      .getByRole('link', { name: /^Voir la recette/ })
      .click();
    await expectRecipeOpen(page);
    await expect(page).toHaveURL(/#\/recette\//);
    await expect.poll(async () => (await vt(page)).ready).toBe(1);
    const aller = await vt(page);
    expect(aller.calls).toBe(1);
    // Une seule photo nommée au départ ; la transition n'a pas été sautée (pas de nom en double).
    expect(aller.named).toEqual([1]);
    expect(aller.skipped).toBe(0);
    await expect(page.locator('.vt-photo')).toHaveCount(0);

    await page.getByRole('link', { name: 'Retour : Ma semaine' }).click();
    await expect(activeMeal(page)).toBeVisible();
    await expect.poll(async () => (await vt(page)).ready).toBe(2);
    expect((await vt(page)).skipped).toBe(0);
    expect(await activeId(page)).toBe(meal);
    await expect(page.getByRole('tab', { name: 'Dîner' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('.vt-photo')).toHaveCount(0);
  });
});

test.describe('sans animation (mouvement réduit)', () => {
  test('la recette s’ouvre et se ferme sans View Transition', async ({ page }) => {
    await spyViewTransitions(page);
    await openWeek(page);
    await activeMeal(page)
      .getByRole('link', { name: /^Voir la recette/ })
      .click();
    await expectRecipeOpen(page);
    await page.getByRole('link', { name: 'Retour : Ma semaine' }).click();
    await expect(activeMeal(page)).toBeVisible();
    expect((await vt(page)).calls).toBe(0);
  });
});

test('sans API View Transitions : la navigation fonctionne quand même', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(document, 'startViewTransition', { value: undefined });
  });
  await openWeek(page);
  await activeMeal(page)
    .getByRole('link', { name: /^Voir la recette/ })
    .click();
  await expectRecipeOpen(page);
  await page.getByRole('link', { name: 'Retour : Ma semaine' }).click();
  await expect(activeMeal(page)).toBeVisible();
});
