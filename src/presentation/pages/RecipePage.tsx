import { useCallback, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { RecipeView } from '@application/usecases';
import { COOKING_TEXTS } from '@domain/recipe';
import { useDependencies } from '../app/dependencies';
import { ButtonLink } from '../components/Button';
import {
  ArrowLeftIcon,
  CheckIcon,
  HeartIcon,
  LeafIcon,
  PotIcon,
  SearchIcon,
} from '../components/icons';
import { EmptyState } from '../components/EmptyState';
import { Notice } from '../components/Notice';
import { Page } from '../components/Page';
import { RoundIconButton } from '../components/RoundIconButton';
import { ScrollArea } from '../components/ScrollArea';
import { SegmentedTabs } from '../components/SegmentedTabs';
import { panelId, tabId } from '../components/tabIds';
import { useToast } from '../components/Toast';
import { useCelebrationCheck } from '../features/companion/Celebration';
import { PlateGauges } from '../features/plate/PlateGauges';
import { BREAD_SUGGESTION } from '../features/recipe/suggestions';
import { useAsync } from '../hooks/useAsync';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useRecipePhoto } from '../hooks/useRecipePhotos';
import { usePageTitle } from '../hooks/usePageTitle';
import { isPlainClick, usePhotoTransition } from '../transitions/photoTransition';
import { DishImage } from '../illustrations/DishImage';
import {
  ALLERGEN_LABELS,
  CIQUAL_CITATION,
  DIET_LABELS,
  LEVEL_HINTS,
  LEVEL_LABELS,
  formatMinutes,
  plural,
} from '../i18n/labels';
import styles from './RecipePage.module.css';

export const PROCESSED_PRODUCTS_NOTICE =
  'Produits transformés (jambon, pain, sauces…) : vérifie l’étiquette.';

type RecipeTab = 'ingredients' | 'etapes' | 'infos';

const RECIPE_TABS = [
  { id: 'ingredients', label: 'Ingrédients' },
  { id: 'etapes', label: 'Préparation' },
  { id: 'infos', label: 'Infos' },
] as const;

/** Tablette et ordinateur : deux colonnes (photo, ingrédients et infos à gauche, préparation à droite). */
const TWO_COLUMNS_QUERY = '(min-width: 768px) and (min-height: 540px)';

interface SectionProps {
  readonly view: RecipeView;
}

