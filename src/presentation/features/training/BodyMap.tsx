import type { KeyboardEvent, ReactNode } from 'react';
import type { LibraryGroup } from '@domain/training';
import { LIBRARY_GROUP_LABELS } from '../../i18n/labels';
import styles from './BodyMap.module.css';

type Side = 'face' | 'dos';

interface Zone {
  readonly group: LibraryGroup;
  readonly shapes: ReactNode;
}

const ellipse = (cx: number, cy: number, rx: number, ry: number, rotate = 0) => (
  <ellipse
    key={`${cx}-${cy}`}
    cx={cx}
    cy={cy}
    rx={rx}
    ry={ry}
    transform={rotate === 0 ? undefined : `rotate(${rotate} ${cx} ${cy})`}
  />
);

/** Les deux côtés d'un muscle symétrique (le corps est centré sur x = 60). */
const pair = (cx: number, cy: number, rx: number, ry: number, rotate = 0) => [
  ellipse(cx, cy, rx, ry, rotate),
  ellipse(120 - cx, cy, rx, ry, -rotate),
];

const ZONES: Readonly<Record<Side, readonly Zone[]>> = {
  face: [
    { group: 'epaules', shapes: pair(36, 51, 9, 8) },
    {
      group: 'pectoraux',
      shapes: [
        <path key="g" d="M42 53c6-5 15-5 17-1v14c-7 4-15 2-19-4z" />,
        <path key="d" d="M78 53c-6-5-15-5-17-1v14c7 4 15 2 19-4z" />,
      ],
    },
    { group: 'biceps', shapes: pair(30, 75, 5.5, 12, 8) },
    {
      group: 'abdominaux',
      shapes: <rect x="49" y="70" width="22" height="38" rx="7" />,
    },
    { group: 'quadriceps', shapes: pair(50, 160, 9, 25) },
  ],
  dos: [
    { group: 'epaules', shapes: pair(36, 51, 9, 8) },
    {
      group: 'dos',
      shapes: <path d="M44 51c8-4 24-4 32 0l4 14c-4 18-12 30-20 32-8-2-16-14-20-32z" />,
    },
    { group: 'triceps', shapes: pair(30, 75, 5.5, 12, 8) },
    { group: 'lombaires', shapes: <rect x="50" y="98" width="20" height="13" rx="5" /> },
    { group: 'fessiers', shapes: pair(51, 124, 10, 9) },
    { group: 'ischio-jambiers', shapes: pair(50, 163, 8.5, 21) },
    { group: 'mollets', shapes: pair(49, 208, 7, 14) },
  ],
};

/** Silhouette neutre (non cliquable), commune aux deux vues. */
function Silhouette() {
  return (
    <g className={styles.body} aria-hidden="true">
      <ellipse cx="60" cy="20" rx="12" ry="14" />
      <rect x="54" y="31" width="12" height="11" rx="3" />
      <path d="M40 44c8-4 32-4 40 0l6 14c0 22-4 40-6 54 2 6 2 12 2 16-10 6-34 6-44 0 0-4 0-10 2-16-2-14-6-32-6-54z" />
      {pair(31, 72, 7, 21, 8)}
      {pair(25, 110, 6, 19, 10)}
      {pair(21, 134, 5, 6)}
      {pair(50, 162, 11.5, 31)}
      {pair(49, 214, 8, 26)}
      {pair(48, 244, 8, 4)}
    </g>
  );
}

interface BodyMapProps {
  readonly selected: LibraryGroup | undefined;
  readonly onSelect: (group: LibraryGroup) => void;
  /** Nombre d'exercices montrés par groupe (dit dans le nom accessible). */
  readonly counts: Readonly<Partial<Record<LibraryGroup, number>>>;
  readonly className?: string | undefined;
}

/**
 * Silhouette du corps, de face et de dos, façon mannequin : chaque muscle est un bouton
 * (clavier : Tab, Entrée ou Espace), avec son nom et son nombre d'exercices.
 */
export function BodyMap({ selected, onSelect, counts, className }: BodyMapProps) {
  const onKey = (event: KeyboardEvent, group: LibraryGroup) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onSelect(group);
  };
  return (
    <div className={[styles.map, className ?? ''].filter(Boolean).join(' ')}>
      {(['face', 'dos'] as const).map((side) => (
        <figure key={side} className={styles.side}>
          <svg
            viewBox="0 0 120 252"
            className={styles.svg}
            role="group"
            aria-label={side === 'face' ? 'Muscles, de face' : 'Muscles, de dos'}
          >
            <Silhouette />
            {ZONES[side].map(({ group, shapes }) => {
              const count = counts[group] ?? 0;
              return (
                <g
                  key={group}
                  role="button"
                  tabIndex={0}
                  aria-pressed={selected === group}
                  aria-label={`${LIBRARY_GROUP_LABELS[group]}, ${count} exercice${count > 1 ? 's' : ''}`}
                  data-group={group}
                  className={styles.zone}
                  onClick={() => {
                    onSelect(group);
                  }}
                  onKeyDown={(event) => {
                    onKey(event, group);
                  }}
                >
                  {shapes}
                </g>
              );
            })}
          </svg>
          <figcaption className={styles.caption} aria-hidden="true">
            {side === 'face' ? 'Face' : 'Dos'}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
