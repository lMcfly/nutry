/// <reference lib="dom" />
// Les callbacks de page.evaluate et les scripts d'initialisation s'exécutent dans le navigateur.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { carouselCenter, swipe } from './gestes';
import { completeOnboarding, dismissQuiz, expectRecipeOpen } from './helpers';

/**
 * Menu au téléphone : carrousel jour par jour à accroche native (une page = une journée, avec son
 * déjeuner et son dîner), aperçu du jour voisin, glissé au doigt, arrêt à lundi et à dimanche.
 */

/** Les repas de la journée affichée. */
const dayMeals = (page: Page) => page.getByTestId('meal');
/** Le premier repas de la journée affichée (le déjeuner). */
const activeMeal = (page: Page) => dayMeals(page).first();
/** Identifiant du premier repas affiché : « 2-dejeuner » (le chiffre est le jour, de 0 = lundi). */
const activeId = async (page: Page) => (await activeMeal(page).getAttribute('data-meal-id')) ?? '';
const activeDay = async (page: Page) => Number((await activeId(page)).split('-')[0]);
const selectedDay = (page: Page) =>
  page
    .getByRole('tablist', { name: 'Jours de la semaine' })
    .getByRole('tab')
    .evaluateAll((tabs) => tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true'));

async function openWeek(page: Page) {
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await expect(activeMeal(page)).toBeVisible();
}

test('le carrousel laisse voir le bord du jour suivant (environ 10 %)', async ({ page }) => {
  await openWeek(page);
  const viewport = page.viewportSize();
  const width = viewport?.width ?? 412;
  const current = await activeMeal(page).boundingBox();
  // Deux repas par journée, empilés.
  await expect(dayMeals(page)).toHaveCount(2);
  // Le jour suivant : l'aperçu le plus proche à droite (un repas précédent peut dépasser à gauche).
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

test('glisser au doigt passe au jour suivant puis revient, le bandeau suit', async ({ page }) => {
  await openWeek(page);
  const startDay = await activeDay(page);
  const dayBefore = await selectedDay(page);
  const from = await carouselCenter(page);

  // Un glissé = un jour, avec ses deux repas ; plus d'onglets Déjeuner / Dîner.
  await swipe(page, -from.width * 0.5, from);
  await expect.poll(() => activeDay(page)).toBe(startDay + 1);
  await expect.poll(() => selectedDay(page)).toBe(dayBefore + 1);
  await expect(dayMeals(page)).toHaveCount(2);
  await expect(page.getByRole('tab', { name: 'Dîner' })).toHaveCount(0);
  // Annonce pour les lecteurs d'écran : « Mardi 8 décembre ».
  await expect(
    page.locator('[aria-live="polite"]').filter({ hasText: /^\p{L}+ \d+ \p{L}+/u }),
  ).toHaveCount(1);

  // Un seul jour à la fois, même avec un grand glissé.
  await swipe(page, -from.width * 0.9, from);
  await expect.poll(() => activeDay(page)).toBe(startDay + 2);

  // Retour au doigt vers la droite.
  await swipe(page, from.width * 0.5, from);
  await expect.poll(() => activeDay(page)).toBe(startDay + 1);
  // Pas de scroll de page pendant tout cela.
  const scrolls = await page.evaluate(
    () => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight,
  );
  expect(scrolls).toBeLessThanOrEqual(1);
});

test('bornes : impossible de glisser avant lundi ou après dimanche, la journée rebondit', async ({
  page,
}) => {
  await openWeek(page);
  const days = page.getByRole('tablist', { name: 'Jours de la semaine' }).getByRole('tab');
  const carousel = page.getByTestId('meal-carousel');
  const from = await carouselCenter(page);

  // Lundi : on ne peut pas aller avant.
  await days.first().click();
  await expect.poll(() => activeDay(page)).toBe(0);
  await swipe(page, from.width * 0.6, from);
  await expect(carousel).toHaveAttribute('data-bump', 'start');
  await expect.poll(() => activeDay(page)).toBe(0);
  await expect.poll(() => selectedDay(page)).toBe(0);
  // Rien avant lundi : la journée reste entière à l'écran.
  const monday = await activeMeal(page).boundingBox();
  expect(monday?.x ?? -1).toBeGreaterThanOrEqual(0);
  await carousel.focus();
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => activeDay(page)).toBe(0);

  // Dimanche : on ne peut pas aller après, quelle que soit la force du glissé.
  await days.last().click();
  await expect.poll(() => activeDay(page)).toBe(6);
  await swipe(page, -from.width * 0.9, from);
  await expect(carousel).toHaveAttribute('data-bump', 'end');
  await expect.poll(() => activeDay(page)).toBe(6);
  await expect.poll(() => selectedDay(page)).toBe(6);
  await carousel.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => activeDay(page)).toBe(6);
  // Aucun aperçu d'un autre jour à droite : seule la journée précédente dépasse, à gauche.
  const width = page.viewportSize()?.width ?? 412;
  for (const peek of await page.getByTestId('meal-peek').all()) {
    const box = await peek.boundingBox();
    expect(box?.x ?? 0).toBeLessThan(width / 2);
  }
});

test('flèches du clavier, bandeau des jours et carrousel restent synchronisés', async ({
  page,
}) => {
  await openWeek(page);
  const start = await activeDay(page);
  await page.getByTestId('meal-carousel').focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => activeDay(page)).toBe(start + 1);
  await expect.poll(() => selectedDay(page)).toBe(start + 1);
  await page.keyboard.press('ArrowLeft');
  await expect.poll(() => activeDay(page)).toBe(start);
  // Toucher un jour du bandeau : le carrousel y va.
  const days = page.getByRole('tablist', { name: 'Jours de la semaine' }).getByRole('tab');
  await days.last().click();
  await expect.poll(() => activeDay(page)).toBe(6);
  await expect(activeMeal(page)).toBeInViewport();
});

test('toucher le jour qui dépasse l’amène au centre', async ({ page }) => {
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
    // On ouvre le dîner depuis sa vignette : le retour doit rouvrir ce jour, photo à sa place.
    const day = await activeDay(page);
    await expect(dayMeals(page)).toHaveCount(2);
    await dayMeals(page)
      .nth(1)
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
    expect(await activeDay(page)).toBe(day);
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
