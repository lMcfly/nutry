/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import type { HomeItemId } from '@domain/home';
import { P } from './palette';
import type { Drawing } from './types';

/** Petit pot (étagère) : origine au milieu de la base. */
function Pot({
  w = 22,
  h = 16,
  fill = P.terracotta,
  rim = P.terracottaDark,
}: {
  w?: number;
  h?: number;
  fill?: string;
  rim?: string;
}) {
  return (
    <g>
      <path d={`M${-w / 2} ${-h} L${-w / 2 + 3} 0 H${w / 2 - 3} L${w / 2} ${-h} Z`} fill={fill} />
      <rect x={-w / 2 - 2} y={-h - 4} width={w + 4} height="5" rx="2" fill={rim} />
    </g>
  );
}

const cactus: Drawing = {
  anchor: 'bottom',
  box: [-18, -50, 36, 52],
  render: () => (
    <g>
      <Pot w={20} h={14} fill={P.peach} rim={P.coral} />
      <rect x="-7" y="-46" width="14" height="30" rx="7" fill={P.leafDark} />
      <path
        d="M-7 -30 H-12 Q-15 -30 -15 -34 V-40"
        stroke={P.leafDark}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M7 -26 H11 Q14 -26 14 -30 V-36"
        stroke={P.leafDark}
        strokeWidth="6"
        fill="none"
        strokeLinecap="round"
      />
      <path d="M-2 -42 V-22 M3 -40 V-24" stroke={P.leaf} strokeWidth="1.2" />
      <circle cx="0" cy="-47" r="3" fill={P.pink} />
    </g>
  ),
};

const succulentes: Drawing = {
  anchor: 'bottom',
  box: [-24, -34, 48, 36],
  render: () => (
    <g>
      <rect x="-22" y="-12" width="44" height="12" rx="4" fill={P.cream} />
      <rect x="-23" y="-14" width="46" height="4" rx="2" fill={P.creamDark} />
      {[-12, 0, 12].map((x, i) => (
        <g key={x} transform={`translate(${x} ${-14 - (i === 1 ? 4 : 0)})`}>
          <ellipse
            cx="-4"
            cy="-4"
            rx="5"
            ry="3"
            fill={i === 1 ? '#9fc6a8' : P.leaf}
            transform="rotate(-30 -4 -4)"
          />
          <ellipse
            cx="4"
            cy="-4"
            rx="5"
            ry="3"
            fill={i === 1 ? '#9fc6a8' : P.leaf}
            transform="rotate(30 4 -4)"
          />
          <ellipse cx="0" cy="-8" rx="3" ry="5" fill={i === 1 ? '#b7d7bd' : P.leafLight} />
        </g>
      ))}
    </g>
  ),
};

const bonsai: Drawing = {
  anchor: 'bottom',
  box: [-26, -50, 52, 52],
  render: () => (
    <g>
      <rect x="-18" y="-8" width="36" height="8" rx="2" fill={P.sageDeep} />
      <rect x="-20" y="-10" width="40" height="3" rx="1.5" fill={P.sageDark} />
      <path
        d="M0 -10 Q-6 -20 2 -28 Q8 -34 0 -40"
        stroke={P.woodDeep}
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx="-10" cy="-34" rx="12" ry="7" fill={P.leafDark} />
      <ellipse cx="10" cy="-42" rx="13" ry="7" fill={P.leaf} />
      <ellipse cx="-2" cy="-46" rx="9" ry="5" fill={P.leafLight} />
    </g>
  ),
};

const lavande: Drawing = {
  anchor: 'bottom',
  box: [-18, -54, 36, 56],
  render: () => (
    <g>
      <Pot w={20} h={16} fill={P.cream} rim={P.creamDark} />
      {[-8, -3, 2, 7].map((x, i) => (
        <g key={x}>
          <path
            d={`M${x / 2} -20 Q${x} -34 ${x} ${-40 - (i % 2) * 6}`}
            stroke={P.sageDark}
            strokeWidth="1.6"
            fill="none"
          />
          {[0, 1, 2, 3].map((k) => (
            <ellipse
              key={k}
              cx={x}
              cy={-40 - (i % 2) * 6 + k * 4}
              rx="2.4"
              ry="2"
              fill={k % 2 ? P.lavender : P.lavenderDark}
            />
          ))}
        </g>
      ))}
    </g>
  ),
};

