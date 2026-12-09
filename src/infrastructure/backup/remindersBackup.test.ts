import { describe, expect, it } from 'vitest';
import { createInMemoryPorts } from '@application/testing';
import { createUseCases } from '@application/usecases';
import { DEFAULT_REMINDER_SETTINGS } from '@domain/reminders';
import { FIXTURE_RECIPES, makeProfile } from '@domain/testing/fixtures';
import { SNAPSHOT_SCHEMA_VERSION } from '@domain/userdata';
import { parseBackupFile } from './backupSchema';

type Raw = Record<string, unknown>;

/** Une sauvegarde réelle avec des rappels réglés. */
async function remindersBackup(): Promise<Raw> {
  const ports = createInMemoryPorts({ recipes: FIXTURE_RECIPES });
  const uc = createUseCases(ports);
  await uc.saveProfile(makeProfile());
  await uc.saveReminderSettings({
    sessions: true,
    shopping: true,
    sessionTime: '07:15',
    shoppingDay: 6,
  });
  await uc.exportData();
  return JSON.parse(ports.fileSaver.files[0]?.content ?? '') as Raw;
}

const withReminders = (raw: Raw, patch: unknown): Raw => ({
  ...raw,
  settings: { ...(raw['settings'] as Raw), reminders: patch },
});

describe('sauvegarde des rappels (réglages, schéma inchangé)', () => {
  it('exporte puis réimporte les réglages à l’identique, sans changer de version', async () => {
    const raw = await remindersBackup();
    expect(raw['schemaVersion']).toBe(SNAPSHOT_SCHEMA_VERSION);
    expect((raw['settings'] as Raw)['reminders']).toMatchObject({
      sessions: true,
      shopping: true,
      sessionTime: '07:15',
      shoppingDay: 6,
      mealPrep: false,
    });
    const result = parseBackupFile(raw);
    if (!result.ok) throw new Error(result.errors.join(' | '));
    expect(result.snapshot.settings.reminders).toEqual((raw['settings'] as Raw)['reminders']);
  });

  it('une sauvegarde sans rappels (ancienne) reste valide', async () => {
    const raw = await remindersBackup();
    const settings: Raw = { ...(raw['settings'] as Raw) };
    delete settings['reminders'];
    const result = parseBackupFile({ ...raw, settings });
    expect(result.ok).toBe(true);
  });

  it('refuse une heure, un jour ou un type invalides', async () => {
    const raw = await remindersBackup();
    const good = { ...DEFAULT_REMINDER_SETTINGS };
    expect(parseBackupFile(withReminders(raw, good)).ok).toBe(true);
    for (const bad of [
      { ...good, sessionTime: '25:00' },
      { ...good, prepTime: '9:30' },
      { ...good, shoppingDay: 7 },
      { ...good, shopping: 'oui' },
      { ...good, notifications: 1 },
      { sessions: true },
      'oui',
    ]) {
      expect(parseBackupFile(withReminders(raw, bad)).ok).toBe(false);
    }
  });
});
