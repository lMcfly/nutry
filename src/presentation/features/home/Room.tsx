import { useId } from 'react';
import type { ReactNode } from 'react';
import type { HomeFixtures } from '@application/usecases';
import type { DayPeriod, HomeItemId, RoomId, RoomLayout, SlotId } from '@domain/home';
import type { Season } from '@domain/season';
import {
  DEFAULT_WINDOW,
  FLOORS,
  ITEM_DRAWINGS,
  P,
  WALLPAPERS,
  WINDOWS,
  WallpaperPattern,
  WindowView,
  checker,
  placement,
  planks,
} from './drawings';
import type { FloorCtx, FloorRender, WindowDrawing } from './drawings';
import { Books } from './drawings/floor';
import { Contact, SceneDefs, Vol, WallShadow, ell, fx, outline, rr } from './drawings/kit';
import { BalconyLandscape } from './drawings/landscape';
import { Fir, XMAS } from './drawings/seasonal';
import {
  BACK,
  CEILING,
  CORE_VIEW,
  DEPTH,
  FIXTURES,
  SHELF,
  WALL,
  WINDOW,
  project,
  pts,
} from './geometry';
import type { Point, ViewBox } from './geometry';
import styles from './Room.module.css';

interface RoomProps {
  readonly room: RoomId;
  readonly layout: RoomLayout;
  readonly period: DayPeriod;
  readonly season: Season;
  /** Objets de progrès (salon) ; absents dans l'aperçu de la boutique. */
  readonly fixtures?: HomeFixtures | undefined;
  /** Objet qui frétille (on vient de le toucher ; `n` relance l'animation). */
  readonly wiggle?: { readonly slot: SlotId; readonly n: number } | undefined;
  /** Portion visible de la scène (le cœur élargi au format de l'écran). */
  readonly view?: ViewBox | undefined;
  /** Décor de saison (Noël) : neige à la fenêtre, guirlande, petit sapin au salon. */
  readonly festive?: boolean | undefined;
  /** Cadrage du SVG (`slice` : la miniature du plan remplit sa case). */
  readonly fit?: 'meet' | 'slice' | undefined;
  readonly className?: string | undefined;
}

/** Couleurs natives de chaque pièce (emplacement « murs » ou « sol » vide). */
const NATIVE: Readonly<
  Record<RoomId, { wall: string; side: string; ceiling: string; floor: FloorRender }>
> = {
  salon: {
    wall: '#f4e6d4',
    side: '#ead8c2',
    ceiling: '#f7eee2',
    floor: planks('#d9ad80', '#d1a273', '#b98a5e'),
  },
  cuisine: {
    wall: '#eef1e4',
    side: '#e0e6d4',
    ceiling: '#f6f6ee',
    floor: checker('#f2ece1', '#e2d6c2', 26, '#e8dfcf'),
  },
  balcon: {
    wall: '#bfe0f0',
    side: '#e8dccb',
    ceiling: '#f6efe2',
    floor: planks('#c99a6d', '#bf8f62', '#a87a50'),
  },
  'salle-de-sport': {
    wall: '#e4eef0',
    side: '#d5e2e5',
    ceiling: '#f1f5f5',
    floor: planks('#c7cfc5', '#bcc5ba', '#a8b2a6'),
  },
  chambre: {
    wall: '#f3e2da',
    side: '#e8d3c8',
    ceiling: '#f8efe8',
    floor: planks('#dcb68e', '#d4ab82', '#bc9068'),
  },
  'salle-de-bain': {
    wall: '#e6f0ef',
    side: '#d6e4e3',
    ceiling: '#f4f8f7',
    floor: checker('#f6f7f3', '#cfe2e6', 22, '#e3ecec'),
  },
};

const FAR = 0.04;
const LEFT_FLOOR = [project(WALL.left, 0, 1), project(WALL.left, 0, FAR)] as const;
const RIGHT_FLOOR = [project(WALL.right, 0, 1), project(WALL.right, 0, FAR)] as const;
const FLOOR_POLY = pts([LEFT_FLOOR[0], RIGHT_FLOOR[0], RIGHT_FLOOR[1], LEFT_FLOOR[1]]);
const LEFT_WALL = pts([
  project(WALL.left, CEILING, 1),
  project(WALL.left, 0, 1),
  project(WALL.left, 0, FAR),
  project(WALL.left, CEILING, FAR),
]);
const RIGHT_WALL = pts([
  project(WALL.right, CEILING, 1),
  project(WALL.right, 0, 1),
  project(WALL.right, 0, FAR),
  project(WALL.right, CEILING, FAR),
]);
const CEILING_POLY = pts([
  project(WALL.left, CEILING, 1),
  project(WALL.right, CEILING, 1),
  project(WALL.right, CEILING, FAR),
  project(WALL.left, CEILING, FAR),
]);

/** Bande le long d'un mur latéral (plinthe, corniche) entre deux hauteurs. */
const sideBand = (X: number, h0: number, h1: number, z0 = 1, z1 = FAR) =>
  pts([project(X, h1, z0), project(X, h0, z0), project(X, h0, z1), project(X, h1, z1)]);

/** Polygone sur le mur de droite (porte) : profondeurs z0 → z1, hauteurs h0 → h1. */
const rightQuad = (z0: number, z1: number, h0: number, h1: number) =>
  pts([
    project(WALL.right, h0, z0),
    project(WALL.right, h0, z1),
    project(WALL.right, h1, z1),
    project(WALL.right, h1, z0),
  ]);

const FLOOR_CTX: FloorCtx = {
  proj: (X, z) => project(X, 0, z),
  X0: WALL.left,
  X1: WALL.right,
  zNear: 0.18,
  depth: DEPTH,
};

/** Soleil (ou lune) selon le moment et la saison : hauteur et orientation des rayons. */
function sunAngles(period: DayPeriod, season: Season) {
  const base =
    period === 'matin'
      ? { elev: 40, azim: -26 }
      : period === 'jour'
        ? { elev: 50, azim: 8 }
        : period === 'soir'
          ? { elev: 26, azim: 34 }
          : { elev: 42, azim: -14 };
  const shift = season === 'hiver' ? -8 : season === 'ete' ? 8 : season === 'automne' ? -3 : 2;
  return { elev: base.elev + shift, azim: base.azim };
}

/** Un point de la fenêtre (repère de la fenêtre) projeté au sol par les rayons. */
function toFloor(u: number, v: number, period: DayPeriod, season: Season): Point {
  const { elev, azim } = sunAngles(period, season);
  const X = WINDOW.X + u;
  const H = WINDOW.H - v;
  const t = H / Math.tan((elev * Math.PI) / 180);
  const X2 = X + t * Math.sin((azim * Math.PI) / 180);
  const z = Math.max(0.16, (DEPTH - t * Math.cos((azim * Math.PI) / 180)) / DEPTH);
  return project(X2, 0, z);
}

