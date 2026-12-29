import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingButton } from '@/components/ui/floating-button';
import { BarFade, Glow } from '@/components/ui/gradients';
import { SoftSwap } from '@/components/ui/motion';
import { BACK_SPACE, BackToToday } from '@/features/calendar/back-to-today';
import {
  countOf,
  groupByDate,
  isSamePeriod,
  step,
  visibleDates,
  weekOf,
  type CalendarView,
} from '@/features/calendar/calendar';
import { CalendarHeader } from '@/features/calendar/calendar-header';
import { setCalendarPosition, useCalendarPosition } from '@/features/calendar/calendar-position';
import { titleOf } from '@/features/calendar/day-title';
import { DayView } from '@/features/calendar/day-view';
import { MonthView } from '@/features/calendar/month-view';
import { useCalendarItems, useDescribeItem } from '@/features/calendar/use-calendar-items';
import { useDescribeCount } from '@/features/calendar/use-describe-count';
import { useStripPage } from '@/features/calendar/use-strip-page';
import { markOf } from '@/features/calendar/week-pages';
import { WeekStrip } from '@/features/calendar/week-strip';
import { WeekView } from '@/features/calendar/week-view';
import { useCovers } from '@/features/photos/use-covers';
import { useCategories } from '@/features/templates/use-categories';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { readFirstWeekday } from '@/utils/first-weekday';
import { formatDateRange, formatMonthName, formatYear } from '@/utils/format-date';
import { dateOf, timeOf, toWallTime } from '@/utils/wall-time';

/** How far a finger has to move sideways to change the date. */
const SWIPE_DISTANCE = 60;

export default function CalendarScreen() {
  const { t, language } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const categories = useCategories().byId;
  const describeCount = useDescribeCount();
  const timeZone = useTimeZone();
  const instant = useNow();
  const now = toWallTime(instant, timeZone);
  const today = dateOf(now);
  const { view, date = today } = useCalendarPosition();
  const firstWeekday = readFirstWeekday();
  const [first, last] = visibleDates(view, date, firstWeekday);
  const items = useCalendarItems(first, last, timeZone);
  const ids = useMemo(() => items.map((item) => item.activity.id), [items]);
  const context = { categories, covers: useCovers(ids), describe: useDescribeItem() };

  const strip = useStripPage(date, today, date);
  const nearby = useCalendarItems(strip.dates[0] ?? date, strip.dates.at(-1) ?? date, timeZone);
  const byDate = useMemo(() => groupByDate(nearby, strip.dates), [nearby, strip.dates]);

  const goTo = (nextView: CalendarView, nextDate: string) =>
    setCalendarPosition({ view: nextView, date: nextDate === today ? undefined : nextDate });
  const goBy = (direction: 1 | -1) => {
    const next = step(view, date, direction, firstWeekday);
    goTo(view, isSamePeriod(view, next, today, firstWeekday) ? today : next);
  };
  const openDay = (day: string) => goTo('day', day);
  const schedule = (params: { date: string; time?: string }) =>
    router.push({ pathname: '/activity/new', params: { ...params, from: 'calendar' } });

  const swipe = Gesture.Pan()
    .runOnJS(true)
    // Up and down still scrolls.
    .activeOffsetX([-24, 24])
    .failOffsetY([-16, 16])
    .onEnd(({ translationX }) => {
      if (Math.abs(translationX) >= SWIPE_DISTANCE) goBy(translationX < 0 ? 1 : -1);
    });

  const week = weekOf(date, firstWeekday);
  const heading = {
    day: () => titleOf(date, { now: instant, timeZone, language, t }),
    week: () => {
      const shown = new Set([...groupByDate(items, week).values()].flat());
      const [firstYear, lastYear] = [formatYear(first, language), formatYear(last, language)];
      const isThisYear = first.slice(0, 4) === today.slice(0, 4);
      return {
        // The year is on the line below, where it has room.
        title: formatDateRange(first, last, last, language),
        subtitle: [
          !isThisYear && (firstYear === lastYear ? firstYear : `${firstYear}–${lastYear}`),
          shown.size > 0 ? describeCount(countOf([...shown])) : t('calendar.nothing'),
        ]
          .filter(Boolean)
          .join(' · '),
      };
    },
    month: () => ({
      title: formatMonthName(date, language),
      subtitle: formatYear(date, language),
    }),
  }[view]();

  const isAway =
    view === 'day'
      ? date !== today || strip.isAway
      : view === 'week'
        ? !week.includes(today)
        : date !== today;
  const extraSpace = isAway ? BACK_SPACE : 0;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
        <Glow />
        <CalendarHeader
          title={heading.title}
          subtitle={heading.subtitle}
          view={view}
          date={date}
          onChangeView={(next) => goTo(next, date)}
          onChangeDate={(next) => goTo(view, next)}
          onStep={goBy}
        />
        {view === 'day' ? (
          <View>
            <WeekStrip
              start={strip.start}
              page={strip.page}
              onChangePage={strip.setPage}
              selected={date}
              today={today}
              markOfDate={(day) => markOf(byDate.get(day) ?? [])}
              onSelect={openDay}
            />
          </View>
        ) : null}
        <GestureDetector gesture={swipe}>
          <View className="flex-1" collapsable={false}>
            {/* A new key makes each period open at its own place instead of the last one's. */}
            <SoftSwap key={`${view} ${view === 'day' ? date : first}`} fills>
              {view === 'day' ? (
                <DayView
                  date={date}
                  now={now}
                  items={items}
                  extraSpace={extraSpace}
                  onPickTime={(start) => schedule({ date: dateOf(start), time: timeOf(start) })}
                  onOpenDay={openDay}
                  {...context}
                />
              ) : view === 'week' ? (
                <WeekView
                  week={week}
                  now={now}
                  items={items}
                  extraSpace={extraSpace}
                  onOpenDay={openDay}
                  {...context}
                />
              ) : (
                <MonthView
                  date={date}
                  today={today}
                  firstWeekday={firstWeekday}
                  items={items}
                  extraSpace={extraSpace}
                  onSelect={(day) => goTo('month', day)}
                  onOpenDay={openDay}
                  {...context}
                />
              )}
            </SoftSwap>
          </View>
        </GestureDetector>
        <BarFade />
        {isAway ? (
          <BackToToday
            onPress={() => {
              strip.showToday();
              goTo(view, today);
            }}
          />
        ) : null}
        <FloatingButton label={t('calendar.schedule')} onPress={() => schedule({ date })} />
      </View>
    </GestureHandlerRootView>
  );
}
