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
import { unlockText } from './homeLabels';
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
  const [category, setCategory] = useState<ItemCategory>('meubles');
  const [selected, setSelected] = useState<ShopItemId | undefined>();
  const [busy, setBusy] = useState(false);
  const [previewRef, previewView] = useSceneView<HTMLDivElement>();

  useEffect(() => {
    if (open) setSelected(undefined);
  }, [open]);

  const entries = useMemo(
    () => home.shop.filter((entry) => entry.item.category === category),
    [home.shop, category],
  );
  const entry = home.shop.find((e) => e.item.id === selected);
  const item = entry?.item;

  // Aperçu : l'objet dans son premier emplacement compatible de la pièce affichée.
  const previewRoom: RoomId =
    item?.kind === 'deco' && !item.slots.some((s) => ROOM_SLOTS[room].includes(s)) ? 'salon' : room;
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
          {item?.kind === 'tenue' || category === 'tenues' ? (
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
              className={styles.previewRoom}
            />
          )}
        </div>
        <ScrollArea label="Catégories" axis="x" className={styles.categories}>
          {ITEM_CATEGORIES.map((c) => (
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
              {CATEGORY_LABELS[c]}
            </button>
          ))}
        </ScrollArea>
        <ScrollArea label={`Objets : ${CATEGORY_LABELS[category]}`} className={styles.gridArea}>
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
                    {e.status !== 'owned' && !e.unlock && ' 🌱'}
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
