/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import type { ReactElement } from 'react';
import type { DayPeriod, HomeItemId } from '@domain/home';
import type { Season } from '@domain/season';
import type { Point } from '../geometry';
import { Vol, ell, fx, outline, rr } from './kit';
import { P } from './palette';
import type { Drawing, DrawOptions } from './types';

/*
 * Tapis : vus en perspective (le sol fuit), rapport hauteur / largeur ≈ 0,3. Origine au centre.
 */

const tapisSauge: Drawing = {
  anchor: 'center',
  box: [-104, -34, 208, 68],
  render: (o) => (
    <g>
      <ellipse cx="0" cy="3" rx="102" ry="31" fill={fx(o, 'contact')} />
      <Vol o={o} fill={P.sageDark} d={ell(0, 0, 100, 30)} />
      <ellipse cx="0" cy="-1" rx="92" ry="26" fill={P.sage} />
      <ellipse cx="0" cy="-1" rx="72" ry="20" fill="none" stroke={P.sageLight} strokeWidth="3" />
      <ellipse
        cx="0"
        cy="-1"
        rx="46"
        ry="12.6"
        fill="none"
        stroke={P.sageLight}
        strokeWidth="2"
        strokeDasharray="5 4"
      />
      <ellipse cx="0" cy="-1" rx="92" ry="26" fill={fx(o, 'sheen')} opacity=".35" />
    </g>
  ),
};

const tapisBerbere: Drawing = {
  anchor: 'center',
  box: [-110, -32, 220, 64],
  render: (o) => (
    <g>
      <path d="M-86 -24 H86 L108 30 H-108 Z" fill={fx(o, 'contact')} transform="translate(0 3)" />
      <Vol o={o} fill={P.cream} d="M-86 -26 H86 L106 28 H-106 Z" />
      <path d="M-80 -21 H80 L97 23 H-97 Z" fill="none" stroke={P.terracotta} strokeWidth="2.4" />
      {[-56, -18, 20, 58].map((x, i) => (
        <path
          key={x}
          d={`M${x + i * 0.5} -12 L${x + 15} 1 L${x + i * 0.5} 14 L${x - 15} 1 Z`}
          fill="none"
          stroke={P.ink}
          strokeOpacity=".7"
          strokeWidth="1.7"
        />
      ))}
      {[-37, 1, 39].map((x) => (
        <path key={x} d={`M${x - 5} 1 L${x} -4 L${x + 5} 1 L${x} 6 Z`} fill={P.terracotta} />
      ))}
      <path
        d="M-104 28 l-3 5 M-94 28 l-2 5 M-84 28 l-1 5 M84 28 l1 5 M94 28 l2 5 M104 28 l3 5"
        stroke={P.linenDark}
        strokeWidth="1.5"
      />
    </g>
  ),
};

const tapisArc: Drawing = {
  anchor: 'center',
  box: [-104, -34, 208, 68],
  render: (o) => (
    <g>
      <ellipse cx="0" cy="3" rx="102" ry="31" fill={fx(o, 'contact')} />
      {[P.coral, P.mustard, P.yellow, P.sage, P.blue, P.lavender].map((c, i) => (
        <ellipse
          key={c}
          cx="0"
          cy="0"
          rx={100 - i * 14}
          ry={30 - i * 4.2}
          fill={c}
          {...(i === 0 ? outline : {})}
        />
      ))}
      <ellipse cx="0" cy="0" rx="100" ry="30" fill={fx(o, 'sheen')} opacity=".3" />
    </g>
  ),
};

