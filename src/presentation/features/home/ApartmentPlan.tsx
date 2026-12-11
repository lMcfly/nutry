import { useLayoutEffect, useMemo, useRef } from 'react';
import type { CSSProperties, RefObject } from 'react';
import type { CompanionView, HomeView } from '@application/usecases';
import { ROOM_LABELS } from '@domain/home';
import type { DayPeriod, RoomId } from '@domain/home';
import type { Season } from '@domain/season';
import { LockIcon } from '../../components/icons';
import { Nutry } from '../companion/Nutry';
import { ChristmasHat, XMAS } from './drawings/seasonal';
import { FRONT_Z, pointStyle, project } from './geometry';
import type { Insets } from './geometry';
import { lockedRoomLabel, shortRoom } from './homeLabels';
import { PLAN_FLOORS, cellView, planLayout } from './plan';
import type { PlanLayout, Rect } from './plan';
import { Room } from './Room';
import { useElementSize } from './useElementSize';
import styles from './ApartmentPlan.module.css';

const px = (r: Rect, dy: number): CSSProperties => ({
  left: `${r.x.toFixed(1)}px`,
  top: `${(r.y + dy).toFixed(1)}px`,
  width: `${r.w.toFixed(1)}px`,
  height: `${r.h.toFixed(1)}px`,
});

/** Couleurs de la coupe (murs coupés, planchers, cage d'escalier, toit), accordées aux pièces. */
const C = {
  frame: '#ecd7b8',
  frameEdge: '#d6b48d',
  slab: '#c39066',
  slabTop: '#e0b78b',
  hall: '#f3e7d4',
  hallStripe: '#ead9c0',
  stair: '#d3a477',
  stairEdge: '#a87a52',
  rail: '#8d6343',
  door: '#c9a27a',
  doorFrame: '#fbf6ec',
  roof: '#d4866a',
  roofDark: '#b96a50',
  attic: '#f4e6d0',
  chimney: '#c77a5c',
  ground: '#a9c99a',
  groundSnow: '#f4f8fb',
  bush: '#7bb07f',
} as const;

/** Volée d'escalier d'un niveau au suivant (montée vers la droite ou vers la gauche). */
function Flight({ x, y, w, h, up }: { x: number; y: number; w: number; h: number; up: 'r' | 'l' }) {
  const n = Math.max(6, Math.min(12, Math.round(h / 13)));
  const run = w / n;
  const rise = h / n;
  const dir = up === 'r' ? 1 : -1;
  const start = up === 'r' ? x : x + w;
  let d = `M${start.toFixed(1)} ${(y + h).toFixed(1)}`;
  for (let i = 0; i < n; i += 1) {
    d += ` V${(y + h - (i + 1) * rise).toFixed(1)} H${(start + dir * (i + 1) * run).toFixed(1)}`;
  }
  // Limon : épaisseur constante sous les marches, rien sous le plancher.
  const T = Math.max(6, Math.min(16, h * 0.13));
  d += ` V${(y + T).toFixed(1)} L${(start + dir * Math.min(w * 0.6, (T * w) / h)).toFixed(1)} ${(y + h).toFixed(1)} Z`;
  const lift = Math.min(18, h * 0.18);
  const nose = (i: number) => ({ x: start + dir * (i + 0.5) * run, y: y + h - (i + 1) * rise });
  const first = nose(0);
  const last = nose(n - 1);
  return (
    <g>
      <path d={d} fill={C.stair} stroke={C.stairEdge} strokeWidth="1" strokeLinejoin="round" />
      {Array.from({ length: n }, (_, i) => {
        const p = nose(i);
        return (
          <path
            key={i}
            d={`M${p.x.toFixed(1)} ${p.y.toFixed(1)} V${(p.y - lift).toFixed(1)}`}
            stroke={C.rail}
            strokeOpacity=".75"
            strokeWidth="1"
          />
        );
      })}
      <path
        d={`M${first.x.toFixed(1)} ${(first.y - lift).toFixed(1)} L${last.x.toFixed(1)} ${(last.y - lift).toFixed(1)}`}
        stroke={C.rail}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx={first.x} cy={first.y - lift} r="2" fill={C.rail} />
    </g>
  );
}

