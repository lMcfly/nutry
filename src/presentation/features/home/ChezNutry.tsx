import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import type { CompanionView, HomeView } from '@application/usecases';
import { ROOM_IDS, ROOM_LABELS, ROOM_SLOTS, SLOT_LABELS, findHomeItem } from '@domain/home';
import type { HomeItemId, RoomId, SlotId } from '@domain/home';
import { useDependencies } from '../../app/dependencies';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { plural } from '../../i18n/labels';
import { useCelebrationCheck } from '../companion/Celebration';
import { CustomizeSheet } from '../companion/CustomizeSheet';
import { ProgressSheets, useProgressData } from '../progress/ProgressCards';
import type { ProgressSheetId } from '../progress/ProgressCards';
import { MealCarousel } from '../week/MealCarousel';
import { ApartmentPlan } from './ApartmentPlan';
import { EventChip, EventSheet } from './EventSheet';
import type { FixtureId, Insets } from './geometry';
import { Dock, MissionBubble, PlanButton, PlanHint, StatusPills } from './HomeHud';
import { shortRoom } from './homeLabels';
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
import { zoomTo } from './plan';
import type { Rect } from './plan';
import { ShopSheet } from './ShopSheet';
import hud from './HomeHud.module.css';
import styles from './ChezNutry.module.css';

type HomeSheet = DockAction | 'serie' | 'sport' | 'saison';

/** Surfaces : un seul emplacement possible, l'objet se pose directement. */
const SURFACES: readonly SlotId[] = ['murs', 'sol', 'fenetre'];

/** Paramètre d'adresse de la pièce ouverte (`#/moi?piece=salon`) : le retour ressort au plan. */
const PIECE = 'piece';
/** Pièce où se trouve Nutry (dernière visitée), mémorisée pour ce navigateur seulement. */
const NUTRY_ROOM_KEY = 'nutry.chez-nutry.piece';
/** Durée du zoom d'entrée et de sortie (ms). */
const ZOOM_MS = 520;
const EASE = 'cubic-bezier(0.55, 0, 0.2, 1)';

const isRoomId = (value: string | null): value is RoomId =>
  value !== null && (ROOM_IDS as readonly string[]).includes(value);

function readNutryRoom(): RoomId {
  try {
    const stored = window.localStorage.getItem(NUTRY_ROOM_KEY);
    return isRoomId(stored) ? stored : 'salon';
  } catch {
    return 'salon';
  }
}

function writeNutryRoom(room: RoomId): void {
  try {
    window.localStorage.setItem(NUTRY_ROOM_KEY, room);
  } catch {
    // Confort seulement : sans stockage, Nutry revient au salon.
  }
}

interface ChezNutryProps {
  readonly home: HomeView;
  readonly companion: CompanionView;
  readonly onHome: (home: HomeView) => void;
  readonly onCompanion: (companion: CompanionView) => void;
}

/** Hauteur des bandeaux flottants (haut et bas) : la scène s'y prolonge sans s'y cacher. */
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

const relativeRect = (node: Element, origin: Element): Rect => {
  const a = node.getBoundingClientRect();
  const b = origin.getBoundingClientRect();
  return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
};

/**
 * L'appartement de Nutry (ADR 0016) : d'abord le plan, la maison en coupe où toutes les pièces
 * se voient comme des cases ; on touche une pièce ouverte pour y entrer (zoom de la case vers la
 * pièce plein écran), on glisse vers la pièce voisine, et « Plan » (ou le retour, ou Échap, ou un
 * pincement) ressort en dézoomant. Par-dessus : niveau, graines, événement de saison et dock.
 */
