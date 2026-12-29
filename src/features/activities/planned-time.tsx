import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { Activity } from '@/db/repositories/activity-repository';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { ReminderNotice } from '@/features/reminders/reminder-notice';
import { describeReminder, reminderMoment } from '@/features/reminders/reminders';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf, toWallTime } from '@/utils/wall-time';

import { activityRepository } from './activity-store';
import { describeRepeat } from './describe-repeat';
import { planOf } from './plan';
import { findBegun, isMissed, repeatOf } from './repeats';
import { useDescribePlan } from './use-describe-plan';

/** When an activity is planned for, and its reminder. Both can be changed until it starts. */
export function PlannedTime({ activity, onChange }: { activity: Activity; onChange: () => void }) {
  const { t, language } = useI18n();
  const themeColors = useThemeColors();
  const { now, timeZone, describePlan } = useDescribePlan();
  const parts = useDatabaseQuery(activityRepository.listParts);
  const missed = useMemo(
    () => isMissed({ ...activity, totalItems: 0, checkedItems: 0 }, findBegun(parts, now), now),
    [activity, parts, now],
  );
  const plan = describePlan(activity);
  if (!plan) return null;

  const repeat = repeatOf(parts, activity);
  const today = dateOf(toWallTime(now, timeZone));
  const repeatText =
    repeat &&
    describeRepeat({ pattern: repeat.pattern, endDate: repeat.patternEnd }, { t, language, today });
  const time = `${plan.day}, ${plan.time}`;
  if (activity.status !== 'planned') {
    return (
      <View className="pb-6">
        <Text variant="label">{t('plan.plannedFor', { time })}</Text>
        {repeatText ? <Text variant="label">{repeatText}</Text> : null}
      </View>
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
            ? t(missed ? 'plan.missed' : 'plan.overdue', { time })
            : plan.state === 'now'
              ? `${t('plan.now')} · ${plan.time}`
              : time}
        </Text>
      </View>
      {repeatText ? (
        <View className="flex-row items-center gap-3">
          <Ionicons name="repeat" size={22} color={themeColors.accent} accessible={false} />
          <View className="flex-1">
            <Text>{repeatText}</Text>
            {activity.hasRow ? <Text variant="detail">{t('repeat.separate')}</Text> : null}
          </View>
        </View>
      ) : null}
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
      <Button label={t('plan.change')} variant="secondary" onPress={onChange} />
    </View>
  );
}