/** Porte d'une cloison (entre une pièce et le palier), posée sur le plancher. */
function Door({
  x,
  floor,
  h,
  wall,
  glass,
  width,
}: {
  x: number;
  floor: number;
  h: number;
  wall: number;
  glass?: boolean;
  width?: number;
}) {
  const w = width ?? wall + 8;
  const dh = Math.min(h * 0.5, 66);
  const left = x - w / 2;
  const top = floor - dh;
  return (
    <g>
      <path
        d={`M${left} ${floor} V${top + 3} Q${left} ${top} ${left + 3} ${top} H${left + w - 3} Q${left + w} ${top} ${left + w} ${top + 3} V${floor} Z`}
        fill={C.doorFrame}
        stroke={C.frameEdge}
        strokeWidth="1"
      />
      <rect
        x={left + 2}
        y={top + 2}
        width={w - 4}
        height={dh - 2}
        rx="1.5"
        fill={glass ? '#cfe6f2' : C.door}
      />
      {glass ? (
        <path d={`M${left + w / 2} ${top + 2} V${floor}`} stroke={C.doorFrame} strokeWidth="1.4" />
      ) : (
        <>
          <rect
            x={left + 4}
            y={top + 5}
            width={w - 8}
            height={dh * 0.3}
            rx="1"
            fill="none"
            stroke={C.stairEdge}
            strokeOpacity=".45"
          />
          <circle cx={left + w - 4.5} cy={floor - dh * 0.45} r="1.4" fill={XMAS.gold} />
        </>
      )}
    </g>
  );
}

/** Neige posée sur le toit : bourrelet ondulé qui suit les deux pentes. */
function snowCap(
  x0: number,
  eave: number,
  cx: number,
  ridge: number,
  x1: number,
  t: number,
): string {
  const along = (ax: number, ay: number, bx: number, by: number, steps: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const u = i / steps;
      return { x: ax + (bx - ax) * u, y: ay + (by - ay) * u, k: i };
    });
  const top = [...along(x0, eave, cx, ridge, 8), ...along(cx, ridge, x1, eave, 8).slice(1)];
  const bottom = top
    .map((p) => ({ x: p.x, y: p.y + t * (0.8 + 0.45 * Math.abs(Math.sin(p.k * 1.7))) }))
    .reverse();
  const pts = [...top.map((p) => ({ x: p.x, y: p.y - 1.5 })), ...bottom];
  return `M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' L')} Z`;
}

