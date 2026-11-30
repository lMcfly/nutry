import { useCallback, useRef } from 'react';

/*
 * Transition partagée de la photo d'un plat (carte du repas ↔ fiche recette), avec l'API
 * View Transitions du navigateur.
 *
 * Pourquoi pas l'option `viewTransition` de react-router : elle n'existe qu'avec un routeur de
 * données (`RouterProvider`). Nutry utilise `HashRouter` (ADR 0003), où `<Link viewTransition>`
 * et `navigate(..., { viewTransition })` sont sans effet. On appelle donc
 * `document.startViewTransition` nous-mêmes autour de la navigation.
 *
 * Déroulé : la photo de départ reçoit la classe `vt-photo` (nom de transition posé par la CSS :
 * compatible avec la CSP, aucun attribut `style`), le navigateur photographie l'ancien état, puis
 * on navigue ; la fonction de mise à jour attend que la photo d'arrivée soit montée (elle réclame
 * alors le même nom) avant que le navigateur photographie le nouvel état. Sans API ou avec
 * `prefers-reduced-motion`, on navigue simplement, sans animation.
 */

/** Classe CSS qui porte `view-transition-name` (voir `theme/global.css`). */
export const PHOTO_TRANSITION_CLASS = 'vt-photo';

/** Attente maximale de la photo d'arrivée : au-delà, la navigation se fait sans partage. */
export const TRANSITION_READY_TIMEOUT_MS = 700;

interface Pending {
  readonly key: string;
  readonly source: Element;
  target: Element | undefined;
  ready: () => void;
}

let pending: Pending | undefined;

/** Vrai si une transition animée est possible (API présente et mouvement non réduit). */
export function canAnimateTransitions(): boolean {
  if (typeof document.startViewTransition !== 'function') return false;
  const reduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return !reduced;
}

/**
 * Navigue avec la photo `source` partagée avec celle de clé `key` de la page d'arrivée.
 * Repli sans animation : `navigate` seul.
 */
export function runPhotoTransition(
  key: string | undefined,
  source: Element | null,
  navigate: () => void,
): void {
  if (key === undefined || !source || !canAnimateTransitions()) {
    navigate();
    return;
  }
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const timer = setTimeout(release, TRANSITION_READY_TIMEOUT_MS);
  const entry: Pending = {
    key,
    source,
    target: undefined,
    ready: () => {
      clearTimeout(timer);
      release();
    },
  };
  pending = entry;
  source.classList.add(PHOTO_TRANSITION_CLASS);

  const done = () => {
    clearTimeout(timer);
    entry.source.classList.remove(PHOTO_TRANSITION_CLASS);
    entry.target?.classList.remove(PHOTO_TRANSITION_CLASS);
    if (pending === entry) pending = undefined;
  };
  const transition = document.startViewTransition(async () => {
    navigate();
    await ready;
  });
  // Une transition sautée (onglet masqué, doublon de nom…) laisse tout de même la navigation faire.
  void transition.ready.catch(() => undefined);
  void transition.finished.then(done, done);
}

/** La photo d'arrivée se déclare : elle prend le nom de la transition et la débloque. */
function claim(key: string, element: Element): void {
  if (!pending || pending.key !== key || pending.target) return;
  pending.target = element;
  element.classList.add(PHOTO_TRANSITION_CLASS);
  pending.ready();
}

/**
 * Pour la photo d'un plat : `ref` à poser sur son cadre (elle réclame la transition en cours si
 * elle est l'arrivée) et `run` pour naviguer en la partageant (elle est alors le départ).
 */
export function usePhotoTransition(key: string | undefined, enabled = true) {
  const element = useRef<HTMLElement | null>(null);
  const ref = useCallback(
    (node: HTMLElement | null) => {
      element.current = node;
      if (node && key !== undefined && enabled) claim(key, node);
    },
    [key, enabled],
  );
  const run = useCallback(
    (navigate: () => void) => {
      runPhotoTransition(key, element.current, navigate);
    },
    [key],
  );
  return { ref, run };
}

/** Clic simple (pas de touche modificatrice ni de clic du milieu) : celui qui navigue en place. */
export function isPlainClick(event: {
  readonly button: number;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
}): boolean {
  return !(event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
}
