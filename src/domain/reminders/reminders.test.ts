import { describe, expect, it } from 'vitest';
import { ing, makeRecipe } from '../testing/fixtures';
import type { PlannedMeal } from '../mealplan';
import {
  DEFAULT_REMINDER_SETTINGS,
  REMINDER_DAYS,
  REMINDER_TEXTS,
  buildReminders,
  clockMinutes,
  hasActiveReminder,
  isClockTime,
  isValidReminderPatch,
  mealPrepNeed,
  notificationGuidance,
  notifyFromMinutes,
  prepReminderText,
  remindersOn,
  resolveReminderSettings,
  sessionReminderText,
  upcomingReminders,
} from './index';
import type { ReminderSession, ReminderSettings } from './index';

const ALL_ON: ReminderSettings = {
  ...DEFAULT_REMINDER_SETTINGS,
  sessions: true,
  mealPrep: true,
  shopping: true,
};

const meal = (over: Partial<PlannedMeal> & Pick<PlannedMeal, 'id' | 'dayIndex'>): PlannedMeal => ({
  date: '2026-12-07',
  slot: 'diner',
  recipeId: 'r',
  isLeftover: false,
  relaxed: [],
  score: { total: 0, components: [], facts: {} as never },
  ...over,
});

const frozen = makeRecipe({
  id: 'omelette',
  name: 'Omelette aux épinards',
  ingredients: [ing('épinards surgelés', 300, 'g', 'surgeles')],
  steps: ['Fais décongeler les épinards et presse-les très fort.'],
});
const soak = makeRecipe({
  id: 'pois',
  name: 'Curry de pois chiches',
  ingredients: [ing('pois chiches secs', 250, 'g', 'epicerie')],
  steps: ['La veille, fais tremper les pois chiches secs dans un grand volume d’eau froide.'],
});

describe('mealPrepNeed', () => {
  it('repère la décongélation d’après l’étape et l’ingrédient surgelé', () => {
    expect(mealPrepNeed(frozen)).toEqual({ kind: 'thaw', ingredient: 'épinards surgelés' });
  });

  it('une décongélation sans ingrédient surgelé reste une décongélation', () => {
    const recipe = makeRecipe({ id: 'a', steps: ['Décongèle le poisson au frais.'] });
    expect(mealPrepNeed(recipe)).toEqual({ kind: 'thaw' });
  });

  it('des surgelés qui cuisent directement ne demandent rien', () => {
    const recipe = makeRecipe({
      id: 'b',
      ingredients: [ing('petits pois surgelés', 200, 'g', 'surgeles')],
      steps: ['Jette les petits pois surgelés dans la poêle.'],
    });
    expect(mealPrepNeed(recipe)).toBeUndefined();
  });

  it('repère le trempage de la veille, avec ingrédient sec si présent', () => {
    expect(mealPrepNeed(soak)).toEqual({ kind: 'soak', ingredient: 'pois chiches secs' });
    const noDry = makeRecipe({ id: 'c', steps: ['La veille, fais tremper le riz.'] });
    expect(mealPrepNeed(noDry)).toEqual({ kind: 'soak' });
  });

  it('repère la marinade et les autres préparations de la veille', () => {
    const marinate = makeRecipe({ id: 'd', steps: ['La veille, fais mariner le poulet.'] });
    expect(mealPrepNeed(marinate)).toEqual({ kind: 'marinate' });
    const chia = makeRecipe({ id: 'e', steps: ['La veille, mélange les graines de chia.'] });
    expect(mealPrepNeed(chia)).toEqual({ kind: 'overnight' });
  });

  it('une marinade de 30 minutes ne demande rien la veille', () => {
    const recipe = makeRecipe({ id: 'f', steps: ['Fais mariner le porc 30 minutes.'] });
    expect(mealPrepNeed(recipe)).toBeUndefined();
  });
});