/** Enveloppe convexe (faisceau de lumière entre la fenêtre et la tache au sol). */
function hull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o: Point, a: Point, b: Point) =>
    (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower: Point[] = [];
  for (const p of sorted) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2] as Point, lower[lower.length - 1] as Point, p) <= 0
    )
      lower.pop();
    lower.push(p);
  }
  const upper: Point[] = [];
  for (const p of [...sorted].reverse()) {
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2] as Point, upper[upper.length - 1] as Point, p) <= 0
    )
      upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/**
 * Rayon de soleil oblique : un faisceau très doux depuis la fenêtre et la forme des carreaux
 * posée au sol (elle bouge avec le moment et la saison). La nuit, un clair de lune bleuté.
 */
function SunLight({
  window: win,
  period,
  season,
  uid,
  clip,
}: {
  window: WindowDrawing;
  period: DayPeriod;
  season: Season;
  uid: string;
  clip: string;
}) {
  const night = period === 'nuit';
  const evening = period === 'soir';
  const color = night ? '#b9c8ff' : evening ? '#ffc27a' : '#fff1c9';
  const panes = win.panes.map((pane) => pane.map(([u, v]) => toFloor(u, v, period, season)));
  const glass = win.panes.flatMap((pane) =>
    pane.map(([u, v]) => ({ x: WINDOW.X + u, y: BACK.floor - WINDOW.H + v })),
  );
  const beam = hull([...glass, ...panes.flat()]);
  const id = `beam-${uid}`;
  return (
    <g className={styles.sun} data-testid="sun">
      <defs>
        <linearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={BACK.floor - WINDOW.H - 60}
          x2="0"
          y2={BACK.floor + 120}
        >
          <stop offset="0" stopColor={color} stopOpacity={night ? 0.14 : 0.5} />
          <stop offset=".6" stopColor={color} stopOpacity={night ? 0.06 : 0.2} />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={pts(beam)} fill={`url(#${id})`} className={styles.beam} />
      <g clipPath={`url(#${clip})`} opacity={night ? 0.3 : evening ? 0.6 : 0.75}>
        {panes.map((pane, i) => (
          <polygon key={i} points={pts(pane)} fill={color} />
        ))}
      </g>
    </g>
  );
}

/** Fenêtre du mur du fond, ses rideaux et sa vue. */
function Window({
  drawing,
  season,
  period,
  uid,
  scene,
  festive,
}: {
  drawing: WindowDrawing;
  season: Season;
  period: DayPeriod;
  uid: string;
  scene: string;
  festive: boolean;
}) {
  const clip = `room-window-${uid}`;
  const y = BACK.floor - WINDOW.H;
  const o = { lit: false, uid: `${uid}-fen`, scene };
  return (
    <g>
      <g transform={`translate(${WINDOW.X} ${y})`}>
        <clipPath id={clip}>{drawing.glass}</clipPath>
        <g clipPath={`url(#${clip})`}>
          <WindowView season={season} period={period} w={120} h={130} uid={`${uid}-v`} />
          {festive && <WindowSnow />}
        </g>
        {drawing.frame(o)}
      </g>
      <Curtains y={y} o={o} />
    </g>
  );
}

/** Rideaux de lin, tringle et embrasses (décor fixe). */
function Curtains({ y, o }: { y: number; o: { lit: boolean; uid: string; scene: string } }) {
  const top = y - 70;
  const left = WINDOW.X - 70;
  const right = WINDOW.X + 70;
  const panel = (x: number, dir: 1 | -1) => (
    <g>
      <WallShadow
        d={`M${x} ${top} h${dir * 22} Q${x + dir * 12} ${y + 10} ${x + dir * 6} ${y + 64} h${-dir * 10} Z`}
        o={o}
        dx={dir * 2}
      />
      <Vol
        o={o}
        fill={P.linen}
        d={`M${x} ${top} h${dir * 24} Q${x + dir * 13} ${y + 8} ${x + dir * 7} ${y + 66} h${-dir * 11} Q${x + dir * 2} ${y + 10} ${x} ${top} Z`}
      />
      <path
        d={`M${x + dir * 6} ${top + 4} Q${x + dir * 8} ${y} ${x + dir * 3} ${y + 62} M${x + dir * 14} ${top + 4} Q${x + dir * 12} ${y - 10} ${x + dir * 9} ${y + 40}`}
        stroke={P.linenDark}
        strokeWidth="1.3"
        fill="none"
      />
      <path
        d={`M${x + dir * 1} ${y + 18} q${dir * 10} 4 ${dir * 18} -2`}
        stroke={P.terracotta}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  );
  return (
    <g>
      {panel(left, 1)}
      {panel(right, -1)}
      <path
        d={`M${left - 8} ${top} H${right + 8}`}
        stroke={P.woodDeep}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx={left - 9} cy={top} r="3.2" fill={P.woodDark} {...outline} />
      <circle cx={right + 9} cy={top} r="3.2" fill={P.woodDark} {...outline} />
    </g>
  );
}

/** Porte sur le mur de droite (en perspective), paillasson et applique. */
function Door({ o, lit }: { o: { lit: boolean; uid: string; scene: string }; lit: boolean }) {
  const knob = project(WALL.right, 98, 0.85);
  return (
    <g>
      <polygon points={rightQuad(0.99, 0.8, 0, 214)} fill={P.white} {...outline} />
      <polygon points={rightQuad(0.975, 0.815, 0, 204)} fill="#b9d1bf" />
      <polygon points={rightQuad(0.975, 0.815, 0, 204)} fill={fx(o, 'vol')} />
      <polygon
        points={rightQuad(0.955, 0.835, 116, 186)}
        fill="none"
        stroke="#9dbba6"
        strokeWidth="1.6"
      />
      <polygon
        points={rightQuad(0.955, 0.835, 22, 100)}
        fill="none"
        stroke="#9dbba6"
        strokeWidth="1.6"
      />
      <circle cx={knob.x} cy={knob.y} r="2.6" fill={P.mustard} {...outline} strokeWidth="1" />
      {/* paillasson */}
      <polygon
        points={pts([
          project(WALL.right - 2, 0, 0.97),
          project(WALL.right - 34, 0, 0.97),
          project(WALL.right - 34, 0, 0.83),
          project(WALL.right - 2, 0, 0.83),
        ])}
        fill={P.cork}
        {...outline}
        strokeWidth="1"
      />
      {/* applique au-dessus du calendrier */}
      <g transform="translate(371 116)">
        {lit && <circle cx="0" cy="6" r="34" fill={fx(o, 'glow')} />}
        <Vol o={o} fill={P.woodDark} d={rr(-2, -6, 4, 8, 1.5)} />
        <Vol o={o} fill={lit ? '#fff1c2' : P.linen} d="M-9 10 L-6 0 H6 L9 10 Z" />
      </g>
      {/* interrupteur */}
      <g transform="translate(371 229)">
        <Vol o={o} fill={P.white} d={rr(-5.5, -7, 11, 14, 2.5)} />
        <rect x="-2" y="-3.6" width="4" height="7" rx="1.4" fill={P.creamDark} />
      </g>
    </g>
  );
}

