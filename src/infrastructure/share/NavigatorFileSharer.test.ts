import { describe, expect, it, vi } from 'vitest';
import { NavigatorFileSharer, browserFileFactory } from './NavigatorFileSharer';
import type { FileShareCapableNavigator } from './NavigatorFileSharer';

const file = { name: 'nutry-rappels.ics', mimeType: 'text/calendar', content: 'BEGIN:VCALENDAR' };
const makeFile = (f: typeof file) => ({ name: f.name, type: f.mimeType }) as unknown as File;

describe('NavigatorFileSharer', () => {
  it('ne partage pas sans share ou sans canShare', () => {
    expect(new NavigatorFileSharer({}, makeFile).canShare(file)).toBe(false);
    expect(new NavigatorFileSharer({ share: vi.fn() }, makeFile).canShare(file)).toBe(false);
    expect(new NavigatorFileSharer({ canShare: () => true }, makeFile).canShare(file)).toBe(false);
  });

  it('demande au navigateur si ce fichier peut être partagé', () => {
    const nav: FileShareCapableNavigator = { share: vi.fn(), canShare: vi.fn(() => true) };
    expect(new NavigatorFileSharer(nav, makeFile).canShare(file)).toBe(true);
    const no: FileShareCapableNavigator = { share: vi.fn(), canShare: () => false };
    expect(new NavigatorFileSharer(no, makeFile).canShare(file)).toBe(false);
    const throws: FileShareCapableNavigator = {
      share: vi.fn(),
      canShare: () => {
        throw new TypeError('non');
      },
    };
    expect(new NavigatorFileSharer(throws, makeFile).canShare(file)).toBe(false);
  });

  it('partage le fichier avec son titre', async () => {
    const share = vi.fn(() => Promise.resolve());
    const sharer = new NavigatorFileSharer({ share, canShare: () => true }, makeFile);
    await expect(sharer.share(file, 'Rappels Nutry')).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({
      files: [expect.objectContaining({ name: 'nutry-rappels.ics' })],
      title: 'Rappels Nutry',
    });
  });

  it('distingue l’annulation d’un échec', async () => {
    const abort = Object.assign(new Error('annulé'), { name: 'AbortError' });
    const cancelled = new NavigatorFileSharer({ share: () => Promise.reject(abort) }, makeFile);
    await expect(cancelled.share(file, 't')).resolves.toBe('cancelled');
    const failed = new NavigatorFileSharer(
      { share: () => Promise.reject(new Error('NotAllowedError')) },
      makeFile,
    );
    await expect(failed.share(file, 't')).resolves.toBe('failed');
    const none = new NavigatorFileSharer({}, makeFile);
    await expect(none.share(file, 't')).resolves.toBe('failed');
  });

  it('fabrique un vrai fichier texte pour le navigateur', async () => {
    const made = browserFileFactory(file);
    expect(made.name).toBe('nutry-rappels.ics');
    expect(made.type).toContain('text/calendar');
    expect(await made.text()).toBe('BEGIN:VCALENDAR');
  });
});
