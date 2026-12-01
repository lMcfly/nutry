import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ShoppingPage } from './ShoppingPage';
import { renderScreen } from '../testing/renderApp';

/** Ouvre le menu « ⋯ » de la liste puis choisit une ligne (Tout décocher). */
async function fromMenu(user: ReturnType<typeof renderScreen>['user'], name: string | RegExp) {
  await user.click(await screen.findByRole('button', { name: 'Plus d’options' }));
  const menu = await screen.findByRole('dialog', { name: 'Ma liste' });
  await user.click(within(menu).getByRole('button', { name }));
}

const record = (ports: ReturnType<typeof renderScreen>['ports']) =>
  [...ports.state.shopping.values()][0];

describe('<ShoppingPage />', () => {
  it('une section par rayon, dans l’ordre du magasin, avec des raccourcis qui y mènent', async () => {
    const { user } = renderScreen(<ShoppingPage />);
    const headings = await screen.findAllByRole('heading', { level: 2 });
    expect(headings[0]).toHaveAccessibleName(/^Fruits et légumes\s*,\s*\d+\s*à acheter/);
    const names = headings.map((h) => h.getAttribute('id') ?? '');
    expect(names.findIndex((n) => n === 'rayon-epicerie')).toBeGreaterThan(0);
    // Un seul écran de liste : tous les rayons sont là, la liste défile dans sa région.
    expect(screen.getByRole('region', { name: 'Ma liste de courses' })).toBeInTheDocument();
    const chips = within(screen.getByRole('region', { name: 'Aller au rayon' })).getAllByRole(
      'button',
    );
    expect(chips[0]).toHaveAccessibleName(/^Fruits et légumes, \d+ à acheter$/);
    const epicerie = chips.find((c) => c.getAttribute('aria-label')?.startsWith('Épicerie'));
    if (!epicerie) throw new Error('raccourci Épicerie absent');
    await user.click(epicerie);
    expect(screen.getByRole('heading', { level: 2, name: /^Épicerie/ })).toHaveFocus();
  });

  it('affiche « n / total » dans le panier et le met à jour', async () => {
    const { user } = renderScreen(<ShoppingPage />);
    expect(await screen.findByText(/^0 \/ \d+$/)).toBeVisible();
    const list = screen.getByTestId('shopping-list');
    const first = within(list).getAllByRole('checkbox')[0];
    if (!first) throw new Error('aucun article');
    await user.click(first);
    expect(await screen.findByText(/^1 \/ \d+$/)).toBeVisible();
  });

  it('les lignes portent un emoji, le nom et la quantité dans le nom accessible', async () => {
    renderScreen(<ShoppingPage />);
    const list = await screen.findByTestId('shopping-list');
    const boxes = within(list).getAllByRole('checkbox');
    expect(boxes.length).toBeGreaterThan(2);
    // « Nom, quantité » ou « 2 concombres » d'un bloc, initiale en capitale.
    for (const box of boxes) expect(box.getAttribute('aria-label')).toMatch(/^[A-ZÉÈÂÊ0-9]/);
    expect(within(list).getAllByText(/\p{Extended_Pictographic}/u).length).toBeGreaterThan(2);
  });

  it('cocher une ligne l’envoie dans « Dans le panier (n) », repliable ; la décocher la rend', async () => {
    const { user, ports } = renderScreen(<ShoppingPage />);
    const list = await screen.findByTestId('shopping-list');
    const first = within(list).getAllByRole('checkbox')[0];
    if (!first) throw new Error('aucun article');
    const name = first.getAttribute('aria-label') ?? '';
    await user.click(first);
    const toggle = await screen.findByRole('button', { name: 'Dans le panier (1)' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => {
      expect(record(ports)?.state.checkedKeys).toHaveLength(1);
    });
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    const inBasket = await within(list).findByRole('checkbox', { name, checked: true });
    await user.click(inBasket);
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Dans le panier/ })).toBeNull();
    });
    expect(within(list).getByRole('checkbox', { name, checked: false })).toBeInTheDocument();
  });

  it('ajoute et supprime un article manuel, décoche tout', async () => {
    const { user, ports } = renderScreen(<ShoppingPage />);
    const list = await screen.findByTestId('shopping-list');
    const first = within(list).getAllByRole('checkbox')[0];
    if (!first) throw new Error('aucun article');
    await user.click(first);
    await waitFor(() => {
      expect(record(ports)?.state.checkedKeys).toHaveLength(1);
    });

    // Ajout manuel : champ discret au bout de la liste, le rayon n'apparaît qu'une fois écrit.
    expect(screen.queryByLabelText('Rayon')).toBeNull();
    await user.type(screen.getByRole('textbox', { name: 'Ajouter un article' }), 'Café moulu');
    await user.selectOptions(screen.getByLabelText('Rayon'), 'epicerie');
    await user.click(screen.getByRole('button', { name: 'Ajouter' }));
    expect(record(ports)?.state.manualItems[0]).toMatchObject({
      label: 'Café moulu',
      aisle: 'epicerie',
    });
    expect(screen.getByRole('textbox', { name: 'Ajouter un article' })).toHaveValue('');
    expect(await screen.findByRole('checkbox', { name: 'Café moulu' })).toBeInTheDocument();

    await fromMenu(user, 'Tout décocher');
    await waitFor(() => {
      expect(record(ports)?.state.checkedKeys).toHaveLength(0);
    });
    expect(screen.queryByRole('button', { name: /Dans le panier/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Supprimer Café moulu' }));
    await waitFor(() => {
      expect(screen.queryByRole('checkbox', { name: 'Café moulu' })).toBeNull();
    });
  });

  it('« En magasin » agrandit la liste et masque l’ajout et le panier', async () => {
    const { user } = renderScreen(<ShoppingPage />);
    const list = await screen.findByTestId('shopping-list');
    await user.click(within(list).getAllByRole('checkbox')[0] as HTMLElement);
    await screen.findByRole('button', { name: 'Dans le panier (1)' });
    const mode = screen.getByRole('button', { name: 'En magasin' });
    expect(mode).toHaveAttribute('aria-pressed', 'false');
    await user.click(mode);
    expect(mode).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /Dans le panier/ })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Ajouter un article' })).toBeNull();
    // Les articles à acheter restent cochables.
    expect(within(list).getAllByRole('checkbox').length).toBeGreaterThan(2);
    await user.click(mode);
    expect(screen.getByRole('textbox', { name: 'Ajouter un article' })).toBeInTheDocument();
  });

  /** Ouvre la feuille « Partager ma liste » depuis le bouton de l'en-tête. */
  async function openShare(user: ReturnType<typeof renderScreen>['user']) {
    await user.click(await screen.findByRole('button', { name: 'Partager' }));
    return screen.findByRole('dialog', { name: 'Partager ma liste' });
  }

  it('Partager : aperçu du message, puis feuille de partage du système sur appui seulement', async () => {
    const { user, ports } = renderScreen(<ShoppingPage />, { shareResult: 'shared' });
    const sheet = await openShare(user);
    const preview = await within(sheet).findByTestId('share-preview');
    await waitFor(() => {
      expect(preview.textContent).toMatch(/^Courses Nutry — semaine du /);
    });
    // Rien n'est parti tant qu'on n'a pas appuyé.
    expect(ports.sharer.shared).toHaveLength(0);
    expect(within(sheet).queryByRole('link', { name: /SMS/ })).toBeNull();
    await user.click(within(sheet).getByRole('button', { name: 'Partager' }));
    await waitFor(() => {
      expect(ports.sharer.shared).toHaveLength(1);
    });
    expect(ports.sharer.shared[0]).toBe(preview.textContent);
    expect(screen.queryByText('Liste copiée')).toBeNull();
  });

  it('Partager : le choix des articles cochés change le texte', async () => {
    const { user } = renderScreen(<ShoppingPage />);
    await user.click(
      await screen.findAllByRole('checkbox').then((boxes) => boxes[0] as HTMLElement),
    );
    const sheet = await openShare(user);
    const preview = await within(sheet).findByTestId('share-preview');
    await waitFor(() => {
      expect(preview.textContent).toMatch(/^Courses Nutry/);
    });
    expect(preview.textContent).not.toMatch(/^✓ /m);
    await user.click(within(sheet).getByRole('radio', { name: /garder, avec ✓/i }));
    await waitFor(() => {
      expect(preview.textContent).toMatch(/^✓ /m);
    });
  });

  it('sans feuille de partage : copie avec « Liste copiée » et propose SMS et courriel', async () => {
    const { user, ports } = renderScreen(<ShoppingPage />, {
      shareResult: 'copied',
      nativeShare: false,
    });
    const sheet = await openShare(user);
    const sms = await within(sheet).findByRole('link', { name: 'Par SMS' });
    expect(sms.getAttribute('href')).toMatch(/^sms:\?&body=Courses%20Nutry/);
    expect(within(sheet).getByRole('link', { name: 'Par courriel' }).getAttribute('href')).toMatch(
      /^mailto:\?subject=/,
    );
    await user.click(within(sheet).getByRole('button', { name: 'Copier la liste' }));
    expect(await screen.findByText('Liste copiée')).toBeInTheDocument();
    expect(ports.sharer.shared).toHaveLength(1);
  });

  it('partage annulé : aucun message d’erreur, la feuille reste ouverte', async () => {
    const { user, ports } = renderScreen(<ShoppingPage />, { shareResult: 'cancelled' });
    const sheet = await openShare(user);
    await user.click(await within(sheet).findByRole('button', { name: 'Partager' }));
    await waitFor(() => {
      expect(ports.sharer.shared).toHaveLength(1);
    });
    expect(screen.queryByText(/partage n’a pas fonctionné/)).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Partager ma liste' })).toBeInTheDocument();
  });

  it('partage impossible : message d’erreur', async () => {
    const { user } = renderScreen(<ShoppingPage />, { shareResult: 'failed' });
    const sheet = await openShare(user);
    await user.click(await within(sheet).findByRole('button', { name: 'Partager' }));
    expect(await screen.findByText(/partage n’a pas fonctionné/)).toBeInTheDocument();
  });
});
