import { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type {
  CompanionView,
  ExerciseBody,
  SessionRef,
  TrainingWeekResult,
  TrainingWeekView,
} from '@application/usecases';
import { DEFAULT_LOOK } from '@domain/companion';
import type { DayIndex } from '@domain/mealplan';
import type { Sex } from '@domain/profile';
import { daysBetween } from '@domain/shared';
import { PROGRAM_IDS, TRAINING_DISCLAIMER, TRAINING_INVITATION } from '@domain/training';
import type {
  CycleInfo,
  EquipmentFamily,
  Exercise,
  MuscleGroup,
  PlannedSession,
  ProgramId,
} from '@domain/training';
import { useDependencies } from '../app/dependencies';
import { Button, ButtonLink } from '../components/Button';
import { DayStrip } from '../components/DayStrip';
import {
  BookIcon,
  BulbIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  DumbbellIcon,
  HeartIcon,
  InfoIcon,
  MoreIcon,
  PlayIcon,
  SettingsIcon,
  TargetIcon,
} from '../components/icons';
import { ListGroup, ListRow } from '../components/ListRow';
import { Notice } from '../components/Notice';
import { Page } from '../components/Page';
import { RoundIconButton } from '../components/RoundIconButton';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { Sheet } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { Nutry } from '../features/companion/Nutry';
import { useCompanion } from '../features/companion/useCompanion';
import { ExerciseThumb } from '../features/training/ExerciseThumb';
import { FamilyChips } from '../features/training/FamilyChips';
import { LibraryView } from '../features/training/LibraryView';
import { ProgramsView } from '../features/training/ProgramsView';
import { SportSwitch } from '../features/training/SportSwitch';
import type { SportView } from '../features/training/SportSwitch';
import type { BodyId } from '../features/training/figure/body';
import { bodyFor, setsText, weekDates } from '../features/training/format';
import { HistorySheet } from '../features/training/HistorySheet';
import { TutoSheet } from '../features/training/TutoSheet';
import { ReminderBanner } from '../features/reminders/ReminderBanner';
import { SportSettingsSheet } from '../features/training/SportSettingsSheet';
import { useAsync } from '../hooks/useAsync';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useTutoTransition } from '../transitions/exerciseTransition';
import {
  DAY_LABELS,
  DAY_SHORT_LABELS,
  EQUIPMENT_FAMILY_LABELS,
  MUSCLE_GROUP_LABELS,
  formatDayLong,
  formatDayOfMonth,
  frenchPunctuation,
  plural,
} from '../i18n/labels';
import styles from './SportPage.module.css';

interface SportData {
  readonly week: TrainingWeekResult;
  readonly sex: Sex | undefined;
  readonly chosenBody: ExerciseBody | undefined;
}

/** Grand écran : la séance du jour et la semaine côte à côte. */
const WIDE_QUERY = '(min-width: 1000px) and (min-height: 540px)';
const TABLET_QUERY = '(min-width: 768px) and (min-height: 540px)';

/** Sous-titre de la semaine : où on en est dans le cycle, la semaine légère dite avec douceur. */
function cycleText(cycle: CycleInfo): string {
  if (cycle.deload) {
    return cycle.deloadReason === 'reprise'
      ? 'Semaine de reprise, en douceur'
      : 'Semaine allégée, pour bien récupérer';
  }
  return `Semaine ${cycle.weekInBlock} sur ${cycle.blockLength}`;
}

/** Vrai si une séance (pas encore faite) est prévue aujourd'hui. */
function hasSessionToday(week: TrainingWeekView): boolean {
  return week.plan.sessions.some(
    (s) => s.date === week.today && week.logs[s.id]?.status !== 'terminee',
  );
}

/**
 * Onglet Sport, menu principal à deux espaces : « Exercices » (la bibliothèque, par défaut) et
 * « Ma semaine » (le programme, ouvert d'office quand une séance est prévue aujourd'hui).
 */
