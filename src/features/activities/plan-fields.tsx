import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { DateTimeDialog } from '@/components/ui/date-time-dialog';
import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { ReminderPicker } from '@/features/reminders/reminder-picker';
import { reminderMoment } from '@/features/reminders/reminders';
import { useI18n } from '@/i18n/use-i18n';
import { movePattern } from '@/utils/recurrence';
import { addDays, addMinutes, dateOf, daysBetween, timeOf, toWallTime } from '@/utils/wall-time';

import { placeOf } from './describe-plan';
import { OverlapNotice } from './overlap-notice';
import {
  findPlanError,
  firstOf,
  moveStart,
  nextHalfHour,
  setDate,
  setEndTime,
  setStartTime,
  type PlanChoice,
  type PlanTarget,
} from './plan';
import { RepeatFields } from './repeat-fields';
import { useDescribePlan } from './use-describe-plan';

/** What is wrong with a choice at this moment. A past reminder doesn't stop the user. */
export function usePlanProblems(choice: PlanChoice | undefined) {
  const { now } = useDescribePlan();
  if (!choice) return { error: undefined, isReminderPast: false };
  const { reminder, repeat } = choice;
  const plan = firstOf(choice, now);
  const error = findPlanError(plan, repeat, now);
  // In a repeat, only the first one would be missing.
  const isReminderPast =
    !error && !repeat && reminder !== null && reminderMoment(plan, reminder) <= now;
  return { error, isReminderPast };
}

type PlanFieldsProps = PlanChoice & {
  onChange: (choice: PlanChoice) => void;
  target?: PlanTarget;
  /** The activity being changed. Empty for a new one. */
  activityId?: string;
  /** The repeat being changed. */
  seriesId?: string;
};

/** Chooses the date, start, end, repeat and reminder. */
export function PlanFields({
  onChange,
  target = 'activity',
  activityId,
  seriesId,
  ...choice
}: PlanFieldsProps) {
  const { plan, reminder, repeat } = choice;
  const { t } = useI18n();
  const { now, timeZone, describeDay } = useDescribePlan();
  const { error, isReminderPast } = usePlanProblems(choice);
  const [picking, setPicking] = useState<'date' | 'start' | 'end'>();
  const first = firstOf(choice, now);
  const changePlan = (changed: Plan) => {
    const changedDate = dateOf(changed.start);
    // Moving the date moves a pattern such as "every Monday" along with it.
    const isMoved = repeat !== null && changedDate !== dateOf(plan.start);
    onChange({
      plan: changed,
      reminder,
      repeat: isMoved ? { ...repeat, pattern: movePattern(repeat.pattern, changedDate) } : repeat,
    });
  };

  const date = dateOf(plan.start);
  const today = dateOf(toWallTime(now, plan.timeZone));
  const tomorrow = dateOf(addDays(`${today}T00:00`, 1));
  const isOtherDate = date !== today && date !== tomorrow;

  return (
    <View className="gap-6">
      {target === 'repeat' ? null : (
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
      )}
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
        {plan.timeZone === timeZone ? null : (
          <Text variant="detail" className="mt-2">
            {t('plan.otherZone', { place: placeOf(plan.timeZone) })}
          </Text>
        )}
      </View>
      {activityId && target !== 'repeat' && !repeat ? (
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
      {target === 'date' ? null : (
        <RepeatFields
          value={repeat}
          onChange={(changed) => onChange({ plan, reminder, repeat: changed })}
          date={date}
          firstDate={dateOf(first.start)}
          today={today}
          isExisting={target === 'repeat'}
        />
      )}
      {error ? null : (
        <OverlapNotice plan={first} repeat={repeat} activityId={activityId} seriesId={seriesId} />
      )}
      <ReminderPicker
        value={reminder}
        onChange={(minutes) => onChange({ plan, reminder: minutes, repeat })}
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
