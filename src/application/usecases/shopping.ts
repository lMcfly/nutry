import type { ShareResult } from '../ports';
import type { Aisle } from '@domain/recipe';
import {
  EMPTY_SHOPPING_STATE,
  addManualItem,
  buildShoppingList,
  formatShoppingListText,
  manualKey,
  removeManualItem,
  shoppingShareLinks,
  shoppingShareTitle,
  toggleChecked,
  uncheckAll,
} from '@domain/shopping';
import type { ShoppingList, ShoppingState } from '@domain/shopping';
import type { IsoDate } from '@domain/shared';
import { shoppingBasisKey } from '@domain/userdata';
import type { SavedPlan, ShoppingRecord } from '@domain/userdata';
import { recordCompanionActivity } from './companion';
import { NO_PROFILE, loadPlanningContext } from './context';
import type { AppPorts, NoProfile, PlanningContext, SerialRunner } from './context';
import { ensureCurrentPlan } from './plan';

/** Longueur maximale d'un article ajouté à la main. */
export const MANUAL_ITEM_MAX_LENGTH = 80;

export interface ShoppingView {
  readonly status: 'ready';
  readonly weekStart: IsoDate;
  readonly list: ShoppingList;
  /**
   * Vrai une fois quand le menu (ou le foyer, ou les portions) a changé depuis les
   * dernières coches : les ingrédients ont été décochés, les articles manuels gardés.
   */
  readonly reset: boolean;
}

export type ShoppingResult = NoProfile | ShoppingView;

export interface ShoppingUseCases {
  readonly getShoppingList: () => Promise<ShoppingResult>;
  readonly toggleShoppingItem: (key: string) => Promise<ShoppingResult>;
  readonly addShoppingItem: (input: {
    readonly label: string;
    readonly aisle?: Aisle;
  }) => Promise<ShoppingResult>;
  readonly removeShoppingItem: (id: string) => Promise<ShoppingResult>;
  readonly uncheckAllShoppingItems: () => Promise<ShoppingResult>;
  /**
   * Prépare le message de courses (texte, liens `sms:` et `mailto:`) sans rien envoyer :
   * c'est l'aperçu de la feuille « Partager ».
   */
  readonly prepareShoppingShare: (options?: ShoppingShareOptions) => Promise<ShoppingShare>;
  /**
   * Partage la liste (feuille de partage du système, sinon presse-papiers), seulement sur geste
   * de la personne. `cancelled` si elle ferme la feuille de partage : rien à afficher.
   */
  readonly shareShoppingList: (options?: ShoppingShareOptions) => Promise<ShareResult>;
}

export interface ShoppingShareOptions {
  /** Garder les articles déjà cochés, marqués « ✓ » (non par défaut : seulement le reste). */
  readonly includeChecked?: boolean;
}

export type ShoppingShare =
  | NoProfile
  | {
      readonly status: 'ready';
      readonly title: string;
      readonly text: string;
      readonly smsHref: string;
      readonly mailtoHref: string;
      /** Vrai si la feuille de partage du système existe ; sinon le texte est copié. */
      readonly nativeShare: boolean;
    };

interface Loaded {
  readonly ctx: PlanningContext;
  readonly plan: SavedPlan;
  readonly record: ShoppingRecord;
  readonly reset: boolean;
}

function basisOf(ctx: PlanningContext, plan: SavedPlan): string {
  return shoppingBasisKey({
    plan,
    householdSize: ctx.profile.householdSize,
    portionFactor: ctx.portionFactor,
  });
}

/** Garde les articles manuels et leurs coches ; décoche les ingrédients. */
function keepManual(state: ShoppingState): ShoppingState {
  const manualKeys = new Set(state.manualItems.map(manualKey));
  return {
    manualItems: state.manualItems,
    checkedKeys: state.checkedKeys.filter((k) => manualKeys.has(k)),
  };
}

