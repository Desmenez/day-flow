import { automaticName, copiesToDelete } from './backup-files';
import type { BackupState } from './backup-state';

/** The folder the user chose. */
export type BackupFolder = {
  exists: () => boolean;
  listNames: () => string[];
  /** Saves a file and checks it. Returns its name, which can be different. */
  write: (name: string, bytes: Uint8Array) => string;
  delete: (name: string) => void;
};

type Dependencies = {
  appName: string;
  readState: () => BackupState;
  changeState: (change: Partial<BackupState>) => void;
  openFolder: (address: string) => BackupFolder;
  /** Whether there is anything worth keeping. */
  hasData: () => boolean;
  readData: () => Uint8Array;
  fingerprint: (bytes: Uint8Array) => Promise<string>;
  now?: () => Date;
};

export type BackupResult = 'off' | 'nothingToSave' | 'upToDate' | 'saved' | 'folder' | 'failed';

/**
 * Saves a copy to the chosen folder if something changed since the last one, and deletes
 * automatic copies that are no longer needed.
 *
 * Android can close the app at any moment. So a new file is written and checked before an
 * older one is deleted, and an unfinished file is removed by the next run.
 */
export function createBackup({
  appName,
  readState,
  changeState,
  openFolder,
  hasData,
  readData,
  fingerprint,
  now = () => new Date(),
}: Dependencies) {
  let current: Promise<BackupResult> | undefined;
  let isRequested = false;

  const fail = (problem: 'folder' | 'failed'): BackupResult => {
    changeState({ problem, waitingSince: readState().waitingSince ?? now().getTime() });
    return problem;
  };

  function deleteFrom(folder: BackupFolder, findNames: () => string[]) {
    try {
      for (const name of findNames()) folder.delete(name);
    } catch (error) {
      // One file too many does no harm. The next backup tries again.
      console.error('An old backup could not be deleted', error);
    }
  }

  async function runOnce(): Promise<BackupResult> {
    const { folder: address, lastFingerprint } = readState();
    if (!address) return 'off';
    // An app that was just installed must not replace good copies with an empty one.
    if (!hasData()) return 'nothingToSave';

    const folder = openFolder(address);
    try {
      if (!folder.exists()) return fail('folder');
      const bytes = readData();
      const print = await fingerprint(bytes);
      // The user may have chosen another folder meanwhile.
      const { folder: addressNow, lastName, foundName, writing } = readState();
      if (addressNow !== address) {
        isRequested = true;
        return 'off';
      }

      const names = folder.listNames();
      if (writing && names.includes(writing)) deleteFrom(folder, () => [writing]);
      if (print === lastFingerprint && lastName && names.includes(lastName)) {
        changeState({ writing: undefined, problem: undefined, waitingSince: undefined });
        return 'upToDate';
      }

      const planned = automaticName(appName, now());
      changeState({ writing: planned });
      const name = folder.write(planned, bytes);
      changeState({
        lastAt: now().getTime(),
        lastName: name,
        lastFingerprint: print,
        writing: undefined,
        problem: undefined,
        waitingSince: undefined,
      });
      deleteFrom(folder, () =>
        copiesToDelete(appName, folder.listNames(), foundName ? [name, foundName] : [name]),
      );
      return 'saved';
    } catch (error) {
      console.error('Backing up failed', error);
      return fail('failed');
    }
  }

  async function run() {
    let result: BackupResult = 'off';
    try {
      while (isRequested) {
        isRequested = false;
        result = await runOnce();
      }
      return result;
    } finally {
      current = undefined;
    }
  }

  /** Runs never overlap. A request made during one starts another with the latest data. */
  return function backUp(): Promise<BackupResult> {
    isRequested = true;
    current ??= Promise.resolve().then(run);
    return current;
  };
}
