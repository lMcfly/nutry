/**
 * Kit des machines guidées des grandes salles grand public : châssis en tubes d'acier carrés et
 * sombres, tour de charge carénée (pile de plaques, sélecteur), poulies et câbles, sellerie
 * noire, poignées gainées, boudins en mousse, réglages percés.
 *
 * Machines génériques, sans modèle de marque ni logo : seules les proportions d'usage comptent
 * (assise à 45 cm, tour de 1,50 à 2,10 m, tubes de 5 à 8 cm). Toutes les cotes sont en
 * centimètres, le sol à y = 0 ; le mannequin regarde vers +x en vue de profil.
 */
import type { EquipmentKind, Ref, SceneItem } from '../equipment';
import type { Point } from '../rig';
import { pt } from './pose';

const item = (equipment: EquipmentKind, prop: SceneItem['prop'], front = false): SceneItem =>
  front ? { equipment, prop, front } : { equipment, prop };

export interface Kit {
  /** Tube carré (`w` : largeur, 4,5 par défaut). */
  readonly tube: (a: Ref, b: Ref, w?: number) => SceneItem;
  /** Tube devant le mannequin (bras de levier mobile). */
  readonly lever: (a: Ref, b: Ref, w?: number) => SceneItem;
  readonly cushion: (a: Ref, b: Ref, t?: number, front?: boolean) => SceneItem;
  readonly roller: (c: Ref, r?: number, front?: boolean) => SceneItem;
  readonly pulley: (c: Ref, r?: number, front?: boolean) => SceneItem;
  readonly handle: (a: Ref, b: Ref, front?: boolean) => SceneItem;
  readonly knob: (c: Ref, front?: boolean) => SceneItem;
  readonly rail: (a: Ref, b: Ref) => SceneItem;
  /** Disque de fonte sur un tenon (machines à charger : presse, hack squat, Smith). */
  readonly disc: (c: Ref, r?: number, front?: boolean) => SceneItem;
  readonly cable: (a: Ref, b: Ref, front?: boolean) => SceneItem;
  /** Tour de charge carénée, pied au sol, centrée en `x`. */
  readonly tower: (x: number, h?: number, w?: number, pin?: number) => SceneItem;
  /** Longeron au sol de `x0` à `x1`. */
  readonly base: (x0: number, x1: number) => SceneItem;
  /** Câble qui passe par des poulies (une poulie à chaque point intermédiaire). */
  readonly cableRun: (points: readonly Ref[], front?: boolean) => SceneItem[];
}

/** Kit rattaché à un type de matériel (`machine` par défaut, `poulie` pour les colonnes). */
export function kit(equipment: EquipmentKind = 'machine'): Kit {
  const at = (prop: SceneItem['prop'], front = false) => item(equipment, prop, front);
  const self: Kit = {
    tube: (a, b, w = 4.5) => at({ kind: 'tube', a, b, w }),
    lever: (a, b, w = 3.6) => at({ kind: 'tube', a, b, w }, true),
    cushion: (a, b, t = 7, front = false) => at({ kind: 'cushion', a, b, t }, front),
    roller: (c, r = 4.4, front = true) => at({ kind: 'roller', c, r }, front),
    pulley: (c, r = 3.4, front = false) => at({ kind: 'pulley', c, r }, front),
    handle: (a, b, front = true) => at({ kind: 'handle', a, b }, front),
    knob: (c, front = false) => at({ kind: 'knob', c }, front),
    rail: (a, b) => at({ kind: 'rail', a, b }),
    disc: (c, r = 16, front = false) => at({ kind: 'disc', c, r }, front),
    cable: (a, b, front = false) => at({ kind: 'cable', a, b }, front),
    tower: (x, h = 150, w = 24, pin = 4) => at({ kind: 'tower', x, w, h, pin }),
    base: (x0, x1) => at({ kind: 'tube', a: pt(x0, 2), b: pt(x1, 2), w: 4 }),
    cableRun: (points, front = false) => {
      const out: SceneItem[] = [];
      points.forEach((p, i) => {
        const next = points[i + 1];
        if (next) out.push(self.cable(p, next, front));
        if (i > 0 && i < points.length - 1) out.push(self.pulley(p, 2.8, front));
      });
      return out;
    },
  };
  return self;
}

/** Kit des machines guidées. */
export const M = kit('machine');

/** Options d'une assise de machine (siège, dossier, réglage). */
export interface SeatOptions {
  /** Dessus de l'assise. */
  readonly top?: number;
  /** Bord arrière et bord avant de l'assise. */
  readonly from?: number;
  readonly to?: number;
  /** Dossier : x de sa face avant, haut (cm au-dessus de l'assise), inclinaison (degrés, vers l'arrière). */
  readonly back?: { readonly x?: number; readonly height?: number; readonly tilt?: number } | null;
  /** Poignées de maintien de chaque côté de l'assise. */
  readonly handles?: boolean;
}

/**
 * Assise de machine : poteau réglable (rail percé et goupille), coussin d'assise, dossier sur son
 * montant, poignées latérales.
 */
export function seatUnit(opts: SeatOptions = {}): SceneItem[] {
  const top = opts.top ?? 46;
  const from = opts.from ?? -14;
  const to = opts.to ?? 24;
  const post = (from + to) / 2 - 2;
  const out: SceneItem[] = [
    M.tube(pt(post, 2), pt(post, top - 8), 5.5),
    M.rail(pt(post + 3.6, 10), pt(post + 3.6, top - 12)),
    M.knob(pt(post + 6, top - 16)),
    M.tube(pt(from + 2, top - 8.5), pt(to - 2, top - 8.5), 3),
    M.cushion(pt(from, top - 4), pt(to, top - 4), 8),
  ];
  if (opts.back !== null) {
    const back = opts.back ?? {};
    const x = back.x ?? from - 2;
    const height = back.height ?? 62;
    const tilt = ((back.tilt ?? 8) * Math.PI) / 180;
    const a = pt(x - 4, top + 2);
    const b = pt(x - 4 - Math.sin(tilt) * height, top + 2 + Math.cos(tilt) * height);
    out.push(M.tube(pt(x - 10, top - 8), pt(b.x - 6, b.y - 6), 4), M.cushion(a, b, 8.5));
  }
  if (opts.handles ?? false) {
    out.push(M.tube(pt(to - 6, top - 8), pt(to - 2, top + 2), 2.6));
    out.push(M.handle(pt(to - 2, top + 2), pt(to + 6, top + 2), false));
  }
  return out;
}

/**
 * Colonne de poulie (vis-à-vis, poulie haute ou basse) : tour carénée, montant, poulie réglable
 * sur le rail et câble vers la poignée.
 */
export function cableColumn(
  equipment: EquipmentKind,
  columnX: number,
  wheel: Point,
  to: Ref,
  top: number,
): SceneItem[] {
  const K = kit(equipment);
  const h = Math.max(top, wheel.y + 10);
  const towerX = columnX;
  return [
    K.tower(towerX, h, 22, 3),
    K.rail(pt(columnX, 30), pt(columnX, h - 10)),
    ...(Math.abs(wheel.x - columnX) > 3 ? [K.tube(pt(columnX, wheel.y), wheel, 3)] : []),
    K.pulley(wheel, 3.6),
    K.cable(wheel, to, true),
  ];
}
