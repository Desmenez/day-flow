import { useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { DateTimeDialog } from '@/components/ui/date-time-dialog';
import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { ReminderPicker } from '@/features/reminders/reminder-picker';
import { askForReminders } from '@/features/reminders/reminder-store';
import { reminderMoment } from '@/features/reminders/reminders';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { addDays, addMinutes, dateOf, daysBetween, timeOf, toWallTime } from '@/utils/wall-time';

import { OverlapNotice } from './overlap-notice';
import { findPlanError, moveStart, nextHalfHour, setDate, setEndTime, setStartTime } from './plan';
import { useDescribePlan } from './use-describe-plan';

type PlanFormProps = {
  title: string;
  initialPlan: Plan;
  initialReminder: number | null;
  onSave: (plan: Plan, reminderMinutes: number | null) => void;
  onSaved: (plan: Plan) => void;
  /** The activity being changed. Empty when scheduling a new one. */
  activityId?: string;
};

/** Chooses the date, start, end and reminder of an activity. */
export function PlanForm({
  title,
  initialPlan,
  initialReminder,
  onSave,
  onSaved,
  activityId,
}: PlanFormProps) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { now, describeDay } = useDescribePlan();
  const [plan, setPlan] = useState(initialPlan);
  const [reminder, setReminder] = useState(initialReminder);
  const [picking, setPicking] = useState<'date' | 'start' | 'end'>();
  const isSaved = useRef(false);

  const date = dateOf(plan.start);
  const today = dateOf(toWallTime(now, plan.timeZone));
  const tomorrow = dateOf(addDays(`${today}T00:00`, 1));
  const isOtherDate = date !== today && date !== tomorrow;
  const error = findPlanError(plan, now);
  const isReminderPast = reminder !== null && reminderMoment(plan, reminder) <= now;

  const save = () => {
    // Ignores a second tap that arrives before this screen closes.
    if (isSaved.current) return;
    isSaved.current = attempt(t, () => onSave(plan, reminder));
    if (!isSaved.current) return;
    onSaved(plan);
    if (reminder !== null && !isReminderPast) void askForReminders();
  };

  return (
    <View className="flex-1 bg-canvas">
      <ScrollView contentContainerClassName="gap-6 px-gutter pb-8">
        <Text variant="heading" accessibilityRole="header">
          {title}
        </Text>
        <View>
          <Text variant="label" className="mb-2">
            {t('plan.date')}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {[today, tomorrow].map((day) => (
              <Chip
                key={day}
                label={describeDay(day)}
                selected={day === date}
                onPress={() => setPlan(setDate(plan, day))}
              />
            ))}
            <Chip
              label={isOtherDate ? describeDay(date) : t('plan.otherDate')}
              selected={isOtherDate}
              onPress={() => setPicking('date')}
            />
          </View>
        </View>
        <View>
          <View className="flex-row gap-3">
            <TimeField
              label={t('plan.starts')}
              value={timeOf(plan.start)}
              onPress={() => setPicking('start')}
            />
            <TimeField
              label={t('plan.ends')}
              value={timeOf(plan.end)}
              note={daysBetween(plan.start, plan.end) > 0 ? t('plan.nextDay') : undefined}
              onPress={() => setPicking('end')}
            />
          </View>
          {error ? (
            <Text variant="label" tone="danger" accessibilityLiveRegion="polite" className="mt-2">
              {t(`plan.error.${error}`)}
            </Text>
          ) : null}
        </View>
        {activityId ? (
          <View>
            <Text variant="label" className="mb-2">
              {t('plan.move')}
            </Text>
            <View className="flex-row flex-wrap gap-2">
              <Chip
                label={t('plan.move.next')}
                selected={false}
                onPress={() => setPlan(moveStart(plan, nextHalfHour(new Date(), plan.timeZone)))}
              />
              <Chip
                label={t('plan.move.minutes', { minutes: 30 })}
                selected={false}
                onPress={() => setPlan(moveStart(plan, addMinutes(plan.start, 30)))}
              />
              <Chip
                label={t('plan.move.hours', { hours: 1 })}
                selected={false}
                onPress={() => setPlan(moveStart(plan, addMinutes(plan.start, 60)))}
              />
            </View>
          </View>
        ) : null}
        {error ? null : <OverlapNotice plan={plan} activityId={activityId} />}
        <ReminderPicker value={reminder} onChange={setReminder} isPast={isReminderPast && !error} />
      </ScrollView>
      <View
        className="border-t border-line bg-surface px-gutter pt-3"
        style={{ paddingBottom: insets.bottom + 12 }}
      >
        <Button
          label={t('plan.save')}
          icon="checkmark"
          onPress={save}
          disabled={error !== undefined}
        />
      </View>
      {picking === 'date' ? (
        <DateTimeDialog
          mode="date"
          value={date}
          minimum={date < today ? date : today}
          onPick={(picked) => setPlan(setDate(plan, picked))}
          onClose={() => setPicking(undefined)}
        />
      ) : null}
      {picking === 'start' || picking === 'end' ? (
        <DateTimeDialog
          mode="time"
          value={timeOf(plan[picking])}
          onPick={(time) => setPlan((picking === 'start' ? setStartTime : setEndTime)(plan, time))}
          onClose={() => setPicking(undefined)}
        />
      ) : null}
    </View>
  );
}

type TimeFieldProps = { label: string; value: string; note?: string; onPress: () => void };

function TimeField({ label, value, note, onPress }: TimeFieldProps) {
  return (
    <View className="flex-1">
      <Text variant="label" className="mb-1">
        {label}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[label, value, note].filter(Boolean).join(', ')}
        onPress={onPress}
        className="min-h-touch flex-row flex-wrap items-center gap-x-2 rounded-card border border-line bg-surface px-4 py-3 active:opacity-60"
      >
        <Text variant="strong">{value}</Text>
        {note ? <Text variant="label">{note}</Text> : null}
      </Pressable>
    </View>
  );
}