export function ChezNutry({ home, companion, onHome, onCompanion }: ChezNutryProps) {
  const { placeHomeItem } = useDependencies();
  const toast = useToast();
  const celebrate = useCelebrationCheck();
  const wide = useMediaQuery('(min-width: 1000px) and (min-height: 540px)');
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const progress = useProgressData();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [sheet, setSheet] = useState<HomeSheet | undefined>();
  const [progressSheet, setProgressSheet] = useState<ProgressSheetId | undefined>();
  const [placing, setPlacing] = useState<{ itemId: HomeItemId; slots: readonly SlotId[] }>();
  const [nutryRoom, setNutryRoom] = useState<RoomId>(readNutryRoom);
  const [hint, setHint] = useState<string>();
  const [zooming, setZooming] = useState(false);
  const [lastRoom, setLastRoom] = useState<RoomId>();
  const declare = useDeclareMission(onHome);
  const [hudTop, hudBottom, insets] = useInsets();
  const sceneRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef<HTMLDivElement>(null);
  const hintTimer = useRef<number | undefined>(undefined);
  const pinch = useRef<number | undefined>(undefined);

  const asked = params.get(PIECE);
  const openRooms = useMemo(() => home.rooms.filter((r) => r.unlocked), [home.rooms]);
  const room: RoomId | undefined =
    isRoomId(asked) && openRooms.some((r) => r.id === asked) ? asked : undefined;
  const inRoom = room !== undefined;
  const shopRoom: RoomId = room ?? nutryRoom;
  const festive = home.event?.id === 'noel' && home.seasonal.decor;
  const hat = home.event?.id === 'noel' && home.seasonal.hat;
  const pending = home.daily.filter((m) => !m.done).length;
  const next = home.daily.find((m) => !m.done);
  const items = useMemo(
    () => openRooms.map((r) => ({ id: r.id, label: ROOM_LABELS[r.id] })),
    [openRooms],
  );

  useEffect(
    () => () => {
      window.clearTimeout(hintTimer.current);
    },
    [],
  );

  // Nutry suit la personne : il est dans la dernière pièce visitée.
  useEffect(() => {
    if (!room) return;
    setNutryRoom(room);
    setLastRoom(room);
    writeNutryRoom(room);
  }, [room]);

  const showRoom = useCallback(
    (id: RoomId, push: boolean) => {
      const nextParams = new URLSearchParams(params);
      nextParams.set(PIECE, id);
      setParams(nextParams, { replace: !push, state: push ? { chezNutry: true } : undefined });
    },
    [params, setParams],
  );

  /** Ressort au plan : le retour de l'historique si l'on y est entré depuis le plan. */
  const backToPlan = useCallback(() => {
    setPlacing(undefined);
    const state = location.state as { chezNutry?: boolean } | null;
    if (state?.chezNutry) {
      void navigate(-1);
      return;
    }
    const nextParams = new URLSearchParams(params);
    nextParams.delete(PIECE);
    setParams(nextParams, { replace: true });
  }, [location.state, navigate, params, setParams]);

  // Sortie (bouton, retour, Échap, pincement) : la case du plan part de plein écran et revient.
  useLayoutEffect(() => {
    if (inRoom || !lastRoom) return undefined;
    const zoom = zoomRef.current;
    const scene = sceneRef.current;
    if (!zoom || !scene || still || typeof zoom.animate !== 'function') {
      return undefined;
    }
    let frame = 0;
    let tries = 0;
    let animation: Animation | undefined;
    const start = () => {
      const cell = zoom.querySelector(`[data-room="${lastRoom}"]`);
      if (!cell) {
        tries += 1;
        if (tries < 10) frame = window.requestAnimationFrame(start);
        return;
      }
      const target = { x: 0, y: 0, w: scene.clientWidth, h: scene.clientHeight };
      const { tx, ty, scale } = zoomTo(relativeRect(cell, zoom), target);
      animation = zoom.animate(
        [
          { transform: `translate(${tx}px, ${ty}px) scale(${scale})`, opacity: 0.7 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: ZOOM_MS, easing: EASE },
      );
    };
    start();
    return () => {
      window.cancelAnimationFrame(frame);
      animation?.cancel();
    };
  }, [inRoom, lastRoom, still]);

  /** Entrer dans une pièce : la case grandit jusqu'à l'écran, puis la pièce prend le relais. */
  const enter = (id: RoomId, cell: Rect) => {
    setHint(undefined);
    const zoom = zoomRef.current;
    const scene = sceneRef.current;
    if (still || !zoom || !scene || typeof zoom.animate !== 'function') {
      showRoom(id, true);
      return;
    }
    const target = { x: 0, y: 0, w: scene.clientWidth, h: scene.clientHeight };
    const fit = Math.min(target.w / cell.w, target.h / cell.h);
    const cover = zoomTo(cell, target);
    // Entre « contenir » et « couvrir » : la case remplit l'écran sans trop rogner la pièce.
    const scale = Math.min(cover.scale, fit * 1.35);
    const tx = target.w / 2 - (cell.x + cell.w / 2) * scale;
    const ty = target.h / 2 - (cell.y + cell.h / 2) * scale;
    setZooming(true);
    const animation = zoom.animate(
      [{ transform: 'none' }, { transform: `translate(${tx}px, ${ty}px) scale(${scale})` }],
      { duration: ZOOM_MS, easing: EASE, fill: 'forwards' },
    );
    animation.onfinish = () => {
      setZooming(false);
      showRoom(id, true);
    };
  };

  const onLocked = (id: RoomId) => {
    const r = home.rooms.find((x) => x.id === id);
    if (!r) return;
    const gap = r.level - home.level;
    setHint(
      `${ROOM_LABELS[id]} : s’ouvre au niveau ${r.level}${
        gap > 0 ? ` (encore ${plural(gap, 'niveau')})` : ''
      }. Les missions font monter la maison.`,
    );
    window.clearTimeout(hintTimer.current);
    hintTimer.current = window.setTimeout(() => {
      setHint(undefined);
    }, 6000);
  };

  // Échap ressort au plan (hors feuille ouverte et hors placement).
  useEffect(() => {
    if (!inRoom) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      if (sheet || progressSheet || document.querySelector('[role="dialog"]')) return;
      if (placing) {
        setPlacing(undefined);
        return;
      }
      backToPlan();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, [inRoom, sheet, progressSheet, placing, backToPlan]);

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
    const fits = (r: RoomId) =>
      item.slots.some((s) => ROOM_SLOTS[r].includes(s)) &&
      (item.rooms === undefined || item.rooms.includes(r));
    // Pièce affichée (ou celle de Nutry) si elle convient, sinon la première pièce ouverte qui va.
    const target = fits(shopRoom) ? shopRoom : (openRooms.find((r) => fits(r.id))?.id ?? 'salon');
    if (target !== room) showRoom(target, !inRoom);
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
      <div
        ref={sceneRef}
        className={styles.scene}
        data-mode={inRoom ? 'piece' : 'plan'}
        onTouchStart={(event) => {
          if (!inRoom || event.touches.length !== 2) return;
          const [a, b] = [event.touches[0], event.touches[1]];
          if (a && b) pinch.current = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        }}
        onTouchMove={(event) => {
          const startDistance = pinch.current;
          if (!inRoom || startDistance === undefined || event.touches.length !== 2) return;
          const [a, b] = [event.touches[0], event.touches[1]];
          if (!a || !b) return;
          // Pincer pour dézoomer : retour au plan.
          if (Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) < startDistance * 0.7) {
            pinch.current = undefined;
            backToPlan();
          }
        }}
        onTouchEnd={() => {
          pinch.current = undefined;
        }}
      >
        {inRoom ? (
          <div className={styles.roomLayer}>
            <MealCarousel
              items={items}
              activeId={room}
              onActiveChange={(id) => {
                if (!placing && isRoomId(id)) showRoom(id, false);
              }}
              label="Pièces ouvertes de l’appartement"
              itemRole="pièce"
              testId="rooms"
              className={styles.rooms}
              renderItem={(id, active) => {
                const r = openRooms.find((x) => x.id === id);
                if (!r) return null;
                return (
                  <div className={styles.card} data-active={active}>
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
                      festive={festive}
                      hat={hat}
                      placing={active ? placing : undefined}
                      onPlace={(slot) => {
                        if (placing) void place(r.id, slot, placing.itemId);
                      }}
                    />
                  </div>
                );
              }}
            />
          </div>
        ) : (
          <div className={styles.planCard}>
            <ApartmentPlan
              home={home}
              companion={companion}
              nutryRoom={nutryRoom}
              festive={festive}
              hat={hat}
              insets={insets}
              zoomRef={zoomRef}
              onEnter={enter}
              onLocked={onLocked}
              focusRoom={zooming ? undefined : lastRoom}
              zooming={zooming}
            />
          </div>
        )}

        <div ref={hudTop} className={styles.hudTop}>
          <StatusPills home={home} />
          {!inRoom && <PlanHint text={hint} />}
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
          ) : inRoom ? (
            !wide && next && <MissionBubble key={next.id} mission={next} onDeclare={declare} />
          ) : (
            home.event && (
              <EventChip
                event={home.event}
                className={hud.chip}
                onOpen={() => {
                  setSheet('saison');
                }}
              />
            )
          )}
        </div>

        <div ref={hudBottom} className={styles.hudBottom}>
          {inRoom && <PlanButton home={home} current={room} onClick={backToPlan} />}
          <Dock pending={pending} onOpen={setSheet} />
        </div>
      </div>

      {wide && (
        <aside className={styles.panel} aria-label="Missions et succès">
          {home.event && (
            <section className={styles.panelCard} aria-labelledby="season-title">
              <h2 id="season-title" className={styles.panelTitle}>
                {home.event.emoji} Édition {home.event.label}
              </h2>
              <MissionList missions={home.event.missions} onDeclare={declare} compact />
              <Button
                small
                variant="secondary"
                onClick={() => {
                  setSheet('saison');
                }}
              >
                Décor et objets de saison
              </Button>
            </section>
          )}
          <section className={styles.panelCard} aria-labelledby="today-title">
            <h2 id="today-title" className={styles.panelTitle}>
              Missions du jour
            </h2>
            <MissionList missions={home.daily} onDeclare={declare} compact />
          </section>
          {!home.event && (
            <section className={styles.panelCard} aria-labelledby="shelf-title">
              <h2 id="shelf-title" className={styles.panelTitle}>
                Mes succès
              </h2>
              <TrophyShelf home={home} />
            </section>
          )}
        </aside>
      )}

      <ShopSheet
        open={sheet === 'boutique'}
        home={home}
        room={shopRoom}
        companion={companion}
        onClose={close}
        onChange={onHome}
        onCompanion={onCompanion}
        onPlace={startPlacing}
      />
      <EventSheet
        open={sheet === 'saison'}
        home={home}
        onClose={close}
        onChange={onHome}
        onShop={() => {
          setSheet('boutique');
        }}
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
      <span className="visually-hidden" aria-live="polite">
        {inRoom ? `Tu es dans : ${shortRoom(room)}` : ''}
      </span>
    </section>
  );
}
