import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp, TEST_PROFILE } from '../testing/renderApp';
import { resetPageFocusForTests } from '../components/Page';

describe('<App />', () => {
  beforeEach(() => {
    resetPageFocusForTests();
  });

  it('sans profil, démarre sur l’onboarding, sans onglets ni quiz', async () => {
    renderApp({ quiz: true });
    expect(await screen.findByRole('heading', { name: 'Tu as quel âge ?' })).toBeVisible();
    expect(screen.queryByRole('navigation', { name: 'Navigation principale' })).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.hash).toBe('#/bienvenue');
  });

  it('onboarding complet → menu de la semaine affiché', async () => {
    const { user, ports } = renderApp();
    const ask = (name: string | RegExp) => screen.findByRole('heading', { name, level: 1 });
    const next = () => user.click(screen.getByRole('button', { name: 'Continuer' }));
    const skip = () => user.click(screen.getByRole('button', { name: 'Passer' }));

    // « Continuer » sans réponse affiche l'erreur douce de la question.
    await ask('Tu as quel âge ?');
    await next();
    expect(screen.getByText('Ce champ nous aide à ajuster tes portions.')).toBeVisible();

    await user.type(screen.getByLabelText('Âge'), '34');
    await next();
    await ask('Tu es…');
    await user.click(screen.getByRole('radio', { name: 'Homme' }));
    await next();
    await ask('Ta taille et ton poids ?');
    await user.type(screen.getByLabelText('Taille'), '170');
    await user.type(screen.getByLabelText('Poids'), '68,5');
    await next();
    await ask('Tu bouges comment au quotidien ?');
    await user.click(screen.getByRole('radio', { name: /Actif/ }));
    // Le titre de l'écran prend le focus à chaque écran.
    expect(await ask(/condition de santé/)).toHaveFocus();
    await skip();

    await ask('Quel est ton objectif ?');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '6');
    await user.click(screen.getByRole('radio', { name: /Rééquilibrer/ }));
    await ask('Tu manges comment ?');
    await user.click(screen.getByRole('radio', { name: /Omnivore/ }));
    expect(screen.getByText(/ne sont pas prises en compte/)).toBeVisible();
    await user.click(screen.getByRole('checkbox', { name: /Arachides/ }));
    await next();

    await ask(/aimes, ou pas/);
    await user.click(
      within(screen.getByRole('group', { name: 'J’adore' })).getByRole('checkbox', {
        name: /Tomate/,
      }),
    );
    await next();

    await ask('Comment tu t’organises ?');
    await user.click(screen.getByRole('button', { name: 'Une personne de plus' }));
    expect(screen.getByLabelText('Combien êtes-vous à table ?')).toHaveValue('2');
    await user.click(screen.getByRole('button', { name: 'Voir mon menu' }));

    expect(await screen.findByRole('heading', { name: 'Ma semaine' })).toBeVisible();
    // Les repas du jour à l'écran (déjeuner et dîner), les 7 jours dans le bandeau.
    expect((await screen.findAllByTestId('meal'))[0]).toBeVisible();
    expect(screen.getAllByRole('tab', { name: /novembre/ })).toHaveLength(7);
    expect(ports.state.plans.size).toBe(1);
    const tabs = within(screen.getByRole('navigation', { name: 'Navigation principale' }));
    expect(tabs.getAllByRole('link').map((l) => l.textContent)).toEqual([
      'Semaine',
      'Sport',
      'Moi',
    ]);
    // Les Courses font partie de la Nourriture : sélecteur « Menu · Courses » en haut de la Semaine.
    const food = within(screen.getByRole('navigation', { name: 'Nourriture' }));
    expect(food.getByRole('link', { name: 'Menu' })).toHaveAttribute('aria-current', 'page');
    expect(food.getByRole('link', { name: /^Courses/ })).toBeVisible();
    expect(ports.state.profile).toMatchObject({
      age: 34,
      sex: 'homme',
      weightKg: 68.5,
      activity: 'modere',
      allergens: ['arachides'],
      likes: ['tomate'],
      householdSize: 2,
    });
    // Stockage persistant demandé à la fin de l'onboarding.
    expect(ports.state.settings.persistenceGranted).toBe(true);
    expect(document.title).toBe('Ma semaine · Nutry');
  });

  it('à l’étape 1, Nutry accueille la personne', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Tu as quel âge ?' });
    expect(screen.getByRole('img', { name: /^Nutry, la petite boule/ })).toBeVisible();
    expect(screen.getByText(/Salut, moi c’est Nutry/)).toBeVisible();
  });

  it('un geste fait gagner un accessoire : célébration, puis acquittement', async () => {
    const { user, ports } = renderApp({ profile: TEST_PROFILE });
    await screen.findAllByTestId('meal');
    await user.click(screen.getAllByRole('button', { name: 'J’ai aimé' })[0] as HTMLElement);
    const dialog = await screen.findByRole('dialog', { name: 'Bravo !' });
    expect(within(dialog).getByText(/Nutry a gagné la feuille sur la tête !/)).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Génial !' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(ports.state.companion.acknowledgedBest).toBe(1);
  });

  it('navigue entre les onglets, titre et focus suivent la route', async () => {
    const { user } = renderApp({ profile: TEST_PROFILE });
    await screen.findByRole('heading', { name: 'Ma semaine' });
    await user.click(screen.getByRole('link', { name: /^Courses/ }));
    const heading = await screen.findByRole('heading', { name: 'Mes courses', level: 1 });
    expect(heading).toHaveFocus();
    expect(document.title).toBe('Mes courses · Nutry');
    // Courses reste dans l'onglet Semaine ; on revient au menu en un toucher.
    expect(screen.getByRole('link', { name: 'Semaine' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: /^Courses/ })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('link', { name: 'Menu' }));
    expect(await screen.findByRole('heading', { name: 'Ma semaine', level: 1 })).toBeVisible();
    await user.click(screen.getByRole('link', { name: /^Courses/ }));
    await screen.findByRole('heading', { name: 'Mes courses', level: 1 });
    await user.click(screen.getByRole('link', { name: 'Moi' }));
    // « Moi », puis « Chez Nutry » dès que la maison est chargée (ADR 0016).
    expect(
      await screen.findByRole('heading', { name: /^(Moi|Chez Nutry)$/, level: 1 }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Moi' })).toHaveAttribute('aria-current', 'page');
    expect(screen.queryByRole('link', { name: 'Progrès' })).toBeNull();
    // Anciennes adresses : Profil et Progrès mènent à « Moi ».
    window.location.hash = '#/progres';
    await waitFor(() => {
      expect(window.location.hash).toBe('#/moi');
    });
  });

  it('le lien d’évitement déplace le focus sur le contenu', async () => {
    const { user } = renderApp({ profile: TEST_PROFILE });
    await screen.findByRole('heading', { name: 'Ma semaine' });
    await user.click(screen.getByRole('link', { name: 'Aller au contenu' }));
    expect(screen.getByRole('main')).toHaveFocus();
    expect(window.location.hash).toBe('#/semaine');
  });
});
