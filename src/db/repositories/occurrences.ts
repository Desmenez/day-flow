import { fromRRule, type Pattern, type RepeatRule } from '@/utils/recurrence';
import { addMinutes } from '@/utils/wall-time';

import type { activities, recurrenceParts } from '../schema';

export type SeriesPart = typeof recurrenceParts.$inferSelect;

/** How something repeats, and the last date it can be on. */
export type Repeat = { pattern: Pattern; endDate: string | null };

/**
 * The ID of one date of a repeat. It is the same before and after the activity has its own
 * row, and when the repeat is changed, so a reminder can always open it.
 */
export const occurrenceId = (seriesId: string, date: string) => `${seriesId}@${date}`;

export function readOccurrenceId(id: string): { seriesId: string; date: string } | undefined {
  const [seriesId, date] = id.split('@');
  return seriesId && date ? { seriesId, date } : undefined;
}

export const ruleOf = (part: Pick<SeriesPart, 'rule' | 'startDate' | 'endDate'>): RepeatRule => ({
  pattern: fromRRule(part.rule),
  startDate: part.startDate,
  endDate: part.endDate,
});

/** When a repeat happens on one of its dates. */
export function planOn(
  part: Pick<SeriesPart, 'startTime' | 'lengthMinutes' | 'timeZone'>,
  date: string,
) {
  const start = `${date}T${part.startTime}`;
  return { start, end: addMinutes(start, part.lengthMinutes), timeZone: part.timeZone };
}

type SharedColumns = Omit<typeof activities.$inferSelect, 'markdown'>;

/** One date of a repeat as an activity that is planned and not changed. */
export function toOccurrence(part: SeriesPart, date: string): typeof activities.$inferSelect;
export function toOccurrence(part: Omit<SeriesPart, 'markdown'>, date: string): SharedColumns;
export function toOccurrence(
  {
    id: _id,
    startDate: _startDate,
    endDate: _endDate,
    rule: _rule,
    startTime,
    lengthMinutes,
    timeZone,
    ...shared
  }: Omit<SeriesPart, 'markdown'>,
  date: string,
): SharedColumns {
  const plan = planOn({ startTime, lengthMinutes, timeZone }, date);
  return {
    // The content, the reminder and the series.
    ...shared,
    id: occurrenceId(shared.seriesId, date),
    occurrenceDate: date,
    status: 'planned',
    plannedStart: plan.start,
    plannedEnd: plan.end,
    plannedTimeZone: plan.timeZone,
    startedAt: null,
    finishedAt: null,
  };
}
