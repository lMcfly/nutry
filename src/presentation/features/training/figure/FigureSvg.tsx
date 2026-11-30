import type { MovementDef } from './library';
import { frameShapes } from './model';
import type { FrameOptions, ViewBox } from './model';
import type { Pose } from './rig';
import type { Shape } from './draw';
import styles from './ExerciseFigure.module.css';

interface FigureSvgProps {
  readonly def: MovementDef;
  readonly pose: Pose;
  readonly options: FrameOptions;
  readonly box: ViewBox;
  /** Largeur en pixels (sinon fixée par la feuille de style). */
  readonly width?: number | undefined;
}

function classOf(shape: Shape): string {
  return shape.far ? `${styles[shape.tone]} ${styles.far}` : (styles[shape.tone] ?? '');
}

/** Une image du mannequin (décorative : le nom accessible est porté par le conteneur). */
export function FigureSvg({ def, pose, options, box, width }: FigureSvgProps) {
  const shapes = frameShapes(def, pose, options, box);
  const viewBox = `${box.x.toFixed(1)} ${box.y.toFixed(1)} ${box.width.toFixed(1)} ${box.height.toFixed(1)}`;
  const mirror = def.mirrored
    ? `translate(${(2 * box.x + box.width).toFixed(1)} 0) scale(-1 1)`
    : undefined;
  // Le fantôme forme un seul calque (opacité de groupe : les formes ne se superposent pas).
  const firstGhost = shapes.findIndex((s) => s.ghost);
  const ghostEnd = firstGhost < 0 ? -1 : shapes.findIndex((s, i) => i > firstGhost && !s.ghost);
  const before = firstGhost < 0 ? shapes : shapes.slice(0, firstGhost);
  const ghost = firstGhost < 0 ? [] : shapes.slice(firstGhost, ghostEnd < 0 ? undefined : ghostEnd);
  const after = firstGhost < 0 || ghostEnd < 0 ? [] : shapes.slice(ghostEnd);
  const paths = (list: readonly Shape[], prefix: string) =>
    list.map((shape, i) => (
      // Liste figée pour une pose donnée : l'ordre de dessin sert de clé.
      <path key={`${prefix}${i}`} d={shape.d} className={classOf(shape)} />
    ));
  return (
    <svg
      className={styles.svg}
      data-figure=""
      viewBox={viewBox}
      width={width ?? Math.round(box.width * 2)}
      height={
        width === undefined
          ? Math.round(box.height * 2)
          : Math.round((width * box.height) / box.width)
      }
      aria-hidden="true"
      focusable="false"
    >
      <g transform={mirror}>
        {paths(before, 'a')}
        {ghost.length > 0 && (
          <g className={styles.ghost} data-ghost="">
            {paths(ghost, 'g')}
          </g>
        )}
        {paths(after, 'b')}
      </g>
    </svg>
  );
}
