/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import type { HomeItemId } from '@domain/home';
import { Contact, Glint, Vol, ell, fx, outline, rr } from './kit';
import { P } from './palette';
import type { Drawing, DrawOptions } from './types';

/**
 * Meubles, plantes, luminaires, sport et animaux posés au sol. Échelle commune : 1 unité = 1 cm
 * au mur du fond (un canapé fait 172 de large et 88 de haut, une plante en pot ~150 de haut).
 * Origine : milieu de la base ; y négatif vers le haut.
 */

/** Petit pied de meuble en bois, légèrement fuselé. */
function Leg({ x, h = 9, o }: { x: number; h?: number; o: DrawOptions }) {
  return (
    <Vol o={o} fill={P.woodDeep} d={`M${x - 3} ${-h} H${x + 3} L${x + 1.8} 0 H${x - 1.8} Z`} />
  );
}

/** Tissage (pouf, panier) : rangées de petites mailles. */
function Weave({
  rows,
  from,
  to,
  color,
}: {
  rows: number[];
  from: number;
  to: number;
  color: string;
}) {
  return (
    <g stroke={color} strokeWidth="1.3" fill="none" strokeLinecap="round" opacity=".75">
      {rows.map((y, r) => {
        let d = `M${from + (r % 2) * 4} ${y}`;
        for (let x = from + (r % 2) * 4; x < to - 6; x += 8) d += ` q4 3 8 0`;
        return <path key={y} d={d} />;
      })}
    </g>
  );
}

const pouf: Drawing = {
  anchor: 'bottom',
  box: [-34, -48, 68, 52],
  render: (o) => (
    <g>
      <Contact w={70} o={o} />
      <Vol o={o} fill={P.mustard} d="M-28 -36 C-30 -16 -27 -3 0 -2 C27 -3 30 -16 28 -36 Z" />
      <Weave rows={[-29, -21, -13]} from={-26} to={26} color={P.mustardDark} />
      <Vol o={o} fill="#f1c86e" d={ell(0, -36, 28, 9)} />
      <ellipse
        cx="0"
        cy="-36"
        rx="19"
        ry="5.5"
        fill="none"
        stroke={P.mustardDark}
        strokeOpacity=".55"
        strokeWidth="1.2"
      />
      <Glint d="M-14 -40 Q-4 -43 8 -42" />
    </g>
  ),
};

const canape: Drawing = {
  anchor: 'bottom',
  box: [-92, -94, 184, 98],
  render: (o) => (
    <g>
      <Contact w={186} o={o} depth={0.12} />
      <Leg x={-70} o={o} />
      <Leg x={70} o={o} />
      {/* dossier */}
      <Vol o={o} fill={P.sageDark} d={rr(-76, -88, 152, 56, 18)} />
      <Vol o={o} fill="#a9c8af" d={rr(-70, -82, 68, 44, 13)} />
      <Vol o={o} fill="#a9c8af" d={rr(2, -82, 68, 44, 13)} />
      {/* assise */}
      <Vol o={o} fill={P.sageDark} d={rr(-80, -42, 160, 34, 11)} />
      <Vol o={o} fill="#bcd6c0" d={rr(-72, -50, 70, 20, 8)} />
      <Vol o={o} fill="#bcd6c0" d={rr(2, -50, 70, 20, 8)} />
      {/* accoudoirs */}
      <Vol o={o} fill={P.sage} d={rr(-90, -64, 24, 56, 12)} />
      <Vol o={o} fill={P.sage} d={rr(66, -64, 24, 56, 12)} />
      {/* coussins */}
      <g transform="rotate(-9 -40 -60)">
        <Vol o={o} fill={P.peach} d={rr(-52, -72, 26, 24, 8)} />
        <path d="M-46 -60 h14" stroke={P.coral} strokeOpacity=".5" strokeWidth="1.2" />
      </g>
      <g transform="rotate(8 40 -60)">
        <Vol o={o} fill={P.mustard} d={rr(26, -71, 24, 23, 8)} />
        <circle cx="38" cy="-59.5" r="2" fill={P.mustardDark} />
      </g>
      {/* plaid sur l'accoudoir */}
      <Vol
        o={o}
        fill={P.coral}
        d="M64 -66 Q78 -70 90 -64 L92 -30 Q86 -26 82 -30 L80 -44 Q72 -40 66 -46 Z"
      />
      <path
        d="M84 -58 V-34 M88 -58 V-32"
        stroke={P.coralDark}
        strokeOpacity=".5"
        strokeWidth="1.2"
      />
      <Glint d="M-62 -78 Q-40 -82 -16 -80" />
    </g>
  ),
};

