import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { CompanionView, HomeFixtures } from '@application/usecases';
import { HOME_TEXTS, SLOT_LABELS, findHomeItem } from '@domain/home';
import type { DayPeriod, HomeItemId, RoomId, RoomLayout, SlotId } from '@domain/home';
import type { Season } from '@domain/season';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { plural } from '../../i18n/labels';
import { Nutry } from '../companion/Nutry';
import { placement } from './drawings';
import { ChristmasHat } from './drawings/seasonal';
import { FIXTURES, FRONT_Z, pointStyle, slotTarget, spotsFor, zoneStyle } from './geometry';
import type { FixtureId, Insets, Spot } from './geometry';
import { Room } from './Room';
import { useSceneView } from './useSceneView';
import styles from './HomeRoom.module.css';

/** Meubles où Nutry aime s'asseoir ou dormir (emplacement « sol, à gauche »). */
const SEATS: readonly HomeItemId[] = ['pouf', 'canape', 'fauteuil', 'panier-dodo', 'lit-douillet'];
const PLANTS: readonly HomeItemId[] = ['monstera', 'olivier'];

const NO_INSETS: Insets = { top: 0, bottom: 0 };

/** Emplacements dont l'objet se touche (les surfaces murs, sol et fenêtre non). */
const TOUCHABLE: readonly SlotId[] = [
  'plafond',
  'mur',
  'etagere',
  'sol-gauche',
  'sol-droit',
  'tapis',
  'animal',
  'porte',
];

interface HomeRoomProps {
  readonly room: RoomId;
  readonly layout: RoomLayout;
  readonly period: DayPeriod;
  readonly season: Season;
  readonly fixtures: HomeFixtures;
  readonly companion: CompanionView;
  readonly onFixture: (id: FixtureId) => void;
  /** Pièce au centre du carrousel : Nutry y vit, ses objets se touchent. */
  readonly active?: boolean;
  /** Marges recouvertes par l'interface flottante : la pièce s'y prolonge sans s'y cacher. */
  readonly insets?: Insets;
  /** Décor de saison (neige, guirlande, petit sapin). */
  readonly festive?: boolean;
  /** Nutry porte le bonnet de Noël chez lui (à la place de son chapeau). */
  readonly hat?: boolean;
  /** Mode placement : emplacements proposés pour l'objet acheté. */
  readonly placing?: { readonly itemId: HomeItemId; readonly slots: readonly SlotId[] } | undefined;
  readonly onPlace?: (slot: SlotId) => void;
}

function fixtureLabel(id: FixtureId, fixtures: HomeFixtures): string {
  switch (id) {
    case 'semaine':
      return 'Ma semaine : l’équilibre des repas';
    case 'favoris':
      return `Mes recettes favorites (${plural(fixtures.favorites, 'recette')})`;
    case 'calendrier':
      return fixtures.streak > 0
        ? `Ma série : ${plural(fixtures.streak, 'jour')} de suite`
        : 'Ma série';
    case 'sport':
      return 'Mon coin sport';
    case 'balance':
      return 'Ma mesure de la semaine';
  }
}

/**
 * La pièce vivante : le dessin, des boutons transparents posés sur les objets (clavier et
 * lecteur d'écran), Nutry qui respire, cligne des yeux, regarde autour de lui, va d'un coin à
 * l'autre en sautillant, parle quand on le touche et dort la nuit.
 */
