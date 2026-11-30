import type { DayPeriod } from '@domain/home';
import type { Season } from '@domain/season';
import { P } from './palette';

/** Couleurs du paysage selon la saison et le moment. */
function tones(season: Season, period: DayPeriod) {
  const night = period === 'nuit';
  const evening = period === 'soir';
  return {
    night,
    sky: night ? '#2f3a5e' : evening ? '#f6c39f' : season === 'hiver' ? '#dcebf3' : '#c4e3f2',
    skyLow: night ? '#46507a' : evening ? '#f9dcc0' : season === 'hiver' ? '#eef5f8' : '#e3f2f6',
    far: night
      ? '#3d4868'
      : season === 'hiver'
        ? '#d9e3ea'
        : season === 'automne'
          ? '#d8bf8c'
          : '#b7d6a7',
    near: night
      ? '#33405a'
      : season === 'hiver'
        ? '#eef3f6'
        : season === 'automne'
          ? '#c4a86c'
          : '#93c27b',
    canopy: night
      ? '#2c3a50'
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

/**
 * Paysage du balcon (400 × 300) : ciel, soleil ou lune, collines, petites maisons et arbres
 * aux couleurs de la saison.
 */
export function BalconyLandscape({
  season,
  period,
}: {
  readonly season: Season;
  readonly period: DayPeriod;
}) {
  const t = tones(season, period);
  const canopy = (i: number) =>
    Array.isArray(t.canopy) ? (t.canopy[i % t.canopy.length] ?? P.leaf) : t.canopy;
  const trees = [
    { x: 40, y: 228, r: 26 },
    { x: 92, y: 236, r: 18 },
    { x: 300, y: 232, r: 22 },
    { x: 352, y: 224, r: 28 },
  ];
  const houses = [
    { x: 150, w: 34, h: 26 },
    { x: 196, w: 26, h: 20 },
    { x: 232, w: 32, h: 30 },
  ];
  return (
    <g>
      <defs>
        <linearGradient id={`sky-${season}-${period}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.sky} />
          <stop offset="1" stopColor={t.skyLow} />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="400" height="310" fill={`url(#sky-${season}-${period})`} />
      {t.night ? (
        <g>
          <circle cx="300" cy="96" r="20" fill="#f7eec8" />
          <circle cx="309" cy="90" r="18" fill={t.sky} />
          {[
            [60, 70],
            [120, 110],
            [180, 60],
            [230, 120],
            [350, 140],
            [90, 150],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.8" fill="#fff" />
          ))}
        </g>
      ) : (
        <g>
          <circle cx="310" cy="100" r="24" fill={period === 'soir' ? '#f58a5b' : '#ffe08a'} />
          <circle
            cx="310"
            cy="100"
            r="34"
            fill={period === 'soir' ? '#f58a5b' : '#ffe08a'}
            opacity=".25"
          />
          {[
            [90, 90, 1],
            [200, 70, 0.8],
            [140, 130, 0.6],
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
      <path d="M0 214 Q80 176 170 200 T340 188 T400 196 V310 H0 Z" fill={t.far} />
      {houses.map((h) => (
        <g key={h.x}>
          <rect x={h.x} y={232 - h.h} width={h.w} height={h.h} fill={t.house} />
          <path
            d={`M${h.x - 4} ${232 - h.h} L${h.x + h.w / 2} ${232 - h.h - 14} L${h.x + h.w + 4} ${232 - h.h} Z`}
            fill={t.roof}
          />
          <rect
            x={h.x + h.w / 2 - 4}
            y={232 - h.h / 2}
            width="8"
            height={h.h / 2}
            fill={t.night ? '#ffd98a' : P.woodDark}
          />
        </g>
      ))}
      <path d="M0 246 Q120 222 220 238 T400 232 V310 H0 Z" fill={t.near} />
      {trees.map((tree, i) => (
        <g key={tree.x}>
          <rect
            x={tree.x - 2.5}
            y={tree.y}
            width="5"
            height={tree.r * 1.1}
            fill={t.night ? '#2a2f3a' : P.woodDeep}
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
          {Array.from({ length: 18 }, (_, i) => (
            <circle key={i} cx={(i * 53) % 400} cy={(i * 37) % 200} r="2" />
          ))}
        </g>
      )}
      {season === 'printemps' && !t.night && (
        <g fill="#f7b6c8">
          {[
            [70, 160],
            [250, 140],
            [330, 170],
          ].map(([x, y]) => (
            <ellipse
              key={`${x}`}
              cx={x}
              cy={y}
              rx="3"
              ry="1.8"
              transform={`rotate(30 ${x} ${y})`}
            />
          ))}
        </g>
      )}
    </g>
  );
}
