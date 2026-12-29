import type { ActivityRepository, ActivitySummary } from '@/db/repositories/activity-repository';
import { ruleOf, type Repeat } from '@/db/repositories/occurrences';
import type { SeriesPartSummary } from '@/db/repositories/series';
import { planMoments, planOf } from '@/features/activities/plan';
import {
  bySeries,
  findBegun,
  isMissed,
  latestBegun,
  repeatOf,
  toSummary,
  type BegunSeries,
  type RepeatReader,
  type SeriesDate,
} from '@/features/activities/repeats';
import { lastDate } from '@/utils/recurrence';
import { shiftDate } from '@/utils/wall-time';

/** How many dates the list of routines counts. */
export const RECENT_DATES = 12;

export type DateResult = 'done' | 'skipped' | 'missed';
export type PastDate = { activity: ActivitySummary; result: DateResult };

/** A repeat, and what became of its dates. Nothing here is saved. */
export type Routine = {
  seriesId: string;
  /** Its text now, or as it was at the end. */
  part: SeriesPartSummary;
  repeat: Repeat;
  /** Not started and not over yet, in order. Empty if nothing is left to do. */
  coming: ActivitySummary[];
  /** No date is left, and none is in progress. */
  isEnded: boolean;
  /** Latest first. Dates that were deleted, or can still be done on Today, aren't here. */
  past: PastDate[];
};

type Repository = Pick<
  ActivityRepository,
  'listParts' | 'listPlanned' | 'listInProgress' | 'listFinishedDates' | 'listTakenDates'
>;

/** Dates to look up together when searching for missed ones. */
const BATCH = 50;

export const countDone = (past: PastDate[]) =>
  past.filter(({ result }) => result === 'done').length;

const startOf = (activity: ActivitySummary) => {
  const plan = planOf(activity);
  return plan ? planMoments(plan).start.getTime() : 0;
};
const isOver = (activity: ActivitySummary, now: Date) => {
  const plan = planOf(activity);
  return plan === null || planMoments(plan).end <= now;
};

/** The dates that have begun, latest first, down to `after` but without it. */
function* begunDates(
  parts: SeriesPartSummary[],
  latest: SeriesDate,
  after: string,
): Generator<SeriesDate> {
  for (const part of [...parts].reverse()) {
    const rule = ruleOf(part);
    let date = lastDate(rule, latest.date);
    for (; date && date > after; date = lastDate(rule, shiftDate(date, -1))) yield { part, date };
  }
}

/** What was read once for all routines. */
type Shared = {
  now: Date;
  begun: BegunSeries;
  /** Not started, with their own row or not. */
  current: ActivitySummary[];
  /** Not started, with their own row. */
  planned: ActivitySummary[];
  inProgress: ActivitySummary[];
};

const ofSeries = (activities: ActivitySummary[], seriesId: string) =>
  activities.filter((activity) => activity.seriesId === seriesId);

export function createRoutineReader(
  repository: Repository,
  repeats: Pick<RepeatReader, 'listCurrent'>,
) {
  /** Missed dates without their own row, latest first. */
  function listMissed(
    seriesId: string,
    parts: SeriesPartSummary[],
    after: string,
    limit: number,
    { now, begun }: Shared,
  ): ActivitySummary[] {
    const latest = latestBegun(parts, now);
    if (!latest) return [];
    const missed: ActivitySummary[] = [];
    const dates = begunDates(parts, latest, after);
    while (missed.length < limit) {
      const batch: SeriesDate[] = [];
      while (batch.length < BATCH) {
        const next = dates.next();
        if (next.done) break;
        batch.push(next.value);
      }
      const [newest, oldest] = [batch[0], batch.at(-1)];
      if (!newest || !oldest) break;
      const taken = repository.listTakenDates(seriesId, oldest.date, newest.date);
      const activities = batch.filter(({ date }) => !taken.has(date)).map(toSummary);
      missed.push(...activities.filter((activity) => isMissed(activity, begun, now)));
    }
    return missed;
  }

  function listPast(
    seriesId: string,
    parts: SeriesPartSummary[],
    limit: number,
    shared: Shared,
  ): PastDate[] {
    const finished = repository.listFinishedDates(seriesId, limit);
    // Dates before the last one that fits aren't needed. Without this, a routine that was never
    // missed would be searched from its beginning every time.
    const after = (finished.length === limit && finished.at(-1)?.occurrenceDate) || '';
    const missed = [
      ...ofSeries(shared.planned, seriesId).filter((activity) =>
        isMissed(activity, shared.begun, shared.now),
      ),
      ...listMissed(seriesId, parts, after, limit, shared),
    ];
    return [
      ...finished.map((activity): PastDate => {
        return { activity, result: activity.status === 'completed' ? 'done' : 'skipped' };
      }),
      ...missed.map((activity): PastDate => ({ activity, result: 'missed' })),
    ]
      .sort((a, b) =>
        (b.activity.occurrenceDate ?? '').localeCompare(a.activity.occurrenceDate ?? ''),
      )
      .slice(0, limit);
  }

  function toRoutine(
    seriesId: string,
    parts: SeriesPartSummary[],
    limit: number,
    shared: Shared,
  ): Routine | undefined {
    const last = parts.at(-1);
    if (!last) return undefined;
    const coming = ofSeries(shared.current, seriesId)
      .filter((activity) => !isOver(activity, shared.now))
      .sort((a, b) => startOf(a) - startOf(b));
    const occurrenceDate = coming[0]?.occurrenceDate ?? last.startDate;
    const repeat = repeatOf(parts, { seriesId, occurrenceDate });
    const part = repeat?.part ?? last;
    return {
      seriesId,
      part,
      repeat: { pattern: ruleOf(part).pattern, endDate: repeat?.patternEnd ?? last.endDate },
      coming,
      isEnded: coming.length === 0 && ofSeries(shared.inProgress, seriesId).length === 0,
      past: listPast(seriesId, parts, limit, shared),
    };
  }

  function read(parts: SeriesPartSummary[], now: Date): Shared {
    return {
      now,
      begun: findBegun(parts, now),
      current: repeats.listCurrent(now),
      planned: repository.listPlanned(),
      inProgress: repository.listInProgress(),
    };
  }

  return {
    /** Every repeat: first by its next date, then those that ended, the latest first. */
    list(now: Date): Routine[] {
      const parts = repository.listParts();
      const shared = read(parts, now);
      const routines = [...bySeries(parts)].flatMap(
        ([seriesId, own]) => toRoutine(seriesId, own, RECENT_DATES, shared) ?? [],
      );
      const next = ({ coming }: Routine) => (coming[0] ? startOf(coming[0]) : 0);
      const end = ({ part }: Routine) => part.endDate ?? '';
      return [
        ...routines.filter(({ isEnded }) => !isEnded).sort((a, b) => next(a) - next(b)),
        ...routines.filter(({ isEnded }) => isEnded).sort((a, b) => end(b).localeCompare(end(a))),
      ];
    },

    /** One repeat, with up to `limit` past dates. */
    get(seriesId: string, now: Date, limit: number): Routine | undefined {
      const parts = repository.listParts().filter((part) => part.seriesId === seriesId);
      return toRoutine(seriesId, parts, limit, read(parts, now));
    },
  };
}
