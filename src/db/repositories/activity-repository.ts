import {
  and,
  asc,
  between,
  count,
  desc,
  eq,
  getTableColumns,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lt,
  ne,
  or,
  sql,
} from 'drizzle-orm';

import { contains, containsInPlan } from '../contains';
import { inCategory } from '../in-category';
import {
  activities,
  activityTemplates,
  checklistItems,
  OWN_REVISION,
  recurrenceParts,
  recurrenceRemovedDates,
  type ActivityStatus,
} from '../schema';
import { runInTransaction } from '../transaction';
import type { Database, Transaction } from '../types';
import type { WallTime } from '@/utils/wall-time';
import { deleteEntries, endEntries, moveEntries } from './mini-app-entries';
import { readOccurrenceId, toOccurrence, type Repeat } from './occurrences';
import {
  addSeries,
  changePartsContent,
  changePartsPlan,
  endSeries,
  findPart,
  type SeriesPartSummary,
} from './series';
import type { Template } from './template-repository';

export type Activity = typeof activities.$inferSelect & {
  /** The template's current revision, or null if the template was deleted. */
  latestRevision: number | null;
  /** False for a date of a repeat that wasn't started, skipped or changed separately. */
  hasRow: boolean;
};

export type ActivitySummary = Omit<typeof activities.$inferSelect, 'markdown'> & {
  totalItems: number;
  checkedItems: number;
};

