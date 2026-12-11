import { describe, expect, it } from 'vitest';
import { createInMemoryPorts } from '@application/testing';
import { createUseCases } from '@application/usecases';
import { INITIAL_HOME_STATE } from '@domain/home';
import { FIXTURE_RECIPES, makeProfile } from '@domain/testing/fixtures';
import { SNAPSHOT_SCHEMA_VERSION } from '@domain/userdata';
import { SNAPSHOT_MIGRATIONS, parseBackupFile } from './backupSchema';

type Raw = Record<string, unknown>;

/** Une sauvegarde réelle avec une maison garnie (graines, achat, placement, mission, succès). */
async function homeBackup(): Promise<Raw> {
  const ports = createInMemoryPorts({ recipes: FIXTURE_RECIPES });
  const uc = createUseCases(ports);
  await uc.saveProfile(makeProfile());
  const view = await uc.getCurrentPlan();
  if (view.status !== 'ready') throw new Error('menu attendu');
  const meal = view.plan.meals[0];
  if (!meal) throw new Error('repas attendu');
  await uc.rateMeal({ weekStart: view.plan.weekStart, mealId: meal.id, verdict: 'up' });
  ports.state.home = { ...ports.state.home, seeds: 200, lifetimeSeeds: 400 };
  await uc.buyHomeItem('canape');
  await uc.buyHomeItem('chapeau-de-paille');
  await uc.placeHomeItem({ room: 'salon', slot: 'sol-droit', itemId: 'canape' });
  await uc.customizeCompanion({
    color: 'menthe',
    eyes: 'ronds',
    accessories: { tete: 'chapeau-de-paille' },
  });
  await uc.setGamification(false);
  await uc.exportData();
  return JSON.parse(ports.fileSaver.files[0]?.content ?? '') as Raw;
}

const errorsOf = (raw: unknown) => {
  const result = parseBackupFile(raw);
  return result.ok ? [] : result.errors.join('\n');
};

const withHome = (raw: Raw, patch: Raw): Raw => ({
  ...raw,
  home: { ...(raw['home'] as Raw), ...patch },
});

