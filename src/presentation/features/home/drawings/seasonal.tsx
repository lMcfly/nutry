/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import type { HomeItemId } from '@domain/home';
import { Contact, Glint, Vol, WallShadow, ell, fx, outline, rr } from './kit';
import { P } from './palette';
import type { Drawing, DrawOptions } from './types';

/**
 * Objets de la chambre, de la salle de bain et de l'édition Noël (ADR 0016, sections 12 et 13).
 * Même boîte à outils que le reste de l'appartement : contour commun, volume, ombre de contact,
 * échelle commune (1 unité = 1 cm au mur du fond).
 */

/** Rouge baie et vert sapin de Noël, accordés à la palette (pas de rouge vif). */
export const XMAS = {
  red: '#d0574c',
  redDark: '#a8423a',
  fir: '#3f7a57',
  firLight: '#5c9a70',
  firDark: '#2f5f43',
  gold: '#e6b450',
  snow: '#fbfdff',
  snowShade: '#dfe9f1',
} as const;

function ShelfShadow({ w, o }: { w: number; o: DrawOptions }) {
  return <ellipse cx="1" cy="0" rx={w / 2} ry="2.2" fill={fx(o, 'contact')} />;
}

// ------------------------------------------------------------------ Chambre et salle de bain

/** Lit douillet vu de côté : tête de lit arrondie, couette sauge, oreillers, plaid. */
const litDouillet: Drawing = {
  anchor: 'bottom',
  box: [-92, -82, 184, 86],
  render: (o) => (
    <g>
      <Contact w={188} o={o} depth={0.12} />
      {/* tête et pied de lit */}
      <Vol o={o} fill={P.woodDark} d="M-90 0 V-62 Q-90 -80 -72 -80 Q-58 -80 -58 -62 V0 Z" />
      <Vol o={o} fill={P.wood} d="M-85 -8 V-60 Q-85 -74 -72 -74 Q-63 -74 -63 -60 V-8 Z" />
      <Vol o={o} fill={P.woodDark} d={rr(76, -46, 14, 46, 5)} />
      {/* sommier et matelas */}
      <Vol o={o} fill={P.woodDeep} d={rr(-62, -22, 144, 14, 3)} />
      <Vol o={o} fill={P.white} d={rr(-62, -38, 142, 18, 6)} />
      {/* oreillers */}
      <Vol o={o} fill={P.white} d={rr(-60, -54, 34, 18, 8)} />
      <Vol o={o} fill={P.peachLight} d={rr(-52, -50, 30, 15, 7)} />
      {/* couette gonflée */}
      <Vol
        o={o}
        fill={P.sage}
        d="M-30 -44 Q-12 -54 20 -50 Q52 -47 80 -42 Q84 -30 80 -18 H-30 Q-36 -32 -30 -44 Z"
      />
      <path
        d="M-6 -50 Q-10 -34 -6 -18 M22 -49 Q18 -34 22 -18 M50 -46 Q46 -32 50 -18"
        stroke={P.sageDark}
        strokeOpacity=".55"
        strokeWidth="1.2"
        fill="none"
      />
      {/* plaid moutarde sur le pied du lit */}
      <Vol
        o={o}
        fill={P.mustard}
        d="M48 -46 Q64 -48 80 -42 L82 -10 Q72 -6 64 -10 L60 -24 Q52 -22 48 -28 Z"
      />
      <path
        d="M70 -38 V-14 M75 -38 V-12"
        stroke={P.mustardDark}
        strokeOpacity=".6"
        strokeWidth="1.2"
      />
      <Glint d="M-24 -46 Q0 -52 28 -48" />
    </g>
  ),
};

/** Veilleuse en croissant de lune (étagère), qui s'allume le soir. */
const veilleuseLune: Drawing = {
  anchor: 'bottom',
  box: [-17, -36, 34, 38],
  render: (o) => (
    <g>
      {o.lit && <circle cx="0" cy="-20" r="26" fill={fx(o, 'glow')} />}
      <ShelfShadow w={22} o={o} />
      <Vol o={o} fill={P.woodLight} d={rr(-10, -6, 20, 6, 2)} />
      <Vol
        o={o}
        fill={o.lit ? '#fff1c2' : P.yellow}
        round
        d="M4 -34 A15 15 0 1 0 8 -7 A11.5 11.5 0 1 1 4 -34 Z"
      />
      <circle cx="9" cy="-26" r="1.6" fill={P.white} />
    </g>
  ),
};

