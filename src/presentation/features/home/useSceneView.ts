import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { CORE_VIEW, viewBoxFor } from './geometry';
import type { Insets, ViewBox } from './geometry';

const NO_INSETS: Insets = { top: 0, bottom: 0 };

/** Fenêtre de la scène adaptée à la taille de l'élément (la pièce remplit sans rien couper). */
export function useSceneView<T extends HTMLElement>(
  insets: Insets = NO_INSETS,
): [RefObject<T>, ViewBox] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState<{ w: number; h: number }>();
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    const update = () => {
      const { clientWidth: w, clientHeight: h } = node;
      if (w > 0 && h > 0) setSize((s) => (s && s.w === w && s.h === h ? s : { w, h }));
    };
    update();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);
  const view = useMemo(
    () => (size ? viewBoxFor(size.w, size.h, insets) : CORE_VIEW),
    [size, insets],
  );
  return [ref, view];
}