/** Which finished activities to list. Without a status, both completed and skipped ones. */
export type HistoryFilter = {
  search?: string;
  categoryId?: string;
  status?: FinishedStatus;
  templateId?: string;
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
export type FinishedStatus = (typeof FINISHED)[number];

type Dependencies = {
  createId: () => string;
  /** The checkboxes in a text, and whether each is written as ticked. */
  readChecks: (markdown: string) => boolean[];
  now?: () => Date;
};

const { markdown: _markdown, ...summaryColumns } = getTableColumns(activities);

/** What the user writes for an activity without a template. */
export type OwnContent = Pick<Activity, 'title' | 'categoryId' | 'markdown'> &
  Partial<Pick<Activity, 'moreCategories'>>;

/** Whether the user wrote it without a template. */
export const isOwn = ({ templateRevision }: Pick<Activity, 'templateRevision'>) =>
  templateRevision === OWN_REVISION;

/** The part of a template that an activity keeps its own copy of. */
function copyContent(template: Template): Content {
  const { title, description, categoryId, moreCategories } = template;
  const { icon, color, markdown, durationMinutes } = template;
  return {
    templateId: template.id,
    templateRevision: template.revision,
    title,
    description,
    categoryId,
    moreCategories,
    icon,
    color,
    markdown,
    durationMinutes,
  };
}

function ownContent({ title, categoryId, moreCategories = '', markdown }: OwnContent): Content {
  return {
    templateId: null,
    templateRevision: OWN_REVISION,
    title,
    description: '',
    categoryId,
    moreCategories,
    icon: null,
    color: null,
    markdown,
    // The planned time says how long it takes.
    durationMinutes: null,
  };
}

/** An activity to plan: a copy of a template, or one the user wrote. */
export type NewActivity = {
  when: Plan;
  reminderMinutes: number | null;
  repeat: Repeat | null;
  isEvent?: boolean;
  isAlarm?: boolean;
} & ({ template: Template; own?: undefined } | { template?: undefined; own: OwnContent });

const planColumns = ({ start, end, timeZone }: Plan) => ({
  plannedStart: start,
  plannedEnd: end,
  plannedTimeZone: timeZone,
});

/** What an activity or a repeat has its own copy of. */
export type Content = Pick<
  typeof activities.$inferSelect,
  | 'templateId'
  | 'templateRevision'
  | 'title'
  | 'description'
  | 'categoryId'
  | 'moreCategories'
  | 'icon'
  | 'color'
  | 'markdown'
  | 'durationMinutes'
>;

type PlanColumns = ReturnType<typeof planColumns> & {
  reminderMinutes: number | null;
  isEvent: boolean;
  isAlarm: boolean;
};

/** Dates of a repeat that have their own row but weren't started, from `from` on. */
const plannedFrom = (seriesId: string, from: string) =>
  and(
    eq(activities.seriesId, seriesId),
    gte(activities.occurrenceDate, from),
    eq(activities.status, 'planned'),
  );

export function createActivityRepository(
  db: Database | Transaction,
  { createId, readChecks, now = () => new Date() }: Dependencies,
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

  /**
   * Gives a date of a repeat its own row, so that it can be started, skipped or changed.
   * Does nothing for an activity that has one.
   */
  function addRow(tx: Transaction, id: string) {
    const key = readOccurrenceId(id);
    if (!key) return;
    const row = tx
      .select({ id: activities.id })
      .from(activities)
      .where(eq(activities.id, id))
      .get();
    const part = row ? undefined : findPart(tx, key.seriesId, key.date);
    if (!part) return;
    const createdAt = now();
    tx.insert(activities)
      .values({ ...toOccurrence(part, key.date), createdAt, updatedAt: createdAt })
      .run();
    insertItems(
      tx,
      id,
      readChecks(part.markdown).map((isChecked) => ({ checkedAt: isChecked ? createdAt : null })),
    );
  }

  /** Saves an activity, or a repeat and returns the ID of its first date. */
  function plan(
    tx: Transaction,
    content: Content,
    checked: boolean[],
    when: Plan,
    reminderMinutes: number | null,
    repeat: Repeat | null,
    isEvent: boolean,
    isAlarm: boolean,
  ): string {
    if (repeat) {
      return addSeries(
        tx,
        { createId, now },
        content,
        when,
        reminderMinutes,
        repeat,
        isEvent,
        isAlarm,
      );
    }
    const reminder = { reminderMinutes, isAlarm };
    const values = { status: 'planned', ...planColumns(when), ...reminder, isEvent } as const;
    return insertActivity(tx, content, checked, values, now());
  }

  /** Saves an activity. `checked` has the written state of each checkbox, in order. */
  function insertActivity(
    tx: Transaction,
    content: Content,
    checked: boolean[],
    values: Pick<typeof activities.$inferInsert, 'status' | 'startedAt'> & Partial<PlanColumns>,
    createdAt: Date,
  ): string {
    const id = createId();
    tx.insert(activities)
      .values({ id, ...content, ...values, createdAt, updatedAt: createdAt })
      .run();
    const items = checked.map((isChecked) => ({ checkedAt: isChecked ? createdAt : null }));
    insertItems(tx, id, items);
    return id;
  }

  function finish(
    tx: Database | Transaction,
    id: string,
    status: FinishedStatus,
    from: readonly ActivityStatus[],
  ) {
    const finishedAt = now();
    tx.update(activities)
      .set({ status, finishedAt, updatedAt: finishedAt })
      .where(and(eq(activities.id, id), inArray(activities.status, from)))
      .run();
  }

  /**
   * Lets a date of a repeat follow it again if nothing about it was changed. Otherwise, one
   * that was skipped and reopened would be left behind when the repeat changes.
   */
  function removeUnchangedRow(tx: Transaction, row: typeof activities.$inferSelect) {
    const { seriesId, occurrenceDate } = row;
    const part = seriesId && occurrenceDate ? findPart(tx, seriesId, occurrenceDate) : undefined;
    if (!part || !occurrenceDate) return;
    const {
      createdAt: _created,
      updatedAt: _updated,
      ...original
    } = toOccurrence(part, occurrenceDate);
    const isSame = (Object.keys(original) as (keyof typeof original)[]).every(
      (key) => original[key] === row[key],
    );
    if (isSame) tx.delete(activities).where(eq(activities.id, row.id)).run();
  }

  /**
   * Replaces an unfinished activity's text and checkboxes. A template only updates its copies. The
   * user's own text can replace a copy too, which then no longer follows its template.
   */
  function replaceContent(id: string, content: Content, items: ChecklistItemInput[]) {
    const { templateId } = content;
    runInTransaction(db, (tx) => {
      addRow(tx, id);
      const updated = tx
        .update(activities)
        .set({ ...content, updatedAt: now() })
        .where(
          and(
            eq(activities.id, id),
            inArray(activities.status, UNFINISHED),
            templateId === null ? undefined : eq(activities.templateId, templateId),
          ),
        )
        .returning({ id: activities.id })
        .all();
      if (updated.length === 0) throw new Error('This activity is finished or was deleted');
      tx.delete(checklistItems).where(eq(checklistItems.activityId, id)).run();
      insertItems(tx, id, items);
    });
  }

  function getRow(id: string): Activity | undefined {
    const row = db
      .select({ ...getTableColumns(activities), latestRevision: activityTemplates.revision })
      .from(activities)
      .leftJoin(activityTemplates, eq(activityTemplates.id, activities.templateId))
      .where(eq(activities.id, id))
      .get();
    return row && { ...row, hasRow: true };
  }

  /** The part of a repeat that an activity without its own row comes from. */
  function getPart(id: string) {
    const key = readOccurrenceId(id);
    return key && findPart(db, key.seriesId, key.date);
  }

  /** Without `isEvent` or `isAlarm`, that stays as it is. */
  function setPlan(
    tx: Transaction,
    id: string,
    when: Plan,
    reminderMinutes: number | null,
    isEvent?: boolean,
    isAlarm?: boolean,
  ) {
    addRow(tx, id);
    const changed = tx
      .update(activities)
      .set({ ...planColumns(when), reminderMinutes, isEvent, isAlarm, updatedAt: now() })
      .where(and(eq(activities.id, id), eq(activities.status, 'planned')))
      .returning({ id: activities.id })
      .all();
    if (changed.length === 0) throw new Error('This activity was started, finished or deleted');
  }

  return {
    /** Also finds a date of a repeat that has no row yet. */
    get(id: string): Activity | undefined {
      const row = getRow(id);
      if (row) return row;
      const key = readOccurrenceId(id);
      const part = getPart(id);
      if (!key || !part) return undefined;
      const template = part.templateId
        ? db
            .select({ revision: activityTemplates.revision })
            .from(activityTemplates)
            .where(eq(activityTemplates.id, part.templateId))
            .get()
        : undefined;
      const latestRevision = template?.revision ?? null;
      return { ...toOccurrence(part, key.date), latestRevision, hasRow: false };
    },

    /** In document order. */
    listItems(activityId: string): ChecklistItem[] {
      const part = getRow(activityId) ? undefined : getPart(activityId);
      if (part) {
        return readChecks(part.markdown).map((isChecked, position) => ({
          id: `${activityId}/${position}`,
          position,
          checkedAt: isChecked ? part.createdAt : null,
        }));
      }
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

    /**
     * Planned and not started. Ordered by the clock, so not exact across time zones. Dates of
     * repeats are only here if they have their own row: see `features/activities/repeats.ts`.
     */
    listPlanned(): ActivitySummary[] {
      return selectSummaries()
        .where(eq(activities.status, 'planned'))
        .orderBy(asc(activities.plannedStart), asc(activities.createdAt))
        .all();
    },

    /**
     * Events with a row that aren't finished and end after `from`, in time order. Compares clock
     * times and ignores time zones, as below.
     */
    listEvents(from: WallTime): ActivitySummary[] {
      return selectSummaries()
        .where(
          and(
            eq(activities.isEvent, true),
            inArray(activities.status, UNFINISHED),
            gt(activities.plannedEnd, from),
          ),
        )
        .orderBy(asc(activities.plannedStart), asc(activities.createdAt))
        .all();
    },

    /**
     * Everything with a row that is planned for some time between `from` and `to`, whatever its
     * status. So also a trip that began long before. Compares clock times and ignores time zones, so ask for a few days extra.
     */
    listPlannedBetween(from: WallTime, to: WallTime): ActivitySummary[] {
      return selectSummaries()
        .where(and(gt(activities.plannedEnd, from), lt(activities.plannedStart, to)))
        .orderBy(asc(activities.plannedStart), asc(activities.createdAt))
        .all();
    },

    /** Finished without ever having a planned time, and started between these moments. */
    listUnplannedBetween(from: Date, to: Date): ActivitySummary[] {
      return selectSummaries()
        .where(
          and(
            isNull(activities.plannedStart),
            inArray(activities.status, FINISHED),
            gte(activities.startedAt, from),
            lt(activities.startedAt, to),
          ),
        )
        .orderBy(asc(activities.startedAt))
        .all();
    },

    /** The texts of these activities with a row, but only those with one of the words. */
    listTextsWith(words: readonly string[], ids: readonly string[]): ReadonlyMap<string, string> {
      if (ids.length === 0) return new Map();
      const { id, markdown } = activities;
      const rows = db
        .select({ id, markdown })
        .from(activities)
        .where(and(inArray(id, [...ids]), or(...words.map((word) => like(markdown, `%${word}%`)))))
        .all();
      return new Map(rows.map((row) => [row.id, row.markdown]));
    },

    /**
     * The texts of these activities, but only those with a picture. Lists don't read texts, and
     * the cover of an activity is in its text.
     */
    listTextsWithPhotos(ids: readonly string[]): ReadonlyMap<string, string> {
      const texts = new Map<string, string>();
      if (ids.length === 0) return texts;
      const { markdown } = activities;
      const rows = db
        .select({
          id: activities.id,
          markdown: sql<string | null>`case when ${markdown} like '%photo:%' then ${markdown} end`,
        })
        .from(activities)
        .where(inArray(activities.id, [...ids]))
        .all();
      for (const row of rows) if (row.markdown) texts.set(row.id, row.markdown);

      const withRow = new Set(rows.map(({ id }) => id));
      const { seriesId, startDate, endDate } = recurrenceParts;
      const parts = db
        .select({ seriesId, startDate, endDate, markdown: recurrenceParts.markdown })
        .from(recurrenceParts)
        .where(like(recurrenceParts.markdown, '%photo:%'))
        .all();
      if (parts.length === 0) return texts;
      for (const id of ids) {
        const key = withRow.has(id) ? undefined : readOccurrenceId(id);
        const part =
          key &&
          parts.find(
            (other) =>
              other.seriesId === key.seriesId &&
              other.startDate <= key.date &&
              (other.endDate === null || other.endDate >= key.date),
          );
        if (part) texts.set(id, part.markdown);
      }
      return texts;
    },

    /**
     * Which of these activities have a text anywhere: in the title, the description or the plan.
     * Also finds dates of repeats that have no row yet.
     */
    listMatching(ids: readonly string[], search: string): ReadonlySet<string> {
      const text = search.trim();
      if (!text || ids.length === 0) return new Set(ids);
      const matches = (table: typeof activities | typeof recurrenceParts) =>
        or(
          contains(table.title, text),
          contains(table.description, text),
          containsInPlan(table.markdown, text),
        );
      const rows = db
        .select({ id: activities.id, isMatch: sql<number>`${matches(activities)}` })
        .from(activities)
        .where(inArray(activities.id, [...ids]))
        .all();
      const found = new Set(rows.flatMap(({ id, isMatch }) => (isMatch ? id : [])));
      const withRow = new Set(rows.map(({ id }) => id));
      const { seriesId, startDate, endDate } = recurrenceParts;
      const parts = db
        .select({ seriesId, startDate, endDate })
        .from(recurrenceParts)
        .where(matches(recurrenceParts))
        .all();
      for (const id of ids) {
        const key = withRow.has(id) ? undefined : readOccurrenceId(id);
        const isInPart = parts.some(
          (part) =>
            part.seriesId === key?.seriesId &&
            part.startDate <= key.date &&
            (part.endDate === null || part.endDate >= key.date),
        );
        if (isInPart) found.add(id);
      }
      return found;
    },

    /** Most recently completed or skipped first. */
    listFinishedSince(since: Date): ActivitySummary[] {
      return selectSummaries()
        .where(and(inArray(activities.status, FINISHED), gte(activities.finishedAt, since)))
        .orderBy(desc(activities.finishedAt))
        .all();
    },

    /**
     * Completed and skipped activities, most recently finished first. Includes those without a
     * planned time and those whose template was deleted.
     */
    listFinished(
      { search = '', categoryId, status, templateId }: HistoryFilter,
      limit: number,
    ): ActivitySummary[] {
      const text = search.trim();
      const newestFirst = [desc(activities.finishedAt), asc(activities.id)];
      // Only the steps of the listed activities are counted, which matters after years of use.
      const listed = db
        .select({ id: activities.id })
        .from(activities)
        .where(
          and(
            inArray(activities.status, status ? [status] : FINISHED),
            categoryId ? inCategory(activities, categoryId) : undefined,
            templateId ? eq(activities.templateId, templateId) : undefined,
            text
              ? or(
                  contains(activities.title, text),
                  contains(activities.description, text),
                  containsInPlan(activities.markdown, text),
                )
              : undefined,
          ),
        )
        .orderBy(...newestFirst)
        .limit(limit);
      return selectSummaries()
        .where(inArray(activities.id, listed))
        .orderBy(...newestFirst)
        .all();
    },

    /** How many times something from this template was completed or skipped. */
    countFinished(templateId: string): number {
      const row = db
        .select({ value: count() })
        .from(activities)
        .where(and(eq(activities.templateId, templateId), inArray(activities.status, FINISHED)))
        .get();
      return row?.value ?? 0;
    },

    /** How many activities were completed, without those that were skipped. */
    countCompleted(): number {
      const row = db
        .select({ value: count() })
        .from(activities)
        .where(eq(activities.status, 'completed'))
        .get();
      return row?.value ?? 0;
    },

    /** Dates of a repeat that were completed or skipped. The latest date first. */
    listFinishedDates(seriesId: string, limit: number): ActivitySummary[] {
      return selectSummaries()
        .where(and(eq(activities.seriesId, seriesId), inArray(activities.status, FINISHED)))
        .orderBy(desc(activities.occurrenceDate))
        .limit(limit)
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
      const values = { status: 'in_progress', startedAt } as const;
      return runInTransaction(db, (tx) =>
        insertActivity(tx, copyContent(template), checked, values, startedAt),
      );
    },

    /** Every part of every repeat, in order of date. */
    listParts(): SeriesPartSummary[] {
      const { markdown: _text, ...columns } = getTableColumns(recurrenceParts);
      return db.select(columns).from(recurrenceParts).orderBy(asc(recurrenceParts.startDate)).all();
    },

    /** Dates of a repeat that have their own row or were deleted, from `from` to `to`. */
    listTakenDates(seriesId: string, from: string, to: string): ReadonlySet<string> {
      const withRow = db
        .select({ date: activities.occurrenceDate })
        .from(activities)
        .where(and(eq(activities.seriesId, seriesId), between(activities.occurrenceDate, from, to)))
        .all();
      const { date, seriesId: ofSeries } = recurrenceRemovedDates;
      const removed = db
        .select({ date })
        .from(recurrenceRemovedDates)
        .where(and(eq(ofSeries, seriesId), between(date, from, to)))
        .all();
      return new Set([...withRow, ...removed].flatMap((row) => row.date ?? []));
    },

    /** Dates from `from` on that the user changed separately and hasn't started. */
    countChanged(seriesId: string, from: string): number {
      const row = db
        .select({ value: count() })
        .from(activities)
        .where(plannedFrom(seriesId, from))
        .get();
      return row?.value ?? 0;
    },

    /** Copies the template, to be started later. */
    schedule(
      template: Template,
      checked: boolean[],
      when: Plan,
      reminderMinutes: number | null,
      repeat: Repeat | null = null,
      isEvent = false,
      isAlarm = false,
    ): string {
      return runInTransaction(db, (tx) =>
        plan(tx, copyContent(template), checked, when, reminderMinutes, repeat, isEvent, isAlarm),
      );
    },

    /** Plans an activity that the user wrote without a template. */
    scheduleOwn(
      content: OwnContent,
      checked: boolean[],
      when: Plan,
      reminderMinutes: number | null,
      repeat: Repeat | null = null,
      isEvent = false,
      isAlarm = false,
    ): string {
      return runInTransaction(db, (tx) =>
        plan(tx, ownContent(content), checked, when, reminderMinutes, repeat, isEvent, isAlarm),
      );
    },

    /**
     * Plans another activity with the text of this one, whatever became of it. A copy of a
     * template still follows it. `markdown` is the text without its ticks. Returns the new ID.
     */
    scheduleCopy(
      id: string,
      markdown: string,
      when: Plan,
      reminderMinutes: number | null,
      repeat: Repeat | null = null,
      isEvent = false,
      isAlarm = false,
    ): string {
      const source = getRow(id) ?? getPart(id);
      if (!source) throw new Error('This activity no longer exists');
      const { templateId, templateRevision, title, description, categoryId } = source;
      const { moreCategories, icon, color, durationMinutes } = source;
      const copied = { templateId, templateRevision, title, description, categoryId };
      const content = { ...copied, moreCategories, icon, color, durationMinutes, markdown };
      const checked = readChecks(markdown);
      return runInTransaction(db, (tx) =>
        plan(tx, content, checked, when, reminderMinutes, repeat, isEvent, isAlarm),
      );
    },

    /**
     * Plans several activities together: either all are saved or none. The checkboxes are as
     * written in each text. Returns their IDs.
     */
    scheduleAll(items: readonly NewActivity[]): string[] {
      return runInTransaction(db, (tx) =>
        items.map(
          ({ template, own, when, reminderMinutes, repeat, isEvent = false, isAlarm = false }) => {
            const content = template ? copyContent(template) : ownContent(own);
            const checked = readChecks(content.markdown);
            return plan(tx, content, checked, when, reminderMinutes, repeat, isEvent, isAlarm);
          },
        ),
      );
    },

    /** Changes the time and reminder of one activity that hasn't been started. */
    changePlan(
      id: string,
      when: Plan,
      reminderMinutes: number | null,
      isEvent?: boolean,
      isAlarm?: boolean,
    ): void {
      runInTransaction(db, (tx) => setPlan(tx, id, when, reminderMinutes, isEvent, isAlarm));
    },

    /** Makes a planned activity repeat. Returns the ID of the first date, which replaces it. */
    startRepeating(
      id: string,
      when: Plan,
      reminderMinutes: number | null,
      repeat: Repeat,
      isEvent = false,
      isAlarm = false,
    ): string {
      return runInTransaction(db, (tx) => {
        const removed = tx
          .delete(activities)
          .where(
            and(
              eq(activities.id, id),
              eq(activities.status, 'planned'),
              isNull(activities.seriesId),
            ),
          )
          .returning()
          .all();
        const [activity] = removed;
        if (!activity) throw new Error('This activity was started, finished or deleted');
        const { templateId, templateRevision, title, description, categoryId } = activity;
        const { moreCategories, icon, color, markdown, durationMinutes } = activity;
        const copied = { templateId, templateRevision, title, description, categoryId };
        const content = { ...copied, moreCategories, icon, color, markdown, durationMinutes };
        const dependencies = { createId, now };
        const firstId = addSeries(
          tx,
          dependencies,
          content,
          when,
          reminderMinutes,
          repeat,
          isEvent,
          isAlarm,
        );
        moveEntries(tx, id, firstId);
        return firstId;
      });
    },

    /**
     * Changes the time, reminder and pattern of a repeat, from the date `from` on. Dates with
     * their own row stay as they are. `from` has to be one of its dates.
     */
    changeSeriesPlan(
      seriesId: string,
      from: string,
      when: Plan,
      reminderMinutes: number | null,
      repeat: Repeat,
      isEvent?: boolean,
      isAlarm?: boolean,
    ): void {
      const dependencies = { createId, now };
      runInTransaction(db, (tx) =>
        changePartsPlan(
          tx,
          dependencies,
          seriesId,
          from,
          when,
          reminderMinutes,
          repeat,
          isEvent,
          isAlarm,
        ),
      );
    },

    /**
     * Changes the text of a repeat from the date `from` on, for dates without their own row. They
     * no longer follow a template then.
     */
    changeOwnSeries(seriesId: string, from: string, content: OwnContent): void {
      runInTransaction(db, (tx) =>
        changePartsContent(tx, { createId, now }, seriesId, from, ownContent(content)),
      );
    },

    /** The same with the template's current content. */
    updateSeriesFromTemplate(seriesId: string, from: string, template: Template): void {
      runInTransaction(db, (tx) =>
        changePartsContent(tx, { createId, now }, seriesId, from, copyContent(template)),
      );
    },

    /** Keeps this activity with this plan, and deletes the later dates that weren't started. */
    stopRepeating(
      id: string,
      when: Plan,
      reminderMinutes: number | null,
      isEvent?: boolean,
      isAlarm?: boolean,
    ): void {
      const key = readOccurrenceId(id);
      if (!key) throw new Error('This activity does not repeat');
      runInTransaction(db, (tx) => {
        setPlan(tx, id, when, reminderMinutes, isEvent, isAlarm);
        tx.delete(activities)
          .where(and(plannedFrom(key.seriesId, key.date), ne(activities.id, id)))
          .run();
        endSeries(tx, { createId, now }, key.seriesId, key.date);
        endEntries(tx, key.seriesId, key.date);
      });
    },

    /**
     * Deletes the dates from `from` on that weren't started, also those changed separately, and
     * the opened activity itself. Others that were started or finished stay.
     */
    deleteSeriesFrom(seriesId: string, from: string, openedId: string): void {
      runInTransaction(db, (tx) => {
        tx.delete(activities)
          .where(or(plannedFrom(seriesId, from), eq(activities.id, openedId)))
          .run();
        endSeries(tx, { createId, now }, seriesId, from);
        endEntries(tx, seriesId, from);
      });
    },

    /** Starts a planned activity. Keeps its planned time. */
    startPlanned(id: string): void {
      runInTransaction(db, (tx) => {
        addRow(tx, id);
        const startedAt = now();
        tx.update(activities)
          .set({ status: 'in_progress', startedAt, updatedAt: startedAt })
          .where(and(eq(activities.id, id), eq(activities.status, 'planned')))
          .run();
      });
    },

    /**
     * Takes Start back, with the ticks as they were before it. Only for an activity with a plan,
     * because one without it would then be nowhere.
     */
    undoStart(id: string): void {
      runInTransaction(db, (tx) => {
        const updatedAt = now();
        const [undone] = tx
          .update(activities)
          .set({ status: 'planned', startedAt: null, updatedAt })
          .where(
            and(
              eq(activities.id, id),
              eq(activities.status, 'in_progress'),
              isNotNull(activities.plannedStart),
            ),
          )
          .returning()
          .all();
        if (!undone) return;
        tx.delete(checklistItems).where(eq(checklistItems.activityId, id)).run();
        const items = readChecks(undone.markdown).map((isChecked) => ({
          checkedAt: isChecked ? updatedAt : null,
        }));
        insertItems(tx, id, items);
        removeUnchangedRow(tx, undone);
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
        if (unchecked?.value === 0) finish(tx, activityId, 'completed', ['in_progress']);
      });
    },

    /** Unticks these checkboxes. Does nothing if the activity is finished. */
    clearItems(activityId: string, positions: readonly number[]): void {
      runInTransaction(db, (tx) => {
        const activity = tx
          .select({ id: activities.id })
          .from(activities)
          .where(and(eq(activities.id, activityId), eq(activities.status, 'in_progress')))
          .get();
        if (!activity) return;
        tx.update(checklistItems)
          .set({ checkedAt: null })
          .where(
            and(
              eq(checklistItems.activityId, activityId),
              inArray(checklistItems.position, [...positions]),
            ),
          )
          .run();
      });
    },

    complete(id: string): void {
      finish(db, id, 'completed', ['in_progress']);
    },

    /** Also for an activity that was never started. It then has no start time. */
    completeNow(id: string): void {
      runInTransaction(db, (tx) => {
        addRow(tx, id);
        finish(tx, id, 'completed', UNFINISHED);
      });
    },

    /** Also for an activity that was never started. */
    skip(id: string): void {
      runInTransaction(db, (tx) => {
        addRow(tx, id);
        finish(tx, id, 'skipped', UNFINISHED);
      });
    },

    /** All of them or, if something goes wrong, none. */
    skipAll(ids: readonly string[]): void {
      runInTransaction(db, (tx) => {
        for (const id of ids) {
          addRow(tx, id);
          finish(tx, id, 'skipped', UNFINISHED);
        }
      });
    },

    /** Undoes completing or skipping. Goes back to planned if it was never started. */
    reopen(id: string): void {
      runInTransaction(db, (tx) => {
        const [reopened] = tx
          .update(activities)
          .set({
            status: sql`CASE WHEN ${activities.startedAt} IS NULL THEN 'planned' ELSE 'in_progress' END`,
            finishedAt: null,
            updatedAt: now(),
          })
          .where(and(eq(activities.id, id), inArray(activities.status, FINISHED)))
          .returning()
          .all();
        if (reopened?.status === 'planned') removeUnchangedRow(tx, reopened);
      });
    },

    /** Replaces the activity's copy with the template's current content. Its plan stays. */
    updateFromTemplate(id: string, template: Template, items: ChecklistItemInput[]): void {
      replaceContent(id, copyContent(template), items);
    },

    /** Gives an activity a text of the user's own, also a copy of a template. Its plan stays. */
    changeOwn(id: string, content: OwnContent, items: ChecklistItemInput[]): void {
      replaceContent(id, ownContent(content), items);
    },

    /** Deletes one activity. In a repeat, the other dates stay. */
    delete(id: string): void {
      runInTransaction(db, (tx) => {
        const [row] = tx
          .delete(activities)
          .where(eq(activities.id, id))
          .returning({ seriesId: activities.seriesId, date: activities.occurrenceDate })
          .all();
        deleteEntries(tx, id);
        const { seriesId, date } = row ?? readOccurrenceId(id) ?? {};
        // The repeat would otherwise give this date again.
        if (!seriesId || !date || !findPart(tx, seriesId, date)) return;
        tx.insert(recurrenceRemovedDates).values({ seriesId, date }).run();
      });
    },
  };
}

export type ActivityRepository = ReturnType<typeof createActivityRepository>;
