import type { IsoDate } from '../shared';
import { activeEvent } from './events';
import { HOME_ITEMS, ROOM_SLOTS, SHOP_ITEMS } from './home.catalog';
import { HOME_TEXTS, STARTER_ITEMS } from './home.constants';
import { isRoomUnlocked } from './levels';
import type {
  BuyRefusal,
  HomeItem,
  HomeItemId,
  HomeProgress,
  HomeState,
  HomeUnlock,
  PlaceRefusal,
  RoomId,
  ShopItem,
  ShopItemId,
  SlotId,
} from './home.types';

export function findShopItem(id: string): ShopItem | undefined {
  return SHOP_ITEMS.find((item) => item.id === id);
}

export function findHomeItem(id: string): HomeItem | undefined {
  return HOME_ITEMS.find((item) => item.id === id);
}

/** Un palier est-il atteint ? */
export function isUnlockReached(unlock: HomeUnlock, progress: HomeProgress): boolean {
  switch (unlock.kind) {
    case 'serie':
      return progress.best >= unlock.days;
    case 'seances':
      return progress.sessions >= unlock.count;
    case 'recettes':
      return progress.recipesTried >= unlock.count;
    case 'quiz':
      return progress.quizCorrect >= unlock.count;
    case 'niveau':
      return progress.level >= unlock.level;
  }
}

/** Objet possédé : offert au départ, acheté, ou palier atteint (dérivé : rien ne se reperd). */
export function isOwned(item: ShopItem, state: HomeState, progress: HomeProgress): boolean {
  if (item.kind === 'deco' && STARTER_ITEMS.includes(item.id)) return true;
  if (item.acquisition.kind === 'palier') return isUnlockReached(item.acquisition.unlock, progress);
  return state.owned.includes(item.id);
}

/** Tout ce que la personne possède, dans l'ordre du catalogue. */
export function ownedItems(state: HomeState, progress: HomeProgress): readonly ShopItem[] {
  return SHOP_ITEMS.filter((item) => isOwned(item, state, progress));
}

/** Tenues achetées (pour `equip` du compagnon). */
export function ownedOutfitIds(state: HomeState): readonly ShopItemId[] {
  return state.owned.filter((id) => findShopItem(id)?.kind === 'tenue');
}

export type BuyResult =
  | { readonly ok: true; readonly state: HomeState; readonly item: ShopItem }
  | { readonly ok: false; readonly reason: BuyRefusal; readonly message: string };

const refuseBuy = (reason: BuyRefusal): BuyResult => ({
  ok: false,
  reason,
  message: HOME_TEXTS.refused[reason],
});

/** Un objet limité est-il en vente le jour `day` (son événement est en cours) ? */
export function isInSeason(item: ShopItem, day: IsoDate | undefined): boolean {
  if (item.event === undefined) return true;
  return day !== undefined && activeEvent(day)?.id === item.event;
}

/**
 * Achète un objet à prix : solde suffisant, pas déjà possédé, pas un objet à palier ; un objet
 * limité seulement pendant son événement (`day`, jour local). Une fois acheté, il est gardé pour
 * toujours.
 */
export function buy(
  state: HomeState,
  id: string,
  progress: HomeProgress,
  day?: IsoDate,
): BuyResult {
  const item = findShopItem(id);
  if (!item) return refuseBuy('inconnu');
  if (isOwned(item, state, progress)) return refuseBuy('deja-possede');
  if (item.acquisition.kind === 'palier') return refuseBuy('palier');
  if (!isInSeason(item, day)) return refuseBuy('hors-saison');
  if (state.seeds < item.acquisition.seeds) return refuseBuy('graines');
  return {
    ok: true,
    item,
    state: {
      ...state,
      seeds: state.seeds - item.acquisition.seeds,
      owned: [...state.owned, item.id],
    },
  };
}

export type PlaceResult =
  | { readonly ok: true; readonly state: HomeState }
  | { readonly ok: false; readonly reason: PlaceRefusal; readonly message: string };

const refusePlace = (reason: PlaceRefusal): PlaceResult => ({
  ok: false,
  reason,
  message: HOME_TEXTS.refused[reason],
});

/** Vérifie un placement sans rien changer (`undefined` : valide). */
export function placementIssue(
  state: HomeState,
  room: RoomId,
  slot: SlotId,
  itemId: HomeItemId | undefined,
  progress: HomeProgress,
): PlaceRefusal | undefined {
  if (!isRoomUnlocked(room, progress.level)) return 'piece-verrouillee';
  if (!ROOM_SLOTS[room].includes(slot)) return 'emplacement';
  if (itemId === undefined) return undefined;
  const item = findHomeItem(itemId);
  if (!item || !isOwned(item, state, progress)) return 'non-possede';
  if (!item.slots.includes(slot)) return 'incompatible';
  if (item.rooms !== undefined && !item.rooms.includes(room)) return 'incompatible';
  return undefined;
}

/**
 * Pose `itemId` dans l'emplacement (ou le vide avec `undefined`). Un objet n'occupe qu'un
 * emplacement par pièce : le poser ailleurs libère l'ancien.
 */
export function place(
  state: HomeState,
  room: RoomId,
  slot: SlotId,
  itemId: HomeItemId | undefined,
  progress: HomeProgress,
): PlaceResult {
  const issue = placementIssue(state, room, slot, itemId, progress);
  if (issue) return refusePlace(issue);
  const layout: Partial<Record<SlotId, HomeItemId>> = {};
  for (const [key, value] of Object.entries(state.rooms[room] ?? {}) as [SlotId, HomeItemId][]) {
    if (key !== slot && value !== itemId) layout[key] = value;
  }
  if (itemId !== undefined) layout[slot] = itemId;
  return { ok: true, state: { ...state, rooms: { ...state.rooms, [room]: layout } } };
}

/** Plantes possédées (succès « jardinier »). */
export function plantCount(state: HomeState, progress: HomeProgress): number {
  return ownedItems(state, progress).filter((item) => item.kind === 'deco' && item.plant === true)
    .length;
}

/** Achats (hors objets offerts au départ et paliers). */
export function purchaseCount(state: HomeState): number {
  return state.owned.length;
}
