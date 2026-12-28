import type { ActivitySummary } from '@/db/repositories/activity-repository';
import { useNow } from '@/hooks/use-now';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

import { describeDay, describePlan, type PlanDescription } from './describe-plan';
import { planOf } from './plan';

type Planned = Pick<ActivitySummary, 'plannedStart' | 'plannedEnd' | 'plannedTimeZone'>;

/** Describes planned times. Follows the clock, the phone's time zone and its language. */
export function useDescribePlan() {
  const { t, language } = useI18n();
  const now = useNow();
  const timeZone = useTimeZone();
  const options = { now, timeZone, language, t };
  return {
    now,
    timeZone,
    describeDay: (date: string) => describeDay(date, options),
    describePlan: (activity: Planned): PlanDescription | null => {
      const plan = planOf(activity);
      return plan && describePlan(plan, options);
    },
  };
}
