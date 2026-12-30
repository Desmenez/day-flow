import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { activityRepository, changeTime } from '@/features/activities/activity-store';
import { movePlanTo, planOf, savedEventChoice } from '@/features/activities/plan';
import { PlanForm } from '@/features/activities/plan-form';
import { repeatOf } from '@/features/activities/repeats';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

/**
 * `repeat` changes the repeat from this date on. `opened` is the activity it was opened from,
 * unless that was a list.
 */
type Params = { id: string; repeat?: '1'; opened?: string; from?: 'library' };

export default function ChangeTimeScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const { id, repeat: isRepeat, opened = id, from } = useLocalSearchParams<Params>();
  // Read once: the form keeps its own copy until the user saves.
  const [activity] = useState(() => activityRepository.get(id));
  const [repeat] = useState(() => {
    const saved = activity && isRepeat && repeatOf(activityRepository.listParts(), activity);
    return saved ? { pattern: saved.pattern, endDate: saved.endDate } : null;
  });
  const savedId = useRef(id);
  const plan = activity && planOf(activity);
  const target = isRepeat ? 'repeat' : activity?.seriesId ? 'date' : 'activity';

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
        target={target}
        seriesId={(isRepeat && activity.seriesId) || undefined}
        initial={{
          // A repeat keeps its time zone, because its weekdays are the ones there.
          plan: isRepeat ? plan : movePlanTo(plan, timeZone),
          reminder: activity.reminderMinutes,
          isAlarm: activity.isAlarm,
          repeat,
          ...savedEventChoice(activity.isEvent, { plan, repeat }),
        }}
        onSave={(choice) => {
          savedId.current = changeTime(id, target, choice);
        }}
        onSaved={() => {
          router.back();
          // The screen below shows a date that a new pattern may not have.
          if (from !== 'library' && !activityRepository.get(opened)) {
            router.replace({ pathname: '/activity/[id]', params: { id: savedId.current } });
          }
        }}
      />
    </>
  );
}
