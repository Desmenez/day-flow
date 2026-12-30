import { Stack, useLocalSearchParams } from 'expo-router';

import { PlanSummary } from '@/features/summary/plan-summary';

/** The graphs of one plan. The summary of everything is on the page of the history. */
export default function PlanSummaryScreen() {
  const { plan, period, date } = useLocalSearchParams<{
    plan: string;
    period: string;
    date: string;
  }>();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <PlanSummary planKey={plan} period={period === 'month' ? 'month' : 'week'} date={date} />
    </>
  );
}
