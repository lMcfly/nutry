import { useId } from 'react';
import type { ReactNode } from 'react';
import type { HomeFixtures } from '@application/usecases';
import type { DayPeriod, HomeItemId, RoomId, RoomLayout, SlotId } from '@domain/home';
import type { Season } from '@domain/season';
import {
  DEFAULT_WINDOW,
  FLOORS,
  ITEM_DRAWINGS,
  P,
  WALLPAPERS,
  WINDOWS,
  WindowView,
} from './drawings';
import { Shadow } from './drawings/floor';
import { BalconyLandscape } from './drawings/landscape';
import { BACK, ROOM_H, ROOM_W, slotAnchor } from './geometry';
import styles from './Room.module.css';

interface RoomProps {
  readonly room: RoomId;
  readonly layout: RoomLayout;
  readonly period: DayPeriod;
  readonly season: Season;
  /** Objets de progrès (salon) ; absents dans l'aperçu de la boutique. */
  readonly fixtures?: HomeFixtures | undefined;
  /** Objet qui frétille (on vient de le toucher ; `n` relance l'animation). */
  readonly wiggle?: { readonly slot: SlotId; readonly n: number } | undefined;
  readonly className?: string | undefined;
}

const FLOOR_POINTS = `${BACK.left},${BACK.floor} ${BACK.right},${BACK.floor} ${ROOM_W},362 ${ROOM_W},${ROOM_H} 0,${ROOM_H} 0,362`;

/** Couleurs natives de chaque pièce (emplacement « murs » ou « sol » vide). */
const NATIVE: Readonly<
  Record<RoomId, { wall: string; side: string; floor: string; plank: string }>
> = {
  salon: { wall: P.wall, side: P.wallShade, floor: '#dcb48a', plank: '#cfa57a' },
  cuisine: { wall: '#eef2e6', side: '#dfe6d6', floor: '#efe6d6', plank: '#e2d6c2' },
  balcon: { wall: '#bfe0f0', side: '#bfe0f0', floor: '#c99a6d', plank: '#b5875c' },
  'salle-de-sport': { wall: '#e3eef0', side: '#d3e2e5', floor: '#b8c7bd', plank: '#a9b9ae' },
};

/** Place un dessin d'objet à l'ancre de son emplacement. */
function Placed({
  room,
  slot,
  id,
  lit,
  uid,
  wiggle,
}: {
  room: RoomId;
  slot: SlotId;
  id: HomeItemId | undefined;
  lit: boolean;
  uid: string;
  wiggle: number | undefined;
}) {
  const anchor = slotAnchor(room, slot);
  if (!id || !anchor) return null;
  const drawing = ITEM_DRAWINGS[id];
  return (
    <g transform={`translate(${anchor.x} ${anchor.y})`}>
      <g key={wiggle ?? 0} className={wiggle ? styles.wiggle : undefined} data-item={id}>
        {drawing.render({ lit, uid: `${uid}-${slot}` })}
      </g>
    </g>
  );
}

function Planks({ color, room }: { color: string; room: RoomId }) {
  if (room === 'cuisine') {
    return (
      <g stroke={color} strokeWidth="1.4">
        {[340, 362, 388, 418, 452].map((y) => (
          <path key={y} d={`M0 ${y} H${ROOM_W}`} />
        ))}
        {[-160, -100, -40, 20, 80, 140, 200].map((dx) => (
          <path key={dx} d={`M${200 + dx * 0.55} ${BACK.floor} L${200 + dx * 1.3} ${ROOM_H}`} />
        ))}
      </g>
    );
  }
  return (
    <g stroke={color} strokeWidth="1.4">
      {[-180, -135, -90, -45, 0, 45, 90, 135, 180].map((dx) => (
        <path key={dx} d={`M${200 + dx * 0.95} ${BACK.floor} L${200 + dx * 1.45} ${ROOM_H}`} />
      ))}
      {[346, 378, 418].map((y, i) => (
        <path
          key={y}
          d={`M${60 + i * 50} ${y} h26 M${230 + i * 30} ${y + 8} h30`}
          stroke={color}
          strokeWidth="1.2"
        />
      ))}
    </g>
  );
}

