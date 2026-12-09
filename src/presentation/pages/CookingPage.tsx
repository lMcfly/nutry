import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type { RecipeView } from '@application/usecases';
import { COOKING_TEXTS, stepSegments } from '@domain/recipe';
import type { StepSegment } from '@domain/recipe';
import { useDependencies } from '../app/dependencies';
import { Button, ButtonLink } from '../components/Button';
import {
  BasketIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  SearchIcon,
  ThumbDownIcon,
  ThumbUpIcon,
  TimerIcon,
} from '../components/icons';
import { EmptyState } from '../components/EmptyState';
import { Page } from '../components/Page';
import { ScrollArea } from '../components/ScrollArea';
import { Sheet } from '../components/Sheet';
import { Swipeable } from '../components/Swipeable';
import type { SwipeDirection } from '../components/Swipeable';
import { useToast } from '../components/Toast';
import { useCelebrationCheck } from '../features/companion/Celebration';
import { playChime, unlockChime, vibrateReady } from '../features/cooking/chime';
import { TimerStrip } from '../features/cooking/TimerStrip';
import { useCookingTimers } from '../features/cooking/useCookingTimers';
import type { CookingTimer } from '../features/cooking/useCookingTimers';
import { useAsync } from '../hooks/useAsync';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { usePageTitle } from '../hooks/usePageTitle';
import { formatClock } from '../i18n/labels';
import styles from './CookingPage.module.css';

/** Tablette en paysage et ordinateur : l'étape au centre, ingrédients et minuteurs sur le côté. */
const WIDE_QUERY = '(min-width: 900px) and (min-height: 540px)';

/** Une pression qui a bougé de plus de ce nombre de pixels est un glissement, pas un toucher. */
const TAP_SLOP = 10;

/** Un toucher dans ce tiers de la largeur, à gauche ou à droite, change d'étape. */
const TAP_ZONE = 0.33;

interface IngredientListProps {
  readonly view: RecipeView;
  readonly used: ReadonlySet<number>;
}

function IngredientList({ view, used }: IngredientListProps) {
  return (
    <ul className={styles.ingredients}>
      {view.ingredients.map((line, index) => (
        <li key={line.key} data-used={used.has(index)}>
          <span className={styles.qty}>{line.amount}</span>
          <span className={styles.what}>{line.label}</span>
          {used.has(index) && <span className="visually-hidden"> (dans cette étape)</span>}
        </li>
      ))}
    </ul>
  );
}

interface StepTextProps {
  readonly segments: readonly StepSegment[];
  readonly stepIndex: number;
  readonly timers: ReturnType<typeof useCookingTimers>;
  readonly onStart: (request: { id: string; label: string; seconds: number }) => void;
}

/** Texte de l'étape : ingrédients surlignés, durées devenues des boutons « Lancer ». */
function StepText({ segments, stepIndex, timers, onStart }: StepTextProps) {
  let durationRank = 0;
  return (
    <p className={styles.text}>
      {segments.map((segment, i) => {
        const key = `${i}-${segment.kind}`;
        if (segment.kind === 'text') return <span key={key}>{segment.text}</span>;
        if (segment.kind === 'ingredient') {
          return (
            <mark key={key} className={styles.mark}>
              {segment.text}
            </mark>
          );
        }
        const id = `${stepIndex}:${durationRank}`;
        durationRank += 1;
        const timer = timers.timers.find((t) => t.id === id);
        if (timer && !timer.done) {
          return (
            <span
              key={key}
              className={styles.running}
              role="img"
              aria-label={`Minuteur en cours : ${formatClock(timers.remaining(timer))}`}
            >
              <TimerIcon size={22} />
              <span aria-hidden="true">{formatClock(timers.remaining(timer))}</span>
            </span>
          );
        }
        const { duration } = segment;
        return (
          <button
            key={key}
            type="button"
            className={styles.launch}
            onClick={() => {
              onStart({ id, label: duration.label, seconds: duration.seconds });
            }}
          >
            <TimerIcon size={22} />
            {timer ? 'Relancer' : 'Lancer'} {duration.label}
          </button>
        );
      })}
    </p>
  );
}

