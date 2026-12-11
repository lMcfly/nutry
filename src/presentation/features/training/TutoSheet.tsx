import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import type { ExerciseSheet } from '@application/usecases';
import { TRAINING_ANSWERS } from '@domain/training';
import type { Exercise, ExerciseProgress } from '@domain/training';
import { useDependencies } from '../../app/dependencies';
import { RadioGroup } from '../../components/Choice';
import { CheckIcon, ExternalIcon, ShieldIcon } from '../../components/icons';
import { ScrollArea } from '../../components/ScrollArea';
import { SegmentedTabs } from '../../components/SegmentedTabs';
import { Sheet } from '../../components/Sheet';
import { panelId, tabId } from '../../components/tabIds';
import { useAsync } from '../../hooks/useAsync';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import {
  EQUIPMENT_EMOJIS,
  EQUIPMENT_FAMILY_LABELS,
  EQUIPMENT_LABELS,
  HOUSEHOLD_EMOJIS,
  HOUSEHOLD_LABELS,
  MUSCLE_GROUP_LABELS,
} from '../../i18n/labels';
import type { BodyId } from './figure/body';
import { ExerciseFigure } from './figure/ExerciseFigure';
import { HOUSEHOLD_KINDS, figureOf, householdPropsOf } from './figure/exerciseFigure';
import type { HouseholdKind } from './figure/exerciseFigure';
import type { FigureMode } from './figure/ExerciseFigure';
import { figureMuscles } from './format';
import { equipmentText } from './libraryFormat';
import { ProgressChart } from './ProgressChart';
import styles from './TutoSheet.module.css';

type ShownMode = Extract<FigureMode, 'animated' | 'start' | 'end'>;

const MODES: readonly { value: ShownMode; label: string }[] = [
  { value: 'animated', label: 'Mouvement' },
  { value: 'start', label: 'Départ' },
  { value: 'end', label: 'Arrivée' },
];

type TutoTab = 'consignes' | 'conseils' | 'variantes' | 'progres';

const TUTO_TABS: readonly { readonly id: TutoTab; readonly label: string }[] = [
  { id: 'consignes', label: 'Consignes' },
  { id: 'conseils', label: 'Conseils' },
  { id: 'variantes', label: 'Variantes' },
];
/** Onglet ajouté pour un exercice déjà pratiqué. */
const PROGRESS_TAB = { id: 'progres', label: 'Progrès' } as const;

/** Tablette et ordinateur : deux colonnes, comme la fiche recette. */
const TWO_COLUMNS_QUERY = '(min-width: 768px) and (min-height: 540px)';

interface TutoData {
  readonly sheet: ExerciseSheet | undefined;
  readonly easier: Exercise | undefined;
  readonly harder: Exercise | undefined;
  /** Courbe de l'exercice s'il a déjà été pratiqué. */
  readonly progress: ExerciseProgress | undefined;
}

interface TutoSheetProps {
  /** Exercice affiché ; absent : fiche fermée. */
  readonly exercise: Pick<Exercise, 'id' | 'name'> | undefined;
  readonly body: BodyId;
  readonly onClose: () => void;
}

/** Accessoires du foyer qu'on liste (le matériel du catalogue a déjà sa propre liste). */
const isHousehold = (kind: string): kind is HouseholdKind =>
  (HOUSEHOLD_KINDS as readonly string[]).includes(kind);

/**
 * « Voir le tuto », mis en page comme la fiche recette. Téléphone : le mannequin animé en haut
 * à gauche, le nom et l'essentiel à droite, puis « Consignes · Conseils · Variantes ». Tablette
 * et ordinateur : le grand mannequin (Mouvement, Départ, Arrivée), les muscles et le matériel à
 * gauche ; les consignes à cocher, les conseils et les variantes à droite. Plein écran par-dessus
 * l'écran d'origine : on revient à la séance ou à la liste exactement où on en était.
 */
export function TutoSheet({ exercise, body, onClose }: TutoSheetProps) {
  return (
    <Sheet
      open={exercise !== undefined}
      variant="full"
      cover
      hideTitle
      title={exercise ? `Tuto : ${exercise.name}` : 'Tuto'}
      closeLabel="Fermer le tuto"
      onClose={onClose}
    >
      {exercise !== undefined && (
        <TutoContent exerciseId={exercise.id} name={exercise.name} body={body} />
      )}
    </Sheet>
  );
}

function useChecks() {
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const toggle = (index: number) => {
    setDone((current) => {
      const next = new Set(current);
      if (!next.delete(index)) next.add(index);
      return next;
    });
  };
  return { done, toggle };
}

interface TutoContentProps {
  readonly exerciseId: string;
  readonly name: string;
  readonly body: BodyId;
}

