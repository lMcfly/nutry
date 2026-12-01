import { useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { LibraryGroup } from '@domain/training';
import { LIBRARY_GROUP_LABELS, plural } from '../../i18n/labels';
import styles from './BodyMap.module.css';

export type BodySide = 'face' | 'dos';

/*
 * Silhouette façon mannequin, dessinée dans un repère de 340 × 290 : le corps au centre
 * (x = 170), une colonne d'étiquettes de chaque côté. Chaque muscle est une grande cible : son
 * dessin (élargi d'un liseré invisible) et son étiquette, reliée par un trait, dont la zone de
 * toucher fait 104 × 54 (au moins 44 px à l’écran : la silhouette ne descend pas sous 0,85).
 */
const VIEW_W = 340;
const VIEW_H = 290;
const mirror = (x: number) => VIEW_W - x;

/** Libellés courts des étiquettes (le nom accessible garde le libellé complet). */
const SHORT_LABELS: Partial<Record<LibraryGroup, string>> = {
  abdominaux: 'Abdos',
  'ischio-jambiers': 'Ischios',
};

interface Zone {
  readonly group: LibraryGroup;
  readonly shapes: ReactNode;
  /** Point du muscle où arrive le trait de l'étiquette. */
  readonly anchor: readonly [number, number];
  /** Colonne et hauteur (centre) de l'étiquette. */
  readonly label: { readonly column: 'gauche' | 'droite'; readonly y: number };
  /** Détails décoratifs (sillons des abdos…), non cliquables. */
  readonly details?: ReactNode;
}

const ellipse = (key: string, cx: number, cy: number, rx: number, ry: number, rotate = 0) => (
  <ellipse
    key={key}
    cx={cx}
    cy={cy}
    rx={rx}
    ry={ry}
    transform={rotate === 0 ? undefined : `rotate(${rotate} ${cx} ${cy})`}
  />
);

/** Les deux côtés d'un muscle symétrique. */
const pair = (cx: number, cy: number, rx: number, ry: number, rotate = 0) => [
  ellipse('g', cx, cy, rx, ry, rotate),
  ellipse('d', mirror(cx), cy, rx, ry, -rotate),
];

const SHOULDERS = pair(143, 61, 10, 9, -25);

const BODY_ZONES: Readonly<Record<BodySide, readonly Zone[]>> = {
  face: [
    {
      group: 'epaules',
      shapes: SHOULDERS,
      anchor: [140, 58],
      label: { column: 'gauche', y: 52 },
    },
    {
      group: 'pectoraux',
      shapes: [
        <path key="g" d="M169 58c-9-4-19-2-22 6-1 9 7 16 22 15z" />,
        <path key="d" d="M171 58c9-4 19-2 22 6 1 9-7 16-22 15z" />,
      ],
      anchor: [186, 66],
      label: { column: 'droite', y: 52 },
    },
    {
      group: 'biceps',
      shapes: pair(136, 86, 6, 14, 10),
      anchor: [135, 92],
      label: { column: 'gauche', y: 110 },
    },
    {
      group: 'abdominaux',
      shapes: <rect x="158" y="84" width="24" height="40" rx="8" />,
      details: <path d="M170 86v36M159 97h22M159 110h22" />,
      anchor: [181, 104],
      label: { column: 'droite', y: 110 },
    },
    {
      group: 'quadriceps',
      shapes: pair(158, 183, 10, 25, 2),
      anchor: [153, 183],
      label: { column: 'gauche', y: 168 },
    },
    {
      group: 'mollets',
      shapes: pair(156, 237, 6.5, 17),
      anchor: [187, 237],
      label: { column: 'droite', y: 200 },
    },
  ],
  dos: [
    {
      group: 'epaules',
      shapes: SHOULDERS,
      anchor: [140, 58],
      label: { column: 'gauche', y: 46 },
    },
    {
      group: 'dos',
      shapes: (
        <path d="M170 50c-10 0-20 4-24 12 2 18 10 38 24 51 14-13 22-33 24-51-4-8-14-12-24-12z" />
      ),
      details: <path d="M170 54v54" />,
      anchor: [188, 72],
      label: { column: 'droite', y: 60 },
    },
    {
      group: 'triceps',
      shapes: pair(134, 88, 6.5, 15, 10),
      anchor: [132, 92],
      label: { column: 'gauche', y: 100 },
    },
    {
      group: 'lombaires',
      shapes: <rect x="158" y="115" width="24" height="17" rx="7" />,
      anchor: [182, 123],
      label: { column: 'droite', y: 122 },
    },
    {
      group: 'fessiers',
      shapes: pair(160, 146, 11.5, 11),
      anchor: [152, 148],
      label: { column: 'gauche', y: 154 },
    },
    {
      group: 'ischio-jambiers',
      shapes: pair(157, 187, 9.5, 22),
      anchor: [186, 187],
      label: { column: 'droite', y: 186 },
    },
    {
      group: 'mollets',
      shapes: pair(156, 235, 7.5, 17),
      anchor: [153, 236],
      label: { column: 'gauche', y: 208 },
    },
  ],
};

/** Côté où un groupe se voit le mieux (vignette de la liste). */
function sideOf(group: LibraryGroup): BodySide | undefined {
  if (BODY_ZONES.face.some((z) => z.group === group) && group !== 'mollets') return 'face';
  if (BODY_ZONES.dos.some((z) => z.group === group)) return 'dos';
  return undefined;
}

/** Corps du mannequin : membres en capsules arrondies, articulations marquées. */
function limbs(extra: number): ReactNode[] {
  const capsule = (key: string, x1: number, y1: number, x2: number, y2: number, w: number) => (
    <line key={key} x1={x1} y1={y1} x2={x2} y2={y2} strokeWidth={w + extra} />
  );
  const side = (s: 'g' | 'd', f: (x: number) => number) => [
    capsule(`${s}-bras`, f(140), 62, f(131), 108, 14),
    capsule(`${s}-avant-bras`, f(131), 113, f(125), 152, 11),
    capsule(`${s}-cuisse`, f(159), 152, f(157), 210, 22),
    capsule(`${s}-jambe`, f(157), 219, f(157), 262, 15),
  ];
  return [...side('g', (x) => x), ...side('d', mirror)];
}

function Mannequin({ outline }: { readonly outline: boolean }) {
  const extremities = (s: 'g' | 'd', f: (x: number) => number) => [
    <ellipse key={`${s}-main`} cx={f(124)} cy={163} rx={5.5} ry={8} />,
    <ellipse key={`${s}-pied`} cx={f(157)} cy={272} rx={10} ry={5} />,
  ];
  return (
    <g className={outline ? styles.outline : styles.body}>
      <ellipse cx="170" cy="26" rx="13" ry="16" />
      <rect x="163" y="38" width="14" height="13" rx="4" />
      <path d="M170 47c-12 0-24 2-30 8-4 4-2 12 2 20 4 18 8 34 10 48-2 8-4 16-4 24 0 9 6 15 22 15s22-6 22-15c0-8-2-16-4-24 2-14 6-30 10-48 4-8 6-16 2-20-6-6-18-8-30-8z" />
      <g className={styles.limbs}>{limbs(outline ? 3 : 0)}</g>
      {extremities('g', (x) => x)}
      {extremities('d', mirror)}
    </g>
  );
}

/** Articulations (coudes, genoux) : petits disques plus foncés, comme un mannequin de bois. */
function Joints() {
  const joint = (key: string, cx: number, cy: number, r: number) => (
    <circle key={key} cx={cx} cy={cy} r={r} />
  );
  return (
    <g className={styles.joints}>
      {joint('cg', 131, 110.5, 5)}
      {joint('cd', mirror(131), 110.5, 5)}
      {joint('gg', 157, 214.5, 6.5)}
      {joint('gd', mirror(157), 214.5, 6.5)}
    </g>
  );
}

interface BodySvgProps {
  readonly side: BodySide;
  readonly selected: LibraryGroup | undefined;
  readonly counts: Readonly<Partial<Record<LibraryGroup, number>>>;
  readonly onSelect: (group: LibraryGroup) => void;
  readonly onPreview: (group: LibraryGroup | undefined) => void;
  readonly className?: string | undefined;
}

function countText(count: number): string {
  return plural(count, 'exercice');
}

function BodySvg({ side, selected, counts, onSelect, onPreview, className }: BodySvgProps) {
  const onKey = (event: KeyboardEvent, group: LibraryGroup) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onSelect(group);
  };
  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className={[styles.svg, className ?? ''].filter(Boolean).join(' ')}
      role="group"
      aria-label={side === 'face' ? 'Muscles, de face' : 'Muscles, de dos'}
      data-side={side}
    >
      <g aria-hidden="true">
        <ellipse className={styles.ground} cx="170" cy="279" rx="44" ry="6" />
        <Mannequin outline />
        <Mannequin outline={false} />
        <Joints />
      </g>
      {BODY_ZONES[side].map(({ group, shapes, anchor, label, details }) => {
        const count = counts[group] ?? 0;
        const left = label.column === 'gauche';
        const pillX = left ? 4 : 244;
        const edgeX = left ? 96 : 244;
        const middle = (edgeX + anchor[0]) / 2;
        const leader = `M${edgeX} ${label.y}C${middle} ${label.y} ${middle} ${anchor[1]} ${anchor[0]} ${anchor[1]}`;
        return (
          <g
            key={group}
            role="button"
            tabIndex={0}
            aria-pressed={selected === group}
            aria-label={`${LIBRARY_GROUP_LABELS[group]}, ${countText(count)}`}
            data-group={group}
            data-empty={count === 0 || undefined}
            className={styles.zone}
            onClick={() => {
              onSelect(group);
            }}
            onKeyDown={(event) => {
              onKey(event, group);
            }}
            onPointerEnter={() => {
              onPreview(group);
            }}
            onPointerLeave={() => {
              onPreview(undefined);
            }}
            onFocus={() => {
              onPreview(group);
            }}
            onBlur={() => {
              onPreview(undefined);
            }}
          >
            {/* Zone de toucher de l'étiquette, invisible : 104 × 54. */}
            <rect
              className={styles.hit}
              x={left ? 0 : 236}
              y={label.y - 27}
              width="104"
              height="54"
            />
            {/* Le trait se touche aussi : un couloir invisible de l'étiquette au muscle. */}
            <path className={styles.leaderHit} d={leader} />
            <path className={styles.leader} d={leader} />
            <circle className={styles.dot} cx={anchor[0]} cy={anchor[1]} r="2.2" />
            <g className={styles.muscle}>{shapes}</g>
            {/* Le dessin du muscle, élargi d'un liseré invisible. */}
            <g className={styles.muscleHit}>{shapes}</g>
            {details && <g className={styles.details}>{details}</g>}
            <rect
              className={styles.pill}
              x={pillX}
              y={label.y - 16}
              width="92"
              height="32"
              rx="16"
            />
            <text className={styles.pillText} x={pillX + 46} y={label.y + 5}>
              {SHORT_LABELS[group] ?? LIBRARY_GROUP_LABELS[group]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface BodyMapProps {
  readonly selected: LibraryGroup | undefined;
  readonly onSelect: (group: LibraryGroup) => void;
  /** Nombre d'exercices montrés par groupe (dit dans le nom accessible). */
  readonly counts: Readonly<Partial<Record<LibraryGroup, number>>>;
  /** Côté montré (une seule silhouette, retournable). */
  readonly side: BodySide;
  /** Les deux côtés à la fois (grand écran assez large). */
  readonly both?: boolean;
  readonly className?: string | undefined;
}

/**
 * Silhouette du corps, de face ou de dos : chaque muscle est un bouton nommé « Dos,
 * 24 exercices » (Tab, Entrée ou Espace), avec une grande étiquette reliée au muscle. Au survol
 * ou au focus, le muscle se colore et la ligne du haut dit son nom et son nombre d'exercices.
 */
export function BodyMap({
  selected,
  onSelect,
  counts,
  side,
  both = false,
  className,
}: BodyMapProps) {
  const [preview, setPreview] = useState<LibraryGroup | undefined>();
  const shown = preview ?? selected;
  const sides: readonly BodySide[] = both ? ['face', 'dos'] : [side];
  return (
    <div className={[styles.map, className ?? ''].filter(Boolean).join(' ')}>
      <p className={styles.readout} aria-hidden="true">
        {shown ? (
          <span key={shown} className={styles.readoutText}>
            <strong>{LIBRARY_GROUP_LABELS[shown]}</strong> · {countText(counts[shown] ?? 0)}
          </span>
        ) : (
          <span className={styles.readoutHint}>Touche un muscle</span>
        )}
      </p>
      <div className={styles.stage} data-both={both || undefined}>
        {sides.map((s) => (
          <BodySvg
            key={s}
            side={s}
            selected={selected}
            counts={counts}
            onSelect={onSelect}
            onPreview={setPreview}
            className={both ? undefined : styles.flip}
          />
        ))}
      </div>
    </div>
  );
}

interface BodyIconProps {
  readonly group: LibraryGroup;
  readonly className?: string | undefined;
}

/** Petite silhouette (décorative) avec un seul muscle coloré : l'icône d'un groupe. */
export function BodyIcon({ group, className }: BodyIconProps) {
  const side = sideOf(group);
  if (!side) return null;
  const zone = BODY_ZONES[side].find((z) => z.group === group);
  return (
    <svg
      viewBox="118 6 104 274"
      className={[styles.icon, className ?? ''].filter(Boolean).join(' ')}
      aria-hidden="true"
      focusable="false"
    >
      <Mannequin outline={false} />
      <g className={styles.iconMuscle}>{zone?.shapes}</g>
    </svg>
  );
}
