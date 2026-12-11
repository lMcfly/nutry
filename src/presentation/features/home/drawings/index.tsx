/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import { HOME_ITEM_IDS } from '@domain/home';
import type { HomeItemId, RoomId, SlotId } from '@domain/home';
import { fitScale, placedBox, slotPlace } from '../geometry';
import type { Box } from '../geometry';
import { FLOOR_DRAWINGS } from './floor';
import { SceneDefs } from './kit';
import { P } from './palette';
import { SEASONAL_DRAWINGS } from './seasonal';
import { SMALL_DRAWINGS } from './small';
import {
  DEFAULT_WINDOW,
  FLOORS,
  RUG_DRAWINGS,
  WALLPAPERS,
  WINDOWS,
  WallpaperPattern,
  WindowView,
  checker,
  planks,
} from './surfaces';
import type { FloorCtx } from './surfaces';
import type { Drawing } from './types';

export {
  FLOORS,
  WALLPAPERS,
  WINDOWS,
  DEFAULT_WINDOW,
  WindowView,
  WallpaperPattern,
  checker,
  planks,
};
export type { FloorCtx, FloorRender, WindowDrawing, Wallpaper } from './surfaces';
export type { Drawing, DrawOptions } from './types';
export { P } from './palette';

/** Échantillon d'un papier peint : un pan de mur. */
function wallpaperSwatch(id: HomeItemId): Drawing | undefined {
  const paper = WALLPAPERS[id];
  if (!paper) return undefined;
  return {
    anchor: 'center',
    box: [-40, -40, 80, 80],
    render: ({ uid }) => (
      <g>
        <defs>
          <WallpaperPattern id={`sw-${uid}`} paper={paper} />
        </defs>
        <rect x="-36" y="-36" width="72" height="72" rx="12" fill={`url(#sw-${uid})`} />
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

/** Petit sol en perspective (vignette) : un carré de ~1 m vu de biais. */
const SWATCH_FLOOR: FloorCtx = {
  proj: (X, z) => ({ x: (X / z) * 0.5, y: -114 + 90 / z }),
  X0: -56,
  X1: 56,
  zNear: 0.667,
  depth: 280,
};

function floorSwatch(id: HomeItemId): Drawing | undefined {
  const render = FLOORS[id];
  if (!render) return undefined;
  const shape = '-28,-24 28,-24 42,21 -42,21';
  return {
    anchor: 'center',
    box: [-44, -28, 88, 52],
    render: ({ uid }) => (
      <g>
        <clipPath id={`fl-${uid}`}>
          <polygon points={shape} />
        </clipPath>
        <g clipPath={`url(#fl-${uid})`}>{render(SWATCH_FLOOR, uid)}</g>
        <polygon
          points={shape}
          fill="none"
          stroke={P.creamDark}
          strokeWidth="2"
          strokeLinejoin="round"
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
    box: [-66, -68, 132, 140],
    render: (o) => (
      <g>
        <clipPath id={`win-${o.uid}`}>{drawing.glass}</clipPath>
        <g clipPath={`url(#win-${o.uid})`}>
          <WindowView season="printemps" period="jour" w={120} h={130} uid={o.uid} />
        </g>
        {drawing.frame(o)}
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
      SEASONAL_DRAWINGS[id] ??
      RUG_DRAWINGS[id] ??
      wallpaperSwatch(id) ??
      floorSwatch(id) ??
      windowSwatch(id);
    return [id, drawing];
  }),
) as Record<HomeItemId, Drawing>;

/** Où et à quelle échelle un objet se dessine dans son emplacement. */
export function placement(
  room: RoomId,
  slot: SlotId,
  id: HomeItemId,
): { x: number; y: number; scale: number; box: Box } | undefined {
  const drawing = ITEM_DRAWINGS[id];
  const place = slotPlace(room, slot);
  const scale = fitScale(place, drawing.box);
  return { x: place.x, y: place.y, scale, box: placedBox(place, drawing.box, scale) };
}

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
  const scene = `t${uid}`;
  return (
    <svg
      viewBox={`${x - pad} ${y - pad} ${w + pad * 2} ${h + pad * 2}`}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <SceneDefs id={scene} />
      {drawing.render({ lit, uid, scene })}
    </svg>
  );
}
