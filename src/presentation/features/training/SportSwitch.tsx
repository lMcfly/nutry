import { Link } from 'react-router-dom';
import styles from './SportSwitch.module.css';

export type SportView = 'exercices' | 'programmes' | 'semaine';

const SPORT_VIEWS: readonly SportView[] = ['exercices', 'programmes', 'semaine'];

/** Adresse de chaque espace du Sport (même onglet, paramètre `vue`). */
const SPORT_VIEW_PATHS: Readonly<Record<SportView, string>> = {
  exercices: '/sport?vue=exercices',
  programmes: '/sport?vue=programmes',
  semaine: '/sport?vue=semaine',
};

const SPORT_VIEW_LABELS: Readonly<Record<SportView, string>> = {
  exercices: 'Exercices',
  programmes: 'Programmes',
  semaine: 'Ma semaine',
};

/**
 * Sélecteur « Exercices · Programmes · Ma semaine » de l'onglet Sport, comme « Menu · Courses »
 * côté Nourriture : trois liens, l'actif porte `aria-current="page"`.
 */
export function SportSwitch({ current }: { readonly current: SportView }) {
  return (
    <nav className={styles.switch} aria-label="Sport">
      <ul className={styles.list}>
        {SPORT_VIEWS.map((view) => (
          <li key={view}>
            <Link
              to={SPORT_VIEW_PATHS[view]}
              replace
              className={styles.item}
              aria-current={current === view ? 'page' : undefined}
            >
              {SPORT_VIEW_LABELS[view]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
