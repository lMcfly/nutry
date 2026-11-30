/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import type { ReactElement } from 'react';
import type { DayPeriod, HomeItemId } from '@domain/home';
import type { Season } from '@domain/season';
import { P } from './palette';
import type { Drawing } from './types';

/** Tapis : origine au centre (vu en légère perspective). */
const tapisSauge: Drawing = {
  anchor: 'center',
  box: [-112, -30, 224, 60],
  render: () => (
    <g>
      <ellipse cx="0" cy="2" rx="110" ry="27" fill={P.shadowSoft} />
      <ellipse cx="0" cy="0" rx="108" ry="26" fill={P.sageDark} />
      <ellipse cx="0" cy="0" rx="100" ry="22" fill={P.sage} />
      <ellipse cx="0" cy="0" rx="78" ry="16" fill="none" stroke={P.sageLight} strokeWidth="3" />
      <ellipse cx="0" cy="0" rx="50" ry="10" fill="none" stroke={P.sageLight} strokeWidth="2" />
    </g>
  ),
};

const tapisBerbere: Drawing = {
  anchor: 'center',
  box: [-116, -30, 232, 60],
  render: () => (
    <g>
      <path d="M-96 -24 H96 L112 26 H-112 Z" fill={P.cream} />
      <path d="M-90 -18 H90 L102 20 H-102 Z" fill="none" stroke={P.terracotta} strokeWidth="2" />
      {[-60, -20, 20, 60].map((x) => (
        <path
          key={x}
          d={`M${x} -12 L${x + 14} 1 L${x} 14 L${x - 14} 1 Z`}
          fill="none"
          stroke={P.ink}
          strokeWidth="1.8"
        />
      ))}
      {[-40, 0, 40].map((x) => (
        <path key={x} d={`M${x - 5} 1 L${x} -4 L${x + 5} 1 L${x} 6 Z`} fill={P.terracotta} />
      ))}
      <path
        d="M-112 26 l-4 4 M-100 26 l-2 4 M100 26 l2 4 M112 26 l4 4"
        stroke={P.creamDark}
        strokeWidth="1.6"
      />
    </g>
  ),
};

const tapisArc: Drawing = {
  anchor: 'center',
  box: [-112, -30, 224, 60],
  render: () => (
    <g>
      {[P.coral, P.mustard, P.yellow, P.sage, P.blue, P.lavender].map((c, i) => (
        <ellipse key={c} cx="0" cy="0" rx={108 - i * 15} ry={26 - i * 3.8} fill={c} />
      ))}
    </g>
  ),
};

