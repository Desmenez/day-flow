import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ComponentProps } from 'react';
import { AppState, Linking, Modal, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { openFullScreenSettings, readAlarmState, sendTestAlarm } from './alarm';
import { isVivo } from './is-vivo';
import { turnOnReminders, useReminderState } from './reminder-store';

/** What the phone allows alarms to do. Read again when the user comes back from its settings. */
export function useAlarmState() {
  const { isAllowed } = useReminderState();
  const [state, setState] = useState(readAlarmState);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (next) => {
      if (next === 'active') setState(readAlarmState());
    });
    return () => listener.remove();
  }, []);
  const canShow = isAllowed !== false && state?.canShow === true;
  const canFillScreen = state?.canFillScreen === true;
  return { canShow, canFillScreen, isSilent: state?.volume === 0 };
}

/** Everything an alarm needs from the phone, and a way to try it. On top of any window. */
export function AlarmSetup({ onClose }: { onClose: () => void }) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { isAllowed } = useReminderState();
  const { canShow, canFillScreen, isSilent } = useAlarmState();
  const [result, setResult] = useState<'set' | 'failed'>();

  const ring = () => {
    sendTestAlarm(t).then(
      () => setResult('set'),
      (error: unknown) => {
        console.error('The test alarm could not be set', error);
        setResult('failed');
      },
    );
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View
        className="flex-1 bg-canvas"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <ScrollView contentContainerClassName="gap-3 px-gutter pb-6 pt-8">
          <Text variant="title" accessibilityRole="header">
            {t('alarm.setup.title')}
          </Text>
          <Text tone="muted" className="mb-2">
            {t('alarm.setup.body')}
          </Text>
          <Row
            icon="notifications-outline"
            title={t('alarm.setup.notifications')}
            body={t('alarm.setup.notifications.body')}
            isDone={canShow}
            action={t('alarm.setup.allow')}
            onPress={() => void (isAllowed === false ? turnOnReminders() : Linking.openSettings())}
          />
          <Row
            icon="lock-closed-outline"
            title={t('alarm.setup.screen')}
            body={t('alarm.setup.screen.body')}
            isDone={canFillScreen}
            action={t('alarm.setup.allow')}
            onPress={openFullScreenSettings}
          />
          <Row
            icon="battery-half-outline"
            title={t('alarm.setup.battery')}
            body={t(isVivo ? 'alarm.setup.battery.vivo' : 'reminder.help')}
            isDone={false}
            action={t('alarm.setup.open')}
            onPress={() => void Linking.openSettings()}
          />
          {isSilent ? <Text tone="danger">{t('alarm.volume')}</Text> : null}
        </ScrollView>
        <View className="gap-2 px-gutter pb-3 pt-2">
          {result ? (
            <Text
              variant="label"
              tone={result === 'set' ? 'accent' : 'danger'}
              accessibilityLiveRegion="polite"
              className="text-center"
            >
              {t(result === 'set' ? 'alarm.test.set' : 'reminder.failed')}
            </Text>
          ) : null}
          <Button
            label={t('alarm.test.ring')}
            icon="alarm-outline"
            variant="secondary"
            disabled={!canShow}
            onPress={ring}
          />
          <Button label={t('editor.done')} onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

type RowProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  isDone: boolean;
  /** What a tap does while it isn't done. */
  action: string;
  onPress: () => void;
};

function Row({ icon, title, body, isDone, action, onPress }: RowProps) {
  const { t } = useI18n();
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${body}`}
      accessibilityHint={isDone ? t('alarm.setup.done') : action}
      disabled={isDone}
      onPress={onPress}
      className="min-h-[72px] flex-row items-center gap-4 rounded-card bg-surface px-4 py-3 active:opacity-60"
    >
      <Ionicons name={icon} size={24} color={colors.accent} accessible={false} />
      <View className="flex-1">
        <Text variant="strong">{title}</Text>
        <Text variant="detail">{body}</Text>
      </View>
      {isDone ? (
        <Ionicons name="checkmark" size={24} color={colors.accent} accessible={false} />
      ) : (
        <Text variant="strong" tone="accent">
          {action}
        </Text>
      )}
    </Pressable>
  );
}
