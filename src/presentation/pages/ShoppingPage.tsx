import { useCallback, useEffect, useRef, useState } from 'react';
import { MANUAL_ITEM_MAX_LENGTH } from '@application/usecases';
import type { ShoppingResult, ShoppingShareOptions, ShoppingView } from '@application/usecases';
import { AISLES } from '@domain/recipe';
import type { Aisle } from '@domain/recipe';
import type { ShoppingItem } from '@domain/shopping';
import { formatIngredient, formatIngredientText, ingredientEmoji } from '@domain/shopping';
import { useDependencies } from '../app/dependencies';
import {
  BasketIcon,
  CheckIcon,
  ChevronDownIcon,
  MoreIcon,
  RecycleIcon,
  ShareIcon,
  TrashIcon,
} from '../components/icons';
import { ListGroup, ListRow } from '../components/ListRow';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { EmptyState } from '../components/EmptyState';
import { Notice } from '../components/Notice';
import { Page } from '../components/Page';
import { RoundIconButton } from '../components/RoundIconButton';
import { ScrollArea } from '../components/ScrollArea';
import { Sheet } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { FoodSwitch } from '../features/food/FoodSwitch';
import { ShareSheet } from '../features/shopping/ShareSheet';
import { useCelebrationCheck } from '../features/companion/Celebration';
import { useAsync } from '../hooks/useAsync';
import { AISLE_LABELS, SECTION_EMOJIS, SECTION_SHORT_LABELS, SECTION_TITLES } from '../i18n/labels';
import styles from './ShoppingPage.module.css';

function itemText(item: ShoppingItem): string {
  return item.quantity !== undefined && item.unit !== undefined
    ? formatIngredientText(item.name, item.quantity, item.unit)
    : item.name;
}

/** Nom et quantité affichés : « 2 concombres » d'un bloc, sinon « ail … 7 gousses ». */
function itemParts(item: ShoppingItem): { name: string; amount?: string } {
  if (item.quantity === undefined || item.unit === undefined) return { name: item.name };
  const shown = formatIngredient(item.name, item.quantity, item.unit);
  return shown.amountFirst
    ? { name: `${shown.amount} ${shown.label}` }
    : { name: shown.label, amount: shown.amount };
}

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Durée de l'animation « dans le panier » avant que la ligne ne rejoigne la section repliable. */
const LEAVE_MS = 460;

const sectionDomId = (key: string): string => `rayon-${key}`;

interface RowProps {
  readonly item: ShoppingItem;
  readonly leaving: boolean;
  readonly onToggle: (item: ShoppingItem) => void;
  readonly onRemove: (item: ShoppingItem) => void;
}

/** Ligne compacte d'un article : rond, emoji, nom, quantité à droite. Toute la ligne est la case. */
function ShoppingRow({ item, leaving, onToggle, onRemove }: RowProps) {
  const parts = itemParts(item);
  const name = capitalize(parts.name);
  const accessibleName = parts.amount === undefined ? name : `${name}, ${parts.amount}`;
  const emoji = ingredientEmoji(item.name) ?? SECTION_EMOJIS[item.section];
  const checked = item.checked;
  return (
    <li
      className={`${styles.row} ${checked ? styles.checked : ''} ${leaving ? styles.leaving : ''}`}
    >
      <label className={styles.rowLabel}>
        <input
          type="checkbox"
          className={styles.rowBox}
          checked={checked}
          aria-label={accessibleName}
          onChange={() => {
            onToggle(item);
          }}
        />
        <span className={styles.tick} aria-hidden="true">
          <CheckIcon size={14} />
        </span>
        <span className={styles.emoji} aria-hidden="true">
          {emoji}
        </span>
        <span className={styles.rowName} aria-hidden="true">
          {name}
        </span>
        {parts.amount !== undefined && (
          <span className={styles.rowQty} aria-hidden="true">
            {parts.amount}
          </span>
        )}
      </label>
      {item.manual && (
        <button
          type="button"
          className={styles.remove}
          aria-label={`Supprimer ${itemText(item)}`}
          onClick={() => {
            onRemove(item);
          }}
        >
          <TrashIcon size={16} />
        </button>
      )}
    </li>
  );
}