describe('prepReminderText', () => {
  it('dit quand le plat est au menu, sans pression', () => {
    expect(prepReminderText({ kind: 'thaw', ingredient: 'poisson' }, 'Papillote', 'diner')).toBe(
      'Pense à sortir du congélateur : poisson. « Papillote » est au menu demain soir.',
    );
    expect(prepReminderText({ kind: 'thaw' }, 'Papillote', 'dejeuner')).toContain('demain midi');
    expect(prepReminderText({ kind: 'soak', ingredient: 'pois' }, 'Curry', 'dejeuner')).toContain(
      'tremper : pois',
    );
    expect(prepReminderText({ kind: 'soak' }, 'Curry', 'diner')).toContain('faire tremper');
    expect(prepReminderText({ kind: 'marinate' }, 'Poulet', 'petit-dejeuner')).toContain(
      'demain matin',
    );
    expect(prepReminderText({ kind: 'overnight' }, 'Chia', 'petit-dejeuner')).toContain(
      'se prépare la veille',
    );
  });

  it('aucun texte ne culpabilise ni ne parle de calories', () => {
    const texts = [
      sessionReminderText('Haut du corps'),
      REMINDER_TEXTS.shopping,
      REMINDER_TEXTS.nothingToExport,
      REMINDER_TEXTS.agendaAdvice,
      prepReminderText({ kind: 'thaw' }, 'x', 'diner'),
    ].join(' ');
    expect(texts).not.toMatch(/kcal|calorie|oubli|retard|raté|paresse|il faut absolument/i);
  });
});

