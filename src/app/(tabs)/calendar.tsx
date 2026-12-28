import { getCalendars } from 'expo-localization';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingButton } from '@/components/ui/floating-button';
import { isSamePeriod, step, visibleDates, type CalendarView } from '@/features/calendar/calendar';
import { CalendarHeader } from '@/features/calendar/calendar-header';
import { setCalendarPosition, useCalendarPosition } from '@/features/calendar/calendar-position';
import { DayView } from '@/features/calendar/day-view';
import { MonthView } from '@/features/calendar/month-view';
import { useCalendarItems } from '@/features/calendar/use-calendar-items';
import { WeekView } from '@/features/calendar/week-view';
import { useCategories } from '@/features/templates/use-categories';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { formatDateRange, formatDay, formatMonth } from '@/utils/format-date';
import { dateOf, timeOf, toWallTime } from '@/utils/wall-time';

const MONDAY = 2;
/** How far a finger has to move sideways to change the date. */
const SWIPE_DISTANCE = 60;

export default function CalendarScreen() {
  const { t, language } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const categories = useCategories().byId;
  const timeZone = useTimeZone();
  const now = toWallTime(useNow(), timeZone);
  const today = dateOf(now);
  const { view, date = today } = useCalendarPosition();
  // Follows the phone's region and settings.
  const firstWeekday = getCalendars()[0]?.firstWeekday ?? MONDAY;
  const [first, last] = visibleDates(view, date, firstWeekday);
  const items = useCalendarItems(first, last, timeZone);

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

  const title = {
    day: () => formatDay(date, today, language),
    week: () => formatDateRange(first, last, today, language),
    month: () => formatMonth(date, language),
  }[view]();
  const shared = { today, firstWeekday, items, categories, onOpenDay: openDay };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View className="flex-1 bg-canvas" style={{ paddingTop: insets.top }}>
        <CalendarHeader
          title={title}
          view={view}
          date={date}
          onChangeView={(next) => goTo(next, date)}
          onChangeDate={(next) => goTo(view, next)}
          onStep={goBy}
          onToday={() => goTo(view, today)}
        />
        <GestureDetector gesture={swipe}>
          <View className="flex-1" collapsable={false}>
            {/* A new key makes each period open at its own place instead of the last one's. */}
            {view === 'day' ? (
              <DayView
                key={date}
                date={date}
                now={now}
                items={items}
                categories={categories}
                onPickTime={(start) => schedule({ date: dateOf(start), time: timeOf(start) })}
                onShowMore={() => goTo('week', date)}
              />
            ) : view === 'week' ? (
              <WeekView key={date} date={date} {...shared} />
            ) : (
              <MonthView key={first} date={date} {...shared} />
            )}
          </View>
        </GestureDetector>
        <FloatingButton label={t('calendar.schedule')} onPress={() => schedule({ date })} />
      </View>
    </GestureHandlerRootView>
  );
}