const fauteuil: Drawing = {
  anchor: 'bottom',
  box: [-48, -102, 96, 106],
  render: (o) => (
    <g>
      <Contact w={92} o={o} />
      <Leg x={-32} h={10} o={o} />
      <Leg x={32} h={10} o={o} />
      <Vol o={o} fill={P.mustardDark} d="M-34 -92 Q0 -104 34 -92 L36 -36 H-36 Z" />
      <Vol o={o} fill={P.mustard} d="M-27 -86 Q0 -96 27 -86 L28 -40 H-28 Z" />
      {[-14, 0, 14].map((x) => (
        <circle key={x} cx={x} cy={x === 0 ? -72 : -68} r="1.8" fill={P.mustardDark} />
      ))}
      <Vol o={o} fill={P.mustardDark} d={rr(-40, -40, 80, 31, 11)} />
      <Vol o={o} fill="#f1c86e" d={rr(-31, -48, 62, 17, 8)} />
      <Vol o={o} fill={P.mustard} d={rr(-46, -60, 17, 50, 8.5)} />
      <Vol o={o} fill={P.mustard} d={rr(29, -60, 17, 50, 8.5)} />
      <Glint d="M-20 -88 Q0 -94 18 -89" />
    </g>
  ),
};

const BOOK_COLORS = [P.coral, P.sageDark, P.mustard, P.blueDark, P.lavender, P.terracotta, P.peach];

/** Rangée de livres posée sur une planche (y = dessus de la planche). */
export function Books({
  x,
  y,
  w,
  seed,
  o,
  max = 22,
}: {
  x: number;
  y: number;
  w: number;
  seed: number;
  o: DrawOptions;
  max?: number;
}) {
  const books = [];
  let cx = x;
  let i = seed;
  while (cx < x + w - 5) {
    const bw = 5 + (i % 3) * 1.6;
    const bh = max - 6 + ((i * 7) % 6);
    const tilt = i % 5 === 4;
    books.push(
      <g key={cx} transform={tilt ? `rotate(-12 ${cx + bw} ${y})` : undefined}>
        <Vol
          o={o}
          fill={BOOK_COLORS[i % BOOK_COLORS.length] ?? P.coral}
          d={rr(cx, y - bh, bw, bh, 1.2)}
        />
        <path
          d={`M${cx + 1.2} ${y - bh + 4} h${bw - 2.4}`}
          stroke="#fff"
          strokeOpacity=".55"
          strokeWidth="1"
        />
      </g>,
    );
    cx += bw + 0.8 + (tilt ? 3 : 0);
    i += 1;
  }
  return <g>{books}</g>;
}