const lampeChampignon: Drawing = {
  anchor: 'bottom',
  box: [-22, -42, 44, 44],
  render: ({ lit }) => (
    <g>
      {lit && <circle cx="0" cy="-26" r="22" fill={P.glow} opacity=".45" />}
      <rect x="-5" y="-20" width="10" height="20" rx="4" fill={P.cream} />
      <ellipse cx="0" cy="-1" rx="10" ry="3" fill={P.creamDark} />
      <path d="M-18 -20 Q-18 -40 0 -40 Q18 -40 18 -20 Z" fill={lit ? '#ffb39e' : P.coral} />
      <circle cx="-7" cy="-30" r="2.6" fill={P.white} />
      <circle cx="6" cy="-33" r="2" fill={P.white} />
      <circle cx="10" cy="-25" r="1.6" fill={P.white} />
    </g>
  ),
};

const theiere: Drawing = {
  anchor: 'bottom',
  box: [-26, -36, 52, 38],
  render: () => (
    <g>
      <ellipse cx="0" cy="-14" rx="16" ry="14" fill={P.blue} />
      <path
        d="M14 -18 Q26 -20 24 -30"
        stroke={P.blue}
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M-15 -20 Q-26 -18 -22 -8 Q-18 -4 -14 -10"
        stroke={P.blueDark}
        strokeWidth="3"
        fill="none"
      />
      <ellipse cx="0" cy="-27" rx="8" ry="3" fill={P.blueDark} />
      <circle cx="0" cy="-31" r="2.6" fill={P.blueDark} />
      <path d="M-8 -12 Q0 -6 8 -12" stroke={P.white} strokeWidth="1.6" fill="none" opacity=".8" />
      <ellipse cx="0" cy="-1" rx="12" ry="2" fill={P.shadow} />
    </g>
  ),
};

const bocaux: Drawing = {
  anchor: 'bottom',
  box: [-26, -38, 52, 40],
  render: () => (
    <g>
      {[
        { x: -14, h: 30, c: '#e1a85b' },
        { x: 2, h: 24, c: '#c9b38a' },
        { x: 16, h: 18, c: '#f1e7d2' },
      ].map((jar) => (
        <g key={jar.x}>
          <rect
            x={jar.x - 7}
            y={-jar.h}
            width="14"
            height={jar.h}
            rx="4"
            fill={P.blueLight}
            opacity=".85"
          />
          <rect
            x={jar.x - 6}
            y={-jar.h * 0.7}
            width="12"
            height={jar.h * 0.7 - 1}
            rx="3"
            fill={jar.c}
          />
          <rect x={jar.x - 8} y={-jar.h - 4} width="16" height="5" rx="2" fill={P.woodDark} />
        </g>
      ))}
    </g>
  ),
};

const corbeilleFruits: Drawing = {
  anchor: 'bottom',
  box: [-26, -36, 52, 38],
  render: () => (
    <g>
      <circle cx="-9" cy="-20" r="8" fill="#e85a4f" />
      <circle cx="8" cy="-21" r="8" fill="#f5a03c" />
      <circle cx="0" cy="-27" r="7" fill={P.yellow} />
      <path d="M-9 -28 L-8 -32 M0 -34 L2 -37" stroke={P.leafDark} strokeWidth="1.6" />
      <ellipse cx="4" cy="-34" rx="3" ry="1.6" fill={P.leaf} />
      <path d="M-22 -16 Q0 -10 22 -16 L16 0 H-16 Z" fill={P.woodLight} />
      <path d="M-18 -9 H18 M-16 -4 H16" stroke={P.woodDark} strokeWidth="1.2" />
    </g>
  ),
};

