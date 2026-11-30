/**
 * Machines de salle guidées, dessinées avec le kit `machineKit.ts` : châssis en tubes d'acier
 * sombres, tour de charge carénée avec sa pile de plaques et son sélecteur, poulies et câbles,
 * sellerie noire, poignées, boudins, réglages. Machines génériques (aucun modèle de marque),
 * aux proportions d'usage : assise à 46 cm, tour de 1,50 m, tubes de 5 cm.
 */
import type { Ref, SceneItem } from '../equipment';
import type { Point, Pose } from '../rig';
import { jointOf, move } from './build';
import { FEET, offset, torsoFrame } from './helpers';
import { barOnBack } from './legs2';
import { M } from './machineKit';
import { ANKLE_Y, on, pose, pt } from './pose';
import type { PoseSpec } from './pose';
import type { MovementFactory } from './types';

/** Hauteur de la tour de charge des machines assises. */
const TOWER_H = 152;

/**
 * Machine assise vue de profil : tour de charge derrière, cadre principal, assise réglable,
 * dossier, poignées de maintien, et câble de la tour jusqu'à la came du mouvement (`cableTo`).
 */
function seat(
  seatTop = 46,
  backX = -14,
  backHeight = 62,
  column = -40,
  cableTo?: { readonly pivot: Point; readonly to?: Ref },
): SceneItem[] {
  const frameX = backX - 11;
  const towerX = column - 8;
  const items: SceneItem[] = [
    M.tower(towerX, TOWER_H, 24, 5),
    M.base(towerX - 16, 30),
    // Cadre : montant derrière le dossier, poutre jusqu'au chapeau de la tour.
    M.tube(pt(frameX, 2), pt(frameX, TOWER_H - 6), 5.5),
    M.tube(pt(towerX + 12, TOWER_H - 8), pt(frameX + 2, TOWER_H - 8), 5),
    M.pulley(pt(towerX + 8, TOWER_H + 2), 3.6),
    // Assise sur son poteau réglable.
    M.tube(pt(frameX, seatTop - 10), pt(16, seatTop - 10), 3.6),
    M.tube(pt(6, 2), pt(6, seatTop - 10), 5.5),
    M.rail(pt(9.6, 12), pt(9.6, seatTop - 16)),
    M.knob(pt(12.2, seatTop - 20)),
    M.cushion(pt(-15, seatTop - 4), pt(25, seatTop - 4), 8),
    // Poignées de maintien de chaque côté de l'assise.
    M.tube(pt(14, seatTop - 10), pt(17, seatTop + 1), 2.6),
    M.handle(pt(11, seatTop + 2), pt(23, seatTop + 2), false),
  ];
  if (backHeight > 0) {
    items.push(
      M.tube(pt(frameX, seatTop + 8), pt(backX - 3.5, seatTop + 8), 3),
      M.rail(pt(frameX + 3.2, seatTop + 14), pt(frameX + 3.2, seatTop + backHeight - 8)),
      M.cushion(pt(backX - 0.6, seatTop + 5), pt(backX - 1.6, seatTop + backHeight), 8.5),
    );
  }
  if (cableTo) {
    // Câble : du sommet de la tour, il descend, passe sous l'assise et remonte à la came.
    const top = pt(towerX + 8, TOWER_H + 2);
    const low = pt(towerX + 8, 8);
    const under = pt(cableTo.pivot.x, 8);
    items.push(
      M.cable(top, low),
      M.pulley(low, 2.8),
      M.cable(low, under),
      M.pulley(under, 2.8),
      M.cable(under, cableTo.to ?? cableTo.pivot),
    );
  }
  return items;
}

/**
 * Machine assise vue de face : tour carénée derrière le dossier (on la voit au-dessus des
 * épaules), deux montants, poutre haute, pied, assise et grand dossier rembourrés.
 */
function faceSeat(seatTop = 46, backTop = 122): SceneItem[] {
  return [
    M.tower(0, 200, 40, 5),
    M.tube(pt(-27, 2), pt(-27, 190), 5.5),
    M.tube(pt(27, 2), pt(27, 190), 5.5),
    M.tube(pt(-31, 190), pt(31, 190), 5.5),
    M.base(-44, 44),
    M.tube(pt(0, 2), pt(0, seatTop - 8), 6.5),
    M.knob(pt(4.5, seatTop - 20)),
    M.cushion(pt(0, seatTop + 4), pt(0, backTop), 40),
    M.cushion(pt(-22, seatTop - 4), pt(22, seatTop - 4), 8),
  ];
}

/** Dossier le long du dos d'une pose (incliné avec le tronc). */
function backPad(p: Pose, gap = 12.5, from = 0.05, to = 0.95): SceneItem {
  const pelvis = jointOf(p, 'pelvis');
  const neck = jointOf(p, 'neck');
  const tilt = p.angles.trunk;
  const { front } = torsoFrame(tilt);
  const back = pt(-front.x, -front.y);
  const a = pt(pelvis.x + (neck.x - pelvis.x) * from, pelvis.y + (neck.y - pelvis.y) * from);
  const b = pt(pelvis.x + (neck.x - pelvis.x) * to, pelvis.y + (neck.y - pelvis.y) * to);
  return M.cushion(offset(a, back, gap), offset(b, back, gap), 8.5);
}

