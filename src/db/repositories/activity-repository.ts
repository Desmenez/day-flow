import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gte,
  inArray,
  isNull,
  lt,
  sql,
} from 'drizzle-orm';

import {
  activities,
  activityTemplates,
  checklistItems,
  OWN_REVISION,
  type ActivityStatus,
} from '../schema';
import { runInTransaction } from '../transaction';
import type { Database, Transaction } from '../types';
import type { WallTime } from '@/utils/wall-time';
import type { Template } from './template-repository';

export type Activity = typeof activities.$inferSelect & {
  /** The template's current revision, or null if the template was deleted. */
  latestRevision: number | null;
};

export type ActivitySummary = Omit<typeof activities.$inferSelect, 'markdown'> & {
  totalItems: number;
  checkedItems: number;
};

/** When an activity should happen, by the clock in `timeZone`. */
export type Plan = { start: WallTime; end: WallTime; timeZone: string };

export type ChecklistItem = Pick<
  typeof checklistItems.$inferSelect,
  'id' | 'position' | 'checkedAt'
>;

/** Without an ID, the item is new. The order gives the position. */
export type ChecklistItemInput = { id?: string; checkedAt: Date | null };

const UNFINISHED = ['planned', 'in_progress'] as const satisfies ActivityStatus[];
const FINISHED = ['completed', 'skipped'] as const satisfies ActivityStatus[];

type Dependencies = { createId: () => string; now?: () => Date };

const { markdown: _markdown, ...summaryColumns } = getTableColumns(activities);

/** What the user writes for an activity without a template. */
export type OwnContent = Pick<Activity, 'title' | 'categoryId' | 'markdown'>;

/** Whether the user wrote it without a template. */
export const isOwn = ({ templateRevision }: Pick<Activity, 'templateRevision'>) =>
  templateRevision === OWN_REVISION;

