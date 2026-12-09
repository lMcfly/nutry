import type { Recipe } from '../recipe';
import { normalizeText } from '../shared';
import type { MealPrepNeed } from './reminders.types';

const hasStep = (steps: readonly string[], pattern: RegExp): boolean =>
  steps.some((step) => pattern.test(normalizeText(step)));

const findIngredient = (recipe: Recipe, pattern: RegExp): string | undefined =>
  recipe.ingredients.find((ingredient) => pattern.test(normalizeText(ingredient.name)))?.name;

/**
 * Ce qu'un plat demande la veille au soir, d'après ses étapes : trempage, marinade, étape
 * « la veille » ou décongélation (étape qui parle de décongeler : des petits pois surgelés
 * cuisent sans attendre, ils n'en demandent pas). Un seul besoin par plat, le plus
 * contraignant d'abord. `undefined` : rien à anticiper.
 */
export function mealPrepNeed(recipe: Recipe): MealPrepNeed | undefined {
  const { steps } = recipe;
  const overnight = steps.filter((step) => /\bla veille\b/.test(normalizeText(step)));
  if (overnight.length > 0) {
    if (overnight.some((step) => /\btremper?\b/.test(normalizeText(step)))) {
      const ingredient = findIngredient(recipe, /\bsecs?\b/);
      return ingredient ? { kind: 'soak', ingredient } : { kind: 'soak' };
    }
    if (overnight.some((step) => /\bmariner\b/.test(normalizeText(step)))) {
      return { kind: 'marinate' };
    }
    return { kind: 'overnight' };
  }
  if (hasStep(steps, /\bdecongel/)) {
    const ingredient = findIngredient(recipe, /\b(surgel|congel)/);
    return ingredient ? { kind: 'thaw', ingredient } : { kind: 'thaw' };
  }
  return undefined;
}