/** Toit à deux pentes : tuiles, grenier et son œil-de-bœuf, cheminée (fumée), neige de Noël. */
function Roof({ layout, festive, lit }: { layout: PlanLayout; festive: boolean; lit: boolean }) {
  const { roof, house, wall } = layout;
  const cx = house.x + house.w / 2;
  const t = Math.max(7, wall * 1.2, (roof.eave - roof.ridge) * 0.13);
  const outer = `M${roof.x0} ${roof.eave} L${cx} ${roof.ridge} L${roof.x1} ${roof.eave} Z`;
  const slope = (roof.eave - roof.ridge) / (cx - roof.x0);
  const innerX0 = house.x + wall;
  const innerX1 = house.x + house.w - wall;
  const innerTop = roof.ridge + t / Math.cos(Math.atan(slope));
  const innerEave = Math.min(roof.eave, innerTop + slope * (cx - innerX0));
  const inner = `M${innerX0} ${roof.eave} L${innerX0} ${innerEave} L${cx} ${innerTop} L${innerX1} ${innerEave} L${innerX1} ${roof.eave} Z`;
  const eyeR = Math.max(5, Math.min(14, (roof.eave - innerTop) * 0.28));
  const eyeY = innerTop + (roof.eave - innerTop) * 0.58;
  const { x: chimX, w: chimW, top: chimTop, base: chimBase } = chimney(layout);
  const count = Math.max(6, Math.round((roof.x1 - roof.x0) / 26));
  const bulbs = festive
    ? Array.from({ length: count }, (_, i) => {
        const u = (i + 0.5) / count;
        const x = roof.x0 + 6 + u * (roof.x1 - roof.x0 - 12);
        return { x, y: roof.eave + 3 + Math.sin(((i % 3) / 3) * Math.PI) * 4 };
      })
    : [];
  const bulbColors = [XMAS.red, XMAS.gold, '#9cc0a4', '#90c1dc'];
  return (
    <g>
      {/* cheminée, derrière le toit */}
      <rect x={chimX} y={chimTop} width={chimW} height={chimBase - chimTop} fill={C.chimney} />
      <rect x={chimX - 2} y={chimTop - 4} width={chimW + 4} height="5" rx="1.5" fill={C.roofDark} />
      {festive && (
        <rect x={chimX - 3} y={chimTop - 8} width={chimW + 6} height="6" rx="3" fill={XMAS.snow} />
      )}
      <g className={styles.smoke} fill="#fff" opacity=".7">
        <circle cx={chimX + chimW / 2} cy={chimTop - 12} r="4" />
        <circle cx={chimX + chimW / 2 + 5} cy={chimTop - 22} r="5.5" />
        <circle cx={chimX + chimW / 2 + 12} cy={chimTop - 34} r="6.5" />
      </g>
      <path d={outer} fill={C.roof} stroke={C.roofDark} strokeWidth="1.2" strokeLinejoin="round" />
      <path d={inner} fill={C.attic} />
      {/* œil-de-bœuf du grenier */}
      <circle cx={cx} cy={eyeY} r={eyeR + 2.5} fill={C.doorFrame} stroke={C.frameEdge} />
      <circle cx={cx} cy={eyeY} r={eyeR} fill={lit ? '#ffd690' : '#cfe6f2'} />
      <path
        d={`M${cx - eyeR} ${eyeY} H${cx + eyeR} M${cx} ${eyeY - eyeR} V${eyeY + eyeR}`}
        stroke={C.doorFrame}
        strokeWidth="1.6"
      />
      {festive && (
        <>
          {/* couronne sur l'œil-de-bœuf */}
          <circle
            cx={cx}
            cy={eyeY}
            r={eyeR + 4}
            fill="none"
            stroke={XMAS.fir}
            strokeWidth="3.4"
            strokeDasharray="2 1.4"
          />
          <circle cx={cx} cy={eyeY + eyeR + 4} r="2.4" fill={XMAS.red} />
          {/* neige sur le toit */}
          <path
            d={snowCap(roof.x0 - 2, roof.eave, cx, roof.ridge, roof.x1 + 2, Math.max(3, t * 0.42))}
            fill={XMAS.snow}
            data-testid="plan-snow"
          />
          <path
            d={`M${roof.x0} ${roof.eave + 1} Q${(roof.x0 + roof.x1) / 2} ${roof.eave + 7} ${roof.x1} ${roof.eave + 1}`}
            stroke={XMAS.firDark}
            strokeWidth="1"
            fill="none"
          />
          {bulbs.map((b, i) => (
            <g key={b.x.toFixed(1)}>
              {lit && <circle cx={b.x} cy={b.y + 2} r="6" fill="#ffd690" opacity=".55" />}
              <ellipse
                cx={b.x}
                cy={b.y + 2}
                rx="2.2"
                ry="3"
                fill={lit ? '#fff1c2' : (bulbColors[i % 4] ?? XMAS.red)}
              />
            </g>
          ))}
        </>
      )}
    </g>
  );
}