const bibliotheque: Drawing = {
  anchor: 'bottom',
  box: [-46, -180, 92, 184],
  render: (o) => (
    <g>
      <Contact w={96} o={o} />
      <Vol o={o} fill={P.woodDark} d={rr(-44, -176, 88, 172, 5)} />
      <path d={rr(-37, -169, 74, 158, 2)} fill={P.woodDeep} />
      <path d={rr(-37, -169, 74, 158, 2)} fill={fx(o, 'vol')} opacity=".6" />
      {[-130, -90, -50].map((y) => (
        <path key={y} d={rr(-39, y, 78, 5, 1)} fill={P.wood} />
      ))}
      <Books x={-34} y={-130} w={44} seed={2} o={o} max={30} />
      <g>
        <Vol o={o} fill={P.terracotta} d="M18 -130 L20 -141 H32 L34 -130 Z" />
        <Vol o={o} fill={P.leaf} round d={ell(26, -149, 10, 9)} />
      </g>
      <Books x={-34} y={-90} w={68} seed={0} o={o} max={30} />
      <Books x={-34} y={-50} w={34} seed={4} o={o} max={30} />
      <Vol o={o} fill={P.blueLight} round d={ell(18, -60, 9, 9)} />
      <path d="M12 -50 h12" stroke={P.woodDeep} strokeWidth="2" />
      <Books x={-34} y={-11} w={68} seed={5} o={o} max={30} />
      <Vol o={o} fill={P.woodDark} d={rr(-46, -180, 92, 8, 3)} />
      <Vol o={o} fill={P.woodDark} d={rr(-46, -10, 92, 10, 2)} />
    </g>
  ),
};

const commode: Drawing = {
  anchor: 'bottom',
  box: [-52, -116, 104, 120],
  render: (o) => (
    <g>
      <Contact w={104} o={o} />
      <Leg x={-40} o={o} />
      <Leg x={40} o={o} />
      <Vol o={o} fill={P.wood} d={rr(-48, -78, 96, 70, 6)} />
      {[-70, -48, -26].map((y) => (
        <g key={y}>
          <Vol o={o} fill={P.woodLight} d={rr(-41, y, 82, 18, 3)} />
          <Vol o={o} fill={P.mustardDark} round d={ell(0, y + 9, 3, 2.4)} />
        </g>
      ))}
      <Vol o={o} fill={P.woodDark} d={rr(-51, -84, 102, 8, 3)} />
      {/* un vase et deux livres posés dessus */}
      <Vol
        o={o}
        fill={P.blue}
        d="M-34 -84 Q-40 -96 -32 -104 L-30 -110 H-24 L-22 -104 Q-14 -96 -20 -84 Z"
      />
      <path
        d="M-27 -110 Q-32 -118 -36 -116 M-27 -110 Q-24 -120 -18 -118"
        stroke={P.leafDark}
        strokeWidth="2"
        fill="none"
      />
      <circle cx="-36" cy="-116" r="3" fill={P.pink} />
      <circle cx="-18" cy="-118" r="3" fill={P.yellow} />
      <Vol o={o} fill={P.coral} d={rr(10, -92, 30, 8, 2)} />
      <Vol o={o} fill={P.sageDark} d={rr(13, -99, 25, 7, 2)} />
    </g>
  ),
};

const panierDodo: Drawing = {
  anchor: 'bottom',
  box: [-52, -52, 104, 56],
  render: (o) => (
    <g>
      <Contact w={104} o={o} />
      <Vol o={o} fill={P.woodLight} d="M-48 -34 C-48 -6 -30 -1 0 -1 C30 -1 48 -6 48 -34 Z" />
      <Weave rows={[-26, -18, -10]} from={-44} to={44} color={P.woodDark} />
      <Vol o={o} fill={P.woodDark} d={ell(0, -34, 48, 12)} />
      <Vol o={o} fill={P.peachLight} d={ell(0, -36, 40, 9)} />
      <Vol o={o} fill={P.sage} d="M-8 -44 Q20 -49 40 -36 Q22 -29 -6 -31 Z" />
      <path d="M2 -42 L32 -36 M0 -36 L28 -32" stroke={P.sageLight} strokeWidth="1.3" />
      <Vol o={o} fill={P.white} d={rr(-38, -46, 26, 12, 6)} />
    </g>
  ),
};

