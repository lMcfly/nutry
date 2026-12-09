/// <reference lib="dom" />
// Les scripts d'initialisation et les callbacks de page.evaluate s'exécutent dans le navigateur.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Finger } from './gestes';
import {
  completeOnboarding,
  dismissCelebration,
  dismissQuiz,
  expectRecipeOpen,
  seriousViolations,
} from './helpers';

/**
 * Mode cuisine : ouvrir depuis la fiche, naviguer (boutons, flèches, glissé, toucher), minuteurs
 * (horloge simulée), fin « Bon appétit ! » et note du plat. Recette de référence du catalogue :
 * quatre étapes, avec « 12 minutes », « 3 minutes » et « 2 à 3 minutes ».
 */
const RECIPE = 'poelee-pois-chiches-epinards-quinoa';

/** Faux écran allumé, vibration et son : on compte ce que l'app demande au navigateur. */
async function spyDevice(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w['__wake'] = { requests: 0, released: 0 };
    w['__vibrations'] = [] as unknown[];
    w['__chimes'] = 0;
    Object.defineProperty(navigator, 'wakeLock', {
      configurable: true,
      value: {
        request: () => {
          (w['__wake'] as { requests: number }).requests += 1;
          return Promise.resolve({
            released: false,
            release() {
              (w['__wake'] as { released: number }).released += 1;
              return Promise.resolve();
            },
            addEventListener() {},
            removeEventListener() {},
          });
        },
      },
    });
    Object.defineProperty(navigator, 'vibrate', {
      configurable: true,
      value: (pattern: unknown) => {
        (w['__vibrations'] as unknown[]).push(pattern);
        return true;
      },
    });
    class FakeAudio {
      state = 'running';
      currentTime = 0;
      destination = {};
      resume() {
        return Promise.resolve();
      }
      createGain() {
        return {
          gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect: () => ({}),
        };
      }
      createOscillator() {
        w['__chimes'] = (w['__chimes'] as number) + 1;
        return {
          type: '',
          frequency: { value: 0 },
          connect: () => ({ connect() {} }),
          start() {},
          stop() {},
        };
      }
    }
    w['AudioContext'] = FakeAudio;
  });
}

const device = (page: Page) =>
  page.evaluate(() => {
    const w = window as unknown as Record<string, unknown>;
    return {
      wake: w['__wake'] as { requests: number; released: number },
      vibrations: w['__vibrations'] as unknown[],
      chimes: w['__chimes'] as number,
    };
  });

test('mode cuisine : ouvrir, naviguer, lancer un minuteur, la fin et la note du plat', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await spyDevice(page);
  await page.clock.install();
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);

  // « Cuisiner » est le bouton principal de la fiche recette (celle d'un repas du menu).
  await page
    .getByTestId('meal')
    .first()
    .getByRole('link', { name: /^Voir la recette/ })
    .click();
  await expectRecipeOpen(page);
  const cook = page.getByRole('link', { name: 'Cuisiner' });
  await expect(cook).toBeVisible();
  await cook.click();
  await expect(page).toHaveURL(/#\/recette\/.+\/cuisiner$/);

  // Plein écran : pas de barre d'onglets, écran maintenu allumé.
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toHaveCount(0);
  const stepTitle = page.getByRole('heading', { level: 2, name: /^Étape 1 sur \d+$/ });
  await expect(stepTitle).toBeVisible();
  const count = Number(/sur (\d+)/.exec((await stepTitle.textContent()) ?? '')?.[1]);
  expect(count).toBeGreaterThan(1);
  await expect.poll(async () => (await device(page)).wake.requests).toBeGreaterThan(0);
  await expect(page.getByRole('progressbar')).toHaveAttribute(
    'aria-valuetext',
    `Étape 1 sur ${count}`,
  );

  // Navigation : bouton, flèche du clavier, glissé, toucher à droite et à gauche.
  await page.getByRole('button', { name: 'Étape suivante' }).click();
  await expect(page.getByRole('heading', { level: 2, name: `Étape 2 sur ${count}` })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('heading', { level: 2, name: `Étape 3 sur ${count}` })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByRole('heading', { level: 2, name: `Étape 2 sur ${count}` })).toBeVisible();
  const area = await page.getByTestId('cooking-step').boundingBox();
  if (!area) throw new Error('zone de l’étape introuvable');
  const mid = { x: area.x + area.width / 2, y: area.y + area.height / 2 };
  const finger = await Finger.down(page, mid.x + 80, mid.y);
  await finger.moveBy(-160);
  await finger.up();
  await expect(page.getByRole('heading', { level: 2, name: `Étape 3 sur ${count}` })).toBeVisible();
  await page.mouse.click(area.x + area.width * 0.12, area.y + area.height * 0.8);
  await expect(page.getByRole('heading', { level: 2, name: `Étape 2 sur ${count}` })).toBeVisible();
  await page.mouse.click(area.x + area.width * 0.88, area.y + area.height * 0.8);
  await expect(page.getByRole('heading', { level: 2, name: `Étape 3 sur ${count}` })).toBeVisible();

  // « Ingrédients » : la liste complète dans une feuille.
  await page.getByRole('button', { name: 'Ingrédients' }).click();
  const sheet = page.getByRole('dialog', { name: 'Ingrédients' });
  await expect(sheet.getByRole('listitem').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  // Fin : « Bon appétit ! » et la note du plat (réutilise le cas d'usage des avis).
  while (await page.getByRole('button', { name: 'Étape suivante' }).isVisible()) {
    await page.getByRole('button', { name: 'Étape suivante' }).click();
  }
  await page.getByRole('button', { name: 'J’ai fini' }).click();
  await expect(page.getByRole('heading', { name: 'Bon appétit !' })).toBeFocused();
  expect(await seriousViolations(page)).toEqual([]);
  await page.getByRole('button', { name: 'J’ai aimé' }).click();
  await expect(page.getByText('Merci, c’est dans tes favoris.')).toBeVisible();
  await dismissCelebration(page);
  await page.getByRole('link', { name: 'Retour à ma semaine' }).click();
  await expect(page.getByRole('heading', { name: 'Ma semaine', level: 1 })).toBeVisible();
  await expect.poll(async () => (await device(page)).wake.released).toBeGreaterThan(0);
});

