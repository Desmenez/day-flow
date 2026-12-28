import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { THEME_PREFERENCES, type ThemePreference } from '@/db/repositories/settings-repository';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import { useThemePreference } from './theme-preference';

export function ThemePicker() {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const { preference, changePreference } = useThemePreference();
  const [saveFailed, setSaveFailed] = useState(false);

  const choose = (next: ThemePreference) => {
    try {
      changePreference(next);
      setSaveFailed(false);
    } catch (error) {
      console.error('Saving the theme failed', error);
      setSaveFailed(true);
    }
  };

  return (
    <View>
      <View
        accessibilityRole="radiogroup"
        className="overflow-hidden rounded-card border border-line bg-surface"
      >
        {THEME_PREFERENCES.map((option, index) => (
          <Pressable
            key={option}
            accessibilityRole="radio"
            accessibilityState={{ checked: option === preference }}
            onPress={() => choose(option)}
            className={`min-h-touch flex-row items-center justify-between px-4 py-3 active:bg-canvas ${
              index > 0 ? 'border-t border-line' : ''
            }`}
          >
            <Text>{t(`settings.theme.${option}`)}</Text>
            {option === preference ? (
              <Ionicons name="checkmark" size={22} color={themeColors.accent} accessible={false} />
            ) : null}
          </Pressable>
        ))}
      </View>
      {saveFailed ? (
        <Text variant="label" accessibilityRole="alert" tone="danger" className="mt-2">
          {t('settings.theme.saveFailed')}
        </Text>
      ) : null}
    </View>
  );
}
