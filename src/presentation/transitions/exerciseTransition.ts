import { useCallback, useRef, useState } from 'react';
import { TRANSITION_READY_TIMEOUT_MS, canAnimateTransitions } from './photoTransition';

/*
 * Transition partagée du mannequin d'un exercice (vignette ↔ fiche tuto), même mécanisme que
 * la photo d'un plat (`photoTransition.ts`) : View Transitions du navigateur, nom posé par une
 * classe CSS (`vt-exercise`, CSP oblige), repli sans animation sans API ou avec
 * `prefers-reduced-motion`.
 *
 * Différence avec la photo : la fiche tuto s'ouvre par-dessus l'écran (feuille plein écran) au
 * lieu de remplacer la page. La vignette de départ reste donc montée : elle rend le nom avant que
 * la fiche le prenne (deux éléments du même nom feraient sauter la transition), et au retour on
 * le lui redonne pour que le mannequin y retourne.
 */

/** Classe CSS qui porte `view-transition-name: exercise-figure` (voir `theme/global.css`). */
export const EXERCISE_TRANSITION_CLASS = 'vt-exercise';

/** Repère du mannequin de la fiche tuto (arrivée à l'ouverture, départ au retour). */
export const TUTO_FIGURE_SELECTOR = '[data-tuto-figure]';

const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Attend que l'élément d'arrivée soit monté (rendu React asynchrone, fiche chargée) ; abandonne
 * après le délai commun. `setTimeout` plutôt que `requestAnimationFrame`, suspendu pendant la
 * mise à jour d'une transition.
 */
async function waitFor(find: () => Element | null | undefined): Promise<Element | undefined> {
  const start = performance.now();
  for (;;) {
    const found = find();
    if (found?.isConnected) return found;
    if (performance.now() - start >= TRANSITION_READY_TIMEOUT_MS) return undefined;
    await wait(16);
  }
}

/**
 * Change l'écran (`update`) en faisant voyager l'élément `source` jusqu'à celui que `target`
 * trouve après le changement. Sans source, sans API ou en mouvement réduit : `update` seul.
 */
export function morphElement(
  source: Element | null | undefined,
  update: () => void,
  target: () => Element | null | undefined,
): void {
  if (!source?.isConnected || !canAnimateTransitions()) {
    update();
    return;
  }
  source.classList.add(EXERCISE_TRANSITION_CLASS);
  let arrival: Element | undefined;
  const transition = document.startViewTransition(async () => {
    source.classList.remove(EXERCISE_TRANSITION_CLASS);
    update();
    arrival = await waitFor(target);
    arrival?.classList.add(EXERCISE_TRANSITION_CLASS);
  });
  const done = () => {
    source.classList.remove(EXERCISE_TRANSITION_CLASS);
    arrival?.classList.remove(EXERCISE_TRANSITION_CLASS);
  };
  // Une transition sautée laisse tout de même le changement se faire.
  void transition.ready.catch(() => undefined);
  void transition.finished.then(done, done);
}

const tutoFigure = () => document.querySelector(TUTO_FIGURE_SELECTOR);

/**
 * Fiche tuto ouverte depuis une vignette : `open(exercice, vignette)` fait voyager le mannequin
 * jusqu'en haut à gauche de la fiche, `close()` le ramène à sa vignette (si elle est encore là).
 */
export function useTutoTransition<T>() {
  const [current, setCurrent] = useState<T | undefined>();
  const origin = useRef<Element | null>(null);
  const open = useCallback((item: T, source?: Element | null) => {
    origin.current = source ?? null;
    morphElement(
      source,
      () => {
        setCurrent(item);
      },
      tutoFigure,
    );
  }, []);
  const close = useCallback(() => {
    const back = origin.current;
    origin.current = null;
    morphElement(
      back?.isConnected ? tutoFigure() : null,
      () => {
        setCurrent(undefined);
      },
      () => back,
    );
  }, []);
  return { current, open, close };
}
