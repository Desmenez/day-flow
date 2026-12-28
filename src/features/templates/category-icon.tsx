import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { useThemeColors } from '@/hooks/use-theme-colors';

type IconName = ComponentProps<typeof Ionicons>['name'];

const isIconName = (name: string): name is IconName => name in Ionicons.glyphMap;

type CategoryIconProps = { icon?: string | null; color?: string | null; size?: number };

/** Falls back to neutral values if the stored icon or colour isn't one this version knows. */
export function CategoryIcon({ icon, color, size = 24 }: CategoryIconProps) {
  const themeColors: Record<string, string> = useThemeColors();
  return (
    <Ionicons
      name={icon && isIconName(icon) ? icon : 'shapes-outline'}
      size={size}
      color={(color && themeColors[color]) ?? themeColors['category-other']}
      accessible={false}
    />
  );
}
