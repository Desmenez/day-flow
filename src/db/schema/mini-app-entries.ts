import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * What the user did in a mini app, such as the weight they entered. There is no reference to an
 * activity, because a date of a repeat has no row until it is started. So whoever deletes an
 * activity also deletes these: see `repositories/mini-app-entries.ts`.
 */
export const miniAppEntries = sqliteTable(
  'mini_app_entries',
  {
    /** The ID of the activity, or of the series if it repeats. */
    ownerId: text('owner_id').notNull(),
    /** The date in the repeat, such as "2026-12-29". Empty if it doesn't repeat. */
    date: text('date').notNull(),
    /** Made from the mini app's code, so a mini app that was replaced starts empty. */
    miniApp: text('mini_app').notNull(),
    /** JSON that `features/mini-apps/mini-app-page.ts` writes and reads. */
    data: text('data').notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.ownerId, table.date, table.miniApp] })],
);
