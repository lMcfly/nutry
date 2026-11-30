/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import type { HomeItemId } from '@domain/home';
import { P } from './palette';
import type { Drawing } from './types';

/** Ombre portée au sol, sous un objet posé. */
export function Shadow({ w, y = 0 }: { readonly w: number; readonly y?: number }) {
  return <ellipse cx="0" cy={y} rx={w / 2} ry={Math.max(3, w / 12)} fill={P.shadow} />;
}

const pouf: Drawing = {
  anchor: 'bottom',
  box: [-36, -52, 72, 56],
  render: () => (
    <g>
      <Shadow w={66} />
      <path d="M-31 -24 Q-31 -2 0 -2 Q31 -2 31 -24 Z" fill={P.mustard} />
      <ellipse cx="0" cy="-26" rx="31" ry="13" fill={P.mustardDark} />
      <ellipse cx="0" cy="-30" rx="29" ry="12" fill="#efc46a" />
      <path
        d="M-26 -18 Q-13 -12 0 -18 Q13 -12 26 -18 M-28 -10 Q-14 -4 0 -10 Q14 -4 28 -10"
        stroke={P.mustardDark}
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M-16 -33 Q0 -38 16 -33"
        stroke="#f6d78f"
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
};

const canape: Drawing = {
  anchor: 'bottom',
  box: [-72, -86, 144, 90],
  render: () => (
    <g>
      <Shadow w={140} />
      <rect x="-58" y="-8" width="6" height="8" rx="2" fill={P.woodDark} />
      <rect x="52" y="-8" width="6" height="8" rx="2" fill={P.woodDark} />
      <rect x="-58" y="-80" width="116" height="48" rx="16" fill={P.sageDark} />
      <rect x="-54" y="-76" width="52" height="40" rx="12" fill={P.sage} />
      <rect x="2" y="-76" width="52" height="40" rx="12" fill={P.sage} />
      <rect x="-60" y="-40" width="120" height="32" rx="12" fill={P.sageDark} />
      <rect x="-56" y="-44" width="54" height="18" rx="8" fill={P.sageLight} />
      <rect x="2" y="-44" width="54" height="18" rx="8" fill={P.sageLight} />
      <rect x="-70" y="-56" width="20" height="48" rx="10" fill={P.sage} />
      <rect x="50" y="-56" width="20" height="48" rx="10" fill={P.sage} />
      <rect
        x="-40"
        y="-66"
        width="22"
        height="22"
        rx="6"
        fill={P.peach}
        transform="rotate(-8 -29 -55)"
      />
      <rect
        x="22"
        y="-64"
        width="20"
        height="20"
        rx="6"
        fill={P.mustard}
        transform="rotate(7 32 -54)"
      />
    </g>
  ),
};

const fauteuil: Drawing = {
  anchor: 'bottom',
  box: [-46, -92, 92, 96],
  render: () => (
    <g>
      <Shadow w={84} />
      <path
        d="M-30 -6 L-34 0 M30 -6 L34 0"
        stroke={P.woodDeep}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path d="M-32 -86 Q0 -98 32 -86 L34 -34 H-34 Z" fill={P.mustardDark} />
      <path d="M-26 -80 Q0 -90 26 -80 L27 -38 H-27 Z" fill={P.mustard} />
      <rect x="-38" y="-38" width="76" height="32" rx="12" fill={P.mustardDark} />
      <rect x="-30" y="-44" width="60" height="16" rx="8" fill="#f0c66c" />
      <rect x="-44" y="-54" width="16" height="44" rx="8" fill={P.mustard} />
      <rect x="28" y="-54" width="16" height="44" rx="8" fill={P.mustard} />
      <circle cx="0" cy="-66" r="2" fill={P.mustardDark} />
      <circle cx="-12" cy="-62" r="2" fill={P.mustardDark} />
      <circle cx="12" cy="-62" r="2" fill={P.mustardDark} />
    </g>
  ),
};

const BOOK_COLORS = [P.coral, P.sageDark, P.mustard, P.blue, P.lavender, P.terracotta, P.peach];
function Books({ x, y, w, seed }: { x: number; y: number; w: number; seed: number }) {
  const books = [];
  let cx = x;
  let i = seed;
  while (cx < x + w - 6) {
    const bw = 5 + (i % 3) * 2;
    const bh = 18 + ((i * 7) % 6);
    books.push(
      <rect
        key={cx}
        x={cx}
        y={y - bh}
        width={bw}
        height={bh}
        rx="1.5"
        fill={BOOK_COLORS[i % BOOK_COLORS.length]}
      />,
    );
    cx += bw + 1;
    i += 1;
  }
  return <g>{books}</g>;
}

const bibliotheque: Drawing = {
  anchor: 'bottom',
  box: [-44, -158, 88, 162],
  render: () => (
    <g>
      <Shadow w={84} />
      <rect x="-40" y="-154" width="80" height="154" rx="6" fill={P.woodDark} />
      <rect x="-34" y="-148" width="68" height="142" rx="3" fill={P.woodDeep} />
      {[-110, -74, -38].map((y) => (
        <rect key={y} x="-36" y={y} width="72" height="5" fill={P.wood} />
      ))}
      <Books x={-32} y={-110} w={64} seed={0} />
      <Books x={-32} y={-74} w={40} seed={3} />
      <circle cx="22" cy="-84" r="7" fill={P.leaf} />
      <rect x="16" y="-80" width="12" height="6" rx="2" fill={P.terracotta} />
      <Books x={-32} y={-38} w={64} seed={5} />
      <Books x={-32} y={-144} w={30} seed={2} />
      <path d="M8 -146 l12 0 l-2 12 l-8 0 Z" fill={P.cream} />
      <rect x="-40" y="-6" width="80" height="6" rx="2" fill={P.woodDark} />
    </g>
  ),
};

const commode: Drawing = {
  anchor: 'bottom',
  box: [-50, -100, 100, 104],
  render: () => (
    <g>
      <Shadow w={96} />
      <path
        d="M-38 -6 L-40 0 M38 -6 L40 0"
        stroke={P.woodDeep}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <rect x="-46" y="-70" width="92" height="64" rx="6" fill={P.wood} />
      <rect x="-48" y="-74" width="96" height="8" rx="3" fill={P.woodDark} />
      {[-62, -42, -22].map((y) => (
        <g key={y}>
          <rect x="-40" y={y} width="80" height="16" rx="3" fill={P.woodLight} />
          <circle cx="0" cy={y + 8} r="2.4" fill={P.woodDeep} />
        </g>
      ))}
      <path d="M-30 -74 Q-34 -86 -26 -94 Q-18 -86 -22 -74 Z" fill={P.blue} />
      <path
        d="M-26 -94 Q-30 -104 -22 -102 M-26 -94 Q-22 -106 -16 -100"
        stroke={P.leafDark}
        strokeWidth="2"
        fill="none"
      />
      <rect x="10" y="-82" width="26" height="8" rx="2" fill={P.coral} />
      <rect x="12" y="-88" width="22" height="6" rx="2" fill={P.sageDark} />
    </g>
  ),
};

const panierDodo: Drawing = {
  anchor: 'bottom',
  box: [-52, -46, 104, 50],
  render: () => (
    <g>
      <Shadow w={100} />
      <path d="M-48 -30 Q-48 0 0 0 Q48 0 48 -30 Z" fill={P.woodLight} />
      <path
        d="M-44 -22 Q0 -8 44 -22 M-40 -12 Q0 2 40 -12"
        stroke={P.woodDark}
        strokeWidth="1.6"
        fill="none"
      />
      <ellipse cx="0" cy="-30" rx="48" ry="12" fill={P.woodDark} />
      <ellipse cx="0" cy="-31" rx="40" ry="9" fill={P.peachLight} />
      <path d="M-6 -38 Q20 -42 38 -30 Q20 -24 -4 -26 Z" fill={P.sage} />
      <path d="M2 -36 L30 -30 M0 -31 L26 -27" stroke={P.sageLight} strokeWidth="1.4" />
      <ellipse cx="-24" cy="-34" rx="12" ry="6" fill={P.white} />
    </g>
  ),
};

function Leaf({ d, fill }: { d: string; fill: string }) {
  return <path d={d} fill={fill} />;
}

const monstera: Drawing = {
  anchor: 'bottom',
  box: [-56, -150, 112, 154],
  render: () => (
    <g>
      <Shadow w={56} />
      <path d="M-22 -40 L-18 0 H18 L22 -40 Z" fill={P.terracotta} />
      <rect x="-25" y="-46" width="50" height="10" rx="3" fill={P.terracottaDark} />
      <path
        d="M0 -44 Q-4 -80 -18 -100 M0 -44 Q6 -86 22 -112 M0 -44 Q-2 -70 -30 -70 M0 -44 Q10 -64 34 -70"
        stroke={P.leafDark}
        strokeWidth="2.6"
        fill="none"
      />
      <Leaf d="M-18 -100 C-52 -96 -56 -136 -26 -146 C-6 -132 -4 -112 -18 -100 Z" fill={P.leaf} />
      <Leaf d="M22 -112 C10 -142 36 -158 52 -138 C56 -118 40 -108 22 -112 Z" fill={P.leafDark} />
      <Leaf d="M-30 -70 C-58 -64 -60 -92 -40 -98 C-26 -92 -22 -78 -30 -70 Z" fill={P.leafDark} />
      <Leaf d="M34 -70 C58 -60 62 -90 44 -96 C30 -94 26 -80 34 -70 Z" fill={P.leaf} />
      <path
        d="M-40 -128 l10 4 M-44 -116 l12 2 M34 -138 l-6 8 M44 -126 l-8 6 M-48 -84 l8 2 M48 -84 l-8 2"
        stroke={P.leafLight}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  ),
};

const olivier: Drawing = {
  anchor: 'bottom',
  box: [-46, -158, 92, 162],
  render: () => (
    <g>
      <Shadow w={52} />
      <path d="M-20 -36 L-16 0 H16 L20 -36 Z" fill={P.cream} />
      <rect x="-22" y="-40" width="44" height="8" rx="3" fill={P.creamDark} />
      <path
        d="M0 -38 Q-6 -70 2 -92 Q8 -110 0 -120"
        stroke={P.woodDeep}
        strokeWidth="5"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M1 -86 Q16 -96 22 -112"
        stroke={P.woodDeep}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="-14" cy="-122" r="22" fill="#a9bf9a" />
      <circle cx="16" cy="-128" r="24" fill="#9db48f" />
      <circle cx="2" cy="-146" r="18" fill="#b6caa7" />
      <circle cx="-22" cy="-104" r="14" fill="#9db48f" />
      <circle cx="24" cy="-106" r="13" fill="#a9bf9a" />
      {[
        [-18, -118],
        [12, -132],
        [24, -112],
        [0, -150],
        [-8, -106],
      ].map(([x, y]) => (
        <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2.4" ry="3.2" fill="#5c5a7a" />
      ))}
    </g>
  ),
};

const lampadaire: Drawing = {
  anchor: 'bottom',
  box: [-70, -166, 100, 170],
  render: ({ lit }) => (
    <g>
      <Shadow w={44} />
      {lit && <ellipse cx="-44" cy="-60" rx="40" ry="70" fill={P.glow} opacity=".35" />}
      <ellipse cx="0" cy="-3" rx="16" ry="4" fill={P.ink} />
      <path
        d="M0 -4 V-110 Q0 -150 -36 -150 Q-44 -150 -46 -140"
        stroke={P.ink}
        strokeWidth="3"
        fill="none"
      />
      <path d="M-62 -116 Q-46 -146 -30 -116 Z" fill={lit ? P.yellow : P.mustard} />
      <ellipse cx="-46" cy="-116" rx="16" ry="4" fill={lit ? P.glow : P.mustardDark} />
    </g>
  ),
};

const frigoRetro: Drawing = {
  anchor: 'bottom',
  box: [-38, -136, 76, 140],
  render: () => (
    <g>
      <Shadow w={72} />
      <rect x="-32" y="-132" width="64" height="128" rx="16" fill="#a9d4c6" />
      <rect x="-32" y="-132" width="64" height="44" rx="16" fill="#b8ddd0" />
      <path d="M-32 -86 H32" stroke="#83b6a5" strokeWidth="2.4" />
      <rect x="20" y="-122" width="5" height="22" rx="2.5" fill={P.white} />
      <rect x="20" y="-76" width="5" height="30" rx="2.5" fill={P.white} />
      <rect
        x="-24"
        y="-60"
        width="20"
        height="16"
        rx="2"
        fill={P.white}
        transform="rotate(-6 -14 -52)"
      />
      <circle cx="-8" cy="-114" r="5" fill={P.coral} />
      <circle cx="-18" cy="-104" r="4" fill={P.mustard} />
      <rect x="-28" y="-6" width="8" height="6" fill={P.ink} />
      <rect x="20" y="-6" width="8" height="6" fill={P.ink} />
    </g>
  ),
};

function Dumbbell({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g>
      <rect x={x - 14} y={y - 2} width="28" height="4" rx="2" fill={P.steel} />
      <rect x={x - 16} y={y - 8} width="7" height="16" rx="2.5" fill={color} />
      <rect x={x + 9} y={y - 8} width="7" height="16" rx="2.5" fill={color} />
    </g>
  );
}

const halteres: Drawing = {
  anchor: 'bottom',
  box: [-40, -64, 80, 68],
  render: () => (
    <g>
      <Shadow w={72} />
      <path
        d="M-28 0 L-22 -56 M28 0 L22 -56"
        stroke={P.steelDark}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M-26 -18 H26 M-24 -38 H24"
        stroke={P.steelDark}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <Dumbbell x={0} y={-26} color={P.coral} />
      <Dumbbell x={0} y={-46} color={P.sageDark} />
      <Dumbbell x={0} y={-8} color={P.blueDark} />
    </g>
  ),
};

const ballon: Drawing = {
  anchor: 'bottom',
  box: [-34, -64, 68, 68],
  render: () => (
    <g>
      <Shadow w={56} />
      <circle cx="0" cy="-29" r="29" fill={P.lavender} />
      <path d="M-27 -38 Q0 -22 27 -38" stroke={P.lavenderDark} strokeWidth="2" fill="none" />
      <path
        d="M-20 -50 Q0 -40 20 -50"
        stroke={P.lavenderDark}
        strokeWidth="1.6"
        fill="none"
        opacity=".6"
      />
      <ellipse
        cx="-10"
        cy="-44"
        rx="8"
        ry="5"
        fill={P.white}
        opacity=".45"
        transform="rotate(-30 -10 -44)"
      />
    </g>
  ),
};

/** Animaux (origine : base, au milieu). */
const poisson: Drawing = {
  anchor: 'bottom',
  box: [-32, -66, 64, 70],
  render: () => (
    <g>
      <Shadow w={44} />
      <path d="M-16 0 L-12 -14 H12 L16 0 Z" fill={P.woodDark} />
      <circle cx="0" cy="-38" r="26" fill={P.blueLight} opacity=".9" />
      <path d="M-24 -30 Q0 -18 24 -30 A26 26 0 0 1 -24 -30 Z" fill={P.blue} opacity=".6" />
      <ellipse
        cx="0"
        cy="-62"
        rx="14"
        ry="3"
        fill={P.white}
        stroke={P.blueDark}
        strokeWidth="1.2"
      />
      <g className="home-fish">
        <ellipse cx="0" cy="-38" rx="9" ry="6" fill="#f39a4f" />
        <path d="M8 -38 L16 -44 L16 -32 Z" fill="#f39a4f" />
        <circle cx="-4" cy="-40" r="1.4" fill={P.ink} />
      </g>
      <circle cx="-10" cy="-52" r="2" fill={P.white} opacity=".8" />
      <circle cx="-7" cy="-58" r="1.4" fill={P.white} opacity=".8" />
      <path
        d="M12 -18 Q14 -28 10 -34 M16 -18 Q20 -26 18 -32"
        stroke={P.leafDark}
        strokeWidth="2"
        fill="none"
      />
    </g>
  ),
};

const chatPlante: Drawing = {
  anchor: 'bottom',
  box: [-30, -74, 60, 78],
  render: () => (
    <g>
      <Shadow w={42} />
      <path d="M-18 -26 L-14 0 H14 L18 -26 Z" fill={P.peach} />
      <rect x="-20" y="-30" width="40" height="7" rx="3" fill={P.coral} />
      <path d="M-18 -30 Q-22 -64 0 -64 Q22 -64 18 -30 Z" fill={P.leaf} />
      <path d="M-16 -56 L-20 -74 L-6 -62 Z M16 -56 L20 -74 L6 -62 Z" fill={P.leaf} />
      <path d="M-15 -58 L-17 -68 L-9 -61 Z M15 -58 L17 -68 L9 -61 Z" fill={P.pink} />
      <path
        d="M-10 -46 Q-7 -49 -4 -46 M4 -46 Q7 -49 10 -46"
        stroke={P.ink}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M-2 -41 L0 -39 L2 -41"
        stroke={P.ink}
        strokeWidth="1.6"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M-20 -40 H-30 M-20 -37 L-29 -33 M20 -40 H30 M20 -37 L29 -33"
        stroke={P.leafDark}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M18 -32 Q30 -36 28 -50"
        stroke={P.leafDark}
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
};

const escargot: Drawing = {
  anchor: 'bottom',
  box: [-30, -40, 60, 44],
  render: () => (
    <g>
      <Shadow w={50} />
      <path
        d="M-26 -2 Q-26 -10 -14 -10 H18 Q24 -10 24 -16 V-26 Q24 -32 18 -30 L14 -6 Q14 0 8 0 H-22 Z"
        fill="#f2cf9a"
      />
      <circle cx="-2" cy="-20" r="17" fill={P.coral} />
      <path
        d="M-2 -20 m0 -10 a10 10 0 1 1 -8 16 a6 6 0 1 1 6 -10 a3 3 0 1 1 3 4"
        stroke={P.coralDark}
        strokeWidth="2"
        fill="none"
      />
      <path
        d="M18 -30 L14 -40 M22 -30 L24 -40"
        stroke="#d7a96a"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="14" cy="-40" r="2.2" fill={P.ink} />
      <circle cx="24" cy="-40" r="2.2" fill={P.ink} />
      <path
        d="M17 -20 Q19 -18 21 -20"
        stroke={P.ink}
        strokeWidth="1.4"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
};

const oiseau: Drawing = {
  anchor: 'bottom',
  box: [-26, -76, 52, 80],
  render: () => (
    <g>
      <Shadow w={34} />
      <path d="M0 0 V-34" stroke={P.woodDark} strokeWidth="3" />
      <ellipse cx="0" cy="-1" rx="12" ry="3" fill={P.woodDark} />
      <path d="M-18 -34 H18" stroke={P.woodDeep} strokeWidth="3" strokeLinecap="round" />
      <g className="home-bird">
        <path d="M-14 -50 L-22 -40 L-10 -44 Z" fill={P.blueDark} />
        <ellipse cx="0" cy="-50" rx="14" ry="12" fill={P.blue} />
        <circle cx="6" cy="-60" r="9" fill={P.blue} />
        <path d="M-6 -50 Q2 -46 8 -52 Q2 -42 -6 -46 Z" fill={P.blueDark} />
        <ellipse cx="2" cy="-46" rx="7" ry="5" fill={P.blueLight} />
        <path d="M14 -60 L20 -58 L14 -56 Z" fill={P.mustard} />
        <circle cx="8" cy="-62" r="1.8" fill={P.ink} />
        <circle cx="6" cy="-56" r="2" fill={P.pink} opacity=".7" />
        <path d="M-2 -38 V-34 M4 -38 V-34" stroke={P.mustardDark} strokeWidth="1.6" />
      </g>
    </g>
  ),
};

export const FLOOR_DRAWINGS: Partial<Record<HomeItemId, Drawing>> = {
  pouf,
  canape,
  fauteuil,
  bibliotheque,
  commode,
  'panier-dodo': panierDodo,
  monstera,
  olivier,
  lampadaire,
  'frigo-retro': frigoRetro,
  halteres,
  ballon,
  poisson,
  'chat-plante': chatPlante,
  escargot,
  oiseau,
};
