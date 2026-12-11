/// <reference lib="dom" />
// Les callbacks de page.evaluate s’exécutent dans le navigateur : types DOM requis.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Finger, carouselCenter } from './gestes';
import {
  completeOnboarding,
  completeSportOnboarding,
  dismissQuiz,
  expectRecipeOpen,
  openSportSession,
  pickSportDay,
  setActivitySedentary,
  showRecipeSection,
  showSportSpace,
  toFirstExercise,
} from './helpers';

/**
 * Règle de mise en page : chaque écran principal tient dans la hauteur de l'écran, sans
 * défilement de la page (seules les listes défilent, à l'intérieur de leur carte).
 * Mesuré du petit téléphone à l'ordinateur : 360 × 640, iPhone SE et 15, Pixel 7, iPad en
 * portrait et en paysage, 1440 × 900. Aucun débordement, rien de coupé, barre d'onglets (ou rail
 * latéral sur grand écran) toujours visible.
 */
const VIEWPORTS = [
  { name: '360 × 640', size: { width: 360, height: 640 }, rail: false },
  { name: 'iPhone SE (375 × 667)', size: { width: 375, height: 667 }, rail: false },
  { name: 'iPhone 15 (393 × 852)', size: { width: 393, height: 852 }, rail: false },
  { name: 'Pixel 7', size: undefined, rail: false },
  { name: 'iPad portrait (820 × 1180)', size: { width: 820, height: 1180 }, rail: true },
  { name: 'iPad paysage (1180 × 820)', size: { width: 1180, height: 820 }, rail: true },
  { name: 'ordinateur (1440 × 900)', size: { width: 1440, height: 900 }, rail: true },
] as const;

interface Fit {
  readonly scrollHeight: number;
  readonly innerHeight: number;
  /** Débordement du contenu de `<main>` (contenu coupé ou poussé hors de sa zone). */
  readonly mainOverflow: number;
  /** Bas de la barre d'onglets : doit rester dans l'écran. */
  readonly tabBarBottom: number;
  /** Navigation entièrement dans la fenêtre. */
  readonly navInside: boolean;
  /** Débordement horizontal de la page ou de `<main>`. */
  readonly overflowX: number;
  /** Hauteur libre sous le contenu de `<main>` (marge de sécurité des polices). */
  readonly spare: number;
}

async function measure(page: Page): Promise<Fit> {
  // Les animations d'entrée (glissement de la carte) décalent un instant le contenu : on les laisse finir.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        // Une animation annulée (élément retiré) rejette sa promesse : sans importance ici.
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  return page.evaluate(() => {
    const main = document.querySelector('main');
    const tabBar = document.querySelector('nav[aria-label="Navigation principale"]');
    // Le pied de page collé en bas (`margin-top: auto`) fausserait la mesure de la réserve.
    document.querySelectorAll<HTMLElement>('[role="note"]').forEach((el) => {
      el.style.marginTop = '0';
    });
    const mainRect = main?.getBoundingClientRect();
    let lowest = 0;
    // Seules les feuilles de l'arbre comptent : les conteneurs s'étirent jusqu'en bas.
    main?.querySelectorAll('*').forEach((el) => {
      // Une illustration compte comme un tout : ses tracés (découpés par le cadre) n'en sortent pas.
      if (el.parentElement?.closest('svg')) return;
      if (el.childElementCount > 0 && el.tagName.toLowerCase() !== 'svg') return;
      const r = el.getBoundingClientRect();
      if (r.height > 0 && r.width > 0) lowest = Math.max(lowest, r.bottom);
    });
    const navRect = tabBar?.getBoundingClientRect();
    return {
      scrollHeight: document.scrollingElement?.scrollHeight ?? 0,
      innerHeight: window.innerHeight,
      mainOverflow: main ? main.scrollHeight - main.clientHeight : 0,
      tabBarBottom: navRect ? navRect.bottom : 0,
      // Pas de navigation pendant l'accueil : rien à vérifier.
      navInside:
        !navRect ||
        (navRect.width > 0 &&
          navRect.left >= -1 &&
          navRect.right <= window.innerWidth + 1 &&
          navRect.top >= -1 &&
          navRect.bottom <= window.innerHeight + 1),
      overflowX: Math.max(
        (document.scrollingElement?.scrollWidth ?? 0) - window.innerWidth,
        main ? main.scrollWidth - main.clientWidth : 0,
      ),
      spare: mainRect ? Math.round(mainRect.bottom - lowest) : 0,
    };
  });
}

