/**
 * Mises en forme de la bibliothèque (présentation) : matériel lisible, recherche sans accents.
 */
import { EQUIPMENT_FAMILIES } from '@domain/training';
import type { EquipmentFamily, Exercise } from '@domain/training';
import { EQUIPMENT_LABELS } from '../../i18n/labels';

/** « Haltères, banc » ; absent pour le poids du corps (le tapis ne compte pas). */
export function equipmentText(exercise: Pick<Exercise, 'equipment'>): string | undefined {
  const items = exercise.equipment.filter((item) => item !== 'tapis');
  if (items.length === 0) return undefined;
  const text = items.map((item) => EQUIPMENT_LABELS[item].toLowerCase()).join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Texte comparable : minuscules, sans accents ni ponctuation. */
export function searchable(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Chaque mot cherché apparaît dans le nom. */
export function matchesQuery(name: string, query: string): boolean {
  const words = searchable(query).split(' ').filter(Boolean);
  const target = searchable(name);
  return words.every((word) => target.includes(word));
}

/** Nouvelle sélection après un toucher, selon le mode. */
export function toggleFamily(
  selected: readonly EquipmentFamily[],
  family: EquipmentFamily,
  mode: 'filter' | 'available',
): EquipmentFamily[] {
  const on = selected.includes(family);
  const next = on ? selected.filter((f) => f !== family) : [...selected, family];
  const ordered = EQUIPMENT_FAMILIES.filter((f) => next.includes(f));
  if (mode === 'filter') return ordered;
  if (family === 'sans-materiel') return ['sans-materiel'];
  const others = ordered.filter((f) => f !== 'sans-materiel');
  return others.length > 0 ? others : ['sans-materiel'];
}
