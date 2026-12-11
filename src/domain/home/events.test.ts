import { describe, expect, it } from 'vitest';
import { addDays } from '../shared';
import {
  DEFAULT_SEASONAL,
  EVENT_BADGE_SEEDS,
  EVENT_MISSIONS,
  EVENT_MISSION_IDS,
  HOME_ITEMS,
  HOME_TEXTS,
  INITIAL_HOME_STATE,
  ROOM_IDS,
  ROOM_LEVELS,
  ROOM_OPENING_LAYOUTS,
  ROOM_SLOTS,
  SEASONAL_EVENTS,
  SEASONAL_EVENT_IDS,
  SHOP_ITEMS,
  activeEvent,
  buy,
  declareMission,
  ensureEvent,
  eventMissions,
  eventWindow,
  furnishOpenedRooms,
  isInSeason,
  isOwned,
  liveEvent,
  place,
  recordGesture,
  refreshLedgers,
  setSeasonalPrefs,
  xpForLevel,
} from '.';
import type { HomeProgress, HomeState, MissionContext } from '.';

const CTX: MissionContext = { sportEnabled: false, trainingDay: false };
const PROGRESS: HomeProgress = { best: 0, sessions: 0, recipesTried: 0, quizCorrect: 0, level: 1 };
const rich: HomeState = { ...INITIAL_HOME_STATE, seeds: 1000, lifetimeSeeds: 1000 };
const NOEL_ITEMS = SHOP_ITEMS.filter((i) => i.event === 'noel');

describe('événements de saison : dates', () => {
  it('Noël va du 1er au 31 décembre, bornes comprises', () => {
    expect(activeEvent('2026-11-30')).toBeUndefined();
    expect(activeEvent('2026-12-01')).toMatchObject({ id: 'noel', year: 2026, daysLeft: 31 });
    expect(activeEvent('2026-12-09')).toMatchObject({ id: 'noel', daysLeft: 23 });
    expect(activeEvent('2026-12-31')).toMatchObject({ id: 'noel', daysLeft: 1 });
    expect(activeEvent('2027-01-01')).toBeUndefined();
    expect(activeEvent('2027-12-24')).toMatchObject({ id: 'noel', year: 2027 });
    expect(eventWindow('noel', 2026)).toEqual({ start: '2026-12-01', end: '2026-12-31' });
  });

  it('pur et déterministe : le même jour donne le même événement', () => {
    expect(activeEvent('2026-12-15')).toEqual(activeEvent('2026-12-15'));
  });

  it('les autres événements sont prévus (dates valides, sans chevauchement) mais pas actifs', () => {
    expect(SEASONAL_EVENTS.map((e) => e.id)).toEqual([...SEASONAL_EVENT_IDS]);
    const windows = SEASONAL_EVENTS.map((e) => eventWindow(e.id, 2026));
    for (const w of windows) expect(w.start <= w.end).toBe(true);
    const sorted = [...windows].sort((a, b) => a.start.localeCompare(b.start));
    for (let i = 1; i < sorted.length; i += 1) {
      expect((sorted[i]?.start ?? '') > (sorted[i - 1]?.end ?? ''), JSON.stringify(sorted)).toBe(
        true,
      );
    }
    for (const day of ['2026-01-03', '2026-04-01', '2026-07-14', '2026-10-31']) {
      expect(activeEvent(day), day).toBeUndefined();
    }
    // Un an complet : seul décembre est actif.
    let active = 0;
    for (let day = '2026-01-01'; day <= '2026-12-31'; day = addDays(day, 1)) {
      if (activeEvent(day)) active += 1;
    }
    expect(active).toBe(31);
  });
});

