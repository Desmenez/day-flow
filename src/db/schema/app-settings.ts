import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Device-level preferences. Values are validated when they are read. */
export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});
