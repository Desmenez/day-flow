import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { FloatingButton } from '@/components/ui/floating-button';
import { IconButton } from '@/components/ui/icon-button';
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
import { NextEventCard } from '@/features/events/next-event-card';
import { useCovers } from '@/features/photos/use-covers';
import { useCategories } from '@/features/templates/use-categories';
import { DayPage } from '@/features/today/day-page';
import { progressOf } from '@/features/today/day-progress';
import { DoneCard } from '@/features/today/done-card';
import { OtherDayPlans } from '@/features/today/other-day-plans';
import { showDay, useShownDay } from '@/features/today/shown-day';
import { TodayPlans } from '@/features/today/today-plans';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf, toWallTime } from '@/utils/wall-time';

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
  const left = [...shortInProgress, ...sections.overdue, ...shortToday];
  const progress = progressOf(left, finished);

  const covers = useCovers([...longIds]);
  const describe = useDescribeItem();

  const isAway = !isToday || strip.isAway;

  return (
    <View className="flex-1">
      <DayPage
        title={titleOf(date, { now, timeZone, language, t })}
        progress={
          isToday && progress.total > 0
            ? t('activity.progress', { checked: progress.done, total: progress.total })
            : undefined
        }
        visit={request}
        extraSpace={isAway ? BACK_SPACE : 0}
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
        {isToday ? <NextEventCard categories={categories} /> : null}
        {longOnes.map((item) => (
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
            <DoneCard progress={progress} finished={finished} categories={categories} />
            {left.length > 0 || finished.length > 0 || longOnes.length > 0 ? (
              <TodayPlans
                inProgress={shortInProgress}
                overdue={sections.overdue}
                today={shortToday}
                categories={categories}
              />
            ) : (
              <View className="pt-12">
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
            )}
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
      <FloatingButton
        label={t('calendar.schedule')}
        onPress={() =>
          router.push({
            pathname: '/activity/new',
            params: { from: 'today', ...(isToday ? {} : { date }) },
          })
        }
      />
    </View>
  );
}
