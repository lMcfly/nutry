import { Link } from 'react-router-dom';
import type { CompanionView, HomeView, MissionView } from '@application/usecases';
import { HOME_TEXTS, ROOM_LABELS, ROOM_UNLOCK_TEXT } from '@domain/home';
import type { SeedSource } from '@domain/home';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { ScrollArea } from '../../components/ScrollArea';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { CheckIcon, LockIcon } from '../../components/icons';
import { formatDateFull, plural, unlockPhrase } from '../../i18n/labels';
import { useCelebrationCheck } from '../companion/Celebration';
import styles from './HomeSheets.module.css';

/** Barre en segments (« 2 sur 3 ») : jamais de pourcentage. */
export function Segments({ value, total }: { readonly value: number; readonly total: number }) {
  const shown = Math.max(1, Math.min(total, 10));
  const filled = total <= 10 ? value : Math.round((value / total) * 10);
  return (
    <span className={styles.segments} aria-hidden="true">
      {Array.from({ length: shown }, (_, i) => (
        <span key={i} className={i < filled ? styles.segmentOn : styles.segment} />
      ))}
    </span>
  );
}

/** Barre de niveau : progression continue, sans pourcentage. */
export function LevelBar({ home }: { readonly home: HomeView }) {
  const ratio = home.levelSpan > 0 ? home.levelInto / home.levelSpan : 1;
  return (
    <span
      className={styles.levelBar}
      role="img"
      aria-label={
        home.levelSpan > 0
          ? `Niveau ${home.level} : encore ${home.levelSpan - home.levelInto} points d’expérience pour le niveau ${home.level + 1}`
          : `Niveau ${home.level}`
      }
    >
      <span className={styles.levelFill} style={{ width: `${Math.round(ratio * 100)}%` }} />
    </span>
  );
}

const SOURCE_LABELS: Readonly<Record<SeedSource, string>> = {
  quiz: 'Répondre au quiz',
  repas: 'Noter un repas',
  'nouvelle-recette': 'Goûter une nouvelle recette',
  courses: 'Cocher un article de courses',
  seance: 'Terminer une séance',
  serie: 'Prolonger ta série',
};

function MissionRow({
  mission,
  onDeclare,
}: {
  readonly mission: MissionView;
  readonly onDeclare: (mission: MissionView) => void;
}) {
  return (
    <li className={styles.mission} data-done={mission.done ? 'oui' : 'non'}>
      <span className={styles.missionEmoji} aria-hidden="true">
        {mission.done ? <CheckIcon size={20} /> : mission.emoji}
      </span>
      <span className={styles.missionText}>
        <span className={styles.missionTitle}>{mission.title}</span>
        <span className={styles.missionMeta}>
          <Segments value={mission.progress} total={mission.target} />
          <span>
            {mission.progress} sur {mission.target}
          </span>
        </span>
      </span>
      {mission.declared && !mission.done ? (
        <Button
          small
          variant="secondary"
          aria-label={`C’est fait : ${mission.title}`}
          onClick={() => {
            onDeclare(mission);
          }}
        >
          C’est fait
        </Button>
      ) : (
        <span
          className={styles.reward}
          aria-label={mission.done ? 'Accomplie' : `${mission.seeds} graines`}
        >
          {mission.done ? 'Bravo' : `+${mission.seeds} 🌱`}
        </span>
      )}
    </li>
  );
}

/** « C'est fait » sur une mission bien-être : renvoie la maison à jour. */
// eslint-disable-next-line react-refresh/only-export-components -- hook couplé aux missions
export function useDeclareMission(onChange: (home: HomeView) => void) {
  const { declareMission } = useDependencies();
  const toast = useToast();
  const celebrate = useCelebrationCheck();
  return (mission: MissionView) => {
    void declareMission(mission.id).then(
      (result) => {
        if (result.status === 'ok') {
          onChange(result.home);
          toast.show(`Bravo ! +${mission.seeds} graines`, 'success');
          celebrate();
        } else {
          toast.show(result.message, 'error');
        }
      },
      () => {
        toast.show('Oups, ça n’a pas fonctionné. Réessaie.', 'error');
      },
    );
  };
}

/** Liste de missions (feuille Missions, colonne de l'ordinateur). */
export function MissionList({
  missions,
  onDeclare,
}: {
  readonly missions: readonly MissionView[];
  readonly onDeclare: (mission: MissionView) => void;
}) {
  return (
    <ul className={styles.missions}>
      {missions.map((m) => (
        <MissionRow key={m.id} mission={m} onDeclare={onDeclare} />
      ))}
    </ul>
  );
}

