import type { DayPeriod } from '@domain/home';
import type { Season } from '@domain/season';
import { P } from './palette';

/** Couleurs du paysage selon la saison et le moment. */
function tones(season: Season, period: DayPeriod) {
  const night = period === 'nuit';
  const evening = period === 'soir';
  return {
    night,
    sky: night ? '#1f2a4d' : evening ? '#e98f74' : season === 'hiver' ? '#cfe2ee' : '#a6d3ee',
    skyLow: night ? '#46507a' : evening ? '#f9d6b0' : season === 'hiver' ? '#eef5f8' : '#e6f3f6',
    far: night
      ? '#3a4566'
      : season === 'hiver'
        ? '#d9e3ea'
        : season === 'automne'
          ? '#d8bf8c'
          : '#b7d6a7',
    near: night
      ? '#2f3b57'
      : season === 'hiver'
        ? '#eef3f6'
        : season === 'automne'
          ? '#c4a86c'
          : '#93c27b',
    canopy: night
      ? ['#2c3a50']
      : season === 'automne'
        ? ['#e59a4a', '#d9773a', '#f0b45a']
        : season === 'hiver'
          ? ['#e6edf2', '#dfe7ec', '#eef3f6']
          : season === 'ete'
            ? ['#5e9e5a', '#6fae62', '#4f8f50']
            : ['#8cc77e', '#f4b6c8', '#9fd18a'],
    roof: night ? '#4a3d50' : P.terracotta,
    house: night ? '#55607e' : P.cream,
  };
}

/** Ligne d'horizon (hauteur des yeux) : le paysage s'y pose. */
const HORIZON = 214;

/**
 * Paysage du balcon, très large (la vue s'élargit sur ordinateur) : ciel en dégradé, soleil ou
 * lune et étoiles, collines à l'horizon, petites maisons et arbres aux couleurs de la saison.
 */
export function BalconyLandscape({
  season,
  period,
}: {
  readonly season: Season;
  readonly period: DayPeriod;
}) {
  const t = tones(season, period);
  const canopy = (i: number) => t.canopy[i % t.canopy.length] ?? P.leaf;
  const trees = [-260, -120, 30, 96, 300, 356, 520, 640].map((x, i) => ({
    x,
    y: HORIZON + 6 - (i % 3) * 4,
    r: 16 + (i % 3) * 7,
  }));
  const houses = [-200, 150, 196, 232, 470].map((x, i) => ({
    x,
    w: 26 + (i % 3) * 6,
    h: 18 + (i % 2) * 8,
  }));
  const id = `sky-${season}-${period}`;
  return (
    <g>
      <defs>
        <linearGradient
          id={id}
          x1="0"
          x2="0"
          gradientUnits="userSpaceOnUse"
          y1={-300}
          y2={HORIZON + 20}
        >
          <stop offset="0" stopColor={t.sky} />
          <stop offset="1" stopColor={t.skyLow} />
        </linearGradient>
      </defs>
      <rect x="-2000" y="-2000" width="4400" height="2400" fill={`url(#${id})`} />
      {t.night ? (
        <g>
          <circle cx="320" cy="96" r="40" fill="#f7eec8" opacity=".12" />
          <circle cx="320" cy="96" r="18" fill="#f7eec8" />
          <circle cx="328" cy="90" r="16" fill={t.sky} />
          {Array.from({ length: 34 }, (_, i) => (
            <circle
              key={i}
              cx={-500 + ((i * 197) % 1440)}
              cy={-80 + ((i * 113) % 260)}
              r={i % 4 === 0 ? 1.8 : 1.1}
              fill="#fff"
              className="home-star"
            />
          ))}
        </g>
      ) : (
        <g>
          <circle
            cx="320"
            cy={period === 'soir' ? 170 : 90}
            r="40"
            fill={period === 'soir' ? '#f58a5b' : '#ffe08a'}
            opacity=".28"
          />
          <circle
            cx="320"
            cy={period === 'soir' ? 170 : 90}
            r="22"
            fill={period === 'soir' ? '#f58a5b' : '#ffe08a'}
          />
          {[
            [70, 80, 1],
            [190, 50, 0.8],
            [-120, 100, 0.9],
            [520, 70, 1],
          ].map(([x, y, k]) => (
            <g key={`${x}`} fill="#fff" opacity=".9">
              <ellipse cx={x} cy={y} rx={26 * (k ?? 1)} ry={9 * (k ?? 1)} />
              <ellipse
                cx={(x ?? 0) + 12 * (k ?? 1)}
                cy={(y ?? 0) - 6 * (k ?? 1)}
                rx={14 * (k ?? 1)}
                ry={9 * (k ?? 1)}
              />
            </g>
          ))}
        </g>
      )}
      <path
        d={`M-1400 ${HORIZON} Q-900 ${HORIZON - 40} -500 ${HORIZON - 14} T0 ${HORIZON - 22} T420 ${HORIZON - 12} T900 ${HORIZON - 30} T1500 ${HORIZON} V600 H-1400 Z`}
        fill={t.far}
      />
      {houses.map((h) => (
        <g key={h.x}>
          <rect x={h.x} y={HORIZON + 6 - h.h} width={h.w} height={h.h} fill={t.house} />
          <path
            d={`M${h.x - 4} ${HORIZON + 6 - h.h} L${h.x + h.w / 2} ${HORIZON - 6 - h.h} L${h.x + h.w + 4} ${HORIZON + 6 - h.h} Z`}
            fill={t.roof}
          />
          <rect
            x={h.x + h.w / 2 - 3}
            y={HORIZON + 6 - h.h / 2}
            width="6"
            height={h.h / 2}
            fill={t.night ? '#ffd98a' : P.woodDark}
          />
        </g>
      ))}
      <path
        d={`M-1400 ${HORIZON + 16} Q-600 ${HORIZON - 6} 0 ${HORIZON + 10} T700 ${HORIZON + 6} T1500 ${HORIZON + 12} V600 H-1400 Z`}
        fill={t.near}
      />
      {trees.map((tree, i) => (
        <g key={tree.x}>
          <rect
            x={tree.x - 2.5}
            y={tree.y}
            width="5"
            height={tree.r}
            fill={t.night ? '#20263a' : P.woodDeep}
          />
          <circle cx={tree.x} cy={tree.y} r={tree.r} fill={canopy(i)} />
          <circle
            cx={tree.x - tree.r * 0.35}
            cy={tree.y - tree.r * 0.3}
            r={tree.r * 0.45}
            fill="#fff"
            opacity=".15"
          />
        </g>
      ))}
      {season === 'hiver' && (
        <g fill="#fff" className="home-snow">
          {Array.from({ length: 30 }, (_, i) => (
            <circle key={i} cx={-400 + ((i * 53) % 1240)} cy={-60 + ((i * 37) % 260)} r="2" />
          ))}
        </g>
      )}
    </g>
  );
}
