import { useState } from 'react';
import { Linking, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useI18n } from '@/i18n/use-i18n';

import { hasAlarms } from './alarm';
import { AlarmSetup } from './alarm-setup';
import { isVivo } from './is-vivo';
import {
  askForReminders,
  sendTestReminder,
  turnOnReminders,
  useReminderState,
} from './reminder-store';

/** Whether reminders are on, a test, and help for phones that hold them back. */
export function ReminderSettings() {
  const { t } = useI18n();
  const { isAllowed } = useReminderState();
  const [isSettingUp, setIsSettingUp] = useState(false);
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
    <View className="gap-3 rounded-card bg-surface p-4">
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
      {hasAlarms ? (
        <Button
          label={t('alarm.setup')}
          icon="alarm-outline"
          variant="secondary"
          onPress={() => setIsSettingUp(true)}
        />
      ) : null}
      {isSettingUp ? <AlarmSetup onClose={() => setIsSettingUp(false)} /> : null}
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