/** Assis sur le siège ; pieds à plat devant, sauf si la pose règle les jambes elle-même. */
const sitting = (spec: Partial<PoseSpec>, seatTop = 46): Pose =>
  pose({
    trunk: -6,
    anchor: on('pelvis', 0, seatTop + 10.5),
    ...spec,
    reach:
      spec.hip === undefined
        ? { ankleL: pt(40, ANKLE_Y), ankleR: pt(40, ANKLE_Y), ...spec.reach }
        : (spec.reach ?? {}),
  });

/** Assis vu de face (cuisses vers le spectateur, raccourcies) : base des machines de face. */
const sittingFace = (spec: Partial<PoseSpec>, pelvisY = 56): Pose =>
  pose({
    hip: 12,
    knee: 0,
    fold: { thighL: 0.35, thighR: 0.35, ...spec.fold },
    anchor: on('pelvis', 0, pelvisY),
    reach: { ankleL: pt(16, ANKLE_Y), ankleR: pt(-16, ANKLE_Y), ...spec.reach },
    contacts: ['pelvis'],
    ...Object.fromEntries(Object.entries(spec).filter(([k]) => k !== 'fold' && k !== 'reach')),
  });

/** Presse à cuisses : dossier incliné, plateforme sur un rail à 45°. */
function legPress(
  ankle: { x: number; y: number },
  foot: number,
  extra: Partial<PoseSpec> = {},
): Pose {
  return pose({
    trunk: -58,
    neck: 30,
    anchor: on('pelvis', 0, 34),
    reach: { ankleL: ankle, ankleR: ankle },
    feet: foot,
    shoulder: 30,
    elbow: 20,
    grip: 'neutre',
    contacts: ['pelvis', 'heelL'],
    ...extra,
  });
}

/**
 * Presse à cuisses à 45° : châssis au sol, assise et dossier rembourrés, rails inclinés, chariot
 * chargé de disques qui suit les pieds, poignées à côté de l'assise.
 */
function legPressScene(p: Pose): SceneItem[] {
  const plate = (dx: number, dy: number): Ref => ({ joint: 'heelL', dx, dy });
  return [
    M.base(-44, 118),
    M.tube(pt(-32, 2), pt(-4, 18), 5),
    M.tube(pt(-4, 18), pt(16, 18), 4),
    // Rails à 45° et leurs jambes de force.
    M.tube(pt(14, 16), pt(110, 112), 6.5),
    M.tube(pt(110, 2), pt(110, 114), 6),
    M.tube(pt(66, 2), pt(66, 66), 5),
    M.knob(pt(92, 98)),
    // Chariot : tenon chargé de disques, plateforme sous les pieds.
    M.disc(plate(16, 4), 15),
    M.tube(plate(4, 2), plate(22, 6), 3),
    M.tube(plate(5.6, -0.6), { joint: 'toeL', dx: -0.6, dy: 5.6 }, 4.5),
    backPad(p, 12, -0.1, 0.9),
    M.cushion(pt(-18, 23), pt(12, 23), 8),
    M.handle(pt(4, 30), pt(16, 30)),
  ];
}

/**
 * Abduction / adduction assis, vue de face. Les cuisses viennent vers le spectateur : on les
 * raccourcit (`fold`) pour que l'écart des genoux se lise nettement, de 8° (jambes serrées) à
 * 50° (jambes ouvertes). Les boudins se tiennent côté extérieur (abduction : les genoux
 * poussent vers l'extérieur) ou côté intérieur (adduction : les genoux se ferment dessus) ;
 * ils suivent les genoux, et leurs bras de levier rejoignent le pivot sous l'assise.
 */
function legMachine(kind: 'abduction' | 'adduction') {
  const closed = 8;
  const open = 50;
  const sit = (hip: number) =>
    pose({
      hip,
      knee: hip,
      shoulder: 8,
      elbow: 34,
      fold: { thighL: 0.62, thighR: 0.62, shinL: 0.8, shinR: 0.8 },
      anchor: on('pelvis', 0, 65),
      grip: 'neutre',
      contacts: ['pelvis'],
    });
  // Côté du boudin par rapport au genou (+x : vers la gauche du mannequin, à droite de l'image).
  const side = kind === 'abduction' ? 1 : -1;
  const pads = (['L', 'R'] as const).flatMap((leg) => {
    const s = leg === 'L' ? side : -side;
    const knee = { joint: `knee${leg}` as const };
    return [
      M.tube({ ...knee, dx: s * 9, dy: -9 }, pt(0, 30), 3.4),
      M.cushion({ ...knee, dx: s * 9, dy: 12 }, { ...knee, dx: s * 9, dy: -10 }, 8.5, true),
    ];
  });
  return move({
    key: `${kind}-machine`,
    label: kind === 'abduction' ? 'Abduction à la machine' : 'Adduction à la machine',
    description:
      kind === 'abduction'
        ? 'Abduction à la machine, vue de face : assis, dos au dossier, genoux contre les boudins extérieurs, on écarte les jambes le plus largement possible, puis on les referme lentement.'
        : 'Adduction à la machine, vue de face : assis, jambes écartées, genoux contre les boudins intérieurs, on rapproche les genoux jusqu’à les joindre, puis on les rouvre lentement.',
    view: 'face',
    muscles: ['fessiers'],
    guides: { path: 'kneeL' },
    scene: [
      ...faceSeat(55, 132),
      M.pulley(pt(0, 30), 4),
      // Poignées de maintien sous l'assise.
      M.handle(pt(-30, 50), pt(-22, 50), false),
      M.handle(pt(22, 50), pt(30, 50), false),
      ...pads,
    ],
    keys: kind === 'abduction' ? [sit(closed), sit(open)] : [sit(open), sit(closed)],
    ms: [1100, 1300],
  });
}

