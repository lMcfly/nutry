import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CompanionView, HomeView } from '@application/usecases';
import { ROOM_SLOTS, SLOT_LABELS, findHomeItem } from '@domain/home';
import type { HomeItemId, RoomId, SlotId } from '@domain/home';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useCelebrationCheck } from '../companion/Celebration';
import { CustomizeSheet } from '../companion/CustomizeSheet';
import { ProgressSheets, useProgressData } from '../progress/ProgressCards';
import type { ProgressSheetId } from '../progress/ProgressCards';
import { MealCarousel } from '../week/MealCarousel';
import type { FixtureId, Insets } from './geometry';
import { Dock, LockedRoom, MissionBubble, RoomDots, StatusPills } from './HomeHud';
import { roomLabel } from './homeLabels';
import type { DockAction } from './HomeHud';
import { HomeRoom } from './HomeRoom';
import {
  MissionList,
  MissionsSheet,
  SeriesSheet,
  SportCornerSheet,
  TrophiesSheet,
  TrophyShelf,
  useDeclareMission,
} from './HomeSheets';
import { ShopSheet } from './ShopSheet';
import styles from './ChezNutry.module.css';

type HomeSheet = DockAction | 'serie' | 'sport';

/** Surfaces : un seul emplacement possible, l'objet se pose directement. */
const SURFACES: readonly SlotId[] = ['murs', 'sol', 'fenetre'];

interface ChezNutryProps {
  readonly home: HomeView;
  readonly companion: CompanionView;
  readonly onHome: (home: HomeView) => void;
  readonly onCompanion: (companion: CompanionView) => void;
}

