import { useEffect, useState } from 'react';
import type { CustomSessionPreview, SessionRef } from '@application/usecases';
import { CUSTOM_SESSION_RULES, LIBRARY_GROUPS, SESSION_DURATIONS } from '@domain/training';
import type {
  CustomSessionSpec,
  EquipmentFamily,
  Exercise,
  LibraryGroup,
  SessionDuration,
} from '@domain/training';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { RadioGroup } from '../../components/Choice';
import {
  ArrowLeftIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  CloseIcon,
  InfoIcon,
  PlayIcon,
  PlusIcon,
} from '../../components/icons';
import { Notice } from '../../components/Notice';
import { ScrollArea } from '../../components/ScrollArea';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { EQUIPMENT_FAMILY_LABELS, LIBRARY_GROUP_LABELS, plural } from '../../i18n/labels';
import { ExerciseList } from './ExerciseList';
import { FamilyChips } from './FamilyChips';
import type { BodyId } from './figure/body';
import { setsText } from './format';
import styles from './CreateSessionSheet.module.css';

interface CreateSessionSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** Groupes cochés à l'ouverture (le muscle regardé dans la bibliothèque). */
  readonly initialGroups: readonly LibraryGroup[];
  readonly initialFamilies: readonly EquipmentFamily[];
  readonly initialMinutes: SessionDuration;
  readonly body: BodyId;
  /** Lancer la séance tout de suite (après les garde-fous à lire, s'il y en a). */
  readonly onLaunch: (ref: SessionRef) => void;
  /** La séance est ajoutée à aujourd'hui, dans « Ma semaine ». */
  readonly onAdded: (ref: SessionRef) => void;
  readonly onTuto: (exercise: Exercise, origin: Element | null) => void;
}

type Ready = Extract<CustomSessionPreview, { status: 'ready' }>;

/**
 * « Créer ma séance » en trois touchers : 1 à 3 groupes, le matériel (puces), la durée, puis
 * « Créer ma séance ». L'aperçu permet de retirer ou d'ajouter un exercice avant de lancer la
 * séance ou de la garder pour plus tard. La séance vient du domaine (garde-fous, 48 h, douleurs).
 */