test('minuteurs : plusieurs à la fois, ils survivent aux étapes, fin avec vibration, son et annonce', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await spyDevice(page);
  await page.clock.install();
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.goto(`./#/recette/${RECIPE}/cuisiner`);
  await expect(page.getByRole('heading', { level: 2, name: 'Étape 1 sur 4' })).toBeVisible();

  // La durée du texte est devenue un bouton ; la plage « 2 à 3 minutes » prend la borne haute.
  await page.getByRole('button', { name: 'Lancer 12 min' }).click();
  const strip = page.getByRole('region', { name: 'Minuteurs', exact: true });
  await expect(strip.getByTestId('cooking-timer')).toHaveCount(1);
  await expect(strip).toContainText('Étape 1 · 12 min');
  await expect(strip).toContainText('12:00');
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Lancer 3 min' }).click();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Lancer 2 à 3 min' }).click();
  // Ils restent là d'une étape à l'autre.
  await expect(strip.getByTestId('cooking-timer')).toHaveCount(3);
  await page.keyboard.press('ArrowRight');
  await expect(strip.getByTestId('cooking-timer')).toHaveCount(3);

  // L'horloge avance (comme après une mise en veille) : le décompte suit l'heure de fin.
  await page.clock.fastForward('01:00');
  await expect(strip.getByTestId('cooking-timer').first()).toContainText('11:00');

  // Fin des minuteurs de 3 min : bandeau « C'est prêt ! », vibration, son, annonce aria-live.
  await page.clock.fastForward('02:05');
  const ready = strip.locator('[data-done="true"]');
  await expect(ready).toHaveCount(2);
  await expect(ready.first()).toContainText('C’est prêt !');
  await expect(page.getByTestId('cooking-live')).toContainText('C’est prêt !');
  const after = await device(page);
  expect(after.vibrations.length).toBeGreaterThanOrEqual(1);
  expect(after.chimes).toBeGreaterThan(0);

  // +1 min relance un minuteur fini ; Arrêter le retire.
  await ready
    .first()
    .getByRole('button', { name: /^\+1 min/ })
    .click();
  await expect(strip.locator('[data-done="true"]')).toHaveCount(1);
  await strip
    .locator('[data-done="true"]')
    .getByRole('button', { name: /^Arrêter/ })
    .click();
  await expect(strip.getByTestId('cooking-timer')).toHaveCount(2);

  // Quitter avec des minuteurs en cours demande confirmation.
  await page.getByRole('button', { name: 'Quitter le mode cuisine' }).click();
  const confirm = page.getByRole('alertdialog', { name: 'Quitter la cuisine ?' });
  await expect(confirm).toBeVisible();
  // Horloge simulée : le contrôle de stabilité de Playwright (requestAnimationFrame) est faussé,
  // on déclenche donc le clic directement sur le bouton.
  await confirm.getByRole('button', { name: 'Rester' }).dispatchEvent('click');
  await expect(strip.getByTestId('cooking-timer')).toHaveCount(2);

  expect(await seriousViolations(page)).toEqual([]);
});

test.describe('ordinateur', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('l’étape au centre, ingrédients et minuteurs sur le côté, sans scroll de page', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.clock.install();
    await page.goto('./');
    await completeOnboarding(page);
    await dismissQuiz(page);
    await page.goto(`./#/recette/${RECIPE}/cuisiner`);
    await expect(page.getByRole('heading', { level: 2, name: 'Étape 1 sur 4' })).toBeVisible();
    await page.getByRole('button', { name: 'Lancer 12 min' }).click();

    const side = page.getByRole('complementary', { name: 'Ingrédients et minuteurs' });
    await expect(side.getByRole('region', { name: 'Minuteurs', exact: true })).toBeVisible();
    await expect(side.getByRole('listitem').first()).toBeVisible();
    // Pas de feuille « Ingrédients » : la liste est déjà à côté.
    await expect(page.getByRole('button', { name: 'Ingrédients' })).toHaveCount(0);
    const step = await page.getByTestId('cooking-step').boundingBox();
    const aside = await side.boundingBox();
    expect((step?.x ?? 0) + (step?.width ?? 0)).toBeLessThanOrEqual(aside?.x ?? 0);
    const overflow = await page.evaluate(
      () => (document.scrollingElement?.scrollHeight ?? 0) - window.innerHeight,
    );
    expect(overflow).toBeLessThanOrEqual(1);
    expect(await seriousViolations(page)).toEqual([]);
  });
});
