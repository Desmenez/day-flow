import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Text } from './text';

type CheckRowProps = { label: string; isChecked: boolean; onToggle: () => void };

/** One of several things the user can choose. */
export function CheckRow({ label, isChecked, onToggle }: CheckRowProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isChecked }}
      onPress={onToggle}
      className="min-h-touch flex-row items-center gap-3 active:opacity-60"
    >
      <Ionicons
        name={isChecked ? 'checkbox' : 'square-outline'}
        size={24}
        color={themeColors[isChecked ? 'accent' : 'ink-muted']}
        accessible={false}
      />
      <Text className="flex-1">{label}</Text>
    </Pressable>
  );
}