/** Entrée de la maison : porte sous l'escalier, applique, marche et deux arbustes. */
function Entrance({
  stair,
  floor,
  ground,
  wall,
  festive,
  snowy,
  lit,
}: {
  stair: Rect;
  floor: Rect;
  ground: number;
  wall: number;
  festive: boolean;
  snowy: boolean;
  lit: boolean;
}) {
  const w = Math.min(22, Math.max(12, stair.w * 0.34));
  const cx = stair.x + stair.w - w / 2 - 4;
  const base = floor.y + floor.h;
  const dh = Math.min(floor.h * 0.5, 66);
  const wreathR = Math.min(6, w * 0.3);
  return (
    <g>
      <Door x={cx} floor={base} h={floor.h} wall={wall} width={w} />
      {lit && <circle cx={cx - w / 2 - 5} cy={base - dh - 2} r="12" fill="#ffd690" opacity=".55" />}
      <rect
        x={cx - w / 2 - 8}
        y={base - dh - 6}
        width="5"
        height="7"
        rx="2"
        fill={lit ? '#fff1c2' : C.doorFrame}
        stroke={C.frameEdge}
        strokeWidth=".8"
      />
      {festive && (
        <g>
          <circle
            cx={cx}
            cy={base - dh * 0.62}
            r={wreathR}
            fill="none"
            stroke={XMAS.fir}
            strokeWidth="2.6"
            strokeDasharray="2 1.2"
          />
          <circle cx={cx} cy={base - dh * 0.62 + wreathR} r="1.8" fill={XMAS.red} />
        </g>
      )}
      <rect x={stair.x - 2} y={ground - 1} width={stair.w + 4} height="5" rx="2" fill="#d9cbb6" />
      {[stair.x - 8, stair.x + stair.w + 8].map((x) => (
        <g key={x}>
          <circle cx={x} cy={ground - 4} r="6.5" fill={C.bush} />
          <circle cx={x + (x < cx ? -4 : 4)} cy={ground - 2} r="4.5" fill="#6aa071" />
          {snowy && (
            <path
              d={`M${x - 5} ${ground - 8} Q${x} ${ground - 13} ${x + 5} ${ground - 8}`}
              stroke={XMAS.snow}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
          )}
        </g>
      ))}
    </g>
  );
}

/** Murs coupés, planchers, cage d'escalier avec ses volées et ses portes, jardin. */
function HouseStructure({
  layout,
  width,
  height,
  festive,
  snowy,
  lit,
}: {
  layout: PlanLayout;
  width: number;
  height: number;
  festive: boolean;
  snowy: boolean;
  lit: boolean;
}) {
  const { house, wall, stair, floors, ground } = layout;
  const body = {
    x: house.x,
    y: layout.roof.eave - wall,
    w: house.w,
    h: ground - layout.roof.eave + wall,
  };
  return (
    <g>
      {/* jardin */}
      <rect
        x={-20}
        y={ground - 2}
        width={width + 40}
        height={height - ground + 40}
        fill={snowy ? C.groundSnow : C.ground}
      />
      <path
        d={`M-20 ${ground - 1} H${width + 20}`}
        stroke={snowy ? '#dfe9f1' : '#8fb487'}
        strokeWidth="2"
      />
      {/* corps de la maison : murs coupés */}
      <rect
        x={body.x}
        y={body.y}
        width={body.w}
        height={body.h}
        fill={C.frame}
        stroke={C.frameEdge}
        strokeWidth="1"
      />
      {/* cage d'escalier */}
      <rect x={stair.x} y={stair.y} width={stair.w} height={stair.h} fill={C.hall} />
      <g stroke={C.hallStripe} strokeWidth="2">
        {Array.from({ length: Math.floor(stair.w / 10) }, (_, i) => (
          <path key={i} d={`M${stair.x + 5 + i * 10} ${stair.y} V${stair.y + stair.h}`} />
        ))}
      </g>
      {/* planchers (dessous de chaque niveau) */}
      {floors.map((f, i) => (
        <g key={i}>
          <rect x={house.x} y={f.y + f.h} width={house.w} height={wall} fill={C.slab} />
          <path
            d={`M${house.x} ${f.y + f.h + 0.5} H${house.x + house.w}`}
            stroke={C.slabTop}
            strokeWidth="1"
          />
        </g>
      ))}
      {/* volées : du rez-de-chaussée au premier, puis au second (en lacet) */}
      {floors.slice(1).map((f, i) => {
        const above = floors[i];
        if (!above) return null;
        const top = above.y + above.h;
        return (
          <Flight
            key={i}
            x={stair.x + 4}
            y={top}
            w={stair.w - 8}
            h={f.y + f.h - top}
            up={i % 2 === 0 ? 'l' : 'r'}
          />
        );
      })}
      {/* palier du haut : petite fenêtre */}
      {floors[0] && (
        <g>
          <rect
            x={stair.x + stair.w / 2 - Math.min(12, stair.w * 0.25)}
            y={floors[0].y + floors[0].h * 0.22}
            width={Math.min(24, stair.w * 0.5)}
            height={Math.min(30, floors[0].h * 0.34)}
            rx="3"
            fill={lit ? '#ffd690' : '#cfe6f2'}
            stroke={C.doorFrame}
            strokeWidth="2.4"
          />
        </g>
      )}
      {/* portes des cloisons (palier ↔ pièces) */}
      {floors.map((f, i) => {
        const right = PLAN_FLOORS[i]?.[1];
        return (
          <g key={`d${i}`}>
            <Door x={stair.x - wall / 2} floor={f.y + f.h} h={f.h} wall={wall} />
            <Door
              x={stair.x + stair.w + wall / 2}
              floor={f.y + f.h}
              h={f.h}
              wall={wall}
              glass={right === 'balcon'}
            />
          </g>
        );
      })}
      {/* entrée : porte sous la volée du rez-de-chaussée, marche, arbustes */}
      {floors[2] && (
        <Entrance
          stair={stair}
          floor={floors[2]}
          ground={ground}
          wall={wall}
          festive={festive}
          snowy={snowy}
          lit={lit}
        />
      )}
    </g>
  );
}

