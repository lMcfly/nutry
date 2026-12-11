import { useCallback, useEffect, useState } from 'react';
import type {
  ExpressCard,
  ProgramCard,
  ProgramsView as ProgramsData,
  SessionRef,
} from '@application/usecases';
import { TRAINING_ANSWERS } from '@domain/training';
import type { ProgramId } from '@domain/training';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import {
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  HeartIcon,
  InfoIcon,
  LockIcon,
  PlayIcon,
  ShieldIcon,
} from '../../components/icons';
import { Notice } from '../../components/Notice';
import { ScrollArea } from '../../components/ScrollArea';
import { Sheet } from '../../components/Sheet';
import { Toggle } from '../../components/Toggle';
import { useToast } from '../../components/Toast';
import { useAsync } from '../../hooks/useAsync';
import { EQUIPMENT_FAMILY_LABELS, plural } from '../../i18n/labels';
import { ExerciseThumb } from './ExerciseThumb';
import type { BodyId } from './figure/body';
import styles from './ProgramsView.module.css';

interface ProgramsViewProps {
  readonly body: BodyId;
  /** Ouvre une séance (après les garde-fous à lire s'il y en a). */
  readonly onLaunch: (ref: SessionRef) => void;
  /** Le programme suivi a changé : « Ma semaine » se régénère. */
  readonly onProgramChanged: () => void;
  /** Fiche à ouvrir d'emblée (bandeau de « Ma semaine »). */
  readonly openProgram?: ProgramId | undefined;
}

const levelLabel = (card: ProgramCard | ExpressCard) =>
  TRAINING_ANSWERS.level['program' in card ? card.program.level : card.session.level].label;

const equipmentLabel = (families: readonly (keyof typeof EQUIPMENT_FAMILY_LABELS)[]) =>
  families.map((family) => EQUIPMENT_FAMILY_LABELS[family]).join(', ');

/** « environ 25 min » ou « 25 à 35 min ». */
const minutesText = ({ min, max }: { readonly min: number; readonly max: number }) =>
  min === max ? `environ ${min} min` : `${min} à ${max} min`;

/**
 * Espace « Programmes » de l'onglet Sport : les séances express en haut (un toucher pour lancer),
 * puis les programmes guidés de 4 à 6 semaines. Ce que les garde-fous écartent est grisé, avec
 * la raison ; la fiche d'un programme montre ses semaines et le bouton « Commencer ».
 */
