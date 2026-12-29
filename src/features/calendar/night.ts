import type { Language } from '@/i18n/translate';
import type { Translate } from '@/i18n/use-i18n';
import { formatDay } from '@/utils/format-date';
import { dateOf, timeOf } from '@/utils/wall-time';

import { lastDateOf, type CalendarItem } from './calendar';

export type Night = {
  /** Whether the other day is the one before or the one after. */
  side: 'before' | 'after';
  /** For example "Ends tomorrow at 01:30" or "Until 01:30". */
  text: string;
  /** For example "From Thu 31 Dec, 21:00", if it began the day before. */
  from?: string;
};

type Options = { today: string; language: Language; t: Translate };

/** What to say on one of the two days of an activity that passes midnight. A trip isn't one. */
export function describeNight(
  item: Pick<CalendarItem, 'start' | 'end' | 'isLong'>,
  date: string,
  { today, language, t }: Options,
): Night | undefined {
  const { start, end, isLong } = item;
  const first = dateOf(start);
  if (isLong || lastDateOf(item) === first) return undefined;
  const time = timeOf(end);
  if (date === first) {
    return {
      side: 'after',
      text: t(date === today ? 'plan.endsTomorrow' : 'plan.endsNextDay', { time }),
    };
  }
  return {
    side: 'before',
    text: t('calendar.until', { time }),
    from: t('calendar.from', { time: `${formatDay(first, today, language)}, ${timeOf(start)}` }),
  };
}

/** Whether an activity that began the day before is still going on this date. */
export const isFromNightBefore = (item: CalendarItem, date: string): boolean =>
  !item.isLong && dateOf(item.start) < date && lastDateOf(item) === date;
