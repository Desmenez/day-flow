import '../global.css';

import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';

import { StartupError } from '@/components/startup-error';
import { DatabaseProvider } from '@/db/database-provider';
import { ThemePreferenceProvider } from '@/features/settings/theme-preference';
import { useThemeColors } from '@/hooks/use-theme-colors';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    // While loading, the splash screen is still covering the app.
    <DatabaseProvider
      loading={null}
      renderError={(retry) => (
        <>
          <HideSplashScreen />
          <StartupError onRetry={retry} />
        </>
      )}
    >
      <ThemePreferenceProvider>
        <HideSplashScreen />
        <RootNavigator />
      </ThemePreferenceProvider>
    </DatabaseProvider>
  );
}

function RootNavigator() {
  const { canvas } = useThemeColors();

  useEffect(() => {
    // The window behind React Native, visible during transitions and rotation.
    void SystemUI.setBackgroundColorAsync(canvas);
  }, [canvas]);

  return (
    <>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: canvas } }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </>
  );
}

function HideSplashScreen() {
  useEffect(() => SplashScreen.hide(), []);
  return null;
}