/** Baignoire à pieds, mousse et pommeau. */
const baignoire: Drawing = {
  anchor: 'bottom',
  box: [-82, -86, 164, 90],
  render: (o) => (
    <g>
      <Contact w={160} o={o} depth={0.12} />
      {/* pieds de lion stylisés */}
      {[-56, 56].map((x) => (
        <Vol key={x} o={o} fill={P.mustard} round d={ell(x, -5, 6, 5)} />
      ))}
      {/* robinet et pommeau */}
      <path
        d="M-70 -46 V-78 Q-70 -84 -62 -84 H-52"
        stroke={P.steel}
        strokeWidth="3.2"
        fill="none"
      />
      <Vol o={o} fill={P.steel} d={rr(-56, -88, 12, 8, 3)} />
      {/* mousse */}
      {[
        [-50, -50, 12],
        [-34, -54, 14],
        [-16, -52, 12],
        [4, -55, 15],
        [24, -51, 12],
        [42, -54, 13],
        [58, -49, 10],
      ].map(([x, y, r]) => (
        <circle key={x} cx={x} cy={y} r={r} fill={P.white} {...outline} strokeOpacity=".3" />
      ))}
      <circle cx="-6" cy="-70" r="4" fill={P.white} {...outline} strokeOpacity=".3" />
      <circle cx="14" cy="-76" r="2.6" fill={P.white} {...outline} strokeOpacity=".3" />
      {/* cuve */}
      <Vol
        o={o}
        fill={P.blueLight}
        d="M-78 -46 H78 Q80 -40 74 -36 Q70 -12 46 -10 H-46 Q-70 -12 -74 -36 Q-80 -40 -78 -46 Z"
      />
      <Vol o={o} fill={P.white} d={rr(-80, -50, 160, 8, 4)} />
      <Glint d="M-56 -32 Q-30 -24 0 -24" />
    </g>
  ),
};

/** Canard de bain (étagère). */
const canard: Drawing = {
  anchor: 'bottom',
  box: [-15, -24, 32, 26],
  render: (o) => (
    <g>
      <ShelfShadow w={24} o={o} />
      <Vol
        o={o}
        fill={P.yellow}
        round
        d="M-13 -9 Q-13 0 0 0 Q13 0 13 -10 Q6 -6 2 -10 Q-6 -14 -13 -9 Z"
      />
      <Vol o={o} fill={P.yellow} round d={ell(-3, -15, 7, 7)} />
      <Vol o={o} fill={P.coral} d="M-11 -15 L-17 -13 L-11 -11 Z" />
      <circle cx="-5" cy="-17" r="1.3" fill={P.ink} />
    </g>
  ),
};

// ------------------------------------------------------------------ Édition Noël

/** Étoile à cinq branches (sommet du sapin, lampe). */
function star(cx: number, cy: number, r: number): string {
  const points: string[] = [];
  for (let i = 0; i < 10; i += 1) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const k = i % 2 === 0 ? r : r * 0.45;
    points.push(`${(cx + Math.cos(a) * k).toFixed(1)},${(cy + Math.sin(a) * k).toFixed(1)}`);
  }
  return `M${points.join(' L')} Z`;
}

