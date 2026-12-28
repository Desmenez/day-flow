import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import {
  askForReminders,
  sendTestReminder,
  turnOnReminders,
  useReminderState,
} from './reminder-store';

const isVivo =
  Platform.OS === 'android' && Platform.constants.Manufacturer.toLowerCase() === 'vivo';

/** Whether reminders are on, a test, and help for phones that hold them back. */
export function ReminderSettings() {
  const { t } = useI18n();
  const { isAllowed } = useReminderState();
  const [testResult, setTestResult] = useState<'sent' | 'failed'>();

  const test = async () => {
    try {
      if (!(await askForReminders())) return;
      await sendTestReminder();
      setTestResult('sent');
    } catch (error) {
      console.error('The test reminder failed', error);
      setTestResult('failed');
    }
  };

  return (
    <View className="gap-3 rounded-card border border-line bg-surface p-4">
      {isAllowed === undefined ? null : (
        <Text tone={isAllowed ? 'ink' : 'danger'}>
          {t(isAllowed ? 'reminder.on' : 'reminder.off')}
        </Text>
      )}
      {isAllowed === false ? (
        <Button label={t('reminder.turnOn')} onPress={() => void turnOnReminders()} />
      ) : (
        <Button
          label={t('reminder.test')}
          icon="notifications-outline"
          variant="secondary"
          onPress={() => void test()}
        />
      )}
      {testResult ? (
        <Text
          variant="label"
          tone={testResult === 'failed' ? 'danger' : 'accent'}
          accessibilityLiveRegion="polite"
        >
          {t(testResult === 'failed' ? 'reminder.failed' : 'reminder.test.sent')}
        </Text>
      ) : null}
      <Text variant="detail">{t(isVivo ? 'reminder.help.vivo' : 'reminder.help')}</Text>
      <Button
        label={t('reminder.openSettings')}
        icon="open-outline"
        variant="secondary"
        onPress={() => void Linking.openSettings()}
      />
    </View>
  );
}
