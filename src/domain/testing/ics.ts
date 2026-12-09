/**
 * Analyseur iCalendar minimal (RFC 5545) pour valider les fichiers produits par Nutry dans
 * les tests : jamais utilisé en production. Il refuse ce que le format interdit (longueur de
 * ligne, fins de ligne, imbrication, propriétés obligatoires, échappements) au lieu de le
 * tolérer, et sait relire les textes pour comparer le contenu.
 */

export interface IcsProperty {
  readonly name: string;
  readonly params: Readonly<Record<string, string>>;
  /** Valeur brute (encore échappée). */
  readonly value: string;
}

export interface IcsComponent {
  readonly name: string;
  readonly props: readonly IcsProperty[];
  readonly children: readonly IcsComponent[];
}

export class IcsError extends Error {}

const textOf = (code: number): number =>
  code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
const octets = (line: string): number =>
  Array.from(line).reduce((sum, char) => sum + textOf(char.codePointAt(0) ?? 0), 0);

/** Texte TEXT relu : `\n`, `\,`, `\;`, `\\` ; tout autre échappement est une erreur. */
export function unescapeIcsText(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const char = value.charAt(i);
    if (char === '\\') {
      const next = value.charAt(i + 1);
      if (next === 'n' || next === 'N') out += '\n';
      else if (next === ',' || next === ';' || next === '\\') out += next;
      else throw new IcsError(`Échappement invalide : \\${next}`);
      i += 1;
    } else if (char === ',' || char === ';') {
      throw new IcsError(`« ${char} » non échappé dans un texte : ${value}`);
    } else {
      out += char;
    }
  }
  return out;
}

const CONTENT_LINE = /^([A-Za-z0-9-]+)((?:;[A-Za-z0-9-]+=[^:;]+)*):(.*)$/;

function parseLine(line: string): IcsProperty {
  const match = CONTENT_LINE.exec(line);
  if (!match) throw new IcsError(`Ligne de contenu invalide : ${line}`);
  const params: Record<string, string> = {};
  for (const part of (match[2] ?? '').split(';').filter(Boolean)) {
    const [key = '', val = ''] = part.split('=');
    params[key.toUpperCase()] = val;
  }
  return { name: (match[1] ?? '').toUpperCase(), params, value: match[3] ?? '' };
}

/** Lignes logiques : contrôle des fins de ligne et de la longueur, puis dépliage. */
export function unfoldIcs(text: string): string[] {
  if (!text.endsWith('\r\n')) throw new IcsError('Le fichier doit finir par CRLF');
  const physical = text.slice(0, -2).split('\r\n');
  const logical: string[] = [];
  for (const line of physical) {
    if (line.includes('\n') || line.includes('\r')) throw new IcsError('Fin de ligne isolée');
    if (octets(line) > 75) throw new IcsError(`Ligne de plus de 75 octets : ${line}`);
    if (line.startsWith(' ') || line.startsWith('\t')) {
      if (logical.length === 0) throw new IcsError('Suite de ligne sans ligne');
      logical[logical.length - 1] = `${logical[logical.length - 1] ?? ''}${line.slice(1)}`;
    } else {
      logical.push(line);
    }
  }
  return logical;
}

/** Arbre des composants ; lève `IcsError` au moindre écart de syntaxe. */
export function parseIcs(text: string): IcsComponent {
  const stack: { name: string; props: IcsProperty[]; children: IcsComponent[] }[] = [];
  let root: IcsComponent | undefined;
  for (const line of unfoldIcs(text)) {
    const prop = parseLine(line);
    if (prop.name === 'BEGIN') {
      if (root) throw new IcsError('Contenu après la fin du calendrier');
      stack.push({ name: prop.value, props: [], children: [] });
    } else if (prop.name === 'END') {
      const top = stack.pop();
      if (top?.name !== prop.value)
        throw new IcsError(`END:${prop.value} sans BEGIN correspondant`);
      const done: IcsComponent = { name: top.name, props: top.props, children: top.children };
      const parent = stack[stack.length - 1];
      if (parent) parent.children.push(done);
      else root = done;
    } else {
      const top = stack[stack.length - 1];
      if (!top) throw new IcsError('Propriété hors composant');
      top.props.push(prop);
    }
  }
  if (stack.length > 0) throw new IcsError('Composant non refermé');
  if (!root) throw new IcsError('Calendrier vide');
  return root;
}

export const propOf = (component: IcsComponent, name: string): IcsProperty | undefined =>
  component.props.find((prop) => prop.name === name);

const FLOATING = /^\d{8}T\d{6}$/;
const UTC = /^\d{8}T\d{6}Z$/;

/** Valide la structure attendue d'un calendrier de rappels Nutry ; renvoie ses événements. */
export function validateNutryCalendar(text: string): readonly IcsComponent[] {
  const calendar = parseIcs(text);
  if (calendar.name !== 'VCALENDAR') throw new IcsError('Le composant racine doit être VCALENDAR');
  if (propOf(calendar, 'VERSION')?.value !== '2.0') throw new IcsError('VERSION:2.0 attendue');
  if (!propOf(calendar, 'PRODID')) throw new IcsError('PRODID manquant');
  const events = calendar.children;
  const uids = new Set<string>();
  for (const event of events) {
    if (event.name !== 'VEVENT') throw new IcsError(`Composant inattendu : ${event.name}`);
    for (const required of ['UID', 'DTSTAMP', 'DTSTART', 'DTEND', 'SUMMARY']) {
      if (!propOf(event, required)) throw new IcsError(`${required} manquant dans un VEVENT`);
    }
    const uid = propOf(event, 'UID')?.value ?? '';
    if (uids.has(uid)) throw new IcsError(`UID en double : ${uid}`);
    uids.add(uid);
    if (!UTC.test(propOf(event, 'DTSTAMP')?.value ?? ''))
      throw new IcsError('DTSTAMP doit être UTC');
    const start = propOf(event, 'DTSTART')?.value ?? '';
    const end = propOf(event, 'DTEND')?.value ?? '';
    if (!FLOATING.test(start) || !FLOATING.test(end)) {
      throw new IcsError(`Heures flottantes attendues : ${start} / ${end}`);
    }
    if (end <= start) throw new IcsError('DTEND doit suivre DTSTART');
    unescapeIcsText(propOf(event, 'SUMMARY')?.value ?? '');
    unescapeIcsText(propOf(event, 'DESCRIPTION')?.value ?? '');
    for (const alarm of event.children) {
      if (alarm.name !== 'VALARM') throw new IcsError(`Composant inattendu : ${alarm.name}`);
      if (propOf(alarm, 'ACTION')?.value !== 'DISPLAY')
        throw new IcsError('ACTION:DISPLAY attendue');
      if (!propOf(alarm, 'DESCRIPTION')) throw new IcsError('DESCRIPTION manquante dans VALARM');
      if (!/^-?PT\d+[MHS]$/.test(propOf(alarm, 'TRIGGER')?.value ?? '')) {
        throw new IcsError('TRIGGER invalide');
      }
    }
  }
  return events;
}
