import type { useRouter } from 'expo-router';

import type { Plan } from '@/db/repositories/activity-repository';
import { dateOf } from '@/utils/wall-time';

import { showInCalendar } from './calendar-position';

/** The date and time that was tapped, and the tab to go back to. */
export type ScheduleParams = { date?: string; time?: string; from?: 'calendar' | 'today' };

/** Closes the scheduling screens. The calendar then shows the day of the new plan. */
export function returnTo(
  router: ReturnType<typeof useRouter>,
  from: NonNullable<ScheduleParams['from']>,
  plan: Plan,
) {
  if (from === 'today') return router.dismissTo('/');
  showInCalendar(dateOf(plan.start));
  router.dismissTo('/calendar');
}
