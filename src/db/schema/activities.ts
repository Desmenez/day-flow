import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

import { activityTemplates, categories } from './templates';

export const ACTIVITY_STATUSES = ['planned', 'in_progress', 'completed', 'skipped'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

/** The revision of an activity the user wrote without a template. Templates start at 1. */
export const OWN_REVISION = 0;

/** One time the user does something. Keeps its own copy of the template's content. */
export const activities = sqliteTable(
  'activities',
  {
    id: text('id').primaryKey(),
    /** Empty once the template has been deleted, or if the user wrote the activity themselves. */
    templateId: text('template_id').references(() => activityTemplates.id, {
      onDelete: 'set null',
    }),
    /** The template's revision when its content was copied, or `OWN_REVISION`. */
    templateRevision: integer('template_revision').notNull(),
    title: text('title').notNull(),
    description: text('description').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    icon: text('icon'),
    color: text('color'),
    /** Exactly as in the template, or as the user wrote it. Ticking a checkbox never changes it. */
    markdown: text('markdown').notNull(),
    durationMinutes: integer('duration_minutes'),
    status: text('status', { enum: ACTIVITY_STATUSES }).notNull(),
    /**
     * When it should happen, as local clock times in `plannedTimeZone`, for example
     * "2026-12-29T18:00". All three are set, or none for an activity never planned.
     */
    plannedStart: text('planned_start'),
    plannedEnd: text('planned_end'),
    /** An IANA name, for example "Asia/Bangkok". */
    plannedTimeZone: text('planned_time_zone'),
    /** How long before the planned start to remind the user. Empty for no reminder. */
    reminderMinutes: integer('reminder_minutes'),
    /** Empty until it is started. */
    startedAt: integer('started_at', { mode: 'timestamp_ms' }),
    /** When it was completed or skipped. */
    finishedAt: integer('finished_at', { mode: 'timestamp_ms' }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (table) => [
    index('activities_template_id_index').on(table.templateId),
    index('activities_status_index').on(table.status),
  ],
);

/** The state of one checkbox in an activity's Markdown. */
export const checklistItems = sqliteTable(
  'checklist_items',
  {
    id: text('id').primaryKey(),
    activityId: text('activity_id')
      .notNull()
      .references(() => activities.id, { onDelete: 'cascade' }),
    /** The checkbox's place in the document, counting from 0. */
    position: integer('position').notNull(),
    /** Empty while it isn't ticked. */
    checkedAt: integer('checked_at', { mode: 'timestamp_ms' }),
  },
  (table) => [
    uniqueIndex('checklist_items_activity_id_position_unique').on(table.activityId, table.position),
  ],
);
