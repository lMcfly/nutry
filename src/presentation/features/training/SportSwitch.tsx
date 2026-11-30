import { Link } from 'react-router-dom';
import styles from './SportSwitch.module.css';

export type SportView = 'exercices' | 'semaine';

/** Adresse de chaque espace du Sport (même onglet, paramètre `vue`). */
const SPORT_VIEW_PATHS: Readonly<Record<SportView, string>> = {
  exercices: '/sport?vue=exercices',
  semaine: '/sport?vue=semaine',
};

/**
 * Sélecteur « Exercices · Ma semaine » de l'onglet Sport, comme « Menu · Courses » côté
 * Nourriture : deux liens, l'actif porte `aria-current="page"`.
 */
export function SportSwitch({ current }: { readonly current: SportView }) {
  return (
    <nav className={styles.switch} aria-label="Sport">
      <ul className={styles.list}>
        {(['exercices', 'semaine'] as const).map((view) => (
          <li key={view}>
            <Link
              to={SPORT_VIEW_PATHS[view]}
              replace
              className={styles.item}
              aria-current={current === view ? 'page' : undefined}
            >
              {view === 'exercices' ? 'Exercices' : 'Ma semaine'}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
