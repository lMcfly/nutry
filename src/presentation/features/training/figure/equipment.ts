/**
 * Matériel et décor, dessinés en quelques formes simples : charges tenues en main (haltères,
 * barre, kettlebell), élastiques et câbles, et un petit jeu de pièces (coussin, montant, poulie,
 * pile de plaques…) qui suffit à composer bancs, barres de traction et machines de salle.
 */
import { circle, capsule, line, placeLocal, polygon, smoothClosed } from './outline';
import { add, dir, scale } from './rig';
import type { JointName, Point, SegmentKey, Skeleton } from './rig';
import type { Shape } from './draw';

export const EQUIPMENT_KINDS = [
  'halteres',
  'barre',
  'barre-ez',
  'kettlebell',
  'elastique',
  'banc',
  'banc-incline',
  'tapis',
  'barre-traction',
  'poulie',
  'machine',
  'swiss-ball',
  'mur',
  'chaise',
  'step',
  // Accessoires du foyer : absents du catalogue du matériel, déclarés par exercice (voir
  // `exerciseFigure.ts`).
  'table',
  'serviette',
  'sac-a-dos',
  'bouteilles',
  'sliders',
  'coussin',
] as const;
export type EquipmentKind = (typeof EQUIPMENT_KINDS)[number];

export const LOAD_KINDS = [
  'halteres',
  'barre',
  'barre-ez',
  'kettlebell',
  'serviette',
  'sac-a-dos',
  'bouteilles',
] as const;
export type LoadKind = (typeof LOAD_KINDS)[number];

/**
 * Point fixe du décor, ou point attaché à une articulation (suit le mouvement) : décalé de
 * (dx, dy), ou dans le repère d'un segment (`along` le long de l'axe, `front` vers l'avant).
 */
export type Ref =
  | Point
  | {
      readonly joint: JointName;
      readonly dx?: number;
      readonly dy?: number;
      readonly seg?: SegmentKey | 'torso';
      readonly along?: number;
      readonly front?: number;
    };

export type Prop =
  | { readonly kind: 'pad'; readonly a: Ref; readonly b: Ref; readonly r: number }
  | { readonly kind: 'frame'; readonly a: Ref; readonly b: Ref; readonly r?: number }
  | { readonly kind: 'wheel'; readonly c: Ref; readonly r: number }
  | { readonly kind: 'cable'; readonly a: Ref; readonly b: Ref }
  | { readonly kind: 'band'; readonly a: Ref; readonly b: Ref }
  | { readonly kind: 'ball'; readonly c: Ref; readonly r: number }
  | { readonly kind: 'mat'; readonly x0: number; readonly x1: number }
  | { readonly kind: 'wall'; readonly x: number; readonly side: 1 | -1; readonly top: number }
  | { readonly kind: 'box'; readonly x0: number; readonly x1: number; readonly h: number }
  | {
      readonly kind: 'stack';
      readonly x: number;
      readonly y: number;
      readonly w: number;
      readonly h: number;
    }
  | { readonly kind: 'bar'; readonly c: Ref; readonly top: number }
  /** Table ou plan de travail : plateau et deux pieds. */
  | { readonly kind: 'table'; readonly x0: number; readonly x1: number; readonly h: number }
  /** Point d'ancrage d'un élastique (anneau accroché à une poignée de porte, un montant…). */
  | { readonly kind: 'anchor'; readonly at: Ref }
  // Kit des machines guidées (acier, carénage, sellerie) : voir `library/machineKit.ts`.
  /** Tube d'acier carré, à bouts droits, avec un liseré de lumière : `w` est sa largeur. */
  | { readonly kind: 'tube'; readonly a: Ref; readonly b: Ref; readonly w?: number }
  /**
   * Tour de charge vue de côté : carénage, fenêtre sur la pile de plaques et ses tiges guides,
   * goupille du sélecteur (`pin` : rang de la plaque choisie) et chapeau.
   */
  | {
      readonly kind: 'tower';
      readonly x: number;
      readonly w: number;
      readonly h: number;
      readonly pin?: number;
    }
  /** Coussin rembourré (sellerie sombre, couture) de `a` à `b`, d'épaisseur `t`. */
  | { readonly kind: 'cushion'; readonly a: Ref; readonly b: Ref; readonly t?: number }
  /** Boudin en mousse vu en bout (jambes, chevilles). */
  | { readonly kind: 'roller'; readonly c: Ref; readonly r?: number }
  /** Poulie à gorge, vue de face. */
  | { readonly kind: 'pulley'; readonly c: Ref; readonly r?: number }
  /** Poignée gainée de caoutchouc. */
  | { readonly kind: 'handle'; readonly a: Ref; readonly b: Ref }
  /** Bouton de réglage (goupille à tirer). */
  | { readonly kind: 'knob'; readonly c: Ref }
  /** Rail de réglage percé (trous visibles) de `a` à `b`. */
  | { readonly kind: 'rail'; readonly a: Ref; readonly b: Ref }
  /** Disque de fonte vu de face, sur un tenon de chargement. */
  | { readonly kind: 'disc'; readonly c: Ref; readonly r: number };

