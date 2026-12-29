import { Pressable, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { SlidingPill } from './motion';
import { Text } from './text';

type SegmentedControlProps<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const themeColors = useThemeColors();
  const index = options.findIndex((option) => option.value === value);
  return (
    <View className="rounded-full bg-surface p-1">
      <View accessibilityRole="tablist" className="flex-row">
        {index >= 0 ? (
          <SlidingPill index={index} count={options.length} color={themeColors.selected} />
        ) : null}
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              className="min-h-touch flex-1 items-center justify-center rounded-full px-1"
            >
              <Text
                variant="label"
                tone={selected ? 'ink' : 'muted'}
                className="self-stretch text-center"
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
