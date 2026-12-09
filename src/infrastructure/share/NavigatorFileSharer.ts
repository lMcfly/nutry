import type { FileShareResult, FileSharer, FileToSave } from '@application/ports';

/** Sous-ensemble de `Navigator` utilisé : injectable pour les tests. */
export interface FileShareCapableNavigator {
  canShare?: (data: { files: File[] }) => boolean;
  share?: (data: { files: File[]; title?: string }) => Promise<void>;
}

/** Fabrique le `File` à partager (injectable : jsdom et Node n'en ont pas tous). */
export type FileFactory = (file: FileToSave) => File;

export const browserFileFactory: FileFactory = (file) =>
  new File([file.content], file.name, { type: `${file.mimeType};charset=utf-8` });

const isAbort = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  (error as { name?: unknown }).name === 'AbortError';

/**
 * Partage d'un fichier par la feuille du système (`navigator.share({ files })`), qui ouvre
 * l'agenda du téléphone sur iOS et Android. Rien n'est envoyé sur le réseau par Nutry.
 */
export class NavigatorFileSharer implements FileSharer {
  constructor(
    private readonly nav: FileShareCapableNavigator,
    private readonly makeFile: FileFactory = browserFileFactory,
  ) {}

  canShare(file: FileToSave): boolean {
    if (typeof this.nav.share !== 'function' || typeof this.nav.canShare !== 'function') {
      return false;
    }
    try {
      return this.nav.canShare({ files: [this.makeFile(file)] });
    } catch {
      return false;
    }
  }

  async share(file: FileToSave, title: string): Promise<FileShareResult> {
    if (!this.nav.share) return 'failed';
    try {
      await this.nav.share({ files: [this.makeFile(file)], title });
      return 'shared';
    } catch (error) {
      return isAbort(error) ? 'cancelled' : 'failed';
    }
  }
}