const coupe: Drawing = {
  anchor: 'bottom',
  box: [-22, -46, 44, 48],
  render: () => (
    <g>
      <rect x="-12" y="-6" width="24" height="6" rx="2" fill={P.woodDeep} />
      <rect x="-3" y="-16" width="6" height="10" fill={P.mustardDark} />
      <path d="M-14 -44 H14 Q14 -18 0 -16 Q-14 -18 -14 -44 Z" fill={P.mustard} />
      <path
        d="M-14 -40 Q-22 -40 -20 -32 Q-18 -26 -12 -28 M14 -40 Q22 -40 20 -32 Q18 -26 12 -28"
        stroke={P.mustardDark}
        strokeWidth="2.4"
        fill="none"
      />
      <path
        d="M-6 -38 Q-6 -24 0 -22"
        stroke="#f8dc8a"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M0 -38 l1.6 3.4 3.6 .4 -2.7 2.4 .8 3.6 -3.3 -1.8 -3.3 1.8 .8 -3.6 -2.7 -2.4 3.6 -.4 Z"
        fill={P.white}
        opacity=".8"
      />
    </g>
  ),
};

/** Décoration murale : origine au centre. */
function Frame({
  w,
  h,
  children,
  frame = P.woodDark,
}: {
  w: number;
  h: number;
  children: React.ReactNode;
  frame?: string;
}) {
  return (
    <g>
      <rect x={-w / 2 + 2} y={-h / 2 + 3} width={w} height={h} rx="3" fill={P.shadowSoft} />
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx="3" fill={frame} />
      <rect x={-w / 2 + 4} y={-h / 2 + 4} width={w - 8} height={h - 8} rx="1.5" fill={P.white} />
      {children}
    </g>
  );
}

const posterLegumes: Drawing = {
  anchor: 'center',
  box: [-34, -44, 70, 90],
  render: () => (
    <Frame w={64} h={84} frame={P.sageDark}>
      <rect x="-28" y="-38" width="56" height="76" fill="#fbf3e6" />
      <path d="M-6 -16 L4 22 L12 -16 Z" fill="#f08a3c" />
      <path
        d="M0 -18 Q-6 -30 -12 -28 M4 -18 Q4 -30 10 -32 M8 -18 Q14 -26 18 -24"
        stroke={P.leafDark}
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="-14" cy="14" r="9" fill="#8c5ab8" />
      <path d="M-14 5 Q-18 0 -12 -2" stroke={P.leafDark} strokeWidth="2" fill="none" />
      <circle cx="17" cy="16" r="7" fill="#e5483f" />
      <path d="M17 9 L19 5" stroke={P.leafDark} strokeWidth="2" />
      <rect x="-20" y="26" width="40" height="5" rx="2" fill={P.sageDark} opacity=".6" />
    </Frame>
  ),
};

const tableauMontagne: Drawing = {
  anchor: 'center',
  box: [-40, -32, 82, 66],
  render: () => (
    <Frame w={78} h={62}>
      <rect x="-35" y="-27" width="70" height="54" fill={P.blueLight} />
      <circle cx="18" cy="-12" r="7" fill={P.yellow} />
      <path d="M-35 27 L-14 -8 L0 10 L14 -14 L35 22 V27 Z" fill={P.sageDark} />
      <path d="M-14 -8 L-9 0 L-14 -2 L-18 0 Z M14 -14 L19 -6 L14 -8 L10 -6 Z" fill={P.white} />
      <path d="M-35 27 Q0 12 35 27 Z" fill={P.sage} />
    </Frame>
  ),
};

const horloge: Drawing = {
  anchor: 'center',
  box: [-32, -32, 66, 66],
  render: () => (
    <g>
      <circle cx="2" cy="3" r="30" fill={P.shadowSoft} />
      <circle cx="0" cy="0" r="30" fill={P.mustard} />
      <circle cx="0" cy="0" r="25" fill={P.white} />
      {Array.from({ length: 12 }, (_, i) => (
        <circle
          key={i}
          cx={Math.cos((i * Math.PI) / 6) * 20}
          cy={Math.sin((i * Math.PI) / 6) * 20}
          r={i % 3 === 0 ? 2 : 1.2}
          fill={P.inkSoft}
        />
      ))}
      <path
        d="M0 0 V-15 M0 0 L10 6"
        stroke={P.ink}
        strokeWidth="2.6"
        strokeLinecap="round"
        className="home-clock"
      />
      <circle cx="0" cy="0" r="2.6" fill={P.coral} />
    </g>
  ),
};

