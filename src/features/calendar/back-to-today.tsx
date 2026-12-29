import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { BAR_HEIGHT, useBarBottom } from '@/components/ui/bar-space';
import { Appear } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

/** The room that the button needs above the tab bar. */
export const BACK_SPACE = 64;

/** Floats above the tab bar while another day or week is shown. */
export function BackToToday({ onPress }: { onPress: () => void }) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const bottom = useBarBottom() + BAR_HEIGHT + 14;
  return (
    <View
      pointerEvents="box-none"
      className="absolute left-0 right-0 items-center"
      style={{ bottom }}
    >
      <Appear>
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          className="min-h-[50px] flex-row items-center gap-2.5 rounded-full bg-accent px-6 active:opacity-70"
          style={{ boxShadow: `0 6px 20px ${themeColors.scrim}40` }}
        >
          <Ionicons
            name="arrow-undo"
            size={19}
            color={themeColors['on-accent']}
            accessible={false}
          />
          <Text variant="strong" tone="on-accent">
            {t('today.back')}
          </Text>
        </Pressable>
      </Appear>
    </View>
  );
}
