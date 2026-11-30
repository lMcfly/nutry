import { toUtcDate } from '../shared/date';
import type { IsoDate } from '../shared/shared.types';
import { SECTION_EMOJIS } from './list';
import type { ShoppingItem, ShoppingList } from './shopping.types';
import { formatIngredientText } from './units';

export interface FormatShoppingOptions {
  /** Titre du message (par défaut : « Liste de courses »). */
  readonly title?: string;
  /**
   * Articles déjà cochés : exclus par défaut ; avec `true`, ils restent dans leur rayon, après
   * ceux à acheter, marqués d'un « ✓ ».
   */
  readonly includeChecked?: boolean;
}

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
] as const;

/** « Courses Nutry — semaine du 30 novembre » (le lundi de la semaine du menu). */
export function shoppingShareTitle(weekStart: IsoDate): string {
  const date = toUtcDate(weekStart);
  const day = date.getUTCDate() === 1 ? '1er' : String(date.getUTCDate());
  return `Courses Nutry — semaine du ${day} ${MONTHS[date.getUTCMonth()] ?? ''}`;
}

const itemLine = (item: ShoppingItem): string => {
  const text =
    item.quantity !== undefined && item.unit !== undefined
      ? formatIngredientText(item.name, item.quantity, item.unit)
      : item.name;
  return `${item.checked ? '✓' : '-'} ${text}`;
};

/**
 * Texte de la liste pour le partage par message : un titre, puis chaque rayon (avec son
 * pictogramme) et ses lignes (« - ail : 7 gousses », « - 2 concombres »). Liste vide : un mot
 * neutre ; tout coché : un bravo. Fonction pure : rien n'est envoyé ici.
 */
export function formatShoppingListText(
  list: ShoppingList,
  options: FormatShoppingOptions = {},
): string {
  const includeChecked = options.includeChecked ?? false;
  const blocks: string[] = [options.title ?? 'Liste de courses'];
  for (const section of list.sections) {
    const toBuy = section.items.filter((i) => !i.checked);
    const taken = includeChecked ? section.items.filter((i) => i.checked) : [];
    if (toBuy.length + taken.length === 0) continue;
    const heading = `${SECTION_EMOJIS[section.key]} ${section.label}`;
    blocks.push([heading, ...[...toBuy, ...taken].map(itemLine)].join('\n'));
  }
  if (blocks.length === 1) {
    const empty = list.sections.every((section) => section.items.length === 0);
    blocks.push(empty ? 'Ta liste est vide pour l’instant.' : 'Tout est dans le panier, bravo !');
  }
  return blocks.join('\n\n');
}

export interface ShoppingShareLinks {
  /** `sms:` : ouvre l'app Messages avec le texte prérempli (rien n'est envoyé sans appui). */
  readonly sms: string;
  /** `mailto:` : ouvre la messagerie avec objet et corps préremplis. */
  readonly mailto: string;
}

/** Liens `sms:` et `mailto:` du texte (encodés) ; l'envoi reste un geste de la personne. */
export function shoppingShareLinks(title: string, text: string): ShoppingShareLinks {
  return {
    // « ?& » : accepté par Android (« ?body= ») comme par iOS (« &body= »).
    sms: `sms:?&body=${encodeURIComponent(text)}`,
    mailto: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`,
  };
}
