import type { Profile } from '../profile';
import { TRAINING_SENIOR_AGE, type ProgramStyle, type TrainingLevel } from './training.constants';
import type { TrainingProfile } from './training.types';

/**
 * Style de programme (ADR 0015, complément « bibliothèque et style par groupe ») : par groupe
 * musculaire par défaut ; corps entier recommandé aux profils protégés (débutant, 70 ans et
 * plus, condition de santé, grossesse ou post-partum), qui gardent le choix sauf pendant la
 * grossesse (corps entier seulement). Textes ici (ADR 0010) : ils disent la règle.
 */

export const PROGRAM_STYLE_TEXTS: Readonly<
  Record<ProgramStyle, { readonly label: string; readonly description: string }>
> = {
  'par-groupe': {
    label: 'Par groupe musculaire',
    description: 'Dos, jambes, pecs… un thème par séance.',
  },
  'corps-entier': {
    label: 'Corps entier',
    description: 'Tout le corps à chaque séance.',
  },
};

export type ProgramStyleReason = 'grossesse' | 'protege' | 'debutant';

/** La phrase d'explication affichée sous le choix du style. */
export const PROGRAM_STYLE_REASONS: Readonly<Record<ProgramStyleReason, string>> = {
  grossesse:
    'Pendant la grossesse, je garde le corps entier : des séances plus douces et mieux réparties.',
  protege:
    'Je te conseille le corps entier : chaque muscle travaille un peu à chaque séance, c’est plus doux pour le corps.',
  debutant:
    'Pour débuter, je te conseille le corps entier : tu répètes les mouvements de base plus souvent.',
};

export interface ProgramStyleAdvice {
  /** Style proposé par défaut. */
  readonly recommended: ProgramStyle;
  /** Styles permis par les garde-fous (le recommandé en premier). */
  readonly allowed: readonly ProgramStyle[];
  readonly reason?: ProgramStyleReason;
  /** Phrase d'explication quand le corps entier est recommandé. */
  readonly message?: string;
}

/** Conseil de style pour ce profil et ce niveau (la grossesse ferme le choix, le reste le laisse). */
export function programStyleAdvice(
  profile: Pick<Profile, 'age' | 'sex' | 'pregnantOrBreastfeeding' | 'healthCondition'>,
  level: TrainingLevel,
  pregnancyStage?: TrainingProfile['pregnancyStage'],
): ProgramStyleAdvice {
  const nursing = profile.pregnantOrBreastfeeding && profile.sex !== 'homme';
  const pregnant = nursing && pregnancyStage !== 'post-partum';
  if (pregnant) {
    return {
      recommended: 'corps-entier',
      allowed: ['corps-entier'],
      reason: 'grossesse',
      message: PROGRAM_STYLE_REASONS.grossesse,
    };
  }
  const protectedProfile =
    nursing || profile.healthCondition === true || profile.age >= TRAINING_SENIOR_AGE;
  const reason: ProgramStyleReason | undefined = protectedProfile
    ? 'protege'
    : level === 'debutant'
      ? 'debutant'
      : undefined;
  if (reason === undefined) {
    return { recommended: 'par-groupe', allowed: ['par-groupe', 'corps-entier'] };
  }
  return {
    recommended: 'corps-entier',
    allowed: ['corps-entier', 'par-groupe'],
    reason,
    message: PROGRAM_STYLE_REASONS[reason],
  };
}

/**
 * Style appliqué par le planificateur : celui du profil (absent : corps entier), ramené au
 * corps entier si les garde-fous ne l'autorisent pas (ex. grossesse déclarée après coup).
 */
export function effectiveStyle(profile: Profile, training: TrainingProfile): ProgramStyle {
  const chosen = training.style ?? 'corps-entier';
  return programStyleAdvice(profile, training.level, training.pregnancyStage).allowed.includes(
    chosen,
  )
    ? chosen
    : 'corps-entier';
}
