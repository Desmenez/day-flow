import { customType, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/** Drizzle's own blob column needs Node's Buffer, which phones don't have. */
const bytes = customType<{ data: Uint8Array; driverData: Uint8Array }>({ dataType: () => 'blob' });

/**
 * The user's pictures. They are in the database so that a copy has everything in one file. A text
 * refers to one as `photo:` and its ID: see `features/markdown/photo-text.ts`.
 */
export const photos = sqliteTable('photos', {
  /** From the picture's own bytes, so the same picture is saved once and never changes. */
  id: text('id').primaryKey(),
  /** A WebP file, made smaller and without the place it was taken. */
  data: bytes('data').notNull(),
  width: integer('width').notNull(),
  height: integer('height').notNull(),
  /** When it was last chosen. */
  addedAt: integer('added_at', { mode: 'timestamp_ms' }).notNull(),
});
