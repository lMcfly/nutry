import {
  DEFAULT_TRAINING_DAYS,
  PREGNANCY_STAGES,
  PROGRAM_STYLES,
  SESSION_DURATIONS,
  TRAINING_ANSWERS,
  TRAINING_FREQUENCIES,
  TRAINING_GOALS,
  TRAINING_LEVELS,
  TRAINING_QUESTIONS,
  equipmentOfFamilies,
  familiesOfEquipment,
  settingOfFamilies,
} from '@domain/training';
import type {
  PregnancyStage,
  ProgramStyle,
  ProgramStyleAdvice,
  SessionDuration,
  TrainingFrequency,
  TrainingGoal,
  TrainingLevel,
  TrainingProfileInput,
} from '@domain/training';
import { DAY_INDEXES } from '@domain/mealplan';
import type { DayIndex } from '@domain/mealplan';
import { ChipGroup, RadioGroup } from '../../components/Choice';
import {
  DAY_LABELS,
  PREGNANCY_STAGE_EMOJIS,
  SESSION_DURATION_EMOJIS,
  TRAINING_FREQUENCY_EMOJIS,
  TRAINING_GOAL_EMOJIS,
  TRAINING_LEVEL_EMOJIS,
} from '../../i18n/labels';
import { FamilyChips } from './FamilyChips';
import type { SportQuestionId } from './sportQuestionIds';
import styles from './SportQuestions.module.css';

interface SportQuestionProps {
  readonly id: SportQuestionId;
  /** `wizard` : une question par écran (onboarding) ; `list` : feuille de réglages. */
  readonly variant: 'wizard' | 'list';
  readonly draft: TrainingProfileInput;
  readonly onChange: (patch: Partial<TrainingProfileInput>) => void;
  /** Choix au doigt (passage automatique à la question suivante). */
  readonly onPick?: () => void;
  /** Style conseillé et permis selon le niveau (garde-fous du profil). */
  readonly styleAdvice?: Readonly<Record<TrainingLevel, ProgramStyleAdvice>> | undefined;
}

const STYLE_EMOJIS: Readonly<Record<ProgramStyle, string>> = {
  'par-groupe': '🎯',
  'corps-entier': '🧍',
};