/** Une pièce de décor, rattachée à un type de matériel (filtrable) et à un plan. */
export interface SceneItem {
  readonly equipment: EquipmentKind;
  readonly prop: Prop;
  /** Devant le mannequin (câbles, élastiques) ; derrière par défaut. */
  readonly front?: boolean;
}

export type LoadHolder = 'hands' | 'handL' | 'handR' | 'back' | 'front' | 'hips' | 'chest';

export interface Load {
  readonly kind: LoadKind;
  readonly at: LoadHolder;
}

export function resolveRef(ref: Ref, sk: Skeleton): Point {
  if ('joint' in ref) {
    const p = sk.joints[ref.joint];
    let x = p.x + (ref.dx ?? 0);
    let y = p.y + (ref.dy ?? 0);
    if (ref.seg === 'torso') {
      // Repère du haut du tronc : `along` vers la tête, `front` vers l'avant.
      const t = (sk.thoracicTilt * Math.PI) / 180;
      const along = ref.along ?? 0;
      const front = ref.front ?? 0;
      x += Math.sin(t) * along + Math.cos(t) * front;
      y += Math.cos(t) * along - Math.sin(t) * front;
    } else if (ref.seg) {
      const psi = (sk.psi[ref.seg] * Math.PI) / 180;
      const s = sk.view === 'profil' || ref.seg.endsWith('L') ? 1 : -1;
      const along = ref.along ?? 0;
      const front = (ref.front ?? 0) * s;
      x += Math.sin(psi) * along + Math.cos(psi) * front;
      y += -Math.cos(psi) * along + Math.sin(psi) * front;
    }
    return { x, y };
  }
  return ref;
}

/** Quadrilatère orienté de `a` à `b`, de demi-largeur `h`, décalé de `off` sur la normale. */
function band4(a: Point, b: Point, h: number, off = 0): Point[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const n = { x: -u.y, y: u.x };
  const o = scale(n, off);
  return [
    add(add(a, o), scale(n, h)),
    add(add(b, o), scale(n, h)),
    add(add(b, o), scale(n, -h)),
    add(add(a, o), scale(n, -h)),
  ];
}

/** Rectangle aux coins arrondis (rayon `r`) orienté de `a` à `b`, demi-épaisseur `h`. */
function roundedBand(a: Point, b: Point, h: number, r: number): Point[] {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const n = { x: -u.y, y: u.x };
  const k = Math.min(r, h, len / 2);
  const at = (along: number, side: number) => add(add(a, scale(u, along)), scale(n, side));
  return [
    at(k, h),
    at(len - k, h),
    at(len, h - k),
    at(len, -h + k),
    at(len - k, -h),
    at(k, -h),
    at(0, -h + k),
    at(0, h - k),
  ];
}

function tubeShapes(a: Point, b: Point, w: number): Shape[] {
  const h = w / 2;
  return [
    { d: polygon(band4(a, b, h)), tone: 'steel' },
    { d: polygon(band4(a, b, h * 0.18, h * 0.55)), tone: 'steelEdge' },
  ];
}

function rect(x0: number, y0: number, x1: number, y1: number): string {
  return polygon([
    { x: x0, y: y0 },
    { x: x0, y: y1 },
    { x: x1, y: y1 },
    { x: x1, y: y0 },
  ]);
}

