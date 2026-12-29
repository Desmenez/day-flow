import type { useRouter } from 'expo-router';

import type { Plan } from '@/db/repositories/activity-repository';
import { showDay } from '@/features/today/shown-day';
import { dateOf, toWallTime } from '@/utils/wall-time';

import { showInCalendar } from './calendar-position';

/** The date and time that was tapped, and the tab to go back to. */
export type ScheduleParams = { date?: string; time?: string; from?: 'calendar' | 'today' };

/** Closes the scheduling screens. The tab then shows the day of the new plan. */
export function returnTo(
  router: ReturnType<typeof useRouter>,
  from: NonNullable<ScheduleParams['from']>,
  plan: Plan,
) {
  const date = dateOf(plan.start);
  if (from === 'today') {
    const isToday = date === dateOf(toWallTime(new Date(), plan.timeZone));
    showDay(isToday ? undefined : date);
    return router.dismissTo('/');
  }
  showInCalendar(date);
  router.dismissTo('/calendar');
}
