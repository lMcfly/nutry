/* eslint-disable react-refresh/only-export-components -- catalogue de dessins : données et composants SVG ensemble */
import type { ReactNode } from 'react';
import type { HomeItemId } from '@domain/home';
import { Glint, Vol, WallShadow, ell, fx, outline, rr } from './kit';
import { P } from './palette';
import type { Drawing, DrawOptions } from './types';

/**
 * Petits objets : sur l'étagère (origine au milieu de la base), au mur (origine au centre,
 * ombre portée sur le mur) et suspendus au plafond (origine en haut). Même échelle que les
 * meubles : un cactus fait ~30 cm, un cadre ~50 × 65 cm.
 */

/** Ombre douce sous un objet posé sur une planche. */
function ShelfShadow({ w, o }: { w: number; o: DrawOptions }) {
  return <ellipse cx="1" cy="0" rx={w / 2} ry="2.2" fill={fx(o, 'contact')} />;
}

/** Petit pot (étagère) : origine au milieu de la base. */
function Pot({
  w = 20,
  h = 14,
  fill = P.terracotta,
  rim = P.terracottaDark,
  o,
}: {
  w?: number;
  h?: number;
  fill?: string;
  rim?: string;
  o: DrawOptions;
}) {
  return (
    <g>
      <Vol
        o={o}
        fill={fill}
        d={`M${-w / 2} ${-h} L${-w / 2 + 3} 0 H${w / 2 - 3} L${w / 2} ${-h} Z`}
      />
      <Vol o={o} fill={rim} d={rr(-w / 2 - 2, -h - 4, w + 4, 5, 2)} />
    </g>
  );
}

const cactus: Drawing = {
  anchor: 'bottom',
  box: [-18, -42, 36, 44],
  render: (o) => (
    <g>
      <ShelfShadow w={24} o={o} />
      <Vol o={o} fill={P.leafDark} d="M-7 -16 V-34 Q-7 -40 0 -40 Q7 -40 7 -34 V-16 Z" />
      <Vol
        o={o}
        fill={P.leafDark}
        d="M-7 -24 H-11 Q-15 -24 -15 -28 V-34 Q-15 -37 -12.5 -37 Q-10 -37 -10 -34 V-29 H-7 Z"
      />
      <Vol
        o={o}
        fill={P.leafDark}
        d="M7 -21 H10 Q14 -21 14 -25 V-30 Q14 -33 11.5 -33 Q9 -33 9 -30 V-26 H7 Z"
      />
      <path d="M-2.5 -36 V-18 M2.5 -35 V-19" stroke={P.leafLight} strokeWidth="1" opacity=".8" />
      <circle cx="0" cy="-41" r="3" fill={P.pink} {...outline} />
      <Pot w={18} h={13} fill={P.peach} rim={P.coral} o={o} />
    </g>
  ),
};

const succulentes: Drawing = {
  anchor: 'bottom',
  box: [-24, -30, 48, 32],
  render: (o) => (
    <g>
      <ShelfShadow w={44} o={o} />
      {[-12, 0, 12].map((x, i) => (
        <g key={x} transform={`translate(${x} ${-13 - (i === 1 ? 4 : 0)})`}>
          {[-50, 50, -15, 15].map((a, k) => (
            <ellipse
              key={a}
              cx={Math.sin((a * Math.PI) / 180) * 5}
              cy={-4 - (k > 1 ? 3 : 0)}
              rx="3"
              ry="6"
              transform={`rotate(${a} ${Math.sin((a * Math.PI) / 180) * 5} ${-4 - (k > 1 ? 3 : 0)})`}
              fill={i === 1 ? '#9fc6a8' : k > 1 ? P.leafLight : P.leaf}
              {...outline}
              strokeWidth="1.1"
            />
          ))}
        </g>
      ))}
      <Vol o={o} fill={P.cream} d={rr(-22, -13, 44, 13, 4)} />
      <path d="M-18 -7 H18" stroke={P.creamDark} strokeWidth="1.4" />
    </g>
  ),
};

