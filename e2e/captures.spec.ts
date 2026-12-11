/// <reference lib="dom" />
// Les callbacks de page.evaluate s’exécutent dans le navigateur : types DOM requis.
import type { Page } from '@playwright/test';
import { expect, test } from './fixtures';
import { Finger, carouselCenter } from './gestes';
import {
  completeOnboarding,
  completeSportOnboarding,
  dismissCelebration,
  dismissQuiz,
  expectQuestion,
  expectRecipeOpen,
  openSportSession,
  pickSportDay,
  setActivitySedentary,
  showRecipeSection,
  showSportSpace,
  toFirstExercise,
} from './helpers';

/**
 * Captures d'écran du README (Pixel 7, densité 2). Lancées seulement à la demande :
 * `CAPTURES=1 npx playwright test e2e/captures.spec.ts`.
 */
test.skip(!process.env['CAPTURES'], 'captures à la demande (CAPTURES=1)');
test.use({ deviceScaleFactor: 2, colorScheme: 'light' });

/** Attend que les photos visibles soient chargées (vraies images Unsplash : réseau). */
async function photosLoaded(page: Page): Promise<void> {
  await page.waitForFunction(
    () => Array.from(document.images).every((img) => img.complete),
    undefined,
    {
      timeout: 20_000,
    },
  );
  await page.waitForTimeout(300);
}

