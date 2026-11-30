import { useEffect, useRef, useState } from 'react';
import type { CompanionView, HomeFixtures } from '@application/usecases';
import { HOME_TEXTS, SLOT_LABELS, findHomeItem } from '@domain/home';
import type { DayPeriod, HomeItemId, RoomId, RoomLayout, SlotId } from '@domain/home';
import type { Season } from '@domain/season';
import { Nutry } from '../companion/Nutry';
import { plural } from '../../i18n/labels';
import { FIXTURE_ZONES, slotZone, zoneStyle } from './geometry';
import type { FixtureId } from './geometry';
import { Room } from './Room';
import styles from './HomeRoom.module.css';

/** Meubles où Nutry aime s'asseoir (emplacement « sol, à gauche »). */
const SEATS: readonly HomeItemId[] = ['pouf', 'canape', 'fauteuil', 'panier-dodo'];

/** Emplacements dont l'objet se touche (les surfaces murs, sol et fenêtre non). */
const TOUCHABLE: readonly SlotId[] = [
  'plafond',
  'mur',
  'etagere',
  'sol-gauche',
  'sol-droit',
  'tapis',
  'animal',
];

interface HomeRoomProps {
  readonly room: RoomId;
  readonly layout: RoomLayout;
  readonly period: DayPeriod;
  readonly season: Season;
  readonly fixtures: HomeFixtures;
  readonly companion: CompanionView;
  readonly onFixture: (id: FixtureId) => void;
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
 * lecteur d'écran), Nutry qui se promène, s'assoit, dort la nuit et réagit au toucher.
 */
export function HomeRoom({
  room,
  layout,
  period,
  season,
  fixtures,
  companion,
  onFixture,
  placing,
  onPlace,
}: HomeRoomProps) {
  const [speech, setSpeech] = useState<string | undefined>();
  const [hop, setHop] = useState(0);
  const [wiggle, setWiggle] = useState<{ slot: SlotId; n: number } | undefined>();
  const pets = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  const asleep = period === 'nuit';

  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
    },
    [],
  );
  useEffect(() => {
    setSpeech(undefined);
  }, [room]);

  const say = (text: string) => {
    setSpeech(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setSpeech(undefined);
    }, 3600);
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

  const seat = layout['sol-gauche'];
  const sits = room !== 'balcon' && seat !== undefined && SEATS.includes(seat);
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

  return (
    <div className={styles.stage}>
      <div className={styles.frame} data-testid="home-room">
        <Room
          room={room}
          layout={layout}
          period={period}
          season={season}
          fixtures={fixtures}
          wiggle={wiggle}
        />
        <div className={styles.overlay}>
          {!placing &&
            fixtureIds.map((id) => (
              <button
                key={id}
                type="button"
                className={styles.hotspot}
                style={zoneStyle(FIXTURE_ZONES[id])}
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
              if (!item) return null;
              return (
                <button
                  key={slot}
                  type="button"
                  className={styles.hotspot}
                  style={zoneStyle(slotZone(room, slot))}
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
              style={zoneStyle(slotZone(room, slot))}
              aria-label={`Placer ici : ${SLOT_LABELS[slot]}${layout[slot] ? ' (remplace l’objet)' : ''}`}
              onClick={() => onPlace?.(slot)}
            >
              <span className={styles.targetDot} aria-hidden="true">
                +
              </span>
            </button>
          ))}
          <button
            type="button"
            className={[
              styles.nutry,
              asleep ? styles.sleeping : sits ? styles.wanderSeat : styles.wander,
            ].join(' ')}
            aria-label={asleep ? 'Nutry dort' : 'Nutry : lui faire un câlin'}
            onClick={touchNutry}
            disabled={placing !== undefined}
          >
            <span key={hop} className={hop > 0 ? styles.hop : undefined}>
              <Nutry look={companion.look} mood={mood} size="s" className={styles.nutrySvg} />
            </span>
          </button>
          <p className={styles.speech} role="status" data-visible={speech ? 'oui' : 'non'}>
            {speech ?? ''}
          </p>
        </div>
      </div>
    </div>
  );
}