/** Mur, plafond et sol d'une pièce intérieure. */
function Shell({ room, layout, uid }: { room: RoomId; layout: RoomLayout; uid: string }) {
  const native = NATIVE[room];
  const wallpaper = layout.murs ? WALLPAPERS[layout.murs] : undefined;
  const floor = layout.sol ? FLOORS[layout.sol] : undefined;
  const wallArea = { x: 0, y: 0, w: ROOM_W, h: BACK.floor + 40 };
  return (
    <g>
      <rect x="0" y="0" width={ROOM_W} height={ROOM_H} fill={native.wall} />
      {wallpaper ? wallpaper(wallArea, `${uid}-murs`) : null}
      {room === 'cuisine' && !wallpaper && (
        <g>
          <rect
            x={BACK.left}
            y="200"
            width={BACK.right - BACK.left}
            height={BACK.floor - 200}
            fill="#fbfaf5"
          />
          <g stroke="#e3e6da" strokeWidth="1.2">
            {[214, 228, 242, 256, 270, 284, 298, 312].map((y) => (
              <path key={y} d={`M${BACK.left} ${y} H${BACK.right}`} />
            ))}
          </g>
        </g>
      )}
      {/* Murs latéraux et plafond, un ton plus sombre : la profondeur. */}
      <polygon
        points={`0,0 ${BACK.left},${BACK.top} ${BACK.left},${BACK.floor} 0,362`}
        fill={P.shadowSoft}
      />
      <polygon
        points={`${ROOM_W},0 ${BACK.right},${BACK.top} ${BACK.right},${BACK.floor} ${ROOM_W},362`}
        fill={P.shadowSoft}
      />
      <polygon
        points={`0,0 ${ROOM_W},0 ${BACK.right},${BACK.top} ${BACK.left},${BACK.top}`}
        fill={P.ceiling}
      />
      <path
        d={`M${BACK.left} ${BACK.top} V${BACK.floor} M${BACK.right} ${BACK.top} V${BACK.floor}`}
        stroke={P.shadowSoft}
        strokeWidth="1.5"
      />
      {/* Sol */}
      {floor ? (
        floor(FLOOR_POINTS, `${uid}-sol`)
      ) : (
        <g>
          <polygon points={FLOOR_POINTS} fill={native.floor} />
          <Planks color={native.plank} room={room} />
        </g>
      )}
      <polygon points={FLOOR_POINTS} fill={`url(#floor-fade-${uid})`} />
      <rect
        x={BACK.left}
        y={BACK.floor - 8}
        width={BACK.right - BACK.left}
        height="8"
        fill={P.white}
        opacity=".9"
      />
      <path
        d={`M${BACK.left} ${BACK.floor} L0 362 M${BACK.right} ${BACK.floor} L${ROOM_W} 362`}
        stroke={P.white}
        strokeWidth="5"
        opacity=".9"
      />
    </g>
  );
}

function Window({
  id,
  season,
  period,
  uid,
}: {
  id: HomeItemId | undefined;
  season: Season;
  period: DayPeriod;
  uid: string;
}) {
  const drawing = (id ? WINDOWS[id] : undefined) ?? DEFAULT_WINDOW;
  const clip = `room-window-${uid}`;
  return (
    <g transform="translate(100 134)">
      <clipPath id={clip}>{drawing.glass}</clipPath>
      <g clipPath={`url(#${clip})`}>
        <WindowView season={season} period={period} w={120} h={132} />
      </g>
      {drawing.frame}
    </g>
  );
}

