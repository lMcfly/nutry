import { describe, expect, it } from 'vitest';
import {
  IcsError,
  parseIcs,
  propOf,
  unescapeIcsText,
  unfoldIcs,
  validateNutryCalendar,
} from '../testing/ics';
import {
  ICS_MAX_LINE_OCTETS,
  buildIcs,
  escapeIcsText,
  foldIcsLine,
  icsLocalDateTime,
  icsTrigger,
  icsUid,
  icsUtcDateTime,
  utf8Length,
} from './index';
import type { ReminderEvent } from './index';

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('valeur attendue');
  return value;
}

const NOW = new Date(Date.UTC(2026, 11, 9, 7, 5, 3));

const event = (over: Partial<ReminderEvent> = {}): ReminderEvent => ({
  id: 'seance:2026-12-09:d2',
  kind: 'session',
  date: '2026-12-09',
  time: '18:30',
  durationMinutes: 45,
  title: 'Séance Nutry : Haut du corps',
  text: 'Séance prévue aujourd’hui : Haut du corps. À ton rythme, quand ça te va.',
  alarmMinutes: 30,
  tab: 'sport',
  ...over,
});

describe('échappement', () => {
  it('échappe antislash, point-virgule, virgule et sauts de ligne', () => {
    expect(escapeIcsText('a\\b;c,d\ne\r\nf\rg')).toBe('a\\\\b\\;c\\,d\\ne\\nf\\ng');
  });

  it('se relit à l’identique', () => {
    const raw = 'Courses; pain, lait\\eau\nligne 2 — « œuf » 🥚';
    expect(unescapeIcsText(escapeIcsText(raw))).toBe(raw);
  });
});

