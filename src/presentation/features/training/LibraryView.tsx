import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ExerciseLibraryView, LibraryFilters, SessionRef } from '@application/usecases';
import {
  EQUIPMENT_FAMILIES,
  LIBRARY_GROUPS,
  TRAINING_ANSWERS,
  TRAINING_LEVELS,
  equipmentFamilyOf,
  matchesFamilies,
} from '@domain/training';
import type { EquipmentFamily, Exercise, LibraryGroup } from '@domain/training';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { RadioGroup } from '../../components/Choice';
import {
  ArrowLeftIcon,
  HeartIcon,
  InfoIcon,
  LeafIcon,
  PlusIcon,
  SearchIcon,
  SettingsIcon,
} from '../../components/icons';
import { Notice } from '../../components/Notice';
import { ScrollArea } from '../../components/ScrollArea';
import { Sheet } from '../../components/Sheet';
import { useAsync } from '../../hooks/useAsync';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { EQUIPMENT_FAMILY_LABELS, LIBRARY_GROUP_LABELS, plural } from '../../i18n/labels';
import { useTutoTransition } from '../../transitions/exerciseTransition';
import { BodyIcon, BodyMap } from './BodyMap';
import type { BodySide } from './BodyMap';
import { CreateSessionSheet } from './CreateSessionSheet';
import { ExerciseList } from './ExerciseList';
import type { ExerciseListItem } from './ExerciseList';
import { FamilyChips } from './FamilyChips';
import type { BodyId } from './figure/body';
import { matchesQuery } from './libraryFormat';
import { TutoSheet } from './TutoSheet';
import styles from './LibraryView.module.css';

/** Tablette et ordinateur : silhouette à gauche (ou en haut), liste à droite (ou dessous). */
const WIDE_QUERY = '(min-width: 768px) and (min-height: 540px)';
/** Assez de largeur pour la face et le dos côte à côte (tablette en portrait). */
const BOTH_SIDES_QUERY = '(min-width: 768px) and (min-height: 900px) and (orientation: portrait)';
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';
/** Le temps de voir le muscle se colorer avant d'ouvrir sa liste (téléphone). */
const OPEN_DELAY_MS = 220;

type MapMode = BodySide | 'liste';

interface LibraryViewProps {
  readonly body: BodyId;
  /** Lancer une séance composée (les garde-fous à lire passent par l'écran Sport). */
  readonly onLaunch: (ref: SessionRef) => void;
  /** Une séance a été ajoutée à la semaine. */
  readonly onAdded: (ref: SessionRef) => void;
}

/**
 * Espace « Exercices » : la bibliothèque par muscle (silhouette de face ou de dos, ou la liste
 * des groupes), recherche par nom, filtres (matériel, niveau) rangés derrière « Filtres », et un
 * seul bouton principal : « Créer ma séance ».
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

/** Nombre de filtres actifs (pastille du bouton « Filtres »). */
function activeFilters(filters: LibraryFilters): number {
  return filters.families.length + (filters.level === undefined ? 0 : 1);
}

interface Section {
  readonly family: EquipmentFamily;
  readonly items: readonly ExerciseListItem[];
}

/** Sections « Sans matériel / Petit matériel / Machines / Barre et banc », dans cet ordre. */
function sectionsOf(items: readonly ExerciseListItem[]): Section[] {
  return EQUIPMENT_FAMILIES.map((family) => ({
    family,
    items: items.filter((item) => equipmentFamilyOf(item.exercise) === family),
  })).filter((section) => section.items.length > 0);
}