const bonsai: Drawing = {
  anchor: 'bottom',
  box: [-24, -40, 48, 42],
  render: (o) => (
    <g>
      <ShelfShadow w={38} o={o} />
      <path
        d="M0 -9 Q-6 -18 2 -24 Q8 -29 0 -33"
        stroke={P.woodDeep}
        strokeWidth="3.6"
        fill="none"
        strokeLinecap="round"
      />
      <Vol o={o} fill={P.leafDark} round d={ell(-10, -28, 11, 6.5)} />
      <Vol o={o} fill={P.leaf} round d={ell(9, -34, 12, 6.5)} />
      <Vol o={o} fill={P.leafLight} round d={ell(-2, -38, 8, 4.4)} />
      <Vol o={o} fill={P.sageDeep} d={rr(-17, -8, 34, 8, 2)} />
      <Vol o={o} fill={P.sageDark} d={rr(-19, -10, 38, 3.4, 1.5)} />
    </g>
  ),
};

const lavande: Drawing = {
  anchor: 'bottom',
  box: [-16, -44, 32, 46],
  render: (o) => (
    <g>
      <ShelfShadow w={22} o={o} />
      {[-7, -2.5, 2, 6.5].map((x, i) => (
        <g key={x}>
          <path
            d={`M${x / 2} -16 Q${x} -28 ${x} ${-34 - (i % 2) * 5}`}
            stroke={P.sageDark}
            strokeWidth="1.4"
            fill="none"
          />
          {[0, 1, 2, 3].map((k) => (
            <ellipse
              key={k}
              cx={x}
              cy={-34 - (i % 2) * 5 + k * 3.6}
              rx="2.2"
              ry="1.9"
              fill={k % 2 ? P.lavender : P.lavenderDark}
            />
          ))}
        </g>
      ))}
      <Pot w={18} h={14} fill={P.cream} rim={P.creamDark} o={o} />
    </g>
  ),
};

const lampeChampignon: Drawing = {
  anchor: 'bottom',
  box: [-20, -38, 40, 40],
  render: (o) => (
    <g>
      {o.lit && <circle cx="0" cy="-22" r="26" fill={fx(o, 'glow')} />}
      <ShelfShadow w={24} o={o} />
      <Vol o={o} fill={P.cream} d="M-5 -18 H5 L6 -1 Q0 1 -6 -1 Z" />
      <Vol
        o={o}
        fill={o.lit ? '#ffb39e' : P.coral}
        round
        d="M-17 -18 Q-17 -36 0 -36 Q17 -36 17 -18 Q0 -14 -17 -18 Z"
      />
      <circle cx="-7" cy="-27" r="2.6" fill={P.white} />
      <circle cx="6" cy="-30" r="2" fill={P.white} />
      <circle cx="10" cy="-22" r="1.6" fill={P.white} />
    </g>
  ),
};

const theiere: Drawing = {
  anchor: 'bottom',
  box: [-26, -32, 52, 34],
  render: (o) => (
    <g>
      <ShelfShadow w={30} o={o} />
      <path
        d="M13 -15 Q24 -16 23 -27"
        stroke={P.blue}
        strokeWidth="4"
        fill="none"
        strokeLinecap="round"
      />
      <path
        d="M-14 -18 Q-25 -16 -21 -6 Q-17 -2 -13 -8"
        stroke={P.blueDark}
        strokeWidth="2.8"
        fill="none"
      />
      <Vol
        o={o}
        fill={P.blue}
        round
        d="M-15 -12 Q-15 -26 0 -26 Q15 -26 15 -12 Q15 0 0 0 Q-15 0 -15 -12 Z"
      />
      <Vol o={o} fill={P.blueDark} d={ell(0, -25, 7.6, 2.6)} />
      <Vol o={o} fill={P.blueDark} round d={ell(0, -29, 2.6, 2.6)} />
      <path d="M-8 -10 Q0 -5 8 -10" stroke={P.white} strokeWidth="1.5" fill="none" opacity=".85" />
      <Glint d="M-9 -20 Q-6 -23 -2 -23.5" />
    </g>
  ),
};

