import { sql } from 'drizzle-orm';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import migrations from './migrations/migrations';
import type { Database } from './types';

/**
 * Brings the database up to date. Safe to call on every launch.
 *
 * Foreign keys are off while migrating because SQLite changes many columns by
 * rebuilding the table, which would otherwise trigger cascading deletes. The
 * setting can't be changed inside a transaction, so it has to happen here.
 */
export async function migrateDatabase(db: Database): Promise<void> {
  // `all`, not `run`: this returns a row, and expo-sqlite leaves the statement open
  // until every row is read. SQLite then refuses to commit the migration.
  db.all(sql`PRAGMA journal_mode = WAL`);
  db.run(sql`PRAGMA foreign_keys = OFF`);
  await migrate(db, migrations);

  const violations = db.all(sql`PRAGMA foreign_key_check`);
  if (violations.length > 0) {
    throw new Error(`Database has ${violations.length} broken references after migrating`);
  }
  db.run(sql`PRAGMA foreign_keys = ON`);
}
