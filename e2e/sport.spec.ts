import { expect, test } from './fixtures';
import {
  completeOnboarding,
  completeSportOnboarding,
  dayTabs,
  dismissCelebration,
  dismissQuiz,
  openSportSession,
  pickSportDay,
  seriousViolations,
  setActivitySedentary,
  showSportSpace,
  sportDayTabs,
  toFirstExercise,
} from './helpers';

/**
 * Parcours Sport (ADR 0015) : onboarding Sport → semaine d'entraînement → séance (séries
 * validées, minuteur de repos, tuto, douleur) → fin, avec Nutry et la série du jour.
 */
test('parcours sport : onboarding, séance guidée, minuteur, tuto, douleur, fin', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);

  // Trois onglets, dans l'ordre.
  const nav = page.getByRole('navigation', { name: 'Navigation principale' });
  await expect(nav.getByRole('link')).toHaveText(['Semaine', 'Sport', 'Moi']);

  await completeSportOnboarding(page);
  await showSportSpace(page, 'Ma semaine');
  await expect(page.getByRole('note')).toContainText('Nutry ne remplace pas un coach');
  await expect(sportDayTabs(page)).toHaveCount(7);
  // Trois jours de séance repérés dans le bandeau du Sport…
  const tabs = await sportDayTabs(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-label') ?? ''),
  );
  expect(tabs.filter((l) => !l.endsWith(', repos'))).toHaveLength(3);
  // …et dans celui de la Semaine, sans en changer la hauteur.
  await page.getByRole('link', { name: 'Semaine', exact: true }).click();
  await expect(dayTabs(page).filter({ hasText: /./ })).toHaveCount(7);
  await expect(page.getByRole('tab', { name: /jour de séance/ })).toHaveCount(3);
  await page.getByRole('link', { name: 'Sport' }).click();

  // Séance : mode concentré, sans barre d'onglets.
  await openSportSession(page);
  await expect(nav).toHaveCount(0);
  await expect(page.getByText(/^Échauffement · 1 sur/)).toBeVisible();
  await toFirstExercise(page);
  const firstName = await page.getByRole('heading', { level: 2 }).innerText();

  // Un seul bouton principal : « Valider la série » ; la saisie est préremplie, un toucher sur
  // la valeur l'ouvre.
  await expect(page.getByRole('button', { name: 'Exercice suivant' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Plus : Répétitions' })).toHaveCount(0);
  await page.getByRole('button', { name: /^Modifier (les répétitions|la durée)/ }).click();
  await page.getByRole('button', { name: /^Plus : (Répétitions|Secondes)/ }).click();
  await page.getByRole('button', { name: 'Valider la série 1' }).click();
  // Pendant le repos, le minuteur prend la place avec juste « Passer ».
  const rest = page.getByRole('region', { name: 'Repos' });
  await expect(rest.getByRole('timer')).toBeVisible();
  // « Passer », et « +15 s » discret à côté.
  await expect(rest.getByRole('button')).toHaveCount(2);
  await expect(rest.getByRole('button', { name: '+15 s de repos' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Valider la série/ })).toHaveCount(0);
  await rest.getByRole('button', { name: 'Passer' }).click();
  await expect(rest).toBeHidden();
  await expect(page.getByRole('button', { name: /^Série 1 sur \d, faite/ })).toBeVisible();

  // Le tuto, comme une fiche recette : mannequin et essentiel en haut, consignes à cocher,
  // conseils et lien YouTube sortant dans leur onglet.
  await page.getByRole('button', { name: 'Voir le tuto' }).click();
  const tuto = page.getByRole('dialog', { name: `Tuto : ${firstName}` });
  await expect(tuto.getByRole('list', { name: 'Consignes' })).toBeVisible();
  await expect(tuto.locator('[data-tuto-figure] [data-figure]').first()).toBeVisible();
  await tuto.getByRole('tab', { name: 'Conseils' }).click();
  const video = tuto.getByRole('link', { name: /^Voir une vidéo/ });
  await expect(video).toHaveAttribute(
    'href',
    /^https:\/\/www\.youtube\.com\/results\?search_query=/,
  );
  await expect(video).toHaveAttribute('rel', 'noopener noreferrer');
  await expect(video).toHaveAttribute('target', '_blank');
  await tuto.getByRole('button', { name: 'Fermer le tuto' }).click();
  // Retour à la séance, au même endroit.
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(firstName);
  await expect(page.getByRole('button', { name: /^Série 1 sur \d, faite/ })).toBeVisible();

  // « Ça fait mal » : confirmation, messages, remplacement.
  await page.getByRole('button', { name: 'Ça fait mal' }).click();
  await page.getByRole('button', { name: 'Oui, ça fait mal' }).click();
  const care = page.getByRole('dialog', { name: 'Prends soin de toi' });
  await expect(care).toContainText('Arrête cet exercice');
  await expect(care).toContainText('appelle le 15');
  await care.getByRole('button', { name: /D’accord/ }).click();
  await expect(page.getByRole('heading', { level: 2 })).not.toHaveText(firstName);

  // Une série du remplaçant, puis fin de séance.
  await page.getByRole('button', { name: 'Valider la série 1' }).click();
  await page.getByRole('region', { name: 'Repos' }).getByRole('button', { name: 'Passer' }).click();
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  await page.getByRole('button', { name: 'Terminer maintenant' }).click();
  const effort = page.getByRole('dialog', { name: 'Comment c’était ?' });
  await effort.getByText('Correct').click();
  await effort.getByRole('button', { name: 'Terminer la séance' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: /Bravo, séance terminée/ }),
  ).toBeVisible();
  await expect(page.getByText(/Nutry gagne/)).toContainText('le bandeau');
  await expect(page.getByRole('img', { name: /^Nutry/ })).toBeVisible();

  await page.getByRole('link', { name: 'Retour à ma semaine' }).click();
  await dismissCelebration(page);
  await expect(page.getByText('1 séance sur 3')).toBeVisible();
  await pickSportDay(page, true);
  await expect(page.getByRole('button', { name: 'Revoir la séance' })).toBeVisible();

  // Historique : la séance faite.
  await page.getByRole('button', { name: 'Mes séances' }).click();
  const history = page.getByRole('dialog', { name: 'Mes séances' });
  await expect(history).toContainText('1 séance terminée');
  expect(await seriousViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');

  // Rechargement : tout est gardé (l'adresse garde l'espace « Ma semaine »).
  await page.reload();
  await expect(page.getByText('1 séance sur 3')).toBeVisible();
});

test('séance au clavier seulement, axe sans violation sérieuse', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  expect(await seriousViolations(page)).toEqual([]);
  await openSportSession(page);
  expect(await seriousViolations(page)).toEqual([]);
  await toFirstExercise(page);
  const validate = page.getByRole('button', { name: 'Valider la série 1' });
  await validate.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Repos' })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.getByRole('button', { name: 'Passer' }).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Voir le tuto' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog', { name: /^Tuto/ })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Voir le tuto' })).toBeFocused();
  // Étapes au clavier : petites flèches de part et d'autre du mannequin.
  const name = await page.getByRole('heading', { level: 2 }).innerText();
  await page.getByRole('button', { name: 'Étape suivante' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).not.toHaveText(name);
  await page.getByRole('button', { name: 'Étape précédente' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(name);
  // « Ça fait mal » en deux touchers au plus.
  await page.getByRole('button', { name: 'Ça fait mal' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alertdialog', { name: 'Ça fait mal ?' })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  await page.keyboard.press('Escape');
});

test('séance : un glissement passe à l’étape suivante, toucher le mannequin ouvre le tuto', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await openSportSession(page);
  await expect(page.getByText(/^Échauffement · 1 sur/)).toBeVisible();
  const box = await page.getByTestId('swipeable').boundingBox();
  if (!box) throw new Error('pas de mannequin');
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width * 0.8, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.2, y, { steps: 6 });
  await page.mouse.up();
  await expect(page.getByText(/^Échauffement · 2 sur/)).toBeVisible();
  await page.waitForTimeout(500);
  await page.getByRole('button', { name: /^Tuto en grand : / }).click();
  await expect(page.getByRole('dialog', { name: /^Tuto/ })).toBeVisible();
});

test('niveau d’activité suggéré (d’un cran), refusable, et accessoires de sport de Nutry', async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);

  // Niveau « Un peu actif » déclaré, programme de 90 min : rien à proposer.
  await page.getByRole('link', { name: 'Moi' }).click();
  await expect(page.getByRole('button', { name: 'Personnaliser Nutry' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Niveau d’activité' })).toHaveCount(0);

  // « Sédentaire » : la carte propose le niveau suivant seulement, sans rien changer.
  await setActivitySedentary(page);
  const card = page.getByRole('region', { name: 'Niveau d’activité' });
  expect(await seriousViolations(page)).toEqual([]);
  await card.getByRole('button', { name: /pourrait monter d’un cran/ }).click();
  const proposal = page.getByRole('dialog', { name: /pourrait monter d’un cran/ });
  await expect(proposal).toContainText('« sédentaire » pourrait passer à « un peu actif »');
  expect(await seriousViolations(page)).toEqual([]);
  await proposal.getByRole('button', { name: 'Non merci' }).click();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Personnaliser Nutry' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Niveau d’activité' })).toHaveCount(0);

  // Accessoires de sport : verrouillés « à N séances » tant que les séances ne sont pas faites.
  await page.getByRole('button', { name: 'Personnaliser Nutry' }).click();
  const sheet = page.getByRole('dialog', { name: 'Personnaliser Nutry' });
  await sheet.getByRole('tab', { name: 'Sport' }).click();
  await expect(
    sheet.getByRole('button', { name: /Bandeau, verrouillé, à 1 séance/ }),
  ).toBeVisible();
  await expect(
    sheet.getByRole('button', { name: /Médaille, verrouillé, à 20 séances/ }),
  ).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
});

