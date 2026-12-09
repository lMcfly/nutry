import { normalizeText } from '../shared';

/*
 * Mode cuisine : lecture des étapes en texte libre. Fonctions pures, sans horloge : on y repère
 * les durées (pour proposer un minuteur) et les ingrédients cités (pour les mettre en évidence).
 * Les libellés français sont des constantes ou des fonctions pures (ADR 0010).
 */

/** Une durée repérée dans le texte d'une étape. */
export interface DetectedDuration {
  /** Position (indice de caractère) du début dans le texte, fin exclue. */
  readonly start: number;
  readonly end: number;
  /** Texte tel qu'écrit dans l'étape (« 2 à 3 minutes »). */
  readonly text: string;
  /** Durée du minuteur, en secondes : la borne haute d'une plage. */
  readonly seconds: number;
  /** Borne basse d'une plage (« 2 à 3 minutes » → 120), absente pour une durée simple. */
  readonly lowSeconds?: number;
  /** Libellé court à afficher : « 10 min », « 1 h 30 », « 2 à 3 min ». */
  readonly label: string;
}

/** Durée maximale prise pour un minuteur de cuisine (au-delà, c'est une erreur de lecture). */
export const MAX_TIMER_SECONDS = 24 * 3600;

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;
const NOT_LETTER_AFTER = String.raw`(?![\p{L}\p{N}])`;
const NOT_LETTER_BEFORE = String.raw`(?<![\p{L}\p{N}.,])`;
const HOUR = String.raw`(?:heures?|h)`;
const MINUTE = String.raw`(?:minutes?|min)`;
const SECOND = String.raw`(?:secondes?|sec|s)`;
const RANGE_SEP = String.raw`\s*(?:à|a|-|–|—)\s*`;

/** « 1 h 30 », « 1h30 », « 1 heure 30 minutes », « 1 heure et demie », « 1 heure ». */
const HOURS = new RegExp(
  `${NOT_LETTER_BEFORE}${NUMBER}\\s*${HOUR}(?:\\s*(?:et\\s+(demie)|(\\d{1,2})\\s*(?:${MINUTE})?))?${NOT_LETTER_AFTER}`,
  'giu',
);
/** « 2 à 3 minutes », « 20-30 s », « 1 à 2 h ». */
const RANGE = new RegExp(
  `${NOT_LETTER_BEFORE}${NUMBER}${RANGE_SEP}${NUMBER}\\s*(${HOUR}|${MINUTE}|${SECOND})${NOT_LETTER_AFTER}`,
  'giu',
);
/** « 10 minutes », « 3 min », « 45 s ». */
const SINGLE = new RegExp(
  `${NOT_LETTER_BEFORE}${NUMBER}\\s*(${MINUTE}|${SECOND})${NOT_LETTER_AFTER}`,
  'giu',
);

function toNumber(raw: string): number {
  return Number(raw.replace(',', '.'));
}

function unitSeconds(unit: string): number {
  const u = unit.toLowerCase();
  if (u.startsWith('h')) return 3600;
  if (u.startsWith('m')) return 60;
  return 1;
}

/** « 10 min », « 1 h 30 », « 45 s », « 1 min 30 s » : durée lisible, d'un coup d'œil. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${h} h`;
  if (m > 0) return s > 0 ? `${m} min ${s} s` : `${m} min`;
  return `${s} s`;
}

function rangeLabel(low: number, high: number): string {
  for (const [size, unit] of [
    [3600, 'h'],
    [60, 'min'],
    [1, 's'],
  ] as const) {
    if (high >= size && high % size === 0 && low % size === 0) {
      return `${low / size} à ${high / size} ${unit}`;
    }
  }
  return `${formatDuration(low)} à ${formatDuration(high)}`;
}

/**
 * Durées d'un texte d'étape, dans l'ordre de lecture et sans chevauchement.
 * « 10 minutes », « 3 min », « 1 h 30 », « 45 s » ; pour « 2 à 3 minutes », le minuteur prend
 * la borne haute (3 min) et la plage reste affichée. Une quantité (« 3 œufs », « 2 sachets »,
 * « 180 °C ») n'est jamais prise pour une durée : l'unité doit suivre le nombre et finir le mot.
 */
export function detectDurations(text: string): readonly DetectedDuration[] {
  const found: DetectedDuration[] = [];
  const free = (start: number, end: number) => !found.some((d) => start < d.end && end > d.start);
  const add = (match: RegExpExecArray, seconds: number, low?: number) => {
    const start = match.index;
    const end = start + match[0].length;
    if (seconds <= 0 || seconds > MAX_TIMER_SECONDS || !free(start, end)) return;
    found.push({
      start,
      end,
      text: match[0],
      seconds,
      ...(low !== undefined && low > 0 && low < seconds ? { lowSeconds: low } : {}),
      label:
        low !== undefined && low > 0 && low < seconds
          ? rangeLabel(low, seconds)
          : formatDuration(seconds),
    });
  };

  for (const m of text.matchAll(RANGE)) {
    const size = unitSeconds(m[3] ?? '');
    const low = Math.round(toNumber(m[1] ?? '0') * size);
    const high = Math.round(toNumber(m[2] ?? '0') * size);
    if (low < high) add(m, high, low);
  }
  for (const m of text.matchAll(HOURS)) {
    const hours = toNumber(m[1] ?? '0');
    const minutes = m[2] === undefined ? (m[3] === undefined ? 0 : Number(m[3])) : 30;
    if (minutes < 60) add(m, Math.round(hours * 3600 + minutes * 60));
  }
  for (const m of text.matchAll(SINGLE)) {
    add(m, Math.round(toNumber(m[1] ?? '0') * unitSeconds(m[2] ?? '')));
  }
  return found.sort((a, b) => a.start - b.start);
}