/** Sapin en trois étages, pot tressé, boules et guirlande qui s'allume le soir. */
export function Fir({ o, h = 140 }: { o: DrawOptions; h?: number }) {
  const k = h / 140;
  const tiers = [
    { y: -40, w: 64, top: -84 },
    { y: -70, w: 50, top: -108 },
    { y: -96, w: 36, top: -134 },
  ];
  const balls: [number, number, string][] = [
    [-20, -46, XMAS.red],
    [14, -50, XMAS.gold],
    [-6, -78, P.blue],
    [16, -76, XMAS.red],
    [-12, -100, XMAS.gold],
    [6, -104, P.pink],
  ];
  return (
    <g transform={`scale(${k})`}>
      <Contact w={70} o={o} />
      {/* pot tressé */}
      <Vol o={o} fill={P.woodLight} d="M-20 -26 L-16 0 H16 L20 -26 Z" />
      <path
        d="M-18 -18 H18 M-17 -10 H17"
        stroke={P.woodDark}
        strokeOpacity=".5"
        strokeWidth="1.2"
      />
      <Vol o={o} fill={P.woodDeep} d={rr(-4, -34, 8, 10, 1)} />
      {tiers.map((t) => (
        <Vol
          key={t.y}
          o={o}
          fill={t.y === -96 ? XMAS.firLight : XMAS.fir}
          d={`M0 ${t.top} Q${t.w * 0.18} ${(t.top + t.y) / 2} ${t.w / 2} ${t.y} Q${t.w / 4} ${t.y + 6} 0 ${t.y + 2} Q${-t.w / 4} ${t.y + 6} ${-t.w / 2} ${t.y} Q${-t.w * 0.18} ${(t.top + t.y) / 2} 0 ${t.top} Z`}
        />
      ))}
      {/* guirlande */}
      <path
        d="M-26 -52 Q0 -40 24 -58 M-20 -82 Q0 -72 18 -88"
        stroke={XMAS.gold}
        strokeWidth="1.6"
        fill="none"
        strokeDasharray="1 4"
        strokeLinecap="round"
      />
      {balls.map(([x, y, c]) => (
        <g key={`${x}${y}`}>
          {o.lit && <circle cx={x} cy={y} r="9" fill={fx(o, 'glow')} />}
          <Vol o={o} fill={c} round d={ell(x, y, 4.2, 4.2)} />
        </g>
      ))}
      {o.lit && <circle cx="0" cy="-138" r="16" fill={fx(o, 'glow')} />}
      <Vol o={o} fill={P.yellow} d={star(0, -138, 8)} />
    </g>
  );
}

const sapinNoel: Drawing = {
  anchor: 'bottom',
  box: [-36, -148, 72, 150],
  render: (o) => <Fir o={o} />,
};

/** Boules de Noël suspendues à des rubans, à des hauteurs différentes. */
const boulesNoel: Drawing = {
  anchor: 'top',
  box: [-84, 0, 168, 74],
  render: (o) => {
    const balls: [number, number, string, number][] = [
      [-70, 34, XMAS.red, 9],
      [-44, 52, XMAS.gold, 8],
      [-18, 28, P.sageDark, 10],
      [10, 58, XMAS.red, 9],
      [36, 36, P.blueDark, 8],
      [62, 50, XMAS.gold, 9],
    ];
    return (
      <g>
        {balls.map(([x, y, c, r]) => (
          <g key={x}>
            <path d={`M${x} 0 V${y - r}`} stroke={XMAS.redDark} strokeWidth="1.1" />
            {o.lit && <circle cx={x} cy={y} r={r * 2.2} fill={fx(o, 'glow')} />}
            <Vol o={o} fill={XMAS.gold} d={rr(x - 2.6, y - r - 3, 5.2, 4, 1)} />
            <Vol o={o} fill={c} round d={ell(x, y, r, r)} />
            <path
              d={`M${x - r * 0.7} ${y - 1} Q${x} ${y + 3} ${x + r * 0.7} ${y - 1}`}
              stroke="#fff"
              strokeOpacity=".55"
              strokeWidth="1.2"
              fill="none"
            />
          </g>
        ))}
        <path d="M-84 1 H84" stroke={XMAS.redDark} strokeWidth="2" strokeLinecap="round" />
      </g>
    );
  },
};