test('bibliothèque : silhouette au clavier, liste d’un muscle, tuto, filtre mémorisé, axe', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await showSportSpace(page, 'Exercices');

  // Une seule silhouette, retournable (Face / Dos) ; chaque muscle est un bouton nommé,
  // atteignable au clavier, qui se colore et se nomme au focus.
  await expect(page.getByRole('group', { name: 'Muscles, de face' })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);
  const modes = page.getByRole('group', { name: 'Affichage des muscles' });
  await modes.getByRole('button', { name: 'Dos' }).click();
  await expect(modes.getByRole('button', { name: 'Dos' })).toHaveAttribute('aria-pressed', 'true');
  const back = page.getByRole('group', { name: 'Muscles, de dos' });
  await expect(page.getByRole('group', { name: 'Muscles, de face' })).toHaveCount(0);
  const dos = back.getByRole('button', { name: /^Dos, \d+ exercices/ });
  await dos.focus();
  await expect(page.getByText(/^Dos · \d+ exercices$/)).toBeVisible();
  await page.keyboard.press('Enter');
  const list = page.getByRole('region', { name: /^Dos · \d+ exercices/ });
  await expect(list).toBeVisible();
  expect(await list.getByRole('listitem').count()).toBeGreaterThan(5);
  // Liste longue : rangée en sections par matériel.
  await expect(list.getByRole('heading', { name: 'Sans matériel' })).toBeVisible();
  expect(await seriousViolations(page)).toEqual([]);

  // Toucher un exercice ouvre le tuto existant.
  await list
    .getByRole('button', { name: /voir le tuto/ })
    .first()
    .click();
  await expect(page.getByRole('dialog', { name: /^Tuto/ })).toBeVisible();
  await page.getByRole('button', { name: 'Fermer le tuto' }).click();

  // Filtre « Machines » (feuille « Filtres ») : la liste ne garde que des machines, la
  // pastille compte un filtre ; il est mémorisé.
  await page.getByRole('button', { name: 'Filtres' }).click();
  const filters = page.getByRole('dialog', { name: 'Filtres' });
  const chips = filters.getByRole('group', { name: 'Filtrer par matériel' });
  await chips.getByRole('button', { name: /^Machines/ }).click();
  await expect(chips.getByRole('button', { name: /^Machines/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await seriousViolations(page)).toEqual([]);
  await filters.getByRole('button', { name: /^Voir \d+ exercices?$/ }).click();
  await expect(page.getByRole('button', { name: 'Filtres, 1 actif' })).toBeVisible();
  const metas = await list.getByRole('button', { name: /voir le tuto/ }).allInnerTexts();
  expect(metas.length).toBeGreaterThan(0);
  for (const text of metas) expect(text).toMatch(/machine|poulie/i);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Filtres, 1 actif' })).toBeVisible();

  // L'autre voie que la silhouette : la liste des groupes, en grosses puces.
  await page
    .getByRole('group', { name: 'Affichage des muscles' })
    .getByRole('button', { name: 'Liste' })
    .click();
  await page
    .getByRole('list', { name: 'Groupes musculaires' })
    .getByRole('button', { name: /^Pectoraux, \d+ exercices?/ })
    .click();
  await expect(page.getByRole('region', { name: /^Pectoraux · / })).toBeVisible();

  // Recherche par nom.
  await page.getByRole('searchbox', { name: 'Chercher un exercice' }).fill('presse');
  await expect(page.getByRole('list', { name: /^Recherche/ })).toContainText(/Presse/i);
  expect(await seriousViolations(page)).toEqual([]);
});

test('créer une séance en trois touchers, la retoucher, la lancer', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await showSportSpace(page, 'Exercices');

  await page.getByRole('button', { name: 'Créer ma séance' }).click();
  const sheet = page.getByRole('dialog', { name: 'Créer ma séance' });
  // 1. les muscles, 2. la durée (le matériel du profil est déjà coché), 3. « Créer ma séance ».
  await sheet.getByRole('button', { name: 'Pectoraux' }).click();
  await sheet.getByText('20 min', { exact: true }).click();
  await sheet.getByRole('button', { name: 'Créer ma séance' }).click();
  const preview = page.getByRole('dialog', { name: 'Pecs' });
  await expect(preview).toContainText(/Environ \d+ min/);
  expect(await seriousViolations(page)).toEqual([]);

  // Retirer puis ajouter un exercice à la main.
  const remove = preview.getByRole('button', { name: /^Retirer/ });
  const before = await remove.count();
  await remove.first().click();
  await expect(remove).toHaveCount(before - 1);
  await preview.getByRole('button', { name: 'Ajouter un exercice' }).click();
  await preview
    .getByRole('button', { name: /^Ajouter (?!un exercice)/ })
    .first()
    .click();
  await expect(remove).toHaveCount(before);

  await preview.getByRole('button', { name: 'Lancer la séance' }).click();
  await expect(page.getByRole('progressbar', { name: 'Progression de la séance' })).toBeVisible();
  await page.getByRole('button', { name: 'Quitter la séance' }).click();
  const keep = page.getByRole('button', { name: 'Reprendre plus tard' });
  if (await keep.isVisible()) await keep.click();
  // La séance est dans « Ma semaine », aujourd'hui.
  await showSportSpace(page, 'Ma semaine');
  // Un jour de séance « pecs » prévue, l'onglet et la séance du jour la nomment tous deux.
  await expect(
    page
      .getByRole('tab', { name: 'Pecs', exact: true })
      .or(page.getByTestId('sport-session').filter({ hasText: 'Pecs' }))
      .first(),
  ).toBeVisible();
});