/** Pot de plante (sol) : tronc de cône avec rebord. */
function FloorPot({
  w,
  h,
  fill,
  rim,
  o,
}: {
  w: number;
  h: number;
  fill: string;
  rim: string;
  o: DrawOptions;
}) {
  return (
    <g>
      <Vol
        o={o}
        fill={fill}
        d={`M${-w / 2} ${-h} L${-w / 2 + 5} -1 Q0 1 ${w / 2 - 5} -1 L${w / 2} ${-h} Z`}
      />
      <Vol o={o} fill={rim} d={rr(-w / 2 - 3, -h - 7, w + 6, 9, 3)} />
      <ellipse cx="0" cy={-h - 6.5} rx={w / 2 - 1} ry="2" fill="#6d4a33" opacity=".55" />
    </g>
  );
}

/** Feuille de monstera (découpée) au bout d'une tige. */
function MonsteraLeaf({
  x,
  y,
  r,
  angle,
  fill,
  o,
}: {
  x: number;
  y: number;
  r: number;
  angle: number;
  fill: string;
  o: DrawOptions;
}) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${r / 20})`}>
      <Vol o={o} fill={fill} d="M0 2 C-22 0 -26 -26 -6 -36 C0 -38 4 -38 8 -35 C26 -24 22 0 0 2 Z" />
      <path d="M0 0 Q1 -18 2 -34" stroke={P.leafLight} strokeWidth="1.4" fill="none" />
      <path
        d="M-18 -12 L-6 -14 M-20 -24 L-6 -24 M18 -12 L6 -15 M18 -24 L6 -25"
        stroke="#3f7448"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity=".55"
      />
    </g>
  );
}

const monstera: Drawing = {
  anchor: 'bottom',
  box: [-48, -130, 96, 134],
  render: (o) => (
    <g transform="scale(.86)">
      <Contact w={62} o={o} />
      <path
        d="M0 -50 Q-6 -84 -26 -104 M0 -50 Q6 -96 18 -124 M0 -50 Q-4 -70 -36 -72 M0 -50 Q12 -70 36 -78 M0 -50 Q2 -90 -4 -132"
        stroke={P.leafDark}
        strokeWidth="2.6"
        fill="none"
        strokeLinecap="round"
      />
      <MonsteraLeaf x={-36} y={-72} r={18} angle={-70} fill={P.leafDark} o={o} />
      <MonsteraLeaf x={36} y={-78} r={18} angle={70} fill={P.leaf} o={o} />
      <MonsteraLeaf x={-26} y={-104} r={21} angle={-38} fill={P.leaf} o={o} />
      <MonsteraLeaf x={18} y={-124} r={21} angle={28} fill={P.leafDark} o={o} />
      <MonsteraLeaf x={-4} y={-132} r={17} angle={-6} fill="#8cc28d" o={o} />
      <FloorPot w={42} h={40} fill={P.terracotta} rim={P.terracottaDark} o={o} />
      <path d="M-14 -26 H14" stroke={P.terracottaDark} strokeOpacity=".5" strokeWidth="1.4" />
    </g>
  ),
};

const olivier: Drawing = {
  anchor: 'bottom',
  box: [-40, -142, 80, 146],
  render: (o) => (
    <g transform="scale(.86)">
      <Contact w={58} o={o} />
      <path
        d="M0 -40 Q-7 -70 2 -92 Q9 -110 0 -124 M1 -88 Q16 -98 22 -114 M-1 -76 Q-14 -84 -20 -100"
        stroke={P.woodDeep}
        strokeWidth="4.4"
        fill="none"
        strokeLinecap="round"
      />
      {[
        [-16, -124, 22, '#a9bf9a'],
        [16, -130, 23, '#97ae89'],
        [0, -148, 18, '#b9cdab'],
        [-24, -104, 14, '#97ae89'],
        [26, -108, 13, '#a9bf9a'],
      ].map(([x, y, r, c]) => (
        <Vol
          key={`${x}${y}`}
          o={o}
          fill={String(c)}
          round
          d={ell(Number(x), Number(y), Number(r), Number(r) * 0.86)}
        />
      ))}
      <g stroke="#7f9873" strokeWidth="1.3" strokeLinecap="round" opacity=".8">
        <path d="M-24 -126 l6 -3 M-10 -118 l5 -4 M10 -134 l6 -2 M22 -124 l5 -4 M-4 -152 l5 -3 M-28 -104 l5 -2 M24 -110 l5 -3" />
      </g>
      {[
        [-18, -118],
        [12, -136],
        [24, -114],
        [2, -152],
        [-8, -108],
        [-26, -100],
      ].map(([x, y]) => (
        <ellipse key={`${x}${y}`} cx={x} cy={y} rx="2.2" ry="3" fill="#5c5a7a" />
      ))}
      <FloorPot w={40} h={36} fill={P.cream} rim={P.creamDark} o={o} />
      <path
        d="M-15 -20 Q0 -14 15 -20"
        stroke={P.terracotta}
        strokeOpacity=".6"
        strokeWidth="1.6"
        fill="none"
      />
    </g>
  ),
};

const lampadaire: Drawing = {
  anchor: 'bottom',
  box: [-74, -172, 104, 176],
  render: (o) => (
    <g>
      <Contact w={50} o={o} />
      {o.lit && <ellipse cx="-46" cy="-60" rx="44" ry="70" fill={fx(o, 'glow')} />}
      <Vol o={o} fill="#e8e1d6" d="M-16 0 Q-16 -9 0 -9 Q16 -9 16 0 Z" />
      <path
        d="M0 -8 V-112 Q0 -156 -36 -156 Q-46 -156 -48 -146"
        stroke={P.mustardDark}
        strokeWidth="3.4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M0 -8 V-112 Q0 -156 -36 -156"
        stroke="#fff"
        strokeOpacity=".35"
        strokeWidth="1"
        fill="none"
        transform="translate(-1 0)"
      />
      <Vol
        o={o}
        fill={o.lit ? P.yellow : P.sage}
        d="M-68 -120 Q-66 -148 -48 -148 Q-30 -148 -28 -120 Z"
      />
      <ellipse cx="-48" cy="-120" rx="20" ry="4.6" fill={o.lit ? P.glow : P.sageDark} />
      {o.lit && <ellipse cx="-48" cy="-119" rx="10" ry="2.6" fill="#fff" />}
    </g>
  ),
};

const frigoRetro: Drawing = {
  anchor: 'bottom',
  box: [-40, -156, 80, 160],
  render: (o) => (
    <g>
      <Contact w={80} o={o} />
      <rect x="-28" y="-7" width="8" height="7" rx="2" fill={P.steelDark} />
      <rect x="20" y="-7" width="8" height="7" rx="2" fill={P.steelDark} />
      <Vol o={o} fill="#a9d4c6" d={rr(-35, -150, 70, 144, 18)} />
      <path d="M-35 -100 H35" stroke="#7fb3a2" strokeWidth="2.4" />
      <path
        d="M-29 -140 Q-29 -146 -22 -146"
        stroke="#fff"
        strokeOpacity=".6"
        strokeWidth="2.4"
        fill="none"
        strokeLinecap="round"
      />
      <Vol o={o} fill="#e6ebe9" d={rr(21, -134, 6, 24, 3)} />
      <Vol o={o} fill="#e6ebe9" d={rr(21, -90, 6, 32, 3)} />
      <g transform="rotate(-6 -14 -64)">
        <Vol o={o} fill={P.white} d={rr(-25, -72, 21, 17, 2)} />
        <path d="M-21 -66 h13 M-21 -61 h9" stroke={P.inkSoft} strokeWidth="1" />
      </g>
      <Vol o={o} fill={P.coral} round d={ell(-10, -126, 5, 5)} />
      <Vol o={o} fill={P.mustard} round d={ell(-20, -116, 4, 4)} />
      <Vol o={o} fill={P.lavender} round d={ell(-4, -112, 3.6, 3.6)} />
      <path d="M-22 -14 H22" stroke="#7fb3a2" strokeWidth="1.6" />
    </g>
  ),
};

function Dumbbell({ y, color, o }: { y: number; color: string; o: DrawOptions }) {
  return (
    <g>
      <Vol o={o} fill={P.steel} d={rr(-16, y - 2, 32, 4, 2)} />
      <Vol o={o} fill={color} d={rr(-19, y - 8, 8, 16, 3)} />
      <Vol o={o} fill={color} d={rr(11, y - 8, 8, 16, 3)} />
    </g>
  );
}

const halteres: Drawing = {
  anchor: 'bottom',
  box: [-38, -76, 76, 80],
  render: (o) => (
    <g>
      <Contact w={76} o={o} />
      <path
        d="M-28 0 L-20 -66 M28 0 L20 -66"
        stroke={P.steelDark}
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      <path
        d="M-26 -20 H26 M-24 -44 H24"
        stroke={P.steelDark}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <Dumbbell y={-8} color={P.blueDark} o={o} />
      <Dumbbell y={-30} color={P.coral} o={o} />
      <Dumbbell y={-54} color={P.sageDark} o={o} />
    </g>
  ),
};

const ballon: Drawing = {
  anchor: 'bottom',
  box: [-34, -68, 68, 72],
  render: (o) => (
    <g>
      <Contact w={62} o={o} />
      <Vol o={o} fill={P.lavender} round d={ell(0, -31, 31, 31)} />
      <path
        d="M-29 -40 Q0 -24 29 -40"
        stroke={P.lavenderDark}
        strokeWidth="1.6"
        fill="none"
        opacity=".8"
      />
      <path
        d="M-22 -54 Q0 -44 22 -54"
        stroke={P.lavenderDark}
        strokeWidth="1.4"
        fill="none"
        opacity=".5"
      />
      <Glint d="M-18 -48 Q-12 -56 -2 -58" width={3} />
    </g>
  ),
};

/* Animaux : petits, sur un support à leur taille (tabouret, perchoir). */

const poisson: Drawing = {
  anchor: 'bottom',
  box: [-28, -66, 56, 70],
  render: (o) => (
    <g>
      <Contact w={46} o={o} />
      <Vol o={o} fill={P.woodDark} d="M-16 0 L-12 -15 H12 L16 0 Z" />
      <Vol o={o} fill={P.wood} d={rr(-17, -18, 34, 5, 2)} />
      <circle cx="0" cy="-40" r="24" fill={P.blueLight} opacity=".85" />
      <path d="M-22 -32 Q0 -22 22 -32 A24 24 0 0 1 -22 -32 Z" fill={P.blue} opacity=".55" />
      <path
        d="M-6 -20 Q-4 -28 -8 -32 M6 -20 Q10 -28 6 -36"
        stroke={P.leafDark}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <g className="home-fish">
        <Vol o={o} fill="#f39a4f" round d={ell(0, -42, 8, 5.4)} />
        <path d="M7 -42 L14 -47 L14 -37 Z" fill="#f39a4f" {...outline} />
        <circle cx="-3.6" cy="-43.4" r="1.3" fill={P.ink} />
      </g>
      <circle cx="0" cy="-40" r="24" fill={fx(o, 'glass')} />
      <circle cx="0" cy="-40" r="24" fill="none" {...outline} />
      <Vol o={o} fill={P.white} d={ell(0, -63, 13, 3)} />
      <circle cx="-9" cy="-54" r="1.8" fill={P.white} opacity=".85" />
      <circle cx="-6" cy="-58" r="1.2" fill={P.white} opacity=".85" />
    </g>
  ),
};

const chatPlante: Drawing = {
  anchor: 'bottom',
  box: [-28, -66, 56, 70],
  render: (o) => (
    <g>
      <Contact w={40} o={o} />
      <Vol o={o} fill={P.leafDark} d="M17 -26 Q30 -32 27 -46 Q25 -52 22 -48 Q24 -38 15 -32 Z" />
      <Vol o={o} fill={P.leaf} d="M-17 -26 Q-21 -60 0 -60 Q21 -60 17 -26 Z" />
      <Vol o={o} fill={P.leaf} d="M-16 -52 L-19 -66 L-6 -58 Z" />
      <Vol o={o} fill={P.leaf} d="M16 -52 L19 -66 L6 -58 Z" />
      <path d="M-14.5 -55 L-16 -62 L-9 -57.6 Z M14.5 -55 L16 -62 L9 -57.6 Z" fill={P.pink} />
      <path
        d="M-10 -43 Q-7 -46 -4 -43 M4 -43 Q7 -46 10 -43"
        stroke={P.ink}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M-2 -38.5 L0 -36.6 L2 -38.5"
        stroke={P.ink}
        strokeWidth="1.5"
        fill="none"
        strokeLinecap="round"
      />
      <ellipse cx="-11" cy="-37" rx="3" ry="1.8" fill={P.pink} opacity=".6" />
      <ellipse cx="11" cy="-37" rx="3" ry="1.8" fill={P.pink} opacity=".6" />
      <path
        d="M-18 -38 H-27 M-18 -35 L-26 -31 M18 -38 H27 M18 -35 L26 -31"
        stroke={P.leafDark}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
      <Vol o={o} fill={P.peach} d="M-17 -24 L-13 -1 Q0 1 13 -1 L17 -24 Z" />
      <Vol o={o} fill={P.coral} d={rr(-19, -28, 38, 7, 3)} />
    </g>
  ),
};

const escargot: Drawing = {
  anchor: 'bottom',
  box: [-28, -44, 56, 48],
  render: (o) => (
    <g>
      <Contact w={52} o={o} />
      <Vol
        o={o}
        fill="#f2cf9a"
        d="M-26 -1 Q-26 -9 -14 -10 H16 Q22 -10 22 -16 V-26 Q22 -33 16 -31 L12 -6 Q12 0 6 0 H-22 Z"
      />
      <Vol o={o} fill={P.coral} round d={ell(-3, -21, 17, 17)} />
      <path
        d="M-3 -21 m0 -10 a10 10 0 1 1 -8 16 a6 6 0 1 1 6 -10 a3 3 0 1 1 3 4"
        stroke={P.coralDark}
        strokeWidth="1.8"
        fill="none"
      />
      <path
        d="M16 -30 L12 -40 M20 -30 L22 -40"
        stroke="#c99a5e"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <circle cx="12" cy="-40" r="2.2" fill={P.ink} />
      <circle cx="22" cy="-40" r="2.2" fill={P.ink} />
      <path
        d="M15 -19 Q17 -17 19 -19"
        stroke={P.ink}
        strokeWidth="1.3"
        fill="none"
        strokeLinecap="round"
      />
    </g>
  ),
};

const oiseau: Drawing = {
  anchor: 'bottom',
  box: [-24, -76, 48, 80],
  render: (o) => (
    <g>
      <Contact w={34} o={o} />
      <Vol o={o} fill={P.woodDark} d={ell(0, -2, 12, 3)} />
      <path d="M0 -2 V-36" stroke={P.woodDeep} strokeWidth="3" />
      <path d="M-18 -36 H18" stroke={P.woodDeep} strokeWidth="3.4" strokeLinecap="round" />
      <g className="home-bird">
        <Vol o={o} fill={P.blueDark} d="M-12 -52 L-21 -42 L-8 -46 Z" />
        <Vol o={o} fill={P.blue} round d={ell(0, -51, 13, 11)} />
        <Vol o={o} fill={P.blue} round d={ell(6, -61, 8.4, 8.4)} />
        <path d="M-6 -51 Q2 -47 8 -53 Q2 -43 -6 -47 Z" fill={P.blueDark} />
        <ellipse cx="2" cy="-47" rx="6.5" ry="4.6" fill={P.blueLight} />
        <path d="M13.6 -62 L20 -60 L13.6 -58 Z" fill={P.mustard} {...outline} />
        <circle cx="8" cy="-63" r="1.7" fill={P.ink} />
        <circle cx="5.6" cy="-57.4" r="2" fill={P.pink} opacity=".7" />
        <path d="M-2 -40 V-36 M4 -40 V-36" stroke={P.mustardDark} strokeWidth="1.5" />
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
