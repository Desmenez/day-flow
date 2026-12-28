import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf } from '@/utils/wall-time';

import { activityRepository } from './activity-store';
import { findOverlaps, searchRange } from './overlaps';
import { useDescribePlan } from './use-describe-plan';

const SHOWN = 3;

type OverlapNoticeProps = {
  plan: Plan;
  /** Left out, because an activity doesn't overlap itself. */
  activityId?: string;
};

/** The activities that a plan would overlap. */
export function useOverlaps(plan: Plan, activityId?: string) {
  const [from, to] = searchRange(dateOf(plan.start), dateOf(plan.end));
  const nearby = useDatabaseQuery(
    useCallback(() => activityRepository.listPlannedBetween(from, to), [from, to]),
  );
  return findOverlaps(
    plan,
    nearby.filter(({ id }) => id !== activityId),
  );
}

/** Says which activities a plan would overlap. It never stops the user from saving. */
export function OverlapNotice({ plan, activityId }: OverlapNoticeProps) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { describePlan } = useDescribePlan();
  const overlaps = useOverlaps(plan, activityId);
  if (overlaps.length === 0) return null;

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
        {overlaps.slice(0, SHOWN).map((activity) => (
          <View key={activity.id}>
            <Text>{activity.title}</Text>
            <Text variant="detail">{describePlan(activity)?.time}</Text>
          </View>
        ))}
        {overlaps.length > SHOWN ? (
          <Text variant="detail">{t('calendar.more', { count: overlaps.length - SHOWN })}</Text>
        ) : null}
      </View>
    </View>
  );
}
