import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  PHOTO_TRANSITION_CLASS,
  TRANSITION_READY_TIMEOUT_MS,
  canAnimateTransitions,
  isPlainClick,
  runPhotoTransition,
  usePhotoTransition,
} from './photoTransition';

type Callback = () => Promise<void>;

/** `document.startViewTransition` simulé : exécute la mise à jour puis termine la transition. */
function installViewTransitions() {
  const calls: Callback[] = [];
  const start = vi.fn((update: Callback) => {
    calls.push(update);
    const done = Promise.resolve().then(update);
    return {
      ready: done,
      // La transition dure un instant après la mise à jour (animation).
      finished: done.then(() => new Promise<void>((resolve) => setTimeout(resolve, 0))),
      updateCallbackDone: done,
      skipTransition: () => undefined,
    };
  });
  Object.defineProperty(document, 'startViewTransition', { value: start, configurable: true });
  return start;
}

function stubReducedMotion(reduce: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}

/** Photo d'arrivée : réclame la transition de la recette `r1`. */
function Target() {
  const { ref } = usePhotoTransition('r1');
  return <div ref={ref} data-testid="target" />;
}

beforeEach(() => {
  stubReducedMotion(false);
});

afterEach(() => {
  Reflect.deleteProperty(document, 'startViewTransition');
  // @ts-expect-error -- retire le simulacre installé par le test
  delete window.matchMedia;
  vi.useRealTimers();
});

describe('transition partagée de la photo', () => {
  it('sans View Transitions : navigue tout de suite, sans animation ni classe', () => {
    const source = document.createElement('div');
    const navigate = vi.fn();
    expect(canAnimateTransitions()).toBe(false);
    runPhotoTransition('r1', source, navigate);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(source.classList.contains(PHOTO_TRANSITION_CLASS)).toBe(false);
  });

  it('avec prefers-reduced-motion : repli sans animation même si l’API existe', () => {
    const start = installViewTransitions();
    stubReducedMotion(true);
    const navigate = vi.fn();
    expect(canAnimateTransitions()).toBe(false);
    runPhotoTransition('r1', document.createElement('div'), navigate);
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(start).not.toHaveBeenCalled();
  });

  it('sans photo de départ ou sans clé : navigue simplement', () => {
    const start = installViewTransitions();
    const navigate = vi.fn();
    runPhotoTransition('r1', null, navigate);
    runPhotoTransition(undefined, document.createElement('div'), navigate);
    expect(navigate).toHaveBeenCalledTimes(2);
    expect(start).not.toHaveBeenCalled();
  });

  it('nomme la photo de départ, attend l’arrivée qui prend le même nom, puis nettoie', async () => {
    const start = installViewTransitions();
    const source = document.createElement('div');
    document.body.append(source);
    const view = render(<div />);
    const navigate = vi.fn(() => {
      view.rerender(<Target />);
    });

    runPhotoTransition('r1', source, navigate);
    // Le nom est posé AVANT la prise de l'ancien état.
    expect(source.classList.contains(PHOTO_TRANSITION_CLASS)).toBe(true);
    expect(start).toHaveBeenCalledTimes(1);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(view.getByTestId('target').classList.contains(PHOTO_TRANSITION_CLASS)).toBe(true);

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(source.classList.contains(PHOTO_TRANSITION_CLASS)).toBe(false);
    expect(view.getByTestId('target').classList.contains(PHOTO_TRANSITION_CLASS)).toBe(false);
    source.remove();
  });

  it('n’attend pas indéfiniment une photo d’arrivée qui ne vient pas', async () => {
    vi.useFakeTimers();
    installViewTransitions();
    const source = document.createElement('div');
    const navigate = vi.fn();
    runPhotoTransition('r1', source, navigate);
    await vi.advanceTimersByTimeAsync(0);
    expect(source.classList.contains(PHOTO_TRANSITION_CLASS)).toBe(true);
    await vi.advanceTimersByTimeAsync(TRANSITION_READY_TIMEOUT_MS + 10);
    expect(source.classList.contains(PHOTO_TRANSITION_CLASS)).toBe(false);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('une photo qui n’est pas celle de la transition ne prend pas le nom', async () => {
    installViewTransitions();
    const source = document.createElement('div');
    const view = render(<div />);
    runPhotoTransition('autre-recette', source, () => {
      view.rerender(<Target />);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(view.getByTestId('target').classList.contains(PHOTO_TRANSITION_CLASS)).toBe(false);
    await act(async () => {
      await vi.waitFor(
        () => {
          expect(source.classList.contains(PHOTO_TRANSITION_CLASS)).toBe(false);
        },
        { timeout: TRANSITION_READY_TIMEOUT_MS + 500 },
      );
    });
  });

  it('ne détourne que le clic simple, pas ceux qui ouvrent un onglet', () => {
    const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
    expect(isPlainClick(click)).toBe(true);
    expect(isPlainClick({ ...click, ctrlKey: true })).toBe(false);
    expect(isPlainClick({ ...click, metaKey: true })).toBe(false);
    expect(isPlainClick({ ...click, shiftKey: true })).toBe(false);
    expect(isPlainClick({ ...click, button: 1 })).toBe(false);
  });
});
