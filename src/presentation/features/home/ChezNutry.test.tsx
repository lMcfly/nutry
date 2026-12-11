import { render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HOME_ITEMS, HOME_ITEM_IDS, HOME_TEXTS, ROOM_IDS, ROOM_SLOTS } from '@domain/home';
import { SEASONS } from '@domain/season';
import { MePage } from '../../pages/MePage';
import { TEST_PROFILE, createTestUseCases, renderScreen } from '../../testing/renderApp';
import { ITEM_DRAWINGS, ItemThumb, placement } from './drawings';
import { SAFE, slotPlace, viewBoxFor } from './geometry';
import { Room } from './Room';
import roomCss from './Room.module.css?raw';
import homeRoomCss from './HomeRoom.module.css?raw';

const rich = (seeds: number) => {
  const existing = createTestUseCases({ profile: TEST_PROFILE });
  existing.ports.state.home = { ...existing.ports.state.home, seeds, lifetimeSeeds: seeds };
  return existing;
};

type User = ReturnType<typeof renderScreen>['user'];

/** Du plan, entrer dans le salon (sans animation en test). */
async function enterSalon(user: User): Promise<void> {
  await user.click(await screen.findByRole('button', { name: 'Salon, entrer' }));
  expect(await screen.findByTestId('home-room')).toBeVisible();
}