/** Balcon : ciel, collines, garde-corps, terrasse en bois. */
function Balcony({
  season,
  period,
  layout,
  uid,
}: {
  season: Season;
  period: DayPeriod;
  layout: RoomLayout;
  uid: string;
}) {
  const floor = layout.sol ? FLOORS[layout.sol] : undefined;
  const deck = `0,300 ${ROOM_W},300 ${ROOM_W},${ROOM_H} 0,${ROOM_H}`;
  return (
    <g>
      <BalconyLandscape season={season} period={period} />
      <path
        d="M0 0 H400 V36 Q380 52 360 36 Q340 52 320 36 Q300 52 280 36 Q260 52 240 36 Q220 52 200 36 Q180 52 160 36 Q140 52 120 36 Q100 52 80 36 Q60 52 40 36 Q20 52 0 36 Z"
        fill={P.coral}
      />
      <path
        d="M20 0 V40 M60 0 V44 M100 0 V40 M140 0 V44 M180 0 V40 M220 0 V44 M260 0 V40 M300 0 V44 M340 0 V40 M380 0 V44"
        stroke={P.white}
        strokeWidth="10"
        opacity=".55"
      />
      {floor ? (
        floor(deck, `${uid}-sol`)
      ) : (
        <g>
          <polygon points={deck} fill={NATIVE.balcon.floor} />
          <g stroke={NATIVE.balcon.plank} strokeWidth="1.6">
            {[318, 340, 366, 396, 430].map((y) => (
              <path key={y} d={`M0 ${y} H${ROOM_W}`} />
            ))}
          </g>
        </g>
      )}
      {/* Garde-corps */}
      <rect x="0" y="244" width={ROOM_W} height="8" rx="3" fill={P.white} />
      <g stroke={P.white} strokeWidth="5">
        {Array.from({ length: 17 }, (_, i) => (
          <path key={i} d={`M${12 + i * 24} 250 V302`} />
        ))}
      </g>
      <rect x="0" y="298" width={ROOM_W} height="6" fill={P.shadow} />
      {/* Jardinières fixes aux deux bouts du garde-corps. */}
      {[44, 356].map((x) => (
        <g key={x} transform={`translate(${x} 244)`}>
          {[-18, -6, 6, 18].map((dx, i) => (
            <g key={dx}>
              <path d={`M${dx} -6 V-18`} stroke={P.leafDark} strokeWidth="2" />
              <circle cx={dx} cy={-20} r="5" fill={[P.coral, P.yellow, P.pink, P.lavender][i]} />
              <circle cx={dx} cy={-20} r="1.8" fill={P.white} />
            </g>
          ))}
          <path d="M-28 -8 H28 L24 6 H-24 Z" fill={P.terracotta} />
        </g>
      ))}
    </g>
  );
}

/** Tableau « Ma semaine » : quatre rangées de pastilles (aucun chiffre). */
function WeekBoard({ fixtures }: { fixtures: HomeFixtures }) {
  const colors = ['#5f9f6f', '#c99a3a', '#5b93c2', '#b58a4a'];
  const rows = fixtures.balance.length > 0 ? fixtures.balance : [];
  return (
    <g transform="translate(262 58)">
      <rect x="2" y="3" width="92" height="74" rx="4" fill={P.shadowSoft} />
      <rect x="0" y="0" width="92" height="74" rx="4" fill={P.woodDark} />
      <rect x="4" y="4" width="84" height="66" rx="2" fill="#e8cfae" />
      <circle cx="46" cy="9" r="2.4" fill={P.coral} />
      {(rows.length > 0 ? rows : [0, 1, 2, 3].map(() => undefined)).map((gauge, row) => {
        const total = 5;
        const filled = gauge ? Math.round(Math.min(1, gauge.count / gauge.target) * total) : 0;
        return (
          <g key={row}>
            <circle cx="14" cy={20 + row * 13} r="4" fill={colors[row] ?? P.sage} />
            {Array.from({ length: total }, (_, i) => (
              <circle
                key={i}
                cx={28 + i * 11}
                cy={20 + row * 13}
                r="3.6"
                fill={i < filled ? (colors[row] ?? P.sage) : P.white}
                stroke={colors[row] ?? P.sage}
                strokeWidth="1.2"
              />
            ))}
          </g>
        );
      })}
    </g>
  );
}