/** Liste à cocher : on coche ce qu'on a sorti du placard ou ce qu'on a déjà fait. */
function useChecks() {
  const [done, setDone] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) => {
    setDone((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  };
  return { done, toggle };
}

interface ChecksProps {
  readonly done: ReadonlySet<string>;
  readonly toggle: (key: string) => void;
}

function Ingredients({ view, done, toggle }: SectionProps & ChecksProps) {
  return (
    <>
      <p className={styles.servings}>
        Pour {plural(view.householdSize, 'personne')}
        {view.batches > 1 ? ', restes du lendemain compris' : ''}
      </p>
      <ul className={styles.ingredients}>
        {view.ingredients.map((line) => (
          <li key={line.key}>
            <label className={styles.check} data-done={done.has(line.key)}>
              <input
                type="checkbox"
                className="visually-hidden"
                checked={done.has(line.key)}
                onChange={() => {
                  toggle(line.key);
                }}
              />
              <span className={styles.box} aria-hidden="true">
                <CheckIcon size={14} />
              </span>
              <span className={styles.qty}>{line.amount}</span>
              <span className={styles.what}>{line.label}</span>
            </label>
          </li>
        ))}
      </ul>
    </>
  );
}

function Steps({ view, done, toggle }: SectionProps & ChecksProps) {
  return (
    <ol className={styles.steps}>
      {view.recipe.steps.map((step, index) => {
        const key = `etape-${index}`;
        return (
          <li key={key}>
            <label className={styles.step} data-done={done.has(key)}>
              <input
                type="checkbox"
                className="visually-hidden"
                checked={done.has(key)}
                aria-label={`Étape ${index + 1} faite`}
                onChange={() => {
                  toggle(key);
                }}
              />
              <span className={styles.num} aria-hidden="true">
                {done.has(key) ? <CheckIcon size={16} /> : index + 1}
              </span>
              <span className={styles.stepText}>{step}</span>
            </label>
          </li>
        );
      })}
    </ol>
  );
}

function Infos({ view, headingLevel }: SectionProps & { readonly headingLevel: 2 | 3 }) {
  const { recipe } = view;
  const n = recipe.nutritionPerServing;
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <div className={styles.infos}>
      <PlateGauges plate={recipe.plateBalance} />
      <Heading id="allergens-title" className={styles.sub}>
        Allergènes
      </Heading>
      <p className={styles.allergens}>
        {recipe.allergens.length === 0
          ? 'Aucun des 14 allergènes réglementaires.'
          : recipe.allergens.map((a) => ALLERGEN_LABELS[a]).join(', ')}
      </p>
      <p className={styles.small}>{PROCESSED_PRODUCTS_NOTICE}</p>
      {recipe.diets.length > 0 && (
        <p className={styles.small}>
          Convient : {recipe.diets.map((d) => DIET_LABELS[d].toLowerCase()).join(', ')}.
        </p>
      )}
      <p className={styles.small}>
        {LEVEL_HINTS[recipe.level]} Préparation {formatMinutes(recipe.prepMinutes)}
        {recipe.cookMinutes > 0
          ? `, cuisson ${formatMinutes(recipe.cookMinutes)}`
          : ', sans cuisson'}
        .
      </p>
      {view.suggestsBread && (
        <Notice tone="accent" emoji={<LeafIcon size={20} />}>
          {BREAD_SUGGESTION}
        </Notice>
      )}
      <details className={styles.details}>
        <summary>Détail nutritionnel (optionnel)</summary>
        <p className={styles.small}>Par portion, à titre indicatif :</p>
        <dl className={styles.nutrition}>
          <dt>Énergie</dt>
          <dd>{n.kcal} kcal</dd>
          <dt>Protéines</dt>
          <dd>{n.proteinG.toLocaleString('fr-FR')} g</dd>
          <dt>Glucides</dt>
          <dd>{n.carbsG.toLocaleString('fr-FR')} g</dd>
          <dt>Lipides</dt>
          <dd>{n.fatG.toLocaleString('fr-FR')} g</dd>
          <dt>Fibres</dt>
          <dd>{n.fiberG.toLocaleString('fr-FR')} g</dd>
        </dl>
        <p className={styles.small}>
          Source : « {CIQUAL_CITATION} » (calcul à partir des ingrédients).
        </p>
      </details>
    </div>
  );
}

/** Infos clés : niveau, temps total, portions (vraie liste, lue comme telle). */
function KeyFacts({ view }: SectionProps) {
  return (
    <ul className={styles.meta}>
      <li>{LEVEL_LABELS[view.recipe.level]}</li>
      <li>{formatMinutes(view.totalMinutes)}</li>
      <li>{plural(view.householdSize, 'personne')}</li>
    </ul>
  );
}

