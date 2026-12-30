import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import type { Plan } from '@/db/repositories/activity-repository';
import { useI18n } from '@/i18n/use-i18n';
import { movePattern } from '@/utils/recurrence';
import { dateOf, daysBetween, timeOf, toWallTime } from '@/utils/wall-time';

import { DayPicker } from './day-picker';
import { describeLength, placeOf } from './describe-plan';
import { OverlapNotice } from './overlap-notice';
import {
  firstOf,
  lengthOf,
  moveStart,
  nextHalfHour,
  setDate,
  setEndDate,
  setEndTime,
  setStartTime,
  type PlanChoice,
  type PlanTarget,
} from './plan';
import { findPlanProblems, type PlanProblems } from './plan-problems';
import { TimePicker } from './time-picker';
import { useDescribePlan } from './use-describe-plan';

/** The same as `findPlanProblems`, following the clock. */
export function usePlanProblems(choice: PlanChoice | undefined): PlanProblems {
  const { now } = useDescribePlan();
  return choice ? findPlanProblems(choice, now) : { error: undefined, isReminderPast: false };
}

type Part = 'startDate' | 'startTime' | 'endDate' | 'endTime';

type TimeFieldsProps = {
  choice: PlanChoice;
  onChange: (choice: PlanChoice) => void;
  target?: PlanTarget;
  /** The activity being changed. Empty for a new one. */
  activityId?: string;
  /** The repeat being changed. */
  seriesId?: string;
};

/** When it starts and when it ends. A tap on a date or time opens it below. */
export function TimeFields({
  choice,
  onChange,
  target = 'activity',
  activityId,
  seriesId,
}: TimeFieldsProps) {
  const { plan, repeat } = choice;
  const { t } = useI18n();
  const { now, timeZone, describeDay } = useDescribePlan();
  const { error } = usePlanProblems(choice);
  /** What is open, and the plan from before it was changed there. */
  const [opened, setOpened] = useState<{ part: Part; before: Plan }>();
  const first = firstOf(choice, now);
  // The dates of a repeat come from its pattern, and it is always shorter than a day.
  const isRepeat = repeat !== null || target === 'repeat';

  const change = (changed: Plan) => {
    const changedDate = dateOf(changed.start);
    // Moving the date moves a pattern such as "every Monday" along with it.
    const isMoved = repeat !== null && changedDate !== dateOf(plan.start);
    onChange({
      ...choice,
      plan: changed,
      repeat: isMoved ? { ...repeat, pattern: movePattern(repeat.pattern, changedDate) } : repeat,
    });
  };

  const [date, endDate] = [dateOf(plan.start), dateOf(plan.end)];
  const today = dateOf(toWallTime(now, plan.timeZone));
  const button = (part: Part, value: string) => (
    <PartButton
      label={t(`plan.${part}`)}
      value={value}
      isTime={part === 'startTime' || part === 'endTime'}
      isOpen={opened?.part === part}
      onPress={() => setOpened(opened?.part === part ? undefined : { part, before: plan })}
    />
  );

  return (
    <View className="gap-4">
      <View className="rounded-card bg-surface py-1.5 pl-4 pr-2">
        <Line label={t('plan.starts')} place="top">
          {target === 'repeat' ? null : button('startDate', describeDay(date))}
          {button('startTime', timeOf(plan.start))}
        </Line>
        <View className="flex-row gap-3">
          <Rail />
          <Text variant="detail" accessibilityLiveRegion="polite">
            {describeLength(Math.max(0, lengthOf(plan)), t)}
          </Text>
        </View>
        <Line label={t('plan.ends')} place="bottom">
          {!isRepeat ? (
            button('endDate', describeDay(endDate))
          ) : daysBetween(plan.start, plan.end) > 0 ? (
            <Text variant="detail">{t('plan.nextDay')}</Text>
          ) : null}
          {button('endTime', timeOf(plan.end))}
        </Line>
      </View>
      {opened ? (
        <SoftSwap key={opened.part}>
          {opened.part === 'startTime' ? (
            <TimePicker
              label={t('plan.startTime')}
              value={timeOf(plan.start)}
              onChange={(time) => change(setStartTime(plan, time))}
            />
          ) : opened.part === 'endTime' ? (
            <TimePicker
              label={t('plan.endTime')}
              value={timeOf(plan.end)}
              // From the plan of before, or rolling past the start would end up on another day.
              onChange={(time) => change(setEndTime(opened.before, time))}
            />
          ) : (
            <DayPicker
              first={date}
              last={isRepeat ? date : endDate}
              value={opened.part === 'startDate' ? date : endDate}
              minimum={opened.part === 'endDate' || date < today ? date : today}
              today={today}
              onPick={(picked) =>
                change((opened.part === 'startDate' ? setDate : setEndDate)(plan, picked))
              }
            />
          )}
        </SoftSwap>
      ) : null}
      {dateOf(first.start) === date ? null : (
        <Text variant="detail">{t('repeat.first', { day: describeDay(dateOf(first.start)) })}</Text>
      )}
      {error ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {t(`plan.error.${error}`)}
        </Text>
      ) : null}
      {error === 'over' && !isRepeat ? (
        <View className="flex-row">
          <Chip
            label={t('plan.move.next')}
            selected={false}
            onPress={() => {
              // A wheel stays where it is, so it would show another time.
              setOpened(undefined);
              change(moveStart(plan, nextHalfHour(new Date(), plan.timeZone)));
            }}
          />
        </View>
      ) : null}
      {plan.timeZone === timeZone ? null : (
        <Text variant="detail">{t('plan.otherZone', { place: placeOf(plan.timeZone) })}</Text>
      )}
      {error ? null : (
        <OverlapNotice plan={first} repeat={repeat} activityId={activityId} seriesId={seriesId} />
      )}
    </View>
  );
}

type LineProps = { label: string; place: 'top' | 'bottom'; children: ReactNode };

function Line({ label, place, children }: LineProps) {
  return (
    <View className="flex-row gap-3">
      <Rail place={place} />
      <View className="flex-1 flex-row items-center gap-2 py-1.5">
        <View className="flex-1">
          <Text variant="strong">{label}</Text>
        </View>
        <View className="shrink flex-row flex-wrap items-center justify-end gap-2">{children}</View>
      </View>
    </View>
  );
}

/** The line from the start to the end, with a dot at both. */
function Rail({ place }: { place?: 'top' | 'bottom' }) {
  const line = 'w-0.5 flex-1';
  if (!place)
    return (
      <View className="w-3.5 items-center">
        <View className={`${line} bg-accent`} />
      </View>
    );
  return (
    <View className="w-3.5 items-center">
      <View className={`${line} ${place === 'bottom' ? 'bg-accent' : ''}`} />
      <View
        className={`h-3.5 w-3.5 rounded-full border-2 border-accent ${place === 'top' ? 'bg-accent' : ''}`}
      />
      <View className={`${line} ${place === 'top' ? 'bg-accent' : ''}`} />
    </View>
  );
}

type PartButtonProps = {
  label: string;
  value: string;
  isTime: boolean;
  isOpen: boolean;
  onPress: () => void;
};

function PartButton({ label, value, isTime, isOpen, onPress }: PartButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      accessibilityState={{ expanded: isOpen }}
      onPress={onPress}
      className={`min-h-touch items-center justify-center rounded-tile px-3.5 active:opacity-60 ${
        isOpen ? 'bg-accent' : 'bg-selected'
      }`}
    >
      <Text variant={isTime ? 'title' : 'strong'} tone={isOpen ? 'on-accent' : 'ink'}>
        {value}
      </Text>
    </Pressable>
  );
}
