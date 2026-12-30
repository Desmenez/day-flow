import type {
  Activity,
  ActivityRepository,
  ActivitySummary,
} from '@/db/repositories/activity-repository';
import { planOn, ruleOf, toOccurrence, type Repeat } from '@/db/repositories/occurrences';
import type { SeriesPartSummary } from '@/db/repositories/series';
import { datesBetween, lastDate, nextDate } from '@/utils/recurrence';
import { addMinutes, dateOf, shiftDate, toWallTime, type WallTime } from '@/utils/wall-time';

import { planMoments, planOf } from './plan';

type Repository = Pick<
  ActivityRepository,
  'listPlanned' | 'listPlannedBetween' | 'listParts' | 'listTakenDates' | 'listEvents'
>;

/** One date of a repeat, as its pattern gives it. */
export type SeriesDate = { part: SeriesPartSummary; date: string };

const DAY_MS = 24 * 60 * 60_000;
const LAST_DATE = '9999-12-31';

const startOf = ({ part, date }: SeriesDate) => planMoments(planOn(part, date)).start;
const dateIn = (moment: Date, timeZone: string) => dateOf(toWallTime(moment, timeZone));

/** A date without its own row. Lists don't show the steps of planned activities. */
export const toSummary = ({ part, date }: SeriesDate): ActivitySummary => ({
  ...toOccurrence(part, date),
  totalItems: 0,
  checkedItems: 0,
});

export function bySeries(parts: SeriesPartSummary[]): ReadonlyMap<string, SeriesPartSummary[]> {
  const series = new Map<string, SeriesPartSummary[]>();
  for (const part of parts) series.set(part.seriesId, [...(series.get(part.seriesId) ?? []), part]);
  return series;
}

/** The latest date of a repeat that has begun, whatever the user did with it. */
export function latestBegun(parts: SeriesPartSummary[], now: Date): SeriesDate | undefined {
  for (const part of [...parts].reverse()) {
    let date = lastDate(ruleOf(part), dateIn(now, part.timeZone));
    if (date && startOf({ part, date }) > now) date = lastDate(ruleOf(part), shiftDate(date, -1));
    if (date) return { part, date };
  }
  return undefined;
}

/**
 * How an activity repeats, or null if it doesn't. A part can end only because the user changed
 * the later dates, so `endDate` is when the whole repeat ends, and `patternEnd` when it gets
 * another pattern or ends. `part` has the usual time, also if this date was moved.
 */
export function repeatOf(
  parts: SeriesPartSummary[],
  { seriesId, occurrenceDate }: Pick<ActivitySummary, 'seriesId' | 'occurrenceDate'>,
): (Repeat & { patternEnd: string | null; part: SeriesPartSummary }) | null {
  const ofSeries = parts.filter((part) => part.seriesId === seriesId);
  const index = ofSeries.findLastIndex(({ startDate }) => startDate <= (occurrenceDate ?? ''));
  const [part, last] = [ofSeries[index], ofSeries.at(-1)];
  if (!part || !last) return null;
  const changed = ofSeries.findIndex(({ rule }, other) => other > index && rule !== part.rule);
  const lastWithPattern = changed === -1 ? last : ofSeries[changed - 1];
  return {
    pattern: ruleOf(part).pattern,
    endDate: last.endDate,
    patternEnd: lastWithPattern?.endDate ?? null,
    part,
  };
}

/** When the latest date of each repeat began, by series. */
export type BegunSeries = ReadonlyMap<string, Date>;

export function findBegun(parts: SeriesPartSummary[], now: Date): BegunSeries {
  const begun = new Map<string, Date>();
  for (const [seriesId, ofSeries] of bySeries(parts)) {
    const latest = latestBegun(ofSeries, now);
    if (latest) begun.set(seriesId, startOf(latest));
  }
  return begun;
}

/**
 * Whether a date of a repeat was never started and a later one has begun. It is no longer on
 * Today, so that a daily activity doesn't fill it with every day that was missed.
 */
export function isMissed(activity: ActivitySummary, begun: BegunSeries, now: Date): boolean {
  const latest = activity.seriesId ? begun.get(activity.seriesId) : undefined;
  const plan = planOf(activity);
  if (!latest || !plan || activity.status !== 'planned') return false;
  const { start, end } = planMoments(plan);
  return end <= now && start < latest;
}

