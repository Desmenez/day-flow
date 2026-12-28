import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { dateOf, toInstant, toWallTime } from '@/utils/wall-time';

import { planMoments, planOf, planState } from './plan';

export type TodaySections = {
  /** Not started, and the planned end has passed. Oldest first. */
  overdue: ActivitySummary[];
  /** Everything else that starts today, or started before and hasn't ended. */
  today: ActivitySummary[];
  /** Later days, with the date in the phone's time zone. */
  upcoming: { date: string; activities: ActivitySummary[] }[];
};

/** Sorts planned activities into sections, as seen from the phone's time zone. */
export function groupPlanned(
  planned: ActivitySummary[],
  now: Date,
  timeZone: string,
): TodaySections {
  const today = dateOf(toWallTime(now, timeZone));
  const sections: TodaySections = { overdue: [], today: [], upcoming: [] };

  const inOrder = planned
    .flatMap((activity) => {
      const plan = planOf(activity);
      return plan ? [{ activity, moments: planMoments(plan) }] : [];
    })
    .sort((a, b) => a.moments.start.getTime() - b.moments.start.getTime());

  for (const { activity, moments } of inOrder) {
    const date = dateOf(toWallTime(moments.start, timeZone));
    if (planState(moments, now) === 'overdue') {
      sections.overdue.push(activity);
    } else if (date <= today) {
      sections.today.push(activity);
    } else {
      const last = sections.upcoming.at(-1);
      if (last?.date === date) last.activities.push(activity);
      else sections.upcoming.push({ date, activities: [activity] });
    }
  }
  return sections;
}

/** The moment today began in the phone's time zone. */
export function startOfToday(now: Date, timeZone: string): Date {
  return toInstant(`${dateOf(toWallTime(now, timeZone))}T00:00`, timeZone);
}