export const MACHINES: Record<string, MovementFactory> = {
  'presse-cuisses': () => {
    const start = legPress(pt(38, 74), -135);
    return move({
      key: 'presse-cuisses',
      label: 'Presse à cuisses',
      description:
        'Presse à cuisses : dos et bassin plaqués au dossier, pieds à plat sur la plateforme, on fléchit les genoux vers la poitrine puis on pousse sans verrouiller les genoux.',
      view: 'profil',
      muscles: ['quadriceps', 'fessiers'],
      guides: { path: 'ankleL' },
      scene: legPressScene(start),
      keys: [legPress(pt(58, 82), -135), start],
      ms: [1300, 1100],
    });
  },

  'mollets-presse': () => {
    const p = legPress(pt(60, 84), -135);
    return move({
      key: 'mollets-presse',
      label: 'Mollets à la presse',
      description:
        'Mollets à la presse : jambes presque tendues, seul l’avant du pied sur le bas de la plateforme, on pousse avec les pointes en tendant les chevilles, puis on revient.',
      view: 'profil',
      muscles: ['mollets'],
      guides: { path: 'toeL' },
      scene: legPressScene(p),
      keys: [p, legPress(pt(61, 85), -108, { contacts: ['pelvis', 'toeL'] })],
      ms: [800, 1100],
    });
  },

  'leg-extension': () => {
    const start = sitting({
      hip: 84,
      knee: 90,
      ankle: -10,
      feet: 'free',
      grip: 'neutre',
      reach: { handL: pt(12, 50), handR: pt(12, 50) },
    });
    const knee = jointOf(start, 'kneeL');
    const shin: Ref = { joint: 'ankleL', seg: 'shinL', along: -3, front: 7.5 };
    return move({
      key: 'leg-extension',
      label: 'Leg extension',
      description:
        'Leg extension : assis, dos au dossier, boudin sur le bas des tibias, on tend les jambes jusqu’à l’horizontale puis on redescend lentement.',
      view: 'profil',
      muscles: ['quadriceps'],
      guides: { path: 'ankleL' },
      scene: [
        ...seat(46, -14, 62, -40, { pivot: pt(knee.x + 4, 2), to: pt(knee.x + 4, knee.y - 6) }),
        M.tube(pt(knee.x + 4, 2), pt(knee.x + 4, knee.y - 4), 5),
        M.lever(knee, shin, 4),
        M.pulley(knee, 4.4, true),
        M.roller(shin, 5.6),
      ],
      keys: [
        start,
        sitting({
          hip: 84,
          knee: 4,
          ankle: -10,
          feet: 'free',
          grip: 'neutre',
          reach: { handL: pt(12, 50), handR: pt(12, 50) },
        }),
      ],
      ms: [1100, 1300],
    });
  },

  'leg-curl-assis': () => {
    const start = sitting({
      hip: 84,
      knee: 4,
      ankle: -6,
      feet: 'free',
      grip: 'neutre',
      reach: { handL: pt(12, 50), handR: pt(12, 50) },
    });
    const knee = jointOf(start, 'kneeL');
    const heel: Ref = { joint: 'ankleL', seg: 'shinL', along: -2, front: -7.5 };
    return move({
      key: 'leg-curl-assis',
      label: 'Leg curl assis',
      description:
        'Leg curl assis : cuisses bloquées sous le coussin, boudin derrière les chevilles, on fléchit les genoux pour amener les talons sous le siège, puis on tend lentement.',
      view: 'profil',
      muscles: ['ischio-jambiers'],
      guides: { path: 'ankleL' },
      scene: [
        ...seat(46, -14, 62, -40, { pivot: pt(knee.x + 4, 2), to: pt(knee.x + 4, knee.y - 6) }),
        M.tube(pt(knee.x + 4, 2), pt(knee.x + 4, knee.y + 13), 5),
        // Coussin qui bloque les cuisses, sur son bras réglable.
        M.tube(pt(knee.x + 4, knee.y + 13), pt(knee.x - 6, knee.y + 13), 3),
        M.cushion(pt(knee.x - 24, knee.y + 11.5), pt(knee.x - 2, knee.y + 11.5), 7.5, true),
        M.knob(pt(knee.x + 7.5, knee.y + 6)),
        M.lever(knee, heel, 4),
        M.pulley(knee, 4.4, true),
        M.roller(heel, 5.6),
      ],
      keys: [
        start,
        sitting({
          hip: 84,
          knee: 108,
          ankle: -6,
          feet: 'free',
          grip: 'neutre',
          reach: { handL: pt(12, 50), handR: pt(12, 50) },
        }),
      ],
      ms: [1100, 1300],
    });
  },

  'leg-curl-allonge': () => {
    const top = 62;
    const lying = (knee: number) =>
      pose({
        trunk: 90,
        neck: -6,
        knee,
        ankle: -60,
        feet: 'free',
        shoulder: 100,
        elbow: 40,
        anchor: on('pelvis', 0, top + 9.5),
        grip: 'neutre',
        contacts: ['pelvis'],
      });
    const knee = jointOf(lying(0), 'kneeL');
    const hand = jointOf(lying(0), 'handL');
    const heel: Ref = { joint: 'ankleL', seg: 'shinL', along: -2, front: -7.5 };
    return move({
      key: 'leg-curl-allonge',
      label: 'Leg curl allongé',
      description:
        'Leg curl allongé : à plat ventre sur la machine, boudin au-dessus des talons, on ramène les talons vers les fesses, hanches plaquées, puis on redescend lentement.',
      view: 'profil',
      muscles: ['ischio-jambiers'],
      guides: { path: 'heelL' },
      scene: [
        M.tower(36, 118, 24, 5),
        M.base(knee.x - 8, hand.x + 14),
        M.tube(pt(knee.x + 4, 2), pt(knee.x + 4, top - 8), 5.5),
        M.tube(pt(hand.x + 4, 2), pt(hand.x + 4, top - 8), 5.5),
        M.tube(pt(knee.x + 4, top - 9), pt(hand.x + 6, top - 9), 4),
        M.cushion(pt(knee.x + 3, top - 3.5), pt(hand.x + 8, top - 3.5), 8),
        // Poignées à l'avant, sous le coussin.
        M.tube(pt(hand.x + 4, top - 14), pt(hand.x + 2, hand.y + 4), 2.6),
        M.handle(pt(hand.x - 4, hand.y + 2), pt(hand.x + 6, hand.y + 2), false),
        M.lever(knee, heel, 4),
        M.pulley(knee, 4.4, true),
        M.roller(heel, 5.6),
        M.cable(pt(44, 118), pt(knee.x + 4, top - 10)),
      ],
      keys: [lying(2), lying(110)],
      ms: [1100, 1300],
    });
  },

  'developpe-pectoral-machine': () => {
    const base = sitting({});
    const sh = jointOf(base, 'shoulderL');
    const pivot = pt(sh.x - 4, sh.y + 52);
    const at = (dx: number) => pt(sh.x + dx, sh.y - 4);
    return move({
      key: 'developpe-pectoral-machine',
      label: 'Développé pectoral à la machine',
      description:
        'Développé pectoral à la machine : assis, dos plaqué, poignées à hauteur de poitrine, on pousse les bras vers l’avant sans verrouiller les coudes, puis on revient.',
      view: 'profil',
      muscles: ['pectoraux', 'triceps'],
      guides: { path: 'handL' },
      grip: 'neutre',
      scene: [
        ...seat(46, -14, 76, -40),
        // Bras de levier convergents, articulés au-dessus du dossier.
        M.tube(pt(-25, pivot.y), pivot, 5),
        M.lever(pivot, { joint: 'handL' }, 4.2),
        M.pulley(pivot, 4.2, true),
        M.handle({ joint: 'handL', dy: -6 }, { joint: 'handL', dy: 6 }),
        M.cable(pt(-40, TOWER_H + 2), pt(pivot.x, pivot.y + 4)),
      ],
      keys: [
        sitting({ reach: { handL: at(16), handR: at(16) } }),
        sitting({ reach: { handL: at(54), handR: at(54) } }),
      ],
      ms: [1100, 1300],
    });
  },

  'butterfly-machine': () => {
    const sit = (abduction: number, fold: number) =>
      sittingFace({
        shoulder: abduction,
        elbow: 90,
        fold: { upperArmL: fold, upperArmR: fold },
        grip: 'neutre',
      });
    const arm = (side: 'L' | 'R'): SceneItem[] => {
      const s = side === 'L' ? 1 : -1;
      return [
        // Bras pivotant depuis la poutre haute, coussin vertical contre l'avant-bras.
        M.lever(pt(s * 12, 178), { joint: `wrist${side}`, dy: 8 }, 4),
        M.pulley(pt(s * 12, 178), 3.8),
        M.cushion({ joint: `elbow${side}`, dy: -3 }, { joint: `wrist${side}`, dy: 4 }, 8, true),
      ];
    };
    return move({
      key: 'butterfly-machine',
      label: 'Butterfly à la machine',
      description:
        'Butterfly, vu de face : assis dos plaqué, avant-bras contre les appuis, coudes à hauteur d’épaules, on rapproche les bras devant la poitrine, puis on rouvre lentement.',
      view: 'face',
      muscles: ['pectoraux'],
      guides: { path: 'elbowL' },
      scene: [...faceSeat(46, 126), ...arm('L'), ...arm('R')],
      keys: [sit(88, 1), sit(70, 0.34)],
      ms: [1200, 1300],
    });
  },

  'developpe-epaules-machine': () => {
    const sit = (shoulder: number, elbow: number) =>
      sittingFace({ shoulder, elbow, grip: 'pronation' });
    const arm = (side: 'L' | 'R'): SceneItem[] => {
      const s = side === 'L' ? 1 : -1;
      const pivot = pt(s * 40, 98);
      return [
        // Bras de levier articulés de chaque côté du dossier, poignées au bout.
        M.lever(pivot, { joint: `hand${side}`, dx: s * 2 }, 4.2),
        M.pulley(pivot, 4),
        M.handle({ joint: `hand${side}`, dy: -5 }, { joint: `hand${side}`, dy: 5 }),
      ];
    };
    return move({
      key: 'developpe-epaules-machine',
      label: 'Développé épaules à la machine',
      description:
        'Développé épaules à la machine, vu de face : assis dos plaqué, poignées à hauteur d’épaules, on pousse vers le haut sans cambrer, puis on redescend jusqu’aux épaules.',
      view: 'face',
      muscles: ['epaules', 'triceps'],
      guides: { path: 'handL' },
      scene: [
        ...faceSeat(46, 128),
        M.tube(pt(-40, 98), pt(-27, 98), 4),
        M.tube(pt(27, 98), pt(40, 98), 4),
        ...arm('L'),
        ...arm('R'),
      ],
      keys: [sit(92, 88), sit(164, 14)],
      ms: [1200, 1200],
    });
  },

  'rowing-machine': () => {
    const base = sitting({ trunk: 8 });
    const sh = jointOf(base, 'shoulderL');
    const pivot = pt(sh.x + 66, 30);
    const chest = jointOf(base, 'neck');
    const padX = chest.x + 18;
    return move({
      key: 'rowing-machine',
      label: 'Rowing à la machine',
      description:
        'Rowing à la machine : assis, poitrine contre l’appui, on tire les poignées en ramenant les coudes vers l’arrière et en serrant les omoplates, puis on tend les bras.',
      view: 'profil',
      muscles: ['dos', 'biceps'],
      guides: { path: 'handL' },
      grip: 'neutre',
      scene: [
        M.tower(pivot.x + 18, TOWER_H, 24, 5),
        M.base(-20, pivot.x + 34),
        M.tube(pt(6, 2), pt(6, 36), 5.5),
        M.rail(pt(9.6, 10), pt(9.6, 32)),
        M.knob(pt(12.2, 26)),
        M.cushion(pt(-14, 42), pt(24, 42), 8),
        // Appui de poitrine sur son bras réglable.
        M.tube(pt(padX + 14, 2), pt(padX + 14, chest.y - 18), 5.5),
        M.tube(pt(padX + 14, chest.y - 22), pt(padX + 4, chest.y - 22), 3.4),
        M.rail(pt(padX + 4, chest.y - 26), pt(padX + 22, chest.y - 26)),
        M.cushion(pt(padX, chest.y - 40), pt(padX, chest.y - 4), 8.5),
        // Bras de levier articulé en bas, poignées verticales.
        M.tube(pt(pivot.x, 2), pivot, 5.5),
        M.lever(pivot, { joint: 'handL' }, 4.2),
        M.pulley(pivot, 4.2, true),
        M.handle({ joint: 'handL', dy: -6 }, { joint: 'handL', dy: 6 }),
        M.cable(pt(pivot.x + 26, TOWER_H + 2), pivot),
      ],
      keys: [
        sitting({
          trunk: 8,
          reach: { handL: pt(sh.x + 54, sh.y - 8), handR: pt(sh.x + 54, sh.y - 8) },
        }),
        sitting({
          trunk: 4,
          reach: { handL: pt(sh.x + 8, sh.y - 16), handR: pt(sh.x + 8, sh.y - 16) },
        }),
      ],
      ms: [1100, 1300],
    });
  },

  'abduction-machine': () => legMachine('abduction'),

  'adduction-machine': () => legMachine('adduction'),

  'mollets-machine-debout': () => {
    const block = 10;
    const stand = (ankle: number) =>
      pose({
        ankle,
        anchor: on('toeL', 14, block),
        grip: 'pronation',
        shoulder: 150,
        elbow: 150,
        contacts: ['toeL', 'toeR'],
      });
    return move({
      key: 'mollets-machine-debout',
      label: 'Mollets à la machine debout',
      description:
        'Mollets à la machine debout : épaules sous les coussins, pointes de pieds au bord de la plateforme, talons dans le vide, on monte sur les pointes puis on redescend sous le niveau de la plateforme.',
      view: 'profil',
      muscles: ['mollets'],
      guides: { path: 'heelL' },
      scene: [
        M.tower(-48, 200, 24, 5),
        M.base(-62, 24),
        M.tube(pt(-30, 2), pt(-30, 196), 5.5),
        M.tube(pt(-6, block / 2), pt(20, block / 2), block),
        M.lever(pt(-30, 160), { joint: 'neck', dx: -4, dy: 6 }, 4.2),
        M.pulley(pt(-30, 160), 4),
        M.cushion({ joint: 'neck', dx: -12, dy: 3 }, { joint: 'neck', dx: 7, dy: 3 }, 7, true),
        M.handle({ joint: 'handL', dy: -4 }, { joint: 'handL', dy: 4 }),
      ],
      keys: [stand(18), stand(-30)],
      ms: [800, 1100],
      holds: [300, 500],
    });
  },

  'mollets-machine-assis': () => {
    const legs = (y: number) => ({ ankleL: pt(43, y), ankleR: pt(43, y) });
    const sit = (y: number, mode: 'flat' | 'toes') =>
      pose({
        anchor: on('pelvis', 0, 56),
        reach: { ...legs(y), handL: pt(32, 82), handR: pt(32, 82) },
        feet: mode,
        grip: 'neutre',
      });
    return move({
      key: 'mollets-machine-assis',
      label: 'Mollets à la machine assis',
      description:
        'Mollets à la machine assis : genoux sous les coussins, pointes de pieds sur la plateforme, on monte les talons le plus haut possible, puis on les descend sous la plateforme.',
      view: 'profil',
      muscles: ['mollets'],
      guides: { path: 'kneeL' },
      scene: [
        M.base(-22, 74),
        M.tube(pt(6, 2), pt(6, 36), 5.5),
        M.cushion(pt(-15, 42), pt(25, 42), 8),
        M.tube(pt(36, 4), pt(54, 4), 6),
        M.tube(pt(62, 2), pt(62, 92), 5.5),
        M.lever(pt(62, 72), { joint: 'kneeL', dx: 4, dy: 9 }, 4),
        M.pulley(pt(62, 72), 4),
        M.cushion({ joint: 'kneeL', dx: -16, dy: 9 }, { joint: 'kneeL', dx: 4, dy: 9 }, 7, true),
        M.disc(pt(70, 78), 14),
        M.handle({ joint: 'handL', dy: -4 }, { joint: 'handL', dy: 4 }),
      ],
      keys: [sit(ANKLE_Y, 'flat'), sit(14, 'toes')],
      ms: [800, 1100],
      holds: [300, 500],
    });
  },

  'traction-assistee-machine': () => {
    const handles = pt(10, 214);
    const kneel = (y: number) =>
      pose({
        hip: 0,
        knee: 92,
        ankle: -80,
        feet: 'free',
        anchor: on('kneeL', 0, y),
        reach: { handL: handles, handR: handles },
        grip: 'neutre',
        contacts: ['kneeL'],
      });
    return move({
      key: 'traction-assistee-machine',
      label: 'Traction assistée à la machine',
      description:
        'Traction assistée : à genoux sur le repose-genoux, mains aux poignées hautes, on tire les coudes vers les côtes jusqu’au menton au-dessus des poignées, puis on redescend.',
      view: 'profil',
      muscles: ['dos', 'biceps'],
      guides: { path: 'neck' },
      scene: assistedFrame(handles, true),
      keys: [kneel(96), kneel(140)],
      ms: [1300, 1300],
    });
  },

  'dips-assistes': () => {
    const bars = pt(6, 128);
    const kneel = (y: number) =>
      pose({
        trunk: 6,
        hip: 4,
        knee: 92,
        ankle: -80,
        feet: 'free',
        anchor: on('kneeL', 0, y),
        reach: { handL: bars, handR: bars },
        grip: 'neutre',
        contacts: ['kneeL'],
      });
    return move({
      key: 'dips-assistes',
      label: 'Dips assistés',
      description:
        'Dips assistés : à genoux sur le repose-genoux, mains sur les poignées parallèles, on fléchit les coudes vers l’arrière pour descendre, buste légèrement penché, puis on pousse.',
      view: 'profil',
      muscles: ['triceps', 'pectoraux'],
      guides: { path: 'neck' },
      scene: assistedFrame(bars, false),
      keys: [kneel(76), kneel(52)],
      ms: [1200, 1000],
    });
  },

  'crunch-machine': () => {
    const sit = (trunk: number, spine: number) => {
      const p = sitting({ trunk, spine, neck: 12 });
      const head = jointOf(p, 'head');
      const t = pt(head.x + 6, head.y - 4);
      return sitting({ trunk, spine, neck: 12, reach: { handL: t, handR: t }, grip: 'neutre' });
    };
    return move({
      key: 'crunch-machine',
      label: 'Crunch à la machine',
      description:
        'Crunch à la machine : assis, poignées près de la tête, on enroule le buste vers l’avant en contractant les abdominaux, puis on revient lentement.',
      view: 'profil',
      muscles: ['abdominaux'],
      guides: { path: 'head' },
      scene: [
        ...seat(46, -14, 30),
        M.pulley(pt(-25, 140), 4),
        M.lever(pt(-25, 140), { joint: 'handL' }, 4),
        M.handle({ joint: 'handL', dy: -5 }, { joint: 'handL', dy: 5 }),
      ],
      keys: [sit(-4, 0), sit(10, 44)],
      ms: [1000, 1300],
    });
  },

  hyperextension: () => {
    const legs = { ankleL: pt(-52, 22), ankleR: pt(-52, 22) };
    const lean = (trunk: number) => {
      const p = pose({
        trunk,
        neck: -6,
        anchor: on('pelvis', 0, 74),
        reach: legs,
        ankle: 8,
        feet: 'free',
        contacts: ['pelvis', 'heelL'],
      });
      const t = jointOf(p, 'neck');
      return pose({
        trunk,
        neck: -6,
        anchor: on('pelvis', 0, 74),
        reach: { ...legs, handL: t, handR: t },
        ankle: 8,
        feet: 'free',
        grip: 'nuque',
        contacts: ['pelvis', 'heelL'],
      });
    };
    return move({
      key: 'hyperextension',
      label: 'Hyperextension',
      description:
        'Hyperextension au banc à 45° : hanches calées sur le coussin, chevilles bloquées, on descend le buste dos plat, puis on remonte jusqu’à l’alignement avec les jambes, sans cambrer.',
      view: 'profil',
      muscles: ['lombaires', 'fessiers'],
      guides: { path: 'neck', back: true },
      scene: [
        M.base(-72, 22),
        // Banc à 45° : longeron incliné, jambe avant, coussin des hanches réglable.
        M.tube(pt(-62, 4), pt(8, 62), 6),
        M.tube(pt(12, 2), pt(12, 58), 5.5),
        M.rail(pt(-12, 30), pt(4, 44)),
        M.knob(pt(-2, 34)),
        M.cushion(pt(2, 60), pt(15, 73), 10),
        M.handle(pt(14, 54), pt(20, 60), false),
        // Cale-pieds : plateforme et boudins derrière les chevilles.
        M.tube({ joint: 'heelL', dx: -3, dy: -3 }, { joint: 'toeL', dx: 3, dy: -3 }, 3),
        M.roller({ joint: 'ankleL', dx: 3, dy: -6 }, 4.4),
      ],
      keys: [lean(150), lean(46)],
      ms: [1300, 1200],
    });
  },

  'hyperextension-inversee': () => {
    const top = 80;
    const lying = (hip: number) => {
      const p = pose({
        trunk: 90,
        neck: -6,
        hip,
        ankle: -60,
        feet: 'free',
        anchor: on('pelvis', 2, top + 9.5),
      });
      const sh = jointOf(p, 'shoulderL');
      return pose({
        trunk: 90,
        neck: -6,
        hip,
        ankle: -60,
        feet: 'free',
        anchor: on('pelvis', 2, top + 9.5),
        reach: { handL: pt(sh.x + 22, top - 4), handR: pt(sh.x + 22, top - 4) },
        grip: 'pronation',
        contacts: ['pelvis'],
      });
    };
    return move({
      key: 'hyperextension-inversee',
      label: 'Hyperextension inversée',
      description:
        'Hyperextension inversée : à plat ventre sur le banc, hanches au bord, mains agrippées, on monte les jambes tendues jusqu’à l’alignement avec le buste, puis on redescend.',
      view: 'profil',
      muscles: ['fessiers', 'lombaires'],
      guides: { path: 'ankleL' },
      scene: [
        M.base(-4, 92),
        M.tube(pt(12, 2), pt(12, top - 8), 5.5),
        M.tube(pt(72, 2), pt(72, top - 8), 5.5),
        M.tube(pt(8, top - 9), pt(80, top - 9), 4),
        M.cushion(pt(4, top - 3.5), pt(82, top - 3.5), 8),
        M.tube(pt(80, top - 9), pt(84, top - 4), 2.6),
      ],
      keys: [lying(64), lying(-2)],
      ms: [1100, 1200],
    });
  },

  'extension-lombaire-machine': () => {
    const sit = (trunk: number) => {
      const p = sitting({ trunk, neck: -trunk * 0.4 });
      const sh = jointOf(p, 'shoulderL');
      return sitting({
        trunk,
        neck: -trunk * 0.4,
        reach: { handL: pt(sh.x + 10, sh.y - 20), handR: pt(sh.x + 10, sh.y - 20) },
        grip: 'neutre',
      });
    };
    const roll: Ref = { joint: 'neck', seg: 'torso', along: -10, front: -13 };
    return move({
      key: 'extension-lombaire-machine',
      label: 'Extension lombaire à la machine',
      description:
        'Extension lombaire à la machine : assis, haut du dos contre le coussin, on pousse le dos vers l’arrière jusqu’à la verticale, sans à-coup, puis on revient.',
      view: 'profil',
      muscles: ['lombaires'],
      guides: { path: 'neck', back: true },
      scene: [
        ...seat(46, -14, 0),
        M.lever(pt(-14, 56), roll, 4),
        M.pulley(pt(-14, 56), 4.2, true),
        M.cushion({ ...roll, dy: -7 }, { ...roll, dy: 7 }, 9, true),
        M.handle({ joint: 'handL', dy: -5 }, { joint: 'handL', dy: 5 }),
      ],
      keys: [sit(36), sit(-6)],
      ms: [1300, 1200],
    });
  },

  'reverse-fly-machine': () => {
    const sit = (abduction: number, fold: number) =>
      sittingFace({
        shoulder: abduction,
        elbow: 6,
        fold: { upperArmL: fold, upperArmR: fold, forearmL: fold, forearmR: fold },
        grip: 'neutre',
      });
    return move({
      key: 'reverse-fly-machine',
      label: 'Reverse fly à la machine',
      description:
        'Reverse fly à la machine, vu de face : assis poitrine contre l’appui, bras tendus devant, on ouvre les bras vers l’arrière en serrant les omoplates, puis on revient.',
      view: 'face',
      muscles: ['epaules', 'dos'],
      guides: { path: 'handL' },
      scene: [
        M.tower(0, 200, 40, 5),
        M.tube(pt(-27, 2), pt(-27, 190), 5.5),
        M.tube(pt(27, 2), pt(27, 190), 5.5),
        M.tube(pt(-31, 190), pt(31, 190), 5.5),
        M.base(-44, 44),
        M.tube(pt(0, 2), pt(0, 38), 6.5),
        M.cushion(pt(-22, 42), pt(22, 42), 8),
        M.lever(pt(12, 178), { joint: 'handL', dy: 6 }, 4),
        M.lever(pt(-12, 178), { joint: 'handR', dy: 6 }, 4),
        M.handle({ joint: 'handL', dy: -5 }, { joint: 'handL', dy: 5 }),
        M.handle({ joint: 'handR', dy: -5 }, { joint: 'handR', dy: 5 }),
      ],
      keys: [sit(84, 0.25), sit(88, 1)],
      ms: [1100, 1300],
    });
  },

  'hack-squat': () => {
    const feet = { ankleL: pt(18, ANKLE_Y + 4), ankleR: pt(18, ANKLE_Y + 4) };
    const sled = (x: number, y: number) =>
      pose({
        trunk: -20,
        neck: 14,
        anchor: on('pelvis', x, y),
        reach: { ...feet },
        shoulder: 140,
        elbow: 120,
        grip: 'neutre',
        contacts: ['heelL', 'pelvis'],
      });
    const start = sled(-4, 90);
    return move({
      key: 'hack-squat',
      label: 'Hack squat',
      description:
        'Hack squat : dos et épaules plaqués contre le dossier incliné, pieds sur la plateforme, on fléchit les genoux en descendant le long du rail, puis on pousse.',
      view: 'profil',
      muscles: ['quadriceps', 'fessiers'],
      guides: { path: 'pelvis' },
      scene: [
        M.base(-70, 44),
        // Rails inclinés et jambe de force arrière.
        M.tube(pt(-54, 2), pt(-6, 176), 6.5),
        M.tube(pt(-66, 2), pt(-26, 150), 5),
        M.tube(pt(-26, 150), pt(-12, 154), 4),
        // Chariot : dossier, épaulières, poignées et tenon chargé de disques.
        M.disc({ joint: 'neck', dx: -22, dy: -8 }, 16),
        M.cushion({ joint: 'pelvis', dx: -11, dy: -4 }, { joint: 'neck', dx: -10, dy: 4 }, 8.5),
        M.cushion({ joint: 'neck', dx: -8, dy: 6 }, { joint: 'neck', dx: 7, dy: 6 }, 7, true),
        // Plateforme inclinée sous les pieds.
        M.tube(pt(2, 3), pt(40, 9), 5),
      ],
      keys: [start, sled(-24, 50)],
      ms: [1400, 1100],
    });
  },

  'squat-smith': () => {
    const base = barOnBack({ anchor: FEET });
    const bottom = barOnBack({ trunk: 30, hip: 116, knee: 116, neck: -12, anchor: FEET });
    const bar = jointOf(base, 'handL');
    return move({
      key: 'squat-smith',
      label: 'Squat à la smith machine',
      description:
        'Squat à la smith machine : barre guidée sur le haut du dos, pieds légèrement devant, on descend en gardant le dos droit jusqu’aux cuisses horizontales, puis on remonte.',
      view: 'profil',
      muscles: ['quadriceps', 'fessiers'],
      guides: { path: 'pelvis', back: true },
      scene: [
        M.base(bar.x - 52, bar.x + 46),
        // Cadre : deux montants, poutre haute ; rail de guidage, butées de sécurité.
        M.tube(pt(bar.x - 44, 2), pt(bar.x - 44, 214), 6),
        M.tube(pt(bar.x + 40, 2), pt(bar.x + 40, 214), 6),
        M.tube(pt(bar.x - 48, 212), pt(bar.x + 44, 212), 6),
        M.tube(pt(bar.x - 2, 4), pt(bar.x - 2, 210), 2.6),
        M.tube(pt(bar.x - 10, 62), pt(bar.x + 6, 62), 3),
        // La barre guidée, vue en bout : disque, manchon et crochet, elle suit le haut du dos.
        M.disc({ joint: 'handL', dx: -2 }, 18),
        M.roller({ joint: 'handL', dx: -2 }, 2.6),
        M.tube({ joint: 'handL', dx: -2, dy: 2 }, { joint: 'handL', dx: -2, dy: 9 }, 2),
      ],
      keys: [base, bottom],
      ms: [1300, 1100],
    });
  },
};

