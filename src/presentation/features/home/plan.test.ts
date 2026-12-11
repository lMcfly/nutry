import { describe, expect, it } from 'vitest';
import { ROOM_IDS } from '@domain/home';
import { PLAN_FLOORS, cellView, planLayout, roomPosition, zoomTo } from './plan';

/** Zones libres du plan (hors pastilles et dock) mesurées du petit téléphone à l'ordinateur. */
const AREAS = [
  { name: '360 × 640', w: 320, h: 300 },
  { name: '393 × 852', w: 355, h: 470 },
  { name: 'tablette', w: 700, h: 760 },
  { name: 'ordinateur', w: 1050, h: 640 },
];

describe('plan de l’appartement', () => {
  it('chaque pièce a sa case, une seule fois, de part et d’autre de l’escalier', () => {
    expect(PLAN_FLOORS.flat().sort()).toEqual([...ROOM_IDS].sort());
    expect(roomPosition('salon')).toEqual({ floor: 2, left: true });
    expect(roomPosition('salle-de-bain')).toEqual({ floor: 0, left: false });
  });

  it.each(AREAS)('$name : la maison tient dans la zone, cases d’au moins 44 px', ({ w, h }) => {
    const layout = planLayout(w, h);
    expect(layout.house.x).toBeGreaterThanOrEqual(-0.5);
    expect(layout.house.y).toBeGreaterThanOrEqual(-0.5);
    expect(layout.house.x + layout.house.w).toBeLessThanOrEqual(w + 0.5);
    expect(layout.ground).toBeLessThanOrEqual(h + 0.5);
    for (const room of ROOM_IDS) {
      const cell = layout.cells[room];
      expect(cell.w, room).toBeGreaterThanOrEqual(44);
      expect(cell.h, room).toBeGreaterThanOrEqual(44);
      expect(cell.w / cell.h, room).toBeLessThanOrEqual(1.76);
    }
    // Les cases ne se chevauchent pas et l'escalier passe entre elles.
    const salon = layout.cells.salon;
    const cuisine = layout.cells.cuisine;
    expect(salon.x + salon.w).toBeLessThanOrEqual(layout.stair.x);
    expect(layout.stair.x + layout.stair.w).toBeLessThanOrEqual(cuisine.x);
    expect(layout.cells.chambre.y + layout.cells.chambre.h).toBeLessThanOrEqual(
      layout.cells['salle-de-sport'].y,
    );
  });

  it('la miniature cadre le mur du fond et le sol, au format de la case', () => {
    const wide = cellView(300, 150);
    expect(wide.w / wide.h).toBeCloseTo(2, 5);
    const tall = cellView(100, 120);
    expect(tall.w).toBeGreaterThanOrEqual(340);
    expect(tall.w / tall.h).toBeCloseTo(100 / 120, 5);
  });

  it('le zoom amène la case à couvrir l’écran, centrée', () => {
    const cell = { x: 10, y: 300, w: 150, h: 120 };
    const target = { x: 0, y: 0, w: 360, h: 600 };
    const { tx, ty, scale } = zoomTo(cell, target);
    expect(scale).toBeCloseTo(5, 5);
    expect(tx + (cell.x + cell.w / 2) * scale).toBeCloseTo(180, 5);
    expect(ty + (cell.y + cell.h / 2) * scale).toBeCloseTo(300, 5);
  });
});
