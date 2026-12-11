import type { RoomId, SlotId } from '@domain/home';

/**
 * Scène de Chez Nutry (ADR 0016, refonte « cozy room ») : une pièce vue de face en perspective
 * à un point de fuite. Le mur du fond est de face ; les murs latéraux, le plafond et le sol
 * fuient vers `VP`. Les unités du monde sont des centimètres : `X` (largeur), `H` (hauteur au
 * sol) et `z` (profondeur relative : 1 au mur du fond, plus petit en s'approchant).
 *
 * Le « cœur » de la scène (440 × 600) est toujours entièrement visible ; la vue s'élargit
 * (murs latéraux, porte) ou s'allonge (plafond, sol) pour remplir l'écran sans rien couper.
 */
export const CORE = { w: 440, h: 600 } as const;
export const VP = { x: 220, y: 214 } as const;
/** Hauteur de l'œil et hauteur sous plafond (cm). */
export const EYE = 126;
export const CEILING = 250;
/** Distance de l'œil au mur du fond (cm) : règle le raccourci du sol. */
export const DEPTH = 567;
/** Murs latéraux (X) et mur du fond à l'écran. */
export const WALL = { left: 52, right: 388 } as const;
export const BACK = {
  left: WALL.left,
  right: WALL.right,
  top: VP.y - (CEILING - EYE),
  floor: VP.y + EYE,
} as const;

export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Projection d'un point du monde (X, hauteur H, profondeur z) sur l'écran. */
export function project(X: number, H: number, z: number): Point {
  return { x: VP.x + (X - VP.x) / z, y: VP.y + (EYE - H) / z };
}

/** Profondeur du sol à une ordonnée d'écran (inverse de `project` pour H = 0). */
export const floorDepth = (y: number): number => EYE / (y - VP.y);

export const pts = (points: readonly Point[]): string =>
  points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