function towerShapes(x: number, w: number, h: number, pin: number): Shape[] {
  const half = w / 2;
  const shapes: Shape[] = [
    // Pied et chapeau en acier, carénage entre les deux.
    { d: rect(x - half - 5, 0, x + half + 5, 3), tone: 'steel' },
    { d: rect(x - half, 3, x + half, h - 5), tone: 'shroud' },
    { d: rect(x - half - 1.5, h - 5, x + half + 1.5, h), tone: 'steel' },
  ];
  // Fenêtre sur la pile : plaques en bas, tiges guides au-dessus.
  const wx0 = x - half * 0.62;
  const wx1 = x + half * 0.62;
  const wTop = Math.min(h * 0.72, 9 + 11 * 3.1 + 46);
  shapes.push({ d: rect(wx0, 7, wx1, wTop), tone: 'shroudDark' });
  for (const rod of [x - half * 0.32, x + half * 0.32]) {
    shapes.push({ d: rect(rod - 0.45, 9, rod + 0.45, wTop - 2), tone: 'steelEdge' });
  }
  const plates = 11;
  const pitch = 3.1;
  for (let i = 0; i < plates; i += 1) {
    const y0 = 9 + i * pitch;
    shapes.push({ d: rect(wx0 + 1.2, y0, wx1 - 1.2, y0 + pitch - 0.8), tone: 'stackPlate' });
  }
  // Tige du sélecteur jusqu'à la plaque choisie, et la goupille.
  const rank = Math.min(Math.max(pin, 0), plates - 1);
  const pinY = 9 + (plates - 1 - rank) * pitch + pitch / 2 - 0.4;
  shapes.push({ d: rect(x - 0.6, pinY, x + 0.6, wTop - 2), tone: 'steel' });
  shapes.push({
    d: capsule({ x: wx1 - 2, y: pinY }, { x: wx1 + 3.2, y: pinY }, 1.1),
    tone: 'pin',
  });
  shapes.push({ d: circle({ x: wx1 + 3.6, y: pinY }, 1.7), tone: 'pin' });
  return shapes;
}

function cushionShapes(a: Point, b: Point, t: number): Shape[] {
  const h = t / 2;
  const outline = roundedBand(a, b, h, h * 0.8);
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
  const n = { x: -u.y, y: u.x };
  const inset = Math.min(h * 0.9, len * 0.12);
  const seamA = add(add(a, scale(u, inset)), scale(n, h * 0.42));
  const seamB = add(add(b, scale(u, -inset)), scale(n, h * 0.42));
  return [
    { d: smoothClosed(outline), tone: 'upholstery' },
    { d: line([seamA, seamB]), tone: 'upholsterySeam' },
  ];
}

/** Pièces du kit des machines guidées ; `null` pour les autres pièces. */
function kitShapes(prop: Prop, sk: Skeleton): Shape[] | null {
  switch (prop.kind) {
    case 'tube':
      return tubeShapes(resolveRef(prop.a, sk), resolveRef(prop.b, sk), prop.w ?? 4.5);
    case 'tower':
      return towerShapes(prop.x, prop.w, prop.h, prop.pin ?? 4);
    case 'cushion':
      return cushionShapes(resolveRef(prop.a, sk), resolveRef(prop.b, sk), prop.t ?? 7);
    case 'roller': {
      const c = resolveRef(prop.c, sk);
      const r = prop.r ?? 4.2;
      return [
        { d: circle(c, r), tone: 'upholstery' },
        { d: circle(c, r * 0.3), tone: 'steelEdge' },
      ];
    }
    case 'pulley': {
      const c = resolveRef(prop.c, sk);
      const r = prop.r ?? 3.4;
      return [
        { d: circle(c, r), tone: 'steel' },
        { d: circle(c, r * 0.66), tone: 'shroudDark' },
        { d: circle(c, r * 0.24), tone: 'steelEdge' },
      ];
    }
    case 'handle':
      return [{ d: capsule(resolveRef(prop.a, sk), resolveRef(prop.b, sk), 1.6), tone: 'grip' }];
    case 'knob': {
      const c = resolveRef(prop.c, sk);
      return [
        { d: circle(c, 1.9), tone: 'pin' },
        { d: circle(c, 0.8), tone: 'steel' },
      ];
    }
    case 'rail': {
      const a = resolveRef(prop.a, sk);
      const b = resolveRef(prop.b, sk);
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const holes = Math.max(2, Math.floor(len / 4.5));
      const shapes: Shape[] = [{ d: polygon(band4(a, b, 1.7)), tone: 'steel' }];
      for (let i = 1; i < holes; i += 1) {
        const p = add(a, scale({ x: b.x - a.x, y: b.y - a.y }, i / holes));
        shapes.push({ d: circle(p, 0.6), tone: 'steelEdge' });
      }
      return shapes;
    }
    case 'disc': {
      const c = resolveRef(prop.c, sk);
      return [
        { d: circle(c, prop.r), tone: 'plate' },
        { d: circle(c, prop.r * 0.78), tone: 'plateFace' },
        { d: circle(c, prop.r * 0.2), tone: 'steel' },
      ];
    }
    default:
      return null;
  }
}

