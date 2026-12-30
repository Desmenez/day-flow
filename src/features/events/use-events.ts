import { useCallback } from 'react';

import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { repeats } from '@/features/activities/activity-store';
import { isLong } from '@/features/activities/plan';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { formatDateRange, formatDay } from '@/utils/format-date';
import { dateOf, timeOf, toWallTime } from '@/utils/wall-time';

import { daysOf } from './events';

/** How to describe an event. Follows the clock. */
export function useDescribeEvent() {
  const { t, language } = useI18n();
  const now = useNow();
  const timeZone = useTimeZone();
  const today = dateOf(toWallTime(now, timeZone));

  /** For example "Fri 8 Jan, 19:00" and "in 3 days". */
  const describe = (event: ActivitySummary): { when: string; until: string } => {
    const days = daysOf(event, today, timeZone);
    if (!days) return { when: '', until: '' };
    const { plan, first, last, daysUntil } = days;
    const hasBegun = plan.start <= toWallTime(now, timeZone);
    return {
      when: isLong(plan)
        ? formatDateRange(first, last, today, language)
        : `${formatDay(first, today, language)}, ${timeOf(plan.start)}`,
      until: hasBegun
        ? t('plan.now')
        : daysUntil === 0
          ? t('plan.today')
          : daysUntil === 1
            ? t('plan.tomorrow')
            : t('today.inDays', { count: daysUntil }),
    };
  };
  return { now, today, timeZone, describe };
}

/** Events that aren't over, in time order, and how to describe one. */
export function useEvents() {
  const { now, ...description } = useDescribeEvent();
  const events = useDatabaseQuery(useCallback(() => repeats.listEvents(now), [now]));
  return { events, ...description };
}
