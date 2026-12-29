import { describeRepeat } from '@/features/activities/describe-repeat';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf, toWallTime } from '@/utils/wall-time';

import type { Routine } from './routines';

/** The pattern of a routine as text, and when it happens next. */
export function useDescribeRoutine() {
  const { t, language } = useI18n();
  const { now, timeZone, describePlan } = useDescribePlan();
  const today = dateOf(toWallTime(now, timeZone));

  return ({ repeat, coming, isEnded }: Routine) => {
    const plan = coming[0] && describePlan(coming[0]);
    const next =
      plan &&
      (plan.state === 'now'
        ? `${t('plan.now')} · ${plan.time}`
        : t('routines.next', { time: `${plan.day}, ${plan.time}` }));
    return {
      pattern: describeRepeat(repeat, { t, language, today }),
      next: next || (isEnded ? t('routines.ended') : t('activity.inProgress')),
    };
  };
}
