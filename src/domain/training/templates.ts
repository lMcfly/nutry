import type { DayIndex } from '../mealplan';
import {
  SESSION_KINDS,
  MIN_RECOVERY_DAYS,
  PATTERN_PRIMARY_GROUPS,
  RECOVERY_EXEMPT_PATTERNS,
  SETS_BY_ROLE,
  type MovementPattern,
  type MuscleGroup,
  type ProgramStyle,
  type SessionKind,
  type SlotRole,
  type TemplateKind,
  type TrainingLevel,
} from './training.constants';
import type { SessionSlot, SessionTemplate, SplitAssignment, SplitName } from './training.types';

/**
 * Gabarits de séance et choix du split (ADR 0015). Chaque bloc associe poussée et tirage, ou
 * genou et hanche : abandonner les derniers blocs pour tenir la durée garde les équilibres.
 */

const slot = (pattern: MovementPattern, role: SlotRole): SessionSlot => ({ pattern, role });

export const SESSION_TEMPLATES: Readonly<Record<TemplateKind, SessionTemplate>> = {
  'full-a': {
    kind: 'full-a',
    title: 'Corps entier A',
    blocks: [
      [slot('genou', 'principal'), slot('hanche', 'secondaire')],
      [slot('poussee-horizontale', 'principal'), slot('tirage-horizontal', 'principal')],
      [slot('tirage-vertical', 'accessoire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 2,
    shortBlocks: [0, 1],
  },
  'full-b': {
    kind: 'full-b',
    title: 'Corps entier B',
    blocks: [
      [slot('hanche', 'principal'), slot('genou', 'secondaire')],
      [slot('tirage-vertical', 'principal'), slot('poussee-verticale', 'secondaire')],
      [slot('tirage-horizontal', 'accessoire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 2,
    shortBlocks: [0, 1],
  },
  'full-c': {
    kind: 'full-c',
    title: 'Corps entier C',
    blocks: [
      [slot('genou', 'principal'), slot('hanche', 'secondaire')],
      [slot('tirage-horizontal', 'principal'), slot('poussee-horizontale', 'secondaire')],
      [slot('flexion-coude', 'accessoire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 2,
    shortBlocks: [0, 1],
  },
  'haut-a': {
    kind: 'haut-a',
    title: 'Haut du corps A',
    blocks: [
      [slot('poussee-horizontale', 'principal'), slot('tirage-horizontal', 'principal')],
      [slot('poussee-verticale', 'secondaire'), slot('tirage-vertical', 'secondaire')],
      [slot('flexion-coude', 'accessoire'), slot('extension-coude', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0, 1],
  },
  'haut-b': {
    kind: 'haut-b',
    title: 'Haut du corps B',
    blocks: [
      [slot('tirage-vertical', 'principal'), slot('poussee-verticale', 'principal')],
      [slot('tirage-horizontal', 'secondaire'), slot('poussee-horizontale', 'secondaire')],
      [slot('extension-coude', 'accessoire'), slot('flexion-coude', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0, 1],
  },
  'bas-a': {
    kind: 'bas-a',
    title: 'Bas du corps A',
    blocks: [
      [slot('genou', 'principal'), slot('hanche', 'secondaire')],
      [slot('genou', 'secondaire'), slot('hanche', 'secondaire')],
      [slot('mollets', 'accessoire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0, 1],
  },
  'bas-b': {
    kind: 'bas-b',
    title: 'Bas du corps B',
    blocks: [
      [slot('hanche', 'principal'), slot('genou', 'secondaire')],
      [slot('hanche', 'secondaire'), slot('genou', 'secondaire')],
      [slot('mollets', 'accessoire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0, 1],
  },
  poussee: {
    kind: 'poussee',
    title: 'Poussée',
    blocks: [
      [slot('poussee-horizontale', 'principal'), slot('poussee-verticale', 'secondaire')],
      [slot('poussee-horizontale', 'secondaire'), slot('extension-coude', 'accessoire')],
      [slot('gainage', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  tirage: {
    kind: 'tirage',
    title: 'Tirage',
    blocks: [
      [slot('tirage-vertical', 'principal'), slot('tirage-horizontal', 'secondaire')],
      [slot('tirage-horizontal', 'secondaire'), slot('flexion-coude', 'accessoire')],
      [slot('gainage', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  jambes: {
    kind: 'jambes',
    title: 'Jambes',
    blocks: [
      [slot('genou', 'principal'), slot('hanche', 'principal')],
      [slot('genou', 'secondaire'), slot('hanche', 'secondaire')],
      [slot('mollets', 'accessoire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0, 1],
  },
  // Style « par groupe musculaire » : un thème par séance. Les gabarits de poussée et de tirage
  // se répondent (mêmes rôles, mêmes positions de blocs) pour que l'équilibre tirage/poussée
  // tienne sur la semaine à chaque niveau de raccourcissement ; une séance de 20 min garde son
  // premier bloc (`shortBlocks: [0]`), le même partout, pour la même raison.
  'pecs-epaules-triceps': {
    kind: 'pecs-epaules-triceps',
    title: 'Pecs, épaules et triceps',
    blocks: [
      [slot('poussee-horizontale', 'principal'), slot('poussee-verticale', 'secondaire')],
      [slot('poussee-horizontale', 'secondaire'), slot('poussee-verticale', 'secondaire')],
      [slot('extension-coude', 'secondaire'), slot('extension-coude', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  'dos-biceps': {
    kind: 'dos-biceps',
    title: 'Dos et biceps',
    blocks: [
      [slot('tirage-vertical', 'principal'), slot('tirage-horizontal', 'principal')],
      [slot('tirage-horizontal', 'secondaire'), slot('tirage-vertical', 'secondaire')],
      [slot('flexion-coude', 'secondaire'), slot('flexion-coude', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  'jambes-abdos': {
    kind: 'jambes-abdos',
    title: 'Jambes et abdos',
    blocks: [
      [slot('genou', 'principal'), slot('hanche', 'principal')],
      [slot('genou', 'secondaire'), slot('hanche', 'secondaire')],
      [slot('gainage', 'secondaire'), slot('mollets', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  'pecs-triceps': {
    kind: 'pecs-triceps',
    title: 'Pecs et triceps',
    blocks: [
      [slot('poussee-horizontale', 'principal'), slot('extension-coude', 'secondaire')],
      [slot('poussee-horizontale', 'secondaire'), slot('extension-coude', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  'epaules-abdos': {
    kind: 'epaules-abdos',
    title: 'Épaules et abdos',
    blocks: [
      [slot('poussee-verticale', 'principal'), slot('gainage', 'secondaire')],
      [slot('poussee-verticale', 'secondaire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  pecs: {
    kind: 'pecs',
    title: 'Pecs',
    blocks: [
      [slot('poussee-horizontale', 'principal')],
      [slot('poussee-horizontale', 'secondaire'), slot('poussee-horizontale', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  dos: {
    kind: 'dos',
    title: 'Dos',
    blocks: [
      [slot('tirage-vertical', 'principal'), slot('tirage-horizontal', 'principal')],
      [slot('tirage-horizontal', 'secondaire'), slot('tirage-vertical', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  'epaules-bras': {
    kind: 'epaules-bras',
    title: 'Épaules et bras',
    blocks: [
      [slot('poussee-verticale', 'principal'), slot('flexion-coude', 'secondaire')],
      [slot('extension-coude', 'secondaire'), slot('flexion-coude', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  'fessiers-abdos': {
    kind: 'fessiers-abdos',
    title: 'Fessiers et abdos',
    blocks: [
      [slot('hanche', 'principal'), slot('genou', 'secondaire')],
      [slot('gainage', 'secondaire'), slot('gainage', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0],
  },
  douce: {
    kind: 'douce',
    title: 'Séance douce',
    blocks: [
      [slot('cardio', 'principal'), slot('mobilite', 'secondaire')],
      [slot('equilibre', 'secondaire'), slot('mobilite', 'accessoire')],
    ],
    minBlocks: 1,
    shortBlocks: [0, 1],
  },
};

/** Vrai pour un type de séance tiré d'un gabarit (ni composée, ni programme, ni express). */
export const isTemplateKind = (kind: SessionKind): kind is TemplateKind =>
  kind !== 'perso' && kind !== 'programme' && kind !== 'express';

/** Les types de séance tirés d'un gabarit, dans l'ordre de `SESSION_KINDS`. */
export const TEMPLATE_KINDS: readonly TemplateKind[] = SESSION_KINDS.filter(isTemplateKind);

/** Splits candidats par nombre de séances de renforcement, dans l'ordre de préférence. */
export const SPLIT_CANDIDATES: Readonly<
  Record<number, readonly { readonly split: SplitName; readonly kinds: readonly TemplateKind[] }[]>
> = {
  1: [{ split: 'full-body', kinds: ['full-a'] }],
  2: [
    { split: 'full-body', kinds: ['full-a', 'full-b'] },
    { split: 'haut-bas', kinds: ['haut-a', 'bas-a'] },
  ],
  3: [
    { split: 'full-body', kinds: ['full-a', 'full-b', 'full-c'] },
    { split: 'haut-bas-full', kinds: ['haut-a', 'bas-a', 'full-c'] },
  ],
  4: [{ split: 'haut-bas', kinds: ['haut-a', 'bas-a', 'haut-b', 'bas-b'] }],
  5: [{ split: 'ppl-haut-bas', kinds: ['poussee', 'tirage', 'jambes', 'haut-b', 'bas-b'] }],
  6: [{ split: 'ppl', kinds: ['poussee', 'tirage', 'jambes', 'poussee', 'tirage', 'jambes'] }],
};

/**
 * Rotations du style « par groupe musculaire », par nombre de séances de renforcement :
 * 1 → corps entier ; 2 → haut / bas ; 3 → pecs-épaules-triceps / dos-biceps / jambes-abdos ;
 * 4 → pecs-triceps / dos-biceps / jambes / épaules-abdos ; 5 → pecs / dos / jambes /
 * épaules-bras / fessiers-abdos ; 6 → la rotation de 3, deux fois (poussée, tirage, jambes × 2).
 */
export const MUSCLE_GROUP_SPLITS: Readonly<
  Record<number, { readonly split: SplitName; readonly kinds: readonly TemplateKind[] }>
> = {
  1: { split: 'full-body', kinds: ['full-a'] },
  2: { split: 'haut-bas', kinds: ['haut-a', 'bas-a'] },
  3: { split: 'groupes', kinds: ['pecs-epaules-triceps', 'dos-biceps', 'jambes-abdos'] },
  4: { split: 'groupes', kinds: ['pecs-triceps', 'dos-biceps', 'jambes', 'epaules-abdos'] },
  5: { split: 'groupes', kinds: ['pecs', 'dos', 'jambes', 'epaules-bras', 'fessiers-abdos'] },
  6: {
    split: 'groupes',
    kinds: [
      'pecs-epaules-triceps',
      'dos-biceps',
      'jambes-abdos',
      'pecs-epaules-triceps',
      'dos-biceps',
      'jambes-abdos',
    ],
  },
};

/**
 * Splits candidats pour un style : le style par groupe essaie d'abord sa rotation, puis les
 * splits du corps entier (si ses séances ne trouvent pas 48 h de récupération entre les jours
 * choisis, mieux vaut un autre split qu'une séance douce).
 */
export function splitCandidates(
  count: number,
  style: ProgramStyle,
): readonly { readonly split: SplitName; readonly kinds: readonly TemplateKind[] }[] {
  const base = SPLIT_CANDIDATES[count] ?? [];
  const grouped = MUSCLE_GROUP_SPLITS[count];
  if (style !== 'par-groupe' || !grouped) return base;
  return [grouped, ...base.filter((c) => c.split !== grouped.split)];
}

/** Tous les créneaux d'un gabarit, dans l'ordre. */
export function templateSlots(kind: TemplateKind): readonly SessionSlot[] {
  return SESSION_TEMPLATES[kind].blocks.flat();
}

/**
 * Groupes qu'une séance de ce type peut solliciter fortement : muscles principaux permis par
 * ses schémas, hors schémas peu fatigants (gainage, cardio, mobilité, équilibre).
 */
export function templateHeavyGroups(kind: TemplateKind): readonly MuscleGroup[] {
  const groups = new Set<MuscleGroup>();
  for (const { pattern } of templateSlots(kind)) {
    if (RECOVERY_EXEMPT_PATTERNS.includes(pattern)) continue;
    for (const group of PATTERN_PRIMARY_GROUPS[pattern]) groups.add(group);
  }
  return [...groups];
}

/** Écart en jours entre deux jours de la semaine, la semaine suivante comprise (cyclique). */
export function cyclicDayGap(a: DayIndex, b: DayIndex): number {
  const gap = Math.abs(a - b);
  return Math.min(gap, 7 - gap);
}

/** Vrai si deux séances placées ces jours-là violent la règle des 48 h. */
export function sessionsConflict(
  a: { readonly dayIndex: DayIndex; readonly kind: TemplateKind },
  b: { readonly dayIndex: DayIndex; readonly kind: TemplateKind },
): boolean {
  if (cyclicDayGap(a.dayIndex, b.dayIndex) >= MIN_RECOVERY_DAYS) return false;
  const heavyB = templateHeavyGroups(b.kind);
  return templateHeavyGroups(a.kind).some((group) => heavyB.includes(group));
}

/** Séries prévues par schéma de mouvement pour une suite de séances (gabarits complets). */
export function patternSets(
  kinds: readonly TemplateKind[],
  level: TrainingLevel,
): Readonly<Record<MovementPattern, number>> {
  const totals: Partial<Record<MovementPattern, number>> = {};
  for (const kind of kinds) {
    for (const { pattern, role } of templateSlots(kind)) {
      totals[pattern] = (totals[pattern] ?? 0) + SETS_BY_ROLE[role][level];
    }
  }
  return totals as Readonly<Record<MovementPattern, number>>;
}

type Placed = { readonly dayIndex: DayIndex; readonly kind: TemplateKind };

function hasConflict(sessions: readonly Placed[]): boolean {
  return sessions.some((a, i) => sessions.slice(i + 1).some((b) => sessionsConflict(a, b)));
}

/** Sous-ensembles de `size` éléments, dans l'ordre lexicographique des positions. */
function combinations<T>(items: readonly T[], size: number): T[][] {
  if (size === 0) return [[]];
  const result: T[][] = [];
  items.forEach((item, index) => {
    for (const rest of combinations(items.slice(index + 1), size - 1)) {
      result.push([item, ...rest]);
    }
  });
  return result;
}

/**
 * Choisit le split et place une séance par jour choisi, de façon déterministe :
 * 1. `min(jours, maxStrength)` séances de renforcement ; les autres jours : `douce` (`capped`) ;
 * 2. pour chaque split candidat du style (ordre de préférence, `splitCandidates`), chaque
 *    sous-ensemble de jours (ordre lexicographique) et chaque rotation de la suite de séances,
 *    la première combinaison sans conflit de récupération l'emporte (le style par groupe en
 *    trouve une pour chacun des 126 ensembles de jours, test exhaustif) ;
 * 3. sinon : premier candidat, premiers jours, sans rotation, et chaque séance en conflit avec
 *    une séance déjà gardée devient `douce` (`tooClose`).
 */
export function chooseSplit(
  days: readonly DayIndex[],
  maxStrength: number,
  style: ProgramStyle = 'corps-entier',
): SplitAssignment {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const strengthCount = Math.max(0, Math.min(sorted.length, maxStrength));
  const capped = strengthCount < sorted.length;
  const candidates = splitCandidates(strengthCount, style);
  if (candidates.length === 0) {
    return {
      split: 'full-body',
      sessions: sorted.map((dayIndex) => ({ dayIndex, kind: 'douce' })),
      capped,
      tooClose: false,
    };
  }
  const subsets = combinations(sorted, strengthCount);
  const withRest = (strength: readonly Placed[]): Placed[] =>
    sorted.map(
      (dayIndex) =>
        strength.find((s) => s.dayIndex === dayIndex) ?? { dayIndex, kind: 'douce' as const },
    );
  const place = (subset: readonly DayIndex[], kinds: readonly TemplateKind[]): Placed[] =>
    subset.map((dayIndex, i) => ({ dayIndex, kind: kinds[i] as TemplateKind }));

  for (const { split, kinds } of candidates) {
    for (const subset of subsets) {
      for (let rotation = 0; rotation < kinds.length; rotation += 1) {
        const rotated = kinds.map((_, i) => kinds[(i + rotation) % kinds.length] as TemplateKind);
        const placed = place(subset, rotated);
        if (!hasConflict(placed)) {
          return { split, sessions: withRest(placed), capped, tooClose: false };
        }
      }
    }
  }

  // Aucune combinaison ne respecte 48 h : on garde ce qui peut l'être.
  const [first] = candidates as readonly [(typeof candidates)[number]];
  const [subset] = subsets as [DayIndex[]];
  const kept: Placed[] = [];
  for (const [i, dayIndex] of subset.entries()) {
    const session: Placed = { dayIndex, kind: first.kinds[i] as TemplateKind };
    if (!kept.some((other) => sessionsConflict(other, session))) kept.push(session);
  }
  return { split: first.split, sessions: withRest(kept), capped, tooClose: true };
}