test('captures onboarding : un thème par écran, présenté par Nutry', async ({ page }) => {
  await page.goto('./');
  await expectQuestion(page, 'Tu as quel âge ?');
  await page.getByRole('button', { name: 'Augmenter : Âge' }).click();
  await page.getByRole('button', { name: 'Augmenter : Âge' }).click();
  await page.getByRole('button', { name: 'Augmenter : Âge' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/onboarding.png' });
  await page.getByRole('button', { name: 'Continuer' }).click();

  await expectQuestion(page, 'Tu es…');
  await page.getByText('Femme', { exact: true }).click();
  await expect(page.getByRole('switch', { name: /Enceinte ou allaitante/ })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/onboarding-choix.png' });
  await page.getByRole('button', { name: 'Continuer' }).click();

  await expectQuestion(page, 'Ta taille et ton poids ?');
  await page.getByLabel('Taille', { exact: true }).fill('165');
  await page.getByLabel('Poids', { exact: true }).fill('62');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/onboarding-mesures.png' });
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByText('Un peu actif', { exact: true }).click();
  await page.getByRole('button', { name: 'Passer' }).click();
  await page.getByText('Rééquilibrer', { exact: true }).click();
  await expectQuestion(page, 'Tu manges comment ?');
  await page.getByText('Végétarien', { exact: true }).click();
  await page.getByText('Arachides', { exact: true }).click();
  await page.getByText('Œufs', { exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/onboarding-nuage.png' });
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expectQuestion(page, /aimes, ou pas/);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expectQuestion(page, 'Comment tu t’organises ?');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/onboarding-organisation.png' });
});

test('capture onboarding sur ordinateur : la carte reste centrée', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./');
  await expectQuestion(page, 'Tu as quel âge ?');
  await page.getByLabel('Âge', { exact: true }).fill('34');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByText('Femme', { exact: true }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expectQuestion(page, 'Ta taille et ton poids ?');
  await page.getByLabel('Taille', { exact: true }).fill('168');
  await page.getByLabel('Poids', { exact: true }).fill('64');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/onboarding-ordinateur.png' });
});

test('captures Semaine, Courses, Moi, Nutry et Recette', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  // La journée : déjeuner et dîner en cartes compactes, le jour suivant en aperçu.
  await expect(page.getByTestId('meal')).toHaveCount(2);
  await page.waitForTimeout(400);
  await photosLoaded(page);
  await page.screenshot({ path: 'docs/captures/semaine.png' });

  await page
    .getByTestId('meal')
    .nth(1)
    .getByRole('link', { name: /^Voir la recette/ })
    .click();
  await expectRecipeOpen(page);
  await page.waitForTimeout(400);
  await photosLoaded(page);
  await page.screenshot({ path: 'docs/captures/recette.png' });
  await showRecipeSection(page, 'Préparation');
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/captures/recette-preparation.png' });

  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await page.getByRole('link', { name: 'Courses' }).click();
  await expect(page.getByRole('heading', { name: 'Mes courses', level: 1 })).toBeVisible();
  await page.getByTestId('shopping-list').getByRole('checkbox').first().click();
  // Premier geste : Nutry gagne une feuille ; on la lui met pour la capture de « Moi ».
  await dismissCelebration(page);
  await page.getByTestId('shopping-list').getByRole('checkbox').nth(1).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/courses.png' });

  await page.getByRole('link', { name: 'Moi' }).click();
  await page.getByRole('button', { name: 'Personnaliser Nutry' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/nutry-personnalisation.png' });
  await page.getByRole('button', { name: 'Framboise' }).click();
  await page.getByRole('tab', { name: 'Accessoires' }).click();
  await page.getByRole('button', { name: /Feuille sur la tête/ }).click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/captures/nutry-accessoires.png' });
  await page.getByRole('button', { name: 'Enregistrer ce look' }).click();
  await expect(page.getByRole('img', { name: /feuille sur la tête/ })).toBeVisible();
  // Laisse le toast « Nutry a changé de look ! » disparaître.
  await page.waitForTimeout(4600);
  await page.screenshot({ path: 'docs/captures/moi.png' });

  // L'assiette illustrée de la fiche recette.
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await page
    .getByTestId('meal')
    .first()
    .getByRole('link', { name: /^Voir la recette/ })
    .click();
  await showRecipeSection(page, 'Infos');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/assiette.png' });
});

test('captures tablette (iPad) et ordinateur (1440 × 900) : Semaine', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goto('./');
  await completeOnboarding(page);
  await expect(page.getByTestId('meal')).toHaveCount(2);
  await page.waitForTimeout(500);
  await photosLoaded(page);
  await page.screenshot({ path: 'docs/captures/tablette.png' });

  await page.setViewportSize({ width: 1180, height: 820 });
  await page.waitForTimeout(500);
  await photosLoaded(page);
  await page.screenshot({ path: 'docs/captures/tablette-paysage.png' });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);
  await photosLoaded(page);
  await page.screenshot({ path: 'docs/captures/ordinateur.png' });

  await page.getByRole('link', { name: 'Courses' }).click();
  await page.getByTestId('shopping-list').getByRole('checkbox').first().click();
  await dismissCelebration(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/courses-ordinateur.png' });
  await page.getByRole('link', { name: 'Moi' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/moi-ordinateur.png' });
  await page.getByRole('button', { name: 'Personnaliser Nutry' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/nutry-ordinateur.png' });
  await page.keyboard.press('Escape');
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await page.getByRole('link', { name: 'Courses' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/courses-tablette.png' });

  // Fiche recette en deux colonnes : tablette portrait puis ordinateur.
  await page.getByRole('link', { name: 'Menu' }).click();
  await page
    .getByTestId('meal')
    .first()
    .getByRole('link', { name: /^Voir la recette/ })
    .click();
  await expectRecipeOpen(page);
  await page.waitForTimeout(500);
  await photosLoaded(page);
  await page.screenshot({ path: 'docs/captures/recette-tablette.png' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/recette-ordinateur.png' });
});

test('capture Crédits photos', async ({ page }) => {
  await page.goto('./');
  await completeOnboarding(page);
  await page.goto('./#/credits-photos');
  await expect(page.getByRole('region', { name: 'Liste des crédits photos' })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/credits-photos.png' });
});

test('captures Sport : onboarding, semaine, séance, tuto, ordinateur', async ({ page }) => {
  test.setTimeout(120_000);
  // Le mannequin animé : on montre le mouvement (et non les étapes de prefers-reduced-motion).
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(
    page,
    async (screen) => {
      if (screen === 3) {
        await page.waitForTimeout(500);
        await page.screenshot({ path: 'docs/captures/onboarding-sport.png' });
      }
      if (screen === 5) {
        await page.waitForTimeout(500);
        await page.screenshot({ path: 'docs/captures/onboarding-sport-style.png' });
      }
    },
    { level: 'Intermédiaire', style: 'Par groupe musculaire', gear: ['Petit matériel'] },
  );
  // La semaine par groupes musculaires.
  await pickSportDay(page, true);
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/sport.png' });
  await page.getByRole('button', { name: 'Voir le détail' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/sport-detail.png' });
  await page.keyboard.press('Escape');

  await openSportSession(page);
  await toFirstExercise(page);
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'docs/captures/seance-effort.png' });
  await page.getByRole('button', { name: 'Valider la série 1' }).click();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: 'docs/captures/seance.png' });
  await page.getByRole('button', { name: 'Passer' }).click();
  await page.getByRole('button', { name: 'Voir le tuto' }).click();
  await expect(page.getByRole('list', { name: 'Consignes' })).toBeVisible();
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/captures/tuto.png' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/captures/tuto-ordinateur.png' });
  await page.setViewportSize({ width: 412, height: 915 });
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/captures/seance-tablette.png' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'docs/captures/seance-ordinateur.png' });
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await page.getByRole('button', { name: 'Reprendre plus tard' }).click();
  await dismissCelebration(page);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/sport-ordinateur.png' });
});

test('captures Sport : fin de séance, niveau d’activité suggéré, accessoires de Nutry', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await openSportSession(page);
  await toFirstExercise(page);
  await page.getByRole('button', { name: 'Valider la série 1' }).click();
  await page.getByRole('button', { name: 'Passer' }).click();
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await page.getByRole('button', { name: 'Terminer maintenant' }).click();
  await page.getByRole('button', { name: 'Terminer la séance' }).click();
  await expect(page.getByText(/Nutry gagne/)).toContainText('le bandeau');
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'docs/captures/seance-fin.png' });
  await page.getByRole('link', { name: 'Retour à ma semaine' }).click();
  await dismissCelebration(page);

  await setActivitySedentary(page);
  await expect(page.getByRole('region', { name: 'Niveau d’activité' })).toBeVisible();
  await page.waitForTimeout(4600);
  await page.screenshot({ path: 'docs/captures/moi-activite.png' });
  await page.getByRole('button', { name: /pourrait monter d’un cran/ }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/moi-activite-detail.png' });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Personnaliser Nutry' }).click();
  const sheet = page.getByRole('dialog', { name: 'Personnaliser Nutry' });
  await sheet.getByRole('tab', { name: 'Sport' }).click();
  await sheet.getByRole('button', { name: 'Bandeau' }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/nutry-sport.png' });
});

test('captures du carrousel des repas (aperçu, milieu de glissé) et du partage', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await expect(page.getByTestId('meal')).toHaveCount(2);
  // Un jour au milieu de la semaine : journées voisines des deux côtés.
  await page.getByRole('tablist', { name: 'Jours de la semaine' }).getByRole('tab').nth(2).click();
  await page.waitForTimeout(500);
  await photosLoaded(page);
  await page.screenshot({ path: 'docs/captures/menu-carrousel-peek.png' });

  const from = await carouselCenter(page);
  const finger = await Finger.down(page, from.x, from.y);
  await finger.moveBy(-from.width * 0.3);
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'docs/captures/menu-carrousel-glisse.png' });
  await finger.up();

  await page.getByRole('link', { name: 'Courses' }).click();
  await expect(page.getByRole('heading', { name: 'Mes courses', level: 1 })).toBeVisible();
  await page.getByRole('button', { name: 'Partager', exact: true }).click();
  await expect(page.getByTestId('share-preview')).toContainText('Courses Nutry');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/courses-partage.png' });
});

test('captures Sport : bibliothèque, silhouette, muscle, créer une séance', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page, undefined, {
    level: 'Intermédiaire',
    style: 'Par groupe musculaire',
    gear: ['Petit matériel'],
  });
  await showSportSpace(page, 'Exercices');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/sport-bibliotheque.png' });

  const modes = page.getByRole('group', { name: 'Affichage des muscles' });
  await modes.getByRole('button', { name: 'Dos' }).click();
  const dos = page.getByRole('group', { name: 'Muscles, de dos' }).getByRole('button', {
    name: /^Dos,/,
  });
  // Survol de l'étiquette : le muscle se colore et la ligne du haut dit son nombre d'exercices.
  await dos.locator('rect').last().hover();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/sport-bibliotheque-dos.png' });
  await modes.getByRole('button', { name: 'Liste' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/sport-groupes.png' });
  await page.getByRole('button', { name: 'Filtres' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/sport-filtres.png' });
  await page.keyboard.press('Escape');
  await modes.getByRole('button', { name: 'Dos' }).click();

  await dos.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: /^Dos ·/ })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/sport-muscle.png' });

  await page.getByRole('button', { name: 'Créer ma séance' }).click();
  const sheet = page.getByRole('dialog', { name: 'Créer ma séance' });
  // Des muscles reposés (le dos et les biceps sont au programme plus tard dans la semaine).
  await sheet.getByRole('button', { name: 'Dos', exact: true }).click();
  await sheet.getByRole('button', { name: 'Pectoraux' }).click();
  await sheet.getByRole('button', { name: 'Triceps' }).click();
  await sheet.getByText('30 min', { exact: true }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/sport-creer.png' });
  await sheet.getByRole('button', { name: 'Créer ma séance' }).click();
  await expect(page.getByRole('button', { name: 'Lancer la séance' })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/sport-creer-apercu.png' });
  await page.keyboard.press('Escape');

  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/sport-bibliotheque-tablette.png' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/sport-bibliotheque-ordinateur.png' });
  await pickSportDay(page, true);
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/sport-semaine-ordinateur.png' });
});

/**
 * Maison décorée pour les captures de Chez Nutry (ADR 0016) : niveau 6 (la chambre est
 * ouverte, la salle de bain encore fermée), objets achetés et placés, quelques succès, deux
 * objets de Noël. Écrite directement dans IndexedDB (table `home`), puis rechargée.
 */
const DECORATED_HOME = {
  seeds: 235,
  lifetimeSeeds: 880,
  xp: 430,
  totals: { gestures: 64, quizCorrect: 12, missions: 30, recipesTried: 9 },
  owned: [
    'canape',
    'monstera',
    'suspension-rotin',
    'poster-legumes',
    'poisson',
    'papier-rayures',
    'tapis-berbere',
    'fenetre-arrondie',
    'lavande',
    'chat-plante',
    'fauteuil',
    'theiere',
    'chapeau-de-paille',
    'veilleuse-lune',
    'couronne-noel',
    'chaussettes-noel',
  ],
  rooms: {
    salon: {
      'sol-gauche': 'canape',
      'sol-droit': 'monstera',
      plafond: 'suspension-rotin',
      mur: 'poster-legumes',
      etagere: 'lavande',
      animal: 'poisson',
      murs: 'papier-rayures',
      tapis: 'tapis-berbere',
      fenetre: 'fenetre-arrondie',
      porte: 'couronne-noel',
    },
    cuisine: { etagere: 'theiere', animal: 'chat-plante', 'sol-gauche': 'fauteuil' },
    chambre: { 'sol-gauche': 'lit-douillet', etagere: 'veilleuse-lune', mur: 'chaussettes-noel' },
  },
  achievements: [
    { id: 'premier-pas', on: '2026-11-20' },
    { id: 'serie-3', on: '2026-11-22' },
    { id: 'premiere-mission', on: '2026-11-20' },
    { id: 'premier-achat', on: '2026-11-21' },
    { id: 'quiz-10', on: '2026-11-27' },
    { id: 'niveau-3', on: '2026-11-28' },
  ],
  seen: { seeds: 880, level: 6, achievements: 6 },
};

async function decorateHome(page: Page): Promise<void> {
  await page.evaluate(
    (home) =>
      new Promise<void>((resolve, reject) => {
        const open = indexedDB.open('nutry');
        open.onerror = () => {
          reject(new Error('base introuvable'));
        };
        open.onsuccess = () => {
          const db = open.result;
          const tx = db.transaction('home', 'readwrite');
          tx.objectStore('home').put({ id: 'current', state: home });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      }),
    DECORATED_HOME,
  );
  await page.reload();
  await dismissQuiz(page);
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
  await page.waitForTimeout(600);
}

/** Ouvre Chez Nutry (plan) à une heure donnée, en décembre (édition Noël). */
async function openDecoratedHome(page: Page, time: string): Promise<void> {
  await page.clock.install({ time: new Date(time) });
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.getByRole('link', { name: 'Moi' }).click();
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
  await page.waitForTimeout(500);
}

async function enterRoom(page: Page, room: string): Promise<void> {
  await page.getByRole('button', { name: `${room}, entrer` }).click();
  await expect(page.getByTestId('home-room')).toBeVisible();
  await page.waitForTimeout(600);
}

async function backToPlan(page: Page): Promise<void> {
  await page.getByTestId('plan-button').click();
  await expect(page.getByTestId('apartment-plan')).toBeVisible();
  await page.waitForTimeout(600);
}

test('captures Chez Nutry : plan, pièces, boutique, missions, succès, Noël, sombre, tablette et ordinateur', async ({
  page,
}) => {
  test.setTimeout(180_000);
  await openDecoratedHome(page, '2026-12-09T15:00:00');
  await page.screenshot({ path: 'docs/captures/chez-nutry-depart.png' });
  await decorateHome(page);
  await page.screenshot({ path: 'docs/captures/chez-nutry-plan.png' });
  await page.getByRole('button', { name: 'Salle de bain, verrouillée, niveau 8' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'docs/captures/chez-nutry-verrouillee.png' });

  await enterRoom(page, 'Salon');
  await page.screenshot({ path: 'docs/captures/chez-nutry.png' });

  await page.getByRole('button', { name: 'Boutique' }).click();
  const shop = page.getByRole('dialog', { name: 'Boutique' });
  await shop.getByRole('button', { name: /^Sapin de Noël/ }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/chez-nutry-boutique-noel.png' });
  await shop.getByRole('button', { name: 'Meubles' }).click();
  await shop.getByRole('button', { name: /^Commode en bois/ }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/chez-nutry-boutique.png' });
  await shop.getByRole('button', { name: 'Animaux' }).click();
  await shop.getByRole('button', { name: /^Petit oiseau/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/chez-nutry-boutique-animaux.png' });
  await shop.getByRole('button', { name: 'Tenues' }).click();
  await shop.getByRole('button', { name: /^Couronne de fleurs/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/chez-nutry-boutique-tenues.png' });
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^Missions/ }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/chez-nutry-missions.png' });
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Succès' }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/chez-nutry-succes.png' });
  await page.keyboard.press('Escape');

  // Pièces voisines : on glisse, ou on repasse par le plan.
  for (const [room, file] of [
    ['Cuisine', 'cuisine'],
    ['Balcon', 'balcon'],
    ['Salle de sport', 'salle-de-sport'],
    ['Chambre', 'chambre'],
  ] as const) {
    await backToPlan(page);
    await enterRoom(page, room);
    await page.screenshot({ path: `docs/captures/chez-nutry-${file}.png` });
  }
  await backToPlan(page);

  // Édition Noël : la feuille de l'événement.
  await page.getByTestId('event-chip').click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/chez-nutry-noel.png' });
  await page.keyboard.press('Escape');

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/chez-nutry-plan-sombre.png' });
  await enterRoom(page, 'Salon');
  await page.screenshot({ path: 'docs/captures/chez-nutry-sombre.png' });
  await page.emulateMedia({ colorScheme: 'light' });
  await backToPlan(page);

  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/chez-nutry-plan-360.png' });
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/chez-nutry-tablette.png' });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/chez-nutry-ordinateur.png' });
  await enterRoom(page, 'Salon');
  await page.screenshot({ path: 'docs/captures/chez-nutry-ordinateur-salon.png' });
});

test('captures Chez Nutry la nuit : la maison illuminée, Nutry dort', async ({ page }) => {
  await openDecoratedHome(page, '2026-12-09T23:15:00');
  await decorateHome(page);
  await page.screenshot({ path: 'docs/captures/chez-nutry-plan-nuit.png' });
  await enterRoom(page, 'Salon');
  await expect(page.getByRole('button', { name: 'Nutry dort' })).toBeVisible();
  await page.screenshot({ path: 'docs/captures/chez-nutry-nuit.png' });
});

test('captures Chez Nutry : entrée dans une pièce, en quatre images (zoom de la case)', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openDecoratedHome(page, '2026-12-09T17:30:00');
  await decorateHome(page);
  await page.screenshot({ path: 'docs/captures/chez-nutry-entree-1.png' });
  await page.getByRole('button', { name: 'Salon, entrer' }).click();
  // Le zoom est figé à 30 % puis 65 % de sa durée (520 ms) pour la capture.
  const freeze = (ms: number) =>
    page.evaluate((t) => {
      for (const a of document.getAnimations()) {
        if (a.effect?.getComputedTiming().iterations === Infinity) continue;
        a.pause();
        a.currentTime = t;
      }
    }, ms);
  await freeze(160);
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'docs/captures/chez-nutry-entree-2.png' });
  await freeze(340);
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'docs/captures/chez-nutry-entree-3.png' });
  await page.evaluate(() => {
    for (const a of document.getAnimations()) a.play();
  });
  await expect(page.getByTestId('home-room')).toBeVisible();
  await page.waitForTimeout(700);
  await page.screenshot({ path: 'docs/captures/chez-nutry-entree-4.png' });
});

/** Courses sur quatre tailles : nombre d'articles entièrement visibles et capture. */
for (const size of [
  { name: '360x640', width: 360, height: 640 },
  { name: '393x852', width: 393, height: 852 },
  { name: 'tablette', width: 820, height: 1180 },
  { name: '1440x900', width: 1440, height: 900 },
]) {
  test(`capture Courses ${size.name}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto('./');
    await completeOnboarding(page);
    await dismissQuiz(page);
    await page.getByRole('link', { name: 'Courses' }).click();
    await expect(page.getByRole('heading', { name: 'Mes courses', level: 1 })).toBeVisible();
    const list = page.getByTestId('shopping-list');
    await list.getByRole('checkbox').first().click();
    await dismissCelebration(page);
    await list.getByRole('checkbox').nth(1).click();
    await page.waitForTimeout(800);
    const visible = await list.evaluate((root) => {
      const zone = root.querySelector('[role="region"]')?.getBoundingClientRect();
      if (!zone) return 0;
      return Array.from(root.querySelectorAll('input[type="checkbox"]')).filter((box) => {
        const r = (box.closest('li') ?? box).getBoundingClientRect();
        return r.width > 0 && r.top >= zone.top - 1 && r.bottom <= zone.bottom + 1;
      }).length;
    });
    console.log(`courses ${size.name} : ${visible} articles entièrement visibles`);
    await page.screenshot({
      path: `${process.env['CAPTURE_DIR'] ?? 'docs/captures'}/courses-${size.name}.png`,
    });
  });
}

test('captures Rappels : réglages (agenda, notifications) et bandeau du jour', async ({ page }) => {
  test.setTimeout(120_000);
  // Mercredi 9 décembre 2026 : jour des courses choisi, séance du jour.
  await page.clock.setFixedTime(new Date(2026, 11, 9, 12, 0));
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);

  await page.getByRole('link', { name: 'Moi' }).click();
  await page.getByRole('button', { name: 'Réglages' }).click();
  await page.getByRole('button', { name: 'Rappels : agenda et notifications' }).click();
  const dialog = page.getByRole('dialog', { name: 'Rappels' });
  for (const name of ['Séances de sport', 'Préparer les repas', 'Courses']) {
    await dialog.getByRole('switch', { name }).check();
  }
  await dialog.getByLabel('Jour des courses').selectOption({ label: 'mercredi' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/rappels.png' });
  await dialog.getByRole('button', { name: 'Ajouter à mon agenda' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/rappels-agenda.png' });
  await page.keyboard.press('Escape');

  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await expect(page.getByTestId('reminder-banner')).toBeVisible();
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'docs/captures/rappels-bandeau.png' });
});

test('captures du mode cuisine : étape en grand, minuteurs, ordinateur', async ({ page }) => {
  test.setTimeout(90_000);
  await page.clock.install();
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.goto('./#/recette/poelee-pois-chiches-epinards-quinoa/cuisiner');
  await expect(page.getByRole('heading', { level: 2, name: /^Étape 1 sur/ })).toBeVisible();
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/cuisine.png' });

  // Un minuteur en cours, puis un second : le premier est fini (« C'est prêt ! »).
  await page.getByRole('button', { name: /^Lancer 12 min/ }).click();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: /^Lancer 3 min/ }).click();
  await page.clock.fastForward('03:10');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'docs/captures/cuisine-minuteur.png' });
});

test('capture du mode cuisine sur ordinateur : étape au centre, ingrédients et minuteurs au côté', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.clock.install();
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await page.goto('./#/recette/poelee-pois-chiches-epinards-quinoa/cuisiner');
  await expect(page.getByRole('heading', { level: 2, name: /^Étape 1 sur/ })).toBeVisible();
  await page.getByRole('button', { name: /^Lancer 12 min/ }).click();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: /^Lancer 3 min/ }).click();
  await page.clock.fastForward('03:10');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/cuisine-ordinateur.png' });
});

test('captures Sport : programmes, fiche, bandeau, séances express, progression', async ({
  page,
}) => {
  test.setTimeout(240_000);
  // Quatre semaines de séances : horloge simulée, une semaine de plus à chaque tour.
  const start = Date.parse('2026-11-04T09:00:00');
  await page.clock.install({ time: new Date(start) });
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page, undefined, {
    level: 'Intermédiaire',
    gear: ['Petit matériel'],
  });
  let name = '';
  for (let week = 0; week < 4; week += 1) {
    if (week > 0) {
      await page.clock.setSystemTime(new Date(start + week * 7 * 86_400_000));
      await page.goto('./#/sport?vue=semaine');
      await page.reload();
      await dismissQuiz(page);
      await dismissCelebration(page);
    }
    await openSportSession(page);
    await toFirstExercise(page);
    name = await page.getByRole('heading', { level: 2 }).innerText();
    for (let set = 0; set < 2; set += 1) {
      // Un peu plus lourd chaque semaine, série par série (charge préremplie : la dernière).
      if (set === 0) {
        await page.getByRole('button', { name: /^Modifier la charge/ }).click();
        const plus = page.getByRole('button', { name: 'Plus : Charge' });
        for (let k = 0; k < (week === 0 ? 8 : 1); k += 1) await plus.click();
      }
      await page.getByRole('button', { name: /Valider la série/ }).click();
      await page.getByRole('button', { name: 'Passer' }).click();
    }
    await page.getByRole('button', { name: 'Quitter la séance' }).click();
    await page.getByRole('button', { name: 'Terminer maintenant' }).click();
    await page.getByRole('button', { name: 'Terminer la séance' }).click();
    await expect(page.getByRole('heading', { name: /Bravo/ })).toBeVisible();
    await page.getByRole('link', { name: 'Retour à ma semaine' }).click();
    await dismissCelebration(page);
  }
  await page.getByRole('button', { name: 'Mes séances' }).click();
  const history = page.getByRole('dialog', { name: 'Mes séances' });
  await history.getByRole('button', { name: new RegExp(`^${name} :`) }).click();
  await expect(page.getByRole('dialog', { name: `Progression : ${name}` })).toBeVisible();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'docs/captures/progression.png' });
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');

  await showSportSpace(page, 'Programmes');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/captures/programmes.png' });
  const express = page.getByRole('region', { name: 'Liste des séances express' });
  await express.evaluate((el) => {
    el.scrollLeft = 0;
  });
  await page.screenshot({
    path: 'docs/captures/seances-express.png',
    clip: { x: 0, y: 0, width: 412, height: 420 },
  });
  await page
    .getByRole('region', { name: 'Liste des programmes guidés' })
    .getByRole('button', { name: /^Débuter en 4 semaines/ })
    .click();
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'docs/captures/programme.png' });
  await page.getByRole('button', { name: 'Commencer', exact: true }).click();
  await expect(page.getByTestId('program-banner')).toBeVisible();
  // Le message « C'est parti » s'efface avant la capture.
  await page.clock.runFor(8000);
  await expect(page.getByText(/^C’est parti/)).toHaveCount(0);
  await page.screenshot({ path: 'docs/captures/sport-programme-semaine.png' });
});