/** Étagère : un livre par recette favorite (6 au plus). */
function FavoriteShelf({ favorites }: { favorites: number }) {
  const colors = [P.coral, P.sageDark, P.mustard, P.blue, P.lavender, P.terracotta];
  const shown = Math.min(6, favorites);
  return (
    <g>
      <rect x="252" y="172" width="112" height="7" rx="2" fill={P.woodDark} />
      <path
        d="M262 179 l6 10 M354 179 l-6 10"
        stroke={P.woodDeep}
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="252" y="178" width="112" height="3" fill={P.shadow} />
      {Array.from({ length: shown }, (_, i) => (
        <rect
          key={i}
          x={258 + i * 7.5}
          y={150 - (i % 2) * 3}
          width="6.5"
          height={22 + (i % 2) * 3}
          rx="1.4"
          fill={colors[i]}
        />
      ))}
      {shown === 0 && <path d="M262 172 l4 -14 l3 14 Z" fill={P.creamDark} />}
      {favorites > 6 && <rect x="258" y="164" width="40" height="8" rx="2" fill={P.peach} />}
    </g>
  );
}

/** Calendrier de la série : le nombre de jours en grand. */
function Calendar({ streak }: { streak: number }) {
  return (
    <g transform="translate(184 206)">
      <rect x="2" y="3" width="48" height="52" rx="5" fill={P.shadowSoft} />
      <rect x="0" y="0" width="48" height="52" rx="5" fill={P.white} />
      <rect x="0" y="0" width="48" height="14" rx="5" fill={P.coral} />
      <rect x="0" y="9" width="48" height="5" fill={P.coral} />
      <circle cx="12" cy="3" r="2.4" fill={P.ink} />
      <circle cx="36" cy="3" r="2.4" fill={P.ink} />
      <text
        x="24"
        y="42"
        textAnchor="middle"
        fontSize="22"
        fontWeight="700"
        fill={P.ink}
        fontFamily="system-ui, sans-serif"
      >
        {streak}
      </text>
      <path d="M38 22 q4 4 0 8 q-4 -4 0 -8 Z" fill={P.coral} opacity={streak > 0 ? 1 : 0.3} />
    </g>
  );
}

/** Coin sport : tapis roulé, haltère et une étoile par séance de la semaine. */
function SportCorner({ fixtures }: { fixtures: HomeFixtures }) {
  const stars = Math.min(5, fixtures.sessionsThisWeek);
  return (
    <g transform="translate(348 448)">
      <Shadow w={88} y={2} />
      <rect x="-44" y="-18" width="34" height="18" rx="9" fill={P.lavender} />
      <circle cx="-10" cy="-9" r="9" fill={P.lavenderDark} />
      <circle cx="-10" cy="-9" r="4" fill={P.lavender} />
      <rect x="4" y="-8" width="30" height="5" rx="2.5" fill={P.steel} />
      <rect x="2" y="-16" width="8" height="20" rx="3" fill={P.coral} />
      <rect x="28" y="-16" width="8" height="20" rx="3" fill={P.coral} />
      {Array.from({ length: stars }, (_, i) => (
        <path
          key={i}
          transform={`translate(${-36 + i * 14} -30)`}
          d="M0 -6 l1.8 3.8 4.2 .6 -3 2.9 .7 4.1 -3.7 -2 -3.7 2 .7 -4.1 -3 -2.9 4.2 -.6 Z"
          fill={P.mustard}
        />
      ))}
    </g>
  );
}

