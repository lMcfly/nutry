import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import styles from './TabBar.module.css';

export interface Tab {
  readonly to: string;
  /** Autres routes qui appartiennent à cet onglet (ex. Courses dans Semaine). */
  readonly also?: readonly string[];
  readonly label: string;
  /** Pictogramme au trait (décoratif). */
  readonly icon: ReactNode;
}

interface TabBarProps {
  readonly tabs: readonly Tab[];
}

/** Barre d'onglets en bas (4 onglets au plus, 3 dans l’app). */
export function TabBar({ tabs }: TabBarProps) {
  const { pathname } = useLocation();
  return (
    <nav className={styles.tabbar} aria-label="Navigation principale">
      <ul className={styles.list}>
        {tabs.map((tab) => {
          const active = [tab.to, ...(tab.also ?? [])].some(
            (p) => pathname === p || pathname.startsWith(`${p}/`),
          );
          return (
            <li key={tab.to}>
              <Link
                to={tab.to}
                className={active ? `${styles.tab} ${styles.active}` : styles.tab}
                aria-current={active ? 'page' : undefined}
              >
                <span className={styles.icon}>{tab.icon}</span>
                <span className={styles.label}>{tab.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
