import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { activityRepository } from '@/features/activities/activity-store';
import { isLong, movePlanTo, planOf } from '@/features/activities/plan';
import { repeatOf } from '@/features/activities/repeats';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { useDescribeEvent } from '@/features/events/use-events';
import { useI18n } from '@/i18n/use-i18n';
import { formatDuration } from '@/utils/format-duration';
import { timeOf, toWallTime } from '@/utils/wall-time';

import type { LibraryGroup, LibraryItem } from './library';

export type ItemDetail = {
  text: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  isOverdue?: boolean;
};

/** The line below the title. `group` is the page it is on, or empty on the Library itself. */
export function useDescribeItem(group?: LibraryGroup) {
  const { t } = useI18n();
  const { timeZone, describePlan, describeRepeat } = useDescribePlan();
  const { describe: describeEvent } = useDescribeEvent();
  const parts = useDatabaseQuery(activityRepository.listParts);

  const describeActivity = (activity: ActivitySummary): ItemDetail => {
    const { status, finishedAt, isEvent } = activity;
    if (status === 'completed' || status === 'skipped') {
      const time = finishedAt ? timeOf(toWallTime(finishedAt, timeZone)) : '';
      const text = t(status === 'completed' ? 'activity.completedAt' : 'activity.skippedAt', {
        time,
      });
      return { text, icon: 'checkmark-circle-outline' };
    }
    const saved = planOf(activity);
    const plan = describePlan(activity);
    if (status === 'in_progress' || !saved || !plan) {
      return { text: t('activity.inProgress'), icon: 'play-circle-outline' };
    }
    if (plan.state === 'overdue') {
      const time = `${plan.day}, ${plan.time}`;
      return { text: t('plan.overdue', { time }), isOverdue: true };
    }

    const start = timeOf(movePlanTo(saved, timeZone).start);
    const event = describeEvent(activity);
    const when = isLong(saved) ? event.when : `${plan.day}, ${start}`;
    const repeat = repeatOf(parts, activity);
    if (repeat) {
      // When it ends is on its own page. Here the line would become too long.
      const pattern = describeRepeat({ pattern: repeat.pattern, endDate: null }, saved.timeZone);
      const isPatternFirst = group === undefined || group === 'repeats';
      const usual = `${pattern}, ${repeat.part.startTime}`;
      const text = !isPatternFirst
        ? `${when} · ${pattern}`
        : group
          ? `${usual} · ${t('routines.next', { time: plan.day })}`
          : usual;
      return { text, icon: 'repeat' };
    }
    if (group === 'events') return { text: `${when} · ${event.until}` };
    return { text: when, icon: isEvent ? 'star-outline' : undefined };
  };

  return (item: LibraryItem): ItemDetail => {
    if (item.kind === 'plan') return describeActivity(item.activity);
    const { durationMinutes, tags } = item.template;
    const details = [
      // On the page of the templates, that would be on every line.
      group === 'templates' ? undefined : t('library.template'),
      durationMinutes === null ? undefined : formatDuration(durationMinutes, t),
      ...(group === 'templates' ? tags : []),
    ];
    return {
      text: details.filter(Boolean).join(' · '),
      icon: group === 'templates' ? undefined : 'bookmark-outline',
    };
  };
}
