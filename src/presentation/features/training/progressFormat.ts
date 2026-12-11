import type {
  DoneSet,
  ExerciseProgressPoint,
  ExerciseProgressSummary,
  PersonalRecord,
  ProgressMetric,
} from '@domain/training';
import { formatDayMonth, formatDecimal, formatKg, formatSeconds, plural } from '../../i18n/labels';

/** « 12 × 20 kg », « 12 répétitions », « 45 s ». */
export function doneSetText(set: DoneSet): string {
  if (set.seconds !== undefined && set.reps === undefined) {
    return set.loadKg !== undefined
      ? `${formatSeconds(set.seconds)} à ${formatKg(set.loadKg)}`
      : formatSeconds(set.seconds);
  }
  if (set.reps !== undefined) {
    return set.loadKg !== undefined
      ? `${set.reps} × ${formatKg(set.loadKg)}`
      : plural(set.reps, 'répétition');
  }
  return set.loadKg !== undefined ? formatKg(set.loadKg) : 'faite';
}

/** « Série 1 : 12 × 20 kg · Série 2 : 10 × 22,5 kg ». */
export function setsLine(sets: readonly DoneSet[]): string {
  return sets.map((set, i) => `Série ${i + 1} : ${doneSetText(set)}`).join(' · ');
}

/** Valeur d'un point de la courbe, avec son unité (« 22,5 kg », « 15 rép. », « 45 s »). */
export function metricValue(metric: ProgressMetric, value: number): string {
  if (metric === 'charge') return formatKg(value);
  if (metric === 'duree') return formatSeconds(value);
  return `${value} rép.`;
}

/** Nom de ce que montre la courbe. */
export const METRIC_LABELS: Readonly<Record<ProgressMetric, string>> = {
  charge: 'Charge la plus lourde',
  repetitions: 'Meilleure série (répétitions)',
  duree: 'Plus longue tenue',
};

/** Phrase de résumé, sans aucun pourcentage. */
export function summaryText(summary: ExerciseProgressSummary): string {
  switch (summary.kind) {
    case 'premiere':
      return `Première fois le ${formatDayMonth(summary.date)} : la suite dira tes progrès`;
    case 'charge': {
      const sign = summary.deltaKg > 0 ? '+' : '−';
      return `${sign}${formatDecimal(Math.abs(summary.deltaKg))} kg depuis le ${formatDayMonth(summary.since)}`;
    }
    case 'repetitions':
      return `${summary.from} → ${summary.to} répétitions${
        summary.loadKg !== undefined ? ` à ${formatKg(summary.loadKg)}` : ''
      }`;
    case 'duree':
      return `${formatSeconds(summary.from)} → ${formatSeconds(summary.to)} de tenue`;
    case 'stable':
      return `Stable à ${metricValue(summary.metric, summary.value)} depuis le ${formatDayMonth(summary.since)}`;
  }
}

/** Ce que dit un point (lecteurs d'écran, détail au toucher). */
export function pointText(metric: ProgressMetric, point: ExerciseProgressPoint): string {
  const best =
    metric === 'charge' && point.reps !== undefined
      ? `${point.reps} × ${formatKg(point.value)}`
      : metricValue(metric, point.value);
  return `${formatDayMonth(point.date)} : ${best}`;
}

/** « Nouveau record ! 25 kg (avant : 22,5 kg) ». */
export function recordText(record: PersonalRecord): string {
  return `Nouveau record ! ${metricValue(record.metric, record.value)} (avant : ${metricValue(
    record.metric,
    record.previous,
  )})`;
}
