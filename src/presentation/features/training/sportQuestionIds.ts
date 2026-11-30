export type SportQuestionId =
  'frequency' | 'days' | 'equipment' | 'level' | 'style' | 'goal' | 'duration' | 'pregnancyStage';

/**
 * Questions du profil sportif, dans l'ordre ; l'étape de grossesse seulement si elle est posée.
 * L'onboarding (`wizard`) est raccourci : l'objectif (« forme » par défaut) se règle ensuite
 * dans « Mon programme » (`list`).
 */
export function sportQuestionIds(
  askPregnancyStage: boolean,
  variant: 'wizard' | 'list' = 'list',
): SportQuestionId[] {
  return [
    'frequency',
    'days',
    'equipment',
    'level',
    'style',
    ...(variant === 'list' ? (['goal'] as const) : []),
    'duration',
    ...(askPregnancyStage ? (['pregnancyStage'] as const) : []),
  ];
}