test('style par groupe musculaire : la semaine alterne pecs, dos, jambes', async ({ page }) => {
  test.setTimeout(90_000);
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page, undefined, {
    level: 'Intermédiaire',
    style: 'Par groupe musculaire',
    gear: ['Petit matériel'],
  });
  await showSportSpace(page, 'Ma semaine');
  const titles = await sportDayTabs(page).evaluateAll((els) =>
    els.map((el) => el.getAttribute('aria-label') ?? '').filter((l) => !l.endsWith(', repos')),
  );
  expect(titles).toHaveLength(3);
  const all = titles.join(' | ');
  expect(all).toMatch(/Pecs, épaules et triceps/);
  expect(all).toMatch(/Dos et biceps/);
  expect(all).toMatch(/Jambes et abdos/);

  // Le matériel se change d'un toucher (menu « Plus d’options ») : le programme se régénère.
  await page.getByRole('button', { name: 'Plus d’options' }).click();
  await page.getByRole('button', { name: /^Mon matériel/ }).click();
  const gear = page.getByRole('group', { name: 'Mon matériel' });
  await gear.getByRole('button', { name: 'Machines' }).click();
  await expect(gear.getByRole('button', { name: 'Machines' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await seriousViolations(page)).toEqual([]);
});

test('tuto : la vignette voyage jusqu’à la fiche (View Transitions) et y revient', async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('./');
  await completeOnboarding(page);
  await dismissQuiz(page);
  await completeSportOnboarding(page);
  await showSportSpace(page, 'Exercices');
  // Note, à chaque transition, qui porte le nom partagé avant et après la mise à jour.
  await page.evaluate(() => {
    const original = document.startViewTransition.bind(document);
    const log: string[] = [];
    Object.assign(window, { transitionLog: log });
    const owner = () => {
      const named = document.querySelector('.vt-exercise');
      if (!named) return 'personne';
      return named.hasAttribute('data-tuto-figure') ? 'fiche' : 'vignette';
    };
    document.startViewTransition = ((update: () => Promise<void>) => {
      log.push(owner());
      const transition = original(update);
      void transition.updateCallbackDone.then(() => {
        log.push(owner());
      });
      return transition;
    }) as typeof document.startViewTransition;
  });
  const transitions = () =>
    page.evaluate(() => (window as unknown as { transitionLog: string[] }).transitionLog);
  await page
    .getByRole('group', { name: 'Muscles, de face' })
    .getByRole('button', { name: /^Pectoraux,/ })
    // Toucher l'étiquette du muscle (la dernière forme de la zone).
    .locator('rect')
    .last()
    .click();
  const list = page.getByRole('region', { name: /^Pectoraux · / });
  await list
    .getByRole('button', { name: /voir le tuto/ })
    .first()
    .click();
  const tuto = page.getByRole('dialog', { name: /^Tuto : / });
  await expect(tuto.getByRole('list', { name: 'Consignes' })).toBeVisible();
  await expect.poll(transitions).toEqual(['vignette', 'fiche']);
  await tuto.getByRole('button', { name: 'Fermer le tuto' }).click();
  await expect(tuto).toBeHidden();
  // Au retour, le mannequin revient dans sa vignette.
  await expect.poll(transitions).toEqual(['vignette', 'fiche', 'fiche', 'vignette']);
  await expect(page.locator('.vt-exercise')).toHaveCount(0);
  await expect(list).toBeVisible();
});
