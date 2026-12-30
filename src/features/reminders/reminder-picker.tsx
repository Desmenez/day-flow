import { View } from 'react-native';

import { OptionRow } from '@/components/ui/option-row';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import { hasAlarms } from './alarm';
import { ReminderKind } from './reminder-kind';
import { describeReminder, REMINDER_CHOICES } from './reminders';

type ReminderPickerProps = {
  value: number | null;
  onChange: (minutes: number | null) => void;
  isAlarm: boolean;
  onChangeAlarm: (isAlarm: boolean) => void;
  /** The chosen moment has gone by, so nothing would arrive. */
  isPast: boolean;
};

/** When to be reminded, and how. */
export function ReminderPicker({
  value,
  onChange,
  isAlarm,
  onChangeAlarm,
  isPast,
}: ReminderPickerProps) {
  const { t } = useI18n();
  return (
    <View className="gap-4">
      <View accessibilityRole="radiogroup">
        {REMINDER_CHOICES.map((minutes) => (
          <OptionRow
            key={minutes}
            label={describeReminder(minutes, t)}
            isSelected={minutes === value}
            onPress={() => onChange(minutes)}
          />
        ))}
      </View>
      {hasAlarms && value !== null ? (
        <ReminderKind isAlarm={isAlarm} onChange={onChangeAlarm} />
      ) : null}
      {isPast ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
          {t('reminder.past')}
        </Text>
      ) : null}
    </View>
  );
}