/** Silhouette de la maison (toit, corps), pour la teinte du soir, de la nuit et du thème sombre. */
function houseOutline(layout: PlanLayout, width: number, height: number): string {
  const { roof, house, ground } = layout;
  const cx = house.x + house.w / 2;
  const c = chimney(layout);
  return [
    `M${roof.x0 - 3} ${roof.eave + 2} L${cx} ${roof.ridge - 6} L${roof.x1 + 3} ${roof.eave + 2} H${house.x + house.w} V${ground} H${house.x} V${roof.eave + 2} Z`,
    `M${c.x - 4} ${c.top - 10} h${c.w + 8} V${c.base} h${-c.w - 8} Z`,
    `M-40 ${ground - 3} H${width + 40} V${height + 40} H-40 Z`,
  ].join(' ');
}

/** Cheminée sur la pente de droite. */
function chimney(layout: PlanLayout): { x: number; w: number; top: number; base: number } {
  const { roof, house } = layout;
  const cx = house.x + house.w / 2;
  const slope = (roof.eave - roof.ridge) / (cx - roof.x0);
  const x = cx + (roof.x1 - cx) * 0.55;
  const w = Math.max(10, house.w * 0.045);
  return {
    x,
    w,
    top: roof.ridge + slope * (x - cx) - Math.max(10, (roof.eave - roof.ridge) * 0.45),
    base: roof.ridge + slope * (x + w - cx) + 2,
  };
}

/** Taille supposée de la zone avant sa mesure. */
const FALLBACK_SIZE = { w: 360, h: 560 } as const;

/** Où se tient Nutry dans la miniature (le tapis, devant le mur du fond). */
const NUTRY_SPOT = { X: 196, z: 0.68 } as const;

interface ApartmentPlanProps {
  readonly home: HomeView;
  readonly companion: CompanionView;
  /** Pièce où se trouve Nutry (la dernière visitée). */
  readonly nutryRoom: RoomId;
  readonly festive: boolean;
  /** Bonnet de Noël de Nutry. */
  readonly hat: boolean;
  readonly insets: Insets;
  /** Élément agrandi pendant l'entrée dans une pièce. */
  readonly zoomRef: RefObject<HTMLDivElement>;
  /** Pièce ouverte touchée : on y entre (case en pixels, dans le repère de `zoomRef`). */
  readonly onEnter: (room: RoomId, cell: Rect) => void;
  /** Pièce fermée touchée : ce qu'il faut pour l'ouvrir. */
  readonly onLocked: (room: RoomId) => void;
  /** Pièce mise en avant (clavier, retour du zoom). */
  readonly focusRoom?: RoomId | undefined;
  /** Zoom en cours : les étiquettes s'effacent. */
  readonly zooming?: boolean;
}

/**
 * Vue d'ensemble de Chez Nutry : la maison en coupe, toutes les pièces visibles comme des cases.
 * Les pièces ouvertes montrent leurs vrais objets en miniature (et Nutry dans la sienne) ; les
 * pièces fermées sont estompées, avec un cadenas et leur niveau.
 */
