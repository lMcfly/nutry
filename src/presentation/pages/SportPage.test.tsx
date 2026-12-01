import { screen, waitFor, within } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SportPage } from './SportPage';
import { renderScreen } from '../testing/renderApp';
import { createSportEnv } from '../testing/sport';
import type { SportEnv } from '../testing/sport';
import { makeProfile } from '@domain/testing/fixtures';

function render(env: SportEnv) {
  return renderScreen(
    <Routes>
      <Route path="/sport" element={<SportPage />} />
      <Route path="/sport/bienvenue" element={<h1>Bienvenue Sport</h1>} />
      <Route path="/sport/seance/:weekStart/:sessionId" element={<h1>Séance ouverte</h1>} />
      <Route path="/semaine" element={<h1>Ma semaine</h1>} />
    </Routes>,
    { existing: env, route: '/sport' },
  );
}

describe('<SportPage />', () => {
  it('premier passage : Nutry propose, sans imposer', async () => {
    const { user } = render(await createSportEnv({ training: false }));
    expect(
      await screen.findByRole('heading', { name: /Envie de bouger avec Nutry/ }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'Oui, on essaie' })).toHaveAttribute(
      'href',
      '/sport/bienvenue',
    );
    expect(screen.getByRole('note')).toHaveTextContent('ne remplace pas un coach');
    await user.click(screen.getByRole('button', { name: 'Pas maintenant' }));
    expect(await screen.findByRole('heading', { name: 'Ma semaine' })).toBeVisible();
  });

  it('la semaine : séance du jour mise en avant, jours de séance et de repos repérés', async () => {
    const { user } = render(await createSportEnv());
    const card = await screen.findByTestId('sport-session');
    expect(within(card).getByText('Aujourd’hui')).toBeVisible();
    expect(within(card).getByText(/environ \d+ min · \d+ exercices/)).toBeVisible();
    expect(within(card).getByRole('list', { name: 'Aperçu des exercices' })).toBeVisible();
    // Carte courte : le programme détaillé et les muscles sont derrière « Voir le détail ».
    expect(within(card).queryByRole('list', { name: 'Muscles travaillés' })).toBeNull();
    await user.click(within(card).getByRole('button', { name: 'Voir le détail' }));
    const detail = await screen.findByRole('dialog');
    expect(within(detail).getByRole('list', { name: 'Muscles travaillés' })).toBeVisible();
    expect(within(detail).getByRole('list', { name: 'Au programme' })).toBeVisible();
    await user.click(within(detail).getByRole('button', { name: 'Fermer' }));
    // Toucher une vignette ouvre son tuto.
    const thumbs = within(card).getAllByRole('button', { name: /: voir le tuto$/ });
    await user.click(thumbs[0] as HTMLElement);
    expect(await screen.findByRole('dialog', { name: /^Tuto : / })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Fermer le tuto' }));
    expect(screen.getByText('Semaine 1 sur 6')).toBeVisible();
    expect(screen.getByText('0 séance sur 3')).toBeVisible();
    expect(screen.getByRole('note')).toHaveTextContent('ne remplace pas un coach');

    const tabs = screen.getByRole('tablist', { name: 'Jours de la semaine d’entraînement' });
    const tuesday = within(tabs).getByRole('tab', { name: /^Mardi 24 novembre, repos/ });
    await user.click(tuesday);
    expect(screen.getByRole('heading', { name: 'Jour de repos' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: /Prochaine séance : mercredi/ }));
    expect(within(tabs).getByRole('tab', { selected: true })).toHaveAccessibleName(
      /^Mercredi 25 novembre/,
    );

    await user.click(within(tabs).getByRole('tab', { name: /^Lundi 23 novembre, aujourd’hui/ }));
    await user.click(screen.getByRole('button', { name: 'Commencer la séance' }));
    expect(await screen.findByRole('heading', { name: 'Séance ouverte' })).toBeVisible();
  });

  it('garde-fou à lire : « J’ai compris » avant la première séance', async () => {
    const env = await createSportEnv({
      acknowledged: false,
      profile: makeProfile({ healthCondition: true }),
    });
    const { user, ports } = render(env);
    await user.click(await screen.findByRole('button', { name: 'Commencer la séance' }));
    const dialog = screen.getByRole('dialog', { name: 'Avant de commencer' });
    expect(within(dialog).getByText(/parles-en à ton médecin/)).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'J’ai compris' }));
    expect(await screen.findByRole('heading', { name: 'Séance ouverte' })).toBeVisible();
    expect(ports.state.training?.safetyAcknowledgedOn).toBe('2026-11-23');
  });

  it('menu : programme modifiable, historique et crédits', async () => {
    const { user, ports } = render(await createSportEnv());
    await user.click(await screen.findByRole('button', { name: 'Plus d’options' }));
    const menu = screen.getByRole('dialog', { name: 'Mon sport' });
    expect(within(menu).getByRole('link', { name: /Crédits exercices/ })).toHaveAttribute(
      'href',
      '/credits-exercices',
    );
    await user.click(within(menu).getByRole('button', { name: /Mon programme/ }));
    const settings = await screen.findByRole('dialog', { name: 'Mon programme sportif' });
    const durations = await within(settings).findByRole('group', { name: 'Durée d’une séance' });
    await user.click(within(durations).getByRole('radio', { name: /45 min/ }));
    await user.click(within(settings).getByRole('button', { name: 'Enregistrer mon programme' }));
    await waitFor(() => {
      expect(ports.state.training?.sessionMinutes).toBe(45);
    });

    await user.click(screen.getByRole('button', { name: 'Mes séances' }));
    const history = await screen.findByRole('dialog', { name: 'Mes séances' });
    expect(await within(history).findByText(/Pas encore de séance/)).toBeVisible();
    expect(within(history).getByText(/pour le bandeau de Nutry/)).toBeVisible();
  });

  it('échec du chargement : message doux et « Réessayer »', async () => {
    const env = await createSportEnv();
    env.ports.exercises.getExercises = () => Promise.reject(new Error('hors ligne'));
    render(env);
    expect(await screen.findByText('Le Sport fait une petite pause')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeVisible();
  });

  it('menu principal : « Ma semaine » s’ouvre seul un jour de séance, sinon « Exercices »', async () => {
    const env = await createSportEnv();
    const { user } = render(env);
    const nav = await screen.findByRole('navigation', { name: 'Sport' });
    expect(within(nav).getByRole('link', { name: 'Ma semaine' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await user.click(within(nav).getByRole('link', { name: 'Exercices' }));
    expect(await screen.findByRole('group', { name: 'Muscles, de face' })).toBeVisible();

    const rest = await createSportEnv({ training: { frequency: 1, days: [5] } });
    render(rest);
    expect((await screen.findAllByRole('group', { name: 'Muscles, de face' }))[0]).toBeVisible();
  });

  it('bibliothèque : un muscle, ses exercices, le tuto ; recherche et filtres mémorisés', async () => {
    const env = await createSportEnv({ training: { frequency: 1, days: [5] } });
    const { user } = render(env);
    // Une seule silhouette, retournable : Face, Dos, ou la liste des groupes.
    await screen.findByRole('group', { name: 'Muscles, de face' });
    const modes = screen.getByRole('group', { name: 'Affichage des muscles' });
    await user.click(within(modes).getByRole('button', { name: 'Dos' }));
    const back = await screen.findByRole('group', { name: 'Muscles, de dos' });
    expect(screen.queryByRole('group', { name: 'Muscles, de face' })).toBeNull();
    await user.click(within(back).getByRole('button', { name: /^Dos, \d+ exercices/ }));
    const list = await screen.findByRole('region', { name: /^Dos · \d+ exercices/ });
    expect(within(list).getAllByRole('listitem').length).toBeGreaterThan(3);
    // Liste longue : rangée par matériel.
    expect(within(list).getByRole('heading', { name: 'Sans matériel' })).toBeVisible();
    await user.click(
      within(list).getAllByRole('button', { name: /voir le tuto/ })[0] as HTMLElement,
    );
    expect(await screen.findByRole('dialog', { name: /^Tuto/ })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Fermer le tuto' }));

    await user.click(screen.getByRole('button', { name: 'Retour à la silhouette' }));
    // L'autre voie : la liste des groupes, en grosses puces.
    await user.click(within(modes).getByRole('button', { name: 'Liste' }));
    const groups = screen.getByRole('list', { name: 'Groupes musculaires' });
    await user.click(within(groups).getByRole('button', { name: /^Pectoraux, \d+ exercices/ }));
    expect(await screen.findByRole('region', { name: /^Pectoraux · / })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Retour à la silhouette' }));

    // Filtres rangés derrière un bouton, avec une pastille du nombre de filtres actifs.
    await user.click(screen.getByRole('button', { name: 'Filtres' }));
    const filters = await screen.findByRole('dialog', { name: 'Filtres' });
    const chips = within(filters).getByRole('group', { name: 'Filtrer par matériel' });
    await user.click(within(chips).getByRole('button', { name: /Machines/ }));
    expect(JSON.parse(env.ports.device.get('local', 'sport.bibliotheque') ?? '{}')).toEqual({
      families: ['machines'],
    });
    await user.click(within(filters).getByRole('radio', { name: 'Débutant' }));
    await user.click(within(filters).getByRole('button', { name: /^Voir \d+ exercices?$/ }));
    expect(screen.getByRole('button', { name: 'Filtres, 2 actifs' })).toBeVisible();
    await user.type(screen.getByRole('searchbox', { name: 'Chercher un exercice' }), 'machine');
    const found = await screen.findByRole('list', { name: /^Recherche/ });
    for (const item of within(found).getAllByRole('button', { name: /voir le tuto/ })) {
      expect(item).toHaveAccessibleName(/machine/i);
    }
  });

  it('créer une séance en trois touchers, la retoucher, puis la lancer', async () => {
    const env = await createSportEnv({ training: { frequency: 1, days: [5] } });
    const { user } = render(env);
    await user.click(await screen.findByRole('button', { name: 'Créer ma séance' }));
    const sheet = await screen.findByRole('dialog', { name: 'Créer ma séance' });
    await user.click(within(sheet).getByRole('button', { name: 'Dos' }));
    await user.click(within(sheet).getByRole('button', { name: 'Biceps' }));
    await user.click(within(sheet).getByRole('radio', { name: '30 min' }));
    await user.click(within(sheet).getByRole('button', { name: 'Créer ma séance' }));
    const preview = await screen.findByRole('dialog', { name: 'Dos et biceps' });
    const items = within(preview).getAllByRole('button', { name: /^Retirer/ });
    await user.click(items[0] as HTMLElement);
    await waitFor(() => {
      expect(within(preview).getAllByRole('button', { name: /^Retirer/ })).toHaveLength(
        items.length - 1,
      );
    });
    await user.click(within(preview).getByRole('button', { name: 'Ajouter un exercice' }));
    await user.click(
      within(preview).getAllByRole('button', { name: /^Ajouter / })[0] as HTMLElement,
    );
    await waitFor(() => {
      expect(within(preview).getAllByRole('button', { name: /^Retirer/ })).toHaveLength(
        items.length,
      );
    });
    await user.click(within(preview).getByRole('button', { name: 'Lancer la séance' }));
    expect(await screen.findByRole('heading', { name: 'Séance ouverte' })).toBeVisible();
    const week = await env.useCases.getTrainingWeek();
    expect(week.status === 'ready' && week.plan.sessions.some((s) => s.kind === 'perso')).toBe(
      true,
    );
  });

  it('Ma semaine : le matériel en puces, d’un toucher, régénère le programme', async () => {
    const env = await createSportEnv();
    const { user } = render(env);
    await user.click(await screen.findByRole('button', { name: 'Plus d’options' }));
    await user.click(await screen.findByRole('button', { name: /^Mon matériel/ }));
    const gear = await screen.findByRole('group', { name: 'Mon matériel' });
    await user.click(within(gear).getByRole('button', { name: /Machines/ }));
    await waitFor(() => {
      expect(env.ports.state.training?.equipment).toContain('machine');
    });
    expect(env.ports.state.training?.setting).toBe('salle');
  });
});
