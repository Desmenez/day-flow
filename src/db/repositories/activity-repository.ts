import { and, asc, count, desc, eq, getTableColumns, isNull, ne } from 'drizzle-orm';

import { activities, activityTemplates, checklistItems, type ActivityStatus } from '../schema';
import { runInTransaction } from '../transaction';
import type { Database, Transaction } from '../types';
import type { Template } from './template-repository';

export type Activity = typeof activities.$inferSelect & {
  /** The template's current revision, or null if the template was deleted. */
  latestRevision: number | null;
};

export type ActivitySummary = Omit<typeof activities.$inferSelect, 'markdown'> & {
  totalItems: number;
  checkedItems: number;
};

export type ChecklistItem = Pick<
  typeof checklistItems.$inferSelect,
  'id' | 'position' | 'checkedAt'
>;

/** Without an ID, the item is new. The order gives the position. */
export type ChecklistItemInput = { id?: string; checkedAt: Date | null };

type Dependencies = { createId: () => string; now?: () => Date };

const { markdown: _markdown, ...summaryColumns } = getTableColumns(activities);

/** The part of a template that an activity keeps its own copy of. */
function copyContent(template: Template) {
  const { title, description, categoryId, icon, color, markdown, durationMinutes } = template;
  return {
    templateRevision: template.revision,
    title,
    description,
    categoryId,
    icon,
    color,
    markdown,
    durationMinutes,
  };
}

export function createActivityRepository(
  db: Database,
  { createId, now = () => new Date() }: Dependencies,
) {
  function insertItems(tx: Transaction, activityId: string, items: ChecklistItemInput[]) {
    items.forEach(({ id = createId(), checkedAt }, position) => {
      tx.insert(checklistItems).values({ id, activityId, position, checkedAt }).run();
    });
  }

  function selectSummaries() {
    return db
      .select({
        ...summaryColumns,
        totalItems: count(checklistItems.id),
        checkedItems: count(checklistItems.checkedAt),
      })
      .from(activities)
      .leftJoin(checklistItems, eq(checklistItems.activityId, activities.id))
      .groupBy(activities.id);
  }

  function finish(tx: Database | Transaction, id: string, status: ActivityStatus) {
    const finishedAt = now();
    tx.update(activities)
      .set({ status, finishedAt, updatedAt: finishedAt })
      .where(and(eq(activities.id, id), eq(activities.status, 'in_progress')))
      .run();
  }

  return {
    get(id: string): Activity | undefined {
      return db
        .select({ ...getTableColumns(activities), latestRevision: activityTemplates.revision })
        .from(activities)
        .leftJoin(activityTemplates, eq(activityTemplates.id, activities.templateId))
        .where(eq(activities.id, id))
        .get();
    },

    /** In document order. */
    listItems(activityId: string): ChecklistItem[] {
      return db
        .select({
          id: checklistItems.id,
          position: checklistItems.position,
          checkedAt: checklistItems.checkedAt,
        })
        .from(checklistItems)
        .where(eq(checklistItems.activityId, activityId))
        .orderBy(asc(checklistItems.position))
        .all();
    },

    /** Most recently started first. */
    listInProgress(): ActivitySummary[] {
      return selectSummaries()
        .where(eq(activities.status, 'in_progress'))
        .orderBy(desc(activities.startedAt))
        .all();
    },

    /** The newest activity still in progress, and the one finished last. */
    findLatest(templateId: string): { current?: ActivitySummary; finished?: ActivitySummary } {
      const ofTemplate = eq(activities.templateId, templateId);
      return {
        current: selectSummaries()
          .where(and(ofTemplate, eq(activities.status, 'in_progress')))
          .orderBy(desc(activities.startedAt))
          .limit(1)
          .get(),
        finished: selectSummaries()
          .where(and(ofTemplate, ne(activities.status, 'in_progress')))
          .orderBy(desc(activities.finishedAt))
          .limit(1)
          .get(),
      };
    },

    /** Copies the template. `checked` has the written state of each checkbox, in order. */
    start(template: Template, checked: boolean[]): string {
      return runInTransaction(db, (tx) => {
        const id = createId();
        const startedAt = now();
        tx.insert(activities)
          .values({
            id,
            templateId: template.id,
            ...copyContent(template),
            status: 'in_progress',
            startedAt,
            createdAt: startedAt,
            updatedAt: startedAt,
          })
          .run();
        const items = checked.map((isChecked) => ({ checkedAt: isChecked ? startedAt : null }));
        insertItems(tx, id, items);
        return id;
      });
    },

    /**
     * Ticks or unticks a checkbox. Does nothing if the activity is finished, so a
     * second tap that arrives just after it completes isn't an error.
     */
    toggleItem(
      activityId: string,
      position: number,
      { completeWhenAllChecked }: { completeWhenAllChecked: boolean },
    ): void {
      runInTransaction(db, (tx) => {
        const item = tx
          .select({ id: checklistItems.id, checkedAt: checklistItems.checkedAt })
          .from(checklistItems)
          .innerJoin(activities, eq(activities.id, checklistItems.activityId))
          .where(
            and(
              eq(checklistItems.activityId, activityId),
              eq(checklistItems.position, position),
              eq(activities.status, 'in_progress'),
            ),
          )
          .get();
        if (!item) return;

        const checkedAt = item.checkedAt ? null : now();
        tx.update(checklistItems).set({ checkedAt }).where(eq(checklistItems.id, item.id)).run();

        if (!checkedAt || !completeWhenAllChecked) return;
        const unchecked = tx
          .select({ value: count() })
          .from(checklistItems)
          .where(and(eq(checklistItems.activityId, activityId), isNull(checklistItems.checkedAt)))
          .get();
        if (unchecked?.value === 0) finish(tx, activityId, 'completed');
      });
    },

    complete(id: string): void {
      finish(db, id, 'completed');
    },

    skip(id: string): void {
      finish(db, id, 'skipped');
    },

    /** Undoes completing or skipping. Ticks are as they were. */
    reopen(id: string): void {
      db.update(activities)
        .set({ status: 'in_progress', finishedAt: null, updatedAt: now() })
        .where(eq(activities.id, id))
        .run();
    },

    /** Replaces the activity's copy with the template's current content. */
    updateFromTemplate(id: string, template: Template, items: ChecklistItemInput[]): void {
      runInTransaction(db, (tx) => {
        const updated = tx
          .update(activities)
          .set({ ...copyContent(template), updatedAt: now() })
          .where(and(eq(activities.id, id), eq(activities.status, 'in_progress')))
          .returning({ id: activities.id })
          .all();
        if (updated.length === 0) throw new Error('This activity is finished or was deleted');
        tx.delete(checklistItems).where(eq(checklistItems.activityId, id)).run();
        insertItems(tx, id, items);
      });
    },

    delete(id: string): void {
      db.delete(activities).where(eq(activities.id, id)).run();
    },
  };
}

export type ActivityRepository = ReturnType<typeof createActivityRepository>;