export function createShoppingUseCases(ports: AppPorts, serial: SerialRunner): ShoppingUseCases {
  const load = async (): Promise<Loaded | undefined> => {
    const ctx = await loadPlanningContext(ports);
    if (!ctx) return undefined;
    const { plan } = await ensureCurrentPlan(ports, ctx);
    const basisKey = basisOf(ctx, plan);
    const stored = await ports.shopping.get(plan.weekStart);
    if (stored?.basisKey === basisKey) return { ctx, plan, record: stored, reset: false };
    const record: ShoppingRecord = {
      weekStart: plan.weekStart,
      basisKey,
      state: stored ? keepManual(stored.state) : EMPTY_SHOPPING_STATE,
    };
    await ports.shopping.save(record);
    return {
      ctx,
      plan,
      record,
      // Signalé seulement si des ingrédients cochés ont été décochés.
      reset:
        stored !== undefined && record.state.checkedKeys.length < stored.state.checkedKeys.length,
    };
  };

  const toView = ({ ctx, plan, record, reset }: Loaded): ShoppingView => ({
    status: 'ready',
    weekStart: plan.weekStart,
    reset,
    list: buildShoppingList({
      plan,
      recipes: ctx.recipes,
      householdSize: ctx.profile.householdSize,
      userPortionFactor: ctx.portionFactor,
      state: record.state,
    }),
  });

  const update = (
    change: (state: ShoppingState) => ShoppingState,
    /** Appelé après l'enregistrement d'un changement, toujours dans le verrou sériel. */
    afterChange?: (before: ShoppingState, after: ShoppingState) => Promise<void>,
  ): Promise<ShoppingResult> =>
    serial(async () => {
      const loaded = await load();
      if (!loaded) return NO_PROFILE;
      const record = { ...loaded.record, state: change(loaded.record.state) };
      if (record.state !== loaded.record.state) {
        await ports.shopping.save(record);
        await afterChange?.(loaded.record.state, record.state);
      }
      return toView({ ...loaded, record });
    });

  const newItemId = (): string =>
    `${ports.clock.now().getTime().toString(36)}-${Math.floor(ports.random.next() * 2 ** 32).toString(36)}`;

  const prepareShoppingShare: ShoppingUseCases['prepareShoppingShare'] = async (options = {}) => {
    const loaded = await serial(load);
    if (!loaded) return NO_PROFILE;
    const title = shoppingShareTitle(loaded.plan.weekStart);
    const text = formatShoppingListText(toView(loaded).list, {
      title,
      includeChecked: options.includeChecked ?? false,
    });
    const links = shoppingShareLinks(title, text);
    return {
      status: 'ready',
      title,
      text,
      smsHref: links.sms,
      mailtoHref: links.mailto,
      nativeShare: ports.sharer.nativeShare,
    };
  };

  return {
    getShoppingList: () =>
      serial(async () => {
        const loaded = await load();
        return loaded ? toView(loaded) : NO_PROFILE;
      }),

    // Seul le fait de COCHER est un geste pour la série (pas décocher).
    toggleShoppingItem: (key) =>
      update(
        (state) => toggleChecked(state, key),
        async (before, after) => {
          if (after.checkedKeys.includes(key) && !before.checkedKeys.includes(key)) {
            await recordCompanionActivity(ports, { kind: 'courses' });
          }
        },
      ),

    addShoppingItem: ({ label, aisle }) =>
      update((state) =>
        addManualItem(state, {
          id: newItemId(),
          label: label.trim().slice(0, MANUAL_ITEM_MAX_LENGTH),
          ...(aisle ? { aisle } : {}),
        }),
      ),

    removeShoppingItem: (id) => update((state) => removeManualItem(state, id)),

    uncheckAllShoppingItems: () => update(uncheckAll),

    prepareShoppingShare,

    async shareShoppingList(options) {
      const share = await prepareShoppingShare(options);
      return share.status === 'ready' ? ports.sharer.share(share.text) : 'failed';
    },
  };
}