/** Prise de courant (décor fixe, au ras de la plinthe). */
function Outlet({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} ${BACK.floor - 24})`}>
      <rect
        x="-6"
        y="-6"
        width="12"
        height="12"
        rx="2.5"
        fill={P.white}
        {...outline}
        strokeWidth="1"
      />
      <circle cx="-2" cy="0" r="1" fill={P.inkSoft} />
      <circle cx="2" cy="0" r="1" fill={P.inkSoft} />
    </g>
  );
}

/** Neige de Noël à la fenêtre : flocons qui tombent, congère et givre dans les coins. */
function WindowSnow() {
  const flakes = [
    [-44, 18, 2.2],
    [-20, 34, 1.6],
    [6, 12, 2.4],
    [30, 40, 1.8],
    [46, 20, 2],
    [-36, 62, 2],
    [-8, 70, 1.6],
    [20, 84, 2.2],
    [44, 66, 1.6],
    [-48, 96, 1.8],
  ] as const;
  return (
    <g data-testid="festive-snow">
      <g fill={XMAS.snow} className="home-snow">
        {flakes.map(([x, y, r]) => (
          <circle key={`${x}${y}`} cx={x} cy={y} r={r} />
        ))}
      </g>
      <path
        d="M-70 132 V114 Q-40 102 -12 112 Q14 100 40 110 Q58 104 70 112 V132 Z"
        fill={XMAS.snow}
      />
      <path
        d="M-70 114 Q-40 102 -12 112 Q14 100 40 110"
        stroke={XMAS.snowShade}
        strokeWidth="2"
        fill="none"
      />
      <path d="M-70 -4 Q-50 -2 -58 14 Q-64 24 -70 22 Z" fill="#fff" opacity=".55" />
      <path d="M70 -4 Q50 -2 58 14 Q64 24 70 22 Z" fill="#fff" opacity=".55" />
    </g>
  );
}

/** Guirlande lumineuse de Noël le long de la corniche (ampoules allumées le soir). */
function FestiveGarland({
  y,
  x0,
  x1,
  lit,
  scene,
}: {
  y: number;
  x0: number;
  x1: number;
  lit: boolean;
  scene: string;
}) {
  const span = x1 - x0;
  const loops = Math.max(2, Math.round(span / 84));
  const step = span / loops;
  let d = `M${x0} ${y}`;
  for (let i = 0; i < loops; i += 1) {
    d += ` Q${x0 + step * (i + 0.5)} ${y + 22} ${x0 + step * (i + 1)} ${y}`;
  }
  const bulbs: { x: number; y: number }[] = [];
  for (let i = 0; i < loops; i += 1) {
    for (const t of [0.2, 0.5, 0.8]) {
      bulbs.push({ x: x0 + step * (i + t), y: y + 22 * 2 * t * (1 - t) });
    }
  }
  const colors = [XMAS.red, XMAS.gold, P.sage, P.blue];
  return (
    <g data-testid="festive-garland">
      <path d={d} stroke={XMAS.firDark} strokeWidth="1.4" fill="none" />
      {bulbs.map((b, i) => (
        <g key={b.x.toFixed(1)}>
          {lit && <circle cx={b.x} cy={b.y + 5} r="11" fill={`url(#glow-${scene})`} />}
          <ellipse
            cx={b.x}
            cy={b.y + 4}
            rx="2.6"
            ry="3.8"
            fill={lit ? '#fff1c2' : (colors[i % colors.length] ?? XMAS.red)}
            {...outline}
            strokeWidth=".9"
          />
        </g>
      ))}
    </g>
  );
}

/** Petit sapin de Noël du salon, dans le coin près de la fenêtre (décor de saison). */
function FestiveTree({ o }: { o: { lit: boolean; uid: string; scene: string } }) {
  const p = project(364, 0, 0.99);
  return (
    <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`} data-testid="festive-tree">
      <Fir o={o} h={92} />
    </g>
  );
}

/** Chambre : table de chevet et sa lampe, à côté du lit (décor fixe). */
function BedroomDecor({ o }: { o: { lit: boolean; uid: string; scene: string } }) {
  const p = project(246, 0, 0.985);
  return (
    <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`}>
      {o.lit && <circle cx="0" cy="-66" r="40" fill={fx(o, 'glow')} />}
      <Contact w={40} o={o} />
      <Vol o={o} fill={P.woodLight} d={rr(-17, -44, 34, 42, 3)} />
      <path d="M-17 -24 H17" stroke={P.woodDark} strokeOpacity=".6" strokeWidth="1.2" />
      <circle cx="0" cy="-33" r="1.8" fill={P.woodDeep} />
      <circle cx="0" cy="-13" r="1.8" fill={P.woodDeep} />
      <Vol o={o} fill={P.sageDark} d={rr(-4, -58, 8, 14, 2)} />
      <Vol o={o} fill={o.lit ? '#fff1c2' : P.peachLight} d="M-12 -56 L-8 -72 H8 L12 -56 Z" />
      <Vol o={o} fill={P.coral} d={rr(6, -50, 8, 6, 1.5)} />
    </g>
  );
}

/** Salle de bain : faïence à mi-hauteur, lavabo et miroir rond près de la porte (décor fixe). */
function BathroomDecor({ o }: { o: { lit: boolean; uid: string; scene: string } }) {
  const tileTop = BACK.floor - 112;
  const sink = project(350, 0, 1);
  return (
    <g>
      <rect
        x={BACK.left}
        y={tileTop}
        width={BACK.right - BACK.left}
        height={112}
        fill="#f7fbfa"
        opacity=".85"
      />
      <g stroke="#cfe0e1" strokeWidth="1">
        {Array.from({ length: 7 }, (_, i) => (
          <path key={`h${i}`} d={`M${BACK.left} ${tileTop + i * 16} H${BACK.right}`} />
        ))}
        {Array.from({ length: 22 }, (_, i) => (
          <path key={`v${i}`} d={`M${BACK.left + i * 16} ${tileTop} V${BACK.floor - 10}`} />
        ))}
      </g>
      <path d={`M${BACK.left} ${tileTop} H${BACK.right}`} stroke="#9fc3c8" strokeWidth="3" />
      <g transform={`translate(${sink.x.toFixed(1)} ${sink.y.toFixed(1)})`}>
        <WallShadow d={ell(0, -150, 18, 22)} o={o} />
        <Vol o={o} fill={P.white} round d={ell(0, -150, 18, 22)} />
        <ellipse cx="0" cy="-150" rx="14" ry="18" fill="#d6e9ef" />
        <path
          d="M-7 -160 L4 -146 M-2 -164 L8 -152"
          stroke="#fff"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity=".8"
        />
        <Contact w={30} o={o} />
        <Vol o={o} fill={P.white} d="M-6 -64 H6 L8 -1 Q0 1 -8 -1 Z" />
        <Vol o={o} fill={P.white} d="M-22 -80 H22 Q22 -64 0 -62 Q-22 -64 -22 -80 Z" />
        <Vol o={o} fill={P.steel} d={rr(-2, -92, 4, 12, 1.5)} />
        <path d="M0 -90 Q6 -92 8 -86" stroke={P.steel} strokeWidth="2.4" fill="none" />
        <Vol o={o} fill={P.pink} d={rr(-18, -88, 7, 8, 2)} />
      </g>
    </g>
  );
}

