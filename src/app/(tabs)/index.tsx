import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Ionicons from '@expo/vector-icons/Ionicons';
import { useBarSpace } from '@/components/ui/bar-space';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FloatingButton } from '@/components/ui/floating-button';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { groupPlanned, startOfToday } from '@/features/activities/today';
import { BackupNotice } from '@/features/backup/backup-notice';
import { groupByDate, isOnDate, toCalendarItems } from '@/features/calendar/calendar';
import { BACK_SPACE, BackToToday } from '@/features/calendar/back-to-today';
import { titleOf } from '@/features/calendar/day-title';
import { LongBar } from '@/features/calendar/long-bar';
import { isFromNightBefore } from '@/features/calendar/night';
import { useCalendarItems, useDescribeItem } from '@/features/calendar/use-calendar-items';
import { useStripPage } from '@/features/calendar/use-strip-page';
import { markOf } from '@/features/calendar/week-pages';
import { WeekStrip } from '@/features/calendar/week-strip';
import { findNextEvent } from '@/features/events/events';
import { useEvents } from '@/features/events/use-events';
import { useCovers } from '@/features/photos/use-covers';
import { useCategories } from '@/features/templates/use-categories';
import { arrangeToday } from '@/features/today/arrange-today';
import { DayPage } from '@/features/today/day-page';
import { progressOf } from '@/features/today/day-progress';
import { OtherDayPlans } from '@/features/today/other-day-plans';
import { showDay, useShownDay } from '@/features/today/shown-day';
import { TodayLines } from '@/features/today/today-lines';
import { MissedToday, TodayPlans, TomorrowPlans } from '@/features/today/today-plans';
import { UndoBar } from '@/features/today/undo-bar';
import { useDescribeToday } from '@/features/today/use-describe-today';
import { useFinishing, type Finishing } from '@/features/today/use-finishing';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf, shiftDate, toWallTime } from '@/utils/wall-time';