/** Trois chaussettes suspendues à une cordelette (mur). */
const chaussettesNoel: Drawing = {
  anchor: 'center',
  box: [-40, -32, 80, 64],
  render: (o) => {
    const socks: [number, string, string][] = [
      [-24, XMAS.red, P.white],
      [0, XMAS.fir, P.white],
      [24, P.mustard, XMAS.red],
    ];
    const sock = (x: number) =>
      `M${x - 7} -22 H${x + 7} V0 Q${x + 7} 6 ${x + 1} 10 L${x - 10} 16 Q${x - 18} 18 ${x - 18} 10 Q${x - 18} 4 ${x - 9} 2 L${x - 7} 0 Z`;
    return (
      <g>
        <path d="M-40 -26 Q0 -20 40 -26" stroke={P.woodDeep} strokeWidth="1.8" fill="none" />
        {socks.map(([x]) => (
          <WallShadow key={`s${x}`} d={sock(x)} o={o} />
        ))}
        {socks.map(([x, c, cuff]) => (
          <g key={x}>
            <Vol o={o} fill={c} d={sock(x)} />
            <Vol o={o} fill={cuff} d={rr(x - 9, -28, 18, 9, 3)} />
            <path
              d={`M${x - 5} -8 h10 M${x - 5} -3 h10`}
              stroke="#fff"
              strokeOpacity=".55"
              strokeWidth="1.2"
            />
          </g>
        ))}
      </g>
    );
  },
};

/**
 * Couronne de porte : vue de biais (la porte fuit vers le fond), donc plus haute que large,
 * avec son nœud rouge.
 */
const couronneNoel: Drawing = {
  anchor: 'center',
  box: [-16, -22, 32, 48],
  render: (o) => (
    <g>
      <WallShadow d={ell(0, 0, 11, 19)} o={o} dx={-2} />
      <path
        d={`${ell(0, 0, 11, 19)} ${ell(0, 0, 5, 10)}`}
        fill={XMAS.fir}
        fillRule="evenodd"
        {...outline}
      />
      {[
        [-8, -12],
        [7, -14],
        [-10, 4],
        [9, 6],
        [0, -18],
        [-4, 15],
      ].map(([x, y]) => (
        <ellipse
          key={`${x}${y}`}
          cx={x}
          cy={y}
          rx="3"
          ry="4.6"
          fill={XMAS.firLight}
          transform={`rotate(${(x ?? 0) * 4} ${x} ${y})`}
        />
      ))}
      {[
        [-7, -6],
        [6, -4],
        [5, 12],
      ].map(([x, y]) => (
        <circle key={`b${x}${y}`} cx={x} cy={y} r="2" fill={XMAS.red} />
      ))}
      <Vol o={o} fill={XMAS.red} d="M0 16 L-8 12 L-8 22 Z M0 16 L8 12 L8 22 Z" />
      <path
        d="M-1 17 L-5 26 M1 17 L5 26"
        stroke={XMAS.red}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </g>
  ),
};

/** Lampe en forme de flocon (étagère), qui s'allume le soir. */
const lampeFlocon: Drawing = {
  anchor: 'bottom',
  box: [-18, -38, 36, 40],
  render: (o) => (
    <g>
      {o.lit && <circle cx="0" cy="-22" r="28" fill={fx(o, 'glow')} />}
      <ShelfShadow w={20} o={o} />
      <Vol o={o} fill={P.woodLight} d={rr(-8, -6, 16, 6, 2)} />
      <path d="M0 -6 V-10" stroke={P.woodDeep} strokeWidth="2" />
      <g
        stroke={o.lit ? '#fff1c2' : P.blueLight}
        strokeWidth="3.4"
        strokeLinecap="round"
        transform="translate(0 -23)"
      >
        {[0, 60, 120].map((a) => (
          <path key={a} d="M0 -13 V13" transform={`rotate(${a})`} />
        ))}
      </g>
      <g stroke={P.blueDark} strokeOpacity=".7" strokeWidth="1.2" transform="translate(0 -23)">
        {[0, 60, 120, 180, 240, 300].map((a) => (
          <path key={a} d="M0 -9 L-3 -12 M0 -9 L3 -12" transform={`rotate(${a})`} fill="none" />
        ))}
      </g>
      <circle cx="0" cy="-23" r="3" fill={P.white} {...outline} strokeWidth="1" />
    </g>
  ),
};

