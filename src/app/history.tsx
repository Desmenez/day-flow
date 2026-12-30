import { Stack } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Glow } from '@/components/ui/gradients';
import { useHasArrived } from '@/components/ui/motion';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Text } from '@/components/ui/text';
import { HistoryList } from '@/features/history/history-list';
import { RoutineList } from '@/features/history/routine-list';
import { PageTitle } from '@/features/summary/page-title';
import { SummaryPage } from '@/features/summary/summary-page';
import { useI18n } from '@/i18n/use-i18n';

const TABS = ['summary', 'history', 'routines'] as const;
type Tab = (typeof TABS)[number];

export default function HistoryScreen() {
  const { t } = useI18n();
  const hasArrived = useHasArrived();
  const [tab, setTab] = useState<Tab>('summary');
  return (
    <View className="flex-1 bg-canvas">
      <Stack.Screen options={{ headerShown: false }} />
      {/* The days of History cover what scrolls below them, and would be dark on the light. */}
      {tab === 'history' ? null : <Glow />}
      <PageTitle>
        <Text variant="display" accessibilityRole="header" numberOfLines={1} className="flex-1">
          {t(`${tab}.title`)}
        </Text>
      </PageTitle>
      <View className="px-gutter pb-1">
        <SegmentedControl
          options={TABS.map((value) => ({ value, label: t(`${value}.title`) }))}
          value={tab}
          onChange={setTab}
        />
      </View>
      {tab === 'summary' ? <SummaryPage hasArrived={hasArrived} /> : null}
      {tab === 'history' ? <HistoryList /> : null}
      {tab === 'routines' ? <RoutineList /> : null}
    </View>
  );
}
