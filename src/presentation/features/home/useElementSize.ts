import { useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

/** Taille d'un élément (mesurée, suivie au redimensionnement). */
export function useElementSize<T extends HTMLElement>(): [
  RefObject<T>,
  { w: number; h: number } | undefined,
] {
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
  return [ref, size];
}
