import type { useRouter } from 'expo-router';

import type { Plan } from '@/db/repositories/activity-repository';
import { showDay } from '@/features/today/shown-day';
import { dateOf, toWallTime } from '@/utils/wall-time';

import { showInCalendar } from './calendar-position';

/** The date and time that was tapped, and the tab to go back to. */
export type ScheduleParams = {
  date?: string;
  time?: string;
  /** The clock time of the end, if the user chose that too. */
  end?: string;
  /** The date of the end, if that is another day. */
  endDate?: string;
  from?: 'calendar' | 'today' | 'library';
  /** For the AI: the title that was just typed is the question, not one from before. */
  asksNew?: 'yes';
};

/** Closes the scheduling screens. Today and Calendar then show the day of the new plan. */
export function returnTo(
  router: ReturnType<typeof useRouter>,
  from: NonNullable<ScheduleParams['from']>,
  plan: Plan,
) {
  // The page of the Library that was open has the new plan in its list.
  if (from === 'library') return router.dismissAll();
  const date = dateOf(plan.start);
  if (from === 'today') {
    const isToday = date === dateOf(toWallTime(new Date(), plan.timeZone));
    showDay(isToday ? undefined : date);
    return router.dismissTo('/');
  }
  showInCalendar(date);
  router.dismissTo('/calendar');
}
