import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { BAR_GAP, BAR_HEIGHT, useBarBottom } from './bar-space';

/** The main action of a tab, beside the tab bar. Leave room for both with `useBarSpace`. */
export function FloatingButton({ label, onPress }: { label: string; onPress: () => void }) {
  const themeColors = useThemeColors();
  const bottom = useBarBottom();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="absolute items-center justify-center rounded-full bg-accent active:opacity-80"
      style={{
        bottom,
        right: BAR_GAP,
        width: BAR_HEIGHT,
        height: BAR_HEIGHT,
        boxShadow: `0 6px 20px ${themeColors.scrim}40`,
      }}
    >
      <Ionicons name="add" size={30} color={themeColors['on-accent']} accessible={false} />
    </Pressable>
  );
}