function TutoContent({ exerciseId, name, body }: TutoContentProps) {
  const { getExerciseSheet, getExerciseProgress } = useDependencies();
  const twoColumns = useMediaQuery(TWO_COLUMNS_QUERY);
  const [mode, setMode] = useState<ShownMode>('animated');
  const [tab, setTab] = useState<TutoTab>('consignes');
  const checks = useChecks();
  const load = useCallback(async (): Promise<TutoData> => {
    const sheet = await getExerciseSheet(exerciseId);
    const variant = async (id: string | undefined) =>
      id === undefined ? undefined : (await getExerciseSheet(id))?.exercise;
    const [easier, harder, progress] = await Promise.all([
      variant(sheet?.exercise.easierId),
      variant(sheet?.exercise.harderId),
      getExerciseProgress(exerciseId).catch(() => undefined),
    ]);
    return { sheet, easier, harder, progress };
  }, [getExerciseSheet, getExerciseProgress, exerciseId]);
  const { state } = useAsync(load);

  if (state.status === 'loading') {
    return (
      <p role="status" className={styles.status}>
        J’ouvre la fiche de {name}…
      </p>
    );
  }
  const data = state.status === 'ready' ? state.data : undefined;
  const sheet = data?.sheet;
  if (!sheet) {
    return (
      <p role="alert" className={styles.status}>
        Cette fiche n’a pas pu s’ouvrir. Réessaie dans un instant : ta séance, elle, continue.
      </p>
    );
  }
  const { exercise, media, disclaimer } = sheet;
  const home = householdPropsOf(exercise).filter(isHousehold);
  const youtube = media?.links[0];
  const gear = [
    equipmentText(exercise),
    ...home.map((kind) => HOUSEHOLD_LABELS[kind].toLowerCase()),
  ].filter((text): text is string => text !== undefined);
  const gearText =
    gear.length > 0
      ? gear.join(', ').replace(/^./, (c) => c.toUpperCase())
      : EQUIPMENT_FAMILY_LABELS['sans-materiel'];
  const primary = exercise.primaryMuscles.map((m) => MUSCLE_GROUP_LABELS[m]).join(', ');
  const secondary = exercise.secondaryMuscles
    .map((m) => MUSCLE_GROUP_LABELS[m].toLowerCase())
    .join(', ');

  const figure = (size: 'm' | 'l', className: string): ReactNode => (
    <div className={className} data-tuto-figure="">
      <ExerciseFigure
        {...figureOf(exercise)}
        body={body}
        mode={twoColumns ? mode : 'animated'}
        guides
        highlight={figureMuscles(exercise)}
        size={size}
        className={styles.figure}
      />
    </div>
  );

  const facts = (
    <ul className={styles.facts} aria-label="En bref">
      <li>
        {TRAINING_ANSWERS.level[exercise.level].label} · {gearText}
      </li>
      <li>
        <span className={styles.primaryMuscles}>{primary}</span>
        {secondary && <span> · aussi {secondary}</span>}
      </li>
    </ul>
  );

  const steps = (
    <ol className={styles.steps} aria-label="Consignes">
      {exercise.instructions.map((step, index) => (
        <li key={step}>
          <label className={styles.step} data-done={checks.done.has(index)}>
            <input
              type="checkbox"
              className="visually-hidden"
              checked={checks.done.has(index)}
              aria-label={`Consigne ${index + 1} faite`}
              onChange={() => {
                checks.toggle(index);
              }}
            />
            <span className={styles.num} aria-hidden="true">
              {checks.done.has(index) ? <CheckIcon size={16} /> : index + 1}
            </span>
            <span className={styles.stepText}>{step}</span>
          </label>
        </li>
      ))}
    </ol>
  );

  const tips = (
    <>
      {exercise.tips.length > 0 && (
        <ul className={styles.tips} aria-label="Conseils de sécurité">
          {exercise.tips.map((tip) => (
            <li key={tip}>
              <ShieldIcon size={18} />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      )}
      {youtube && (
        <a
          className={styles.youtube}
          href={youtube.url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Voir une vidéo : chercher sur YouTube (site externe, nouvel onglet)"
        >
          <ExternalIcon size={20} />
          Voir une vidéo
          <span className={styles.external}>YouTube, site externe</span>
        </a>
      )}
    </>
  );

  const hasVariants = data.easier !== undefined || data.harder !== undefined;
  const variants = (
    <>
      {hasVariants ? (
        <dl className={styles.variants}>
          {data.easier && (
            <div>
              <dt>Plus facile</dt>
              <dd>{data.easier.name}</dd>
            </div>
          )}
          {data.harder && (
            <div>
              <dt>Plus difficile</dt>
              <dd>{data.harder.name}</dd>
            </div>
          )}
        </dl>
      ) : (
        <p className={styles.muted}>Pas encore de variante pour cet exercice.</p>
      )}
      {media?.videos.map((video) => (
        <figure key={video.src} className={styles.video}>
          <video src={video.src} poster={video.poster} controls muted playsInline preload="none" />
          <figcaption>
            Vidéo : {video.author} ·{' '}
            <a href={video.licenseUrl} target="_blank" rel="noopener noreferrer">
              {video.license}
            </a>
          </figcaption>
        </figure>
      ))}
    </>
  );

  const credit = (
    <p className={styles.credit}>Fiche et dessin : Nutry · licence MIT. {disclaimer}</p>
  );

  if (twoColumns) {
    return (
      <div className={`${styles.tuto} ${styles.wide}`}>
        <div className={styles.columns}>
          <ScrollArea label="Mannequin, muscles et matériel" className={styles.leftScroll}>
            <div className={styles.left}>
              {figure('l', styles.hero ?? '')}
              <RadioGroup
                legend="Montrer"
                hideLegend
                layout="segmented"
                options={MODES}
                value={mode}
                onChange={setMode}
              />
              <p className={styles.name} aria-hidden="true">
                {exercise.name}
              </p>
              {facts}
              <section aria-labelledby="tuto-muscles" className={styles.block}>
                <h3 id="tuto-muscles" className={styles.sub}>
                  Muscles
                </h3>
                <ul className={styles.chips} aria-label="Muscles principaux">
                  {exercise.primaryMuscles.map((m) => (
                    <li key={m} className={`${styles.chip} ${styles.primaryChip}`}>
                      {MUSCLE_GROUP_LABELS[m]}
                    </li>
                  ))}
                  {exercise.secondaryMuscles.map((m) => (
                    <li key={m} className={styles.chip}>
                      {MUSCLE_GROUP_LABELS[m]}
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="tuto-materiel" className={styles.block}>
                <h3 id="tuto-materiel" className={styles.sub}>
                  Matériel
                </h3>
                {exercise.equipment.length === 0 && home.length === 0 ? (
                  <p>Aucun : le poids du corps suffit.</p>
                ) : (
                  <ul className={styles.chips}>
                    {exercise.equipment.map((e) => (
                      <li key={e} className={styles.chip}>
                        <span aria-hidden="true">{EQUIPMENT_EMOJIS[e]}</span> {EQUIPMENT_LABELS[e]}
                      </li>
                    ))}
                    {home.map((kind) => (
                      <li key={kind} className={styles.chip}>
                        <span aria-hidden="true">{HOUSEHOLD_EMOJIS[kind]}</span>{' '}
                        {HOUSEHOLD_LABELS[kind]}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </ScrollArea>
          <section aria-labelledby="tuto-consignes" className={styles.right}>
            <ScrollArea label="Consignes, conseils et variantes" className={styles.scroll}>
              <div className={styles.rightInner}>
                <h3 id="tuto-consignes" className={styles.rightTitle}>
                  Consignes
                </h3>
                {steps}
                <h3 className={styles.sub}>Conseils</h3>
                {tips}
                <h3 className={styles.sub}>Variantes</h3>
                {variants}
                {data.progress && (
                  <>
                    <h3 className={styles.sub}>Ma progression</h3>
                    <ProgressChart curve={data.progress} name={exercise.name} />
                  </>
                )}
                {credit}
              </div>
            </ScrollArea>
          </section>
        </div>
      </div>
    );
  }

  const tabs = data.progress ? [...TUTO_TABS, PROGRESS_TAB] : TUTO_TABS;
  return (
    <div className={styles.tuto}>
      <div className={styles.head}>
        {figure('m', styles.thumb ?? '')}
        <div className={styles.headText}>
          <p className={styles.name} aria-hidden="true">
            {exercise.name}
          </p>
          {facts}
        </div>
      </div>

      <SegmentedTabs
        idPrefix="tuto"
        label="Sections du tuto"
        tabs={tabs}
        value={tab}
        onChange={setTab}
      />

      <div
        role="tabpanel"
        id={panelId('tuto', tab)}
        aria-labelledby={tabId('tuto', tab)}
        className={styles.panel}
      >
        <ScrollArea
          label={tabs.find((t) => t.id === tab)?.label ?? 'Tuto'}
          className={styles.scroll}
        >
          <div className={styles.panelInner}>
            {tab === 'consignes' && steps}
            {tab === 'conseils' && (
              <>
                {tips}
                {credit}
              </>
            )}
            {tab === 'variantes' && variants}
            {tab === 'progres' && data.progress && (
              <ProgressChart curve={data.progress} name={exercise.name} />
            )}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