function propShapes(prop: Prop, sk: Skeleton): Shape[] {
  const kit = kitShapes(prop, sk);
  if (kit) return kit;
  switch (prop.kind) {
    case 'pad':
      return [
        { d: capsule(resolveRef(prop.a, sk), resolveRef(prop.b, sk), prop.r), tone: 'equipSoft' },
      ];
    case 'frame':
      return [
        {
          d: capsule(resolveRef(prop.a, sk), resolveRef(prop.b, sk), prop.r ?? 1.6),
          tone: 'equip',
        },
      ];
    case 'wheel': {
      const c = resolveRef(prop.c, sk);
      return [
        { d: circle(c, prop.r), tone: 'equip' },
        { d: circle(c, prop.r * 0.4), tone: 'equipSoft' },
      ];
    }
    case 'cable':
      return [{ d: line([resolveRef(prop.a, sk), resolveRef(prop.b, sk)]), tone: 'cable' }];
    case 'band':
      return [{ d: line([resolveRef(prop.a, sk), resolveRef(prop.b, sk)]), tone: 'band' }];
    case 'ball': {
      const c = resolveRef(prop.c, sk);
      return [
        { d: circle(c, prop.r), tone: 'equipSoft' },
        {
          d: smoothClosed(
            placeLocal(c, { x: 1, y: 0 }, { x: 0, y: 1 }, [
              [-prop.r * 0.55, prop.r * 0.45],
              [-prop.r * 0.1, prop.r * 0.72],
              [-prop.r * 0.3, prop.r * 0.4],
              [-prop.r * 0.62, prop.r * 0.12],
            ]),
          ),
          tone: 'ground',
        },
      ];
    }
    case 'mat':
      return [
        { d: capsule({ x: prop.x0, y: 1.1 }, { x: prop.x1, y: 1.1 }, 1.1), tone: 'equipSoft' },
      ];
    case 'wall': {
      const x2 = prop.x + prop.side * 7;
      return [
        {
          d: polygon([
            { x: prop.x, y: 0 },
            { x: prop.x, y: prop.top },
            { x: x2, y: prop.top },
            { x: x2, y: 0 },
          ]),
          tone: 'equipSoft',
        },
      ];
    }
    case 'box':
      return [
        {
          d: polygon([
            { x: prop.x0, y: 0 },
            { x: prop.x0, y: prop.h },
            { x: prop.x1, y: prop.h },
            { x: prop.x1, y: 0 },
          ]),
          tone: 'equipSoft',
        },
        {
          d: capsule({ x: prop.x0 + 1, y: prop.h - 0.8 }, { x: prop.x1 - 1, y: prop.h - 0.8 }, 0.8),
          tone: 'equip',
        },
      ];
    case 'stack': {
      const shapes: Shape[] = [];
      const plates = Math.max(2, Math.round(prop.h / 5));
      for (let i = 0; i < plates; i += 1) {
        const y = prop.y + (i * prop.h) / plates + 2.2;
        shapes.push({
          d: capsule({ x: prop.x - prop.w / 2, y }, { x: prop.x + prop.w / 2, y }, 2),
          tone: 'equip',
        });
      }
      return shapes;
    }
    case 'table':
      return [
        {
          d: capsule({ x: prop.x0, y: prop.h - 2.6 }, { x: prop.x1, y: prop.h - 2.6 }, 2.6),
          tone: 'equip',
        },
        ...[prop.x0 + 3, prop.x1 - 3].map((x) => ({
          d: capsule({ x, y: 0.8 }, { x, y: prop.h - 4 }, 1.5),
          tone: 'equipSoft' as const,
        })),
      ];
    case 'anchor': {
      const c = resolveRef(prop.at, sk);
      return [
        { d: capsule({ x: c.x, y: c.y + 9 }, { x: c.x, y: c.y - 9 }, 1.6), tone: 'equip' },
        { d: circle(c, 2.6), tone: 'equip' },
        { d: circle(c, 1.2), tone: 'equipSoft' },
      ];
    }
    case 'bar': {
      const c = resolveRef(prop.c, sk);
      return [
        // Potence murale : barre vue en bout, bras horizontal, montant jusqu'au sol.
        {
          d: capsule({ x: c.x - 34, y: 0.8 }, { x: c.x - 34, y: prop.top }, 2.2),
          tone: 'equipSoft',
        },
        { d: capsule({ x: c.x - 34, y: c.y + 7 }, { x: c.x, y: c.y + 7 }, 1.6), tone: 'equip' },
        { d: capsule({ x: c.x, y: c.y }, { x: c.x, y: c.y + 7 }, 1.2), tone: 'equip' },
        { d: circle(c, 2.8), tone: 'equip' },
      ];
    }
    default:
      return [];
  }
}