/** Balance discrète (suivi du poids activé seulement) : jamais de nombre affiché. */
function Scale() {
  return (
    <g transform="translate(40 448)">
      <Shadow w={44} y={2} />
      <rect x="-20" y="-10" width="40" height="12" rx="5" fill={P.white} stroke={P.creamDark} />
      <rect x="-8" y="-7" width="16" height="5" rx="2" fill={P.blueLight} />
    </g>
  );
}

function KitchenCounter() {
  return (
    <g>
      <rect x="132" y="252" width="136" height="70" rx="4" fill={P.sageDark} />
      <rect x="128" y="246" width="144" height="9" rx="3" fill={P.woodLight} />
      <rect x="140" y="262" width="56" height="52" rx="3" fill={P.sage} />
      <rect x="204" y="262" width="56" height="52" rx="3" fill={P.sage} />
      <circle cx="190" cy="288" r="2.6" fill={P.white} />
      <circle cx="210" cy="288" r="2.6" fill={P.white} />
      <rect x="150" y="236" width="40" height="10" rx="3" fill={P.ink} />
      <path d="M156 236 Q158 222 170 222 Q182 222 184 236 Z" fill={P.coral} />
      <path
        d="M166 214 q2 -6 -1 -10 M174 214 q2 -6 -1 -10"
        stroke={P.white}
        strokeWidth="2"
        fill="none"
        opacity=".7"
        className={styles.steam}
      />
      <rect x="220" y="232" width="34" height="14" rx="3" fill={P.woodDark} />
      <circle cx="230" cy="232" r="5" fill="#e85a4f" />
      <circle cx="242" cy="231" r="5" fill={P.leaf} />
    </g>
  );
}

function GymWall() {
  return (
    <g>
      <rect x="164" y="198" width="88" height="118" rx="6" fill={P.white} />
      <rect x="168" y="202" width="80" height="110" rx="4" fill="#d6e9ef" />
      <path
        d="M180 220 L200 206 M184 240 L222 212"
        stroke={P.white}
        strokeWidth="4"
        strokeLinecap="round"
        opacity=".8"
      />
      <rect x="40" y="246" width="120" height="5" rx="2.5" fill={P.woodDark} />
      <path d="M48 251 V272 M152 251 V272" stroke={P.woodDeep} strokeWidth="3" />
      {/* Tapis de sol et kettlebells, toujours là. */}
      <path d="M150 352 H262 L276 384 H136 Z" fill="#a9c7d6" />
      <path d="M156 358 H256 L266 378 H146 Z" fill="none" stroke="#8db2c4" strokeWidth="1.5" />
      {[
        [300, 368, P.coral],
        [326, 372, P.sageDark],
      ].map(([x, y, c]) => (
        <g key={String(x)} transform={`translate(${String(x)} ${String(y)})`}>
          <path d="M-7 -12 Q0 -22 7 -12" stroke={P.ink} strokeWidth="3" fill="none" />
          <circle cx="0" cy="0" r="11" fill={String(c)} />
          <ellipse cx="0" cy="11" rx="11" ry="3" fill={P.shadow} />
        </g>
      ))}
      <rect x="92" y="352" width="12" height="26" rx="5" fill={P.blue} />
      <rect x="94" y="346" width="8" height="7" rx="2" fill={P.white} />
    </g>
  );
}