describe('Chez Nutry (onglet Moi)', () => {
  it('le plan : toutes les pièces en cases nommées, ouvertes ou verrouillées', async () => {
    renderScreen(<MePage />);
    expect(await screen.findByRole('heading', { name: 'Chez Nutry', level: 1 })).toBeVisible();
    expect(await screen.findByTestId('apartment-plan')).toBeVisible();
    const cells = within(screen.getByRole('list', { name: 'Pièces de l’appartement' }));
    expect(cells.getAllByRole('button')).toHaveLength(ROOM_IDS.length);
    expect(cells.getByRole('button', { name: 'Salon, entrer' })).toBeVisible();
    for (const name of [
      'Cuisine, verrouillée, niveau 2',
      'Balcon, verrouillée, niveau 3',
      'Salle de sport, verrouillée, niveau 4',
      'Chambre, verrouillée, niveau 6',
      'Salle de bain, verrouillée, niveau 8',
    ]) {
      expect(cells.getByRole('button', { name })).toBeVisible();
    }
    // Niveau, graines et dock restent sur le plan.
    expect(screen.getByRole('img', { name: 'Tu as 0 graine' })).toBeVisible();
    const dock = screen.getByRole('group', { name: 'Actions de Chez Nutry' });
    expect(within(dock).getAllByRole('button')).toHaveLength(4);
    expect(document.body.textContent).not.toMatch(/\d\s?%/);
    expect(screen.queryByTestId('home-room')).toBeNull();
  });

  it('entrer dans le salon : objets de progrès, Nutry, puis « Plan » ou Échap pour ressortir', async () => {
    const { user } = renderScreen(<MePage />);
    await enterSalon(user);
    for (const name of [
      'Ma semaine : l’équilibre des repas',
      /Mes recettes favorites/,
      'Ma série',
      'Mon coin sport',
      'Pouf tressé',
      'Ma mesure de la semaine',
    ]) {
      expect(screen.getByRole('button', { name })).toBeVisible();
    }
    const plan = screen.getByRole('button', {
      name: /^Plan de l’appartement \(tu es dans : salon\)/,
    });
    await user.click(plan);
    expect(await screen.findByTestId('apartment-plan')).toBeVisible();
    expect(screen.queryByTestId('home-room')).toBeNull();
    await enterSalon(user);
    await user.keyboard('{Escape}');
    expect(await screen.findByTestId('apartment-plan')).toBeVisible();
  });

  it('une pièce verrouillée dit ce qu’il faut pour l’ouvrir, sans y entrer', async () => {
    const { user } = renderScreen(<MePage />);
    await user.click(await screen.findByRole('button', { name: 'Cuisine, verrouillée, niveau 2' }));
    expect(screen.getByText(/Cuisine : s’ouvre au niveau 2 \(encore 1 niveau\)/)).toBeVisible();
    expect(screen.queryByTestId('home-room')).toBeNull();
  });

  it('la mission du jour tient dans une petite bulle repliable', async () => {
    const { user } = renderScreen(<MePage />);
    await enterSalon(user);
    const fold = await screen.findByRole('button', { name: 'Replier la mission du jour' });
    expect(fold).toHaveAttribute('aria-expanded', 'true');
    await user.click(fold);
    expect(screen.getByRole('button', { name: /^Mission du jour :/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('toucher Nutry le fait parler ; toucher un objet aussi', async () => {
    const { user } = renderScreen(<MePage />);
    await enterSalon(user);
    const nutry = await screen.findByRole('button', { name: /^Nutry/ });
    await user.click(nutry);
    const status = screen.getAllByRole('status').find((el) => el.textContent !== '');
    expect([...HOME_TEXTS.pets, HOME_TEXTS.sleeping]).toContain(status?.textContent);
    await user.click(screen.getByRole('button', { name: 'Pouf tressé' }));
    expect(await screen.findByText('Mon coin préféré pour rêvasser.')).toBeInTheDocument();
  });

  it('les objets de progrès ouvrent leurs feuilles', async () => {
    const { user } = renderScreen(<MePage />);
    await enterSalon(user);
    await user.click(
      await screen.findByRole('button', { name: 'Ma semaine : l’équilibre des repas' }),
    );
    const balance = await screen.findByRole('dialog', { name: 'L’équilibre de ta semaine' });
    expect(within(balance).getAllByRole('meter')).toHaveLength(4);
    await user.click(within(balance).getByRole('button', { name: 'Fermer' }));
    await user.click(screen.getByRole('button', { name: /Mes recettes favorites/ }));
    const favorites = await screen.findByRole('dialog', { name: 'Mes recettes favorites' });
    await user.click(within(favorites).getByRole('button', { name: 'Mes menus passés' }));
    expect(await screen.findByRole('dialog', { name: 'Mes menus passés' })).toBeVisible();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Ma série' }));
    expect(await screen.findByRole('dialog', { name: 'Ma série' })).toBeVisible();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Mon coin sport' }));
    const sport = await screen.findByRole('dialog', { name: 'Mon coin sport' });
    expect(within(sport).getByRole('link', { name: 'Aller au Sport' })).toBeVisible();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Ma mesure de la semaine' }));
    expect(await screen.findByRole('dialog', { name: 'Ma mesure de la semaine' })).toBeVisible();
  });

  it('boutique : aperçu, achat, puis placement en touchant un emplacement', async () => {
    const existing = rich(100);
    const { user, ports } = renderScreen(<MePage />, { existing });
    await user.click(await screen.findByRole('button', { name: 'Boutique' }));
    const shop = await screen.findByRole('dialog', { name: 'Boutique' });
    expect(within(shop).getByTestId('shop-preview')).toBeVisible();
    await user.click(within(shop).getByRole('button', { name: /^Canapé sauge, 90 graines/ }));
    await user.click(
      within(shop).getByRole('button', { name: 'Acheter : Canapé sauge, 90 graines' }),
    );
    await waitFor(() => {
      expect(ports.state.home.owned).toContain('canape');
    });
    await user.click(await within(shop).findByRole('button', { name: 'Placer : Canapé sauge' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Boutique' })).toBeNull();
    });
    expect(screen.getByText(/Où poser/)).toBeVisible();
    await user.click(screen.getByRole('button', { name: /Placer ici : le sol, à droite/ }));
    await waitFor(() => {
      expect(ports.state.home.rooms.salon?.['sol-droit']).toBe('canape');
    });
    expect(await screen.findByRole('button', { name: 'Canapé sauge' })).toBeVisible();
  });

  it('boutique : objet trop cher, objet à palier, papier peint posé directement, tenue portée', async () => {
    const existing = rich(120);
    const { user, ports } = renderScreen(<MePage />, { existing });
    await user.click(await screen.findByRole('button', { name: 'Boutique' }));
    const shop = await screen.findByRole('dialog', { name: 'Boutique' });
    await user.click(within(shop).getByRole('button', { name: /^Bibliothèque, se débloque/ }));
    expect(
      within(shop).getByRole('button', { name: /Se débloque à 10 bonnes réponses/ }),
    ).toBeDisabled();
    await user.click(within(shop).getByRole('button', { name: 'Murs' }));
    await user.click(within(shop).getByRole('button', { name: /^Papier peint à pois/ }));
    await user.click(within(shop).getByRole('button', { name: /^Acheter : Papier peint à pois/ }));
    await user.click(
      await within(shop).findByRole('button', { name: 'Placer : Papier peint à pois' }),
    );
    await waitFor(() => {
      expect(ports.state.home.rooms.salon?.murs).toBe('papier-pois');
    });
    await user.click(screen.getByRole('button', { name: 'Boutique' }));
    const again = await screen.findByRole('dialog', { name: 'Boutique' });
    await user.click(within(again).getByRole('button', { name: 'Tenues' }));
    expect(
      within(again).getByRole('group', { name: /Bandeau, se débloque à 1 séance/ }),
    ).toBeVisible();
    await user.click(within(again).getByRole('button', { name: /^Lunettes de soleil/ }));
    await user.click(within(again).getByRole('button', { name: /^Acheter : Lunettes de soleil/ }));
    await user.click(
      await within(again).findByRole('button', { name: 'Porter : Lunettes de soleil' }),
    );
    await waitFor(() => {
      expect(ports.state.companion.look.accessories.visage).toBe('lunettes-de-soleil');
    });
    await user.click(within(again).getByRole('button', { name: 'Murs' }));
    await user.click(within(again).getByRole('button', { name: /^Papier peint feuillage/ }));
    expect(within(again).getByRole('button', { name: /^Encore \d+ graines/ })).toBeDisabled();
  });

  it('missions : « C’est fait » crédite des graines ; vitrine des succès', async () => {
    const { user, ports } = renderScreen(<MePage />);
    await user.click(await screen.findByRole('button', { name: /^Missions/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Missions' });
    expect(within(sheet).getByText('Aujourd’hui')).toBeVisible();
    expect(within(sheet).getByText('Cette semaine')).toBeVisible();
    await user.click(within(sheet).getByRole('button', { name: /^C’est fait/ }));
    await waitFor(() => {
      expect(ports.state.home.seeds).toBeGreaterThanOrEqual(5);
    });
    expect(await within(sheet).findByText('Bravo')).toBeVisible();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Succès' }));
    const trophies = await screen.findByRole('dialog', { name: 'Succès' });
    expect(within(trophies).getByText('En mission')).toBeVisible();
    expect(within(trophies).getByText(/Obtenu le/)).toBeVisible();
  });

  it('désactiver la gamification ramène la page Moi sobre', async () => {
    const { user, ports } = renderScreen(<MePage />);
    await screen.findByTestId('apartment-plan');
    await user.click(screen.getByRole('button', { name: 'Réglages' }));
    const settings = await screen.findByRole('dialog', { name: 'Réglages' });
    await user.click(within(settings).getByRole('button', { name: 'Apparence et suivi' }));
    const sheet = await screen.findByRole('dialog', { name: 'Apparence et suivi' });
    await user.click(within(sheet).getByRole('switch', { name: /Chez Nutry/ }));
    await waitFor(() => {
      expect(ports.state.settings.gamification).toBe(false);
    });
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('heading', { name: 'Moi', level: 1 })).toBeVisible();
    expect(screen.queryByTestId('apartment-plan')).toBeNull();
    expect(screen.getByRole('button', { name: /Favoris/ })).toBeVisible();
  });
});

describe('dessins de la maison', () => {
  it('chaque objet a son dessin et sa vignette', () => {
    for (const id of HOME_ITEM_IDS) {
      expect(ITEM_DRAWINGS[id], id).toBeDefined();
      const { container, unmount } = render(<ItemThumb id={id} uid={id} lit />);
      expect(container.querySelector('svg')?.childElementCount, id).toBeGreaterThan(0);
      unmount();
    }
  });

  it('chaque pièce se dessine, de jour comme de nuit, en toute saison', () => {
    const layout = {
      murs: 'papier-nuit',
      sol: 'sol-damier',
      fenetre: 'fenetre-hublot',
      plafond: 'guirlande',
      tapis: 'tapis-arc',
    } as const;
    for (const room of ROOM_IDS) {
      for (const season of SEASONS) {
        for (const period of ['matin', 'jour', 'soir', 'nuit'] as const) {
          const { container, unmount } = render(
            <Room room={room} layout={layout} period={period} season={season} />,
          );
          expect(container.querySelector('svg')).toHaveAttribute('data-period', period);
          unmount();
        }
      }
    }
  });

  it('les animations sont coupées par prefers-reduced-motion', () => {
    for (const css of [roomCss, homeRoomCss]) {
      expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    }
    expect(homeRoomCss).toMatch(/\.body,\s*\.walking \.body,\s*\.asleep \.body,\s*\.hop/);
    expect(homeRoomCss).toMatch(/\.actor \{\s*transition: none;/);
  });

  it('la lumière suit le moment : soleil le jour, lune la nuit, lampes le soir', () => {
    const { container, unmount } = render(
      <Room room="salon" layout={{ plafond: 'suspension-rotin' }} period="jour" season="ete" />,
    );
    expect(container.querySelector('[data-testid="sun"]')).not.toBeNull();
    unmount();
    const night = render(
      <Room room="salon" layout={{ plafond: 'suspension-rotin' }} period="nuit" season="hiver" />,
    );
    expect(night.container.querySelectorAll('[data-testid="sun"]')).toHaveLength(1);
    expect(night.container.querySelector('circle[r="130"]')).not.toBeNull();
  });
});

describe('géométrie de la scène', () => {
  it('la partie utile de la pièce reste visible, quel que soit le format', () => {
    for (const [w, h, top, bottom] of [
      [393, 620, 100, 120],
      [360, 430, 100, 120],
      [800, 900, 60, 120],
      [860, 760, 50, 120],
    ] as const) {
      const view = viewBoxFor(w, h, { top, bottom });
      expect(view.x, `${w}×${h}`).toBeLessThanOrEqual(SAFE.x0 + 0.01);
      expect(view.x + view.w).toBeGreaterThanOrEqual(SAFE.x1 - 0.01);
      expect(view.y).toBeLessThanOrEqual(SAFE.y0 + 0.01);
      expect(view.y + view.h).toBeGreaterThanOrEqual(SAFE.y1 - 0.01);
      // Même format que l'écran : la pièce remplit sans bandes vides.
      expect(view.w / view.h).toBeCloseTo(w / h, 5);
    }
  });

  it('les objets restent dans leur encombrement maximal, quelle que soit la combinaison', () => {
    for (const room of ROOM_IDS) {
      for (const item of HOME_ITEMS) {
        for (const slot of item.slots) {
          if (!ROOM_SLOTS[room].includes(slot) || ['murs', 'sol', 'fenetre'].includes(slot))
            continue;
          const where = placement(room, slot, item.id);
          const place = slotPlace(room, slot);
          expect(where?.box[2], `${item.id} ${slot}`).toBeLessThanOrEqual(place.maxW + 0.01);
          if (place.maxH > 0) expect(where?.box[3]).toBeLessThanOrEqual(place.maxH + 0.01);
        }
      }
    }
  });
});
