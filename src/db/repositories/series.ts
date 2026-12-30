import { and, asc, eq, gte, isNull, lte, or } from 'drizzle-orm';

import { firstDate, isRepeatDate, nextDate, toRRule } from '@/utils/recurrence';
import { dateOf, minutesBetween, shiftDate, timeOf } from '@/utils/wall-time';

import { OWN_REVISION, recurrenceParts, recurrenceRemovedDates, recurrenceSeries } from '../schema';
import type { Database, Transaction } from '../types';
import type { Content, Plan } from './activity-repository';
import { occurrenceId, ruleOf, type Repeat, type SeriesPart } from './occurrences';

/**
 * Changes to repeats, for use inside the activity repository's transactions.
 *
 * A change from a date on ends the part before it and begins another, so earlier dates keep
 * their text and time.
 */

export type SeriesPartSummary = Omit<SeriesPart, 'markdown'>;

type Dependencies = { createId: () => string; now: () => Date };

function listParts(tx: Transaction, seriesId: string): SeriesPart[] {
  return tx
    .select()
    .from(recurrenceParts)
    .where(eq(recurrenceParts.seriesId, seriesId))
    .orderBy(asc(recurrenceParts.startDate))
    .all();
}

/** The part that gives this date, or nothing if the repeat isn't on it or it was deleted. */
export function findPart(
  db: Database | Transaction,
  seriesId: string,
  date: string,
): SeriesPart | undefined {
  const { startDate, endDate } = recurrenceParts;
  const part = db
    .select()
    .from(recurrenceParts)
    .where(
      and(
        eq(recurrenceParts.seriesId, seriesId),
        lte(startDate, date),
        or(isNull(endDate), gte(endDate, date)),
      ),
    )
    .get();
  if (!part || !isRepeatDate(ruleOf(part), date)) return undefined;
  const removed = db
    .select({ date: recurrenceRemovedDates.date })
    .from(recurrenceRemovedDates)
    .where(
      and(eq(recurrenceRemovedDates.seriesId, seriesId), eq(recurrenceRemovedDates.date, date)),
    )
    .get();
  return removed ? undefined : part;
}

const planColumns = (
  plan: Plan,
  reminderMinutes: number | null,
  isEvent?: boolean,
  isAlarm?: boolean,
) => ({
  startTime: timeOf(plan.start),
  lengthMinutes: minutesBetween(plan.start, plan.end),
  timeZone: plan.timeZone,
  reminderMinutes,
  // Drizzle leaves out what is undefined, so it stays as it is.
  isEvent,
  isAlarm,
});

/** Saves a repeat, and returns the ID of its first date. */
export function addSeries(
  tx: Transaction,
  { createId, now }: Dependencies,
  content: Content,
  plan: Plan,
  reminderMinutes: number | null,
  { pattern, endDate }: Repeat,
  isEvent: boolean,
  isAlarm: boolean,
): string {
  const [seriesId, createdAt] = [createId(), now()];
  const startDate = firstDate(pattern, dateOf(plan.start));
  if (endDate !== null && endDate < startDate) throw new Error('This repeat has no dates');
  tx.insert(recurrenceSeries).values({ id: seriesId, createdAt }).run();
  tx.insert(recurrenceParts)
    .values({
      id: createId(),
      seriesId,
      startDate,
      endDate,
      rule: toRRule(pattern),
      ...planColumns(plan, reminderMinutes, isEvent, isAlarm),
      ...content,
      createdAt,
      updatedAt: createdAt,
    })
    .run();
  return occurrenceId(seriesId, startDate);
}

/** Makes a part begin at this date if one is under way, and returns the parts from there on. */
function partsFrom(
  tx: Transaction,
  { createId, now }: Dependencies,
  seriesId: string,
  from: string,
): SeriesPart[] {
  const current = listParts(tx, seriesId).find(
    ({ startDate, endDate }) => startDate < from && (endDate === null || endDate >= from),
  );
  if (current) {
    tx.update(recurrenceParts)
      .set({ endDate: shiftDate(from, -1), updatedAt: now() })
      .where(eq(recurrenceParts.id, current.id))
      .run();
    const startDate = nextDate(ruleOf(current), from);
    if (startDate) {
      tx.insert(recurrenceParts)
        .values({ ...current, id: createId(), startDate })
        .run();
    }
  }
  return listParts(tx, seriesId).filter(({ startDate }) => startDate >= from);
}

const deletePart = (tx: Transaction, { id }: SeriesPart) =>
  tx.delete(recurrenceParts).where(eq(recurrenceParts.id, id)).run();

/**
 * Changes the time, reminder, pattern and, if given, whether it is an event and has an alarm.
 * Parts with different text keep their text. The plan can start after `from`, if its new time has already passed on that date.
 */
export function changePartsPlan(
  tx: Transaction,
  dependencies: Dependencies,
  seriesId: string,
  from: string,
  plan: Plan,
  reminderMinutes: number | null,
  { pattern, endDate }: Repeat,
  isEvent?: boolean,
  isAlarm?: boolean,
) {
  const parts = partsFrom(tx, dependencies, seriesId, from);
  const planDate = dateOf(plan.start);
  const startDate = firstDate(pattern, planDate > from ? planDate : from);
  const rule = { pattern, startDate, endDate };
  // Intervals count from one date, so "every second week" stays in step from part to part.
  const starts = parts.map(({ startDate }, index) =>
    nextDate(rule, index === 0 ? rule.startDate : startDate),
  );
  let changed = 0;
  parts.forEach((part, index) => {
    const start = starts[index];
    const next = starts[index + 1];
    const end = next ? shiftDate(next, -1) : endDate;
    if (!start || (end !== null && end < start)) return deletePart(tx, part);
    tx.update(recurrenceParts)
      .set({
        startDate: start,
        endDate: end,
        rule: toRRule(pattern),
        ...planColumns(plan, reminderMinutes, isEvent, isAlarm),
        updatedAt: dependencies.now(),
      })
      .where(eq(recurrenceParts.id, part.id))
      .run();
    changed += 1;
  });
  if (changed === 0) throw new Error('This repeat has no dates left to change');
}

/**
 * Changes the text. Parts of another template, or that the user wrote, aren't touched by one. The
 * user's own text replaces that of the first part, and of later ones with the same origin.
 */
export function changePartsContent(
  tx: Transaction,
  dependencies: Dependencies,
  seriesId: string,
  from: string,
  content: Content,
) {
  const all = partsFrom(tx, dependencies, seriesId, from);
  const isOwnPart = (part?: SeriesPart) => part?.templateRevision === OWN_REVISION;
  const parts = all.filter((part) =>
    content.templateId === null
      ? isOwnPart(part) === isOwnPart(all[0]) && part.templateId === all[0]?.templateId
      : part.templateId === content.templateId,
  );
  if (parts.length === 0) throw new Error('This repeat has no dates left to change');
  for (const { id } of parts) {
    tx.update(recurrenceParts)
      .set({ ...content, updatedAt: dependencies.now() })
      .where(eq(recurrenceParts.id, id))
      .run();
  }
}

/** Ends a repeat before this date. One without any dates left is deleted. */
export function endSeries(
  tx: Transaction,
  dependencies: Dependencies,
  seriesId: string,
  from: string,
) {
  partsFrom(tx, dependencies, seriesId, from).forEach((part) => deletePart(tx, part));
  if (listParts(tx, seriesId).length === 0) {
    tx.delete(recurrenceSeries).where(eq(recurrenceSeries.id, seriesId)).run();
  }
}
