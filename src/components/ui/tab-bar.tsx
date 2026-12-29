import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';

import { useThemeColors } from '@/hooks/use-theme-colors';

import { BAR_GAP, BAR_HEIGHT, useBarBottom } from './bar-space';
import { Pop, SlidingPill } from './motion';
import { Text } from './text';

type IconName = ComponentProps<typeof Ionicons>['name'];

export type Tab = {
  key: string;
  label: string;
  icon: IconName;
  activeIcon: IconName;
  isActive: boolean;
  onPress: () => void;
  onLongPress: () => void;
};

/** The tabs, floating above the content. Leaves room for a + button beside them. */
export function TabBar({ tabs, hasButton }: { tabs: Tab[]; hasButton: boolean }) {
  const themeColors = useThemeColors();
  const bottom = useBarBottom();
  return (
    <View pointerEvents="box-none" className="absolute bottom-0 left-0 right-0">
      <View
        className="rounded-full bg-surface p-1.5"
        style={{
          height: BAR_HEIGHT,
          marginBottom: bottom,
          marginLeft: BAR_GAP,
          marginRight: hasButton ? BAR_HEIGHT + 2 * BAR_GAP : BAR_GAP,
          boxShadow: `0 6px 20px ${themeColors.scrim}40`,
        }}
      >
        <View accessibilityRole="tablist" className="flex-1 flex-row">
          <SlidingPill
            index={tabs.findIndex((tab) => tab.isActive)}
            count={tabs.length}
            color={themeColors.selected}
          />
          {tabs.map(({ key, label, icon, activeIcon, isActive, onPress, onLongPress }) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={label}
              onPress={onPress}
              onLongPress={onLongPress}
              className="flex-1 items-center justify-center rounded-full active:opacity-60"
            >
              <Pop isOn={isActive}>
                <Ionicons
                  name={isActive ? activeIcon : icon}
                  size={22}
                  color={themeColors[isActive ? 'accent' : 'ink-muted']}
                  accessible={false}
                />
              </Pop>
              {/* The bar can't grow, so its words grow only a little with the phone's text size. */}
              <Text
                variant="caption"
                tone={isActive ? 'ink' : 'muted'}
                numberOfLines={1}
                maxFontSizeMultiplier={1.15}
                className="self-stretch text-center"
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}
