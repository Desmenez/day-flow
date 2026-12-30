import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  /** Empty for the built-in categories, whose names are translated by the app. */
  name: text('name'),
  icon: text('icon').notNull(),
  /** A colour token from the palette, such as `category-cooking`. */
  color: text('color').notNull(),
  sortOrder: integer('sort_order').notNull(),
});

export const activityTemplates = sqliteTable('activity_templates', {
  id: text('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  categoryId: text('category_id')
    .notNull()
    .references(() => categories.id, { onDelete: 'restrict' }),
  /** The IDs of its other categories, with commas. Empty for most. See `category-choice.ts`. */
  moreCategories: text('more_categories').notNull().default(''),
  /** Overrides for the category's icon and colour. */
  icon: text('icon'),
  color: text('color'),
  /** Exactly what the user wrote, including any front matter. */
  markdown: text('markdown').notNull().default(''),
  durationMinutes: integer('duration_minutes'),
  isFavorite: integer('is_favorite', { mode: 'boolean' }).notNull().default(false),
  /** Goes up when the content changes, so scheduled copies can tell they are out of date. */
  revision: integer('revision').notNull().default(1),
  createdAt: integer('created_at', { mode: 'timestamp_ms' }).notNull(),
  updatedAt: integer('updated_at', { mode: 'timestamp_ms' }).notNull(),
});

export const tags = sqliteTable('tags', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  /** Lower-case name, so "Healthy" and "healthy" are one tag. */
  key: text('key').notNull().unique(),
});

export const templateTags = sqliteTable(
  'template_tags',
  {
    templateId: text('template_id')
      .notNull()
      .references(() => activityTemplates.id, { onDelete: 'cascade' }),
    tagId: text('tag_id')
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
  },
  (table) => [primaryKey({ columns: [table.templateId, table.tagId] })],
);