/** Hauteur des bandeaux flottants (haut et bas) : la pièce s'y prolonge sans s'y cacher. */
function useInsets(): [React.RefObject<HTMLDivElement>, React.RefObject<HTMLDivElement>, Insets] {
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const [insets, setInsets] = useState<Insets>({ top: 0, bottom: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const t = top.current?.offsetHeight ?? 0;
      const b = bottom.current?.offsetHeight ?? 0;
      setInsets((i) => (i.top === t && i.bottom === b ? i : { top: t, bottom: b }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    if (top.current) observer.observe(top.current);
    if (bottom.current) observer.observe(bottom.current);
    return () => {
      observer.disconnect();
    };
  }, []);
  return [top, bottom, insets];
}

/**
 * L'appartement de Nutry (ADR 0016) : la pièce occupe tout l'écran, on glisse d'une pièce à
 * l'autre ; par-dessus, des pastilles (niveau, graines), la mission du jour dans une petite
 * bulle, les points des pièces et un dock (Boutique, Missions, Succès, Nutry). Sur ordinateur,
 * un panneau compact à droite garde les missions du jour et la vitrine des succès.
 */
export function ChezNutry({ home, companion, onHome, onCompanion }: ChezNutryProps) {
  const { placeHomeItem } = useDependencies();
  const toast = useToast();
  const celebrate = useCelebrationCheck();
  const wide = useMediaQuery('(min-width: 1000px) and (min-height: 540px)');
  const progress = useProgressData();
  const [room, setRoom] = useState<RoomId>('salon');
  const [sheet, setSheet] = useState<HomeSheet | undefined>();
  const [progressSheet, setProgressSheet] = useState<ProgressSheetId | undefined>();
  const [placing, setPlacing] = useState<{ itemId: HomeItemId; slots: readonly SlotId[] }>();
  const declare = useDeclareMission(onHome);
  const [hudTop, hudBottom, insets] = useInsets();

  const current = home.rooms.find((r) => r.id === room);
  const openRoom: RoomId = current?.unlocked ? room : 'salon';
  const pending = home.daily.filter((m) => !m.done).length;
  const next = home.daily.find((m) => !m.done);
  const items = useMemo(
    () => home.rooms.map((r) => ({ id: r.id, label: roomLabel(r) })),
    [home.rooms],
  );

  const place = async (target: RoomId, slot: SlotId, itemId: HomeItemId) => {
    const result = await placeHomeItem({ room: target, slot, itemId });
    setPlacing(undefined);
    if (result.status === 'ok') {
      onHome(result.home);
      toast.show(`${findHomeItem(itemId)?.label ?? 'L’objet'} est en place !`, 'success');
      celebrate();
    } else {
      toast.show(result.message, 'error');
    }
  };

  const startPlacing = (itemId: HomeItemId) => {
    const item = findHomeItem(itemId);
    setSheet(undefined);
    if (!item) return;
    // Pièce affichée si elle a un emplacement compatible, sinon le salon.
    const target = item.slots.some((s) => ROOM_SLOTS[openRoom].includes(s)) ? openRoom : 'salon';
    setRoom(target);
    const slots = item.slots.filter((s) => ROOM_SLOTS[target].includes(s));
    const only = slots[0];
    if (slots.length === 1 && only !== undefined && SURFACES.includes(only)) {
      void place(target, only, itemId);
      return;
    }
    setPlacing({ itemId, slots });
  };

  const openFixture = (id: FixtureId) => {
    if (id === 'calendrier') setSheet('serie');
    else if (id === 'sport') setSheet('sport');
    else setProgressSheet(id === 'semaine' ? 'equilibre' : id === 'favoris' ? 'favoris' : 'mesure');
  };

  const placingItem = placing ? findHomeItem(placing.itemId) : undefined;
  const close = () => {
    setSheet(undefined);
  };

  return (
    <section className={styles.home} aria-label="Chez Nutry">
      <div className={styles.scene}>
        <MealCarousel
          items={items}
          activeId={room}
          onActiveChange={(id) => {
            if (!placing) setRoom(id as RoomId);
          }}
          label="L’appartement de Nutry"
          itemRole="pièce"
          testId="rooms"
          className={styles.rooms}
          renderItem={(id, active) => {
            const r = home.rooms.find((x) => x.id === id);
            if (!r) return null;
            return (
              <div className={styles.card} data-active={active}>
                {r.unlocked ? (
                  <HomeRoom
                    room={r.id}
                    layout={r.layout}
                    period={home.period}
                    season={home.season}
                    fixtures={home.fixtures}
                    companion={companion}
                    onFixture={openFixture}
                    active={active}
                    insets={insets}
                    placing={active ? placing : undefined}
                    onPlace={(slot) => {
                      if (placing) void place(r.id, slot, placing.itemId);
                    }}
                  />
                ) : (
                  <LockedRoom room={r} />
                )}
              </div>
            );
          }}
        />

        <div ref={hudTop} className={styles.hudTop}>
          <StatusPills home={home} />
          {placing && placingItem ? (
            <div className={styles.placing} role="status">
              <span>
                Où poser <strong>{placingItem.label.toLowerCase()}</strong> ? Touche un emplacement
                : {placing.slots.map((s) => SLOT_LABELS[s]).join(', ')}.
              </span>
              <Button
                small
                variant="secondary"
                onClick={() => {
                  setPlacing(undefined);
                }}
              >
                Annuler
              </Button>
            </div>
          ) : (
            !wide && next && <MissionBubble key={next.id} mission={next} onDeclare={declare} />
          )}
        </div>

        <div ref={hudBottom} className={styles.hudBottom}>
          <RoomDots
            home={home}
            value={room}
            onChange={(id) => {
              if (!placing) setRoom(id);
            }}
          />
          <Dock pending={pending} onOpen={setSheet} />
        </div>
      </div>

      {wide && (
        <aside className={styles.panel} aria-label="Missions et succès">
          <section className={styles.panelCard} aria-labelledby="today-title">
            <h2 id="today-title" className={styles.panelTitle}>
              Missions du jour
            </h2>
            <MissionList missions={home.daily} onDeclare={declare} compact />
          </section>
          <section className={styles.panelCard} aria-labelledby="shelf-title">
            <h2 id="shelf-title" className={styles.panelTitle}>
              Mes succès
            </h2>
            <TrophyShelf home={home} />
          </section>
        </aside>
      )}

      <ShopSheet
        open={sheet === 'boutique'}
        home={home}
        room={openRoom}
        companion={companion}
        onClose={close}
        onChange={onHome}
        onCompanion={onCompanion}
        onPlace={startPlacing}
      />
      <MissionsSheet open={sheet === 'missions'} home={home} onChange={onHome} onClose={close} />
      <TrophiesSheet open={sheet === 'succes'} home={home} onClose={close} />
      <SeriesSheet open={sheet === 'serie'} companion={companion} onClose={close} />
      <SportCornerSheet open={sheet === 'sport'} home={home} onClose={close} />
      <CustomizeSheet
        open={sheet === 'nutry'}
        companion={companion}
        onClose={close}
        onSaved={onCompanion}
      />
      {progress.state.status === 'ready' && (
        <ProgressSheets
          data={progress.state.data}
          sheet={progressSheet}
          onOpen={setProgressSheet}
          onChange={progress.reload}
        />
      )}
    </section>
  );
}