/** Formes du décor (derrière ou devant le mannequin). */
export function sceneShapes(items: readonly SceneItem[], sk: Skeleton, front: boolean): Shape[] {
  return items
    .filter((item) => (item.front ?? false) === front)
    .flatMap((item) => propShapes(item.prop, sk));
}

function holderPoint(sk: Skeleton, at: LoadHolder): Point {
  const j = sk.joints;
  const t = (sk.thoracicTilt * Math.PI) / 180;
  const upv = { x: Math.sin(t), y: Math.cos(t) };
  const front = { x: upv.y, y: -upv.x };
  switch (at) {
    case 'handL':
      return j.handL;
    case 'handR':
      return j.handR;
    case 'back':
      return add(add(j.neck, scale(upv, -4)), scale(front, -11.5));
    case 'front':
      return add(add(j.neck, scale(upv, -3)), scale(front, 9));
    case 'hips': {
      const lt = (sk.lumbarTilt * Math.PI) / 180;
      return add(j.pelvis, scale({ x: Math.cos(lt), y: -Math.sin(lt) }, 13));
    }
    case 'chest':
    case 'hands':
      return { x: (j.handL.x + j.handR.x) / 2, y: (j.handL.y + j.handR.y) / 2 };
  }
}

/** Axe de profondeur de la vue de profil (vers le côté éloigné), pour les barres et haltères. */
const DEPTH = { x: -0.74, y: 0.67 };

/** Disque vu de trois quarts : une ellipse étroite, orientée selon l'axe de profondeur. */
function plateDisc(c: Point, r: number, thin = 0.42): Shape[] {
  const u = DEPTH;
  const n = { x: -u.y, y: u.x };
  const rim = (k: number): Point[] =>
    Array.from({ length: 12 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 12;
      return add(c, add(scale(u, Math.cos(a) * r * thin * k), scale(n, Math.sin(a) * r * k)));
    });
  return [
    { d: smoothClosed(rim(1)), tone: 'plate' },
    { d: smoothClosed(rim(0.74).map((p) => add(p, scale(u, -r * 0.08)))), tone: 'plateFace' },
  ];
}

export interface Held {
  /** Derrière la main (côté éloigné de la charge). */
  readonly under: Shape[];
  /** Devant la main (côté proche), décalé pour laisser voir la prise. */
  readonly over: Shape[];
}

function dumbbell(sk: Skeleton, hand: 'L' | 'R'): Held {
  const c = sk.joints[`hand${hand}`];
  if (sk.view === 'profil') {
    const back = add(c, scale(DEPTH, 7));
    const front = add(c, scale(DEPTH, -7));
    return {
      under: [{ d: capsule(back, front, 1.5), tone: 'equip' }, ...plateDisc(back, 6.2, 0.5)],
      over: plateDisc(front, 6.2, 0.5),
    };
  }
  const u = dir(sk.psi[`forearm${hand}`]);
  const n = { x: -u.y, y: u.x };
  return {
    under: [{ d: capsule(add(c, scale(n, -8)), add(c, scale(n, 8)), 1.3), tone: 'equip' }],
    over: [
      { d: capsule(add(c, scale(n, -10)), add(c, scale(n, -6)), 4.6), tone: 'plate' },
      { d: capsule(add(c, scale(n, 6)), add(c, scale(n, 10)), 4.6), tone: 'plate' },
    ],
  };
}

