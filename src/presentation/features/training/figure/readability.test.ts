import { describe, expect, it } from 'vitest';
import { distinctMovementKeys, resolveMovement } from './library';
import { M } from './library/machineKit';
import { frameShapes, movementViewBox, workingJoints } from './model';
import { solvePose } from './rig';
import { sceneShapes } from './equipment';

const def = (key: string) => {
  const d = resolveMovement(key);
  if (!d) throw new Error(key);
  return d;
};

describe('lisibilité du mouvement', () => {
  it('articulations qui travaillent : celles des muscles surlignés qui bougent le plus', () => {
    expect(workingJoints(def('squat'), 'female').sort()).toEqual(['hipL', 'kneeL']);
    expect(workingJoints(def('curl'), 'female')).toEqual(['elbowL']);
    expect(workingJoints(def('leg-extension'), 'female')).toContain('kneeL');
    // De face, les deux côtés sont marqués.
    expect(workingJoints(def('elevation-laterale'), 'female')).toEqual(['shoulderL', 'shoulderR']);
    // Squat sur chaise, bras tendus devant : l'épaule bouge mais ne travaille pas.
    expect(workingJoints(def('squat-chaise'), 'female')).not.toContain('shoulderL');
  });

  it('fantôme, trajectoire d’accent et points d’articulation dans le rendu', () => {
    const squat = def('squat');
    const box = movementViewBox(squat, 'female');
    const [start, end] = squat.timeline.keys.map((k) => k.pose);
    if (!start || !end) throw new Error('poses');
    const shapes = frameShapes(
      squat,
      end,
      { body: 'female', ghost: start, path: true, joints: true },
      box,
    );
    const ghost = shapes.filter((s) => s.ghost);
    expect(ghost.length).toBeGreaterThan(10);
    // Le fantôme ne porte ni surlignage ni décor : seulement la silhouette.
    expect(ghost.some((s) => s.tone === 'highlight')).toBe(false);
    expect(shapes.filter((s) => s.tone === 'path')).toHaveLength(1);
    expect(shapes.filter((s) => s.tone === 'pathHead')).toHaveLength(1);
    expect(shapes.filter((s) => s.tone === 'joint')).toHaveLength(2);
    // Sans options : rien de tout cela.
    const plain = frameShapes(squat, end, { body: 'female' }, box);
    expect(plain.some((s) => s.ghost || s.tone === 'path' || s.tone === 'joint')).toBe(false);
  });

  it('cadrage serré : le mannequin occupe l’essentiel de la hauteur du cadre', () => {
    for (const key of ['squat', 'curl', 'souleve-de-terre', 'fente-avant']) {
      const d = def(key);
      const box = movementViewBox(d, 'female');
      const tops = d.timeline.keys.map((k) => solvePose(k.pose, d.view).joints.head.y + 11);
      expect(Math.max(...tops) / box.height, key).toBeGreaterThan(0.8);
    }
  });

  it('vues choisies pour l’amplitude : profil pour squats, rowing, pompes ; face pour l’épaule et l’abduction', () => {
    for (const key of ['squat', 'rowing-unilateral', 'pompe', 'rowing-machine']) {
      expect(def(key).view, key).toBe('profil');
    }
    for (const key of [
      'elevation-laterale',
      'abduction-machine',
      'developpe-epaules',
      'developpe-epaules-machine',
    ]) {
      expect(def(key).view, key).toBe('face');
    }
  });
});

describe('kit des machines guidées', () => {
  it('chaque pièce se dessine avec les teintes du kit (acier, sellerie, carénage)', () => {
    const sk = solvePose(def('squat').timeline.keys[0]?.pose ?? ({} as never), 'profil');
    const tones = (items: Parameters<typeof sceneShapes>[0]) =>
      new Set(sceneShapes(items, sk, false).map((s) => s.tone));
    expect(tones([M.tube({ x: 0, y: 0 }, { x: 0, y: 100 })])).toEqual(
      new Set(['steel', 'steelEdge']),
    );
    expect(tones([M.cushion({ x: 0, y: 40 }, { x: 30, y: 40 })])).toEqual(
      new Set(['upholstery', 'upholsterySeam']),
    );
    expect(tones([M.tower(-40)])).toEqual(
      new Set(['steel', 'steelEdge', 'shroud', 'shroudDark', 'stackPlate', 'pin']),
    );
    expect(tones([M.pulley({ x: 0, y: 100 })])).toEqual(
      new Set(['steel', 'shroudDark', 'steelEdge']),
    );
  });

  it('les machines de salle sont toutes dessinées avec le kit (tour, acier sombre, sellerie)', () => {
    const machines = distinctMovementKeys().filter((key) =>
      (def(key).scene ?? []).some((item) => item.equipment === 'machine'),
    );
    expect(machines.length).toBeGreaterThanOrEqual(20);
    for (const key of machines) {
      const scene = (def(key).scene ?? []).filter((item) => item.equipment === 'machine');
      const kinds = new Set(scene.map((item) => item.prop.kind));
      // Plus de tubes « crayon » ni de coussins clairs : uniquement les pièces du kit.
      expect(
        [...kinds].filter((k) => k === 'frame' || k === 'pad' || k === 'stack'),
        key,
      ).toEqual([]);
      expect(kinds.has('tube'), key).toBe(true);
    }
  });
});
