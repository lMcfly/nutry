import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CAROUSEL_WINDOW, MealCarousel } from './MealCarousel';

const ITEMS = Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, label: `Repas ${i}` }));

function Harness({ start = 'm0' }: { start?: string }) {
  const [active, setActive] = useState(start);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setActive('m6');
        }}
      >
        Sauter
      </button>
      <p data-testid="actif">{active}</p>
      <MealCarousel
        items={ITEMS}
        activeId={active}
        onActiveChange={setActive}
        label="Repas"
        renderItem={(id, isActive) => <span data-testid={isActive ? 'on' : 'off'}>{id}</span>}
      />
    </>
  );
}

const scrollTo = vi.fn();

afterEach(() => {
  scrollTo.mockReset();
  // @ts-expect-error -- retire le simulacre
  delete window.matchMedia;
});

function spyScroll() {
  HTMLElement.prototype.scrollTo = scrollTo;
}

describe('<MealCarousel />', () => {
  it('ne dessine que les cartes proches de l’actif, les autres gardent leur place', () => {
    render(<Harness />);
    expect(screen.getAllByRole('group', { name: /^Repas \d$/ })).toHaveLength(ITEMS.length);
    expect(screen.getAllByTestId(/^o(n|ff)$/)).toHaveLength(CAROUSEL_WINDOW + 1);
    expect(screen.getAllByTestId('on')).toHaveLength(1);
  });

  it('flèches gauche et droite : suivant et précédent, sans sortir des bornes', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    screen.getByRole('group', { name: 'Repas' }).focus();
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByTestId('actif')).toHaveTextContent('m0');
    await user.keyboard('{ArrowRight}{ArrowRight}');
    expect(screen.getByTestId('actif')).toHaveTextContent('m2');
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByTestId('actif')).toHaveTextContent('m1');
    // Une autre touche ne fait rien (et reste disponible pour le navigateur).
    await user.keyboard('{ArrowDown}');
    expect(screen.getByTestId('actif')).toHaveTextContent('m1');
  });

  it('un changement voisin défile en douceur, un saut ou le mouvement réduit sans animation', async () => {
    spyScroll();
    const user = userEvent.setup();
    render(<Harness />);
    scrollTo.mockClear();
    await user.click(screen.getByRole('button', { name: 'Sauter' }));
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'auto' }));
    scrollTo.mockClear();
    screen.getByRole('group', { name: 'Repas' }).focus();
    await user.keyboard('{ArrowRight}');
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'smooth' }));

    window.matchMedia = ((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    })) as unknown as typeof window.matchMedia;
    scrollTo.mockClear();
    await user.keyboard('{ArrowRight}');
    expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ behavior: 'auto' }));
  });

  it('un défilement déjà fait par le doigt ne relance pas de défilement', () => {
    spyScroll();
    render(<Harness />);
    const track = screen.getByRole('group', { name: 'Repas' });
    const rect = (left: number) =>
      ({ left, width: 280, right: left + 280, top: 0, bottom: 1, height: 1 }) as DOMRect;
    track.getBoundingClientRect = () => rect(0);
    Array.from(track.children).forEach((slide, i) => {
      (slide as HTMLElement).getBoundingClientRect = () => rect((i - 1) * 290 - 5);
    });
    scrollTo.mockClear();
    fireEvent.scroll(track);
    expect(screen.getByTestId('actif')).toHaveTextContent('m1');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('aux bornes : pas de boucle, un glissé contre le bord fait rebondir la carte', () => {
    render(<Harness />);
    const track = screen.getByRole('group', { name: 'Repas' });
    const swipe = (from: number, to: number) => {
      fireEvent.touchStart(track, { touches: [{ clientX: from }] });
      fireEvent.touchEnd(track, { changedTouches: [{ clientX: to }] });
    };
    // Premier élément : tirer vers la droite (vers le précédent, qui n'existe pas).
    swipe(100, 220);
    expect(track).toHaveAttribute('data-bump', 'start');
    expect(screen.getByTestId('actif')).toHaveTextContent('m0');
  });

  it('un petit mouvement ou le sens normal ne font pas rebondir', () => {
    render(<Harness />);
    const track = screen.getByRole('group', { name: 'Repas' });
    const swipe = (from: number, to: number) => {
      fireEvent.touchStart(track, { touches: [{ clientX: from }] });
      fireEvent.touchEnd(track, { changedTouches: [{ clientX: to }] });
    };
    swipe(100, 110);
    swipe(220, 100);
    expect(track).not.toHaveAttribute('data-bump');
  });

  it('au clavier, la flèche contre le bord fait rebondir (début et fin)', async () => {
    const user = userEvent.setup();
    render(<Harness start="m8" />);
    const track = screen.getByRole('group', { name: 'Repas' });
    track.focus();
    await user.keyboard('{ArrowRight}');
    expect(track).toHaveAttribute('data-bump', 'end');
    expect(screen.getByTestId('actif')).toHaveTextContent('m8');
  });
});
