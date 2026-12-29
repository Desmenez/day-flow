import { useCallback, useMemo } from 'react';

import { useDatabaseQuery } from '@/db/use-database-query';
import type { RowDetail } from '@/features/activities/activity-list';
import { activityRepository, repeats } from '@/features/activities/activity-store';
import { searchRange } from '@/features/activities/overlaps';
import { findBegun, isMissed } from '@/features/activities/repeats';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf, toWallTime } from '@/utils/wall-time';

import { toCalendarItems, type CalendarItem } from './calendar';
import { describeLongDay } from './long-day';
import { describeNight, type Night } from './night';

/** Everything planned on these dates, and some days around them. Follows the database. */
export function useCalendarItems(first: string, last: string, timeZone: string): CalendarItem[] {
  const [from, to] = searchRange(first, last);
  const activities = useDatabaseQuery(
    useCallback(() => repeats.listPlannedBetween(from, to), [from, to]),
  );
  return useMemo(() => toCalendarItems(activities, timeZone), [activities, timeZone]);
}

export type ItemDetail = RowDetail & {
  /** What needs attention, in a word: "Overdue", "Now" or "In progress". */
  state?: string;
};

/**
 * The line under an activity's title, such as "Overlaps · 18:00–19:00". With a date, a long
 * activity says which of its days that is. With `showsNight`, one that passes midnight has its
 * other day in `night`, and no longer in the line.
 */
export function useDescribeItem() {
  const { t, language } = useI18n();
  const { describePlan, now, timeZone } = useDescribePlan();
  const parts = useDatabaseQuery(activityRepository.listParts);
  const begun = useMemo(() => findBegun(parts, now), [parts, now]);
  const today = dateOf(toWallTime(now, timeZone));

  const describeIn = (item: CalendarItem, date: string | undefined, night?: Night): ItemDetail => {
    const { activity, overlaps } = item;
    const plan = describePlan(activity, night !== undefined);
    const time =
      item.isLong && date
        ? describeLongDay(item, date, { today, language, t })
        : (night?.from ?? plan?.time ?? '');
    const withTime = (...labels: (string | false)[]) =>
      [...labels, time].filter(Boolean).join(' · ');

    if (activity.status === 'completed') {
      const text = withTime(t('calendar.completed'));
      return { text, icon: 'checkmark-circle', isFaded: true };
    }
    if (activity.status === 'skipped') {
      const text = withTime(t('calendar.skipped'));
      return { text, icon: 'play-skip-forward-circle', isFaded: true, isHollow: true };
    }
    if (isMissed(activity, begun, now)) {
      return {
        text: withTime(t('calendar.missed')),
        icon: 'repeat',
        isFaded: true,
        isHollow: true,
      };
    }
    if (activity.status === 'planned' && plan?.state === 'overdue') {
      const state = t('today.overdue');
      return { text: withTime(state), state, tone: 'danger', isHollow: true };
    }
    const state =
      activity.status === 'in_progress'
        ? t('activity.inProgress')
        : plan?.state === 'now' && !item.isLong
          ? t('plan.now')
          : undefined;
    const text = withTime(state ?? false, overlaps && t('calendar.overlaps'));
    if (overlaps) return { text, state, tone: 'danger', icon: 'alert-circle-outline' };
    return {
      text,
      state,
      tone: state ? 'accent' : undefined,
      icon: activity.seriesId ? 'repeat' : undefined,
    };
  };

  return (item: CalendarItem, date?: string, showsNight = false): ItemDetail => {
    const night =
      showsNight && date ? describeNight(item, date, { today, language, t }) : undefined;
    return { ...describeIn(item, date, night), night };
  };
}