describe('événements de saison : missions', () => {
  it('les trois missions de Noël, déterministes et dans l’ordre du catalogue', () => {
    expect(EVENT_MISSIONS.map((m) => m.id)).toEqual([...EVENT_MISSION_IDS]);
    expect(eventMissions('noel', 2026)).toEqual([
      'recette-de-saison',
      'seance-mobilite',
      'partage-courses',
    ]);
    expect(eventMissions('noel', 2027)).toEqual(eventMissions('noel', 2027));
    expect(eventMissions('halloween', 2026)).toEqual([]);
  });

  it('saines et bienveillantes : ni poids, ni calories, ni restriction', () => {
    for (const m of EVENT_MISSIONS) {
      expect(m.title).not.toMatch(/poids|calori|kilo|régime|moins manger|maigr/i);
      expect(m.seeds).toBeGreaterThan(0);
    }
  });

  it('journal ouvert pendant l’édition, gardé dans l’édition, absent ensuite', () => {
    const opened = ensureEvent(undefined, '2026-12-02');
    expect(opened).toMatchObject({ id: 'noel', year: 2026, done: [], counts: {} });
    expect(ensureEvent(opened, '2026-12-20')).toBe(opened);
    expect(ensureEvent(opened, '2027-01-02')).toBeUndefined();
    expect(ensureEvent({ ...(opened ?? never()), year: 2025 }, '2026-12-03')?.year).toBe(2026);
    const state = refreshLedgers(INITIAL_HOME_STATE, '2026-12-02', CTX);
    expect(liveEvent(state, '2026-12-02')).toBeDefined();
    expect(liveEvent(state, '2027-01-02')).toBeUndefined();
    expect(refreshLedgers(state, '2027-01-02', CTX).event).toBeUndefined();
  });

  it('noter une recette remplit « Teste une recette de saison » ; « C’est fait » pour les autres ; badge à la fin', () => {
    const day = '2026-12-09';
    let state = recordGesture(
      INITIAL_HOME_STATE,
      { kind: 'repas', recipesTried: 1 },
      { day, context: CTX, streakContinued: false },
    );
    expect(state.event?.done).toEqual(['recette-de-saison']);
    const before = state.seeds;
    const first = declareMission(state, 'seance-mobilite', day, CTX);
    if (!first.ok) throw new Error(first.message);
    state = first.state;
    expect(state.seeds).toBe(before + 10);
    expect(state.badges ?? []).toEqual([]);
    const last = declareMission(state, 'partage-courses', day, CTX);
    if (!last.ok) throw new Error(last.message);
    expect(last.state.badges).toEqual([{ event: 'noel', year: 2026, on: day }]);
    expect(last.state.seeds).toBe(state.seeds + 10 + EVENT_BADGE_SEEDS);
    // Déjà faite : inchangé ; le badge n'est jamais donné deux fois.
    const again = declareMission(last.state, 'partage-courses', day, CTX);
    expect(again.ok && again.state.badges).toHaveLength(1);
  });

  it('hors saison, les missions de l’événement sont refusées avec douceur', () => {
    const result = declareMission(INITIAL_HOME_STATE, 'seance-mobilite', '2027-02-01', CTX);
    expect(result).toEqual({ ok: false, message: HOME_TEXTS.missionUnknown });
  });

  it('une édition terminée garde son badge', () => {
    const state: HomeState = {
      ...INITIAL_HOME_STATE,
      badges: [{ event: 'noel', year: 2026, on: '2026-12-20' }],
    };
    const next = refreshLedgers(state, '2027-03-01', CTX);
    expect(next.badges).toEqual(state.badges);
  });
});

