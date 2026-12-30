import {
  and,
  asc,
  count,
  desc,
  eq,
  exists,
  getTableColumns,
  inArray,
  notExists,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';

import { contains, containsInPlan } from '../contains';
import { inCategory } from '../in-category';
import { activityTemplates, categories, tags, templateTags } from '../schema';
import { runInTransaction } from '../transaction';
import type { Database, Transaction } from '../types';

export type Category = typeof categories.$inferSelect;

export type TemplateInput = {
  title: string;
  description: string;
  categoryId: string;
  /** As in the database. Empty or left out for only one category. */
  moreCategories?: string;
  durationMinutes: number | null;
  tags: string[];
  markdown: string;
};

export type Template = typeof activityTemplates.$inferSelect & { tags: string[] };
export type TemplateSummary = Omit<Template, 'markdown'>;

export type TemplateFilter = { search?: string; categoryId?: string; favoritesOnly?: boolean };

/** Templates from files. Without an ID, a new one is made. */
export type TemplateImport = {
  add: { id?: string; input: TemplateInput }[];
  update: { id: string; input: TemplateInput }[];
};

type Dependencies = { createId: () => string; now?: () => Date };

const { markdown: _markdown, ...summaryColumns } = getTableColumns(activityTemplates);

export function createTemplateRepository(
  db: Database,
  { createId, now = () => new Date() }: Dependencies,
) {
  function readTags(templateIds: string[]): Map<string, string[]> {
    const result = new Map<string, string[]>();
    if (templateIds.length === 0) return result;
    const rows = db
      .select({ templateId: templateTags.templateId, name: tags.name })
      .from(templateTags)
      .innerJoin(tags, eq(tags.id, templateTags.tagId))
      .where(inArray(templateTags.templateId, templateIds))
      .orderBy(asc(templateTags.position))
      .all();
    for (const { templateId, name } of rows) {
      result.set(templateId, [...(result.get(templateId) ?? []), name]);
    }
    return result;
  }

  function writeTags(tx: Transaction, templateId: string, names: string[]) {
    tx.delete(templateTags).where(eq(templateTags.templateId, templateId)).run();

    const unique = new Map(names.map((name) => [name.toLowerCase(), name]));
    [...unique].forEach(([key, name], position) => {
      tx.insert(tags).values({ id: createId(), name, key }).onConflictDoNothing().run();
      const tag = tx.select({ id: tags.id }).from(tags).where(eq(tags.key, key)).get();
      if (!tag) throw new Error('Tag was not saved');
      tx.insert(templateTags).values({ templateId, tagId: tag.id, position }).run();
    });
    removeUnusedTags(tx);
  }

  function removeUnusedTags(tx: Transaction) {
    const uses = tx.select().from(templateTags).where(eq(templateTags.tagId, tags.id));
    tx.delete(tags).where(notExists(uses)).run();
  }

  function insert(
    tx: Transaction,
    { tags: tagNames, moreCategories = '', ...others }: TemplateInput,
    id = createId(),
  ): string {
    const createdAt = now();
    const values = { ...others, moreCategories };
    tx.insert(activityTemplates)
      .values({ id, ...values, createdAt, updatedAt: createdAt })
      .run();
    writeTags(tx, id, tagNames);
    return id;
  }

  function change(
    tx: Transaction,
    id: string,
    { tags: tagNames, moreCategories = '', ...others }: TemplateInput,
  ) {
    const values = { ...others, moreCategories };
    const current = tx.select().from(activityTemplates).where(eq(activityTemplates.id, id)).get();
    if (!current) throw new Error('This template no longer exists');

    const contentChanged = (Object.keys(values) as (keyof typeof values)[]).some(
      (key) => values[key] !== current[key],
    );
    tx.update(activityTemplates)
      .set({
        ...values,
        revision: contentChanged ? current.revision + 1 : current.revision,
        updatedAt: now(),
      })
      .where(eq(activityTemplates.id, id))
      .run();
    writeTags(tx, id, tagNames);
  }

  function matches({ search = '', categoryId, favoritesOnly }: TemplateFilter): SQL | undefined {
    const text = search.trim();
    const matchingTags = db
      .select({ one: sql`1` })
      .from(templateTags)
      .innerJoin(tags, eq(tags.id, templateTags.tagId))
      .where(and(eq(templateTags.templateId, activityTemplates.id), contains(tags.name, text)));
    return and(
      categoryId ? inCategory(activityTemplates, categoryId) : undefined,
      favoritesOnly ? eq(activityTemplates.isFavorite, true) : undefined,
      text
        ? or(
            contains(activityTemplates.title, text),
            contains(activityTemplates.description, text),
            containsInPlan(activityTemplates.markdown, text),
            exists(matchingTags),
          )
        : undefined,
    );
  }

  function withTags<Row extends { id: string }>(rows: Row[]): (Row & { tags: string[] })[] {
    const tagsById = readTags(rows.map((row) => row.id));
    return rows.map((row) => ({ ...row, tags: tagsById.get(row.id) ?? [] }));
  }

  const newestFirst = [desc(activityTemplates.updatedAt), asc(activityTemplates.title)];

  function get(id: string): Template | undefined {
    const row = db.select().from(activityTemplates).where(eq(activityTemplates.id, id)).get();
    return row && { ...row, tags: readTags([id]).get(id) ?? [] };
  }

  return {
    get,

    listCategories(): Category[] {
      return db.select().from(categories).orderBy(asc(categories.sortOrder)).all();
    },

    count(): number {
      return db.select({ value: count() }).from(activityTemplates).get()?.value ?? 0;
    },

    /** Most recently changed first. */
    list(filter: TemplateFilter = {}): TemplateSummary[] {
      const rows = db.select(summaryColumns).from(activityTemplates).where(matches(filter));
      return withTags(rows.orderBy(...newestFirst).all());
    },

    /** The same with their text, for writing or comparing files. */
    listWithText(filter: TemplateFilter = {}): Template[] {
      const rows = db.select().from(activityTemplates).where(matches(filter));
      return withTags(rows.orderBy(...newestFirst).all());
    },

    /** The texts of those with a picture, by ID. The cover of a template is in its text. */
    listTextsWithPhotos(): ReadonlyMap<string, string> {
      const { id, markdown } = activityTemplates;
      const rows = db
        .select({ id, markdown })
        .from(activityTemplates)
        .where(contains(markdown, 'photo:'))
        .all();
      return new Map(rows.map((row) => [row.id, row.markdown]));
    },

    /** Adds one or more templates together: either all are saved or none. */
    create(inputs: TemplateInput[]): string[] {
      return runInTransaction(db, (tx) => inputs.map((input) => insert(tx, input)));
    },

    update(id: string, input: TemplateInput): void {
      runInTransaction(db, (tx) => change(tx, id, input));
    },

    /**
     * Adds and updates templates from files together: either all are saved or none. Returns the
     * IDs of the added ones. One gets a new ID if a template with its own was added meanwhile.
     */
    import({ add, update }: TemplateImport): string[] {
      return runInTransaction(db, (tx) => {
        update.forEach(({ id, input }) => change(tx, id, input));
        return add.map(({ id, input }) => {
          const { id: column } = activityTemplates;
          const isTaken =
            id !== undefined &&
            tx.select({ id: column }).from(activityTemplates).where(eq(column, id)).get();
          return insert(tx, input, isTaken ? undefined : id);
        });
      });
    },

    /** Doesn't count as an edit, so the template keeps its place in the list. */
    setFavorite(id: string, isFavorite: boolean): void {
      db.update(activityTemplates).set({ isFavorite }).where(eq(activityTemplates.id, id)).run();
    },

    /** The copy is a new template: not a favourite, and back at revision 1. */
    duplicate(id: string, title: string): string {
      const source = get(id);
      if (!source) throw new Error('This template no longer exists');
      const { description, categoryId, moreCategories, durationMinutes, markdown } = source;
      return runInTransaction(db, (tx) => {
        const content = {
          title,
          description,
          categoryId,
          moreCategories,
          durationMinutes,
          markdown,
        };
        const copyId = insert(tx, { ...content, tags: source.tags });
        const { icon, color } = source;
        tx.update(activityTemplates)
          .set({ icon, color })
          .where(eq(activityTemplates.id, copyId))
          .run();
        return copyId;
      });
    },

    delete(id: string): void {
      runInTransaction(db, (tx) => {
        tx.delete(activityTemplates).where(eq(activityTemplates.id, id)).run();
        removeUnusedTags(tx);
      });
    },
  };
}

export type TemplateRepository = ReturnType<typeof createTemplateRepository>;