/** Mur, plafond, sol, plinthes, corniche et ombres d'angle d'une pièce intérieure. */
function Shell({ room, layout, uid }: { room: RoomId; layout: RoomLayout; uid: string }) {
  const native = NATIVE[room];
  const paper = layout.murs ? WALLPAPERS[layout.murs] : undefined;
  const floor = (layout.sol ? FLOORS[layout.sol] : undefined) ?? native.floor;
  const wall = paper ? `url(#paper-${uid})` : native.wall;
  const side = paper ? `url(#paper-side-${uid})` : native.side;
  const floorClip = `floor-${uid}`;
  return (
    <g>
      <defs>
        {paper && (
          <>
            <WallpaperPattern id={`paper-${uid}`} paper={paper} />
            <WallpaperPattern id={`paper-side-${uid}`} paper={paper} side />
          </>
        )}
        <clipPath id={floorClip}>
          <polygon points={FLOOR_POLY} />
        </clipPath>
        <linearGradient
          id={`ao-floor-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={BACK.floor}
          x2="0"
          y2={BACK.floor + 70}
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".2" />
          <stop offset="1" stopColor="#3a2416" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={`ao-base-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={BACK.floor - 46}
          x2="0"
          y2={BACK.floor}
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity="0" />
          <stop offset="1" stopColor="#3a2416" stopOpacity=".12" />
        </linearGradient>
        <linearGradient
          id={`ao-top-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={BACK.top}
          x2="0"
          y2={BACK.top + 40}
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".14" />
          <stop offset="1" stopColor="#3a2416" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={`ao-left-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1={BACK.left}
          y1="0"
          x2={BACK.left + 34}
          y2="0"
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".13" />
          <stop offset="1" stopColor="#3a2416" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={`ao-right-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1={BACK.right}
          y1="0"
          x2={BACK.right - 34}
          y2="0"
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".13" />
          <stop offset="1" stopColor="#3a2416" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={`ceil-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1={BACK.top}
          x2="0"
          y2={BACK.top - 260}
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".1" />
          <stop offset="1" stopColor="#3a2416" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id={`side-l-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1={BACK.left}
          y1="0"
          x2={BACK.left - 300}
          y2="0"
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".12" />
          <stop offset="1" stopColor="#3a2416" stopOpacity=".02" />
        </linearGradient>
        <linearGradient
          id={`side-r-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1={BACK.right}
          y1="0"
          x2={BACK.right + 300}
          y2="0"
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".1" />
          <stop offset="1" stopColor="#3a2416" stopOpacity=".02" />
        </linearGradient>
      </defs>
      {/* plafond */}
      <polygon points={CEILING_POLY} fill={native.ceiling} />
      <polygon points={CEILING_POLY} fill={`url(#ceil-${uid})`} />
      {/* murs */}
      <rect
        x={BACK.left}
        y={BACK.top}
        width={BACK.right - BACK.left}
        height={BACK.floor - BACK.top}
        fill={wall}
      />
      <polygon points={LEFT_WALL} fill={side} />
      <polygon points={LEFT_WALL} fill={`url(#side-l-${uid})`} />
      <polygon points={RIGHT_WALL} fill={side} />
      <polygon points={RIGHT_WALL} fill={`url(#side-r-${uid})`} />
      {/* sol, en perspective */}
      <g clipPath={`url(#${floorClip})`}>
        {floor(FLOOR_CTX, `${uid}-sol`)}
        <polygon points={FLOOR_POLY} fill={`url(#ao-floor-${uid})`} />
      </g>
      {/* ombres d'angle (occlusion douce) */}
      <rect
        x={BACK.left}
        y={BACK.floor - 46}
        width={BACK.right - BACK.left}
        height="46"
        fill={`url(#ao-base-${uid})`}
      />
      <rect
        x={BACK.left}
        y={BACK.top}
        width={BACK.right - BACK.left}
        height="40"
        fill={`url(#ao-top-${uid})`}
      />
      <rect
        x={BACK.left}
        y={BACK.top}
        width="34"
        height={BACK.floor - BACK.top}
        fill={`url(#ao-left-${uid})`}
      />
      <rect
        x={BACK.right - 34}
        y={BACK.top}
        width="34"
        height={BACK.floor - BACK.top}
        fill={`url(#ao-right-${uid})`}
      />
      {/* plinthes et corniche */}
      <rect
        x={BACK.left}
        y={BACK.floor - 10}
        width={BACK.right - BACK.left}
        height="10"
        fill="#fbf6ec"
      />
      <path
        d={`M${BACK.left} ${BACK.floor - 10} H${BACK.right}`}
        stroke="#3a2416"
        strokeOpacity=".12"
        strokeWidth="1.2"
      />
      <polygon points={sideBand(WALL.left, 0, 10)} fill="#f3ebdd" />
      <polygon points={sideBand(WALL.right, 0, 10)} fill="#f3ebdd" />
      <rect x={BACK.left} y={BACK.top} width={BACK.right - BACK.left} height="6" fill="#fffaf1" />
      <path
        d={`M${BACK.left} ${BACK.top + 6} H${BACK.right}`}
        stroke="#3a2416"
        strokeOpacity=".08"
        strokeWidth="1"
      />
      <polygon points={sideBand(WALL.left, CEILING - 6, CEILING)} fill="#f8f1e4" />
      <polygon points={sideBand(WALL.right, CEILING - 6, CEILING)} fill="#f8f1e4" />
      {/* arêtes */}
      <path
        d={`M${BACK.left} ${BACK.top} V${BACK.floor} M${BACK.right} ${BACK.top} V${BACK.floor}`}
        stroke="#3a2416"
        strokeOpacity=".1"
        strokeWidth="1.4"
      />
    </g>
  );
}

/** Tableau de liège « Ma semaine » : quatre rangées de pastilles épinglées (aucun chiffre). */
function CorkBoard({
  fixtures,
  o,
}: {
  fixtures: HomeFixtures;
  o: { lit: boolean; uid: string; scene: string };
}) {
  const [x, y, w, h] = FIXTURES.semaine.box;
  const colors = ['#5f9f6f', '#d08a4c', '#c9a23a', '#5b93c2'];
  const rows = fixtures.balance;
  return (
    <g transform={`translate(${x} ${y})`}>
      <WallShadow d={rr(0, 0, w, h, 3)} o={o} />
      <Vol o={o} fill={P.woodDark} d={rr(0, 0, w, h, 3)} />
      <rect x="4" y="4" width={w - 8} height={h - 8} rx="1.5" fill={P.cork} />
      <rect x="4" y="4" width={w - 8} height={h - 8} rx="1.5" fill={fx(o, 'vol')} opacity=".6" />
      {[
        [12, 9],
        [30, 44],
        [52, 12],
        [58, 40],
        [20, 30],
      ].map(([a, b]) => (
        <circle key={`${a}-${b}`} cx={a} cy={b} r=".9" fill={P.corkDark} />
      ))}
      {/* petite note épinglée */}
      <g transform={`rotate(6 ${w - 14} 12)`}>
        <rect
          x={w - 21}
          y="6"
          width="13"
          height="12"
          fill={P.yellow}
          {...outline}
          strokeWidth=".9"
        />
        <path d={`M${w - 18} 11 h7 M${w - 18} 14 h5`} stroke={P.inkSoft} strokeWidth=".8" />
      </g>
      {[0, 1, 2, 3].map((row) => {
        const gauge = rows[row];
        const total = 5;
        const filled = gauge
          ? Math.round(Math.min(1, gauge.count / Math.max(1, gauge.target)) * total)
          : 0;
        const color = colors[row] ?? P.sage;
        return (
          <g key={row}>
            {Array.from({ length: total }, (_, i) => (
              <g key={i}>
                <circle
                  cx={10 + i * 9}
                  cy={13 + row * 10}
                  r="3.4"
                  fill={i < filled ? color : P.white}
                  stroke={color}
                  strokeWidth="1.3"
                />
                {i < filled && (
                  <circle cx={9 + i * 9} cy={12 + row * 10} r="1" fill="#fff" opacity=".7" />
                )}
              </g>
            ))}
          </g>
        );
      })}
    </g>
  );
}

/** Étagère murale : planche, équerres, un livre par recette favorite (6 au plus). */
function Shelf({
  favorites,
  o,
}: {
  favorites: number | undefined;
  o: { lit: boolean; uid: string; scene: string };
}) {
  const y = BACK.floor - SHELF.H;
  const shown = Math.min(6, favorites ?? 0);
  return (
    <g>
      <WallShadow d={rr(SHELF.left, y - 3, SHELF.right - SHELF.left, 6, 1)} o={o} dy={5} />
      {[SHELF.left + 14, SHELF.right - 14].map((x) => (
        <path
          key={x}
          d={`M${x} ${y + 3} V${y + 16} L${x + (x < 140 ? 10 : -10)} ${y + 3}`}
          stroke={P.woodDeep}
          strokeWidth="2.6"
          fill="none"
          strokeLinejoin="round"
        />
      ))}
      {favorites !== undefined && shown > 0 && (
        <Books
          x={SHELF.left + 6}
          y={y - 3}
          w={shown * 7.6 + 2}
          seed={0}
          o={{ ...o, uid: `${o.uid}-b` }}
          max={24}
        />
      )}
      {favorites !== undefined && shown === 0 && (
        <g transform={`translate(${SHELF.left + 20} ${y - 3})`}>
          <Vol o={o} fill={P.creamDark} d="M-6 0 L-2 -14 L4 -14 L6 0 Z" />
        </g>
      )}
      {favorites !== undefined && favorites > 6 && (
        <g>
          <Vol o={o} fill={P.peach} d={rr(SHELF.left + 54, y - 9, 30, 6, 1.5)} />
          <Vol o={o} fill={P.sage} d={rr(SHELF.left + 56, y - 14, 26, 5, 1.5)} />
        </g>
      )}
      <Vol o={o} fill={P.wood} d={rr(SHELF.left, y - 3, SHELF.right - SHELF.left, 7, 1.5)} />
    </g>
  );
}

/** Calendrier mural de la série, accroché à côté de la porte. */
function Calendar({
  streak,
  o,
}: {
  streak: number;
  o: { lit: boolean; uid: string; scene: string };
}) {
  const [x, y, w, h] = FIXTURES.calendrier.box;
  return (
    <g transform={`translate(${x} ${y})`}>
      <WallShadow d={rr(0, 2, w, h - 2, 2)} o={o} />
      <path
        d={`M${w / 2} -6 L4 3 M${w / 2} -6 L${w - 4} 3`}
        stroke={P.inkSoft}
        strokeWidth=".9"
        fill="none"
      />
      <circle cx={w / 2} cy="-6" r="1.4" fill={P.inkSoft} />
      <Vol o={o} fill={P.white} d={rr(0, 2, w, h - 2, 2)} />
      <path d={`M0 ${h - 4} h${w}`} stroke={P.creamDark} strokeWidth="2" />
      <Vol o={o} fill={P.coral} d={rr(0, 2, w, 10, 2)} />
      {[7, w - 7].map((cx) => (
        <circle key={cx} cx={cx} cy="3" r="1.6" fill={P.ink} />
      ))}
      <text
        x={w / 2}
        y={h - 9}
        textAnchor="middle"
        fontSize={streak > 99 ? 12 : 16}
        fontWeight="700"
        fill={P.ink}
        fontFamily="system-ui, sans-serif"
      >
        {streak}
      </text>
      <path
        d={`M${w - 6} 15 q3 3 0 6 q-3 -3 0 -6 Z`}
        fill={P.coral}
        opacity={streak > 0 ? 1 : 0.35}
      />
    </g>
  );
}

/** Coin sport : tapis roulé, haltères et une étoile par séance de la semaine (5 au plus). */
function SportCorner({
  fixtures,
  o,
}: {
  fixtures: HomeFixtures;
  o: { lit: boolean; uid: string; scene: string };
}) {
  const [x, y, w, h] = FIXTURES.sport.box;
  const stars = Math.min(5, fixtures.sessionsThisWeek);
  return (
    <g transform={`translate(${x + w / 2} ${y + h}) scale(1.25)`}>
      <Contact w={70} o={o} />
      <Vol o={o} fill={P.lavender} d={rr(-34, -15, 30, 15, 7.5)} />
      <Vol o={o} fill={P.lavenderDark} round d={ell(-4, -7.5, 7.5, 7.5)} />
      <circle cx="-4" cy="-7.5" r="3.4" fill={P.lavender} />
      <Vol o={o} fill={P.steel} d={rr(6, -7, 24, 4, 2)} />
      <Vol o={o} fill={P.coral} d={rr(3, -13, 7, 16, 2.5)} />
      <Vol o={o} fill={P.coral} d={rr(26, -13, 7, 16, 2.5)} />
      {Array.from({ length: stars }, (_, i) => (
        <path
          key={i}
          transform={`translate(${-28 + i * 11} -24) scale(.85)`}
          d="M0 -6 l1.8 3.8 4.2 .6 -3 2.9 .7 4.1 -3.7 -2 -3.7 2 .7 -4.1 -3 -2.9 4.2 -.6 Z"
          fill={P.mustard}
          {...outline}
          strokeWidth="1"
        />
      ))}
    </g>
  );
}

/** Balance discrète (suivi du poids activé seulement) : jamais de nombre affiché. */
function Scale({ o }: { o: { lit: boolean; uid: string; scene: string } }) {
  const [x, y, w, h] = FIXTURES.balance.box;
  return (
    <g transform={`translate(${x + w / 2} ${y + h})`}>
      <Contact w={w} o={o} />
      <Vol o={o} fill="#e9e4dc" d={rr(-22, -9, 44, 9, 4)} />
      <Vol o={o} fill={P.white} d="M-19 -9 L-15 -20 H15 L19 -9 Z" />
      <rect
        x="-6"
        y="-17.5"
        width="12"
        height="4.5"
        rx="1.6"
        fill={P.blueLight}
        {...outline}
        strokeWidth=".8"
      />
      <path
        d="M-12 -11.5 l3 -5 M12 -11.5 l-3 -5"
        stroke={P.creamDark}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
  );
}

/** Cuisine : plan de travail, crédence, plaque et casserole fumante (décor fixe). */
function KitchenCounter({ o }: { o: { lit: boolean; uid: string; scene: string } }) {
  const top = BACK.floor - 90;
  return (
    <g>
      <rect
        x={SHELF.left - 6}
        y={top - 42}
        width={SHELF.right - SHELF.left + 12}
        height="42"
        fill="#fbfaf5"
      />
      <g stroke="#e3e6da" strokeWidth="1.1">
        {[top - 32, top - 21, top - 10].map((yy) => (
          <path key={yy} d={`M${SHELF.left - 6} ${yy} H${SHELF.right + 6}`} />
        ))}
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d={`M${SHELF.left + 8 + i * 15} ${top - 42} V${top}`} />
        ))}
      </g>
      <Contact w={160} o={o} y={BACK.floor + 2} />
      <Vol
        o={o}
        fill={P.sageDark}
        d={rr(SHELF.left - 4, top + 4, SHELF.right - SHELF.left + 8, 86, 3)}
      />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <Vol o={o} fill={P.sage} d={rr(SHELF.left + 2 + i * 48, top + 12, 42, 66, 3)} />
          <rect
            x={SHELF.left + 19 + i * 48}
            y={top + 20}
            width="8"
            height="3"
            rx="1.5"
            fill={P.white}
          />
        </g>
      ))}
      <Vol
        o={o}
        fill={P.woodLight}
        d={rr(SHELF.left - 8, top - 3, SHELF.right - SHELF.left + 16, 8, 2.5)}
      />
      <Vol o={o} fill={P.ink} d={rr(SHELF.left + 10, top - 6, 44, 4, 1.5)} />
      <Vol o={o} fill={P.coral} d={rr(SHELF.left + 17, top - 22, 30, 16, 4)} />
      <Vol o={o} fill={P.coralDark} d={rr(SHELF.left + 15, top - 25, 34, 5, 2.5)} />
      <Vol o={o} fill={P.ink} round d={ell(SHELF.left + 32, top - 27, 3, 2.4)} />
      <path
        d={`M${SHELF.left + 13} ${top - 16} h4 M${SHELF.left + 47} ${top - 16} h4`}
        stroke={P.coralDark}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d={`M${SHELF.left + 28} ${top - 30} q2 -6 -1 -10 M${SHELF.left + 36} ${top - 30} q2 -6 -1 -10`}
        stroke={P.white}
        strokeWidth="2"
        fill="none"
        opacity=".75"
        className={styles.steam}
      />
      <Vol o={o} fill={P.woodDark} d={rr(SHELF.left + 82, top - 13, 40, 10, 2)} />
      <Vol o={o} fill="#e85a4f" round d={ell(SHELF.left + 92, top - 16, 5, 5)} />
      <Vol o={o} fill={P.leaf} round d={ell(SHELF.left + 104, top - 16, 5, 5)} />
      <Vol o={o} fill={P.mustard} round d={ell(SHELF.left + 114, top - 15, 4, 4)} />
    </g>
  );
}

