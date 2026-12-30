import { useRouter } from 'expo-router';
import { memo, useMemo } from 'react';

import { useCovers } from '@/features/photos/use-covers';
import { useCategories } from '@/features/templates/use-categories';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { dateOf, timeOf, toWallTime } from '@/utils/wall-time';

import { BACK_SPACE } from './back-to-today';
import { visibleDates, weekOf, type CalendarView } from './calendar';
import { setCalendarPosition } from './calendar-position';
import { DayView } from './day-view';
import { MonthView } from './month-view';
import { isAwayFromToday } from './pages';
import { useCalendarItems, useDescribeItem } from './use-calendar-items';
import { WeekView } from './week-view';

type CalendarPageProps = {
  view: CalendarView;
  date: string;
  today: string;
  firstWeekday: number;
  /** The strip shows another week, so there is a button to go back. */
  isStripAway: boolean;
};

/**
 * One day, week or month with what is planned in it. It reads that itself, so that turning to
 * another page doesn't draw this one again.
 */
export const CalendarPage = memo(function CalendarPage({
  view,
  date,
  today,
  firstWeekday,
  isStripAway,
}: CalendarPageProps) {
  const router = useRouter();
  const timeZone = useTimeZone();
  const now = toWallTime(useNow(), timeZone);
  const [first, last] = visibleDates(view, date, firstWeekday);
  const items = useCalendarItems(first, last, timeZone);
  const ids = useMemo(() => items.map((item) => item.activity.id), [items]);
  const context = {
    categories: useCategories().byId,
    covers: useCovers(ids),
    describe: useDescribeItem(),
  };
  const isAway = isStripAway || isAwayFromToday({ view, date }, { today, firstWeekday });
  const shared = { now, items, extraSpace: isAway ? BACK_SPACE : 0, ...context };

  const show = (nextView: CalendarView, day: string) =>
    setCalendarPosition({ view: nextView, date: day === today ? undefined : day });
  const openDay = (day: string) => show('day', day);

  if (view === 'week') {
    return <WeekView week={weekOf(date, firstWeekday)} onOpenDay={openDay} {...shared} />;
  }
  if (view === 'month') {
    return (
      <MonthView
        date={date}
        today={today}
        firstWeekday={firstWeekday}
        onSelect={(day) => show('month', day)}
        onOpenDay={openDay}
        {...shared}
      />
    );
  }
  return (
    <DayView
      date={date}
      onPickTime={(start) =>
        router.push({
          pathname: '/activity/new',
          params: { date: dateOf(start), time: timeOf(start), from: 'calendar' },
        })
      }
      onOpenDay={openDay}
      {...shared}
    />
  );
});
