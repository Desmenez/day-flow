import { Pressable, Switch, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';

import { settingsRepository } from './settings-store';

export function AutoCompleteSwitch() {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const isOn = useDatabaseQuery(settingsRepository.getCompleteWhenAllChecked);
  const toggle = () => attempt(t, () => settingsRepository.setCompleteWhenAllChecked(!isOn));

  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: isOn }}
      onPress={toggle}
      className="min-h-touch flex-row items-center gap-4 rounded-card border border-line bg-surface px-4 py-3 active:bg-canvas"
    >
      <View className="flex-1">
        <Text>{t('settings.autoComplete')}</Text>
        <Text variant="detail">{t('settings.autoComplete.body')}</Text>
      </View>
      {/* The row handles taps, so the switch only shows the state. */}
      <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
        <Switch
          value={isOn}
          trackColor={{ false: themeColors.line, true: themeColors.accent }}
          thumbColor={themeColors[isOn ? 'on-accent' : 'ink-muted']}
        />
      </View>
    </Pressable>
  );
}