/** Salle de sport : grand miroir, tapis de sol, kettlebells et gourde (décor fixe). */
function GymDecor({ o }: { o: { lit: boolean; uid: string; scene: string } }) {
  const mat = pts([
    project(150, 0, 0.82),
    project(290, 0, 0.82),
    project(290, 0, 0.62),
    project(150, 0, 0.62),
  ]);
  return (
    <g>
      <WallShadow d={rr(70, 104, 136, 92, 4)} o={o} />
      <Vol o={o} fill={P.white} d={rr(70, 104, 136, 92, 4)} />
      <rect x="75" y="109" width="126" height="82" rx="2" fill="#d6e9ef" />
      <path
        d="M90 130 L114 112 M94 156 L140 118 M150 184 L194 150"
        stroke={P.white}
        strokeWidth="4"
        strokeLinecap="round"
        opacity=".8"
      />
      <polygon points={mat} fill="#a9c7d6" {...outline} />
      {[
        [300, 0.66, P.coral],
        [326, 0.7, P.sageDark],
      ].map(([X, z, c]) => {
        const p = project(Number(X), 0, Number(z));
        return (
          <g key={String(X)} transform={`translate(${p.x} ${p.y}) scale(${1 / Number(z)})`}>
            <Contact w={22} o={o} />
            <path d="M-6 -16 Q0 -25 6 -16" stroke={P.ink} strokeWidth="2.6" fill="none" />
            <Vol o={o} fill={String(c)} round d={ell(0, -8, 9, 8.6)} />
          </g>
        );
      })}
      {(() => {
        const p = project(110, 0, 0.7);
        return (
          <g transform={`translate(${p.x} ${p.y}) scale(1.4)`}>
            <Contact w={12} o={o} />
            <Vol o={o} fill={P.blue} d={rr(-5, -22, 10, 22, 4)} />
            <Vol o={o} fill={P.white} d={rr(-3.4, -27, 6.8, 6, 2)} />
          </g>
        );
      })()}
    </g>
  );
}

