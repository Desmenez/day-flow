import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { DateTimeDialog } from '@/components/ui/date-time-dialog';
import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { ReminderPicker } from '@/features/reminders/reminder-picker';
import { reminderMoment } from '@/features/reminders/reminders';
import { useI18n } from '@/i18n/use-i18n';
import { addDays, addMinutes, dateOf, daysBetween, timeOf, toWallTime } from '@/utils/wall-time';

import { OverlapNotice } from './overlap-notice';
import { findPlanError, moveStart, nextHalfHour, setDate, setEndTime, setStartTime } from './plan';
import { useDescribePlan } from './use-describe-plan';

/** When to do an activity, and how many minutes before it to remind the user. */
export type PlanChoice = { plan: Plan; reminder: number | null };

/** What is wrong with a choice at this moment. A past reminder doesn't stop the user. */
export function usePlanProblems(choice: PlanChoice | undefined) {
  const { now } = useDescribePlan();
  if (!choice) return { error: undefined, isReminderPast: false };
  const { plan, reminder } = choice;
  const error = findPlanError(plan, now);
  const isReminderPast = !error && reminder !== null && reminderMoment(plan, reminder) <= now;
  return { error, isReminderPast };
}

type PlanFieldsProps = PlanChoice & {
  onChange: (choice: PlanChoice) => void;
  /** The activity being changed. Empty for a new one. */
  activityId?: string;
};

/** Chooses the date, start, end and reminder. */
export function PlanFields({ plan, reminder, onChange, activityId }: PlanFieldsProps) {
  const { t } = useI18n();
  const { now, describeDay } = useDescribePlan();
  const { error, isReminderPast } = usePlanProblems({ plan, reminder });
  const [picking, setPicking] = useState<'date' | 'start' | 'end'>();
  const changePlan = (changed: Plan) => onChange({ plan: changed, reminder });

  const date = dateOf(plan.start);
  const today = dateOf(toWallTime(now, plan.timeZone));
  const tomorrow = dateOf(addDays(`${today}T00:00`, 1));
  const isOtherDate = date !== today && date !== tomorrow;

  return (
    <View className="gap-6">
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
              onPress={() => changePlan(setDate(plan, day))}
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
              onPress={() => changePlan(moveStart(plan, nextHalfHour(new Date(), plan.timeZone)))}
            />
            <Chip
              label={t('plan.move.minutes', { minutes: 30 })}
              selected={false}
              onPress={() => changePlan(moveStart(plan, addMinutes(plan.start, 30)))}
            />
            <Chip
              label={t('plan.move.hours', { hours: 1 })}
              selected={false}
              onPress={() => changePlan(moveStart(plan, addMinutes(plan.start, 60)))}
            />
          </View>
        </View>
      ) : null}
      {error ? null : <OverlapNotice plan={plan} activityId={activityId} />}
      <ReminderPicker
        value={reminder}
        onChange={(minutes) => onChange({ plan, reminder: minutes })}
        isPast={isReminderPast}
      />
      {picking === 'date' ? (
        <DateTimeDialog
          mode="date"
          value={date}
          minimum={date < today ? date : today}
          onPick={(picked) => changePlan(setDate(plan, picked))}
          onClose={() => setPicking(undefined)}
        />
      ) : null}
      {picking === 'start' || picking === 'end' ? (
        <DateTimeDialog
          mode="time"
          value={timeOf(plan[picking])}
          onPick={(time) =>
            changePlan((picking === 'start' ? setStartTime : setEndTime)(plan, time))
          }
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
