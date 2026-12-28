import { View } from 'react-native';

import { Chip } from '@/components/ui/chip';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import { describeReminder, REMINDER_CHOICES } from './reminders';

type ReminderPickerProps = {
  value: number | null;
  onChange: (minutes: number | null) => void;
  /** The chosen moment has gone by, so nothing would arrive. */
  isPast: boolean;
};

export function ReminderPicker({ value, onChange, isPast }: ReminderPickerProps) {
  const { t } = useI18n();
  return (
    <View>
      <Text variant="label" className="mb-2">
        {t('reminder.title')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {REMINDER_CHOICES.map((minutes) => (
          <Chip
            key={minutes}
            label={describeReminder(minutes, t)}
            selected={minutes === value}
            onPress={() => onChange(minutes)}
          />
        ))}
      </View>
      {isPast ? (
        <Text variant="label" tone="danger" accessibilityLiveRegion="polite" className="mt-2">
          {t('reminder.past')}
        </Text>
      ) : null}
    </View>
  );
}
