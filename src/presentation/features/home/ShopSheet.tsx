import { useEffect, useId, useMemo, useState } from 'react';
import type { CompanionView, HomeView, ShopEntry } from '@application/usecases';
import { COMPANION_ACCESSORIES } from '@domain/companion';
import type { AccessorySlot, CompanionLook } from '@domain/companion';
import { CATEGORY_LABELS, ITEM_CATEGORIES, ROOM_SLOTS } from '@domain/home';
import type { HomeItemId, ItemCategory, RoomId, ShopItemId } from '@domain/home';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { ScrollArea } from '../../components/ScrollArea';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { LockIcon } from '../../components/icons';
import { unlockHint } from '../../i18n/labels';
import { useCelebrationCheck } from '../companion/Celebration';
import { Nutry } from '../companion/Nutry';
import { ItemThumb } from './drawings';
import { daysLeftText, unlockText } from './homeLabels';
import { Room } from './Room';
import { useSceneView } from './useSceneView';
import styles from './ShopSheet.module.css';

interface ShopSheetProps {
  readonly open: boolean;
  readonly home: HomeView;
  readonly room: RoomId;
  readonly companion: CompanionView;
  readonly onClose: () => void;
  readonly onChange: (home: HomeView) => void;
  readonly onCompanion: (companion: CompanionView) => void;
  /** Placer un objet possédé : la feuille se ferme, la pièce propose ses emplacements. */
  readonly onPlace: (itemId: HomeItemId) => void;
}

/** Accessoires sportifs (ADR 0015), présentés dans « Tenues » avec leur palier de séances. */
const SPORT_OUTFITS = COMPANION_ACCESSORIES.filter((a) => a.unlockAt.kind === 'seances');

/** Tenue posée sur Nutry pour l'aperçu. */
function tryOn(look: CompanionLook, id: string): CompanionLook {
  const accessory = COMPANION_ACCESSORIES.find((a) => a.id === id);
  if (!accessory) return look;
  const slot: AccessorySlot = accessory.slot;
  return { ...look, accessories: { ...look.accessories, [slot]: id } };
}

function priceLabel(entry: ShopEntry): string {
  if (entry.status === 'owned') return 'À toi';
  if (entry.status === 'hors-saison') return 'Hors saison';
  if (entry.unlock) return unlockText(entry.unlock);
  return entry.item.acquisition.kind === 'prix' ? `${entry.item.acquisition.seeds}` : '';
}

/**
 * Boutique de Chez Nutry : catégories, aperçu en direct dans la pièce (ou sur Nutry pour une
 * tenue), achat en graines, puis « Placer » (ou « Porter » pour une tenue).
 */