/** Rayon d'un disque de barre (≈ 40 cm de diamètre). */
export const PLATE_RADIUS = 19;

/**
 * Barre. Vue de profil : le disque proche, de face, centré sur la barre (le disque éloigné est
 * caché derrière) ; il passe derrière les bras pour que les poings restent visibles, et le bout
 * du manchon dépasse devant. Vue de face : barre horizontale et disques de chant.
 */
function barbell(
  sk: Skeleton,
  c: Point,
  plate: number,
  faceHalf: number,
): Held & { back: Shape[] } {
  if (sk.view === 'profil') {
    const sleeve = add(c, scale(DEPTH, -4.5));
    return {
      back: [
        { d: circle(c, plate), tone: 'plate' },
        { d: circle(c, plate * 0.8), tone: 'plateFace' },
        { d: circle(c, plate * 0.26), tone: 'plate' },
      ],
      under: [],
      over: [
        { d: capsule(c, sleeve, 1.9), tone: 'equip' },
        { d: circle(sleeve, 2.3), tone: 'equip' },
      ],
    };
  }
  const half = faceHalf;
  return {
    back: [],
    under: [
      {
        d: capsule({ x: c.x - half - 12, y: c.y }, { x: c.x + half + 12, y: c.y }, 1.3),
        tone: 'equip',
      },
    ],
    over: [-1, 1].flatMap((s) => [
      {
        d: capsule(
          { x: c.x + s * half, y: c.y - plate },
          { x: c.x + s * half, y: c.y + plate },
          2.6,
        ),
        tone: 'plate' as const,
      },
      {
        d: capsule(
          { x: c.x + s * (half + 5), y: c.y - plate * 0.78 },
          { x: c.x + s * (half + 5), y: c.y + plate * 0.78 },
          2.2,
        ),
        tone: 'plateFace' as const,
      },
    ]),
  };
}

function kettlebell(c: Point, down: Point): Shape[] {
  const bell = add(c, scale(down, 9.5));
  const n = { x: -down.y, y: down.x };
  return [
    {
      d: capsule(add(c, scale(n, -3.6)), add(add(c, scale(n, -4.6)), scale(down, 5)), 1.3),
      tone: 'equip',
    },
    {
      d: capsule(add(c, scale(n, 3.6)), add(add(c, scale(n, 4.6)), scale(down, 5)), 1.3),
      tone: 'equip',
    },
    { d: capsule(add(c, scale(n, -3.2)), add(c, scale(n, 3.2)), 1.3), tone: 'equip' },
    {
      d: smoothClosed(
        placeLocal(bell, n, scale(down, -1), [
          [0, 4.6],
          [6.4, 2.4],
          [7.6, -2.4],
          [4.4, -7],
          [-4.4, -7],
          [-7.6, -2.4],
          [-6.4, 2.4],
        ]),
      ),
      tone: 'plate',
    },
  ];
}

/** Serviette tendue entre les deux mains (vue de face) ou vue en raccourci (profil). */
function towel(sk: Skeleton): Held {
  const l = sk.joints.handL;
  const r = sk.joints.handR;
  if (sk.view === 'profil') {
    const a = add(l, scale(DEPTH, 8));
    const b = add(l, scale(DEPTH, -8));
    return {
      under: [{ d: capsule(a, b, 1.9), tone: 'cloth' }],
      over: [{ d: capsule(add(b, { x: 0, y: -1 }), add(b, { x: 0, y: -6 }), 1.5), tone: 'cloth' }],
    };
  }
  const over = Math.sign(l.x - r.x) || 1;
  return {
    under: [
      {
        d: capsule(add(l, { x: over * 4, y: 0 }), add(r, { x: -over * 4, y: 0 }), 1.9),
        tone: 'cloth',
      },
    ],
    over: [
      { d: capsule(add(l, { x: 0, y: -1 }), add(l, { x: over * 1, y: -6 }), 1.5), tone: 'cloth' },
      { d: capsule(add(r, { x: 0, y: -1 }), add(r, { x: -over * 1, y: -6 }), 1.5), tone: 'cloth' },
    ],
  };
}