export function SportPage() {
  const { getTrainingWeek, getProfile, exerciseBody, acknowledgeTrainingSafety } =
    useDependencies();
  const toast = useToast();
  const [params] = useSearchParams();
  const asked = params.get('vue');
  const askedProgram = params.get('programme');
  const programToOpen = (PROGRAM_IDS as readonly string[]).includes(askedProgram ?? '')
    ? (askedProgram as ProgramId)
    : undefined;
  const load = useCallback(async (): Promise<SportData> => {
    const [week, profile] = await Promise.all([
      getTrainingWeek(),
      getProfile().catch(() => undefined),
    ]);
    return { week, sex: profile?.profile.sex, chosenBody: exerciseBody() };
  }, [getTrainingWeek, getProfile, exerciseBody]);
  const { state, reload } = useAsync(load);
  const [menuOpen, setMenuOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [gearOpen, setGearOpen] = useState(false);
  const navigate = useNavigate();

  const [safetyFor, setSafetyFor] = useState<SessionRef | undefined>();
  const [acknowledging, setAcknowledging] = useState(false);

  const data = state.status === 'ready' ? state.data : undefined;
  const week = data?.week;
  const ready = week?.status === 'ready' ? week : undefined;
  const view: SportView =
    asked === 'exercices' || asked === 'semaine' || asked === 'programmes'
      ? asked
      : ready && hasSessionToday(ready)
        ? 'semaine'
        : 'exercices';
  const body = bodyFor(data?.sex, data?.chosenBody);

  /** Ouvre une séance, après les garde-fous à lire (« J'ai compris ») s'il y en a. */
  const openSession = (ref: SessionRef) => {
    if (ready?.needsAcknowledgement) {
      setSafetyFor(ref);
      return;
    }
    void navigate(`/sport/seance/${ref.weekStart}/${ref.sessionId}`);
  };

  const acknowledge = async () => {
    const target = safetyFor;
    setAcknowledging(true);
    try {
      const result = await acknowledgeTrainingSafety();
      if (result.status === 'failed') {
        toast.show(result.message, 'error');
        return;
      }
      setSafetyFor(undefined);
      reload();
      if (target) void navigate(`/sport/seance/${target.weekStart}/${target.sessionId}`);
    } finally {
      setAcknowledging(false);
    }
  };
  const protectiveMessages = ready?.safety.messages.filter((m) => m.suggestProfessional) ?? [];

  return (
    <Page
      title="Sport"
      subtitle={
        ready && view === 'semaine' ? (
          ready.program && !ready.program.finished ? (
            <Link
              to={`/sport?vue=programmes&programme=${ready.program.id}`}
              className={styles.programBanner}
              data-testid="program-banner"
            >
              Programme : {ready.program.title} · Semaine {ready.program.week} sur{' '}
              {ready.program.weeks}
            </Link>
          ) : (
            cycleText(ready.plan.cycle)
          )
        ) : undefined
      }
      actions={
        ready && (
          <RoundIconButton
            icon={<MoreIcon />}
            label="Plus d’options"
            onClick={() => {
              setMenuOpen(true);
            }}
          />
        )
      }
    >
      {state.status === 'loading' && (
        <div className={styles.loading} aria-hidden="true" data-testid="sport-skeleton">
          <div className={styles.skeletonStrip} />
          <div className={styles.skeletonCard} />
        </div>
      )}
      {state.status === 'loading' && (
        <p role="status" className="visually-hidden">
          Je prépare ta semaine d’entraînement…
        </p>
      )}
      {(state.status === 'error' || week?.status === 'failed') && (
        <Notice
          tone="info"
          emoji={<InfoIcon size={20} />}
          title="Le Sport fait une petite pause"
          action={
            <Button small variant="secondary" onClick={reload}>
              Réessayer
            </Button>
          }
        >
          {week?.status === 'failed'
            ? week.message
            : 'Le Sport n’a pas pu se charger. Tes données sont intactes : réessaie dans un instant.'}
        </Notice>
      )}
      {week?.status === 'inactive' && <Invitation onLater={() => void navigate('/semaine')} />}
      {ready && <SportSwitch current={view} />}
      {ready && <ReminderBanner tab="sport" />}
      {ready && view === 'exercices' && (
        <LibraryView
          body={body}
          onLaunch={openSession}
          onAdded={() => {
            void navigate('/sport?vue=semaine', { replace: true });
            reload();
          }}
        />
      )}
      {ready && view === 'programmes' && (
        <ProgramsView
          body={body}
          onLaunch={openSession}
          openProgram={programToOpen}
          onProgramChanged={() => {
            void navigate('/sport?vue=semaine', { replace: true });
            reload();
          }}
        />
      )}
      {ready && view === 'semaine' && (
        <SportWeek
          week={ready}
          body={body}
          onHistory={() => {
            setHistoryOpen(true);
          }}
          onOpen={openSession}
          onProgramEnded={reload}
        />
      )}

      <Sheet
        open={safetyFor !== undefined}
        variant="dialog"
        title="Avant de commencer"
        description="Quelques repères pour bouger en sécurité."
        onClose={() => {
          setSafetyFor(undefined);
        }}
        footer={
          <Button
            block
            disabled={acknowledging}
            onClick={() => {
              void acknowledge();
            }}
          >
            J’ai compris
          </Button>
        }
      >
        <div className={styles.notes}>
          {(protectiveMessages.length > 0
            ? protectiveMessages
            : (ready?.safety.messages ?? [])
          ).map((m) => (
            <Notice key={m.code} tone="accent" emoji={<HeartIcon size={20} />}>
              {m.text}
            </Notice>
          ))}
          <p className={styles.sheetNote}>{ready?.disclaimer}</p>
        </div>
      </Sheet>

      <Sheet
        open={menuOpen}
        title="Mon sport"
        onClose={() => {
          setMenuOpen(false);
        }}
      >
        <ListGroup label="Options du Sport">
          <ListRow
            icon={<SettingsIcon />}
            title="Mon programme"
            hint="jours, style, matériel, durée"
            onClick={() => {
              setMenuOpen(false);
              setSettingsOpen(true);
            }}
          />
          <ListRow
            icon={<DumbbellIcon />}
            title="Mon matériel"
            hint={ready?.families.map((f) => EQUIPMENT_FAMILY_LABELS[f]).join(', ')}
            onClick={() => {
              setMenuOpen(false);
              setGearOpen(true);
            }}
          />
          <ListRow
            icon={<CalendarIcon />}
            title="Mes séances"
            hint="historique et progression"
            onClick={() => {
              setMenuOpen(false);
              setHistoryOpen(true);
            }}
          />
          <ListRow
            icon={<TargetIcon />}
            title="Programmes"
            hint={
              ready?.program ? `en cours : ${ready.program.title}` : 'guidés, de 4 à 6 semaines'
            }
            onClick={() => {
              setMenuOpen(false);
              void navigate('/sport?vue=programmes');
            }}
          />
          <ListRow icon={<BookIcon />} title="Crédits exercices" to="/credits-exercices" />
        </ListGroup>
      </Sheet>
      <SportSettingsSheet
        open={settingsOpen}
        onClose={() => {
          setSettingsOpen(false);
        }}
        onSaved={reload}
      />
      {ready && (
        <GearSheet
          open={gearOpen}
          families={ready.families}
          onClose={() => {
            setGearOpen(false);
          }}
          onChanged={reload}
        />
      )}
      <HistorySheet
        open={historyOpen}
        onClose={() => {
          setHistoryOpen(false);
        }}
      />
    </Page>
  );
}

interface GearSheetProps {
  readonly open: boolean;
  readonly families: readonly EquipmentFamily[];
  readonly onClose: () => void;
  /** Le matériel a changé : la semaine se régénère. */
  readonly onChanged: () => void;
}

/** « Mon matériel » : un toucher sur une puce, et le programme s'adapte tout de suite. */
function GearSheet({ open, families: initial, onClose, onChanged }: GearSheetProps) {
  const { setTrainingEquipment } = useDependencies();
  const toast = useToast();
  const [families, setFamilies] = useState<readonly EquipmentFamily[]>(initial);
  const [saving, setSaving] = useState(false);

  const change = async (next: EquipmentFamily[]) => {
    const previous = families;
    setFamilies(next);
    setSaving(true);
    try {
      const result = await setTrainingEquipment(next);
      if (result.status === 'active') {
        toast.show('Matériel noté : ton programme s’adapte.', 'success');
        onChanged();
        return;
      }
      setFamilies(previous);
      toast.show(
        'message' in result ? result.message : 'Le matériel n’a pas pu être changé.',
        'error',
      );
    } catch {
      setFamilies(previous);
      toast.show('Oups, ça n’a pas fonctionné. Réessaie.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      open={open}
      title="Mon matériel"
      description="Ton programme s’adapte dès que tu touches une puce."
      onClose={onClose}
    >
      <FamilyChips
        label="Mon matériel"
        mode="available"
        hints
        selected={families}
        disabled={saving}
        onChange={(next) => {
          void change(next);
        }}
      />
    </Sheet>
  );
}

/** Premier passage : Nutry propose (jamais n'impose) une semaine d'entraînement. */
function Invitation({ onLater }: { readonly onLater: () => void }) {
  const { companion } = useCompanion();
  return (
    <section className={styles.invitation} aria-labelledby="invitation-title">
      <div className={styles.invitationNutry}>
        <Nutry look={companion?.look ?? DEFAULT_LOOK} mood="joyeux" size="l" />
      </div>
      <div className={styles.invitationBubble}>
        <h2 id="invitation-title" className={styles.invitationTitle}>
          {frenchPunctuation(TRAINING_INVITATION.title)}
        </h2>
        <p>{TRAINING_INVITATION.body}</p>
      </div>
      <div className={styles.invitationActions}>
        <ButtonLink to="/sport/bienvenue" className={styles.invitationAccept}>
          {TRAINING_INVITATION.accept}
        </ButtonLink>
        <Button variant="ghost" onClick={onLater}>
          {TRAINING_INVITATION.decline}
        </Button>
      </div>
      <p className={styles.disclaimer} role="note">
        {TRAINING_DISCLAIMER}
      </p>
    </section>
  );
}

interface SportWeekProps {
  readonly week: TrainingWeekView;
  readonly body: BodyId;
  readonly onHistory: () => void;
  readonly onOpen: (ref: SessionRef) => void;
  /** Le programme terminé a été clos (célébration) : la semaine se régénère. */
  readonly onProgramEnded: () => void;
}

function SportWeek({ week, body, onHistory, onOpen, onProgramEnded }: SportWeekProps) {
  const { companion } = useCompanion();
  const wide = useMediaQuery(WIDE_QUERY);
  const tablet = useMediaQuery(TABLET_QUERY);
  const dates = useMemo(() => weekDates(week.plan.weekStart), [week.plan.weekStart]);
  const todayIndex = Math.min(6, Math.max(0, daysBetween(week.plan.weekStart, week.today)));
  const [selected, setSelected] = useState<number>(todayIndex);
  const [notesOpen, setNotesOpen] = useState(false);
  const [pick, setPick] = useState<string | undefined>();

  const sessionsOn = (day: number) => week.plan.sessions.filter((s) => s.dayIndex === day);
  const sessionOn = (day: number) => sessionsOn(day)[0];
  const daySessions = sessionsOn(selected);
  const session = daySessions.find((s) => s.id === pick) ?? daySessions[0];
  const date = dates[selected] ?? week.today;
  const isToday = date === week.today;
  const nextSession = week.plan.sessions.find(
    (s) => s.dayIndex > selected && week.logs[s.id]?.status !== 'terminee',
  );

  const open = (target: PlannedSession) => {
    onOpen({ weekStart: week.plan.weekStart, sessionId: target.id });
  };

  const tallPhone = useMediaQuery('(min-height: 701px)');
  // Trois ou quatre vignettes : grille 2 × 2, ou une rangée de trois sur un téléphone bas.
  const previewCount = wide || tablet || tallPhone ? 4 : 3;
  const tuto = useTutoTransition<Exercise>();

  return (
    <div className={styles.layout}>
      <DayStrip
        idPrefix="sport-jour"
        className={styles.days}
        label="Jours de la semaine d’entraînement"
        value={String(selected)}
        onChange={(id) => {
          setSelected(Number(id));
          setPick(undefined);
        }}
        days={dates.map((d, i) => {
          const s = sessionOn(i);
          const done =
            sessionsOn(i).length > 0 &&
            sessionsOn(i).every((x) => week.logs[x.id]?.status === 'terminee');
          return {
            id: String(i),
            weekday: DAY_SHORT_LABELS[i as DayIndex],
            dayOfMonth: formatDayOfMonth(d),
            ariaLabel: `${formatDayLong(d)}${d === week.today ? ', aujourd’hui' : ''}${
              s ? (done ? ', séance faite' : `, ${s.title}`) : ', repos'
            }`,
            isToday: d === week.today,
            mark: s ? (done ? ('fait' as const) : ('seance' as const)) : undefined,
          };
        })}
      />

      <div className={styles.main}>
        {daySessions.length > 1 && session && (
          <SegmentedTabs
            label="Séances du jour"
            idPrefix="seance-du-jour"
            variant="chips"
            controlsPanel={false}
            value={session.id}
            onChange={setPick}
            tabs={daySessions.map((s) => ({ id: s.id, label: s.title }))}
          />
        )}
        {session ? (
          <SessionCard
            session={session}
            week={week}
            body={body}
            dayLabel={`${DAY_LABELS[selected as DayIndex]} ${formatDayOfMonth(date)}`}
            isToday={isToday}
            previewCount={previewCount}
            onOpen={open}
            onTuto={tuto.open}
          />
        ) : (
          <RestCard
            companion={companion}
            dayLabel={`${DAY_LABELS[selected as DayIndex]} ${formatDayOfMonth(date)}`}
            isToday={isToday}
            next={nextSession}
            onNext={(s) => {
              setSelected(s.dayIndex);
            }}
          />
        )}

        <aside className={styles.summary} aria-label="Ma semaine d’entraînement">
          {wide && companion && (
            <div className={styles.summaryNutry}>
              <Nutry look={companion.look} mood={companion.mood} size="m" />
            </div>
          )}
          {wide && (
            <ul className={styles.weekList} aria-label="Séances de la semaine">
              {week.plan.sessions.map((s) => {
                const done = week.logs[s.id]?.status === 'terminee';
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      className={`${styles.weekRow} ${s.dayIndex === selected ? styles.weekRowOn : ''}`}
                      aria-label={`${DAY_LABELS[s.dayIndex]} : ${s.title}${done ? ', faite' : ''}`}
                      onClick={() => {
                        setSelected(s.dayIndex);
                      }}
                    >
                      <span className={styles.weekDay}>{DAY_SHORT_LABELS[s.dayIndex]}</span>
                      <span className={styles.weekTitle}>{s.title}</span>
                      {done && <CheckCircleIcon size={18} />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <div className={styles.progress}>
            <span className={styles.dots} aria-hidden="true">
              {week.plan.sessions.map((s) => (
                <span
                  key={s.id}
                  className={week.logs[s.id]?.status === 'terminee' ? styles.dotDone : styles.dot}
                />
              ))}
            </span>
            <span className={styles.progressText}>
              {week.doneSessions} {week.doneSessions > 1 ? 'séances' : 'séance'} sur{' '}
              {week.plannedSessions}
            </span>
          </div>
          <div className={styles.summaryActions}>
            {week.plan.notices.length > 0 && (
              <Button
                variant="ghost"
                small
                icon={<BulbIcon size={18} />}
                onClick={() => {
                  setNotesOpen(true);
                }}
              >
                Bon à savoir
              </Button>
            )}
            <Button variant="ghost" small icon={<CalendarIcon size={18} />} onClick={onHistory}>
              Mes séances
            </Button>
          </div>
        </aside>
      </div>

      <p className={styles.disclaimer} role="note">
        {week.disclaimer}
      </p>

      <TutoSheet exercise={tuto.current} body={body} onClose={tuto.close} />
      {week.program?.finished && (
        <ProgramDone program={week.program} companion={companion} onEnded={onProgramEnded} />
      )}
      <Sheet
        open={notesOpen}
        variant="dialog"
        title="Bon à savoir"
        onClose={() => {
          setNotesOpen(false);
        }}
      >
        <div className={styles.notes}>
          {week.plan.notices.map((n) => (
            <Notice key={n.code} tone="info" emoji={<BulbIcon size={20} />}>
              {n.message}
            </Notice>
          ))}
        </div>
      </Sheet>
    </div>
  );
}

interface SessionCardProps {
  readonly session: PlannedSession;
  readonly week: TrainingWeekView;
  readonly body: BodyId;
  readonly dayLabel: string;
  readonly isToday: boolean;
  readonly previewCount: number;
  readonly onOpen: (session: PlannedSession) => void;
  /** Toucher une vignette : son tuto (la vignette voyage jusqu'à la fiche). */
  readonly onTuto: (exercise: Exercise, origin: Element | null) => void;
}

/** Groupes du jour : ceux sollicités fortement, sinon ceux des exercices (séance douce). */
function musclesOf(session: PlannedSession, week: TrainingWeekView): MuscleGroup[] {
  if (session.heavyGroups.length > 0) return [...session.heavyGroups];
  const groups = new Set<MuscleGroup>();
  for (const item of session.main) {
    for (const m of week.exercises[item.exerciseId]?.primaryMuscles ?? []) groups.add(m);
  }
  return [...groups];
}

function SessionCard({
  session,
  week,
  body,
  dayLabel,
  isToday,
  previewCount,
  onOpen,
  onTuto,
}: SessionCardProps) {
  const [detailOpen, setDetailOpen] = useState(false);
  const log = week.logs[session.id];
  const done = log?.status === 'terminee';
  const started = log !== undefined && !done;
  const muscles = musclesOf(session, week);
  // Une case de moins quand il en reste : la dernière dit « +N ».
  const shown = session.main.slice(
    0,
    session.main.length > previewCount ? previewCount - 1 : previewCount,
  );
  const more = session.main.length - shown.length;
  const exerciseOf = (slotId: string, plannedId: string) =>
    week.exercises[log?.exercises.find((e) => e.slotId === slotId)?.exerciseId ?? plannedId];

  return (
    <section
      className={`${styles.card} ${isToday ? styles.today : ''}`}
      aria-labelledby="seance-titre"
      data-testid="sport-session"
    >
      <div className={styles.cardText}>
        <div className={styles.cardHead}>
          <p className={styles.eyebrow}>
            {isToday ? 'Aujourd’hui' : dayLabel}
            {session.kind === 'douce'
              ? ' · séance douce'
              : session.kind === 'perso'
                ? ' · ma séance'
                : session.kind === 'express'
                  ? ' · séance express'
                  : ''}
          </p>
          {done && (
            <span className={styles.badgeDone}>
              <CheckCircleIcon size={16} /> Faite
            </span>
          )}
          {started && <span className={styles.badge}>En cours</span>}
        </div>
        <h2 id="seance-titre" className={styles.title}>
          {session.title}
        </h2>
        <p className={styles.meta}>
          <ClockIcon size={16} />
          <span>
            environ {session.estimatedMinutes} min · {plural(session.main.length, 'exercice')}
          </span>
        </p>
        <Button
          variant="ghost"
          small
          className={styles.detail}
          onClick={() => {
            setDetailOpen(true);
          }}
        >
          Voir le détail
        </Button>
        <Button
          className={styles.start}
          variant={done ? 'secondary' : 'primary'}
          icon={done ? <CheckCircleIcon size={22} /> : <PlayIcon size={22} />}
          onClick={() => {
            onOpen(session);
          }}
        >
          {done ? 'Revoir la séance' : started ? 'Reprendre la séance' : 'Commencer la séance'}
        </Button>
      </div>

      <ul className={styles.preview} aria-label="Aperçu des exercices" data-count={shown.length}>
        {shown.map((item) => {
          const exercise = exerciseOf(item.slotId, item.exerciseId);
          if (!exercise) return null;
          return (
            <li key={item.slotId} className={styles.previewItem}>
              <button
                type="button"
                className={styles.previewButton}
                aria-label={`${exercise.name} : voir le tuto`}
                onClick={(event) => {
                  onTuto(exercise, event.currentTarget.querySelector('[data-thumb]'));
                }}
              >
                <ExerciseThumb exercise={exercise} body={body} className={styles.previewThumb} />
                <span className={styles.previewName} aria-hidden="true">
                  {exercise.name}
                </span>
              </button>
            </li>
          );
        })}
        {more > 0 && (
          <li className={styles.previewMore}>
            <button
              type="button"
              className={styles.previewMoreButton}
              aria-label={`Et ${plural(more, 'autre exercice')} de plus, dans le programme`}
              onClick={() => {
                setDetailOpen(true);
              }}
            >
              +{more}
            </button>
          </li>
        )}
      </ul>

      <Sheet
        open={detailOpen}
        title={session.title}
        description={`Environ ${session.estimatedMinutes} min · ${plural(session.main.length, 'exercice')}`}
        onClose={() => {
          setDetailOpen(false);
        }}
      >
        <div className={styles.detailBody}>
          {muscles.length > 0 && (
            <ul className={styles.muscles} aria-label="Muscles travaillés">
              {muscles.map((m) => (
                <li key={m}>{MUSCLE_GROUP_LABELS[m]}</li>
              ))}
            </ul>
          )}
          <ol className={styles.programList} aria-label="Au programme">
            {session.warmup.length > 0 && (
              <li className={styles.programPhase}>
                <span>Échauffement</span>
                <span>{plural(session.warmup.length, 'mouvement')}</span>
              </li>
            )}
            {session.main.map((item) => (
              <li key={item.slotId}>
                <span className={styles.programName}>
                  {exerciseOf(item.slotId, item.exerciseId)?.name ?? 'Exercice'}
                </span>
                <span className={styles.programSets}>
                  {setsText(item.prescription, item.unilateral)}
                </span>
              </li>
            ))}
            {session.cooldown.length > 0 && (
              <li className={styles.programPhase}>
                <span>Retour au calme</span>
                <span>{plural(session.cooldown.length, 'mouvement')}</span>
              </li>
            )}
          </ol>
        </div>
      </Sheet>
    </section>
  );
}

interface RestCardProps {
  readonly companion: CompanionView | undefined;
  readonly dayLabel: string;
  readonly isToday: boolean;
  readonly next: PlannedSession | undefined;
  readonly onNext: (session: PlannedSession) => void;
}

/** Jour sans séance : le repos fait partie du programme, Nutry fait la sieste. */
function RestCard({ companion, dayLabel, isToday, next, onNext }: RestCardProps) {
  return (
    <section className={`${styles.card} ${styles.rest}`} aria-labelledby="repos-titre">
      <div className={styles.restNutry}>
        <Nutry look={companion?.look ?? DEFAULT_LOOK} mood="sieste" size="l" />
      </div>
      <div className={styles.restText}>
        <p className={styles.eyebrow}>{isToday ? 'Aujourd’hui' : dayLabel}</p>
        <h2 id="repos-titre" className={styles.title}>
          Jour de repos
        </h2>
        <p className={styles.restBody}>
          Récupérer fait partie du programme. Une petite marche ou quelques étirements si l’envie te
          prend, sinon rien du tout.
        </p>
        {next && (
          <Button
            variant="ghost"
            icon={<DumbbellIcon size={20} />}
            onClick={() => {
              onNext(next);
            }}
          >
            Prochaine séance : {DAY_LABELS[next.dayIndex].toLowerCase()}
          </Button>
        )}
      </div>
    </section>
  );
}

interface ProgramDoneProps {
  readonly program: NonNullable<TrainingWeekView['program']>;
  readonly companion: CompanionView | undefined;
  readonly onEnded: () => void;
}

/** Fin d'un programme : Nutry fait la fête, puis propose le programme suivant. */
function ProgramDone({ program, companion, onEnded }: ProgramDoneProps) {
  const { endProgram, startProgram } = useDependencies();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(true);
  const [busy, setBusy] = useState(false);

  const finish = async (next: boolean) => {
    setBusy(true);
    try {
      const ended = await endProgram();
      if (ended.status !== 'ended') {
        if ('message' in ended) toast.show(ended.message, 'error');
        return;
      }
      if (next) {
        const started = await startProgram({ id: program.next.id });
        if (started.status === 'started') {
          toast.show(`C’est parti pour « ${program.next.title} ».`, 'success');
        } else {
          // Programme suivant à confirmer ou grisé : sa fiche dit pourquoi.
          void navigate(`/sport?vue=programmes&programme=${program.next.id}`);
        }
      }
      setOpen(false);
      onEnded();
    } catch {
      toast.show('Oups, ça n’a pas fonctionné. Réessaie dans un instant.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      variant="dialog"
      title="Programme terminé !"
      description={`Tu as mené « ${program.title} » jusqu’au bout. Bravo, Nutry est fier de toi.`}
      onClose={() => {
        setOpen(false);
      }}
      footer={
        <div className={styles.doneActions}>
          <Button
            block
            disabled={busy}
            onClick={() => {
              void finish(true);
            }}
          >
            Commencer « {program.next.title} »
          </Button>
          <Button
            block
            variant="ghost"
            disabled={busy}
            onClick={() => {
              void finish(false);
            }}
          >
            Revenir à mon planning
          </Button>
        </div>
      }
    >
      <div className={styles.done}>
        <div className={styles.doneNutry}>
          <Nutry look={companion?.look ?? DEFAULT_LOOK} mood="joyeux" size="l" />
        </div>
        <p className={styles.doneText}>
          {program.weeks} semaines, séance après séance. Et ensuite ? Je te propose «{' '}
          {program.next.title} ».
        </p>
      </div>
    </Sheet>
  );
}
