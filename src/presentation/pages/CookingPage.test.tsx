import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_RECIPES } from '@domain/testing/fixtures';
import { CookingPage } from './CookingPage';
import { TEST_PROFILE, createTestUseCases, renderScreen } from '../testing/renderApp';

/** Des étapes connues : un ingrédient cité, une durée simple, une plage, puis le service. */
const recipes = FIXTURE_RECIPES.map((recipe) => ({
  ...recipe,
  steps: [
    `Prépare ${recipe.ingredients[0]?.name ?? 'tout'}.`,
    'Laisse cuire 10 minutes à feu doux.',
    'Laisse tomber 2 à 3 minutes en remuant.',
    'Sers chaud.',
  ],
}));

async function openCooking() {
  const existing = createTestUseCases({ profile: TEST_PROFILE, recipes });
  const plan = await existing.useCases.getCurrentPlan();
  if (plan.status !== 'ready') throw new Error('pas de menu');
  const meal = plan.plan.meals.find((m) => !m.isLeftover);
  const recipe = meal ? plan.recipes[meal.recipeId] : undefined;
  if (!recipe) throw new Error('pas de recette');
  const setup = renderScreen(
    <Routes>
      <Route path="/recette/:id/cuisiner" element={<CookingPage />} />
      <Route path="/recette/:id" element={<p>Fiche recette</p>} />
      <Route path="/semaine" element={<p>Ma semaine</p>} />
    </Routes>,
    { existing, route: `/recette/${recipe.id}/cuisiner` },
  );
  await screen.findByRole('heading', { level: 2, name: 'Étape 1 sur 4' });
  return { ...setup, recipe };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('<CookingPage />', () => {
  it('une étape en grand, progression, ingrédient surligné, écran maintenu allumé', async () => {
    const { ports, recipe } = await openCooking();
    expect(screen.getByRole('heading', { level: 1, name: recipe.name })).toBeVisible();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Étape 1 sur 4');
    expect(screen.getByRole('button', { name: 'Étape précédente' })).toBeDisabled();
    const firstIngredient = recipe.ingredients[0]?.name ?? '';
    expect(screen.getByTestId('cooking-step').querySelector('mark')?.textContent).toBe(
      firstIngredient,
    );
    await waitFor(() => {
      expect(ports.wakeLock.held).toBe(true);
    });
  });

  it('navigue aux boutons et aux flèches du clavier, le titre de l’étape prend le focus', async () => {
    const { user } = await openCooking();
    await user.click(screen.getByRole('button', { name: 'Étape suivante' }));
    const second = await screen.findByRole('heading', { level: 2, name: 'Étape 2 sur 4' });
    expect(second).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('heading', { name: 'Étape 3 sur 4' })).toBeVisible();
    await user.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(await screen.findByRole('heading', { name: 'Étape 1 sur 4' })).toBeVisible();
  });

  it('« Ingrédients » ouvre la liste complète dans une feuille', async () => {
    const { user, recipe } = await openCooking();
    await user.click(screen.getByRole('button', { name: 'Ingrédients' }));
    const sheet = await screen.findByRole('dialog', { name: 'Ingrédients' });
    expect(within(sheet).getAllByRole('listitem')).toHaveLength(recipe.ingredients.length);
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('minuteurs : plusieurs à la fois, ils survivent aux étapes, fin annoncée, +1 min, arrêt', async () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { vibrate }));
    await openCooking();
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'performance'] });
    const clicker = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

    await clicker.click(screen.getByRole('button', { name: 'Étape suivante' }));
    await clicker.click(screen.getByRole('button', { name: 'Lancer 10 min' }));
    await clicker.click(screen.getByRole('button', { name: 'Étape suivante' }));
    // Plage : le minuteur prend la borne haute, la plage reste affichée.
    await clicker.click(screen.getByRole('button', { name: 'Lancer 2 à 3 min' }));

    const strip = screen.getByRole('region', { name: 'Minuteurs' });
    const cards = within(strip).getAllByTestId('cooking-timer');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('Étape 2 · 10 min');
    expect(cards[0]).toHaveTextContent('10:00');
    expect(cards[1]).toHaveTextContent('Étape 3 · 2 à 3 min');
    expect(cards[1]).toHaveTextContent('3:00');

    // Navigation : les minuteurs restent là.
    await clicker.click(screen.getByRole('button', { name: 'Étape précédente' }));
    expect(screen.getAllByTestId('cooking-timer')).toHaveLength(2);

    act(() => {
      vi.advanceTimersByTime(3 * 60_000 + 500);
    });
    const ready = screen.getAllByTestId('cooking-timer').find((c) => c.dataset['done'] === 'true');
    expect(ready).toHaveTextContent('C’est prêt !');
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('cooking-live')).toHaveTextContent('Étape 3, minuteur de 2 à 3 min');

    // +1 min relance le minuteur fini ; Arrêter le retire.
    await clicker.click(within(ready as HTMLElement).getByRole('button', { name: /^\+1 min/ }));
    expect(screen.getAllByTestId('cooking-timer').some((c) => c.dataset['done'] === 'true')).toBe(
      false,
    );
    const first = screen.getAllByTestId('cooking-timer').find((c) => /Étape 2/.test(c.textContent));
    await clicker.click(within(first as HTMLElement).getByRole('button', { name: /^Arrêter/ }));
    expect(screen.getAllByTestId('cooking-timer')).toHaveLength(1);
  });

  it('quitter avec un minuteur en cours demande confirmation', async () => {
    const { user } = await openCooking();
    await user.click(screen.getByRole('button', { name: 'Étape suivante' }));
    await user.click(screen.getByRole('button', { name: 'Lancer 10 min' }));
    await user.click(screen.getByRole('button', { name: 'Quitter le mode cuisine' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Quitter la cuisine ?' });
    await user.click(within(dialog).getByRole('button', { name: 'Rester' }));
    expect(screen.getByTestId('cooking-timer')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Quitter le mode cuisine' }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Quitter' }),
    );
    expect(await screen.findByText('Fiche recette')).toBeVisible();
  });

  it('sans minuteur, la croix ferme tout de suite', async () => {
    const { user } = await openCooking();
    await user.click(screen.getByRole('button', { name: 'Quitter le mode cuisine' }));
    expect(await screen.findByText('Fiche recette')).toBeVisible();
  });

  it('fin : « Bon appétit ! » puis note du plat, crédite le cas d’usage des avis', async () => {
    const { user, ports } = await openCooking();
    for (let i = 0; i < 3; i += 1) {
      await user.click(screen.getByRole('button', { name: 'Étape suivante' }));
    }
    await user.click(screen.getByRole('button', { name: 'J’ai fini' }));
    const heading = await screen.findByRole('heading', { name: 'Bon appétit !' });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Étape 4 sur 4');
    await user.click(screen.getByRole('button', { name: 'J’ai aimé' }));
    await waitFor(() => {
      expect(ports.state.ratings.size).toBe(1);
    });
    expect(await screen.findByText('Merci, c’est dans tes favoris.')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'J’ai aimé' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Retour à ma semaine' })).toBeVisible();
  });

  it('recette introuvable : message et retour', async () => {
    renderScreen(
      <Routes>
        <Route path="/recette/:id/cuisiner" element={<CookingPage />} />
      </Routes>,
      { route: '/recette/inconnue/cuisiner' },
    );
    expect(await screen.findByText('Cette recette n’est plus disponible')).toBeVisible();
  });
});
