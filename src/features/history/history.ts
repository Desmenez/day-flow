import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { dateOf, toInstant, toWallTime } from '@/utils/wall-time';

export type HistoryDay = { date: string; data: ActivitySummary[] };

/**
 * Puts finished activities under the day they were finished, in the phone's time zone.
 * They have to be in order, with the latest first.
 */
export function groupByDay(finished: ActivitySummary[], timeZone: string): HistoryDay[] {
  const days: HistoryDay[] = [];
  let dayStart: Date | undefined;
  for (const activity of finished) {
    const { finishedAt } = activity;
    if (!finishedAt) continue;
    const day = days.at(-1);
    // Comparing moments is much faster than working out the date of each activity.
    if (day && dayStart && finishedAt >= dayStart) {
      day.data.push(activity);
      continue;
    }
    const date = dateOf(toWallTime(finishedAt, timeZone));
    dayStart = toInstant(`${date}T00:00`, timeZone);
    days.push({ date, data: [activity] });
  }
  return days;
}