function Library({
  library,
  body,
  onLaunch,
  onAdded,
}: LibraryViewProps & { readonly library: ExerciseLibraryView }) {
  const { saveLibraryFilters } = useDependencies();
  const wide = useMediaQuery(WIDE_QUERY);
  const both = useMediaQuery(BOTH_SIDES_QUERY);
  const reduced = useMediaQuery(REDUCED_MOTION_QUERY);
  const [filters, setFilters] = useState<LibraryFilters>(library.filters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<LibraryGroup | undefined>();
  // Téléphone : la liste du muscle remplace la silhouette (retour par la flèche).
  const [listOpen, setListOpen] = useState(false);
  const [mode, setMode] = useState<MapMode>('face');
  // Grand écran : la liste n'est jamais vide, les pectoraux d'abord.
  const group = picked ?? (wide ? 'pectoraux' : undefined);
  const tuto = useTutoTransition<Exercise>();
  const [creating, setCreating] = useState(false);
  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(
    () => () => {
      clearTimeout(openTimer.current);
    },
    [],
  );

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

  /** Choisir un groupe : il se colore tout de suite ; au téléphone, sa liste s'ouvre ensuite. */
  const pick = (g: LibraryGroup, immediate = false) => {
    setQuery('');
    setPicked(g);
    if (wide) return;
    clearTimeout(openTimer.current);
    if (immediate || reduced) {
      setListOpen(true);
      return;
    }
    openTimer.current = setTimeout(() => {
      setListOpen(true);
    }, OPEN_DELAY_MS);
  };

  const searching = query.trim().length > 0;
  const entries = searching
    ? visible.filter((entry) => matchesQuery(entry.exercise.name, query))
    : group
      ? visible.filter((entry) => entry.group === group)
      : [];
  const items = entries.map((entry) => ({
    key: entry.exercise.id,
    exercise: entry.exercise,
    suitable: entry.suitable,
  }));
  const showList = searching || (wide ? group !== undefined : listOpen && group !== undefined);
  const listName = searching ? 'Recherche' : group ? LIBRARY_GROUP_LABELS[group] : '';
  const listTitle = `${listName} · ${plural(items.length, 'exercice')}`;
  // Des sections seulement quand la liste est longue et mêle plusieurs matériels.
  const sections = sectionsOf(items);
  const sectioned = !searching && items.length > 6 && sections.length > 1;

  const creationGroups = useMemo<readonly LibraryGroup[]>(() => (group ? [group] : []), [group]);
  const creationFamilies = useMemo<readonly EquipmentFamily[]>(() => {
    // Les puces filtrées, si elles disent un matériel ; sinon celui du profil.
    const chosen = filters.families.filter((f) => f !== 'sans-materiel');
    return chosen.length > 0 ? chosen : library.profileFamilies;
  }, [filters.families, library.profileFamilies]);

  const active = activeFilters(filters);

  const list = (
    <section className={styles.listPanel} aria-labelledby="biblio-liste">
      <div className={styles.listHead}>
        {!wide && !searching && (
          <button
            type="button"
            className={styles.back}
            aria-label="Retour à la silhouette"
            onClick={() => {
              setListOpen(false);
            }}
          >
            <ArrowLeftIcon size={20} />
          </button>
        )}
        <h2 id="biblio-liste" className={styles.listTitle}>
          {listName} <span className={styles.listCount}>· {plural(items.length, 'exercice')}</span>
        </h2>
      </div>
      {items.length > 0 ? (
        <ScrollArea label="Liste des exercices" className={styles.scroll}>
          {sectioned ? (
            <div className={styles.sections}>
              {sections.map((section) => (
                <section
                  key={section.family}
                  aria-labelledby={`biblio-${section.family}`}
                  className={styles.section}
                >
                  <h3 id={`biblio-${section.family}`} className={styles.sectionTitle}>
                    {EQUIPMENT_FAMILY_LABELS[section.family]}
                  </h3>
                  <ExerciseList
                    label={`${listName}, ${EQUIPMENT_FAMILY_LABELS[section.family].toLowerCase()}`}
                    body={body}
                    onOpen={tuto.open}
                    items={section.items}
                  />
                </section>
              ))}
            </div>
          ) : (
            <ExerciseList label={listTitle} body={body} onOpen={tuto.open} items={items} />
          )}
        </ScrollArea>
      ) : (
        <p className={styles.empty}>
          Aucun exercice avec ces filtres. Ouvre « Filtres » pour en retirer.
        </p>
      )}
    </section>
  );

  const modes: readonly { id: MapMode; label: string }[] = both
    ? [
        { id: 'face', label: 'Silhouette' },
        { id: 'liste', label: 'Liste' },
      ]
    : [
        { id: 'face', label: 'Face' },
        { id: 'dos', label: 'Dos' },
        { id: 'liste', label: 'Liste' },
      ];
  const shownMode: MapMode = both && mode === 'dos' ? 'face' : mode;

  const map = (
    <section className={styles.mapPanel} aria-label="Choisir un muscle">
      <div className={styles.modes} role="group" aria-label="Affichage des muscles">
        {modes.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={shownMode === m.id}
            className={styles.mode}
            onClick={() => {
              setMode(m.id);
            }}
          >
            {m.label}
          </button>
        ))}
      </div>
      {shownMode === 'liste' ? (
        <ScrollArea label="Groupes musculaires" className={styles.groupsScroll}>
          <ul className={styles.groups} aria-label="Groupes musculaires">
            {LIBRARY_GROUPS.map((g) => {
              const count = counts[g] ?? 0;
              return (
                <li key={g}>
                  <button
                    type="button"
                    aria-pressed={group === g}
                    aria-label={`${LIBRARY_GROUP_LABELS[g]}, ${plural(count, 'exercice')}`}
                    data-empty={count === 0 || undefined}
                    className={styles.groupChip}
                    onClick={() => {
                      pick(g, true);
                    }}
                  >
                    <GroupIcon group={g} />
                    <span className={styles.groupText}>
                      <span className={styles.groupName}>{LIBRARY_GROUP_LABELS[g]}</span>
                      <span className={styles.count}>{plural(count, 'exercice')}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </ScrollArea>
      ) : (
        <>
          <BodyMap
            selected={group}
            counts={counts}
            side={shownMode}
            both={both}
            className={styles.bodyMap}
            onSelect={(g) => {
              pick(g);
            }}
          />
          <div className={styles.extras} role="group" aria-label="Autres groupes">
            {(['cardio', 'mobilite'] as const).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={group === g}
                aria-label={`${LIBRARY_GROUP_LABELS[g]}, ${plural(counts[g] ?? 0, 'exercice')}`}
                className={styles.extra}
                onClick={() => {
                  pick(g, true);
                }}
              >
                <GroupIcon group={g} />
                {LIBRARY_GROUP_LABELS[g]}
                <span className={styles.count}>{counts[g] ?? 0}</span>
              </button>
            ))}
          </div>
        </>
      )}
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
        <button
          type="button"
          className={styles.filtersButton}
          aria-label={active > 0 ? `Filtres, ${active} actif${active > 1 ? 's' : ''}` : 'Filtres'}
          data-active={active > 0 || undefined}
          onClick={() => {
            setFiltersOpen(true);
          }}
        >
          <SettingsIcon size={18} />
          <span aria-hidden="true">Filtres</span>
          {active > 0 && (
            <span className={styles.badge} aria-hidden="true">
              {active}
            </span>
          )}
        </button>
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

      <Sheet
        open={filtersOpen}
        title="Filtres"
        onClose={() => {
          setFiltersOpen(false);
        }}
        footer={
          <div className={styles.sheetFooter}>
            {active > 0 && (
              <Button
                variant="ghost"
                onClick={() => {
                  updateFilters({ families: [] });
                }}
              >
                Tout effacer
              </Button>
            )}
            <Button
              className={styles.sheetDone}
              onClick={() => {
                setFiltersOpen(false);
              }}
            >
              Voir {plural(visible.length, 'exercice')}
            </Button>
          </div>
        }
      >
        <div className={styles.filterSheet}>
          <div className={styles.filterBlock}>
            <p className={styles.filterLegend}>Matériel</p>
            <FamilyChips
              label="Filtrer par matériel"
              mode="filter"
              hints
              selected={filters.families}
              onChange={(families) => {
                updateFilters({ ...filters, families });
              }}
            />
          </div>
          <RadioGroup
            legend="Niveau"
            layout="chips"
            options={[
              { value: 'tous', label: 'Tous' },
              ...TRAINING_LEVELS.map((level) => ({
                value: level,
                label: TRAINING_ANSWERS.level[level].label,
              })),
            ]}
            value={filters.level ?? 'tous'}
            onChange={(value) => {
              updateFilters(
                value === 'tous' ? { families: filters.families } : { ...filters, level: value },
              );
            }}
          />
        </div>
      </Sheet>

      <CreateSessionSheet
        open={creating}
        onClose={() => {
          setCreating(false);
        }}
        initialGroups={creationGroups}
        initialFamilies={creationFamilies}
        initialMinutes={library.sessionMinutes}
        body={body}
        onTuto={tuto.open}
        onLaunch={(ref) => {
          setCreating(false);
          onLaunch(ref);
        }}
        onAdded={(ref) => {
          setCreating(false);
          onAdded(ref);
        }}
      />
      <TutoSheet exercise={tuto.current} body={body} onClose={tuto.close} />
    </div>
  );
}

/** Icône d'un groupe : sa petite silhouette, ou un symbole pour le cardio et la mobilité. */
function GroupIcon({ group }: { readonly group: LibraryGroup }) {
  if (group === 'cardio') {
    return (
      <span className={styles.symbol} aria-hidden="true">
        <HeartIcon size={18} />
      </span>
    );
  }
  if (group === 'mobilite') {
    return (
      <span className={styles.symbol} aria-hidden="true">
        <LeafIcon size={18} />
      </span>
    );
  }
  return <BodyIcon group={group} className={styles.groupIcon} />;
}