/** The part of a template that an activity keeps its own copy of. */
function copyContent(template: Template) {
  const { title, description, categoryId, icon, color, markdown, durationMinutes } = template;
  return {
    templateId: template.id,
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

function ownContent({ title, categoryId, markdown }: OwnContent) {
  return {
    templateId: null,
    templateRevision: OWN_REVISION,
    title,
    description: '',
    categoryId,
    icon: null,
    color: null,
    markdown,
    // The planned time says how long it takes.
    durationMinutes: null,
  };
}

const planColumns = ({ start, end, timeZone }: Plan) => ({
  plannedStart: start,
  plannedEnd: end,
  plannedTimeZone: timeZone,
});

type PlanColumns = ReturnType<typeof planColumns> & { reminderMinutes: number | null };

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

  /** Saves an activity. `checked` has the written state of each checkbox, in order. */
  function insertActivity(
    content: ReturnType<typeof copyContent> | ReturnType<typeof ownContent>,
    checked: boolean[],
    values: Pick<typeof activities.$inferInsert, 'status' | 'startedAt'> & Partial<PlanColumns>,
    createdAt: Date,
  ): string {
    return runInTransaction(db, (tx) => {
      const id = createId();
      tx.insert(activities)
        .values({
          id,
          ...content,
          ...values,
          createdAt,
          updatedAt: createdAt,
        })
        .run();
      const items = checked.map((isChecked) => ({ checkedAt: isChecked ? createdAt : null }));
      insertItems(tx, id, items);
      return id;
    });
  }

  function finish(
    tx: Database | Transaction,
    id: string,
    status: (typeof FINISHED)[number],
    from: readonly ActivityStatus[],
  ) {
    const finishedAt = now();
    tx.update(activities)
      .set({ status, finishedAt, updatedAt: finishedAt })
      .where(and(eq(activities.id, id), inArray(activities.status, from)))
      .run();
  }

  /** Replaces an unfinished activity's text and checkboxes. A template only updates its copies. */
  function replaceContent(
    id: string,
    content: ReturnType<typeof copyContent> | ReturnType<typeof ownContent>,
    items: ChecklistItemInput[],
  ) {
    const { templateId } = content;
    runInTransaction(db, (tx) => {
      const updated = tx
        .update(activities)
        .set({ ...content, updatedAt: now() })
        .where(
          and(
            eq(activities.id, id),
            inArray(activities.status, UNFINISHED),
            templateId === null
              ? eq(activities.templateRevision, OWN_REVISION)
              : eq(activities.templateId, templateId),
          ),
        )
        .returning({ id: activities.id })
        .all();
      if (updated.length === 0) throw new Error('This activity is finished or was deleted');
      tx.delete(checklistItems).where(eq(checklistItems.activityId, id)).run();
      insertItems(tx, id, items);
    });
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

    /** Planned and not started. Ordered by the clock, so not exact across time zones. */
    listPlanned(): ActivitySummary[] {
      return selectSummaries()
        .where(eq(activities.status, 'planned'))
        .orderBy(asc(activities.plannedStart), asc(activities.createdAt))
        .all();
    },

    /**
     * Everything with a planned start from `from` up to, but not including, `to`, whatever
     * its status. Compares clock times and ignores time zones, so ask for a few days extra.
     */
    listPlannedBetween(from: WallTime, to: WallTime): ActivitySummary[] {
      return selectSummaries()
        .where(and(gte(activities.plannedStart, from), lt(activities.plannedStart, to)))
        .orderBy(asc(activities.plannedStart), asc(activities.createdAt))
        .all();
    },

    /** Most recently completed or skipped first. */
    listFinishedSince(since: Date): ActivitySummary[] {
      return selectSummaries()
        .where(and(inArray(activities.status, FINISHED), gte(activities.finishedAt, since)))
        .orderBy(desc(activities.finishedAt))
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
          .where(and(ofTemplate, inArray(activities.status, FINISHED)))
          .orderBy(desc(activities.finishedAt))
          .limit(1)
          .get(),
      };
    },

    /** Copies the template and starts now, without a planned time. */
    start(template: Template, checked: boolean[]): string {
      const startedAt = now();
      return insertActivity(
        copyContent(template),
        checked,
        { status: 'in_progress', startedAt },
        startedAt,
      );
    },

    /** Copies the template, to be started later. */
    schedule(
      template: Template,
      checked: boolean[],
      plan: Plan,
      reminderMinutes: number | null,
    ): string {
      const values = { status: 'planned', ...planColumns(plan), reminderMinutes } as const;
      return insertActivity(copyContent(template), checked, values, now());
    },

    /** Plans an activity that the user wrote without a template. */
    scheduleOwn(
      content: OwnContent,
      checked: boolean[],
      plan: Plan,
      reminderMinutes: number | null,
    ): string {
      const values = { status: 'planned', ...planColumns(plan), reminderMinutes } as const;
      return insertActivity(ownContent(content), checked, values, now());
    },

    /** Changes the time and reminder of an activity that hasn't been started. */
    changePlan(id: string, plan: Plan, reminderMinutes: number | null): void {
      const changed = db
        .update(activities)
        .set({ ...planColumns(plan), reminderMinutes, updatedAt: now() })
        .where(and(eq(activities.id, id), eq(activities.status, 'planned')))
        .returning({ id: activities.id })
        .all();
      if (changed.length === 0) throw new Error('This activity was started, finished or deleted');
    },

    /** Starts a planned activity. Keeps its planned time. */
    startPlanned(id: string): void {
      const startedAt = now();
      db.update(activities)
        .set({ status: 'in_progress', startedAt, updatedAt: startedAt })
        .where(and(eq(activities.id, id), eq(activities.status, 'planned')))
        .run();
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
        if (unchecked?.value === 0) finish(tx, activityId, 'completed', ['in_progress']);
      });
    },

    complete(id: string): void {
      finish(db, id, 'completed', ['in_progress']);
    },

    /** Also for an activity that was never started. */
    skip(id: string): void {
      finish(db, id, 'skipped', UNFINISHED);
    },

    /** Undoes completing or skipping. Goes back to planned if it was never started. */
    reopen(id: string): void {
      db.update(activities)
        .set({
          status: sql`CASE WHEN ${activities.startedAt} IS NULL THEN 'planned' ELSE 'in_progress' END`,
          finishedAt: null,
          updatedAt: now(),
        })
        .where(and(eq(activities.id, id), inArray(activities.status, FINISHED)))
        .run();
    },

    /** Replaces the activity's copy with the template's current content. Its plan stays. */
    updateFromTemplate(id: string, template: Template, items: ChecklistItemInput[]): void {
      replaceContent(id, copyContent(template), items);
    },

    /** Changes the text of an activity the user wrote. Its plan stays. */
    changeOwn(id: string, content: OwnContent, items: ChecklistItemInput[]): void {
      replaceContent(id, ownContent(content), items);
    },

    delete(id: string): void {
      db.delete(activities).where(eq(activities.id, id)).run();
    },
  };
}

export type ActivityRepository = ReturnType<typeof createActivityRepository>;