const miroirSoleil: Drawing = {
  anchor: 'center',
  box: [-40, -40, 80, 80],
  render: () => (
    <g>
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i * Math.PI) / 8;
        const r1 = 24;
        const r2 = i % 2 ? 34 : 38;
        return (
          <path
            key={i}
            d={`M${Math.cos(a) * r1} ${Math.sin(a) * r1} L${Math.cos(a) * r2} ${Math.sin(a) * r2}`}
            stroke={P.mustardDark}
            strokeWidth="3"
            strokeLinecap="round"
          />
        );
      })}
      <circle cx="0" cy="0" r="24" fill={P.mustard} />
      <circle cx="0" cy="0" r="19" fill="#dceef5" />
      <path
        d="M-10 -8 L-2 -14 M-12 0 L4 -14"
        stroke={P.white}
        strokeWidth="3"
        strokeLinecap="round"
        opacity=".9"
      />
    </g>
  ),
};

const macrame: Drawing = {
  anchor: 'center',
  box: [-34, -44, 68, 92],
  render: () => (
    <g>
      <rect x="-32" y="-42" width="64" height="5" rx="2.5" fill={P.woodDark} />
      <path d="M-26 -40 Q0 -20 26 -40" stroke={P.cream} strokeWidth="2" fill="none" />
      {[-20, -10, 0, 10, 20].map((x) => (
        <g key={x}>
          <path d={`M${x} -38 V${30 - Math.abs(x) / 2}`} stroke={P.creamDark} strokeWidth="2.4" />
          <path
            d={`M${x - 4} -18 L${x} -12 L${x + 4} -18 M${x - 4} 4 L${x} 10 L${x + 4} 4`}
            stroke={P.cream}
            strokeWidth="2.4"
            fill="none"
            strokeLinejoin="round"
          />
          <circle cx={x} cy={-2} r="2.4" fill={x === 0 ? P.coral : P.sage} />
        </g>
      ))}
      <path
        d="M-22 26 L-20 44 M-12 30 L-10 46 M0 32 V48 M12 30 L10 46 M22 26 L20 44"
        stroke={P.creamDark}
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
  ),
};

const posterAgrumes: Drawing = {
  anchor: 'center',
  box: [-34, -44, 70, 90],
  render: () => (
    <Frame w={64} h={84} frame={P.mustardDark}>
      <rect x="-28" y="-38" width="56" height="76" fill="#fff6d9" />
      <circle cx="-8" cy="-10" r="14" fill={P.yellow} />
      <circle cx="-8" cy="-10" r="10" fill="#fbe9a0" />
      {Array.from({ length: 6 }, (_, i) => (
        <path
          key={i}
          d={`M-8 -10 L${-8 + Math.cos((i * Math.PI) / 3) * 10} ${-10 + Math.sin((i * Math.PI) / 3) * 10}`}
          stroke={P.yellow}
          strokeWidth="1.4"
        />
      ))}
      <circle cx="12" cy="14" r="12" fill="#f5a03c" />
      <ellipse cx="18" cy="2" rx="6" ry="3" fill={P.leaf} transform="rotate(-30 18 2)" />
      <circle cx="-14" cy="22" r="6" fill="#c5d96a" />
    </Frame>
  ),
};

const espalier: Drawing = {
  anchor: 'center',
  box: [-34, -56, 68, 112],
  render: () => (
    <g>
      <rect x="-30" y="-54" width="6" height="108" rx="2" fill={P.woodDark} />
      <rect x="24" y="-54" width="6" height="108" rx="2" fill={P.woodDark} />
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} x="-24" y={-46 + i * 13} width="48" height="4" rx="2" fill={P.woodLight} />
      ))}
    </g>
  ),
};

