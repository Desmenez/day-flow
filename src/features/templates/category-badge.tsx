import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { Pulse } from '@/components/ui/motion';
import { useThemeColors } from '@/hooks/use-theme-colors';

type IconName = ComponentProps<typeof Ionicons>['name'];

const isIconName = (name: string): name is IconName => name in Ionicons.glyphMap;

/** The filled version of a saved icon, such as "flame" for "flame-outline". */
export function filledIcon(icon: string | null | undefined): IconName {
  const filled = icon?.replace(/-outline$/, '') ?? '';
  return isIconName(filled) ? filled : 'shapes';
}

/** The value of a saved colour such as "category-work", or a neutral one. */
export const categoryColor = (
  color: string | null | undefined,
  themeColors: ReturnType<typeof useThemeColors>,
): string =>
  (color && (themeColors as Record<string, string>)[color]) || themeColors['category-other'];

type CategoryBadgeProps = {
  icon?: string | null;
  color?: string | null;
  /** Only an outline, for what was missed or skipped. */
  isHollow?: boolean;
  /** Going on right now: a ring keeps growing behind it. */
  isRunning?: boolean;
  isSmall?: boolean;
  /** While its row has this bright colour instead of the usual background. */
  on?: 'accent' | 'notice';
};

/** A category's icon on a circle of its colour. Falls back to neutral values like `CategoryIcon`. */
export function CategoryBadge({
  icon,
  color,
  isHollow = false,
  isRunning = false,
  isSmall = false,
  on,
}: CategoryBadgeProps) {
  const themeColors = useThemeColors();
  const fill = on ? themeColors['on-accent'] : categoryColor(color, themeColors);
  const isOutline = isHollow && !on;
  return (
    <View>
      {isRunning ? <Pulse color={fill} /> : null}
      <View
        importantForAccessibility="no-hide-descendants"
        className={`${isSmall ? 'h-10 w-10' : 'h-[52px] w-[52px]'} items-center justify-center rounded-full ${isOutline ? 'border-2 bg-surface' : ''}`}
        style={isOutline ? { borderColor: fill } : { backgroundColor: fill }}
      >
        <Ionicons
          name={filledIcon(icon)}
          size={isSmall ? 18 : 22}
          color={isOutline ? fill : themeColors[on ?? 'on-category']}
        />
      </View>
    </View>
  );
}
