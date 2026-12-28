import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { activityRepository } from '@/features/activities/activity-store';
import { movePlanTo, planOf } from '@/features/activities/plan';
import { PlanForm } from '@/features/activities/plan-form';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

export default function ChangeTimeScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: the form keeps its own copy until the user saves.
  const [activity] = useState(() => activityRepository.get(id));
  const plan = activity && planOf(activity);

  if (!activity || !plan) {
    return (
      <View className="flex-1 bg-canvas">
        <EmptyState
          icon="help-circle-outline"
          title={t('activity.missing.title')}
          body={t('activity.missing.body')}
        />
      </View>
    );
  }
  return (
    <>
      <Stack.Screen options={{ title: t('plan.change') }} />
      <PlanForm
        activityId={id}
        title={activity.title}
        initialPlan={movePlanTo(plan, timeZone)}
        initialReminder={activity.reminderMinutes}
        onSave={(changed, reminder) => activityRepository.changePlan(id, changed, reminder)}
        onSaved={() => router.back()}
      />
    </>
  );
}