export function ShopSheet({
  open,
  home,
  room,
  companion,
  onClose,
  onChange,
  onCompanion,
  onPlace,
}: ShopSheetProps) {
  const { buyHomeItem, customizeCompanion } = useDependencies();
  const toast = useToast();
  const celebrate = useCelebrationCheck();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const seasonal = home.event !== undefined;
  const [category, setCategory] = useState<ItemCategory>(seasonal ? 'noel' : 'meubles');
  const [selected, setSelected] = useState<ShopItemId | undefined>();
  const [busy, setBusy] = useState(false);
  const [previewRef, previewView] = useSceneView<HTMLDivElement>();

  useEffect(() => {
    if (open) setSelected(undefined);
  }, [open]);

  // Édition de saison : en tête pendant l'événement ; ensuite, seulement si on en possède un objet.
  const categories = useMemo(() => {
    const ownsSeasonal = home.shop.some((e) => e.item.category === 'noel' && e.status === 'owned');
    const list = ITEM_CATEGORIES.filter((c) => c !== 'noel' || seasonal || ownsSeasonal);
    return seasonal ? ['noel' as const, ...list.filter((c) => c !== 'noel')] : list;
  }, [home.shop, seasonal]);

  const entries = useMemo(
    () => home.shop.filter((entry) => entry.item.category === category),
    [home.shop, category],
  );
  const entry = home.shop.find((e) => e.item.id === selected);
  const item = entry?.item;

  // Aperçu : l'objet dans son premier emplacement compatible de la pièce affichée.
  const fitsRoom = (r: RoomId) =>
    item?.kind !== 'deco' ||
    (item.slots.some((s) => ROOM_SLOTS[r].includes(s)) &&
      (item.rooms === undefined || item.rooms.includes(r)));
  const previewRoom: RoomId = fitsRoom(room)
    ? room
    : item?.kind === 'deco' && item.rooms?.[0]
      ? item.rooms[0]
      : 'salon';
  const layout = home.rooms.find((r) => r.id === previewRoom)?.layout ?? {};
  const previewSlot =
    item?.kind === 'deco' ? item.slots.find((s) => ROOM_SLOTS[previewRoom].includes(s)) : undefined;
  const previewLayout =
    item?.kind === 'deco' && previewSlot ? { ...layout, [previewSlot]: item.id } : layout;

  const buy = async () => {
    if (!item) return;
    setBusy(true);
    try {
      const result = await buyHomeItem(item.id);
      if (result.status === 'ok') {
        onChange(result.home);
        toast.show(`${item.label} : c’est à toi !`, 'success');
        celebrate();
      } else {
        toast.show(result.message, 'error');
      }
    } catch {
      toast.show('Oups, l’achat n’a pas fonctionné. Réessaie.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const wear = async () => {
    if (!item) return;
    setBusy(true);
    try {
      const result = await customizeCompanion(tryOn(companion.look, item.id));
      if (result.status === 'saved') {
        onCompanion(result.companion);
        toast.show(`Nutry porte : ${item.label.toLowerCase()} !`, 'success');
      } else {
        toast.show(result.message, 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const action = (() => {
    if (!entry || !item)
      return <p className={styles.hint}>Touche un objet pour le voir chez Nutry.</p>;
    if (entry.status === 'owned') {
      return item.kind === 'deco' ? (
        <Button
          block
          onClick={() => {
            onPlace(item.id);
          }}
        >
          Placer : {item.label}
        </Button>
      ) : (
        <Button block disabled={busy} onClick={() => void wear()}>
          Porter : {item.label}
        </Button>
      );
    }
    if (entry.status === 'hors-saison') {
      return (
        <Button block disabled>
          Revient avec sa saison : {item.label}
        </Button>
      );
    }
    if (entry.status === 'locked') {
      return (
        <Button block disabled>
          Se débloque {entry.unlock ? unlockText(entry.unlock) : ''}
        </Button>
      );
    }
    const price = item.acquisition.kind === 'prix' ? item.acquisition.seeds : 0;
    return entry.status === 'buyable' ? (
      <Button block disabled={busy} onClick={() => void buy()}>
        Acheter : {item.label}, {price} graines
      </Button>
    ) : (
      <Button block disabled>
        Encore {price - home.seeds} graines pour {item.label.toLowerCase()}
      </Button>
    );
  })();

  return (
    <Sheet
      open={open}
      variant="full"
      title="Boutique"
      description={`Tu as ${home.seeds} graines 🌱`}
      onClose={onClose}
      footer={action}
    >
      <div className={styles.layout}>
        <div ref={previewRef} className={styles.preview} data-testid="shop-preview">
          {item?.kind === 'tenue' || (category === 'tenues' && !item) ? (
            <div className={styles.nutryPreview}>
              <Nutry
                look={item ? tryOn(companion.look, item.id) : companion.look}
                mood="joyeux"
                size="l"
              />
            </div>
          ) : (
            <Room
              room={previewRoom}
              layout={previewLayout}
              period={home.period === 'nuit' ? 'soir' : home.period}
              season={home.season}
              view={previewView}
              festive={home.event !== undefined && home.seasonal.decor}
              className={styles.previewRoom}
            />
          )}
        </div>
        <ScrollArea label="Catégories" axis="x" className={styles.categories}>
          {categories.map((c) => (
            <button
              key={c}
              type="button"
              className={styles.chip}
              aria-pressed={category === c}
              onClick={() => {
                setCategory(c);
                setSelected(undefined);
              }}
            >
              {c === 'noel' && home.event ? `${home.event.emoji} ` : ''}
              {CATEGORY_LABELS[c]}
            </button>
          ))}
        </ScrollArea>
        <ScrollArea label={`Objets : ${CATEGORY_LABELS[category]}`} className={styles.gridArea}>
          {category === 'noel' && (
            <p className={styles.edition} data-testid="edition-noel">
              <span className={styles.editionTag}>Édition Noël</span>
              <span>
                {home.event
                  ? `${daysLeftText(home.event.daysLeft)}. Ce que tu achètes reste à toi pour toujours.`
                  : 'Tes objets de Noël restent à toi pour toujours. Les autres reviendront avec la saison.'}
              </span>
            </p>
          )}
          <ul className={styles.grid}>
            {entries.map((e) => (
              <li key={e.item.id}>
                <button
                  type="button"
                  className={styles.card}
                  aria-pressed={selected === e.item.id}
                  aria-label={`${e.item.label}, ${
                    e.status === 'owned'
                      ? 'à toi'
                      : e.status === 'hors-saison'
                        ? 'hors saison'
                        : e.unlock
                          ? `se débloque ${unlockText(e.unlock)}`
                          : `${priceLabel(e)} graines`
                  }`}
                  data-status={e.status}
                  onClick={() => {
                    setSelected(e.item.id);
                  }}
                >
                  <span className={styles.thumb} aria-hidden="true">
                    {e.item.kind === 'deco' ? (
                      <ItemThumb
                        id={e.item.id}
                        uid={`${uid}${e.item.id}`}
                        className={styles.thumbSvg}
                      />
                    ) : (
                      <span className={styles.emoji}>{e.item.emoji}</span>
                    )}
                  </span>
                  <span className={styles.name}>{e.item.label}</span>
                  <span className={styles.price} aria-hidden="true">
                    {e.status === 'locked' && <LockIcon size={12} />}
                    {priceLabel(e)}
                    {e.status !== 'owned' && e.status !== 'hors-saison' && !e.unlock && ' 🌱'}
                  </span>
                </button>
              </li>
            ))}
            {category === 'tenues' &&
              SPORT_OUTFITS.map((accessory) => {
                const owned = companion.unlocked.some((u) => u.id === accessory.id);
                return (
                  <li key={accessory.id}>
                    <div
                      className={styles.card}
                      data-status={owned ? 'owned' : 'locked'}
                      role="group"
                      aria-label={`${accessory.label}, ${owned ? 'à toi' : `se débloque ${unlockHint(accessory)}`}`}
                    >
                      <span className={styles.thumb} aria-hidden="true">
                        <span className={styles.emoji}>{accessory.emoji}</span>
                      </span>
                      <span className={styles.name}>{accessory.label}</span>
                      <span className={styles.price} aria-hidden="true">
                        {owned ? 'À toi' : unlockHint(accessory)}
                      </span>
                    </div>
                  </li>
                );
              })}
          </ul>
        </ScrollArea>
      </div>
    </Sheet>
  );
}