export function ApartmentPlan({
  home,
  companion,
  nutryRoom,
  festive,
  hat,
  insets,
  zoomRef,
  onEnter,
  onLocked,
  focusRoom,
  zooming = false,
}: ApartmentPlanProps) {
  const [area, measured] = useElementSize<HTMLDivElement>();
  // Avant la première mesure (ou sans mise en page, en test) : un téléphone moyen.
  const size = measured ?? FALLBACK_SIZE;
  const pad = 10;
  const top = insets.top + 6;
  const freeW = size.w - pad * 2;
  const freeH = Math.max(120, size.h - top - insets.bottom - 8);
  const free = { w: freeW, h: freeH };
  const layout = useMemo(() => planLayout(freeW, freeH), [freeW, freeH]);
  const period: DayPeriod = home.period;
  const lit = period === 'soir' || period === 'nuit';
  const season: Season = home.season;
  const buttons = useRef<Partial<Record<RoomId, HTMLButtonElement | null>>>({});

  useLayoutEffect(() => {
    if (focusRoom) buttons.current[focusRoom]?.focus({ preventScroll: true });
  }, [focusRoom, layout]);

  return (
    <div
      ref={area}
      className={styles.plan}
      data-period={period}
      data-zooming={zooming ? 'oui' : undefined}
      data-testid="apartment-plan"
    >
      <div className={styles.sky} aria-hidden="true" />
      <div ref={zoomRef} className={styles.zoom}>
        {
          <>
            <svg
              className={styles.structure}
              viewBox={`${-pad} ${-top} ${size.w} ${size.h}`}
              aria-hidden="true"
              focusable="false"
            >
              <HouseStructure
                layout={layout}
                width={free.w}
                height={free.h + insets.bottom + 8}
                festive={festive}
                snowy={season === 'hiver' || festive}
                lit={lit}
              />
              <Roof layout={layout} festive={festive} lit={lit} />
              <path
                d={houseOutline(layout, free.w, free.h + insets.bottom + 8)}
                className={styles.tint}
                fillRule="nonzero"
              />
            </svg>
            <ul className={styles.cells} aria-label="Pièces de l’appartement">
              {home.rooms.map((r) => {
                const cell = layout.cells[r.id];
                const view = cellView(cell.w, cell.h);
                const here = r.unlocked && r.id === nutryRoom;
                const spot = project(NUTRY_SPOT.X, 0, NUTRY_SPOT.z);
                const nutryH = ((130 * FRONT_Z) / NUTRY_SPOT.z / view.h) * 100;
                const at = pointStyle(spot, view);
                return (
                  <li key={r.id} className={styles.cellItem} style={px(cell, top)}>
                    <button
                      ref={(node) => {
                        buttons.current[r.id] = node;
                      }}
                      type="button"
                      className={styles.cell}
                      data-room={r.id}
                      data-locked={r.unlocked ? 'non' : 'oui'}
                      aria-label={r.unlocked ? `${ROOM_LABELS[r.id]}, entrer` : lockedRoomLabel(r)}
                      onClick={() => {
                        if (r.unlocked)
                          onEnter(r.id, { ...cell, x: cell.x + pad, y: cell.y + top });
                        else onLocked(r.id);
                      }}
                    >
                      <Room
                        room={r.id}
                        layout={r.unlocked ? r.layout : {}}
                        period={period}
                        season={season}
                        fixtures={r.unlocked ? home.fixtures : undefined}
                        festive={festive && r.unlocked}
                        view={view}
                        className={styles.mini}
                      />
                      {here && (
                        <span
                          className={styles.nutry}
                          style={{ ...at, height: `${nutryH.toFixed(1)}%` }}
                          aria-hidden="true"
                          data-testid="plan-nutry"
                        >
                          <Nutry
                            look={companion.look}
                            mood={period === 'nuit' ? 'sieste' : 'content'}
                            size="s"
                            headwear={hat ? <ChristmasHat /> : undefined}
                            className={styles.nutrySvg}
                          />
                        </span>
                      )}
                      <span className={styles.tag} aria-hidden="true">
                        {shortRoom(r.id)}
                      </span>
                      {!r.unlocked && (
                        <span className={styles.lock} aria-hidden="true">
                          <LockIcon size={14} />
                          Niveau {r.level}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        }
      </div>
    </div>
  );
}