/** Une question du profil sportif ; textes et réponses du domain (ADR 0010). */
export function SportQuestion({
  id,
  variant,
  draft,
  onChange,
  onPick,
  styleAdvice,
}: SportQuestionProps) {
  const wizard = variant === 'wizard';
  const q = TRAINING_QUESTIONS[id];
  const legend = q.label;

  switch (id) {
    case 'frequency':
      return (
        <div className={styles.frequency}>
          <RadioGroup
            legend={legend}
            hideLegend={wizard}
            layout="tiles"
            options={TRAINING_FREQUENCIES.map((f) => ({
              value: String(f),
              label: TRAINING_ANSWERS.frequency[f].label,
              emoji: TRAINING_FREQUENCY_EMOJIS[f],
              ...(TRAINING_ANSWERS.frequency[f].description !== undefined
                ? { hint: TRAINING_ANSWERS.frequency[f].description }
                : {}),
            }))}
            value={String(draft.frequency)}
            onChange={(value) => {
              const frequency = Number(value) as TrainingFrequency;
              onChange({ frequency, days: DEFAULT_TRAINING_DAYS[frequency] });
            }}
            onPick={onPick}
          />
        </div>
      );
    case 'days':
      return (
        <div className={styles.days}>
          <ChipGroup
            legend={legend}
            hideLegend={wizard}
            hint={
              wizard
                ? undefined
                : `${draft.days.length} sur ${draft.frequency} : autant de jours que de séances.`
            }
            options={DAY_INDEXES.map((d) => ({ value: String(d), label: DAY_LABELS[d] }))}
            selected={draft.days.map(String)}
            onChange={(selected) => {
              onChange({
                days: selected.map((d) => Number(d) as DayIndex).sort((a, b) => a - b),
              });
            }}
          />
          {wizard && (
            <p className={styles.counter} aria-live="polite">
              {draft.days.length} sur {draft.frequency}
            </p>
          )}
        </div>
      );
    case 'equipment':
      return (
        <div className={styles.setting}>
          {!wizard && <p className={styles.legend}>{legend}</p>}
          <FamilyChips
            label={legend}
            mode="available"
            hints
            selected={familiesOfEquipment(draft.equipment)}
            onChange={(families) => {
              onChange({
                equipment: equipmentOfFamilies(families),
                setting: settingOfFamilies(families),
              });
            }}
          />
          {!wizard && q.hint !== undefined && <p className={styles.counter}>{q.hint}</p>}
        </div>
      );
    case 'style': {
      const advice = styleAdvice?.[draft.level];
      const allowed = advice?.allowed ?? PROGRAM_STYLES;
      return (
        <RadioGroup
          legend={legend}
          hideLegend={wizard}
          hint={advice?.message}
          layout="cards"
          options={PROGRAM_STYLES.filter((style) => allowed.includes(style)).map((style) => ({
            value: style,
            label:
              advice?.recommended === style && allowed.length > 1
                ? `${TRAINING_ANSWERS.style[style].label} (conseillé)`
                : TRAINING_ANSWERS.style[style].label,
            emoji: STYLE_EMOJIS[style],
            ...(TRAINING_ANSWERS.style[style].description !== undefined
              ? { hint: TRAINING_ANSWERS.style[style].description }
              : {}),
          }))}
          value={draft.style}
          onChange={(style: ProgramStyle) => {
            onChange({ style });
          }}
          onPick={onPick}
        />
      );
    }
    case 'level':
      return (
        <RadioGroup
          legend={legend}
          hideLegend={wizard}
          layout="cards"
          options={TRAINING_LEVELS.map((l) => ({
            value: l,
            label: TRAINING_ANSWERS.level[l].label,
            emoji: TRAINING_LEVEL_EMOJIS[l],
            ...(TRAINING_ANSWERS.level[l].description !== undefined
              ? { hint: TRAINING_ANSWERS.level[l].description }
              : {}),
          }))}
          value={draft.level}
          onChange={(level: TrainingLevel) => {
            const advice = styleAdvice?.[level];
            // L'onboarding suit le conseil ; les réglages ne corrigent qu'un style non permis.
            const style =
              advice && (wizard || !advice.allowed.includes(draft.style))
                ? advice.recommended
                : draft.style;
            onChange({ level, style });
          }}
          onPick={onPick}
        />
      );
    case 'goal':
      return (
        <RadioGroup
          legend={legend}
          hideLegend={wizard}
          layout="cards"
          options={TRAINING_GOALS.map((g) => ({
            value: g,
            label: TRAINING_ANSWERS.goal[g].label,
            emoji: TRAINING_GOAL_EMOJIS[g],
            ...(TRAINING_ANSWERS.goal[g].description !== undefined
              ? { hint: TRAINING_ANSWERS.goal[g].description }
              : {}),
          }))}
          value={draft.goal}
          onChange={(goal: TrainingGoal) => {
            onChange({ goal });
          }}
          onPick={onPick}
        />
      );
    case 'duration':
      return (
        <div className={styles.duration}>
          <RadioGroup
            legend={legend}
            hideLegend={wizard}
            layout="tiles"
            options={SESSION_DURATIONS.map((d) => ({
              value: String(d),
              label: TRAINING_ANSWERS.duration[d].label,
              emoji: SESSION_DURATION_EMOJIS[d],
              ...(TRAINING_ANSWERS.duration[d].description !== undefined
                ? { hint: TRAINING_ANSWERS.duration[d].description }
                : {}),
            }))}
            value={String(draft.sessionMinutes)}
            onChange={(value) => {
              onChange({ sessionMinutes: Number(value) as SessionDuration });
            }}
          />
        </div>
      );
    case 'pregnancyStage':
      return (
        <RadioGroup
          legend={legend}
          hideLegend={wizard}
          hint={wizard ? undefined : q.hint}
          layout="cards"
          options={PREGNANCY_STAGES.map((p) => ({
            value: p,
            label: TRAINING_ANSWERS.pregnancyStage[p].label,
            emoji: PREGNANCY_STAGE_EMOJIS[p],
          }))}
          value={draft.pregnancyStage}
          onChange={(pregnancyStage: PregnancyStage) => {
            onChange({ pregnancyStage });
          }}
        />
      );
  }
}
