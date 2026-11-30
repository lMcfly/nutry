import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Recipe } from '@domain/recipe';
import { FIXTURE_RECIPES } from '@domain/testing/fixtures';
import { DISLIKED_TOAST, REPLACE_NOW_LABEL, WeekPage } from './WeekPage';
import { CelebrationProvider } from '../features/companion/Celebration';
import { TEST_PROFILE, renderScreen } from '../testing/renderApp';

/** La grande carte du repas sélectionné (une seule à la fois). */
async function currentMeal() {
  return screen.findByTestId('meal');
}

/** Ouvre le menu « ⋯ » de la semaine (Frigo vide, équilibre, nouveau menu…). */
async function openMenu(user: ReturnType<typeof renderScreen>['user']) {
  await user.click(await screen.findByRole('button', { name: 'Plus d’options' }));
  return screen.findByRole('dialog', { name: 'Cette semaine' });
}

const mealId = (el: HTMLElement) => el.getAttribute('data-meal-id');

/**
 * jsdom n'a pas de mise en page : on simule celle du carrousel. Les cartes font 280 px, au pas de
 * 290 px, dans une piste de 360 px ; `position` est le défilement exprimé en cartes (1 = une carte).
 */
function mockCarouselLayout(track: HTMLElement, position: number) {
  const rect = (left: number, width: number) =>
    ({
      left,
      width,
      right: left + width,
      top: 0,
      bottom: 100,
      height: 100,
      x: left,
      y: 0,
    }) as DOMRect;
  track.getBoundingClientRect = () => rect(0, 360);
  Array.from(track.children).forEach((slide, i) => {
    (slide as HTMLElement).getBoundingClientRect = () => rect(40 + (i - position) * 290, 280);
  });
}