const bocaux: Drawing = {
  anchor: 'bottom',
  box: [-24, -34, 48, 36],
  render: (o) => (
    <g>
      <ShelfShadow w={44} o={o} />
      {[
        { x: -13, h: 28, c: '#e1a85b' },
        { x: 2, h: 22, c: '#c9b38a' },
        { x: 15, h: 16, c: '#efe3c8' },
      ].map((jar) => (
        <g key={jar.x}>
          <rect
            x={jar.x - 6.5}
            y={-jar.h * 0.72}
            width="13"
            height={jar.h * 0.72 - 0.6}
            rx="3"
            fill={jar.c}
          />
          <path d={rr(jar.x - 7, -jar.h, 14, jar.h, 4)} fill={fx(o, 'glass')} />
          <path d={rr(jar.x - 7, -jar.h, 14, jar.h, 4)} fill="none" {...outline} />
          <Vol o={o} fill={P.woodDark} d={rr(jar.x - 7.6, -jar.h - 4, 15.2, 5, 2)} />
        </g>
      ))}
    </g>
  ),
};

const corbeilleFruits: Drawing = {
  anchor: 'bottom',
  box: [-24, -34, 48, 36],
  render: (o) => (
    <g>
      <ShelfShadow w={40} o={o} />
      <Vol o={o} fill="#e85a4f" round d={ell(-9, -19, 7.5, 7.5)} />
      <Vol o={o} fill="#f5a03c" round d={ell(8, -20, 7.5, 7.5)} />
      <Vol o={o} fill={P.yellow} round d={ell(0, -26, 6.5, 6.5)} />
      <path d="M-9 -27 L-8 -30 M0 -32 L1.6 -35" stroke={P.leafDark} strokeWidth="1.5" />
      <ellipse cx="4" cy="-33" rx="3" ry="1.5" fill={P.leaf} />
      <Vol o={o} fill={P.woodLight} d="M-21 -15 Q0 -10 21 -15 L15 0 H-15 Z" />
      <path d="M-17 -8 H17 M-15 -3.6 H15" stroke={P.woodDark} strokeWidth="1.1" />
    </g>
  ),
};

const coupe: Drawing = {
  anchor: 'bottom',
  box: [-20, -40, 40, 42],
  render: (o) => (
    <g>
      <ShelfShadow w={26} o={o} />
      <Vol o={o} fill={P.woodDeep} d={rr(-11, -6, 22, 6, 2)} />
      <Vol o={o} fill={P.mustardDark} d="M-3 -6 V-14 H3 V-6 Z" />
      <path
        d="M-13 -36 Q-21 -36 -19 -28 Q-17 -23 -11 -25 M13 -36 Q21 -36 19 -28 Q17 -23 11 -25"
        stroke={P.mustardDark}
        strokeWidth="2.4"
        fill="none"
      />
      <Vol o={o} fill={P.mustard} d="M-13 -38 H13 Q13 -16 0 -14 Q-13 -16 -13 -38 Z" />
      <path
        d="M0 -33 l1.5 3.1 3.4 .4 -2.5 2.3 .7 3.3 -3.1 -1.7 -3.1 1.7 .7 -3.3 -2.5 -2.3 3.4 -.4 Z"
        fill={P.white}
        opacity=".85"
      />
      <Glint d="M-8 -33 Q-8 -22 -3 -19" />
    </g>
  ),
};