/** Sac à dos tenu par ses sangles : il pend sous les mains. */
function backpack(c: Point): Shape[] {
  const top = { x: c.x, y: c.y - 3 };
  return [
    { d: capsule(top, { x: c.x, y: c.y - 9 }, 0.9), tone: 'equip' },
    {
      d: smoothClosed([
        { x: c.x - 6.5, y: c.y - 10 },
        { x: c.x + 6.5, y: c.y - 10 },
        { x: c.x + 7.5, y: c.y - 21 },
        { x: c.x + 6, y: c.y - 31 },
        { x: c.x - 6, y: c.y - 31 },
        { x: c.x - 7.5, y: c.y - 21 },
      ]),
      tone: 'bag',
    },
    {
      d: capsule({ x: c.x - 4, y: c.y - 22 }, { x: c.x + 4, y: c.y - 22 }, 2.6),
      tone: 'bagPocket',
    },
  ];
}

/** Bouteille tenue dans le poing (axe oblique en profil, comme les haltères). */
function bottle(sk: Skeleton, hand: 'L' | 'R'): Held {
  const c = sk.joints[`hand${hand}`];
  if (sk.view === 'profil') {
    const base = add(c, scale(DEPTH, -10));
    const neck = add(c, scale(DEPTH, 11));
    return {
      under: [
        { d: capsule(base, add(c, scale(DEPTH, 4)), 4.4), tone: 'bottle' },
        { d: capsule(add(c, scale(DEPTH, 4)), neck, 2.2), tone: 'bottle' },
      ],
      over: [
        { d: capsule(add(c, scale(DEPTH, -3)), add(c, scale(DEPTH, 1)), 4.8), tone: 'bottle' },
        { d: circle(add(neck, scale(DEPTH, 1.5)), 2.3), tone: 'equip' },
      ],
    };
  }
  const u = dir(sk.psi[`forearm${hand}`]);
  const n = { x: -u.y, y: u.x };
  return {
    under: [
      { d: capsule(add(c, scale(n, -9)), add(c, scale(n, 4)), 4.4), tone: 'bottle' },
      { d: capsule(add(c, scale(n, 4)), add(c, scale(n, 10)), 2.2), tone: 'bottle' },
    ],
    over: [{ d: circle(add(c, scale(n, 11.5)), 2.3), tone: 'equip' }],
  };
}

export interface LoadDrawing {
  /** Derrière tout le mannequin. */
  readonly back: Shape[];
  /** Par main : sous la main et devant la main. */
  readonly L: Held;
  readonly R: Held;
  /** Devant le mannequin. */
  readonly front: Shape[];
}

/** Formes d'une charge, réparties en plans pour que la prise reste visible. */
export function loadShapes(load: Load, sk: Skeleton, frameHalf: number): LoadDrawing {
  const out: LoadDrawing = {
    back: [],
    L: { under: [], over: [] },
    R: { under: [], over: [] },
    front: [],
  };
  if (load.kind === 'halteres') {
    for (const hand of ['L', 'R'] as const) {
      const skip = hand === 'L' ? load.at === 'handR' : load.at === 'handL' || load.at === 'chest';
      if (skip) continue;
      const d = dumbbell(sk, hand);
      out[hand].under.push(...d.under);
      out[hand].over.push(...d.over);
    }
    return out;
  }
  if (load.kind === 'bouteilles') {
    for (const hand of ['L', 'R'] as const) {
      const b = bottle(sk, hand);
      out[hand].under.push(...b.under);
      out[hand].over.push(...b.over);
    }
    return out;
  }
  if (load.kind === 'serviette') {
    const t = towel(sk);
    out.L.under.push(...t.under);
    out.L.over.push(...t.over);
    return out;
  }
  if (load.kind === 'sac-a-dos') {
    const c = holderPoint(sk, load.at);
    out.L.under.push(...backpack(c));
    return out;
  }
  if (load.kind === 'kettlebell') {
    const c = holderPoint(sk, load.at);
    const down = load.at === 'chest' ? { x: 0, y: -1 } : dir(sk.psi.forearmL);
    // L'anse passe sous les doigts : la cloche est dessinée sous la main proche.
    out.L.under.push(...kettlebell(c, down));
    return out;
  }
  const c = holderPoint(sk, load.at);
  const bar = barbell(sk, c, load.kind === 'barre' ? PLATE_RADIUS : 12.5, frameHalf + 22);
  out.back.push(...bar.back);
  out.L.under.push(...bar.under);
  out.front.push(...bar.over);
  return out;
}
