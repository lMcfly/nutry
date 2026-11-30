import type { HomeUnlock } from '@domain/home';
import { plural } from '../../i18n/labels';

/** « à 7 jours de série », « à 3 séances », « au niveau 5 »… (objet à palier). */
export function unlockText(unlock: HomeUnlock): string {
  switch (unlock.kind) {
    case 'serie':
      return `à ${plural(unlock.days, 'jour')} de série`;
    case 'seances':
      return `à ${plural(unlock.count, 'séance')}`;
    case 'recettes':
      return `à ${plural(unlock.count, 'recette goûtée', 'recettes goûtées')}`;
    case 'quiz':
      return `à ${plural(unlock.count, 'bonne réponse', 'bonnes réponses')}`;
    case 'niveau':
      return `au niveau ${unlock.level}`;
  }
}

/** « 12 graines » (nom accessible du solde). */
export const seedsText = (n: number): string => plural(n, 'graine');
