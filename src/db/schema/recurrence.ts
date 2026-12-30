import { index, integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { activityTemplates, categories } from './templates';

/** Something that repeats. What happens on its dates is in its parts. */
export const recurrenceSeries = sqliteTable('recurrence_series', {
  id: text('id').primaryKey(),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
});

/**
 * What a series is like between two dates. "This and later" ends one part and begins another, so
 * the dates before it never change. The parts of a series don't share a date.
 *
 * A date has no row in `activities` until the user starts, skips or changes it.
 */
export const recurrenceParts = sqliteTable(
  'recurrence_parts',
  {
    id: text('id').primaryKey(),
    seriesId: text('series_id')
      .notNull()
      .references(() => recurrenceSeries.id, { onDelete: 'cascade' }),
    /** The first date, such as "2026-12-29". Always one that the rule gives. */
    startDate: text('start_date').notNull(),
    /** The last date it can have. Empty if it doesn't end. */
    endDate: text('end_date'),
    /** An RFC 5545 rule written by `toRRule`, without the start and the end. */
    rule: text('rule').notNull(),
    /** A clock time in `timeZone`, such as "18:00". */
    startTime: text('start_time').notNull(),
    /** By the clock, from the start to the end. */
    lengthMinutes: integer('length_minutes').notNull(),
    timeZone: text('time_zone').notNull(),
    reminderMinutes: integer('reminder_minutes'),
    isAlarm: integer('is_alarm', { mode: 'boolean' }).notNull().default(false),
    /** As in `activities`. A repeat usually isn't one, but a birthday is. */
    isEvent: integer('is_event', { mode: 'boolean' }).notNull().default(false),
    // The content is copied to each activity. The columns mean the same as in `activities`.
    templateId: text('template_id').references(() => activityTemplates.id, {
      onDelete: 'set null',
    }),
    templateRevision: integer('template_revision').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    moreCategories: text('more_categories').notNull().default(''),
    icon: text('icon'),
    color: text('color'),
    markdown: text('markdown').notNull(),
    durationMinutes: integer('duration_minutes'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [index('recurrence_parts_series_id_index').on(table.seriesId)],
);

/** Single dates that the user deleted from a series. */
export const recurrenceRemovedDates = sqliteTable(
  'recurrence_removed_dates',
  {
    seriesId: text('series_id')
      .notNull()
      .references(() => recurrenceSeries.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
  },
  (table) => [primaryKey({ columns: [table.seriesId, table.date] })],
);
