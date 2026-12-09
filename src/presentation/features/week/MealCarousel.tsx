import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode, TouchEvent } from 'react';
import styles from './MealCarousel.module.css';

export interface CarouselItem {
  readonly id: string;
  /** Nom lu par les lecteurs d'écran : « Dîner, mardi ». */
  readonly label: string;
}

interface MealCarouselProps {
  readonly items: readonly CarouselItem[];
  /** Élément au centre (celui des onglets et du bandeau de jours). */
  readonly activeId: string;
  /** Appelé pendant le glissé dès qu'un autre élément passe au centre, et au clavier. */
  readonly onActiveChange: (id: string) => void;
  /** Nom du carrousel. */
  readonly label: string;
  readonly renderItem: (id: string, active: boolean) => ReactNode;
  readonly className?: string | undefined;
  /** Nature d'un élément, lue par les lecteurs d'écran (« repas », « pièce »…). */
  readonly itemRole?: string;
  readonly testId?: string;
}

/** Distance (px) d'un glissé contre le bord qui déclenche l'effet d'élastique. */
const BUMP_DISTANCE = 24;

/** Cartes réellement dessinées de part et d'autre du centre (les autres sont des places vides). */
export const CAROUSEL_WINDOW = 2;

const prefersReducedMotion = (): boolean =>
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Attribut `inert` : absent des types de React 18, mais lu par les navigateurs. */
const INERT = { inert: '' } as Readonly<Record<string, string>>;

/**
 * Carrousel horizontal à accroche native (`scroll-snap`) : le doigt entraîne la carte avec son
 * inertie, la suivante et la précédente dépassent d'environ 10 % (on voit qu'il y a une suite).
 * L'élément le plus proche du centre devient l'actif PENDANT le glissé, ce qui met à jour le
 * jour et l'onglet repas. Clavier : flèches gauche et droite. Les cartes qui dépassent sont
 * inertes (ni focus ni lecture) ; les toucher les amène au centre. Aucune bibliothèque.
 */
export function MealCarousel({
  items,
  activeId,
  onActiveChange,
  label,
  renderItem,
  className,
  itemRole = 'repas',
  testId = 'meal-carousel',
}: MealCarouselProps) {
  const track = useRef<HTMLDivElement>(null);
  /** Élément actuellement au centre du défilement (peut précéder l'état React d'un instant). */
  const centered = useRef(-1);
  /** Bord contre lequel on vient de buter (effet d'élastique, retiré à la fin de l'animation). */
  const [bump, setBump] = useState<'start' | 'end' | undefined>(undefined);
  const touchX = useRef<number | null>(null);
  const onChange = useRef(onActiveChange);
  onChange.current = onActiveChange;

  const index = Math.max(
    0,
    items.findIndex((item) => item.id === activeId),
  );

  /** Place l'élément `target` au centre de la piste. */
  const scrollTo = (target: number, behavior: ScrollBehavior) => {
    const node = track.current;
    const slide = node?.children[target];
    if (!node || !(slide instanceof HTMLElement)) return;
    const left = slide.offsetLeft - (node.clientWidth - slide.offsetWidth) / 2;
    // `scrollTo` est absent de jsdom (tests).
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition -- absent de jsdom
    node.scrollTo?.({ left, behavior });
  };

  // Au premier affichage : directement sur l'élément actif, sans animation.
  useLayoutEffect(() => {
    centered.current = index;
    scrollTo(index, 'auto');
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois, à l'arrivée
  }, []);

  // Changement venu d'ailleurs (jour, onglet, boutons, clavier, repas lié) : la piste suit.
  // Un changement venu du glissé n'a rien à faire : la piste y est déjà.
  useEffect(() => {
    if (centered.current === index) return;
    const distance = Math.abs(index - centered.current);
    scrollTo(index, distance === 1 && !prefersReducedMotion() ? 'smooth' : 'auto');
    centered.current = index;
  }, [index]);

  /** Élément le plus proche du centre de la piste, parmi ceux autour de l'actif. */
  const onScroll = () => {
    const node = track.current;
    if (!node) return;
    const box = node.getBoundingClientRect();
    const middle = box.left + box.width / 2;
    const from = Math.max(0, centered.current - CAROUSEL_WINDOW);
    const to = Math.min(items.length - 1, centered.current + CAROUSEL_WINDOW);
    let nearest = centered.current;
    let best = Infinity;
    for (let i = from; i <= to; i += 1) {
      const rect = node.children[i]?.getBoundingClientRect();
      if (!rect) continue;
      const gap = Math.abs(rect.left + rect.width / 2 - middle);
      if (gap < best) {
        best = gap;
        nearest = i;
      }
    }
    if (nearest === centered.current) return;
    centered.current = nearest;
    const item = items[nearest];
    if (item) onChange.current(item.id);
  };

  // Tirer contre le premier ou le dernier élément ne doit pas déclencher le « retour » du
  // navigateur (balayage de bord) : le geste est annulé, seul l'élastique le remplace. L'écouteur
  // est natif et non passif (React attache les siens en passif, `preventDefault` y est ignoré).
  const edge = useRef<'start' | 'end' | 'none'>('none');
  edge.current =
    items.length <= 1
      ? 'none'
      : index === 0
        ? 'start'
        : index === items.length - 1
          ? 'end'
          : 'none';
  useEffect(() => {
    const node = track.current;
    if (!node) return undefined;
    const onMove = (event: globalThis.TouchEvent) => {
      const from = touchX.current;
      const x = event.touches[0]?.clientX;
      if (from === null || x === undefined || !event.cancelable) return;
      const dx = x - from;
      if ((edge.current === 'start' && dx > 0) || (edge.current === 'end' && dx < 0)) {
        event.preventDefault();
      }
    };
    node.addEventListener('touchmove', onMove, { passive: false });
    return () => {
      node.removeEventListener('touchmove', onMove);
    };
  }, []);

  const step = (delta: number) => {
    const target = items[index + delta];
    if (target) onActiveChange(target.id);
    else setBump(delta < 0 ? 'start' : 'end');
  };

  /** Glissé contre le premier ou le dernier élément : la carte rebondit, sans boucler. */
  const onTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchX.current = event.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const from = touchX.current;
    touchX.current = null;
    const to = event.changedTouches[0]?.clientX;
    if (from === null || to === undefined) return;
    const dx = to - from;
    if (index === 0 && dx > BUMP_DISTANCE) setBump('start');
    else if (index === items.length - 1 && dx < -BUMP_DISTANCE) setBump('end');
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowRight') step(1);
    else if (event.key === 'ArrowLeft') step(-1);
    else return;
    event.preventDefault();
  };

  return (
    <div
      ref={track}
      className={[styles.track, className ?? ''].filter(Boolean).join(' ')}
      role="group"
      aria-roledescription="carrousel"
      aria-label={label}
      tabIndex={0}
      onScroll={onScroll}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onAnimationEnd={() => {
        setBump(undefined);
      }}
      data-bump={bump}
      data-testid={testId}
    >
      {items.map((item, position) => {
        const active = position === index;
        const near = Math.abs(position - index) <= CAROUSEL_WINDOW;
        return (
          <div
            key={item.id}
            className={styles.slide}
            role="group"
            aria-roledescription={itemRole}
            aria-label={item.label}
            data-active={active}
            onClick={
              active
                ? undefined
                : () => {
                    onActiveChange(item.id);
                  }
            }
          >
            {near && (
              <div className={styles.inner} {...(active ? {} : { ...INERT, 'aria-hidden': true })}>
                {renderItem(item.id, active)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
