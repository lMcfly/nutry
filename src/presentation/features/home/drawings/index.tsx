/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import { HOME_ITEM_IDS } from '@domain/home';
import type { HomeItemId } from '@domain/home';
import { FLOOR_DRAWINGS } from './floor';
import { P } from './palette';
import { SMALL_DRAWINGS } from './small';
import { DEFAULT_WINDOW, FLOORS, RUG_DRAWINGS, WALLPAPERS, WINDOWS, WindowView } from './surfaces';
import type { Drawing } from './types';

export { FLOORS, WALLPAPERS, WINDOWS, DEFAULT_WINDOW, WindowView };
export type { Drawing, DrawOptions } from './types';
export { P } from './palette';

/** Échantillon d'un papier peint : un pan de mur. */
function wallpaperSwatch(id: HomeItemId): Drawing | undefined {
  const render = WALLPAPERS[id];
  if (!render) return undefined;
  return {
    anchor: 'center',
    box: [-40, -40, 80, 80],
    render: ({ uid }) => (
      <g>
        <clipPath id={`sw-${uid}`}>
          <rect x="-36" y="-36" width="72" height="72" rx="12" />
        </clipPath>
        <g clipPath={`url(#sw-${uid})`}>{render({ x: -36, y: -36, w: 72, h: 72 }, uid)}</g>
        <rect
          x="-36"
          y="-36"
          width="72"
          height="72"
          rx="12"
          fill="none"
          stroke={P.creamDark}
          strokeWidth="2"
        />
      </g>
    ),
  };
}

/** Échantillon d'un sol : un carreau en perspective. */
function floorSwatch(id: HomeItemId): Drawing | undefined {
  const render = FLOORS[id];
  if (!render) return undefined;
  return {
    anchor: 'center',
    box: [-44, -30, 88, 60],
    render: ({ uid }) => (
      <g>
        {render('-28,-24 28,-24 42,24 -42,24', uid)}
        <polygon
          points="-28,-24 28,-24 42,24 -42,24"
          fill="none"
          stroke={P.creamDark}
          strokeWidth="2"
        />
      </g>
    ),
  };
}

/** Vignette d'une fenêtre, avec une vue de printemps en journée. */
function windowSwatch(id: HomeItemId): Drawing | undefined {
  const drawing = WINDOWS[id];
  if (!drawing) return undefined;
  return {
    anchor: 'center',
    box: [-66, -72, 132, 146],
    render: ({ uid }) => (
      <g>
        <clipPath id={`win-${uid}`}>{drawing.glass}</clipPath>
        <g clipPath={`url(#win-${uid})`}>
          <WindowView season="printemps" period="jour" w={120} h={130} />
        </g>
        {drawing.frame}
      </g>
    ),
  };
}

/** Le dessin de chaque objet de décoration (un test vérifie qu'il n'en manque aucun). */
export const ITEM_DRAWINGS: Readonly<Record<HomeItemId, Drawing>> = Object.fromEntries(
  HOME_ITEM_IDS.map((id) => {
    const drawing =
      FLOOR_DRAWINGS[id] ??
      SMALL_DRAWINGS[id] ??
      RUG_DRAWINGS[id] ??
      wallpaperSwatch(id) ??
      floorSwatch(id) ??
      windowSwatch(id);
    return [id, drawing];
  }),
) as Record<HomeItemId, Drawing>;

/** Vignette autonome d'un objet (boutique, planche). */
export function ItemThumb({
  id,
  uid,
  lit = false,
  className,
}: {
  readonly id: HomeItemId;
  readonly uid: string;
  readonly lit?: boolean;
  readonly className?: string | undefined;
}) {
  const drawing = ITEM_DRAWINGS[id];
  const [x, y, w, h] = drawing.box;
  const pad = 6;
  return (
    <svg
      viewBox={`${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {drawing.render({ lit, uid })}
    </svg>
  );
}
