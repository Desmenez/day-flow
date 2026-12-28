import { useColorScheme } from 'nativewind';

import { colors } from '@/theme/colors';

/** Token values for the active theme, for props that can't take a class name. */
export function useThemeColors() {
  const { colorScheme } = useColorScheme();
  return colors[colorScheme === 'dark' ? 'dark' : 'light'];
}
