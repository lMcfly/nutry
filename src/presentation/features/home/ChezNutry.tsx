import { useState } from 'react';
import type { CompanionView, HomeView } from '@application/usecases';
import { ROOM_SLOTS, SLOT_LABELS, findHomeItem } from '@domain/home';
import type { HomeItemId, RoomId, SlotId } from '@domain/home';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { BasketIcon, PaletteIcon, StarIcon, TargetIcon } from '../../components/icons';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useCelebrationCheck } from '../companion/Celebration';
import { CustomizeSheet } from '../companion/CustomizeSheet';
import { ProgressSheets, useProgressData } from '../progress/ProgressCards';
import type { ProgressSheetId } from '../progress/ProgressCards';
import type { FixtureId } from './geometry';
import { HomeRoom } from './HomeRoom';
import {
  LevelBar,
  MissionList,
  MissionsSheet,
  RoomSwitcher,
  SeriesSheet,
  SportCornerSheet,
  TrophiesSheet,
  useDeclareMission,
} from './HomeSheets';
import { seedsText } from './homeLabels';
import { ShopSheet } from './ShopSheet';
import styles from './ChezNutry.module.css';

type HomeSheet = 'boutique' | 'missions' | 'succes' | 'nutry' | 'serie' | 'sport';

/** Surfaces : un seul emplacement possible, l'objet se pose directement. */
const SURFACES: readonly SlotId[] = ['murs', 'sol', 'fenetre'];

interface ChezNutryProps {
  readonly home: HomeView;
  readonly companion: CompanionView;
  readonly onHome: (home: HomeView) => void;
  readonly onCompanion: (companion: CompanionView) => void;
}

/**
 * L'appartement de Nutry (ADR 0016) : sélecteur de pièces, la pièce vivante, niveau et
 * graines, puis Boutique, Missions, Succès et Nutry. Les objets de progrès ouvrent leurs feuilles.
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

  const current = home.rooms.find((r) => r.id === room) ?? home.rooms[0];
  const pending = home.daily.filter((m) => !m.done).length;
  const next = home.daily.find((m) => !m.done);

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
    const target = item.slots.some((s) => ROOM_SLOTS[room].includes(s)) ? room : 'salon';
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

  return (
    <section className={styles.home} aria-label="Chez Nutry">
      <div className={styles.main}>
        {placing && placingItem ? (
          <div className={styles.placing} role="status">
            <span>
              Où poser <strong>{placingItem.label.toLowerCase()}</strong> ? Touche un emplacement :{' '}
              {placing.slots.map((s) => SLOT_LABELS[s]).join(', ')}.
            </span>
            <Button
              small
              variant="ghost"
              onClick={() => {
                setPlacing(undefined);
              }}
            >
              Annuler
            </Button>
          </div>
        ) : (
          <RoomSwitcher home={home} value={room} onChange={setRoom} />
        )}
        {current && (
          <HomeRoom
            room={current.id}
            layout={current.layout}
            period={home.period}
            season={home.season}
            fixtures={home.fixtures}
            companion={companion}
            onFixture={openFixture}
            placing={placing}
            onPlace={(slot) => {
              if (placing) void place(current.id, slot, placing.itemId);
            }}
          />
        )}
      </div>

      <div className={styles.side}>
        <div className={styles.status}>
          <span className={styles.level} aria-hidden="true">
            Niv. {home.level}
          </span>
          <LevelBar home={home} />
          <span
            className={styles.seeds}
            role="img"
            aria-label={`Tu as ${seedsText(home.seeds)}`}
            data-seeds={home.seeds}
            data-testid="seeds"
          >
            <span aria-hidden="true">🌱</span> {home.seeds}
          </span>
        </div>

        {!wide && next && (
          <div className={styles.next}>
            <MissionList missions={[next]} onDeclare={declare} />
          </div>
        )}

        {wide && (
          <section className={styles.today} aria-labelledby="today-title">
            <h2 id="today-title" className={styles.todayTitle}>
              Missions du jour
            </h2>
            <MissionList missions={home.daily} onDeclare={declare} />
          </section>
        )}

        <div className={styles.actions}>
          <button
            type="button"
            className={styles.action}
            onClick={() => {
              setSheet('boutique');
            }}
          >
            <BasketIcon />
            Boutique
          </button>
          <button
            type="button"
            className={styles.action}
            aria-label={pending > 0 ? `Missions, ${pending} à faire aujourd’hui` : 'Missions'}
            onClick={() => {
              setSheet('missions');
            }}
          >
            <span className={styles.iconWrap}>
              <TargetIcon />
              {pending > 0 && (
                <span className={styles.badge} aria-hidden="true">
                  {pending}
                </span>
              )}
            </span>
            Missions
          </button>
          <button
            type="button"
            className={styles.action}
            onClick={() => {
              setSheet('succes');
            }}
          >
            <StarIcon />
            Succès
          </button>
          <button
            type="button"
            className={styles.action}
            aria-label="Personnaliser Nutry"
            onClick={() => {
              setSheet('nutry');
            }}
          >
            <PaletteIcon />
            Nutry
          </button>
        </div>
      </div>

      <ShopSheet
        open={sheet === 'boutique'}
        home={home}
        room={room}
        companion={companion}
        onClose={() => {
          setSheet(undefined);
        }}
        onChange={onHome}
        onCompanion={onCompanion}
        onPlace={startPlacing}
      />
      <MissionsSheet
        open={sheet === 'missions'}
        home={home}
        onChange={onHome}
        onClose={() => {
          setSheet(undefined);
        }}
      />
      <TrophiesSheet
        open={sheet === 'succes'}
        home={home}
        onClose={() => {
          setSheet(undefined);
        }}
      />
      <SeriesSheet
        open={sheet === 'serie'}
        companion={companion}
        onClose={() => {
          setSheet(undefined);
        }}
      />
      <SportCornerSheet
        open={sheet === 'sport'}
        home={home}
        onClose={() => {
          setSheet(undefined);
        }}
      />
      <CustomizeSheet
        open={sheet === 'nutry'}
        companion={companion}
        onClose={() => {
          setSheet(undefined);
        }}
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
