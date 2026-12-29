import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { ActivityList, type RowDetail } from '@/features/activities/activity-list';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { groupPlanned, startOfToday } from '@/features/activities/today';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { useFinishedLabel } from '@/features/activities/use-finished-label';
import { BackupNotice } from '@/features/backup/backup-notice';
import { useCategories } from '@/features/templates/use-categories';
import { useI18n } from '@/i18n/use-i18n';
import { formatDayHeading, formatMoment } from '@/utils/format-date';

export default function TodayScreen() {
  const { t, language } = useI18n();
  const router = useRouter();
  const { now, timeZone, describePlan, describeDay } = useDescribePlan();
  const finishedLabel = useFinishedLabel();
  const categories = useCategories().byId;

  const inProgress = useDatabaseQuery(activityRepository.listInProgress);
  const planned = useDatabaseQuery(useCallback(() => repeats.listCurrent(now), [now]));
  // A number stays equal all day, so the query runs again only when the day changes.
  const dayStart = startOfToday(now, timeZone).getTime();
  const done = useDatabaseQuery(
    useCallback(() => activityRepository.listFinishedSince(new Date(dayStart)), [dayStart]),
  );
  const { overdue, today, upcoming } = groupPlanned(planned, now, timeZone);

  const describeProgress = ({ totalItems, checkedItems, startedAt }: ActivitySummary) => ({
    text: [
      totalItems > 0 && t('activity.progress', { checked: checkedItems, total: totalItems }),
      startedAt &&
        t('activity.startedAt', { time: formatMoment(startedAt, { language, timeZone }) }),
    ]
      .filter(Boolean)
      .join(' · '),
  });
  const describeTime = (activity: ActivitySummary): RowDetail => {
    const plan = describePlan(activity);
    if (!plan) return { text: '' };
    const icon = activity.seriesId ? 'repeat' : undefined;
    if (plan.state === 'overdue') {
      return { text: `${plan.day}, ${plan.time}`, tone: 'danger', icon };
    }
    if (plan.state === 'now') {
      return { text: `${t('plan.now')} · ${plan.time}`, tone: 'accent', icon };
    }
    return { text: plan.time, icon };
  };

  const openLibrary = (
    <Button label={t('today.openLibrary')} onPress={() => router.navigate('/library')} />
  );
  const heading = {
    title: t('tabs.today'),
    subtitle: formatDayHeading(now, { language, timeZone }),
    headerButton: (
      <IconButton
        icon="time-outline"
        label={t('history.open')}
        onPress={() => router.push('/history')}
      />
    ),
    action: {
      label: t('calendar.schedule'),
      onPress: () => router.push({ pathname: '/activity/new', params: { from: 'today' } }),
    },
  };

  if (inProgress.length + planned.length + done.length === 0) {
    return (
      <Screen {...heading}>
        <BackupNotice now={now} />
        <EmptyState
          icon="today-outline"
          title={t('today.empty.title')}
          body={t('today.empty.body')}
        >
          {openLibrary}
        </EmptyState>
      </Screen>
    );
  }

  return (
    <Screen {...heading}>
      <BackupNotice now={now} />
      <View className="-mx-gutter">
        <ActivityList
          title={t('activity.inProgress')}
          activities={inProgress}
          categories={categories}
          describe={describeProgress}
        />
        <ActivityList
          title={t('today.overdue')}
          activities={overdue}
          categories={categories}
          describe={describeTime}
        />
        <ActivityList
          title={t('tabs.today')}
          activities={today}
          categories={categories}
          describe={describeTime}
        />
        {planned.length === 0 ? (
          <View className="gap-3 px-gutter pb-6 pt-2">
            <Text tone="muted">{t('today.empty.title')}</Text>
            {openLibrary}
          </View>
        ) : null}
        {upcoming.length > 0 ? (
          <Text variant="title" accessibilityRole="header" className="px-gutter pb-1 pt-4">
            {t('today.upcoming')}
          </Text>
        ) : null}
        {upcoming.map(({ date, activities }) => (
          <ActivityList
            key={date}
            title={describeDay(date)}
            activities={activities}
            categories={categories}
            describe={describeTime}
          />
        ))}
        <ActivityList
          title={t('today.done')}
          activities={done}
          categories={categories}
          describe={(activity) => ({ text: finishedLabel(activity) })}
        />
      </View>
    </Screen>
  );
}
