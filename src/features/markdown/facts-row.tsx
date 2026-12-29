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
    <View className="flex-row flex-wrap justify-between gap-x-4 gap-y-2">
      {facts.map(({ text, kind, emoji }, index) => (
        <View key={index} className="flex-row items-center gap-2">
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