export function CreateSessionSheet({
  open,
  onClose,
  initialGroups,
  initialFamilies,
  initialMinutes,
  body,
  onLaunch,
  onAdded,
  onTuto,
}: CreateSessionSheetProps) {
  const { previewCustomSession, saveCustomSession } = useDependencies();
  const toast = useToast();
  const [groups, setGroups] = useState<readonly LibraryGroup[]>(initialGroups);
  const [families, setFamilies] = useState<readonly EquipmentFamily[]>(initialFamilies);
  const [minutes, setMinutes] = useState<SessionDuration>(initialMinutes);
  const [exerciseIds, setExerciseIds] = useState<readonly string[] | undefined>();
  const [preview, setPreview] = useState<Ready | undefined>();
  const [problem, setProblem] = useState<string | undefined>();
  const [adding, setAdding] = useState(false);
  const [gearOpen, setGearOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  // À chaque ouverture : on repart du muscle regardé, du matériel et de la durée proposés.
  useEffect(() => {
    if (!open) return;
    setGroups(initialGroups);
    setFamilies(initialFamilies);
    setMinutes(initialMinutes);
    setExerciseIds(undefined);
    setPreview(undefined);
    setProblem(undefined);
    setAdding(false);
    setGearOpen(false);
  }, [open, initialGroups, initialFamilies, initialMinutes]);

  const spec = (ids: readonly string[] | undefined): CustomSessionSpec => ({
    groups,
    families,
    minutes,
    ...(ids === undefined ? {} : { exerciseIds: ids }),
  });

  const compose = async (ids: readonly string[] | undefined) => {
    setBusy(true);
    try {
      const result = await previewCustomSession(spec(ids));
      if (result.status === 'ready') {
        setPreview(result);
        setExerciseIds(ids);
        setProblem(undefined);
        return;
      }
      if (result.status === 'empty' || result.status === 'invalid' || result.status === 'failed') {
        setProblem(result.message);
        return;
      }
      setProblem('Le Sport n’est pas encore activé.');
    } catch {
      setProblem('Oups, la séance n’a pas pu se préparer. Réessaie.');
    } finally {
      setBusy(false);
    }
  };

  const save = async (launch: boolean) => {
    if (!preview) return;
    setBusy(true);
    try {
      const ids = preview.session.main.map((item) => item.exerciseId);
      const result = await saveCustomSession(spec(exerciseIds ?? ids));
      if (result.status === 'saved') {
        if (launch) onLaunch(result.ref);
        else {
          toast.show('C’est ajouté à ta semaine, pour aujourd’hui.', 'success');
          onAdded(result.ref);
        }
        return;
      }
      toast.show('message' in result ? result.message : 'Le Sport n’est pas activé.', 'error');
    } catch {
      toast.show('Oups, la séance n’a pas pu être enregistrée. Réessaie.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const toggleGroup = (group: LibraryGroup) => {
    setProblem(undefined);
    setGroups((current) =>
      current.includes(group) ? current.filter((g) => g !== group) : [...current, group],
    );
  };

  const currentIds = preview?.session.main.map((item) => item.exerciseId) ?? [];
  const full = groups.length >= CUSTOM_SESSION_RULES.maxGroups;

  const footer = preview ? (
    <div className={styles.footer}>
      <Button
        block
        icon={<PlayIcon size={20} />}
        disabled={busy}
        onClick={() => {
          void save(true);
        }}
      >
        Lancer la séance
      </Button>
      <Button
        variant="ghost"
        icon={<CalendarIcon size={18} />}
        disabled={busy}
        onClick={() => {
          void save(false);
        }}
      >
        Ajouter à ma semaine
      </Button>
    </div>
  ) : (
    <Button
      block
      disabled={groups.length === 0 || busy}
      aria-busy={busy}
      onClick={() => {
        void compose(undefined);
      }}
    >
      Créer ma séance
    </Button>
  );

  return (
    <Sheet
      open={open}
      variant="full"
      title={preview ? preview.session.title : 'Créer ma séance'}
      description={
        preview
          ? `Environ ${preview.session.estimatedMinutes} min · ${plural(preview.session.main.length, 'exercice')}`
          : 'Choisis 1 à 3 muscles et ta durée.'
      }
      onClose={onClose}
      footer={footer}
    >
      {preview ? (
        <div className={styles.preview}>
          <button
            type="button"
            className={styles.back}
            onClick={() => {
              setPreview(undefined);
              setAdding(false);
            }}
          >
            <ArrowLeftIcon size={18} /> Modifier mes choix
          </button>
          {preview.notices.map((text) => (
            <Notice key={text} tone="info" emoji={<InfoIcon size={20} />}>
              {text}
            </Notice>
          ))}
          <ScrollArea label="Exercices de la séance" className={styles.scroll}>
            <ExerciseList
              label="Exercices de la séance"
              body={body}
              onOpen={onTuto}
              items={preview.session.main.map((item) => {
                const exercise = preview.exercises[item.exerciseId] as Exercise;
                return {
                  key: item.slotId,
                  exercise,
                  meta: setsText(item.prescription, item.unilateral),
                  action: (
                    <button
                      type="button"
                      className={styles.iconButton}
                      aria-label={`Retirer ${exercise.name}`}
                      disabled={busy || preview.session.main.length <= 1}
                      onClick={() => {
                        void compose(currentIds.filter((id) => id !== item.exerciseId));
                      }}
                    >
                      <CloseIcon size={18} />
                    </button>
                  ),
                };
              })}
            />
            {adding ? (
              <div className={styles.addable}>
                <p className={styles.subtitle}>Ajouter un exercice</p>
                {preview.addable.length === 0 ? (
                  <p className={styles.muted}>Plus rien d’adapté à ajouter pour ces muscles.</p>
                ) : (
                  <ExerciseList
                    label="Exercices à ajouter"
                    body={body}
                    onOpen={onTuto}
                    items={preview.addable.slice(0, 12).map((exercise) => ({
                      key: exercise.id,
                      exercise,
                      action: (
                        <button
                          type="button"
                          className={styles.iconButton}
                          aria-label={`Ajouter ${exercise.name}`}
                          disabled={busy || currentIds.length >= CUSTOM_SESSION_RULES.maxExercises}
                          onClick={() => {
                            void compose([...currentIds, exercise.id]);
                            setAdding(false);
                          }}
                        >
                          <PlusIcon size={18} />
                        </button>
                      ),
                    }))}
                  />
                )}
              </div>
            ) : (
              <Button
                variant="ghost"
                icon={<PlusIcon size={18} />}
                className={styles.add}
                onClick={() => {
                  setAdding(true);
                }}
              >
                Ajouter un exercice
              </Button>
            )}
          </ScrollArea>
        </div>
      ) : (
        <div className={styles.choices}>
          <fieldset className={styles.fieldset}>
            <legend className={styles.legend}>Muscles</legend>
            <div className={styles.groups}>
              {LIBRARY_GROUPS.map((group) => {
                const on = groups.includes(group);
                return (
                  <button
                    key={group}
                    type="button"
                    aria-pressed={on}
                    disabled={!on && full}
                    className={styles.group}
                    onClick={() => {
                      toggleGroup(group);
                    }}
                  >
                    {on && <CheckIcon size={16} />}
                    {LIBRARY_GROUP_LABELS[group]}
                  </button>
                );
              })}
            </div>
          </fieldset>
          <RadioGroup
            legend={
              <span className={styles.legendInline}>
                <ClockIcon size={18} /> Durée
              </span>
            }
            layout="segmented"
            options={SESSION_DURATIONS.map((d) => ({ value: String(d), label: `${d} min` }))}
            value={String(minutes)}
            onChange={(value) => {
              setMinutes(Number(value) as SessionDuration);
            }}
          />
          {gearOpen ? (
            <div className={styles.fieldset}>
              <p className={styles.legend}>Mon matériel</p>
              <FamilyChips
                label="Mon matériel"
                mode="available"
                selected={families}
                onChange={(next) => {
                  setProblem(undefined);
                  setFamilies(next);
                }}
              />
            </div>
          ) : (
            <button
              type="button"
              className={styles.gearRow}
              onClick={() => {
                setGearOpen(true);
              }}
            >
              <span className={styles.gearLabel}>Matériel</span>
              <span className={styles.gearValue}>
                {families.map((f) => EQUIPMENT_FAMILY_LABELS[f]).join(', ')}
              </span>
              <span className={styles.gearChange}>Changer</span>
            </button>
          )}
          {problem !== undefined && (
            <p role="alert" className={styles.problem}>
              {problem}
            </p>
          )}
        </div>
      )}
    </Sheet>
  );
}
