import Constants from 'expo-constants';
import { View } from 'react-native';

import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { ReminderSettings } from '@/features/reminders/reminder-settings';
import { AutoCompleteSwitch } from '@/features/settings/auto-complete-switch';
import { DataCopySection } from '@/features/settings/data-copy-section';
import { ThemePicker } from '@/features/settings/theme-picker';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

export default function SettingsScreen() {
  const { t } = useI18n();
  const timeZone = useTimeZone();

  return (
    <Screen title={t('tabs.settings')}>
      <Text variant="label" accessibilityRole="header" className="mb-2">
        {t('settings.appearance')}
      </Text>
      <ThemePicker />

      <Text variant="label" accessibilityRole="header" className="mb-2 mt-8">
        {t('settings.activities')}
      </Text>
      <AutoCompleteSwitch />

      <Text variant="label" accessibilityRole="header" className="mb-2 mt-8">
        {t('settings.reminders')}
      </Text>
      <ReminderSettings />

      <Text variant="label" accessibilityRole="header" className="mb-2 mt-8">
        {t('settings.data')}
      </Text>
      <DataCopySection />

      <Text variant="label" accessibilityRole="header" className="mb-2 mt-8">
        {t('settings.about')}
      </Text>
      <View className="rounded-card border border-line bg-surface">
        <InfoRow label={t('settings.version')} value={Constants.expoConfig?.version ?? '–'} />
        <View className="h-px bg-line" />
        <InfoRow label={t('settings.timeZone')} value={timeZone} />
      </View>
    </Screen>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-h-touch flex-row items-center justify-between gap-4 px-4 py-3">
      <Text>{label}</Text>
      <Text tone="muted" className="flex-1 text-right">
        {value}
      </Text>
    </View>
  );
}