/** Suspendus (origine en haut, au plafond). */
const suspensionRotin: Drawing = {
  anchor: 'top',
  box: [-34, 0, 68, 74],
  render: ({ lit }) => (
    <g>
      <path d="M0 0 V34" stroke={P.ink} strokeWidth="1.6" />
      {lit && <ellipse cx="0" cy="70" rx="34" ry="18" fill={P.glow} opacity=".45" />}
      <path d="M-28 60 Q-28 32 0 32 Q28 32 28 60 Z" fill={P.woodLight} />
      <path
        d="M-22 44 Q0 38 22 44 M-26 52 Q0 46 26 52 M-14 34 L-20 60 M0 32 V60 M14 34 L20 60"
        stroke={P.woodDark}
        strokeWidth="1.3"
        fill="none"
      />
      <ellipse cx="0" cy="60" rx="28" ry="5" fill={P.woodDark} />
      <ellipse cx="0" cy="62" rx="8" ry="4" fill={lit ? P.glow : P.cream} />
    </g>
  ),
};

const guirlande: Drawing = {
  anchor: 'top',
  box: [-160, 0, 320, 46],
  render: ({ lit }) => {
    const bulbs = Array.from({ length: 13 }, (_, i) => {
      const x = -150 + i * 25;
      const t = (x + 150) / 300;
      const y = 6 + Math.sin(t * Math.PI * 2) ** 2 * 26 + 4;
      return { x, y };
    });
    const colors = [P.coral, P.yellow, P.sage, P.blue, P.lavender];
    return (
      <g>
        <path
          d={`M-156 4 ${bulbs.map((b) => `L${b.x} ${b.y}`).join(' ')} L156 4`}
          stroke={P.inkSoft}
          strokeWidth="1.2"
          fill="none"
        />
        {bulbs.map((b, i) => (
          <g key={b.x}>
            {lit && <circle cx={b.x} cy={b.y + 6} r="8" fill={P.glow} opacity=".5" />}
            <ellipse cx={b.x} cy={b.y + 5} rx="3.4" ry="5" fill={colors[i % colors.length]} />
          </g>
        ))}
      </g>
    );
  },
};

const pothos: Drawing = {
  anchor: 'top',
  box: [-36, 0, 72, 96],
  render: () => (
    <g>
      <path d="M0 0 L-14 30 M0 0 L14 30 M0 0 V30" stroke={P.woodDark} strokeWidth="1.2" />
      <path d="M-16 30 H16 L12 46 H-12 Z" fill={P.cream} />
      <rect x="-17" y="28" width="34" height="5" rx="2" fill={P.creamDark} />
      <path
        d="M-10 40 Q-24 60 -18 90 M10 40 Q22 56 18 80 M0 44 Q4 64 -2 76"
        stroke={P.leafDark}
        strokeWidth="1.6"
        fill="none"
      />
      {[
        [-14, 30],
        [-20, 52],
        [-22, 70],
        [-17, 88],
        [14, 34],
        [20, 54],
        [18, 76],
        [2, 60],
        [-1, 74],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={`M${x} ${(y ?? 0) + 8} q-6 -4 -2 -9 q4 -2 6 2 q2 4 -4 7 Z`}
          fill={i % 2 ? P.leaf : P.leafLight}
        />
      ))}
    </g>
  ),
};

export const SMALL_DRAWINGS: Partial<Record<HomeItemId, Drawing>> = {
  cactus,
  succulentes,
  bonsai,
  lavande,
  'lampe-champignon': lampeChampignon,
  theiere,
  bocaux,
  'corbeille-fruits': corbeilleFruits,
  coupe,
  'poster-legumes': posterLegumes,
  'tableau-montagne': tableauMontagne,
  horloge,
  'miroir-soleil': miroirSoleil,
  macrame,
  'poster-agrumes': posterAgrumes,
  espalier,
  'suspension-rotin': suspensionRotin,
  guirlande,
  pothos,
};
