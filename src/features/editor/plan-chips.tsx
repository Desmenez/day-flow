import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { useOverlaps } from '@/features/activities/overlap-notice';
import { firstOf, isEventChoice, type PlanChoice } from '@/features/activities/plan';
import type { PlanSheetKind } from '@/features/activities/plan-sheet';
import { useDescribePlan } from '@/features/activities/use-describe-plan';
import { EventChip } from '@/features/events/event-chip';
import { describeReminderChoice, reminderIcon } from '@/features/reminders/reminders';
import { DEFAULT_CATEGORY_ID, type CategoryChoice } from '@/features/templates/category-choice';
import { CategoryIcon } from '@/features/templates/category-icon';
import { useDescribeCategories } from '@/features/templates/use-categories';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf } from '@/utils/wall-time';

type PlanChipsProps = {
  /** Empty if the time can't be changed. */
  choice: PlanChoice | undefined;
  categories: CategoryChoice;
  isReminderPast: boolean;
  /** A new activity is an event by default. That isn't shown until the user says so. */
  isNew: boolean;
  /** Left out of the activities that it overlaps. */
  activityId?: string;
  seriesId?: string;
  onChange: (choice: PlanChoice) => void;
  onOpen: (kind: PlanSheetKind | 'category' | 'more') => void;
};

/** The time, what else is set, and "More" with everything that can be. */
export function PlanChips({
  choice,
  categories,
  isReminderPast,
  isNew,
  activityId,
  seriesId,
  onChange,
  onOpen,
}: PlanChipsProps) {
  const { t } = useI18n();
  const { main, text } = useDescribeCategories()(categories);
  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {choice ? <TimeChips {...{ choice, isNew, onChange, onOpen }} /> : null}
        {categories.categoryId !== DEFAULT_CATEGORY_ID ? (
          <Chip
            label={text}
            selected={false}
            onPress={() => onOpen('category')}
            icon={<CategoryIcon icon={main?.icon} color={main?.color} size={16} />}
          />
        ) : null}
        <Chip
          label={t('own.more')}
          selected={false}
          onPress={() => onOpen('more')}
          icon={<ChipIcon name="ellipsis-horizontal" />}
        />
      </View>
      {isReminderPast ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {t('reminder.past')}
        </Text>
      ) : null}
      {choice ? <OverlapLine {...{ choice, activityId, seriesId }} /> : null}
    </View>
  );
}

function ChipIcon({ name }: { name: ComponentProps<typeof Ionicons>['name'] }) {
  return <Ionicons name={name} size={16} color={useThemeColors().accent} />;
}

type TimeChipsProps = Pick<PlanChipsProps, 'isNew' | 'onChange' | 'onOpen'> & {
  choice: PlanChoice;
};

function TimeChips({ choice, isNew, onChange, onOpen }: TimeChipsProps) {
  const { t } = useI18n();
  const { now, describeDay, describeTimes, describeRepeat } = useDescribePlan();
  const { reminder, isAlarm, repeat } = choice;
  const plan = firstOf(choice, now);
  const isEvent = isEventChoice(choice);
  return (
    <>
      <Chip
        label={`${describeDay(dateOf(plan.start))}, ${describeTimes(plan)}`}
        selected={false}
        onPress={() => onOpen('time')}
        icon={<ChipIcon name="calendar-outline" />}
      />
      {repeat ? (
        <Chip
          label={describeRepeat(repeat, plan.timeZone)}
          selected={false}
          onPress={() => onOpen('repeat')}
          icon={<ChipIcon name="repeat" />}
        />
      ) : null}
      {choice.suggestsReminder ? null : (
        <Chip
          label={
            reminder === null ? t('own.noReminder') : describeReminderChoice(reminder, isAlarm, t)
          }
          selected={false}
          onPress={() => onOpen('reminder')}
          icon={<ChipIcon name={reminderIcon(reminder, isAlarm)} />}
        />
      )}
      {choice.isEvent !== undefined || (isEvent && !isNew) ? (
        <EventChip isOn={isEvent} onToggle={() => onChange({ ...choice, isEvent: !isEvent })} />
      ) : null}
    </>
  );
}

type OverlapLineProps = { choice: PlanChoice; activityId?: string; seriesId?: string };

/** What else is planned at that time. */
function OverlapLine({ choice, activityId, seriesId }: OverlapLineProps) {
  const { t } = useI18n();
  const { now } = useDescribePlan();
  const plan = firstOf(choice, now);
  const overlaps = useOverlaps({ plan, repeat: choice.repeat, activityId, seriesId });
  if (overlaps.length === 0) return null;
  return (
    <Text variant="detail" numberOfLines={2} accessibilityLiveRegion="polite">
      {`${t('plan.overlaps')} ${overlaps.map(({ activity }) => activity.title).join(', ')}`}
    </Text>
  );
}