describe('événements de saison : objets limités', () => {
  it('huit objets de Noël, à prix doux, avec la tenue de Nutry', () => {
    expect(NOEL_ITEMS).toHaveLength(8);
    expect(NOEL_ITEMS.some((i) => i.kind === 'tenue')).toBe(true);
    for (const item of NOEL_ITEMS) {
      expect(item.category).toBe('noel');
      expect(item.acquisition.kind).toBe('prix');
    }
  });

  it('achetables seulement pendant l’événement', () => {
    for (const item of NOEL_ITEMS) {
      expect(isInSeason(item, '2026-12-01'), item.id).toBe(true);
      expect(isInSeason(item, '2026-11-30'), item.id).toBe(false);
      expect(buy(rich, item.id, PROGRESS, '2027-01-01')).toMatchObject({
        ok: false,
        reason: 'hors-saison',
      });
      expect(buy(rich, item.id, PROGRESS)).toMatchObject({ ok: false, reason: 'hors-saison' });
      expect(buy(rich, item.id, PROGRESS, '2026-12-31').ok, item.id).toBe(true);
    }
    // Les objets ordinaires restent achetables toute l'année.
    expect(buy(rich, 'cactus', PROGRESS, '2027-06-01').ok).toBe(true);
  });

  it('gardés pour toujours et toujours plaçables après l’événement', () => {
    const bought = buy(rich, 'chaussettes-noel', PROGRESS, '2026-12-10');
    if (!bought.ok) throw new Error(bought.message);
    const item = HOME_ITEMS.find((i) => i.id === 'chaussettes-noel');
    if (!item) throw new Error('objet');
    // En juillet : toujours possédé, toujours plaçable, pas de rachat.
    expect(isOwned(item, bought.state, PROGRESS)).toBe(true);
    expect(place(bought.state, 'salon', 'mur', 'chaussettes-noel', PROGRESS).ok).toBe(true);
    expect(buy(bought.state, 'chaussettes-noel', PROGRESS, '2027-12-05')).toMatchObject({
      reason: 'deja-possede',
    });
  });

  it('la couronne va sur la porte (pas au balcon, qui n’en a pas)', () => {
    const bought = buy(rich, 'couronne-noel', PROGRESS, '2026-12-10');
    if (!bought.ok) throw new Error(bought.message);
    expect(place(bought.state, 'salon', 'porte', 'couronne-noel', PROGRESS).ok).toBe(true);
    expect(ROOM_SLOTS.balcon).not.toContain('porte');
  });
});

describe('décor de saison', () => {
  it('activé par défaut ; décor et bonnet se règlent séparément', () => {
    expect(DEFAULT_SEASONAL).toEqual({ decor: true, hat: true });
    const off = setSeasonalPrefs(INITIAL_HOME_STATE, { decor: false });
    expect(off.seasonal).toEqual({ decor: false, hat: true });
    expect(setSeasonalPrefs(off, { decor: false })).toBe(off);
    expect(setSeasonalPrefs(off, { hat: false }).seasonal).toEqual({ decor: false, hat: false });
  });
});

describe('chambre et salle de bain', () => {
  it('s’ouvrent aux niveaux 6 et 8, après les pièces existantes', () => {
    expect(ROOM_IDS.slice(-2)).toEqual(['chambre', 'salle-de-bain']);
    expect(ROOM_LEVELS.chambre).toBe(6);
    expect(ROOM_LEVELS['salle-de-bain']).toBe(8);
  });

  it('le lit et la baignoire restent dans leur pièce', () => {
    const progress = { ...PROGRESS, level: 8 };
    expect(place(INITIAL_HOME_STATE, 'chambre', 'sol-gauche', 'lit-douillet', progress).ok).toBe(
      true,
    );
    expect(
      place(INITIAL_HOME_STATE, 'salon', 'sol-gauche', 'lit-douillet', progress),
    ).toMatchObject({ ok: false, reason: 'incompatible' });
    expect(place(INITIAL_HOME_STATE, 'salle-de-bain', 'sol-gauche', 'baignoire', progress).ok).toBe(
      true,
    );
  });

  it('meublées à l’ouverture si elles n’ont jamais été touchées', () => {
    const level6: HomeState = { ...INITIAL_HOME_STATE, xp: xpForLevel(6) };
    const furnished = furnishOpenedRooms(level6);
    expect(furnished.rooms.chambre).toEqual(ROOM_OPENING_LAYOUTS.chambre);
    expect(furnished.rooms['salle-de-bain']).toBeUndefined();
    expect(furnishOpenedRooms(furnished)).toBe(furnished);
    // Vidée par la personne : on ne la remeuble pas.
    const emptied: HomeState = { ...furnished, rooms: { ...furnished.rooms, chambre: {} } };
    expect(furnishOpenedRooms(emptied).rooms.chambre).toEqual({});
    expect(furnishOpenedRooms(INITIAL_HOME_STATE)).toBe(INITIAL_HOME_STATE);
  });
});

function never(): never {
  throw new Error('valeur attendue');
}
