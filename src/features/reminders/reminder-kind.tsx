import Ionicons from '@expo/vector-icons/Ionicons';
import Storage from 'expo-sqlite/kv-store';
import { useState, type ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { AlarmSetup, useAlarmState } from './alarm-setup';

/** Whether this phone has shown what alarms need. */
const SEEN_KEY = 'alarm-setup-seen';

function isFirstAlarm(): boolean {
  try {
    if (Storage.getItemSync(SEEN_KEY)) return false;
    Storage.setItemSync(SEEN_KEY, 'yes');
  } catch (error) {
    console.warn('It could not be kept that alarms were explained', error);
  }
  return true;
}

type ReminderKindProps = { isAlarm: boolean; onChange: (isAlarm: boolean) => void };

/** A notification, or an alarm that rings until the user answers. */
export function ReminderKind({ isAlarm, onChange }: ReminderKindProps) {
  const { t } = useI18n();
  const { canShow, canFillScreen } = useAlarmState();
  const [isSettingUp, setIsSettingUp] = useState(false);

  const chooseAlarm = () => {
    onChange(true);
    if (isFirstAlarm()) setIsSettingUp(true);
  };

  return (
    <View className="gap-3">
      <Text variant="label" accessibilityRole="header">
        {t('alarm.how')}
      </Text>
      <View className="flex-row gap-3" accessibilityRole="radiogroup">
        <KindCard
          icon="notifications-outline"
          title={t('alarm.kind.notification')}
          body={t('alarm.kind.notification.body')}
          isSelected={!isAlarm}
          onPress={() => onChange(false)}
        />
        <KindCard
          icon="alarm-outline"
          title={t('alarm.kind.alarm')}
          body={t('alarm.kind.alarm.body')}
          isSelected={isAlarm}
          onPress={chooseAlarm}
        />
      </View>
      {isAlarm && !(canShow && canFillScreen) ? (
        <>
          <Text variant="label" tone="danger" accessibilityLiveRegion="polite">
            {t(canShow ? 'alarm.noScreen' : 'alarm.off')}
          </Text>
          <Button
            label={t('alarm.setup')}
            variant="secondary"
            onPress={() => setIsSettingUp(true)}
          />
        </>
      ) : null}
      {isSettingUp ? <AlarmSetup onClose={() => setIsSettingUp(false)} /> : null}
    </View>
  );
}

type KindCardProps = {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  body: string;
  isSelected: boolean;
  onPress: () => void;
};

function KindCard({ icon, title, body, isSelected, onPress }: KindCardProps) {
  const colors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      accessibilityLabel={`${title}. ${body}`}
      onPress={onPress}
      className={`flex-1 gap-1 rounded-card border-2 p-4 active:opacity-60 ${
        isSelected ? 'border-accent bg-selected' : 'border-line bg-surface'
      }`}
    >
      <Ionicons
        name={icon}
        size={26}
        color={colors[isSelected ? 'accent' : 'ink-muted']}
        accessible={false}
      />
      <Text variant="strong">{title}</Text>
      <Text variant="detail">{body}</Text>
    </Pressable>
  );
}