async function expectFits(page: Page, label: string): Promise<Fit> {
  const fit = await measure(page);
  const where = `${label} : ${JSON.stringify(fit)}`;
  expect(fit.scrollHeight, `défilement de la page, ${where}`).toBeLessThanOrEqual(
    fit.innerHeight + 1,
  );
  expect(fit.mainOverflow, `contenu qui déborde de la coque, ${where}`).toBeLessThanOrEqual(1);
  expect(fit.tabBarBottom, `barre d'onglets, ${where}`).toBeLessThanOrEqual(fit.innerHeight + 1);
  expect(fit.navInside, `navigation hors de la fenêtre, ${where}`).toBe(true);
  expect(fit.overflowX, `débordement horizontal, ${where}`).toBeLessThanOrEqual(1);
  return fit;
}

for (const viewport of VIEWPORTS) {
  test.describe(viewport.name, () => {
    if (viewport.size) test.use({ viewport: viewport.size });

    test('Semaine, Courses, Moi et Recette tiennent sans scroll de page', async ({ page }) => {
      await page.goto('./');
      await expectFits(page, 'onboarding, étape 1');
      await completeOnboarding(page);

      // Semaine : les repas du jour, puis chaque jour du bandeau (illustration et titres variés).
      await expect(page.getByTestId('meal').first()).toBeVisible();
      await expectFits(page, 'Semaine');
      const days = page.getByRole('tablist', { name: 'Jours de la semaine' }).getByRole('tab');
      for (let i = 0; i < (await days.count()); i += 1) {
        await days.nth(i).click();
        await expect(days.nth(i)).toHaveAttribute('aria-selected', 'true');
        await expectFits(page, `Semaine, jour ${i + 1}`);
      }
      // Téléphone : un jour par page (déjeuner et dîner empilés) ; tablette et ordinateur : les
      // repas du jour sont côte à côte. Dans les deux cas, tout est visible sans onglet.
      await expect(page.getByTestId('meal')).toHaveCount(2);
      for (const meal of await page.getByTestId('meal').all()) {
        await expectReachable(meal.getByRole('button', { name: 'J’ai aimé' }));
        await expectReachable(meal.getByRole('button', { name: /^Remplacer/ }));
      }
      if (!viewport.rail) {
        // Carrousel : le jour voisin dépasse sans créer de débordement, au repos comme en glissé.
        const from = await carouselCenter(page);
        const finger = await Finger.down(page, from.x, from.y);
        await finger.moveBy(-from.width * 0.25);
        await expectFits(page, 'Semaine, carrousel en milieu de glissé');
        await finger.up();
        await expect(page.getByTestId('meal')).toHaveCount(2);
        await expectFits(page, 'Semaine, après un glissé');
      } else {
        await expect(page.getByTestId('meal-carousel')).toHaveCount(0);
      }

      await page.getByRole('link', { name: 'Courses' }).click();
      await expect(page.getByRole('heading', { name: 'Mes courses', level: 1 })).toBeVisible();
      await expectFits(page, 'Courses');
      const rayons = page.getByRole('region', { name: 'Aller au rayon' }).getByRole('button');
      // Écran bas (< 760 px) : les raccourcis de rayons laissent la place aux articles.
      if ((viewport.size?.height ?? 915) >= 760) {
        await rayons.nth(1).click();
        await expectFits(page, 'Courses, 2e rayon');
      } else {
        await expect(rayons.first()).toBeHidden();
      }
      await page.getByRole('button', { name: 'En magasin' }).click();
      await expectFits(page, 'Courses, en magasin');

      // Moi : Chez Nutry, d'abord le plan de l'appartement (toutes les pièces en cases), puis
      // la pièce et ses objets de progrès ; réglages dans le ⚙ (ADR 0016).
      await page.getByRole('link', { name: 'Moi' }).click();
      await expect(page.getByRole('heading', { name: 'Chez Nutry', level: 1 })).toBeVisible();
      await expect(page.getByTestId('apartment-plan')).toBeVisible();
      await expect(page.getByRole('note')).toContainText('ne remplace pas');
      const plan = await expectFits(page, 'Moi, plan');
      if (viewport.size?.height === 640) {
        expect(plan.spare, `réserve sous Moi : ${JSON.stringify(plan)}`).toBeGreaterThanOrEqual(10);
      }
      // Chaque case du plan est entièrement visible et assez grande pour le doigt (44 px).
      const cells = page.getByRole('list', { name: 'Pièces de l’appartement' }).getByRole('button');
      await expect(cells).toHaveCount(6);
      for (const cell of await cells.all()) {
        await expectReachable(cell);
        const box = await cell.boundingBox();
        expect(box?.width ?? 0, 'largeur d’une case').toBeGreaterThanOrEqual(44);
        expect(box?.height ?? 0, 'hauteur d’une case').toBeGreaterThanOrEqual(44);
      }
      for (const action of ['Boutique', /^Missions/, 'Succès', 'Personnaliser Nutry']) {
        await expectReachable(page.getByRole('button', { name: action }));
      }
      await page.getByRole('button', { name: 'Salon, entrer' }).click();
      await expect(page.getByTestId('home-room')).toBeVisible();
      await expect(page.getByRole('img', { name: /^Nutry, la petite boule/ })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Ma mesure de la semaine' })).toBeVisible();
      await expectFits(page, 'Moi, salon');
      await expectReachable(page.getByTestId('plan-button'));
      // La pièce est la vedette : grande sur téléphone, Nutry vers 20 % de sa hauteur.
      const stage = await page.getByTestId('home-room').boundingBox();
      const nutry = await page.getByRole('button', { name: /^Nutry/ }).boundingBox();
      const screenHeight = page.viewportSize()?.height ?? 0;
      if (!viewport.rail && stage) {
        expect(stage.height / screenHeight, 'hauteur de la pièce').toBeGreaterThan(0.6);
      }
      if (stage && nutry) {
        expect(nutry.height / stage.height, 'taille de Nutry').toBeGreaterThan(0.15);
        expect(nutry.height / stage.height, 'taille de Nutry').toBeLessThan(0.26);
      }
      for (const [action, dialog] of [
        ['Boutique', 'Boutique'],
        [/^Missions/, 'Missions'],
        ['Succès', 'Succès'],
      ] as const) {
        await page.getByRole('button', { name: action }).click();
        await expect(page.getByRole('dialog', { name: dialog })).toBeVisible();
        await expectFits(page, `Chez Nutry, ${dialog}`);
        await page.keyboard.press('Escape');
      }

      // Crédits photos : la longue liste défile dans sa carte, jamais la page.
      await page.getByRole('link', { name: 'Moi' }).click();
      await page.getByRole('button', { name: 'Réglages' }).click();
      await page
        .getByRole('dialog', { name: 'Réglages' })
        .getByRole('button', { name: 'Confidentialité' })
        .click();
      await page
        .getByRole('dialog', { name: 'Confidentialité' })
        .getByRole('link', { name: 'Crédits photos' })
        .click();
      await expect(page.getByRole('heading', { name: 'Crédits photos', level: 1 })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Liste des crédits photos' })).toBeVisible();
      await expectFits(page, 'Crédits photos');

      // Une recette : chaque onglet, la liste défile dans sa carte.
      await page.getByRole('link', { name: 'Semaine', exact: true }).click();
      await page.getByTestId('meal').getByRole('link').first().click();
      await expectRecipeOpen(page);
      await expectFits(page, 'Recette, ingrédients');
      for (const tab of ['Préparation', 'Infos'] as const) {
        await showRecipeSection(page, tab);
        await expectFits(page, `Recette, ${tab}`);
      }
    });

    test('Rappels : réglages et bandeaux du jour tiennent sans scroll de page', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      // Mercredi 9 décembre 2026 : jour des courses choisi et séance du jour (ADR 0017).
      await page.clock.setFixedTime(new Date(2026, 11, 9, 12, 0));
      await page.goto('./');
      await completeOnboarding(page);
      await dismissQuiz(page);
      await completeSportOnboarding(page);

      await page.getByRole('link', { name: 'Moi' }).click();
      await page.getByRole('button', { name: 'Réglages' }).click();
      await page.getByRole('button', { name: 'Rappels : agenda et notifications' }).click();
      const dialog = page.getByRole('dialog', { name: 'Rappels' });
      await expect(dialog).toBeVisible();
      await expectFits(page, 'Rappels, réglages');
      for (const name of ['Séances de sport', 'Préparer les repas', 'Courses']) {
        await dialog.getByRole('switch', { name }).check();
      }
      await dialog.getByLabel('Jour des courses').selectOption({ label: 'mercredi' });
      await expectFits(page, 'Rappels, réglages activés');
      await expectReachable(dialog.getByRole('button', { name: 'Ajouter à mon agenda' }));
      // Le bouton n'existe que si le navigateur gère les notifications (pas le Chromium headless de la CI).
      const notify = dialog.getByRole('button', { name: 'Activer les notifications' });
      if ((await notify.count()) > 0) await expectReachable(notify);
      await page.keyboard.press('Escape');

      await page.getByRole('link', { name: 'Semaine', exact: true }).click();
      await expect(page.getByTestId('reminder-banner')).toContainText('jour des courses');
      await expectFits(page, 'Semaine, avec bandeau de rappel');
      await page.getByRole('link', { name: 'Sport' }).click();
      await expect(page.getByRole('heading', { name: 'Sport', level: 1 })).toBeVisible();
      await expect(page.getByTestId('reminder-banner')).toBeVisible();
      await expectFits(page, 'Sport, avec bandeau de rappel');
    });
  });
}

for (const viewport of VIEWPORTS) {
  test.describe(`Sport, ${viewport.name}`, () => {
    if (viewport.size) test.use({ viewport: viewport.size });

    test('onboarding Sport, semaine, séance, minuteur, tuto et feuilles tiennent sans scroll de page', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.goto('./');
      await completeOnboarding(page);
      await dismissQuiz(page);
      await completeSportOnboarding(page, async (screen) => {
        await expectFits(page, `onboarding Sport, écran ${screen}`);
        if (screen > 0) {
          await expectReachable(page.getByRole('heading', { level: 1 }));
          await expectReachable(
            page.getByRole('button', { name: /Continuer|Créer mon programme|J’ai compris/ }),
          );
        }
      });

      await expectFits(page, 'Sport');
      await pickSportDay(page, false);
      await expectFits(page, 'Sport, jour de repos');
      await pickSportDay(page, true);
      await expect(page.getByTestId('sport-session')).toBeVisible();
      await expectFits(page, 'Sport, jour de séance');
      await expectReachable(page.getByRole('button', { name: 'Commencer la séance' }));

      for (const name of ['Mes séances', 'Plus d’options']) {
        await page.getByRole('button', { name }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        await expectFits(page, `Sport, feuille ${name}`);
        await page.keyboard.press('Escape');
      }

      await openSportSession(page);
      await expectFits(page, 'Séance, échauffement');
      await toFirstExercise(page);
      const fit = await expectFits(page, 'Séance, exercice');
      expect(fit.spare, `réserve sous la séance : ${JSON.stringify(fit)}`).toBeGreaterThanOrEqual(
        0,
      );
      for (const name of [/Valider la série/, 'Étape suivante', 'Ça fait mal', 'Voir le tuto']) {
        await expectReachable(page.getByRole('button', { name }).first());
      }
      // Le mannequin garde une taille confortable.
      const figure = await page.locator('main [data-figure]').first().boundingBox();
      expect(figure?.height ?? 0, 'hauteur du mannequin').toBeGreaterThanOrEqual(110);

      await page.getByRole('button', { name: /Valider la série/ }).click();
      await expect(page.getByRole('region', { name: 'Repos' })).toBeVisible();
      await expectFits(page, 'Séance, repos');
      await page.getByRole('button', { name: 'Passer' }).click();

      await page.getByRole('button', { name: 'Voir le tuto' }).click();
      const tuto = page.getByRole('dialog', { name: /^Tuto/ });
      await expect(tuto.getByRole('list', { name: 'Consignes' })).toBeVisible();
      await expectFits(page, 'Tuto');
      await expectReachable(tuto.getByRole('button', { name: 'Fermer le tuto' }));
      // Téléphone : la vidéo est dans l'onglet « Conseils » ; grand écran : sous les consignes.
      const tips = tuto.getByRole('tab', { name: 'Conseils' });
      if (await tips.isVisible()) await tips.click();
      await expectReachable(tuto.getByRole('link', { name: /^Voir une vidéo/ }));
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Remplacer' }).click();
      await expect(page.getByRole('dialog', { name: 'Remplacer l’exercice' })).toBeVisible();
      await expectFits(page, 'Séance, remplacer');
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Quitter la séance' }).click();
      await page.getByRole('button', { name: 'Terminer maintenant' }).click();
      await page.getByRole('button', { name: 'Terminer la séance' }).click();
      await expect(page.getByRole('heading', { name: /Bravo/ })).toBeVisible();
      await expectFits(page, 'Fin de séance');
      await expectReachable(page.getByRole('link', { name: 'Retour à ma semaine' }));

      await page.goto('./#/credits-exercices');
      await expect(
        page.getByRole('heading', { name: 'Crédits exercices', level: 1 }),
      ).toBeVisible();
      await expectFits(page, 'Crédits exercices');
    });

    test('Exercices : silhouette, liste des groupes, liste d’un muscle et feuilles tiennent sans scroll, cibles d’au moins 44 px', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.goto('./');
      await completeOnboarding(page);
      await dismissQuiz(page);
      await completeSportOnboarding(page);
      await showSportSpace(page, 'Exercices');
      await expect(page.getByRole('group', { name: /^Muscles, de/ }).first()).toBeVisible();
      await expectFits(page, 'Exercices, silhouette');
      await expectReachable(page.getByRole('button', { name: 'Créer ma séance' }));

      // Chaque muscle (étiquette et dessin) offre une cible d'au moins 44 × 44 px.
      const modes = page.getByRole('group', { name: 'Affichage des muscles' });
      const sides = (await modes.getByRole('button', { name: 'Dos' }).isVisible())
        ? ['Face', 'Dos']
        : [undefined];
      for (const side of sides) {
        if (side) await modes.getByRole('button', { name: side }).click();
        const zones = page.locator('main [data-group]');
        expect(await zones.count()).toBeGreaterThan(4);
        for (const box of await zones.evaluateAll((els) =>
          els.map((el) => {
            const hit = el.querySelector('rect');
            const r = hit?.getBoundingClientRect();
            return { group: el.getAttribute('data-group'), w: r?.width ?? 0, h: r?.height ?? 0 };
          }),
        )) {
          expect(box.w, `largeur de la cible ${box.group ?? ''}`).toBeGreaterThanOrEqual(44);
          expect(box.h, `hauteur de la cible ${box.group ?? ''}`).toBeGreaterThanOrEqual(44);
        }
        await expectFits(page, `Exercices, silhouette ${side ?? ''}`);
      }

      await modes.getByRole('button', { name: 'Liste' }).click();
      await expect(page.getByRole('list', { name: 'Groupes musculaires' })).toBeVisible();
      await expectFits(page, 'Exercices, liste des groupes');
      await page
        .getByRole('list', { name: 'Groupes musculaires' })
        .getByRole('button', { name: /^Dos,/ })
        .click();
      await expect(page.getByRole('region', { name: /^Dos · / })).toBeVisible();
      await expectFits(page, 'Exercices, liste d’un muscle');

      await page.getByRole('button', { name: /^Filtres/ }).click();
      await expect(page.getByRole('dialog', { name: 'Filtres' })).toBeVisible();
      await expectFits(page, 'Exercices, feuille Filtres');
      await expectReachable(page.getByRole('button', { name: /^Voir \d+ exercices/ }));
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Créer ma séance' }).click();
      const sheet = page.getByRole('dialog', { name: 'Créer ma séance' });
      await expectFits(page, 'Créer ma séance');
      await expectReachable(sheet.getByRole('button', { name: 'Créer ma séance' }));
      await page.keyboard.press('Escape');

      // Programmes : séances express et programmes guidés, fiche, puis le bandeau de « Ma semaine ».
      await showSportSpace(page, 'Programmes');
      await expect(page.getByRole('region', { name: 'Liste des programmes guidés' })).toBeVisible();
      await expectFits(page, 'Programmes');
      await expectReachable(
        page.getByRole('region', { name: 'Liste des séances express' }).getByRole('button').first(),
      );
      await page
        .getByRole('region', { name: 'Liste des programmes guidés' })
        .getByRole('button', { name: /^Débuter en 4 semaines/ })
        .click();
      const fiche = page.getByRole('dialog', { name: 'Débuter en 4 semaines' });
      await expectFits(page, 'Fiche programme');
      await expectReachable(fiche.getByRole('button', { name: 'Commencer', exact: true }));
      await fiche.getByRole('button', { name: 'Commencer', exact: true }).click();
      await expect(page.getByTestId('program-banner')).toBeVisible();
      await expectFits(page, 'Ma semaine avec un programme');
    });

    test('Moi avec la suggestion de niveau d’activité et Personnaliser Nutry (onglet Sport) tiennent sans scroll de page', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.goto('./');
      await completeOnboarding(page);
      await dismissQuiz(page);
      await completeSportOnboarding(page);
      await setActivitySedentary(page);
      const card = page.getByRole('region', { name: 'Niveau d’activité' });
      await expect(card).toBeVisible();
      await expectFits(page, 'Moi, avec la suggestion');
      await card.getByRole('button', { name: /pourrait monter d’un cran/ }).click();
      const proposal = page.getByRole('dialog', { name: /pourrait monter d’un cran/ });
      await expectFits(page, 'Moi, proposition de niveau d’activité');
      await expectReachable(proposal.getByRole('button', { name: 'Oui, mettre à jour' }));
      await expectReachable(proposal.getByRole('button', { name: 'Non merci' }));
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Personnaliser Nutry' }).click();
      const sheet = page.getByRole('dialog', { name: 'Personnaliser Nutry' });
      await sheet.getByRole('tab', { name: 'Sport' }).click();
      await expect(sheet.getByRole('button', { name: /Bandeau/ })).toBeVisible();
      await expectFits(page, 'Personnaliser Nutry, Sport');
      await expectReachable(sheet.getByRole('button', { name: 'Enregistrer ce look' }));
    });
  });
}

