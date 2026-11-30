import type { RoomId, SlotId } from '@domain/home';

/** Repère de la pièce (viewBox) : 400 × 460, mur du fond de y = 22 à 322, sol devant. */
export const ROOM_W = 400;
export const ROOM_H = 460;
export const BACK = { left: 28, right: 372, top: 22, floor: 322 } as const;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Ancre de chaque emplacement (selon l'ancre du dessin : base, centre ou haut). */
const INDOOR: Readonly<Partial<Record<SlotId, Point>>> = {
  plafond: { x: 200, y: 22 },
  fenetre: { x: 100, y: 134 },
  mur: { x: 208, y: 142 },
  etagere: { x: 334, y: 172 },
  'sol-gauche': { x: 92, y: 398 },
  'sol-droit': { x: 316, y: 398 },
  tapis: { x: 200, y: 416 },
  animal: { x: 140, y: 452 },
};

const BALCONY: Readonly<Partial<Record<SlotId, Point>>> = {
  plafond: { x: 200, y: 30 },
  etagere: { x: 200, y: 250 },
  'sol-gauche': { x: 92, y: 398 },
  'sol-droit': { x: 316, y: 398 },
  tapis: { x: 200, y: 416 },
  animal: { x: 140, y: 452 },
};

export function slotAnchor(room: RoomId, slot: SlotId): Point | undefined {
  return (room === 'balcon' ? BALCONY : INDOOR)[slot];
}

/** Zone touchable d'un emplacement (x, y, largeur, hauteur), dans le repère de la pièce. */
const INDOOR_ZONES: Readonly<Record<SlotId, readonly [number, number, number, number]>> = {
  murs: [30, 24, 40, 40],
  sol: [150, 330, 100, 40],
  fenetre: [40, 64, 120, 142],
  plafond: [150, 22, 100, 66],
  mur: [170, 94, 76, 96],
  etagere: [306, 120, 56, 54],
  'sol-gauche': [26, 250, 132, 152],
  'sol-droit': [252, 250, 128, 152],
  tapis: [100, 392, 200, 46],
  animal: [108, 398, 64, 58],
};

const BALCONY_ZONES: Readonly<Partial<Record<SlotId, readonly [number, number, number, number]>>> =
  {
    plafond: [120, 4, 160, 70],
    etagere: [168, 200, 64, 54],
  };

export function slotZone(room: RoomId, slot: SlotId): readonly [number, number, number, number] {
  return (room === 'balcon' ? BALCONY_ZONES[slot] : undefined) ?? INDOOR_ZONES[slot];
}

/** Objets de progrès du salon (zones touchables). */
export const FIXTURE_ZONES = {
  semaine: [258, 54, 100, 82],
  favoris: [252, 132, 58, 46],
  calendrier: [180, 202, 56, 60],
  sport: [300, 410, 98, 48],
  balance: [12, 424, 56, 34],
} as const;
export type FixtureId = keyof typeof FIXTURE_ZONES;

/** Pourcentages CSS d'une zone (position absolue au-dessus du dessin). */
export function zoneStyle(zone: readonly [number, number, number, number]) {
  const [x, y, w, h] = zone;
  return {
    left: `${((x / ROOM_W) * 100).toFixed(2)}%`,
    top: `${((y / ROOM_H) * 100).toFixed(2)}%`,
    width: `${((w / ROOM_W) * 100).toFixed(2)}%`,
    height: `${((h / ROOM_H) * 100).toFixed(2)}%`,
  };
}