function Progress({ index, count }: { readonly index: number; readonly count: number }) {
  return (
    <div
      className={styles.progress}
      role="progressbar"
      aria-label="Progression de la recette"
      aria-valuemin={0}
      aria-valuemax={count}
      aria-valuenow={Math.min(index + 1, count)}
      aria-valuetext={`Étape ${index + 1} sur ${count}`}
    >
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={styles.segment}
          data-state={i < index ? 'done' : i === index ? 'now' : 'todo'}
        />
      ))}
    </div>
  );
}

interface FinishedProps {
  readonly view: RecipeView;
}

/** « Bon appétit ! » : noter le plat (👍/👎) réutilise le cas d'usage des avis (et crédite les graines). */
function Finished({ view }: FinishedProps) {
  const { rateMeal } = useDependencies();
  const toast = useToast();
  const checkCelebration = useCelebrationCheck();
  const [rated, setRated] = useState<'up' | 'down' | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const meal = view.meal;
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const rate = async (verdict: 'up' | 'down') => {
    if (!meal) return;
    setSaving(true);
    try {
      await rateMeal({ weekStart: meal.weekStart, mealId: meal.mealId, verdict });
      setRated(verdict);
      toast.show(verdict === 'up' ? 'Ajoutée à tes favoris.' : 'Merci, c’est noté.', 'success');
      checkCelebration();
    } finally {
      setSaving(false);
    }
  };

  const canRate = meal !== undefined && !meal.liked && rated === undefined;

  return (
    <div className={styles.finished} data-testid="cooking-finished">
      <h2 ref={headingRef} tabIndex={-1} className={styles.finishedTitle}>
        {COOKING_TEXTS.finished}
      </h2>
      <p className={styles.finishedName}>{view.recipe.name}</p>
      {canRate && (
        <div role="group" aria-label={COOKING_TEXTS.ratePrompt} className={styles.rate}>
          <p className={styles.ratePrompt}>{COOKING_TEXTS.ratePrompt}</p>
          <div className={styles.rateButtons}>
            <button
              type="button"
              className={styles.rateButton}
              disabled={saving}
              onClick={() => {
                void rate('up');
              }}
            >
              <ThumbUpIcon size={32} />
              <span>J’ai aimé</span>
            </button>
            <button
              type="button"
              className={styles.rateButton}
              disabled={saving}
              onClick={() => {
                void rate('down');
              }}
            >
              <ThumbDownIcon size={32} />
              <span>Pas terrible</span>
            </button>
          </div>
        </div>
      )}
      {(rated !== undefined || meal?.liked) && (
        <p className={styles.thanks} role="status">
          {rated === 'down' ? 'Merci, c’est noté.' : 'Merci, c’est dans tes favoris.'}
        </p>
      )}
      <ButtonLink to="/semaine" block>
        Retour à ma semaine
      </ButtonLink>
    </div>
  );
}

