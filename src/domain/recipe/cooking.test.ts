import { describe, expect, it } from 'vitest';
import { detectDurations, formatDuration, stepSegments } from './cooking';

const seconds = (text: string) => detectDurations(text).map((d) => d.seconds);

describe('detectDurations', () => {
  it.each([
    ['Laisse cuire 10 minutes.', [600]],
    ['Fais revenir 3 min.', [180]],
    ['Cuis 1 h 30 à feu doux.', [5400]],
    ['Cuis 1h30.', [5400]],
    ['Cuis 1 heure 30 minutes.', [5400]],
    ['Laisse reposer 1 heure.', [3600]],
    ['Laisse lever 2 heures.', [7200]],
    ['Compte 1 heure et demie.', [5400]],
    ['Saisis 45 s de chaque côté.', [45]],
    ['Saisis 30 secondes.', [30]],
    ['Laisse tomber 2 à 3 minutes.', [180]],
    ['Laisse tomber 2-3 minutes.', [180]],
    ['Laisse 1 minute.', [60]],
    ['Cuis 1,5 minute.', [90]],
    ['Cuis 8 minutes, puis 5 minutes.', [480, 300]],
  ])('%s', (text, expected) => {
    expect(seconds(text)).toEqual(expected);
  });

  it('prend la borne haute d’une plage et garde la plage affichée', () => {
    const [range] = detectDurations('Laisse tomber 2 à 3 minutes en remuant.');
    expect(range).toMatchObject({
      text: '2 à 3 minutes',
      seconds: 180,
      lowSeconds: 120,
      label: '2 à 3 min',
    });
    expect(detectDurations('Cuis 1 à 2 heures.')[0]?.label).toBe('1 à 2 h');
    expect(detectDurations('Saisis 20 à 30 secondes.')[0]?.label).toBe('20 à 30 s');
  });

  it('donne la position exacte de la durée dans le texte', () => {
    const text = 'Cuis 12 minutes dans l’eau.';
    const [d] = detectDurations(text);
    expect(text.slice(d?.start, d?.end)).toBe('12 minutes');
  });

  it.each([
    'Ajoute 3 œufs et mélange.',
    'Ajoute 2 sachets de levure.',
    'Prends 4 tomates et 2 oignons.',
    'Préchauffe le four à 180 °C.',
    'Verse 200 ml de lait et 100 g de farine.',
    'Coupe en tranches de 2 cm.',
    'Ajoute 1 cuillère à soupe d’huile.',
    'Pèse 250 g de pâtes.',
    'Prépare 2 hachés de bœuf.',
    'Ajoute 0 minute.',
  ])('aucun faux positif : %s', (text) => {
    expect(detectDurations(text)).toEqual([]);
  });
});

describe('formatDuration', () => {
  it.each([
    [600, '10 min'],
    [45, '45 s'],
    [5400, '1 h 30'],
    [3600, '1 h'],
    [90, '1 min 30 s'],
    [3660, '1 h 01'],
  ])('%i s → %s', (value, text) => {
    expect(formatDuration(value)).toBe(text);
  });
});

describe('stepSegments', () => {
  const names = [
    'pois chiches cuits',
    'épinards frais',
    'huile d’olive',
    'oignon',
    'ail',
    'quinoa',
  ];

  it('met en évidence les ingrédients cités et les durées, sans rien perdre du texte', () => {
    const text = 'Fais revenir l’oignon émincé et l’ail dans l’huile d’olive 3 minutes.';
    const segments = stepSegments(text, names);
    expect(segments.map((s) => s.text).join('')).toBe(text);
    const cited = segments.flatMap((s) =>
      s.kind === 'ingredient' ? [[s.text, s.ingredientIndex]] : [],
    );
    expect(cited).toEqual([
      ['oignon', 3],
      ['ail', 4],
      ['huile d’olive', 2],
    ]);
    expect(segments.filter((s) => s.kind === 'duration')).toHaveLength(1);
  });

  it('reconnaît un nom raccourci et le pluriel', () => {
    const segments = stepSegments('Ajoute les pois chiches égouttés puis les épinards.', names);
    expect(segments.filter((s) => s.kind === 'ingredient').map((s) => s.text)).toEqual([
      'pois chiches',
      'épinards',
    ]);
  });

  it('ne confond pas « ail » avec un mot qui le contient', () => {
    const segments = stepSegments('Garde le détail et le travail.', names);
    expect(segments.every((s) => s.kind === 'text')).toBe(true);
  });

  it('un texte sans rien à repérer reste d’un seul tenant', () => {
    expect(stepSegments('Sers chaud.', names)).toEqual([{ kind: 'text', text: 'Sers chaud.' }]);
  });
});