describe('pliage à 75 octets', () => {
  it('laisse intacte une ligne courte', () => {
    expect(foldIcsLine('SUMMARY:court')).toBe('SUMMARY:court');
    expect(foldIcsLine('a'.repeat(75))).toBe('a'.repeat(75));
  });

  it('plie une ligne ASCII longue, continuations comprises dans les 75 octets', () => {
    const folded = foldIcsLine(`DESCRIPTION:${'x'.repeat(300)}`);
    const lines = folded.split('\r\n');
    expect(lines.length).toBeGreaterThan(4);
    for (const line of lines) expect(utf8Length(line)).toBeLessThanOrEqual(ICS_MAX_LINE_OCTETS);
    expect(lines.slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(unfoldIcs(`${folded}\r\n`)).toEqual([`DESCRIPTION:${'x'.repeat(300)}`]);
  });

  it('ne coupe jamais un caractère multi-octets (accents, emoji)', () => {
    for (const filler of ['é', '—', '🥚', 'œ']) {
      const raw = `DESCRIPTION:${filler.repeat(120)}`;
      const folded = foldIcsLine(raw);
      for (const line of folded.split('\r\n')) {
        expect(utf8Length(line)).toBeLessThanOrEqual(ICS_MAX_LINE_OCTETS);
      }
      expect(unfoldIcs(`${folded}\r\n`)).toEqual([raw]);
    }
  });

  it('compte bien les octets', () => {
    expect(utf8Length('aé—🥚')).toBe(1 + 2 + 3 + 4);
  });
});

describe('dates et UID', () => {
  it('formate les heures flottantes et passe minuit', () => {
    expect(icsLocalDateTime('2026-12-09', '18:30')).toBe('20261209T183000');
    expect(icsLocalDateTime('2026-12-09', '18:30', 45)).toBe('20261209T191500');
    expect(icsLocalDateTime('2026-12-31', '23:50', 30)).toBe('20270101T002000');
    expect(icsLocalDateTime('2026-12-09', '00:00', 1440)).toBe('20261210T000000');
  });

  it('formate DTSTAMP en UTC', () => {
    expect(icsUtcDateTime(NOW)).toBe('20261209T070503Z');
    expect(icsUtcDateTime(new Date(Date.UTC(2027, 0, 2, 3, 4, 5)))).toBe('20270102T030405Z');
  });

  it('fabrique des UID stables et sûrs', () => {
    expect(icsUid('seance:2026-12-09:d2')).toBe('seance-2026-12-09-d2@nutry.local');
    expect(icsUid('a b/c;d')).toBe('a-b-c-d@nutry.local');
    expect(icsUid('x')).toBe(icsUid('x'));
  });

  it('formate les déclencheurs d’alarme', () => {
    expect(icsTrigger(30)).toBe('-PT30M');
    expect(icsTrigger(0)).toBe('PT0S');
  });
});

describe('buildIcs', () => {
  const events: readonly ReminderEvent[] = [
    event(),
    event({
      id: 'preparation:2026-12-09:3-dejeuner',
      kind: 'meal-prep',
      time: '19:00',
      durationMinutes: 15,
      title: 'Nutry : à préparer pour demain',
      text: 'Pense à faire tremper : pois chiches secs, lentilles ; « Curry » est au menu demain midi.\nÀ ton rythme.',
      alarmMinutes: 0,
      tab: 'semaine',
    }),
    event({
      id: 'courses:2026-12-12',
      kind: 'shopping',
      date: '2026-12-12',
      time: '23:45',
      durationMinutes: 60,
      title: 'Nutry : les courses',
      text: 'Courses',
      alarmMinutes: 0,
      tab: 'semaine',
    }),
  ];

  it('produit un calendrier valide, terminé par CRLF', () => {
    const text = buildIcs(events, NOW);
    expect(text.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(text.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(text.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    expect(validateNutryCalendar(text)).toHaveLength(3);
  });

  it('porte les propriétés attendues pour chaque événement', () => {
    const calendar = validateNutryCalendar(buildIcs(events, NOW));
    const [session, prep, shopping] = calendar as [
      (typeof calendar)[number],
      (typeof calendar)[number],
      (typeof calendar)[number],
    ];
    expect(propOf(session, 'UID')?.value).toBe('seance-2026-12-09-d2@nutry.local');
    expect(propOf(session, 'DTSTAMP')?.value).toBe('20261209T070503Z');
    expect(propOf(session, 'DTSTART')?.value).toBe('20261209T183000');
    expect(propOf(session, 'DTEND')?.value).toBe('20261209T191500');
    expect(propOf(session, 'TRANSP')?.value).toBe('OPAQUE');
    expect(propOf(must(session.children[0]), 'TRIGGER')?.value).toBe('-PT30M');
    expect(propOf(must(prep.children[0]), 'TRIGGER')?.value).toBe('PT0S');
    expect(propOf(prep, 'TRANSP')?.value).toBe('TRANSPARENT');
    // Fin après minuit : la date de fin passe au lendemain.
    expect(propOf(shopping, 'DTEND')?.value).toBe('20261213T004500');
  });

  it('les textes ressortent identiques après échappement, pliage et dépliage', () => {
    const [, prep] = validateNutryCalendar(buildIcs(events, NOW));
    expect(unescapeIcsText(propOf(must(prep), 'DESCRIPTION')?.value ?? '')).toBe(events[1]?.text);
    expect(unescapeIcsText(propOf(must(prep), 'SUMMARY')?.value ?? '')).toBe(events[1]?.title);
  });

  it('aucune ligne ne dépasse 75 octets', () => {
    const text = buildIcs([event({ text: 'é'.repeat(400), title: '🥚'.repeat(60) })], NOW);
    for (const line of text.split('\r\n')) {
      expect(utf8Length(line)).toBeLessThanOrEqual(75);
    }
    expect(() => validateNutryCalendar(text)).not.toThrow();
  });

  it('est déterministe : mêmes rappels, mêmes UID, même fichier', () => {
    expect(buildIcs(events, NOW)).toBe(buildIcs(events, NOW));
  });

  it('un calendrier sans rappel reste valide', () => {
    expect(validateNutryCalendar(buildIcs([], NOW))).toEqual([]);
  });
});

describe('analyseur maison', () => {
  const wrap = (body: string) =>
    `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//x//y//FR\r\n${body}END:VCALENDAR\r\n`;
  const vevent = (extra = '') =>
    `BEGIN:VEVENT\r\nUID:a@x\r\nDTSTAMP:20261209T070503Z\r\nDTSTART:20261209T183000\r\nDTEND:20261209T190000\r\nSUMMARY:ok\r\n${extra}END:VEVENT\r\n`;

  it('accepte un fichier correct', () => {
    expect(() => validateNutryCalendar(wrap(vevent()))).not.toThrow();
  });

  it.each([
    ['sans CRLF final', 'BEGIN:VCALENDAR\r\nEND:VCALENDAR'],
    ['fin de ligne isolée', 'BEGIN:VCALENDAR\nEND:VCALENDAR\r\n'],
    ['composant non refermé', 'BEGIN:VCALENDAR\r\n'],
    ['END sans BEGIN', 'END:VCALENDAR\r\n'],
    ['propriété hors composant', 'VERSION:2.0\r\n'],
    ['contenu après la fin', 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\nBEGIN:VEVENT\r\nEND:VEVENT\r\n'],
    ['ligne invalide', 'BEGIN:VCALENDAR\r\nn’importe quoi\r\nEND:VCALENDAR\r\n'],
    ['ligne trop longue', `BEGIN:VCALENDAR\r\nX:${'a'.repeat(80)}\r\nEND:VCALENDAR\r\n`],
    ['suite sans ligne', ' abc\r\n'],
    ['mauvais END', 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nEND:VCALENDAR\r\n'],
    ['calendrier vide', '\r\n'],
  ])('refuse : %s', (_name, text) => {
    expect(() => parseIcs(text)).toThrow(IcsError);
  });

  it('refuse un calendrier de structure incorrecte', () => {
    const bad = [
      'BEGIN:VEVENT\r\nEND:VEVENT\r\n',
      'BEGIN:VCALENDAR\r\nVERSION:1.0\r\nPRODID:x\r\nEND:VCALENDAR\r\n',
      'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nEND:VCALENDAR\r\n',
      wrap('BEGIN:VTODO\r\nEND:VTODO\r\n'),
      wrap('BEGIN:VEVENT\r\nUID:a\r\nEND:VEVENT\r\n'),
      wrap(vevent() + vevent()),
      wrap(vevent().replace('20261209T070503Z', '20261209T070503')),
      wrap(vevent().replace('DTSTART:20261209T183000', 'DTSTART:20261209T183000Z')),
      wrap(vevent().replace('DTEND:20261209T190000', 'DTEND:20261209T180000')),
      wrap(vevent().replace('SUMMARY:ok', 'SUMMARY:a,b')),
      wrap(vevent('BEGIN:VTODO\r\nEND:VTODO\r\n')),
      wrap(vevent('BEGIN:VALARM\r\nACTION:AUDIO\r\nEND:VALARM\r\n')),
      wrap(vevent('BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:-PT5M\r\nEND:VALARM\r\n')),
      wrap(
        vevent('BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:x\r\nTRIGGER:soon\r\nEND:VALARM\r\n'),
      ),
    ];
    for (const text of bad) expect(() => validateNutryCalendar(text)).toThrow(IcsError);
  });

  it('lit les paramètres de propriété et refuse les échappements invalides', () => {
    const calendar = parseIcs(wrap('X-TEST;VALUE=TEXT;LANG=fr:salut\r\n'));
    expect(propOf(calendar, 'X-TEST')).toMatchObject({
      params: { VALUE: 'TEXT', LANG: 'fr' },
      value: 'salut',
    });
    expect(() => unescapeIcsText('a\\qb')).toThrow(IcsError);
    expect(() => unescapeIcsText('a;b')).toThrow(IcsError);
    expect(unescapeIcsText('a\\Nb')).toBe('a\nb');
  });
});
