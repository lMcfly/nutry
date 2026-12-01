import { useCallback, useEffect, useRef } from 'react';
import { EQUIPMENT_FAMILIES } from '@domain/training';
import type { EquipmentFamily } from '@domain/training';
import { CheckIcon } from '../../components/icons';
import { EQUIPMENT_FAMILY_HINTS, EQUIPMENT_FAMILY_LABELS } from '../../i18n/labels';
import { toggleFamily } from './libraryFormat';
import styles from './FamilyChips.module.css';

interface FamilyChipsProps {
  /** Nom du groupe de puces, lu par les lecteurs d'écran. */
  readonly label: string;
  readonly selected: readonly EquipmentFamily[];
  readonly onChange: (families: EquipmentFamily[]) => void;
  /**
   * `filter` : puces indépendantes (aucune = tout) ; `available` : le matériel que j'ai, où
   * « Sans matériel » veut dire « rien d'autre » (exclusive, jamais vide).
   */
  readonly mode: 'filter' | 'available';
  /** Une ligne qui défile (bandeau) ou des puces qui passent à la ligne. */
  readonly layout?: 'row' | 'wrap';
  /** Montrer sous chaque puce ce qu'elle recouvre. */
  readonly hints?: boolean;
  readonly disabled?: boolean;
  readonly className?: string | undefined;
}

/**
 * Puces de matériel : vrais boutons bascule (`aria-pressed`), mêmes libellés partout
 * (bibliothèque, « Créer ma séance », « Ma semaine », onboarding, réglages).
 */
export function FamilyChips({
  label,
  selected,
  onChange,
  mode,
  layout = 'wrap',
  hints = false,
  disabled = false,
  className,
}: FamilyChipsProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Bandeau trop étroit : fondu aux bords où il reste des puces (attributs lus par la CSS).
  const updateFades = useCallback(() => {
    const row = ref.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    row.toggleAttribute('data-fade-start', row.scrollLeft > 1);
    row.toggleAttribute('data-fade-end', row.scrollLeft < max - 1);
  }, []);
  useEffect(() => {
    if (layout !== 'row') return undefined;
    updateFades();
    window.addEventListener('resize', updateFades);
    return () => {
      window.removeEventListener('resize', updateFades);
    };
  }, [layout, updateFades]);
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      onScroll={layout === 'row' ? updateFades : undefined}
      className={[styles.chips, styles[layout], className ?? ''].filter(Boolean).join(' ')}
    >
      {EQUIPMENT_FAMILIES.map((family) => {
        const on = selected.includes(family);
        return (
          <button
            key={family}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            className={`${styles.chip} ${hints ? styles.withHint : ''}`}
            onClick={() => {
              onChange(toggleFamily(selected, family, mode));
            }}
          >
            <span className={styles.label}>
              {on && <CheckIcon size={16} />}
              {EQUIPMENT_FAMILY_LABELS[family]}
            </span>
            {hints && <span className={styles.hint}>{EQUIPMENT_FAMILY_HINTS[family]}</span>}
          </button>
        );
      })}
    </div>
  );
}