describe('réglages', () => {
  it('par défaut, tout est désactivé', () => {
    expect(hasActiveReminder(DEFAULT_REMINDER_SETTINGS)).toBe(false);
    expect(hasActiveReminder({ ...DEFAULT_REMINDER_SETTINGS, shopping: true })).toBe(true);
  });

  it('complète ou corrige des réglages absents ou invalides', () => {
    expect(resolveReminderSettings(undefined)).toEqual(DEFAULT_REMINDER_SETTINGS);
    expect(
      resolveReminderSettings({
        sessions: true,
        sessionTime: '7:00',
        prepTime: '20:15',
        shoppingDay: 9,
        shoppingTime: 12,
        mealPrep: 'oui',
      }),
    ).toEqual({
      ...DEFAULT_REMINDER_SETTINGS,
      sessions: true,
      prepTime: '20:15',
    });
    expect(resolveReminderSettings({ shoppingDay: 2 }).shoppingDay).toBe(2);
  });

  it('valide les heures et les jours', () => {
    expect(isClockTime('00:00')).toBe(true);
    expect(isClockTime('23:59')).toBe(true);
    expect(isClockTime('24:00')).toBe(false);
    expect(isClockTime('9:30')).toBe(false);
    expect(isClockTime(930)).toBe(false);
    expect(isValidReminderPatch({ sessionTime: '08:00', shoppingDay: 6, sessions: true })).toBe(
      true,
    );
    expect(isValidReminderPatch({})).toBe(true);
    expect(isValidReminderPatch({ prepTime: '25:00' })).toBe(false);
    expect(isValidReminderPatch({ shoppingDay: 7 })).toBe(false);
    expect(isValidReminderPatch({ shoppingDay: 1.5 })).toBe(false);
    expect(isValidReminderPatch({ shopping: 'oui' })).toBe(false);
  });

  it('propose les sept jours', () => {
    expect(REMINDER_DAYS.map((d) => d.value)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('convertit les heures en minutes et calcule le début des notifications', () => {
    expect(clockMinutes('18:30')).toBe(1110);
    expect(notifyFromMinutes({ time: '18:30', alarmMinutes: 30 })).toBe(1080);
    expect(notifyFromMinutes({ time: '00:10', alarmMinutes: 30 })).toBe(0);
  });
});

describe('buildReminders', () => {
  const sessions: readonly ReminderSession[] = [
    { id: 'd0', date: '2026-12-07', title: 'Haut du corps', minutes: 40, done: false },
    { id: 'd2', date: '2026-12-09', title: 'Jambes', minutes: 5, done: true },
    { id: 'd4', date: '2026-12-11', title: 'Corps entier', minutes: 45.4, done: false },
  ];
  const meals = [
    {
      meal: meal({ id: '2-diner', dayIndex: 2, date: '2026-12-09', slot: 'diner' }),
      recipe: frozen,
    },
    {
      meal: meal({ id: '3-dejeuner', dayIndex: 3, date: '2026-12-10', slot: 'dejeuner' }),
      recipe: soak,
    },
    {
      meal: meal({
        id: '4-diner',
        dayIndex: 4,
        date: '2026-12-11',
        isLeftover: true,
        leftoverOf: '3-dejeuner',
      }),
      recipe: soak,
    },
    { meal: meal({ id: '5-diner', dayIndex: 5, date: '2026-12-12' }), recipe: undefined },
    {
      meal: meal({ id: '6-diner', dayIndex: 6, date: '2026-12-13' }),
      recipe: makeRecipe({ id: 'simple' }),
    },
  ];
  const input = { settings: ALL_ON, weekStart: '2026-12-07', sessions, meals };

  it('produit séances, préparations de la veille et courses, triés', () => {
    const events = buildReminders(input);
    expect(events.map((e) => [e.date, e.time, e.kind])).toEqual([
      ['2026-12-07', '18:30', 'session'],
      ['2026-12-08', '19:00', 'meal-prep'],
      ['2026-12-09', '19:00', 'meal-prep'],
      ['2026-12-11', '18:30', 'session'],
      ['2026-12-12', '10:00', 'shopping'],
    ]);
  });

  it('séance faite, restes, plat sans préparation : aucun rappel', () => {
    const ids = buildReminders(input).map((e) => e.id);
    expect(ids).not.toContain('seance:2026-12-09:d2');
    expect(ids.filter((id) => id.startsWith('preparation'))).toEqual([
      'preparation:2026-12-08:2-diner',
      'preparation:2026-12-09:3-dejeuner',
    ]);
  });

  it('fixe durées, alarmes, onglets et textes', () => {
    const [first, prep, , , shopping] = buildReminders(input);
    expect(first).toMatchObject({
      id: 'seance:2026-12-07:d0',
      title: 'Séance Nutry : Haut du corps',
      durationMinutes: 40,
      alarmMinutes: 30,
      tab: 'sport',
    });
    expect(prep).toMatchObject({ alarmMinutes: 0, tab: 'semaine', durationMinutes: 15 });
    expect(prep?.text).toContain('épinards surgelés');
    expect(shopping).toMatchObject({ id: 'courses:2026-12-12', durationMinutes: 60 });
    // Durée minimale pour une séance très courte.
    const short = buildReminders({
      ...input,
      sessions: [{ id: 'x', date: '2026-12-08', title: 'Étirements', minutes: 5, done: false }],
    }).find((e) => e.kind === 'session');
    expect(short?.durationMinutes).toBe(10);
  });

  it('respecte les types désactivés et le jour des courses choisi', () => {
    expect(buildReminders({ ...input, settings: DEFAULT_REMINDER_SETTINGS })).toEqual([]);
    const onlyShopping = buildReminders({
      ...input,
      settings: { ...DEFAULT_REMINDER_SETTINGS, shopping: true, shoppingDay: 0 },
    });
    expect(onlyShopping.map((e) => e.date)).toEqual(['2026-12-07']);
  });

  it('une préparation du lundi tombe le dimanche précédent', () => {
    const events = buildReminders({
      ...input,
      settings: { ...DEFAULT_REMINDER_SETTINGS, mealPrep: true },
      meals: [{ meal: meal({ id: '0-diner', dayIndex: 0, date: '2026-12-07' }), recipe: frozen }],
    });
    expect(events[0]?.date).toBe('2026-12-06');
  });

  it('filtre à partir d’un jour et par jour', () => {
    const events = buildReminders(input);
    expect(upcomingReminders(events, '2026-12-09').map((e) => e.date)).toEqual([
      '2026-12-09',
      '2026-12-11',
      '2026-12-12',
    ]);
    expect(remindersOn(events, '2026-12-09')).toHaveLength(1);
    expect(remindersOn(events, '2026-12-10')).toEqual([]);
  });
});

describe('notificationGuidance', () => {
  const base = {
    permission: 'granted',
    installed: true,
    periodicSync: true,
    enabled: true,
  } as const;
  it('explique honnêtement chaque situation', () => {
    expect(notificationGuidance({ ...base, permission: 'unsupported' })).toContain('agenda');
    expect(notificationGuidance({ ...base, permission: 'denied' })).toContain('bloquées');
    expect(notificationGuidance({ ...base, enabled: false })).toContain('Facultatif');
    expect(notificationGuidance(base)).toContain('sans garantie');
    expect(notificationGuidance({ ...base, periodicSync: false })).toContain(
      'ne permet pas les rappels en arrière-plan',
    );
    expect(notificationGuidance({ ...base, installed: false, periodicSync: false })).toContain(
      'Installe Nutry',
    );
  });
});