/** One day at a time. It opens on today, and the strip shows other days. */
export default function TodayScreen() {
  const { t, language } = useI18n();
  const router = useRouter();
  const now = useNow();
  const timeZone = useTimeZone();
  const categories = useCategories().byId;
  const today = dateOf(toWallTime(now, timeZone));
  const { date = today, visit } = useShownDay();
  const isToday = date === today;

  const request = `${visit} ${date}`;
  const strip = useStripPage(date, today, request);
  const nearby = useCalendarItems(strip.dates[0] ?? date, strip.dates.at(-1) ?? date, timeZone);
  const byDate = useMemo(() => groupByDate(nearby, strip.dates), [nearby, strip.dates]);
  const shownItems = useCalendarItems(date, date, timeZone);

  const inProgress = useDatabaseQuery(activityRepository.listInProgress);
  const planned = useDatabaseQuery(useCallback(() => repeats.listCurrent(now), [now]));
  // A number stays equal all day, so the query runs again only when the day changes.
  const dayStart = startOfToday(now, timeZone).getTime();
  const finished = useDatabaseQuery(
    useCallback(() => activityRepository.listFinishedSince(new Date(dayStart)), [dayStart]),
  );
  const sections = groupPlanned(planned, now, timeZone);
  // A trip isn't something to finish today, so it is a bar above what is.
  const longOnes = isToday
    ? toCalendarItems([...inProgress, ...sections.today], timeZone).filter(
        (item) => item.isLong && isOnDate(item, today),
      )
    : shownItems.filter((item) => item.isLong && isOnDate(item, date));
  const longIds = new Set(longOnes.map((item) => item.activity.id));
  const isShort = (activity: ActivitySummary) => !longIds.has(activity.id);
  const shortInProgress = inProgress.filter(isShort);
  const shortToday = sections.today.filter(isShort);
  const { overdue } = sections;
  const day = { today, timeZone };
  const progress = progressOf([...shortInProgress, ...overdue, ...shortToday], finished, day);
  const { first, later, missed, fromEarlierDays, showsTomorrow } = arrangeToday(
    { inProgress: shortInProgress, overdue, today: shortToday },
    now,
    day,
  );

  const tomorrow = shiftDate(today, 1);
  const allOfTomorrow = useCalendarItems(tomorrow, tomorrow, timeZone).filter(
    (item) => !item.isLong && isOnDate(item, tomorrow),
  );
  const withStatus = (...statuses: ActivitySummary['status'][]) =>
    allOfTomorrow.filter((item) => statuses.includes(item.activity.status));
  const tomorrowItems = [...withStatus('planned', 'in_progress'), ...withStatus('completed')];
  const { describeDoneEarly } = useDescribeToday();
  const { events, describe: describeEvent } = useEvents();
  const nextEvent = findNextEvent(events, today, timeZone);

  const covers = useCovers([...longIds]);
  const describe = useDescribeItem();
  const themeColors = useThemeColors();
  const isEmpty =
    !first &&
    missed.length +
      fromEarlierDays.length +
      finished.length +
      longOnes.length +
      tomorrowItems.length ===
      0;

  const isAway = !isToday || strip.isAway;
  const finishing = useFinishing();
  const goBy = (direction: 1 | -1) => {
    const next = shiftDate(date, direction);
    showDay(next === today ? undefined : next);
  };
  // A row that can be slid gets every movement to the side, so it passes the fast ones on.
  const actionsFor: Finishing['actionsFor'] = (activity, options) => ({
    ...finishing.actionsFor(activity, options),
    onFastSwipe: goBy,
  });
  const barSpace = useBarSpace();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <DayPage
        title={titleOf(date, { now, timeZone, language, t })}
        progress={
          isToday && progress.total > 0
            ? t('activity.progress', { checked: progress.done, total: progress.total })
            : undefined
        }
        visit={request}
        extraSpace={isAway ? BACK_SPACE : 0}
        onSwipe={goBy}
        button={
          <IconButton
            variant="round"
            icon="time-outline"
            label={t('history.open')}
            onPress={() => router.push('/history')}
          />
        }
        strip={
          <WeekStrip
            start={strip.start}
            page={strip.page}
            onChangePage={strip.setPage}
            selected={date}
            today={today}
            markOfDate={(day) => markOf(byDate.get(day) ?? [])}
            onSelect={(day) => showDay(day === today ? undefined : day)}
          />
        }
      >
        {isToday ? (
          <View className="px-gutter">
            <BackupNotice now={now} />
          </View>
        ) : null}
        {(isToday ? [] : longOnes).map((item) => (
          <LongBar
            key={item.activity.id}
            item={item}
            date={date}
            categories={categories}
            covers={covers}
            describe={describe}
          />
        ))}
        {isToday ? (
          <>
            {isEmpty ? (
              <View className="pb-4 pt-12">
                <EmptyState
                  icon="today-outline"
                  title={t('today.empty.title')}
                  body={t('today.empty.body')}
                >
                  <Button
                    label={t('today.openLibrary')}
                    onPress={() => router.navigate('/library')}
                  />
                </EmptyState>
              </View>
            ) : null}
            {first || missed.length > 0 || isEmpty ? null : (
              <View className="flex-row items-center justify-center gap-2.5 px-gutter py-4">
                <Ionicons
                  name="moon"
                  size={18}
                  color={themeColors['ink-muted']}
                  accessible={false}
                />
                <Text tone="muted" className="shrink">
                  {t(progress.total > 0 || finished.length > 0 ? 'today.end' : 'today.empty.title')}
                </Text>
              </View>
            )}
            <TodayPlans
              first={first}
              later={later}
              categories={categories}
              actionsFor={actionsFor}
            />
            <MissedToday
              activities={missed}
              categories={categories}
              finishing={finishing}
              actionsFor={actionsFor}
            />
            {showsTomorrow ? (
              <TomorrowPlans
                activities={tomorrowItems.map((item) => item.activity)}
                categories={categories}
                describe={(activity) => {
                  if (activity.status === 'completed') return describeDoneEarly(activity);
                  const item = tomorrowItems.find((other) => other.activity.id === activity.id);
                  return item ? describe(item, tomorrow, true) : { text: '' };
                }}
                actionsFor={actionsFor}
                onOpen={() => showDay(tomorrow)}
              />
            ) : null}
            <TodayLines
              fromEarlierDays={fromEarlierDays}
              trips={longOnes.map((item) => ({
                activity: item.activity,
                text: describe(item, today).text,
              }))}
              event={
                nextEvent && {
                  activity: nextEvent,
                  until: describeEvent(nextEvent).until,
                }
              }
              progress={progress}
              finished={finished}
              categories={categories}
              finishing={finishing}
            />
          </>
        ) : (
          <OtherDayPlans
            date={date}
            items={shownItems.filter(
              (item) => !item.isLong && (isOnDate(item, date) || isFromNightBefore(item, date)),
            )}
            hasLongOnes={longOnes.length > 0}
            categories={categories}
          />
        )}
      </DayPage>
      {isAway ? <BackToToday onPress={() => showDay()} /> : null}
      {finishing.last ? (
        <View
          pointerEvents="box-none"
          className="absolute left-3 right-3"
          style={{ bottom: barSpace - 12 + (isAway ? BACK_SPACE : 0) }}
        >
          <UndoBar {...finishing} />
        </View>
      ) : null}
      <FloatingButton
        label={t('calendar.schedule')}
        onPress={() =>
          router.push({
            pathname: '/activity/new',
            params: { from: 'today', ...(isToday ? {} : { date }) },
          })
        }
      />
    </GestureHandlerRootView>
  );
}