const tapisNuage: Drawing = {
  anchor: 'center',
  box: [-108, -30, 216, 60],
  render: () => (
    <g>
      <path
        d="M-90 20 Q-110 20 -104 4 Q-112 -14 -86 -14 Q-80 -28 -50 -22 Q-30 -32 -4 -22 Q20 -32 44 -22 Q72 -30 82 -14 Q108 -14 102 4 Q108 22 86 20 Z"
        fill={P.white}
        stroke={P.blueLight}
        strokeWidth="3"
      />
      <path
        d="M-60 6 Q0 14 60 6"
        stroke={P.blueLight}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
};

const tapisYoga: Drawing = {
  anchor: 'center',
  box: [-100, -22, 200, 44],
  render: () => (
    <g>
      <path d="M-80 -16 H80 L94 18 H-94 Z" fill={P.lavender} />
      <path
        d="M-74 -10 H74 L84 12 H-84 Z"
        fill="none"
        stroke={P.lavenderDark}
        strokeWidth="1.4"
        strokeDasharray="4 4"
      />
      <ellipse cx="94" cy="10" rx="7" ry="10" fill={P.lavenderDark} />
    </g>
  ),
};

export const RUG_DRAWINGS: Partial<Record<HomeItemId, Drawing>> = {
  'tapis-sauge': tapisSauge,
  'tapis-berbere': tapisBerbere,
  'tapis-arc': tapisArc,
  'tapis-nuage': tapisNuage,
  'tapis-yoga': tapisYoga,
};

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Papier peint : motif répété sur la zone du mur. */
export type WallpaperRender = (area: Rect, uid: string) => ReactElement;

function patterned(
  id: string,
  size: readonly [number, number],
  base: string,
  motif: ReactElement,
): WallpaperRender {
  return (area, uid) => {
    const pid = `${id}-${uid}`;
    return (
      <g>
        <defs>
          <pattern id={pid} width={size[0]} height={size[1]} patternUnits="userSpaceOnUse">
            <rect width={size[0]} height={size[1]} fill={base} />
            {motif}
          </pattern>
        </defs>
        <rect x={area.x} y={area.y} width={area.w} height={area.h} fill={`url(#${pid})`} />
      </g>
    );
  };
}

export const WALLPAPERS: Partial<Record<HomeItemId, WallpaperRender>> = {
  'papier-rayures': patterned(
    'rayures',
    [24, 24],
    '#eef3ea',
    <rect x="0" y="0" width="10" height="24" fill="#d6e6d8" />,
  ),
  'papier-feuillage': patterned(
    'feuillage',
    [40, 40],
    '#eaf2e4',
    <g>
      <path d="M8 18 q6 -12 14 -6 q-4 10 -14 6 Z" fill="#b9d6b4" />
      <path d="M28 36 q6 -12 14 -6 q-4 10 -14 6 Z" fill="#c7dfc2" />
      <path d="M26 10 q-2 -8 4 -10" stroke="#a9c9a6" strokeWidth="1.4" fill="none" />
    </g>,
  ),
  'papier-pois': patterned(
    'pois',
    [22, 22],
    '#fbf1e8',
    <g>
      <circle cx="5" cy="5" r="3" fill="#f5cdb6" />
      <circle cx="16" cy="16" r="3" fill="#f5cdb6" />
    </g>,
  ),
  'papier-nuit': patterned(
    'nuit',
    [46, 46],
    '#3e4a6b',
    <g fill="#f4e7b8">
      <path d="M10 10 l1.6 3.4 3.6 .5 -2.6 2.5 .6 3.6 -3.2 -1.7 -3.2 1.7 .6 -3.6 -2.6 -2.5 3.6 -.5 Z" />
      <circle cx="34" cy="30" r="1.6" />
      <circle cx="30" cy="8" r="1" />
      <circle cx="12" cy="36" r="1.2" />
    </g>,
  ),
};

/** Revêtement de sol : motif sur la zone du sol (polygone). */
export type FloorRender = (points: string, uid: string) => ReactElement;

function floorPattern(
  id: string,
  size: readonly [number, number],
  motif: ReactElement,
): FloorRender {
  return (points, uid) => {
    const pid = `${id}-${uid}`;
    return (
      <g>
        <defs>
          <pattern id={pid} width={size[0]} height={size[1]} patternUnits="userSpaceOnUse">
            {motif}
          </pattern>
        </defs>
        <polygon points={points} fill={`url(#${pid})`} />
      </g>
    );
  };
}

export const FLOORS: Partial<Record<HomeItemId, FloorRender>> = {
  'sol-damier': floorPattern(
    'damier',
    [40, 40],
    <g>
      <rect width="40" height="40" fill="#f4efe6" />
      <rect width="20" height="20" fill="#8fb39a" />
      <rect x="20" y="20" width="20" height="20" fill="#8fb39a" />
    </g>,
  ),
  'sol-chevrons': floorPattern(
    'chevrons',
    [40, 24],
    <g>
      <rect width="40" height="24" fill="#c99566" />
      <path
        d="M0 24 L20 4 L40 24 M0 12 L20 -8 L40 12"
        stroke="#b07e52"
        strokeWidth="2.4"
        fill="none"
      />
      <path d="M0 18 L20 -2 L40 18" stroke="#d8aa7c" strokeWidth="1.4" fill="none" />
    </g>,
  ),
  'sol-terracotta': floorPattern(
    'tomettes',
    [36, 32],
    <g>
      <rect width="36" height="32" fill="#a95c3f" />
      <path d="M9 1 H27 L35 16 L27 31 H9 L1 16 Z" fill="#cf7a58" />
    </g>,
  ),
};

/** Vue par la fenêtre : saison et moment de la journée (centrée sur l'origine). */
export function WindowView({
  season,
  period,
  w,
  h,
}: {
  readonly season: Season;
  readonly period: DayPeriod;
  readonly w: number;
  readonly h: number;
}) {
  const night = period === 'nuit';
  const evening = period === 'soir';
  const sky = night ? '#2f3a5e' : evening ? '#f4b892' : season === 'hiver' ? '#d9e9f2' : '#bfe0f0';
  const hill =
    season === 'hiver'
      ? '#f3f6f8'
      : season === 'automne'
        ? '#c9b27a'
        : season === 'ete'
          ? '#9cc56f'
          : '#a8d58f';
  const canopy =
    season === 'automne'
      ? '#e59a4a'
      : season === 'hiver'
        ? '#e9eef2'
        : season === 'ete'
          ? '#5e9e5a'
          : '#8cc77e';
  const x0 = -w / 2;
  const y0 = -h / 2;
  return (
    <g>
      <rect x={x0} y={y0} width={w} height={h} fill={sky} />
      {night ? (
        <g>
          <circle cx={x0 + w * 0.72} cy={y0 + h * 0.22} r="9" fill="#f7eec8" />
          <circle cx={x0 + w * 0.76} cy={y0 + h * 0.19} r="8" fill={sky} />
          {[
            [0.2, 0.15],
            [0.4, 0.3],
            [0.55, 0.12],
            [0.3, 0.45],
            [0.85, 0.4],
          ].map(([a, b]) => (
            <circle
              key={`${a}${b}`}
              cx={x0 + w * (a ?? 0)}
              cy={y0 + h * (b ?? 0)}
              r="1.3"
              fill="#fff"
            />
          ))}
        </g>
      ) : (
        <g>
          <circle
            cx={x0 + w * 0.74}
            cy={y0 + h * 0.24}
            r="10"
            fill={evening ? '#f58a5b' : '#ffe08a'}
          />
          <ellipse cx={x0 + w * 0.3} cy={y0 + h * 0.22} rx="16" ry="6" fill="#fff" opacity=".85" />
          <ellipse cx={x0 + w * 0.38} cy={y0 + h * 0.18} rx="10" ry="6" fill="#fff" opacity=".85" />
        </g>
      )}
      <path
        d={`M${x0} ${y0 + h * 0.72} Q${x0 + w * 0.3} ${y0 + h * 0.5} ${x0 + w * 0.6} ${y0 + h * 0.66} T${x0 + w} ${y0 + h * 0.6} V${y0 + h} H${x0} Z`}
        fill={night ? '#3c4a5e' : hill}
      />
      <path
        d={`M${x0} ${y0 + h * 0.86} Q${x0 + w * 0.5} ${y0 + h * 0.72} ${x0 + w} ${y0 + h * 0.84} V${y0 + h} H${x0} Z`}
        fill={night ? '#2e3a4d' : season === 'hiver' ? '#e2e9ee' : '#7fb46a'}
      />
      <rect
        x={x0 + w * 0.22}
        y={y0 + h * 0.5}
        width="4"
        height={h * 0.26}
        fill={night ? '#2a2f3a' : '#8d6343'}
      />
      <circle
        cx={x0 + w * 0.22 + 2}
        cy={y0 + h * 0.46}
        r={w * 0.13}
        fill={night ? '#34405a' : canopy}
      />
      {season === 'printemps' && !night && (
        <g fill="#f7b6c8">
          <circle cx={x0 + w * 0.17} cy={y0 + h * 0.43} r="2.4" />
          <circle cx={x0 + w * 0.27} cy={y0 + h * 0.48} r="2.4" />
          <circle cx={x0 + w * 0.22} cy={y0 + h * 0.39} r="2.4" />
        </g>
      )}
      {season === 'hiver' && (
        <g fill="#fff" className="home-snow">
          {[0.1, 0.3, 0.5, 0.7, 0.9, 0.2, 0.6, 0.8].map((a, i) => (
            <circle key={i} cx={x0 + w * a} cy={y0 + h * ((i * 0.13 + 0.1) % 0.6)} r="1.6" />
          ))}
        </g>
      )}
      {season === 'automne' && !night && (
        <g fill="#d9773a">
          <ellipse
            cx={x0 + w * 0.5}
            cy={y0 + h * 0.4}
            rx="2.6"
            ry="1.4"
            transform={`rotate(30 ${x0 + w * 0.5} ${y0 + h * 0.4})`}
          />
          <ellipse cx={x0 + w * 0.62} cy={y0 + h * 0.55} rx="2.6" ry="1.4" />
        </g>
      )}
    </g>
  );
}

/** Fenêtre : forme du vitrage (découpe de la vue) et cadre. Origine au centre, 108 × 128. */
export interface WindowDrawing {
  readonly glass: ReactElement;
  readonly frame: ReactElement;
}

const SILL = (
  <rect x="-62" y="62" width="124" height="8" rx="3" fill={P.white} stroke={P.creamDark} />
);

export const DEFAULT_WINDOW: WindowDrawing = {
  glass: <rect x="-50" y="-58" width="100" height="116" rx="4" />,
  frame: (
    <g>
      <rect
        x="-54"
        y="-62"
        width="108"
        height="124"
        rx="6"
        fill="none"
        stroke={P.white}
        strokeWidth="8"
      />
      <path d="M0 -58 V58 M-50 0 H50" stroke={P.white} strokeWidth="5" />
      {SILL}
      <path d="M-62 -66 Q-50 0 -66 60 L-70 60 L-70 -66 Z" fill={P.coral} opacity=".9" />
      <path d="M62 -66 Q50 0 66 60 L70 60 L70 -66 Z" fill={P.coral} opacity=".9" />
      <rect x="-74" y="-70" width="148" height="6" rx="3" fill={P.woodDark} />
    </g>
  ),
};

export const WINDOWS: Partial<Record<HomeItemId, WindowDrawing>> = {
  'fenetre-arrondie': {
    glass: <path d="M-50 58 V-8 A50 50 0 0 1 50 -8 V58 Z" />,
    frame: (
      <g>
        <path
          d="M-50 58 V-8 A50 50 0 0 1 50 -8 V58 Z"
          fill="none"
          stroke={P.sageDark}
          strokeWidth="8"
        />
        <path d="M0 -58 V58 M-50 10 H50" stroke={P.sageDark} strokeWidth="4" />
        {SILL}
      </g>
    ),
  },
  'fenetre-hublot': {
    glass: <circle cx="0" cy="0" r="50" />,
    frame: (
      <g>
        <circle cx="0" cy="0" r="52" fill="none" stroke={P.blueDark} strokeWidth="10" />
        <circle cx="0" cy="0" r="46" fill="none" stroke={P.white} strokeWidth="2" opacity=".7" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle
            key={i}
            cx={Math.cos((i * Math.PI) / 4) * 52}
            cy={Math.sin((i * Math.PI) / 4) * 52}
            r="2.4"
            fill={P.white}
          />
        ))}
      </g>
    ),
  },
  'fenetre-atelier': {
    glass: <rect x="-56" y="-62" width="112" height="124" />,
    frame: (
      <g>
        <rect x="-58" y="-64" width="116" height="128" fill="none" stroke={P.ink} strokeWidth="5" />
        <path
          d="M-20 -62 V62 M20 -62 V62 M-56 -20 H56 M-56 22 H56"
          stroke={P.ink}
          strokeWidth="3"
        />
        {SILL}
      </g>
    ),
  },
};
