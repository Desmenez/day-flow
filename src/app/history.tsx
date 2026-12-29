import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { SegmentedControl } from '@/components/ui/segmented-control';
import { HistoryList } from '@/features/history/history-list';
import { RoutineList } from '@/features/history/routine-list';
import { useI18n } from '@/i18n/use-i18n';

const TABS = ['history', 'routines'] as const;
type Tab = (typeof TABS)[number];

export default function HistoryScreen() {
  const { t } = useI18n();
  const [tab, setTab] = useState<Tab>('history');
  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ title: t('history.open') }} />
      <View className="px-gutter pb-2 pt-1">
        <SegmentedControl
          options={TABS.map((value) => ({ value, label: t(`${value}.title`) }))}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'history' ? <HistoryList /> : <RoutineList />}
    </View>
  );
}
