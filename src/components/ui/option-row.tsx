import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { Pop } from './motion';
import { Text } from './text';

type OptionRowProps = {
  label: string;
  /** Said more quietly at the end. */
  detail?: string;
  isSelected: boolean;
  onPress: () => void;
};

/** One of a list of choices, of which only one can be chosen. */
export function OptionRow({ label, detail, isSelected, onPress }: OptionRowProps) {
  const themeColors = useThemeColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      className="min-h-[52px] flex-row items-center gap-3 border-b border-line py-2 active:opacity-60"
    >
      <View className="flex-1">
        <Text variant={isSelected ? 'strong' : 'body'} tone={isSelected ? 'accent' : 'ink'}>
          {label}
        </Text>
      </View>
      {detail ? <Text variant="detail">{detail}</Text> : null}
      {isSelected ? (
        <Pop isOn>
          <Ionicons name="checkmark" size={24} color={themeColors.accent} accessible={false} />
        </Pop>
      ) : null}
    </Pressable>
  );
}