/** Cadre accroché au mur : ombre portée, baguette, passe-partout, puis l'œuvre. */
function Frame({
  w,
  h,
  children,
  frame = P.woodDark,
  o,
}: {
  w: number;
  h: number;
  children: ReactNode;
  frame?: string;
  o: DrawOptions;
}) {
  const outer = rr(-w / 2, -h / 2, w, h, 2.5);
  return (
    <g>
      <WallShadow d={outer} o={o} />
      <Vol o={o} fill={frame} d={outer} />
      <rect x={-w / 2 + 4} y={-h / 2 + 4} width={w - 8} height={h - 8} rx="1" fill={P.white} />
      {children}
      <rect
        x={-w / 2 + 4}
        y={-h / 2 + 4}
        width={w - 8}
        height={h - 8}
        rx="1"
        fill={fx(o, 'glass')}
        opacity=".6"
      />
    </g>
  );
}

const posterLegumes: Drawing = {
  anchor: 'center',
  box: [-28, -36, 60, 76],
  render: (o) => (
    <Frame w={52} h={68} frame={P.sageDark} o={o}>
      <rect x="-22" y="-30" width="44" height="60" fill="#fbf3e6" />
      <path d="M-5 -13 L3 18 L10 -13 Z" fill="#f08a3c" {...outline} strokeWidth="1.2" />
      <path
        d="M0 -14 Q-5 -24 -10 -22 M3 -14 Q3 -24 8 -26 M7 -14 Q11 -21 15 -19"
        stroke={P.leafDark}
        strokeWidth="2"
        fill="none"
        strokeLinecap="round"
      />
      <circle cx="-11" cy="11" r="7" fill="#8c5ab8" {...outline} strokeWidth="1.2" />
      <circle cx="14" cy="13" r="5.6" fill="#e5483f" {...outline} strokeWidth="1.2" />
      <rect x="-15" y="21" width="30" height="3.6" rx="1.8" fill={P.sageDark} opacity=".6" />
    </Frame>
  ),
};

const tableauMontagne: Drawing = {
  anchor: 'center',
  box: [-31, -25, 66, 54],
  render: (o) => (
    <Frame w={62} h={48} o={o}>
      <rect x="-27" y="-20" width="54" height="40" fill={P.blueLight} />
      <circle cx="14" cy="-9" r="5.5" fill={P.yellow} />
      <path d="M-27 20 L-11 -6 L0 8 L11 -11 L27 17 V20 Z" fill={P.sageDark} />
      <path d="M-11 -6 L-7 0 L-11 -1.6 L-14 0 Z M11 -11 L15 -5 L11 -6.4 L8 -5 Z" fill={P.white} />
      <path d="M-27 20 Q0 9 27 20 Z" fill={P.sage} />
    </Frame>
  ),
};

const horloge: Drawing = {
  anchor: 'center',
  box: [-26, -26, 56, 56],
  render: (o) => (
    <g>
      <WallShadow d={ell(0, 0, 24, 24)} o={o} />
      <Vol o={o} fill={P.mustard} round d={ell(0, 0, 24, 24)} />
      <circle cx="0" cy="0" r="19.5" fill={P.white} {...outline} strokeWidth="1.2" />
      {Array.from({ length: 12 }, (_, i) => (
        <circle
          key={i}
          cx={Math.cos((i * Math.PI) / 6) * 15.5}
          cy={Math.sin((i * Math.PI) / 6) * 15.5}
          r={i % 3 === 0 ? 1.7 : 1}
          fill={P.inkSoft}
        />
      ))}
      <path d="M0 0 V-12 M0 0 L8 5" stroke={P.ink} strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="0" cy="0" r="2.2" fill={P.coral} />
      <circle cx="0" cy="0" r="19.5" fill={fx(o, 'glass')} opacity=".7" />
    </g>
  ),
};

