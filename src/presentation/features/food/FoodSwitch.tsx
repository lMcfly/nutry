import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDependencies } from '../../app/dependencies';
import styles from './FoodSwitch.module.css';

export type FoodView = 'menu' | 'courses';

interface FoodSwitchProps {
  readonly current: FoodView;
  /** Articles restant à acheter (la page Courses le connaît en direct ; sinon on le charge). */
  readonly remaining?: number | undefined;
}

/** Nombre d'articles restant à acheter, relu à l'ouverture de la page (vide si inconnu). */
function useRemainingItems(skip: boolean): number | undefined {
  const { getShoppingList } = useDependencies();
  const [count, setCount] = useState<number | undefined>();
  useEffect(() => {
    if (skip) return undefined;
    let active = true;
    getShoppingList().then(
      (result) => {
        if (!active || result.status !== 'ready') return;
        setCount(
          result.list.sections.reduce((n, s) => n + s.items.filter((i) => !i.checked).length, 0),
        );
      },
      () => undefined,
    );
    return () => {
      active = false;
    };
  }, [getShoppingList, skip]);
  return count;
}

/**
 * Sélecteur « Menu · Courses » de l'onglet Semaine : deux liens (les routes /semaine et /courses
 * restent des adresses valides), l'actif porte `aria-current="page"`. Le nombre d'articles
 * restants est toujours visible à côté de « Courses ».
 */
export function FoodSwitch({ current, remaining }: FoodSwitchProps) {
  const loaded = useRemainingItems(remaining !== undefined);
  const count = remaining ?? loaded;
  return (
    <nav className={styles.switch} aria-label="Nourriture">
      <ul className={styles.list}>
        <li>
          <Link
            to="/semaine"
            replace
            className={styles.item}
            aria-current={current === 'menu' ? 'page' : undefined}
          >
            Menu
          </Link>
        </li>
        <li>
          <Link
            to="/courses"
            replace
            className={styles.item}
            aria-current={current === 'courses' ? 'page' : undefined}
            aria-label={
              count === undefined
                ? 'Courses'
                : count === 0
                  ? 'Courses, tout est acheté'
                  : `Courses, ${count} à acheter`
            }
          >
            Courses
            {count !== undefined && count > 0 && (
              <span className={styles.badge} aria-hidden="true">
                {count}
              </span>
            )}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
