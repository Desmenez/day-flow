import { useCallback } from 'react';

import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { readFirstWeekday } from '@/utils/first-weekday';
import { dateOf, toWallTime } from '@/utils/wall-time';

import { createSummaryReader, datesOf, type Period, type Summary } from './summary';

const readSummary = createSummaryReader(activityRepository, repeats);

export function useToday(): string {
  const timeZone = useTimeZone();
  return dateOf(toWallTime(useNow(), timeZone));
}

/** What was done in the week or month that has this date. */
export function useSummary(period: Period, date: string): Summary {
  const timeZone = useTimeZone();
  const today = useToday();
  const firstWeekday = readFirstWeekday();
  return useDatabaseQuery(
    useCallback(
      () => readSummary(datesOf(period, date, firstWeekday), { today, timeZone }),
      [period, date, firstWeekday, today, timeZone],
    ),
  );
}
