import '../global.css';

import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useColorScheme } from 'nativewind';
import { useEffect } from 'react';

import { ErrorScreen } from '@/components/error-screen';
import { TextSizeProvider } from '@/components/ui/text-size';
import { DatabaseProvider } from '@/db/database-provider';
import { BackupListener } from '@/features/backup/backup-listener';
import { ShareListener } from '@/features/files/share-listener';
import { PhotoCleanup } from '@/features/photos/photo-cleanup';
import { PictureListener } from '@/features/photos/picture-listener';
import { ReminderListener } from '@/features/reminders/reminder-listener';
import { ThemePreferenceProvider } from '@/features/settings/theme-preference';
import { useThemeColors } from '@/hooks/use-theme-colors';

void SplashScreen.preventAutoHideAsync();

/** Shown when a screen fails to draw, for example because a database read failed. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    console.error('A screen failed', error);
    SplashScreen.hide();
  }, [error]);
  return <ErrorScreen kind="screen" onRetry={() => void retry()} />;
}

export default function RootLayout() {
  return (
    // While loading, the splash screen is still covering the app.
    <DatabaseProvider
      loading={null}
      renderError={(retry) => (
        <>
          <HideSplashScreen />
          <ErrorScreen kind="startup" onRetry={retry} />
        </>
      )}
    >
      <ThemePreferenceProvider>
        <HideSplashScreen />
        <TextSizeProvider>
          <RootNavigator />
        </TextSizeProvider>
      </ThemePreferenceProvider>
    </DatabaseProvider>
  );
}

function RootNavigator() {
  const { canvas, ink } = useThemeColors();
  const { colorScheme } = useColorScheme();

  useEffect(() => {
    // The window behind React Native, visible during transitions and rotation.
    void SystemUI.setBackgroundColorAsync(canvas);
  }, [canvas]);

  return (
    <>
      {/* Set from our own theme: "auto" can miss a change made while the app starts. */}
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          title: '',
          headerStyle: { backgroundColor: canvas },
          headerTintColor: ink,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: canvas },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      </Stack>
      <ReminderListener />
      <ShareListener />
      <PhotoCleanup />
      <PictureListener />
      <BackupListener />
    </>
  );
}

function HideSplashScreen() {
  useEffect(() => SplashScreen.hide(), []);
  return null;
}