/* ---------------------------------------------------------------------------------------- */

/** Morceau d'une étape : texte brut, durée (bouton de minuteur) ou ingrédient cité. */
export type StepSegment =
  | { readonly kind: 'text'; readonly text: string }
  | { readonly kind: 'duration'; readonly text: string; readonly duration: DetectedDuration }
  | { readonly kind: 'ingredient'; readonly text: string; readonly ingredientIndex: number };

/** Mots vides : jamais seuls, jamais en bord d'une expression d'ingrédient. */
const STOP_WORDS: ReadonlySet<string> = new Set([
  'de',
  'du',
  'des',
  'd',
  'la',
  'le',
  'les',
  'l',
  'un',
  'une',
  'et',
  'au',
  'aux',
  'en',
  'a',
  'sec',
  'seche',
  'frais',
  'fraiche',
  'fraiches',
  'cuit',
  'cuits',
  'cuite',
  'cuites',
  'nature',
  'entier',
  'entiere',
  'petit',
  'petite',
  'gros',
  'grosse',
]);

/** Une expression plus courte que le nom complet doit être assez longue pour être précise. */
const MIN_SHORT_LETTERS = 4;

interface Word {
  readonly norm: string;
  readonly start: number;
  readonly end: number;
}

function stem(word: string): string {
  return word.length > 3 && /[sx]$/.test(word) ? word.slice(0, -1) : word;
}

function wordsOf(text: string): readonly Word[] {
  const words: Word[] = [];
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const norm = stem(normalizeText(m[0]));
    if (norm !== '') words.push({ norm, start: m.index, end: m.index + m[0].length });
  }
  return words;
}

/** Expressions cherchées pour un ingrédient : son nom entier, puis ses préfixes significatifs. */
function phrasesOf(name: string): readonly (readonly string[])[] {
  const tokens = wordsOf(name).map((w) => w.norm);
  const phrases: string[][] = [];
  for (let length = tokens.length; length >= 1; length -= 1) {
    const phrase = tokens.slice(0, length);
    const first = phrase[0];
    const last = phrase.at(-1);
    if (first === undefined || last === undefined) continue;
    if (STOP_WORDS.has(first) || STOP_WORDS.has(last)) continue;
    const letters = phrase.join('').length;
    if (length < tokens.length && letters < MIN_SHORT_LETTERS) continue;
    phrases.push(phrase);
  }
  return phrases;
}

interface Mention {
  readonly start: number;
  readonly end: number;
  readonly ingredientIndex: number;
  readonly length: number;
}

function mentionsOf(text: string, names: readonly string[]): readonly Mention[] {
  const words = wordsOf(text);
  const mentions: Mention[] = [];
  names.forEach((name, ingredientIndex) => {
    for (const phrase of phrasesOf(name)) {
      for (let i = 0; i + phrase.length <= words.length; i += 1) {
        if (!phrase.every((token, k) => words[i + k]?.norm === token)) continue;
        const first = words[i];
        const last = words[i + phrase.length - 1];
        if (first && last) {
          mentions.push({
            start: first.start,
            end: last.end,
            ingredientIndex,
            length: phrase.length,
          });
        }
      }
    }
  });
  return mentions;
}

/**
 * Découpe une étape en texte, durées et ingrédients cités (d'après les noms de la liste
 * d'ingrédients de la recette ; `ingredientIndex` est l'indice dans cette liste). La plus longue
 * expression gagne ; une durée l'emporte sur un ingrédient qui la chevaucherait.
 */
export function stepSegments(
  text: string,
  ingredientNames: readonly string[],
): readonly StepSegment[] {
  const spans: { start: number; end: number; segment: StepSegment }[] = [];
  const free = (start: number, end: number) => !spans.some((s) => start < s.end && end > s.start);

  for (const duration of detectDurations(text)) {
    spans.push({
      start: duration.start,
      end: duration.end,
      segment: { kind: 'duration', text: duration.text, duration },
    });
  }
  const mentions = [...mentionsOf(text, ingredientNames)].sort(
    (a, b) => b.length - a.length || a.start - b.start,
  );
  for (const mention of mentions) {
    if (!free(mention.start, mention.end)) continue;
    spans.push({
      start: mention.start,
      end: mention.end,
      segment: {
        kind: 'ingredient',
        text: text.slice(mention.start, mention.end),
        ingredientIndex: mention.ingredientIndex,
      },
    });
  }

  spans.sort((a, b) => a.start - b.start);
  const segments: StepSegment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.start > cursor) segments.push({ kind: 'text', text: text.slice(cursor, span.start) });
    segments.push(span.segment);
    cursor = span.end;
  }
  if (cursor < text.length) segments.push({ kind: 'text', text: text.slice(cursor) });
  return segments;
}

/** Textes du mode cuisine (ADR 0010). */
export const COOKING_TEXTS = {
  start: 'Cuisiner',
  ready: 'C’est prêt !',
  finished: 'Bon appétit !',
  ratePrompt: 'Alors, ce plat ?',
} as const;
