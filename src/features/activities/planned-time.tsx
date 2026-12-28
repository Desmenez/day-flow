import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Activity } from '@/db/repositories/activity-repository';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { ReminderNotice } from '@/features/reminders/reminder-notice';
import { describeReminder, reminderMoment } from '@/features/reminders/reminders';
import { useI18n } from '@/i18n/use-i18n';

import { planOf } from './plan';
import { useDescribePlan } from './use-describe-plan';

/** When an activity is planned for, and its reminder. Both can be changed until it starts. */
export function PlannedTime({ activity }: { activity: Activity }) {
  const { t } = useI18n();
  const router = useRouter();
  const themeColors = useThemeColors();
  const { now, describePlan } = useDescribePlan();
  const plan = describePlan(activity);
  if (!plan) return null;

  const time = `${plan.day}, ${plan.time}`;
  if (activity.status !== 'planned') {
    return (
      <Text variant="label" className="pb-6">
        {t('plan.plannedFor', { time })}
      </Text>
    );
  }

  const times = planOf(activity);
  const { reminderMinutes } = activity;
  // Once its time has gone by, a reminder says nothing useful any more.
  const hasReminder =
    times !== null && reminderMinutes !== null && reminderMoment(times, reminderMinutes) > now;
  const isOverdue = plan.state === 'overdue';
  return (
    <View className="mb-6 gap-3 rounded-card border border-line bg-surface p-4">
      <View className="flex-row items-center gap-3">
        <Ionicons
          name="calendar-outline"
          size={22}
          color={themeColors[isOverdue ? 'danger' : 'accent']}
          accessible={false}
        />
        <Text variant="strong" tone={isOverdue ? 'danger' : 'ink'} className="flex-1">
          {isOverdue
            ? t('plan.overdue', { time })
            : plan.state === 'now'
              ? `${t('plan.now')} · ${plan.time}`
              : time}
        </Text>
      </View>
      {hasReminder ? (
        <View className="flex-row items-center gap-3">
          <Ionicons
            name="notifications-outline"
            size={22}
            color={themeColors.accent}
            accessible={false}
          />
          <Text className="flex-1">
            {t('reminder.label', { reminder: describeReminder(reminderMinutes, t) })}
          </Text>
        </View>
      ) : null}
      {hasReminder ? <ReminderNotice activityId={activity.id} /> : null}
      <Button
        label={t('plan.change')}
        variant="secondary"
        onPress={() =>
          router.push({ pathname: '/activity/[id]/time', params: { id: activity.id } })
        }
      />
    </View>
  );
}