/** Lampes allumées le soir et la nuit : halos chauds posés par-dessus le voile. */
function LightPools({ room, layout, uid }: { room: RoomId; layout: RoomLayout; uid: string }) {
  const pools: { x: number; y: number; r: number }[] = [];
  const ceiling = layout.plafond;
  if (ceiling === 'suspension-rotin') pools.push({ x: 200, y: 90, r: 120 });
  if (ceiling === 'guirlande') pools.push({ x: 200, y: 50, r: 150 });
  if (layout.etagere === 'lampe-champignon') {
    const a = slotAnchor(room, 'etagere');
    if (a) pools.push({ x: a.x, y: a.y - 22, r: 60 });
  }
  for (const slot of ['sol-gauche', 'sol-droit'] as const) {
    const a = slotAnchor(room, slot);
    if (layout[slot] === 'lampadaire' && a) pools.push({ x: a.x - 46, y: a.y - 110, r: 110 });
  }
  if (pools.length === 0) return null;
  const id = `light-${uid}`;
  return (
    <g className={styles.lights}>
      <defs>
        <radialGradient id={id}>
          <stop offset="0" stopColor="#ffe6a8" stopOpacity=".85" />
          <stop offset="1" stopColor="#ffe6a8" stopOpacity="0" />
        </radialGradient>
      </defs>
      {pools.map((p) => (
        <circle key={`${p.x}-${p.y}`} cx={p.x} cy={p.y} r={p.r} fill={`url(#${id})`} />
      ))}
    </g>
  );
}

/**
 * La pièce de Nutry en SVG (décorative : les objets touchables sont des boutons posés
 * par-dessus, voir `HomeRoom`). Thème sombre et nuit : voile tamisé (`Room.module.css`).
 */
export function Room({ room, layout, period, season, fixtures, wiggle, className }: RoomProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const lit = period === 'soir' || period === 'nuit';
  const place = (slot: SlotId): ReactNode => (
    <Placed
      room={room}
      slot={slot}
      id={layout[slot]}
      lit={lit}
      uid={uid}
      wiggle={wiggle?.slot === slot ? wiggle.n : undefined}
    />
  );
  return (
    <svg
      viewBox={`0 0 ${ROOM_W} ${ROOM_H}`}
      className={[styles.room, className ?? ''].join(' ')}
      aria-hidden="true"
      focusable="false"
      data-room={room}
      data-period={period}
    >
      <defs>
        <clipPath id={`room-clip-${uid}`}>
          <rect x="0" y="0" width={ROOM_W} height={ROOM_H} rx="28" />
        </clipPath>
        <linearGradient id={`floor-fade-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity=".1" />
          <stop offset=".35" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#room-clip-${uid})`}>
        {room === 'balcon' ? (
          <Balcony season={season} period={period} layout={layout} uid={uid} />
        ) : (
          <Shell room={room} layout={layout} uid={uid} />
        )}
        {room !== 'balcon' && (
          <Window id={layout.fenetre} season={season} period={period} uid={uid} />
        )}
        {room === 'cuisine' && <KitchenCounter />}
        {room === 'salle-de-sport' && <GymWall />}
        {room === 'salon' && fixtures && (
          <>
            <WeekBoard fixtures={fixtures} />
            <FavoriteShelf favorites={fixtures.favorites} />
            <Calendar streak={fixtures.streak} />
          </>
        )}
        {room !== 'balcon' && room !== 'salon' && (
          <g>
            <rect x="300" y="172" width="64" height="7" rx="2" fill={P.woodDark} />
            <path
              d="M308 179 l6 10 M356 179 l-6 10"
              stroke={P.woodDeep}
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}
        {room === 'salon' && !fixtures && (
          <rect x="252" y="172" width="112" height="7" rx="2" fill={P.woodDark} />
        )}
        {place('mur')}
        {place('etagere')}
        {place('plafond')}
        {place('tapis')}
        {place('sol-gauche')}
        {place('sol-droit')}
        {room === 'salon' && fixtures && <SportCorner fixtures={fixtures} />}
        {room === 'salon' && fixtures?.weightTracking && <Scale />}
        {place('animal')}
        <rect x="0" y="0" width={ROOM_W} height={ROOM_H} className={styles.dim} />
        {period === 'nuit' && (
          <rect x="0" y="0" width={ROOM_W} height={ROOM_H} className={styles.night} />
        )}
        {period === 'soir' && (
          <rect x="0" y="0" width={ROOM_W} height={ROOM_H} className={styles.evening} />
        )}
        {lit && <LightPools room={room} layout={layout} uid={uid} />}
      </g>
    </svg>
  );
}
