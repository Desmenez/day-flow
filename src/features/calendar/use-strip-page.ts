import { useMemo, useState } from 'react';

import { readFirstWeekday } from '@/utils/first-weekday';
import { shiftDate } from '@/utils/wall-time';

import { weekOf } from './calendar';
import { datesOnPage, pageOf } from './week-pages';

/**
 * Which week the strip shows. The user can look at other weeks, but every request for a day also
 * shows its week. `request` has a new value for each of them.
 */
export function useStripPage(date: string, today: string, request: string) {
  // Kept, so that the pages of the strip don't move when a new week begins.
  const [start] = useState(() => weekOf(today, readFirstWeekday())[0] ?? today);
  const [strip, setStrip] = useState({ request, page: pageOf(date, start) });
  if (strip.request !== request) setStrip({ request, page: pageOf(date, start) });
  const { page } = strip;

  const [firstShown = date] = datesOnPage(page, start);
  const dates = useMemo(
    () => Array.from({ length: 21 }, (_, day) => shiftDate(firstShown, day - 7)),
    [firstShown],
  );
  return {
    start,
    page,
    setPage: (next: number) => setStrip({ request, page: next }),
    /** Another week than this one. */
    isAway: page !== pageOf(today, start),
    /** With the weeks beside it, so that they have their dots while the user swipes. */
    dates,
    showToday: () => setStrip({ request, page: pageOf(today, start) }),
  };
}