/** Planche murale nue (cuisine, sport) pour l'emplacement « étagère ». */
function PlainShelf({ o }: { o: { lit: boolean; uid: string; scene: string } }) {
  const y = BACK.floor - SHELF.H;
  return (
    <g>
      <WallShadow d={rr(140, y - 3, 66, 6, 1)} o={o} dy={5} />
      <path
        d={`M150 ${y + 3} V${y + 14} L160 ${y + 3} M196 ${y + 3} V${y + 14} L186 ${y + 3}`}
        stroke={P.woodDeep}
        strokeWidth="2.4"
        fill="none"
      />
      <Vol o={o} fill={P.wood} d={rr(140, y - 3, 66, 7, 1.5)} />
    </g>
  );
}

/** Balcon : paysage, mur de l'immeuble avec porte-fenêtre, terrasse et garde-corps. */
function Balcony({
  season,
  period,
  layout,
  uid,
  scene,
}: {
  season: Season;
  period: DayPeriod;
  layout: RoomLayout;
  uid: string;
  scene: string;
}) {
  const floor = (layout.sol ? FLOORS[layout.sol] : undefined) ?? NATIVE.balcon.floor;
  const o = { lit: false, uid, scene };
  const deck = pts([
    project(WALL.left, 0, 1),
    project(1400, 0, 1),
    project(1400, 0, FAR),
    project(WALL.left, 0, FAR),
  ]);
  const rail = BACK.floor - 100;
  const clip = `deck-${uid}`;
  return (
    <g>
      <BalconyLandscape season={season} period={period} />
      <defs>
        <clipPath id={clip}>
          <polygon points={deck} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>{floor({ ...FLOOR_CTX, X1: 1400 }, `${uid}-sol`)}</g>
      {/* mur de l'immeuble, porte-fenêtre */}
      <polygon points={LEFT_WALL} fill="#efe2cf" />
      <polygon points={LEFT_WALL} fill={`url(#side-l-${uid})`} />
      <defs>
        <linearGradient
          id={`side-l-${uid}`}
          gradientUnits="userSpaceOnUse"
          x1={BACK.left}
          y1="0"
          x2={BACK.left - 300}
          y2="0"
        >
          <stop offset="0" stopColor="#3a2416" stopOpacity=".06" />
          <stop offset="1" stopColor="#3a2416" stopOpacity=".16" />
        </linearGradient>
      </defs>
      <polygon
        points={pts([
          project(WALL.left, 0, 0.94),
          project(WALL.left, 0, 0.74),
          project(WALL.left, 216, 0.74),
          project(WALL.left, 216, 0.94),
        ])}
        fill={P.white}
        {...outline}
      />
      <polygon
        points={pts([
          project(WALL.left, 6, 0.925),
          project(WALL.left, 6, 0.755),
          project(WALL.left, 206, 0.755),
          project(WALL.left, 206, 0.925),
        ])}
        fill="#c7dfe9"
      />
      <polygon
        points={pts([
          project(WALL.left, 6, 0.84),
          project(WALL.left, 6, 0.835),
          project(WALL.left, 206, 0.835),
          project(WALL.left, 206, 0.84),
        ])}
        fill={P.white}
      />
      {/* garde-corps du fond et de droite */}
      <rect x="-2000" y={rail - 4} width="4000" height="7" rx="3" fill={P.white} {...outline} />
      <g stroke={P.white} strokeWidth="4">
        {Array.from({ length: 40 }, (_, i) => (
          <path key={i} d={`M${-300 + i * 24} ${rail + 2} V${BACK.floor}`} />
        ))}
      </g>
      <rect x="-2000" y={BACK.floor - 2} width="4000" height="5" fill="#3a2416" opacity=".12" />
      {/* arrosoir posé sur la terrasse */}
      {(() => {
        const p = project(122, 0, 0.66);
        return (
          <g transform={`translate(${p.x} ${p.y}) scale(1.45)`}>
            <Contact w={30} o={o} />
            <path d="M9 -14 L22 -24" stroke={P.sageDark} strokeWidth="3" strokeLinecap="round" />
            <Vol o={o} fill={P.sage} d={rr(-11, -20, 22, 20, 4)} />
            <path d="M-6 -20 Q0 -30 6 -20" stroke={P.sageDark} strokeWidth="2.4" fill="none" />
            <Vol o={o} fill={P.sageDark} round d={ell(23, -25, 3, 2.4)} />
          </g>
        );
      })()}
      {/* bacs à fleurs fixes */}
      {[86, 300].map((X) => (
        <g key={X} transform={`translate(${X} ${rail - 3})`}>
          {[-18, -6, 6, 18].map((dx, i) => (
            <g key={dx}>
              <path d={`M${dx} -4 V-16`} stroke={P.leafDark} strokeWidth="2" />
              <circle
                cx={dx}
                cy={-18}
                r="4.6"
                fill={[P.coral, P.yellow, P.pink, P.lavender][i]}
                {...outline}
                strokeWidth="1"
              />
              <circle cx={dx} cy={-18} r="1.6" fill={P.white} />
            </g>
          ))}
          <Vol o={o} fill={P.terracotta} d="M-28 -6 H28 L24 6 H-24 Z" />
        </g>
      ))}
    </g>
  );
}

