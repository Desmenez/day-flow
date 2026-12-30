import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';

import { EmptyState } from '@/components/ui/empty-state';
import { IconButton } from '@/components/ui/icon-button';
import { Text } from '@/components/ui/text';
import { useDatabaseQuery } from '@/db/use-database-query';
import { ActivityControls } from '@/features/activities/activity-controls';
import { ActivityMoment } from '@/features/activities/activity-moment';
import { activityRepository } from '@/features/activities/activity-store';
import { PlannedTime } from '@/features/activities/planned-time';
import { UpdateNotice } from '@/features/activities/update-notice';
import { useActivityActions } from '@/features/activities/use-activity-actions';
import { MarkdownView } from '@/features/markdown/markdown-view';
import { splitCover } from '@/features/markdown/photo-text';
import { TaskStateContext } from '@/features/markdown/task-state';
import { EntriesOwnerContext } from '@/features/mini-apps/entry-store';
import { OnlineContext } from '@/features/online/online-context';
import { settingsRepository } from '@/features/settings/settings-store';
import { ContentHeader } from '@/features/templates/content-header';
import { PlanPage } from '@/features/templates/plan-page';
import { useI18n } from '@/i18n/use-i18n';
import { attempt } from '@/utils/attempt';
import { dateOf } from '@/utils/wall-time';

export default function ActivityScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { id, started } = useLocalSearchParams<{ id: string; started?: string }>();
  const activity = useDatabaseQuery(useCallback(() => activityRepository.get(id), [id]));
  const { cover, text } = useMemo(() => splitCover(activity?.markdown ?? ''), [activity?.markdown]);
  const items = useDatabaseQuery(useCallback(() => activityRepository.listItems(id), [id]));
  const [isDeleted, setIsDeleted] = useState(false);
  const actions = useActivityActions(activity, {
    onDeleted: () => {
      setIsDeleted(true);
      router.back();
    },
  });

  const isInProgress = activity?.status === 'in_progress';
  // Kept the same between ticks, so checkboxes that didn't change aren't drawn again.
  const toggle = useCallback(
    (position: number) => {
      attempt(t, () => {
        const completeWhenAllChecked = settingsRepository.getCompleteWhenAllChecked();
        activityRepository.toggleItem(id, position, { completeWhenAllChecked });
      });
    },
    [id, t],
  );
  const clear = useCallback(
    (positions: readonly number[]) => {
      attempt(t, () => activityRepository.clearItems(id, positions));
    },
    [id, t],
  );
  const taskState = useMemo(
    () => ({
      checked: items.map((item) => item.checkedAt !== null),
      onToggle: isInProgress ? toggle : undefined,
      onClear: isInProgress ? clear : undefined,
    }),
    [items, isInProgress, toggle, clear],
  );

  const plannedStart = activity?.plannedStart;
  const online = useMemo(
    () => ({ date: plannedStart ? dateOf(plannedStart) : undefined }),
    [plannedStart],
  );

  if (!activity) {
    // While leaving after a delete, a "not found" message would only be confusing.
    if (isDeleted) return <View className="flex-1 bg-canvas" />;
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
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-canvas">
      <Stack.Screen options={{ headerShown: false }} />
      <PlanPage
        cover={cover}
        tools={(variant) => (
          <>
            {actions.isEditable ? (
              <IconButton
                icon="create-outline"
                label={t('own.edit')}
                variant={variant}
                onPress={actions.edit}
              />
            ) : null}
            <IconButton
              icon="share-social-outline"
              label={t('export.title')}
              variant={variant}
              onPress={actions.share}
            />
            <IconButton
              icon="trash-outline"
              label={t('activity.delete')}
              variant={variant}
              onPress={actions.remove}
            />
          </>
        )}
      >
        <ContentHeader content={activity} />
        <PlannedTime activity={activity} onChange={actions.changeTime} />
        <UpdateNotice activity={activity} />
        {text.trim() ? (
          <OnlineContext value={online}>
            <EntriesOwnerContext value={id}>
              <TaskStateContext value={taskState}>
                <MarkdownView source={text} title={activity.title} />
              </TaskStateContext>
            </EntriesOwnerContext>
          </OnlineContext>
        ) : cover ? null : (
          <Text tone="muted">{t('activity.noContent')}</Text>
        )}
      </PlanPage>
      <ActivityControls activity={activity} checked={taskState.checked} />
      <ActivityMoment status={activity.status} isJustStarted={started !== undefined} />
      {actions.dialog}
    </KeyboardAvoidingView>
  );
}