export function RecipePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { getRecipeView, rateMeal } = useDependencies();
  const toast = useToast();
  const checkCelebration = useCelebrationCheck();
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState<RecipeTab>('ingredients');
  const headingRef = useRef<HTMLHeadingElement>(null);
  const twoColumns = useMediaQuery(TWO_COLUMNS_QUERY);
  const ingredientChecks = useChecks();
  const stepChecks = useChecks();

  const load = useCallback(() => getRecipeView(id), [id, getRecipeView]);

  const { state, reload } = useAsync(load);
  const view = state.status === 'ready' ? state.data : undefined;
  const photo = useRecipePhoto(view?.recipe.id);
  usePageTitle(view?.recipe.name ?? 'Recette', headingRef);
  // La photo d'arrivée de la transition depuis le menu, et le départ de celle du retour.
  const shared = usePhotoTransition(view?.recipe.id);

  if (state.status !== 'ready') {
    return (
      <Page title="Recette" back={{ to: '/semaine', label: 'Ma semaine' }}>
        <p role="status">{state.status === 'loading' ? 'Un instant…' : 'Oups, réessaie.'}</p>
      </Page>
    );
  }

  if (!view) {
    return (
      <Page title="Recette introuvable" back={{ to: '/semaine', label: 'Ma semaine' }}>
        <EmptyState
          emoji={<SearchIcon size={28} />}
          title="Cette recette n’est plus disponible"
          action={<ButtonLink to="/semaine">Retour au menu</ButtonLink>}
        >
          Elle a peut-être quitté le catalogue.
        </EmptyState>
      </Page>
    );
  }

  const { recipe, meal } = view;
  const liked = meal?.liked ?? false;

  const addFavorite = async () => {
    if (!meal) return;
    setSaving(true);
    try {
      await rateMeal({ weekStart: meal.weekStart, mealId: meal.mealId, verdict: 'up' });
      toast.show('Ajoutée à tes favoris.', 'success');
      checkCelebration();
      reload();
    } finally {
      setSaving(false);
    }
  };

  const photoNode = (sizes: string, className: string): ReactNode => (
    <DishImage
      recipe={recipe}
      src={photo?.src}
      srcSet={photo?.srcSet}
      sizes={sizes}
      alt={recipe.name}
      ratio="4 / 3"
      priority
      className={className}
      frameRef={shared.ref}
    />
  );

  /** Le bouton principal de la fiche : ouvre le mode cuisine (plein écran, écran allumé). */
  const cookButton = (
    <ButtonLink
      to={`/recette/${recipe.id}/cuisiner`}
      block
      icon={<PotIcon size={22} />}
      className={styles.cook}
    >
      {COOKING_TEXTS.start}
    </ButtonLink>
  );

  const title = (
    <h1 ref={headingRef} tabIndex={-1} className={styles.title}>
      {recipe.name}
    </h1>
  );

  const topBar = (
    <div className={styles.topbar}>
      <Link
        to="/semaine"
        className={styles.back}
        aria-label="Retour : Ma semaine"
        onClick={(event) => {
          // Depuis le menu : la photo retourne dans sa carte (sinon, retour simple).
          if (!meal || !isPlainClick(event)) return;
          event.preventDefault();
          shared.run(() => {
            void navigate('/semaine');
          });
        }}
      >
        <ArrowLeftIcon />
      </Link>
      {meal && (
        <RoundIconButton
          icon={<HeartIcon />}
          label={liked ? 'Dans tes favoris' : 'Ajouter aux favoris'}
          tone={liked ? 'accent' : 'plain'}
          aria-pressed={liked}
          disabled={liked || saving}
          onClick={() => {
            void addFavorite();
          }}
        />
      )}
    </div>
  );

  if (twoColumns) {
    return (
      <div className={`${styles.recipe} ${styles.wide}`}>
        {topBar}
        <div className={styles.columns}>
          <ScrollArea label="Photo, ingrédients et infos" className={styles.leftScroll}>
            <div className={styles.left}>
              {photoNode('(min-width: 1000px) 40vw, 45vw', styles['hero'] ?? '')}
              {title}
              <KeyFacts view={view} />
              <section aria-labelledby="ingredients-title" className={styles.block}>
                <h2 id="ingredients-title" className={styles.sub}>
                  Ingrédients
                </h2>
                <Ingredients view={view} {...ingredientChecks} />
              </section>
              <section aria-labelledby="infos-title" className={styles.block}>
                <h2 id="infos-title" className={styles.sub}>
                  Infos
                </h2>
                <Infos view={view} headingLevel={3} />
              </section>
            </div>
          </ScrollArea>
          <section aria-labelledby="steps-title" className={styles.right}>
            <h2 id="steps-title" className={styles.stepsTitle}>
              Préparation
            </h2>
            <ScrollArea label="Étapes de préparation" className={styles.scroll}>
              <Steps view={view} {...stepChecks} />
            </ScrollArea>
            {cookButton}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.recipe}>
      {topBar}
      <div className={styles.head}>
        {photoNode('40vw', styles['thumb'] ?? '')}
        <div className={styles.headText}>
          {title}
          <KeyFacts view={view} />
        </div>
      </div>

      <SegmentedTabs
        idPrefix="recette"
        label="Sections de la recette"
        tabs={RECIPE_TABS}
        value={tab}
        onChange={setTab}
      />

      <div
        role="tabpanel"
        id={panelId('recette', tab)}
        aria-labelledby={tabId('recette', tab)}
        className={styles.panel}
      >
        <ScrollArea
          label={RECIPE_TABS.find((t) => t.id === tab)?.label ?? 'Recette'}
          className={styles.scroll}
        >
          {tab === 'ingredients' && <Ingredients view={view} {...ingredientChecks} />}
          {tab === 'etapes' && <Steps view={view} {...stepChecks} />}
          {tab === 'infos' && <Infos view={view} headingLevel={2} />}
        </ScrollArea>
      </div>
      {cookButton}
    </div>
  );
}
