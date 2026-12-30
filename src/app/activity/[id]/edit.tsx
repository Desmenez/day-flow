import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { isOwn } from '@/db/repositories/activity-repository';
import { activityRepository, changeOwnActivity } from '@/features/activities/activity-store';
import { movePlanTo, planOf, savedEventChoice } from '@/features/activities/plan';
import { repeatOf } from '@/features/activities/repeats';
import { withDescription } from '@/features/activities/reuse';
import { PlanEditor } from '@/features/editor/plan-editor';
import { writeTicks } from '@/features/markdown/write-ticks';
import { useTimeZone } from '@/hooks/use-time-zone';
import { useI18n } from '@/i18n/use-i18n';

/**
 * `repeat` changes the repeat from this date on. `opened` is the activity it was opened from,
 * unless that was a list. `alsoFrom` is for one that was started: the new text is for the dates of
 * its repeat from there on too.
 */
type Params = {
  id: string;
  repeat?: '1';
  opened?: string;
  alsoFrom?: string;
  from?: 'library';
};

/**
 * Changes the text and time of an activity. A copy of a template becomes the user's own once its
 * text is changed, and no longer follows the template.
 */
export default function EditActivityScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const timeZone = useTimeZone();
  const { id, repeat: isRepeat, opened = id, alsoFrom, from } = useLocalSearchParams<Params>();
  const savedId = useRef(id);
  // Read once: the editor keeps its own copy until the user saves.
  const [saved] = useState(() => {
    const activity = activityRepository.get(id);
    if (activity?.status !== 'planned' && activity?.status !== 'in_progress') return undefined;
    const checked = activityRepository.listItems(id).map((item) => item.checkedAt !== null);
    const found = isRepeat && repeatOf(activityRepository.listParts(), activity);
    const repeat = found ? { pattern: found.pattern, endDate: found.endDate } : null;
    const plan = planOf(activity);
    return {
      activity,
      markdown: isOwn(activity)
        ? writeTicks(activity.markdown, checked)
        : withDescription(activity.description, writeTicks(activity.markdown, checked)),
      // The time of one that has begun is history.
      choice:
        plan && activity.status === 'planned'
          ? {
              // A repeat keeps its time zone, because its weekdays are the ones there.
              plan: isRepeat ? plan : movePlanTo(plan, timeZone),
              reminder: activity.reminderMinutes,
              isAlarm: activity.isAlarm,
              repeat,
              ...savedEventChoice(activity.isEvent, { plan, repeat }),
            }
          : undefined,
    };
  });

  if (!saved) {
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
  const { activity, markdown, choice } = saved;
  const target = isRepeat ? 'repeat' : activity.seriesId ? 'date' : 'activity';
  return (
    <PlanEditor
      screenTitle={t('own.edit')}
      title={activity.title}
      categoryId={activity.categoryId}
      markdown={markdown}
      plan={choice}
      target={target}
      activityId={id}
      seriesId={(isRepeat && activity.seriesId) || undefined}
      onSave={(edited) => {
        savedId.current = changeOwnActivity(activity, target, { ...edited, alsoFrom });
      }}
      onSaved={() => {
        router.back();
        // The screen below shows a date that a new pattern may not have.
        if (from !== 'library' && !activityRepository.get(opened)) {
          router.replace({ pathname: '/activity/[id]', params: { id: savedId.current } });
        }
      }}
    />
  );
}