const miroirSoleil: Drawing = {
  anchor: 'center',
  box: [-31, -31, 64, 64],
  render: (o) => (
    <g>
      <WallShadow d={ell(0, 0, 22, 22)} o={o} />
      {Array.from({ length: 16 }, (_, i) => {
        const a = (i * Math.PI) / 8;
        const r2 = i % 2 ? 26 : 30;
        return (
          <path
            key={i}
            d={`M${Math.cos(a) * 19} ${Math.sin(a) * 19} L${Math.cos(a) * r2} ${Math.sin(a) * r2}`}
            stroke={P.mustardDark}
            strokeWidth="2.8"
            strokeLinecap="round"
          />
        );
      })}
      <Vol o={o} fill={P.mustard} round d={ell(0, 0, 19, 19)} />
      <circle cx="0" cy="0" r="15" fill="#dceef5" {...outline} strokeWidth="1.2" />
      <path
        d="M-8 -6 L-2 -11 M-9 0 L3 -11"
        stroke={P.white}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
    </g>
  ),
};

const macrame: Drawing = {
  anchor: 'center',
  box: [-26, -36, 52, 74],
  render: (o) => (
    <g>
      <WallShadow d="M-22 -32 H22 L16 28 H-16 Z" o={o} dy={3} />
      <Vol o={o} fill={P.woodDark} d={rr(-25, -35, 50, 4.4, 2)} />
      <path d="M-20 -33 Q0 -18 20 -33" stroke={P.cream} strokeWidth="1.8" fill="none" />
      {[-16, -8, 0, 8, 16].map((x) => (
        <g key={x}>
          <path d={`M${x} -31 V${24 - Math.abs(x) / 2}`} stroke={P.linenDark} strokeWidth="2.2" />
          <path
            d={`M${x - 3.4} -14 L${x} -9 L${x + 3.4} -14 M${x - 3.4} 4 L${x} 9 L${x + 3.4} 4`}
            stroke={P.cream}
            strokeWidth="2.2"
            fill="none"
            strokeLinejoin="round"
          />
          <circle cx={x} cy={-3} r="2.1" fill={x === 0 ? P.coral : P.sage} />
        </g>
      ))}
      <path
        d="M-18 21 L-16 36 M-9 24 L-8 37 M0 26 V38 M9 24 L8 37 M18 21 L16 36"
        stroke={P.linenDark}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </g>
  ),
};

const posterAgrumes: Drawing = {
  anchor: 'center',
  box: [-28, -36, 60, 76],
  render: (o) => (
    <Frame w={52} h={68} frame={P.mustardDark} o={o}>
      <rect x="-22" y="-30" width="44" height="60" fill="#fff6d9" />
      <circle cx="-6" cy="-8" r="11" fill={P.yellow} {...outline} strokeWidth="1.2" />
      <circle cx="-6" cy="-8" r="7.6" fill="#fbe9a0" />
      {Array.from({ length: 6 }, (_, i) => (
        <path
          key={i}
          d={`M-6 -8 L${-6 + Math.cos((i * Math.PI) / 3) * 7.6} ${-8 + Math.sin((i * Math.PI) / 3) * 7.6}`}
          stroke={P.yellow}
          strokeWidth="1.2"
        />
      ))}
      <circle cx="10" cy="12" r="9.5" fill="#f5a03c" {...outline} strokeWidth="1.2" />
      <ellipse cx="15" cy="2" rx="5" ry="2.4" fill={P.leaf} transform="rotate(-30 15 2)" />
      <circle cx="-11" cy="18" r="5" fill="#c5d96a" {...outline} strokeWidth="1.2" />
    </Frame>
  ),
};

const espalier: Drawing = {
  anchor: 'center',
  box: [-26, -36, 54, 76],
  render: (o) => (
    <g>
      <WallShadow d={rr(-24, -34, 48, 70, 2)} o={o} />
      <Vol o={o} fill={P.woodDark} d={rr(-24, -35, 5, 72, 2)} />
      <Vol o={o} fill={P.woodDark} d={rr(19, -35, 5, 72, 2)} />
      {Array.from({ length: 7 }, (_, i) => (
        <Vol key={i} o={o} fill={P.woodLight} d={rr(-19, -29 + i * 10, 38, 3.2, 1.6)} />
      ))}
    </g>
  ),
};

