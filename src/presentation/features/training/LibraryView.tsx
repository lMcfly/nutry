import { useCallback, useMemo, useState } from 'react';
import type { ExerciseLibraryView, LibraryFilters, SessionRef } from '@application/usecases';
import {
  LIBRARY_GROUPS,
  TRAINING_ANSWERS,
  TRAINING_LEVELS,
  matchesFamilies,
} from '@domain/training';
import type { EquipmentFamily, Exercise, LibraryGroup, TrainingLevel } from '@domain/training';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { ArrowLeftIcon, InfoIcon, PlusIcon, SearchIcon } from '../../components/icons';
import { Notice } from '../../components/Notice';
import { ScrollArea } from '../../components/ScrollArea';
import { useAsync } from '../../hooks/useAsync';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { LIBRARY_GROUP_LABELS, plural } from '../../i18n/labels';
import { BodyMap } from './BodyMap';
import { CreateSessionSheet } from './CreateSessionSheet';
import { ExerciseList } from './ExerciseList';
import { FamilyChips } from './FamilyChips';
import type { BodyId } from './figure/body';
import { matchesQuery } from './libraryFormat';
import { TutoSheet } from './TutoSheet';
import styles from './LibraryView.module.css';

/** Tablette et ordinateur : silhouette à gauche, liste à droite. */
const WIDE_QUERY = '(min-width: 768px) and (min-height: 540px)';

interface LibraryViewProps {
  readonly body: BodyId;
  /** Lancer une séance composée (les garde-fous à lire passent par l'écran Sport). */
  readonly onLaunch: (ref: SessionRef) => void;
  /** Une séance a été ajoutée à la semaine. */
  readonly onAdded: (ref: SessionRef) => void;
}

/**
 * Espace « Exercices » : la bibliothèque par corps et par muscle (silhouette cliquable de face
 * et de dos, cardio et mobilité), recherche par nom, puces de matériel et niveau mémorisés, et
 * un seul bouton principal : « Créer ma séance ».
 */
export function LibraryView({ body, onLaunch, onAdded }: LibraryViewProps) {
  const { getExerciseLibrary } = useDependencies();
  const load = useCallback(() => getExerciseLibrary(), [getExerciseLibrary]);
  const { state, reload } = useAsync(load);
  const data = state.status === 'ready' ? state.data : undefined;

  if (state.status === 'loading') {
    return (
      <p role="status" className={styles.status}>
        J’ouvre la bibliothèque…
      </p>
    );
  }
  if (data?.status !== 'ready') {
    return (
      <Notice
        tone="info"
        emoji={<InfoIcon size={20} />}
        title="La bibliothèque fait une petite pause"
        action={
          <Button small variant="secondary" onClick={reload}>
            Réessayer
          </Button>
        }
      >
        {data?.status === 'failed'
          ? data.message
          : 'Les exercices n’ont pas pu se charger. Réessaie dans un instant.'}
      </Notice>
    );
  }
  return <Library library={data} body={body} onLaunch={onLaunch} onAdded={onAdded} />;
}

