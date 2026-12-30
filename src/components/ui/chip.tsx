import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './text';

type ChipProps = {
  label: string;
  selected: boolean;
  onPress: () => void;
  icon?: ReactNode;
  /** Its place among the selected ones, if the order means something. */
  number?: number;
};

/** The visible chip is 40dp high; hitSlop brings the touch target to 48dp. */
export function Chip({ label, selected, onPress, icon, number }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      hitSlop={{ top: 4, bottom: 4 }}
      onPress={onPress}
      className={`h-10 flex-row items-center gap-2 rounded-full border px-4 ${
        selected ? 'border-accent bg-accent' : 'border-line bg-surface'
      }`}
    >
      {selected ? null : icon}
      {number ? (
        <View className="-ml-1.5 h-[22px] w-[22px] items-center justify-center rounded-full bg-on-accent">
          <Text variant="label" tone="accent">
            {number}
          </Text>
        </View>
      ) : null}
      <Text variant="label" tone={selected ? 'on-accent' : 'ink'}>
        {label}
      </Text>
    </Pressable>
  );
}