/** The dates that haven't begun, in order. A repeat without an end never runs out of them. */
function* comingDates(
  parts: SeriesPartSummary[],
  taken: ReadonlySet<string>,
  now: Date,
): Generator<SeriesDate & { start: Date }> {
  for (const part of parts) {
    const rule = ruleOf(part);
    let date = nextDate(rule, dateIn(now, part.timeZone));
    for (; date; date = nextDate(rule, shiftDate(date, 1))) {
      const start = startOf({ part, date });
      if (start > now && !taken.has(date)) yield { part, date, start };
    }
  }
}

/** Combines saved activities with the dates of repeats that have no row yet. */
export function createRepeatReader(repository: Repository) {
  const readSeries = () => [...bySeries(repository.listParts())];
  const takenSince = (seriesId: string, from: string) =>
    repository.listTakenDates(seriesId, from, LAST_DATE);
  const listComing = (seriesId: string, parts: SeriesPartSummary[], now: Date) =>
    // Nowhere is more than a day behind this date.
    comingDates(parts, takenSince(seriesId, shiftDate(dateIn(now, 'UTC'), -1)), now);
  function findNext(seriesId: string, parts: SeriesPartSummary[], now: Date) {
    const next = listComing(seriesId, parts, now).next();
    return next.done ? undefined : toSummary(next.value);
  }

  /** Dates that have begun and still matter: under way, or the latest one. */
  function listBegun(seriesId: string, parts: SeriesPartSummary[], now: Date): ActivitySummary[] {
    const latest = latestBegun(parts, now);
    if (!latest) return [];
    const begun = new Map([[seriesId, startOf(latest)]]);
    // A repeat is always shorter than a day, so one under way began at most two dates ago.
    const recent = parts.flatMap((part) => {
      const today = dateIn(now, part.timeZone);
      return datesBetween(ruleOf(part), shiftDate(today, -2), today).map((date) => ({
        part,
        date,
      }));
    });
    const dates = new Map([latest, ...recent].map((item) => [item.date, item]));
    const taken = takenSince(seriesId, [...dates.keys()].sort()[0] ?? latest.date);
    return [...dates.values()]
      .filter((item) => !taken.has(item.date) && startOf(item) <= now)
      .map(toSummary)
      .filter((activity) => !isMissed(activity, begun, now));
  }

  function listUnmissed(now: Date): ActivitySummary[] {
    const begun = findBegun(repository.listParts(), now);
    return repository.listPlanned().filter((activity) => !isMissed(activity, begun, now));
  }

  return {
    /** Like the repository's, with every date of every repeat. In no special order. */
    listPlannedBetween(from: WallTime, to: WallTime): ActivitySummary[] {
      const [firstDate, lastOne] = [dateOf(from), dateOf(to)];
      const repeated = repository.listParts().flatMap((part) => {
        const dates = datesBetween(ruleOf(part), firstDate, lastOne);
        if (dates.length === 0) return [];
        const taken = repository.listTakenDates(part.seriesId, firstDate, lastOne);
        return dates
          .filter((date) => !taken.has(date))
          .map((date) => toSummary({ part, date }))
          .filter(({ plannedStart }) => plannedStart && plannedStart >= from && plannedStart < to);
      });
      return [...repository.listPlannedBetween(from, to), ...repeated];
    },

    /** Not started and still worth showing. Each repeat has only its next date. */
    listCurrent(now: Date): ActivitySummary[] {
      const repeated = readSeries().flatMap(([seriesId, parts]) => {
        const next = findNext(seriesId, parts, now);
        return [...listBegun(seriesId, parts, now), ...(next ? [next] : [])];
      });
      return [...listUnmissed(now), ...repeated];
    },

    /**
     * Events that aren't over, in time order. One that repeats, such as a birthday, has only the
     * date under way and its next one.
     */
    listEvents(now: Date): ActivitySummary[] {
      const momentsOf = (activity: ActivitySummary) => {
        const plan = planOf(activity);
        return plan ? planMoments(plan) : { start: now, end: now };
      };
      const repeated = readSeries().flatMap(([seriesId, all]) => {
        const parts = all.filter(({ isEvent }) => isEvent);
        if (parts.length === 0) return [];
        const next = findNext(seriesId, parts, now);
        return [...listBegun(seriesId, parts, now), ...(next ? [next] : [])];
      });
      // Nowhere is more than a day behind this time.
      const from = addMinutes(toWallTime(now, 'UTC'), -DAY_MS / 60_000);
      return [...repository.listEvents(from), ...repeated]
        .map((activity) => ({ activity, ...momentsOf(activity) }))
        .filter(({ end }) => end > now)
        .sort((a, b) => a.start.getTime() - b.start.getTime())
        .map(({ activity }) => activity);
    },

    /**
     * The activities to set reminders for. Repeats are included for this many days, and with at
     * least their next date. `later` has the first date of each repeat that was left out.
     */
    listForReminders(
      now: Date,
      days: number,
    ): { planned: ActivitySummary[]; later: ActivitySummary[] } {
      const until = new Date(now.getTime() + days * DAY_MS);
      const planned = listUnmissed(now);
      const later: ActivitySummary[] = [];
      for (const [seriesId, parts] of readSeries()) {
        planned.push(...listBegun(seriesId, parts, now));
        let isFirst = true;
        for (const coming of listComing(seriesId, parts, now)) {
          if (!isFirst && coming.start > until) {
            later.push(toSummary(coming));
            break;
          }
          planned.push(toSummary(coming));
          isFirst = false;
        }
      }
      return { planned, later };
    },

    /** The next date of a repeat that follows it, or nothing if it has ended. */
    findNext(seriesId: string, now: Date): ActivitySummary | undefined {
      const parts = repository.listParts().filter((part) => part.seriesId === seriesId);
      return findNext(seriesId, parts, now);
    },
  };
}