/** Auvent rayé du balcon (au-dessus, au premier plan). */
function Awning({ view }: { view: ViewBox }) {
  const y = view.y + 34;
  const x0 = view.x - 10;
  const n = Math.ceil((view.w + 40) / 40);
  let scallop = `M${x0} ${view.y - 10} H${x0 + n * 40} V${y}`;
  for (let i = n; i > 0; i -= 1)
    scallop += ` Q${x0 + i * 40 - 20} ${y + 16} ${x0 + (i - 1) * 40} ${y}`;
  return (
    <g>
      <path d={`${scallop} Z`} fill="#3a2416" opacity=".12" transform="translate(0 6)" />
      <path d={`${scallop} Z`} fill={P.coral} {...outline} />
      <g stroke={P.white} strokeWidth="18" opacity=".55">
        {Array.from({ length: n }, (_, i) => (
          <path key={i} d={`M${x0 + i * 40 + 20} ${view.y - 10} V${y + 6}`} />
        ))}
      </g>
    </g>
  );
}

/** Lampes allumées le soir et la nuit : halos chauds posés par-dessus le voile. */
function LightPools({ room, layout, uid }: { room: RoomId; layout: RoomLayout; uid: string }) {
  const pools: { x: number; y: number; r: number }[] = [];
  const ceiling = layout.plafond;
  if (ceiling === 'suspension-rotin' || ceiling === 'guirlande') {
    const p = placement(room, 'plafond', ceiling);
    if (p) pools.push({ x: p.x, y: p.y + 64 * p.scale, r: ceiling === 'guirlande' ? 170 : 130 });
  }
  if (layout.etagere === 'lampe-champignon') {
    const p = placement(room, 'etagere', 'lampe-champignon');
    if (p) pools.push({ x: p.x, y: p.y - 18, r: 70 });
  }
  for (const slot of ['sol-gauche', 'sol-droit'] as const) {
    const p = layout[slot] === 'lampadaire' ? placement(room, slot, 'lampadaire') : undefined;
    if (p) pools.push({ x: p.x - 48 * p.scale, y: p.y - 118 * p.scale, r: 130 });
  }
  if (room !== 'balcon') pools.push({ x: 371, y: 124, r: 70 });
  if (pools.length === 0) return null;
  const id = `light-${uid}`;
  return (
    <g className={styles.lights}>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor="#ffe2a0" stopOpacity=".9" />
          <stop offset=".5" stopColor="#ffd690" stopOpacity=".35" />
          <stop offset="1" stopColor="#ffd690" stopOpacity="0" />
        </radialGradient>
      </defs>
      {pools.map((p) => (
        <circle key={`${p.x}-${p.y}`} cx={p.x} cy={p.y} r={p.r} fill={`url(#${id})`} />
      ))}
    </g>
  );
}

