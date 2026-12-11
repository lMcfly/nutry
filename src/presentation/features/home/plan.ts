import type { RoomId } from '@domain/home';
import { CORE } from './geometry';
import type { ViewBox } from './geometry';

/**
 * Plan de l'appartement (ADR 0016, section 12) : une coupe de maison de poupée. Trois niveaux,
 * deux pièces par niveau de part et d'autre de la cage d'escalier ; le toit au-dessus, le
 * jardin en dessous. Toutes les mesures sont en pixels de l'écran (pas de déformation).
 */
export const PLAN_FLOORS: readonly (readonly [RoomId, RoomId])[] = [
  ['chambre', 'salle-de-bain'],
  ['salle-de-sport', 'balcon'],
  ['salon', 'cuisine'],
];

/** Étage et côté de chaque pièce (0 = en haut ; `left` : à gauche de l'escalier). */
export function roomPosition(room: RoomId): { readonly floor: number; readonly left: boolean } {
  const floor = PLAN_FLOORS.findIndex((pair) => pair.includes(room));
  return { floor, left: PLAN_FLOORS[floor]?.[0] === room };
}

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

export interface PlanLayout {
  /** Maison entière (toit compris), dans la zone. */
  readonly house: Rect;
  /** Épaisseur des murs et des planchers. */
  readonly wall: number;
  /** Toit : de la ligne d'égout (`eave`) au faîtage (`ridge`), débord compris. */
  readonly roof: {
    readonly ridge: number;
    readonly eave: number;
    readonly x0: number;
    readonly x1: number;
  };
  /** Cage d'escalier (entre les deux colonnes de pièces). */
  readonly stair: Rect;
  /** Haut de chaque niveau (intérieur, sous le plancher du dessus). */
  readonly floors: readonly Rect[];
  readonly cells: Readonly<Record<RoomId, Rect>>;
  /** Niveau du sol extérieur (bas de la maison). */
  readonly ground: number;
}

/** Proportions d'une case (largeur / hauteur) tolérées : ni trop étirée, ni trop haute. */
const CELL_RATIO = { min: 0.95, max: 1.75 } as const;

/**
 * Coupe de la maison pour une zone de `w` × `h` pixels : la maison est aussi grande que possible
 * dans la zone, avec des cases de proportions raisonnables, centrée, posée sur le sol.
 */
export function planLayout(w: number, h: number): PlanLayout {
  const wall = Math.round(Math.min(10, Math.max(5, Math.min(w, h) / 60)));
  const roofRatio = 0.13;
  const stairRatio = 0.12;
  // Hauteur disponible pour les trois niveaux (toit en plus), largeur pour deux colonnes + escalier.
  // Bande de jardin sous la maison.
  const groundH = Math.min(24, Math.max(10, h * 0.035));
  let houseW = w;
  let houseH = h - groundH;
  const cellsFor = (W: number, H: number) => {
    const roofH = H * roofRatio;
    const stairW = Math.max(30, Math.min(110, W * stairRatio));
    const cellW = (W - stairW - wall * 4) / 2;
    const cellH = (H - roofH - wall * 4) / 3;
    return { roofH, stairW, cellW, cellH };
  };
  const first = cellsFor(houseW, houseH);
  const ratio = first.cellW / first.cellH;
  if (ratio > CELL_RATIO.max) {
    // Trop large : on resserre la maison.
    const cellW = first.cellH * CELL_RATIO.max;
    // L'escalier suit la largeur : quelques passes suffisent à converger.
    for (let i = 0; i < 4; i += 1) {
      houseW = cellW * 2 + cellsFor(houseW, houseH).stairW + wall * 4;
    }
  } else if (ratio < CELL_RATIO.min) {
    // Trop haute : on abaisse la maison.
    const cellH = first.cellW / CELL_RATIO.min;
    houseH = (cellH * 3 + wall * 4) / (1 - roofRatio);
  }
  const { roofH, stairW, cellW, cellH } = cellsFor(houseW, houseH);
  const x0 = (w - houseW) / 2;
  const y0 = h - groundH - houseH;
  const top = y0 + roofH;
  const floors: Rect[] = [0, 1, 2].map((i) => ({
    x: x0 + wall,
    y: top + wall + i * (cellH + wall),
    w: houseW - wall * 2,
    h: cellH,
  }));
  const leftX = x0 + wall;
  const stairX = leftX + cellW + wall;
  const rightX = stairX + stairW + wall;
  const cells = {} as Record<RoomId, Rect>;
  PLAN_FLOORS.forEach(([left, right], i) => {
    const y = floors[i]?.y ?? 0;
    cells[left] = { x: leftX, y, w: cellW, h: cellH };
    cells[right] = { x: rightX, y, w: cellW, h: cellH };
  });
  const overhang = Math.min(18, houseW * 0.04);
  return {
    house: { x: x0, y: y0, w: houseW, h: houseH },
    wall,
    roof: { ridge: y0, eave: top + wall, x0: x0 - overhang, x1: x0 + houseW + overhang },
    stair: { x: stairX, y: top + wall, w: stairW, h: cellH * 3 + wall * 2 },
    floors,
    cells,
    ground: y0 + houseH,
  };
}

/**
 * Cadrage de la miniature d'une pièce dans sa case : le mur du fond et le devant du sol (où se
 * tient Nutry), au format de la case. Même dessin que la pièce plein écran.
 */
export function cellView(w: number, h: number): ViewBox {
  const aspect = w > 0 && h > 0 ? w / h : 1.4;
  const center = { x: CORE.w / 2, y: 262 };
  let vh = 300;
  let vw = vh * aspect;
  if (vw < 340) {
    vw = 340;
    vh = vw / aspect;
  }
  return { x: center.x - vw / 2, y: center.y - vh / 2, w: vw, h: vh };
}

/** Transformation (origine en haut à gauche) qui amène `cell` à couvrir `target`. */
export function zoomTo(cell: Rect, target: Rect): { tx: number; ty: number; scale: number } {
  const scale = Math.max(target.w / cell.w, target.h / cell.h);
  const cx = cell.x + cell.w / 2;
  const cy = cell.y + cell.h / 2;
  return {
    scale,
    tx: target.x + target.w / 2 - cx * scale,
    ty: target.y + target.h / 2 - cy * scale,
  };
}