/** L'élément, une fois amené à l'écran (défilement interne si besoin), est visible et dans la fenêtre. */
async function expectReachable(locator: ReturnType<Page['locator']>): Promise<void> {
  await locator.scrollIntoViewIfNeeded();
  await expect(locator).toBeVisible();
  // `poll` : laisse finir l'animation d'entrée de la feuille avant de mesurer.
  await expect
    .poll(
      () =>
        locator.evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= -1 && r.bottom <= window.innerHeight + 1;
        }),
      { message: 'élément hors de la fenêtre après défilement' },
    )
    .toBe(true);
}

test.describe('Onboarding : les neuf écrans', () => {
  for (const size of [
    { width: 360, height: 640 },
    { width: 360, height: 340 },
    { width: 1440, height: 900 },
  ]) {
    test(`aucun scroll de page à ${size.width} × ${size.height}`, async ({ page }) => {
      await page.setViewportSize(size);
      await page.goto('./');
      let seen = 0;
      await completeOnboarding(page, async (screen) => {
        seen = screen;
        const fit = await measure(page);
        const where = `écran ${screen} : ${JSON.stringify(fit)}`;
        expect(fit.scrollHeight, `défilement de la page, ${where}`).toBeLessThanOrEqual(
          fit.innerHeight + 1,
        );
        expect(fit.overflowX, `débordement horizontal, ${where}`).toBeLessThanOrEqual(1);
        // Le titre, la réponse et les boutons restent à l'écran (le milieu défile à l'intérieur).
        await expectReachable(page.getByRole('heading', { level: 1 }));
        await expectReachable(
          page.getByRole('button', { name: /Continuer|Passer|Voir mon menu/ }).last(),
        );
      });
      expect(seen).toBe(9);
    });
  }
});

