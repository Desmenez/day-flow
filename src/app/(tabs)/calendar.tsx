import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { SlideInLeft, SlideOutLeft } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { FloatingButton } from '@/components/ui/floating-button';
import { BarFade, Glow } from '@/components/ui/gradients';
import { useHasChanged } from '@/components/ui/motion';
import { BackToToday } from '@/features/calendar/back-to-today';
import {
  countOf,
  groupByDate,
  visibleDates,
  weekOf,
  type CalendarView,
} from '@/features/calendar/calendar';
import { CalendarHeader } from '@/features/calendar/calendar-header';
import { CalendarPager, TURN } from '@/features/calendar/calendar-pager';
import {
  getCalendarPosition,
  setCalendarPosition,
  useCalendarPosition,
} from '@/features/calendar/calendar-position';
import { titleOf } from '@/features/calendar/day-title';
import { isAwayFromToday, nextDate } from '@/features/calendar/pages';
import { useCalendarItems } from '@/features/calendar/use-calendar-items';
import { useDescribeCount } from '@/features/calendar/use-describe-count';
import { useStripPage } from '@/features/calendar/use-strip-page';
import { markOf } from '@/features/calendar/week-pages';
import { WeekStrip } from '@/features/calendar/week-strip';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { readFirstWeekday } from '@/utils/first-weekday';
import { formatDateRange, formatMonthName, formatYear } from '@/utils/format-date';
import { dateOf, toWallTime } from '@/utils/wall-time';

/** Until it is measured. */
const STRIP_HEIGHT = 86;

export default function CalendarScreen() {
  const { t, language } = useI18n();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const describeCount = useDescribeCount();
  const timeZone = useTimeZone();
  const instant = useNow();
  const now = toWallTime(instant, timeZone);
  const today = dateOf(now);
  const { view, date = today } = useCalendarPosition();
  const firstWeekday = readFirstWeekday();
  const [first, last] = visibleDates(view, date, firstWeekday);
  const items = useCalendarItems(first, last, timeZone);
  const hasOtherView = useHasChanged(view);
  const [stripHeight, setStripHeight] = useState(STRIP_HEIGHT);

  const strip = useStripPage(date, today, date);
  const nearby = useCalendarItems(strip.dates[0] ?? date, strip.dates.at(-1) ?? date, timeZone);
  const byDate = useMemo(() => groupByDate(nearby, strip.dates), [nearby, strip.dates]);

  const goTo = (nextView: CalendarView, nextDate: string) =>
    setCalendarPosition({ view: nextView, date: nextDate === today ? undefined : nextDate });
  const goBy = useCallback(
    (direction: 1 | -1) => {
      // Not what was drawn last: a second swipe can come before that.
      const { view, date = today } = getCalendarPosition();
      const next = nextDate({ view, date }, direction, { today, firstWeekday });
      setCalendarPosition({ view, date: next === today ? undefined : next });
    },
    [today, firstWeekday],
  );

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
    isAwayFromToday({ view, date }, { today, firstWeekday }) || (view === 'day' && strip.isAway);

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
        <View className="flex-1">
          <CalendarPager
            view={view}
            date={date}
            today={today}
            firstWeekday={firstWeekday}
            stripHeight={stripHeight}
            isStripAway={view === 'day' && strip.isAway}
            onTurn={goBy}
          />
          {view === 'day' ? (
            // Above the pages, so that they don't move up or down when it comes or goes.
            <Animated.View
              entering={
                hasOtherView ? SlideInLeft.duration(TURN.duration).easing(TURN.easing) : undefined
              }
              exiting={SlideOutLeft.duration(TURN.duration).easing(TURN.easing)}
              onLayout={({ nativeEvent }) => setStripHeight(nativeEvent.layout.height)}
              style={{ position: 'absolute', top: 0, left: 0, right: 0 }}
            >
              <WeekStrip
                start={strip.start}
                page={strip.page}
                onChangePage={strip.setPage}
                selected={date}
                today={today}
                markOfDate={(day) => markOf(byDate.get(day) ?? [])}
                onSelect={(day) => goTo('day', day)}
              />
            </Animated.View>
          ) : null}
        </View>
        <BarFade />
        {isAway ? (
          <BackToToday
            onPress={() => {
              strip.showToday();
              goTo(view, today);
            }}
          />
        ) : null}
        <FloatingButton
          label={t('calendar.schedule')}
          onPress={() =>
            router.push({ pathname: '/activity/new', params: { date, from: 'calendar' } })
          }
        />
      </View>
    </GestureHandlerRootView>
  );
}