function Library({
  library,
  body,
  onLaunch,
  onAdded,
}: LibraryViewProps & { readonly library: ExerciseLibraryView }) {
  const { saveLibraryFilters } = useDependencies();
  const wide = useMediaQuery(WIDE_QUERY);
  const [filters, setFilters] = useState<LibraryFilters>(library.filters);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<LibraryGroup | undefined>();
  // Grand écran : la liste n'est jamais vide, les pectoraux d'abord.
  const group = picked ?? (wide ? 'pectoraux' : undefined);
  const setGroup = setPicked;
  const [tuto, setTuto] = useState<Exercise | undefined>();
  const [creating, setCreating] = useState(false);

  const updateFilters = (next: LibraryFilters) => {
    setFilters(next);
    saveLibraryFilters(next);
  };

  const visible = useMemo(
    () =>
      library.entries.filter(
        (entry) =>
          matchesFamilies(entry.exercise, filters.families) &&
          (filters.level === undefined || entry.exercise.level === filters.level),
      ),
    [library.entries, filters],
  );
  const counts = useMemo(() => {
    const result: Partial<Record<LibraryGroup, number>> = {};
    for (const entry of visible) result[entry.group] = (result[entry.group] ?? 0) + 1;
    return result;
  }, [visible]);

  const searching = query.trim().length > 0;
  const listed = searching
    ? visible.filter((entry) => matchesQuery(entry.exercise.name, query))
    : group
      ? visible.filter((entry) => entry.group === group)
      : [];
  const showList = searching || group !== undefined;
  const listTitle = searching
    ? `Recherche : ${plural(listed.length, 'exercice')}`
    : group
      ? `${LIBRARY_GROUP_LABELS[group]} · ${plural(listed.length, 'exercice')}`
      : '';

  const creationGroups = useMemo<readonly LibraryGroup[]>(() => (group ? [group] : []), [group]);
  const creationFamilies = useMemo<readonly EquipmentFamily[]>(() => {
    // Les puces filtrées, si elles disent un matériel ; sinon celui du profil.
    const chosen = filters.families.filter((f) => f !== 'sans-materiel');
    return chosen.length > 0 ? chosen : library.profileFamilies;
  }, [filters.families, library.profileFamilies]);

  const list = (
    <section className={styles.listPanel} aria-labelledby="biblio-liste">
      <div className={styles.listHead}>
        {!wide && !searching && (
          <button
            type="button"
            className={styles.back}
            aria-label="Retour à la silhouette"
            onClick={() => {
              setGroup(undefined);
            }}
          >
            <ArrowLeftIcon size={20} />
          </button>
        )}
        <h2 id="biblio-liste" className={styles.listTitle}>
          {showList ? listTitle : 'Touche un muscle'}
        </h2>
      </div>
      {showList ? (
        listed.length > 0 ? (
          <ScrollArea label="Exercices" className={styles.scroll}>
            <ExerciseList
              label={listTitle}
              body={body}
              onOpen={setTuto}
              items={listed.map((entry) => ({
                key: entry.exercise.id,
                exercise: entry.exercise,
                suitable: entry.suitable,
              }))}
            />
          </ScrollArea>
        ) : (
          <p className={styles.empty}>
            Aucun exercice avec ces filtres. Retire une puce, ou change le niveau.
          </p>
        )
      ) : (
        <p className={styles.empty}>
          Sur la silhouette, ou dans la liste des groupes : leurs exercices s’affichent ici.
        </p>
      )}
    </section>
  );

  const map = (
    <section className={styles.mapPanel} aria-label="Choisir un muscle">
      <BodyMap
        selected={group}
        counts={counts}
        className={styles.bodyMap}
        onSelect={(g) => {
          setQuery('');
          setGroup(g);
        }}
      />
      <div className={styles.extras} role="group" aria-label="Autres groupes">
        {LIBRARY_GROUPS.filter((g) => g === 'cardio' || g === 'mobilite').map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={group === g}
            className={styles.extra}
            onClick={() => {
              setQuery('');
              setGroup(g);
            }}
          >
            {LIBRARY_GROUP_LABELS[g]}
            <span className={styles.count}>{counts[g] ?? 0}</span>
          </button>
        ))}
      </div>
    </section>
  );

  return (
    <div className={styles.library}>
      <div className={styles.tools}>
        <label className={styles.search}>
          <SearchIcon size={18} />
          <span className="visually-hidden">Chercher un exercice</span>
          <input
            type="search"
            value={query}
            placeholder="Chercher un exercice"
            className={styles.searchInput}
            onChange={(event) => {
              setQuery(event.target.value);
            }}
          />
        </label>
        <div className={styles.filters}>
          <FamilyChips
            label="Filtrer par matériel"
            mode="filter"
            layout="row"
            selected={filters.families}
            onChange={(families) => {
              updateFilters({ ...filters, families });
            }}
            className={styles.chips}
          />
          <label className={styles.level}>
            <span className="visually-hidden">Niveau</span>
            <select
              value={filters.level ?? ''}
              className={styles.select}
              onChange={(event) => {
                const value = event.target.value as TrainingLevel | '';
                updateFilters(
                  value === '' ? { families: filters.families } : { ...filters, level: value },
                );
              }}
            >
              <option value="">Tous niveaux</option>
              {TRAINING_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {TRAINING_ANSWERS.level[level].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className={styles.main} data-wide={wide || undefined}>
        {wide ? (
          <>
            {map}
            {list}
          </>
        ) : showList ? (
          list
        ) : (
          map
        )}
      </div>

      <Button
        block
        icon={<PlusIcon size={20} />}
        className={styles.create}
        onClick={() => {
          setCreating(true);
        }}
      >
        Créer ma séance
      </Button>

      <CreateSessionSheet
        open={creating}
        onClose={() => {
          setCreating(false);
        }}
        initialGroups={creationGroups}
        initialFamilies={creationFamilies}
        initialMinutes={library.sessionMinutes}
        body={body}
        onTuto={setTuto}
        onLaunch={(ref) => {
          setCreating(false);
          onLaunch(ref);
        }}
        onAdded={(ref) => {
          setCreating(false);
          onAdded(ref);
        }}
      />
      <TutoSheet
        exercise={tuto}
        body={body}
        onClose={() => {
          setTuto(undefined);
        }}
      />
    </div>
  );
}
