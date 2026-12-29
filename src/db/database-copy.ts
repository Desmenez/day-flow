import { count, sql } from 'drizzle-orm';

import { migrateDatabase } from './migrate';
import migrations from './migrations/migrations';
import { activities, activityTemplates, recurrenceSeries } from './schema';
import type { Database } from './types';

export type CopySummary = { templates: number; activities: number; repeats: number };
export type CopyProblem = 'notACopy' | 'damaged' | 'newer';

const SQLITE_HEADER = 'SQLite format 3\0';
/** The two bytes that say how the file is written to: 2 is write-ahead logging, 1 isn't. */
const JOURNAL_BYTES = [18, 19];

/**
 * Prepares a saved database to be opened from memory, which SQLite can't do in
 * write-ahead logging mode. Returns nothing if these bytes aren't a database.
 */
export function withoutWriteAheadLog(bytes: Uint8Array): Uint8Array | undefined {
  const isDatabase = [...SQLITE_HEADER].every((char, i) => bytes[i] === char.charCodeAt(0));
  if (!isDatabase) return undefined;
  const copy = bytes.slice();
  for (const position of JOURNAL_BYTES) copy[position] = 1;
  return copy;
}

export function summarize(db: Database): CopySummary {
  const rowsIn = (table: typeof activities | typeof activityTemplates | typeof recurrenceSeries) =>
    db.select({ value: count() }).from(table).all()[0]?.value ?? 0;
  return {
    templates: rowsIn(activityTemplates),
    activities: rowsIn(activities),
    repeats: rowsIn(recurrenceSeries),
  };
}

/**
 * Checks a copy and upgrades it to this version of the app. `copy` must not be the
 * database in use, so a problem here can't harm the user's current data.
 */
export async function checkCopy(
  copy: Database,
): Promise<{ summary: CopySummary } | { problem: CopyProblem }> {
  try {
    const tables = copy.all<{ name: string }>(sql`SELECT name FROM sqlite_master`);
    const isDayflow = ['__drizzle_migrations', 'app_settings'].every((name) =>
      tables.some((table) => table.name === name),
    );
    if (!isDayflow) return { problem: 'notACopy' };

    const integrity = copy.all<{ integrity_check: string }>(sql`PRAGMA integrity_check`);
    if (integrity[0]?.integrity_check !== 'ok') return { problem: 'damaged' };

    const applied = copy.all<{ created_at: number }>(
      sql`SELECT created_at FROM __drizzle_migrations`,
    );
    const known = new Set(migrations.journal.entries.map((entry) => entry.when));
    if (applied.some((row) => !known.has(Number(row.created_at)))) return { problem: 'newer' };

    await migrateDatabase(copy);
    return { summary: summarize(copy) };
  } catch (error) {
    console.error('A copy could not be read', error);
    return { problem: 'damaged' };
  }
}
