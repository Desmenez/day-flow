import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { activityRepository, copyActivity } from '@/features/activities/activity-store';
import { savedEventChoice } from '@/features/activities/plan';
import { PlanForm } from '@/features/activities/plan-form';
import { suggestCopy } from '@/features/activities/reuse';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

/** Plans the same activity once more, at a time the user chooses. */
export default function CopyActivityScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Read once: what is saved should be what the user saw when opening this.
  const [activity] = useState(() => activityRepository.get(id));
  const [plan] = useState(() => activity && suggestCopy(activity, new Date(), timeZone));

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
      <Stack.Screen options={{ title: t('library.copy.title') }} />
      <PlanForm
        title={activity.title}
        initial={{
          plan,
          reminder: activity.reminderMinutes,
          isAlarm: activity.isAlarm,
          // A copy of one date of a repeat is one activity. The user can let it repeat too.
          repeat: null,
          ...savedEventChoice(activity.isEvent, { plan, repeat: null }),
        }}
        onSave={(choice) => copyActivity(activity, choice)}
        onSaved={() => router.back()}
      />
    </>
  );
}
