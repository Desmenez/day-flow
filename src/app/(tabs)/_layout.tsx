import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';

import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

type IconName = ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; label: TranslationKey; icon: IconName; activeIcon: IconName }[] = [
  { name: 'index', label: 'tabs.today', icon: 'today-outline', activeIcon: 'today' },
  { name: 'calendar', label: 'tabs.calendar', icon: 'calendar-outline', activeIcon: 'calendar' },
  { name: 'library', label: 'tabs.library', icon: 'library-outline', activeIcon: 'library' },
  { name: 'settings', label: 'tabs.settings', icon: 'settings-outline', activeIcon: 'settings' },
];

export default function TabsLayout() {
  const { t } = useI18n();
  const themeColors = useThemeColors();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: themeColors.accent,
        tabBarInactiveTintColor: themeColors['ink-muted'],
        tabBarStyle: { backgroundColor: themeColors.surface, borderTopColor: themeColors.line },
        tabBarLabelStyle: { fontSize: 12, lineHeight: 18 },
        sceneStyle: { backgroundColor: themeColors.canvas },
      }}
    >
      {TABS.map(({ name, label, icon, activeIcon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title: t(label),
            tabBarIcon: ({ focused, color, size }) => (
              <Ionicons name={focused ? activeIcon : icon} color={color} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
