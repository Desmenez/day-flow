import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

/** The main action of a tab, in the bottom corner. Leave room below scrolling content. */
export function FloatingButton({ label, onPress }: { label: string; onPress: () => void }) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className="absolute bottom-5 right-5 h-14 w-14 items-center justify-center rounded-card bg-accent active:opacity-80"
    >
      <Ionicons name="add" size={28} color={themeColors['on-accent']} />
    </Pressable>
  );
}
