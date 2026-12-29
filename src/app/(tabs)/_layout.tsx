import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Tabs } from 'expo-router/js-tabs';
import { useReducedMotion } from 'react-native-reanimated';

import { TabBar, type Tab } from '@/components/ui/tab-bar';
import { showDay } from '@/features/today/shown-day';
import { useThemeColors } from '@/hooks/use-theme-colors';
import type { TranslationKey } from '@/i18n/en';
import { useI18n } from '@/i18n/use-i18n';

type TabInfo = Pick<Tab, 'icon' | 'activeIcon'> & {
  name: string;
  label: TranslationKey;
  /** Whether the screen has a + button beside the bar. */
  hasButton: boolean;
};

const TABS: TabInfo[] = [
  {
    name: 'index',
    label: 'tabs.today',
    icon: 'today-outline',
    activeIcon: 'today',
    hasButton: true,
  },
  {
    name: 'calendar',
    label: 'tabs.calendar',
    icon: 'calendar-outline',
    activeIcon: 'calendar',
    hasButton: true,
  },
  {
    name: 'library',
    label: 'tabs.library',
    icon: 'library-outline',
    activeIcon: 'library',
    hasButton: true,
  },
  {
    name: 'settings',
    label: 'tabs.settings',
    icon: 'settings-outline',
    activeIcon: 'settings',
    hasButton: false,
  },
];

export default function TabsLayout() {
  const { t } = useI18n();
  const themeColors = useThemeColors();
  const isStill = useReducedMotion();

  return (
    <Tabs
      tabBar={(props) => <DayflowTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        animation: isStill ? 'none' : 'fade',
        transitionSpec: { animation: 'timing', config: { duration: 220 } },
        sceneStyle: { backgroundColor: themeColors.canvas },
      }}
    >
      {TABS.map(({ name, label }) => (
        <Tabs.Screen key={name} name={name} options={{ title: t(label) }} />
      ))}
    </Tabs>
  );
}

function DayflowTabBar({ state, navigation }: BottomTabBarProps) {
  const { t } = useI18n();
  const active = state.routes[state.index]?.name;
  const tabs = state.routes.flatMap(({ key, name, params }) => {
    const info = TABS.find((tab) => tab.name === name);
    if (!info) return [];
    const isActive = name === active;
    return {
      key,
      label: t(info.label),
      icon: info.icon,
      activeIcon: info.activeIcon,
      isActive,
      onPress: () => {
        // The way back to today, also from another day on the same tab.
        if (name === 'index') showDay();
        const event = navigation.emit({ type: 'tabPress', target: key, canPreventDefault: true });
        if (!isActive && !event.defaultPrevented) navigation.navigate(name, params);
      },
      onLongPress: () => navigation.emit({ type: 'tabLongPress', target: key }),
    };
  });
  return (
    <TabBar tabs={tabs} hasButton={TABS.some((tab) => tab.name === active && tab.hasButton)} />
  );
}