function Cooking({ view }: { readonly view: RecipeView }) {
  const navigate = useNavigate();
  const { keepScreenOn, releaseScreen } = useDependencies();
  const { recipe } = view;
  const steps = recipe.steps;
  const count = steps.length;
  const wide = useMediaQuery(WIDE_QUERY);

  const segments = useMemo(() => {
    const names = recipe.ingredients.map((i) => i.name);
    return steps.map((text) => stepSegments(text, names));
  }, [recipe.ingredients, steps]);

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<SwipeDirection>('next');
  const [finished, setFinished] = useState(false);
  const [ingredientsOpen, setIngredientsOpen] = useState(false);
  const [quitOpen, setQuitOpen] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstStep = useRef(true);
  const tapStart = useRef<number | null>(null);
  usePageTitle(`Cuisine : ${recipe.name}`, titleRef);

  const timers = useCookingTimers({
    onDone: (timer: CookingTimer) => {
      vibrateReady();
      playChime();
      setAnnouncement(`${timer.name}, minuteur de ${timer.label} : ${COOKING_TEXTS.ready}`);
    },
  });

  // L'écran reste allumé tant que le mode cuisine est ouvert (repli silencieux si impossible).
  useEffect(() => {
    void keepScreenOn();
    const again = () => {
      if (document.visibilityState === 'visible') void keepScreenOn();
    };
    document.addEventListener('visibilitychange', again);
    return () => {
      document.removeEventListener('visibilitychange', again);
      void releaseScreen();
    };
  }, [keepScreenOn, releaseScreen]);

  const used = useMemo(() => {
    const set = new Set<number>();
    for (const s of segments[index] ?? []) if (s.kind === 'ingredient') set.add(s.ingredientIndex);
    return set;
  }, [segments, index]);

  const goTo = useCallback(
    (target: number) => {
      if (target < 0 || target >= count || target === index) return;
      setDirection(target > index ? 'next' : 'prev');
      setIndex(target);
    },
    [count, index],
  );

  const next = useCallback(() => {
    if (index >= count - 1) setFinished(true);
    else goTo(index + 1);
  }, [index, count, goTo]);

  const previous = useCallback(() => {
    if (finished) setFinished(false);
    else goTo(index - 1);
  }, [finished, goTo, index]);

  // Nouvelle étape : son titre prend le focus (annoncé « Étape 2 sur 5 »).
  useEffect(() => {
    if (firstStep.current) {
      firstStep.current = false;
      return;
    }
    stepHeadingRef.current?.focus({ preventScroll: true });
  }, [index, finished]);

  // Flèches du clavier (sauf dans une fenêtre ouverte ou la bande de minuteurs, qui défile).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (ingredientsOpen || quitOpen) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [data-own-arrows]')) return;
      if (event.key === 'ArrowRight' && !finished) {
        event.preventDefault();
        next();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        previous();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [next, previous, finished, ingredientsOpen, quitOpen]);

  const startTimer = (request: { id: string; label: string; seconds: number }) => {
    unlockChime();
    timers.start({ ...request, stepIndex: index, name: `Étape ${index + 1}` });
    setAnnouncement(`Minuteur de ${request.label} lancé.`);
  };

  const leave = () => {
    timers.stopAll();
    void navigate(`/recette/${recipe.id}`);
  };

  const requestLeave = () => {
    if (timers.timers.length > 0) setQuitOpen(true);
    else leave();
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    tapStart.current = event.clientX;
  };

  /** Toucher dans le tiers gauche ou droit : étape précédente ou suivante. */
  const onTap = (event: ReactMouseEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button, a')) return;
    if (tapStart.current !== null && Math.abs(event.clientX - tapStart.current) > TAP_SLOP) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    if (x <= TAP_ZONE) previous();
    else if (x >= 1 - TAP_ZONE) next();
  };

  const isLast = index === count - 1;
  const current = segments[index] ?? [];

  const usedChips = !wide && used.size > 0 && (
    <ul className={styles.chips} aria-label="Ingrédients de cette étape">
      {[...used].map((i) => {
        const line = view.ingredients[i];
        return line ? (
          <li key={line.key} className={styles.chip}>
            <strong>{line.amount}</strong> {line.label}
          </li>
        ) : null;
      })}
    </ul>
  );

  const stage = finished ? (
    <Finished view={view} />
  ) : (
    <div className={styles.stage}>
      <Swipeable
        onSwipe={(dir) => {
          if (dir === 'next') next();
          else previous();
        }}
        itemKey={`step-${index}`}
        direction={direction}
        className={styles.swipe}
      >
        <div
          className={styles.tapArea}
          onPointerDown={onPointerDown}
          onClick={onTap}
          data-testid="cooking-step"
        >
          <h2 ref={stepHeadingRef} tabIndex={-1} className={styles.stepTitle}>
            Étape {index + 1} sur {count}
          </h2>
          <ScrollArea label={`Texte de l’étape ${index + 1}`} className={styles.textScroll}>
            <StepText segments={current} stepIndex={index} timers={timers} onStart={startTimer} />
          </ScrollArea>
          {usedChips}
        </div>
      </Swipeable>
    </div>
  );

  return (
    <div className={styles.cooking} data-wide={wide}>
      <header className={styles.topbar}>
        <button
          type="button"
          className={styles.close}
          aria-label="Quitter le mode cuisine"
          onClick={requestLeave}
        >
          <CloseIcon size={22} />
        </button>
        <h1 ref={titleRef} tabIndex={-1} className={styles.name}>
          {recipe.name}
        </h1>
      </header>
      <Progress index={finished ? count - 1 : index} count={count} />

      <div className={styles.body}>
        <div className={styles.main}>
          {!wide && <TimerStrip timers={timers} layout="bar" />}
          {stage}
          <nav className={styles.nav} aria-label="Étapes">
            <button
              type="button"
              className={styles.arrow}
              aria-label="Étape précédente"
              disabled={index === 0 && !finished}
              onClick={previous}
            >
              <ChevronLeftIcon size={32} />
            </button>
            {!wide && (
              <Button
                variant="secondary"
                icon={<BasketIcon size={20} />}
                className={styles.ingredientsButton}
                onClick={() => {
                  setIngredientsOpen(true);
                }}
              >
                Ingrédients
              </Button>
            )}
            {finished ? (
              <span className={styles.spacer} aria-hidden="true" />
            ) : (
              <button
                type="button"
                className={`${styles.arrow} ${styles.next}`}
                aria-label={isLast ? 'J’ai fini' : 'Étape suivante'}
                onClick={next}
              >
                {isLast ? (
                  <>
                    <CheckIcon size={28} />
                    <span className={styles.nextText}>J’ai fini</span>
                  </>
                ) : (
                  <ChevronRightIcon size={32} />
                )}
              </button>
            )}
          </nav>
        </div>

        {wide && (
          <aside className={styles.side} aria-label="Ingrédients et minuteurs">
            <TimerStrip timers={timers} layout="column" />
            <section className={styles.sideIngredients} aria-labelledby="cooking-ingredients-title">
              <h2 id="cooking-ingredients-title" className={styles.sideTitle}>
                Ingrédients
              </h2>
              <ScrollArea label="Liste des ingrédients" className={styles.sideScroll}>
                <IngredientList view={view} used={used} />
              </ScrollArea>
            </section>
          </aside>
        )}
      </div>

      <div className="visually-hidden" role="status" aria-live="polite" data-testid="cooking-live">
        {announcement}
      </div>

      <Sheet
        open={ingredientsOpen}
        title="Ingrédients"
        onClose={() => {
          setIngredientsOpen(false);
        }}
        closeLabel="Fermer la liste"
      >
        <IngredientList view={view} used={used} />
      </Sheet>

      <Sheet
        open={quitOpen}
        variant="dialog"
        role="alertdialog"
        title="Quitter la cuisine ?"
        description="Tes minuteurs en cours seront arrêtés."
        onClose={() => {
          setQuitOpen(false);
        }}
        footer={
          <div className={styles.quitActions}>
            <Button
              variant="secondary"
              onClick={() => {
                setQuitOpen(false);
              }}
            >
              Rester
            </Button>
            <Button variant="danger" onClick={leave}>
              Quitter
            </Button>
          </div>
        }
      >
        <p>Tu peux aussi les laisser finir avant de fermer.</p>
      </Sheet>
    </div>
  );
}

/** Mode cuisine : plein écran, une étape à la fois, minuteurs intégrés, écran allumé. */
export function CookingPage() {
  const { id = '' } = useParams();
  const { getRecipeView } = useDependencies();
  const load = useCallback(() => getRecipeView(id), [id, getRecipeView]);
  const { state } = useAsync(load);

  if (state.status !== 'ready') {
    return (
      <Page title="Cuisine" back={{ to: `/recette/${id}`, label: 'La recette' }}>
        <p role="status">{state.status === 'loading' ? 'Un instant…' : 'Oups, réessaie.'}</p>
      </Page>
    );
  }
  if (!state.data || state.data.recipe.steps.length === 0) {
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
  return <Cooking key={state.data.recipe.id} view={state.data} />;
}
