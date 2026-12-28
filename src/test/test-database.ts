import { drizzle } from 'drizzle-orm/expo-sqlite';
import type { SQLiteDatabase } from 'expo-sqlite';

import * as schema from '@/db/schema';
import type { Database } from '@/db/types';

type Row = Record<string, unknown>;

/**
 * An in-memory database on real SQLite, using Node's built-in engine behind the
 * small part of the expo-sqlite API that Drizzle calls. Lets tests run the real
 * migrations and repositories without a device.
 */
export function createTestDatabase(): Database {
  return openTestDatabase().db;
}

/** Also returns the bytes of the database, as saving a copy does. Can open such bytes again. */
export function openTestDatabase(bytes?: Uint8Array) {
  // Jest 29 can't resolve modules that exist only under the node: prefix.
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const sqlite = new DatabaseSync(':memory:');
  if (bytes) sqlite.deserialize(bytes);

  const client = {
    prepareSync(source: string) {
      const statement = sqlite.prepare(source);
      const returnsRows = statement.columns().length > 0;

      // Like the device, this reads one row and leaves the statement open until
      // the rest are read. An open write statement makes the next COMMIT fail.
      const openCursor = (params: never[]) => {
        const cursor = statement.iterate(...params) as Iterator<Row>;
        const first = cursor.next();
        return {
          getFirstSync: () => (first.done ? null : first.value),
          getAllSync: () => {
            const rows: Row[] = [];
            for (let next = first; !next.done; next = cursor.next()) rows.push(next.value);
            return rows;
          },
        };
      };

      return {
        executeSync(params: never[]) {
          if (returnsRows) return openCursor(params);
          const { changes, lastInsertRowid } = statement.run(...params);
          return { changes: Number(changes), lastInsertRowId: Number(lastInsertRowid) };
        },
        executeForRawResultSync(params: never[]) {
          return {
            getAllSync: () =>
              openCursor(params)
                .getAllSync()
                .map((row) => Object.values(row)),
          };
        },
      };
    },
  };

  const db: Database = drizzle(client as unknown as SQLiteDatabase, { schema });
  return { db, serialize: () => new Uint8Array(sqlite.serialize()) };
}
