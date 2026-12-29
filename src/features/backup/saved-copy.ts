import Constants from 'expo-constants';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { reloadAppAsync } from 'expo';
import { Directory, File, Paths } from 'expo-file-system';
import {
  backupDatabaseSync,
  deserializeDatabaseSync,
  openDatabaseSync,
  type SQLiteDatabase,
} from 'expo-sqlite';

import { DATABASE_NAME, db, sqlite } from '@/db/client';
import {
  checkCopy,
  summarize,
  withoutWriteAheadLog,
  type CopyProblem,
  type CopySummary,
} from '@/db/database-copy';
import * as schema from '@/db/schema';
import { fileMoment } from '@/features/files/file-names';
import type { OutgoingFile } from '@/features/files/file-transfer';

import { byHandName } from './backup-files';

export const APP_NAME = Constants.expoConfig?.name ?? 'Dayflow';

/** Everything in the app, as the bytes of a copy. */
export function readData(): Uint8Array {
  const bytes = withoutWriteAheadLog(sqlite.serializeSync());
  if (!bytes) throw new Error('The database could not be read');
  return bytes;
}

export const currentSummary = (): CopySummary => summarize(db);

export const hasData = (): boolean => Object.values(currentSummary()).some((count) => count > 0);

/** A copy to send or to save by hand. */
export const copyFile = (): OutgoingFile => ({
  name: byHandName(APP_NAME, fileMoment(new Date())),
  bytes: readData(),
  mimeType: 'application/octet-stream',
});

export type OpenedCopy = { database: SQLiteDatabase; summary: CopySummary };

/** Opens and checks a copy. Changes nothing in the app. Close its database afterwards. */
export async function openCopy(saved: Uint8Array): Promise<OpenedCopy | { problem: CopyProblem }> {
  const bytes = withoutWriteAheadLog(saved);
  if (!bytes) return { problem: 'notACopy' };
  let database: SQLiteDatabase;
  try {
    database = deserializeDatabaseSync(bytes);
  } catch (error) {
    console.error('A copy could not be opened', error);
    return { problem: 'damaged' };
  }
  const result = await checkCopy(drizzle(database, { schema }));
  if ('problem' in result) {
    database.closeSync();
    return result;
  }
  return { database, summary: result.summary };
}

/** Several, so that trying one copy after another doesn't lose what was there at first. */
const KEPT_BEFORE_RESTORE = 5;

const beforeRestoreFolder = () => new Directory(Paths.document, 'before-restore');

export type KeptData = { file: File; savedAt: Date };

/** What was in the app before each of the last restores, newest first. In the app's own storage. */
export function listBeforeRestore(): KeptData[] {
  const folder = beforeRestoreFolder();
  if (!folder.exists) return [];
  return folder
    .list()
    .flatMap((file) => {
      const moment = /^(\d+)\.db$/.exec(file.name)?.[1];
      return moment && file instanceof File ? [{ file, savedAt: new Date(Number(moment)) }] : [];
    })
    .sort((a, b) => b.savedAt.getTime() - a.savedAt.getTime());
}

function keepCurrentData() {
  if (!hasData()) return;
  const bytes = readData();
  const folder = beforeRestoreFolder();
  folder.create({ idempotent: true, intermediates: true });
  const file = new File(folder, `${Date.now()}.db`);
  file.create();
  file.write(bytes);
  if (file.size !== bytes.length) throw new Error('The current data could not be kept');
  for (const old of listBeforeRestore().slice(KEPT_BEFORE_RESTORE)) old.file.delete();
}

/**
 * Keeps what is in the app, replaces it with the copy, then restarts the app. SQLite
 * replaces it in one step, so a failure leaves the current data as it was.
 */
export async function replaceWithCopy({ database }: OpenedCopy): Promise<void> {
  try {
    keepCurrentData();
    // A separate connection, because SQLite refuses if this one has a read still open.
    const destination = openDatabaseSync(DATABASE_NAME, { useNewConnection: true });
    try {
      backupDatabaseSync({ sourceDatabase: database, destDatabase: destination });
    } finally {
      destination.closeSync();
    }
  } finally {
    database.closeSync();
  }
  await reloadAppAsync('Opened a saved copy');
}
