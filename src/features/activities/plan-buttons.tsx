import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { EventChip } from '@/features/events/event-chip';
import { describeReminderChoice, reminderIcon } from '@/features/reminders/reminders';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { isEventChoice, type PlanChoice, type PlanTarget } from './plan';
import type { PlanSheetKind } from './plan-sheet';
import { useDescribePlan } from './use-describe-plan';

type PlanButtonsProps = {
  choice: PlanChoice;
  onChange: (choice: PlanChoice) => void;
  onOpen: (kind: PlanSheetKind) => void;
  target?: PlanTarget;
  isReminderPast: boolean;
};

/** When, how often and with what reminder. Each opens its own window, except Event. */
export function PlanButtons({
  choice,
  onChange,
  onOpen,
  target = 'activity',
  isReminderPast,
}: PlanButtonsProps) {
  const { reminder, isAlarm, repeat } = choice;
  const { t } = useI18n();
  const colors = useThemeColors();
  const { describeRepeat } = useDescribePlan();
  const isEvent = isEventChoice(choice);

  const button = (
    kind: PlanSheetKind,
    icon: ComponentProps<typeof Ionicons>['name'],
    label: string,
  ) => (
    <Chip
      label={label}
      selected={false}
      onPress={() => onOpen(kind)}
      icon={<Ionicons name={icon} size={16} color={colors.accent} />}
    />
  );

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {target === 'date'
          ? null
          : button(
              'repeat',
              'repeat',
              repeat ? describeRepeat(repeat, choice.plan.timeZone) : t('repeat.none'),
            )}
        {button(
          'reminder',
          reminderIcon(reminder, isAlarm),
          reminder === null ? t('own.noReminder') : describeReminderChoice(reminder, isAlarm, t),
        )}
        <EventChip isOn={isEvent} onToggle={() => onChange({ ...choice, isEvent: !isEvent })} />
      </View>
      {isReminderPast ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {t('reminder.past')}
        </Text>
      ) : null}
    </View>
  );
}
