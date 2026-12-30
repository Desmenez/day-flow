import type { ActivitySummary } from '@/db/repositories/activity-repository';
import type { RowDetail } from '@/features/activities/activity-list';
import { isLong, movePlanTo, planOf } from '@/features/activities/plan';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { useFinishedLabel } from '@/features/activities/use-finished-label';
import { describeNight, type Night } from '@/features/calendar/night';
import { useI18n } from '@/i18n/use-i18n';
import { formatMoment } from '@/utils/format-date';
import { dateOf, timeOf, toWallTime } from '@/utils/wall-time';

import { dayOf } from './day-of';

/** The line above the title of each activity on Today. */
export function useDescribeToday() {
  const { t, language } = useI18n();
  const { now, timeZone, describePlan, describeDay } = useDescribePlan();
  const finishedLabel = useFinishedLabel();

  const nightOf = (activity: ActivitySummary): Night | undefined => {
    const plan = planOf(activity);
    if (!plan) return undefined;
    const today = dateOf(toWallTime(now, timeZone));
    const item = { ...movePlanTo(plan, timeZone), isLong: isLong(plan) };
    return describeNight(item, today, { today, language, t });
  };

  const describeRunning = (activity: ActivitySummary): RowDetail => {
    const { totalItems, checkedItems, startedAt } = activity;
    const parts = [
      totalItems > 0 && t('activity.progress', { checked: checkedItems, total: totalItems }),
      startedAt &&
        t('activity.startedAt', { time: formatMoment(startedAt, { language, timeZone }) }),
    ];
    return { text: parts.filter(Boolean).join(' · '), isRunning: true };
  };

  const describePlanned = (activity: ActivitySummary): RowDetail => {
    const icon = activity.seriesId ? 'repeat' : undefined;
    const night = nightOf(activity);
    const plan = describePlan(activity, night !== undefined);
    const time = night?.from ?? plan?.time ?? '';
    if (plan?.state === 'now') {
      return { text: `${t('plan.now')} · ${time}`, tone: 'accent', icon, night };
    }
    return { text: time, icon, night };
  };

  /** For what was started and left, or never started. */
  const describeNotFinished = (activity: ActivitySummary): RowDetail => {
    if (activity.status === 'in_progress') {
      return { ...describeRunning(activity), isRunning: false };
    }
    const plan = describePlan(activity);
    return {
      text: plan ? `${plan.day}, ${plan.time}` : '',
      tone: 'danger',
      icon: activity.seriesId ? 'repeat' : undefined,
      isHollow: true,
    };
  };

  /** The same for today, where the day is known. */
  const describeMissed = (activity: ActivitySummary): RowDetail => {
    const { status, totalItems, checkedItems, seriesId } = activity;
    const plan = describePlan(activity);
    if (!plan) return describeNotFinished(activity);
    const progress =
      status === 'in_progress' &&
      totalItems > 0 &&
      t('activity.progress', { checked: checkedItems, total: totalItems });
    return {
      text: [plan.time, progress].filter(Boolean).join(' · '),
      tone: 'danger',
      icon: seriesId ? 'repeat' : undefined,
      isHollow: true,
    };
  };

  /** For what was completed or skipped today. A plan of another day says which one. */
  const describeFinished = (activity: ActivitySummary): RowDetail => {
    const day = planOf(activity) && dayOf(activity, timeZone);
    const isOfToday = !day || day === dateOf(toWallTime(now, timeZone));
    return {
      text: [!isOfToday && describeDay(day), finishedLabel(activity)].filter(Boolean).join(' · '),
      isFaded: true,
      isHollow: activity.status === 'skipped',
    };
  };

  /** For a plan of tomorrow that is completed already. */
  const describeDoneEarly = ({ finishedAt }: ActivitySummary): RowDetail => {
    const at = finishedAt && toWallTime(finishedAt, timeZone);
    return {
      text: at
        ? t('today.doneEarly', { time: `${describeDay(dateOf(at))}, ${timeOf(at)}` })
        : t('calendar.completed'),
      icon: 'checkmark-circle',
      isFaded: true,
    };
  };

  return {
    now,
    nightOf,
    describeRunning,
    describePlanned,
    describeNotFinished,
    describeMissed,
    describeFinished,
    describeDoneEarly,
  };
}