describe('<WeekPage />', () => {
  it('affiche le repas du jour, épuré, et les accès rapides dans le menu', async () => {
    const { user } = renderScreen(<WeekPage />);
    const meal = await currentMeal();
    // Une seule grande carte ; le bandeau des 7 jours, aujourd'hui (lundi 23) sélectionné.
    expect(screen.getAllByTestId('meal')).toHaveLength(1);
    expect(mealId(meal)).toBe('0-dejeuner');
    expect(screen.getAllByRole('tab', { name: /\d{2} novembre/ })).toHaveLength(7);
    expect(screen.getByRole('tab', { name: 'Lundi 23 novembre, aujourd’hui' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // Onglets repas du jour : déjeuner sélectionné, dîner disponible.
    expect(screen.getByRole('tab', { name: 'Déjeuner' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Dîner' })).toBeVisible();
    // Carte épurée : pas de jauges (elles sont dans la recette), toute la carte mène à la recette.
    expect(within(meal).queryAllByRole('meter')).toHaveLength(0);
    expect(within(meal).getByText(/Pourquoi ce plat \?/)).toBeVisible();
    expect(within(meal).getByRole('link', { name: /^Voir la recette/ })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/recette\//),
    );
    const menu = await openMenu(user);
    expect(within(menu).getByRole('link', { name: /Frigo vide/ })).toHaveAttribute(
      'href',
      '/frigo',
    );
    expect(document.body.textContent).not.toMatch(/kcal/);
  });

  it('l’équilibre de la semaine s’ouvre dans une feuille avec ses 4 jauges', async () => {
    const { user } = renderScreen(<WeekPage />);
    await currentMeal();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole('button', { name: 'Équilibre de la semaine' }));
    const sheet = await screen.findByRole('dialog', { name: 'L’équilibre de ta semaine' });
    expect(within(sheet).getAllByRole('meter')).toHaveLength(4);
  });

  it('change de jour et de repas : bandeau, onglets, boutons précédent et suivant', async () => {
    const { user } = renderScreen(<WeekPage />);
    const first = await currentMeal();
    expect(mealId(first)).toBe('0-dejeuner');

    await user.click(screen.getByRole('tab', { name: 'Dîner' }));
    expect(mealId(await currentMeal())).toBe('0-diner');

    // Le jour suivant garde le repas choisi (dîner).
    await user.click(screen.getByRole('tab', { name: 'Mardi 24 novembre' }));
    expect(mealId(await currentMeal())).toBe('1-diner');
    expect(screen.getByRole('tab', { name: 'Mardi 24 novembre' })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    await user.click(screen.getByRole('button', { name: 'Repas suivant' }));
    expect(mealId(await currentMeal())).toBe('2-dejeuner');
    await user.click(screen.getByRole('button', { name: 'Repas précédent' }));
    expect(mealId(await currentMeal())).toBe('1-diner');
  });

  it('les flèches du clavier parcourent les jours', async () => {
    const { user } = renderScreen(<WeekPage />);
    await currentMeal();
    screen.getByRole('tab', { name: 'Lundi 23 novembre, aujourd’hui' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Mardi 24 novembre' })).toHaveFocus();
    expect(mealId(await currentMeal())).toBe('1-dejeuner');
    await user.keyboard('{End}');
    expect(mealId(await currentMeal())).toBe('6-dejeuner');
  });

  it('téléphone : carrousel avec la carte du repas au centre et les voisines en aperçu inerte', async () => {
    renderScreen(<WeekPage />);
    const meal = await currentMeal();
    const carousel = screen.getByRole('group', { name: /Repas de la semaine/ });
    expect(carousel).toHaveAttribute('aria-roledescription', 'carrousel');
    // Une seule carte active ; la précédente et la suivante dépassent, inertes et masquées.
    expect(screen.getAllByTestId('meal')).toHaveLength(1);
    const peeks = screen.getAllByTestId('meal-peek');
    expect(peeks.map(mealId)).toEqual(['0-diner', '1-dejeuner']);
    for (const peek of peeks) expect(peek.closest('[inert]')).not.toBeNull();
    expect(meal.closest('[inert]')).toBeNull();
    // Chaque repas est annoncé « Dîner, mardi ».
    expect(within(carousel).getByRole('group', { name: 'Dîner, lundi' })).toBeInTheDocument();
    expect(within(carousel).getByRole('group', { name: 'Déjeuner, mardi' })).toBeInTheDocument();
  });

  it('un glissé met à jour le jour et l’onglet repas pendant le geste, et annonce le repas', async () => {
    renderScreen(<WeekPage />);
    await currentMeal();
    const carousel = screen.getByTestId('meal-carousel');
    const swipeTo = (position: number) => {
      mockCarouselLayout(carousel, position);
      fireEvent.scroll(carousel);
    };
    // À mi-chemin (moins de la moitié) : rien ne change.
    swipeTo(0.3);
    expect(mealId(await currentMeal())).toBe('0-dejeuner');
    // La carte suivante passe au centre : dîner du lundi.
    swipeTo(1);
    await waitFor(async () => {
      expect(mealId(await currentMeal())).toBe('0-diner');
    });
    expect(screen.getByRole('tab', { name: 'Dîner' })).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByText('Dîner, lundi', { selector: '[aria-live="polite"]' }),
    ).toBeInTheDocument();
    // Encore une : déjeuner du mardi, le bandeau passe au mardi.
    swipeTo(2);
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: 'Mardi 24 novembre' })).toHaveAttribute(
        'aria-selected',
        'true',
      );
    });
    expect(screen.getByRole('tab', { name: 'Déjeuner' })).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByText('Déjeuner, mardi', { selector: '[aria-live="polite"]' }),
    ).toBeInTheDocument();
    // Et on peut revenir en arrière.
    swipeTo(1);
    await waitFor(async () => {
      expect(mealId(await currentMeal())).toBe('0-diner');
    });
  });

  it('les flèches gauche et droite du carrousel passent d’un repas à l’autre', async () => {
    const { user } = renderScreen(<WeekPage />);
    await currentMeal();
    screen.getByTestId('meal-carousel').focus();
    await user.keyboard('{ArrowRight}');
    expect(mealId(await currentMeal())).toBe('0-diner');
    await user.keyboard('{ArrowRight}');
    expect(mealId(await currentMeal())).toBe('1-dejeuner');
    expect(screen.getByRole('tab', { name: 'Mardi 24 novembre' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    // Au début : on reste sur le premier repas de la semaine.
    expect(mealId(await currentMeal())).toBe('0-dejeuner');
    await user.keyboard('{ArrowLeft}');
    expect(mealId(await currentMeal())).toBe('0-dejeuner');
  });

  it('toucher la carte qui dépasse l’amène au centre', async () => {
    const { user } = renderScreen(<WeekPage />);
    await currentMeal();
    await user.click(screen.getByRole('group', { name: 'Dîner, lundi' }));
    expect(mealId(await currentMeal())).toBe('0-diner');
  });

  it('remplace un repas par l’une des 3 alternatives', async () => {
    const { user, ports } = renderScreen(<WeekPage />);
    const meal = await currentMeal();
    const before = [...ports.state.plans.values()][0]?.meals[0]?.recipeId;
    await user.click(within(meal).getByRole('button', { name: /Remplacer/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Remplacer ce repas' });
    const options = await within(sheet).findAllByRole('button', { name: /min/ });
    expect(options.length).toBeGreaterThan(0);
    expect(options.length).toBeLessThanOrEqual(3);
    const choice = options[0];
    if (!choice) throw new Error('aucune alternative');
    await user.click(choice);
    expect(await screen.findByText('C’est remplacé !')).toBeInTheDocument();
    await waitFor(() => {
      expect([...ports.state.plans.values()][0]?.meals[0]?.recipeId).not.toBe(before);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('👎 « pas aimé » puis nouveau menu : le plat disparaît', async () => {
    const { user, ports } = renderScreen(<WeekPage />);
    const meal = await currentMeal();
    const disliked = [...ports.state.plans.values()][0]?.meals[0]?.recipeId;
    await user.click(within(meal).getByRole('button', { name: 'Pas pour moi' }));
    await waitFor(() => {
      expect(within(meal).getByRole('button', { name: 'Pas pour moi' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
    const reasons = await screen.findByRole('dialog', { name: 'Une raison ?' });
    await user.click(within(reasons).getByRole('radio', { name: 'Pas aimé le goût' }));
    await waitFor(() => {
      expect([...ports.state.ratings.values()][0]).toMatchObject({
        verdict: 'down',
        reason: 'pas-aime',
        recipeId: disliked,
      });
    });

    const menu = await openMenu(user);
    await user.click(within(menu).getByRole('button', { name: /Nouveau menu/ }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Un nouveau menu ?' });
    await user.click(within(confirm).getByRole('button', { name: 'Oui, on change' }));
    expect(await screen.findByText('Ton nouveau menu est prêt.')).toBeInTheDocument();
    const plan = [...ports.state.plans.values()][0];
    expect(plan?.meals.map((m) => m.recipeId)).not.toContain(disliked);
  });

  it('👎 « pas aimé » : un toast propose de remplacer le plat tout de suite', async () => {
    const { user } = renderScreen(<WeekPage />);
    const meal = await currentMeal();
    await user.click(within(meal).getByRole('button', { name: 'Pas pour moi' }));
    await user.click(await screen.findByRole('radio', { name: 'Pas aimé le goût' }));
    expect(await screen.findByText(DISLIKED_TOAST)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: REPLACE_NOW_LABEL }));
    const sheet = await screen.findByRole('dialog', { name: 'Remplacer ce repas' });
    expect(within(sheet).getByText(/Lundi/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: REPLACE_NOW_LABEL })).toBeNull();
  });

  it('👎 « trop long » : pas de proposition de remplacement immédiat', async () => {
    const { user, ports } = renderScreen(<WeekPage />);
    const meal = await currentMeal();
    await user.click(within(meal).getByRole('button', { name: 'Pas pour moi' }));
    await user.click(await screen.findByRole('radio', { name: /Trop long/ }));
    await waitFor(() => {
      expect([...ports.state.ratings.values()][0]?.reason).toBe('trop-long');
    });
    expect(screen.queryByRole('button', { name: REPLACE_NOW_LABEL })).toBeNull();
  });

  it('👍 puis re-clic retire l’avis', async () => {
    const { user, ports } = renderScreen(<WeekPage />);
    const meal = await currentMeal();
    await user.click(within(meal).getByRole('button', { name: 'J’ai aimé' }));
    await waitFor(() => {
      expect(ports.state.ratings.size).toBe(1);
    });
    await waitFor(() => {
      expect(within(meal).getByRole('button', { name: 'J’ai aimé' })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });
    await user.click(within(meal).getByRole('button', { name: 'J’ai aimé' }));
    await waitFor(() => {
      expect(ports.state.ratings.size).toBe(0);
    });
  });

  it('après un 👍, Nutry passe à « joyeux » sans recharger la page', async () => {
    const { user } = renderScreen(
      <CelebrationProvider>
        <WeekPage />
      </CelebrationProvider>,
    );
    const meal = await currentMeal();
    expect(await screen.findByRole('img', { name: /il est content/ })).toBeVisible();
    await user.click(within(meal).getByRole('button', { name: 'J’ai aimé' }));
    await waitFor(() => {
      expect(screen.getAllByRole('img', { name: /il est joyeux/ }).length).toBeGreaterThan(0);
    });
  });

  it('signale les restes et le batch cooking', async () => {
    const { user } = renderScreen(<WeekPage />, {
      profile: { ...TEST_PROFILE, batchCooking: true },
    });
    await currentMeal();
    const menu = await openMenu(user);
    await user.click(within(menu).getByRole('button', { name: 'Cuisiner en avance le dimanche' }));
    const batch = await screen.findByRole('dialog', { name: 'Cuisiner en avance le dimanche' });
    // Préparations groupées par famille, chacune avec ses repas.
    expect(within(batch).getAllByRole('heading', { level: 3 }).length).toBeGreaterThan(0);
    expect(
      within(batch).getAllByText(/^pour (lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche) – /)
        .length,
    ).toBeGreaterThan(0);
    await user.click(within(batch).getByRole('button', { name: 'Fermer' }));

    // Les restes sont reliés à leur plat d'origine : la pastille mène au repas source.
    for (let i = 0; i < 13; i += 1) {
      const pill = screen.queryByRole('button', { name: /^Restes (du|pour le) / });
      if (pill) {
        const before = mealId(await currentMeal());
        await user.click(pill);
        expect(mealId(await currentMeal())).not.toBe(before);
        break;
      }
      await user.click(screen.getByRole('button', { name: 'Repas suivant' }));
    }
  });

  it('sans batch cooking, pas de ligne « dimanche » dans le menu', async () => {
    const { user } = renderScreen(<WeekPage />);
    await currentMeal();
    const menu = await openMenu(user);
    expect(within(menu).getByRole('link', { name: /Frigo vide/ })).toBeVisible();
    expect(
      within(menu).queryByRole('button', { name: 'Cuisiner en avance le dimanche' }),
    ).toBeNull();
  });

  it('suggère du pain complet pour les recettes étiquetées', async () => {
    const recipes: Recipe[] = FIXTURE_RECIPES.map((r) => ({
      ...r,
      tags: [...r.tags, 'accompagner-pain' as const],
    }));
    renderScreen(<WeekPage />, { recipes });
    await currentMeal();
    expect(screen.getAllByText('Avec une tranche de pain complet 🍞').length).toBeGreaterThan(0);
  });
});
