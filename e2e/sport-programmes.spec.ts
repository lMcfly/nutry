import { expect, test } from './fixtures';
import {
  completeOnboarding,
  completeSportOnboarding,
  dismissQuiz,
  openSportSession,
  seriousViolations,
  showSportSpace,
  toFirstExercise,
} from './helpers';

/**
 * Sport, complément « progression et programmes » (ADR 0015) : « +15 s » pendant le repos,
 * courbe de progression (Mes séances, tuto), programmes guidés (choix, suivi, bandeau, quitter)
 * et séances express lancées en un toucher.
 */

test('repos : « +15 s » rallonge le minuteur, « Passer » reste l’action principale', async ({
  page,
}) => {
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await openSportSession(page);
  await toFirstExercise(page);
  await page.getByRole('button', { name: /Valider la série/ }).click();
  const rest = page.getByRole('region', { name: 'Repos' });
  await expect(rest).toBeVisible();
  const seconds = async () => {
    const [m, s] = ((await rest.getByRole('timer').innerText()) || '0:00').split(':');
    return Number(m) * 60 + Number(s);
  };
  const before = await seconds();
  await rest.getByRole('button', { name: '+15 s de repos' }).click();
  expect(await seconds()).toBeGreaterThanOrEqual(before + 13);
  await rest.getByRole('button', { name: 'Passer' }).click();
  await expect(rest).toHaveCount(0);
});

test('courbe de progression : Mes séances et tuto d’un exercice déjà pratiqué', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await openSportSession(page);
  await toFirstExercise(page);
  const name = await page.getByRole('heading', { level: 2 }).innerText();
  await page.getByRole('button', { name: /Valider la série/ }).click();
  await page.getByRole('button', { name: 'Passer' }).click();
  await page.getByRole('button', { name: /Valider la série/ }).click();
  await page.getByRole('button', { name: 'Passer' }).click();
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await page.getByRole('button', { name: 'Terminer maintenant' }).click();
  await page.getByRole('button', { name: 'Terminer la séance' }).click();
  await expect(page.getByRole('heading', { name: /Bravo/ })).toBeVisible();
  await page.getByRole('link', { name: 'Retour à ma semaine' }).click();

  // Mes séances : la progression des exercices les plus pratiqués.
  await page.getByRole('button', { name: 'Mes séances' }).click();
  const history = page.getByRole('dialog', { name: 'Mes séances' });
  await expect(history.getByRole('heading', { name: 'Ma progression' })).toBeVisible();
  await history.getByRole('button', { name: new RegExp(`^${name} : .*Voir la courbe`) }).click();
  const chart = page.getByRole('dialog', { name: `Progression : ${name}` });
  await expect(chart.getByText(/^Première fois le /)).toBeVisible();
  // Le graphique a son tableau pour les lecteurs d'écran, et chaque point se choisit au clavier.
  await expect(chart.getByRole('table', { name: `Séances de ${name}` })).toBeAttached();
  await chart.getByRole('button', { name: /dernière séance/ }).focus();
  await page.keyboard.press('Enter');
  await expect(chart.getByText(/Série 1 : /)).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');

  // Le détail des séries d'une séance passée.
  await history
    .getByRole('button', { name: /^Séries de la séance du / })
    .first()
    .click();
  await expect(history.getByRole('list', { name: 'Séries' })).toContainText('Série 1 :');
  await page.keyboard.press('Escape');

  // Le tuto de l'exercice gagne un onglet « Progrès ».
  await showSportSpace(page, 'Exercices');
  await page.getByRole('searchbox').fill(name);
  await page
    .getByRole('button', { name: new RegExp(`^${name}`) })
    .first()
    .click();
  const tuto = page.getByRole('dialog', { name: `Tuto : ${name}` });
  await tuto.getByRole('tab', { name: 'Progrès' }).click();
  await expect(tuto.getByText(/^Première fois le /)).toBeVisible();
});

test('programmes : choisir, suivre (bandeau « Semaine 1 sur 4 »), quitter ; séance express en un toucher', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await showSportSpace(page, 'Programmes');

  // Les programmes guidés, et ce qui ne convient pas est grisé avec la raison.
  const list = page.getByRole('region', { name: 'Liste des programmes guidés' });
  await expect(list.getByRole('button', { name: /^Débuter en 4 semaines/ })).toBeVisible();
  await expect(list.getByRole('button', { name: /^Haut du corps en salle/ })).toContainText(
    'Il te faut',
  );
  expect(await seriousViolations(page)).toEqual([]);

  // La reprise après grossesse : rappel bien visible, confirmation avant de commencer.
  await list.getByRole('button', { name: /^Reprise après grossesse/ }).click();
  const reprise = page.getByRole('dialog', { name: 'Reprise après grossesse' });
  await expect(reprise.getByText(/feu vert de ta sage-femme ou de ton médecin/)).toBeVisible();
  await expect(reprise.getByRole('button', { name: 'Commencer', exact: true })).toBeDisabled();
  await page.keyboard.press('Escape');

  // Fiche, puis « Commencer » : le programme remplace le planning de « Ma semaine ».
  await list.getByRole('button', { name: /^Débuter en 4 semaines/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Débuter en 4 semaines' });
  await expect(sheet.getByRole('heading', { name: 'Semaine après semaine' })).toBeVisible();
  await expect(sheet.getByText('Corps entier A', { exact: true })).toBeVisible();
  await sheet.getByRole('button', { name: 'Commencer', exact: true }).click();
  const banner = page.getByTestId('program-banner');
  await expect(banner).toHaveText('Programme : Débuter en 4 semaines · Semaine 1 sur 4');
  await expect(
    page.getByRole('navigation', { name: 'Sport' }).getByRole('link', { name: 'Ma semaine' }),
  ).toHaveAttribute('aria-current', 'page');

  // Le bandeau rouvre la fiche, d'où l'on quitte le programme : le planning automatique revient.
  await banner.click();
  const again = page.getByRole('dialog', { name: 'Débuter en 4 semaines' });
  await again.getByRole('button', { name: 'Quitter le programme' }).click();
  await expect(
    page.getByRole('navigation', { name: 'Sport' }).getByRole('link', { name: 'Ma semaine' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText(/^Semaine \d sur \d$/)).toBeVisible();
  await expect(page.getByTestId('program-banner')).toHaveCount(0);

  // Séance express : un toucher et la séance s'ouvre.
  await showSportSpace(page, 'Programmes');
  await page
    .getByRole('region', { name: 'Liste des séances express' })
    .getByRole('button', { name: /^Lancer « Pause bureau »/ })
    .click();
  await expect(page.getByRole('progressbar', { name: 'Progression de la séance' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Pause bureau', level: 1 })).toBeVisible();
});