test.describe('Texte zoomé et clavier ouvert', () => {
  test('texte à 130 % : la carte du repas, ses actions et les cartes de Moi restent atteignables', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('./');
    await completeOnboarding(page);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '130%';
    });
    // Les deux repas de la journée (déjeuner et dîner), liens et actions, restent atteignables.
    for (const meal of await page.getByTestId('meal').all()) {
      await expectReachable(meal.getByRole('link').first());
      await expectReachable(meal.getByRole('button', { name: 'J’ai aimé' }));
      await expectReachable(meal.getByRole('button', { name: /^Remplacer/ }));
    }

    await page.getByRole('link', { name: 'Moi' }).click();
    await expect(page.getByRole('heading', { name: 'Chez Nutry', level: 1 })).toBeVisible();
    await page.getByRole('button', { name: 'Salon, entrer' }).click();
    for (const name of [/équilibre/i, /favorites/, 'Ma série', 'Boutique', /^Missions/]) {
      await expectReachable(page.getByRole('button', { name }));
    }
    await expectReachable(page.getByRole('button', { name: 'Ma mesure de la semaine' }));
  });

  test('clavier ouvert (360 × 340) : Courses, Moi et les réglages gardent champ et validation à portée', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 340 });
    await page.goto('./');
    await completeOnboarding(page);

    await page.getByRole('link', { name: 'Courses' }).click();
    const add = page.getByRole('textbox', { name: 'Ajouter un article' });
    await add.scrollIntoViewIfNeeded();
    await add.fill('Pommes');
    await expectReachable(add);
    await expectReachable(page.getByRole('button', { name: 'Ajouter', exact: true }));

    await page.getByRole('link', { name: 'Moi' }).click();
    await page.getByRole('button', { name: 'Salon, entrer' }).click();
    await page.getByRole('button', { name: 'Ma mesure de la semaine' }).click();
    const measure = page.getByRole('dialog').last();
    await measure.getByLabel('Tour de taille').fill('80');
    await expectReachable(measure.getByLabel('Tour de taille'));
    await expectReachable(measure.getByRole('button', { name: 'Enregistrer' }));
    await page.keyboard.press('Escape');

    await page.getByRole('link', { name: 'Moi' }).click();
    await page.getByRole('button', { name: 'Réglages' }).click();
    await page
      .getByRole('dialog', { name: 'Réglages' })
      .getByRole('button', { name: 'Goûts' })
      .click();
    const gouts = page.getByRole('dialog', { name: 'Goûts' });
    await expectReachable(
      gouts.getByRole('button', { name: /Réponses enregistrées|Enregistrer mes réponses/ }),
    );
    await expectReachable(gouts.getByRole('button', { name: 'Fermer' }));
  });
});

