import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { SoftSwap } from '@/components/ui/motion';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';
import { useI18n } from '@/i18n/use-i18n';

import type { Finishing } from './use-finishing';

/** What was just completed or skipped, with a button to take it back. */
export function UndoBar({ last, undo }: Pick<Finishing, 'last' | 'undo'>) {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  if (!last) return null;
  const isDone = last.status === 'completed';
  return (
    <SoftSwap key={last.id}>
      <View
        accessibilityLiveRegion="polite"
        className="flex-row items-center gap-3 rounded-card bg-selected pl-4"
        style={{ boxShadow: `0 6px 20px ${themeColors.scrim}40` }}
      >
        <Ionicons
          name={isDone ? 'checkmark-circle' : 'play-skip-forward'}
          size={22}
          color={themeColors[isDone ? 'accent' : 'notice']}
          accessible={false}
        />
        <View className="flex-1 py-2">
          <Text variant="label" tone="ink">
            {t(isDone ? 'calendar.completed' : 'calendar.skipped')}
          </Text>
          <Text variant="strong" numberOfLines={1}>
            {last.title}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('editor.undo')}, ${last.title}`}
          onPress={undo}
          className="min-h-touch min-w-touch items-center justify-center self-stretch px-5 active:opacity-60"
        >
          <Text variant="strong" tone="accent">
            {t('editor.undo')}
          </Text>
        </Pressable>
      </View>
    </SoftSwap>
  );
}