export function HomeRoom({
  room,
  layout,
  period,
  season,
  fixtures,
  companion,
  onFixture,
  active = true,
  insets = NO_INSETS,
  festive = false,
  hat = false,
  placing,
  onPlace,
}: HomeRoomProps) {
  const [stage, view] = useSceneView<HTMLDivElement>(insets);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [speech, setSpeech] = useState<string | undefined>();
  const [hop, setHop] = useState(0);
  const [wiggle, setWiggle] = useState<{ slot: SlotId; n: number } | undefined>();
  const [spotIndex, setSpotIndex] = useState(0);
  const [walking, setWalking] = useState(false);
  const [gaze, setGaze] = useState<-1 | 0 | 1>(0);
  const pets = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const asleep = period === 'nuit';

  const seat = layout['sol-gauche'];
  const hasSeat = seat !== undefined && SEATS.includes(seat);
  const plant = layout['sol-droit'];
  const spots = useMemo(
    () => spotsFor(room, { seat: hasSeat, plant: plant !== undefined && PLANTS.includes(plant) }),
    [room, hasSeat, plant],
  );
  const sleepSpot =
    spots.find((s) => s.id === 'siege') ?? spots.find((s) => s.id === 'tapis') ?? spots[0];
  const roaming = active && !still && !asleep && placing === undefined;
  const here: Spot | undefined = asleep
    ? sleepSpot
    : roaming
      ? (spots[spotIndex % spots.length] ?? spots[0])
      : spots[0];

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    setSpeech(undefined);
    setSpotIndex(0);
  }, [room]);

  // Promenade : un nouveau coin toutes les 6 à 10 s, en sautillant ; petits regards entre-temps.
  useEffect(() => {
    if (!roaming) return undefined;
    let step = 0;
    const id = window.setInterval(() => {
      step += 1;
      if (step % 3 === 0) {
        setWalking(true);
        setSpotIndex((i) => {
          const next = (i + 1 + ((step / 3) % 2)) % Math.max(1, spots.length);
          return next === i ? (i + 1) % Math.max(1, spots.length) : next;
        });
        window.setTimeout(() => {
          setWalking(false);
        }, 1900);
      } else {
        setGaze(step % 3 === 1 ? -1 : 1);
        window.setTimeout(() => {
          setGaze(0);
        }, 1300);
      }
    }, 2800);
    return () => {
      window.clearInterval(id);
    };
  }, [roaming, spots.length]);

  const say = (text: string) => {
    setSpeech(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setSpeech(undefined);
    }, 3800);
  };

  const touchNutry = () => {
    if (asleep) {
      say(HOME_TEXTS.sleeping);
      return;
    }
    setHop((n) => n + 1);
    const lines = HOME_TEXTS.pets;
    say(lines[pets.current % lines.length] ?? companion.message);
    pets.current += 1;
  };

  const mood = asleep ? 'sieste' : companion.mood === 'sieste' ? 'content' : companion.mood;
  const fixtureIds: FixtureId[] =
    room === 'salon'
      ? [
          'semaine',
          'favoris',
          'calendrier',
          'sport',
          ...(fixtures.weightTracking ? (['balance'] as const) : []),
        ]
      : [];

  const spot = here ?? spots[0];
  const depth = spot ? FRONT_Z / spot.z : 1;
  const at = spot ? pointStyle(spot, view) : { left: '50%', top: '80%' };
  const actorStyle = { ...at, '--k': depth.toFixed(3) } as CSSProperties;
  const speechStyle = { '--x': at.left, top: at.top, '--k': depth.toFixed(3) } as CSSProperties;

  return (
    <div ref={stage} className={styles.stage} data-testid={active ? 'home-room' : undefined}>
      <Room
        room={room}
        layout={layout}
        period={period}
        season={season}
        fixtures={fixtures}
        wiggle={wiggle}
        view={view}
        festive={festive}
        className={styles.svg}
      />
      {active && (
        <div className={styles.overlay}>
          {!placing &&
            fixtureIds.map((id) => (
              <button
                key={id}
                type="button"
                className={styles.hotspot}
                style={zoneStyle(FIXTURES[id].box, view)}
                aria-label={fixtureLabel(id, fixtures)}
                onClick={() => {
                  onFixture(id);
                }}
              />
            ))}
          {!placing &&
            TOUCHABLE.map((slot) => {
              const id = layout[slot];
              const item = id ? findHomeItem(id) : undefined;
              const where = id ? placement(room, slot, id) : undefined;
              if (!item || !where) return null;
              return (
                <button
                  key={slot}
                  type="button"
                  className={styles.hotspot}
                  style={zoneStyle(where.box, view)}
                  aria-label={item.label}
                  onClick={() => {
                    setWiggle((w) => ({ slot, n: (w?.n ?? 0) + 1 }));
                    say(item.line);
                  }}
                />
              );
            })}
          {placing?.slots.map((slot) => (
            <button
              key={slot}
              type="button"
              className={`${styles.hotspot} ${styles.target}`}
              style={zoneStyle(slotTarget(room, slot), view)}
              aria-label={`Placer ici : ${SLOT_LABELS[slot]}${layout[slot] ? ' (remplace l’objet)' : ''}`}
              onClick={() => onPlace?.(slot)}
            >
              <span className={styles.targetDot} aria-hidden="true">
                +
              </span>
            </button>
          ))}
          <div
            className={[
              styles.actor,
              walking ? styles.walking : '',
              asleep ? styles.asleep : '',
            ].join(' ')}
            style={actorStyle}
            data-spot={spot?.id}
          >
            <button
              type="button"
              className={styles.nutry}
              aria-label={asleep ? 'Nutry dort' : 'Nutry : lui faire un câlin'}
              onClick={touchNutry}
              disabled={placing !== undefined}
            >
              <span className={styles.shadow} aria-hidden="true" />
              <span key={hop} className={[styles.body, hop > 0 ? styles.hop : ''].join(' ')}>
                <Nutry
                  look={companion.look}
                  headwear={hat ? <ChristmasHat /> : undefined}
                  mood={mood}
                  size="s"
                  gaze={gaze}
                  className={styles.nutrySvg}
                />
              </span>
            </button>
          </div>
          <p
            className={styles.speech}
            role="status"
            data-visible={speech ? 'oui' : 'non'}
            style={speechStyle}
          >
            {speech ?? ''}
          </p>
        </div>
      )}
    </div>
  );
}