/** Missions du jour et de la semaine, niveau de la maison, règles des graines. */
export function MissionsSheet({
  open,
  home,
  onClose,
  onChange,
}: {
  readonly open: boolean;
  readonly home: HomeView;
  readonly onClose: () => void;
  readonly onChange: (home: HomeView) => void;
}) {
  const declare = useDeclareMission(onChange);
  return (
    <Sheet open={open} variant="full" title="Missions" onClose={onClose}>
      <div className={styles.stack}>
        <section className={styles.levelCard} aria-labelledby="niveau-maison">
          <h3 id="niveau-maison" className={styles.levelTitle}>
            🏡 Niveau {home.level}
          </h3>
          <LevelBar home={home} />
          <p className={styles.small}>
            {home.nextRoom
              ? `Au niveau ${home.nextRoom.level} : ${ROOM_UNLOCK_TEXT[home.nextRoom.room]} s’ouvre.`
              : 'Toutes les pièces sont ouvertes. Chaque niveau offre encore un cadeau.'}
          </p>
        </section>
        <section aria-labelledby="missions-jour">
          <h3 id="missions-jour" className={styles.heading}>
            Aujourd’hui
          </h3>
          <MissionList missions={home.daily} onDeclare={declare} />
        </section>
        <section aria-labelledby="missions-semaine">
          <h3 id="missions-semaine" className={styles.heading}>
            Cette semaine
          </h3>
          <MissionList missions={home.weekly} onDeclare={declare} />
        </section>
        <details className={styles.rules}>
          <summary>Comment gagner des graines</summary>
          <p className={styles.small}>{HOME_TEXTS.howToEarn}</p>
          <ul>
            {(Object.keys(SOURCE_LABELS) as SeedSource[]).map((source) => (
              <li key={source}>
                {SOURCE_LABELS[source]} : {plural(home.rules[source].seeds, 'graine')}, jusqu’à{' '}
                {home.rules[source].perDay} fois par jour
              </li>
            ))}
            <li>Une mission du jour : 5 graines ; de la semaine : 15 graines</li>
            <li>Un succès : 10 graines</li>
          </ul>
        </details>
      </div>
    </Sheet>
  );
}

/** Vitrine des succès : obtenus en couleur, les autres en silhouette avec leur condition. */
export function TrophiesSheet({
  open,
  home,
  onClose,
}: {
  readonly open: boolean;
  readonly home: HomeView;
  readonly onClose: () => void;
}) {
  const earned = home.achievements.filter((a) => a.on !== undefined).length;
  return (
    <Sheet
      open={open}
      variant="full"
      title="Succès"
      description={`${earned} sur ${home.achievements.length}`}
      onClose={onClose}
    >
      <ScrollArea label="Vitrine des succès" className={styles.showcaseArea}>
        <ul className={styles.showcase}>
          {home.achievements.map((a) => (
            <li key={a.id} className={styles.trophy} data-earned={a.on ? 'oui' : 'non'}>
              <span className={styles.trophyEmoji} aria-hidden="true">
                {a.emoji}
              </span>
              <span className={styles.trophyTitle}>{a.title}</span>
              <span className={styles.trophyMeta}>
                {a.on ? `Obtenu le ${formatDateFull(a.on)}` : a.condition}
              </span>
            </li>
          ))}
        </ul>
      </ScrollArea>
    </Sheet>
  );
}

/** Calendrier : la série, le record et le prochain déblocage. */
export function SeriesSheet({
  open,
  companion,
  onClose,
}: {
  readonly open: boolean;
  readonly companion: CompanionView;
  readonly onClose: () => void;
}) {
  return (
    <Sheet open={open} title="Ma série" onClose={onClose}>
      <div className={styles.center}>
        <p className={styles.bigNumber}>
          🔥 {companion.streak > 0 ? plural(companion.streak, 'jour') : 'Pas de série en cours'}
        </p>
        {companion.best > 0 && <p>Record : {plural(companion.best, 'jour')}</p>}
        <p className={styles.small}>{companion.message}</p>
        <p className={styles.small}>
          {companion.nextUnlock
            ? `Encore ${plural(companion.nextUnlock.inDays, 'jour')} pour ${unlockPhrase(companion.nextUnlock.item)} !`
            : 'Tu as tout débloqué, bravo !'}
        </p>
      </div>
    </Sheet>
  );
}

/** Coin sport : séances de la semaine, au total, et lien vers le Sport. */
export function SportCornerSheet({
  open,
  home,
  onClose,
}: {
  readonly open: boolean;
  readonly home: HomeView;
  readonly onClose: () => void;
}) {
  const f = home.fixtures;
  return (
    <Sheet open={open} title="Mon coin sport" onClose={onClose}>
      <div className={styles.center}>
        {f.sportEnabled ? (
          <>
            <p className={styles.bigNumber}>
              {f.sessionsThisWeek} sur {f.sessionsPlanned || f.sessionsThisWeek}
            </p>
            <p>{plural(f.sessionsThisWeek, 'séance')} cette semaine</p>
            <p className={styles.small}>
              {plural(f.sessionsTotal, 'séance terminée', 'séances terminées')} en tout.
            </p>
          </>
        ) : (
          <p>Le coin sport t’attend : active le Sport pour y ranger tes séances.</p>
        )}
        <Link className={styles.link} to="/sport" onClick={onClose}>
          Aller au Sport
        </Link>
      </div>
    </Sheet>
  );
}

const shortRoom = (id: HomeView['rooms'][number]['id']): string =>
  id === 'salle-de-sport' ? 'Sport' : ROOM_LABELS[id];

/** Choix de la pièce affichée (les pièces verrouillées montrent leur niveau). */
export function RoomSwitcher({
  home,
  value,
  onChange,
}: {
  readonly home: HomeView;
  readonly value: string;
  readonly onChange: (room: HomeView['rooms'][number]['id']) => void;
}) {
  const toast = useToast();
  return (
    <div className={styles.rooms} role="group" aria-label="Pièces">
      {home.rooms.map((r) => (
        <button
          key={r.id}
          type="button"
          className={styles.roomChip}
          aria-pressed={value === r.id}
          aria-label={r.unlocked ? undefined : `${shortRoom(r.id)}, s’ouvre au niveau ${r.level}`}
          data-locked={r.unlocked ? 'non' : 'oui'}
          onClick={() => {
            if (r.unlocked) onChange(r.id);
            else
              toast.show(
                `${ROOM_LABELS[r.id]} : au niveau ${r.level}. Les missions font monter la maison !`,
              );
          }}
        >
          {r.unlocked ? '' : <LockIcon size={14} />}
          {shortRoom(r.id)}
        </button>
      ))}
    </div>
  );
}
