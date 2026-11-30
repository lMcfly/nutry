/**
 * Dernier repas regardé dans le menu : au retour de la fiche recette, la Semaine rouvre sur ce
 * repas (et non sur celui d'aujourd'hui), pour que la photo revienne à sa place. Mémoire
 * volatile (rien n'est écrit sur l'appareil) ; valable pour la même semaine et le même jour.
 */
interface Remembered {
  readonly mealId: string;
  readonly weekStart: string;
  readonly today: string;
}

let remembered: Remembered | undefined;

export function rememberMeal(mealId: string, weekStart: string, today: string): void {
  remembered = { mealId, weekStart, today };
}

export function recallMeal(weekStart: string, today: string): string | undefined {
  return remembered?.weekStart === weekStart && remembered.today === today
    ? remembered.mealId
    : undefined;
}

/** Oublie le repas mémorisé (tests). */
export function forgetMeal(): void {
  remembered = undefined;
}
