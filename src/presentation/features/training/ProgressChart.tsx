import { useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { ExerciseProgress, ExerciseProgressPoint } from '@domain/training';
import { formatDayShort, formatKg } from '../../i18n/labels';
import {
  METRIC_LABELS,
  doneSetText,
  metricValue,
  pointText,
  setsLine,
  summaryText,
} from './progressFormat';
import styles from './ProgressChart.module.css';

/** Repère du graphique (unités du `viewBox`). */
const W = 320;
const H = 150;
const PAD = { left: 44, right: 18, top: 20, bottom: 26 };
/** Marge intérieure : les points ne touchent ni les étiquettes ni le bord. */
const INSET = 12;

interface Scaled {
  readonly point: ExerciseProgressPoint;
  readonly x: number;
  readonly y: number;
}

/** Échelle : dates sur l'axe horizontal (écart réel entre les jours), valeur verticale. */
function scale(curve: ExerciseProgress, width: number, height: number, pad: typeof PAD) {
  const { points } = curve;
  const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
  const t0 = time(points[0]?.date ?? '2026-01-01');
  const t1 = time(points.at(-1)?.date ?? '2026-01-01');
  const values = points.map((p) => p.value);
  let low = Math.min(...values);
  let high = Math.max(...values);
  if (high === low) {
    low = Math.max(0, low - 1);
    high += 1;
  }
  const span = high - low;
  low = Math.max(0, low - span * 0.15);
  high += span * 0.15;
  const inset = width > 120 ? INSET : 0;
  const innerW = width - pad.left - pad.right - 2 * inset;
  const innerH = height - pad.top - pad.bottom;
  const scaled: Scaled[] = points.map((point, i) => ({
    point,
    x:
      pad.left +
      inset +
      (t1 === t0
        ? points.length === 1
          ? innerW / 2
          : (innerW * i) / (points.length - 1)
        : ((time(point.date) - t0) / (t1 - t0)) * innerW),
    y: pad.top + innerH - ((point.value - low) / (high - low)) * innerH,
  }));
  const yOf = (value: number) => pad.top + innerH - ((value - low) / (high - low)) * innerH;
  return { scaled, yOf, min: Math.min(...values), max: Math.max(...values) };
}

const path = (scaled: readonly Scaled[]) =>
  scaled.map((s, i) => `${i === 0 ? 'M' : 'L'}${s.x.toFixed(1)},${s.y.toFixed(1)}`).join(' ');

interface ProgressChartProps {
  readonly curve: ExerciseProgress;
  /** Nom de l'exercice (titre lu du graphique). */
  readonly name: string;
}

/**
 * Courbe de progression d'un exercice, en SVG maison : dates en abscisse, points reliés, dernier
 * point mis en valeur et étiqueté. Chaque point se touche (ou se choisit au clavier) pour voir le
 * détail des séries du jour. Un tableau caché donne les mêmes valeurs aux lecteurs d'écran.
 */
export function ProgressChart({ curve, name }: ProgressChartProps) {
  const titleId = useId();
  const [selected, setSelected] = useState(curve.points.length - 1);
  const { scaled, yOf, min, max } = scale(curve, W, H, PAD);
  const last = scaled.at(-1);
  const chosen = curve.points[selected] ?? curve.points.at(-1);
  const first = curve.points[0];

  const onKey = (event: KeyboardEvent<SVGGElement>, index: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const next = Math.min(
        curve.points.length - 1,
        Math.max(0, index + (event.key === 'ArrowRight' ? 1 : -1)),
      );
      setSelected(next);
      const target = event.currentTarget.parentElement?.querySelector<SVGGElement>(
        `[data-point="${next}"]`,
      );
      target?.focus();
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelected(index);
    }
  };

  return (
    <figure className={styles.chart} aria-labelledby={titleId}>
      <figcaption id={titleId} className={styles.caption}>
        <span className={styles.summary}>{summaryText(curve.summary)}</span>
        <span className={styles.metric}>{METRIC_LABELS[curve.metric]}</span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className={styles.svg}
        role="group"
        aria-label={`Courbe de ${name} : ${curve.points.length} séances. Flèches pour passer d’un point à l’autre.`}
      >
        {/* Grille discrète : la plus petite et la plus grande valeur de la courbe. */}
        {[...new Set([min, max])].map((value) => {
          const y = yOf(value);
          return (
            <g key={value} aria-hidden="true">
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} className={styles.grid} />
              <text x={PAD.left - 6} y={y + 4} textAnchor="end" className={styles.tick}>
                {metricValue(curve.metric, value)}
              </text>
            </g>
          );
        })}
        {first && (
          <text
            x={PAD.left}
            y={H - 6}
            textAnchor="start"
            className={styles.tick}
            aria-hidden="true"
          >
            {formatDayShort(first.date)}
          </text>
        )}
        {last && curve.points.length > 1 && (
          <text
            x={W - PAD.right}
            y={H - 6}
            textAnchor="end"
            className={styles.tick}
            aria-hidden="true"
          >
            {formatDayShort(last.point.date)}
          </text>
        )}
        <path d={path(scaled)} className={styles.line} aria-hidden="true" />
        {scaled.map((s, index) => {
          const isLast = index === scaled.length - 1;
          const isChosen = index === selected;
          return (
            <g
              key={s.point.date}
              role="button"
              tabIndex={isChosen ? 0 : -1}
              data-point={index}
              aria-pressed={isChosen}
              aria-label={`${pointText(curve.metric, s.point)}${isLast ? ', dernière séance' : ''}`}
              className={styles.pointHit}
              onClick={() => {
                setSelected(index);
              }}
              onKeyDown={(event) => {
                onKey(event, index);
              }}
            >
              {/* Cible de toucher plus grande que le point. */}
              <circle cx={s.x} cy={s.y} r={14} className={styles.hit} />
              <circle
                cx={s.x}
                cy={s.y}
                r={isLast ? 6 : 4}
                className={[styles.point, isLast ? styles.last : '', isChosen ? styles.chosen : '']
                  .filter(Boolean)
                  .join(' ')}
              />
            </g>
          );
        })}
        {last && (
          <text
            x={Math.min(last.x, W - PAD.right)}
            y={Math.max(12, last.y - 12)}
            textAnchor="end"
            className={styles.lastLabel}
            aria-hidden="true"
          >
            {metricValue(curve.metric, last.point.value)}
          </text>
        )}
      </svg>

      {chosen && (
        <p className={styles.detail} aria-live="polite">
          <strong>{pointText(curve.metric, chosen)}</strong>
          {chosen.sets.length > 0 && <span> · {setsLine(chosen.sets)}</span>}
          {chosen.volume !== undefined && <span> · volume {formatKg(chosen.volume)}</span>}
        </p>
      )}

      <table className="visually-hidden">
        <caption>Séances de {name}</caption>
        <thead>
          <tr>
            <th scope="col">Jour</th>
            <th scope="col">{METRIC_LABELS[curve.metric]}</th>
            <th scope="col">Séries</th>
          </tr>
        </thead>
        <tbody>
          {curve.points.map((point) => (
            <tr key={point.date}>
              <th scope="row">{formatDayShort(point.date)}</th>
              <td>{metricValue(curve.metric, point.value)}</td>
              <td>{point.sets.map(doneSetText).join(', ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/** Mini-courbe (décorative : le texte à côté dit l'essentiel). */
export function Sparkline({ curve }: { readonly curve: ExerciseProgress }) {
  const pad = { left: 4, right: 6, top: 6, bottom: 6 };
  const { scaled } = scale(curve, 88, 32, pad);
  const last = scaled.at(-1);
  return (
    <svg viewBox="0 0 88 32" className={styles.spark} aria-hidden="true" focusable="false">
      <path d={path(scaled)} className={styles.sparkLine} />
      {last && <circle cx={last.x} cy={last.y} r={3.5} className={styles.sparkDot} />}
    </svg>
  );
}