/** Bonhomme de neige : trois boules, écharpe, bonnet et nez-carotte. */
const bonhommeNeige: Drawing = {
  anchor: 'bottom',
  box: [-34, -112, 68, 114],
  render: (o) => (
    <g>
      <Contact w={68} o={o} />
      <Vol o={o} fill={XMAS.snow} round d={ell(0, -24, 30, 25)} />
      <Vol o={o} fill={XMAS.snow} round d={ell(0, -62, 22, 20)} />
      <Vol o={o} fill={XMAS.snow} round d={ell(0, -90, 16, 15)} />
      {[-52, -64].map((y) => (
        <circle key={y} cx="0" cy={y} r="2.2" fill={P.ink} />
      ))}
      {/* écharpe */}
      <Vol o={o} fill={XMAS.red} d={rr(-17, -80, 34, 8, 4)} />
      <Vol o={o} fill={XMAS.red} d="M8 -76 L16 -76 L18 -56 L10 -58 Z" />
      {/* visage */}
      <circle cx="-5" cy="-93" r="1.8" fill={P.ink} />
      <circle cx="5" cy="-93" r="1.8" fill={P.ink} />
      <path d="M0 -89 L12 -86 L0 -85 Z" fill={P.coral} {...outline} strokeWidth="1" />
      <path d="M-5 -83 Q0 -80 5 -83" stroke={P.ink} strokeWidth="1.3" fill="none" />
      {/* bonnet */}
      <Vol o={o} fill={XMAS.fir} d="M-13 -101 Q-12 -114 0 -114 Q12 -114 13 -101 Z" />
      <Vol o={o} fill={P.white} d={rr(-15, -104, 30, 6, 3)} />
      <circle cx="0" cy="-115" r="3.4" fill={P.white} {...outline} strokeWidth="1" />
      {/* bras en brindilles */}
      <path
        d="M-20 -66 L-34 -78 M-28 -73 L-32 -82 M20 -66 L34 -76 M28 -71 L33 -80"
        stroke={P.woodDeep}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <Glint d="M-20 -36 Q-18 -44 -10 -46" />
    </g>
  ),
};

/** Chocolat chaud : tasse, guimauves et vapeur. */
const chocolatChaud: Drawing = {
  anchor: 'bottom',
  box: [-16, -30, 34, 32],
  render: (o) => (
    <g>
      <ShelfShadow w={24} o={o} />
      <path d="M10 -16 Q18 -16 18 -10 Q18 -4 10 -5" stroke={XMAS.red} strokeWidth="3" fill="none" />
      <Vol o={o} fill={XMAS.red} d="M-11 -20 H11 L9 -2 Q0 1 -9 -2 Z" />
      <path d="M-10 -12 H10" stroke="#fff" strokeOpacity=".6" strokeWidth="2" />
      <Vol o={o} fill="#8a5a3c" d={ell(0, -20, 11, 2.6)} line={false} />
      <rect x="-6" y="-24" width="5" height="4" rx="1.2" fill={P.white} />
      <rect x="1" y="-23" width="4" height="4" rx="1.2" fill={P.pink} />
      <path
        d="M-4 -27 q2 -4 0 -7 M3 -27 q2 -4 0 -7"
        stroke="#fff"
        strokeWidth="1.6"
        fill="none"
        opacity=".8"
        className="home-steam"
      />
    </g>
  ),
};

export const SEASONAL_DRAWINGS: Partial<Record<HomeItemId, Drawing>> = {
  'lit-douillet': litDouillet,
  'veilleuse-lune': veilleuseLune,
  baignoire,
  canard,
  'sapin-noel': sapinNoel,
  'boules-noel': boulesNoel,
  'chaussettes-noel': chaussettesNoel,
  'couronne-noel': couronneNoel,
  'lampe-flocon': lampeFlocon,
  'bonhomme-neige': bonhommeNeige,
  'chocolat-chaud': chocolatChaud,
};

/** Bonnet de Noël de Nutry (repère de Nutry, 120 × 134) : posé de biais, pompon blanc. */
export function ChristmasHat() {
  return (
    <g>
      <path d="M33 44 C34 22 52 12 70 14 C84 16 96 6 104 18 C94 18 90 26 86 44 Z" fill={XMAS.red} />
      <path
        d="M44 40 C46 26 56 20 66 20"
        stroke="#fff"
        strokeOpacity=".35"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="27" y="38" width="66" height="13" rx="6.5" fill={XMAS.snow} />
      <path d="M33 44 H88" stroke={XMAS.snowShade} strokeWidth="2" strokeLinecap="round" />
      <circle cx="104" cy="19" r="7" fill={XMAS.snow} />
      <circle cx="102" cy="17" r="2.4" fill="#fff" />
    </g>
  );
}