const tapisNuage: Drawing = {
  anchor: 'center',
  box: [-104, -34, 208, 68],
  render: (o) => (
    <g>
      <path
        d="M-84 26 Q-106 26 -100 8 Q-108 -12 -82 -14 Q-76 -30 -46 -24 Q-28 -34 -2 -25 Q22 -34 44 -24 Q72 -32 82 -14 Q106 -12 100 6 Q106 26 84 26 Z"
        fill={fx(o, 'contact')}
        transform="translate(0 4)"
      />
      <Vol
        o={o}
        fill={P.white}
        d="M-84 24 Q-106 24 -100 6 Q-108 -14 -82 -16 Q-76 -32 -46 -26 Q-28 -36 -2 -27 Q22 -36 44 -26 Q72 -34 82 -16 Q106 -14 100 4 Q106 24 84 24 Z"
      />
      <path
        d="M-58 6 Q0 16 58 6"
        stroke={P.blueLight}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
};

const tapisYoga: Drawing = {
  anchor: 'center',
  box: [-98, -26, 196, 52],
  render: (o) => (
    <g>
      <path d="M-78 -16 H78 L96 22 H-96 Z" fill={fx(o, 'contact')} transform="translate(0 3)" />
      <Vol o={o} fill={P.lavender} d="M-76 -18 H76 L92 20 H-92 Z" />
      <path
        d="M-70 -12 H70 L83 14 H-83 Z"
        fill="none"
        stroke={P.lavenderDark}
        strokeWidth="1.3"
        strokeDasharray="4 4"
      />
      <Vol o={o} fill={P.lavenderDark} round d={ell(90, 12, 8, 11)} />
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

/* Papiers peints : un motif répété (le mur du fond de face, les murs latéraux inclinés). */

export interface Wallpaper {
  readonly base: string;
  /** Teinte des murs latéraux, un ton plus sombre. */
  readonly side: string;
  readonly size: readonly [number, number];
  readonly motif: ReactElement;
}

export const WALLPAPERS: Partial<Record<HomeItemId, Wallpaper>> = {
  'papier-rayures': {
    base: '#eef3ea',
    side: '#dfe7da',
    size: [26, 26],
    motif: (
      <g>
        <rect x="0" y="0" width="11" height="26" fill="#d4e4d6" />
        <rect x="11" y="0" width="1.4" height="26" fill="#c3d8c6" />
      </g>
    ),
  },
  'papier-feuillage': {
    base: '#eaf2e4',
    side: '#dce8d5',
    size: [44, 44],
    motif: (
      <g>
        <path d="M8 20 q6 -13 15 -7 q-4 11 -15 7 Z" fill="#b9d6b4" />
        <path d="M8 20 L19 12" stroke="#a3c69e" strokeWidth="1" />
        <path d="M30 40 q6 -13 15 -7 q-4 11 -15 7 Z" fill="#c7dfc2" />
        <path d="M28 10 q-2 -8 4 -10" stroke="#a9c9a6" strokeWidth="1.3" fill="none" />
      </g>
    ),
  },
  'papier-pois': {
    base: '#fbf1e8',
    side: '#f0e2d6',
    size: [24, 24],
    motif: (
      <g>
        <circle cx="6" cy="6" r="3.2" fill="#f5cdb6" />
        <circle cx="18" cy="18" r="3.2" fill="#f5cdb6" />
      </g>
    ),
  },
  'papier-nuit': {
    base: '#3e4a6b',
    side: '#354060',
    size: [48, 48],
    motif: (
      <g fill="#f4e7b8">
        <path d="M10 10 l1.6 3.4 3.6 .5 -2.6 2.5 .6 3.6 -3.2 -1.7 -3.2 1.7 .6 -3.6 -2.6 -2.5 3.6 -.5 Z" />
        <circle cx="35" cy="31" r="1.6" />
        <circle cx="31" cy="8" r="1" />
        <circle cx="13" cy="38" r="1.2" />
      </g>
    ),
  },
};

/** Motif SVG d'un papier peint (`transform` : inclinaison des murs latéraux). */
export function WallpaperPattern({
  id,
  paper,
  transform,
  side = false,
}: {
  readonly id: string;
  readonly paper: Wallpaper;
  readonly transform?: string;
  readonly side?: boolean;
}) {
  const [w, h] = paper.size;
  return (
    <pattern
      id={id}
      width={w}
      height={h}
      patternUnits="userSpaceOnUse"
      patternTransform={transform}
    >
      <rect width={w} height={h} fill={side ? paper.side : paper.base} />
      <g opacity={side ? 0.8 : 1}>{paper.motif}</g>
    </pattern>
  );
}

/*
 * Sols : dessinés EN PERSPECTIVE (carreaux, lames, tomettes et chevrons fuient vers le point de
 * fuite). `FloorCtx` projette un point du sol (X, profondeur z) sur l'écran.
 */
export interface FloorCtx {
  readonly proj: (X: number, z: number) => Point;
  /** Bornes du sol : de X0 à X1, profondeur de zNear (devant) à 1 (mur du fond). */
  readonly X0: number;
  readonly X1: number;
  readonly zNear: number;
  /** Distance œil–fond (cm) : pas des carreaux en profondeur. */
  readonly depth: number;
}

export type FloorRender = (ctx: FloorCtx, uid: string) => ReactElement;

const quad = (a: Point, b: Point, c: Point, d: Point): string =>
  `M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)} L${c.x.toFixed(1)} ${c.y.toFixed(1)} L${d.x.toFixed(1)} ${d.y.toFixed(1)} Z`;

/** Profondeurs (z) d'un pas régulier en cm, du fond vers l'avant. */
function depthSteps(ctx: FloorCtx, step: number, offset = 0): number[] {
  const out: number[] = [];
  for (let d = ctx.depth - offset; d / ctx.depth >= ctx.zNear - step / ctx.depth; d -= step) {
    out.push(Math.max(d / ctx.depth, 0.05));
  }
  return out;
}

/** Parquet en lames (sol natif) : lames dans le sens de la profondeur, joints décalés. */
export function planks(base: string, alt: string, joint: string): FloorRender {
  return (ctx) => {
    const width = 14;
    const strips: string[] = [];
    const joints: string[] = [];
    const lines: string[] = [];
    let k = 0;
    for (let X = ctx.X0; X < ctx.X1; X += width, k += 1) {
      const X2 = Math.min(ctx.X1, X + width);
      if (k % 2 === 1)
        strips.push(
          quad(ctx.proj(X, 1), ctx.proj(X2, 1), ctx.proj(X2, ctx.zNear), ctx.proj(X, ctx.zNear)),
        );
      if (k > 0) {
        const a = ctx.proj(X, 1);
        const b = ctx.proj(X, ctx.zNear);
        lines.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      }
      // Joints : une lame fait ~1,2 m, décalée d'une rangée à l'autre.
      for (let d = ctx.depth - ((k * 47) % 120); d / ctx.depth > ctx.zNear; d -= 120) {
        const z = d / ctx.depth;
        const a = ctx.proj(X, z);
        const b = ctx.proj(X2, z);
        joints.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      }
    }
    return (
      <g>
        <rect x="-2000" y="-2000" width="4000" height="4000" fill={base} />
        <path d={strips.join(' ')} fill={alt} />
        <path d={lines.join(' ')} stroke={joint} strokeWidth="1.1" />
        <path d={joints.join(' ')} stroke={joint} strokeWidth="1" opacity=".8" />
      </g>
    );
  };
}

/** Carrelage en damier (et carreaux de la cuisine). */
export function checker(
  light: string,
  dark: string,
  size: number,
  jointColor?: string,
): FloorRender {
  return (ctx) => {
    const cells: string[] = [];
    const zs = depthSteps(ctx, size);
    zs.forEach((z, row) => {
      const z2 = Math.max(0.05, z - size / ctx.depth);
      let col = 0;
      for (let X = ctx.X0; X < ctx.X1; X += size, col += 1) {
        if ((row + col) % 2 === 0)
          cells.push(
            quad(ctx.proj(X, z), ctx.proj(X + size, z), ctx.proj(X + size, z2), ctx.proj(X, z2)),
          );
      }
    });
    const joints: string[] = [];
    if (jointColor) {
      for (let X = ctx.X0; X <= ctx.X1; X += size) {
        const a = ctx.proj(X, 1);
        const b = ctx.proj(X, ctx.zNear * 0.6);
        joints.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      }
      zs.forEach((z) => {
        const a = ctx.proj(ctx.X0, z);
        const b = ctx.proj(ctx.X1, z);
        joints.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
      });
    }
    return (
      <g>
        <rect x="-2000" y="-2000" width="4000" height="4000" fill={light} />
        <path d={cells.join(' ')} fill={dark} />
        {jointColor && <path d={joints.join(' ')} stroke={jointColor} strokeWidth="1" />}
      </g>
    );
  };
}

const chevrons: FloorRender = (ctx) => {
  const col = 32;
  const step = 11;
  const lines: string[] = [];
  const seams: string[] = [];
  let c = 0;
  for (let X = ctx.X0; X < ctx.X1; X += col, c += 1) {
    const dir = c % 2 === 0 ? 1 : -1;
    const a = ctx.proj(X, 1);
    const b = ctx.proj(X, ctx.zNear);
    seams.push(`M${a.x.toFixed(1)} ${a.y.toFixed(1)} L${b.x.toFixed(1)} ${b.y.toFixed(1)}`);
    for (let d = ctx.depth + col; d / ctx.depth > ctx.zNear - col / ctx.depth; d -= step) {
      const p = ctx.proj(X, Math.max(0.05, d / ctx.depth));
      const q = ctx.proj(X + col, Math.max(0.05, (d - col * dir) / ctx.depth));
      lines.push(`M${p.x.toFixed(1)} ${p.y.toFixed(1)} L${q.x.toFixed(1)} ${q.y.toFixed(1)}`);
    }
  }
  return (
    <g>
      <rect x="-2000" y="-2000" width="4000" height="4000" fill="#c99566" />
      <path d={lines.join(' ')} stroke="#ad7b50" strokeWidth="1.3" />
      <path d={seams.join(' ')} stroke="#9c6c44" strokeWidth="1.6" />
    </g>
  );
};

const tomettes: FloorRender = (ctx) => {
  const r = 14;
  const hexes: string[] = [];
  const dark: string[] = [];
  const dz = r * 1.5;
  let row = 0;
  for (let d = ctx.depth; d / ctx.depth > ctx.zNear - 0.05; d -= dz, row += 1) {
    let col = 0;
    for (let X = ctx.X0 - r + (row % 2) * r * 0.866; X < ctx.X1 + r; X += r * 1.732, col += 1) {
      const corners = Array.from({ length: 6 }, (_, i) => {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        return ctx.proj(
          X + Math.cos(a) * r * 0.94,
          Math.max(0.05, (d + Math.sin(a) * r * 0.94) / ctx.depth),
        );
      });
      const path = `M${corners.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')} Z`;
      if ((col * 7 + row * 3) % 5 === 0) dark.push(path);
      else hexes.push(path);
    }
  }
  return (
    <g>
      <rect x="-2000" y="-2000" width="4000" height="4000" fill="#9c553a" />
      <path d={hexes.join(' ')} fill="#cf7a58" />
      <path d={dark.join(' ')} fill="#bf6a49" />
    </g>
  );
};

export const FLOORS: Partial<Record<HomeItemId, FloorRender>> = {
  'sol-damier': checker('#f4efe6', '#8fb39a', 42),
  'sol-chevrons': chevrons,
  'sol-terracotta': tomettes,
};

/* Vue par la fenêtre : saison et moment de la journée (centrée sur l'origine). */

function skyColors(season: Season, period: DayPeriod): readonly [string, string] {
  if (period === 'nuit') return ['#1f2a4d', '#3d4a78'];
  if (period === 'soir') return ['#e98f74', '#f8d3a6'];
  if (period === 'matin')
    return season === 'hiver' ? ['#cfe2ee', '#f6e6d6'] : ['#b9dcf0', '#fbe8cf'];
  return season === 'hiver' ? ['#cfe2ee', '#eef5f8'] : ['#9fd0ec', '#e3f2f6'];
}

export function WindowView({
  season,
  period,
  w,
  h,
  uid,
}: {
  readonly season: Season;
  readonly period: DayPeriod;
  readonly w: number;
  readonly h: number;
  readonly uid: string;
}) {
  const night = period === 'nuit';
  const evening = period === 'soir';
  const [skyTop, skyLow] = skyColors(season, period);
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
  const sky = `sky-${uid}`;
  return (
    <g>
      <defs>
        <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={skyTop} />
          <stop offset="1" stopColor={skyLow} />
        </linearGradient>
      </defs>
      <rect x={x0} y={y0} width={w} height={h} fill={`url(#${sky})`} />
      {night ? (
        <g>
          <circle cx={x0 + w * 0.72} cy={y0 + h * 0.22} r="16" fill="#f7eec8" opacity=".18" />
          <circle cx={x0 + w * 0.72} cy={y0 + h * 0.22} r="8.5" fill="#f7eec8" />
          <circle cx={x0 + w * 0.755} cy={y0 + h * 0.195} r="7.5" fill={skyTop} />
          {[
            [0.12, 0.12, 1.4],
            [0.3, 0.3, 1],
            [0.45, 0.1, 1.6],
            [0.22, 0.46, 1],
            [0.86, 0.42, 1.2],
            [0.56, 0.36, 0.9],
            [0.38, 0.2, 0.8],
            [0.9, 0.12, 1],
            [0.64, 0.06, 0.8],
          ].map(([a, b, r]) => (
            <circle
              key={`${a}${b}`}
              cx={x0 + w * (a ?? 0)}
              cy={y0 + h * (b ?? 0)}
              r={r}
              fill="#fff"
              className="home-star"
            />
          ))}
        </g>
      ) : (
        <g>
          <circle
            cx={x0 + w * 0.74}
            cy={y0 + h * (evening ? 0.5 : 0.24)}
            r="16"
            fill={evening ? '#f58a5b' : '#ffe08a'}
            opacity=".3"
          />
          <circle
            cx={x0 + w * 0.74}
            cy={y0 + h * (evening ? 0.5 : 0.24)}
            r="9"
            fill={evening ? '#f58a5b' : '#ffe08a'}
          />
          <g fill="#fff" opacity={evening ? 0.55 : 0.9}>
            <ellipse cx={x0 + w * 0.3} cy={y0 + h * 0.22} rx="15" ry="5.6" />
            <ellipse cx={x0 + w * 0.37} cy={y0 + h * 0.18} rx="9" ry="5.6" />
          </g>
        </g>
      )}
      <path
        d={`M${x0} ${y0 + h * 0.72} Q${x0 + w * 0.3} ${y0 + h * 0.5} ${x0 + w * 0.6} ${y0 + h * 0.66} T${x0 + w} ${y0 + h * 0.6} V${y0 + h} H${x0} Z`}
        fill={night ? '#34405f' : hill}
      />
      {/* toits lointains */}
      <g fill={night ? '#2a3350' : '#e9dccb'} opacity=".9">
        <path
          d={`M${x0 + w * 0.48} ${y0 + h * 0.7} h${w * 0.12} v-${h * 0.06} l-${w * 0.06} -${h * 0.05} l-${w * 0.06} ${h * 0.05} Z`}
        />
      </g>
      {night && (
        <rect x={x0 + w * 0.53} y={y0 + h * 0.645} width="2.4" height="2.4" fill="#ffd98a" />
      )}
      <path
        d={`M${x0} ${y0 + h * 0.86} Q${x0 + w * 0.5} ${y0 + h * 0.72} ${x0 + w} ${y0 + h * 0.84} V${y0 + h} H${x0} Z`}
        fill={night ? '#28324a' : season === 'hiver' ? '#e2e9ee' : '#7fb46a'}
      />
      <rect
        x={x0 + w * 0.22}
        y={y0 + h * 0.5}
        width="4"
        height={h * 0.26}
        fill={night ? '#20263a' : '#8d6343'}
      />
      <circle
        cx={x0 + w * 0.22 + 2}
        cy={y0 + h * 0.46}
        r={w * 0.13}
        fill={night ? '#2e3a56' : canopy}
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

/**
 * Fenêtre du mur du fond : forme du vitrage (découpe de la vue), cadre, et carreaux (polygones,
 * repère de la fenêtre) qui dessinent la tache de soleil au sol. Origine au centre, ~104 × 116.
 */
export interface WindowDrawing {
  readonly glass: ReactElement;
  readonly frame: (o: DrawOptions) => ReactElement;
  readonly panes: readonly (readonly (readonly [number, number])[])[];
}

function Sill({ o, w = 124 }: { o: DrawOptions; w?: number }) {
  return (
    <g>
      <path
        d={rr(-w / 2 + 2, 62, w - 4, 8, 2)}
        fill="#3a2416"
        opacity=".12"
        transform="translate(1 4)"
      />
      <Vol o={o} fill={P.white} d={rr(-w / 2, 58, w, 8, 2.5)} />
    </g>
  );
}

const rectPanes = (cols: number, rows: number, w: number, h: number, bar: number) => {
  const out: (readonly [number, number])[][] = [];
  const pw = (w - bar * (cols - 1)) / cols;
  const ph = (h - bar * (rows - 1)) / rows;
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
      const x = -w / 2 + c * (pw + bar);
      const y = -h / 2 + r * (ph + bar);
      out.push([
        [x, y],
        [x + pw, y],
        [x + pw, y + ph],
        [x, y + ph],
      ]);
    }
  }
  return out;
};

const arc = (cx: number, cy: number, r: number, from: number, to: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as const;
  });

export const DEFAULT_WINDOW: WindowDrawing = {
  glass: <rect x="-50" y="-56" width="100" height="112" rx="3" />,
  panes: rectPanes(2, 2, 100, 112, 5),
  frame: (o) => (
    <g>
      <path
        d={rr(-56, -62, 112, 124, 5)}
        fill="#3a2416"
        opacity=".14"
        transform="translate(2 4)"
        filter={fx(o, 'soft')}
      />
      <path
        d="M-56 -62 H56 V62 H-56 Z M-50 -56 V56 H50 V-56 Z"
        fillRule="evenodd"
        fill={P.white}
        {...outline}
      />
      <path d="M0 -56 V56 M-50 0 H50" stroke={P.white} strokeWidth="5" />
      <path d="M-50 -56 H50 V56" fill="none" stroke="#3a2416" strokeOpacity=".12" strokeWidth="3" />
      <rect x="-50" y="-56" width="100" height="112" fill={fx(o, 'glass')} opacity=".45" />
      <Sill o={o} />
    </g>
  ),
};

export const WINDOWS: Partial<Record<HomeItemId, WindowDrawing>> = {
  'fenetre-arrondie': {
    glass: <path d="M-50 56 V-6 A50 50 0 0 1 50 -6 V56 Z" />,
    panes: [
      [
        [-50, 10],
        [-2, 10],
        [-2, 56],
        [-50, 56],
      ],
      [
        [2, 10],
        [50, 10],
        [50, 56],
        [2, 56],
      ],
      [...arc(0, -6, 50, Math.PI, Math.PI * 1.5, 6), [-2, -56], [-2, 6], [-50, 6]],
      [[2, -56], ...arc(0, -6, 50, Math.PI * 1.5, Math.PI * 2, 6), [50, 6], [2, 6]],
    ],
    frame: (o) => (
      <g>
        <path
          d="M-56 62 V-6 A56 56 0 0 1 56 -6 V62 Z"
          fill="#3a2416"
          opacity=".14"
          transform="translate(2 4)"
          filter={fx(o, 'soft')}
        />
        <path
          d="M-56 62 V-6 A56 56 0 0 1 56 -6 V62 Z M-50 56 V-6 A50 50 0 0 1 50 -6 V56 Z"
          fillRule="evenodd"
          fill={P.sageDark}
          {...outline}
        />
        <path d="M0 -56 V56 M-50 8 H50" stroke={P.sageDark} strokeWidth="4" />
        <path d="M-50 56 V-6 A50 50 0 0 1 50 -6 V56 Z" fill={fx(o, 'glass')} opacity=".45" />
        <Sill o={o} />
      </g>
    ),
  },
  'fenetre-hublot': {
    glass: <circle cx="0" cy="0" r="48" />,
    panes: [arc(0, 0, 48, 0, Math.PI * 2, 18)],
    frame: (o) => (
      <g>
        <circle cx="2" cy="4" r="56" fill="#3a2416" opacity=".14" filter={fx(o, 'soft')} />
        <circle cx="0" cy="0" r="53" fill="none" stroke={P.blueDark} strokeWidth="10" />
        <circle cx="0" cy="0" r="58" fill="none" {...outline} />
        <circle cx="0" cy="0" r="48" fill="none" {...outline} />
        <circle cx="0" cy="0" r="48" fill={fx(o, 'glass')} opacity=".45" />
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <circle
            key={i}
            cx={Math.cos((i * Math.PI) / 4) * 53}
            cy={Math.sin((i * Math.PI) / 4) * 53}
            r="2.3"
            fill={P.white}
          />
        ))}
      </g>
    ),
  },
  'fenetre-atelier': {
    glass: <rect x="-54" y="-60" width="108" height="120" />,
    panes: rectPanes(3, 3, 108, 120, 3),
    frame: (o) => (
      <g>
        <rect
          x="-56"
          y="-62"
          width="112"
          height="124"
          fill="#3a2416"
          opacity=".14"
          transform="translate(2 4)"
          filter={fx(o, 'soft')}
        />
        <rect x="-56" y="-62" width="112" height="124" fill="none" stroke={P.ink} strokeWidth="5" />
        <path
          d="M-18 -60 V60 M18 -60 V60 M-54 -20 H54 M-54 20 H54"
          stroke={P.ink}
          strokeWidth="3"
        />
        <rect x="-54" y="-60" width="108" height="120" fill={fx(o, 'glass')} opacity=".45" />
        <Sill o={o} w={128} />
      </g>
    ),
  },
};
