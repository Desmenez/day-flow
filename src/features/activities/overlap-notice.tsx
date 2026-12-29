import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useMemo } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import type { Repeat } from '@/db/repositories/occurrences';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { datesBetween } from '@/utils/recurrence';
import { dateOf, shiftDate } from '@/utils/wall-time';

import { repeats } from './activity-store';
import { findOverlaps, searchRange, type Overlap } from './overlaps';
import { setDate } from './plan';
import { useDescribePlan } from './use-describe-plan';

const SHOWN = 3;
/** How many days of a repeat are checked. */
const CHECKED_DAYS = 90;

type OverlapNoticeProps = {
  /** The first time, if it repeats. */
  plan: Plan;
  repeat: Repeat | null;
  /** Left out, because an activity doesn't overlap itself. */
  activityId?: string;
  /** Left out as well when changing a repeat. */
  seriesId?: string;
};

/** The activities that a plan would overlap. */
export function useOverlaps({ plan, repeat, activityId, seriesId }: OverlapNoticeProps): Overlap[] {
  const first = dateOf(plan.start);
  const last = repeat ? shiftDate(first, CHECKED_DAYS) : dateOf(plan.end);
  const [from, to] = searchRange(first, last);
  const nearby = useDatabaseQuery(
    useCallback(() => repeats.listPlannedBetween(from, to), [from, to]),
  );
  const { start, end, timeZone } = plan;
  return useMemo(() => {
    const own = { start, end, timeZone };
    const plans = repeat
      ? datesBetween({ ...repeat, startDate: first }, first, last).map((date) => setDate(own, date))
      : [own];
    const others = nearby.filter(
      (other) => other.id !== activityId && (!seriesId || other.seriesId !== seriesId),
    );
    return findOverlaps(plans, others);
  }, [start, end, timeZone, repeat, first, last, nearby, activityId, seriesId]);
}

/** Says which activities a plan would overlap. It never stops the user from saving. */
export function OverlapNotice(props: OverlapNoticeProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { describePlan } = useDescribePlan();
  const overlaps = useOverlaps(props);
  if (overlaps.length === 0) return null;

  const describe = ({ activity, count }: Overlap) => {
    const other = describePlan(activity);
    if (!other) return '';
    if (!props.repeat) return other.time;
    const time = `${other.day}, ${other.time}`;
    return count > 1 ? t('repeat.overlapCount', { time, count }) : time;
  };

  return (
    <View
      accessibilityLiveRegion="polite"
      className="flex-row gap-3 rounded-card border border-line bg-surface p-4"
    >
      <Ionicons
        name="alert-circle-outline"
        size={22}
        color={themeColors.danger}
        accessible={false}
      />
      <View className="flex-1 gap-1">
        <Text variant="strong">{t('plan.overlaps')}</Text>
        {overlaps.slice(0, SHOWN).map((overlap) => (
          <View key={overlap.activity.id}>
            <Text>{overlap.activity.title}</Text>
            <Text variant="detail">{describe(overlap)}</Text>
          </View>
        ))}
        {overlaps.length > SHOWN ? (
          <Text variant="detail">{t('calendar.more', { count: overlaps.length - SHOWN })}</Text>
        ) : null}
      </View>
    </View>
  );
}