export type RepeatReader = ReturnType<typeof createRepeatReader>;

/** Which dates of a repeat to delete: only this one, this and later ones, or all to come. */
export type Scope = 'one' | 'later' | 'all';
/** `from` is the first date that is deleted. */
export type ScopeChoice = { scope: Scope; from: string };

type InSeries = Pick<
  Activity,
  'seriesId' | 'occurrenceDate' | 'plannedStart' | 'plannedEnd' | 'plannedTimeZone' | 'hasRow'
>;

const hasBegun = (activity: InSeries, now: Date) => {
  const plan = planOf(activity);
  return plan !== null && planMoments(plan).start <= now;
};

/**
 * The first date that an edit of this activity changes, or nothing if it changes only this one.
 * An edit is for every date to come, without a question (decision 107). It is also for the opened
 * one if that has begun, unless a later one has begun too: that is history. One that was changed
 * separately no longer follows the repeat, but one that was only started does.
 */
export function editedFrom(
  activity: InSeries & Pick<Activity, 'status'>,
  next: ActivitySummary | undefined,
  parts: SeriesPartSummary[],
  now: Date,
): string | undefined {
  const { seriesId, occurrenceDate: date, hasRow, status } = activity;
  const nextDay = next?.occurrenceDate;
  if (!seriesId || !date || !nextDay) return undefined;
  const isStarted = status === 'in_progress';
  if (hasRow && !isStarted) return undefined;
  const latest = latestBegun(
    parts.filter((part) => part.seriesId === seriesId),
    now,
  );
  if (latest && date < latest.date) return isStarted ? nextDay : undefined;
  return date < nextDay ? date : nextDay;
}

/** What the user can choose when deleting. That can also remove dates that were missed. */
export function deleteScopes(
  activity: InSeries,
  next: ActivitySummary | undefined,
  parts: SeriesPartSummary[],
  now: Date,
): ScopeChoice[] {
  const { seriesId, occurrenceDate: date } = activity;
  if (!seriesId || !date) return [];
  const ofSeries = parts.filter((part) => part.seriesId === seriesId);
  const scopes: ScopeChoice[] = [{ scope: 'one', from: date }];
  if (ofSeries.some((part) => nextDate(ruleOf(part), shiftDate(date, 1)))) {
    scopes.push({ scope: 'later', from: date });
  }
  if (!hasBegun(activity, now) && next?.occurrenceDate && next.occurrenceDate < date) {
    // Everything after the latest one that began, so also those that were changed separately.
    const latest = latestBegun(ofSeries, now)?.date;
    scopes.push({ scope: 'all', from: latest ? shiftDate(latest, 1) : next.occurrenceDate });
  }
  return scopes;
}
