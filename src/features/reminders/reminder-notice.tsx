import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import { syncReminders, turnOnReminders, useReminderState } from './reminder-store';

/** Says why an activity's reminder won't arrive, with a way to fix it. */
export function ReminderNotice({ activityId }: { activityId: string }) {
  const { t } = useI18n();
  const { isAllowed, failedIds } = useReminderState();
  const isOff = isAllowed === false;
  if (!isOff && !failedIds.has(activityId)) return null;

  return (
    <View className="gap-3 px-4 pb-4" accessibilityLiveRegion="polite">
      <Text variant="label" tone="danger">
        {t(isOff ? 'reminder.off' : 'reminder.failed')}
      </Text>
      <Button
        label={t(isOff ? 'reminder.turnOn' : 'reminder.tryAgain')}
        variant="secondary"
        onPress={() => void (isOff ? turnOnReminders() : syncReminders())}
      />
    </View>
  );
}
