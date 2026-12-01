import type { ReactNode } from 'react';
import type { Exercise } from '@domain/training';
import { TRAINING_ANSWERS } from '@domain/training';
import { EQUIPMENT_FAMILY_LABELS } from '../../i18n/labels';
import { equipmentText } from './libraryFormat';
import { ExerciseThumb } from './ExerciseThumb';
import type { BodyId } from './figure/body';
import styles from './ExerciseList.module.css';

export interface ExerciseListItem {
  readonly key: string;
  readonly exercise: Exercise;
  /** Ligne sous le nom (sinon : niveau · matériel). */
  readonly meta?: string;
  /** Faux : déconseillé pour toi (badge). */
  readonly suitable?: boolean;
  /** Action à droite (Retirer, Ajouter…). */
  readonly action?: ReactNode;
}

interface ExerciseListProps {
  readonly label: string;
  readonly items: readonly ExerciseListItem[];
  readonly body: BodyId;
  /** Toucher la ligne : ouvrir le tuto (la vignette sert de départ à la transition). */
  readonly onOpen: (exercise: Exercise, origin: Element | null) => void;
  readonly className?: string | undefined;
}

/** Liste visuelle d'exercices : vignette du mannequin, nom, et une seule ligne d'info. */
export function ExerciseList({ label, items, body, onOpen, className }: ExerciseListProps) {
  return (
    <ul className={[styles.list, className ?? ''].filter(Boolean).join(' ')} aria-label={label}>
      {items.map((item) => {
        const { exercise } = item;
        const meta =
          item.meta ??
          `${TRAINING_ANSWERS.level[exercise.level].label} · ${equipmentText(exercise) ?? EQUIPMENT_FAMILY_LABELS['sans-materiel']}`;
        return (
          <li key={item.key} className={styles.item}>
            <button
              type="button"
              className={styles.open}
              aria-label={`${exercise.name}, ${meta}${item.suitable === false ? ', déconseillé pour toi' : ''} : voir le tuto`}
              onClick={(event) => {
                onOpen(exercise, event.currentTarget.querySelector('[data-thumb]'));
              }}
            >
              <ExerciseThumb exercise={exercise} body={body} className={styles.thumb} />
              <span className={styles.text}>
                <span className={styles.name}>{exercise.name}</span>
                <span className={styles.metaRow}>
                  <span className={styles.meta}>{meta}</span>
                  {item.suitable === false && (
                    <span className={styles.warn}>Déconseillé pour toi</span>
                  )}
                </span>
              </span>
            </button>
            {item.action}
          </li>
        );
      })}
    </ul>
  );
}