/** Fenêtre visible : le cœur, élargi ou allongé au format de l'écran. */
export interface ViewBox {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export const CORE_VIEW: ViewBox = { x: 0, y: 0, w: CORE.w, h: CORE.h };

/** Marges de l'écran recouvertes par l'interface flottante (pastilles en haut, dock en bas). */
export interface Insets {
  readonly top: number;
  readonly bottom: number;
}

/**
 * Partie de la scène toujours visible : tout ce qui compte (meubles, objets de progrès, Nutry).
 * Les bords du cœur (fond des murs latéraux, haut du plafond, avant du sol) peuvent être coupés
 * sur un écran étroit : la pièce y gagne en taille.
 */
export const SAFE = { x0: 30, x1: 410, y0: 34, y1: 528 } as const;

/**
 * Fenêtre de la scène pour une zone de `w` × `h` pixels : la partie sûre tient entière dans la
 * partie libre (hors marges de l'interface), centrée ; la vue s'élargit (murs, porte) ou
 * s'allonge (plafond, sol) pour remplir toute la zone.
 */
export function viewBoxFor(w: number, h: number, insets: Insets = { top: 0, bottom: 0 }): ViewBox {
  if (!(w > 0 && h > 0)) return CORE_VIEW;
  const top = Math.min(insets.top, h * 0.26);
  const bottom = Math.min(insets.bottom, h * 0.38);
  const free = h - top - bottom;
  const scale = Math.min(w / (SAFE.x1 - SAFE.x0), free / (SAFE.y1 - SAFE.y0));
  const vw = w / scale;
  const vh = h / scale;
  const cy = (SAFE.y0 + SAFE.y1) / 2;
  return { x: (SAFE.x0 + SAFE.x1) / 2 - vw / 2, y: cy - (top + free / 2) / scale, w: vw, h: vh };
}

/**
 * Emplacement d'un objet : ancre à l'écran (selon l'ancre du dessin : base, centre ou haut),
 * échelle de perspective et encombrement maximal à l'écran (la pièce reste harmonieuse quelle
 * que soit la combinaison d'objets).
 */
export interface SlotPlace {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly maxW: number;
  readonly maxH: number;
}

function onFloor(X: number, z: number, maxW: number, maxH: number): SlotPlace {
  const p = project(X, 0, z);
  return { x: p.x, y: p.y, scale: 1 / z, maxW, maxH };
}

function onBackWall(X: number, H: number, maxW: number, maxH: number): SlotPlace {
  const p = project(X, H, 1);
  return { x: p.x, y: p.y, scale: 1, maxW, maxH };
}

/** Étagère murale du salon (planche à 128 cm) : livres à gauche, objet à droite. */
export const SHELF = { left: 64, right: 206, H: 128 } as const;
/** Galerie à hauteur d'yeux au-dessus du canapé : tableau de liège et cadre, centres alignés. */
export const GALLERY_H = 198;
/** Fenêtre du mur du fond (centre, taille du vitrage). */
export const WINDOW = { X: 282, H: 158, w: 104, h: 116 } as const;

const INDOOR: Readonly<Record<SlotId, SlotPlace>> = {
  murs: onBackWall(220, 125, 336, 250),
  sol: onFloor(220, 0.6, 336, 0),
  fenetre: onBackWall(WINDOW.X, WINDOW.H, 130, 140),
  plafond: { ...project(204, CEILING, 0.8), scale: 1.05, maxW: 330, maxH: 66 },
  mur: onBackWall(172, GALLERY_H, 58, 70),
  etagere: onBackWall(172, SHELF.H + 3, 50, 38),
  'sol-gauche': onFloor(136, 0.95, 178, 124),
  'sol-droit': onFloor(296, 0.93, 114, 168),
  tapis: onFloor(184, 0.74, 252, 84),
  animal: onFloor(140, 0.6, 82, 98),
  // Couronne sur la porte du mur de droite (en perspective, à hauteur d'yeux).
  porte: { ...project(WALL.right, 165, 0.895), scale: 1 / 0.895, maxW: 40, maxH: 54 },
};

/** Cuisine : le plan de travail occupe le fond à gauche, le meuble du sol gauche vient devant. */
const KITCHEN: Readonly<Partial<Record<SlotId, SlotPlace>>> = {
  'sol-gauche': onFloor(116, 0.72, 100, 118),
  animal: onFloor(300, 0.62, 82, 98),
  tapis: onFloor(230, 0.7, 240, 80),
};

/** Balcon : jardinière accrochée au garde-corps, guirlande sous l'auvent. */
const BALCONY: Readonly<Partial<Record<SlotId, SlotPlace>>> = {
  plafond: { ...project(220, CEILING, 0.86), scale: 1.1, maxW: 330, maxH: 70 },
  etagere: onBackWall(320, 104, 60, 44),
};

export function slotPlace(room: RoomId, slot: SlotId): SlotPlace {
  const special =
    room === 'cuisine' ? KITCHEN[slot] : room === 'balcon' ? BALCONY[slot] : undefined;
  return special ?? INDOOR[slot];
}

/** Boîte [x, y, largeur, hauteur] à l'écran. */
export type Box = readonly [number, number, number, number];

/** Échelle d'un dessin dans son emplacement (perspective, bornée par l'encombrement). */
export function fitScale(place: SlotPlace, box: Box): number {
  const [, , w, h] = box;
  return Math.min(place.scale, place.maxW / w, place.maxH > 0 ? place.maxH / h : Infinity);
}

/** Zone occupée par un dessin posé (repère de la scène). */
export function placedBox(place: SlotPlace, box: Box, scale: number): Box {
  const [x, y, w, h] = box;
  return [place.x + x * scale, place.y + y * scale, w * scale, h * scale];
}

/** Zone d'un emplacement vide (mode placement), selon l'ancre de ses objets. */
export function slotTarget(room: RoomId, slot: SlotId): Box {
  const p = slotPlace(room, slot);
  const w = Math.min(p.maxW, 120);
  const h = Math.min(Math.max(p.maxH, 40), 110);
  switch (slot) {
    case 'plafond':
      return [p.x - w / 2, p.y + 6, w, Math.min(h, 70)];
    case 'mur':
    case 'porte':
    case 'fenetre':
    case 'murs':
    case 'tapis':
    case 'sol':
      return [p.x - w / 2, p.y - h / 2, w, h];
    default:
      return [p.x - w / 2, p.y - h, w, h];
  }
}

/** Objets de progrès du salon : où ils sont dessinés (repère de la scène). */
export const FIXTURES = {
  semaine: { box: [70, 116, 68, 56] as Box },
  favoris: { box: [66, 186, 62, 28] as Box },
  calendrier: { box: [356, 138, 30, 38] as Box },
  sport: { box: [322, 382, 86, 40] as Box },
  balance: { box: [52, 470, 54, 26] as Box },
} as const;
export type FixtureId = keyof typeof FIXTURES;

/** Points d'intérêt où Nutry aime aller (base de Nutry à l'écran, profondeur pour l'échelle). */
export interface Spot {
  readonly id: 'devant' | 'tapis' | 'fenetre' | 'siege' | 'plante';
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const spot = (id: Spot['id'], X: number, z: number, H = 0): Spot => {
  const p = project(X, H, z);
  return { id, x: p.x, y: p.y, z };
};

/** Nutry au premier plan : sa profondeur de référence (taille 1). */
export const FRONT_Z = 0.45;

export function spotsFor(room: RoomId, options: { seat: boolean; plant: boolean }): Spot[] {
  const list: Spot[] = [spot('devant', 222, FRONT_Z)];
  if (room === 'balcon') {
    list.push(spot('fenetre', 300, 0.72), spot('tapis', 170, 0.6));
    return list;
  }
  list.push(spot('tapis', 186, 0.66), spot('fenetre', 272, 0.76));
  if (options.seat && room !== 'cuisine') list.push(spot('siege', 136, 0.97, 42));
  if (options.plant) list.push(spot('plante', 250, 0.82));
  return list;
}

/** Pourcentages CSS d'une zone dans la vue (position absolue, centrée sur la zone). */
export function zoneStyle(zone: Box, view: ViewBox) {
  const [x, y, w, h] = zone;
  return {
    left: `${(((x + w / 2 - view.x) / view.w) * 100).toFixed(2)}%`,
    top: `${(((y + h / 2 - view.y) / view.h) * 100).toFixed(2)}%`,
    width: `${((w / view.w) * 100).toFixed(2)}%`,
    height: `${((h / view.h) * 100).toFixed(2)}%`,
  };
}

/** Position CSS d'un point de la scène. */
export function pointStyle(p: Point, view: ViewBox) {
  return {
    left: `${(((p.x - view.x) / view.w) * 100).toFixed(2)}%`,
    top: `${(((p.y - view.y) / view.h) * 100).toFixed(2)}%`,
  };
}
