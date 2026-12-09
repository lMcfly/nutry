import { addDays } from '../shared';
import type { IsoDate } from '../shared';
import { clockMinutes } from './build';
import { REMINDER_TEXTS } from './reminders.constants';
import type { ReminderEvent } from './reminders.types';

/**
 * Export iCalendar (RFC 5545), fonction pure : texte du fichier .ics.
 *
 * Choix (ADR 0017) :
 * - heures « flottantes » (sans fuseau, sans `Z`) : l'événement est à 18:30 là où se trouve
 *   l'appareil, ce qu'on veut pour un rappel de vie quotidienne ; pas de VTIMEZONE à
 *   maintenir (et pas d'erreur de règle d'heure d'été) ;
 * - UID stables (`<id>@nutry.local`) : réimporter le fichier met à jour les rappels déjà
 *   présents au lieu de les dupliquer ;
 * - DTSTAMP en UTC, passé par l'appelant (le cœur ne lit pas l'horloge) ;
 * - lignes terminées par CRLF, pliées à 75 octets UTF-8 sans couper un caractère.
 */

export const ICS_MIME_TYPE = 'text/calendar';
export const ICS_FILE_NAME = 'nutry-rappels.ics';
export const ICS_PRODUCT_ID = '-//Nutry//Rappels//FR';
export const ICS_UID_DOMAIN = 'nutry.local';
export const ICS_MAX_LINE_OCTETS = 75;

const CRLF = '\r\n';

/** Échappe un texte (TEXT, RFC 5545 §3.3.11) : `\`, `;`, `,` et sauts de ligne. */
export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

/** Taille UTF-8 d'un point de code, en octets. */
function utf8Size(codePoint: number): number {
  if (codePoint < 0x80) return 1;
  if (codePoint < 0x800) return 2;
  if (codePoint < 0x10000) return 3;
  return 4;
}

/** Longueur UTF-8 d'un texte, en octets. */
export function utf8Length(text: string): number {
  let total = 0;
  for (const char of text) total += utf8Size(char.codePointAt(0) ?? 0);
  return total;
}

/**
 * Plie une ligne à 75 octets (RFC 5545 §3.1) : chaque suite commence par une espace, comptée
 * dans les 75 octets. On ne coupe jamais au milieu d'un caractère.
 */
export function foldIcsLine(line: string): string {
  if (utf8Length(line) <= ICS_MAX_LINE_OCTETS) return line;
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const charSize = utf8Size(char.codePointAt(0) ?? 0);
    if (size + charSize > ICS_MAX_LINE_OCTETS) {
      parts.push(current);
      current = ' ';
      size = 1;
    }
    current += char;
    size += charSize;
  }
  parts.push(current);
  return parts.join(CRLF);
}

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

/** `AAAA-MM-JJ` + `HH:MM` → `AAAAMMJJTHHMMSS` (heure flottante), minutes ajoutées comprises. */
export function icsLocalDateTime(date: IsoDate, time: string, plusMinutes = 0): string {
  const total = clockMinutes(time) + plusMinutes;
  const dayShift = Math.floor(total / 1440);
  const minutes = total - dayShift * 1440;
  const day = addDays(date, dayShift).replace(/-/g, '');
  return `${day}T${pad(Math.floor(minutes / 60))}${pad(minutes % 60)}00`;
}

/** Instant → `AAAAMMJJTHHMMSSZ` (UTC), pour DTSTAMP. */
export function icsUtcDateTime(instant: Date): string {
  return (
    `${pad(instant.getUTCFullYear(), 4)}${pad(instant.getUTCMonth() + 1)}${pad(instant.getUTCDate())}` +
    `T${pad(instant.getUTCHours())}${pad(instant.getUTCMinutes())}${pad(instant.getUTCSeconds())}Z`
  );
}

/** UID stable : l'identifiant du rappel, réduit aux caractères sûrs. */
export const icsUid = (id: string): string =>
  `${id.replace(/[^A-Za-z0-9._-]+/g, '-')}@${ICS_UID_DOMAIN}`;

/** Déclencheur d'alarme relatif à l'heure de début (`-PT30M`, ou `PT0S` : à l'heure). */
export const icsTrigger = (minutesBefore: number): string =>
  minutesBefore > 0 ? `-PT${Math.round(minutesBefore)}M` : 'PT0S';

function eventLines(event: ReminderEvent, stamp: string): string[] {
  return [
    'BEGIN:VEVENT',
    `UID:${icsUid(event.id)}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${icsLocalDateTime(event.date, event.time)}`,
    `DTEND:${icsLocalDateTime(event.date, event.time, event.durationMinutes)}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `DESCRIPTION:${escapeIcsText(event.text)}`,
    'CATEGORIES:Nutry',
    // Un rappel ne « bloque » pas l'agenda (sauf une séance, qui occupe vraiment le créneau).
    `TRANSP:${event.kind === 'session' ? 'OPAQUE' : 'TRANSPARENT'}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeIcsText(event.title)}`,
    `TRIGGER:${icsTrigger(event.alarmMinutes)}`,
    'END:VALARM',
    'END:VEVENT',
  ];
}

/** Fichier iCalendar des rappels (texte, lignes CRLF, replié à 75 octets). */
export function buildIcs(events: readonly ReminderEvent[], now: Date): string {
  const stamp = icsUtcDateTime(now);
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:${ICS_PRODUCT_ID}`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(REMINDER_TEXTS.calendarName)}`,
    ...events.flatMap((event) => eventLines(event, stamp)),
    'END:VCALENDAR',
  ];
  return lines.map(foldIcsLine).join(CRLF) + CRLF;
}
