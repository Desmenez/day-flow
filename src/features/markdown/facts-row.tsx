import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useThemeColors } from '@/hooks/use-theme-colors';

import type { Fact, FactKind } from './plan-parts';

const ICONS: Record<FactKind, ComponentProps<typeof Ionicons>['name']> = {
  time: 'timer-outline',
  servings: 'people-outline',
  level: 'speedometer-outline',
  other: 'information-circle-outline',
};

/** Short facts next to each other, such as the time and the number of servings. */
export function FactsRow({ facts }: { facts: Fact[] }) {
  const themeColors = useThemeColors();
  return (
    <View className="flex-row flex-wrap gap-2">
      {facts.map(({ text, kind, emoji }, index) => (
        <View
          key={index}
          className="min-h-[52px] grow flex-row items-center justify-center gap-2 rounded-[20px] bg-surface px-3 py-2"
        >
          {emoji ? (
            <Text>{emoji}</Text>
          ) : (
            <Ionicons
              name={ICONS[kind]}
              size={20}
              color={themeColors['ink-muted']}
              accessible={false}
            />
          )}
          <Text>{text}</Text>
        </View>
      ))}
    </View>
  );
}
