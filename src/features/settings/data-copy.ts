import { drizzle } from 'drizzle-orm/expo-sqlite';
import { reloadAppAsync } from 'expo';
import { File } from 'expo-file-system';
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
import { saveToFolder } from '@/features/files/file-transfer';

/** Saves everything to a folder the user chooses. Returns the file's name, or nothing if cancelled. */
export async function saveCopy(): Promise<string | undefined> {
  const bytes = withoutWriteAheadLog(sqlite.serializeSync());
  if (!bytes) throw new Error('The database could not be read');
  return saveToFolder(`dayflow-${fileMoment(new Date())}.db`, bytes);
}

export type OpenedCopy = { database: SQLiteDatabase; summary: CopySummary };

/** Lets the user choose a copy and checks it. Changes nothing in the app. */
export async function openCopy(): Promise<OpenedCopy | { problem: CopyProblem } | undefined> {
  const picked = await File.pickFileAsync();
  if (picked.canceled) return undefined;

  const bytes = withoutWriteAheadLog(await picked.result.bytes());
  if (!bytes) return { problem: 'notACopy' };
  const database = deserializeDatabaseSync(bytes);
  const result = await checkCopy(drizzle(database, { schema }));
  if ('problem' in result) {
    database.closeSync();
    return result;
  }
  return { database, summary: result.summary };
}

export const currentSummary = (): CopySummary => summarize(db);

/**
 * Replaces everything in the app with the copy, then restarts the app. SQLite does
 * this in one step, so a failure leaves the current data as it was.
 */
export async function replaceWithCopy({ database }: OpenedCopy): Promise<void> {
  // A separate connection, because SQLite refuses if this one has a read still open.
  const destination = openDatabaseSync(DATABASE_NAME, { useNewConnection: true });
  try {
    backupDatabaseSync({ sourceDatabase: database, destDatabase: destination });
  } finally {
    destination.closeSync();
    database.closeSync();
  }
  await reloadAppAsync('Opened a saved copy');
}