export function ShoppingPage() {
  const {
    getShoppingList,
    toggleShoppingItem,
    addShoppingItem,
    removeShoppingItem,
    uncheckAllShoppingItems,
    prepareShoppingShare,
    shareShoppingList,
  } = useDependencies();
  const toast = useToast();
  const checkCelebration = useCelebrationCheck();
  const [label, setLabel] = useState('');
  const [aisle, setAisle] = useState<Aisle | ''>('');
  const [resetSeen, setResetSeen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [basketOpen, setBasketOpen] = useState(false);
  /** Mode « En magasin » : texte plus grand, pas d'ajout ni de panier, seulement ce qui reste. */
  const [inStore, setInStore] = useState(false);
  /** Articles qui viennent d'être cochés : ils jouent leur animation avant de rejoindre le panier. */
  const [leaving, setLeaving] = useState<ReadonlySet<string>>(new Set());
  const leaveTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  useEffect(() => {
    const timers = leaveTimers.current;
    return () => {
      timers.forEach((timer) => {
        clearTimeout(timer);
      });
    };
  }, []);
  /** Écritures en cours : la liste est annoncée « occupée » tant qu'elles ne sont pas enregistrées. */
  const [pending, setPending] = useState(0);

  const load = useCallback(() => getShoppingList(), [getShoppingList]);
  const { state, setData } = useAsync<ShoppingResult>(load);

  const apply = async (action: Promise<ShoppingResult>) => {
    setPending((n) => n + 1);
    try {
      setData(await action);
    } catch {
      toast.show('Oups, ça n’a pas fonctionné. Réessaie.', 'error');
    } finally {
      setPending((n) => n - 1);
    }
  };

  /** La case réagit tout de suite ; la réponse du cas d'usage fait foi ensuite. */
  const toggleOptimistically = (key: string) => {
    if (state.status !== 'ready' || state.data.status !== 'ready') return;
    const current = state.data;
    setData({
      ...current,
      list: {
        sections: current.list.sections.map((section) => ({
          ...section,
          items: section.items.map((i) => (i.key === key ? { ...i, checked: !i.checked } : i)),
        })),
      },
    });
  };

  const toggleItem = (item: ShoppingItem) => {
    const checking = !item.checked;
    toggleOptimistically(item.key);
    if (checking && !reducedMotion) {
      setLeaving((set) => new Set(set).add(item.key));
      leaveTimers.current.set(
        item.key,
        setTimeout(() => {
          leaveTimers.current.delete(item.key);
          setLeaving((set) => {
            const next = new Set(set);
            next.delete(item.key);
            return next;
          });
        }, LEAVE_MS),
      );
    }
    void apply(toggleShoppingItem(item.key)).then(() => {
      if (checking) checkCelebration();
    });
  };

  const share = async (options: ShoppingShareOptions) => {
    setShareBusy(true);
    try {
      const result = await shareShoppingList(options);
      // `shared` : la feuille de partage du système a fait le travail ; `cancelled` : la personne
      // a renoncé, on laisse la feuille ouverte sans rien dire.
      if (result === 'cancelled') return;
      setSharing(false);
      if (result === 'copied') toast.show('Liste copiée', 'success');
      else if (result === 'failed') toast.show('Le partage n’a pas fonctionné.', 'error');
    } finally {
      setShareBusy(false);
    }
  };

  const view: ShoppingView | undefined =
    state.status === 'ready' && state.data.status === 'ready' ? state.data : undefined;
  const sections = view?.list.sections ?? [];
  const items = sections.flatMap((s) => s.items);
  const inBasketItems = items.filter((i) => i.checked && !leaving.has(i.key));
  const inBasket = items.filter((i) => i.checked).length;
  const anyChecked = inBasket > 0;
  /** Une section par rayon, avec les articles encore à acheter (ou qui viennent d'être cochés). */
  const visible = sections
    .map((section) => ({
      section,
      toBuy: section.items.filter((i) => !i.checked || leaving.has(i.key)),
      left: section.items.filter((i) => !i.checked).length,
    }))
    .filter((entry) => entry.toBuy.length > 0);
  const removeItem = (item: ShoppingItem) => {
    void apply(removeShoppingItem(item.key.replace(/^manuel:/, '')));
  };

  /** Fait défiler jusqu'au rayon et y place le focus (clavier et lecteur d'écran). */
  const goToSection = (key: string) => {
    const heading = document.getElementById(sectionDomId(key));
    if (!heading) return;
    heading.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
    heading.focus({ preventScroll: true });
  };

  const submitAdd = (event: React.FormEvent) => {
    event.preventDefault();
    const text = label.trim();
    if (!text) return;
    void apply(addShoppingItem({ label: text, ...(aisle === '' ? {} : { aisle }) })).then(() => {
      toast.show(`« ${text} » ajouté.`, 'success');
    });
    setLabel('');
    setAisle('');
  };

  return (
    <Page
      title="Mes courses"
      subtitle={view ? undefined : 'Rangées par rayon'}
      actions={
        view && (
          <>
            <RoundIconButton
              icon={<ShareIcon />}
              label="Partager"
              onClick={() => {
                setSharing(true);
              }}
            />
            <RoundIconButton
              icon={<MoreIcon />}
              label="Plus d’options"
              onClick={() => {
                setMenu(true);
              }}
            />
          </>
        )
      }
    >
      <div className={styles.root}>
        <div className={styles.head}>
          <FoodSwitch current="courses" remaining={view ? items.length - inBasket : undefined} />
          {view && items.length > 0 && (
            <div className={styles.progress}>
              <p className={styles.progressText}>
                {inBasket === items.length ? (
                  'Tout est dans le panier, bravo !'
                ) : (
                  <>
                    <strong>
                      {inBasket} / {items.length}
                    </strong>
                    <span className="visually-hidden"> dans le panier</span>
                  </>
                )}
              </p>
              <progress
                className={styles.bar}
                max={items.length}
                value={inBasket}
                aria-hidden="true"
              />
              <button
                type="button"
                className={styles.storeMode}
                aria-pressed={inStore}
                onClick={() => {
                  setInStore((on) => !on);
                }}
              >
                <BasketIcon size={16} />
                En magasin
              </button>
            </div>
          )}
        </div>
        {view?.reset && !resetSeen && (
          <Notice
            tone="info"
            emoji={<RecycleIcon size={20} />}
            live
            onDismiss={() => {
              setResetSeen(true);
            }}
          >
            Ton menu a changé : j’ai décoché les ingrédients. Tes ajouts sont toujours là.
          </Notice>
        )}

        {state.status === 'loading' && <p role="status">Un instant…</p>}
        {state.status === 'ready' && !view && (
          <EmptyState emoji={<BasketIcon size={28} />} title="Pas encore de liste">
            Ta liste se remplit toute seule avec ton menu.
          </EmptyState>
        )}

        {view && (
          <>
            {visible.length > 1 && (
              <ScrollArea axis="x" label="Aller au rayon" className={styles.chips}>
                {visible.map(({ section, left }) => (
                  <button
                    key={section.key}
                    type="button"
                    className={styles.chip}
                    aria-label={`${SECTION_SHORT_LABELS[section.key]}, ${left} à acheter`}
                    onClick={() => {
                      goToSection(section.key);
                    }}
                  >
                    <span className={styles.chipEmoji} aria-hidden="true">
                      {SECTION_EMOJIS[section.key]}
                    </span>
                    <span className={styles.chipCount} aria-hidden="true">
                      {left}
                    </span>
                  </button>
                ))}
              </ScrollArea>
            )}
            <div
              data-testid="shopping-list"
              aria-busy={pending > 0}
              className={`${styles.panel} ${inStore ? styles.inStore : ''}`}
            >
              <ScrollArea label="Ma liste de courses" className={styles.scroll}>
                <div className={styles.sections}>
                  {visible.map(({ section, toBuy, left }) => (
                    <section
                      key={section.key}
                      className={styles.group}
                      aria-labelledby={sectionDomId(section.key)}
                    >
                      <h2 id={sectionDomId(section.key)} tabIndex={-1} className={styles.groupHead}>
                        <span aria-hidden="true">{SECTION_EMOJIS[section.key]}</span>
                        <span className={styles.groupTitle}>{SECTION_TITLES[section.key]}</span>
                        <span className={styles.count}>
                          <span className="visually-hidden">, </span>
                          {left}
                          <span className="visually-hidden"> à acheter</span>
                        </span>
                      </h2>
                      <ul className={styles.list}>
                        {toBuy.map((item) => (
                          <ShoppingRow
                            key={item.key}
                            item={item}
                            leaving={leaving.has(item.key)}
                            onToggle={toggleItem}
                            onRemove={removeItem}
                          />
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
                {visible.length === 0 && (
                  <p className={styles.allDone}>
                    <span aria-hidden="true">🎉</span> Tout est dans le panier.
                  </p>
                )}
                {!inStore && (
                  <form className={styles.add} onSubmit={submitAdd}>
                    <input
                      className={styles.addInput}
                      type="text"
                      aria-label="Ajouter un article"
                      placeholder="+ Ajouter un article"
                      autoComplete="off"
                      enterKeyHint="done"
                      value={label}
                      maxLength={MANUAL_ITEM_MAX_LENGTH}
                      onChange={(e) => {
                        setLabel(e.target.value);
                      }}
                    />
                    {label.trim() !== '' && (
                      <>
                        <select
                          className={styles.addAisle}
                          aria-label="Rayon"
                          value={aisle}
                          onChange={(e) => {
                            setAisle(e.target.value as Aisle | '');
                          }}
                        >
                          <option value="">Divers</option>
                          {AISLES.map((a) => (
                            <option key={a} value={a}>
                              {AISLE_LABELS[a]}
                            </option>
                          ))}
                        </select>
                        <button type="submit" className={styles.addButton}>
                          Ajouter
                        </button>
                      </>
                    )}
                  </form>
                )}
                {!inStore && inBasketItems.length > 0 && (
                  <section className={styles.basket}>
                    <h2 className={styles.basketTitle}>
                      <button
                        type="button"
                        className={styles.basketToggle}
                        aria-expanded={basketOpen}
                        aria-controls="panier-liste"
                        onClick={() => {
                          setBasketOpen((open) => !open);
                        }}
                      >
                        Dans le panier ({inBasketItems.length})
                        <ChevronDownIcon size={18} className={styles.chevron} />
                      </button>
                    </h2>
                    <ul id="panier-liste" className={styles.list} hidden={!basketOpen}>
                      {inBasketItems.map((item) => (
                        <ShoppingRow
                          key={item.key}
                          item={item}
                          leaving={false}
                          onToggle={toggleItem}
                          onRemove={removeItem}
                        />
                      ))}
                    </ul>
                  </section>
                )}
              </ScrollArea>
            </div>
          </>
        )}
      </div>

      <Sheet
        open={menu}
        title="Ma liste"
        onClose={() => {
          setMenu(false);
        }}
      >
        <ListGroup label="Options de la liste">
          <ListRow
            icon={<CheckIcon />}
            title="Tout décocher"
            disabled={!anyChecked}
            onClick={() => {
              setMenu(false);
              void apply(uncheckAllShoppingItems());
            }}
          />
        </ListGroup>
      </Sheet>

      <ShareSheet
        open={sharing}
        busy={shareBusy}
        prepare={prepareShoppingShare}
        onShare={(options) => {
          void share(options);
        }}
        onClose={() => {
          setSharing(false);
        }}
      />
    </Page>
  );
}
