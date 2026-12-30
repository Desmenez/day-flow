import { Stack } from 'expo-router';

import { useThemeColors } from '@/hooks/use-theme-colors';

/** The groups open inside the tab, so that the tab bar and the + button stay. */
export default function LibraryLayout() {
  const { canvas } = useThemeColors();
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: canvas } }} />
  );
}
