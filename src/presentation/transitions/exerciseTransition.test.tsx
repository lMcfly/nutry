import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXERCISE_TRANSITION_CLASS, morphElement, useTutoTransition } from './exerciseTransition';
import { TRANSITION_READY_TIMEOUT_MS } from './photoTransition';

type Callback = () => Promise<void>;

/** `document.startViewTransition` simulé : note la classe au moment des deux « photos ». */
function installViewTransitions(source: () => Element | null, target: () => Element | null) {
  const seen: { before: boolean; after: boolean }[] = [];
  const start = vi.fn((update: Callback) => {
    const before = source()?.classList.contains(EXERCISE_TRANSITION_CLASS) ?? false;
    const done = Promise.resolve()
      .then(update)
      .then(() => {
        seen.push({
          before,
          after: target()?.classList.contains(EXERCISE_TRANSITION_CLASS) ?? false,
        });
      });
    return {
      ready: done,
      finished: done.then(() => new Promise<void>((resolve) => setTimeout(resolve, 0))),
      updateCallbackDone: done,
      skipTransition: () => undefined,
    };
  });
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true });
  return { start, seen };
}

function stubReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}

beforeEach(() => {
  stubReducedMotion(false);
});

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition');
  // @ts-expect-error -- retire le simulacre installé par le test
  delete window.matchMedia;
  document.body.innerHTML = '';
});

describe('transition partagée du mannequin (vignette ↔ tuto)', () => {
  it('sans View Transitions ou en mouvement réduit : change l’écran tout de suite', () => {
    const source = document.createElement('div');
    document.body.append(source);
    const update = vi.fn();
    morphElement(source, update, () => null);
    expect(update).toHaveBeenCalledTimes(1);

    const { start } = installViewTransitions(
      () => source,
      () => null,
    );
    stubReducedMotion(true);
    morphElement(source, update, () => null);
    expect(update).toHaveBeenCalledTimes(2);
    expect(start).not.toHaveBeenCalled();
    expect(source.classList.contains(EXERCISE_TRANSITION_CLASS)).toBe(false);
  });

  it('le nom passe de la vignette à la fiche, puis personne ne le garde', async () => {
    const source = document.createElement('div');
    const target = document.createElement('div');
    document.body.append(source);
    const { seen } = installViewTransitions(
      () => source,
      () => target,
    );
    const update = vi.fn(() => {
      document.body.append(target);
    });
    morphElement(source, update, () => target);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 40));
    });
    expect(update).toHaveBeenCalledTimes(1);
    // Départ nommé avant, arrivée nommée après ; un seul élément porte le nom à la fois.
    expect(seen).toEqual([{ before: true, after: true }]);
    expect(source.classList.contains(EXERCISE_TRANSITION_CLASS)).toBe(false);
    expect(target.classList.contains(EXERCISE_TRANSITION_CLASS)).toBe(false);
  });

  it('arrivée introuvable : la transition se fait sans partage, après le délai', async () => {
    vi.useFakeTimers();
    const source = document.createElement('div');
    document.body.append(source);
    const { seen } = installViewTransitions(
      () => source,
      () => null,
    );
    morphElement(
      source,
      () => undefined,
      () => null,
    );
    await vi.advanceTimersByTimeAsync(TRANSITION_READY_TIMEOUT_MS + 50);
    expect(seen).toEqual([{ before: true, after: false }]);
    vi.useRealTimers();
  });

  it('useTutoTransition : ouvre la fiche, puis la ferme vers la vignette d’origine', () => {
    function Harness() {
      const tuto = useTutoTransition<string>();
      return (
        <>
          <button
            type="button"
            onClick={(event) => {
              tuto.open('pompes', event.currentTarget);
            }}
          >
            Ouvrir
          </button>
          {tuto.current && (
            <div data-tuto-figure="">
              Fiche {tuto.current}
              <button type="button" onClick={tuto.close}>
                Fermer
              </button>
            </div>
          )}
        </>
      );
    }
    render(<Harness />);
    act(() => {
      screen.getByRole('button', { name: 'Ouvrir' }).click();
    });
    expect(screen.getByText(/Fiche pompes/)).toBeInTheDocument();
    act(() => {
      screen.getByRole('button', { name: 'Fermer' }).click();
    });
    expect(screen.queryByText(/Fiche pompes/)).toBeNull();
  });
});