describe('sauvegarde de Chez Nutry (v5)', () => {
  it('aller-retour à l’identique, réglage de gamification compris', async () => {
    const raw = await homeBackup();
    expect(raw['schemaVersion']).toBe(SNAPSHOT_SCHEMA_VERSION);
    const result = parseBackupFile(raw);
    if (!result.ok) throw new Error(result.errors.join(' | '));
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { app: _app, exportedAt: _at, ...expected } = raw;
    expect(JSON.parse(JSON.stringify(result.snapshot))).toEqual(expected);
    expect(result.snapshot.home.owned).toEqual(['canape', 'chapeau-de-paille']);
    expect(result.snapshot.home.rooms.salon?.['sol-droit']).toBe('canape');
    expect(result.snapshot.settings.gamification).toBe(false);
  });

  it('migration 4 → 5 : maison à l’état initial, une clé `home` d’un fichier v4 est ignorée', async () => {
    const raw = await homeBackup();
    expect(Object.keys(SNAPSHOT_MIGRATIONS).map(Number)).toContain(4);
    const v4: Raw = { ...raw, schemaVersion: 4, home: { seeds: 999999 } };
    // Une tenue n'existe pas en v4 : on rend l'apparence de départ au fichier.
    v4['companion'] = {
      ...(raw['companion'] as Raw),
      look: { color: 'menthe', eyes: 'ronds', accessories: {} },
    };
    const result = parseBackupFile(v4);
    if (!result.ok) throw new Error(result.errors.join(' | '));
    expect(result.snapshot.schemaVersion).toBe(5);
    expect(result.snapshot.home).toEqual(INITIAL_HOME_STATE);
  });

  it('refuse une maison absente, des valeurs hors bornes ou inconnues', async () => {
    const raw = await homeBackup();
    expect(errorsOf({ ...raw, home: undefined })).toContain('home');
    expect(errorsOf(withHome(raw, { seeds: -1 }))).toContain('home.seeds');
    expect(errorsOf(withHome(raw, { seeds: 1.5 }))).toContain('home.seeds');
    expect(errorsOf(withHome(raw, { xp: 10_000_001 }))).toContain('home.xp');
    expect(errorsOf(withHome(raw, { owned: ['fusee'] }))).toContain('home.owned');
    expect(errorsOf(withHome(raw, { owned: ['canape', 'canape'] }))).toContain('objet en double');
    expect(errorsOf(withHome(raw, { rooms: { grenier: {} } }))).toContain('home.rooms');
    expect(errorsOf(withHome(raw, { rooms: { salon: { cave: 'canape' } } }))).toContain(
      'home.rooms',
    );
    expect(
      errorsOf(
        withHome(raw, {
          achievements: [
            { id: 'premier-pas', on: '2026-11-23' },
            { id: 'premier-pas', on: '2026-11-23' },
          ],
        }),
      ),
    ).toContain('succès en double');
    expect(
      errorsOf(withHome(raw, { achievements: [{ id: 'licorne', on: '2026-11-23' }] })),
    ).toContain('home.achievements');
  });

  it('vérifie la cohérence : solde, déjà-vu, missions, placements, tenues et dates', async () => {
    const raw = await homeBackup();
    const home = raw['home'] as Raw;
    expect(errorsOf(withHome(raw, { seeds: 500, lifetimeSeeds: 400 }))).toContain(
      'solde supérieur au cumul',
    );
    expect(errorsOf(withHome(raw, { seen: { seeds: 0, level: 9, achievements: 0 } }))).toContain(
      'niveau célébré',
    );
    expect(errorsOf(withHome(raw, { seen: { seeds: 9999, level: 1, achievements: 0 } }))).toContain(
      'graines célébrées',
    );
    expect(errorsOf(withHome(raw, { seen: { seeds: 0, level: 1, achievements: 99 } }))).toContain(
      'succès célébrés',
    );
    const day = home['day'] as Raw;
    expect(
      errorsOf(withHome(raw, { day: { ...day, missions: ['mobilite'], done: ['marche'] } })),
    ).toContain('mission faite hors programme');
    // Objet non possédé, mauvais emplacement, pièce fermée.
    expect(errorsOf(withHome(raw, { rooms: { salon: { 'sol-droit': 'fauteuil' } } }))).toContain(
      'non-possede',
    );
    expect(errorsOf(withHome(raw, { rooms: { salon: { mur: 'canape' } } }))).toContain(
      'incompatible',
    );
    expect(errorsOf(withHome(raw, { rooms: { cuisine: { 'sol-droit': 'canape' } } }))).toContain(
      'piece-verrouillee',
    );
    // Tenue portée sans avoir été achetée.
    expect(errorsOf(withHome(raw, { owned: ['canape'] }))).toContain('apparence non débloquée');
    // Rien après l'export.
    expect(
      errorsOf(withHome(raw, { achievements: [{ id: 'premier-pas', on: '2099-01-01' }] })),
    ).toContain('date postérieure');
    expect(errorsOf(withHome(raw, { day: { ...day, day: '2099-01-01' } }))).toContain(
      'date postérieure',
    );
  });
});

describe('sauvegarde : événements de saison (champs facultatifs de la v5)', () => {
  it('garde le journal de l’événement, les badges et le décor ; un ancien fichier reste valide', async () => {
    const raw = await homeBackup();
    expect(errorsOf(raw)).toEqual([]);
    const seasonal = withHome(raw, {
      event: {
        id: 'noel',
        year: 2026,
        missions: ['recette-de-saison', 'seance-mobilite', 'partage-courses'],
        done: ['seance-mobilite'],
        counts: { repas: 1 },
      },
      badges: [{ event: 'noel', year: 2025, on: '2025-12-20' }],
      seasonal: { decor: false, hat: true },
    });
    const result = parseBackupFile(seasonal);
    if (!result.ok) throw new Error(result.errors.join(' | '));
    expect(result.snapshot.home.badges).toHaveLength(1);
    expect(result.snapshot.home.seasonal).toEqual({ decor: false, hat: true });
  });

  it('refuse un événement inconnu, une mission faite hors programme ou un badge en double', async () => {
    const raw = await homeBackup();
    const event = {
      id: 'noel',
      year: 2026,
      missions: ['seance-mobilite'],
      done: ['partage-courses'],
      counts: {},
    };
    expect(errorsOf(withHome(raw, { event: { ...event, id: 'paques' } }))).toContain('home.event');
    expect(errorsOf(withHome(raw, { event }))).toContain('home.event.done');
    const badge = { event: 'noel', year: 2025, on: '2025-12-20' };
    expect(errorsOf(withHome(raw, { badges: [badge, badge] }))).toContain('home.badges');
    expect(errorsOf(withHome(raw, { badges: [{ ...badge, on: '2999-12-20' }] }))).toContain(
      'home.badges',
    );
  });
});
