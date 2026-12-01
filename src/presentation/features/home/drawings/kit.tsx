/* eslint-disable react-refresh/only-export-components -- boîte à outils des dessins : constantes et petits composants SVG */
import { P } from './palette';
import type { DrawOptions } from './types';

/**
 * Boîte à outils commune aux 50 objets : un même contour (couleur, épaisseur, arrondis), un
 * même volume (dégradé clair en haut, ombré en bas), une même ombre de contact. Les dégradés
 * sont définis une fois par SVG (`SceneDefs`) et référencés par `fx`.
 */
export const LINE_WIDTH = 1.6;

export const outline = {
  stroke: P.line,
  strokeWidth: LINE_WIDTH,
  strokeLinejoin: 'round',
  strokeLinecap: 'round',
  strokeOpacity: 0.62,
} as const;

type Fx = 'vol' | 'volRound' | 'contact' | 'glow' | 'glass' | 'sheen' | 'soft';

/** Référence d'un dégradé ou d'un filtre commun de la scène. */
export const fx = (o: Pick<DrawOptions, 'scene'>, name: Fx): string => `url(#${name}-${o.scene})`;

/** Dégradés et filtres partagés par tous les objets d'un même SVG. */
export function SceneDefs({ id }: { readonly id: string }) {
  return (
    <defs>
      <linearGradient id={`vol-${id}`} x1="0" y1="0" x2=".45" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".34" />
        <stop offset=".42" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#3a2416" stopOpacity=".2" />
      </linearGradient>
      <radialGradient id={`volRound-${id}`} cx=".36" cy=".3" r=".78">
        <stop offset="0" stopColor="#fff" stopOpacity=".45" />
        <stop offset=".45" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#3a2416" stopOpacity=".24" />
      </radialGradient>
      <radialGradient id={`contact-${id}`}>
        <stop offset="0" stopColor="#3a2416" stopOpacity=".34" />
        <stop offset=".6" stopColor="#3a2416" stopOpacity=".14" />
        <stop offset="1" stopColor="#3a2416" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={`glow-${id}`}>
        <stop offset="0" stopColor="#ffe3a0" stopOpacity=".9" />
        <stop offset=".45" stopColor="#ffd78a" stopOpacity=".35" />
        <stop offset="1" stopColor="#ffd78a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`glass-${id}`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".55" />
        <stop offset=".5" stopColor="#fff" stopOpacity=".1" />
        <stop offset="1" stopColor="#fff" stopOpacity=".3" />
      </linearGradient>
      <linearGradient id={`sheen-${id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".5" />
        <stop offset="1" stopColor="#fff" stopOpacity="0" />
      </linearGradient>
      <filter id={`soft-${id}`} x="-30%" y="-30%" width="160%" height="160%">
        <feGaussianBlur stdDeviation="2.4" />
      </filter>
    </defs>
  );
}

/** Rectangle arrondi en chemin. */
export function rr(x: number, y: number, w: number, h: number, r: number): string {
  const k = Math.min(r, w / 2, h / 2);
  return `M${x + k} ${y} H${x + w - k} Q${x + w} ${y} ${x + w} ${y + k} V${y + h - k} Q${x + w} ${y + h} ${x + w - k} ${y + h} H${x + k} Q${x} ${y + h} ${x} ${y + h - k} V${y + k} Q${x} ${y} ${x + k} ${y} Z`;
}

/** Ellipse en chemin. */
export function ell(cx: number, cy: number, rx: number, ry: number): string {
  return `M${cx - rx} ${cy} A${rx} ${ry} 0 1 0 ${cx + rx} ${cy} A${rx} ${ry} 0 1 0 ${cx - rx} ${cy} Z`;
}

/**
 * Une forme pleine avec son volume et son contour : aplat, dégradé de volume (clair en haut,
 * ombré en bas) puis contour commun. `round` : volume sphérique (boules, pots, fruits).
 */
export function Vol({
  d,
  fill,
  o,
  round = false,
  line = true,
  flat = false,
}: {
  readonly d: string;
  readonly fill: string;
  readonly o: Pick<DrawOptions, 'scene'>;
  readonly round?: boolean;
  readonly line?: boolean;
  readonly flat?: boolean;
}) {
  return (
    <g>
      <path d={d} fill={fill} />
      {!flat && <path d={d} fill={fx(o, round ? 'volRound' : 'vol')} />}
      {line && <path d={d} fill="none" {...outline} />}
    </g>
  );
}

/** Ombre de contact au sol, douce et un peu plus large que l'objet. */
export function Contact({
  w,
  o,
  y = 0,
  depth = 0.2,
}: {
  readonly w: number;
  readonly o: Pick<DrawOptions, 'scene'>;
  readonly y?: number;
  readonly depth?: number;
}) {
  return (
    <ellipse cx="0" cy={y} rx={w / 2} ry={Math.max(3, w * depth * 0.5)} fill={fx(o, 'contact')} />
  );
}

/** Ombre portée sur le mur (objet accroché) : la silhouette, décalée et floutée. */
export function WallShadow({
  d,
  o,
  dx = 2.5,
  dy = 4,
}: {
  readonly d: string;
  readonly o: Pick<DrawOptions, 'scene'>;
  readonly dx?: number;
  readonly dy?: number;
}) {
  return (
    <path
      d={d}
      transform={`translate(${dx} ${dy})`}
      fill="#3a2416"
      opacity=".2"
      filter={fx(o, 'soft')}
    />
  );
}

/** Reflet discret (trait clair) sur une surface brillante. */
export function Glint({ d, width = 2.2 }: { readonly d: string; readonly width?: number }) {
  return (
    <path
      d={d}
      stroke="#fff"
      strokeOpacity=".7"
      strokeWidth={width}
      fill="none"
      strokeLinecap="round"
    />
  );
}