/** Un sapin est déjà posé dans la pièce (le petit sapin de saison s'efface). */
const hasFir = (layout: RoomLayout): boolean =>
  layout['sol-gauche'] === 'sapin-noel' || layout['sol-droit'] === 'sapin-noel';

/** Place le dessin d'un objet dans son emplacement (perspective, encombrement borné). */
function Placed({
  room,
  slot,
  id,
  lit,
  uid,
  scene,
  wiggle,
}: {
  room: RoomId;
  slot: SlotId;
  id: HomeItemId | undefined;
  lit: boolean;
  uid: string;
  scene: string;
  wiggle: number | undefined;
}) {
  if (!id) return null;
  const p = placement(room, slot, id);
  if (!p) return null;
  const drawing = ITEM_DRAWINGS[id];
  return (
    <g transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) scale(${p.scale.toFixed(3)})`}>
      <g key={wiggle ?? 0} className={wiggle ? styles.wiggle : undefined} data-item={id}>
        {drawing.render({ lit, uid: `${uid}-${slot}`, scene })}
      </g>
    </g>
  );
}

/**
 * La pièce de Nutry en SVG (décorative : les objets touchables sont des boutons posés
 * par-dessus, voir `HomeRoom`). Lumière : rayon de soleil selon l'heure et la saison, voile du
 * soir et de la nuit, halos des lampes ; thème sombre : pièce tamisée (`Room.module.css`).
 */
export function Room({
  room,
  layout,
  period,
  season,
  fixtures,
  wiggle,
  view = CORE_VIEW,
  festive = false,
  fit = 'meet',
  className,
}: RoomProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const scene = `s${uid}`;
  const lit = period === 'soir' || period === 'nuit';
  const o = { lit, uid, scene };
  const place = (slot: SlotId): ReactNode => (
    <Placed
      room={room}
      slot={slot}
      id={layout[slot]}
      lit={lit}
      uid={uid}
      scene={scene}
      wiggle={wiggle?.slot === slot ? wiggle.n : undefined}
    />
  );
  const indoor = room !== 'balcon';
  const windowDrawing = (layout.fenetre ? WINDOWS[layout.fenetre] : undefined) ?? DEFAULT_WINDOW;
  const vignette = `vignette-${uid}`;
  return (
    <svg
      viewBox={`${view.x.toFixed(1)} ${view.y.toFixed(1)} ${view.w.toFixed(1)} ${view.h.toFixed(1)}`}
      preserveAspectRatio={fit === 'slice' ? 'xMidYMid slice' : 'xMidYMid meet'}
      className={[styles.room, className ?? ''].join(' ')}
      aria-hidden="true"
      focusable="false"
      data-room={room}
      data-period={period}
      data-festive={festive ? 'oui' : undefined}
    >
      <SceneDefs id={scene} />
      <defs>
        <radialGradient
          id={vignette}
          gradientUnits="userSpaceOnUse"
          cx={view.x + view.w / 2}
          cy={view.y + view.h * 0.55}
          r={Math.max(view.w, view.h) * 0.75}
        >
          <stop offset=".55" stopColor="#3a2416" stopOpacity="0" />
          <stop offset="1" stopColor="#3a2416" stopOpacity=".22" />
        </radialGradient>
        <clipPath id={`sunfloor-${uid}`}>
          <polygon points={FLOOR_POLY} />
        </clipPath>
      </defs>
      {indoor ? (
        <Shell room={room} layout={layout} uid={uid} />
      ) : (
        <Balcony season={season} period={period} layout={layout} uid={uid} scene={scene} />
      )}
      {indoor && (
        <Window
          drawing={windowDrawing}
          season={season}
          period={period}
          uid={uid}
          scene={scene}
          festive={festive}
        />
      )}
      {indoor && <Door o={o} lit={lit} />}
      {indoor && <Outlet x={226} />}
      {room === 'salon' && fixtures && <CorkBoard fixtures={fixtures} o={o} />}
      {room === 'salon' && <Shelf favorites={fixtures?.favorites} o={o} />}
      {room === 'salon' && fixtures && <Calendar streak={fixtures.streak} o={o} />}
      {room === 'cuisine' && <KitchenCounter o={o} />}
      {room === 'salle-de-sport' && <GymDecor o={o} />}
      {room === 'salle-de-bain' && <BathroomDecor o={o} />}
      {room === 'chambre' && <BedroomDecor o={o} />}
      {room !== 'salon' && room !== 'balcon' && <PlainShelf o={o} />}
      {festive && indoor && (
        <FestiveGarland
          y={BACK.top + 7}
          x0={BACK.left + 4}
          x1={BACK.right - 4}
          lit={lit}
          scene={scene}
        />
      )}
      {festive && !indoor && (
        <FestiveGarland y={BACK.floor - 106} x0={60} x1={380} lit={lit} scene={scene} />
      )}
      {festive && room === 'salon' && !hasFir(layout) && <FestiveTree o={o} />}
      {place('mur')}
      {place('etagere')}
      {place('tapis')}
      {indoor && (
        <SunLight
          window={windowDrawing}
          period={period}
          season={season}
          uid={uid}
          clip={`sunfloor-${uid}`}
        />
      )}
      {place('sol-gauche')}
      {place('sol-droit')}
      {room === 'salon' && fixtures && <SportCorner fixtures={fixtures} o={o} />}
      {room === 'salon' && fixtures?.weightTracking && <Scale o={o} />}
      {place('animal')}
      {indoor && place('porte')}
      {place('plafond')}
      {!indoor && <Awning view={view} />}
      <rect x={view.x} y={view.y} width={view.w} height={view.h} fill={`url(#${vignette})`} />
      <rect x={view.x} y={view.y} width={view.w} height={view.h} className={styles.dim} />
      {period === 'nuit' && (
        <rect x={view.x} y={view.y} width={view.w} height={view.h} className={styles.night} />
      )}
      {period === 'soir' && (
        <rect x={view.x} y={view.y} width={view.w} height={view.h} className={styles.evening} />
      )}
      {lit && <LightPools room={room} layout={layout} uid={uid} />}
    </svg>
  );
}