for (const viewport of VIEWPORTS) {
  test.describe(`Mode cuisine, ${viewport.name}`, () => {
    if (viewport.size) test.use({ viewport: viewport.size });

    test('étapes, minuteurs, ingrédients et fin tiennent sans scroll de page, texte lisible à bout de bras', async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.goto('./');
      await completeOnboarding(page);
      await dismissQuiz(page);
      await page.goto('./#/recette/poelee-pois-chiches-epinards-quinoa/cuisiner');
      await expect(page.getByRole('heading', { level: 2, name: 'Étape 1 sur 4' })).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toHaveCount(0);
      const first = await expectFits(page, 'Cuisine, étape 1');
      expect(first.spare, `réserve sous l’étape : ${JSON.stringify(first)}`).toBeGreaterThanOrEqual(
        0,
      );
      // Texte lisible à bout de bras : 22 px au moins, sur chaque appareil.
      const fontSize = await page
        .getByTestId('cooking-step')
        .locator('p')
        .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
      expect(fontSize, 'taille du texte de l’étape').toBeGreaterThanOrEqual(22);

      // Plusieurs minuteurs : la bande (téléphone) ou la colonne (grand écran) ne casse rien.
      await page.getByRole('button', { name: 'Lancer 12 min' }).click();
      await expectFits(page, 'Cuisine, un minuteur');
      await page.getByRole('button', { name: 'Étape suivante' }).click();
      await page.getByRole('button', { name: 'Lancer 3 min' }).click();
      await page.getByRole('button', { name: 'Étape suivante' }).click();
      await page.getByRole('button', { name: 'Lancer 2 à 3 min' }).click();
      await expectFits(page, 'Cuisine, trois minuteurs');
      for (const name of ['Étape précédente', 'Étape suivante']) {
        await expectReachable(page.getByRole('button', { name }));
      }
      const timers = page.getByTestId('cooking-timer');
      await expect(timers).toHaveCount(3);
      await expectReachable(timers.first().getByRole('button', { name: /^Arrêter/ }));

      // Ingrédients : feuille au téléphone, colonne latérale sur grand écran.
      const side = page.getByRole('complementary', { name: 'Ingrédients et minuteurs' });
      if (await side.isVisible()) {
        await expectReachable(side.getByRole('listitem').first());
      } else {
        await page.getByRole('button', { name: 'Ingrédients' }).click();
        await expect(page.getByRole('dialog', { name: 'Ingrédients' })).toBeVisible();
        await expectFits(page, 'Cuisine, feuille des ingrédients');
        await page.keyboard.press('Escape');
      }

      // Fin : « Bon appétit ! ».
      await page.getByRole('button', { name: 'Étape suivante' }).click();
      await page.getByRole('button', { name: 'J’ai fini' }).click();
      await expect(page.getByRole('heading', { name: 'Bon appétit !' })).toBeVisible();
      await expectFits(page, 'Cuisine, fin');
      await expectReachable(page.getByRole('link', { name: 'Retour à ma semaine' }));
    });
  });
}