/* Suspendus (origine en haut, au plafond). */

const suspensionRotin: Drawing = {
  anchor: 'top',
  box: [-30, 0, 60, 78],
  render: (o) => (
    <g>
      {o.lit && <ellipse cx="0" cy="66" rx="40" ry="26" fill={fx(o, 'glow')} />}
      <circle cx="0" cy="2" r="4" fill={P.creamDark} />
      <path d="M0 2 V36" stroke={P.ink} strokeWidth="1.3" />
      <Vol o={o} fill={P.woodLight} round d="M-26 62 Q-26 36 0 36 Q26 36 26 62 Z" />
      <path
        d="M-20 46 Q0 41 20 46 M-24 54 Q0 48 24 54 M-12 37 L-17 62 M0 36 V62 M12 37 L17 62"
        stroke={P.woodDark}
        strokeWidth="1.1"
        fill="none"
        opacity=".8"
      />
      <Vol o={o} fill={P.woodDark} d={ell(0, 62, 26, 4.6)} />
      <ellipse cx="0" cy="64" rx="8" ry="3.6" fill={o.lit ? '#fff4cf' : P.cream} />
    </g>
  ),
};

const guirlande: Drawing = {
  anchor: 'top',
  box: [-152, 0, 304, 40],
  render: (o) => {
    const bulbs = Array.from({ length: 15 }, (_, i) => {
      const x = -140 + i * 20;
      const t = (x + 140) / 280;
      const y = 4 + Math.sin(t * Math.PI * 2) ** 2 * 20 + 4;
      return { x, y };
    });
    const colors = [P.coral, P.yellow, P.sage, P.blue, P.lavender];
    return (
      <g>
        <path
          d={`M-148 3 ${bulbs.map((b) => `L${b.x} ${b.y}`).join(' ')} L148 3`}
          stroke={P.inkSoft}
          strokeWidth="1.1"
          fill="none"
        />
        {bulbs.map((b, i) => (
          <g key={b.x}>
            {o.lit && <circle cx={b.x} cy={b.y + 6} r="10" fill={fx(o, 'glow')} />}
            <rect x={b.x - 1.6} y={b.y - 1} width="3.2" height="3" fill={P.inkSoft} />
            <ellipse
              cx={b.x}
              cy={b.y + 5}
              rx="3.2"
              ry="4.6"
              fill={o.lit ? '#fff1c2' : (colors[i % colors.length] ?? P.coral)}
              {...outline}
              strokeWidth="1"
            />
          </g>
        ))}
      </g>
    );
  },
};

const pothos: Drawing = {
  anchor: 'top',
  box: [-32, 0, 64, 80],
  render: (o) => (
    <g>
      <path d="M0 0 L-13 26 M0 0 L13 26 M0 0 V26" stroke={P.woodDark} strokeWidth="1.1" />
      <path
        d="M-10 34 Q-22 52 -16 76 M10 34 Q20 50 16 70 M0 38 Q4 56 -2 66"
        stroke={P.leafDark}
        strokeWidth="1.4"
        fill="none"
      />
      {[
        [-13, 28],
        [-18, 46],
        [-19, 60],
        [-15, 72],
        [13, 30],
        [18, 48],
        [16, 64],
        [2, 52],
        [-1, 62],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={`M${x} ${(y ?? 0) + 7} q-6 -4 -2 -9 q4 -2 6 2 q2 4 -4 7 Z`}
          fill={i % 2 ? P.leaf : P.leafLight}
          {...outline}
          strokeWidth="1"
        />
      ))}
      <Vol o={o} fill={P.cream} d="M-15 26 H15 L11 40 H-11 Z" />
      <Vol o={o} fill={P.creamDark} d={rr(-16, 24, 32, 4.6, 2)} />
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
