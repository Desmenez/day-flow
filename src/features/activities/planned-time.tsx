import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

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

/** When an activity is planned for, and its reminder. Until it starts, a tap changes both. */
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
  const heading = isOverdue
    ? t(missed ? 'plan.missed' : 'plan.overdue', { time })
    : plan.state === 'now'
      ? `${t('plan.now')} · ${plan.time}`
      : time;
  const details = [
    repeatText,
    hasReminder && t('reminder.label', { reminder: describeReminder(reminderMinutes, t) }),
  ]
    .filter(Boolean)
    .join(' · ');
  const isSeparate = Boolean(repeatText && activity.hasRow);
  return (
    <View className="mb-6 overflow-hidden rounded-card border border-line bg-surface">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[heading, details].filter(Boolean).join(', ')}
        accessibilityHint={t('plan.change')}
        onPress={onChange}
        className="min-h-touch flex-row items-center gap-3 px-4 py-3 active:bg-canvas"
      >
        <Ionicons
          name="calendar-outline"
          size={22}
          color={themeColors[isOverdue ? 'danger' : 'accent']}
          accessible={false}
        />
        <View className="flex-1">
          <Text variant="strong" tone={isOverdue ? 'danger' : 'ink'}>
            {heading}
          </Text>
          {details ? <Text variant="detail">{details}</Text> : null}
        </View>
        <Ionicons
          name="chevron-forward"
          size={18}
          color={themeColors['ink-muted']}
          accessible={false}
        />
      </Pressable>
      {isSeparate ? (
        <Text variant="detail" className="px-4 pb-3">
          {t('repeat.separate')}
        </Text>
      ) : null}
      {hasReminder ? <ReminderNotice activityId={activity.id} /> : null}
    </View>
  );
}