/**
 * Station de tractions et dips assistés : grand cadre, tour de charge, poutre haute avec ses
 * poignées (tractions) ou poignées parallèles (dips), repose-genoux sur un bras de levier, marche.
 */
function assistedFrame(grips: Point, pullUp: boolean): SceneItem[] {
  return [
    M.tower(-50, 200, 24, 6),
    M.base(-66, 34),
    M.tube(pt(-30, 2), pt(-30, 228), 6),
    M.tube(pt(-34, 226), pt(grips.x + 8, 226), 5.5),
    ...(pullUp
      ? [
          M.tube(pt(grips.x, 226), pt(grips.x, grips.y + 4), 3),
          M.handle(pt(grips.x - 5, grips.y), pt(grips.x + 5, grips.y), false),
        ]
      : [
          M.tube(pt(-30, grips.y - 4), pt(grips.x - 4, grips.y - 4), 4),
          M.handle(pt(grips.x - 6, grips.y - 2), pt(grips.x + 8, grips.y - 2), false),
        ]),
    // Marche d'accès.
    M.tube(pt(-30, 40), pt(-8, 40), 4),
    // Repose-genoux : bras de levier articulé sur le montant, coussin sous les genoux.
    M.lever(pt(-30, 30), { joint: 'kneeL', dx: -8, dy: -8 }, 4),
    M.pulley(pt(-30, 30), 4),
    M.cushion({ joint: 'kneeL', dx: -4, dy: -9 }, { joint: 'kneeL', dx: -30, dy: -9 }, 7),
  ];
}
