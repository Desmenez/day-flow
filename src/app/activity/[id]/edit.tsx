import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { isOwn } from '@/db/repositories/activity-repository';
import { activityRepository, changeOwnActivity } from '@/features/activities/activity-store';
import { OwnActivityEditor } from '@/features/activities/own-activity-editor';
import { toEditorText } from '@/features/markdown/editor-text';
import { EntriesOwnerContext } from '@/features/mini-apps/entry-store';
import { OnlineContext } from '@/features/online/online-context';
import { useI18n } from '@/i18n/use-i18n';
import { dateOf } from '@/utils/wall-time';

/** Changes the text of an activity the user wrote. */
export default function EditActivityScreen() {
  const { t } = useI18n();
  const router = useRouter();
  /** `repeat` changes the repeat from this date on. */
  const { id, repeat } = useLocalSearchParams<{ id: string; repeat?: '1' }>();
  // Read once: the editor keeps its own copy until the user saves.
  const [saved] = useState(() => {
    const activity = activityRepository.get(id);
    if (!activity || !isOwn(activity)) return undefined;
    const checked = activityRepository.listItems(id).map((item) => item.checkedAt !== null);
    const online = { date: activity.plannedStart ? dateOf(activity.plannedStart) : undefined };
    return { activity, online, text: toEditorText(activity.markdown, checked) };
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
  const { activity, online, text } = saved;
  return (
    <OnlineContext value={online}>
      <EntriesOwnerContext value={id}>
        <OwnActivityEditor
          screenTitle={t('own.edit')}
          title={activity.title}
          categoryId={activity.categoryId}
          text={text}
          onSave={(content) => {
            const { seriesId, occurrenceDate } = activity;
            if (repeat && seriesId && occurrenceDate) {
              activityRepository.changeOwnSeries(seriesId, occurrenceDate, content);
            } else {
              changeOwnActivity(activity, content);
            }
          }}
          onSaved={() => router.back()}
        />
      </EntriesOwnerContext>
    </OnlineContext>
  );
}