export function ProgramsView({ body, onLaunch, onProgramChanged, openProgram }: ProgramsViewProps) {
  const { getPrograms, startExpressSession } = useDependencies();
  const toast = useToast();
  const load = useCallback(() => getPrograms(), [getPrograms]);
  const { state, reload } = useAsync(load);
  const [open, setOpen] = useState<ProgramId | undefined>(openProgram);
  const [lockedExpress, setLockedExpress] = useState<ExpressCard | undefined>();
  const [launching, setLaunching] = useState(false);

  useEffect(() => {
    if (openProgram) setOpen(openProgram);
  }, [openProgram]);

  const data: ProgramsData | undefined =
    state.status === 'ready' && state.data.status === 'ready' ? state.data : undefined;

  const launch = async (card: ExpressCard) => {
    if (card.availability.status === 'locked') {
      setLockedExpress(card);
      return;
    }
    setLaunching(true);
    try {
      const result = await startExpressSession(card.session.id);
      if (result.status === 'saved') {
        onLaunch(result.ref);
        return;
      }
      if ('message' in result) toast.show(result.message, 'error');
    } catch {
      toast.show('Oups, la séance n’a pas pu se lancer. Réessaie dans un instant.', 'error');
    } finally {
      setLaunching(false);
    }
  };

  if (state.status === 'loading') {
    return (
      <p role="status" className={styles.status}>
        Je prépare les programmes…
      </p>
    );
  }
  if (!data) {
    return (
      <Notice
        tone="info"
        emoji={<InfoIcon size={20} />}
        title="Les programmes font une petite pause"
        action={
          <Button small variant="secondary" onClick={reload}>
            Réessayer
          </Button>
        }
      >
        {state.status === 'ready' && 'message' in state.data
          ? state.data.message
          : 'Les programmes n’ont pas pu se charger. Réessaie dans un instant.'}
      </Notice>
    );
  }

  const current = data.programs.find((card) => card.program.id === open);

  return (
    <div className={styles.view}>
      <section className={styles.express} aria-labelledby="express-title">
        <h2 id="express-title" className={styles.heading}>
          Séances express <span className={styles.headingHint}>· un toucher pour lancer</span>
        </h2>
        <ScrollArea axis="x" label="Liste des séances express" className={styles.expressScroll}>
          <ul className={styles.expressList}>
            {data.express.map((card) => {
              const locked = card.availability.status === 'locked';
              return (
                <li key={card.session.id}>
                  <button
                    type="button"
                    className={styles.expressCard}
                    data-locked={locked || undefined}
                    disabled={launching}
                    aria-label={
                      locked
                        ? `${card.session.title}, ${card.session.minutes} min : pas pour toi en ce moment, voir pourquoi`
                        : `Lancer « ${card.session.title} », ${card.session.minutes} min, ${equipmentLabel(card.session.equipment).toLowerCase()} : ${card.session.description}`
                    }
                    onClick={() => {
                      void launch(card);
                    }}
                  >
                    {card.cover && (
                      <ExerciseThumb
                        exercise={card.cover}
                        body={body}
                        className={styles.expressThumb}
                      />
                    )}
                    <span className={styles.expressTitle}>{card.session.title}</span>
                    <span className={styles.expressMeta}>
                      {locked ? <LockIcon size={14} /> : <PlayIcon size={14} />}
                      {card.session.minutes} min · {levelLabel(card)}
                    </span>
                    <span className={styles.expressDesc}>{card.session.description}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      </section>

      <section className={styles.programs} aria-labelledby="programs-title">
        <h2 id="programs-title" className={styles.heading}>
          Programmes guidés
        </h2>
        <ScrollArea label="Liste des programmes guidés" className={styles.programsScroll}>
          <ul className={styles.programList}>
            {data.programs.map((card) => {
              const locked = card.availability.status === 'locked';
              const status = card.active
                ? `En cours · Semaine ${data.current?.week ?? 1} sur ${card.weeks}`
                : card.completed
                  ? 'Déjà terminé, bravo'
                  : undefined;
              return (
                <li key={card.program.id}>
                  <button
                    type="button"
                    className={styles.programCard}
                    data-locked={locked || undefined}
                    data-active={card.active || undefined}
                    aria-label={`${card.program.title} : ${plural(card.weeks, 'semaine')}, ${plural(card.program.sessionsPerWeek, 'séance')} par semaine${
                      status ? `, ${status}` : ''
                    }${locked ? ', pas pour toi en ce moment' : ''}. Voir la fiche`}
                    onClick={() => {
                      setOpen(card.program.id);
                    }}
                  >
                    {card.cover && (
                      <ExerciseThumb
                        exercise={card.cover}
                        body={body}
                        className={styles.programThumb}
                      />
                    )}
                    <span className={styles.programText}>
                      <span className={styles.programTitle}>{card.program.title}</span>
                      <span className={styles.programMeta}>
                        {plural(card.weeks, 'semaine')} · {card.program.sessionsPerWeek} séances par
                        semaine
                      </span>
                      <span className={styles.programMeta}>
                        {levelLabel(card)} · {equipmentLabel(card.program.equipment)}
                      </span>
                      {status && (
                        <span className={styles.programStatus}>
                          <CheckCircleIcon size={14} /> {status}
                        </span>
                      )}
                      {card.availability.status === 'locked' && (
                        <span className={styles.programLock}>
                          <LockIcon size={14} /> {card.availability.message}
                        </span>
                      )}
                      {card.program.gentle && !locked && !status && (
                        <span className={styles.programGentle}>
                          <HeartIcon size={14} /> Tout en douceur
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      </section>

      <ProgramSheet
        card={current}
        currentTitle={data.current?.title}
        currentWeek={data.current?.week}
        body={body}
        onClose={() => {
          setOpen(undefined);
        }}
        onChanged={() => {
          setOpen(undefined);
          reload();
          onProgramChanged();
        }}
      />

      <Sheet
        open={lockedExpress !== undefined}
        variant="dialog"
        title={lockedExpress?.session.title ?? 'Séance express'}
        onClose={() => {
          setLockedExpress(undefined);
        }}
      >
        {lockedExpress?.availability.status === 'locked' && (
          <Notice tone="accent" emoji={<ShieldIcon size={20} />}>
            {lockedExpress.availability.message}
          </Notice>
        )}
      </Sheet>
    </div>
  );
}

interface ProgramSheetProps {
  readonly card: ProgramCard | undefined;
  /** Programme déjà suivi (remplacé si on en commence un autre). */
  readonly currentTitle: string | undefined;
  readonly currentWeek: number | undefined;
  readonly body: BodyId;
  readonly onClose: () => void;
  readonly onChanged: () => void;
}

/** Fiche d'un programme : description, repères, rappel éventuel, semaines, « Commencer ». */
function ProgramSheet({
  card,
  currentTitle,
  currentWeek,
  body,
  onClose,
  onChanged,
}: ProgramSheetProps) {
  const { startProgram, endProgram } = useDependencies();
  const toast = useToast();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const id = card?.program.id;
  useEffect(() => {
    setConfirmed(false);
  }, [id]);

  const run = async (task: () => Promise<{ status: string; message?: string }>, ok: string) => {
    setBusy(true);
    try {
      const result = await task();
      if (result.status === 'started' || result.status === 'ended') {
        toast.show(ok, 'success');
        onChanged();
        return;
      }
      toast.show(result.message ?? 'Ça n’a pas fonctionné. Réessaie dans un instant.', 'error');
    } catch {
      toast.show('Oups, ça n’a pas fonctionné. Réessaie dans un instant.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const availability = card?.availability;
  const locked = availability?.status === 'locked';
  const needsConfirm = availability?.status === 'confirm';
  const replaces = currentTitle !== undefined && card?.active !== true;

  return (
    <Sheet
      open={card !== undefined}
      variant="full"
      title={card?.program.title ?? 'Programme'}
      onClose={onClose}
      footer={
        card &&
        (card.active ? (
          <Button
            block
            variant="secondary"
            disabled={busy}
            onClick={() => {
              void run(() => endProgram(), 'Programme quitté : ton planning habituel revient.');
            }}
          >
            Quitter le programme
          </Button>
        ) : (
          <Button
            block
            icon={<PlayIcon size={20} />}
            disabled={busy || locked || (needsConfirm && !confirmed)}
            onClick={() => {
              void run(
                () => startProgram({ id: card.program.id, ...(needsConfirm ? { confirmed } : {}) }),
                `C’est parti : « ${card.program.title} » remplace ton planning de la semaine.`,
              );
            }}
          >
            Commencer
          </Button>
        ))
      }
    >
      {card && (
        <div className={styles.sheet}>
          <div className={styles.sheetHead}>
            {card.cover && (
              <ExerciseThumb exercise={card.cover} body={body} className={styles.sheetThumb} />
            )}
            <p className={styles.sheetDesc}>{card.program.description}</p>
          </div>
          <ul className={styles.facts} aria-label="En bref">
            <li>
              <CalendarIcon size={16} /> {plural(card.weeks, 'semaine')}
            </li>
            <li>{card.program.sessionsPerWeek} séances par semaine</li>
            <li>
              <ClockIcon size={16} /> {minutesText(card.minutes)}
            </li>
            <li>{levelLabel(card)}</li>
            <li>{equipmentLabel(card.program.equipment)}</li>
          </ul>

          {card.program.reminder && (
            <Notice tone="accent" emoji={<ShieldIcon size={20} />} title="Avant de commencer">
              {card.program.reminder}
            </Notice>
          )}
          {availability?.status === 'locked' && (
            <Notice tone="info" emoji={<LockIcon size={20} />} title="Pas pour toi en ce moment">
              {availability.message}
            </Notice>
          )}
          {needsConfirm && (
            <div className={styles.confirm}>
              <p className={styles.confirmText}>{availability.message}</p>
              <Toggle
                label="C’est ma situation, et j’ai eu le feu vert"
                checked={confirmed}
                onChange={setConfirmed}
              />
            </div>
          )}
          {replaces && !locked && (
            <p className={styles.replaces}>
              Il remplacera « {currentTitle} », que tu suis en ce moment.
            </p>
          )}

          <section aria-labelledby="program-weeks" className={styles.weeksSection}>
            <h3 id="program-weeks" className={styles.sub}>
              Semaine après semaine
            </h3>
            <ol className={styles.weeks}>
              {card.preview.map((week) => (
                <li
                  key={week.week}
                  className={styles.week}
                  aria-current={card.active && currentWeek === week.week ? 'step' : undefined}
                >
                  <p className={styles.weekHead}>
                    <span className={styles.weekNumber}>Semaine {week.week}</span>
                    <span className={styles.weekDose}>
                      {week.sets} × {week.reps[0]}–{week.reps[1]}
                    </span>
                  </p>
                  <p className={styles.weekFocus}>{week.focus}</p>
                  {week.week === 1 && (
                    <ul className={styles.sessions}>
                      {week.sessions.map((session) => (
                        <li key={session.title}>
                          <span className={styles.sessionTitle}>{session.title}</span>
                          <span className={styles.sessionList}>
                            {session.exercises.map((exercise) => exercise.name).join(', ')}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </Sheet>
  );
}
