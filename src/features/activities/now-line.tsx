import { View } from 'react-native';

import { gradient, stop } from '@/components/ui/gradients';
import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';

/** Where the day is now, between what was missed and what comes. */
export function NowLine({ time }: { time: string }) {
  const { accent } = useThemeColors();
  return (
    <View
      // The phone's own clock says the same.
      importantForAccessibility="no-hide-descendants"
      className="flex-row items-center gap-3 px-gutter py-1"
    >
      <View className="min-w-[52px] rounded-full bg-accent px-1 py-0.5">
        <Text variant="caption" tone="on-accent" className="text-center">
          {time}
        </Text>
      </View>
      <View
        className="h-0.5 flex-1"
        style={gradient(
          `linear-gradient(to right, ${stop(accent, 1, 0)}, ${stop(accent, 0, 100)})`,
        )}
      />
    </View>
  );
}
